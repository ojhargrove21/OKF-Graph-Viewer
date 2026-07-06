function parseMetadata(text, ext) {
  const meta = {};

  const fm = text.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  if (fm) {
    meta._frontMatterRaw = fm[1].trimEnd();
    Object.assign(meta, parseFrontMatterBlock(fm[1]));
  }

  if (ext === "json") {
    try {
      const obj = JSON.parse(text);
      if (obj && typeof obj === "object") {
        Object.assign(meta, obj.metadata && typeof obj.metadata === "object" ? obj.metadata : obj);
      }
    } catch {}
  }

  const title = text.match(/^#\s+(.+)$/m);
  if (title && !meta.title) meta.title = title[1].trim();

  return meta;
}

function parseFrontMatterBlock(block) {
  const meta = {};
  const lines = block.replace(/\r/g, "").split("\n");
  let currentKey = null;

  for (const rawLine of lines) {
    const line = rawLine.replace(/\t/g, "  ");
    if (!line.trim() || line.trim().startsWith("#")) continue;

    const keyMatch = line.match(/^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/);
    if (keyMatch && !line.startsWith(" ")) {
      currentKey = keyMatch[1].trim();
      const value = keyMatch[2].trim();

      if (value === "") meta[currentKey] = "";
      else meta[currentKey] = parseYamlValue(value);

      continue;
    }

    const listMatch = line.match(/^\s*-\s*(.*)$/);
    if (currentKey && listMatch) {
      if (!Array.isArray(meta[currentKey])) {
        meta[currentKey] = meta[currentKey] ? [meta[currentKey]] : [];
      }
      meta[currentKey].push(parseYamlValue(listMatch[1].trim()));
      continue;
    }

    if (currentKey) {
      const extra = line.trimEnd();

      if (Array.isArray(meta[currentKey])) {
        meta[currentKey].push(extra.trim());
      } else if (meta[currentKey]) {
        meta[currentKey] = String(meta[currentKey]) + "\n" + extra;
      } else {
        meta[currentKey] = extra.trim();
      }
    }
  }

  return meta;
}

function parseYamlValue(value) {
  value = stripQuotes(value.trim());

  if (/^\[.*\]$/.test(value)) {
    return value.slice(1, -1)
      .split(",")
      .map(x => stripQuotes(x.trim()))
      .filter(Boolean);
  }

  if (/^(true|false)$/i.test(value)) return /^true$/i.test(value);
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);

  return value;
}

function extractLinks(text) {
  const links = new Set();

  // User OKF format: (folder/subfolder/file.md)
  for (const m of text.matchAll(/\(([^)\n]+?\.(?:md|markdown))\)/gi)) {
    const ref = m[1].trim();
    if (!ref.startsWith("http") && !ref.startsWith("mailto:")) links.add(ref);
  }

  // Tolerate normal Markdown links: [label](folder/file.md)
  for (const m of text.matchAll(/\[[^\]]*\]\(([^)]+?\.(?:md|markdown))\)/gi)) {
    const ref = m[1].trim();
    if (!ref.startsWith("http") && !ref.startsWith("mailto:")) links.add(ref);
  }

  // Tolerate wiki links, but do not write new links this way.
  for (const m of text.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g)) {
    links.add(m[1].trim());
  }

  // Tolerate metadata arrays.
  for (const m of text.matchAll(/(?:links?|references?|related)\s*:\s*\[([^\]]+)\]/gi)) {
    m[1].split(",").forEach(x => {
      const v = stripQuotes(x.trim());
      if (v) links.add(v);
    });
  }

  return [...links].filter(Boolean);
}

function extractTags(text, meta) {
  const tags = new Set();

  for (const m of text.matchAll(/(^|\s)#([a-zA-Z0-9/_-]+)/g)) {
    tags.add(m[2]);
  }

  const raw = meta.tags || meta.tag;

  if (raw) {
    if (Array.isArray(raw)) {
      raw.forEach(t => tags.add(String(t).replace(/^#/, "")));
    } else {
      String(raw).replace(/^\[|\]$/g, "").split(",").forEach(t => {
        const cleaned = stripQuotes(t.trim()).replace(/^#/, "");
        if (cleaned) tags.add(cleaned);
      });
    }
  }

  return [...tags];
}

function resolveRef(ref, currentFolder) {
  const state = OKF.state;
  ref = decodeURIComponent(ref).replace(/\\/g, "/").split("#")[0].trim();
  if (!ref) return null;

  const candidates = [
    normalizePath(ref),
    normalizePath(currentFolder + "/" + ref),
    normalizePath(ref + ".md"),
    normalizePath(ref + ".markdown"),
    normalizePath(currentFolder + "/" + ref + ".md"),
    normalizePath(currentFolder + "/" + ref + ".markdown")
  ];

  for (const c of candidates) {
    const found = state.files.find(f => normalizePath(f.path) === c);
    if (found) return found;
  }

  const base = basename(ref).replace(/\.(md|markdown)$/i, "").toLowerCase();

  return state.files.find(f =>
    basename(f.path).replace(/\.(md|markdown)$/i, "").toLowerCase() === base
  ) || null;
}
