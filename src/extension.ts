import * as vscode from 'vscode';
import * as os from 'os';
import * as path from 'path';

const extensionName = 'Workspace External File Indicator';
const configSection = 'workspaceExternalFileIndicator';

// Returns the URI of the file shown in the active tab of the editor area, if any.
// The tab is used rather than `window.activeTextEditor` so that the indicator
// also covers non-text editors (images, custom editors, notebooks) and does not
// flicker when the focus moves to a panel such as Output.
function getActiveTabUri(): vscode.Uri | undefined {
  const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
  if (
    input instanceof vscode.TabInputText ||
    input instanceof vscode.TabInputCustom ||
    input instanceof vscode.TabInputNotebook
  ) {
    return input.uri;
  }
  if (input instanceof vscode.TabInputTextDiff || input instanceof vscode.TabInputNotebookDiff) {
    return input.modified;
  }
  return undefined;
}

// Schemes of URIs that point to files on disk.
const fileSchemes = new Set(['file', 'vscode-remote', 'vscode-userdata']);

// File systems on these platforms are usually case-insensitive.
const caseInsensitive = process.platform === 'darwin' || process.platform === 'win32';

// Normalizes `dir` for prefix matching: with a trailing separator, so that
// "/foo/bar/" does not match "/foo/barbaz", and lowercased where paths are
// case-insensitive.
function normalizeDir(dir: string): string {
  let normalized = path.normalize(dir);
  if (!normalized.endsWith(path.sep)) {
    normalized += path.sep;
  }
  return caseInsensitive ? normalized.toLowerCase() : normalized;
}

// Resolves the folders of the `internalFolders` or `externalFolders` setting
// into normalized absolute paths. `${userHome}` and a leading `~` are expanded
// to the home directory. A relative path is resolved against every workspace
// folder.
function resolveFolders(folders: string[]): string[] {
  const resolved: string[] = [];
  for (const folder of folders) {
    let dir = folder.replace(/\$\{userHome\}/g, os.homedir());
    if (dir === '~' || dir.startsWith('~/')) {
      dir = os.homedir() + dir.slice(1);
    }
    if (path.isAbsolute(dir)) {
      resolved.push(normalizeDir(dir));
      continue;
    }
    for (const workspaceFolder of vscode.workspace.workspaceFolders ?? []) {
      resolved.push(normalizeDir(path.join(workspaceFolder.uri.fsPath, dir)));
    }
  }
  return resolved;
}

// Only real files on disk are considered; untitled buffers, git revisions
// and the like are never "outside" the workspace. "vscode-userdata" is the
// scheme of user data files such as settings.json opened from VS Code; their
// path is the real path on disk.
// When no folder is open, there is no workspace for a file to be outside of,
// so nothing is reported.
//
// A file is inside if it is in a workspace folder or in one of the
// `internalFolders`, and outside if it is in one of the `externalFolders` or
// in none of them. When these folders are nested, the innermost one that holds
// the file decides; e.g. "./dist/" in `externalFolders` makes the files in it
// outside, although they are also in a workspace folder.
function isOutsideWorkspace(uri: vscode.Uri): boolean {
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (!workspaceFolders?.length) {
    return false;
  }
  if (!fileSchemes.has(uri.scheme)) {
    return false;
  }
  const config = getConfig();
  let filePath = path.normalize(uri.fsPath);
  if (caseInsensitive) {
    filePath = filePath.toLowerCase();
  }
  let matchedLength = -1;
  let outside = true;
  const match = (dirs: string[], external: boolean): void => {
    for (const dir of dirs) {
      // On a tie, an external folder wins.
      if (filePath.startsWith(dir) && (dir.length > matchedLength || (dir.length === matchedLength && external))) {
        matchedLength = dir.length;
        outside = external;
      }
    }
  };
  match(workspaceFolders.map((folder) => normalizeDir(folder.uri.fsPath)), false);
  match(resolveFolders(config.get<string[]>('internalFolders', [])), false);
  match(resolveFolders(config.get<string[]>('externalFolders', [])), true);
  return outside;
}

function getConfig(): vscode.WorkspaceConfiguration {
  return vscode.workspace.getConfiguration(configSection);
}

// Warning item in the status bar, shown while the active tab is an external file.
class StatusBarWarning implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;

  constructor() {
    this.item = vscode.window.createStatusBarItem(
      'workspace-external-file-indicator.status',
      vscode.StatusBarAlignment.Left,
      // Place it near the left end so it stands out.
      1000,
    );
    this.item.name = extensionName;
    this.item.text = '$(warning) Outside Workspace';
    this.item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    this.item.color = new vscode.ThemeColor('statusBarItem.warningForeground');
  }

  update(): void {
    const uri = getActiveTabUri();
    if (!getConfig().get<boolean>('statusBarWarning.enabled', true) || !uri || !isOutsideWorkspace(uri)) {
      this.item.hide();
      return;
    }
    this.item.tooltip = `This file is outside the current workspace:\n${uri.scheme === 'file' ? uri.fsPath : uri.toString()}`;
    this.item.show();
  }

  dispose(): void {
    this.item.dispose();
  }
}

// Returns whole-line ranges covering every line of `editor` that holds no
// part of a non-empty selection.
//
// A whole-line background decoration is painted over the selection, hiding it,
// and the API cannot change that order. So the lines that hold a selection are
// left out of the background instead.
function getUnselectedLineRanges(editor: vscode.TextEditor): vscode.Range[] {
  const selectedLines: Array<[number, number]> = [];
  for (const selection of editor.selections) {
    if (selection.isEmpty) {
      continue;
    }
    const { start, end } = selection;
    // A selection that ends at the start of a line does not cover that line.
    const endLine = end.character === 0 && end.line > start.line ? end.line - 1 : end.line;
    selectedLines.push([start.line, endLine]);
  }
  selectedLines.sort((a, b) => a[0] - b[0]);
  const ranges: vscode.Range[] = [];
  let nextLine = 0;
  for (const [startLine, endLine] of selectedLines) {
    if (startLine > nextLine) {
      ranges.push(new vscode.Range(nextLine, 0, startLine - 1, 0));
    }
    nextLine = Math.max(nextLine, endLine + 1);
  }
  const lastLine = editor.document.lineCount - 1;
  if (nextLine <= lastLine) {
    ranges.push(new vscode.Range(nextLine, 0, lastLine, 0));
  }
  return ranges;
}

// Highlights every visible text editor that shows an external file: colors the
// whole overview ruler and/or the background of every line (to the line end).
// The colors are theme colors contributed in package.json, so that they suit
// both dark and light themes and can be customized per theme.
class EditorHighlight implements vscode.Disposable {
  private readonly overviewRulerType = vscode.window.createTextEditorDecorationType({
    overviewRulerColor: new vscode.ThemeColor('workspaceExternalFileIndicator.overviewRuler'),
    overviewRulerLane: vscode.OverviewRulerLane.Full,
    isWholeLine: true,
  });
  private readonly backgroundType = vscode.window.createTextEditorDecorationType({
    backgroundColor: new vscode.ThemeColor('workspaceExternalFileIndicator.background'),
    isWholeLine: true,
  });

  // Redecorates all visible editors, e.g. after the settings changed.
  updateAll(): void {
    for (const editor of vscode.window.visibleTextEditors) {
      this.updateEditor(editor);
    }
  }

  // Redecorates the visible editors of `document`, e.g. after its line count changed.
  updateDocument(document: vscode.TextDocument): void {
    for (const editor of vscode.window.visibleTextEditors) {
      if (editor.document === document) {
        this.updateEditor(editor);
      }
    }
  }

  // Redecorates the background of `editor` after its selections changed.
  updateSelection(editor: vscode.TextEditor): void {
    if (getConfig().get<boolean>('background.enabled', true) && isOutsideWorkspace(editor.document.uri)) {
      editor.setDecorations(this.backgroundType, getUnselectedLineRanges(editor));
    }
  }

  private updateEditor(editor: vscode.TextEditor): void {
    const config = getConfig();
    const { document } = editor;
    const outside = isOutsideWorkspace(document.uri);
    editor.setDecorations(
      this.overviewRulerType,
      outside && config.get<boolean>('overviewRuler.enabled', false)
        ? [new vscode.Range(0, 0, document.lineCount - 1, 0)]
        : [],
    );
    editor.setDecorations(
      this.backgroundType,
      outside && config.get<boolean>('background.enabled', true) ? getUnselectedLineRanges(editor) : [],
    );
  }

  dispose(): void {
    this.overviewRulerType.dispose();
    this.backgroundType.dispose();
  }
}

// Adds a badge to external files wherever VS Code shows file names, such as
// tabs and the Open Editors view. Unlike the other indicators, the badge stays
// visible while the tab is inactive, so it is kept to a badge without a color.
class FileBadge implements vscode.FileDecorationProvider, vscode.Disposable {
  private readonly changeEmitter = new vscode.EventEmitter<undefined>();
  readonly onDidChangeFileDecorations = this.changeEmitter.event;

  provideFileDecoration(uri: vscode.Uri): vscode.FileDecoration | undefined {
    if (!getConfig().get<boolean>('badge.enabled', true) || !isOutsideWorkspace(uri)) {
      return undefined;
    }
    return new vscode.FileDecoration('⚠', 'Outside the current workspace');
  }

  // Asks VS Code to query the decorations of all files again.
  updateAll(): void {
    this.changeEmitter.fire(undefined);
  }

  dispose(): void {
    this.changeEmitter.dispose();
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const statusBarWarning = new StatusBarWarning();
  const editorHighlight = new EditorHighlight();
  const fileBadge = new FileBadge();
  context.subscriptions.push(
    statusBarWarning,
    editorHighlight,
    fileBadge,
    vscode.window.registerFileDecorationProvider(fileBadge),
  );

  const updateAll = (): void => {
    statusBarWarning.update();
    editorHighlight.updateAll();
    fileBadge.updateAll();
  };

  context.subscriptions.push(
    vscode.window.tabGroups.onDidChangeTabGroups(() => statusBarWarning.update()),
    vscode.window.tabGroups.onDidChangeTabs(() => statusBarWarning.update()),
    vscode.window.onDidChangeVisibleTextEditors(() => editorHighlight.updateAll()),
    vscode.window.onDidChangeTextEditorSelection((event) => editorHighlight.updateSelection(event.textEditor)),
    vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.contentChanges.length > 0) {
        editorHighlight.updateDocument(event.document);
      }
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(updateAll),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration(configSection)) {
        updateAll();
      }
    }),
  );

  updateAll();
}

export function deactivate(): void {
}
