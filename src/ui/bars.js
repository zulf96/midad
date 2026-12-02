/* شريط الأدوات الجديد: يمرّر الأوامر إلى أدوات المحرر الموجودة */
(function initFormatBar() {
  const bar = document.querySelector('#formatBar');
  const rail = document.querySelector('#editorToolbar');
  if (!bar || !rail) return;
  bar.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const key = ['cmd','block','align','tc','hl','indent','dir','fsStep'].find(k => b.dataset[k]);
    if (!key) return;
    const sel = '[data-' + key + '="' + b.dataset[key] + '"]';
    /* بعض الأوامر (الألوان والتظليل) موجودة في الشريط السريع لا في لوحة الأدوات */
    const src = rail.querySelector(sel) || document.querySelector('#quickBar ' + sel);
    if (src) src.click();
  });
  const header = document.querySelector('#editorHeader .header-actions');
  if (header) {
    const btn = document.createElement('button');
    btn.className = 'icon-btn';
    btn.id = 'toolsToggleBtn';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'إظهار أو إخفاء لوحة الأدوات');
    btn.setAttribute('aria-pressed', 'false');
    btn.title = 'إظهار أو إخفاء لوحة الأدوات';
    btn.innerHTML = '<svg aria-hidden="true"><use href="#i-grid"/></svg>';
    header.prepend(btn);
    btn.addEventListener('click', () => {
      const open = document.body.classList.toggle('tools-open');
      if (open) document.body.classList.remove('nav-open');
      btn.setAttribute('aria-pressed', String(open));
      document.querySelector('#settingsToggleBtn')?.setAttribute('aria-expanded', 'false');
      try { localStorage.setItem('midad.toolsOpen', open ? '1' : '0'); } catch (err) {}
    });
    try { if (localStorage.getItem('midad.toolsOpen') === '1') { document.body.classList.add('tools-open'); btn.setAttribute('aria-pressed', 'true'); } } catch (err) {}
  }
})();
