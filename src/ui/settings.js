/* زر واضح لعرض لوحة إعدادات المستند */
(function initSettingsButton() {
  const header = document.querySelector('#editorHeader .header-actions');
  const sidebar = document.querySelector('#editorSidebar');
  if (!header || !sidebar) return;
  const btn = document.createElement('button');
  btn.className = 'btn btn-ghost settings-toggle';
  btn.id = 'settingsToggleBtn';
  btn.type = 'button';
  btn.setAttribute('aria-controls', 'editorSidebar');
  btn.setAttribute('aria-expanded', 'false');
  btn.title = 'إعدادات المستند';
  btn.innerHTML = '<svg aria-hidden="true"><use href="#i-menu"/></svg><span class="btn-text">إعدادات المستند</span>';
  header.prepend(btn);
  const sync = () => {
    const open = document.body.classList.contains('nav-open');
    btn.setAttribute('aria-expanded', String(open));
  };
  btn.addEventListener('click', () => {
    const open = document.body.classList.toggle('nav-open');
    if (open) {
      document.body.classList.remove('tools-open');
      document.querySelector('#toolsToggleBtn')?.setAttribute('aria-pressed', 'false');
    }
    sync();
  });
  document.addEventListener('click', (event) => {
    if (!event.target || typeof event.target.closest !== 'function') return;
    if (!sidebar.contains(event.target) && !btn.contains(event.target) && document.body.classList.contains('nav-open')) {
      document.body.classList.remove('nav-open');
      sync();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.body.classList.contains('nav-open')) {
      document.body.classList.remove('nav-open');
      sync();
    }
  });
  sync();
})();
