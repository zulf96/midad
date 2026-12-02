export function createPanelGroup(root, panels) {
  const activate = (key) => {
    Object.entries(panels).forEach(([k, el]) => el && el.classList.toggle('active', k === key));
  };
  if (root && root.addEventListener) {
    root.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-panel-tab]');
      if (tab) activate(tab.dataset.panelTab);
    });
  }
  return { activate };
}
