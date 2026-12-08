# Workspace External File Indicator

Marks files that are outside the current workspace folders, so that you don't edit such a file by accident. By default:

- a warning-colored item appears in the status bar while such a file is active (hover it to see the path of the file),
- the background of the editor showing such a file is tinted, and
- a `⚠` badge is added to the file name in tabs and file lists.

The overview ruler can also be colored. Each indicator can be turned on or off in the settings below.

The status bar item follows the active tab of the editor area, so it also covers image previews, custom editors, notebooks and diff editors (the modified side). Only files on disk are checked, including user settings files such as `settings.json` opened from VS Code; untitled buffers, Git revisions and other virtual documents are never treated as outside the workspace.

When no folder is open (for example, VS Code started without a folder), nothing is shown.

![VS Code showing ~/foo/LICENSE, a file outside the workspace, with a tinted editor background, a ⚠ badge on its tab and in Open Editors, and "Outside Workspace" in the status bar](./assets/window-7176cf8.png)

In the screenshot above, the workspace folder is `workspace-external-file-indicator`, and two files named `LICENSE` are open: the workspace's own (the `./` tab, Apache License 2.0) and `~/foo/LICENSE` from another project (GNU GPL v3), which is easy to mistake for the former. Because `~/foo/LICENSE` is outside the workspace, the editor background is tinted, a `⚠` badge follows its name in the tab and in the Open Editors view, and "Outside Workspace" appears in the status bar. The workspace's own `LICENSE` has no badge.

## Installation

Install [Workspace External File Indicator](https://marketplace.visualstudio.com/items?itemName=ayutaya.workspace-external-file-indicator) from the Visual Studio Marketplace, or search for "Workspace External File Indicator" in the Extensions view.

## Settings

- `workspaceExternalFileIndicator.statusBarWarning.enabled` (default: `true`)\
  Show the warning item in the status bar.
- `workspaceExternalFileIndicator.background.enabled` (default: `true`)\
  Color the background of every line (to the line end) of editors that show an external file. Since this background would hide the selection, lines that hold a selection are left uncolored.
- `workspaceExternalFileIndicator.badge.enabled` (default: `true`)\
  Add a `⚠` badge to external files wherever file names are shown, such as editor tabs and the Open Editors view. Unlike the other indicators, the badge is shown even while the tab is not active.
- `workspaceExternalFileIndicator.overviewRuler.enabled` (default: `false`)\
  Color the whole overview ruler (the strip beside the scroll bar) of editors that show an external file.
- `workspaceExternalFileIndicator.internalFolders` (default: `[]`)\
  Folders whose files are treated as inside the workspace, i.e. not marked, although they are outside the workspace folders.
- `workspaceExternalFileIndicator.externalFolders` (default: `[]`)\
  Folders whose files are treated as outside the workspace, i.e. marked, although they are in a workspace folder.

In `internalFolders` and `externalFolders`, `${userHome}` and a leading `~` are expanded to the home directory, and a relative path is resolved against each workspace folder. When folders are nested, the innermost one that holds the file decides. For example:

```jsonc
"workspaceExternalFileIndicator.internalFolders": [
  "/tmp/",
  "/private/tmp/",
  "/var/folders/",
  "/private/var/folders/",
  "~/Library/Application Support/",
  "${userHome}/AppData/Local/Temp/",
  "${userHome}/AppData/Roaming/"
],
"workspaceExternalFileIndicator.externalFolders": [
  "./dist/",
  "./.build/"
]
```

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

- `workspaceExternalFileIndicator.background` (default: `#cca70029` for dark themes, `#cca7003d` for light themes, `#00000000` (transparent, i.e. off) for high contrast themes)\
  Line background color. Use a translucent color so that text and other highlights stay visible.
- `workspaceExternalFileIndicator.overviewRuler` (default: `editorOverviewRuler.warningForeground`)\
  Overview ruler color.
