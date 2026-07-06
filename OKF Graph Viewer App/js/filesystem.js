async function openFolder() {
  const state = OKF.state;

  if (!window.showDirectoryPicker) {
    alert("This requires Chrome or Edge because it uses the File System Access API.");
    return;
  }

  state.rootHandle = await window.showDirectoryPicker({ mode: "readwrite" });
  state.rootName = state.rootHandle.name;

  await loadFromRoot();
}

async function loadFromRoot() {
  const state = OKF.state;

  setStatus("Reading folder...");

  state.files = [];
  state.folders.clear();
  state.fileHandles.clear();
  state.folderHandles.clear();

  state.folderHandles.set("", state.rootHandle);
  state.folders.set("", {
    id: folderId(""),
    label: state.rootName || "root",
    path: "",
    parent: null
  });

  await walkDirectory(state.rootHandle, "");

  buildGraphData();
  populateControls();
  renderFileList();
  redraw();

  setStatus(`${state.files.length} files, ${state.folders.size} folders, ${state.edges.length} links.`);
}

async function walkDirectory(dirHandle, path) {
  const state = OKF.state;

  for await (const [name, handle] of dirHandle.entries()) {
    const fullPath = path ? `${path}/${name}` : name;

    if (handle.kind === "directory") {
      state.folders.set(fullPath, {
        id: folderId(fullPath),
        label: name,
        path: fullPath,
        parent: path
      });

      state.folderHandles.set(fullPath, handle);
      await walkDirectory(handle, fullPath);
    } else {
      const ext = getExt(name);
      if (!["md", "markdown", "json", "yaml", "yml", "txt"].includes(ext)) continue;

      const file = await handle.getFile();
      const text = await file.text();

      const item = {
        type: ext === "md" || ext === "markdown" ? "markdown" : ext,
        name,
        path: fullPath,
        folder: path,
        ext,
        text,
        handle,
        metadata: parseMetadata(text, ext)
      };

      state.files.push(item);
      state.fileHandles.set(fullPath, handle);
    }
  }
}

async function writeFile(handle, text) {
  if (!handle.createWritable) {
    throw new Error("Browser did not grant write access.");
  }

  const writable = await handle.createWritable();
  await writable.write(text);
  await writable.close();
}

async function openFileByPath(path) {
  const handle = OKF.state.fileHandles.get(path);
  if (!handle) return;

  const file = await handle.getFile();
  const url = URL.createObjectURL(file);

  window.open(url, "_blank");
}
