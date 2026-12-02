import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renumberReferences, spellIssues, grammarIssues } from '../src/ui/review.js';
import { createCommandRegistry } from '../src/ui/commands.js';
import { createStatsScheduler } from '../src/ui/editor.js';

test('renumber_footnotes_and_captions', () => {
  const doc = { sections: [{ title: 'أ', body: '<sup class="fn-ref" data-kind="footnote">١*</sup>' +
    '<div class="doc-caption" data-kind="figure" data-cap-n="٢">شكل ٢</div>' }] };
  const out = renumberReferences(doc);
  assert.match(out.sections[0].body, /fn-ref[^>]*>١</);
  assert.match(out.sections[0].body, /data-cap-n="1"/);
});

test('spell_flags_unknown_arabic', () => {
  const text = 'هذه كلمة غيرموجودة حقاً';
  assert.ok(spellIssues(text, []).some((i) => i.word.includes('غيرموجودة')));
  assert.equal(spellIssues(text, ['غيرموجودة']).length, 0);
});

test('grammar_fixes_common_typos', () => {
  const issues = grammarIssues('من اجل افضل نتيجة');
  assert.ok(issues.some((i) => i.bad === 'من اجل' && i.good === 'من أجل'));
  assert.ok(issues.some((i) => i.bad === 'افضل' && i.good === 'أفضل'));
});

test('commands_search_and_run', () => {
  const registry = createCommandRegistry();
  let calls = 0;
  registry.register({ name: 'save', label: 'حفظ الآن', run: () => { calls += 1; } });
  registry.register({ name: 'print', label: 'طباعة', run: () => { calls += 10; } });
  assert.equal(registry.search('حفظ').length, 1);
  registry.run('save');
  assert.equal(calls, 1);
});

test('stats_are_debounced', async () => {
  let calls = 0;
  const scheduler = createStatsScheduler(() => { calls += 1; }, 80);
  scheduler.schedule(); scheduler.schedule(); scheduler.schedule();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(calls, 0);
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(calls, 1);
});
