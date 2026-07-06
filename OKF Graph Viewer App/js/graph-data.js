function buildGraphData() {
  const state = OKF.state;
  const nodes = [];
  const edges = [];
  const seenEdges = new Set();
  const seenTags = new Set();

  for (const folder of state.folders.values()) {
    nodes.push({
      data: {
        id: folder.id,
        label: folder.label || state.rootName || "root",
        type: "folder",
        path: folder.path,
        parent: folder.parent === null ? undefined : folderId(folder.parent),
        metadata: { path: folder.path || "/" }
      }
    });
  }

  for (const file of state.files) {
    nodes.push({
      data: {
        id: fileId(file.path),
        label: file.name,
        type: file.type === "markdown" ? "file" : "data",
        path: file.path,
        folder: file.folder,
        parent: folderId(file.folder),
        metadata: file.metadata
      }
    });

    const refs = extractLinks(file.text);

    for (const ref of refs) {
      const target = resolveRef(ref, file.folder);

      if (target) {
        addEdge(edges, seenEdges, fileId(file.path), fileId(target.path), "reference", "links to", {
          refText: ref
        });
      }
    }

    const tags = extractTags(file.text, file.metadata);

    for (const tag of tags) {
      const tid = tagId(tag);

      if (!seenTags.has(tid)) {
        seenTags.add(tid);
        nodes.push({
          data: {
            id: tid,
            label: "#" + tag,
            type: "tag",
            path: tag,
            metadata: { tag }
          }
        });
      }

      addEdge(edges, seenEdges, fileId(file.path), tid, "tagged", "tagged");
    }
  }

  state.nodes = nodes;
  state.edges = edges;
}

function addEdge(edges, seen, source, target, kind, label, extra = {}) {
  if (!source || !target || source === target) return;

  const id = `${kind}::${source}::${target}`;

  if (seen.has(id)) return;

  seen.add(id);
  edges.push({ data: { id, source, target, kind, label, ...extra } });
}
