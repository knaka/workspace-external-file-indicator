import * as vscode from 'vscode';

const extensionName = 'Workspace External File Indicator';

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
function isOutsideWorkspace(uri: vscode.Uri): boolean {
  if (uri.scheme !== 'file' && uri.scheme !== 'vscode-remote') {
    return false;
  }
  return vscode.workspace.getWorkspaceFolder(uri) === undefined;
}

export function activate(context: vscode.ExtensionContext): void {
  const item = vscode.window.createStatusBarItem(
    'workspace-external-file-indicator.status',
    vscode.StatusBarAlignment.Left,
    // Place it near the left end so it stands out.
    1000,
  );
  item.name = extensionName;
  item.text = '$(warning) Outside Workspace';
  item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
  item.color = new vscode.ThemeColor('statusBarItem.warningForeground');
  context.subscriptions.push(item);

  const update = (): void => {
    const uri = getActiveTabUri();
    if (uri && isOutsideWorkspace(uri)) {
      item.tooltip = `This file is outside the current workspace:\n${uri.scheme === 'file' ? uri.fsPath : uri.toString()}`;
      item.show();
    } else {
      item.hide();
    }
  };

  context.subscriptions.push(
    vscode.window.tabGroups.onDidChangeTabGroups(update),
    vscode.window.tabGroups.onDidChangeTabs(update),
    vscode.workspace.onDidChangeWorkspaceFolders(update),
  );

  update();
}

export function deactivate(): void {
}
