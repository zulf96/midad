import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const html = readFileSync(root + 'midad-app.html', 'utf8');
const script = html.slice(html.indexOf('<script id="appCode">'), html.indexOf('</script>', html.indexOf('<script id="appCode">')));

test('no duplicate visible headers', () => {
  assert.ok(html.includes('body[data-view="library"] #editorHeader{ display:none !important; }'));
  assert.ok(html.includes('body[data-view="editor"] #libraryHeader{ display:none !important; }'));
});

test('top menu strip removed and quick actions present', () => {
  assert.ok(!html.includes('id="menuStrip"'));
  assert.ok(html.includes("getElementById('menuLegacy')"));
  assert.ok(html.includes("className = 'quick-actions'"));
  assert.ok(html.includes('qa-group'));
  assert.ok(html.includes('data-qa-index'));
  assert.ok(!html.includes('data-qa-target="'));
  assert.ok(html.includes('const targets = []'));
});

test('format bar and tool groups present', () => {
  assert.match(html, /id="formatBar"/);
  assert.match(html, /data-group-trigger/);
  assert.match(html, /class="tool-flyout"/);
});

test('tool panel has a visible scrollbar', () => {
  const css = readFileSync(root + 'styles/simple.css', 'utf8');
  assert.ok(css.includes('scrollbar-width:thin; scrollbar-color:var(--ui-accent) transparent;'));
  assert.ok(css.includes('.editor-toolbar::-webkit-scrollbar{ width:8px; }'));
});

test('tool and settings panels are header dropdowns', () => {
  const css = readFileSync(root + 'styles/simple.css', 'utf8');
  assert.ok(css.includes('top:var(--top1) !important'));
  assert.ok(css.includes('width:min(340px,92vw) !important'));
  assert.ok(css.includes('body.tools-open .editor-toolbar{ transform:none; opacity:1; visibility:visible; pointer-events:auto; }'));
  assert.ok(css.includes('body.nav-open .editor-sidebar{ transform:none; opacity:1; visibility:visible; pointer-events:auto; }'));
  assert.ok(css.includes('--chrome-top:44px'));
  const js = readFileSync(root + 'src/ui/bars.js', 'utf8') + readFileSync(root + 'src/ui/settings.js', 'utf8');
  assert.ok(js.includes("classList.remove('nav-open')"));
  assert.ok(js.includes("classList.remove('tools-open')"));
});

test('export menu opens and stays above dropdowns', () => {
  const css = readFileSync(root + 'styles/simple.css', 'utf8');
  const line = css.slice(css.indexOf('.app-header #findBtn'), css.indexOf('\n', css.indexOf('.app-header #findBtn')));
  assert.ok(!line.includes('.export-wrap'));
  assert.ok(css.includes('z-index:700 !important'));
  assert.ok(readFileSync(root + 'src/app.js', 'utf8').includes('exportBtn.addEventListener'));
  const menus = readFileSync(root + 'src/ui/menus.js', 'utf8');
  assert.ok(menus.includes('event.stopPropagation();'));
});

test('page centers responsively and zoom uses css variable', () => {
  const css = readFileSync(root + 'styles/simple.css', 'utf8');
  assert.ok(css.includes('.view-editor{ display:block !important; max-width:none !important; margin:0 !important; min-height:0 !important; }'));
  assert.ok(css.includes('.canvas-wrap{ display:block !important; overflow-x:auto !important; }'));
  assert.ok(css.includes('.canvas{ display:block !important; width:max-content !important; max-width:100% !important; margin-left:auto !important; margin-right:auto !important; }'));
  assert.ok(css.includes('.paper{ width:var(--page-w,794px) !important; zoom:var(--doc-zoom,1); margin-left:auto !important; margin-right:auto !important; box-shadow'));
  assert.ok(!css.includes('width:calc(var(--page-w,794px) * var(--doc-zoom,1))'));
  assert.ok(css.includes('body[data-zoom="1"] .paper{ width:min(var(--page-w,794px),100%) !important; }'));
  assert.ok(css.includes('@media (max-width:900px)'));
  assert.ok(css.includes('@media (min-width:1400px)'));
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(app.includes("setProperty('--doc-zoom'"));
  assert.ok(!app.includes('docCanvas.style.zoom'));
});

test('print hides all chrome', () => {
  const css = readFileSync(root + 'styles/simple.css', 'utf8');
  const block = css.slice(css.indexOf('@media print{'), css.lastIndexOf('}'));
  assert.ok(block.includes('.format-bar'));
  assert.ok(block.includes('.menu-strip'));
  assert.ok(block.includes('.doc-stats-bar'));
  assert.ok(block.includes('.canvas{ zoom:1 !important'));
  assert.ok(block.includes('zoom:1 !important; }'));
});

test('quick access bar floats', () => {
  const css = readFileSync(root + 'styles/simple.css', 'utf8');
  const block = css.slice(css.indexOf('.format-bar{'), css.indexOf('}', css.indexOf('.format-bar{')));
  assert.ok(block.includes('left:50%'));
  assert.ok(block.includes('transform:translateX(-50%)'));
  assert.ok(block.includes('border-radius:999px'));
  assert.ok(block.includes('box-shadow:0 8px 22px'));
  assert.ok(block.includes('bottom:var(--quick-bottom)'));
  assert.ok(block.includes('height:var(--fmt-h)'));
  const swatch = css.slice(css.indexOf('.format-bar button.fb-sw{'), css.indexOf('}', css.indexOf('.format-bar button.fb-sw{')));
  assert.ok(swatch.includes('aspect-ratio:1 / 1'));
  assert.ok(swatch.includes('border-radius:50%'));
  const html = readFileSync(root + 'midad-app.html', 'utf8');
  assert.ok(html.includes('transform:translateX(-50%)'));
  assert.ok(html.includes('border-radius:999px'));
});

test('no AI-looking icons remain', () => {
  const tpl = readFileSync(root + 'template.html', 'utf8');
  assert.ok(!tpl.includes('i-sparkle'));
  assert.ok(!tpl.includes('M11.017'));
  assert.ok(tpl.includes('id="i-proof"'));
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(!app.includes('i-sparkle'));
});

test('quick action targets exist in the page', () => {
  const menus = readFileSync(root + 'src/ui/menus.js', 'utf8');
  const tpl = readFileSync(root + 'template.html', 'utf8');
  const selectors = [...menus.matchAll(/\['([^']*(?:#|data-)[^']*)',\s*'[^']+',/g)].map(m => m[1]);
  assert.ok(selectors.length >= 10);
  for (const sel of selectors) {
    if (sel.startsWith('#')) assert.ok(tpl.includes('id="' + sel.slice(1) + '"'), 'missing ' + sel);
    else if (sel.includes('data-tool="')) assert.ok(tpl.includes('data-tool="' + sel.split('"')[1] + '"'), 'missing ' + sel);
    else if (sel.includes('data-cmd="')) assert.ok(tpl.includes('data-cmd="' + sel.split('"')[1] + '"'), 'missing ' + sel);
  }
  assert.ok(readFileSync(root + 'src/app.js', 'utf8').includes("kind === 'print'"));
});

test('version badge is 1.2.8 not v3', () => {
  const css = readFileSync(root + 'styles/simple.css', 'utf8');
  assert.ok(css.includes('content:"1.2.8"'), 'badge must show 1.2.8');
  assert.ok(!css.includes('content:"v3"'), 'v3 badge must be gone');
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(app.includes("'1.2.8'"), 'fallback version must be 1.2.8');
  assert.ok(!app.includes("'1.2.7'"), 'stale 1.2.7 must be gone');
  const preload = readFileSync(root + 'midad-desktop/preload.js', 'utf8');
  assert.ok(preload.includes("version: '1.2.8'"));
  const pkg = JSON.parse(readFileSync(root + 'midad-desktop/package.json', 'utf8'));
  assert.equal(pkg.version, '1.2.8');
});

test('shape and diagram stroke, color and size are controllable', () => {
  const tpl = readFileSync(root + 'template.html', 'utf8');
  for (const id of ['shapeStrokeWidth', 'shapeSize', 'shapeBoxSize', 'mathStroke', 'mathSize', 'mfColor']) {
    assert.match(tpl, new RegExp('id="' + id + '"'), 'missing control ' + id);
  }
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(app.includes('--shape-stroke:'));
  assert.ok(app.includes('--shape-font:'));
  assert.ok(app.includes('--shape-box:'));
  assert.ok(app.includes('--math-stroke:'));
  assert.ok(app.includes('--math-w:'));
  assert.ok(app.includes('shape-color|shape-soft|math-stroke'));
  const css = readFileSync(root + 'styles/app.css', 'utf8');
  assert.ok(css.includes('border:var(--shape-stroke,2px)'));
  assert.ok(css.includes('font-size:var(--shape-font,.95em)'));
  assert.ok(css.includes('stroke-width:var(--math-stroke,1.6)'));
  assert.ok(css.includes('max-width:var(--math-w,260px)'));
});

test('Mathcha diagram and plot palettes are available', () => {
  const tpl = readFileSync(root + 'template.html', 'utf8');
  for (const tab of ['tech', 'plots']) {
    assert.match(tpl, new RegExp('data-mathtab="' + tab + '"'), 'missing tab ' + tab);
  }
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(app.includes('const TECH_SHAPES'));
  assert.ok(app.includes('const PLOT_TYPES'));
  assert.ok(app.includes('function techShapeFigure'));
  assert.ok(app.includes('function mathPlotType'));
  assert.ok(app.includes('MATH_GALLERY.tech = TECH_SHAPES.map(([id, label])'));
  const tech = app.slice(app.indexOf('const TECH_SHAPES'), app.indexOf('const PLOT_TYPES'));
  assert.ok((tech.match(/\['[a-z0-9]+',/g) || []).length >= 30, 'expanded technical shapes');
  const plots = app.slice(app.indexOf('const PLOT_TYPES'), app.indexOf('function techShapeFigure'));
  assert.ok((plots.match(/\['[a-z0-9]+',/g) || []).length >= 13, 'plot types');
  const css = readFileSync(root + 'styles/app.css', 'utf8');
  assert.ok(css.includes('.math-figure svg.tech-symbol{'));
});

test('Mathcha symbol autocomplete panel is available', () => {
  const tpl = readFileSync(root + 'template.html', 'utf8');
  for (const id of ['acPanel', 'acSearch', 'acTabs', 'acList', 'eqTexPreview']) {
    assert.match(tpl, new RegExp('id="' + id + '"'), 'missing ' + id);
  }
  for (const tab of ['all', 'composite', 'categories', 'custom', 'drawing']) {
    assert.match(tpl, new RegExp('data-actab="' + tab + '"'), 'missing ac tab ' + tab);
  }
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(app.includes('const AC_SYMBOLS'));
  assert.ok(app.includes('function renderAc'));
  assert.ok(app.includes('function insertTextAtCaret'));
  assert.ok(app.includes("acTabs.addEventListener('click'"));
  assert.ok(app.includes('texToMath(mfExpr.value)'));
  assert.ok(app.includes("AC_CUSTOM_KEY"));
  const css = readFileSync(root + 'styles/app.css', 'utf8');
  assert.ok(css.includes('.ac-panel{'));
  assert.ok(css.includes('.ac-item{'));
});

test('math figures are driven by an editable equation', () => {
  const tpl = readFileSync(root + 'template.html', 'utf8');
  assert.match(tpl, /id="mathEqLabel"/);
  assert.match(tpl, /id="mathUpdateBtn"/);
  assert.match(tpl, /math-eq-field/);
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(app.includes('function mathEval'));
  assert.ok(app.includes('function mathDualPlot'));
  assert.ok(app.includes('function mathChartValues'));
  assert.ok(app.includes('const MATH_EQ_DEFAULTS'));
  assert.ok(app.includes('const MATH_EQ_LABELS'));
  assert.ok(app.includes('let mathTargetFigure'));
  assert.ok(app.includes('mathTargetFigure.dataset.mathEq'));
  assert.ok(app.includes("event.target.closest('.math-figure')"));
  assert.ok(app.includes("'data-math-kind','data-math-eq'"));
  /* المعادلة تتحكم بكل الأنواع لا بالدوال وحدها */
  for (const key of ['angle', 'circleR', 'parabola', 'ellipse', 'hyperbola', 'bar', 'pie']) {
    assert.ok(app.includes(key + ':'), 'equation default for ' + key);
  }
});

test('math drawing tools cover graphs, geometry and charts', () => {
  const tpl = readFileSync(root + 'template.html', 'utf8');
  for (const id of ['mathDrawDialog', 'mathDrawTabs', 'mathGallery', 'mathPreview', 'mathDrawInsert', 'mfExpr', 'mathValues']) {
    assert.match(tpl, new RegExp('id="' + id + '"'), 'missing ' + id);
  }
  for (const tab of ['func', 'axes', 'geo', 'conic', 'chart']) {
    assert.match(tpl, new RegExp('data-mathtab="' + tab + '"'), 'missing tab ' + tab);
  }
  assert.match(tpl, /data-insert="mathdraw"/);
  assert.match(tpl, /id="i-chart"/);
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(app.includes('function mathEval'));
  assert.ok(app.includes('function mathPlot'));
  assert.ok(app.includes('function mathChart'));
  assert.ok(app.includes("kind === 'mathdraw'"));
  for (const kind of ['cartesian', 'numberline', 'polar', 'angle', 'triangle', 'parabola', 'ellipse', 'hyperbola', 'bar', 'line', 'pie']) {
    assert.ok(app.includes("'" + kind + "'"), 'missing diagram ' + kind);
  }
  const css = readFileSync(root + 'styles/app.css', 'utf8');
  assert.ok(css.includes('.math-figure{'));
  assert.ok(css.includes('.math-preview{'));
  /* SVG مسموح داخل المستند وإلا جُرّد عند التصدير */
  assert.ok(app.includes("'svg','g','path','rect','circle'"));
  assert.ok(app.includes("'viewbox','d','cx'"));
});

test('drawing tools include shapes, styles and freehand canvas', () => {
  const tpl = readFileSync(root + 'template.html', 'utf8');
  for (const tab of ['basic', 'flow', 'decor', 'draw']) {
    assert.match(tpl, new RegExp('data-shapetab="' + tab + '"'), 'missing tab ' + tab);
  }
  for (const id of ['shapeTabs', 'shapePicker', 'drawPad', 'drawColor', 'drawWidth', 'drawUndo', 'drawClear', 'drawInsert', 'shapeArrowDir', 'shapeStroke', 'shapeFill']) {
    assert.match(tpl, new RegExp('id="' + id + '"'), 'missing ' + id);
  }
  const shapes = [...tpl.matchAll(/data-shape="([^"]+)"/g)].map(m => m[1]);
  assert.ok(shapes.length >= 15, 'expanded shape gallery, found ' + shapes.length);
  for (const shape of ['diamond', 'parallelogram', 'hexagon', 'chevron', 'cloud', 'callout', 'cross', 'check']) {
    assert.ok(shapes.includes(shape), 'missing shape ' + shape);
  }
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(app.includes('function redrawPad'));
  assert.ok(app.includes("drawPad.toDataURL('image/png')"));
  assert.ok(app.includes('function setShapeTab'));
  assert.ok(app.includes('stroke-dashed') && app.includes('arr-both'));
  const css = readFileSync(root + 'styles/app.css', 'utf8');
  assert.ok(css.includes('.paper-body .shape-diamond{'));
  assert.ok(css.includes('.draw-pad{'));
  assert.ok(css.includes('.shape-tabs{'));
});

test('equation editor has Mathcha-style tools', () => {
  const tpl = readFileSync(root + 'template.html', 'utf8');
  for (const id of ['eqTabs', 'eqPalette', 'eqLive', 'eqLatex', 'eqLatexApply', 'eqInsertBtn']) {
    assert.match(tpl, new RegExp('id="' + id + '"'), 'missing ' + id);
  }
  for (const cat of ['basic', 'greek', 'ops', 'rel', 'arrows', 'struct']) {
    assert.match(tpl, new RegExp('data-eqtab="' + cat + '"'), 'missing category ' + cat);
  }
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(app.includes('const EQ_PALETTE'));
  assert.ok(app.includes('function texToMath'));
  assert.ok(app.includes('function insertEqHtml'));
  assert.ok(/function renderEqPresets/.test(app));
  const presets = app.slice(app.indexOf('const EQ_PRESETS'), app.indexOf('function renderEqPresets'));
  assert.ok((presets.match(/label:/g) || []).length >= 15, 'expanded math presets');
  /* الأصناف الجديدة مسموحة حتى لا تُجرّد عند التصدير/الاستيراد */
  for (const cls of ['binom', 'mwrap', 'cases', 'bigop', 'accent', 'mrow', 'mbody']) {
    assert.ok(app.includes("'" + cls + "'"), 'class not allowed: ' + cls);
  }
  const css = readFileSync(root + 'styles/app.css', 'utf8');
  assert.ok(css.includes('.mwrap{'));
  assert.ok(css.includes('.cases{'));
  assert.ok(css.includes('.bigop{'));
  assert.ok(css.includes('.eq-dialog .eq-palette{'));
});

test('highlight does not shift the text', () => {
  const css = readFileSync(root + 'styles/app.css', 'utf8');
  const hlRules = css.split('\n').filter(l => /\.paper-body \.hl-/.test(l));
  assert.ok(hlRules.length >= 5, 'highlight palettes must exist');
  /* أي padding أفقي يُزيح النص عند تطبيق التظليل */
  assert.ok(hlRules.every(l => !/\bpadding\s*:/.test(l)), 'highlight rules must not add padding');
  assert.ok(hlRules.every(l => /background\s*:/.test(l)), 'highlight rules must still color the background');
});

test('menus stay fast and keep the text selection', () => {
  const css = readFileSync(root + 'styles/simple.css', 'utf8');
  /* انتقالات أسرع من .16s — وبدون transform حتى لا يُغلق قوائم النظام في كروم */
  assert.ok(css.includes('transition:opacity .1s ease,visibility .1s'));
  assert.ok(!css.includes('.16s ease'));
  assert.ok(!/\.editor-toolbar\{[^}]*transform:(?!none)/.test(css), 'toolbar must not animate transform (dismisses native popups)');
  const app = readFileSync(root + 'src/app.js', 'utf8');
  /* النقر على أي واجهة لا يُسقط التحديد — ما عدا الكتابة والمدخلات وشريط التمرير */
  assert.ok(app.includes("target.closest('.paper, .paper-body, [contenteditable=\"true\"]')"));
  assert.ok(app.includes("target.closest('input, textarea, select')"));
  assert.ok(app.includes('target.scrollHeight > target.clientHeight + 4'));
  const handler = (app.match(/document\.addEventListener\('mousedown', event => \{[\s\S]*?\}, true\);/) || [''])[0];
  assert.ok(handler.includes("closest('.paper"), 'global handler must skip the writing page');
  assert.ok(handler.includes('event.preventDefault()'), 'global handler must prevent default');
  /* معالجات عامة محمية من أهداف غير العناصر (تُسبّب خطأ وتُغلق القوائم) */
  const guards = (app.match(/typeof event\.target\.closest !== 'function'/g) || []).length;
  assert.ok(guards >= 4, 'document click handlers must guard the target, found ' + guards);
  const settings = readFileSync(root + 'src/ui/settings.js', 'utf8');
  assert.ok(settings.includes("typeof event.target.closest !== 'function'"));
  /* النافذة لا تُغلق بعد اختيار اللون من الصندوق */
  assert.ok(!app.includes("bindColorPicker($('#popColorInput'), () => (popoverMode === 'highlight' ? 'highlight' : 'text'), () => closeFormatPopover())"));
});

test('color box keeps selection and applies the last color', () => {
  const app = readFileSync(root + 'src/app.js', 'utf8');
  /* حوار نظام الألوان يُفقد التحديد — يجب التقاطه قبله وإعادته بعده */
  assert.ok(app.includes("el.addEventListener('pointerdown', capture)"));
  assert.ok(app.includes("el.addEventListener('mousedown', capture)"));
  assert.ok(app.includes("el.addEventListener('input', apply)"));
  assert.ok(app.includes('sel.addRange(saved)'));
  /* بدون إزالة اللون القديم تبقى الأصناف متداخلة ويبقى الأول سائداً */
  assert.ok(app.includes('stripInlineProp(contents, prop)'));
  assert.ok(app.includes('function stripInlineProp'));
  assert.ok(app.includes('flattenEmptyInline(contents)'));
  assert.ok(app.includes('stripPrefixClasses(contents, prefix)'));
});

test('every color tool has a color box', () => {
  const tpl = readFileSync(root + 'template.html', 'utf8');
  /* صناديق اختيار أي لون في كل أداة ألوان */
  for (const id of ['popColorInput', 'fbTextColor', 'fbHlColor', 'qbTextColor', 'qbHlColor', 'tableColorCustom', 'shapeColorCustom']) {
    assert.match(tpl, new RegExp('id="' + id + '"'), 'missing color box ' + id);
  }
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(app.includes("bindColorPicker($('#fbTextColor'), 'text')"));
  assert.ok(app.includes("bindColorPicker($('#fbHlColor'), 'highlight')"));
  assert.ok(app.includes("bindColorPicker($('#qbTextColor'), 'text')"));
  assert.ok(app.includes('function applyPickedColor'));
  assert.ok(app.includes("tableColor.dataset.customHex = hex"));
  assert.ok(app.includes("shapeColor.dataset.customHex = hex"));
  const css = readFileSync(root + 'styles/simple.css', 'utf8');
  assert.ok(css.includes('.format-bar input.fb-color{'));
  assert.ok(css.includes('.tb-popover .pop-pick input[type="color"]{'));
  assert.ok(readFileSync(root + 'styles/app.css', 'utf8').includes('.doc-table.tbl-custom th{'));
});

test('color, highlight and border popovers are visible', () => {
  const css = readFileSync(root + 'styles/simple.css', 'utf8');
  const hideLine = css.slice(css.indexOf('.quick-bar,'), css.indexOf('\n', css.indexOf('.quick-bar,')));
  /* فُرض display:none !important على .tb-popover فكانت النوافذ المنبثقة غير مرئية */
  assert.ok(!hideLine.includes('.tb-popover'), 'tb-popover must not be force-hidden');
  assert.ok(css.includes('.tb-popover{ z-index:800 !important; }'));
  const tpl = readFileSync(root + 'template.html', 'utf8');
  assert.match(tpl, /data-popover="text"/);
  assert.match(tpl, /data-popover="highlight"/);
  assert.match(tpl, /data-popover="border"/);
});

test('border tool passes body to getTargetBlocks', () => {
  const app = readFileSync(root + 'src/app.js', 'utf8');
  /* بدون وسيط كانت تُرجع [] فتعمل الحواف بلا نتيجة */
  assert.ok(app.includes('getTargetBlocks(currentBody())'));
  const calls = [...app.matchAll(/getTargetBlocks\(([^)]*)\)/g)].map(m => m[1]);
  assert.ok(calls.every(c => c.trim().length > 0), 'every getTargetBlocks call needs a body');
});

test('format bar shows active state and keeps selection', () => {
  const app = readFileSync(root + 'src/app.js', 'utf8');
  /* شريط التنسيق يشارك في تحديث الحالة */
  assert.ok(app.includes("both('.tb-btn[data-cmd]')"));
  assert.ok(app.includes("$$('#formatBar ' + sel.replace('.tb-btn', '')"));
  /* لا يُسقط تحديداً سليماً داخل القسم */
  assert.ok(app.includes('body.contains(sel.getRangeAt(0).commonAncestorContainer)) return body'));
  const css = readFileSync(root + 'styles/simple.css', 'utf8');
  assert.ok(css.includes('.format-bar button.is-active{'));
});

test('every called helper exists (no undefined functions)', () => {
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(/function renumberQuestionsHtml\(/.test(app), 'renumberQuestionsHtml must be defined');
  assert.ok(app.includes('renumberQuestionsHtml(s.body)'), 'renumber tool must call it');
  /* لا يُستدعى أي اسم غير معرّف من الدوال المفقودة الشائعة */
  const called = [...app.matchAll(/\b(renumberQuestionsHtml|applyZoom|execFormat|printDoc|openFind|openPreview|handleTool)\(/g)].map(m => m[1]);
  for (const name of new Set(called)) assert.ok(new RegExp('function ' + name + '\\(').test(app), name + ' undefined');
});

test('format bar reaches color and highlight commands', () => {
  const bars = readFileSync(root + 'src/ui/bars.js', 'utf8');
  assert.ok(bars.includes("rail.querySelector(sel) || document.querySelector('#quickBar ' + sel)"));
  const tpl = readFileSync(root + 'template.html', 'utf8');
  assert.match(tpl, /id="formatBar"/);
  assert.match(tpl, /id="quickBar"/);
  const app = readFileSync(root + 'src/app.js', 'utf8');
  assert.ok(app.includes('btn.dataset.tc'));
  assert.ok(app.includes('btn.dataset.hl'));
});

test('every quick action has a working handler', () => {
  const menus = readFileSync(root + 'src/ui/menus.js', 'utf8');
  const app = readFileSync(root + 'src/app.js', 'utf8');
  const handlers = {
    '#newDocBtn': 'newDocBtn.addEventListener', '#importBtn': 'importBtn.addEventListener',
    '[data-tool="save"]': 'dataset.tool', '#exportBtn': 'exportBtn.addEventListener',
    '[data-tool="print"]': "kind === 'print'", '[data-cmd="undo"]': 'execCommand',
    '[data-cmd="redo"]': 'execCommand', '#findBtn': 'openFind', '#rulerBtn': 'rulerBtn',
    '#previewBtn': 'previewBtn', '#zoomOutBtn': 'zoomOutBtn.addEventListener',
    '#zoomResetBtn': 'zoomResetBtn.addEventListener', '#zoomInBtn': 'zoomInBtn.addEventListener',
    '#creditsBtn': 'creditsBtn'
  };
  const sels = [...menus.matchAll(/\['([^']*(?:#|data-)[^']*)',\s*'[^']+',/g)].map(m => m[1]);
  assert.equal(sels.length, 14);
  for (const sel of sels) assert.ok(handlers[sel] && app.includes(handlers[sel]), 'unwired: ' + sel);
});

test('zoom controls stay visible', () => {
  const css = readFileSync(root + 'styles/simple.css', 'utf8');
  const hideLine = css.slice(css.indexOf('.app-header #findBtn'), css.indexOf('\n', css.indexOf('.app-header #findBtn')));
  assert.ok(!hideLine.includes('#zoomGroup'));
  assert.ok(css.includes('.app-header #zoomGroup{ display:flex !important; }'));
  assert.ok(readFileSync(root + 'template.html', 'utf8').includes('id="zoomGroup"'));
  const menus = readFileSync(root + 'src/ui/menus.js', 'utf8');
  assert.ok(menus.includes("['#zoomOutBtn'"));
  assert.ok(menus.includes("['#zoomInBtn'"));
  assert.ok(menus.includes("qa-glyph"));
});

test('document settings button present', () => {
  const js = readFileSync(root + 'src/ui/settings.js', 'utf8');
  assert.ok(js.includes('settingsToggleBtn'));
  assert.ok(js.includes('إعدادات المستند'));
  const html = readFileSync(root + 'midad-app.html', 'utf8');
  assert.ok(html.includes('settingsToggleBtn'));
});

test('delegated handlers present in built script', () => {
  assert.ok(script.includes('initQuickActions'));
  assert.ok(script.includes('initFormatBar'));
  assert.ok(script.includes('groupToolbarTools'));
});

test('visual checklist committed', () => {
  assert.ok(readFileSync(root + 'tests/visual-checklist.md', 'utf8').includes('المحرر'));
});
