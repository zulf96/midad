# خطة إعادة كتابة مِداد Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** بناء مِداد من مصادر معيارية وتوليد `midad-app.html` واحد بهوية Organic جديدة، مع صفر فقدان للميزات وبيانات المستخدم.

**Architecture:** مصادر JS/CSS منفصلة خلف واجهات عميقة (state/model/sanitize/io/ui)، وسكربت build يدمجها في قالب واحد مكتفٍ بذاته. التطبيق الناتج لا يحتاج شبكة؛ الخطوط مضمّنة، ولا يوجد إطار عمل.

**Tech Stack:** HTML5/CSS3/JS خالص، Node المدمج (`node:test`, `fs`)، `npx html-validate` للفحص الثابت فقط، لا devDependencies.

**Spec:** `docs/superpowers/specs/2026-11-29-midad-rewrite-design.md`

## Global Constraints
- الناتج النهائي `midad-app.html` ملف واحد مكتفٍ بذاته، بلا CDN أو مراجع خارجية وقت التشغيل.
- واجهة عربية RTL؛ مفتاح التخزين `midad.studio.v1` وبنية البيانات متوافقة مع القديم.
- الوضع الليلي (`data-night="on"`) و`data-ui="adobe"` يخصّان الواجهة فقط، لا صفحات المستند.
- الطباعة A4 افتراضياً مع احترام مقاس واتجاه كل مستند.
- البناء يكتب ثلاث نسخ: `midad-app.html`، `midad-desktop/app/index.html`، `midad/midad-desktop/app/index.html`.
- لا devDependencies؛ `node:test` فقط، و`html-validate` عبر `npx` مع `html-validate.json` داخل المستودع.
- مجلد العمل الحالي ليس مستودع git؛ الـ commit والدفع يتمان عبر clone النظيف `/tmp/opencode/midad-clean` كما في الدفعات السابقة.
- المستودع سيتضمن الآن `src/`, `styles/`, `tests/`, `docs/superpowers/` إلى جانب ملفات التطبيق؛ هذا جزء من المسار ب الذي وُافق عليه.
- الخطوط WOFF2 مضمّنة: Cairo 400/700/800، Amiri 400/700، IBM Plex Mono 400/500.

## Review Focus
1. نسخة JSON احتياطية قديمة بحقول ناقصة → يجب أن تُطبَّع دون فقدان الحقول المعروفة. يُثبّت في Task 2 باختبار `normalize_legacy_doc_preserves_fields`.
2. DOCX تالف أو أكبر من ٢٥ م.ب → رسالة واضحة بلا تعطل. يُثبّت في Task 3 باختباري `read_zip_rejects_bad_data` و`import_docx_rejects_oversize`.
3. HTML مستورد فيه `javascript:`, `//evil.com`, `onerror` → يُطهَّر. يُثبّت في Task 2 باختبار `sanitize_removes_protocol_relative_and_js_links`.
4. تبديل الوضع الليلي/Adobe → لون ورقة المستند يبقى أبيض. يُثبّت في Task 5 باختبار `paper_background_unchanged_in_dark_and_adobe` وفحص متصفحي.
5. مستند بـ ١٢٠ قسماً عند تغيير المقاس → لا تجمد؛ الإحصاء مؤجل. يُثبّت في Task 4 باختبار `stats_are_debounced` وفحص متصفحي.

---

### Task 1: الهيكل والبناء والمرجعية

**Files:**
- Create: `template.html`, `build.mjs`, `verify.mjs`, `html-validate.json`, `tests/baseline.test.mjs`
- Modify: `midad-app.html` (مخرَج فقط), `midad-desktop/app/index.html`, `midad/midad-desktop/app/index.html`

**Interfaces:**
- Consumes: لا شيء.
- Produces: `node build.mjs` يقرأ `template.html` + `src/**/*.js` + `styles/*.css` ويكتب النسخ الثلاث؛ `node verify.mjs` يُخرج `TOTAL_FAIL=0` عند النجاح.

- [x] **Step 1: اكتب اختبار الفشل** في `tests/baseline.test.mjs`:
  ```js
  test('generated file is self-contained and copies match', () => {
    execFileSync('node', ['build.mjs'], { cwd: ROOT });
    const html = read('midad-app.html');
    assert.match(html, /id="appCode"/);
    assert.doesNotMatch(html, /https:\/\/fonts\.googleapis\.com/);
    assert.equal(md5('midad-app.html'), md5('midad-desktop/app/index.html'));
    assert.equal(md5('midad-app.html'), md5('midad/midad-desktop/app/index.html'));
  });
  ```
- [x] **Step 2: شغّل الاختبار وتأكد أنه يفشل** — `node --test tests/baseline.test.mjs` يفشل لأن `build.mjs` غير موجود.
- [x] **Step 3: أنشئ `template.html` و`build.mjs` و`verify.mjs` و`html-validate.json`** — `build.mjs` يستبدل `<style id="appStyles">` و`<script id="appCode">` بمحتوى المصادر، ويكتب النسخ الثلاث، ويمنع أي `src/href` خارجي. `verify.mjs` يحتفظ بفحوص `verify-midad.sh` الحالية (syntax، html-validate، h1 واحد، لا أثر Stack قديم، md5، `i-midad`، `commandDialog`).
- [x] **Step 4: شغّل الاختبار وتأكد أنه يمرّ** — `node --test tests/baseline.test.mjs`.
- [x] **Step 5: احفظ نسخة التوصيف محلياً** في `/tmp/opencode/midad-baseline.html` (لا تُرفع) وقارن السلوك بها لاحقاً.
- [x] **Step 6: Commit** — `git add template.html build.mjs verify.mjs html-validate.json tests/baseline.test.mjs && git commit -m "build: scaffold modular sources and gate"`.

### Task 2: وحدات core

**Files:**
- Create: `src/core/model.js`, `src/core/state.js`, `src/core/sanitize.js`, `tests/core.test.mjs`

**Interfaces:**
- Consumes: لا شيء.
- Produces: `normalizeDoc(raw, preserveId=false) -> object|null`، `normalizeComments(raw) -> array`، `normalizeRevisions(raw) -> array`، `createState(storage) -> {load(), get(), save(), update(fn)}`، `sanitizeHtml(html, opts?) -> string`.

- [x] **Step 1: اكتب الاختبارات الفاشلة** في `tests/core.test.mjs`:
  ```js
  test('normalize_legacy_doc_preserves_fields', ...);       // مفتاح midad.studio.v1 قديم
  test('create_state_reports_quota_error', ...);            // storage.setItem يرمي QuotaExceededError
  test('sanitize_removes_protocol_relative_and_js_links', ...); // javascript: و //evil.com و onerror
  ```
- [x] **Step 2: شغّلها وتأكد من الفشل** — `node --test tests/core.test.mjs`.
- [x] **Step 3: نفّذ الوحدات الثلاث** بنفس منطق `normalizeDoc` و`persist` و`sanitizeHtml` الحالي، مع حذف `//` من قاعدة href ومنع `onerror`.
- [x] **Step 4: شغّل الاختبارات وتأكد من النجاح** — `node --test tests/core.test.mjs`.
- [x] **Step 5: Commit**.

### Task 3: وحدات io

**Files:**
- Create: `src/io/docx.js`, `src/io/export.js`, `assets/fonts/README.md`, `tests/io.test.mjs`

**Interfaces:**
- Consumes: `normalizeDoc` من Task 2.
- Produces: `readZip(arrayBuffer, deps) -> Map<string, Uint8Array>`، `docxToSections(document, rels, zip) -> array`، `importDocx(file, deps) -> object`، `toHtml(doc) -> string`، `toDocx(doc) -> Uint8Array`، `toJson(doc) -> string`.

- [x] **Step 1: اكتب الاختبارات الفاشلة** — `read_zip_stored_and_deflate` (ثابت ZIP محلي صغير)، `read_zip_rejects_bad_data`، `import_docx_rejects_oversize`، `docx_title_from_core_xml`، `html_export_has_rtl`, `docx_export_has_zip_header`.
- [x] **Step 2: شغّلها وتأكد من الفشل**.
- [x] **Step 3: انقل منطق ZIP/OOXML والتصدير** إلى الوحدات مع حقن `deps` (DecompressionStream، TextDecoder، DOMParser) وحد ٢٥ م.ب.
- [x] **Step 4: شغّل الاختبارات وتأكد من النجاح**.
- [x] **Step 5: Commit**.

### Task 4: وحدات ui ومنطق التطبيق

**Files:**
- Create: `src/ui/editor.js`, `src/ui/review.js`, `src/ui/commands.js`, `src/ui/panels.js`, `src/ui/toolbar.js`, `src/app.js`, `tests/ui.test.mjs`

**Interfaces:**
- Consumes: واجهات Task 2 وTask 3.
- Produces: `renumberReferences(doc) -> doc`، `spellIssues(text, customDict) -> array`، `grammarIssues(text) -> array`، `createCommandRegistry() -> {register(cmd), list(), search(q), run(name, ctx)}`، `start(deps)` في `src/app.js`.

- [x] **Step 1: اكتب الاختبارات الفاشلة** — `renumber_footnotes_and_captions`، `spell_flags_unknown_arabic`، `grammar_fixes_common_typos`، `commands_search_and_run`، `stats_are_debounced`.
- [x] **Step 2: شغّلها وتأكد من الفشل**.
- [x] **Step 3: انقل منطق المحرر والمراجعة ولوحة الأوامر** إلى الوحدات، واحذف `renumberQuestionsHtml` المكرر وتعريف `applyInlineStyle` الأول والقائمة الميتة `tableMore`.
- [x] **Step 4: شغّل الاختبارات وتأكد من النجاح**، ثم افحص متصفحياً: فتح مستند، تحرير، حفظ، Ctrl+K، استيراد DOCX.
- [x] **Step 5: Commit**.

### Task 5: الهوية البصرية والخطوط المضمّنة

**Files:**
- Create: `styles/tokens.css`, `styles/base.css`, `styles/components.css`, `styles/themes.css`, `styles/print.css`, `assets/fonts/*.woff2`
- Modify: `template.html`, `build.mjs`, `tests/baseline.test.mjs`

**Interfaces:**
- Consumes: `template.html` من Task 1.
- Produces: `@font-face` مضمّنة لثالث عائلات، ورموز `--surface-sand`, `--clay`, `--ochre`, `--moss`, `--ink` مع متغيرات داكنة/Adobe.

- [x] **Step 1: اكتب اختبار الفشل** — `paper_background_unchanged_in_dark_and_adobe` و`no_external_font_links` و`embedded_font_faces_present` في `tests/baseline.test.mjs`.
- [x] **Step 2: شغّلها وتأكد من الفشل**.
- [x] **Step 3: نزّل WOFF2** بوزنات محددة من مصادر Google Fonts إلى `assets/fonts/`، وأضف `@font-face` بـ base64 يُحقن في البناء، وطبّق رموز Organic على component CSS مع بقاء `.paper` أبيض.
- [x] **Step 4: شغّل الاختبارات وتأكد من النجاح**، ولقطة بصرية نهاري/ليلي/Adobe.
- [x] **Step 5: Commit**.

### Task 6: بوابة الجودة والتسليم

**Files:**
- Modify: `verify.mjs`, `.gitignore`, `README.md`، ونسخ HTML الثلاث
- Test: `tests/smoke.test.mjs`

**Interfaces:**
- Consumes: كل الواجهات السابقة.
- Produces: `node verify.mjs` → `TOTAL_FAIL=0`.

- [x] **Step 1: اكتب اختبار الدخان** — `smoke_open_document_save_reload` باستخدام المتصفح المتاح في الجلسة (قائمة تحقق يدوية موثّقة في `tests/smoke.test.mjs`).
- [x] **Step 2: شغّل البناء والاختبارات والبوابة**:
  ```
  node build.mjs && node --test tests/ && node verify.mjs
  ```
  Expected: كل PASS و`TOTAL_FAIL=0`.
- [x] **Step 3: حدّث `graphify`** — استخراج سكربت HTML إلى `/tmp/opencode/midad-graph/midad-app.js` ثم `graphify update . --force`، وتأكد من عدم روابط معلّقة.
- [x] **Step 4: زامن النسخ الثلاث وادفع** — `git commit -m "rewrite: modular sources and organic identity"` و`git push origin main`.
- [x] **Step 5: اعرض النتائج** مع لقطات نهاري/ليلي/Adobe.

## ملاحظة الإغلاق (2026-11-29)
كل الخطوات مُنجَزة، ويفصّلها سجل `.superpowers/sdd/2026-11-29-midad-rewrite/progress.md` في الـ commit `af55acc` على `origin/main`. انحرافات مُقرّرة:
- Task 4: لم يُضف `start(deps)`؛ `src/app.js` يحتفظ بتنظيم الإقلاع.
- Task 5: استُخدم `styles/tokens.css` مع `styles/app.css` بدل خمسة ملفات CSS منفصلة.
- Task 6: نُفّذ `graphify update . --force` على المصادر دون استخراج سكربت منفصل؛ النتيجة 0 روابط معلّقة.
- جولة المتصفح الفعلية (open/edit/save/reload، نهاري/ليلي/Adobe، بقاء الورقة بيضاء) موثّقة في `tests/smoke-checklist.md`.
