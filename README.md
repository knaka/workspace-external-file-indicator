# Workspace External File Indicator

Shows a warning-colored item in the status bar while the active editor shows a file that is outside the current workspace folders, so that you don't edit such a file by accident.

The check uses the active tab of the editor area, so it also covers image previews, custom editors, notebooks and diff editors (the modified side). Only files on disk are checked; untitled buffers, Git revisions and other virtual documents are never treated as outside the workspace.

When no folder is open (for example, VS Code started without a folder), nothing is shown.

Hover the item to see the path of the file.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `workspaceExternalFileIndicator.statusBarWarning.enabled` | `true` | Show the warning item in the status bar. |
| `workspaceExternalFileIndicator.overviewRulerColor` | `null` | Color the whole overview ruler (the strip beside the scroll bar) of editors that show an external file with this CSS color, e.g. `"#ff000080"`. `null` disables it. |
