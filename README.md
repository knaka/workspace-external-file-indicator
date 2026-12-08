# Workspace External File Indicator

Marks files that are outside the current workspace folders, so that you don't edit such a file by accident. By default:

- a warning-colored item appears in the status bar while such a file is active (hover it to see the path of the file),
- the background of the editor showing such a file is tinted, and
- a `⚠` badge is added to the file name in tabs and file lists.

The overview ruler can also be colored. Each indicator can be turned on or off in the settings below.

The status bar item follows the active tab of the editor area, so it also covers image previews, custom editors, notebooks and diff editors (the modified side). Only files on disk are checked; untitled buffers, Git revisions and other virtual documents are never treated as outside the workspace.

When no folder is open (for example, VS Code started without a folder), nothing is shown.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `workspaceExternalFileIndicator.statusBarWarning.enabled` | `true` | Show the warning item in the status bar. |
| `workspaceExternalFileIndicator.background.enabled` | `true` | Color the background of every line (to the line end) of editors that show an external file. Since this background would hide the selection, lines that hold a selection are left uncolored. |
| `workspaceExternalFileIndicator.badge.enabled` | `true` | Add a `⚠` badge to external files wherever file names are shown, such as editor tabs and the Open Editors view. Unlike the other indicators, the badge is shown even while the tab is not active. |
| `workspaceExternalFileIndicator.overviewRuler.enabled` | `false` | Color the whole overview ruler (the strip beside the scroll bar) of editors that show an external file. |

## Colors

The colors are theme colors, with defaults for dark and light themes. To change them, use `workbench.colorCustomizations`, optionally per theme:

```jsonc
"workbench.colorCustomizations": {
  "workspaceExternalFileIndicator.background": "#ff00001a",
  "[Default Light Modern]": {
    "workspaceExternalFileIndicator.overviewRuler": "#ff000080"
  }
}
```

| Color | Default | Description |
| --- | --- | --- |
| `workspaceExternalFileIndicator.overviewRuler` | `editorOverviewRuler.warningForeground` | Overview ruler color. |
| `workspaceExternalFileIndicator.background` | `#cca70029` (dark), `#cca7003d` (light), `#00000000` (high contrast: transparent, i.e. off) | Line background color. Use a translucent color so that text and other highlights stay visible. |
