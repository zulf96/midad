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
  /* نخزّن المحددات في مصفوفة JS بدل إدراجها داخل خاصية HTML — علامات التنصيص تكسر السمة */
  const targets = [];
  const buttonHtml = ([sel, label, icon, glyph]) => {
    const index = targets.push(sel) - 1;
    return '<button type="button" class="qa-btn" data-qa-index="' + index + '" title="' + label + '">' +
      (glyph ? '<span class="qa-glyph" aria-hidden="true">' + glyph + '</span>' :
        '<svg aria-hidden="true"><use href="#' + icon + '"/></svg>') +
      '<span>' + label + '</span></button>';
  };
  const box = document.createElement('div');
  box.className = 'quick-actions';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'أوامر المستند');
  box.innerHTML = groups.map(([title, items]) =>
    '<div class="qa-group"><p class="qa-title">' + title + '</p><div class="qa-grid">' +
    items.map(buttonHtml).join('') + '</div></div>'
  ).join('');
  rail.prepend(box);
  box.addEventListener('click', (event) => {
    const b = event.target.closest('[data-qa-index]');
    if (!b) return;
    /* منع مستمع document من إغلاق القائمة التي يفتحها الزر الهدف (مثل التصدير) */
    event.stopPropagation();
    const target = document.querySelector(targets[Number(b.dataset.qaIndex)]);
    if (target) target.click();
  });
})();
