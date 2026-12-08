import * as vscode from 'vscode';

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

// Only real files on disk are considered; untitled buffers, git revisions,
// settings editors and the like are never "outside" the workspace.
// When no folder is open, there is no workspace for a file to be outside of,
// so nothing is reported.
function isOutsideWorkspace(uri: vscode.Uri): boolean {
  if (!vscode.workspace.workspaceFolders?.length) {
    return false;
  }
  if (uri.scheme !== 'file' && uri.scheme !== 'vscode-remote') {
    return false;
  }
  return vscode.workspace.getWorkspaceFolder(uri) === undefined;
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

// Colors the whole overview ruler of every visible text editor that shows an
// external file. Disabled while the color setting is null.
class OverviewRulerHighlight implements vscode.Disposable {
  private decorationType: vscode.TextEditorDecorationType | undefined;
  private color: string | undefined;

  // Re-reads the color setting and redecorates all visible editors.
  updateAll(): void {
    const color = getConfig().get<string | null>('overviewRulerColor') || undefined;
    if (color !== this.color) {
      // Disposing a decoration type also removes it from every editor.
      this.decorationType?.dispose();
      this.decorationType = color
        ? vscode.window.createTextEditorDecorationType({
          overviewRulerColor: color,
          overviewRulerLane: vscode.OverviewRulerLane.Full,
          isWholeLine: true,
        })
        : undefined;
      this.color = color;
    }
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

  private updateEditor(editor: vscode.TextEditor): void {
    if (!this.decorationType) {
      return;
    }
    const { document } = editor;
    const ranges = isOutsideWorkspace(document.uri)
      ? [new vscode.Range(0, 0, document.lineCount - 1, 0)]
      : [];
    editor.setDecorations(this.decorationType, ranges);
  }

  dispose(): void {
    this.decorationType?.dispose();
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const statusBarWarning = new StatusBarWarning();
  const overviewRulerHighlight = new OverviewRulerHighlight();
  context.subscriptions.push(statusBarWarning, overviewRulerHighlight);

  const updateAll = (): void => {
    statusBarWarning.update();
    overviewRulerHighlight.updateAll();
  };

  context.subscriptions.push(
    vscode.window.tabGroups.onDidChangeTabGroups(() => statusBarWarning.update()),
    vscode.window.tabGroups.onDidChangeTabs(() => statusBarWarning.update()),
    vscode.window.onDidChangeVisibleTextEditors(() => overviewRulerHighlight.updateAll()),
    vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.contentChanges.length > 0) {
        overviewRulerHighlight.updateDocument(event.document);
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
