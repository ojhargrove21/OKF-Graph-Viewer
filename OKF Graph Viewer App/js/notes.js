async function createNewNote() {
  const els = OKF.els;
  const state = OKF.state;

  const rawName = els.newNoteName.value.trim();

  if (!rawName) {
    alert("Enter a note name.");
    return;
  }

  const folderPath = els.newNoteFolder.value || "";
  const dir = state.folderHandles.get(folderPath);

  if (!dir) {
    alert("Could not find folder handle.");
    return;
  }

  const name = rawName.match(/\.(md|markdown)$/i) ? rawName : rawName + ".md";
  const handle = await dir.getFileHandle(name, { create: true });
  const file = await handle.getFile();

  if (file.size === 0) {
    const title = name.replace(/\.(md|markdown)$/i, "");
    const body = els.newNoteBody.value.trim();
    const content = `---\ntitle: ${title}\ncreated: ${new Date().toISOString()}\n---\n\n# ${title}\n\n${body}\n`;

    await writeFile(handle, content);
  } else if (els.newNoteBody.value.trim()) {
    const ok = confirm("That note already exists. Append the typed text to it?");

    if (ok) {
      const existing = await file.text();
      await writeFile(handle, existing.trimEnd() + "\n\n" + els.newNoteBody.value.trim() + "\n");
    }
  }

  els.newNoteName.value = "";
  els.newNoteBody.value = "";

  await loadFromRoot();
}
