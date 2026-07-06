function redraw() {
  const state = OKF.state;

  if (!window.cytoscape) {
    alert("Cytoscape is not loaded. Run scripts/download-vendor.ps1 or copy the vendor files into /vendor.");
    return;
  }

  if (window.cytoscapeFcose) cytoscape.use(window.cytoscapeFcose);
  if (window.cytoscapeEdgehandles) cytoscape.use(window.cytoscapeEdgehandles);

  const cy = cytoscape({
  container: $("cy"),
  elements: [...state.nodes, ...state.edges],
  wheelSensitivity: 0.18,
  selectionType: "additive",
  boxSelectionEnabled: true,
  autounselectify: false,
  autoungrabify: false,
  minZoom: 0.08,
  maxZoom: 3.5,
  style: graphStyles()
});

  state.cy = cy;

  setupCyEvents(cy);
  setupEdgeHandles(cy);

  const loaded = loadLayout(false);
  if (!loaded) runLayout();

  cy.fit(undefined, 60);
}

function graphStyles() {
  return [
    {
      selector: "node",
      style: {
        "label": "data(label)",
        "font-size": 11,
        "color": "#e5e7eb",
        "text-outline-color": "#0b1020",
        "text-outline-width": 2,
        "text-valign": "center",
        "text-halign": "center",
        "width": 28,
        "height": 28,
        "background-color": "#a78bfa",
        "border-width": 1,
        "border-color": "#e5e7eb",
        "overlay-opacity": 0
      }
    },
    {
      selector: "node[type='folder']",
      style: {
        "shape": "round-rectangle",
        "background-color": "#0f172a",
        "border-color": "#38bdf8",
        "border-width": 2,
        "padding": 18,
        "text-valign": "top",
        "text-halign": "center",
        "font-size": 12
      }
    },
    {
      selector: "node[type='tag']",
      style: {
        "shape": "hexagon",
        "width": 34,
        "height": 34,
        "background-color": "#10b981"
      }
    },
    {
      selector: "node[type='data']",
      style: {
        "shape": "diamond",
        "background-color": "#f59e0b"
      }
    },
    {
      selector: "edge",
      style: {
        "width": 1.5,
        "line-color": "#64748b",
        "target-arrow-color": "#64748b",
        "target-arrow-shape": "triangle",
        "curve-style": "bezier",
        "arrow-scale": .8,
        "label": "",
        "font-size": 9,
        "color": "#cbd5e1",
        "text-background-color": "#020617",
        "text-background-opacity": .75,
        "text-background-padding": 2
      }
    },
    {
      selector: "edge[kind='tagged']",
      style: {
        "line-color": "#10b981",
        "target-arrow-color": "#10b981",
        "line-style": "dotted"
      }
    },
    {
      selector: ":selected",
      style: {
        "border-color": "#facc15",
        "border-width": 4,
        "line-color": "#facc15",
        "target-arrow-color": "#facc15"
      }
    },
    {
      selector: ".hidden",
      style: { "display": "none" }
    }
  ];
}

function setupCyEvents(cy) {
  cy.on("tap", "node", evt => {
  const node = evt.target;
  const original = evt.originalEvent || {};

  OKF.state.selectedEle = node;

  if (!original.ctrlKey && !original.shiftKey && !original.metaKey) {
    cy.nodes().unselect();
    node.select();
  }

  showDetails(node);
  syncSelectedMarkdownFromCy();
});

  cy.on("select unselect", "node", () => {
    syncSelectedMarkdownFromCy();
  });

  cy.on("tap", "edge", evt => {
    OKF.state.selectedEle = evt.target;
    showDetails(evt.target);
  });

  cy.on("dbltap", "node", evt => {
    const d = evt.target.data();
    if (d.type === "file" || d.type === "data") openFileByPath(d.path);
  });

  cy.on("mouseover", "node, edge", evt => showTooltip(evt));
  cy.on("mousemove", "node, edge", evt => moveTooltip(evt.originalEvent));
  cy.on("mouseout", "node, edge", () => hideTooltip());

  cy.on("cxttap", "node, edge", evt => {
    evt.originalEvent.preventDefault();
    OKF.state.contextEle = evt.target;
    showContextMenu(evt.originalEvent.clientX, evt.originalEvent.clientY, evt.target);
  });
}

function setupEdgeHandles(cy) {
  if (!cy.edgehandles) return;

  window.okfEdgeHandles = cy.edgehandles({
    preview: true,
    hoverDelay: 150,
    handleNodes: "node[type='file']",
    handleSize: 10,
    handleColor: "#facc15",
    edgeType: () => "flat",
    loopAllowed: () => false,
    complete: async (sourceNode, targetNode) => {
      if (sourceNode.id() === targetNode.id()) return;
      await createLinkByIds(sourceNode.id(), targetNode.id(), false);
    }
  });
}

function runLayout() {
  const cy = OKF.state.cy;
  if (!cy) return;

  const hasFcose = !!cytoscape("layout", "fcose");
  const layoutName = hasFcose ? "fcose" : "cose";

  cy.layout({
    name: layoutName,
    quality: "default",
    randomize: true,
    animate: true,
    animationDuration: 600,
    fit: true,
    padding: 60,
    nodeDimensionsIncludeLabels: true,
    idealEdgeLength: edge => edge.data("kind") === "reference" ? 130 : 70,
    nodeRepulsion: 6500,
    gravity: .25,
    numIter: 2500
  }).run();
}

function saveLayout() {
  const state = OKF.state;
  const cy = state.cy;

  if (!cy) return;

  const positions = {};
  cy.nodes().forEach(n => {
    positions[n.id()] = n.position();
  });

  localStorage.setItem(state.layoutKey + "::" + state.rootName, JSON.stringify(positions));
  setStatus("Layout saved in this browser.");
}

function loadLayout(showMessage = true) {
  const state = OKF.state;
  const cy = state.cy;

  if (!cy || !state.rootName) return false;

  const raw = localStorage.getItem(state.layoutKey + "::" + state.rootName);
  if (!raw) return false;

  try {
    const positions = JSON.parse(raw);
    let applied = 0;

    cy.nodes().forEach(n => {
      if (positions[n.id()]) {
        n.position(positions[n.id()]);
        applied++;
      }
    });

    if (showMessage) setStatus(`Loaded saved positions for ${applied} nodes.`);
    return applied > 0;
  } catch {
    return false;
  }
}

function applyFilters() {
  const cy = OKF.state.cy;
  if (!cy) return;

  const q = OKF.els.searchBox.value.trim().toLowerCase();
  const folder = OKF.els.folderFilter.value;

  cy.elements().removeClass("hidden");

  const matchedNodes = cy.nodes().filter(n => {
    const d = n.data();

    const searchText = [
      d.label,
      d.path,
      d.folder,
      d.type,
      JSON.stringify(d.metadata || {})
    ].join(" ").toLowerCase();

    const matchesSearch = !q || searchText.includes(q);

    const matchesFolder =
      !folder ||
      d.type === "folder" ||
      (d.path || "").startsWith(folder) ||
      (d.folder || "").startsWith(folder);

    return matchesSearch && matchesFolder;
  });

  if (q || folder) {
    cy.elements().addClass("hidden");

    matchedNodes.removeClass("hidden");

    // Keep parent folders visible so matching files inside them can appear.
    matchedNodes.forEach(n => {
      let parent = n.parent();
      while (parent && parent.length) {
        parent.removeClass("hidden");
        parent = parent.parent();
      }
    });

    // Show edges only when both ends are visible.
    cy.edges().forEach(e => {
      if (!e.source().hasClass("hidden") && !e.target().hasClass("hidden")) {
        e.removeClass("hidden");
      }
    });
  }

  updateVisibleFileList();
}
