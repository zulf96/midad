import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const ROOT = new URL('..', import.meta.url).pathname;
const read = (p) => readFileSync(ROOT + p, 'utf8');
const md5 = (p) => createHash('md5').update(readFileSync(ROOT + p)).digest('hex');

test('generated file is self-contained and is the single copy', () => {
  execFileSync('node', ['build.mjs'], { cwd: ROOT });
  const html = read('midad-app.html');
  assert.match(html, /id="appCode"/);
  assert.doesNotMatch(html.slice(0, html.indexOf('</head>')), /fonts\.googleapis\.com/);
  assert.ok(!existsSync(ROOT + 'midad-app-v2.html'), 'stale v2 copy must not exist');
  assert.ok(!existsSync(ROOT + 'midad-desktop/app/index.html'), 'duplicate desktop copy must not exist');
});

test('embedded_font_faces_present', () => {
  const html = read('midad-app.html');
  for (const family of ['Cairo', 'Amiri', 'IBM Plex Mono']) {
    assert.match(html, new RegExp(`@font-face[^}]*font-family:\\s*['"]?${family.replace(' ', '\\s')}`, 'i'));
  }
});

test('paper_background_unchanged_in_dark_and_adobe', () => {
  const html = read('midad-app.html');
  assert.match(html, /--paper:\s*#fff/i);
  assert.match(html, /\.paper\s*\{[^}]*background:\s*var\(--paper-tint,\s*var\(--paper\)\)/i);
});

test('no_legacy_palette_colors', () => {
  const html = read('midad-app.html').replace(/data:[^'"\s)]+/g, '');
  const legacy = ['ff6e40', 'e2542a', 'b8431d', '17b978', '0d7d52', '1e3d59', '12293c', '2c5877', 'd5a03c', 'f7ead2', '8a5f12', '2f6f6a'];
  for (const hex of legacy) {
    assert.ok(!new RegExp('#' + hex, 'i').test(html), 'legacy color #' + hex + ' remains');
  }
});
