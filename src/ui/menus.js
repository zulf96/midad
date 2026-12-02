/* أزرار الأوامر: بديل شريط القوائم، مرتبة كمجموعات حسب العمل */
(function initQuickActions() {
  const rail = document.querySelector('#editorToolbar');
  if (!rail) return;
  const strip = document.querySelector('#menuStrip');
  if (strip) strip.remove();
  const groups = [
    ['ملف', [
      ['#newDocBtn', 'مستند جديد', 'i-plus'],
      ['#importBtn', 'استيراد', 'i-upload'],
      ['[data-tool="save"]', 'حفظ', 'i-check'],
      ['#exportBtn', 'تصدير', 'i-download'],
      ['[data-tool="print"]', 'طباعة', 'i-printer']
    ]],
    ['تحرير', [
      ['[data-cmd="undo"]', 'تراجع', 'i-undo'],
      ['[data-cmd="redo"]', 'إعادة', 'i-redo'],
      ['#findBtn', 'بحث', 'i-search']
    ]],
    ['عرض', [
      ['#rulerBtn', 'مسطرة', 'i-ruler'],
      ['#previewBtn', 'معاينة', 'i-eye'],
      ['#zoomOutBtn', 'تصغير', '', '−'],
      ['#zoomResetBtn', 'الحجم الأصلي', '', '١٠٠٪'],
      ['#zoomInBtn', 'تكبير', '', '+']
    ]],
    ['مساعدة', [
      ['#creditsBtn', 'عن مِداد', 'i-help']
    ]]
  ];
  const box = document.createElement('div');
  box.className = 'quick-actions';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'أوامر المستند');
  box.innerHTML = groups.map(([title, items]) =>
    '<div class="qa-group"><p class="qa-title">' + title + '</p><div class="qa-grid">' +
    items.map(([sel, label, icon, glyph]) =>
      '<button type="button" class="qa-btn" data-qa-target="' + sel + '" title="' + label + '">' +
        (glyph ? '<span class="qa-glyph" aria-hidden="true">' + glyph + '</span>' :
          '<svg aria-hidden="true"><use href="#' + icon + '"/></svg>') +
        '<span>' + label + '</span></button>'
    ).join('') + '</div></div>'
  ).join('');
  rail.prepend(box);
  box.addEventListener('click', (event) => {
    const b = event.target.closest('[data-qa-target]');
    if (!b) return;
    const target = document.querySelector(b.dataset.qaTarget);
    if (target) target.click();
  });
})();
