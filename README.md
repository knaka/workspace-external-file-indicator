# Workspace External File Indicator

Shows a warning-colored item in the status bar while the active editor shows a file that is outside the current workspace folders, so that you don't edit such a file by accident.

The check uses the active tab of the editor area, so it also covers image previews, custom editors, notebooks and diff editors (the modified side). Only files on disk are checked; untitled buffers, Git revisions and other virtual documents are never treated as outside the workspace.

Hover the item to see the path of the file.
