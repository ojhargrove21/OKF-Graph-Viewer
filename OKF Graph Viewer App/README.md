# OKF Graph Editor

A local-first Google/Open Knowledge Format style Markdown graph editor.

This project keeps the Cytoscape-based version, but removes CDN references from `index.html`.

## What this includes

- Modular app source in `js/`
- Styling in `css/app.css`
- Local-only vendor references in `index.html`
- OKF-style Markdown path links:

```md
(folder/subfolder/test3.md)
```


## Run

Open `index.html` in Chrome or Edge.

The app uses the browser File System Access API, so Chrome/Edge are recommended.

## Current features

- Read a local OKF/Markdown folder recursively
- Show folder grouping as compound graph nodes
- Show Markdown files as nodes
- Show tags as nodes
- Parse front matter between `---`
- Hover to view metadata
- Double-click to open a file
- Ctrl-click/select two Markdown files and create a link
- Link format is `(folder/subfolder/file.md)`
- Create new notes with body text
- Delete file-to-file reference edges and remove the matching Markdown link
- Save/load graph layout in browser local storage

