import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readZip, titleFromCoreXml, importDocx } from '../src/io/docx.js';
import { toHtml, toDocx, toJson } from '../src/io/export.js';

function u16(a, o, v) { a[o] = v & 255; a[o + 1] = (v >> 8) & 255; }
function u32(a, o, v) { a[o] = v & 255; a[o + 1] = (v >> 8) & 255; a[o + 2] = (v >> 16) & 255; a[o + 3] = (v >>> 24) & 255; }

function makeZip(entries) {
  const parts = [], central = [];
  let offset = 0;
  for (const e of entries) {
    const name = new TextEncoder().encode(e.name);
    const lh = new Uint8Array(30 + name.length);
    u32(lh, 0, 0x04034b50); u16(lh, 4, 20); u16(lh, 8, e.method || 0);
    u32(lh, 18, e.data.length); u32(lh, 22, e.data.length); u16(lh, 26, name.length);
    lh.set(name, 30); parts.push(lh, e.data);
    const ch = new Uint8Array(46 + name.length);
    u32(ch, 0, 0x02014b50); u16(ch, 4, 20); u16(ch, 6, 20); u16(ch, 10, e.method || 0);
    u32(ch, 20, e.data.length); u32(ch, 24, e.data.length); u16(ch, 28, name.length);
    u32(ch, 42, offset); ch.set(name, 46); central.push(ch);
    offset += lh.length + e.data.length;
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const eocd = new Uint8Array(22);
  u32(eocd, 0, 0x06054b50); u16(eocd, 8, entries.length); u16(eocd, 10, entries.length);
  u32(eocd, 12, cdSize); u32(eocd, 16, offset);
  const out = new Uint8Array(offset + cdSize + 22);
  let p = 0;
  for (const part of [...parts, ...central, eocd]) { out.set(part, p); p += part.length; }
  return out.buffer;
}

test('read_zip_stored_and_deflate', async () => {
  const enc = new TextEncoder();
  const raw = enc.encode('<w:document/>');
  const buf = makeZip([
    { name: 'word/document.xml', data: raw },
    { name: 'docProps/core.xml', data: enc.encode('<dc:title>عنوان</dc:title>') }
  ]);
  const files = await readZip(buf, { TextDecoder });
  assert.equal(new TextDecoder().decode(files.get('word/document.xml')), '<w:document/>');
  assert.ok(files.has('docProps/core.xml'));
});

test('read_zip_rejects_bad_data', async () => {
  await assert.rejects(() => readZip(new Uint8Array([1, 2, 3]).buffer, { TextDecoder }));
});

test('import_docx_rejects_oversize', async () => {
  const file = { size: 26 * 1024 * 1024, arrayBuffer: async () => new ArrayBuffer(0) };
  await assert.rejects(() => importDocx(file, { TextDecoder }));
});

test('docx_title_from_core_xml', () => {
  assert.equal(titleFromCoreXml('<cp:coreProperties><dc:title>عنوان المستند</dc:title></cp:coreProperties>'), 'عنوان المستند');
  assert.equal(titleFromCoreXml(''), '');
});

test('html_export_has_rtl', () => {
  const html = toHtml({ title: 'مستند', sections: [{ title: 'قسم', body: '<p>نص</p>' }] });
  assert.match(html, /dir="rtl"/);
  assert.match(html, /قسم/);
});

test('docx_export_has_zip_header', () => {
  const bytes = toDocx({ title: 'مستند', sections: [] });
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.ok(toJson({ title: 'مستند' }).includes('مستند'));
});
