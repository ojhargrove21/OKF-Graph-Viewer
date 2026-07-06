function $(id) {
  return document.getElementById(id);
}

function folderId(path) {
  return "folder::" + (path || "");
}

function fileId(path) {
  return "file::" + path;
}

function tagId(tag) {
  return "tag::" + tag.toLowerCase();
}

function getExt(name) {
  return (name.split(".").pop() || "").toLowerCase();
}

function basename(path) {
  return path.split("/").pop();
}

function dirname(path) {
  const p = path.split("/");
  p.pop();
  return p.join("/");
}

function isMarkdownPath(path) {
  return /\.(md|markdown)$/i.test(path || "");
}

function stripQuotes(s) {
  return String(s).replace(/^['"]|['"]$/g, "");
}

function normalizePath(p) {
  const out = [];
  for (const part of String(p).replace(/\\/g, "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return out.join("/");
}

function makeRelative(fromFolder, toPath) {
  const from = normalizePath(fromFolder).split("/").filter(Boolean);
  const to = normalizePath(toPath).split("/").filter(Boolean);

  while (from.length && to.length && from[0] === to[0]) {
    from.shift();
    to.shift();
  }

  return "../".repeat(from.length) + to.join("/");
}

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttr(s) {
  return escapeHtml(s).replaceAll("'", "&#39;");
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function setStatus(text) {
  OKF.els.status.textContent = text;
}

function nodeLabel(id) {
  const cy = OKF.state.cy;
  if (!cy) return id;
  const n = cy.getElementById(id);
  return n.length ? (n.data("path") || n.data("label") || id) : id;
}
