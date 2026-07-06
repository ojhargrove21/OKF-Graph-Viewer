function initElements() {
  OKF.els = {
    openBtn: $("openBtn"),
    linkTypeInput: $("linkTypeInput"),
    linkContextInput: $("linkContextInput"),
    refreshBtn: $("refreshBtn"),
    fitBtn: $("fitBtn"),
    status: $("status"),
    searchBox: $("searchBox"),
    folderFilter: $("folderFilter"),
    clearFilterBtn: $("clearFilterBtn"),
    showAllBtn: $("showAllBtn"),
    selectedText: $("selectedText"),
    createLinkBtn: $("createLinkBtn"),
    createBacklinkBtn: $("createBacklinkBtn"),
    newNoteName: $("newNoteName"),
    newNoteFolder: $("newNoteFolder"),
    newNoteBody: $("newNoteBody"),
    newNoteBtn: $("newNoteBtn"),
    list: $("list"),
    details: $("details"),
    metadataBox: $("metadataBox"),
    copyMetaBtn: $("copyMetaBtn"),
    backlinks: $("backlinks"),
    openSelectedBtn: $("openSelectedBtn"),
    removeSelectedEdgeBtn: $("removeSelectedEdgeBtn"),
    tooltip: $("tooltip"),
    contextMenu: $("contextMenu")
  };
}
function updateVisibleFileList() {
  const cy = OKF.state.cy;
  if (!cy) return;

  const visibleFiles = cy.nodes()
    .filter(n =>
      !n.hasClass("hidden") &&
      n.data("type") === "file"
    )
    .map(n => n.data("path"))
    .sort();

  OKF.els.list.innerHTML = visibleFiles.map(path =>
    `<div class="fileRow" onclick="focusPath('${escapeAttr(path)}')" title="${escapeAttr(path)}">${escapeHtml(path)}</div>`
  ).join("");
}
function bindUi() {
  const els = OKF.els;
  const state = OKF.state;

  els.openBtn.addEventListener("click", openFolder);
  els.refreshBtn.addEventListener("click", () => state.rootHandle && loadFromRoot());
  els.fitBtn.addEventListener("click", () => state.cy && state.cy.fit(undefined, 60));
 

  els.searchBox.addEventListener("input", applyFilters);
  els.folderFilter.addEventListener("change", applyFilters);

  els.clearFilterBtn.addEventListener("click", () => {
    els.searchBox.value = "";
    els.folderFilter.value = "";
    applyFilters();
  });

  els.showAllBtn.addEventListener("click", () => {
    if (state.cy) {
  state.cy.elements().removeClass("hidden");
  renderFileList();
}
  });

  els.createLinkBtn.addEventListener("click", () => createSelectedLink(false));
  els.createBacklinkBtn.addEventListener("click", () => createSelectedLink(true));
  els.newNoteBtn.addEventListener("click", createNewNote);

  els.copyMetaBtn.addEventListener("click", () => {
    navigator.clipboard.writeText(els.metadataBox.value || "");
  });

  

  document.addEventListener("click", () => hideContextMenu());
}

function populateControls() {
  const state = OKF.state;
  const els = OKF.els;

  const folders = [...state.folders.values()].sort((a, b) => a.path.localeCompare(b.path));

  els.folderFilter.innerHTML = `<option value="">All folders</option>` +
    folders.map(f => `<option value="${escapeAttr(f.path)}">${escapeHtml(f.path || "/")}</option>`).join("");

  els.newNoteFolder.innerHTML =
    folders.map(f => `<option value="${escapeAttr(f.path)}">${escapeHtml(f.path || "/")}</option>`).join("");
}

function renderFileList() {
  const files = OKF.state.files.slice().sort((a, b) => a.path.localeCompare(b.path));

  OKF.els.list.innerHTML = files.map(f =>
    `<div class="fileRow" onclick="focusPath('${escapeAttr(f.path)}')" title="${escapeAttr(f.path)}">${escapeHtml(f.path)}</div>`
  ).join("");
}

window.focusPath = function(path) {
  const cy = OKF.state.cy;
  if (!cy) return;

  const node = cy.getElementById(fileId(path));

  if (!node.length) return;

  cy.center(node);
  node.select();
  showDetails(node);
};

function showDetails(ele) {
  if (!ele) return;

  const d = ele.data();
  const els = OKF.els;

  if (ele.isNode()) {
    els.details.innerHTML = `
      <div><b>${escapeHtml(d.label || d.id)}</b></div>
      <div>Type: ${escapeHtml(d.type || "")}</div>
      <div>Path: ${escapeHtml(d.path || "")}</div>
    `;

    els.metadataBox.value = JSON.stringify(d.metadata || {}, null, 2);
    updateBacklinks(d.path);
  } else {
    els.details.innerHTML = `
      <div><b>Edge</b></div>
      <div>Kind: ${escapeHtml(d.kind || "")}</div>
      <div>Source: ${escapeHtml(nodeLabel(d.source))}</div>
      <div>Target: ${escapeHtml(nodeLabel(d.target))}</div>
    `;

    els.metadataBox.value = JSON.stringify(d, null, 2);
    els.backlinks.textContent = "Select a Markdown file.";
  }
}

function updateBacklinks(path) {
  const state = OKF.state;
  const els = OKF.els;

  if (!path || !isMarkdownPath(path)) {
    els.backlinks.textContent = "Select a Markdown file.";
    return;
  }

  const id = fileId(path);
  const backlinks = state.edges
    .filter(e => e.data.kind === "reference" && e.data.target === id)
    .map(e => {
      const n = state.cy.getElementById(e.data.source);
      return n.length ? n.data("path") : e.data.source;
    });

  els.backlinks.innerHTML = backlinks.length
    ? backlinks.map(x => `<div class="fileRow" onclick="focusPath('${escapeAttr(x)}')">${escapeHtml(x)}</div>`).join("")
    : "<span class='small'>No backlinks found.</span>";
}

async function openSelectedFile() {
  const state = OKF.state;

  const ele = state.selectedEle && state.selectedEle.isNode && state.selectedEle.isNode()
    ? state.selectedEle
    : state.cy ? state.cy.nodes(":selected").first() : null;

  if (!ele || !ele.length) {
    alert("Select a file node first.");
    return;
  }

  const d = ele.data();

  if (d.path) await openFileByPath(d.path);
}

function showTooltip(evt) {
  const d = evt.target.data();
  let text = "";

  if (evt.target.isNode()) {
    text =
      `${d.label}\nType: ${d.type}\nPath: ${d.path || "/"}\n\n` +
      JSON.stringify(d.metadata || {}, null, 2);
  } else {
    text =
      `Edge\nKind: ${d.kind}\n${nodeLabel(d.source)} → ${nodeLabel(d.target)}`;
  }

  OKF.els.tooltip.textContent = text;
  OKF.els.tooltip.style.display = "block";
  moveTooltip(evt.originalEvent);
}

function moveTooltip(ev) {
  OKF.els.tooltip.style.left = ev.clientX + 14 + "px";
  OKF.els.tooltip.style.top = ev.clientY + 14 + "px";
}

function hideTooltip() {
  OKF.els.tooltip.style.display = "none";
}

function showContextMenu(x, y, ele) {
  const state = OKF.state;
  const els = OKF.els;
  const d = ele.data();
  const items = [];

  if (ele.isNode()) {
    if (d.type === "file" || d.type === "data") {
      items.push(`<button data-action="open">Open file</button>`);
    }

    if (d.type === "file") {
      items.push(`<button data-action="select">Select for linking</button>`);
    }

    items.push(`<button data-action="focus">Focus</button>`);
  } else if (ele.isEdge()) {
    items.push(`<button data-action="delete-edge">Delete edge/link</button>`);
  }

  els.contextMenu.innerHTML = items.join("");
  els.contextMenu.style.display = "block";
  els.contextMenu.style.left = x + "px";
  els.contextMenu.style.top = y + "px";

  els.contextMenu.querySelectorAll("button").forEach(btn => {
    btn.addEventListener("click", async e => {
      e.stopPropagation();

      const action = btn.dataset.action;
      hideContextMenu();

      if (action === "open") await openFileByPath(d.path);

      if (action === "select") {
        if (ele.selected()) ele.unselect();
        else ele.select();

        syncSelectedMarkdownFromCy();
      }

      if (action === "focus") {
        state.cy.center(ele);
        state.cy.zoom({ level: 1.2, position: ele.position() });
      }

      if (action === "delete-edge") {
        state.selectedEle = ele;
        await deleteSelectedEdge();
      }
    });
  });
}

function hideContextMenu() {
  OKF.els.contextMenu.style.display = "none";
}
