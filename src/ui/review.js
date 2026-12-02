const GRAMMAR = [
  ['من اجل', 'من أجل'], ['افضل', 'أفضل'], ['اقل', 'أقل'], ['اكبر', 'أكبر'],
  ['اول', 'أول'], ['اخير', 'أخير'], ['كانو', 'كانوا'], ['هذا الشئ', 'هذا الشيء']
];
const KNOWN = new Set(['هذه', 'كلمة', 'حقاً', 'حقا', 'نتيجة', 'مستند', 'قسم', 'نص', 'تم', 'من', 'الى', 'في', 'على']);

export function renumberReferences(doc) {
  if (!doc || !Array.isArray(doc.sections)) return doc;
  let fn = 0, cap = 0;
  doc.sections = doc.sections.map((s) => ({
    ...s,
    body: String(s.body || '')
      .replace(/<sup class="fn-ref"[^>]*>[\s\S]*?<\/sup>/g, () => `<sup class="fn-ref" data-kind="footnote" data-fn="${++fn}">${toAr(fn)}</sup>`)
      .replace(/<div class="doc-caption"([^>]*)>[\s\S]*?<\/div>/g, (m, attrs) => {
        cap += 1;
        const kind = /data-kind="table"/.test(attrs) ? 'table' : 'figure';
        return `<div class="doc-caption" data-kind="${kind}" data-cap-n="${cap}">${kind === 'table' ? 'جدول' : 'شكل'} ${toAr(cap)}</div>`;
      })
  }));
  return doc;
}

function toAr(n) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

export function spellIssues(text, customDict = []) {
  const known = new Set([...KNOWN, ...customDict]);
  const words = String(text || '').split(/[^\u0600-\u06FF]+/).filter((w) => w.length >= 4);
  return [...new Set(words)].filter((w) => !known.has(w)).map((word) => ({ word, suggestions: [] }));
}

export function grammarIssues(text) {
  const t = String(text || '');
  return GRAMMAR.filter(([bad]) => t.includes(bad)).map(([bad, good]) => ({ bad, good }));
}
