function esc(value) {
  return String(value || '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function storedZip(files) {
  const enc = new TextEncoder();
  const parts = [], central = [];
  let offset = 0;
  const u16 = (a, o, v) => { a[o] = v & 255; a[o + 1] = (v >> 8) & 255; };
  const u32 = (a, o, v) => { a[o] = v & 255; a[o + 1] = (v >> 8) & 255; a[o + 2] = (v >> 16) & 255; a[o + 3] = (v >>> 24) & 255; };
  for (const f of files) {
    const name = enc.encode(f.name), data = f.data;
    const lh = new Uint8Array(30 + name.length);
    u32(lh, 0, 0x04034b50); u16(lh, 4, 20); u32(lh, 18, data.length); u32(lh, 22, data.length);
    u16(lh, 26, name.length); lh.set(name, 30);
    parts.push(lh, data);
    const ch = new Uint8Array(46 + name.length);
    u32(ch, 0, 0x02014b50); u16(ch, 4, 20); u16(ch, 6, 20);
    u32(ch, 20, data.length); u32(ch, 24, data.length); u16(ch, 28, name.length);
    u32(ch, 42, offset); ch.set(name, 46); central.push(ch);
    offset += lh.length + data.length;
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const eocd = new Uint8Array(22);
  u32(eocd, 0, 0x06054b50); u16(eocd, 8, files.length); u16(eocd, 10, files.length);
  u32(eocd, 12, cdSize); u32(eocd, 16, offset);
  const out = new Uint8Array(offset + cdSize + 22);
  let p = 0;
  for (const part of [...parts, ...central, eocd]) { out.set(part, p); p += part.length; }
  return out;
}

export function toHtml(doc) {
  const enc = (s) => esc(s);
  const body = (doc.sections || []).map((s) =>
    `<section><h2>${enc(s.title)}</h2><div>${s.body || ''}</div></section>`).join('');
  return '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
    `<title>${enc(doc.title)}</title></head><body>${body}</body></html>`;
}

export function toDocx(doc) {
  const enc = new TextEncoder();
  const body = (doc.sections || []).map((s) =>
    `<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:bidi/></w:pPr><w:r><w:t>${esc(s.title)}</w:t></w:r></w:p>` +
    `<w:p><w:r><w:t xml:space="preserve">${esc((s.body || '').replace(/<[^>]+>/g, ''))}</w:t></w:r></w:p>`).join('');
  const document = '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body + '</w:body></w:document>';
  return storedZip([
    { name: '[Content_Types].xml', data: enc.encode('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>') },
    { name: 'word/document.xml', data: enc.encode(document) }
  ]);
}

export function toJson(doc) {
  return JSON.stringify({ app: 'midad', version: 1, document: doc }, null, 2);
}
