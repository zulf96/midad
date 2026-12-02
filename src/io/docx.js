import { normalizeDoc } from '../core/model.js';

const MAX_DOCX = 25 * 1024 * 1024;

export async function readZip(buffer, deps = {}) {
  const Dec = deps.TextDecoder || globalThis.TextDecoder;
  const DS = deps.DecompressionStream || globalThis.DecompressionStream;
  const bytes = new Uint8Array(buffer);
  const u16 = (b, o) => b[o] | (b[o + 1] << 8);
  const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 66000); i--) {
    if (u32(bytes, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('ليس ملف ZIP صالحاً');
  const count = u16(bytes, eocd + 10);
  let ptr = u32(bytes, eocd + 16);
  const out = new Map();
  for (let i = 0; i < count; i++) {
    if (u32(bytes, ptr) !== 0x02014b50) break;
    const method = u16(bytes, ptr + 10);
    const size = u32(bytes, ptr + 20);
    const nlen = u16(bytes, ptr + 28), elen = u16(bytes, ptr + 30), clen = u16(bytes, ptr + 32);
    const local = u32(bytes, ptr + 42);
    const name = new Dec().decode(bytes.subarray(ptr + 46, ptr + 46 + nlen));
    if (u32(bytes, local) === 0x04034b50) {
      const start = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
      const raw = bytes.subarray(start, start + size);
      if (method === 0) out.set(name, raw);
      else if (method === 8) {
        if (!DS) throw new Error('المتصفح لا يدعم DEFLATE');
        const stream = new Blob([raw]).stream().pipeThrough(new DS('deflate-raw'));
        out.set(name, new Uint8Array(await new Response(stream).arrayBuffer()));
      } else throw new Error('ضغط غير مدعوم في DOCX');
    }
    ptr += 46 + nlen + elen + clen;
  }
  return out;
}

export function titleFromCoreXml(xml) {
  const m = /<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i.exec(String(xml || ''));
  return m ? m[1].replace(/<[^>]+>/g, '').trim().slice(0, 120) : '';
}

export function docxToSections(document, rels = new Map(), zip = new Map()) {
  if (!document || !document.documentElement) return [];
  const sections = [];
  let current = { title: '', body: '' };
  const walk = (node) => {
    if (!node || !node.children) return;
    for (const child of Array.from(node.children)) {
      const tag = (child.localName || child.nodeName || '').toLowerCase();
      if (tag === 'p') {
        const text = Array.from(child.getElementsByTagName('*'))
          .filter((n) => (n.localName || n.nodeName) === 't')
          .map((n) => n.textContent || '').join('');
        if (text.trim()) current.body += `<p>${text}</p>`;
      } else if (tag === 'tbl') {
        const rows = Array.from(child.children).filter((n) => (n.localName || n.nodeName) === 'tr');
        current.body += '<table class="doc-table">' + rows.map((r) =>
          '<tr>' + Array.from(r.children).filter((n) => (n.localName || n.nodeName) === 'tc')
            .map((c) => `<td>${c.textContent || ''}</td>`).join('') + '</tr>'
        ).join('') + '</table>';
      }
    }
  };
  walk(document.documentElement);
  if (current.body) sections.push(current);
  return sections;
}

export async function importDocx(file, deps = {}) {
  if (!file || typeof file.size !== 'number') throw new Error('ملف غير صالح');
  if (file.size > MAX_DOCX) throw new Error('الملف كبير جداً (أكثر من ٢٥ م.ب)');
  const zip = await readZip(await file.arrayBuffer(), deps);
  const xml = new (deps.TextDecoder || globalThis.TextDecoder)().decode(zip.get('word/document.xml') || new Uint8Array());
  const DOMParserCtor = deps.DOMParser || globalThis.DOMParser;
  const document = DOMParserCtor ? new DOMParserCtor().parseFromString(xml, 'application/xml') : { documentElement: null };
  const title = titleFromCoreXml(new (deps.TextDecoder || globalThis.TextDecoder)().decode(zip.get('docProps/core.xml') || new Uint8Array()));
  return normalizeDoc({ title: title || String(file.name || 'مستند').replace(/\.docx$/i, ''), sections: docxToSections(document, new Map(), zip) });
}
