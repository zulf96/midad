/** طهّر HTML من السمات الخطرة وروابط javascript والروابط النسبية للبروتوكول. */
export function sanitizeHtml(html, opts = {}) {
  let out = String(html || '');
  out = out.replace(/\son[A-Za-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  out = out.replace(/(href\s*=\s*)(["'])\s*(?:javascript:|\/\/)[^"']*\2/gi, '$1$2#$2');
  out = out.replace(/(src\s*=\s*)(["'])(?!https:\/\/|data:image\/(?:png|jpe?g|gif|webp);base64,)[^"']*\2/gi, '$1$2$2');
  if (opts.allowStyle === false) out = out.replace(/\sstyle\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');
  return out;
}
