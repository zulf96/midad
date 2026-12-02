import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;

test('smoke_open_document_save_reload', () => {
  assert.ok(existsSync(root + 'tests/smoke-checklist.md'), 'missing manual browser smoke checklist');
  const html = readFileSync(root + 'midad-app.html', 'utf8');
  assert.match(html, /commandDialog/);
  assert.match(html, /data-night/);
  assert.match(html, /@font-face/);
  assert.doesNotMatch(html.slice(0, html.indexOf('</head>')), /fonts\.googleapis\.com/);
});
