function syncSelectedMarkdownFromCy() {
  const state = OKF.state;
  const cy = state.cy;
  if (!cy) return;

  state.selectedMd = cy.nodes(":selected")
    .filter(n => n.data("type") === "file" && isMarkdownPath(n.data("path")))
    .map(n => n.data("path"));

  updateSelectedText();
}

function updateSelectedText() {
  const state = OKF.state;
  const els = OKF.els;

  if (!state.selectedMd.length) {
    els.selectedText.textContent = "No Markdown files selected.";
    return;
  }

  els.selectedText.textContent = "Selected: " + state.selectedMd.join(" → ");
}

async function createSelectedLink(bothWays) {
  const state = OKF.state;
  syncSelectedMarkdownFromCy();

  if (state.selectedMd.length !== 2) {
    alert("Select exactly 2 Markdown files. Tip: Ctrl-click two .md file nodes, or box-select two .md nodes.");
    return;
  }

  await createLinkByPath(state.selectedMd[0], state.selectedMd[1]);

  if (bothWays) {
    await createLinkByPath(state.selectedMd[1], state.selectedMd[0]);
  }

  state.selectedMd = [];
  updateSelectedText();
  OKF.els.linkContextInput.value = "";
  await loadFromRoot();
}

async function createLinkByIds(sourceId, targetId, bothWays) {
  const state = OKF.state;
  const source = state.cy.getElementById(sourceId).data();
  const target = state.cy.getElementById(targetId).data();

  if (!source.path || !target.path || !isMarkdownPath(source.path) || !isMarkdownPath(target.path)) {
    alert("Only Markdown file nodes can be linked.");
    return;
  }

  await createLinkByPath(source.path, target.path);

  if (bothWays) {
    await createLinkByPath(target.path, source.path);
  }

  await loadFromRoot();
}

async function createLinkByPath(sourcePath, targetPath) {
  const sourceHandle = OKF.state.fileHandles.get(sourcePath);
  if (!sourceHandle) throw new Error("Could not find source handle.");

  const sourceFile = await sourceHandle.getFile();
  let text = await sourceFile.text();

  const linkPath = normalizePath(targetPath);
  const okfLink = `(${linkPath})`;

  if (text.includes(okfLink)) {
    alert("These files already appear to be linked.");
    return;
  }

  const type = (OKF.els.linkTypeInput?.value || "Related").trim();
  const context = (OKF.els.linkContextInput?.value || "").trim();

  let linkBlock = "";

  if (context) {
    linkBlock = `${type}: ${context}\n${okfLink}`;
  } else {
    linkBlock = `${type}: ${okfLink}`;
  }

  text = text.trimEnd() + `\n\n${linkBlock}\n`;
  await writeFile(sourceHandle, text);
}

async function deleteSelectedEdge() {
  const state = OKF.state;
  const edge = state.selectedEle && state.selectedEle.isEdge && state.selectedEle.isEdge()
    ? state.selectedEle
    : state.cy ? state.cy.edges(":selected").first() : null;

  if (!edge || !edge.length) {
    alert("Select an edge first.");
    return;
  }

  const d = edge.data();

  if (d.kind !== "reference") {
    alert("Only file reference edges can be deleted from Markdown content.");
    return;
  }

  const source = state.cy.getElementById(d.source).data();
  const target = state.cy.getElementById(d.target).data();

  if (!source.path || !target.path) return;

  await removeLinkFromFile(source.path, target.path);
  await loadFromRoot();
}

async function removeLinkFromFile(sourcePath, targetPath) {
  const handle = OKF.state.fileHandles.get(sourcePath);
  if (!handle) return;

  const file = await handle.getFile();
  let text = await file.text();

  const linkPath = normalizePath(targetPath);
  const targetBase = basename(targetPath).replace(/\.(md|markdown)$/i, "");
  const rel = makeRelative(dirname(sourcePath), targetPath);

  const patterns = [
    new RegExp(`\\n?\\s*\\(${escapeRegExp(linkPath)}\\)\\s*`, "g"),
    new RegExp(`\\n?\\s*\\(${escapeRegExp(rel)}\\)\\s*`, "g"),
    new RegExp(`\\n?\\s*\\[[^\\]]*\\]\\(${escapeRegExp(linkPath)}\\)\\s*`, "g"),
    new RegExp(`\\n?\\s*\\[[^\\]]*\\]\\(${escapeRegExp(rel)}\\)\\s*`, "g"),
    new RegExp(`\\n?\\s*\\[\\[${escapeRegExp(targetBase)}\\]\\]\\s*`, "g")
  ];

  for (const p of patterns) text = text.replace(p, "\n");

  await writeFile(handle, text.trimEnd() + "\n");
}
