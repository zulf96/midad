import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const css = readFileSync(root + 'styles/simple.css', 'utf8');
const html = readFileSync(root + 'midad-app.html', 'utf8');

test('only one header is visible per view', () => {
  assert.ok(css.includes('body[data-view="library"] #editorHeader{ display:none !important; }'));
  assert.ok(css.includes('body[data-view="editor"] #libraryHeader{ display:none !important; }'));
});

test('all interactive strips are present in generated html', () => {
  for (const id of ['libraryHeader', 'editorHeader', 'formatBar', 'editorToolbar', 'docStatsBar']) {
    assert.ok(html.includes('id="' + id + '"'), 'missing ' + id);
  }
});

test('tool flyouts are not hidden globally', () => {
  assert.ok(css.includes('display:block !important; position:static !important'));
  assert.ok(css.includes('.editor-toolbar .tool-flyout{'));
  assert.ok(css.includes('display:block !important; position:static !important'));
});

test('menus and toolbar have delegated click handlers', () => {
  const js = readFileSync(root + 'src/ui/menus.js', 'utf8') + readFileSync(root + 'src/ui/bars.js', 'utf8');
  assert.ok(js.includes('initQuickActions') && js.includes('initFormatBar'));
  assert.ok(js.includes('data-qa-target') || js.includes('dataset.qaTarget'));
});
