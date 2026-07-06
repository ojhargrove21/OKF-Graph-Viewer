document.addEventListener("DOMContentLoaded", () => {
  initElements();
  bindUi();

  if (!window.cytoscape) {
    setStatus("Vendor files missing. Run scripts/download-vendor.ps1 or copy files into /vendor.");
  }
});
