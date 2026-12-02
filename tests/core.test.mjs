import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDoc, normalizeComments, normalizeRevisions } from '../src/core/model.js';
import { createState } from '../src/core/state.js';
import { sanitizeHtml } from '../src/core/sanitize.js';

test('normalize_legacy_doc_preserves_fields', () => {
  const raw = {
    id: 'old-1', title: 'مستند قديم', type: 'handout',
    sections: [{ title: 'قسم', body: '<p>نص</p>' }],
    comments: [{ id: 'c1', text: 'ملاحظة' }],
    revisions: [{ id: 'r1', sectionId: 's1', before: '', after: 'نص' }]
  };
  const doc = normalizeDoc(raw, true);
  assert.equal(doc.id, 'old-1');
  assert.equal(doc.title, 'مستند قديم');
  assert.equal(doc.sections.length, 1);
  assert.equal(doc.sections[0].body, '<p>نص</p>');
  assert.equal(doc.comments.length, 1);
  assert.equal(doc.revisions.length, 1);
});

test('create_state_reports_quota_error', () => {
  const quota = Object.assign(new Error('full'), { name: 'QuotaExceededError' });
  const storage = {
    getItem: () => JSON.stringify({ version: 1, docs: [], customCovers: [] }),
    setItem: () => { throw quota; }
  };
  const state = createState(storage);
  state.load();
  assert.equal(state.save(), false);
  assert.equal(state.lastError, quota);
});

test('sanitize_removes_protocol_relative_and_js_links', () => {
  const dirty = '<a href="javascript:alert(1)">أ</a>' +
    '<a href="//evil.example">ب</a>' +
    '<img src="x" onerror="alert(1)" alt="">' +
    '<p onclick="alert(1)">نص</p>';
  const clean = sanitizeHtml(dirty);
  assert.doesNotMatch(clean, /javascript:/);
  assert.doesNotMatch(clean, /\/\/evil\.example/);
  assert.doesNotMatch(clean, /onerror/);
  assert.doesNotMatch(clean, /onclick/);
  assert.match(clean, /نص/);
});
