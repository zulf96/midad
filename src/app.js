
/* ============================================================
   مِداد — منطق التطبيق
   ============================================================ */
/* خريطة الوحدات الداخلية (ملف واحد مكتفٍ بذاته):
   storage  : loadState / persist / queueDesktopSave / scheduleSave
   model    : normalizeDoc / normalizeComments / normalizeRevisions / seedDoc
   sanitize : sanitizeHtml / safeStyle / ALLOWED_*
   export   : exportHtml / exportDocx / to_pdf(print) / exportJson
   docxIO   : readDocxZip / docxToSections / handleDocxImport
   editor   : renderEditor / syncBodyFromDom / renderLibrary / insertHtml
   review   : renumberReferences / runGrammarCheck / resolveRevision
   ui       : openCommandPalette / groupToolbarTools / initSidePanels
*/
(function(){
'use strict';

const STORE_KEY = 'midad.studio.v1';
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const uid = () => (window.crypto && crypto.randomUUID)
  ? crypto.randomUUID()
  : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);

const esc = (value = '') => String(value).replace(/[&<>"']/g, ch => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
));

const toAr = n => String(n).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);

const TYPES = {
  handout: 'ملزمة',
  lecture: 'محاضرة',
  summary: 'ملخص',
  exam: 'بنك أسئلة',
  book: 'كتاب'
};
const TYPE_KICKER = {
  handout: 'ملزمة دراسية',
  lecture: 'محاضرة أكاديمية',
  summary: 'ملخص مراجعة',
  exam: 'بنك أسئلة',
  book: 'كتاب دراسي'
};
const ACCENTS = {
  coral: '#C66B3D',
  green: '#606C38',
  navy: '#16283d',
  purple: '#7c5cff',
  teal: '#0ea5a4',
  amber: '#f5a524',
  rose: '#e84393',
  indigo: '#4361ee',
  slate: '#64748b',
  crimson: '#d7263d'
};
const ACCENT_KEYS = Object.keys(ACCENTS);
const FRAME_KEYS = ['none', 'thin', 'double', 'dashed', 'corners', 'classic', 'ornate', 'gradient', 'shadowbox', 'waves', 'grid'];
const MARGIN_KEYS = ['narrow', 'normal', 'wide', 'custom'];
/* الهوامش الافتراضية بالملّيمترات (t أعلى، r أيمن، b أسفل، l أيسر) */
const MARGIN_MM = {
  narrow: { t: 10, r: 12, b: 10, l: 12 },
  normal: { t: 15, r: 16, b: 15, l: 16 },
  wide:   { t: 20, r: 22, b: 20, l: 22 }
};
/* مقاسات الورق بالبكسل (96dpi) وبالملّيمترات للطباعة */
const PAGE_SIZES = {
  A4:     { w: 794, h: 1123, mmw: 210,   mmh: 297 },
  A5:     { w: 560, h: 794,  mmw: 148,   mmh: 210 },
  Letter: { w: 816, h: 1056, mmw: 215.9, mmh: 279.4 },
  Legal:  { w: 816, h: 1344, mmw: 215.9, mmh: 355.6 },
  B5:     { w: 666, h: 945,  mmw: 176,   mmh: 250 }
};
function pageDims(doc) {
  const key = (doc && doc.pageSize) in PAGE_SIZES ? doc.pageSize : 'A4';
  const base = PAGE_SIZES[key];
  const land = !!doc && doc.orientation === 'landscape';
  return {
    w: land ? base.h : base.w,
    h: land ? base.w : base.h,
    mmw: land ? base.mmh : base.mmw,
    mmh: land ? base.mmw : base.mmh,
    name: key,
    css: key + (land ? ' landscape' : ' portrait')
  };
}
function normalizeMarginsMm(raw) {
  const base = MARGIN_MM[MARGIN_KEYS.includes(raw.margins) ? raw.margins : 'normal'] || MARGIN_MM.normal;
  const src = raw && typeof raw.marginsMm === 'object' && raw.marginsMm ? raw.marginsMm : {};
  const num = v => {
    const n = Math.round(Number(v) * 10) / 10;
    return isFinite(n) ? Math.min(80, Math.max(0, n)) : null;
  };
  return {
    t: num(src.t) != null ? num(src.t) : base.t,
    r: num(src.r) != null ? num(src.r) : base.r,
    b: num(src.b) != null ? num(src.b) : base.b,
    l: num(src.l) != null ? num(src.l) : base.l
  };
}
const COVER_LAYOUTS = ['classic', 'modern', 'academic', 'minimal', 'banner', 'editorial'];
const COVER_TEMPLATES = ['soft', 'tech', 'custom'];
const BACK_TEMPLATES = ['soft', 'tech'];
const COVER_ELEMENTS = ['kicker', 'title', 'subtitle', 'rule', 'meta', 'stamp', 'footer', 'brand'];
/* العناصر الانسيابية في عمود الغلاف — تصلح لإعادة الترتيب فوق/تحت */
const COVER_FLOW_ELS = ['kicker', 'title', 'subtitle', 'rule', 'meta'];
const FONT_CHOICES = ['cairo', 'tajawal', 'amiri', 'dubai', 'readex', 'ibm'];

/* قيم الخطوط المسموحة: المدمجة + المرفوعة (up:الاسم) + خطوط النظام (sys:العائلة) */
function isValidFontValue(v) {
  if (FONT_CHOICES.includes(v)) return true;
  if (typeof v !== 'string') return false;
  if (v.startsWith('up:')) return v.length > 3 && v.length <= 64;
  if (v.startsWith('sys:')) return v.length > 4 && v.length <= 100;
  return false;
}
function fontStackFor(doc, value) {
  value = value || doc.font;
  if (typeof value === 'string' && value.startsWith('up:')) {
    const f = (doc.customFonts || []).find(x => x.name === value.slice(3));
    return f ? '"' + f.name.replace(/["\\]/g, '') + '", var(--font-body)' : '';
  }
  if (typeof value === 'string' && value.startsWith('sys:')) {
    return '"' + value.slice(4).replace(/["\\]/g, '') + '", var(--font-body)';
  }
  return '';
}
const TABLE_STYLES = ['plain', 'banded', 'grid', 'minimal', 'bordered', 'soft'];
const TABLE_COLORS = ['coral', 'green', 'navy', 'purple', 'teal', 'amber', 'rose', 'slate'];
const BORDER_STYLES = ['none', 'solid', 'double', 'dashed', 'dotted', 'rounded', 'shadow', 'gradient', 'glow'];
const IMG_FRAMES = ['none', 'thin', 'shadow', 'round', 'double', 'paper', 'polaroid'];
const MOVEABLE_TAGS = new Set(['figure', 'table', '.shape', '.callout', '.qa-item', '.eq', 'img', 'svg']);

const dateFmt = (() => {
  try { return new Intl.DateTimeFormat('ar', { day: 'numeric', month: 'short' }); }
  catch (e) { return { format: d => d.toLocaleDateString() }; }
})();
const fmtDate = ts => { try { return dateFmt.format(new Date(ts)); } catch (e) { return ''; } };

/* ---------- تنظيف HTML ---------- */
const ALLOWED_TAGS = new Set([
  'p','div','span','br','hr','h1','h2','h3','h4','h5','h6',
  'strong','b','em','i','u','s','strike','sup','sub','small','mark','code','pre',
  'ul','ol','li','blockquote','a','table','thead','tbody','tfoot','tr','th','td','caption',
  'colgroup','col',
  'figure','figcaption','img',
  'svg','g','path','rect','circle','ellipse','line','polyline','polygon','text','tspan','defs','marker'
]);
const DROP_TAGS = new Set([
  'script','style','iframe','object','embed','link','meta','base','form','input','button',
  'textarea','select','option','math','video','audio','source','canvas','noscript','template'
]);
const ALLOWED_CLASSES = new Set([
  'eq','expr','op','frac','top','bottom','sqrt','radical','radicand','lims','inline-eq',
  'binom','mwrap','mbody','mrow','mcell','cases','accent','bigop','lim','sym','stackrel',
  'paren','bracket','bar','hat','tilde','vec','dot','ddot','under',
  'callout','callout-info','callout-warn','callout-tip','callout-danger','qa-item','qa-exam',
  'note','note-tip','note-warn','note-danger','note-idea','problem-box','given','required','law','steps','solution',
  'note-head','note-info','nk-ico','pb-head','pb-tag','pb-body','pb-row',
  'qa-q','qa-a','qa-badge','qa-marks','gw','qa-points',
  'layer-behind','layer-front','movable',
  'doc-table','doc-table-band','doc-table-grid','doc-table-minimal','doc-table-bordered','doc-table-soft',
  'tbl-coral','tbl-green','tbl-navy','tbl-purple','tbl-teal','tbl-amber','tbl-rose','tbl-slate',
  'tbl-head-repeat','tbl-fit-page','tbl-fit-content','tbl-fit-equal',
  'ca-tl','ca-tc','ca-tr','ca-ml','ca-mc','ca-mr','ca-bl','ca-bc','ca-br',
  'cm-tight','cm-normal','cm-wide','cd-rtl','cd-ltr','keep-next','keep-lines',
  'no-print','symbol-chip',
  'doc-figure','doc-img','img-full','img-lg','img-md','img-sm','img-center','img-right','img-left',
  'img-frame-none','img-frame-thin','img-frame-shadow','img-frame-round','img-frame-double','img-frame-paper','img-frame-polaroid',
  'shape','shape-box','shape-round','shape-circle','shape-arrow','shape-line','shape-triangle','shape-star',
  'shape-diamond','shape-terminus','shape-parallelogram','shape-hexagon','shape-chevron','shape-trapezoid',
  'shape-dot','shape-cloud','shape-callout','shape-pentagon','shape-cross','shape-check',
  'arr-left','arr-both','stroke-dashed','stroke-dotted','fill-none','drawing','math-figure',
  'shape-coral','shape-green','shape-navy','shape-purple','shape-amber','shape-rose',
  'bd-none','bd-solid','bd-double','bd-dashed','bd-dotted','bd-rounded','bd-shadow','bd-gradient','bd-glow',
  'align-right','align-center','align-left','align-justify',
  'indent-1','indent-2','indent-3','indent-4','indent-5','indent-6',
  'fs-sm','fs-lg','fs-xl','fs-xxl','lh-tight','lh-normal','lh-loose','lh-xloose','fs-inline',
  'ls-tight','ls-wide','ls-wider','ls-widest','ps-none','ps-tight','ps-normal','ps-wide','pf-inline',
  'tc-coral','tc-green','tc-navy','tc-purple','tc-amber','tc-rose','tc-muted',
  'hl-yellow','hl-green','hl-coral','hl-blue','hl-purple',
  'font-cairo','font-tajawal','font-amiri','font-dubai','font-readex','font-ibm',
  'fs-10','fs-11','fs-12','fs-13','fs-14','fs-16','fs-18','fs-20','fs-24','fs-28','fs-32','fs-36',
  'movable','dragging',
  'fn-ref','fn-item','fn-num','notes-block','doc-caption','cap-num','xref','xref-flash','comment-anchor','review-track-on','diff-del','diff-ins','spell-error','spell-word','spell-sug','spell-row','proof-on','heading-7','heading-8','heading-9','grammar-row'
]);
const ALLOWED_ATTRS = new Set(['class','href','target','rel','dir','colspan','rowspan','span','title','src','alt','data-move','data-fn','data-kind','data-notes','data-cap-id','data-cap-n','data-ref','data-ref-id','data-comment-id',
  'viewbox','d','cx','cy','r','rx','ry','x','y','x1','x2','y1','y2','points','stroke','stroke-width','stroke-opacity','stroke-dasharray','stroke-linecap','stroke-linejoin','fill','fill-opacity','opacity','transform','text-anchor','font-family','font-size','font-weight','marker-end','marker-start','marker-mid','width','height','preserveaspectratio','data-math-kind','data-math-eq']);

/* ----- وضع الأغلفة المستوردة (HTML): وسم SVG وخصائصه ----- */
/* ملاحظة: الفحص يجري بأسماء صغيرة (toLowerCase) — المتصفح يصحّح حالة وسوم وخصائص SVG تلقائيًا عند الإخراج */
const COVER_TAGS = new Set([...ALLOWED_TAGS, 'svg','g','path','rect','circle','ellipse','line','polyline','polygon',
  'defs','lineargradient','radialgradient','stop','text','tspan','clippath','use','title','desc','pattern','marker']);
const COVER_DROP_TAGS = new Set([...DROP_TAGS].filter(t => t !== 'svg'));
const COVER_ATTRS = new Set([...ALLOWED_ATTRS,
  'id','viewbox','d','fill','fill-opacity','stroke','stroke-width','stroke-opacity','stroke-dasharray',
  'stroke-linecap','stroke-linejoin','cx','cy','r','rx','ry','x','y','x1','x2','y1','y2','points','transform',
  'offset','stop-color','stop-opacity','gradientunits','gradienttransform','text-anchor','font-family','font-size',
  'font-weight','preserveaspectratio','xmlns','opacity','width','height','version','patternunits','clip-rule',
  'fill-rule','dominant-baseline','letter-spacing','stroke-miterlimit','vector-effect']);
/* أصناف التطبيق المحجوزة — تُرفض داخل الأغلفة المستوردة لمنع تضارب التنسيق */
const RESERVED_CLASS_RE = /^(paper|cover|canvas|editor|library|toc|doc-|qa-|note|problem|layer|movable|quick|ccv|app-|view-|sheet-|toast|dialog|preview|shape|eq|watermark|blank-|page-|blank)/;

function coverClassOk(c) { return !RESERVED_CLASS_RE.test(c); }

function safeCoverStyle(raw) {
  let s = String(raw || '');
  s = s.replace(/javascript\s*:/gi, '');
  s = s.replace(/expression\s*\([^)]*\)/gi, '');
  s = s.replace(/position\s*:\s*fixed/gi, 'position:absolute');
  s = s.replace(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi, (m, q, u) => /^data:image\//i.test(u.trim()) ? m : 'none');
  return s.slice(0, 4000);
}

/* تحويل CSS الملف المستورد إلى CSS محصور داخل .ccv مع إزالة الخطير */
function scopeCoverCss(css) {
  css = String(css || '');
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  css = css.replace(/@import[^;]+;?/gi, '');
  css = css.replace(/javascript\s*:/gi, '');
  css = css.replace(/expression\s*\(/gi, '(');
  css = css.replace(/-moz-binding[^;}]+;?/gi, '');
  css = css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (m, q, u) => /^data:image\//i.test(u.trim()) ? m : 'none');
  css = css.replace(/position\s*:\s*fixed/gi, 'position:absolute');
  css = css.slice(0, 150000);

  function scopeSelector(sel) {
    return sel.split(',').map(part => {
      let s = part.trim();
      if (!s) return '';
      const low = s.toLowerCase();
      if (low === 'html' || low === 'body' || low === ':root' || low === 'html body' || low === '*') return '.ccv';
      if (/^(html|body|:root)\b/.test(low)) return s.replace(/^(html|body|:root)/i, '.ccv');
      s = s.replace(/(^|[\s>~+,])\.ccv\b/gi, '$1'); /* منع التكرار عند إعادة التطهير */
      return '.ccv ' + s;
    }).filter(Boolean).join(', ');
  }

  let out = '';
  function walk(chunk) {
    let idx = 0;
    while (idx < chunk.length) {
      const bracePos = chunk.indexOf('{', idx);
      if (bracePos < 0) break;
      const sel = chunk.slice(idx, bracePos).trim();
      let depth = 1, j = bracePos + 1;
      while (j < chunk.length && depth > 0) {
        if (chunk[j] === '{') depth++;
        else if (chunk[j] === '}') depth--;
        j++;
      }
      const body = chunk.slice(bracePos + 1, j - 1);
      if (sel.startsWith('@media') || sel.startsWith('@supports')) {
        out += sel + '{';
        walk(body);
        out += '}';
      } else if (sel.startsWith('@')) {
        out += sel + '{' + body + '}';
      } else {
        const scoped = scopeSelector(sel);
        if (scoped) out += scoped + '{' + body + '}';
      }
      idx = j;
    }
  }
  walk(css);
  return out;
}

function parseCoverFile(text) {
  const doc = new DOMParser().parseFromString(String(text || ''), 'text/html');
  let css = '';
  Array.from(doc.querySelectorAll('style')).forEach(s => { css += s.textContent + '\n'; });
  const bodyHtml = doc.body ? doc.body.innerHTML : '';
  const title = (doc.title || '').trim().slice(0, 80);
  return {
    name: title || 'غلاف مستورد',
    css: scopeCoverCss(css),
    html: sanitizeHtml(bodyHtml, { svg: true })
  };
}

function normalizeCustomCover(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = String(raw.name || 'غلاف مستورد').slice(0, 80);
  const css = scopeCoverCss(String(raw.css || ''));
  const html = sanitizeHtml(String(raw.html || ''), { svg: true });
  if (!html.trim() && !css.trim()) return null;
  return { id: (typeof raw.id === 'string' && raw.id) || uid(), name, css, html, createdAt: Number(raw.createdAt) || Date.now() };
}

/** @module sanitize يطهّر HTML بقائمة بيضاء من الوسوم والخصائص. */
function sanitizeHtml(html, opts) {
  const allowSvg = !!(opts && opts.svg);
  const tags = allowSvg ? COVER_TAGS : ALLOWED_TAGS;
  const drop = allowSvg ? COVER_DROP_TAGS : DROP_TAGS;
  const classes = allowSvg ? null : ALLOWED_CLASSES;
  const attrs = allowSvg ? COVER_ATTRS : ALLOWED_ATTRS;
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html || '');

  function safeStyle(raw) {
    const out = [];
    let rest = raw;
    /* نمط ترقيم القوائم المختار من محرّر السؤال/الجواب (قيمة من قائمة بيضاء فقط) */
    const lst = /(?:^|[;\s])list-style-type\s*:\s*([a-z-]+)/i.exec(raw);
    if (lst && /^(arabic-indic|arabic-letter|arabic-word|lower-roman|lower-alpha|decimal)$/.test(lst[1].toLowerCase())) {
      out.push('list-style-type:' + lst[1].toLowerCase());
    }
    /* حجم خط مضمّن للنص المحدد فقط (px أو em أو %) ضمن حدود آمنة */
    const fsMatch = /(?:^|[;\s])font-size\s*:\s*(\d{1,3}(?:\.\d+)?)(px|em|%)/i.exec(raw);
    if (fsMatch) {
      const unit = fsMatch[2].toLowerCase();
      let num = parseFloat(fsMatch[1]);
      if (unit === 'px') num = Math.max(6, Math.min(96, num));
      else num = Math.max(0.4, Math.min(4, num));
      out.push('font-size:' + (Math.round(num * 100) / 100) + unit);
    }
    /* خصائص نسخ التنسيق: وزن/نمط/زخرفة/تباعد أحرف وهوامش فقرة */
    const fw = /(?:^|[;\s])font-weight\s*:\s*(bold|normal|[1-9]00)\b/i.exec(raw);
    if (fw) out.push('font-weight:' + fw[1].toLowerCase());
    const fst = /(?:^|[;\s])font-style\s*:\s*(italic|normal)\b/i.exec(raw);
    if (fst) out.push('font-style:' + fst[1].toLowerCase());
    const deco = /(?:^|[;\s])text-decoration(?:-line)?\s*:\s*([a-z\s-]+)/i.exec(raw);
    if (deco) {
      const tokens = deco[1].toLowerCase().split(/\s+/).filter(t => /^(underline|line-through|none)$/.test(t));
      if (tokens.length) out.push('text-decoration:' + Array.from(new Set(tokens)).join(' '));
    }
    const lsp = /(?:^|[;\s])letter-spacing\s*:\s*(-?\d{1,3}(?:\.\d+)?)(px|em|pt)/i.exec(raw);
    if (lsp) {
      const len = lsp[2].toLowerCase();
      let num = parseFloat(lsp[1]);
      if (len === 'pt') num = Math.max(-3, Math.min(12, num));
      else num = Math.max(-3, Math.min(12, num));
      out.push('letter-spacing:' + (Math.round(num * 100) / 100) + len);
    }
    ['margin-top', 'margin-bottom'].forEach(side => {
      const mm = new RegExp('(?:^|[;\\s])' + side + '\\s*:\\s*(-?\\d{1,3}(?:\\.\\d+)?)(px|em|pt)', 'i').exec(raw);
      if (!mm) return;
      let num = parseFloat(mm[1]);
      const unit = mm[2].toLowerCase();
      if (unit === 'pt') num = Math.max(-30, Math.min(90, num));
      else num = Math.max(-40, Math.min(120, num));
      out.push(side + ':' + (Math.round(num * 100) / 100) + unit);
    });
    const move = /transform\s*:\s*translate\(\s*(-?\d{1,5})px\s*,\s*(-?\d{1,5})px\s*\)/i.exec(rest);
    if (move) {
      const x = Math.max(-3000, Math.min(3000, Number(move[1])));
      const y = Math.max(-3000, Math.min(3000, Number(move[2])));
      if (x || y) out.push('transform:translate(' + x + 'px,' + y + 'px)');
    }
    const colorVal = '(#[0-9a-fA-F]{3,6}|rgba?\\(\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*,\\s*\\d{1,3}(?:\\s*,\\s*(?:0|1|0?\\.\\d+))?\\s*\\))';
    const bg = new RegExp('background-color\\s*:\\s*' + colorVal, 'i').exec(rest);
    if (bg) { out.push('background-color:' + bg[1]); rest = rest.replace(bg[0], ''); }
    const fg = new RegExp('(?:^|[;\\s])color\\s*:\\s*' + colorVal, 'i').exec(rest);
    if (fg) out.push('color:' + fg[1]);
    const width = /(?:^|[;\s])width\s*:\s*(\d{1,4}(?:\.\d+)?)(px|%)/i.exec(rest);
    if (width) {
      const num = width[2] === '%' ? Math.min(100, parseFloat(width[1])) : Math.min(4000, parseFloat(width[1]));
      out.push('width:' + num + width[2]);
      rest = rest.replace(width[0], '');
    }
    /* الارتفاع والحد الأدنى للارتفاع (تحجيم حر للعناصر) */
    const minHeight = /(?:^|[;\s])min-height\s*:\s*(\d{1,4}(?:\.\d+)?)(px|%)/i.exec(rest);
    if (minHeight) {
      const num = minHeight[2] === '%' ? Math.min(100, parseFloat(minHeight[1])) : Math.min(4000, parseFloat(minHeight[1]));
      out.push('min-height:' + num + minHeight[2]);
      rest = rest.replace(minHeight[0], '');
    }
    const height = /(?:^|[;\s])height\s*:\s*(\d{1,4}(?:\.\d+)?)(px|%)/i.exec(rest);
    if (height) {
      const num = height[2] === '%' ? Math.min(100, parseFloat(height[1])) : Math.min(4000, parseFloat(height[1]));
      out.push('height:' + num + height[2]);
      rest = rest.replace(height[0], '');
    }
    ['top', 'left'].forEach(side => {
      const sideMatch = new RegExp('(?:^|[;\\s])' + side + '\\s*:\\s*(-?\\d{1,5})px', 'i').exec(rest);
      if (sideMatch) {
        out.push(side + ':' + Math.max(-3000, Math.min(3000, Number(sideMatch[1]))) + 'px');
        rest = rest.replace(sideMatch[0], '');
      }
    });
    const wm = /--mx\s*:\s*(-?\d{1,5})px/i.exec(raw);
    const hm = /--my\s*:\s*(-?\d{1,5})px/i.exec(raw);
    if (wm) out.push('--mx:' + Math.max(-3000, Math.min(3000, Number(wm[1]))) + 'px');
    if (hm) out.push('--my:' + Math.max(-3000, Math.min(3000, Number(hm[1]))) + 'px');
    /* متغيرات تحكم الأشكال والرسوم: السماكة والحجم واللون */
    for (const m of raw.matchAll(/(--(?:shape-stroke|shape-font|shape-box|shape-color|shape-soft|math-stroke|math-w|math-color))\s*:\s*([^;]{1,40})/gi)) {
      const val = m[2].trim();
      if (/^#[0-9a-f]{3,8}$/i.test(val) || /^\d{1,4}(?:\.\d+)?(?:px|em|%)?$/i.test(val)) {
        out.push(m[1].toLowerCase() + ':' + val);
      }
    }
    return out.join(';');
  }

  function cleanNode(node) {
    if (node.nodeType === 3) return;
    if (node.nodeType !== 1) { node.remove(); return; }
    const tag = node.tagName.toLowerCase();
    if (drop.has(tag)) { node.remove(); return; }
    if (!tags.has(tag)) {
      const moved = Array.from(node.childNodes);
      node.replaceWith(...moved);
      moved.forEach(cleanNode);
      return;
    }
    if (tag === 'img') {
      const src = node.getAttribute('src') || '';
      if (!/^data:image\/(?:png|jpe?g|gif|webp);base64,/i.test(src) && !/^https:\/\//i.test(src)) {
        node.remove();
        return;
      }
    }
    Array.from(node.attributes).forEach(attr => {
      const name = attr.name.toLowerCase();
      const value = attr.value || '';
      if (name.startsWith('on') || name === 'srcdoc') {
        node.removeAttribute(attr.name);
      } else if (name === 'style') {
        const safe = allowSvg ? safeCoverStyle(value) : safeStyle(value);
        if (safe) node.setAttribute('style', safe); else node.removeAttribute(attr.name);
      } else if (name === 'href') {
        if (!/^(https?:|mailto:|#|\/)/i.test(value.trim())) node.removeAttribute('href');
      } else if (name === 'src') {
        if (!/^data:image\/(?:png|jpe?g|gif|webp);base64,/i.test(value.trim()) && !/^https:\/\//i.test(value.trim())) {
          node.removeAttribute('src');
        }
      } else if (name === 'class') {
        const kept = value.split(/\s+/).filter(c => classes ? classes.has(c) : coverClassOk(c)).join(' ');
        if (kept) node.setAttribute('class', kept); else node.removeAttribute('class');
      } else if (name === 'dir') {
        if (!/^(rtl|ltr|auto)$/i.test(value)) node.removeAttribute('dir');
      } else if (name === 'colspan' || name === 'rowspan') {
        if (!/^\d{1,2}$/.test(value)) node.removeAttribute(attr.name);
      } else if (!attrs.has(name)) {
        node.removeAttribute(attr.name);
      }
    });
    Array.from(node.childNodes).forEach(cleanNode);
  }

  Array.from(tpl.content.childNodes).forEach(cleanNode);
  return tpl.innerHTML;
}

const plainText = html => {
  const box = document.createElement('div');
  box.innerHTML = String(html || '');
  return box.textContent || '';
};
const countWords = html => {
  const text = plainText(html).replace(/\u00a0/g, ' ').trim();
  return text ? text.split(/\s+/).length : 0;
};
const docWords = doc => doc.sections.reduce((n, s) => n + countWords(s.body), 0);

/* ---------- القوالب ---------- */
function templateSections(kind) {
  const mk = (title, body) => ({ id: uid(), title, body });

  if (kind === 'lecture') {
    return [
      mk('أهداف المحاضرة',
        '<p>بنهاية هذه المحاضرة يكون الطالب قادرًا على:</p><ul><li>توضيح المفاهيم الأساسية للموضوع.</li><li>التمييز بين المفاهيم المتشابهة وتطبيقها.</li><li>حل أمثلة عملية مرتبطة بالمحتوى.</li></ul>'),
      mk('المفاهيم الأساسية',
        '<p>ابدأ بتعريف المصطلح المحوري في المحاضرة، ثم اربطه بالمصطلحات الفرعية.</p><div class="callout"><strong>تذكّر:</strong> التعريف الدقيق يسبق التطبيق دائمًا؛ راجع المصطلح قبل الانتقال إلى الأمثلة.</div><h3>المصطلحات</h3><ul><li><strong>المصطلح الأول:</strong> تعريف موجز.</li><li><strong>المصطلح الثاني:</strong> تعريف موجز.</li></ul>'),
      mk('الشرح',
        '<p>اعرض الفكرة الرئيسة في فقرة واضحة، ثم فصّلها في نقاط قصيرة. استخدم العناوين الفرعية لتقسيم الشرح الطويل.</p><h3>الفكرة الأولى</h3><p>اكتب الشرح هنا، وأضف مثالًا أو معادلة عند الحاجة.</p><h3>الفكرة الثانية</h3><p>اربط الفكرة الثانية بالأولى، وأشر إلى ما سيأتي لاحقًا.</p>'),
      mk('أمثلة تطبيقية',
        '<p>طبّق ما تعلمته على المثال التالي، ثم انتقل إلى التمرين.</p><table class="doc-table"><thead><tr><th>المعطيات</th><th>المطلوب</th><th>الخطوة</th></tr></thead><tbody><tr><td>—</td><td>—</td><td>—</td></tr><tr><td>—</td><td>—</td><td>—</td></tr></tbody></table><div class="qa-item"><p><strong>س</strong> ما الفكرة التي يوضحها هذا المثال؟</p><p><strong>ج</strong> اكتب الإجابة في سطرين.</p></div>'),
      mk('خلاصة',
        '<div class="callout"><strong>خلاصة المحاضرة:</strong> لخّص هنا ثلاث نقاط لا تغادر ذهن الطالب.</div><ul><li>النقطة الأولى.</li><li>النقطة الثانية.</li><li>النقطة الثالثة.</li></ul>')
    ];
  }

  if (kind === 'summary') {
    return [
      mk('الفكرة العامة',
        '<p>لخّص الموضوع في فقرة واحدة لا تتجاوز خمسة أسطر: ما المشكلة؟ وما الحل أو الإطار الذي يقدمه الدرس؟</p><div class="callout"><strong>جوهر الدرس:</strong> اكتب الجملة التي تلخّص كل شيء في سطر واحد.</div>'),
      mk('تعريفات مركزة',
        '<table class="doc-table"><thead><tr><th>المفهوم</th><th>التعريف</th><th>مثال</th></tr></thead><tbody><tr><td>المفهوم الأول</td><td>تعريف قصير ودقيق.</td><td>مثال سريع.</td></tr><tr><td>المفهوم الثاني</td><td>تعريف قصير ودقيق.</td><td>مثال سريع.</td></tr><tr><td>المفهوم الثالث</td><td>تعريف قصير ودقيق.</td><td>مثال سريع.</td></tr></tbody></table>'),
      mk('نقاط الحفظ',
        '<ul><li>القاعدة الأولى: صياغتها المختصرة.</li><li>القاعدة الثانية: صياغتها المختصرة.</li><li>الاستثناء المهم: متى لا تنطبق القاعدة؟</li></ul>'),
      mk('أسئلة سريعة',
        '<div class="qa-item"><p><strong>س</strong> ما الفرق بين المفهوم الأول والثاني؟</p><p><strong>ج</strong> اكتب الفرق في سطر واحد.</p></div><div class="qa-item"><p><strong>س</strong> متى نستخدم القاعدة الثانية؟</p><p><strong>ج</strong> اكتب الإجابة هنا.</p></div>')
    ];
  }

  if (kind === 'exam') {
    return [
      mk('تعليمات الاختبار',
        '<div class="callout"><strong>تعليمات:</strong> اقرأ السؤال كاملًا قبل الإجابة، وأجب عن الأسئلة المقالية في المساحات المخصصة.</div><ul><li>الزمن المخصص: ٦٠ دقيقة.</li><li>الدرجة الكلية: ٤٠ درجة.</li><li>يُسمح باستخدام الآلة الحاسبة.</li></ul>'),
      mk('أسئلة مقالية',
        '<p><strong>السؤال الأول:</strong> اشرح الفكرة الرئيسة للموضوع مع مثال تطبيقي.</p><p><strong>السؤال الثاني:</strong> قارن بين المفهومين مع ذكر أوجه التشابه والاختلاف.</p>'),
      mk('أسئلة قصيرة',
        '<div class="qa-item"><p><strong>س</strong> عرّف المصطلح الأساسي.</p><p><strong>ج</strong> </p></div><div class="qa-item"><p><strong>س</strong> اذكر مثالين على التطبيق.</p><p><strong>ج</strong> </p></div><div class="qa-item"><p><strong>س</strong> ما الشرط الذي يجب توفره؟</p><p><strong>ج</strong> </p></div>'),
      mk('مساحة الحل',
        '<p>استخدم هذه الصفحة لكتابة الحلول أو ملاحظات التصحيح.</p><hr><hr><hr>')
    ];
  }

  if (kind === 'book') {
    return [
      mk('المقدمة',
        '<p>قدّم هنا موضوع الكتاب، ولمن كُتب، وما الذي سيخرج به القارئ بعد إتمامه.</p><h3>لمن هذا الكتاب؟</h3><p>اكتب وصفًا للفئة المستهدفة.</p><h3>كيف تقرأ هذا الكتاب؟</h3><p>اشرح بنية الفصول وطريقة الاستفادة منها.</p>'),
      mk('الفصل الأول',
        '<p>افتتح الفصل بسؤال أو مشكلة، ثم اعرض المفاهيم الأساسية.</p><h3>١.١ المفهوم الأول</h3><p>الشرح هنا.</p><h3>١.٢ المفهوم الثاني</h3><p>الشرح هنا.</p>'),
      mk('الفصل الثاني',
        '<p>ابنِ على ما سبق، وانتقل من الأساسيات إلى التطبيقات.</p><h3>٢.١ التطبيق الأول</h3><p>الشرح هنا.</p><h3>٢.٢ التطبيق الثاني</h3><p>الشرح هنا.</p>'),
      mk('الخاتمة',
        '<div class="callout"><strong>ختامًا:</strong> أعد صياغة الفكرة الكبرى للكتاب في فقرة واحدة.</div><p>يمكنك إضافة قائمة مراجع أو تمارين ختامية هنا.</p>')
    ];
  }

  return [ mk('المقدمة', '') ];
}

/* ---------- مستند تعريفي أول ---------- */
function seedDoc() {
  const mk = (title, body) => ({ id: uid(), title, body });
  return {
    id: uid(),
    type: 'handout',
    title: 'مقدمة في الجبر الخطي',
    subtitle: 'ملزمة مراجعة شاملة: المتجهات، المصفوفات، والمحددات',
    author: 'د. سارة العتيبي',
    institution: 'كلية العلوم — قسم الرياضيات',
    year: '2026',
    accent: 'coral',
    customAccent: '',
    fontSize: 'md',
    frame: 'none',
    frameColor: '#16283d',
    frameWidth: 2,
    frameGradient: true,
    margins: 'normal',
    marginsMm: { t: 15, r: 16, b: 15, l: 16 },
    pageSize: 'A4',
    orientation: 'portrait',
    showPageNumbers: true,
    showToc: true,
    showCover: true,
    footerAuthor: '',
    watermark: { type: 'none', text: '', image: '', color: '#16283d', size: 90, opacity: 0.15, position: 'center', rotation: -30, layer: 'front' },
    font: 'cairo',
    coverLayout: 'classic',
    coverTemplate: 'soft',
    subject: '',
    stage: '',
    edition: '',
    showBackCover: false,
    backTemplate: 'tech',
    backContent: normalizeBackContent({}),
    coverElements: ['kicker','title','subtitle','rule','meta','stamp','footer','brand'],
    customColors: [],
    customFonts: [],
    createdAt: Date.now() - 86400000 * 3,
    updatedAt: Date.now() - 3600000,
    sections: [
      mk('أهداف الملزمة',
        '<p>تهدف هذه الملزمة إلى تقديم مراجعة مركزة لأهم مفاهيم الجبر الخطي، مع أمثلة محلولة تساعدك على الربط بين النظرية والتطبيق.</p><ul><li>التمييز بين المتجهات والمصفوفات وإجراء العمليات الأساسية عليها.</li><li>حساب المحددات واستخدامها في تحديد قابلية المصفوفة للعكس.</li><li>تطبيق المفاهيم في حل أنظمة المعادلات الخطية.</li></ul>'),
      mk('المتجهات في المستوى',
        '<p>المتجه كمية لها مقدار واتجاه، ويُكتب على الصورة <span class="inline-eq">v = (v₁, v₂)</span> في المستوى الثنائي. ويُحسب طول المتجه من العلاقة:</p><div class="eq"><span class="expr">|<i>v</i>| = <span class="sqrt"><span class="radical">√</span><span class="radicand"><i>v</i><sub>1</sub><sup>2</sup> + <i>v</i><sub>2</sub><sup>2</sup></span></span></span></div><h3>العمليات الأساسية</h3><ul><li><strong>الجمع:</strong> نجمع المركبات المتناظرة.</li><li><strong>الضرب القياسي:</strong> نضرب كل مركبة في العدد نفسه.</li><li><strong>الضرب القياسي الداخلي:</strong> حاصل جمع جداءات المركبات.</li></ul><div class="callout"><strong>تذكّر:</strong> اتجاه المتجه لا يتغير عند ضربه في عدد موجب، وينعكس عند ضربه في عدد سالب.</div>'),
      mk('المصفوفات',
        '<p>المصفوفة جدول من الأعداد مرتبة في صفوف وأعمدة، ونقول إنها من الرتبة <span class="inline-eq">m × n</span> إذا احتوت على <span class="inline-eq">m</span> صفًا و<span class="inline-eq">n</span> عمودًا.</p><table class="doc-table"><thead><tr><th>النوع</th><th>الوصف</th><th>مثال</th></tr></thead><tbody><tr><td>مربعة</td><td>عدد الصفوف يساوي عدد الأعمدة.</td><td>٢ × ٢</td></tr><tr><td>قطرية</td><td>جميع العناصر خارج القطر تساوي صفرًا.</td><td>diag(1, 2)</td></tr><tr><td>واحدية</td><td>قطرية عناصر قطرها تساوي واحدًا.</td><td>I₂</td></tr></tbody></table><h3>ضرب المصفوفات</h3><p>لا يُعرّف ضرب مصفوفتين إلا إذا كان عدد أعمدة الأولى مساويًا لعدد صفوف الثانية، والناتج ليس تبديليًا عمومًا.</p>'),
      mk('المحددات',
        '<p>محدد المصفوفة المربعة عدد يرتبط بها، ويُرمز له بـ <span class="inline-eq">det(A)</span>. ولمصفوفة من الرتبة ٢ × ٢:</p><div class="eq"><span class="expr">det(<i>A</i>) = <i>a</i><i>d</i> − <i>b</i><i>c</i></span></div><p>تكون المصفوفة قابلة للعكس إذا وفقط إذا كان محددها لا يساوي صفرًا. ويمكن استخدام المحدد في حل أنظمة المعادلات بقاعدة كرامر.</p><div class="callout"><strong>ملاحظة مهمة:</strong> إذا كان <span class="inline-eq">det(A) = 0</span> فالمصفوفة شاذة (غير قابلة للعكس)، ويعني ذلك أن صفوفها (أو أعمدتها) مرتبطة خطيًا.</div>'),
      mk('مثال محلول',
        '<p>حل المعادلة التربيعية التالية باستخدام القانون العام:</p><div class="eq"><span class="expr"><i>x</i> = <span class="frac"><span class="top">−<i>b</i> ± <span class="sqrt"><span class="radical">√</span><span class="radicand"><i>b</i><sup>2</sup> − 4<i>ac</i></span></span></span><span class="bottom">2<i>a</i></span></span></span></div><p>نعوّض بقيم المعاملات في القانون، ثم نبسّط المقدار تحت الجذر قبل حساب الجذرين.</p><div class="qa-item"><p><strong>س</strong> ما الشرط اللازم لوجود حلول حقيقية؟</p><p><strong>ج</strong> أن يكون المميز <span class="inline-eq">b² − 4ac ≥ 0</span>.</p></div>'),
      mk('خلاصة ومراجعة',
        '<div class="callout"><strong>خلاصة سريعة:</strong> المتجه يحمل مقدارًا واتجاهًا، والمصفوفة تنظم البيانات في شبكة، والمحدد يخبرنا عن قابلية المصفوفة للعكس.</div><div class="qa-item"><p><strong>س</strong> متى تكون المصفوفة غير قابلة للعكس؟</p><p><strong>ج</strong> عندما يكون محددها صفرًا.</p></div><div class="qa-item"><p><strong>س</strong> هل ضرب المصفوفات تبديلي؟</p><p><strong>ج</strong> لا، إلا في حالات خاصة مثل المصفوفات القطرية المتوافقة.</p></div>')
    ]
  };
}

/* ---------- الحالة والتخزين ---------- */
const WM_POSITIONS = ['top-right','top-center','top-left','mid-right','center','mid-left','bottom-right','bottom-center','bottom-left'];
const WM_POSITION_XY = {
  'top-right': [14, 84], 'top-center': [14, 50], 'top-left': [14, 16],
  'mid-right': [50, 84], 'center': [50, 50], 'mid-left': [50, 16],
  'bottom-right': [86, 84], 'bottom-center': [86, 50], 'bottom-left': [86, 16]
};

function normalizeWatermark(raw) {
  const wm = raw && typeof raw === 'object' ? raw : {};
  const image = /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(String(wm.image || '')) ? String(wm.image) : '';
  return {
    type: ['none', 'text', 'image'].includes(wm.type) ? wm.type : 'none',
    text: String(wm.text || '').slice(0, 60),
    image: image,
    color: /^#[0-9a-fA-F]{6}$/.test(String(wm.color || '')) ? wm.color : '#16283d',
    size: Math.min(300, Math.max(20, Number(wm.size) || 90)),
    opacity: Math.min(1, Math.max(0.05, Number(wm.opacity) || 0.15)),
    position: WM_POSITIONS.includes(wm.position) ? wm.position : 'center',
    rotation: Math.min(90, Math.max(-90, Number(wm.rotation) || 0)),
    layer: wm.layer === 'behind' ? 'behind' : 'front'
  };
}

function normalizeBackContent(raw) {
  const bc = raw && typeof raw === 'object' ? raw : {};
  const feats = Array.isArray(bc.features) ? bc.features : [];
  const features = [];
  for (let i = 0; i < 4; i++) {
    const f = feats[i] && typeof feats[i] === 'object' ? feats[i] : {};
    features.push({
      title: String(f.title || '').slice(0, 60),
      text: String(f.text || '').slice(0, 200)
    });
  }
  return {
    quote: String(bc.quote || '').slice(0, 220),
    about: String(bc.about || '').slice(0, 600),
    edition: String(bc.edition || '').slice(0, 40),
    features: features
  };
}

function normalizeComments(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 200).map(c => ({
    id: String((c && c.id) || '').slice(0, 80),
    quote: String((c && c.quote) || '').slice(0, 200),
    text: String((c && c.text) || '').slice(0, 1200),
    author: String((c && c.author) || 'مِداد').slice(0, 60),
    time: Number(c && c.time) || Date.now(),
    resolved: !!(c && c.resolved)
  })).filter(c => c.id && c.text);
}
function normalizeRevisions(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 80).map(r => ({
    id: String((r && r.id) || '').slice(0, 80),
    sectionId: String((r && r.sectionId) || '').slice(0, 80),
    sectionTitle: String((r && r.sectionTitle) || '').slice(0, 120),
    before: String((r && r.before) || '').slice(0, 200000),
    after: String((r && r.after) || '').slice(0, 200000),
    time: Number(r && r.time) || Date.now(),
    author: String((r && r.author) || 'مِداد').slice(0, 60)
  })).filter(r => r.id && r.sectionId);
}

/** @module model يطبع مستنداً خاماً إلى نموذج مِداد صالح. */
function normalizeDoc(raw, preserveId) {
  if (!raw || typeof raw !== 'object') return null;
  const sections = Array.isArray(raw.sections)
    ? raw.sections.slice(0, 120).map(s => ({
        id: uid(),
        title: String((s && s.title) || '').slice(0, 200),
        body: sanitizeHtml(String((s && s.body) || '')),
        blank: !!(s && s.blank),
        continuation: !!(s && s.continuation),
        breakBefore: !!(s && s.breakBefore)
      }))
    : [];
  const now = Date.now();
  return {
    id: preserveId && typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    type: TYPES[raw.type] ? raw.type : 'handout',
    title: String(raw.title || 'مستند بدون عنوان').slice(0, 120),
    subtitle: String(raw.subtitle || '').slice(0, 160),
    author: String(raw.author || '').slice(0, 80),
    institution: String(raw.institution || '').slice(0, 100),
    year: String(raw.year || '').slice(0, 20),
    accent: [...ACCENT_KEYS, 'custom'].includes(raw.accent) ? raw.accent : 'coral',
    customAccent: /^#[0-9a-fA-F]{6}$/.test(raw.customAccent) ? raw.customAccent : '',
    fontSize: ['sm', 'md', 'lg'].includes(raw.fontSize) ? raw.fontSize : 'md',
    frame: FRAME_KEYS.includes(raw.frame) ? raw.frame : 'none',
    frameColor: /^#[0-9a-fA-F]{6}$/.test(raw.frameColor) ? raw.frameColor : '#16283d',
    frameWidth: Math.min(8, Math.max(1, Number(raw.frameWidth) || 2)),
    margins: MARGIN_KEYS.includes(raw.margins) ? raw.margins : 'normal',
    marginsMm: normalizeMarginsMm(raw),
    pageSize: (raw.pageSize in PAGE_SIZES) ? raw.pageSize : 'A4',
    orientation: raw.orientation === 'landscape' ? 'landscape' : 'portrait',
    columns: ['1','2','3'].indexOf(String(raw.columns || '1')) >= 0 ? String(raw.columns) : '1',
    firstPageHeader: String(raw.firstPageHeader || '').slice(0, 160),
    pageBorder: ['none','solid','double','dashed'].indexOf(raw.pageBorder) >= 0 ? raw.pageBorder : 'none',
    pageColor: /^#[0-9a-fA-F]{6}$/.test(raw.pageColor) ? raw.pageColor : '#ffffff',
    frameGradient: raw.frameGradient === undefined ? true : !!raw.frameGradient,
    font: isValidFontValue(raw.font) ? raw.font : 'cairo',
    coverLayout: COVER_LAYOUTS.includes(raw.coverLayout) ? raw.coverLayout : 'classic',
    coverTemplate: COVER_TEMPLATES.includes(raw.coverTemplate) ? raw.coverTemplate : 'soft',
    customCoverId: String(raw.customCoverId || '').slice(0, 40),
    subject: String(raw.subject || '').slice(0, 80),
    stage: String(raw.stage || '').slice(0, 80),
    edition: String(raw.edition || '').slice(0, 40),
    showBackCover: !!raw.showBackCover,
    backTemplate: BACK_TEMPLATES.includes(raw.backTemplate) ? raw.backTemplate : 'tech',
    backContent: normalizeBackContent(raw.backContent),
    coverElements: Array.isArray(raw.coverElements)
      ? raw.coverElements.filter(el => COVER_ELEMENTS.includes(el))
      : ['kicker','title','subtitle','rule','meta','stamp','footer','brand'],
    coverOrder: (function () {
      const arr = Array.isArray(raw.coverOrder) ? raw.coverOrder.filter(el => COVER_ELEMENTS.includes(el)) : [];
      if (!arr.length) return null;
      COVER_ELEMENTS.forEach(el => { if (!arr.includes(el)) arr.push(el); });
      return arr;
    })(),
    customColors: Array.isArray(raw.customColors)
      ? raw.customColors.map(c => String(c || '')).filter(c => /^#[0-9a-fA-F]{3,8}$/.test(c)).slice(0, 40)
      : [],
    customFonts: Array.isArray(raw.customFonts)
      ? raw.customFonts.map(f => ({ name: String((f && f.name) || '').slice(0, 60), url: String((f && f.url) || '').slice(0, 2500000) })).filter(f => f.name && f.url).slice(0, 12)
      : [],
    showPageNumbers: raw.showPageNumbers !== false,
    showToc: raw.showToc !== false,
    showCover: raw.showCover !== false,
    footerAuthor: String(raw.footerAuthor || '').slice(0, 80),
    watermark: normalizeWatermark(raw.watermark),
    createdAt: Number(raw.createdAt) || now,
    updatedAt: Number(raw.updatedAt) || now,
    comments: normalizeComments(raw.comments),
    revisions: normalizeRevisions(raw.revisions),
    sections: sections
  };
}

/* ---------- الدفعة ٣٩: القاموس العربي المدمج ---------- */
const AR_DICT_RAW = `
هذا هذه ذلك تلك الذين اللاتي الذي التي من إلى عن على في مع بين كان كانت يكون تكون قد لم لن لا نعم إذا عندما قبل بعد حول بدون ضد كل بعض اثنان اثنتان ثلاثة اربعة خمسة ستة سبعة ثمانية تسعة عشرة عدد واحد عدة أول ثاني ثالث رابع أخير آخر جديد قديم كبير صغير جيد أفضل مهم واضح بسيط مختلف متعدد عام خاص يوم وقت سنة شهر ساعة دقيقة ثانية صباح مساء الآن بداية نهاية وسط جانب أمام خلف فوق تحت يمين يسار شمال جنوب طريق بيت مدرسة جامعة كتاب دفتر قلم ورقة صفحة غلاف فهرس مستند ملزمة قسم عنوان فصل باب سطر كلمة جملة فقرة نص تنسيق جدول صورة شكل رسم معادلة سؤال جواب إجابة طالب مدرس أستاذ مادة دراسة مراجعة امتحان اختبار حل تمرين نظرية قانون مثال تعريف مفهوم نتيجة خلاصة هدف أهداف محاضرة ملخص بنك أسئلة الجبر حساب هندسة رياضيات فيزياء كيمياء تاريخ جغرافيا لغة عربية إنجليزية تنظير تطبيق أساسيات متغير ثابت دالة معادلة مصفوفة متجه محدد مجموع فرق ضرب قسمة نسبة عدد صحيح كسر عشري مربع جذر أساس لوغاريتم احتمال إحصاء رسم بياني منحنى نقطة خط مستقيم زاوية مثلث دائرة محيط مساحة حجم سطح مجسم مخروط أسطوانة كرة قطر نصف قطر مماس عمودي توازٍ متوازٍ مستطيل مربع معين شبه منحرف مثلثات دوائر زوايا أعداد عمليات حسابية قيم حلول معادلات مصفوفات متجهات محددات نظريات براهين تعاريف أمثلة تطبيقات تمارين مسائل نصوص معلومات بيانات تحليل تركيب مقارنة تصنيف ترتيب تسلسل تكرار تجربة ملاحظة استنتاج فرضية نهائية عملي نظري مرجع مراجع مصدر مصادر بحث مقالة تقرير تقديم خاتمة تمهيد مقدمة المادة الدراسية المرحلة الصفية المجموعة الأولى المجموعة الثانية السؤال الأول السؤال الثاني الإجابة الصحيحة درجة الدرجة العلامة نجاح رسوب مستوى تعليم تعليمي أكاديمي علمي عملي نظري منهج المنهج خطة الخطة درس الدروس وحدة الوحدات باب الأبواب فصل الفصول صفحة الصفحات مجلد المجلدات الطبعة الإصدار التحديث النسخة الحفظ التصدير الاستيراد الملف المستند المشروع القسم العنوان الترويسة التذييل الهامش الحاشية التعليق المراجعة التدقيق الإملائي التصحيح القاموس الكلمات الكلمة الحرف الرمز الجدول الأعمدة الصفوف الخلايا الصورة الأشكال الرسم المعادلات المتغيرات القيم النتائج الحلول الخطوات التفاصيل الشرح المثال التطبيق التمرين السؤال الجواب الإجابة الفكرة المفهوم التعريف القانون النظرية القاعدة الاستثناء الحالة الحالات الشرط Conditions النتيجة الخلاصة تلخيص تهدف مركزة لأهم مفاهيم خطي محلولة تساعدك الربط تمييز متجهات مصفوفات عمليات أساسية حساب محددات استخدامها تحديد قابلية عكس أنظمة معادلات خطية مراجعة شاملة`;

const AR_DICT = new Set(AR_DICT_RAW.split(/\s+/).map(normAr).filter(w => w.length > 1));

function normAr(word) {
  return String(word || '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/\u0640/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ؤئ]/g, 'ء')
    .replace(/[^\u0600-\u06FF]/g, '');
}
const AR_DISPLAY = new Map();
AR_DICT_RAW.split(/\s+/).forEach(w => { const n = normAr(w); if (n && !AR_DISPLAY.has(n)) AR_DISPLAY.set(n, w); });

const AR_PREFIXES = ['وال', 'بال', 'كال', 'لل', 'فال', 'ال', 'و', 'ب', 'ك', 'ل', 'ف'];
const AR_SUFFIXES = ['ها', 'كم', 'كن', 'هم', 'هن', 'ان', 'ات', 'ون', 'ين', 'ي', 'ه', 'ت'];
function isKnownArabic(word) {
  const n = normAr(word);
  if (!n) return true;
  if (AR_DICT.has(n) || (state.customDict || []).indexOf(n) >= 0) return true;
  for (const p of AR_PREFIXES) {
    if (n.indexOf(p) === 0 && AR_DICT.has(n.slice(p.length))) return true;
  }
  for (const suf of AR_SUFFIXES) {
    if (n.length > suf.length + 2 && n.endsWith(suf) && AR_DICT.has(n.slice(0, -suf.length))) return true;
  }
  for (const p of AR_PREFIXES) {
    if (n.indexOf(p) !== 0) continue;
    const rest = n.slice(p.length);
    for (const suf of AR_SUFFIXES) {
      if (rest.length > suf.length + 2 && rest.endsWith(suf) && AR_DICT.has(rest.slice(0, -suf.length))) return true;
    }
  }
  return false;
}
function editDistance(a, b) {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        m[i][j] = Math.min(m[i][j], m[i - 2][j - 2] + 1);
      }
    }
  }
  return m[a.length][b.length];
}
function spellSuggestions(word) {
  const n = normAr(word);
  if (AUTOCORRECT[n]) return [AUTOCORRECT[n]];
  const out = [];
  for (const cand of AR_DICT) {
    if (Math.abs(cand.length - n.length) > 2) continue;
    const d = editDistance(n, cand);
    if (d <= 2) out.push({ word: cand, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, 5).map(x => AR_DISPLAY.get(x.word) || x.word);
}
const AUTOCORRECT = {
  'اللغه': 'اللغة', 'المدرسه': 'المدرسة', 'الجامعه': 'الجامعة',
  'النتايج': 'النتائج', 'الاول': 'الأول', 'الاخر': 'الآخر',
  'الان': 'الآن', 'اما': 'أما', 'اذا': 'إذا', 'او': 'أو',
  'ان': 'أن', 'الرياضه': 'الرياضة', 'العلوم': 'العلوم',
  'معلومات': 'معلومات', 'الاسئله': 'الأسئلة', 'الاجابه': 'الإجابة',
  'الصفحه': 'الصفحة', 'الملزمه': 'الملزمة', 'المستند': 'المستند'
};
function normalizeDict(raw) {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.map(normAr).filter(w => w.length > 1))).slice(0, 1000);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.docs)) {
        const docs = parsed.docs.map(doc => normalizeDoc(doc, true)).filter(Boolean);
        const customCovers = Array.isArray(parsed.customCovers)
          ? parsed.customCovers.map(normalizeCustomCover).filter(Boolean).slice(0, 30)
          : [];
        return { docs, customCovers, customDict: normalizeDict(parsed.customDict) };
      }
    }
  } catch (err) {
    console.warn('تعذّر قراءة التخزين المحلي:', err);
  }
  return { docs: [seedDoc()], customCovers: [], customDict: [] };
}

const state = loadState();
let trackChanges = false;
let currentReviewTab = 'comments';
state.activeId = null;
state.customCovers = state.customCovers || [];

let saveTimer = null;
let desktopSaveTimer = null;

/* حفظ آمن على القرص (نسخة سطح المكتب) + مرآة في المتصفح */
function queueDesktopSave() {
  if (!window.midadDesktop || !window.midadDesktop.storage) return;
  clearTimeout(desktopSaveTimer);
  desktopSaveTimer = setTimeout(() => {
    try {
      const json = JSON.stringify({ version: 1, savedAt: Date.now(), docs: state.docs, customCovers: state.customCovers || [], customDict: state.customDict || [] });
      window.midadDesktop.storage.write(json)
        .then(ok => { if (ok === false) toast('تعذّر الحفظ في ملف البيانات الآمن.', 'error'); })
        .catch(() => {});
    } catch (err) { /* تجاهل */ }
  }, 1200);
}

async function hydrateFromDesktop() {
  if (!window.midadDesktop || !window.midadDesktop.storage) return;
  try {
    const raw = await window.midadDesktop.storage.read();
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.docs) && parsed.docs.length) {
        const local = (() => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (err) { return null; } })();
        const localSavedAt = local && local.savedAt ? local.savedAt : 0;
        const fileSavedAt = parsed.savedAt || 0;
        if (fileSavedAt >= localSavedAt) {
          state.docs = parsed.docs.map(d => normalizeDoc(d, true)).filter(Boolean);
          state.customCovers = Array.isArray(parsed.customCovers)
            ? parsed.customCovers.map(normalizeCustomCover).filter(Boolean) : [];
          persist();
          if (document.body.dataset.view === 'editor' && activeDoc()) renderEditor(true);
          renderLibrary();
          toast('تم تحميل مشاريعك من ملف البيانات الآمن على القرص.');
        }
      }
    } else if (state.docs.length) {
      window.midadDesktop.storage.write(JSON.stringify({
        version: 1, savedAt: Date.now(), docs: state.docs, customCovers: state.customCovers || [], customDict: state.customDict || []
      })).catch(() => {});
    }
    /* نسخة احتياطية يومية تلقائية */
    let lastBackup = 0;
    try { lastBackup = Number(localStorage.getItem('midad.lastBackup')) || 0; } catch (err) { /* تجاهل */ }
    if (Date.now() - lastBackup > 86400000 && state.docs.length) {
      window.midadDesktop.storage.backup(JSON.stringify({
        version: 1, savedAt: Date.now(), docs: state.docs, customCovers: state.customCovers || [], customDict: state.customDict || []
      })).then(name => {
        if (name) { try { localStorage.setItem('midad.lastBackup', String(Date.now())); } catch (err) { /* تجاهل */ } }
      }).catch(() => {});
    }
  } catch (err) { /* تجاهل */ }
}

/** @module storage يحفظ حالة التطبيق في localStorage ويرسل نسخة لسطح المكتب. */
function persist() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({ version: 1, savedAt: Date.now(), docs: state.docs, customCovers: state.customCovers || [], customDict: state.customDict || [] }));
    queueDesktopSave();
    return true;
  } catch (err) {
    const quota = err && (err.name === 'QuotaExceededError' || err.code === 22 || err.code === 1014);
    toast(quota
      ? 'امتلأت مساحة التخزين المحلي — صدّر نسخة JSON الآن لحماية عملك.'
      : 'تعذّر الحفظ في المتصفح. صدّر نسخة JSON لحماية عملك.', 'error');
    return false;
  }
}

function activeDoc() {
  return state.docs.find(d => d.id === state.activeId) || null;
}

function touchDoc(doc) {
  doc.updatedAt = Date.now();
}

/* ---------- مراجع العناصر ---------- */
const libraryHeader   = $('#libraryHeader');
const editorHeader    = $('#editorHeader');
const libraryView     = $('#libraryView');
const editorView      = $('#editorView');
const docGrid         = $('#docGrid');
const heroDocs        = $('#heroDocs');
const heroSections    = $('#heroSections');
const heroWords       = $('#heroWords');
const librarySearch   = $('#librarySearch');
const filterChips     = $('#filterChips');
const newDocBtn       = $('#newDocBtn');
const importBtn       = $('#importBtn');
const backBtn         = $('#backBtn');
const libBrand        = $('#libBrand');
const editorBrand     = $('#editorBrand');
const docTitleInput   = $('#docTitleInput');
const saveState       = $('#saveState');
const sidebarToggle   = $('#sidebarToggle');
const editorSidebar   = $('#editorSidebar');
const sidebarOverlay  = $('#sidebarOverlay');
const previewBtn      = $('#previewBtn');
const exportBtn       = $('#exportBtn');
const exportMenu      = $('#exportMenu');
const exportHtmlBtn   = $('#exportHtmlBtn');
const exportPdfBtn    = $('#exportPdfBtn');
const exportJsonBtn   = $('#exportJsonBtn');
const importJsonBtn   = $('#importJsonBtn');
const printBtn        = $('#printBtn');
const outlineCount    = $('#outlineCount');
const outlineList     = $('#outlineList');
const addSectionBtn   = $('#addSectionBtn');
const statWords       = $('#statWords');
const statSections    = $('#statSections');
const statPages       = $('#statPages');
const statPageSize    = $('#statPageSize');
const pageSizeSelect  = $('#pageSizeSelect');
const columnsSelect  = $('#columnsSelect');
const firstHeadInput = $('#firstHeadInput');
const pageBorderSelect = $('#pageBorderSelect');
const pageColorInput = $('#pageColorInput');
const orientationSelect = $('#orientationSelect');
const findBtn         = $('#findBtn');
const findDialog      = $('#findDialog');
const findInput       = $('#findInput');
const findCount       = $('#findCount');
const statRead        = $('#statRead');
const accentSwatches  = $('#accentSwatches');
const fontScale       = $('#fontScale');
const frameSelect     = $('#frameSelect');
const marginSelect    = $('#marginSelect');
const frameGradSwitch = $('#frameGradSwitch');
const margTEl         = $('#margT');
const margREl         = $('#margR');
const margBEl         = $('#margB');
const margLEl         = $('#margL');
const margDeleteBtn   = $('#margDeleteBtn');
const frameColorEl    = $('#frameColor');
const frameWidthEl    = $('#frameWidth');
const fontSelectEl    = $('#fontSelect');
const fontFamilySelect = $('#fontFamilySelect');
const coverLayoutEl   = $('#coverLayout');
const coverTemplateEl = $('#coverTemplate');
const backTemplateEl  = $('#backTemplate');
const customCoverSel  = $('#customCoverSel');
const importCoverBtn  = $('#importCoverBtn');
const coverElementsWrap = $('#coverElementsChecks');
const openCoverDesignBtn = $('#openCoverDesignBtn');
const coverDesignApplyBtn = $('#coverDesignApplyBtn');
const openWatermarkBtn = $('#openWatermarkBtn');
const footerAuthorInput = $('#footerAuthorInput');
const zoomInBtn       = $('#zoomInBtn');
const zoomOutBtn      = $('#zoomOutBtn');
const zoomResetBtn    = $('#zoomResetBtn');
const customAccentInput = $('#customAccentInput');
const brandSwitch     = $('#brandSwitch');
const watermarkDialog  = $('#watermarkDialog');
const wmType           = $('#wmType');
const wmText           = $('#wmText');
const wmTextGroup      = $('#wmTextGroup');
const wmImageGroup     = $('#wmImageGroup');
const wmFile           = $('#wmFile');
const wmPreview        = $('#wmPreview');
const wmSize           = $('#wmSize');
const wmSizeVal        = $('#wmSizeVal');
const wmOpacity        = $('#wmOpacity');
const wmOpacityVal     = $('#wmOpacityVal');
const wmRotation       = $('#wmRotation');
const wmRotationVal    = $('#wmRotationVal');
const wmColor          = $('#wmColor');
const wmPosGrid        = $('#wmPosGrid');
const wmLayer          = $('#wmLayer');
const wmApplyBtn       = $('#wmApplyBtn');
const wmRemoveBtn      = $('#wmRemoveBtn');
const symbolTabs      = $('#symbolTabs');
const noteBody        = $('#noteBody');
const noteKindGrid    = $('#noteKindGrid');
const tableStyle      = $('#tableStyle');
const tableColor      = $('#tableColor');
const tableAlign      = $('#tableAlign');
const tableCaption    = $('#tableCaption');
const tableBorders    = $('#tableBorders');
const imageFrame      = $('#imageFrame');
const customColorsList = $('#customColorsList');
const customColorInput = $('#customColorInput');
const customColorHex  = $('#customColorHex');
const addCustomColorBtn = $('#addCustomColorBtn');
const customFontsList = $('#customFontsList');
const customFontName  = $('#customFontName');
const customFontUrl   = $('#customFontUrl');
const addCustomFontBtn = $('#addCustomFontBtn');
const pageNumSwitch   = $('#pageNumSwitch');
const tocSwitch       = $('#tocSwitch');
const coverSwitch     = $('#coverSwitch');
const backSwitch      = $('#backSwitch');
const docTypeBadge    = $('#docTypeBadge');
const deleteDocBtn    = $('#deleteDocBtn');
const addBlankPageBtn = $('#addBlankPageBtn');
const editorToolbar   = $('#editorToolbar');
const fontSizeSelect  = $('#fontSizeSelect');
const lineHeightSelect = $('#lineHeightSelect');
const letterSpacingSelect = $('#letterSpacingSelect');
const paraSpaceSelect  = $('#paraSpaceSelect');
const formatPopover   = $('#formatPopover');
const quickBar        = $('#quickBar');
const formatPopoverTitle = $('#formatPopoverTitle');
const formatPopoverGrid  = $('#formatPopoverGrid');
const formatPopoverClear = $('#formatPopoverClear');
const docCanvas       = $('#docCanvas');
const newDocDialog    = $('#newDocDialog');
const newDocForm      = $('#newDocForm');
const newTitle        = $('#newTitle');
const newSubtitle     = $('#newSubtitle');
const newAuthor       = $('#newAuthor');
const newInstitution  = $('#newInstitution');
const newYear         = $('#newYear');
const newAccent       = $('#newAccent');
const templatePicker  = $('#templatePicker');
const equationDialog  = $('#equationDialog');
const eqPresets       = $('#eqPresets');
const eqTabs          = $('#eqTabs');
const eqPalette       = $('#eqPalette');
const eqLive          = $('#eqLive');
const eqTexPreview    = $('#eqTexPreview');
const eqLatex         = $('#eqLatex');
const eqLatexApply    = $('#eqLatexApply');
const eqInsertBtn     = $('#eqInsertBtn');
const acSearch        = $('#acSearch');
const acTabs          = $('#acTabs');
const acList          = $('#acList');
const eqLeft          = $('#eqLeft');
const eqOp            = $('#eqOp');
const eqRight         = $('#eqRight');
const eqShape         = $('#eqShape');
const eqCustomInsert  = $('#eqCustomInsert');
const tableDialog     = $('#tableDialog');
const tableRows       = $('#tableRows');
const tableCols       = $('#tableCols');
const tableHeader     = $('#tableHeader');
const tableInsertBtn  = $('#tableInsertBtn');
const imageDialog     = $('#imageDialog');
const imageFile       = $('#imageFile');
const imageAlt        = $('#imageAlt');
const imageCaption    = $('#imageCaption');
const imageSize       = $('#imageSize');
const imageAlign      = $('#imageAlign');
const imagePreview    = $('#imagePreview');
const imageInsertBtn  = $('#imageInsertBtn');
const shapeDialog     = $('#shapeDialog');
const shapePicker     = $('#shapePicker');
const shapeText       = $('#shapeText');
const shapeColor      = $('#shapeColor');
const shapeInsertBtn  = $('#shapeInsertBtn');
const shapeTabs       = $('#shapeTabs');
const shapeArrowDir   = $('#shapeArrowDir');
const shapeStroke     = $('#shapeStroke');
const shapeFill       = $('#shapeFill');
const shapeStrokeWidth = $('#shapeStrokeWidth');
const shapeSize       = $('#shapeSize');
const shapeBoxSize    = $('#shapeBoxSize');
const drawPanel       = $('#drawPanel');
const drawPad         = $('#drawPad');
const drawColor       = $('#drawColor');
const drawWidth       = $('#drawWidth');
const drawUndoBtn     = $('#drawUndo');
const drawClearBtn    = $('#drawClear');
const drawInsertBtn   = $('#drawInsert');
const mathDrawDialog  = $('#mathDrawDialog');
const mathDrawTabs    = $('#mathDrawTabs');
const mathGallery     = $('#mathGallery');
const mathPreview     = $('#mathPreview');
const mathDrawInsert  = $('#mathDrawInsert');
const mathUpdateBtn   = $('#mathUpdateBtn');
const mathEqLabel     = $('#mathEqLabel');
const mathValues      = $('#mathValues');
const mathLabels      = $('#mathLabels');
const mfExpr          = $('#mfExpr');
const mfXmin          = $('#mfXmin');
const mfXmax          = $('#mfXmax');
const mfYmin          = $('#mfYmin');
const mfYmax          = $('#mfYmax');
const mfColor         = $('#mfColor');
const mathStroke      = $('#mathStroke');
const mathSize        = $('#mathSize');
const symbolDialog    = $('#symbolDialog');
const symbolGrid      = $('#symbolGrid');
const noteDialog      = $('#noteDialog');
const noteKind        = $('#noteKind');
const noteTitle       = $('#noteTitle');
const noteInsertBtn   = $('#noteInsertBtn');
const problemDialog   = $('#problemDialog');
const problemGiven    = $('#problemGiven');
const problemRequired = $('#problemRequired');
const problemLaw      = $('#problemLaw');
const problemSolution = $('#problemSolution');
const problemInsertBtn = $('#problemInsertBtn');
const qaDialog        = $('#qaDialog');
const qaQuestion      = $('#qaQuestion');
const qaAnswer        = $('#qaAnswer');
const qaInsertBtn     = $('#qaInsertBtn');
const coverDesignDialog = $('#coverDesignDialog');
const coverImportDialog = $('#coverImportDialog');
const coverImportList   = $('#coverImportList');
const coverImportApplyBtn = $('#coverImportApplyBtn');
const coverNameInput    = $('#coverNameInput');
const coverHtmlFile     = $('#coverHtmlFile');
const confirmDialog   = $('#confirmDialog');
const confirmHeading  = $('#confirmHeading');
const confirmText     = $('#confirmText');
const confirmOk       = $('#confirmOk');
const previewDialog   = $('#previewDialog');
const previewScroll   = $('#previewScroll');
const previewPrintBtn = $('#previewPrintBtn');
const toastRegion     = $('#toastRegion');
const importFile      = $('#importFile');
const nightModeBtns    = [$('#nightModeBtn'), $('#nightModeBtnEditor')].filter(Boolean);
const creditsBtns      = [$('#creditsBtn'), $('#creditsBtnEditor'), $('#creditsFootBtn')].filter(Boolean);
const creditsDialog    = $('#creditsDialog');
const updatePrompt     = $('#updatePrompt');
const upVersion        = $('#upVersion');

/* ---------- التنبيهات ---------- */
function toast(message, kind = 'ok') {
  const el = document.createElement('div');
  el.className = 'toast' + (kind === 'error' ? ' error' : '');
  el.innerHTML = '<svg aria-hidden="true"><use href="#' + (kind === 'error' ? 'i-alert' : 'i-check') + '"/></svg><span>' + esc(message) + '</span>';
  toastRegion.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 300);
  }, 3200);
}

/* ---------- المكتبة ---------- */
let libQuery = '';
let libFilter = 'all';

function docCardHtml(doc) {
  const accent = ACCENTS[doc.accent] || ACCENTS.coral;
  const words = docWords(doc);
  return '<article class="doc-card" style="--card-accent:' + accent + '">' +
    '<div class="doc-open" role="button" tabindex="0" data-open="' + doc.id + '" aria-label="فتح ' + esc(doc.title) + '">' +
      '<div class="doc-thumb">' +
        '<div class="doc-thumb-lines" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
        '<span class="doc-type-badge"><i aria-hidden="true"></i>' + (TYPES[doc.type] || TYPES.handout) + '</span>' +
      '</div>' +
      '<div class="doc-body">' +
        '<h3>' + esc(doc.title || 'مستند بدون عنوان') + '</h3>' +
        '<p>' + esc(doc.subtitle || doc.author || 'بدون وصف') + '</p>' +
        '<div class="doc-meta">' +
          '<span><svg aria-hidden="true"><use href="#i-layers"/></svg>' + toAr(doc.sections.length) + ' أقسام</span>' +
          '<span><svg aria-hidden="true"><use href="#i-words"/></svg>' + toAr(words) + ' كلمة</span>' +
          '<span><svg aria-hidden="true"><use href="#i-clock"/></svg>' + esc(fmtDate(doc.updatedAt)) + '</span>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="doc-card-actions">' +
      '<button class="icon-btn" type="button" data-act="duplicate" data-id="' + doc.id + '" title="إنشاء نسخة" aria-label="إنشاء نسخة"><svg aria-hidden="true"><use href="#i-copy"/></svg></button>' +
      '<button class="icon-btn danger" type="button" data-act="delete" data-id="' + doc.id + '" title="حذف" aria-label="حذف"><svg aria-hidden="true"><use href="#i-trash"/></svg></button>' +
    '</div>' +
  '</article>';
}

function emptyLibraryHtml(title, text, withAction) {
  return '<div class="empty-library">' +
    '<div class="empty-icon"><svg aria-hidden="true"><use href="#i-proof"/></svg></div>' +
    '<h3>' + esc(title) + '</h3>' +
    '<p>' + esc(text) + '</p>' +
    (withAction
      ? '<button class="btn btn-primary" type="button" data-open-new="blank"><svg aria-hidden="true"><use href="#i-plus"/></svg> أنشئ مستندك الأول</button>'
      : '') +
  '</div>';
}

function renderLibrary() {
  const docs = state.docs.slice().sort((a, b) => b.updatedAt - a.updatedAt);
  heroDocs.textContent = toAr(docs.length);
  heroSections.textContent = toAr(docs.reduce((n, d) => n + d.sections.length, 0));
  heroWords.textContent = toAr(docs.reduce((n, d) => n + docWords(d), 0));

  const q = libQuery.trim().toLowerCase();
  const filtered = docs.filter(doc => {
    if (libFilter !== 'all' && doc.type !== libFilter) return false;
    if (!q) return true;
    return [doc.title, doc.subtitle, doc.author, doc.institution].join(' ').toLowerCase().includes(q);
  });

  if (!docs.length) {
    docGrid.innerHTML = emptyLibraryHtml('لا توجد مستندات بعد', 'أنشئ أول ملزمة دراسية وابدأ الكتابة خلال ثوانٍ.', true);
    return;
  }
  if (!filtered.length) {
    docGrid.innerHTML = emptyLibraryHtml('لا نتائج مطابقة', 'جرّب كلمة بحث أخرى أو أزل تصفية النوع.', false);
    return;
  }
  docGrid.innerHTML = filtered.map(docCardHtml).join('');
}

function setHash(hash) {
  try {
    history.replaceState(null, '', hash || (location.pathname + location.search));
  } catch (err) { /* بعض المتصفحات تمنع ذلك على file:// */ }
}

function openDoc(id) {
  const doc = state.docs.find(d => d.id === id);
  if (!doc) { toast('لم يُعثر على المستند.', 'error'); return; }
  state.activeId = id;
  document.body.dataset.view = 'editor';
  closeSidebar();
  registerCustomFonts();
  renderEditor(true);
  resetUndoHistory(doc);
  setSaveState('saved');
  document.title = (doc.title || 'مستند') + ' — مِداد';
  setHash('#doc=' + id);
  window.scrollTo(0, 0);
}

/* ---------- سجل التعديلات البنيوية (تراجع/إعادة) ---------- */
const undoHistory = { docId: null, entries: [], index: -1, last: '', label: '' };

function snapshotDoc(doc) {
  return {
    title: doc.title,
    sections: JSON.parse(JSON.stringify(doc.sections || [])),
    showCover: doc.showCover,
    showToc: doc.showToc,
    showBackCover: doc.showBackCover
  };
}

function resetUndoHistory(doc) {
  undoHistory.docId = doc ? doc.id : null;
  undoHistory.entries = doc ? [snapshotDoc(doc)] : [];
  undoHistory.index = doc ? 0 : -1;
  undoHistory.last = '';
  undoHistory.label = '';
}

/* يُثبّت الحالة الحالية قبل أي إجراء بنيوي (حذف/إدراج/ترتيب) */
function markUndoState(doc) {
  if (!doc) return;
  if (undoHistory.docId !== doc.id) resetUndoHistory(doc);
  undoHistory.entries[undoHistory.index] = snapshotDoc(doc);
  undoHistory.entries = undoHistory.entries.slice(0, undoHistory.index + 1);
}

/* يُسجّل الحالة بعد الإجراء البنيوي */
function commitUndo(doc, label) {
  if (!doc) return;
  if (undoHistory.docId !== doc.id) resetUndoHistory(doc);
  const snap = snapshotDoc(doc);
  const current = undoHistory.entries[undoHistory.index];
  if (current && JSON.stringify(current) === JSON.stringify(snap)) return;
  undoHistory.entries.push(snap);
  while (undoHistory.entries.length > 60) undoHistory.entries.shift();
  undoHistory.index = undoHistory.entries.length - 1;
  undoHistory.last = 'structural';
  undoHistory.label = label || '';
}

function applyUndoSnapshot(doc) {
  const snap = undoHistory.entries[undoHistory.index];
  if (!snap) return;
  doc.title = snap.title;
  doc.sections = JSON.parse(JSON.stringify(snap.sections));
  doc.showCover = snap.showCover;
  doc.showToc = snap.showToc;
  doc.showBackCover = snap.showBackCover;
  renderEditor(true);
  scheduleSave();
}

function structuralUndo() {
  const doc = activeDoc();
  if (!doc || undoHistory.docId !== doc.id || undoHistory.index <= 0) return false;
  undoHistory.index -= 1;
  applyUndoSnapshot(doc);
  undoHistory.last = 'structural';
  toast('تم التراجع عن آخر إجراء.');
  return true;
}

function structuralRedo() {
  const doc = activeDoc();
  if (!doc || undoHistory.docId !== doc.id || undoHistory.index >= undoHistory.entries.length - 1) return false;
  undoHistory.index += 1;
  applyUndoSnapshot(doc);
  undoHistory.last = 'structural';
  toast('تمت إعادة الإجراء.');
  return true;
}

/* لا نستخدم السجل البنيوي إلا إذا كان آخر إجراء بنيويًا */
function tryStructuralUndo() {
  return undoHistory.last === 'structural' && structuralUndo();
}
function tryStructuralRedo() {
  return undoHistory.last === 'structural' && structuralRedo();
}

function showLibrary() {
  state.activeId = null;
  document.body.dataset.view = 'library';
  closeSidebar();
  hideQuickBar();
  hidePasteChip();
  renderLibrary();
  document.title = 'مِداد — استوديو تأليف الملازم';
  setHash('');
  window.scrollTo(0, 0);
}

function duplicateDoc(id) {
  const src = state.docs.find(d => d.id === id);
  if (!src) return;
  const copy = normalizeDoc(JSON.parse(JSON.stringify(src)));
  copy.title = (src.title + ' — نسخة').slice(0, 120);
  copy.createdAt = copy.updatedAt = Date.now();
  state.docs.unshift(copy);
  persist();
  renderLibrary();
  toast('تم إنشاء نسخة من المستند.');
}

async function removeDoc(id, fromEditor) {
  const doc = state.docs.find(d => d.id === id);
  if (!doc) return;
  const ok = await askConfirm({
    title: 'حذف المستند',
    text: 'سيُحذف «' + doc.title + '» نهائيًا من هذا المتصفح. لا يمكن التراجع عن هذه الخطوة.',
    label: 'حذف نهائي'
  });
  if (!ok) return;
  state.docs = state.docs.filter(d => d.id !== id);
  persist();
  if (fromEditor || state.activeId === id) showLibrary();
  else renderLibrary();
  toast('تم حذف المستند.');
}

/* ---------- ربط أحداث المكتبة ---------- */
docGrid.addEventListener('click', event => {
  const act = event.target.closest('[data-act]');
  if (act) {
    if (act.dataset.act === 'duplicate') duplicateDoc(act.dataset.id);
    else if (act.dataset.act === 'delete') removeDoc(act.dataset.id, false);
    return;
  }
  const open = event.target.closest('[data-open]');
  if (open) openDoc(open.dataset.open);
  const fresh = event.target.closest('[data-open-new]');
  if (fresh) openNewDoc(fresh.dataset.openNew);
});

docGrid.addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-open]')) {
    event.preventDefault();
    openDoc(event.target.dataset.open);
  }
});

libraryView.addEventListener('click', event => {
  const fresh = event.target.closest('[data-open-new]');
  if (fresh) openNewDoc(fresh.dataset.openNew);
});

librarySearch.addEventListener('input', () => {
  libQuery = librarySearch.value;
  renderLibrary();
});

filterChips.addEventListener('click', event => {
  const chip = event.target.closest('[data-filter]');
  if (!chip) return;
  libFilter = chip.dataset.filter;
  $$('.chip', filterChips).forEach(c => c.classList.toggle('active', c === chip));
  renderLibrary();
});

newDocBtn.addEventListener('click', () => openNewDoc('blank'));
importBtn.addEventListener('click', () => importFile.click());
backBtn.addEventListener('click', showLibrary);
libBrand.addEventListener('click', event => { event.preventDefault(); showLibrary(); });
editorBrand.addEventListener('click', event => { event.preventDefault(); showLibrary(); });

/* ---------- المحرر: الرسم ---------- */
function syncCustomCoverStyles() {
  const existing = new Map();
  $$('style[data-ccv]', document.head).forEach(s => existing.set(s.dataset.ccv, s));
  (state.customCovers || []).forEach(cc => {
    let s = existing.get(cc.id);
    if (!s) {
      s = document.createElement('style');
      s.dataset.ccv = cc.id;
      document.head.appendChild(s);
    }
    s.textContent = cc.css;
    existing.delete(cc.id);
  });
  existing.forEach(s => s.remove());
}

function pagesBeforeSections(doc) {
  return (doc.showCover !== false ? 1 : 0) + (doc.showToc ? 1 : 0);
}
function sheetCount(doc) {
  return pagesBeforeSections(doc) + doc.sections.length + (doc.showBackCover ? 1 : 0);
}
function sectionPage(doc, index) {
  return pagesBeforeSections(doc) + index + 1;
}

function frameHtml() {
  return '<div class="page-frame" aria-hidden="true"></div>';
}

function pageToolsHtml(kind) {
  return '<div class="sheet-tools">' +
    '<button class="danger" type="button" data-del-page="' + kind + '" title="حذف الصفحة" aria-label="حذف الصفحة"><svg aria-hidden="true"><use href="#i-trash"/></svg></button>' +
  '</div>';
}

function footAuthorHtml(doc) {
  const author = String(doc.footerAuthor || '').trim();
  return author ? '<span class="foot-author">' + esc(author) + '</span>' : '';
}

function sheetToolsHtml(section) {
  return '<div class="sheet-tools">' +
    '<button type="button" data-move="up" title="تحريك للأعلى" aria-label="تحريك القسم للأعلى"><svg aria-hidden="true"><use href="#i-up"/></svg></button>' +
    '<button type="button" data-move="down" title="تحريك للأسفل" aria-label="تحريك القسم للأسفل"><svg aria-hidden="true"><use href="#i-down"/></svg></button>' +
    '<button type="button" data-break-sec="' + section.id + '" title="بدء صفحة جديدة قبل هذا القسم" aria-label="فصل صفحة قبل القسم"><svg aria-hidden="true"><use href="#i-page"/></svg></button>' +
    '<button class="danger" type="button" data-del-sec="' + section.id + '" title="حذف الصفحة" aria-label="حذف الصفحة"><svg aria-hidden="true"><use href="#i-trash"/></svg></button>' +
  '</div>';
}

function coverHtml(doc) {
  const total = sheetCount(doc);
  const has = el => !doc.coverElements || doc.coverElements.includes(el);
  const kicker = TYPE_KICKER[doc.type] || TYPE_KICKER.handout;
  const template = COVER_TEMPLATES.includes(doc.coverTemplate) ? doc.coverTemplate : 'soft';
  if (template === 'custom') {
    const cc = (state.customCovers || []).find(c => c.id === doc.customCoverId);
    if (cc) {
      syncCustomCoverStyles();
      return '<article class="paper cover cover-custom" aria-label="غلاف مخصص">' +
        pageToolsHtml('cover') +
        '<div class="ccv-wrap"><div class="ccv" dir="rtl">' + cc.html + '</div></div>' +
        '</article>';
    }
  }
  if (template === 'tech') return techCoverHtml(doc, total, kicker);
  const layout = COVER_LAYOUTS.includes(doc.coverLayout) ? doc.coverLayout : 'classic';
  let html = '<article class="paper cover cover-' + layout + '" aria-label="غلاف المستند">' +
    frameHtml() + pageToolsHtml('cover');
  if (has('brand')) {
    html += '<div class="cover-top">' +
      '<span class="cover-brand"><i aria-hidden="true"></i> مِداد' + coverElTools('brand') + '</span>' +
      (has('kicker') ? '<span class="cover-type">' + kicker + '</span>' : '') +
    '</div>';
  } else if (has('kicker')) {
    html += '<div class="cover-top"><span class="cover-type">' + kicker + '</span></div>';
  }
  html += '<div class="cover-main">';
  /* الترتيب: من doc.coverOrder (أو الافتراضي) — فقط للعناصر الانسيابية */
  const order = Array.isArray(doc.coverOrder) && doc.coverOrder.length ? doc.coverOrder : COVER_ELEMENTS;
  const flowEls = COVER_FLOW_ELS.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const builders = {
    kicker: () => '<div class="cover-kicker">' + kicker + '</div>',
    title: () => '<div class="cover-title" contenteditable="true" data-cover="title" spellcheck="false">' + esc(doc.title) + '</div>',
    subtitle: () => '<div class="cover-subtitle" contenteditable="true" data-cover="subtitle" spellcheck="false">' + esc(doc.subtitle) + '</div>',
    rule: () => '<div class="cover-rule"></div>',
    meta: () => {
      let m = '<div class="cover-meta">';
      if (doc.author) m += '<div>إعداد<b contenteditable="true" data-cover="author" spellcheck="false">' + esc(doc.author) + '</b></div>';
      if (doc.institution) m += '<div>المؤسسة<b contenteditable="true" data-cover="institution" spellcheck="false">' + esc(doc.institution) + '</b></div>';
      if (doc.year) m += '<div>السنة<b contenteditable="true" data-cover="year" spellcheck="false">' + esc(doc.year) + '</b></div>';
      return m + '<div>عدد الصفحات<b>' + toAr(total) + ' صفحة</b></div></div>';
    }
  };
  flowEls.forEach(id => {
    if (!has(id) || !builders[id]) return;
    html += '<div class="cover-el" data-ce="' + id + '">' + builders[id]() + coverElTools(id, true) + '</div>';
  });
  html += '</div>';
  if (has('footer')) {
    html += '<div class="cover-foot"><span data-doc-title>' + esc(doc.title) + '</span>' + footAuthorHtml(doc) + '<b>' + toAr(1) + ' / ' + toAr(total) + '</b>' + coverElTools('footer') + '</div>';
  }
  if (has('stamp')) html += '<div class="cover-stamp" aria-hidden="true"><span>مِداد</span>STUDIO' + coverElTools('stamp') + '</div>';
  return html + '</article>';
}

/* أدوات التحكم بعنصر الغلاف: تحريك (للانسيابية) + إخفاء (للجميع) */
function coverElTools(id, canMove) {
  return '<span class="ce-tools" contenteditable="false" aria-label="تحكم بعنصر الغلاف">' +
    (canMove ? '<button type="button" data-ce-up="' + id + '" title="تحريك لأعلى" aria-label="تحريك لأعلى">↑</button>' +
      '<button type="button" data-ce-down="' + id + '" title="تحريك لأسفل" aria-label="تحريك لأسفل">↓</button>' : '') +
    '<button type="button" data-ce-del="' + id + '" title="إخفاء العنصر" aria-label="إخفاء العنصر">✕</button></span>';
}

/* ---------- قالب الغلاف التقني الداكن + الغلاف الخلفي ---------- */
const BACK_FEAT_ICONS = [
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>'
];

function techMoboSvg() {
  return '<svg class="cv-t-mobo" viewBox="0 0 680 310" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<defs>' +
      '<linearGradient id="pcbGrad" x1="0" y1="0" x2="680" y2="310" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#0F294A"/><stop offset="1" stop-color="#08162B"/></linearGradient>' +
      '<linearGradient id="cpuGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBBF24"/><stop offset=".5" stop-color="#D97706"/><stop offset="1" stop-color="#F59E0B"/></linearGradient>' +
      '<linearGradient id="cyanTrace" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0284C7"/><stop offset=".5" stop-color="#38BDF8"/><stop offset="1" stop-color="#0EA5E9"/></linearGradient>' +
    '</defs>' +
    '<rect x="40" y="15" width="600" height="280" rx="14" fill="url(#pcbGrad)" stroke="#0EA5E9" stroke-width="2"/>' +
    '<rect x="52" y="27" width="576" height="256" rx="8" stroke="#38BDF8" stroke-opacity=".22"/>' +
    '<g stroke="url(#cyanTrace)" stroke-width="1.8" stroke-linecap="round">' +
      '<path d="M405 120 H470 L495 95 H585"/><path d="M405 138 H485 L510 113 H585"/><path d="M405 156 H500 L525 131 H585"/><path d="M405 174 H485 L515 204 H585"/><path d="M405 192 H470 L500 222 H585"/>' +
      '<path d="M275 120 H210 L185 95 H95"/><path d="M275 138 H195 L170 113 H95"/><path d="M275 156 H180 L155 131 H95"/><path d="M275 174 H195 L165 204 H95"/><path d="M275 192 H210 L180 222 H95"/>' +
      '<path d="M320 220 V255 L295 275 H180"/><path d="M340 220 V268"/><path d="M360 220 V255 L385 275 H500"/>' +
    '</g>' +
    '<g fill="#38BDF8"><circle cx="585" cy="95" r="3.5"/><circle cx="585" cy="113" r="3.5"/><circle cx="585" cy="131" r="3.5"/><circle cx="585" cy="204" r="3.5"/><circle cx="585" cy="222" r="3.5"/><circle cx="95" cy="95" r="3.5"/><circle cx="95" cy="113" r="3.5"/><circle cx="95" cy="131" r="3.5"/><circle cx="95" cy="204" r="3.5"/><circle cx="95" cy="222" r="3.5"/></g>' +
    '<g>' +
      '<rect x="475" y="42" width="16" height="115" rx="3" fill="#0B192C" stroke="#38BDF8" stroke-width="1.5"/><rect x="481" y="48" width="4" height="103" fill="#F59E0B" opacity=".85"/>' +
      '<rect x="502" y="42" width="16" height="115" rx="3" fill="#0B192C" stroke="#38BDF8" stroke-width="1.5"/><rect x="508" y="48" width="4" height="103" fill="#38BDF8" opacity=".85"/>' +
      '<rect x="529" y="42" width="16" height="115" rx="3" fill="#0B192C" stroke="#38BDF8" stroke-width="1.5"/><rect x="535" y="48" width="4" height="103" fill="#F59E0B" opacity=".85"/>' +
      '<rect x="556" y="42" width="16" height="115" rx="3" fill="#0B192C" stroke="#38BDF8" stroke-width="1.5"/><rect x="562" y="48" width="4" height="103" fill="#38BDF8" opacity=".85"/>' +
    '</g>' +
    '<g>' +
      '<rect x="82" y="45" width="48" height="110" rx="6" fill="#162E52" stroke="#38BDF8" stroke-width="1.5"/>' +
      '<line x1="92" y1="45" x2="92" y2="155" stroke="#0EA5E9" stroke-width="2"/><line x1="106" y1="45" x2="106" y2="155" stroke="#0EA5E9" stroke-width="2"/><line x1="120" y1="45" x2="120" y2="155" stroke="#0EA5E9" stroke-width="2"/>' +
      '<circle cx="152" cy="58" r="8" fill="#1E3A5F" stroke="#F59E0B" stroke-width="1.8"/><circle cx="152" cy="84" r="8" fill="#1E3A5F" stroke="#F59E0B" stroke-width="1.8"/><circle cx="152" cy="110" r="8" fill="#1E3A5F" stroke="#F59E0B" stroke-width="1.8"/><circle cx="152" cy="136" r="8" fill="#1E3A5F" stroke="#F59E0B" stroke-width="1.8"/>' +
    '</g>' +
    '<g>' +
      '<rect x="82" y="232" width="175" height="14" rx="2" fill="#0B192C" stroke="#38BDF8" stroke-width="1.5"/><line x1="90" y1="239" x2="249" y2="239" stroke="#F59E0B" stroke-width="2" stroke-dasharray="4 3"/>' +
      '<rect x="82" y="254" width="130" height="12" rx="2" fill="#0B192C" stroke="#0EA5E9" stroke-width="1.2"/>' +
    '</g>' +
    '<g><rect x="475" y="218" width="98" height="52" rx="6" fill="#132B4D" stroke="#0EA5E9" stroke-width="1.5"/><polygon points="485,226 563,226 550,262 498,262" fill="#0EA5E9" fill-opacity=".15" stroke="#38BDF8" stroke-width="1"/><text x="524" y="248" fill="#E2E8F0" font-family="monospace" font-size="10" font-weight="bold" text-anchor="middle">CHIPSET</text></g>' +
    '<g>' +
      '<rect x="275" y="90" width="130" height="130" rx="12" fill="#091526" stroke="#38BDF8" stroke-width="2.5"/>' +
      '<g stroke="url(#cpuGold)" stroke-width="2.2">' +
        '<line x1="292" y1="82" x2="292" y2="90"/><line x1="308" y1="82" x2="308" y2="90"/><line x1="324" y1="82" x2="324" y2="90"/><line x1="340" y1="82" x2="340" y2="90"/><line x1="356" y1="82" x2="356" y2="90"/><line x1="372" y1="82" x2="372" y2="90"/><line x1="388" y1="82" x2="388" y2="90"/>' +
        '<line x1="292" y1="220" x2="292" y2="228"/><line x1="308" y1="220" x2="308" y2="228"/><line x1="324" y1="220" x2="324" y2="228"/><line x1="340" y1="220" x2="340" y2="228"/><line x1="356" y1="220" x2="356" y2="228"/><line x1="372" y1="220" x2="372" y2="228"/><line x1="388" y1="220" x2="388" y2="228"/>' +
      '</g>' +
      '<rect x="291" y="106" width="98" height="98" rx="8" fill="#162F54" stroke="url(#cpuGold)" stroke-width="2.5"/>' +
      '<rect x="303" y="118" width="74" height="74" rx="5" fill="#0B192E" stroke="#38BDF8" stroke-width="1.2"/>' +
      '<polygon points="296,200 305,200 296,191" fill="#F59E0B"/>' +
      '<text x="340" y="152" fill="#FFFFFF" font-family="monospace" font-size="16" font-weight="bold" text-anchor="middle">CPU</text>' +
      '<text x="340" y="170" fill="#38BDF8" font-family="monospace" font-size="9.5" text-anchor="middle">CORE ARCHITECTURE</text>' +
    '</g>' +
    '<g fill="#0A192F" stroke="#94A3B8" stroke-width="2"><circle cx="62" cy="37" r="6"/><circle cx="618" cy="37" r="6"/><circle cx="62" cy="273" r="6"/><circle cx="618" cy="273" r="6"/></g>' +
  '</svg>';
}

function techCoverChrome() {
  return '<div class="cv-t-grid" aria-hidden="true"></div>' +
    '<div class="cv-t-frame" aria-hidden="true">' +
      '<span class="cv-t-corner tr"></span><span class="cv-t-corner tl"></span>' +
      '<span class="cv-t-corner br"></span><span class="cv-t-corner bl"></span>' +
    '</div>' +
    '<svg class="cv-t-circ" viewBox="0 0 794 1123" fill="none" aria-hidden="true">' +
      '<path d="M794 140 H620 L570 190 H410" stroke="#0EA5E9" stroke-width="2"/><circle cx="410" cy="190" r="5" fill="#0EA5E9"/>' +
      '<path d="M794 165 H640 L590 215 H480" stroke="#38BDF8" stroke-width="1.2"/><circle cx="480" cy="215" r="4" fill="#38BDF8"/>' +
      '<path d="M0 950 H180 L230 900 H380" stroke="#0EA5E9" stroke-width="2"/><circle cx="380" cy="900" r="5" fill="#0EA5E9"/>' +
      '<path d="M0 980 H150 L200 930 H310" stroke="#38BDF8" stroke-width="1.2"/><circle cx="310" cy="930" r="4" fill="#38BDF8"/>' +
    '</svg>';
}

function backFootMeta(doc, bc) {
  const meta = [doc.stage, doc.subject].filter(Boolean).join(' — ');
  return meta + (doc.year ? (meta ? ' | ' : '') + 'العام الدراسي ' + doc.year : '');
}

function techCoverHtml(doc, total, kicker) {
  let html = '<article class="paper cover cover-tech" aria-label="غلاف المستند">' +
    frameHtml() + pageToolsHtml('cover') + techCoverChrome();
  html += '<div class="cv-t-content">';
  html += '<div class="cv-t-head">' +
    '<div class="cv-t-head-side">' +
      '<span class="cv-t-tick" aria-hidden="true"></span>' +
      '<div><p class="cv-t-kicker">المناهج الدراسية المعتمدة</p>' +
      '<h2 class="cv-t-stage" contenteditable="true" data-cover="stage" data-ph="المرحلة أو التخصص" spellcheck="false">' + esc(doc.stage) + '</h2></div>' +
    '</div>' +
    '<div class="cv-t-logo" title="مساحة مخصصة للشعار الرسمي"></div>' +
  '</div>';
  html += '<div class="cv-t-hero">' +
    '<div class="cv-t-badge"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg><span>' + esc(kicker) + '</span></div>' +
    '<p class="cv-t-title" contenteditable="true" data-cover="title" data-ph="عنوان الملزمة" spellcheck="false">' + esc(doc.title) + '</p>' +
    '<div class="cv-t-divider" aria-hidden="true"><i></i><b></b><i></i></div>' +
    '<p class="cv-t-tagline" contenteditable="true" data-cover="subtitle" data-ph="عبارة تعريفية مختصرة…" spellcheck="false">' + esc(doc.subtitle) + '</p>' +
  '</div>';
  html += '<div class="cv-t-scene"><div class="cv-t-hwbox">' +
    '<div class="cv-t-hwbar"><span>SYS.ARCH // HARDWARE</span><span>MOTHERBOARD • CPU • RAM</span></div>' +
    techMoboSvg() +
  '</div></div>';
  html += '<div class="cv-t-infocard">' +
    '<div class="cv-t-icell"><span class="lbl cyan">المادة الدراسية</span><p contenteditable="true" data-cover="subject" data-ph="اسم المادة" spellcheck="false">' + esc(doc.subject) + '</p></div>' +
    '<div class="cv-t-icell"><span class="lbl gold">المرحلة الدراسية</span><p contenteditable="true" data-cover="institution" data-ph="المرحلة الصفية" spellcheck="false">' + esc(doc.institution) + '</p></div>' +
  '</div>';
  html += '<div class="cv-t-footplate">' +
    '<div class="fp-side">' +
      '<span class="fp-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 14l9-5-9-5-9 5 9 5z"/><path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"/></svg></span>' +
      '<div><span class="lbl cyan">إعداد المدرس</span><p contenteditable="true" data-cover="author" data-ph="اسم المدرس" spellcheck="false">' + esc(doc.author || doc.footerAuthor || '') + '</p></div>' +
    '</div>' +
    '<div class="fp-chips">' +
      '<span class="fp-chip cyan"><small>العام الدراسي</small><b contenteditable="true" data-cover="year" data-ph="٢٠٢٦" spellcheck="false">' + esc(doc.year) + '</b></span>' +
      '<span class="fp-chip gold"><small>الإصدار</small><b contenteditable="true" data-cover="edition" data-ph="الطبعة الأولى" spellcheck="false">' + esc(doc.edition) + '</b></span>' +
    '</div>' +
  '</div>';
  html += '</div></article>';
  return html;
}

function backFeaturesHtml(doc, bc, dataPrefix) {
  return bc.features.map((f, i) =>
    '<div class="cv-t-feat"><span class="cv-t-fico" aria-hidden="true">' + BACK_FEAT_ICONS[i] + '</span>' +
    '<div><h4 contenteditable="true" data-back="ft' + i + '" data-ph="عنوان الميزة" spellcheck="false">' + esc(f.title) + '</h4>' +
    '<p contenteditable="true" data-back="fx' + i + '" data-ph="وصف الميزة…" spellcheck="false">' + esc(f.text) + '</p></div></div>'
  ).join('');
}

function backCoverHtml(doc) {
  const total = sheetCount(doc);
  const bc = doc.backContent || normalizeBackContent({});
  const template = BACK_TEMPLATES.includes(doc.backTemplate) ? doc.backTemplate : 'tech';
  const meta = backFootMeta(doc, bc);
  const teacher = doc.author || doc.footerAuthor || '';
  const headLine = [doc.stage, doc.subject].filter(Boolean).join(' • ') || doc.title;
  let html = '<article class="paper back-paper back-' + template + '" aria-label="الغلاف الخلفي">' +
    frameHtml() + pageToolsHtml('back');
  if (template === 'tech') {
    html += techCoverChrome();
    html += '<div class="cv-t-content cv-t-back">';
    html += '<div class="cv-t-bkhead"><i aria-hidden="true"></i><span>' + esc(headLine) + '</span></div>';
    html += '<div class="cv-t-quote"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z"/></svg><p contenteditable="true" data-back="quote" data-ph="عبارة تحفيزية عن الملزمة…" spellcheck="false">' + esc(bc.quote) + '</p></div>';
    html += '<div class="cv-t-block"><h3 class="cv-t-bh gold"><b aria-hidden="true"></b>نبذة عن الملزمة</h3>' +
      '<div class="cv-t-about"><p contenteditable="true" data-back="about" data-ph="نبذة مختصرة عن محتوى الملزمة…" spellcheck="false">' + esc(bc.about) + '</p></div></div>';
    html += '<div class="cv-t-block"><h3 class="cv-t-bh cyan"><b aria-hidden="true"></b>مميزات الملزمة</h3><div class="cv-t-feats">' +
      backFeaturesHtml(doc, bc) + '</div></div>';
    html += '<div class="cv-t-bkfoot">' +
      '<div><span class="gold-line">' + esc(doc.title) + (bc.edition ? ' — ' + esc(bc.edition) : '') + '</span>' +
      '<p class="strong">إعداد المدرس: ' + esc(teacher) + '</p>' +
      '<p class="muted">' + esc(meta) + '</p></div>' +
      '<div class="cv-t-barcode" title="مساحة مخصصة للباركود"></div>' +
    '</div>';
    html += '</div>';
  } else {
    html += '<div class="bk-soft">';
    html += '<div class="bk-s-quote"><p contenteditable="true" data-back="quote" data-ph="عبارة تحفيزية عن الملزمة…" spellcheck="false">' + esc(bc.quote) + '</p></div>';
    html += '<div class="bk-s-block"><h3>نبذة عن الملزمة</h3><p class="bk-s-about" contenteditable="true" data-back="about" data-ph="نبذة مختصرة عن محتوى الملزمة…" spellcheck="false">' + esc(bc.about) + '</p></div>';
    html += '<div class="bk-s-block"><h3>مميزات الملزمة</h3><ul class="bk-s-feats">' +
      bc.features.map((f, i) =>
        '<li><span class="dot" aria-hidden="true"></span><div><b contenteditable="true" data-back="ft' + i + '" data-ph="عنوان الميزة" spellcheck="false">' + esc(f.title) + '</b>' +
        '<span contenteditable="true" data-back="fx' + i + '" data-ph="وصف الميزة…" spellcheck="false">' + esc(f.text) + '</span></div></li>'
      ).join('') + '</ul></div>';
    html += '<div class="bk-s-foot"><div><span class="bk-s-edition">' + esc(doc.title) + (bc.edition ? ' — ' + esc(bc.edition) : '') + '</span>' +
      '<p class="strong">إعداد المدرس: ' + esc(teacher) + '</p>' +
      '<p class="muted">' + esc(meta) + '</p></div>' +
      '<div class="bk-s-barcode" title="مساحة مخصصة للباركود"></div></div>';
    html += '</div>';
  }
  html += '<div class="paper-foot"><span data-doc-title>' + esc(doc.title) + '</span>' + footAuthorHtml(doc) + '<b>' + toAr(total) + ' / ' + toAr(total) + '</b></div>';
  return html + '</article>';
}

function tocItemsHtml(doc) {
  const entries = doc.sections
    .map((section, index) => ({ section, index }))
    .filter(entry => !entry.section.blank && !entry.section.continuation);
  return entries.map((entry, order) =>
    '<div class="toc-item">' +
      '<span class="t-num">' + toAr(order + 1) + '</span>' +
      '<span class="t-title">' + (esc(entry.section.title) || 'قسم بدون عنوان') + '</span>' +
      '<span class="t-dots" aria-hidden="true"></span>' +
      '<span class="t-tag">صفحة ' + toAr(sectionPage(doc, entry.index)) + '</span>' +
    '</div>'
  ).join('');
}

function tocHtml(doc) {
  const total = sheetCount(doc);
  const contentCount = doc.sections.filter(section => !section.blank && !section.continuation).length;
  return '<article class="paper toc-paper" aria-label="فهرس المحتويات">' +
    frameHtml() + pageToolsHtml('toc') +
    '<div class="toc-head">' +
      '<div><h2>فهرس المحتويات</h2><p data-doc-title>' + esc(doc.title) + '</p></div>' +
      '<div class="toc-mark" aria-hidden="true">' + toAr(contentCount) + '</div>' +
    '</div>' +
    '<div class="toc-list">' + tocItemsHtml(doc) + '</div>' +
    '<div class="toc-foot"><span data-doc-title>' + esc(doc.title) + '</span>' + footAuthorHtml(doc) + '<span>' + toAr(doc.showCover !== false ? 2 : 1) + ' / ' + toAr(total) + '</span></div>' +
  '</article>';
}

function sectionHtml(doc, section, index) {
  if (section.blank) return blankSectionHtml(doc, section, index);
  const total = sheetCount(doc);
  const contentNumber = doc.sections.slice(0, index + 1).filter(s => !s.blank).length;
  const firstHeader = contentNumber === 1 && doc.firstPageHeader && doc.firstPageHeader.trim()
    ? '<div class="paper-first-head" contenteditable="true" spellcheck="false" data-first-head>' + esc(doc.firstPageHeader) + '</div>' : '';
  return '<article class="paper section-paper' + (section.continuation ? ' is-continuation' : '') + (section.breakBefore ? ' break-before' : '') + '" data-sec-paper="' + section.id + '">' +
    frameHtml() +
    firstHeader +
    '<div class="paper-head">' +
      '<span class="sec-index" aria-hidden="true">' + toAr(contentNumber) + '</span>' +
      '<h2 contenteditable="true" data-sec="' + section.id + '" data-field="title" spellcheck="false">' + esc(section.title) + '</h2>' +
      sheetToolsHtml(section) +
    '</div>' +
    '<div class="paper-body" contenteditable="true" data-sec="' + section.id + '" data-field="body" spellcheck="false">' + section.body + '</div>' +
    '<div class="paper-foot"><span data-doc-title>' + esc(doc.title) + '</span>' + footAuthorHtml(doc) + '<b>' + toAr(sectionPage(doc, index)) + ' / ' + toAr(total) + '</b></div>' +
  '</article>';
}

function blankSectionHtml(doc, section, index) {
  const total = sheetCount(doc);
  return '<article class="paper blank-paper' + (section.breakBefore ? ' break-before' : '') + '" data-sec-paper="' + section.id + '">' +
    frameHtml() +
    sheetToolsHtml(section) +
    '<div class="paper-body blank-body" contenteditable="true" data-sec="' + section.id + '" data-field="body" spellcheck="false">' + section.body + '</div>' +
    '<div class="paper-foot"><span data-doc-title>' + esc(doc.title) + '</span>' + footAuthorHtml(doc) + '<b>' + toAr(sectionPage(doc, index)) + ' / ' + toAr(total) + '</b></div>' +
  '</article>';
}

function updateOutline() {
  const doc = activeDoc();
  if (!doc) return;
  outlineCount.textContent = toAr(doc.sections.length);
  let contentOrder = 0;
  outlineList.innerHTML = doc.sections.map((section, index) => {
    if (!section.blank) contentOrder += 1;
    const label = section.blank
      ? '<em class="is-blank">صفحة فارغة</em>'
      : (esc(section.title) || 'قسم بدون عنوان');
    return '<button class="outline-item' + (section.blank ? ' is-blank' : '') + '" type="button" data-goto="' + section.id + '">' +
      '<span class="o-num" aria-hidden="true">' + (section.blank ? '·' : toAr(contentOrder)) + '</span>' +
      '<span class="o-title">' + label + '</span>' +
    '</button>';
  }).join('');
}

let statsTimer = null;
function scheduleStats() {
  clearTimeout(statsTimer);
  statsTimer = setTimeout(updateStats, 180);
}

function updateStats() {
  const doc = activeDoc();
  if (!doc) return;
  const words = docWords(doc);
  statWords.textContent = toAr(words);
  statSections.textContent = toAr(doc.sections.filter(s => !s.blank && !s.continuation).length);
  statPages.textContent = toAr(sheetCount(doc));
  statRead.textContent = toAr(Math.max(1, Math.round(words / 180)));
}

function syncEditorChrome(doc) {
  docTitleInput.value = doc.title;
  $$('.swatch', accentSwatches).forEach(btn => btn.classList.toggle('active', btn.dataset.accent === doc.accent));
  $$('button', fontScale).forEach(btn => btn.classList.toggle('active', btn.dataset.font === doc.fontSize));
  if (frameSelect) frameSelect.value = doc.frame;
  if (marginSelect) marginSelect.value = doc.margins;
  if (pageSizeSelect) pageSizeSelect.value = pageDims(doc).name;
  if (orientationSelect) orientationSelect.value = doc.orientation === 'landscape' ? 'landscape' : 'portrait';
  if (columnsSelect) columnsSelect.value = String(doc.columns || '1');
  if (firstHeadInput) firstHeadInput.value = doc.firstPageHeader || '';
  if (pageBorderSelect) pageBorderSelect.value = doc.pageBorder || 'none';
  if (pageColorInput) pageColorInput.value = doc.pageColor || '#ffffff';
  applyAdvancedPage(doc);
  syncMarginInputs(doc);
  if (frameGradSwitch) frameGradSwitch.setAttribute('aria-checked', String(doc.frameGradient !== false));
  if (fontSelectEl) { populateFontOptions(doc); fontSelectEl.value = isValidFontValue(doc.font) ? doc.font : 'cairo'; }
  if (coverLayoutEl) coverLayoutEl.value = doc.coverLayout;
  if (coverTemplateEl) coverTemplateEl.value = doc.coverTemplate || 'soft';
  if (backTemplateEl) backTemplateEl.value = doc.backTemplate || 'tech';
  if (frameColorEl) frameColorEl.value = doc.frameColor;
  if (frameWidthEl) frameWidthEl.value = String(doc.frameWidth || 2);
  pageNumSwitch.setAttribute('aria-checked', String(doc.showPageNumbers !== false));
  tocSwitch.setAttribute('aria-checked', String(!!doc.showToc));
  if (coverSwitch) coverSwitch.setAttribute('aria-checked', String(doc.showCover !== false));
  if (backSwitch) backSwitch.setAttribute('aria-checked', String(!!doc.showBackCover));
  if (footerAuthorInput) footerAuthorInput.value = doc.footerAuthor || '';
  if (customAccentInput) {
    customAccentInput.value = doc.accent === 'custom' ? (doc.customAccent || '#C66B3D') : (doc.customAccent || '#C66B3D');
    customAccentInput.classList.toggle('active', doc.accent === 'custom');
  }
  if (brandSwitch) brandSwitch.setAttribute('aria-checked', String(brandVisible(doc)));
  if (wmType) syncWatermarkUi();
  docTypeBadge.textContent = TYPES[doc.type] || TYPES.handout;
  renderCustomColorsList(doc);
  renderCustomFontsList(doc);
  renderCoverElementsToggles(doc);
}

/* تطبيق الهوامش: قيم مخصّصة بالملّيمترات تُحقن كمتغيّرات CSS، والقوالب الجاهزة تعود لقيم الأنماط */
function marginsMmOf(doc) {
  return (doc && doc.marginsMm) || MARGIN_MM[MARGIN_KEYS.includes(doc && doc.margins) ? doc.margins : 'normal'] || MARGIN_MM.normal;
}

function padString(mm) {
  return mm.t + 'mm ' + mm.r + 'mm ' + mm.b + 'mm ' + mm.l + 'mm';
}

function applyMargins(doc) {
  if (!docCanvas) return;
  if (doc && doc.margins === 'custom') {
    const pad = padString(marginsMmOf(doc));
    docCanvas.style.setProperty('--page-pad', pad);
    docCanvas.style.setProperty('--print-pad', pad);
  } else {
    docCanvas.style.removeProperty('--page-pad');
    docCanvas.style.removeProperty('--print-pad');
  }
}

function applyAdvancedPage(doc) {
  if (!docCanvas || !doc) return;
  docCanvas.dataset.cols = String(doc.columns || '1');
  docCanvas.dataset.pageBorder = doc.pageBorder || 'none';
  docCanvas.style.setProperty('--paper-tint', doc.pageColor || '#ffffff');
}

function applyPageSize(doc) {
  if (!docCanvas) return;
  const d = pageDims(doc);
  docCanvas.style.setProperty('--page-w', d.w + 'px');
  docCanvas.style.setProperty('--page-h', d.h + 'px');
  docCanvas.style.setProperty('--print-w', d.mmw + 'mm');
  docCanvas.style.setProperty('--print-h', d.mmh + 'mm');
  const ps = $('#pageSizePrint');
  if (ps) ps.textContent = '@page{ size:' + d.css + '; margin:0; }';
  if (statPageSize) statPageSize.textContent = d.name;
  docCanvas.style.setProperty('--cover-scale', String(Math.min(d.w / 794, d.h / 1123)));
}

function syncMarginInputs(doc) {
  const mm = marginsMmOf(doc);
  if (margTEl) margTEl.value = String(mm.t);
  if (margREl) margREl.value = String(mm.r);
  if (margBEl) margBEl.value = String(mm.b);
  if (margLEl) margLEl.value = String(mm.l);
}

/* ظهور شعار «مِداد» واسمه في الغلاف = وجود العنصرين معًا */
function brandVisible(doc) {
  const list = (doc && doc.coverElements) || [];
  return list.includes('brand') && list.includes('stamp');
}

/** @module editor يعيد بناء واجهة المحرر والصفحات. */
function renderEditor(rebuild) {
  const doc = activeDoc();
  if (!doc) { showLibrary(); return; }
  docCanvas.dataset.accent = doc.accent;
  if (doc.accent === 'custom' && /^#[0-9a-fA-F]{6}$/.test(doc.customAccent || '')) {
    docCanvas.style.setProperty('--custom-accent', doc.customAccent);
  } else {
    docCanvas.style.removeProperty('--custom-accent');
  }
  docCanvas.dataset.font = doc.fontSize;
  docCanvas.dataset.frame = doc.frame;
  docCanvas.dataset.margins = doc.margins;
  docCanvas.dataset.frameGradient = doc.frameGradient === false ? 'off' : 'on';
  applyMargins(doc);
  applyPageSize(doc);
  docCanvas.dataset.fontName = doc.font;
  const fontStack = fontStackFor(doc);
  if (fontStack) docCanvas.style.setProperty('--doc-font', fontStack);
  else docCanvas.style.removeProperty('--doc-font');
  docCanvas.dataset.frameColor = doc.frameColor;
  docCanvas.dataset.frameWidth = String(doc.frameWidth);
  docCanvas.style.setProperty('--frame-line', doc.frameColor || '#16283d');
  docCanvas.style.setProperty('--frame-w', (Number(doc.frameWidth) || 2) + 'px');
  docCanvas.classList.toggle('hide-foot', doc.showPageNumbers === false);
  if (rebuild !== false) {
    if (typeof clearFind === 'function') clearFind();
    const pages =
      (doc.showCover !== false ? coverHtml(doc) : '') +
      (doc.showToc ? tocHtml(doc) : '') +
      doc.sections.map((section, index) => sectionHtml(doc, section, index)).join('') +
      (doc.showBackCover ? backCoverHtml(doc) : '');
    docCanvas.innerHTML = pages ||
      '<div class="canvas-empty">' +
        '<h3>لا توجد صفحات</h3>' +
        '<p>أضف صفحة جديدة لتبدأ الكتابة من جديد.</p>' +
        '<button class="btn btn-primary" type="button" data-add-section>' +
          '<svg aria-hidden="true"><use href="#i-plus"/></svg>' +
          'إضافة صفحة' +
        '</button>' +
      '</div>';
    if (typeof enhanceMovables === 'function') enhanceMovables();
  }
  renumberQuestions();
  if (typeof renumberReferences === 'function') renumberReferences();
  applyWatermarks();
  syncEditorChrome(doc);
  renderRuler(doc);
  updateOutline();
  updateStats();
}

function applyWatermarks() {
  const doc = activeDoc();
  if (!doc) return;
  const wm = normalizeWatermark(doc.watermark);
  doc.watermark = wm;
  const active = (wm.type === 'text' && wm.text.trim()) || (wm.type === 'image' && wm.image);
  $$('.paper', docCanvas).forEach(paper => {
    let el = paper.querySelector(':scope > .watermark');
    if (!active) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.className = 'watermark';
      el.setAttribute('aria-hidden', 'true');
      el.setAttribute('contenteditable', 'false');
      paper.appendChild(el);
    }
    if (wm.type === 'text') {
      el.textContent = wm.text;
      el.style.fontSize = wm.size + 'px';
      el.style.color = wm.color;
    } else {
      const img = document.createElement('img');
      img.alt = '';
      img.draggable = false;
      img.style.width = wm.size + 'px';
      img.src = wm.image;
      el.innerHTML = '';
      el.appendChild(img);
    }
    const xy = WM_POSITION_XY[wm.position] || WM_POSITION_XY.center;
    el.classList.toggle('wm-behind', wm.layer === 'behind');
    el.style.top = xy[0] + '%';
    el.style.left = xy[1] + '%';
    el.style.opacity = wm.opacity;
    el.style.transform = 'translate(-50%,-50%)' + (wm.rotation ? ' rotate(' + wm.rotation + 'deg)' : '');
  });
}

function renderCustomColorsList(doc) {
  if (!customColorsList) return;
  customColorsList.innerHTML = (doc.customColors || []).map(hex =>
    '<button class="color-chip" type="button" data-custom-color="' + esc(hex) + '" title="' + esc(hex) + ' — انقر للحذف" style="background:' + esc(hex) + '"></button>'
  ).join('');
}

function renderCustomFontsList(doc) {
  if (!customFontsList) return;
  customFontsList.innerHTML = (doc.customFonts || []).map(f =>
    '<div class="font-chip"><span style="font-family:\'' + esc(f.name) + '\'">' + esc(f.name) + '</span>' +
    '<button type="button" data-remove-font="' + esc(f.name) + '">حذف</button></div>'
  ).join('');
}

/* ----- تعبئة خانة الخطوط: مدمجة + مرفوعة + خطوط النظام المثبّتة (سطح المكتب) ----- */
let systemFontsCache = null;
let systemFontsLoading = null;

function populateFontOptions(doc) {
  if (!fontSelectEl) return;
  const current = fontSelectEl.value || (doc ? doc.font : 'cairo');
  let html = FONT_CHOICES.map(f => {
    const labels = { cairo: 'Cairo', tajawal: 'Tajawal', amiri: 'Amiri', dubai: 'Dubai', readex: 'Readex Pro', ibm: 'IBM Plex' };
    return '<option value="' + f + '">' + labels[f] + '</option>';
  }).join('');
  const customs = doc ? (doc.customFonts || []) : [];
  if (customs.length) {
    html += '<optgroup label="الخطوط المرفوعة">' +
      customs.map(f => '<option value="up:' + esc(f.name) + '">' + esc(f.name) + '</option>').join('') +
      '</optgroup>';
  }
  if (systemFontsCache && systemFontsCache.length) {
    html += '<optgroup label="خطوط النظام المثبّتة">' +
      systemFontsCache.slice(0, 400).map(n => '<option value="sys:' + esc(n) + '">' + esc(n) + '</option>').join('') +
      '</optgroup>';
  }
  fontSelectEl.innerHTML = html;
  fontSelectEl.value = isValidFontValue(current) ? current : 'cairo';
}

async function loadSystemFonts() {
  if (!window.midadDesktop || !window.midadDesktop.systemFonts) return;
  if (systemFontsCache || systemFontsLoading) return;
  systemFontsLoading = true;
  try {
    const list = await window.midadDesktop.systemFonts();
    if (Array.isArray(list) && list.length) {
      systemFontsCache = list;
      const doc = activeDoc();
      if (doc && document.body.dataset.view === 'editor') {
        populateFontOptions(doc);
        fontSelectEl.value = isValidFontValue(doc.font) ? doc.font : 'cairo';
      }
    }
  } catch (err) { /* تجاهل */ }
  systemFontsLoading = null;
}

const COVER_ELEMENT_LABELS = {
  brand: 'شعار مِداد', kicker: 'نوع المستند', title: 'العنوان الرئيسي',
  subtitle: 'العنوان الفرعي', rule: 'الفاصل', meta: 'بيانات الإعداد',
  stamp: 'الختم', footer: 'تذييل الصفحة'
};

function renderCoverElementsToggles(doc) {
  if (!coverElementsWrap) return;
  const list = doc.coverElements || [];
  coverElementsWrap.innerHTML = COVER_ELEMENTS.map(el =>
    '<label><input type="checkbox" data-cover-el="' + el + '"' + (list.includes(el) ? ' checked' : '') + ' /> ' +
    (COVER_ELEMENT_LABELS[el] || el) + '</label>'
  ).join('');
}

function registerCustomFonts() {
  const doc = activeDoc();
  if (!doc) return;
  (doc.customFonts || []).forEach(f => {
    if (!f.url) return;
    const id = 'ff-' + f.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = '@font-face{font-family:"' + f.name.replace(/"/g, '') + '";src:url("' + f.url.replace(/"/g, '') + '");font-display:swap;}';
    document.head.appendChild(style);
  });
}

function updateTocDom() {
  const doc = activeDoc();
  if (!doc) return;
  const list = docCanvas.querySelector('.toc-list');
  if (list) list.innerHTML = tocItemsHtml(doc);
  const mark = docCanvas.querySelector('.toc-mark');
  if (mark) mark.textContent = toAr(doc.sections.filter(s => !s.blank).length);
}

/* ---------- الترقيم التلقائي للأسئلة ---------- */
function renumberQuestions() {
  $$('.paper-body', docCanvas).forEach(body => {
    let n = 0;
    $$('.qa-item', body).forEach(item => {
      const qBadge = item.querySelector('.qa-q > .qa-badge');
      if (qBadge) {
        qBadge.textContent = 'س' + toAr(++n);
        return;
      }
      const p = item.querySelector('p');
      const strong = p && p.querySelector('strong');
      if (strong && (strong.textContent || '').trim().charAt(0) === 'س') {
        strong.textContent = 'س' + toAr(++n);
      }
    });
  });
}

/* إعادة ترقيم الأسئلة داخل نصّ HTML لقسم (تُستخدم لأقسام خارج الشاشة) */
function renumberQuestionsHtml(html) {
  const parsed = new DOMParser().parseFromString('<div>' + (html || '') + '</div>', 'text/html');
  const root = parsed.body.firstElementChild;
  if (!root) return html || '';
  let n = 0;
  root.querySelectorAll('.qa-item').forEach(item => {
    const qBadge = item.querySelector('.qa-q > .qa-badge');
    if (qBadge) { qBadge.textContent = 'س' + toAr(++n); return; }
    const p = item.querySelector('p');
    const strong = p && p.querySelector('strong');
    if (strong && (strong.textContent || '').trim().charAt(0) === 'س') {
      strong.textContent = 'س' + toAr(++n);
    }
  });
  return root.innerHTML;
}

/* ---------- الدفعة ٣٦: الحواشي والمراجع المتقاطعة ---------- */
const referenceDialog = $('#referenceDialog');
const refType = $('#refType');
const refText = $('#refText');
const refTarget = $('#refTarget');
const refTextField = $('#refTextField');
const refTargetField = $('#refTargetField');

function refLabel(kind) {
  return kind === 'table' ? 'جدول' : 'شكل';
}
function refHighlight(el) {
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.add('xref-flash');
  setTimeout(() => el.classList.remove('xref-flash'), 1400);
}
function updateRefFields() {
  const t = refType ? refType.value : 'footnote';
  if (refTextField) refTextField.hidden = t === 'xref';
  if (refTargetField) refTargetField.hidden = t !== 'xref';
}
function fillRefTargets() {
  if (!refTarget) return;
  const caps = $$('.doc-caption[data-cap-id]', docCanvas);
  refTarget.innerHTML = caps.length
    ? caps.map(c => {
        const label = refLabel(c.dataset.kind) + ' ' + toAr(Number(c.dataset.capN) || 1);
        const txt = c.textContent.replace(/^(شكل|جدول)\s*[٠-٩]+\s*[:：-]?\s*/, '').trim().slice(0, 48);
        return '<option value="' + esc(c.dataset.capId) + '">' + esc(label + (txt ? ' — ' + txt : '')) + '</option>';
      }).join('')
    : '<option value="">لا توجد تسميات بعد — أضف تسمية شكل أو جدول أولًا</option>';
}
function openReferenceDialog(kind) {
  if (!referenceDialog) return;
  const allowed = ['footnote', 'endnote', 'figure', 'table', 'xref'];
  if (refType) refType.value = allowed.indexOf(kind) >= 0 ? kind : 'footnote';
  updateRefFields();
  if (refType && refType.value === 'xref') fillRefTargets();
  if (typeof referenceDialog.showModal === 'function') referenceDialog.showModal();
  else referenceDialog.setAttribute('open', '');
  if (refType && refType.value !== 'xref') setTimeout(() => { if (refText) refText.focus(); }, 60);
}
function appendNoteItem(body, type, n, text, rid) {
  if (!body) return null;
  let block = $$('.notes-block[data-notes="' + type + '"]', body).pop() || null;
  if (!block) {
    block = document.createElement('div');
    block.className = 'notes-block';
    block.dataset.notes = type;
    body.appendChild(block);
  }
  const item = document.createElement('p');
  item.className = 'fn-item';
  item.dataset.fn = String(n);
  if (rid) item.dataset.refId = rid;
  item.innerHTML = '<span class="fn-num">' + toAr(n) + '</span> — ' + esc(text);
  block.appendChild(item);
  return item;
}
/** @module review يعيد ترقيم الحواشي والتسميات والمراجع المتقاطعة. */
function renumberReferences() {
  [['footnote', $$('.fn-ref[data-kind="footnote"]', docCanvas), $$('.notes-block[data-notes="footnote"] .fn-item', docCanvas)],
   ['endnote', $$('.fn-ref[data-kind="endnote"]', docCanvas), $$('.notes-block[data-notes="endnote"] .fn-item', docCanvas)]
  ].forEach(pair => {
    const liveIds = new Set(pair[1].map(ref => ref.dataset.refId).filter(Boolean));
    pair[2].forEach(item => {
      const id = item.dataset.refId;
      if (id && !liveIds.has(id)) item.remove();
    });
    const items = pair[2].filter(item => item.isConnected);
    pair[1].forEach((ref, i) => { const num = i + 1; ref.dataset.fn = String(num); ref.textContent = toAr(num); });
    items.forEach((item, i) => {
      const num = i + 1; item.dataset.fn = String(num);
      const badge = item.querySelector('.fn-num');
      if (badge) badge.textContent = toAr(num);
    });
  });
  ['figure', 'table'].forEach(kind => {
    $$('.doc-caption[data-kind="' + kind + '"]', docCanvas).forEach((cap, i) => {
      const num = i + 1;
      cap.dataset.capN = String(num);
      const badge = cap.querySelector('.cap-num');
      if (badge) badge.textContent = toAr(num);
    });
  });
  const caps = $$('.doc-caption[data-cap-id]', docCanvas);
  $$('.xref[data-ref]', docCanvas).forEach(x => {
    let target = caps.find(c => c.dataset.capId === x.dataset.ref);
    if (!target) {
      const wantTable = (x.textContent || '').indexOf('جدول') >= 0;
      target = caps.find(c => (c.dataset.kind === 'table') === wantTable) || caps[0];
      if (!target) return;
      x.dataset.ref = target.dataset.capId;
    }
    x.textContent = 'انظر ' + refLabel(target.dataset.kind) + ' ' + toAr(Number(target.dataset.capN) || 1);
  });
}
function insertReference() {
  if (!referenceDialog) return;
  const type = refType ? refType.value : 'footnote';
  const text = (refText && refText.value || '').trim();
  if (type === 'xref') {
    const id = refTarget ? refTarget.value : '';
    if (!id) { toast('لا يوجد هدف متاح للمرجع المتقاطع.', 'error'); return; }
    insertHtml('<span class="xref" data-ref="' + esc(id) + '">انظر مرجعًا</span>');
    renumberReferences();
    const body = currentBody();
    if (body) syncBodyFromDom(body);
    referenceDialog.close();
    toast('تم إدراج المرجع المتقاطع.');
    return;
  }
  if (type === 'footnote' || type === 'endnote') {
    const body = currentBody();
    if (!body) { toast('افتح مستندًا وأضف حاشية داخل المتن.', 'error'); return; }
    const n = $$('.fn-ref[data-kind="' + type + '"]', docCanvas).length + 1;
    const note = text || 'اكتب نص الحاشية هنا…';
    const rid = 'fn-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    insertHtml('<sup class="fn-ref" data-kind="' + type + '" data-fn="' + n + '" data-ref-id="' + rid + '" title="' + esc(note.slice(0, 90)) + '">' + toAr(n) + '</sup>');
    const target = type === 'endnote'
      ? ($$('.paper-body', docCanvas).pop() || body) : body;
    appendNoteItem(target, type, n, note, rid);
    renumberReferences();
    syncBodyFromDom(target);
    referenceDialog.close();
    toast(type === 'footnote' ? 'تم إدراج الحاشية السفلية.' : 'تم إدراج الحاشية النهائية.');
    return;
  }
  const n = $$('.doc-caption[data-kind="' + type + '"]', docCanvas).length + 1;
  const id = 'cap-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  const label = refLabel(type);
  insertHtml('<div class="doc-caption" data-kind="' + type + '" data-cap-id="' + id + '" data-cap-n="' + n + '">' +
    label + ' <span class="cap-num">' + toAr(n) + '</span>: ' + esc(text || 'عنوان التسمية') + '</div><p><br></p>');
  renumberReferences();
  const b = currentBody();
  if (b) syncBodyFromDom(b);
  referenceDialog.close();
  toast('تم إدراج تسمية ' + label + '.');
}

if (refType) refType.addEventListener('change', updateRefFields);
const refInsertBtn = $('#refInsertBtn');
if (refInsertBtn) refInsertBtn.addEventListener('click', insertReference);
docCanvas.addEventListener('click', event => {
  const fn = event.target.closest('.fn-ref');
  if (fn) {
    const items = $$('.notes-block[data-notes="' + fn.dataset.kind + '"] .fn-item', docCanvas);
    refHighlight(items[(Number(fn.dataset.fn) || 1) - 1]);
    return;
  }
  const xref = event.target.closest('.xref');
  if (xref) {
    const target = $$('.doc-caption[data-cap-id]', docCanvas).find(c => c.dataset.capId === xref.dataset.ref);
    refHighlight(target);
    return;
  }
  const cm = event.target.closest('.comment-anchor');
  if (cm) openReviewDialog('comments');
});


function updateDocTitleRefs(doc) {
  $$('[data-doc-title]', docCanvas).forEach(el => { el.textContent = doc.title; });
}

/* ---------- حالة الحفظ ---------- */
function setSaveState(kind) {
  saveState.dataset.state = kind;
  const label = saveState.querySelector('span');
  if (label) label.textContent = kind === 'saving' ? 'جارٍ الحفظ…' : 'محفوظ';
}

function scheduleSave() {
  const doc = activeDoc();
  if (doc) touchDoc(doc);
  setSaveState('saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    persist();
    setSaveState('saved');
  }, 600);
}

function saveNow() {
  clearTimeout(saveTimer);
  if (activeDoc()) persist();
  setSaveState('saved');
}

/* ---------- المحرر: التزامن مع DOM ---------- */
const COVER_LIMITS = { title: 120, subtitle: 160, author: 80, institution: 100, year: 20, subject: 80, stage: 80, edition: 40 };
let lastRange = null;
let lastBody = null;

function bodyFromNode(node) {
  if (!node) return null;
  const el = node.nodeType === 1 ? node : node.parentElement;
  return el && el.closest ? el.closest('.paper-body') : null;
}

function currentBody() {
  const sel = window.getSelection();
  if (sel && sel.rangeCount) {
    const body = bodyFromNode(sel.getRangeAt(0).commonAncestorContainer);
    if (body && docCanvas.contains(body)) return body;
  }
  if (lastBody && docCanvas.contains(lastBody)) return lastBody;
  return docCanvas.querySelector('.paper-body');
}

function focusBodyFor(body) {
  if (!body) return null;
  const sel = window.getSelection();
  /* التحديد داخل القسم الحالي سليم — لا نُسقطه بإعادة التركيز */
  if (sel && sel.rangeCount && body.contains(sel.getRangeAt(0).commonAncestorContainer)) return body;
  if (document.activeElement !== body) {
    body.focus();
    if (lastRange && body.contains(lastRange.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(lastRange);
    } else {
      const range = document.createRange();
      range.selectNodeContents(body);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }
  return body;
}

/** @module editor ينسخ محتوى القسم من DOM إلى النموذج ويسجّل التغيير. */
function syncBodyFromDom(body) {
  if (!body) return;
  const doc = activeDoc();
  if (!doc) return;
  const section = doc.sections.find(s => s.id === body.dataset.sec);
  if (!section) return;
  const clone = body.cloneNode(true);
  clone.querySelectorAll('.move-handle,.rz-corner,.layer-overlay,.ce-tools,.find-mark').forEach(el => el.remove());
  $$('.el-selected', clone).forEach(el => el.classList.remove('el-selected'));
  const previous = section.body;
  section.body = clone.innerHTML;
  if (trackChanges && previous !== section.body) {
    doc.comments = doc.comments || [];
    doc.revisions = doc.revisions || [];
    const last = doc.revisions[0];
    if (last && last.sectionId === section.id && Date.now() - last.time < 5000) {
      last.after = section.body;
      last.time = Date.now();
    } else {
      doc.revisions.unshift({
        id: 'rev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
        sectionId: section.id,
        sectionTitle: section.title || 'قسم بلا عنوان',
        before: previous,
        after: section.body,
        time: Date.now(),
        author: 'مِداد'
      });
      doc.revisions = doc.revisions.slice(0, 80);
    }
  }
  if (autoSplitOverflow(body, section)) return;
  scheduleStats();
  scheduleSave();
}

/* يزيل النص التمهيدي «ابدأ الكتابة هنا…» من المستندات القديمة عند أول كتابة */
function clearLegacyPlaceholder(body) {
  if (!body) return;
  const prefix = /^\s*(?:ابدأ الكتابة هنا…|اكتب هنا…)/;
  Array.prototype.slice.call(body.childNodes).forEach(node => {
    const text = node.nodeType === 3 ? node.textContent : (node.nodeType === 1 && !node.children.length ? node.textContent : '');
    if (!text || !prefix.test(text)) return;
    const rest = text.replace(prefix, '').trim();
    if (node.nodeType === 3) {
      if (rest) node.textContent = rest;
      else node.remove();
    } else {
      if (rest) node.textContent = rest;
      else node.remove();
    }
  });
}

/* ---------- تقسيم تلقائي للصفحات عند امتلاء الورقة أثناء الكتابة ---------- */
const AUTOPAGE_GAP = 30;

/* يقسّم فقرة نصية طويلة جدًا عند أقرب كلمة قبل حدّ الصفحة، ويعيد جزأيها */
function splitLongTextBlock(el, limit) {
  if (!el || el.children.length) return null;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let textNode;
  while ((textNode = walker.nextNode())) {
    const text = textNode.textContent || '';
    if (text.trim().length < 12) continue;
    let lo = 0, hi = text.length, best = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const range = document.createRange();
      range.setStart(textNode, 0);
      range.setEnd(textNode, mid);
      if (range.getBoundingClientRect().bottom <= limit - 2) { best = mid; lo = mid + 1; }
      else hi = mid - 1;
    }
    let cut = best;
    while (cut > 0 && !/\s/.test(text[cut - 1])) cut -= 1;
    if (cut < 8) cut = best;
    if (cut <= 0 || cut >= text.length) continue;
    const tailNode = textNode.splitText(cut);
    const tail = el.cloneNode(false);
    tail.textContent = '';
    tail.appendChild(tailNode);
    return { first: el.innerHTML, tail: tail.outerHTML };
  }
  return null;
}

/* يقيس تجاوز المحتوى ويعيد قطع HTML موزّعة على الصفحات دون أي تعديل محفوظ */
function buildOverflowChunks(body) {
  const paper = body.closest('.paper');
  if (!paper || !paper.classList.contains('section-paper')) return null;
  const pr = paper.getBoundingClientRect();
  const br = body.getBoundingClientRect();
  const minH = parseFloat(getComputedStyle(paper).minHeight) || 1123;
  const scale = paper.offsetHeight ? pr.height / paper.offsetHeight : (Number(canvasZoom) || 1);
  if (pr.height <= minH * scale + 4) return null;
  const capacity = minH * scale - (br.top - pr.top) - (pr.bottom - br.bottom) - AUTOPAGE_GAP * scale;
  if (capacity < 120) return null;
  const children = Array.prototype.slice.call(body.children);
  if (!children.length) return null;

  const chunks = [];
  let base = br.top;
  let i = 0;
  while (i < children.length) {
    let end = i;
    while (end + 1 < children.length &&
           children[end + 1].getBoundingClientRect().bottom - base <= capacity) end += 1;
    if (end === i) {
      const split = splitLongTextBlock(children[i], base + capacity);
      if (!split) return null;
      chunks.push(split.first, split.tail);
      i += 1;
      base = children[i - 1].getBoundingClientRect().bottom;
      continue;
    }
    chunks.push(children.slice(i, end + 1).map(c => c.outerHTML).join(''));
    base = children[end].getBoundingClientRect().bottom;
    i = end + 1;
  }
  const meaningful = html => !!String(html || '').replace(/<br\s*\/?>\s*|&nbsp;|\s/gi, '');
  if (chunks.length < 2 || chunks.some(c => !meaningful(c))) return null;
  return chunks;
}

/* يطبّق القطع على نموذج المستند ويُنشئ صفحات تكملة */
function applySplitChunks(doc, section, chunks) {
  const idx = doc.sections.findIndex(item => item.id === section.id);
  if (idx < 0) return null;
  section.body = chunks[0];
  const baseTitle = String(section.title || '').replace(/\s*[—-]\s*تكملة(?:\s*\(\d+\))?\s*$/, '') || 'قسم بدون عنوان';
  const additions = chunks.slice(1).map((html, k) => ({
    id: uid(),
    title: (baseTitle + ' — تكملة' + (k ? ' (' + (k + 1) + ')' : '')).slice(0, 200),
    body: html,
    blank: false,
    continuation: true
  }));
  additions.forEach((next, k) => doc.sections.splice(idx + 1 + k, 0, next));
  return additions;
}

/* أثناء الكتابة: يقسّم فورًا ويضع المؤشر في الصفحة الجديدة */
function autoSplitOverflow(body, section) {
  const doc = activeDoc();
  if (!doc || !body || !section || doc.sections.length >= 118) return false;
  /* لا تقسّم قبل جهوزية الخطوط: قياس النص قبلها يعطي قطعًا غير دقيق */
  if (document.fonts && document.fonts.status !== 'loaded') {
    document.fonts.ready.then(() => {
      if (!body.isConnected || !activeDoc()) return;
      autoSplitOverflow(body, section);
    }).catch(() => {});
    return false;
  }
  const chunks = buildOverflowChunks(body);
  if (!chunks) return false;
  const additions = applySplitChunks(doc, section, chunks);
  if (!additions) return false;
  renderEditor(true);
  scheduleSave();
  const nextBody = docCanvas.querySelector('[data-sec-paper="' + additions[0].id + '"] .paper-body');
  if (nextBody) {
    nextBody.focus();
    const range = document.createRange();
    const first = nextBody.firstElementChild;
    range.selectNodeContents(first && first.firstChild ? first : nextBody);
    range.collapse(true);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    requestAnimationFrame(() => nextBody.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
  toast('امتلأت الصفحة — أُنشئت صفحة جديدة تلقائيًا وأُكمل المحتوى فيها.');
  return true;
}

/* إعادة توزيع صامتة لكل الصفحات (عند تغيير المقاس أو الاتجاه) */
function autoPaginateAll() {
  const doc = activeDoc();
  if (!doc || doc.sections.length >= 118) return false;
  let changed = false;
  let guard = 0;
  while (guard++ < 60) {
    let did = false;
    $$('.paper-body', docCanvas).forEach(body => {
      if (did) return;
      const chunks = buildOverflowChunks(body);
      if (!chunks) return;
      const section = doc.sections.find(item => item.id === body.dataset.sec);
      if (!section) return;
      applySplitChunks(doc, section, chunks);
      did = true;
    });
    if (!did) break;
    changed = true;
    renderEditor(true);
  }
  if (changed) scheduleSave();
  return changed;
}

/* ---------- أدوات التنسيق المتقدمة ---------- */
const BLOCK_SELECTOR = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,div,td,th,figcaption';

function blockFromNode(node, body) {
  if (!node || !body) return null;
  let el = node.nodeType === 1 ? node : node.parentElement;
  while (el && el !== body) {
    if (el.matches && el.matches(BLOCK_SELECTOR)) return el;
    el = el.parentElement;
  }
  return null;
}

function ensureBodySelection() {
  const body = currentBody();
  if (!body) return null;
  const sel = window.getSelection();
  const inside = sel && sel.rangeCount && body.contains(sel.getRangeAt(0).commonAncestorContainer);
  if (!inside) focusBodyFor(body);
  return body;
}

function getTargetBlocks(body) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !body) return [];
  const range = sel.getRangeAt(0);
  if (range.collapsed) {
    let block = blockFromNode(range.startContainer, body);
    if (!block) {
      block = document.createElement('p');
      block.innerHTML = '<br>';
      body.appendChild(block);
      const caret = document.createRange();
      caret.setStart(block, 0);
      caret.collapse(true);
      sel.removeAllRanges();
      sel.addRange(caret);
    }
    return [block];
  }
  const all = Array.from(body.querySelectorAll(BLOCK_SELECTOR))
    .filter(el => range.intersectsNode(el));
  return all.filter(el => !all.some(other => other !== el && el.contains(other)));
}

function removeClassPrefix(el, prefix) {
  if (!el || !el.classList) return;
  Array.from(el.classList).forEach(name => {
    if (name.indexOf(prefix) === 0) el.classList.remove(name);
  });
}

/* إزالة أصناف بادئة معينة من كل العناصر داخل محتوى مستخرج.
   تمنع تراكّب الألوان: بدونها يبقى اللون الأول سائداً داخل الأصناف المتداخلة. */
function stripPrefixClasses(root, prefix) {
  if (!root) return;
  const list = [];
  if (root.nodeType === 1) list.push(root);
  if (root.querySelectorAll) list.push.apply(list, Array.from(root.querySelectorAll('*')));
  list.forEach(node => removeClassPrefix(node, prefix));
}

/* إزالة خاصية أسلوب واحدة من كل العناصر داخل محتوى مستخرج —
   تمنع تراكّب الألوان: بدونها يبقى اللون/التظليل الأول سائداً. */
function stripInlineProp(root, prop) {
  if (!root || !prop) return;
  const list = [];
  if (root.nodeType === 1) list.push(root);
  if (root.querySelectorAll) list.push.apply(list, Array.from(root.querySelectorAll('*')));
  list.forEach(node => {
    if (node.style) node.style.removeProperty(prop);
  });
}

/* إزالة أغلفة pf-inline التي صارت فارغة بعد إزالة خاصيتها — تمنع تراكمها مع كل تغيير لون */
function flattenEmptyInline(root) {
  if (!root || !root.querySelectorAll) return;
  let guard = 0;
  while (guard++ < 30) {
    const empty = Array.from(root.querySelectorAll('span.pf-inline'))
      .find(sp => !sp.style || sp.style.length === 0);
    if (!empty) break;
    const parent = empty.parentNode;
    while (empty.firstChild) parent.insertBefore(empty.firstChild, empty);
    empty.remove();
  }
}

function applyBlockClass(className, prefix) {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  const blocks = getTargetBlocks(body);
  if (!blocks.length) return;
  blocks.forEach(el => {
    removeClassPrefix(el, prefix);
    if (className) el.classList.add(className);
  });
  syncBodyFromDom(body);
  updateToolbarState();
}

function selectWordAtCaret(body) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  if (!range.collapsed) return false;
  const node = range.startContainer;
  if (!node || node.nodeType !== 3 || !body.contains(node)) return false;
  const text = node.textContent || '';
  const i = range.startOffset;
  const isWordChar = ch => /[\p{L}\p{N}]/u.test(ch);
  let s = i, e = i;
  if (i < text.length && isWordChar(text[i])) {
    while (e < text.length && isWordChar(text[e])) e++;
    while (s > 0 && isWordChar(text[s - 1])) s--;
  } else if (i > 0 && isWordChar(text[i - 1])) {
    s = i;
    while (s > 0 && isWordChar(text[s - 1])) s--;
  } else {
    if (i < text.length && !/\s/.test(text[i])) { s = i; e = i + 1; }
    else if (i > 0 && !/\s/.test(text[i - 1])) { s = i - 1; e = i; }
    else return false;
  }
  if (s === e) return false;
  const wordRange = document.createRange();
  wordRange.setStart(node, s);
  wordRange.setEnd(node, e);
  sel.removeAllRanges();
  sel.addRange(wordRange);
  lastRange = wordRange.cloneRange();
  return true;
}

function applyInlineClass(className, prefix) {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  let range = sel.getRangeAt(0);
  if (range.collapsed) {
    if (!selectWordAtCaret(body)) { toast('حدّد كلمة أو حرفًا أولًا.', 'error'); return; }
    range = sel.getRangeAt(0);
  }
  const startBlock = blockFromNode(range.startContainer, body);
  const endBlock = blockFromNode(range.endContainer, body);

  if (!startBlock || startBlock !== endBlock) {
    const blocks = getTargetBlocks(body);
    blocks.forEach(el => {
      removeClassPrefix(el, prefix);
      el.classList.add(className);
    });
  } else {
    const wrapper = document.createElement('span');
    wrapper.className = className;
    try {
      const contents = range.extractContents();
      /* نظّف اللون السابق داخل التحديد قبل التفافه باللون الجديد */
      stripPrefixClasses(contents, prefix);
      wrapper.appendChild(contents);
      range.insertNode(wrapper);
      const nextRange = document.createRange();
      nextRange.selectNodeContents(wrapper);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      lastRange = nextRange.cloneRange();
    } catch (err) {
      /* ignore invalid selections */
    }
  }
  syncBodyFromDom(body);
  updateToolbarState();
}

/* ---------- حجم الخط للنص المحدد فقط ---------- */
const FONT_SIZE_FACTORS = { sm: 0.86, lg: 1.15, xl: 1.34, xxl: 1.58 };
const FONT_SIZE_MIN = 6;
const FONT_SIZE_MAX = 96;
const FONT_SIZE_STEP_UP = 1.12;
const FONT_SIZE_STEP_DOWN = 0.89;

/* يجمع قطع النص المشمولة في التحديد مع حدودها داخل عقد النص */
function selectedTextChunks(body, range) {
  const chunks = [];
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      return range.intersectsNode(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    }
  });
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const start = node === range.startContainer ? range.startOffset : 0;
    const end = node === range.endContainer ? range.endOffset : node.nodeValue.length;
    if (end > start) chunks.push({ node, start, end });
  }
  return chunks;
}

/* يطبّق حجم خط مضمّنًا على الكلمات المحددة فقط، دون المساس بالسطر أو بقية النص */
function applyFontSizeToSelection(mode) {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return false; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  if (range.collapsed) {
    toast('حدّد الكلمة أو العبارة أولًا — الحجم يُطبَّق على المحدد فقط.', 'error');
    return false;
  }
  const chunks = selectedTextChunks(body, range);
  if (!chunks.length) { toast('لا يوجد نص قابل للتنسيق داخل التحديد.', 'error'); return false; }

  const fixedPx = /^\d+$/.test(String(mode)) ? Number(mode) : null;
  const factor = mode === 'up' ? FONT_SIZE_STEP_UP
    : mode === 'down' ? FONT_SIZE_STEP_DOWN
    : (FONT_SIZE_FACTORS[mode] || null);
  if (fixedPx == null && factor == null) return false;

  const spans = [];
  chunks.forEach(chunk => {
    let target = chunk.node;
    if (!target.isConnected) return;
    if (chunk.end < target.nodeValue.length) target.splitText(chunk.end);
    if (chunk.start > 0) target = target.splitText(chunk.start);
    const parent = target.parentElement;
    if (!parent) return;
    let size = fixedPx;
    if (size == null) {
      const current = parseFloat(getComputedStyle(parent).fontSize) || 16;
      size = current * factor;
    }
    size = Math.max(FONT_SIZE_MIN, Math.min(FONT_SIZE_MAX, Math.round(size * 10) / 10));
    const sizeText = size + 'px';
    let span;
    if (parent.classList && parent.classList.contains('fs-inline') && parent.childNodes.length === 1) {
      parent.style.fontSize = sizeText;
      span = parent;
    } else {
      span = document.createElement('span');
      span.className = 'fs-inline';
      span.style.fontSize = sizeText;
      parent.insertBefore(span, target);
      span.appendChild(target);
    }
    spans.push(span);
  });
  if (!spans.length) return false;

  const first = spans[0];
  const last = spans[spans.length - 1];
  const nextRange = document.createRange();
  nextRange.setStartBefore(first);
  nextRange.setEndAfter(last);
  sel.removeAllRanges();
  sel.addRange(nextRange);
  lastRange = nextRange.cloneRange();
  syncBodyFromDom(body);
  updateToolbarState();
  return true;
}

/* يعيد النص المحدد إلى الحجم الموروث ويزيل أي حجم مضمّن عنه */
function clearFontSizeInSelection() {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return false; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  if (range.collapsed) {
    toast('حدّد الكلمة أو العبارة أولًا — الإرجاع يُطبَّق على المحدد فقط.', 'error');
    return false;
  }
  let changed = false;
  Array.from(body.querySelectorAll('span.fs-inline')).forEach(span => {
    if (!range.intersectsNode(span)) return;
    span.style.removeProperty('font-size');
    span.classList.remove('fs-inline');
    if (!span.getAttribute('style')) span.removeAttribute('style');
    if (!span.className) span.removeAttribute('class');
    if (!span.attributes.length) span.replaceWith(...span.childNodes);
    changed = true;
  });
  const blocks = getTargetBlocks(body);
  blocks.forEach(el => removeClassPrefix(el, 'fs-'));
  syncBodyFromDom(body);
  updateToolbarState();
  return changed;
}

function clearClassesForSelection(prefix) {
  const body = ensureBodySelection();
  if (!body) return;
  const sel = window.getSelection();
  if (sel && sel.rangeCount && sel.getRangeAt(0).collapsed) selectWordAtCaret(body);
  const blocks = getTargetBlocks(body);
  blocks.forEach(el => removeClassPrefix(el, prefix));
  if (sel && sel.rangeCount) {
    const range = sel.getRangeAt(0);
    Array.from(body.querySelectorAll('span')).forEach(span => {
      if (range.intersectsNode(span)) {
        removeClassPrefix(span, prefix);
        if (span.style) {
          if (prefix === 'tc-' && span.style.color) span.style.removeProperty('color');
          if (prefix === 'hl-' && span.style.backgroundColor) span.style.removeProperty('background-color');
          if (!span.getAttribute('style')) span.removeAttribute('style');
        }
      }
    });
  }
  syncBodyFromDom(body);
  updateToolbarState();
}

function setBlockDir(dir) {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  const blocks = getTargetBlocks(body);
  if (!blocks.length) return;
  blocks.forEach(el => el.setAttribute('dir', dir));
  syncBodyFromDom(body);
  updateToolbarState();
}

function changeIndent(delta) {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  const blocks = getTargetBlocks(body);
  if (!blocks.length) return;
  blocks.forEach(el => {
    let level = 0;
    Array.from(el.classList).forEach(name => {
      const match = /^indent-(\d)$/.exec(name);
      if (match) level = Number(match[1]);
    });
    removeClassPrefix(el, 'indent-');
    level = Math.max(0, Math.min(6, level + delta));
    if (level) el.classList.add('indent-' + level);
  });
  syncBodyFromDom(body);
  updateToolbarState();
}

function clearFormatting() {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  try { document.execCommand('removeFormat', false, null); } catch (err) { /* ignore */ }
  const prefixes = ['align-', 'indent-', 'fs-', 'lh-', 'tc-', 'hl-', 'ls-', 'ps-', 'font-'];
  const blocks = getTargetBlocks(body);
  blocks.forEach(el => {
    prefixes.forEach(prefix => removeClassPrefix(el, prefix));
    el.removeAttribute('dir');
    el.removeAttribute('style');
  });
  Array.from(body.querySelectorAll('span')).forEach(span => {
    prefixes.forEach(prefix => removeClassPrefix(span, prefix));
    span.removeAttribute('style');
  });
  syncBodyFromDom(body);
  updateToolbarState();
}

document.addEventListener('selectionchange', () => {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  const range = sel.getRangeAt(0);
  const body = bodyFromNode(range.commonAncestorContainer);
  if (body && docCanvas.contains(body)) {
    lastRange = range.cloneRange();
    lastBody = body;
    updateToolbarState();
  }
});

function selectionBlockInfo() {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const body = bodyFromNode(sel.getRangeAt(0).commonAncestorContainer);
  if (!body || !docCanvas.contains(body)) return null;
  const block = blockFromNode(sel.getRangeAt(0).startContainer, body);
  return { body, block };
}

function classSuffix(el, prefix) {
  if (!el || !el.classList) return '';
  const found = Array.from(el.classList).find(name => name.indexOf(prefix) === 0);
  return found ? found.slice(prefix.length) : '';
}

function updateToolbarState() {
  if (document.body.dataset.view !== 'editor') return;
  /* يُحدّث لوحة الأدوات وشريط التنسيق العائم معًا حتى يرى المستخدم الحالة الفعلية */
  const both = (sel) => [...$$(sel, editorToolbar), ...$$('#formatBar ' + sel.replace('.tb-btn', ''))];
  const commands = ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'superscript', 'subscript'];
  both('.tb-btn[data-cmd]').forEach(btn => {
    if (!commands.includes(btn.dataset.cmd)) return;
    let active = false;
    try { active = document.queryCommandState(btn.dataset.cmd); } catch (err) { /* ignore */ }
    btn.classList.toggle('is-active', !!active);
  });
  let block = '';
  try { block = String(document.queryCommandValue('formatBlock') || '').replace(/[<>]/g, '').toLowerCase(); } catch (err) { /* ignore */ }
  both('.tb-btn[data-block]').forEach(btn => {
    btn.classList.toggle('is-active', block === btn.dataset.block);
  });

  const info = selectionBlockInfo();
  const target = info && info.block;

  let align = classSuffix(target, 'align-');
  if (!align) {
    try {
      if (document.queryCommandState('justifyCenter')) align = 'center';
      else if (document.queryCommandState('justifyFull')) align = 'justify';
      else if (document.queryCommandState('justifyLeft')) align = 'left';
      else if (document.queryCommandState('justifyRight')) align = 'right';
    } catch (err) { /* ignore */ }
  }
  both('.tb-btn[data-align]').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.align === align);
  });

  const dir = target ? (target.getAttribute('dir') || '') : '';
  $$('.tb-btn[data-dir]', editorToolbar).forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.dir === dir);
  });

  const indent = Number(classSuffix(target, 'indent-')) || 0;
  $$('.tb-btn[data-indent]', editorToolbar).forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.indent === 'out' ? indent > 0 : false);
  });

  if (fontSizeSelect) fontSizeSelect.value = classSuffix(target, 'fs-');
  if (lineHeightSelect) lineHeightSelect.value = classSuffix(target, 'lh-');
  if (paraSpaceSelect) paraSpaceSelect.value = classSuffix(target, 'ps-');
}

docCanvas.addEventListener('input', event => {
  const doc = activeDoc();
  if (!doc) return;
  const el = event.target.closest('[contenteditable="true"]');
  if (!el) return;
  undoHistory.last = 'typing';

  if (el.dataset.cover) {
    const field = el.dataset.cover;
    const value = (el.textContent || '').replace(/\u00a0/g, ' ').trim();
    doc[field] = value.slice(0, COVER_LIMITS[field] || 160);
    if (field === 'title') {
      docTitleInput.value = doc.title;
      document.title = (doc.title || 'مستند') + ' — مِداد';
      updateDocTitleRefs(doc);
    }
    updateTocDom();
    scheduleSave();
    return;
  }

  if (el.dataset.back !== undefined) {
    const name = el.dataset.back;
    const value = (el.textContent || '').replace(/\u00a0/g, ' ').trim();
    const bc = doc.backContent || (doc.backContent = normalizeBackContent({}));
    const fm = /^(ft|fx)([0-3])$/.exec(name);
    if (fm) {
      if (fm[1] === 'ft') bc.features[Number(fm[2])].title = value.slice(0, 60);
      else bc.features[Number(fm[2])].text = value.slice(0, 200);
    } else if (name === 'quote') bc.quote = value.slice(0, 220);
    else if (name === 'about') bc.about = value.slice(0, 600);
    else if (name === 'edition') bc.edition = value.slice(0, 40);
    scheduleSave();
    return;
  }

  if (el.hasAttribute('data-first-head')) {
    doc.firstPageHeader = (el.textContent || '').replace(/\u00a0/g, ' ').trim().slice(0, 160);
    if (firstHeadInput) firstHeadInput.value = doc.firstPageHeader;
    scheduleSave();
    return;
  }

  if (el.dataset.sec) {
    const section = doc.sections.find(s => s.id === el.dataset.sec);
    if (!section) return;
    if (el.dataset.field === 'title') {
      section.title = (el.textContent || '').replace(/\u00a0/g, ' ').trim().slice(0, 200);
      updateOutline();
      updateTocDom();
    } else {
      clearLegacyPlaceholder(el);
      if (autocorrectOn) applyAutoCorrect();
      renumberQuestions();
      if (typeof renumberReferences === 'function') renumberReferences();
      syncBodyFromDom(el);
      return;
    }
    scheduleSave();
  }
});

docCanvas.addEventListener('focusout', event => {
  const el = event.target.closest('[contenteditable="true"]');
  if (el && !(el.textContent || '').trim() && !el.querySelector('table,.eq,.callout,.qa-item,hr,figure,img,.shape')) {
    el.innerHTML = '';
  }
});

docCanvas.addEventListener('keydown', event => {
  const el = event.target.closest('[contenteditable="true"]');
  if (!el) return;
  const singleLine = el.dataset.cover || el.dataset.field === 'title' ||
    el.dataset.back === 'edition' || /^ft[0-3]$/.test(el.dataset.back || '');
  if (event.key === 'Enter' && singleLine) {
    event.preventDefault();
    el.blur();
  }
});

docCanvas.addEventListener('paste', event => {
  const body = event.target.closest('.paper-body');
  if (!body) return;
  event.preventDefault();
  const text = ((event.clipboardData || window.clipboardData).getData('text/plain') || '');
  document.execCommand('insertText', false, text);
});

docCanvas.addEventListener('drop', event => {
  const body = event.target.closest('.paper-body');
  if (!body) return;
  event.preventDefault();
  const text = event.dataTransfer ? (event.dataTransfer.getData('text/plain') || '') : '';
  if (text) document.execCommand('insertText', false, text);
});

docCanvas.addEventListener('click', event => {
  const btn = event.target.closest('button');
  if (!btn) return;
  /* أدوات عناصر الغلاف: إخفاء / تحريك */
  if (btn.dataset.ceDel) { coverElDelete(btn.dataset.ceDel); return; }
  if (btn.dataset.ceUp) { coverElMove(btn.dataset.ceUp, -1); return; }
  if (btn.dataset.ceDown) { coverElMove(btn.dataset.ceDown, 1); return; }
  if (btn.dataset.delPage) { deleteFixedPage(btn.dataset.delPage); return; }
  if (btn.dataset.addSection !== undefined || btn.hasAttribute('data-add-section')) { addSection(); return; }
  const paper = btn.closest('[data-sec-paper]');
  const id = paper && paper.dataset.secPaper;
  if (btn.dataset.move && id) moveSection(id, btn.dataset.move === 'up' ? -1 : 1);
  if (btn.dataset.delSec) deleteSection(btn.dataset.delSec);
  if (btn.dataset.breakSec && id) {
    const section = (activeDoc() && activeDoc().sections || []).find(x => x.id === id);
    if (section) {
      section.breakBefore = !section.breakBefore;
      renderEditor(true);
      scheduleSave();
      toast(section.breakBefore ? 'سيبدأ هذا القسم في صفحة جديدة.' : 'أُلغي فصل الصفحة قبل القسم.');
    }
    return;
  }
});

/* منع أدوات الغلاف من تحريك مؤشر الكتابة */
docCanvas.addEventListener('mousedown', event => {
  if (event.target.closest('.ce-tools')) { event.preventDefault(); event.stopPropagation(); }
}, true);

/* حذف (إخفاء) عنصر من الغلاف — يُرجَع من «تخصيص الغلاف» */
function coverElDelete(id) {
  const doc = activeDoc();
  if (!doc || !COVER_ELEMENTS.includes(id)) return;
  doc.coverElements = (doc.coverElements || COVER_ELEMENTS.slice()).filter(e => e !== id);
  renderEditor(true);
  scheduleSave();
  toast('أُخفي «' + (COVER_ELEMENT_LABELS[id] || id) + '» من الغلاف — أرجعه من «تخصيص الغلاف».');
}

/* تحريك عنصر انسيابي فوق/تحت جيرانه */
function coverElMove(id, dir) {
  const doc = activeDoc();
  if (!doc || !COVER_FLOW_ELS.includes(id)) return;
  const base = Array.isArray(doc.coverOrder) && doc.coverOrder.length ? doc.coverOrder.slice() : COVER_ELEMENTS.slice();
  const flowOrder = base.filter(e => COVER_FLOW_ELS.includes(e));
  const i = flowOrder.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= flowOrder.length) return;
  const tmp = flowOrder[i];
  flowOrder[i] = flowOrder[j];
  flowOrder[j] = tmp;
  doc.coverOrder = flowOrder.concat(base.filter(e => !COVER_FLOW_ELS.includes(e)));
  renderEditor(true);
  scheduleSave();
  toast('تم تحريك «' + (COVER_ELEMENT_LABELS[id] || id) + '» ' + (dir < 0 ? 'لأعلى.' : 'لأسفل.'));
}

async function deleteFixedPage(kind) {
  const doc = activeDoc();
  if (!doc) return;
  markUndoState(doc);
  if (kind === 'cover') {
    if (doc.showCover === false) return;
    doc.showCover = false;
    renderEditor(true);
    scheduleSave();
    toast('تم حذف صفحة الغلاف. أعد إظهارها من اللوحة الجانبية.');
  } else if (kind === 'toc') {
    if (!doc.showToc) return;
    doc.showToc = false;
    renderEditor(true);
    scheduleSave();
    toast('تم حذف صفحة الفهرس. أعد إظهارها من اللوحة الجانبية.');
  } else if (kind === 'back') {
    if (!doc.showBackCover) return;
    doc.showBackCover = false;
    renderEditor(true);
    scheduleSave();
    toast('تم حذف الغلاف الخلفي. أعد إظهاره من اللوحة الجانبية.');
  }
  commitUndo(doc, 'حذف صفحة ثابتة');
}

/* ---------- شريط الأدوات ---------- */
function execFormat(command, value) {
  const body = focusBodyFor(currentBody());
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  try { document.execCommand(command, false, value || null); } catch (err) { /* ignore */ }
  syncBodyFromDom(body);
  updateToolbarState();
}

function insertHtml(html) {
  const doc = activeDoc();
  if (doc) markUndoState(doc);
  let body = currentBody();
  let range = null;
  const sel = window.getSelection();
  if (sel && sel.rangeCount) {
    const candidate = sel.getRangeAt(0);
    const candidateBody = bodyFromNode(candidate.commonAncestorContainer);
    if (candidateBody && docCanvas.contains(candidateBody)) {
      body = candidateBody;
      range = candidate;
    }
  }
  if (!body) return;
  focusBodyFor(body);
  if (!range) {
    if (lastRange && body.contains(lastRange.commonAncestorContainer)) {
      range = lastRange;
    } else {
      range = document.createRange();
      range.selectNodeContents(body);
      range.collapse(false);
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(range);
    }
  }
  range.deleteContents();
  const fragment = range.createContextualFragment(html);
  const lastNode = fragment.lastChild;
  range.insertNode(fragment);
  if (lastNode) {
    const after = document.createRange();
    after.setStartAfter(lastNode);
    after.collapse(true);
    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(after);
    lastRange = after.cloneRange();
  }
  if (typeof enhanceMovables === 'function') enhanceMovables();
  renumberQuestions();
  if (typeof renumberReferences === 'function') renumberReferences();
  syncBodyFromDom(body);
  if (doc) commitUndo(doc, 'إدراج محتوى');
}

/* ---------- الدفعة ٣٧: المراجعة والتعليقات ---------- */
const reviewDialog = $('#reviewDialog');
const commentDialog = $('#commentDialog');

function htmlToWords(html) {
  const div = document.createElement('div');
  div.innerHTML = String(html || '');
  div.querySelectorAll('script,style').forEach(n => n.remove());
  const blocks = /^(P|DIV|LI|H[1-6]|TD|TH|TR|SECTION|TABLE|UL|OL|BLOCKQUOTE|BR|HR)$/;
  function collect(node) {
    let out = '';
    for (const n of Array.from(node.childNodes || [])) {
      if (n.nodeType === 3) out += n.textContent || '';
      else if (n.nodeType === 1) out += collect(n) + (blocks.test(n.tagName) ? ' ' : '');
    }
    return out;
  }
  return collect(div).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean).slice(0, 500);
}
function wordDiffHtml(before, after) {
  const a = htmlToWords(before);
  const b = htmlToWords(after);
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  let i = 0, j = 0, out = '';
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { out += esc(a[i]) + ' '; i++; j++; }
    else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) {
      out += '<ins class="diff-ins">' + esc(b[j]) + '</ins> '; j++;
    } else { out += '<del class="diff-del">' + esc(a[i]) + '</del> '; i++; }
  }
  return out.trim() || 'لا يوجد فرق';
}
function fmtTime(t) {
  const d = new Date(t || Date.now());
  return d.toLocaleString('ar', { dateStyle: 'short', timeStyle: 'short' });
}
function openCommentDialog() {
  if (!activeDoc()) { toast('افتح مستندًا أولًا.', 'error'); return; }
  if (!commentDialog) return;
  if (typeof commentDialog.showModal === 'function') commentDialog.showModal();
  else commentDialog.setAttribute('open', '');
  setTimeout(() => { const f = $('#commentText'); if (f) f.focus(); }, 60);
}
function addComment() {
  const doc = activeDoc();
  const input = $('#commentText');
  const text = (input && input.value || '').trim();
  if (!doc || !text) { toast('اكتب نص التعليق أولًا.', 'error'); return; }
  const id = 'cm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  const sel = window.getSelection();
  const quote = (sel && !sel.isCollapsed && sel.rangeCount) ? sel.toString().trim().slice(0, 200) : '';
  const anchor = '<span class="comment-anchor" data-comment-id="' + id + '">' + esc(quote || 'تعليق') + '</span>';
  if (quote && typeof document.execCommand === 'function') document.execCommand('insertHTML', false, anchor);
  else insertHtml(anchor);
  doc.comments = doc.comments || [];
  doc.comments.unshift({ id, quote, text, author: 'مِداد', time: Date.now(), resolved: false });
  const body = currentBody();
  if (body) syncBodyFromDom(body);
  if (input) input.value = '';
  if (commentDialog) commentDialog.close();
  scheduleSave();
  toast('تمت إضافة التعليق.');
}
function toggleTracking() {
  trackChanges = !trackChanges;
  const btn = $('#trackChangesBtn');
  if (btn) {
    btn.classList.toggle('review-track-on', trackChanges);
    btn.setAttribute('aria-pressed', String(trackChanges));
  }
  toast(trackChanges ? 'تتبّع التغييرات مُفعّل.' : 'تتبّع التغييرات متوقف.');
}
function reviewCard(inner, actions) {
  return '<div class="review-card">' + inner + (actions ? '<div class="review-card-actions">' + actions + '</div>' : '') + '</div>';
}
function renderReview(tab) {
  const doc = activeDoc();
  if (!doc || !reviewDialog) return;
  currentReviewTab = tab || currentReviewTab;
  $$('[data-review-tab]', reviewDialog).forEach(b => b.setAttribute('aria-selected', String(b.dataset.reviewTab === currentReviewTab)));
  const cBox = $('#reviewComments'), rBox = $('#reviewRevisions');
  if (cBox) cBox.hidden = currentReviewTab !== 'comments';
  if (rBox) rBox.hidden = currentReviewTab !== 'revisions';
  if (currentReviewTab === 'comments') {
    const comments = doc.comments || [];
    if (!cBox) return;
    cBox.innerHTML = comments.length ? comments.map(c => reviewCard(
      '<div class="review-card-head"><span>' + esc(c.author) + ' · ' + esc(fmtTime(c.time)) + (c.resolved ? ' · تم حلّه' : '') + '</span></div>' +
      (c.quote ? '<div class="review-quote">' + esc(c.quote) + '</div>' : '') +
      '<div>' + esc(c.text) + '</div>',
      '<button class="mini-btn" type="button" data-review-act="comment-jump" data-id="' + esc(c.id) + '">القفز إلى النص</button>' +
      '<button class="mini-btn" type="button" data-review-act="comment-resolve" data-id="' + esc(c.id) + '">' + (c.resolved ? 'إعادة فتح' : 'تعليم كمعالج') + '</button>' +
      '<button class="mini-btn" type="button" data-review-act="comment-delete" data-id="' + esc(c.id) + '">حذف</button>'
    )).join('') : '<div class="review-empty">لا توجد تعليقات بعد — حدّد نصًا ثم استخدم زر «تعليق».</div>';
    return;
  }
  const revisions = doc.revisions || [];
  if (!rBox) return;
  rBox.innerHTML = revisions.length ? revisions.map(r => reviewCard(
    '<div class="review-card-head"><span>' + esc(r.sectionTitle) + ' · ' + esc(r.author) + ' · ' + esc(fmtTime(r.time)) + '</span></div>' +
    '<div class="diff-view" data-diff-for="' + esc(r.id) + '">اضغط «مقارنة» لعرض الفرق بين النسختين.</div>',
    '<button class="mini-btn" type="button" data-review-act="rev-diff" data-id="' + esc(r.id) + '">مقارنة</button>' +
    '<button class="mini-btn" type="button" data-review-act="rev-accept" data-id="' + esc(r.id) + '">قبول</button>' +
    '<button class="mini-btn" type="button" data-review-act="rev-reject" data-id="' + esc(r.id) + '">رفض</button>'
  )).join('') : '<div class="review-empty">لا توجد تغييرات مسجّلة — فعّل «تتبّع» ثم عدّل نصًا.</div>';
}
function openReviewDialog(tab) {
  if (!activeDoc() || !reviewDialog) { toast('افتح مستندًا أولًا.', 'error'); return; }
  renderReview(tab || 'comments');
  if (typeof reviewDialog.showModal === 'function') reviewDialog.showModal();
  else reviewDialog.setAttribute('open', '');
}
function resolveRevision(id, accept) {
  const doc = activeDoc();
  if (!doc || !Array.isArray(doc.revisions)) return;
  const idx = doc.revisions.findIndex(r => r.id === id);
  if (idx < 0) return;
  const rev = doc.revisions[idx];
  const section = doc.sections.find(s => s.id === rev.sectionId);
  if (section) section.body = accept ? rev.after : rev.before;
  doc.revisions.splice(idx, 1);
  persist();
  renderEditor(true);
  renderReview('revisions');
  toast(accept ? 'قُبل التعديل.' : 'رُفض التعديل وعاد القسم إلى نسخته السابقة.');
}
function handleReview(kind) {
  if (kind === 'comment') { openCommentDialog(); return; }
  if (kind === 'track') { toggleTracking(); return; }
  if (kind === 'panel') { openReviewDialog('comments'); return; }
}

const commentAddBtn = $('#commentAddBtn');
if (commentAddBtn) commentAddBtn.addEventListener('click', addComment);
if (reviewDialog) {
  reviewDialog.addEventListener('click', event => {
    const tab = event.target.closest('[data-review-tab]');
    if (tab) { renderReview(tab.dataset.reviewTab); return; }
    const act = event.target.closest('[data-review-act]');
    if (!act) return;
    const doc = activeDoc();
    if (!doc) return;
    const id = act.dataset.id;
    if (act.dataset.reviewAct === 'comment-resolve') {
      const c = (doc.comments || []).find(x => x.id === id);
      if (c) c.resolved = !c.resolved;
      scheduleSave(); renderReview('comments');
    } else if (act.dataset.reviewAct === 'comment-delete') {
      doc.comments = (doc.comments || []).filter(x => x.id !== id);
      $$( '.comment-anchor[data-comment-id="' + id + '"]', docCanvas).forEach(el => el.replaceWith(...el.childNodes));
      const body = currentBody(); if (body) syncBodyFromDom(body);
      scheduleSave(); renderReview('comments');
    } else if (act.dataset.reviewAct === 'comment-jump') {
      const el = $('.comment-anchor[data-comment-id="' + id + '"]', docCanvas);
      refHighlight(el);
    } else if (act.dataset.reviewAct === 'rev-diff') {
      const r = (doc.revisions || []).find(x => x.id === id);
      const box = $('[data-diff-for="' + id + '"]', reviewDialog);
      if (r && box) box.innerHTML = wordDiffHtml(r.before, r.after);
    } else if (act.dataset.reviewAct === 'rev-accept') {
      resolveRevision(id, true);
    } else if (act.dataset.reviewAct === 'rev-reject') {
      resolveRevision(id, false);
    }
  });
}

/* ---------- الدفعة ٣٩: التدقيق والتصحيح التلقائي ---------- */
const spellDialog = $('#spellDialog');
const spellIgnored = new Set();
let autocorrectOn = false;

function spellIssues() {
  const doc = activeDoc();
  if (!doc) return [];
  const seen = new Set();
  const issues = [];
  doc.sections.forEach(section => {
    htmlToWords(section.body).forEach(word => {
      if (!/^[\u0600-\u06FF]+$/.test(word) || word.length < 3) return;
      if (isKnownArabic(word) || spellIgnored.has(normAr(word))) return;
      const key = normAr(word);
      if (seen.has(key)) return;
      seen.add(key);
      issues.push({ word, suggestions: spellSuggestions(word) });
    });
  });
  return issues.slice(0, 120);
}
function runSpellCheck() {
  const box = $('#spellList');
  if (!box) return;
  if (!activeDoc()) { box.innerHTML = '<div class="review-empty">افتح مستندًا أولًا.</div>'; return; }
  const issues = spellIssues();
  if (!issues.length) { box.innerHTML = '<div class="review-empty">لا توجد أخطاء إملائية واضحة.</div>'; return; }
  box.innerHTML = issues.map((it, i) =>
    '<div class="spell-row"><div><span class="spell-word">' + esc(it.word) + '</span> — كلمة غير معروفة</div>' +
    '<div>' + (it.suggestions.length
      ? it.suggestions.map(s => '<button class="spell-sug" type="button" data-spell-fix="' + i + '" data-spell-word="' + esc(it.word) + '" data-spell-to="' + esc(s) + '">' + esc(s) + '</button>').join(' ')
      : '<span class="hint">لا توجد اقتراحات قريبة</span>') + '</div>' +
    '<div><button class="mini-btn" type="button" data-spell-ignore="' + esc(it.word) + '">تجاهل</button> ' +
    '<button class="mini-btn" type="button" data-spell-add="' + esc(it.word) + '">أضف للقاموس</button></div></div>'
  ).join('');
}
function replaceWordEverywhere(from, to) {
  const walker = document.createTreeWalker(docCanvas, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  let node;
  while ((node = walker.nextNode())) {
    if (!node.parentElement || !node.parentElement.closest('.paper-body')) continue;
    if ((node.textContent || '').indexOf(from) >= 0) nodes.push(node);
  }
  let changed = 0;
  nodes.forEach(n => {
    n.textContent = (n.textContent || '').split(from).join(to);
    changed++;
    const body = n.parentElement.closest('.paper-body');
    if (body) syncBodyFromDom(body);
  });
  if (changed) { persist(); toast('استُبدلت ' + toAr(changed) + ' كلمة.'); }
  return changed;
}
function applyAutoCorrect() {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
  const range = sel.getRangeAt(0);
  const node = range.startContainer;
  if (node.nodeType !== 3) return;
  const before = (node.textContent || '').slice(0, range.startOffset);
  const m = /([\u0600-\u06FF]+)$/.exec(before);
  if (!m) return;
  const fix = AUTOCORRECT[normAr(m[1])];
  if (!fix || fix === m[1]) return;
  const r = document.createRange();
  r.setStart(node, range.startOffset - m[1].length);
  r.setEnd(node, range.startOffset);
  r.deleteContents();
  r.insertNode(document.createTextNode(fix));
  const after = document.createRange();
  after.setStart(node, range.startOffset - m[1].length + fix.length);
  after.collapse(true);
  sel.removeAllRanges();
  sel.addRange(after);
  const body = node.parentElement && node.parentElement.closest('.paper-body');
  if (body) syncBodyFromDom(body);
  toast('تصحيح تلقائي: ' + m[1] + ' → ' + fix);
}
function toggleAutoCorrect() {
  autocorrectOn = !autocorrectOn;
  const btn = $('#autoCorrectBtn');
  if (btn) {
    btn.classList.toggle('proof-on', autocorrectOn);
    btn.setAttribute('aria-pressed', String(autocorrectOn));
  }
  toast(autocorrectOn ? 'التصحيح التلقائي مُفعّل.' : 'التصحيح التلقائي متوقف.');
}
function handleProof(kind) {
  if (kind === 'auto') { toggleAutoCorrect(); return; }
  if (kind === 'spell') {
    if (!activeDoc()) { toast('افتح مستندًا أولًا.', 'error'); return; }
    runSpellCheck();
    if (spellDialog && typeof spellDialog.showModal === 'function') spellDialog.showModal();
    else if (spellDialog) spellDialog.setAttribute('open', '');
  }
}

/* تدقيق نحوي مبسّط: أخطاء شائعة بالعربية */
const GRAMMAR_RULES = [
  { bad: 'من اجل', good: 'من أجل' },
  { bad: 'كانو', good: 'كانوا' },
  { bad: 'التي', good: 'التي' },
  { bad: 'في الامتحان', good: 'في الامتحان' },
  { bad: 'هذا الشئ', good: 'هذا الشيء' },
  { bad: 'باستخدام', good: 'باستخدام' },
  { bad: 'علئ', good: 'على' },
  { bad: 'الي', good: 'إلى' },
  { bad: 'الذين', good: 'الذين' },
  { bad: 'الواجب', good: 'الواجب' },
  { bad: 'سوف نري', good: 'سوف نرى' },
  { bad: 'لا يوجد', good: 'لا يوجد' },
  { bad: 'ممكن', good: 'ممكن' },
  { bad: 'للطلاب', good: 'للطلاب' },
  { bad: 'بعدها', good: 'بعدها' },
  { bad: 'النتائج', good: 'النتائج' },
  { bad: 'افضل', good: 'أفضل' },
  { bad: 'اقل', good: 'أقل' },
  { bad: 'اكبر', good: 'أكبر' },
  { bad: 'اصغر', good: 'أصغر' },
  { bad: 'اول', good: 'أول' },
  { bad: 'اخير', good: 'أخير' },
  { bad: 'احسن', good: 'أحسن' },
  { bad: 'اعلى', good: 'أعلى' },
  { bad: 'اسفل', good: 'أسفل' }
];
function runGrammarCheck() {
  const box = $('#spellList');
  if (!box) return;
  const doc = activeDoc();
  if (!doc) { box.innerHTML = '<div class="review-empty">افتح مستندًا أولًا.</div>'; return; }
  const text = doc.sections.map(s => htmlToWords(s.body).join(' ')).join(' ');
  const rows = [];
  GRAMMAR_RULES.forEach(rule => {
    if (rule.bad === rule.good || text.indexOf(rule.bad) < 0) return;
    rows.push('<div class="spell-row grammar-row"><div>صياغة شائعة: <span class="spell-word">' + esc(rule.bad) + '</span></div>' +
      '<div><button class="spell-sug" type="button" data-grammar-fix="' + esc(rule.bad) + '" data-grammar-to="' + esc(rule.good) + '">' + esc(rule.good) + '</button></div></div>');
  });
  box.innerHTML = rows.length ? rows.join('') : '<div class="review-empty">لم تُعثر على أخطاء نحوية شائعة.</div>';
}

const spellRunBtn = $('#spellRunBtn');
if (spellRunBtn) spellRunBtn.addEventListener('click', runSpellCheck);
const spellGrammarBtn = $('#spellGrammarBtn');
if (spellGrammarBtn) spellGrammarBtn.addEventListener('click', runGrammarCheck);
const spellAddBtn = $('#spellAddBtn');
if (spellAddBtn) spellAddBtn.addEventListener('click', () => {
  const input = $('#spellAddInput');
  const w = normAr(input && input.value || '');
  if (!w) { toast('اكتب كلمة صحيحة أولًا.', 'error'); return; }
  state.customDict = normalizeDict((state.customDict || []).concat([w]));
  persist();
  if (input) input.value = '';
  runSpellCheck();
  toast('أُضيفت الكلمة إلى القاموس الشخصي.');
});
if (spellDialog) spellDialog.addEventListener('click', event => {
  const fix = event.target.closest('[data-spell-fix]');
  const ign = event.target.closest('[data-spell-ignore]');
  const add = event.target.closest('[data-spell-add]');
  const grammar = event.target.closest('[data-grammar-fix]');
  if (grammar) {
    replaceWordEverywhere(grammar.dataset.grammarFix, grammar.dataset.grammarTo);
    runGrammarCheck();
  } else if (fix) {
    replaceWordEverywhere(fix.dataset.spellWord, fix.dataset.spellTo);
    runSpellCheck();
  } else if (ign) {
    spellIgnored.add(normAr(ign.dataset.spellIgnore));
    runSpellCheck();
  } else if (add) {
    const w = normAr(add.dataset.spellAdd);
    state.customDict = normalizeDict((state.customDict || []).concat([w]));
    persist();
    runSpellCheck();
    toast('أُضيفت إلى القاموس الشخصي.');
  }
});

/* ---------- الدفعة ٤٠: العرض والأنماط ---------- */
const stylesDialog = $('#stylesDialog');
let rulerVisible = false;

function renderRuler(doc) {
  const ruler = $('#pageRuler');
  if (!ruler || !doc) return;
  const mm = marginsMmOf(doc);
  const width = pageDims(doc).mmw || 210;
  const step = Math.round(width / 10);
  let html = '<span>' + toAr(0) + '</span>';
  for (let i = 1; i < step; i++) html += '<span>' + toAr(i * 10) + '</span>';
  html += '<span>' + toAr(width) + '</span>';
  ruler.innerHTML = html;
  ruler.style.position = 'relative';
  [[mm.l, 'left'], [width - mm.r, 'right']].forEach(pair => {
    const mark = document.createElement('span');
    mark.className = 'ruler-mark';
    mark.style.position = 'absolute';
    mark.style.bottom = '0';
    mark.style[pair[1]] = Math.max(0, Math.min(100, pair[0] / width * 100)) + '%';
    mark.setAttribute('aria-hidden', 'true');
    ruler.appendChild(mark);
  });
}
function applyStyle(style) {
  const blocks = { h2: '<h2>', h3: '<h3>', h4: '<h4>', h5: '<h5>', h6: '<h6>', p: '<p>', blockquote: '<blockquote>' };
  if (blocks[style]) execFormat('formatBlock', blocks[style]);
  else if (/^h[789]$/.test(style)) applyBlockClass('heading-' + style.slice(1), 'heading-');
  else if (style === 'callout') applyBlockClass('callout callout-info', 'callout-');
  else if (style === 'note') applyBlockClass('note note-tip', 'note-');
  const body = currentBody();
  if (body) syncBodyFromDom(body);
  if (stylesDialog) stylesDialog.close();
  toast('تم تطبيق النمط.');
}
function toggleRuler() {
  rulerVisible = !rulerVisible;
  const ruler = $('#pageRuler');
  const btn = $('#rulerBtn');
  if (ruler) {
    ruler.hidden = !rulerVisible;
    if (rulerVisible) renderRuler(activeDoc());
  }
  if (btn) {
    btn.classList.toggle('proof-on', rulerVisible);
    btn.setAttribute('aria-pressed', String(rulerVisible));
  }
}
function toggleNav() {
  const hidden = document.body.classList.toggle('nav-hidden');
  const btn = $('#navBtn');
  if (btn) {
    btn.classList.toggle('proof-on', !hidden);
    btn.setAttribute('aria-pressed', String(!hidden));
  }
  toast(hidden ? 'لوحة التنقل مُخفاة.' : 'لوحة التنقل ظاهرة.');
}
function toggleReading() {
  const on = document.body.classList.toggle('reading-mode');
  const exit = $('#readingExit');
  const btn = $('#readBtn');
  if (exit) exit.hidden = !on;
  if (btn) {
    btn.classList.toggle('proof-on', on);
    btn.setAttribute('aria-pressed', String(on));
  }
  toast(on ? 'وضع القراءة — اضغط Esc للخروج.' : 'تم الخروج من وضع القراءة.');
}
function handleView(kind) {
  if (kind === 'styles') {
    if (!activeDoc()) { toast('افتح مستندًا أولًا.', 'error'); return; }
    if (stylesDialog && typeof stylesDialog.showModal === 'function') stylesDialog.showModal();
    else if (stylesDialog) stylesDialog.setAttribute('open', '');
    return;
  }
  if (kind === 'ruler') { toggleRuler(); return; }
  if (kind === 'nav') { toggleNav(); return; }
  if (kind === 'read') { toggleReading(); return; }
  if (kind === 'grid') { toggleGrid(); return; }
  if (kind === 'lines') { toggleLines(); return; }
}

function toggleGrid() {
  const on = document.body.classList.toggle('grid-on');
  const btn = $('#gridBtn');
  if (btn) { btn.classList.toggle('proof-on', on); btn.setAttribute('aria-pressed', String(on)); }
  toast(on ? 'الشبكة ظاهرة.' : 'الشبكة مخفاة.');
}
function toggleLines() {
  const on = document.body.classList.toggle('lines-on');
  const btn = $('#linesBtn');
  if (btn) { btn.classList.toggle('proof-on', on); btn.setAttribute('aria-pressed', String(on)); }
  toast(on ? 'ترقيم الأسطر مُفعّل.' : 'ترقيم الأسطر متوقف.');
}

const stylesGrid = $('#stylesGrid');
if (stylesGrid) stylesGrid.addEventListener('click', event => {
  const card = event.target.closest('[data-style]');
  if (card) applyStyle(card.dataset.style);
});
const readingExit = $('#readingExit');
if (readingExit) readingExit.addEventListener('click', toggleReading);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.body.classList.contains('reading-mode')) {
    toggleReading();
    event.preventDefault();
  }
});

/* ---------- لوحات الشريط الجانبي المنفصلة (نمط Adobe) ---------- */
(function initSidePanels() {
  const sb = $('#editorSidebar');
  if (!sb || sb.dataset.panels === 'on') return;
  const defs = [
    ['contents', 'محتويات'], ['page', 'صفحة'], ['appearance', 'مظهر'],
    ['cover', 'غلاف'], ['assets', 'أصول']
  ];
  const tabs = document.createElement('div');
  tabs.className = 'side-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'لوحات المستند');
  tabs.innerHTML = defs.map(([key, label]) =>
    '<button class="side-tab" type="button" role="tab" data-side-tab="' + key + '" aria-selected="false">' + label + '</button>'
  ).join('');
  sb.prepend(tabs);

  const panels = {};
  defs.forEach(([key]) => {
    const panel = document.createElement('div');
    panel.className = 'side-panel';
    panel.dataset.sidePanel = key;
    sb.appendChild(panel);
    panels[key] = panel;
  });

  const pageIds = new Set(['marginSelect','marginsGrid','margT','margR','margB','margL','pageSizeSelect','orientationSelect','columnsSelect','firstHeadInput','pageBorderSelect','pageColorInput','margDeleteBtn']);
  const coverIds = new Set(['openCoverDesignBtn','brandSwitch','coverSwitch','backSwitch','pageNumSwitch','tocSwitch','docTypeBadge']);
  const assetIds = new Set(['customColorsList','customFontsList','customFontName','customFontUrl','addCustomFontBtn','uploadFontBtn','customFontFile']);

  const blocks = $$('.sidebar-block', sb);
  if (blocks[0]) panels.contents.appendChild(blocks[0]);
  blocks.slice(1).forEach(block => {
    Array.from(block.children).forEach(child => {
      const ids = Array.from(child.querySelectorAll('[id]')).map(e => e.id);
      if (child.id) ids.push(child.id);
      let key = 'appearance';
      if (ids.some(id => pageIds.has(id))) key = 'page';
      else if (ids.some(id => coverIds.has(id))) key = 'cover';
      else if (ids.some(id => assetIds.has(id))) key = 'assets';
      panels[key].appendChild(child);
    });
    block.remove();
  });

  const activate = key => {
    defs.forEach(([k]) => {
      panels[k].classList.toggle('active', k === key);
      const tab = $('[data-side-tab="' + k + '"]', tabs);
      if (tab) tab.setAttribute('aria-selected', String(k === key));
    });
  };
  tabs.addEventListener('click', event => {
    const tab = event.target.closest('[data-side-tab]');
    if (tab) activate(tab.dataset.sideTab);
  });
  activate('contents');
  sb.dataset.panels = 'on';
})();

/* أدوات المستند التي كانت بلا زر مباشر */
function handleTool(kind) {
  const doc = activeDoc();
  if (!doc) { toast('افتح مستندًا أولًا.', 'error'); return; }
  if (kind === 'save') { saveNow(); toast('تم حفظ المستند.'); return; }
  if (kind === 'find') { openFind(); return; }
  if (kind === 'preview') { openPreview(); return; }
  if (kind === 'print') { printDoc(); return; }
  if (kind === 'break' || kind === 'renumber') {
    const body = currentBody();
    const section = body && doc.sections.find(x => x.id === body.dataset.sec);
    if (kind === 'break') {
      if (!section) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
      section.breakBefore = !section.breakBefore;
      renderEditor(true);
      scheduleSave();
      toast(section.breakBefore ? 'سيبدأ القسم في صفحة جديدة.' : 'أُلغي فصل الصفحة.');
      return;
    }
    const targets = section ? [section] : doc.sections;
    targets.forEach(s => { s.body = renumberQuestionsHtml(s.body); });
    if (body) syncBodyFromDom(body);
    scheduleSave();
    toast('تمت إعادة ترقيم الأسئلة.');
  }
}


/* ---------- مجاميع الأدوات المنفصلة ---------- */
(function groupToolbarTools() {
  const bar = $('#editorToolbar');
  if (!bar || bar.dataset.grouped === 'on') return;
  const defs = [
    ['file', 'أدوات', 'i-check'],
    ['edit', 'تحرير', 'i-pen'],
    ['format', 'تنسيق', 'i-font-size'],
    ['insert', 'إدراج', 'i-plus'],
    ['review', 'مراجعة', 'i-proof'],
    ['view', 'عرض', 'i-eye']
  ];
  const classify = el => {
    if (el.dataset.tool) return 'file';
    if (el.id === 'formatPainterBtn' || el.id === 'caseSelect' ||
        (el.dataset.cmd && ['undo', 'redo'].indexOf(el.dataset.cmd) >= 0)) return 'edit';
    if (el.dataset.insert) return 'insert';
    if (el.dataset.review || el.dataset.proof) return 'review';
    if (el.dataset.view) return 'view';
    return 'format';
  };
  const items = Array.from(bar.querySelectorAll('.tb-row button, .tb-row select'));
  const oldMore = $('#railMoreBtn', bar);
  if (oldMore) items.splice(items.indexOf(oldMore) >= 0 ? items.indexOf(oldMore) : items.length, 1);

  const wrap = $('.toolbar-wrap');
  if (wrap) {
    Array.from(bar.children).forEach(ch => {
      if (!ch.classList.contains('tb-row')) wrap.appendChild(ch);
    });
  }
  bar.innerHTML = '';
  defs.forEach(([key, label, icon]) => {
    const g = document.createElement('div');
    g.className = 'tool-group';
    g.dataset.toolGroup = key;
    g.innerHTML = '<button class="tool-group-trigger" type="button" data-group-trigger="' + key + '" aria-expanded="false" title="' + label + '">' +
      '<svg aria-hidden="true"><use href="#' + icon + '"/></svg><span class="tg-label">' + label + '</span></button>' +
      '<div class="tool-flyout" data-group-flyout="' + key + '" role="group" aria-label="' + label + '"></div>';
    bar.appendChild(g);
  });
  items.forEach(el => {
    const fly = $('[data-group-flyout="' + classify(el) + '"]', bar);
    if (!fly) return;
    el.classList.add('fly-item');
    if (el.tagName === 'BUTTON') el.setAttribute('title', el.getAttribute('title') || el.getAttribute('aria-label') || 'أداة');
    fly.appendChild(el);
  });
  bar.querySelectorAll('.tool-flyout').forEach(fly => {
    const box = document.createElement('div');
    box.className = 'fly-items';
    Array.from(fly.querySelectorAll(':scope > .fly-item')).forEach(item => box.appendChild(item));
    fly.appendChild(box);
  });
  bar.addEventListener('click', event => {
    const trigger = event.target.closest('[data-group-trigger]');
    if (!trigger) return;
    const group = trigger.closest('.tool-group');
    const open = !group.classList.contains('open');
    $$('.tool-group.open', bar).forEach(g => {
      if (g.classList.contains('pinned')) return;
      g.classList.remove('open');
      const t = $('[data-group-trigger]', g);
      if (t) t.setAttribute('aria-expanded', 'false');
    });
    group.classList.toggle('open', open);
    trigger.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', event => {
    if (!event.target || typeof event.target.closest !== 'function') return;
    if (event.target.closest('#editorToolbar')) return;
    $$('.tool-group.open', bar).forEach(g => {
      if (g.classList.contains('pinned')) return;
      g.classList.remove('open');
      const t = $('[data-group-trigger]', g);
      if (t) t.setAttribute('aria-expanded', 'false');
    });
  });
  const flyKey = 'midad.flyouts.v1';
  const loadFlyState = () => {
    try { return JSON.parse(localStorage.getItem(flyKey) || '{}'); } catch (err) { return {}; }
  };
  const saveFlyState = st => {
    try { localStorage.setItem(flyKey, JSON.stringify(st)); } catch (err) { /* تجاهل */ }
  };
  const flyState = loadFlyState();
  const persistFly = (key, patch) => {
    flyState[key] = Object.assign({}, flyState[key], patch);
    saveFlyState(flyState);
  };

  const refreshDockTabs = () => {
    const docked = $$('.tool-group.docked', bar);
    let tabs = $('.dock-tabs', dockPanel);
    if (!tabs) {
      tabs = document.createElement('div');
      tabs.className = 'dock-tabs';
      tabs.setAttribute('role', 'tablist');
      dockPanel.prepend(tabs);
      tabs.addEventListener('click', event => {
        const tab = event.target.closest('[data-dock-tab]');
        if (!tab) return;
        $$('.tool-group.docked', bar).forEach(g => {
          const fly = $('.tool-flyout', g) || $('[data-group-flyout="' + g.dataset.toolGroup + '"]', dockPanel);
          if (fly) fly.classList.toggle('active', g.dataset.toolGroup === tab.dataset.dockTab);
        });
        $$('.dock-tab', tabs).forEach(t => t.setAttribute('aria-selected', String(t === tab)));
      });
    }
    tabs.innerHTML = docked.map(g => {
      const label = (g.querySelector('.tg-label') || {}).textContent || g.dataset.toolGroup;
      return '<button class="dock-tab" type="button" role="tab" data-dock-tab="' + g.dataset.toolGroup + '" aria-selected="false">' + label + '</button>';
    }).join('');
    docked.forEach((g, i) => {
      const fly = $('[data-group-flyout="' + g.dataset.toolGroup + '"]', dockPanel);
      if (fly) fly.classList.toggle('active', i === 0);
    });
    const first = $('.dock-tab', tabs);
    if (first) first.setAttribute('aria-selected', 'true');
  };

  const dockPanel = document.createElement('aside');
  dockPanel.className = 'docked-tools';
  dockPanel.id = 'dockedTools';
  dockPanel.setAttribute('aria-label', 'لوحة الأدوات المدمجة');
  const main = $('.editor-main');
  if (main) main.appendChild(dockPanel);

  const updateDockWidth = () => {
    if (main) main.classList.toggle('has-vertical-dock', !!$('.tool-flyout.vertical', dockPanel));
  };

  bar.querySelectorAll('.tool-flyout').forEach(fly => {
    const group = fly.closest('.tool-group');
    const key = group.dataset.toolGroup;
    const trigger = $('[data-group-trigger]', group);
    const saved = flyState[key] || {};
    const label = (group.querySelector('.tg-label') || {}).textContent || 'أدوات';

    const head = document.createElement('div');
    head.className = 'fly-head';
    head.innerHTML = '<span class="fly-title">⋮⋮ ' + label + '</span>' +
      '<button class="fly-toggle" type="button" data-fly-layout title="تبديل عرض الأدوات" aria-label="تبديل عرض الأدوات"><svg aria-hidden="true"><use href="#i-layout"/></svg></button>' +
      '<button class="fly-toggle" type="button" data-fly-pin title="تثبيت اللوحة" aria-label="تثبيت اللوحة" aria-pressed="false"><svg aria-hidden="true"><use href="#i-pin"/></svg></button>' +
      '<button class="fly-toggle" type="button" data-fly-dock title="دمج مع شريط الأدوات" aria-label="دمج مع شريط الأدوات" aria-pressed="false"><svg aria-hidden="true"><use href="#i-combine"/></svg></button>';
    fly.prepend(head);

    const layoutBtn = $('[data-fly-layout]', head);
    const pinBtn = $('[data-fly-pin]', head);
    const applyLayout = vertical => {
      fly.classList.toggle('vertical', !!vertical);
      if (layoutBtn) {
        layoutBtn.setAttribute('aria-label', vertical ? 'عرض أفقي' : 'عرض عمودي');
        layoutBtn.title = vertical ? 'عرض أفقي' : 'عرض عمودي';
      }
      updateDockWidth();
    };
    applyLayout(saved.vertical);
    if (layoutBtn) layoutBtn.addEventListener('click', event => {
      event.stopPropagation();
      const vertical = !fly.classList.contains('vertical');
      applyLayout(vertical);
      persistFly(key, { vertical });
    });
    const applyPin = pinned => {
      group.classList.toggle('pinned', !!pinned);
      if (pinBtn) pinBtn.setAttribute('aria-pressed', String(!!pinned));
      if (pinned) {
        group.classList.add('open');
        if (trigger) trigger.setAttribute('aria-expanded', 'true');
      }
    };
    applyPin(saved.pinned);
    if (pinBtn) pinBtn.addEventListener('click', event => {
      event.stopPropagation();
      const pinned = !group.classList.contains('pinned');
      applyPin(pinned);
      persistFly(key, { pinned });
    });
    const dockBtn = $('[data-fly-dock]', head);
    const applyDock = docked => {
      group.classList.toggle('docked', !!docked);
      if (dockBtn) dockBtn.setAttribute('aria-pressed', String(!!docked));
      if (docked) {
        dockPanel.appendChild(fly);
        fly.style.transform = '';
        persistFly(key, { dx: 0, dy: 0 });
        if (trigger) trigger.setAttribute('aria-expanded', 'true');
      } else {
        group.appendChild(fly);
        if (trigger) trigger.setAttribute('aria-expanded', 'false');
      }
      const anyDocked = !!$('.tool-group.docked', bar);
      if (main) main.classList.toggle('toolbar-dock', anyDocked);
      refreshDockTabs();
      updateDockWidth();
    };
    applyDock(saved.docked);
    if (dockBtn) dockBtn.addEventListener('click', event => {
      event.stopPropagation();
      const docked = !group.classList.contains('docked');
      applyDock(docked);
      persistFly(key, { docked });
    });

    let sx = 0, sy = 0, dx = Number(saved.dx) || 0, dy = Number(saved.dy) || 0;
    if (dx || dy) fly.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    head.addEventListener('pointerdown', event => {
      if (group.classList.contains('docked')) return;
      if (event.target.closest('button')) return;
      sx = event.clientX - dx; sy = event.clientY - dy;
      head.setPointerCapture(event.pointerId);
    });
    head.addEventListener('pointermove', event => {
      if (group.classList.contains('docked')) return;
      if (!head.hasPointerCapture(event.pointerId)) return;
      dx = event.clientX - sx; dy = event.clientY - sy;
      fly.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    });
    head.addEventListener('pointerup', event => {
      try { head.releasePointerCapture(event.pointerId); } catch (err) {}
      if (!group.classList.contains('docked')) persistFly(key, { dx, dy });
    });
  });

  /* عزل عجلة الماوس: تمرير القائمة لا يمرّر صفحة المستند */
  const isolateWheel = el => {
    if (!el) return;
    el.addEventListener('wheel', event => {
      const scrollable = el.scrollHeight > el.clientHeight + 1;
      if (scrollable) {
        const atTop = el.scrollTop <= 0 && event.deltaY < 0;
        const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && event.deltaY > 0;
        if (!atTop && !atBottom) return;
      }
      event.preventDefault();
      event.stopPropagation();
    }, { passive: false });
  };
  [bar, $('#editorSidebar'), $('#tableBar'), $('.side-tabs'), $('#quickBar')].forEach(isolateWheel);
  $$('.tool-flyout', bar).forEach(isolateWheel);
  $$('.tbl-menu-panel').forEach(isolateWheel);

  bar.dataset.grouped = 'on';
})();

/* ---------- لوحة الأوامر وحالات الواجهة ---------- */
const commandDialog = $('#commandDialog');
const commandInput = $('#commandInput');
const commandList = $('#commandList');
let commandMatches = [];
let commandIndex = 0;

function clickIf(selector) {
  const el = $(selector);
  if (!el) return false;
  el.click();
  return true;
}
const COMMANDS = [
  { label: 'مشروع جديد', icon: 'i-plus', hint: 'Ctrl+N', run: () => clickIf('#newDocBtn') },
  { label: 'حفظ الآن', icon: 'i-check', hint: 'Ctrl+S', run: () => { if (activeDoc()) { saveNow(); toast('تم حفظ المستند.'); } } },
  { label: 'طباعة / حفظ PDF', icon: 'i-printer', hint: 'Ctrl+P', run: () => clickIf('[data-view="print"]') || (typeof printDoc === 'function' && printDoc()) },
  { label: 'معاينة المستند', icon: 'i-eye', hint: 'Ctrl+E', run: () => clickIf('[data-view="preview"]') || (typeof openPreview === 'function' && openPreview()) },
  { label: 'تصدير DOCX', icon: 'i-docx', run: () => clickIf('#exportDocxBtn') || (typeof exportDocx === 'function' && exportDocx()) },
  { label: 'تصدير HTML', icon: 'i-book', run: () => clickIf('#exportHtmlBtn') || (typeof exportHtml === 'function' && exportHtml()) },
  { label: 'نسخة احتياطية JSON', icon: 'i-download', run: () => clickIf('#exportJsonBtn') || (typeof exportJson === 'function' && exportJson()) },
  { label: 'استيراد DOCX', icon: 'i-upload', run: () => clickIf('#importDocxBtn') },
  { label: 'استيراد نسخة JSON', icon: 'i-upload', run: () => clickIf('#importJsonBtn') },
  { label: 'بحث واستبدال', icon: 'i-search', hint: 'Ctrl+H', run: () => clickIf('[data-tool="find"]') || (typeof openFind === 'function' && openFind()) },
  { label: 'التدقيق الإملائي', icon: 'i-proof', run: () => clickIf('[data-proof="spell"]') },
  { label: 'لوحة المراجعة', icon: 'i-layers', run: () => clickIf('[data-review="panel"]') },
  { label: 'معرض الأنماط', icon: 'i-grid', run: () => clickIf('[data-view="styles"]') },
  { label: 'إدراج جدول', icon: 'i-table', run: () => clickIf('[data-insert="table"]') },
  { label: 'إدراج صورة', icon: 'i-image', run: () => clickIf('[data-insert="image"]') },
  { label: 'إدراج معادلة', icon: 'i-sigma', run: () => clickIf('[data-insert="equation"]') },
  { label: 'إدراج سؤال وجواب', icon: 'i-help', run: () => clickIf('[data-insert="qa"]') },
  { label: 'حاشية سفلية', icon: 'i-info', run: () => clickIf('[data-insert="footnote"]') },
  { label: 'تراجع', icon: 'i-undo', hint: 'Ctrl+Z', run: () => clickIf('[data-cmd="undo"]') },
  { label: 'إعادة', icon: 'i-redo', hint: 'Ctrl+Y', run: () => clickIf('[data-cmd="redo"]') },
  { label: 'الوضع الليلي', icon: 'i-moon', run: () => clickIf('#nightModeBtn') },
  { label: 'وضع القراءة', icon: 'i-book', run: () => clickIf('[data-view="read"]') },
  { label: 'إظهار المسطرة', icon: 'i-ruler', run: () => clickIf('[data-view="ruler"]') },
  { label: 'إظهار الشبكة', icon: 'i-grid', run: () => clickIf('[data-view="grid"]') },
  { label: 'ترقيم الأسطر', icon: 'i-numstyle', run: () => clickIf('[data-view="lines"]') },
  { label: 'العودة للمكتبة', icon: 'i-chevron-right', run: () => clickIf('#backBtn') }
];
function renderCommands(query) {
  const q = (query || '').trim().toLowerCase();
  commandMatches = COMMANDS.filter(c => !q || c.label.toLowerCase().indexOf(q) >= 0 || (c.hint || '').toLowerCase().indexOf(q) >= 0);
  commandIndex = 0;
  if (!commandMatches.length) {
    commandList.innerHTML = '<div class="ui-state"><svg aria-hidden="true"><use href="#i-search"/></svg><b>لا توجد أوامر مطابقة</b><span>جرّب اسماً آخر مثل «حفظ» أو «جدول».</span></div>';
    return;
  }
  commandList.innerHTML = commandMatches.map((c, i) =>
    '<button class="command-item' + (i === 0 ? ' selected' : '') + '" type="button" role="option" data-command="' + i + '">' +
    '<svg aria-hidden="true"><use href="#' + c.icon + '"/></svg><span>' + esc(c.label) + '</span>' +
    (c.hint ? '<small>' + esc(c.hint) + '</small>' : '') + '</button>'
  ).join('');
}
function moveCommand(delta) {
  if (!commandMatches.length) return;
  commandIndex = (commandIndex + delta + commandMatches.length) % commandMatches.length;
  $$('.command-item', commandList).forEach((el, i) => el.classList.toggle('selected', i === commandIndex));
  const active = $('.command-item.selected', commandList);
  if (active && active.scrollIntoView) active.scrollIntoView({ block: 'nearest' });
}
function runCommand(index) {
  const cmd = commandMatches[index];
  if (!cmd) return;
  if (commandDialog) commandDialog.close();
  cmd.run();
}
/** @module ui يفتح لوحة الأوامر Ctrl+K. */
function openCommandPalette() {
  if (!commandDialog) return;
  renderCommands('');
  if (typeof commandDialog.showModal === 'function') commandDialog.showModal();
  else commandDialog.setAttribute('open', '');
  if (commandInput) { commandInput.value = ''; setTimeout(() => commandInput.focus(), 40); }
}
if (commandInput) commandInput.addEventListener('input', () => renderCommands(commandInput.value));
if (commandList) commandList.addEventListener('click', event => {
  const item = event.target.closest('[data-command]');
  if (item) runCommand(Number(item.dataset.command));
});
document.addEventListener('keydown', event => {
  if (!commandDialog || !commandDialog.open) return;
  if (event.key === 'ArrowDown') { event.preventDefault(); moveCommand(1); }
  else if (event.key === 'ArrowUp') { event.preventDefault(); moveCommand(-1); }
  else if (event.key === 'Enter' && event.target === commandInput) { event.preventDefault(); runCommand(commandIndex); }
});

function handleInsert(kind) {
  if (kind === 'equation') { openEquationDialog(); return; }
  if (kind === 'table') { tableDialog.showModal(); return; }
  if (kind === 'text-table') { textSelectionToTable(); return; }
  if (kind === 'image') { openImageDialog(); return; }
  if (kind === 'shape') { openShapeDialog(); return; }
  if (kind === 'mathdraw') { openMathDrawDialog(); return; }
  if (kind === 'blank-page') { addBlankPage(); return; }
  if (kind === 'note') { openNoteDialog(); return; }
  if (kind === 'problem') { openProblemDialog(); return; }
  if (kind === 'symbol') { openSymbolDialog(); return; }
  if (kind === 'qa') { openQaDialog(); return; }
  if (['footnote','endnote','caption','xref'].indexOf(kind) >= 0) { openReferenceDialog(kind); return; }
  if (kind === 'callout') {
    insertHtml('<div class="note note-info"><div class="note-head"><span class="nk-ico">i</span>ملاحظة</div><p>اكتب ملاحظتك المهمة هنا...</p></div><p><br></p>');
    return;
  }
  if (kind === 'hr') {
    insertHtml('<hr><p><br></p>');
  }
}

editorToolbar.addEventListener('mousedown', event => {
  if (event.target.closest('button')) event.preventDefault();
});

editorToolbar.addEventListener('click', event => {
  const btn = event.target.closest('button');
  if (!btn) return;
  if (btn.dataset.cmd) {
    if (btn.dataset.cmd === 'undo') { if (!tryStructuralUndo()) execFormat('undo'); return; }
    if (btn.dataset.cmd === 'redo') { if (!tryStructuralRedo()) execFormat('redo'); return; }
    if (btn.dataset.cmd === 'removeFormat') clearFormatting();
    else execFormat(btn.dataset.cmd);
  } else if (btn.dataset.block) {
    execFormat('formatBlock', '<' + btn.dataset.block + '>');
  } else if (btn.dataset.align) {
    applyBlockClass('align-' + btn.dataset.align, 'align-');
  } else if (btn.dataset.indent) {
    changeIndent(btn.dataset.indent === 'in' ? 1 : -1);
  } else if (btn.dataset.dir) {
    setBlockDir(btn.dataset.dir);
  } else if (btn.dataset.fsStep) {
    applyFontSizeToSelection(btn.dataset.fsStep);
  } else if (btn.dataset.popover) {
    toggleFormatPopover(btn.dataset.popover, btn);
  } else if (btn.dataset.insert) {
    handleInsert(btn.dataset.insert);
  } else if (btn.dataset.review) {
    handleReview(btn.dataset.review);
  } else if (btn.dataset.proof) {
    handleProof(btn.dataset.proof);
  } else if (btn.dataset.view) {
    handleView(btn.dataset.view);
  } else if (btn.dataset.rail === 'more') {
    const bar = $('#editorToolbar');
    const open = bar && bar.classList.toggle('rail-more-open');
    if (btn) btn.setAttribute('aria-expanded', String(!!open));
  } else if (btn.dataset.tool) {
    handleTool(btn.dataset.tool);
  }
});

/* ---------- لون النص والتظليل ---------- */
const TEXT_COLORS = [
  { key: 'coral', hex: '#c94a20' },
  { key: 'green', hex: '#0f8a5b' },
  { key: 'navy', hex: '#16283d' },
  { key: 'purple', hex: '#5b3fd6' },
  { key: 'amber', hex: '#a86a00' },
  { key: 'rose', hex: '#b02a6d' },
  { key: 'muted', hex: '#5d707c' },
  { key: 'ink', hex: '#22323c' }
];
const HIGHLIGHT_COLORS = [
  { key: 'yellow', hex: '#fff3bf' },
  { key: 'green', hex: '#d3f9e5' },
  { key: 'coral', hex: '#ffe0d6' },
  { key: 'blue', hex: '#dbeafe' },
  { key: 'purple', hex: '#ede9fe' },
  { key: 'gray', hex: '#e8eef1' }
];
let popoverMode = 'text';

function renderFormatPopover(mode) {
  popoverMode = mode;
  if (mode === 'border') {
    formatPopoverTitle.textContent = 'حواف العنصر';
    formatPopoverClear.textContent = 'إزالة الحواف';
    const labels = { none: 'بلا', solid: 'خط', double: 'مزدوج', dashed: 'متقطع', dotted: 'منقّط', rounded: 'دائري', shadow: 'ظل', gradient: 'متدرج', glow: 'توهّج' };
    formatPopoverGrid.innerHTML = BORDER_STYLES.map(key =>
      '<button class="pop-border" type="button" data-border="' + key + '" title="' + labels[key] + '">' + labels[key] + '</button>'
    ).join('');
    return;
  }
  const isText = mode === 'text';
  formatPopoverTitle.textContent = isText ? 'لون النص' : 'تظليل النص';
  formatPopoverClear.textContent = isText ? 'إزالة لون النص' : 'إزالة التظليل';
  const colors = isText ? TEXT_COLORS : HIGHLIGHT_COLORS;
  const doc = activeDoc();
  const custom = (doc && doc.customColors) || [];
  formatPopoverGrid.innerHTML = colors.map(color =>
    '<button class="pop-swatch" type="button" data-color="' + color.key + '" title="' + color.key + '" aria-label="' + color.key + '" style="--sw:' + color.hex + '"></button>'
  ).join('') + custom.map(hex =>
    '<button class="pop-swatch pop-custom" type="button" data-customcolor="' + esc(hex) + '" title="لون مخصص ' + esc(hex) + '" style="--sw:' + esc(hex) + '"></button>'
  ).join('');
}

function borderHost() {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const node = sel.getRangeAt(0).commonAncestorContainer;
  const el = node.nodeType === 1 ? node : node.parentElement;
  return el ? el.closest('figure,table,.shape,.note,.problem-box,.qa-item,.eq,.callout,.doc-table') : null;
}

function applyBorderClass(cls) {
  const host = borderHost();
  const targets = host ? [host] : getTargetBlocks(currentBody());
  if (!targets.length) { toast('حدّد عنصرًا أو نصًا أولًا.', 'error'); return; }
  const bodies = new Set();
  targets.forEach(t => {
    removeClassPrefix(t, 'bd-');
    if (cls) t.classList.add('bd-' + cls);
    const b = t.closest ? t.closest('.paper-body') : null;
    if (b) bodies.add(b);
  });
  bodies.forEach(syncBodyFromDom);
  toast(cls ? 'تم تطبيق الحواف.' : 'أُزيلت الحواف.');
}

function positionFormatPopover(anchor) {
  const rect = anchor.getBoundingClientRect();
  formatPopover.hidden = false;
  const width = formatPopover.offsetWidth || 226;
  const height = formatPopover.offsetHeight || 140;
  let left = rect.left + rect.width / 2 - width / 2;
  left = Math.max(10, Math.min(window.innerWidth - width - 10, left));
  let top = rect.bottom + 8;
  if (top + height > window.innerHeight - 10) top = Math.max(10, rect.top - height - 8);
  formatPopover.style.left = left + 'px';
  formatPopover.style.top = top + 'px';
}

function toggleFormatPopover(mode, anchor) {
  if (!formatPopover.hidden && popoverMode === mode) {
    formatPopover.hidden = true;
    return;
  }
  renderFormatPopover(mode);
  positionFormatPopover(anchor);
  hideQuickBar();
}

function closeFormatPopover() {
  if (formatPopover) formatPopover.hidden = true;
}

formatPopover.addEventListener('mousedown', event => {
  if (event.target.closest('button')) event.preventDefault();
});

formatPopoverGrid.addEventListener('click', event => {
  const border = event.target.closest('[data-border]');
  if (border) { applyBorderClass(border.dataset.border); closeFormatPopover(); return; }
  const custom = event.target.closest('[data-customcolor]');
  if (custom) {
    applyInlineStyle(popoverMode === 'text' ? 'color' : 'background-color', custom.dataset.customcolor);
    closeFormatPopover();
    return;
  }
  const swatch = event.target.closest('[data-color]');
  if (!swatch) return;
  if (popoverMode === 'text') applyInlineClass('tc-' + swatch.dataset.color, 'tc-');
  else applyInlineClass('hl-' + swatch.dataset.color, 'hl-');
  closeFormatPopover();
});



formatPopoverClear.addEventListener('click', () => {
  if (popoverMode === 'border') { applyBorderClass(''); closeFormatPopover(); return; }
  clearClassesForSelection(popoverMode === 'text' ? 'tc-' : 'hl-');
  closeFormatPopover();
});

/* ---------- صناديق الألوان: اختيار أي لون في كل أداة ألوان ---------- */
function rememberPickedColor(hex) {
  const doc = activeDoc();
  if (!doc || !hex) return;
  doc.customColors = doc.customColors || [];
  if (!doc.customColors.includes(hex)) {
    doc.customColors.unshift(hex);
    doc.customColors = doc.customColors.slice(0, 40);
    renderCustomColorsList(doc);
    saveNow();
  }
}

function applyPickedColor(hex, kind) {
  if (!hex) return false;
  const ok = applyInlineStyle(kind === 'highlight' ? 'background-color' : 'color', hex);
  if (ok) rememberPickedColor(hex);
  return ok;
}

/* يلتقط التحديد قبل فتح حوار نظام الألوان ويعيده عند التطبيق:
   الحوار يُفقد التحديد، وبدون إعادةه لا يُطبَّق اللون إطلاقاً.
   kind: 'text' | 'highlight' أو دالة تُرجع أحدهما حسب وضع النافذة. */
function bindColorPicker(el, kind, onDone) {
  if (!el) return;
  const kindOf = typeof kind === 'function' ? kind : () => kind;
  let saved = null;
  let savedBody = null;
  let pending = null;
  const capture = () => {
    pending = null;
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const body = bodyFromNode(range.commonAncestorContainer);
    if (body && docCanvas.contains(body)) {
      saved = range.cloneRange();
      savedBody = body;
    }
  };
  const restore = () => {
    if (!saved || !savedBody || !docCanvas.contains(savedBody)) return;
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(saved);
    lastRange = saved.cloneRange();
    lastBody = savedBody;
  };
  const apply = () => {
    if (pending === el.value) return;
    pending = el.value;
    if (saved) restore();
    const ok = applyPickedColor(el.value, kindOf());
    capture();
    if (ok && onDone) onDone();
  };
  el.addEventListener('pointerdown', capture);
  el.addEventListener('mousedown', capture);
  el.addEventListener('input', apply);
  el.addEventListener('change', apply);
}

/* نافذة لون النص/التظليل — لا نُغلقها بعد اختيار اللون حتى يتيح اختيار ألوان متعددة */
bindColorPicker($('#popColorInput'), () => (popoverMode === 'highlight' ? 'highlight' : 'text'));
/* شريط التنسيق العائم + الشريط السريع */
bindColorPicker($('#fbTextColor'), 'text');
bindColorPicker($('#fbHlColor'), 'highlight');
bindColorPicker($('#qbTextColor'), 'text');
bindColorPicker($('#qbHlColor'), 'highlight');

/* ---------- حفظ تحديد النص ----------
   النقر على أي عنصر واجهة لا يُسقط التحديد — ما عدا صفحة الكتابة والمدخلات
   (المدخلات تحتاج تركيزاً عادياً، وحوار نظام اللون لا يعمل مع preventDefault).
   عناصر قابلة للتمرير مستثناة حتى لا يتعطّل سحب شريط التمرير. */
document.addEventListener('mousedown', event => {
  const target = event.target;
  if (!target || typeof target.closest !== 'function') return;
  if (target.closest('.paper, .paper-body, [contenteditable="true"]')) return;
  if (target.closest('input, textarea, select')) return;
  if (target.scrollHeight > target.clientHeight + 4 || target.scrollWidth > target.clientWidth + 4) return;
  event.preventDefault();
}, true);

/* لون مخصص لترويسة الجدول */
const tableColorCustom = $('#tableColorCustom');
if (tableColorCustom) {
  tableColorCustom.addEventListener('change', () => {
    const hex = normalizeHexColor(tableColorCustom.value);
    if (!hex) return;
    if (!tableColor.querySelector('option[value="custom"]')) {
      const opt = document.createElement('option');
      opt.value = 'custom';
      opt.textContent = 'مخصص';
      tableColor.appendChild(opt);
    }
    tableColor.value = 'custom';
    tableColor.dataset.customHex = hex;
  });
}

/* لون مخصص للشكل */
const shapeColorCustom = $('#shapeColorCustom');
if (shapeColorCustom) {
  shapeColorCustom.addEventListener('change', () => {
    const hex = normalizeHexColor(shapeColorCustom.value);
    if (!hex) return;
    if (!shapeColor.querySelector('option[value="custom"]')) {
      const opt = document.createElement('option');
      opt.value = 'custom';
      opt.textContent = 'مخصص';
      shapeColor.appendChild(opt);
    }
    shapeColor.value = 'custom';
    shapeColor.dataset.customHex = hex;
  });
}

/* ---------- شريط الوصول السريع المصغر (مثبت أسفل الشاشة) ---------- */
let quickBarTimer = null;

function hideQuickBar() {
  if (quickBar) quickBar.classList.remove('show');
}

function updateQuickBar() {
  if (!quickBar) return;
  if (document.body.dataset.view !== 'editor' || !activeDoc()) { hideQuickBar(); return; }
  if (formatPopover && !formatPopover.hidden) { hideQuickBar(); return; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) { hideQuickBar(); return; }
  const range = sel.getRangeAt(0);
  const host = range.commonAncestorContainer.nodeType === 1
    ? range.commonAncestorContainer
    : range.commonAncestorContainer.parentElement;
  if (host && host.closest && host.closest('.move-handle,.rz-corner,.layer-overlay,.sheet-tools')) { hideQuickBar(); return; }
  const body = bodyFromNode(range.commonAncestorContainer);
  if (!body || !docCanvas.contains(body)) { hideQuickBar(); return; }
  quickBar.classList.add('show');
}

document.addEventListener('selectionchange', () => {
  if (!quickBar) return;
  clearTimeout(quickBarTimer);
  quickBarTimer = setTimeout(updateQuickBar, 120);
});

if (quickBar) {
  quickBar.addEventListener('mousedown', event => {
    if (event.target.closest('button')) event.preventDefault();
  });
  quickBar.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn) return;
    if (btn.dataset.tc) {
      applyInlineClass(btn.dataset.tc, 'tc-');
      requestAnimationFrame(updateQuickBar);
      return;
    }
    if (btn.dataset.hl) {
      applyInlineClass(btn.dataset.hl, 'hl-');
      requestAnimationFrame(updateQuickBar);
      return;
    }
    if (btn.dataset.fsStep) {
      applyFontSizeToSelection(btn.dataset.fsStep);
      requestAnimationFrame(updateQuickBar);
      return;
    }
    if (btn.dataset.cmd) {
      execFormat(btn.dataset.cmd);
      if (btn.dataset.cmd === 'removeFormat') {
        clearClassesForSelection('tc-');
        clearClassesForSelection('hl-');
      }
      requestAnimationFrame(updateQuickBar);
    }
  });
}

fontFamilySelect.addEventListener('change', () => {
  const value = fontFamilySelect.value;
  if (!value) return;
  if (value === 'reset') clearClassesForSelection('font-');
  else applyInlineClass(value, 'font-');
  fontFamilySelect.value = '';
});

document.addEventListener('click', event => {
  if (formatPopover.hidden) return;
  if (!event.target || typeof event.target.closest !== 'function') return;
  if (event.target.closest('#formatPopover')) return;
  if (event.target.closest('[data-popover]')) return;
  closeFormatPopover();
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && formatPopover && !formatPopover.hidden) closeFormatPopover();
});

window.addEventListener('resize', closeFormatPopover);

fontSizeSelect.addEventListener('change', () => {
  const value = fontSizeSelect.value;
  if (!value) return;
  if (value === 'reset') clearFontSizeInSelection();
  else applyFontSizeToSelection(value);
  fontSizeSelect.value = '';
});

lineHeightSelect.addEventListener('change', () => {
  const value = lineHeightSelect.value;
  if (!value) return;
  applyBlockClass(value === 'reset' ? '' : 'lh-' + value, 'lh-');
  lineHeightSelect.value = value === 'reset' ? '' : value;
});

letterSpacingSelect.addEventListener('change', () => {
  const value = letterSpacingSelect.value;
  if (!value) return;
  letterSpacingSelect.value = '';
  if (value === 'reset') { clearClassesForSelection('ls-'); return; }
  if (value === 'custom') { openCharSpacingDialog(); return; }
  applyInlineClass('ls-' + value, 'ls-');
});

paraSpaceSelect.addEventListener('change', () => {
  const value = paraSpaceSelect.value;
  if (!value) return;
  if (value === 'custom') { paraSpaceSelect.value = ''; openParaSpacingDialog(); return; }
  if (value === 'keepnext' || value === 'keeplines') {
    toggleBlockClass(value === 'keepnext' ? 'keep-next' : 'keep-lines');
    paraSpaceSelect.value = '';
    return;
  }
  applyBlockClass(value === 'reset' ? '' : 'ps-' + value, 'ps-');
  paraSpaceSelect.value = value === 'reset' ? '' : value;
});

/* ---------- تباعد مخصص وحافظ مع التالي (الدفعة ٣٢) ---------- */
let spacingRange = null;

function rememberSpacingRange() {
  const sel = window.getSelection();
  spacingRange = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
}

function restoreSpacingRange() {
  if (!spacingRange || !spacingRange.startContainer || !spacingRange.startContainer.isConnected) return false;
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(spacingRange);
  return true;
}

function applyInlineStyle(prop, value) {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return false; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  let range = sel.getRangeAt(0);
  if (range.collapsed && !selectWordAtCaret(body)) {
    toast('حدّد نصًا أولًا.', 'error');
    return false;
  }
  range = sel.getRangeAt(0);
  const span = document.createElement('span');
  span.className = 'pf-inline';
  span.style.setProperty(prop, value);
  try {
    const contents = range.extractContents();
    /* أزل نفس الخاصية من داخل التحديد — وإلا بقي اللون الأول سائداً داخل المتداخل */
    stripInlineProp(contents, prop);
    flattenEmptyInline(contents);
    span.appendChild(contents);
    range.insertNode(span);
  } catch (err) {
    return false;
  }
  const next = document.createRange();
  next.selectNodeContents(span);
  sel.removeAllRanges();
  sel.addRange(next);
  lastRange = next.cloneRange();
  syncBodyFromDom(body);
  updateToolbarState();
  return true;
}

function toggleBlockClass(cls) {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  const blocks = getTargetBlocks(body);
  if (!blocks.length) return;
  blocks.forEach(el => el.classList.toggle(cls));
  syncBodyFromDom(body);
  updateToolbarState();
}

function openCharSpacingDialog() {
  const dialog = $('#charSpacingDialog');
  if (!dialog) return;
  rememberSpacingRange();
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  const input = $('#charSpacingValue');
  if (input) setTimeout(() => { input.focus(); input.select(); }, 60);
}

(function wireCharSpacingDialog() {
  const dialog = $('#charSpacingDialog');
  const apply = $('#charSpacingApplyBtn');
  if (!dialog || !apply) return;
  apply.addEventListener('click', () => {
    restoreSpacingRange();
    const input = $('#charSpacingValue');
    const raw = input ? parseFloat(input.value) : NaN;
    if (!isFinite(raw)) { toast('أدخل قيمة رقمية للتباعد.', 'error'); return; }
    const value = Math.max(-3, Math.min(12, raw));
    if (applyInlineStyle('letter-spacing', value + 'pt')) {
      dialog.close();
      toast('طُبّق تباعد الأحرف ' + toAr(value) + 'pt.');
    }
  });
})();

function openParaSpacingDialog() {
  const dialog = $('#paraSpacingDialog');
  if (!dialog) return;
  rememberSpacingRange();
  const body = currentBody();
  const sel = window.getSelection();
  let block = null;
  if (body && sel && sel.rangeCount) block = blockFromNode(sel.getRangeAt(0).startContainer, body);
  const cs = block ? getComputedStyle(block) : null;
  const pxToPt = px => Math.round((parseFloat(px) || 0) * 72 / 96 * 10) / 10;
  const before = $('#paraBeforeInput');
  const after = $('#paraAfterInput');
  if (before) before.value = cs ? String(pxToPt(cs.marginTop)) : '10';
  if (after) after.value = cs ? String(pxToPt(cs.marginBottom)) : '10';
  const keepNext = $('#keepNextBox');
  const keepLines = $('#keepLinesBox');
  if (keepNext) keepNext.checked = !!(block && block.classList.contains('keep-next'));
  if (keepLines) keepLines.checked = !!(block && block.classList.contains('keep-lines'));
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

(function wireParaSpacingDialog() {
  const dialog = $('#paraSpacingDialog');
  const apply = $('#paraSpacingApplyBtn');
  if (!dialog || !apply) return;
  apply.addEventListener('click', () => {
    restoreSpacingRange();
    const body = ensureBodySelection();
    if (!body) return;
    const blocks = getTargetBlocks(body);
    if (!blocks.length) { toast('ضع المؤشر داخل فقرة أولًا.', 'error'); return; }
    const before = Math.max(0, Math.min(72, parseFloat($('#paraBeforeInput').value) || 0));
    const after = Math.max(0, Math.min(72, parseFloat($('#paraAfterInput').value) || 0));
    const keepNext = $('#keepNextBox') ? $('#keepNextBox').checked : false;
    const keepLines = $('#keepLinesBox') ? $('#keepLinesBox').checked : false;
    blocks.forEach(el => {
      el.style.marginTop = before + 'pt';
      el.style.marginBottom = after + 'pt';
      removeClassPrefix(el, 'ps-');
      el.classList.toggle('keep-next', keepNext);
      el.classList.toggle('keep-lines', keepLines);
    });
    syncBodyFromDom(body);
    updateToolbarState();
    dialog.close();
    toast('طُبّق تباعد الفقرة.');
  });
})();

/* Shift+F3 يدور بين حالات الأحرف كما في Word */
let caseCycleIndex = -1;
document.addEventListener('keydown', event => {
  if (event.key !== 'F3' || !event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
  if (document.body.dataset.view !== 'editor') return;
  if (event.target && event.target.closest && event.target.closest('input,textarea,select,[contenteditable="false"]')) return;
  event.preventDefault();
  caseCycleIndex = (caseCycleIndex + 1) % 4;
  changeCaseSelection(['sentence', 'lower', 'upper', 'capitalize'][caseCycleIndex]);
});

/* ---------- ناسخ التنسيق ---------- */
const formatPainterBtn = $('#formatPainterBtn');
let painterClip = null;
let painterArmed = false;
let painterSticky = false;

function painterUI() {
  if (!formatPainterBtn) return;
  formatPainterBtn.classList.toggle('is-active', painterArmed);
  formatPainterBtn.classList.toggle('is-sticky', painterArmed && painterSticky);
  formatPainterBtn.setAttribute('aria-pressed', painterArmed ? 'true' : 'false');
  formatPainterBtn.title = painterSticky
    ? 'ناسخ التنسيق مستمر — اضغط Esc للإنهاء'
    : 'ناسخ التنسيق — نقرة للصق مرة، نقرتان للاستمرار (Esc للإنهاء)';
}

function disarmPainter() {
  painterArmed = false;
  painterSticky = false;
  painterUI();
}

function captureSelectionFormat() {
  const body = currentBody();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return null; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const range = sel.getRangeAt(0);
  if (!body.contains(range.commonAncestorContainer)) {
    toast('ضع المؤشر على نص منسّق أولًا.', 'error');
    return null;
  }
  let node = range.startContainer;
  if (node.nodeType === 3) node = node.parentElement;
  if (!node || node.nodeType !== 1) return null;
  const cs = getComputedStyle(node);
  const weight = parseInt(cs.fontWeight, 10) || (cs.fontWeight === 'bold' ? 700 : 400);
  const deco = (cs.textDecorationLine || cs.textDecoration || '').split(/\s+/).filter(t => /^(underline|line-through)$/.test(t));
  const transparent = !cs.backgroundColor || cs.backgroundColor === 'rgba(0, 0, 0, 0)' || cs.backgroundColor === 'transparent';

  /* نوع الخط المطبّق صنفيًا (font-*) — أقرب سلف يحمله */
  let fontClass = '';
  let scan = node;
  while (scan && scan !== body) {
    if (scan.classList) {
      const found = Array.from(scan.classList).find(name => name.indexOf('font-') === 0);
      if (found) { fontClass = found; break; }
    }
    scan = scan.parentElement;
  }

  /* تنسيق الفقرة: محاذاة/بادئة/تباعد أسطر/تباعد فقرة/اتجاه/حافظ مع التالي */
  const block = blockFromNode(node, body);
  const para = {};
  if (block) {
    const pick = prefix => Array.from(block.classList).find(name => name.indexOf(prefix) === 0) || '';
    para.align = pick('align-');
    para.indent = pick('indent-');
    para.lh = pick('lh-');
    para.ps = pick('ps-');
    para.dir = block.getAttribute('dir') || '';
    para.keepNext = block.classList.contains('keep-next');
    para.keepLines = block.classList.contains('keep-lines');
    para.mt = block.style.marginTop || '';
    para.mb = block.style.marginBottom || '';
  }

  return {
    style: {
      'font-weight': weight >= 600 ? 'bold' : 'normal',
      'font-style': cs.fontStyle === 'italic' ? 'italic' : 'normal',
      'text-decoration': deco.length ? Array.from(new Set(deco)).join(' ') : 'none',
      'color': cs.color,
      'background-color': transparent ? '' : cs.backgroundColor,
      'font-size': cs.fontSize,
      'letter-spacing': cs.letterSpacing && cs.letterSpacing !== 'normal' ? cs.letterSpacing : ''
    },
    fontClass,
    para
  };
}

function applyPainterFormat() {
  const clip = painterClip;
  const fmt = clip && clip.style;
  if (!fmt) return false;
  const body = ensureBodySelection();
  if (!body) return false;
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  let range = sel.getRangeAt(0);
  if (range.collapsed && !selectWordAtCaret(body)) {
    toast('حدّد النص الهدف لتطبيق التنسيق.', 'error');
    return false;
  }
  range = sel.getRangeAt(0);
  if (bodyFromNode(range.commonAncestorContainer) !== body) return false;

  /* تنسيق الفقرة أولًا حتى لا يتأثر بلفّ النص في span */
  const blocks = getTargetBlocks(body);
  const para = clip.para || {};
  blocks.forEach(el => {
    [['align-', para.align], ['indent-', para.indent], ['lh-', para.lh], ['ps-', para.ps]].forEach(pair => {
      removeClassPrefix(el, pair[0]);
      if (pair[1]) el.classList.add(pair[1]);
    });
    if (para.dir) el.setAttribute('dir', para.dir);
    else el.removeAttribute('dir');
    el.classList.toggle('keep-next', !!para.keepNext);
    el.classList.toggle('keep-lines', !!para.keepLines);
    if (para.mt) el.style.marginTop = para.mt;
    else el.style.removeProperty('margin-top');
    if (para.mb) el.style.marginBottom = para.mb;
    else el.style.removeProperty('margin-bottom');
    if (!el.getAttribute('style')) el.removeAttribute('style');
  });

  const span = document.createElement('span');
  span.className = 'pf-inline' + (clip.fontClass ? ' ' + clip.fontClass : '');
  const props = Object.keys(fmt).filter(prop => fmt[prop]);
  props.forEach(prop => span.style.setProperty(prop, fmt[prop]));
  try {
    span.appendChild(range.extractContents());
    range.insertNode(span);
  } catch (err) {
    return false;
  }
  props.forEach(prop => {
    Array.from(span.querySelectorAll('[style]')).forEach(child => child.style.removeProperty(prop));
  });
  const next = document.createRange();
  next.selectNodeContents(span);
  sel.removeAllRanges();
  sel.addRange(next);
  lastRange = next.cloneRange();
  syncBodyFromDom(body);
  updateToolbarState();
  return true;
}

if (formatPainterBtn) {
  formatPainterBtn.addEventListener('mousedown', event => event.preventDefault());
  formatPainterBtn.addEventListener('click', () => {
    if (painterArmed) {
      if (painterSticky) { disarmPainter(); toast('أُلغي ناسخ التنسيق.'); return; }
      painterSticky = true;
      painterUI();
      toast('ناسخ التنسيق مستمر — حدّد ما تريد ثم Esc للإنهاء.');
      return;
    }
    const fmt = captureSelectionFormat();
    if (!fmt) return;
    painterClip = fmt;
    painterArmed = true;
    painterSticky = false;
    painterUI();
    toast('نُسخ التنسيق — حدّد النص الهدف.');
  });
}

docCanvas.addEventListener('mouseup', event => {
  if (!painterArmed) return;
  const target = event.target && event.target.nodeType === 3 ? event.target.parentElement : event.target;
  if (!target || !target.closest || !target.closest('.paper')) return;
  setTimeout(() => {
    if (!painterArmed) return;
    if (applyPainterFormat() && !painterSticky) disarmPainter();
  }, 0);
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && painterArmed) {
    disarmPainter();
    toast('أُلغي ناسخ التنسيق.');
  }
});

/* ---------- تغيير حالة الأحرف ---------- */
function changeCaseSelection(mode) {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  if (sel.getRangeAt(0).collapsed && !selectWordAtCaret(body)) {
    toast('حدّد نصًا أولًا.', 'error');
    return;
  }
  const range = sel.getRangeAt(0);
  const text = range.toString();
  if (!/[A-Za-z]/.test(text)) {
    toast('لا توجد حروف لاتينية في التحديد.', 'error');
    return;
  }
  let out = text;
  if (mode === 'lower') out = text.toLocaleLowerCase('en');
  else if (mode === 'upper') out = text.toLocaleUpperCase('en');
  else if (mode === 'capitalize') {
    out = text.toLocaleLowerCase('en').replace(/(^|[\s\-–—(])(\p{L})/gu,
      (m, pre, ch) => pre + ch.toLocaleUpperCase('en'));
  } else if (mode === 'sentence') {
    out = text.toLocaleLowerCase('en').replace(/(^\s*|[.!?؟]\s+)(\p{L})/gu,
      (m, pre, ch) => pre + ch.toLocaleUpperCase('en'));
  } else if (mode === 'toggle') {
    out = Array.from(text).map(ch => {
      const low = ch.toLocaleLowerCase('en');
      return ch === low ? ch.toLocaleUpperCase('en') : low;
    }).join('');
  }
  if (out === text) return;
  const doc = activeDoc();
  if (doc) markUndoState(doc);
  range.deleteContents();
  const textNode = document.createTextNode(out);
  range.insertNode(textNode);
  const next = document.createRange();
  next.selectNodeContents(textNode);
  sel.removeAllRanges();
  sel.addRange(next);
  lastRange = next.cloneRange();
  syncBodyFromDom(body);
  if (doc) commitUndo(doc, 'تغيير حالة الأحرف');
  updateToolbarState();
  toast('غُيّرت حالة الأحرف.');
}

const caseSelectEl = $('#caseSelect');
if (caseSelectEl) {
  caseSelectEl.addEventListener('change', () => {
    const value = caseSelectEl.value;
    if (!value) return;
    changeCaseSelection(value);
    caseSelectEl.value = '';
  });
}

/* ---------- الدفعة ٣٣: "^"الخصائص العربية ---------- */
/*范围 التشكيل العربي: U+064B–U+065F */
const TASHKEEL_RE = /[\u064B-\u065F]/g;

function stripTashkeel(text) {
  return String(text || '').replace(TASHKEEL_RE, '');
}

function isArabicLetter(ch) {
  return /[\u0621-\u064A\u0660-\u0669\u06F0-\u06F9]/.test(ch);
}

/* إزالة التشكيل من التحديد الحالي */
function removeTashkeelSelection() {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  const range = sel.getRangeAt(0);
  const doc = activeDoc();
  if (doc) markUndoState(doc);
  if (range.collapsed) {
    if (!selectWordAtCaret(body)) { toast('حدّد نصًا أولًا.', 'error'); return; }
  }
  const text = range.toString();
  const cleaned = stripTashkeel(text);
  if (cleaned === text) { toast('لا يوجد تشكيل في التحديد.', 'info'); return; }
  range.deleteContents();
  const node = document.createTextNode(cleaned);
  range.insertNode(node);
  const next = document.createRange();
  next.selectNodeContents(node);
  sel.removeAllRanges();
  sel.addRange(next);
  lastRange = next.cloneRange();
  syncBodyFromDom(body);
  if (doc) commitUndo(doc, 'إزالة التشكيل');
  updateToolbarState();
  toast('تَمَّ إزالة التشكيل.');
}

/* تطبيق حركة تشكيل على آخر حرف عربي في كل كلمة من التحديد */
function applyTashkeelToSelection(haraka) {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  const range = sel.getRangeAt(0);
  const doc = activeDoc();
  if (doc) markUndoState(doc);
  if (range.collapsed) {
    if (!selectWordAtCaret(body)) { toast('حدّد نصًا أولًا.', 'error'); return; }
  }
  const text = range.toString();
  const cleaned = stripTashkeel(text);
  let out = '';
  let i = 0;
  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (isArabicLetter(ch)) {
      let j = i + 1;
      while (j < cleaned.length && isArabicLetter(cleaned[j])) j++;
      /* آخر حرف في الكلمة */
      out += cleaned.slice(i, j) + haraka;
      i = j;
    } else {
      out += ch;
      i++;
    }
  }
  if (out === text) { toast('لم يُجدَد حروف عربية قابلة للتشكيل.', 'info'); return; }
  range.deleteContents();
  const node = document.createTextNode(out);
  range.insertNode(node);
  const next = document.createRange();
  next.selectNodeContents(node);
  sel.removeAllRanges();
  sel.addRange(next);
  lastRange = next.cloneRange();
  syncBodyFromDom(body);
  if (doc) commitUndo(doc, 'إضافة التشكيل');
  updateToolbarState();
  toast('تَمَّ إضافة التشكيل.');
}

/* إدراج علامة BiDi في موضع المؤشر */
function insertBidiMark(mark) {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  const range = sel.getRangeAt(0);
  const doc = activeDoc();
  if (doc) markUndoState(doc);
  range.deleteContents();
  const node = document.createTextNode(mark);
  range.insertNode(node);
  const next = document.createRange();
  next.setStartAfter(node);
  next.collapse(true);
  sel.removeAllRanges();
  sel.addRange(next);
  lastRange = next.cloneRange();
  syncBodyFromDom(body);
  if (doc) commitUndo(doc, 'إدراج علامة اتجاه');
  updateToolbarState();
}

/* تبديل نمط الأرقام في النص المحدد: عربي-هندي ↔ غربي */
let numberStyle = 'arabic'; /* default في مِداد */
function toggleNumberStyle(mode) {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  const range = sel.getRangeAt(0);
  const doc = activeDoc();
  if (doc) markUndoState(doc);
  if (range.collapsed && !selectWordAtCaret(body)) {
    toast('حدّد نصًا أولًا.', 'error');
    return;
  }
  const text = range.toString();
  const western = /[0-9]/;
  const arabic = /[٠-٩]/;
  let out;
  if (mode === 'arabic') {
    out = text.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
  } else if (mode === 'western') {
    out = text.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  } else {
    const hasWestern = western.test(text);
    const hasArabic = arabic.test(text);
    if (hasArabic && !hasWestern) {
      out = text.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
      numberStyle = 'western';
    } else {
      out = text.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
      numberStyle = 'arabic';
    }
  }
  if (out === text) { toast('لا توجد أرقام في التحديد.', 'info'); return; }
  range.deleteContents();
  const node = document.createTextNode(out);
  range.insertNode(node);
  const next = document.createRange();
  next.selectNodeContents(node);
  sel.removeAllRanges();
  sel.addRange(next);
  lastRange = next.cloneRange();
  syncBodyFromDom(body);
  if (doc) commitUndo(doc, 'تغيير نمط الأرقام');
  updateToolbarState();
  toast(numberStyle === 'arabic' ? 'تَمَّ التحويل إلى أرقام عربية-هندية.' : 'تَمَّ التحويل إلى أرقام غربية.');
}

/* إدراج كشida (مد) في موضع المؤشر */
function insertKashida() {
  const body = ensureBodySelection();
  if (!body) { toast('ضع المؤشر داخل قسم أولًا.', 'error'); return; }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  const range = sel.getRangeAt(0);
  const doc = activeDoc();
  if (doc) markUndoState(doc);
  range.deleteContents();
  const node = document.createTextNode('\u0640');
  range.insertNode(node);
  const next = document.createRange();
  next.setStartAfter(node);
  next.collapse(true);
  sel.removeAllRanges();
  sel.addRange(next);
  lastRange = next.cloneRange();
  syncBodyFromDom(body);
  if (doc) commitUndo(doc, 'إدراج كشida');
  updateToolbarState();
}

/* ---------- ربط لوحة "^"الخصائص العربية ---------- */
const arabicMoreBtn = $('#arabicMoreBtn');
const arabicMoreEl = $('#arabicMore');

function openArabicMore() {
  if (!arabicMoreEl || !arabicMoreBtn) return;
  if (!arabicMoreEl.hidden) { closeArabicMore(); return; }
  arabicMoreEl.hidden = false;
  const rect = arabicMoreBtn.getBoundingClientRect();
  const width = arabicMoreEl.offsetWidth || 308;
  const height = arabicMoreEl.offsetHeight || 260;
  let left = rect.right - width;
  if (left < 10) left = rect.left;
  left = Math.max(10, Math.min(window.innerWidth - width - 10, left));
  let top = rect.bottom + 6;
  const spaceBelow = window.innerHeight - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  if (spaceBelow < Math.min(height, 220) && spaceBelow < spaceAbove) {
    top = Math.max(10, rect.top - Math.min(height, spaceAbove) - 6);
    arabicMoreEl.style.maxHeight = Math.max(150, spaceAbove) + 'px';
    arabicMoreEl.style.overflowY = 'auto';
  } else {
    arabicMoreEl.style.maxHeight = Math.max(150, spaceBelow) + 'px';
    arabicMoreEl.style.overflowY = 'auto';
  }
  arabicMoreEl.style.left = left + 'px';
  arabicMoreEl.style.top = top + 'px';
  arabicMoreBtn.setAttribute('aria-expanded', 'true');
}

function closeArabicMore() {
  if (!arabicMoreEl || arabicMoreEl.hidden) return;
  arabicMoreEl.hidden = true;
  if (arabicMoreBtn) arabicMoreBtn.setAttribute('aria-expanded', 'false');
}

if (arabicMoreBtn) {
  arabicMoreBtn.addEventListener('click', event => {
    event.stopPropagation();
    openArabicMore();
  });
}
if (arabicMoreEl) {
  arabicMoreEl.addEventListener('mousedown', event => {
    if (event.target.closest('button')) event.preventDefault();
  });
  arabicMoreEl.addEventListener('click', event => {
    const btn = event.target.closest('[data-arabic]');
    if (!btn) return;
    const act = btn.dataset.arabic;
    if (act === 'tashkeel-all') { applyTashkeelToSelection('َ'); closeArabicMore(); }
    else if (act === 'tashkeel-detail') { openTashkeelDialog(); closeArabicMore(); }
    else if (act === 'remove-tashkeel') { removeTashkeelSelection(); closeArabicMore(); }
    else if (act === 'bidi-lrm') { insertBidiMark('\u200E'); closeArabicMore(); }
    else if (act === 'bidi-rlm') { insertBidiMark('\u200F'); closeArabicMore(); }
    else if (act === 'bidi-lri') { insertBidiMark('\u2066'); closeArabicMore(); }
    else if (act === 'bidi-rli') { insertBidiMark('\u2067'); closeArabicMore(); }
    else if (act === 'bidi-fsi') { insertBidiMark('\u2068'); closeArabicMore(); }
    else if (act === 'bidi-pdi') { insertBidiMark('\u2069'); closeArabicMore(); }
    else if (act === 'nums-arabic') { toggleNumberStyle('arabic'); closeArabicMore(); }
    else if (act === 'nums-western') { toggleNumberStyle('western'); closeArabicMore(); }
    else if (act === 'kashida') { insertKashida(); closeArabicMore(); }
  });
}
document.addEventListener('click', event => {
  if (!arabicMoreEl || arabicMoreEl.hidden) return;
  if (arabicMoreEl.contains(event.target)) return;
  if (event.target.closest && event.target.closest('#arabicMoreBtn')) return;
  closeArabicMore();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && arabicMoreEl && !arabicMoreEl.hidden) closeArabicMore();
});

/* ---------- حوار التشكيل الدقيق ---------- */
let tashkeelRange = null;
function rememberTashkeelRange() {
  const sel = window.getSelection();
  tashkeelRange = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
}
function restoreTashkeelRange() {
  if (!tashkeelRange || !tashkeelRange.startContainer || !tashkeelRange.startContainer.isConnected) return false;
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(tashkeelRange);
  return true;
}
function openTashkeelDialog() {
  const dialog = $('#tashkeelDialog');
  if (!dialog) return;
  rememberTashkeelRange();
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}
(function wireTashkeelDialog() {
  const dialog = $('#tashkeelDialog');
  const apply = $('#tashkeelApplyBtn');
  const autoBtn = $('#tashkeelAutoBtn');
  const removeBtn = $('#tashkeelRemoveBtn');
  if (!dialog || !apply) return;
  $('#tashkeelDialog').querySelectorAll('.tashkeel-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      $$('.tashkeel-chip', dialog).forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
    });
  });
  apply.addEventListener('click', () => {
    restoreTashkeelRange();
    const active = dialog.querySelector('.tashkeel-chip.active');
    if (!active) { toast('اختر حركة تشكيل أولًا.', 'error'); return; }
    applyTashkeelToSelection(active.dataset.haraka);
    dialog.close();
  });
  if (autoBtn) {
    autoBtn.addEventListener('click', () => {
      restoreTashkeelRange();
      applyTashkeelToSelection('َ');
      dialog.close();
    });
  }
  if (removeBtn) {
    removeBtn.addEventListener('click', () => {
      restoreTashkeelRange();
      removeTashkeelSelection();
      dialog.close();
    });
  }
})();

/* ---------- حوار علامات BiDi ---------- */
(function wireBidiDialog() {
  const dialog = $('#bidiDialog');
  if (!dialog) return;
  dialog.querySelectorAll('.bidi-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const mark = chip.dataset.mark;
      if (mark) insertBidiMark(mark);
      dialog.close();
    });
  });
})();

/* ---------- المعادلات ---------- */
const EQ_PRESETS = [
  {
    label: 'المعادلة التربيعية',
    inner: '<i>x</i> = <span class="frac"><span class="top">−<i>b</i> ± <span class="sqrt"><span class="radical">√</span><span class="radicand"><i>b</i><sup>2</sup> − 4<i>ac</i></span></span></span><span class="bottom">2<i>a</i></span></span>'
  },
  { label: 'نظرية فيثاغورس', inner: '<i>a</i><sup>2</sup> + <i>b</i><sup>2</sup> = <i>c</i><sup>2</sup>' },
  {
    label: 'المشتقة',
    inner: '<i>f</i>′(<i>x</i>) = <span class="lims"><span>lim</span><span><i>h</i>→0</span></span> <span class="frac"><span class="top"><i>f</i>(<i>x</i>+<i>h</i>) − <i>f</i>(<i>x</i>)</span><span class="bottom"><i>h</i></span></span>'
  },
  { label: 'التكامل', inner: '∫ <i>f</i>(<i>x</i>) d<i>x</i> = <i>F</i>(<i>x</i>) + <i>C</i>' },
  { label: 'تكافؤ الكتلة والطاقة', inner: '<i>E</i> = <i>m</i><i>c</i><sup>2</sup>' },
  { label: 'متطابقة مثلثية', inner: 'sin<sup>2</sup>θ + cos<sup>2</sup>θ = 1' },
  {
    label: 'مجموع متناهي',
    inner: '<span class="bigop"><span class="lim"><i>n</i></span><span class="sym">∑</span><span class="lim"><i>i</i>=1</span></span><i>i</i> = <span class="frac"><span class="top"><i>n</i>(<i>n</i>+1)</span><span class="bottom">2</span></span>'
  },
  {
    label: 'حاصل ضرب',
    inner: '<span class="bigop"><span class="lim"><i>n</i></span><span class="sym">∏</span><span class="lim"><i>i</i>=1</span></span><i>a</i><sub><i>i</i></sub>'
  },
  {
    label: 'تكامل محدد',
    inner: '<span class="bigop"><span class="lim"><i>b</i></span><span class="sym">∫</span><span class="lim"><i>a</i></span></span><i>f</i>(<i>x</i>) d<i>x</i> = <i>F</i>(<i>b</i>) − <i>F</i>(<i>a</i>)'
  },
  {
    label: 'مصفوفة ٢×٢',
    inner: '<span class="mwrap paren"><span class="mbody"><span class="mrow"><i>a</i><i>b</i></span><span class="mrow"><i>c</i><i>d</i></span></span></span>'
  },
  {
    label: 'محدد ٣×٣',
    inner: '<span class="mwrap bar"><span class="mbody"><span class="mrow"><i>a</i><i>b</i><i>c</i></span><span class="mrow"><i>d</i><i>e</i><i>f</i></span><span class="mrow"><i>g</i><i>h</i><i>i</i></span></span></span>'
  },
  {
    label: 'دالة متعددة الحالات',
    inner: '<i>f</i>(<i>x</i>) = <span class="cases"><span class="mbody"><span><i>x</i><sup>2</sup>&nbsp; إذا <i>x</i> ≥ 0</span><span>−<i>x</i>&nbsp; إذا <i>x</i> &lt; 0</span></span></span>'
  },
  {
    label: 'نظام معادلات',
    inner: '<span class="mwrap bracket"><span class="mbody"><span class="mrow">2<i>x</i> + 3<i>y</i> = 7</span><span class="mrow"><i>x</i> − <i>y</i> = 1</span></span></span>'
  },
  {
    label: 'معامل ذو حدين',
    inner: '<span class="binom"><span><i>n</i></span><span><i>k</i></span></span> = <span class="frac"><span class="top"><i>n</i>!</span><span class="bottom"><i>k</i>!(<i>n</i>−<i>k</i>)!</span></span>'
  },
  { label: 'جذر نوني', inner: '<span class="sqrt"><span class="radical"><sup><i>n</i></sup>√ </span><span class="radicand"><i>x</i></span></span>' },
  { label: 'متجه', inner: '<span class="accent vec"><i>v</i></span> = (<i>v</i><sub>1</sub>, <i>v</i><sub>2</sub>, <i>v</i><sub>3</sub>)' },
  { label: 'مبرهنة فيرما', inner: '<i>a</i><sup><i>n</i></sup> + <i>b</i><sup><i>n</i></sup> = <i>c</i><sup><i>n</i></sup> &nbsp;⇒&nbsp; <i>n</i> &gt; 2' },
  { label: 'نهاية دالة', inner: '<span class="lims"><span>lim</span><span><i>x</i>→∞</span></span> <span class="frac"><span class="top"><i>f</i>(<i>x</i>)</span><span class="bottom"><i>x</i></span></span> = <i>L</i>' }
];

function renderEqPresets() {
  eqPresets.innerHTML = EQ_PRESETS.map((preset, index) =>
    '<button class="eq-preset" type="button" data-eq="' + index + '">' +
      '<span class="eq-mini">' + preset.inner + '</span>' +
      '<span>' + preset.label + '</span>' +
    '</button>'
  ).join('');
}

function openEquationDialog() {
  renderEqPresets();
  renderEqPalette('basic');
  renderAc();
  if (eqTexPreview) eqTexPreview.innerHTML = texToMath(mfExpr ? mfExpr.value : '');
  equationDialog.showModal();
}

function insertEquation(inner) {
  insertHtml('<div class="eq"><span class="expr">' + inner + '</span></div><p><br></p>');
  if (equationDialog.open) equationDialog.close();
  toast('أُدرجت المعادلة.');
}

/* ===== لوحة رموز المعادلات: كسور/جذور/زخارف/هياكل/يونانية/عمليات/علاقات/أسهم ===== */
const EQ_PALETTE = {
  basic: [
    ['<span class="frac"><span class="top">□</span><span class="bottom">□</span></span>', 'كسر'],
    ['<span class="binom"><span>n</span><span>k</span></span>', ' ذو حدين'],
    ['<span class="sqrt"><span class="radical">√</span><span class="radicand">□</span></span>', 'جذر'],
    ['<sup>□</sup>', 'أس'], ['<sub>□</sub>', 'دليل'],
    ['(', '('], [')', ')'], ['[', '['], [']', ']'], ['{', '{'], ['}', '}'],
    ['<span class="mwrap paren"><span class="mbody"><span class="mrow"><i>a</i><i>b</i></span><span class="mrow"><i>c</i><i>d</i></span></span></span>', 'مصفوفة ٢×٢'],
    ['<span class="lims"><span>lim</span><span><i>x</i>→0</span></span>', 'نهاية']
  ],
  greek: ['α','β','γ','δ','ε','ζ','η','θ','ι','κ','λ','μ','ν','ξ','π','ρ','σ','τ','υ','φ','χ','ψ','ω','Γ','Δ','Θ','Λ','Ξ','Π','Σ','Φ','Ψ','Ω'],
  ops: ['+','−','×','÷','±','∓','·','∫','∬','∑','∏','√','∞','∂','∇','lim','log','ln','sin','cos','tan','max','min','det','√‾'],
  rel: ['=','≠','≈','≅','≡','<','>','≤','≥','≪','≫','∝','∈','∉','⊂','⊆','⊇','∪','∩','∅','∀','∃','∴','∵','⊥','∥'],
  arrows: ['→','←','↔','⇒','⇐','⇔','↦','↑','↓','↗','↘','⟶','⟹','⟺','⇢'],
  struct: [
    ['<span class="bigop"><span class="lim">n</span><span class="sym">∑</span><span class="lim">i=1</span></span>', 'مجموع بحدود'],
    ['<span class="bigop"><span class="lim">b</span><span class="sym">∫</span><span class="lim">a</span></span>', 'تكامل محدد'],
    ['<span class="bigop"><span class="lim">n</span><span class="sym">∏</span><span class="lim">i=1</span></span>', 'حاصل ضرب'],
    ['<span class="cases"><span class="mbody"><span>□ إذا □</span><span>□ إذا □</span></span></span>', 'متعدد الحالات'],
    ['<span class="mwrap bracket"><span class="mbody"><span class="mrow">□ + □ = □</span><span class="mrow">□ − □ = □</span></span></span>', 'نظام معادلات'],
    ['<span class="mwrap bar"><span class="mbody"><span class="mrow"><i>a</i><i>b</i></span><span class="mrow"><i>c</i><i>d</i></span></span></span>', 'محدد ٢×٢'],
    ['<span class="accent bar">□</span>', 'شطة'], ['<span class="accent hat">□</span>', 'قبعة'],
    ['<span class="accent tilde">□</span>', 'تilde'], ['<span class="accent vec">□</span>', 'متجه'],
    ['<span class="accent dot">□</span>', 'نقطة'], ['<span class="accent ddot">□</span>', 'نقطتان'],
    ['<span class="frac"><span class="top">d</span><span class="bottom">d<i>x</i></span></span>', 'مشتقة']
  ]
};

/* يحوّل صيغة رياضية مبسّطة (لاTeX) إلى HTML المعادلات المعتمد في المشروع */
const TEX_GREEK = { alpha:'α', beta:'β', gamma:'γ', delta:'δ', epsilon:'ε', zeta:'ζ', eta:'η', theta:'θ', iota:'ι', kappa:'κ', lambda:'λ', mu:'μ', nu:'ν', xi:'ξ', pi:'π', rho:'ρ', sigma:'σ', tau:'τ', upsilon:'υ', phi:'φ', chi:'χ', psi:'ψ', omega:'ω', Gamma:'Γ', Delta:'Δ', Theta:'Θ', Lambda:'Λ', Xi:'Ξ', Pi:'Π', Sigma:'Σ', Phi:'Φ', Psi:'Ψ', Omega:'Ω' };
const TEX_SYMBOLS = {
  times:'×', div:'÷', pm:'±', mp:'∓', cdot:'·', infty:'∞', partial:'∂', nabla:'∇',
  leq:'≤', le:'≤', geq:'≥', ge:'≥', neq:'≠', ne:'≠', approx:'≈', equiv:'≡', sim:'∼', propto:'∝',
  in:'∈', notin:'∉', subset:'⊂', subseteq:'⊆', supset:'⊇', cup:'∪', cap:'∩', emptyset:'∅',
  forall:'∀', exists:'∃', therefore:'∴', because:'∵', angle:'∠', triangle:'△',
  to:'→', rightarrow:'→', leftarrow:'←', leftrightarrow:'↔', Rightarrow:'⇒', Leftarrow:'⇐', Leftrightarrow:'⇔', mapsto:'↦',
  sum:'∑', prod:'∏', int:'∫', iint:'∬', lim:'lim', log:'log', ln:'ln', sin:'sin', cos:'cos', tan:'tan', max:'max', min:'min', det:'det',
  quad:'&nbsp;', space:'&nbsp;', ',':'&nbsp;', left:'', right:'', text:''
};

function texInline(src) {
  let i = 0;
  const group = () => {
    if (src[i] !== '{') return '';
    i++;
    return parse('}');
  };
  const parse = (stop) => {
    let out = '';
    while (i < src.length) {
      const c = src[i];
      if (stop && c === stop) { i++; return out; }
      if (c === '\u0000') {
        let j = i + 1;
        while (j < src.length && src[j] !== '\u0000') j++;
        out += src.slice(i, j + 1);
        i = j + 1;
        continue;
      }
      if (c === '\\') {
        i++;
        let name = '';
        while (i < src.length && /[a-zA-Z]/.test(src[i])) name += src[i++];
        if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
          const a = group(), b = group();
          out += '<span class="frac"><span class="top">' + a + '</span><span class="bottom">' + b + '</span></span>';
        } else if (name === 'sqrt') {
          const a = group();
          out += '<span class="sqrt"><span class="radical">√</span><span class="radicand">' + a + '</span></span>';
        } else if (name === 'binom') {
          const a = group(), b = group();
          out += '<span class="binom"><span>' + a + '</span><span>' + b + '</span></span>';
        } else if (name === 'hat' || name === 'bar' || name === 'vec' || name === 'tilde' || name === 'dot' || name === 'ddot') {
          out += '<span class="accent ' + name + '">' + group() + '</span>';
        } else if (TEX_GREEK[name]) {
          out += '<i>' + TEX_GREEK[name] + '</i>';
        } else if (name in TEX_SYMBOLS) {
          out += TEX_SYMBOLS[name];
        } else if (name) {
          out += esc(name);
        }
        continue;
      }
      if (c === '{') { i++; out += parse('}'); continue; }
      if (c === '^' || c === '_') {
        i++;
        const v = src[i] === '{' ? (i++, parse('}')) : esc(src[i++] || '');
        out += c === '^' ? '<sup>' + v + '</sup>' : '<sub>' + v + '</sub>';
        continue;
      }
      out += esc(c);
      i++;
    }
    return out;
  };
  return parse();
}

function texToMath(src) {
  let s = String(src || '').trim();
  const holders = [];
  s = s.replace(/\\begin\{(pmatrix|bmatrix|vmatrix|matrix|cases|aligned)\}([\s\S]*?)\\end\{\1\}/g, (m, env, body) => {
    const rows = body.split(/\\\\/).map(r => r.trim()).filter(Boolean);
    let html;
    if (env === 'cases') {
      html = '<span class="cases"><span class="mbody">' + rows.map(r => '<span>' + texInline(r) + '</span>').join('') + '</span></span>';
    } else {
      const wrap = env === 'vmatrix' ? 'bar' : (env === 'bmatrix' || env === 'aligned' ? 'bracket' : 'paren');
      html = '<span class="mwrap ' + wrap + '"><span class="mbody">' +
        rows.map(r => '<span class="mrow">' + r.split('&').map(texInline).join('') + '</span>').join('') + '</span></span>';
    }
    holders.push(html);
    return '\u0000H' + (holders.length - 1) + '\u0000';
  });
  return texInline(s).replace(/\u0000H(\d+)\u0000/g, (m, idx) => holders[Number(idx)] || '');
}

let paletteItems = [];
function renderEqPalette(cat) {
  paletteItems = EQ_PALETTE[cat] || [];
  eqPalette.innerHTML = paletteItems.map((item, index) => {
    const isTemplate = Array.isArray(item);
    const html = isTemplate ? item[0] : '<i>' + item + '</i>';
    const label = isTemplate ? item[1] : item;
    return '<button class="eq-pal-btn' + (isTemplate ? ' wide' : '') + '" type="button" data-eqpal="' + index + '" title="' + esc(label) + '">' + html + '</button>';
  }).join('');
}

function insertEqHtml(html) {
  if (!eqLive) return;
  eqLive.focus();
  const sel = window.getSelection();
  let range = null;
  if (sel && sel.rangeCount && eqLive.contains(sel.anchorNode)) range = sel.getRangeAt(0);
  if (!range) {
    range = document.createRange();
    range.selectNodeContents(eqLive);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }
  range.deleteContents();
  const frag = range.createContextualFragment(html);
  const last = frag.lastChild;
  range.insertNode(frag);
  if (last) {
    const after = document.createRange();
    after.setStartAfter(last);
    after.collapse(true);
    sel.removeAllRanges();
    sel.addRange(after);
  }
}

function loadEqPreset(preset) {
  if (!eqLive) return;
  eqLive.innerHTML = preset.inner;
  eqLive.focus();
  const range = document.createRange();
  range.selectNodeContents(eqLive);
  range.collapse(false);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

if (eqTabs) eqTabs.addEventListener('click', event => {
  const tab = event.target.closest('[data-eqtab]');
  if (!tab) return;
  eqTabs.querySelectorAll('.eq-tab').forEach(t => t.classList.toggle('active', t === tab));
  renderEqPalette(tab.dataset.eqtab);
});

if (eqPalette) eqPalette.addEventListener('click', event => {
  const btn = event.target.closest('[data-eqpal]');
  if (!btn) return;
  const item = paletteItems[Number(btn.dataset.eqpal)];
  if (item) insertEqHtml(Array.isArray(item) ? item[0] : '<i>' + item + '</i>');
});

if (eqLatexApply) eqLatexApply.addEventListener('click', () => {
  if (!eqLive) return;
  eqLive.innerHTML = texToMath(eqLatex.value);
  eqLive.focus();
});

if (eqInsertBtn) eqInsertBtn.addEventListener('click', () => {
  const inner = eqLive ? eqLive.innerHTML.trim() : '';
  if (!inner) { toast('اكتب معادلة أولًا.', 'error'); return; }
  insertEquation(inner);
});

eqPresets.addEventListener('click', event => {
  const btn = event.target.closest('[data-eq]');
  if (!btn) return;
  const preset = EQ_PRESETS[Number(btn.dataset.eq)];
  if (preset) loadEqPreset(preset);
});

eqCustomInsert.addEventListener('click', () => {
  const left = esc(eqLeft.value.trim() || 'x');
  const right = esc(eqRight.value.trim() || 'y');
  const op = esc(eqOp.value);
  const shape = eqShape.value;
  let inner;
  if (shape === 'frac') {
    inner = '<span class="frac"><span class="top">' + left + '</span><span class="bottom">' + right + '</span></span>';
  } else if (shape === 'sqrt') {
    inner = left + ' <span class="op">' + op + '</span> <span class="sqrt"><span class="radical">√</span><span class="radicand">' + right + '</span></span>';
  } else {
    inner = left + ' <span class="op">' + op + '</span> ' + right;
  }
  insertEquation(inner);
});

/* ---------- الجداول ---------- */
function buildTableHtml(rows, cols, withHeader) {
  const style = tableStyle.value || 'banded';
  const color = tableColor.value || 'navy';
  const tableHex = color === 'custom' ? normalizeHexColor(tableColor.dataset.customHex || '') : '';
  const align = tableAlign.value || 'right';
  const caption = tableCaption.value.trim();
  const borders = tableBorders.checked;
  let cls = 'doc-table doc-table-' + style + ' tbl-' + color + ' align-' + align;
  if (!borders) cls += ' bd-none';
  let html = '<table class="' + cls + '"' + (tableHex ? ' style="--tbl-hex:' + tableHex + '"' : '') + '>';
  if (caption) html += '<caption>' + esc(caption) + '</caption>';
  html += '<tbody>';
  for (let r = 0; r < rows; r++) {
    html += '<tr>';
    for (let c = 0; c < cols; c++) {
      if (withHeader && r === 0) html += '<th>عمود ' + toAr(c + 1) + '</th>';
      else html += '<td><br></td>';
    }
    html += '</tr>';
  }
  return html + '</tbody></table><p><br></p>';
}

tableInsertBtn.addEventListener('click', () => {
  const rows = Math.min(20, Math.max(2, Number(tableRows.value) || 3));
  const cols = Math.min(8, Math.max(2, Number(tableCols.value) || 3));
  insertHtml(buildTableHtml(rows, cols, tableHeader.checked));
  tableDialog.close();
  tableCaption.value = '';
  toast('أُدرج الجدول. عدّل الخلايا مباشرة.');
});

/* ---------- أدوات الجدول السياقية (الدفعة ٣١) ---------- */
const tableBarEl = $('#tableBar');
/* شريط المهام السياقي: سحب وحفظ الموضع (نمط Adobe CTB) */
if (tableBarEl) {
  const handle = $('#ctbHandle');
  const posKey = 'midad.ctb.pos';
  try {
    const pos = JSON.parse(localStorage.getItem(posKey) || 'null');
    if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
      tableBarEl.style.left = pos.x + 'px';
      tableBarEl.style.top = pos.y + 'px';
      tableBarEl.style.bottom = 'auto';
      tableBarEl.style.transform = 'none';
    }
  } catch (err) { /* تجاهل */ }
  if (handle) {
    let sx = 0, sy = 0, ox = 0, oy = 0;
    handle.addEventListener('pointerdown', event => {
      const r = tableBarEl.getBoundingClientRect();
      ox = r.left; oy = r.top; sx = event.clientX; sy = event.clientY;
      tableBarEl.style.left = ox + 'px'; tableBarEl.style.top = oy + 'px';
      tableBarEl.style.bottom = 'auto'; tableBarEl.style.transform = 'none';
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', event => {
      if (!handle.hasPointerCapture(event.pointerId)) return;
      tableBarEl.style.left = Math.max(0, Math.min(innerWidth - 80, ox + event.clientX - sx)) + 'px';
      tableBarEl.style.top = Math.max(0, Math.min(innerHeight - 40, oy + event.clientY - sy)) + 'px';
    });
    handle.addEventListener('pointerup', event => {
      try { handle.releasePointerCapture(event.pointerId); } catch (err) {}
      localStorage.setItem(posKey, JSON.stringify({
        x: Math.round(tableBarEl.getBoundingClientRect().left),
        y: Math.round(tableBarEl.getBoundingClientRect().top)
      }));
    });
  }
}
/* الشريط السياقي للجدول يصبح عنصراً مستقلاً في شبكة المحرر (عمود المحتوى) */
const toolbarWrapEl = $('.toolbar-wrap');
if (toolbarWrapEl && tableBarEl && tableBarEl.parentElement !== toolbarWrapEl) {
  toolbarWrapEl.appendChild(tableBarEl);
}
const tableMoreEl = $('#tableMore');
const cellAlignSelectEl = $('#cellAlignSelect');
const TABLE_ALIGN_CLASSES = ['tl','tc','tr','ml','mc','mr','bl','bc','br'];
let lastTableCtx = null;
let tableBarTimer = null;

function tableFromNode(node) {
  if (!node) return null;
  if (node.nodeType === 3) node = node.parentElement;
  if (!node || !node.closest) return null;
  const table = node.closest('table.doc-table');
  return table && docCanvas.contains(table) ? table : null;
}

function getTableContext() {
  if (document.body.dataset.view !== 'editor') return null;
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const range = sel.getRangeAt(0);
  const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
  const table = tableFromNode(startEl) || tableFromNode(range.commonAncestorContainer);
  if (!table) return null;
  let cell = startEl && startEl.closest ? startEl.closest('td,th') : null;
  if (cell && !table.contains(cell)) cell = null;
  if (!cell) {
    const hit = Array.from(table.querySelectorAll('th,td')).find(c => {
      try { return range.intersectsNode(c); } catch (err) { return false; }
    });
    cell = hit || (table.rows[0] && table.rows[0].cells[0]) || null;
  }
  return cell ? { table, cell, range } : null;
}

function currentTableCtx() {
  const ctx = getTableContext();
  if (ctx) { lastTableCtx = ctx; return ctx; }
  if (lastTableCtx && lastTableCtx.table.isConnected && lastTableCtx.cell.isConnected &&
      ((tableBarEl && tableBarEl.contains(document.activeElement)) ||
       (tableMoreEl && tableMoreEl.contains(document.activeElement)))) {
    return lastTableCtx;
  }
  return null;
}

/* شبكة الجدول مع احتساب colspan/rowspan */
function getTableGrid(table) {
  const rows = Array.from(table.rows);
  const map = rows.map(() => []);
  rows.forEach((tr, r) => {
    let c = 0;
    Array.from(tr.cells).forEach(cell => {
      while (map[r][c]) c++;
      const cs = Math.max(1, Math.min(12, cell.colSpan || 1));
      const rs = Math.max(1, Math.min(rows.length - r, cell.rowSpan || 1));
      const slot = { cell, r, c, cs, rs };
      for (let i = 0; i < rs; i++) {
        if (!map[r + i]) map[r + i] = [];
        for (let j = 0; j < cs; j++) map[r + i][c + j] = slot;
      }
      c += cs;
    });
  });
  return { rows, map };
}

function tableSlotOf(grid, cell) {
  for (let r = 0; r < grid.map.length; r++) {
    const row = grid.map[r] || [];
    for (let c = 0; c < row.length; c++) {
      if (row[c] && row[c].cell === cell) return row[c];
    }
  }
  return null;
}

function tableCellsInSelection(table, range) {
  return Array.from(table.querySelectorAll('th,td')).filter(cell => {
    try { return range && range.intersectsNode(cell); } catch (err) { return false; }
  });
}

function markTableEdit() {
  const doc = activeDoc();
  if (doc) markUndoState(doc);
}

function afterTableChange(table, label) {
  if (!table || !table.isConnected) { lastTableCtx = null; }
  const body = table && table.closest('.paper-body');
  if (!body) { updateTableBar(); return; }
  syncBodyFromDom(body);
  const doc = activeDoc();
  if (doc) commitUndo(doc, label);
  ensureOverlay();
  updateTableBar();
}

function focusCellStart(cell) {
  if (!cell) return;
  const range = document.createRange();
  range.selectNodeContents(cell);
  range.collapse(true);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

function tableAddRow() {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const row = ctx.cell.parentElement;
  const isHead = row.parentElement.tagName === 'THEAD';
  if (!row || !row.parentElement) return;
  markTableEdit();
  const newRow = document.createElement('tr');
  Array.from(row.cells).forEach(cell => {
    const n = document.createElement(isHead ? 'th' : 'td');
    if (cell.colSpan > 1) n.colSpan = cell.colSpan;
    n.innerHTML = '<br>';
    newRow.appendChild(n);
  });
  row.after(newRow);
  focusCellStart(newRow.cells[0]);
  afterTableChange(ctx.table, 'إدراج صف');
  toast('أُدرج صف جديد.');
}

function tableDeleteRow() {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const table = ctx.table;
  const row = ctx.cell.parentElement;
  if (!row || table.rows.length <= 1) return toast('لا يمكن حذف الصف الوحيد في الجدول.', 'error');
  markTableEdit();
  const section = row.parentElement;
  row.remove();
  if (section && section.tagName === 'THEAD' && !section.rows.length) section.remove();
  if (!table.tHead) table.classList.remove('tbl-head-repeat');
  lastTableCtx = null;
  afterTableChange(table, 'حذف صف');
  toast('حُذف الصف.');
}

function tableAddCol() {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const table = ctx.table;
  const grid = getTableGrid(table);
  const slot = tableSlotOf(grid, ctx.cell);
  if (!slot) return;
  if ((grid.map[0] || []).length >= 12) return toast('الحد الأقصى ١٢ عمودًا.', 'error');
  const col = slot.c;
  markTableEdit();
  grid.rows.forEach((tr, r) => {
    const here = (grid.map[r] || [])[col];
    let before = null;
    Array.from(tr.cells).some(cell => {
      const pos = tableSlotOf(grid, cell);
      if (pos && pos.c > col) { before = cell; return true; }
      return false;
    });
    const n = document.createElement(tr.parentElement.tagName === 'THEAD' ? 'th' : 'td');
    n.innerHTML = '<br>';
    if (before) before.before(n); else tr.appendChild(n);
    if (here && here.c === col && here.cs > 1) {
      /* الخلية الممدودة تتسع للعمود الجديد بدل إنشاء خلية مكررة */
      here.cell.colSpan = Math.min(12, here.cs + 1);
      n.remove();
    }
  });
  focusCellStart(ctx.cell);
  afterTableChange(table, 'إدراج عمود');
  toast('أُدرج عمود جديد.');
}

function tableDeleteCol() {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const table = ctx.table;
  const grid = getTableGrid(table);
  const width = (grid.map[0] || []).length;
  const slot = tableSlotOf(grid, ctx.cell);
  if (!slot) return;
  if (width <= 1) return toast('لا يمكن حذف العمود الوحيد في الجدول.', 'error');
  markTableEdit();
  const touched = new Set();
  grid.rows.forEach(tr => {
    const target = Array.from(tr.cells).find(cell => {
      const pos = tableSlotOf(grid, cell);
      return pos && pos.c >= slot.c && pos.c < slot.c + slot.cs;
    });
    if (!target || touched.has(target)) return;
    touched.add(target);
    if (target.colSpan > 1) target.colSpan -= 1;
    else if (tr.cells.length > 1) target.remove();
  });
  lastTableCtx = null;
  afterTableChange(table, 'حذف عمود');
  toast('حُذف العمود.');
}

function tableMergeCells() {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const table = ctx.table;
  const sel = window.getSelection();
  const range = sel && sel.rangeCount ? sel.getRangeAt(0) : ctx.range;
  const chosen = tableCellsInSelection(table, range);
  if (chosen.length < 2) return toast('حدد خليتين متجاورتين على الأقل ثم اضغط دمج.', 'error');
  const grid = getTableGrid(table);
  const positions = chosen.map(c => tableSlotOf(grid, c)).filter(Boolean);
  if (positions.length < 2) return toast('تعذّر تحديد الخلايا المطلوبة.', 'error');
  const minR = Math.min(...positions.map(p => p.r));
  const maxR = Math.max(...positions.map(p => p.r + p.rs - 1));
  const minC = Math.min(...positions.map(p => p.c));
  const maxC = Math.max(...positions.map(p => p.c + p.cs - 1));
  const covered = new Set();
  positions.forEach(p => {
    for (let r = p.r; r < p.r + p.rs; r++) for (let c = p.c; c < p.c + p.cs; c++) covered.add(r + ':' + c);
  });
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if (!covered.has(r + ':' + c)) return toast('حدد خلايا مستطيلة متجاورة بلا فراغات لدمجها.', 'error');
    }
  }
  const keep = (grid.map[minR] && grid.map[minR][minC] && grid.map[minR][minC].cell) || chosen[0];
  const html = chosen.map(c => c.innerHTML).filter(h => h && h.replace(/<br\s*\/?>/gi, '').trim()).join('<br>');
  markTableEdit();
  chosen.forEach(c => { if (c !== keep) c.remove(); });
  keep.colSpan = maxC - minC + 1;
  keep.rowSpan = maxR - minR + 1;
  keep.innerHTML = html || '<br>';
  focusCellStart(keep);
  afterTableChange(table, 'دمج خلايا');
  toast('دُمجت الخلايا المحددة.');
}

function tableSplitCell() {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const cell = ctx.cell;
  const table = ctx.table;
  const cs = Math.max(1, cell.colSpan || 1);
  const rs = Math.max(1, cell.rowSpan || 1);
  if (cs === 1 && rs === 1) return toast('الخلية غير مدموجة أصلًا.', 'error');
  const grid = getTableGrid(table);
  const slot = tableSlotOf(grid, cell);
  if (!slot) return;
  const tag = cell.tagName.toLowerCase();
  markTableEdit();
  for (let i = 1; i < cs; i++) {
    const n = document.createElement(tag);
    n.innerHTML = '<br>';
    cell.after(n);
  }
  cell.colSpan = 1;
  if (rs > 1) {
    const g2 = getTableGrid(table);
    for (let i = 1; i < rs; i++) {
      const tr = table.rows[slot.r + i];
      if (!tr) continue;
      const n = document.createElement(tr.parentElement.tagName === 'THEAD' ? 'th' : tag);
      n.innerHTML = '<br>';
      const before = Array.from(tr.cells).find(x => {
        const pos = tableSlotOf(g2, x);
        return pos && pos.c > slot.c;
      });
      if (before) before.before(n); else tr.appendChild(n);
    }
    cell.rowSpan = 1;
  }
  focusCellStart(cell);
  afterTableChange(table, 'تقسيم خلية');
  toast('قُسّمت الخلية.');
}

function tableToggleHead() {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const table = ctx.table;
  const first = table.rows[0];
  if (!first) return;
  markTableEdit();
  if (table.tHead) {
    let tbody = table.tBodies[0];
    if (!tbody) { tbody = document.createElement('tbody'); table.appendChild(tbody); }
    Array.from(table.tHead.rows).forEach(tr => tbody.insertBefore(tr, tbody.firstChild));
    table.tHead.remove();
    table.classList.remove('tbl-head-repeat');
    toast('أُلغي تكرار صف العنوان.');
  } else {
    const thead = document.createElement('thead');
    const tr = first;
    Array.from(tr.cells).forEach(cell => {
      if (cell.tagName === 'TH') return;
      const th = document.createElement('th');
      Array.from(cell.attributes).forEach(a => th.setAttribute(a.name, a.value));
      th.innerHTML = cell.innerHTML;
      cell.replaceWith(th);
    });
    thead.appendChild(tr);
    table.insertBefore(thead, table.firstChild);
    table.classList.add('tbl-head-repeat');
    toast('سيُكرَّر صف العنوان في كل صفحة عند الطباعة.');
  }
  afterTableChange(table, 'تكرار صف العنوان');
}

function tableAlignCells(key) {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const sel = window.getSelection();
  const range = sel && sel.rangeCount ? sel.getRangeAt(0) : ctx.range;
  let cells = tableCellsInSelection(ctx.table, range);
  if (!cells.length) cells = [ctx.cell];
  markTableEdit();
  cells.forEach(cell => {
    TABLE_ALIGN_CLASSES.forEach(k => cell.classList.remove('ca-' + k));
    if (key && key !== 'default') cell.classList.add('ca-' + key);
  });
  afterTableChange(ctx.table, 'محاذاة خلية');
}

function normalizeTableDigits(text) {
  return String(text || '')
    .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, d => String(d.charCodeAt(0) - 0x06f0));
}

function numericCellValue(cell) {
  let t = normalizeTableDigits(cell.textContent || '')
    .replace(/[٬,\s]/g, '')
    .replace(/[%٪]/g, '');
  if (!/[0-9]/.test(t)) return null;
  t = t.replace(/[^0-9.+-]/g, '');
  const n = Number(t);
  return isFinite(n) ? n : null;
}

function numbersAbove(ctx) {
  const grid = getTableGrid(ctx.table);
  const slot = tableSlotOf(grid, ctx.cell);
  if (!slot) return [];
  const values = [];
  const seen = new Set();
  for (let r = slot.r - 1; r >= 0; r--) {
    const here = (grid.map[r] || [])[slot.c];
    if (!here || seen.has(here.cell)) continue;
    seen.add(here.cell);
    const v = numericCellValue(here.cell);
    if (v === null) break;
    values.push(v);
  }
  return values.reverse();
}

function setCellResult(cell, text) {
  if (!(cell.textContent || '').trim() && !cell.querySelector('img')) {
    cell.textContent = text;
    focusCellStart(cell);
    const range = document.createRange();
    range.selectNodeContents(cell);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return;
  }
  const sel = window.getSelection();
  if (sel && sel.rangeCount) {
    const range = sel.getRangeAt(0);
    if (cell.contains(range.startContainer)) {
      const node = document.createTextNode(text);
      range.insertNode(node);
      range.setStartAfter(node);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      return;
    }
  }
  cell.appendChild(document.createTextNode(text));
}

function tableInsertFormula(kind) {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const values = numbersAbove(ctx);
  if (!values.length) return toast('لا توجد أرقام في الخلايا أعلى الخلية الحالية.', 'error');
  const total = values.reduce((a, b) => a + b, 0);
  const result = kind === 'avg' ? total / values.length : total;
  const rounded = Math.round(result * 100) / 100;
  markTableEdit();
  setCellResult(ctx.cell, toAr(rounded));
  afterTableChange(ctx.table, kind === 'avg' ? 'متوسط خلايا' : 'جمع خلايا');
  toast((kind === 'avg' ? 'المتوسط: ' : 'المجموع: ') + toAr(rounded));
}

function tableCycleFit() {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const table = ctx.table;
  markTableEdit();
  if (table.classList.contains('tbl-fit-page')) {
    table.classList.remove('tbl-fit-page');
    table.classList.add('tbl-fit-content');
    toast('ملاءمة عرض المحتوى.');
  } else if (table.classList.contains('tbl-fit-content')) {
    table.classList.remove('tbl-fit-content');
    toast('حجم الجدول الافتراضي.');
  } else {
    table.classList.add('tbl-fit-page');
    table.classList.remove('tbl-fit-content', 'tbl-fit-equal');
    toast('ملاءمة عرض الصفحة.');
  }
  afterTableChange(table, 'ملاءمة الجدول');
}

function tableDistributeCols() {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const table = ctx.table;
  const cols = Math.max.apply(null, getTableGrid(table).map.map(r => r.length).concat([0]));
  if (!cols) return;
  markTableEdit();
  table.classList.remove('tbl-fit-page', 'tbl-fit-content');
  table.classList.add('tbl-fit-equal');
  const old = table.querySelector(':scope > colgroup');
  if (old) old.remove();
  const group = document.createElement('colgroup');
  for (let i = 0; i < cols; i++) group.appendChild(document.createElement('col'));
  table.insertBefore(group, table.firstChild);
  afterTableChange(table, 'توزيع الأعمدة');
  toast('وُزّعت الأعمدة بالتساوي.');
}

function tableDeleteSelf() {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const table = ctx.table;
  markTableEdit();
  lastTableCtx = null;
  table.remove();
  if (tableBarEl) tableBarEl.hidden = true;
  const body = ctx.cell.closest('.paper-body');
  if (body) syncBodyFromDom(body);
  const doc = activeDoc();
  if (doc) commitUndo(doc, 'حذف جدول');
  toast('حُذف الجدول.');
}

function tableToText(sep, tableArg) {
  const ctx = tableArg ? { table: tableArg } : currentTableCtx();
  if (!ctx || !ctx.table) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const table = ctx.table;
  const joiner = typeof sep === 'string' ? sep : '\t';
  const lines = Array.from(table.rows).map(tr =>
    Array.from(tr.cells).map(cell => (cell.textContent || '').replace(/[ \t]+/g, ' ').trim()).join(joiner)
  );
  if (!lines.length) return;
  markTableEdit();
  lastTableCtx = null;
  const frag = document.createDocumentFragment();
  lines.forEach(line => {
    const p = document.createElement('p');
    String(line).split('\n').forEach((part, i) => {
      if (i) p.appendChild(document.createElement('br'));
      if (part) p.appendChild(document.createTextNode(part));
    });
    if (!p.childNodes.length) p.innerHTML = '<br>';
    frag.appendChild(p);
  });
  table.replaceWith(frag);
  const body = frag.firstChild && frag.firstChild.closest ? frag.firstChild.closest('.paper-body') : null;
  const host = body || document.querySelector('#docCanvas .paper-body');
  if (host) syncBodyFromDom(host);
  const doc = activeDoc();
  if (doc) commitUndo(doc, 'جدول إلى نص');
  if (tableBarEl) tableBarEl.hidden = true;
  closeTableMore();
  toast('حُوّل الجدول إلى ' + toAr(lines.length) + ' فقرة نصية.');
}

/* ---------- الدفعة ٣٢: إدراج رباعي وصيغ وفرز وخصائص ---------- */
let formulaCtx = null;
let toTextCtx = null;
let cellPropsCtx = null;

function tableAddRowAbove() {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const row = ctx.cell.parentElement;
  if (!row || !row.parentElement) return;
  const isHead = row.parentElement.tagName === 'THEAD';
  markTableEdit();
  const newRow = document.createElement('tr');
  Array.from(row.cells).forEach(cell => {
    const n = document.createElement(isHead ? 'th' : 'td');
    if (cell.colSpan > 1) n.colSpan = cell.colSpan;
    n.innerHTML = '<br>';
    newRow.appendChild(n);
  });
  row.before(newRow);
  focusCellStart(newRow.cells[0]);
  afterTableChange(ctx.table, 'إدراج صف أعلى');
  toast('أُدرج صف أعلى.');
}

function tableAddColLeft() {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const table = ctx.table;
  const grid = getTableGrid(table);
  const slot = tableSlotOf(grid, ctx.cell);
  if (!slot) return;
  if ((grid.map[0] || []).length >= 12) return toast('الحد الأقصى ١٢ عمودًا.', 'error');
  const col = slot.c;
  markTableEdit();
  grid.rows.forEach((tr, r) => {
    const here = (grid.map[r] || [])[col];
    /* خلية مدموجة بدأت قبل العمود وتغطيه: تتسع بدل إنشاء خلية مكررة */
    if (here && here.c < col && here.cs > 1) {
      here.cell.colSpan = Math.min(12, here.cs + 1);
      return;
    }
    const n = document.createElement(tr.parentElement.tagName === 'THEAD' ? 'th' : 'td');
    n.innerHTML = '<br>';
    const before = Array.from(tr.cells).find(cell => {
      const pos = tableSlotOf(grid, cell);
      return pos && pos.c >= col;
    });
    if (before) before.before(n); else tr.appendChild(n);
  });
  focusCellStart(ctx.cell);
  afterTableChange(table, 'إدراج عمود يسار');
  toast('أُدرج عمود يسار.');
}

function numericTextValue(text) {
  let t = normalizeTableDigits(String(text || ''))
    .replace(/[٬,\s]/g, '')
    .replace(/[%٪]/g, '');
  if (!/[0-9]/.test(t)) return null;
  t = t.replace(/[^0-9.+-]/g, '');
  const n = Number(t);
  return isFinite(n) ? n : null;
}

function tableSort(dir) {
  const ctx = currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const table = ctx.table;
  if (table.querySelector('[rowspan],[colspan]')) {
    return toast('الفرز غير مدعوم مع الخلايا المدموجة — قسّم الخلايا أولًا.', 'error');
  }
  const grid = getTableGrid(table);
  const slot = tableSlotOf(grid, ctx.cell);
  if (!slot) return;
  const rows = Array.from(table.rows).filter(tr => tr.parentElement.tagName !== 'THEAD');
  if (rows.length < 2) return toast('لا توجد صفوف كافية للفرز.', 'error');
  const host = rows[0].parentElement;
  const col = slot.c;
  const keyOf = tr => {
    const cell = tr.cells[col];
    return cell ? (cell.textContent || '').replace(/\s+/g, ' ').trim() : '';
  };
  const keys = rows.map(keyOf);
  const numericKeys = keys.map(numericTextValue);
  const numeric = keys.some(k => k !== '') && keys.every((k, i) => k === '' || numericKeys[i] !== null);
  const decorated = rows.map((tr, i) => ({ tr, i, key: keys[i], num: numericKeys[i] }));
  decorated.sort((a, b) => {
    let cmp;
    if (numeric) cmp = (a.num == null ? 0 : a.num) - (b.num == null ? 0 : b.num);
    else cmp = a.key.localeCompare(b.key, 'ar');
    if (dir === 'desc') cmp = -cmp;
    return cmp || a.i - b.i;
  });
  markTableEdit();
  decorated.forEach(item => host.appendChild(item.tr));
  afterTableChange(table, dir === 'desc' ? 'فرز تنازلي' : 'فرز تصاعدي');
  toast(dir === 'desc' ? 'فُرزت الصفوف تنازليًا.' : 'فُرزت الصفوف تصاعديًا.');
}

function tableApplyCellProps() {
  const ctx = cellPropsCtx && cellPropsCtx.table.isConnected ? cellPropsCtx : currentTableCtx();
  if (!ctx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const table = ctx.table;
  const sel = window.getSelection();
  const range = sel && sel.rangeCount ? sel.getRangeAt(0) : ctx.range;
  let cells = tableCellsInSelection(table, range);
  if (!cells.length) cells = [ctx.cell];
  const margin = $('#cellMarginSelect') ? $('#cellMarginSelect').value : 'keep';
  const dir = $('#cellDirSelect') ? $('#cellDirSelect').value : 'keep';
  if (margin === 'keep' && dir === 'keep') {
    toast('اختر خاصية واحدة على الأقل.');
    return;
  }
  markTableEdit();
  cells.forEach(cell => {
    if (margin !== 'keep') {
      removeClassPrefix(cell, 'cm-');
      cell.classList.add('cm-' + margin);
    }
    if (dir !== 'keep') {
      removeClassPrefix(cell, 'cd-');
      cell.classList.add('cd-' + dir);
    }
  });
  afterTableChange(table, 'خصائص الخلية');
  toast('طُبّقت خصائص الخلية على ' + toAr(cells.length) + ' خلية.');
}

function parseCellRef(ref) {
  const m = /^([A-Za-z]+)(\d+)$/.exec(normalizeTableDigits(String(ref || '')).trim());
  if (!m) return null;
  const letters = m[1].toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    const code = letters.charCodeAt(i);
    if (code < 65 || code > 90) return null;
    col = col * 26 + (code - 64);
  }
  return { r: Number(m[2]) - 1, c: col - 1 };
}

function cellAtPosition(table, r, c) {
  if (r < 0 || c < 0) return null;
  const grid = getTableGrid(table);
  const slot = (grid.map[r] || [])[c];
  return slot ? slot.cell : null;
}

function formulaValues(table, arg, cell) {
  const upper = String(arg || '').trim().toUpperCase();
  const grid = getTableGrid(table);
  const slot = tableSlotOf(grid, cell);
  if (!slot) return [];
  if (upper === 'ABOVE' || upper === 'LEFT') {
    const values = [];
    const seen = new Set();
    if (upper === 'ABOVE') {
      for (let r = slot.r - 1; r >= 0; r--) {
        const here = (grid.map[r] || [])[slot.c];
        if (!here || seen.has(here.cell)) continue;
        seen.add(here.cell);
        const v = numericCellValue(here.cell);
        if (v === null) break;
        values.push(v);
      }
    } else {
      for (let c = slot.c - 1; c >= 0; c--) {
        const here = (grid.map[slot.r] || [])[c];
        if (!here || seen.has(here.cell)) continue;
        seen.add(here.cell);
        const v = numericCellValue(here.cell);
        if (v === null) break;
        values.push(v);
      }
    }
    return values.reverse();
  }
  const values = [];
  const seenCells = new Set();
  const pushCell = target => {
    if (!target || seenCells.has(target)) return;
    seenCells.add(target);
    const v = numericCellValue(target);
    if (v !== null) values.push(v);
  };
  upper.split(',').forEach(part => {
    const piece = part.trim();
    if (!piece) return;
    const bounds = piece.split(':');
    if (bounds.length === 2) {
      const a = parseCellRef(bounds[0]);
      const b = parseCellRef(bounds[1]);
      if (!a || !b) return;
      const r1 = Math.min(a.r, b.r), r2 = Math.max(a.r, b.r);
      const c1 = Math.min(a.c, b.c), c2 = Math.max(a.c, b.c);
      for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) pushCell(cellAtPosition(table, r, c));
      }
    } else {
      const p = parseCellRef(piece);
      if (p) pushCell(cellAtPosition(table, p.r, p.c));
    }
  });
  return values;
}

function evaluateTableFormula(expr, table, cell) {
  let source = String(expr || '').trim().replace(/^=/, '').trim();
  const call = /^([A-Za-z]+)\s*\((.*)\)$/.exec(source);
  if (!call) {
    const ref = parseCellRef(source);
    if (!ref) return null;
    const target = cellAtPosition(table, ref.r, ref.c);
    return target ? numericCellValue(target) : null;
  }
  const fn = call[1].toUpperCase();
  const values = formulaValues(table, call[2], cell);
  if (fn === 'COUNT') return values.length;
  if (fn === 'SUM') return values.length ? values.reduce((a, b) => a + b, 0) : 0;
  if (!values.length) return null;
  if (fn === 'AVERAGE') return values.reduce((a, b) => a + b, 0) / values.length;
  if (fn === 'MAX') return Math.max.apply(null, values);
  if (fn === 'MIN') return Math.min.apply(null, values);
  return null;
}

function setCellValue(cell, text) {
  cell.textContent = text;
  focusCellStart(cell);
  const range = document.createRange();
  range.selectNodeContents(cell);
  range.collapse(false);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

function openTableFormulaDialog() {
  formulaCtx = currentTableCtx();
  if (!formulaCtx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const dialog = $('#formulaDialog');
  const input = $('#formulaInput');
  if (input && !input.value) input.value = '=SUM(ABOVE)';
  if (!dialog) return;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  if (input) setTimeout(() => { input.focus(); input.select(); }, 60);
}

function openToTextDialog() {
  toTextCtx = currentTableCtx();
  if (!toTextCtx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const dialog = $('#toTextDialog');
  if (!dialog) return;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

function openCellPropsDialog() {
  cellPropsCtx = currentTableCtx();
  if (!cellPropsCtx) return toast('ضع المؤشر داخل خلية جدول أولًا.', 'error');
  const dialog = $('#cellPropsDialog');
  if (!dialog) return;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

function closeTableMore() {
  if (!tableMoreEl || tableMoreEl.hidden) return;
  tableMoreEl.hidden = true;
  const btn = tableBarEl && tableBarEl.querySelector('[data-table-act="more"]');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function openTableMore() {
  if (!tableMoreEl || !tableBarEl) return;
  if (!tableMoreEl.hidden) { closeTableMore(); return; }
  const btn = tableBarEl.querySelector('[data-table-act="more"]');
  if (!btn) return;
  tableMoreEl.hidden = false;
  const rect = btn.getBoundingClientRect();
  const width = tableMoreEl.offsetWidth || 308;
  const height = tableMoreEl.offsetHeight || 320;
  /* في RTL يكون زر «⋯» قريبًا من يسار الشريط، فمحاذاة يمين اللوحة إلى يمين الزر
     تدفعها خارج الشاشة — نفتحها حينها من يسار الزر باتجاه الداخل */
  let left = rect.right - width;
  if (left < 10) left = rect.left;
  left = Math.max(10, Math.min(window.innerWidth - width - 10, left));
  let top = rect.bottom + 6;
  const spaceBelow = window.innerHeight - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  let maxH = 0;
  if (spaceBelow >= Math.min(height, 260) || spaceBelow >= spaceAbove) {
    maxH = Math.max(160, spaceBelow);
  } else {
    maxH = Math.max(160, spaceAbove);
    top = Math.max(10, rect.top - Math.min(height, maxH) - 6);
  }
  tableMoreEl.style.maxHeight = maxH + 'px';
  tableMoreEl.style.overflowY = 'auto';
  tableMoreEl.style.left = left + 'px';
  tableMoreEl.style.top = top + 'px';
  btn.setAttribute('aria-expanded', 'true');
}

if (tableMoreEl) {
  tableMoreEl.addEventListener('mousedown', event => {
    if (event.target.closest('button')) event.preventDefault();
  });
  tableMoreEl.addEventListener('click', event => {
    const btn = event.target.closest('[data-table2]');
    if (!btn) return;
    const act = btn.dataset.table2;
    runTable2Action(act);
    closeTableMore();
  });
}

document.addEventListener('click', event => {
  if (!tableMoreEl || tableMoreEl.hidden) return;
  if (tableMoreEl.contains(event.target)) return;
  if (event.target.closest && event.target.closest('[data-table-act="more"]')) return;
  closeTableMore();
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && tableMoreEl && !tableMoreEl.hidden) closeTableMore();
});

(function wireFormulaDialog() {
  const dialog = $('#formulaDialog');
  const apply = $('#formulaApplyBtn');
  if (!dialog || !apply) return;
  apply.addEventListener('click', () => {
    const ctx = formulaCtx && formulaCtx.table.isConnected ? formulaCtx : currentTableCtx();
    if (!ctx) { toast('ضع المؤشر داخل خلية جدول أولًا.', 'error'); return; }
    const input = $('#formulaInput');
    const expr = input ? input.value : '';
    const value = evaluateTableFormula(expr, ctx.table, ctx.cell);
    if (value === null || !isFinite(value)) {
      toast('تعذّر حساب الصيغة — تحقق من الأرقام والمراجع.', 'error');
      return;
    }
    const rounded = Math.round(value * 100) / 100;
    markTableEdit();
    setCellValue(ctx.cell, toAr(rounded));
    afterTableChange(ctx.table, 'صيغة جدول');
    dialog.close();
    toast('النتيجة: ' + toAr(rounded));
  });
  const chips = $('#formulaChips');
  if (chips) {
    chips.addEventListener('click', event => {
      const chip = event.target.closest('[data-formula]');
      if (!chip) return;
      const input = $('#formulaInput');
      if (input) { input.value = chip.dataset.formula; input.focus(); }
    });
  }
})();

(function wireToTextDialog() {
  const dialog = $('#toTextDialog');
  const apply = $('#toTextApplyBtn');
  if (!dialog || !apply) return;
  apply.addEventListener('click', () => {
    const ctx = toTextCtx && toTextCtx.table.isConnected ? toTextCtx : currentTableCtx();
    if (!ctx) { toast('الجدول لم يعد موجودًا.', 'error'); return; }
    const value = $('#toTextSep') ? $('#toTextSep').value : 'tab';
    const map = { tab: '\t', comma: ', ', semicolon: '; ', space: ' ', newline: '\n' };
    dialog.close();
    tableToText(map[value] || '\t', ctx.table);
  });
})();

(function wireCellPropsDialog() {
  const dialog = $('#cellPropsDialog');
  const apply = $('#cellPropsApplyBtn');
  if (!dialog || !apply) return;
  apply.addEventListener('click', () => {
    tableApplyCellProps();
    dialog.close();
  });
})();

const TABLE_BLOCK_TAGS = new Set(['P','DIV','LI','UL','OL','H1','H2','H3','H4','H5','H6','BLOCKQUOTE','PRE','TR','SECTION','ARTICLE','HEADER','FOOTER','TABLE']);

/* أسطر النص المحدد مع الحفاظ على فواصل Tab وأسطر الفقرات (Range.toString يدمجها) */
function selectedLines(range) {
  const frag = range.cloneContents();
  let out = '';
  const walk = node => {
    if (node.nodeType === 3) { out += node.nodeValue; return; }
    if (node.nodeType !== 1) return;
    const tag = node.tagName;
    if (tag === 'BR') { out += '\n'; return; }
    const isBlock = TABLE_BLOCK_TAGS.has(tag);
    if (isBlock && out && out.charAt(out.length - 1) !== '\n') out += '\n';
    Array.prototype.forEach.call(node.childNodes, walk);
    if (isBlock && out.charAt(out.length - 1) !== '\n') out += '\n';
  };
  Array.prototype.forEach.call(frag.childNodes, walk);
  return out.replace(/\u00a0/g, ' ').split('\n').map(l => l.trim()).filter(l => l !== '');
}

function splitDelimitedRows(text) {  let lines = String(text || '').replace(/\r/g, '').split('\n').filter(l => l.trim() !== '');
  if (!lines.length) return null;
  let sep = null;
  if (lines.some(l => l.indexOf('\t') !== -1)) sep = '\t';
  else if (lines.some(l => l.indexOf('|') !== -1)) sep = '|';
  let rows = lines.map(line => {
    if (!sep) return [line.trim()];
    const parts = line.split(sep);
    if (sep === '|') {
      if (parts.length && parts[0].trim() === '') parts.shift();
      if (parts.length && parts[parts.length - 1].trim() === '') parts.pop();
    }
    return parts.map(p => p.trim());
  });
  rows = rows.filter(row => !(row.length && row.every(c => /^:?-{3,}:?$/.test(c))));
  if (!rows.length) return null;
  const width = Math.max.apply(null, rows.map(r => r.length));
  if (width > 12) rows = rows.map(r => r.slice(0, 12));
  if (rows.length > 60) rows = rows.slice(0, 60);
  return rows.map(r => {
    const copy = r.slice();
    while (copy.length < Math.min(12, width)) copy.push('');
    return copy;
  });
}

function gridToTableHtml(rows) {
  if (!rows || !rows.length) return '';
  const width = rows[0].length;
  const withHead = rows.length > 1;
  let html = '<table class="doc-table doc-table-band tbl-navy align-right tbl-fit-page">';
  let start = 0;
  if (withHead) {
    html += '<thead><tr>';
    for (let c = 0; c < width; c++) html += '<th>' + (esc(rows[0][c]) || '<br>') + '</th>';
    html += '</tr></thead>';
    start = 1;
  }
  html += '<tbody>';
  for (let r = start; r < rows.length; r++) {
    html += '<tr>';
    for (let c = 0; c < width; c++) {
      const text = rows[r][c];
      html += '<td>' + (text ? esc(text) : '<br>') + '</td>';
    }
    html += '</tr>';
  }
  return html + '</tbody></table><p><br></p>';
}

function textSelectionToTable() {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return toast('حدد النص المطلوب تحويله أولًا.', 'error');
  const range = sel.getRangeAt(0);
  if (range.collapsed) return toast('حدد النص المطلوب تحويله أولًا.', 'error');
  const body = bodyFromNode(range.commonAncestorContainer);
  if (!body || !docCanvas.contains(body)) return toast('حدد نصًا داخل المستند.', 'error');
  const rows = splitDelimitedRows(selectedLines(range).join('\n'));
  if (!rows || !rows.length) return toast('تعذّر تحليل النص. استخدم أسطرًا أو فواصل Tab أو |.', 'error');
  const html = gridToTableHtml(rows);
  if (!html) return;
  lastRange = range.cloneRange();
  insertHtml(html);
  toast('حُوّل النص إلى جدول ' + toAr(rows.length) + '×' + toAr(rows[0].length) + '.');
  requestAnimationFrame(updateTableBar);
}

function updateTableBar() {
  if (!tableBarEl) return;
  const ctx = currentTableCtx();
  if (!ctx) {
    tableBarEl.hidden = true;
    closeTableMore();
    return;
  }
  tableBarEl.hidden = false;
  if (cellAlignSelectEl) {
    const found = TABLE_ALIGN_CLASSES.find(k => ctx.cell.classList.contains('ca-' + k));
    cellAlignSelectEl.value = found || 'default';
  }
  const headBtn = tableBarEl.querySelector('[data-table-act="head"]');
  if (headBtn) {
    const on = !!ctx.table.tHead;
    headBtn.classList.toggle('on', on);
    headBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}

function runTable2Action(act) {
  if (act === 'row-add-above') tableAddRowAbove();
  else if (act === 'row-add') tableAddRow();
  else if (act === 'col-add-left') tableAddColLeft();
  else if (act === 'col-add') tableAddCol();
  else if (act === 'sum' || act === 'avg') tableInsertFormula(act);
  else if (act === 'formula') openTableFormulaDialog();
  else if (act === 'sort-asc') tableSort('asc');
  else if (act === 'sort-desc') tableSort('desc');
  else if (act === 'props') openCellPropsDialog();
  else if (act === 'totext-options') openToTextDialog();
  else if (act === 'formula-help') toast('الصيغ المدعومة: SUM / AVERAGE / COUNT / MAX / MIN مع ABOVE أو LEFT أو نطاق B2:B5.');
}

if (tableBarEl) {
  tableBarEl.addEventListener('mousedown', event => {
    if (event.target.closest('button')) event.preventDefault();
  });
  tableBarEl.addEventListener('click', event => {
    const trigger = event.target.closest('[data-table-menu]');
    if (trigger) {
      const wrap = trigger.closest('.tbl-menu-wrap');
      const open = wrap && wrap.classList.toggle('menu-open');
      $$('.tbl-menu-wrap.menu-open', tableBarEl).forEach(w => { if (w !== wrap) w.classList.remove('menu-open'); });
      trigger.setAttribute('aria-expanded', String(!!open));
      return;
    }
    const btn2 = event.target.closest('button[data-table2]');
    if (btn2) { runTable2Action(btn2.dataset.table2); return; }
    const btn = event.target.closest('button[data-table-act]');
    if (!btn) return;
    $$('.tbl-menu-wrap.menu-open', tableBarEl).forEach(w => w.classList.remove('menu-open'));
    const act = btn.dataset.tableAct;
    if (act === 'row-add') tableAddRow();
    else if (act === 'row-del') tableDeleteRow();
    else if (act === 'col-add') tableAddCol();
    else if (act === 'col-del') tableDeleteCol();
    else if (act === 'merge') tableMergeCells();
    else if (act === 'split') tableSplitCell();
    else if (act === 'head') tableToggleHead();
    else if (act === 'sum' || act === 'avg') tableInsertFormula(act);
    else if (act === 'fit') tableCycleFit();
    else if (act === 'equal') tableDistributeCols();
    else if (act === 'totext') tableToText();
    else if (act === 'more') openTableMore();
    else if (act === 'delete') tableDeleteSelf();
  });
}

document.addEventListener('click', event => {
  if (!tableBarEl || tableBarEl.hidden) return;
  if (!event.target || typeof event.target.closest !== 'function') return;
  if (event.target.closest('#tableBar')) return;
  $$('.tbl-menu-wrap.menu-open', tableBarEl).forEach(w => w.classList.remove('menu-open'));
});

if (cellAlignSelectEl) {
  cellAlignSelectEl.addEventListener('change', () => {
    tableAlignCells(cellAlignSelectEl.value);
    updateTableBar();
  });
}

document.addEventListener('selectionchange', () => {
  clearTimeout(tableBarTimer);
  tableBarTimer = setTimeout(updateTableBar, 90);
});

/* ---------- الصور ---------- */
let pendingImage = '';

function resetImageDialog() {
  pendingImage = '';
  imageFile.value = '';
  imageAlt.value = '';
  imageCaption.value = '';
  imageSize.value = 'md';
  imageAlign.value = 'center';
  if (imageFrame) imageFrame.value = 'thin';
  imagePreview.hidden = true;
  const preview = imagePreview.querySelector('img');
  if (preview) preview.removeAttribute('src');
  imageInsertBtn.disabled = true;
}

function openImageDialog() {
  resetImageDialog();
  imageDialog.showModal();
  setTimeout(() => imageFile.focus(), 60);
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxSide = 1600;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        if (scale >= 1 && dataUrl.length < 650000) { resolve(dataUrl); return; }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let out = canvas.toDataURL('image/jpeg', 0.84);
        if (out.length > 900000) out = canvas.toDataURL('image/jpeg', 0.68);
        resolve(out);
      };
      img.onerror = () => reject(new Error('bad-image'));
      img.src = dataUrl;
    };
    reader.onerror = () => reject(reader.error || new Error('read-failed'));
    reader.readAsDataURL(file);
  });
}

imageFile.addEventListener('change', async () => {
  const file = imageFile.files && imageFile.files[0];
  if (!file) return;
  if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) {
    toast('صيغة الصورة غير مدعومة. استخدم PNG أو JPG أو WebP.', 'error');
    imageFile.value = '';
    return;
  }
  if (file.size > 12 * 1024 * 1024) {
    toast('حجم الصورة كبير جدًا (الحد ١٢ ميجابايت).', 'error');
    imageFile.value = '';
    return;
  }
  try {
    pendingImage = await compressImage(file);
    const preview = imagePreview.querySelector('img');
    preview.src = pendingImage;
    imagePreview.hidden = false;
    imageInsertBtn.disabled = false;
    if (!imageAlt.value) imageAlt.value = file.name.replace(/\.[^.]+$/, '').slice(0, 120);
  } catch (err) {
    pendingImage = '';
    imageInsertBtn.disabled = true;
    toast('تعذّرت قراءة الصورة. جرّب صورة أخرى.', 'error');
  }
});

imageInsertBtn.addEventListener('click', () => {
  if (!pendingImage) {
    toast('اختر صورة أولًا.', 'error');
    imageFile.focus();
    return;
  }
  const size = imageSize.value || 'md';
  const align = imageAlign.value || 'center';
  const frame = (imageFrame && imageFrame.value) || 'thin';
  const alt = imageAlt.value.trim();
  const caption = imageCaption.value.trim();
  const html = '<figure class="doc-figure img-' + size + ' img-' + align + ' img-frame-' + frame + '">' +
    '<img src="' + pendingImage + '" alt="' + esc(alt) + '">' +
    (caption ? '<figcaption>' + esc(caption) + '</figcaption>' : '') +
    '</figure><p><br></p>';
  insertHtml(html);
  imageDialog.close();
  pendingImage = '';
  toast('أُدرجت الصورة. يمكنك تعديل تعليقها أو حذفها كأي عنصر.');
});

/* ---------- الرموز العلمية ---------- */
const SYMBOLS = {
  math: ['±','×','÷','≠','≈','≤','≥','∞','∑','∏','∫','∂','√','∛','∜','%','‰','π','θ','°','′','″','∠','⊥','∥','∴','∵','∀','∃','∇','⊕','⊗'],
  physics: ['α','β','γ','δ','λ','μ','Ω','ω','ħ','ℏ','Å','eV','J','N','W','Pa','Hz','K','A','V','F','C','T','Ω⁻¹','m/s','m/s²','N·m','J·s','kg·m²'],
  chem: ['⇌','⇄','→','↑','↓','Δ','⚗','⌬','H₂O','CO₂','O₂','N₂','NaCl','pH','(aq)','(s)','(l)','(g)','²','³','⁺','⁻','°','‰','mol','M','Kₐ','Kᵦ'],
  greek: ['α','β','γ','δ','ε','ζ','η','θ','ι','κ','λ','μ','ν','ξ','π','ρ','σ','τ','υ','φ','χ','ψ','ω','Γ','Δ','Θ','Λ','Ξ','Π','Σ','Φ','Ψ','Ω'],
  set: ['∈','∉','⊂','⊃','⊆','⊇','∪','∩','∅','ℕ','ℤ','ℚ','ℝ','ℂ','∀','∃','∧','∨','¬','≡','⊻','⊼','≅','∼'],
  units: ['m','kg','s','A','K','mol','cd','Hz','N','Pa','J','W','C','V','F','Ω','S','T','H','lm','lx','Bq','Gy','Sv','kat','rad','sr','°C']
};
let symbolCat = 'math';

function renderSymbolGrid() {
  if (!symbolGrid) return;
  symbolGrid.innerHTML = (SYMBOLS[symbolCat] || []).map(sym =>
    '<button class="symbol-btn" type="button" data-sym="' + esc(sym) + '" title="' + esc(sym) + '">' + esc(sym) + '</button>'
  ).join('');
}

function openSymbolDialog() {
  symbolCat = 'math';
  if (symbolTabs) $$('.symbol-tab', symbolTabs).forEach(t => t.classList.toggle('active', t.dataset.cat === 'math'));
  renderSymbolGrid();
  symbolDialog.showModal();
}

if (symbolTabs) {
  symbolTabs.addEventListener('click', event => {
    const tab = event.target.closest('.symbol-tab');
    if (!tab) return;
    symbolCat = tab.dataset.cat;
    $$('.symbol-tab', symbolTabs).forEach(t => t.classList.toggle('active', t === tab));
    renderSymbolGrid();
  });
}
if (symbolGrid) {
  symbolGrid.addEventListener('click', event => {
    const btn = event.target.closest('[data-sym]');
    if (!btn) return;
    insertHtml(esc(btn.dataset.sym));
    toast('أُدرج الرمز ' + btn.dataset.sym);
  });
}

/* ---------- الملاحظات ---------- */
const NOTE_KINDS = {
  info: { icon: 'i', label: 'معلومة' },
  tip: { icon: '★', label: 'نصيحة' },
  warn: { icon: '⚠', label: 'تنبيه' },
  danger: { icon: '✖', label: 'خطأ شائع' },
  idea: { icon: '✦', label: 'فكرة' }
};
let noteKindValue = 'info';

function openNoteDialog() {
  noteKindValue = 'info';
  if (noteKindGrid) $$('.note-kind', noteKindGrid).forEach(b => b.classList.toggle('active', b.dataset.kind === 'info'));
  noteTitle.value = '';
  noteBody.value = '';
  noteDialog.showModal();
  setTimeout(() => noteTitle.focus(), 60);
}

if (noteKindGrid) {
  noteKindGrid.addEventListener('click', event => {
    const kind = event.target.closest('.note-kind');
    if (!kind) return;
    noteKindValue = kind.dataset.kind;
    $$('.note-kind', noteKindGrid).forEach(b => b.classList.toggle('active', b === kind));
  });
}

noteInsertBtn.addEventListener('click', () => {
  const meta = NOTE_KINDS[noteKindValue] || NOTE_KINDS.info;
  const title = noteTitle.value.trim() || meta.label;
  const bodyText = noteBody.value.trim() || 'اكتب نص الملاحظة هنا...';
  const html = '<div class="note note-' + noteKindValue + '">' +
    '<div class="note-head"><span class="nk-ico">' + meta.icon + '</span>' + esc(title) + '</div>' +
    '<p>' + esc(bodyText) + '</p></div><p><br></p>';
  insertHtml(html);
  noteDialog.close();
  toast('أُدرجت الملاحظة.');
});

/* ---------- المسائل العلمية ---------- */
function openProblemDialog() {
  problemGiven.value = '';
  problemRequired.value = '';
  problemLaw.value = '';
  problemSolution.value = '';
  problemDialog.showModal();
  setTimeout(() => problemGiven.focus(), 60);
}

problemInsertBtn.addEventListener('click', () => {
  const given = problemGiven.value.trim();
  const required = problemRequired.value.trim();
  const law = problemLaw.value.trim();
  const solution = problemSolution.value.trim();
  let rows = '';
  if (given) rows += '<div class="pb-row given"><b>المعطيات</b><span>' + esc(given) + '</span></div>';
  if (required) rows += '<div class="pb-row required"><b>المطلوب</b><span>' + esc(required) + '</span></div>';
  if (law) rows += '<div class="pb-row law"><b>القانون</b><span dir="ltr">' + esc(law) + '</span></div>';
  if (solution) rows += '<div class="pb-row steps solution"><b>الحل</b><span>' + esc(solution) + '</span></div>';
  if (!rows) rows = '<div class="pb-row"><span>اكتب تفاصيل المسألة هنا...</span></div>';
  const html = '<div class="problem-box">' +
    '<div class="pb-head"><span class="pb-tag">مسألة</span> مسألة محلولة خطوة بخطوة</div>' +
    '<div class="pb-body">' + rows + '</div></div><p><br></p>';
  insertHtml(html);
  problemDialog.close();
  toast('أُدرجت المسألة.');
});

/* ---------- السؤال والجواب ---------- */
let qaEditingItem = null;
let qaLastField = null;
const QA_MAX = 400;

/* توافق خلفي: الاختبارات والأكواد القديمة تكتب #qaAnswer.value */
function qaBindValue(el) {
  try {
    Object.defineProperty(el, 'value', {
      configurable: true,
      get() { return el.innerText || ''; },
      set(value) { el.textContent = value == null ? '' : String(value); }
    });
  } catch (err) { /* ignore */ }
}
qaBindValue(qaQuestion);
qaBindValue(qaAnswer);

[qaQuestion, qaAnswer].forEach(field => {
  ['focus', 'mouseup', 'keyup', 'input'].forEach(type => {
    field.addEventListener(type, () => { qaLastField = field; });
  });
});

function qaTargetField() {
  if (qaLastField && qaDialog.contains(qaLastField)) return qaLastField;
  return qaQuestion;
}

/* يعيد المؤشر إلى نهاية محتوى عنصر (بعد نقل بند في القائمة) */
function qaCaretTo(el) {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

/* تداخل/إرجاع بند القائمة عبر Tab و Shift+Tab داخل محرّر الإجابة */
function qaListIndent(field, dir) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  let node = sel.getRangeAt(0).startContainer;
  if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
  if (!node || !node.closest) return false;
  const li = node.closest('li');
  if (!li || !field.contains(li)) return false;
  const list = li.parentElement;
  if (!list || (list.tagName !== 'OL' && list.tagName !== 'UL')) return false;

  if (dir > 0) {
    /* تداخل: يصبح البند قائمة فرعية داخل البند السابق */
    const prev = li.previousElementSibling;
    if (!prev || prev.tagName !== 'LI') return true;
    let sub = null;
    for (let c = prev.firstElementChild; c; c = c.nextElementSibling) {
      if (c.tagName === 'OL' || c.tagName === 'UL') { sub = c; break; }
    }
    if (!sub) {
      sub = document.createElement(list.tagName.toLowerCase());
      prev.appendChild(sub);
    }
    sub.appendChild(li);
  } else {
    /* إرجاع: يخرج البند ليصبح شقيقاً لبند القائمة الأم */
    const parentLi = list.parentElement ? list.parentElement.closest('li') : null;
    if (!parentLi) return true;
    const parentList = parentLi.parentElement;
    parentList.insertBefore(li, parentLi.nextSibling);
    if (!list.querySelector('li')) list.remove();
  }
  qaCaretTo(li);
  return true;
}

/* أنماط الترقيم المسموح بها عند الحفظ (تُحفظ كـ list-style-type فقط) */
const QA_LIST_STYLES = ['arabic-indic', 'arabic-letter', 'arabic-word', 'lower-roman', 'lower-alpha', 'decimal'];

/* ينظّف محتوى المحرّر: يسمح بالتنسيق الداخلي فقط ويحذف أي وسوم خطرة */
function qaSanitize(html, inlineOnly) {
  const box = document.createElement('div');
  box.innerHTML = String(html || '');
  box.querySelectorAll('script,style,iframe,object,embed,link,meta,img,svg,video,audio,form,input,button,textarea,select').forEach(node => node.remove());
  const inlineTags = ['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'SPAN'];
  const allowed = inlineOnly ? inlineTags : inlineTags.concat(['OL', 'UL', 'LI', 'P', 'DIV']);
  Array.prototype.slice.call(box.querySelectorAll('*')).forEach(node => {
    if (!box.contains(node)) return;
    if (allowed.indexOf(node.tagName) < 0) {
      const parent = node.parentNode;
      while (node.firstChild) parent.insertBefore(node.firstChild, node);
      node.remove();
      return;
    }
    Array.prototype.slice.call(node.attributes).forEach(attr => {
      if (attr.name === 'class') {
        const keep = String(node.className || '').split(/\s+/).filter(name => /^(tc|hl)-/.test(name));
        if (keep.length) node.className = keep.join(' ');
        else node.removeAttribute('class');
      } else if (attr.name === 'style') {
        /* نحفظ نمط الترقيم المختار فقط، ونحذف أي تنسيق آخر */
        const m = /list-style-type\s*:\s*([a-z-]+)/i.exec(attr.value);
        const val = m ? m[1].toLowerCase() : '';
        if (node.tagName === 'OL' && QA_LIST_STYLES.indexOf(val) >= 0) {
          node.setAttribute('style', 'list-style-type:' + val);
        } else {
          node.removeAttribute('style');
        }
      } else if (attr.name !== 'dir') {
        node.removeAttribute(attr.name);
      }
    });
    if (node.tagName === 'SPAN' && !node.className) {
      const parent = node.parentNode;
      while (node.firstChild) parent.insertBefore(node.firstChild, node);
      node.remove();
    }
  });
  if (inlineOnly) {
    Array.prototype.slice.call(box.querySelectorAll('ol,ul,li,p,div')).forEach(node => {
      if (!box.contains(node)) return;
      const parent = node.parentNode;
      while (node.firstChild) parent.insertBefore(node.firstChild, node);
      parent.insertBefore(document.createTextNode(' '), node);
      node.remove();
    });
    box.querySelectorAll('br').forEach(br => br.replaceWith(document.createTextNode(' ')));
  } else {
    box.querySelectorAll('ol').forEach(ol => ol.classList.add('qa-points'));
  }
  return box;
}

/* يبني HTML الإجابة: القوائم تبقى كما هي، والنص العادي يبقى فقرة واحدة */
function qaAnswerHtml(box) {
  if (box.childNodes.length === 1 && box.firstChild.nodeType === 3 && box.firstChild.textContent.indexOf('\n') >= 0) {
    const lines = box.firstChild.textContent.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (lines.length > 1) {
      return '<ol class="qa-points">' + lines.map(line => '<li>' + esc(line) + '</li>').join('') + '</ol>';
    }
  }
  const html = box.innerHTML.trim();
  if (!html) return '';
  if (box.querySelector('ol,ul')) return html;
  if (/<(?:div|p|li)[\s>]/i.test(html)) return '<div class="qa-a-text">' + html + '</div>';
  return '<span class="qa-a-text">' + html + '</span>';
}

function qaInnerHtml(questionHtml, answerHtml) {
  return '<div class="qa-q"><span class="qa-badge">س</span><span class="qa-q-text">' + questionHtml + '</span></div>' +
    '<div class="qa-a"><span class="qa-badge gw">ج</span>' +
    (answerHtml || '<span class="qa-a-text">اكتب الإجابة هنا...</span>') + '</div>';
}

function qaSetMode(editing) {
  const heading = qaDialog.querySelector('.dialog-head h2');
  const sub = qaDialog.querySelector('.dialog-head p');
  const label = $('#qaInsertLabel');
  if (heading) heading.textContent = editing ? 'تعديل سؤال وجواب' : 'إدراج سؤال وجواب';
  if (sub) sub.textContent = editing
    ? 'عدّل نص السؤال أو الإجابة ثم اضغط «حفظ التعديل» — يبقى ترقيم السؤال كما هو.'
    : 'أضف سؤالًا بتصميم أكاديمي مميز. يُرقَّم كل سؤال تلقائيًا (س١، س٢…) ويُعاد الترقيم عند الحذف أو الإضافة.';
  if (label) label.textContent = editing ? 'حفظ التعديل' : 'إدراج السؤال';
}

function openQaDialog(item) {
  qaEditingItem = item || null;
  qaLastField = qaQuestion;
  qaQuestion.innerHTML = '';
  qaAnswer.innerHTML = '';
  if (item) {
    const qBox = item.querySelector('.qa-q');
    let qHtml = '';
    if (qBox) {
      qHtml = Array.prototype.slice.call(qBox.children)
        .filter(el => !el.classList.contains('qa-badge'))
        .map(el => el.outerHTML).join('');
    } else {
      const first = item.querySelector('p');
      if (first) {
        const clone = first.cloneNode(true);
        const strong = clone.querySelector('strong');
        if (strong) strong.remove();
        qHtml = clone.innerHTML;
      }
    }
    const aBox = item.querySelector('.qa-a');
    let aHtml = '';
    if (aBox) {
      const clone = aBox.cloneNode(true);
      clone.querySelectorAll('.qa-badge').forEach(badge => badge.remove());
      aHtml = clone.innerHTML;
    } else {
      const ps = item.querySelectorAll('p');
      if (ps[1]) aHtml = ps[1].innerHTML;
    }
    qaQuestion.innerHTML = qaSanitize(qHtml, true).innerHTML;
    qaAnswer.innerHTML = qaSanitize(aHtml, false).innerHTML;
  }
  qaSetMode(!!item);
  qaDialog.showModal();
  setTimeout(() => qaQuestion.focus(), 60);
}

function openQaEditor(item) {
  if (!item || !item.isConnected) return;
  openQaDialog(item);
}

/* القائمة المرقّمة الحالية عند موضع المؤشر (إن وُجدت) */
function qaCurrentList() {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  let node = sel.getRangeAt(0).startContainer;
  if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
  if (!node || !node.closest) return null;
  return node.closest('ol, ul');
}

/* يغيّر نمط القائمة المرقّمة التي يقف عندها المؤشر دون إعادة بناء المحتوى */
function qaApplyListStyle(style) {
  const list = qaCurrentList();
  if (!list || list.tagName !== 'OL') return false;
  list.style.setProperty('list-style-type', style, 'important');
  return true;
}

/* شريط الأدوات المصغّر: يطبّق الأمر على آخر حقل استُخدم */
function qaExec(command) {
  const field = qaTargetField();
  field.focus();
  /* الترقيم للأسئلة المتعددة الأجزاء يكون في الإجابة؛ حقل السؤال نصّي بسيط */
  if ((command === 'insertOrderedList' || command === 'insertUnorderedList') && field === qaQuestion) {
    toast('الترقيم متاح في حقل الإجابة.', 'error');
    return;
  }
  try {
    if (command === 'insertOrderedList') {
      const styleEl = $('#qaListStyle');
      const listStyle = styleEl ? styleEl.value : 'arabic-indic';
      /* داخل قائمة مرقّمة: الزر يزيل الترقيم (تبديل)، والنمط يُغيّر من القائمة المنسدلة */
      const cur = qaCurrentList();
      if (cur && cur.tagName === 'OL') {
        document.execCommand(command, false, null);
        qaLastField = field;
        qaSyncToolbar();
        return;
      }
      /* وإلا حوّل السطر/التحديد إلى قائمة عبر المتصفح (يحفظ التنسيق ويفصل الأسطر) */
      document.execCommand(command, false, null);
      if (!qaApplyListStyle(listStyle)) {
        /* احتياط: سطر فارغ — أنشئ عنصراً فارغاً ليكتب فيه المستخدم */
        field.insertAdjacentHTML('beforeend',
          '<ol style="list-style-type:' + listStyle + ' !important;"><li><br></li></ol>');
      }
      qaLastField = field;
      qaSyncToolbar();
      return;
    }
    document.execCommand(command, false, null);
  } catch (err) { /* ignore */ }
  qaLastField = field;
  qaSyncToolbar();
}

function qaSyncToolbar() {
  if (!qaDialog || !qaDialog.open) return;
  $$('.qa-tb[data-qacmd]', qaDialog).forEach(btn => {
    if (['bold', 'italic', 'underline', 'strikeThrough', 'insertOrderedList', 'insertUnorderedList'].indexOf(btn.dataset.qacmd) < 0) return;
    let active = false;
    try { active = document.queryCommandState(btn.dataset.qacmd); } catch (err) { /* ignore */ }
    btn.classList.toggle('is-active', !!active);
  });
  /* مزامنة القائمة المنسدلة مع نمط القائمة التي يقف عندها المؤشر */
  const selEl = $('#qaListStyle');
  const cur = qaCurrentList();
  if (selEl && cur && cur.tagName === 'OL') {
    const st = cur.style.listStyleType;
    if (st && Array.prototype.some.call(selEl.options, o => o.value === st)) selEl.value = st;
  }
}

const qaToolbar = $('#qaToolbar');
if (qaToolbar) {
  qaToolbar.addEventListener('mousedown', event => {
    if (event.target.closest('button')) event.preventDefault();
  });
  qaToolbar.addEventListener('click', event => {
    const btn = event.target.closest('[data-qacmd]');
    if (!btn) return;
    qaExec(btn.dataset.qacmd);
  });
}
[qaQuestion, qaAnswer].forEach(field => {
  field.addEventListener('keyup', qaSyncToolbar);
  field.addEventListener('mouseup', qaSyncToolbar);
  /* Tab/Shift+Tab للتداخل والإرجاع داخل القوائم */
  field.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
    if (field !== qaAnswer) return;
    if (qaListIndent(field, event.shiftKey ? -1 : 1)) {
      event.preventDefault();
      qaSyncToolbar();
    }
  });
});

/* تغيير أسلوب الترقيم من القائمة المنسدلة يطبَّق فوراً على القائمة الحالية */
const qaListStyleEl = $('#qaListStyle');
if (qaListStyleEl) {
  qaListStyleEl.addEventListener('change', () => {
    if (!qaDialog || !qaDialog.open) return;
    if (qaApplyListStyle(qaListStyleEl.value)) qaSyncToolbar();
  });
}

qaInsertBtn.addEventListener('click', () => {
  const qBox = qaSanitize(qaQuestion.innerHTML, true);
  const qHtml = qBox.innerHTML.trim();
  const qText = qBox.textContent.replace(/\s+/g, ' ').trim();
  if (!qText) {
    toast('اكتب نص السؤال أولًا.', 'error');
    qaQuestion.focus();
    return;
  }
  if (qText.length > QA_MAX) {
    toast('نص السؤال أطول من ' + QA_MAX + ' حرفًا.', 'error');
    return;
  }
  const aBox = qaSanitize(qaAnswer.innerHTML, false);
  const aText = aBox.textContent.replace(/\s+/g, ' ').trim();
  if (aText.length > QA_MAX * 3) {
    toast('نص الإجابة طويل جدًا. اختصره قليلًا.', 'error');
    return;
  }
  const aHtml = qaAnswerHtml(aBox);
  if (qaEditingItem && qaEditingItem.isConnected) {
    const item = qaEditingItem;
    const doc = activeDoc();
    const body = item.closest('.paper-body');
    if (doc) markUndoState(doc);
    const handle = item.querySelector(':scope > .move-handle');
    const corner = item.querySelector(':scope > .rz-corner');
    item.innerHTML = qaInnerHtml(qHtml, aHtml);
    if (handle) item.prepend(handle);
    if (corner) item.appendChild(corner);
    item.classList.add('qa-exam');
    renumberQuestions();
    if (typeof renumberReferences === 'function') renumberReferences();
    if (body) syncBodyFromDom(body);
    if (doc) commitUndo(doc, 'تعديل سؤال');
    qaDialog.close();
    toast('تم حفظ تعديل السؤال.');
    return;
  }
  insertHtml('<div class="qa-item qa-exam">' + qaInnerHtml(qHtml, aHtml) + '</div><p><br></p>');
  qaDialog.close();
  toast('أُدرج السؤال والجواب. عدّله لاحقًا من زر ✎ في شريطه.');
});

/* ---------- تحريك وتحجيم وطبقات العناصر ---------- */
const MOVE_SELECTOR = '.paper-body figure,.paper-body .doc-table,.paper-body .shape,.paper-body .note,.paper-body .problem-box,.paper-body .qa-item,.paper-body .eq';
const LAYER_LABEL = { flow: 'داخل النص', behind: 'خلف النص', front: 'أمام النص' };
const clampN = v => Math.max(-3000, Math.min(3000, Number(v) || 0));

function barButtonsHtml(el) {
  const editBtn = el && el.classList.contains('qa-item')
    ? '<button class="hb hb-edit" type="button" data-act="edit" contenteditable="false" title="تعديل السؤال" aria-label="تعديل السؤال">✎</button>'
    : '';
  return '<button class="hb" type="button" data-act="move" contenteditable="false" aria-label="تحريك العنصر" title="اسحب لتحريك العنصر — نقرتان للإرجاع"><svg aria-hidden="true"><use href="#i-move"/></svg></button>' +
    '<button class="hb" type="button" data-act="minus" contenteditable="false" title="تقليل العرض" aria-label="تقليل عرض العنصر">−</button>' +
    '<button class="hb" type="button" data-act="plus" contenteditable="false" title="زيادة العرض" aria-label="زيادة عرض العنصر">+</button>' +
    '<button class="hb" type="button" data-act="size" contenteditable="false" title="العرض والارتفاع" aria-label="ضبط عرض وارتفاع العنصر">⤢</button>' +
    '<button class="hb" type="button" data-act="layer" contenteditable="false" title="أمام / خلف النص" aria-label="تغيير طبقة العنصر">⇅</button>' +
    '<button class="hb hb-copy" type="button" data-act="copy" contenteditable="false" title="نسخ العنصر" aria-label="نسخ العنصر"><svg aria-hidden="true"><use href="#i-copy"/></svg></button>' +
    '<button class="hb hb-dup" type="button" data-act="dup" contenteditable="false" title="تكرار العنصر هنا" aria-label="تكرار العنصر">⧉+</button>' +
    editBtn +
    '<button class="hb hb-del" type="button" data-act="del" contenteditable="false" title="حذف العنصر" aria-label="حذف العنصر">✕</button>';
}

function deleteMovable(el) {
  const body = el.closest('.paper-body');
  if (!body || !el.isConnected) return;
  const doc = activeDoc();
  if (doc) markUndoState(doc);
  el.remove();
  lastTap = { t: 0, act: '' };
  drag = null;
  ensureOverlay();
  syncBodyFromDom(body);
  if (doc) commitUndo(doc, 'حذف عنصر');
  toast('تم حذف العنصر.');
}

/* ---------- نسخ / لصق / تكرار العناصر (أشكال، صور، جداول، صناديق…) ---------- */
let movableClipboard = null;

function movableKindLabel(el) {
  if (el.classList.contains('doc-table')) return 'الجدول';
  if (el.classList.contains('doc-figure')) return 'الصورة';
  if (el.classList.contains('shape')) return 'الشكل';
  if (el.classList.contains('eq')) return 'المعادلة';
  if (el.classList.contains('note')) return 'الصندوق';
  if (el.classList.contains('problem-box')) return 'صندوق المسألة';
  if (el.classList.contains('qa-item')) return 'السؤال';
  return 'العنصر';
}

/* استنساخ نظيف: بلا مقابض تحريك ولا تحديد ولا طبقات */
function cloneMovableHtml(el) {
  const clone = el.cloneNode(true);
  clone.querySelectorAll('.move-handle,.rz-corner,.layer-overlay,.ce-tools,.find-mark').forEach(x => x.remove());
  clone.classList.remove('movable', 'el-selected');
  clone.removeAttribute('data-move');
  return clone.outerHTML;
}

function copyMovable(el) {
  if (!el || !el.isConnected) return;
  const body = el.closest('.paper-body');
  if (!body) return;
  movableClipboard = { html: cloneMovableHtml(el), label: movableKindLabel(el) };
  showPasteChip();
  toast('نُسخ ' + movableClipboard.label + ' — انقر «لصق» لوضعه في الموضع الذي تريد.');
}

function pasteMovable() {
  if (!movableClipboard) { hidePasteChip(); return; }
  const body = document.getSelection()
    ? (document.getSelection().anchorNode && document.getSelection().anchorNode.parentElement
        ? document.getSelection().anchorNode.parentElement.closest('.paper-body')
        : null)
    : null;
  const target = body || $$('.paper-body', docCanvas)[0];
  if (!target) { toast('افتح مستندًا أولًا.', 'error'); return; }
  insertHtml(movableClipboard.html);
  hidePasteChip();
  toast('تم لصق ' + movableClipboard.label + '.');
}

function showPasteChip() {
  const chip = document.getElementById('pasteChip');
  if (!chip || !movableClipboard) return;
  chip.querySelector('span').textContent = 'لصق ' + movableClipboard.label;
  chip.hidden = false;
}
function hidePasteChip() {
  const chip = document.getElementById('pasteChip');
  if (chip) chip.hidden = true;
}

/* تكرار: نسخة فورية بجوار العنصر الأصلي مع إزاحة بسيطة للمتموضع */
function duplicateMovable(el) {
  const body = el.closest('.paper-body');
  if (!body || !el.isConnected) return;
  const tpl = document.createElement('template');
  tpl.innerHTML = cloneMovableHtml(el);
  const node = tpl.content.firstElementChild;
  if (!node) return;
  /* إزاحة العناصر المتموضعة كي لا تغطي الأصل */
  const m = /translate\(\s*(-?\d{1,4})px\s*,\s*(-?\d{1,4})px\s*\)/.exec(el.style.transform || '');
  if (m) {
    const x = Math.max(-3000, Math.min(3000, Number(m[1]) + 24));
    const y = Math.max(-3000, Math.min(3000, Number(m[2]) + 24));
    node.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  }
  const lm = /(?:^|;)\s*left\s*:\s*(-?\d{1,4})px/.exec(el.getAttribute('style') || '');
  const tm = /(?:^|;)\s*top\s*:\s*(-?\d{1,4})px/.exec(el.getAttribute('style') || '');
  if (lm) node.style.left = Math.max(-3000, Math.min(3000, Number(lm[1]) + 24)) + 'px';
  if (tm) node.style.top = Math.max(-3000, Math.min(3000, Number(tm[1]) + 24)) + 'px';
  const doc = activeDoc();
  if (doc) markUndoState(doc);
  el.after(node);
  ensureOverlay();
  syncBodyFromDom(body);
  if (doc) commitUndo(doc, 'تكرار عنصر');
  toast('تم تكرار ' + movableKindLabel(el) + '.');
}

docCanvas.addEventListener('dblclick', event => {
  const corner = event.target.closest('.rz-corner,.layer-corner');
  if (corner) {
    event.preventDefault();
    const el = elementOf(corner);
    if (el) openSizeDialog(el);
    return;
  }
  const item = event.target.closest('.qa-item');
  if (!item || event.target.closest('.move-handle,[data-act]')) return;
  event.preventDefault();
  openQaEditor(item);
});

/* ---------- مؤشر الكتابة في أي مكان على الورقة ---------- */
function caretBlockList(body) {
  return Array.from(body.children).filter(el =>
    !el.classList.contains('move-handle') &&
    !el.classList.contains('rz-corner') &&
    !el.classList.contains('layer-overlay'));
}

function isEmptyParagraph(el) {
  return !!el && el.tagName === 'P' && !el.textContent.trim() &&
    !el.querySelector('img,svg,table,figure');
}

function setCaret(range) {
  if (!range) return;
  const sel = getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

/* يضع المؤشر في النقطة المطلوبة، وينشئ فقرة جديدة عند النقر على مساحة فارغة */
function placeCaretInBody(body, x, y) {
  if (!body) return;
  try { body.focus({ preventScroll: true }); } catch (err) { try { body.focus(); } catch (e) { /* تجاهل */ } }
  const blocks = caretBlockList(body);
  const inside = blocks.find(block => {
    const r = block.getBoundingClientRect();
    return y >= r.top && y <= r.bottom && x >= r.left - 2 && x <= r.right + 2;
  });
  if (inside) {
    const hit = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null;
    if (hit && body.contains(hit.startContainer) && hit.startContainer !== body) {
      setCaret(hit);
      return;
    }
    const range = document.createRange();
    range.selectNodeContents(inside);
    range.collapse(false);
    setCaret(range);
    return;
  }
  let idx = blocks.length;
  for (let i = 0; i < blocks.length; i++) {
    const r = blocks[i].getBoundingClientRect();
    if (y < r.top + r.height / 2) { idx = i; break; }
  }
  let host = blocks[idx];
  if (!isEmptyParagraph(host)) {
    host = document.createElement('p');
    host.appendChild(document.createElement('br'));
    if (idx >= blocks.length) body.appendChild(host);
    else blocks[idx].before(host);
  }
  const range = document.createRange();
  range.setStart(host, 0);
  range.collapse(true);
  setCaret(range);
}

function caretClickAllowed(target) {
  if (!target || target.nodeType !== 1) return false;
  return !target.closest('.move-handle,.rz-corner,.layer-bar,.layer-corner,.layer-overlay,.sheet-tools,.ce-tools,.find-mark,button,a,input,select,textarea,label,.watermark');
}

docCanvas.addEventListener('pointerdown', event => {
  if (event.button !== undefined && event.button !== 0) return;
  if (drag) return;
  const target = event.target;
  if (!caretClickAllowed(target)) return;
  const body = target.closest('.paper-body, .blank-body');
  if (body) {
    if (target !== body) return; /* نقرة داخل محتوى موجود: يتركها المتصفح كما هي */
    event.preventDefault();
    placeCaretInBody(body, event.clientX, event.clientY);
    return;
  }
  const paper = target.closest('.paper');
  if (!paper) return;
  if (target.closest('.paper-head,.paper-foot,.cover,.toc-paper,.canvas-empty')) return;
  const b = paper.querySelector('.paper-body, .blank-body');
  if (!b) return;
  event.preventDefault();
  placeCaretInBody(b, event.clientX, event.clientY);
}, true);

function enhanceMovables() {
  $$(MOVE_SELECTOR).forEach(el => {
    el.classList.add('movable');
    if (!el.querySelector(':scope > .move-handle')) {
      const handle = document.createElement('div');
      handle.className = 'move-handle';
      handle.setAttribute('contenteditable', 'false');
      handle.innerHTML = barButtonsHtml(el);
      const corner = document.createElement('div');
      corner.className = 'rz-corner';
      corner.setAttribute('contenteditable', 'false');
      corner.title = 'اسحب من الزاوية لتغيير الحجم';
      el.prepend(handle);
      el.appendChild(corner);
    }
  });
  ensureOverlay();
}

function layerModeOf(el) {
  if (el.classList.contains('layer-behind')) return 'behind';
  if (el.classList.contains('layer-front')) return 'front';
  return 'flow';
}

function targetFor(el) {
  if (el.tagName === 'FIGURE') {
    const img = el.querySelector('img');
    if (img) return img;
  }
  if (el.classList.contains('doc-table')) {
    const table = el.querySelector('table');
    if (table) return table;
  }
  return el;
}

function bodyWidth(el) {
  const body = el.closest('.paper-body');
  return body ? body.clientWidth : 600;
}

/* معامل تكبير اللوحة: القياسات المرئية مكبّرة بينما الأنماط بالبكسل الأصلي */
function zoomFactor() {
  const z = parseFloat(docCanvas.style.getPropertyValue('--doc-zoom') || '1');
  return z > 0 ? z : 1;
}

function widthOf(el) {
  return Math.round(targetFor(el).getBoundingClientRect().width / zoomFactor());
}

function heightOf(el) {
  return Math.round(targetFor(el).getBoundingClientRect().height / zoomFactor());
}

const SIZE_MIN_W = 40, SIZE_MIN_H = 24, SIZE_MAX = 4000;

/* ضبط العرض والارتفاع: الصور والأشكال بارتفاع صريح، والصناديق النصية بحدّ أدنى */
function applySize(el, width, height) {
  const target = targetFor(el);
  const bw = Math.max(1, bodyWidth(el));
  const w = Math.max(SIZE_MIN_W, Math.min(SIZE_MAX, Math.round(width)));
  if (target === el) {
    const pct = Math.max(5, Math.min(100, Math.round((w / bw) * 100)));
    target.style.width = pct + '%';
  } else {
    target.style.width = Math.min(w, Math.round(bw)) + 'px';
  }
  if (height == null) return;
  const h = Math.max(SIZE_MIN_H, Math.min(SIZE_MAX, Math.round(height)));
  const explicit = target.tagName === 'IMG' ||
    (target.classList && target.classList.contains('shape'));
  if (explicit) {
    target.style.height = h + 'px';
    target.style.minHeight = '';
  } else {
    target.style.minHeight = h + 'px';
  }
}

function applyWidth(el, width) {
  applySize(el, width, null);
}

function applyHeight(el, height) {
  applySize(el, widthOf(el), height);
}

function resetSize(el) {
  const target = targetFor(el);
  ['width', 'height', 'min-height'].forEach(prop => target.style.removeProperty(prop));
  if (!target.getAttribute('style')) target.removeAttribute('style');
  const body = el.closest('.paper-body');
  if (body) syncBodyFromDom(body);
  ensureOverlay();
}

function resizeBy(el, delta) {
  applyWidth(el, widthOf(el) + delta);
  const body = el.closest('.paper-body');
  if (body) syncBodyFromDom(body);
}

/* ---------- نافذة العرض والارتفاع ---------- */
let sizeEl = null;

function syncSizeDialog() {
  const w = $('#szWidth'), h = $('#szHeight');
  if (!sizeEl || !sizeEl.isConnected || !w || !h) return;
  const cw = widthOf(sizeEl), ch = heightOf(sizeEl);
  w.value = String(cw);
  h.value = String(ch);
  const wv = $('#szWidthVal'), hv = $('#szHeightVal');
  if (wv) wv.textContent = '(' + cw + 'px)';
  if (hv) hv.textContent = '(' + ch + 'px)';
}

/* تحديث قيم الهوامش فقط دون المساس بالحقل الذي يكتب فيه المستخدم */
function syncSizeHints() {
  if (!sizeEl || !sizeEl.isConnected) return;
  const wv = $('#szWidthVal'), hv = $('#szHeightVal');
  if (wv) wv.textContent = '(' + widthOf(sizeEl) + 'px)';
  if (hv) hv.textContent = '(' + heightOf(sizeEl) + 'px)';
}

function commitSize() {
  if (!sizeEl || !sizeEl.isConnected) return;
  const body = sizeEl.closest('.paper-body');
  if (body) syncBodyFromDom(body);
  ensureOverlay();
}

function openSizeDialog(el) {
  const dialog = $('#sizeDialog');
  if (!el || !dialog) return;
  sizeEl = el;
  deselectAll();
  el.classList.add('el-selected');
  syncSizeDialog();
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

(function wireSizeDialog() {
  const dialog = $('#sizeDialog');
  if (!dialog) return;
  const w = $('#szWidth'), h = $('#szHeight');
  dialog.addEventListener('close', () => {
    /* حدث الإغلاق قد يصل متأخرًا بعد إعادة فتح النافذة لعنصر آخر — لا تمسح الجلسة الجديدة */
    if (dialog.open) return;
    commitSize();
    sizeEl = null;
  });
  if (w) {
    w.addEventListener('input', () => {
      const v = parseFloat(w.value);
      if (!sizeEl || !isFinite(v)) return;
      applyWidth(sizeEl, v);
      syncSizeHints();
    });
    w.addEventListener('change', () => { syncSizeDialog(); commitSize(); });
  }
  if (h) {
    h.addEventListener('input', () => {
      const v = parseFloat(h.value);
      if (!sizeEl || !isFinite(v)) return;
      applyHeight(sizeEl, v);
      syncSizeHints();
    });
    h.addEventListener('change', () => { syncSizeDialog(); commitSize(); });
  }
  dialog.querySelectorAll('[data-sz]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!sizeEl) return;
      const step = 20;
      const act = btn.dataset.sz;
      if (act === 'w+') applyWidth(sizeEl, widthOf(sizeEl) + step);
      else if (act === 'w-') applyWidth(sizeEl, widthOf(sizeEl) - step);
      else if (act === 'h+') applyHeight(sizeEl, heightOf(sizeEl) + step);
      else if (act === 'h-') applyHeight(sizeEl, heightOf(sizeEl) - step);
      syncSizeDialog();
      commitSize();
    });
  });
  const reset = $('#szReset');
  if (reset) reset.addEventListener('click', () => {
    if (!sizeEl) return;
    resetSize(sizeEl);
    syncSizeDialog();
    toast('أُعيد حجم العنصر إلى الافتراضي.');
  });
})();

function setLayer(el, mode) {
  const body = el.closest('.paper-body');
  if (!body) return;
  if (mode !== 'flow') {
    const bodyRect = body.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    el.style.left = Math.round(clampN(rect.left - bodyRect.left)) + 'px';
    el.style.top = Math.round(clampN(rect.top - bodyRect.top)) + 'px';
    el.style.transform = '';
    el.classList.remove('layer-behind', 'layer-front');
    el.classList.add(mode === 'behind' ? 'layer-behind' : 'layer-front');
  } else {
    el.classList.remove('layer-behind', 'layer-front');
    el.style.left = '';
    el.style.top = '';
  }
  ensureOverlay();
  syncBodyFromDom(body);
  toast('الطبقة الآن: ' + LAYER_LABEL[mode]);
}

function cycleLayer(el) {
  const order = ['flow', 'behind', 'front'];
  const next = order[(order.indexOf(layerModeOf(el)) + 1) % order.length];
  setLayer(el, next);
}

function resetElement(el) {
  el.style.transform = '';
  el.style.left = '';
  el.style.top = '';
  el.classList.remove('layer-behind', 'layer-front');
  ensureOverlay();
  const body = el.closest('.paper-body');
  if (body) syncBodyFromDom(body);
  toast('أُعيد العنصر إلى موضعه الأصلي.');
}

function ensureOverlay() {
  $$('.paper', docCanvas).forEach(paper => {
    const body = paper.querySelector('.paper-body');
    if (!body) return;
    const layered = $$('.layer-behind,.layer-front', body);
    let overlay = paper.querySelector(':scope > .layer-overlay');
    if (!layered.length) {
      if (overlay) overlay.remove();
      return;
    }
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'layer-overlay';
      overlay.setAttribute('aria-hidden', 'true');
      paper.appendChild(overlay);
    }
    overlay.innerHTML = '';
    overlay.__bars = [];
    layered.forEach(el => {
      const bar = document.createElement('div');
      bar.className = 'layer-bar';
      bar.__el = el;
      bar.innerHTML = barButtonsHtml(el);
      const corner = document.createElement('div');
      corner.className = 'layer-corner';
      corner.title = 'اسحب من الزاوية لتغيير الحجم';
      corner.__el = el;
      overlay.appendChild(bar);
      overlay.appendChild(corner);
      overlay.__bars.push({ bar, corner, el });
    });
    layoutLayerBars();
  });
}

function layoutLayerBars() {
  $$('.layer-overlay', docCanvas).forEach(overlay => {
    if (!overlay.__bars || !overlay.__bars.length) return;
    const paperRect = overlay.parentElement.getBoundingClientRect();
    overlay.__bars.forEach(item => {
      const rect = item.el.getBoundingClientRect();
      item.bar.style.left = Math.round(rect.left - paperRect.left) + 'px';
      item.bar.style.top = Math.max(4, Math.round(rect.top - paperRect.top - 27)) + 'px';
      item.corner.style.left = Math.round(rect.right - paperRect.left - 9) + 'px';
      item.corner.style.top = Math.round(rect.bottom - paperRect.top - 9) + 'px';
    });
  });
}

function elementOf(node) {
  const overlayCtl = node.closest('.layer-bar,.layer-corner');
  if (overlayCtl && overlayCtl.__el && overlayCtl.__el.isConnected) return overlayCtl.__el;
  const handle = node.closest('.move-handle,.rz-corner');
  if (handle) {
    const parent = handle.parentElement;
    if (parent && parent.classList.contains('movable')) return parent;
  }
  return null;
}

function deselectAll() {
  $$('.el-selected', docCanvas).forEach(el => el.classList.remove('el-selected'));
}

let drag = null;
let lastTap = { t: 0, act: '' };

function startMoveDrag(event, el, handle, captureTarget) {
  deselectAll();
  el.classList.add('el-selected', 'dragging');
  const mode = layerModeOf(el);
  let baseX = 0, baseY = 0, baseLeft = 0, baseTop = 0;
  if (mode === 'flow') {
    const m = /translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)/.exec(el.style.transform || '');
    baseX = m ? parseFloat(m[1]) : 0;
    baseY = m ? parseFloat(m[2]) : 0;
  } else {
    baseLeft = parseFloat(el.style.left) || 0;
    baseTop = parseFloat(el.style.top) || 0;
  }
  drag = { kind: 'move', el, mode, baseX, baseY, baseLeft, baseTop, startX: event.clientX, startY: event.clientY, moved: false };
  try { captureTarget.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
}

function startResizeDrag(event, el, handle, captureTarget) {
  deselectAll();
  el.classList.add('el-selected', 'dragging');
  drag = { kind: 'resize', el, mode: layerModeOf(el), baseW: widthOf(el), baseH: heightOf(el), startX: event.clientX, startY: event.clientY, moved: false };
  try { captureTarget.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
}

function onCanvasPointerDown(event) {
  if (event.button !== undefined && event.button !== 0) return;
  const actBtn = event.target.closest('[data-act]');
  if (actBtn) {
    event.preventDefault();
    event.stopPropagation();
    const el = elementOf(actBtn);
    if (!el) return;
    const act = actBtn.dataset.act;
    if (act === 'minus' || act === 'plus') { resizeBy(el, act === 'minus' ? -28 : 28); return; }
    if (act === 'size') { openSizeDialog(el); return; }
    if (act === 'layer') { cycleLayer(el); return; }
    if (act === 'copy') { copyMovable(el); return; }
    if (act === 'dup') { duplicateMovable(el); return; }
    if (act === 'del') { deleteMovable(el); return; }
    if (act === 'edit') { openQaEditor(el); return; }
    if (act === 'move') {
      const now = Date.now();
      if (lastTap.act === 'move' && now - lastTap.t < 400) {
        resetElement(el);
        lastTap = { t: 0, act: '' };
        return;
      }
      lastTap = { t: now, act: 'move' };
      startMoveDrag(event, el, actBtn, actBtn);
    }
    return;
  }
  const layerBar = event.target.closest('.layer-bar');
  if (layerBar && layerBar.__el && layerBar.__el.isConnected) {
    event.preventDefault();
    event.stopPropagation();
    startMoveDrag(event, layerBar.__el, layerBar, layerBar);
    return;
  }
  const corner = event.target.closest('.rz-corner,.layer-corner');
  if (corner) {
    event.preventDefault();
    event.stopPropagation();
    const el = elementOf(corner);
    if (!el) return;
    deselectAll();
    el.classList.add('el-selected', 'dragging');
    startResizeDrag(event, el, corner, corner);
    return;
  }
  const mov = event.target.closest('.movable');
  if (mov && !mov.classList.contains('layer-behind') && !mov.classList.contains('layer-front')) {
    deselectAll();
    mov.classList.add('el-selected');
    hideQuickBar();
  } else if (event.target === docCanvas || !event.target.closest('.movable')) {
    deselectAll();
  }
}

let lastPointerDownAt = 0;
docCanvas.addEventListener('pointerdown', event => {
  lastPointerDownAt = Date.now();
  onCanvasPointerDown(event);
});
/* بديل للفأرة: يضمن العمل حيث لا تُطلق أحداث المؤشر (بعض إصدارات ويندوز والأجهزة) */
docCanvas.addEventListener('mousedown', event => {
  if (Date.now() - lastPointerDownAt < 600) return;
  onCanvasPointerDown(event);
});
docCanvas.addEventListener('dragstart', event => {
  if (event.target.closest('.movable, .move-handle, .rz-corner, .layer-bar, .layer-corner')) {
    event.preventDefault();
  }
});

function onDragMove(event) {
  if (!drag) return;
  if (event.cancelable) event.preventDefault();
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (Math.abs(dx) > 2 || Math.abs(dy) > 2) drag.moved = true;
  if (drag.kind === 'move') {
    if (drag.mode === 'flow') {
      drag.el.style.transform = 'translate(' + Math.round(clampN(drag.baseX + dx)) + 'px,' + Math.round(clampN(drag.baseY + dy)) + 'px)';
    } else {
      drag.el.style.left = Math.round(clampN(drag.baseLeft + dx)) + 'px';
      drag.el.style.top = Math.round(clampN(drag.baseTop + dy)) + 'px';
      layoutLayerBars();
    }
  } else if (drag.kind === 'resize') {
    const z = zoomFactor();
    applySize(drag.el, drag.baseW + dx / z, drag.baseH + dy / z);
    layoutLayerBars();
  }
}

function endDrag() {
  if (!drag) return;
  const finished = drag;
  drag = null;
  finished.el.classList.remove('dragging');
  if (finished.moved) {
    const body = finished.el.closest('.paper-body');
    if (body) syncBodyFromDom(body);
    if (finished.mode !== 'flow') { ensureOverlay(); }
  }
}

/* المستمعات على النافذة كي يستمر السحب حتى لو خرج المؤشر من اللوحة أو من حدودها */
window.addEventListener('pointermove', onDragMove, true);
window.addEventListener('pointerup', endDrag, true);
window.addEventListener('pointercancel', endDrag, true);
window.addEventListener('mousemove', onDragMove, true);
window.addEventListener('mouseup', endDrag, true);
window.addEventListener('blur', endDrag);
document.addEventListener('selectstart', event => { if (drag) event.preventDefault(); });
document.addEventListener('scroll', () => {
  if (document.querySelector('.layer-overlay')) layoutLayerBars();
}, true);
window.addEventListener('resize', () => {
  if (document.querySelector('.layer-overlay')) layoutLayerBars();
});

/* ---------- تصميم الغلاف ---------- */
function renderCustomCoverOptions(selectedId) {
  if (!customCoverSel) return;
  const covers = state.customCovers || [];
  customCoverSel.innerHTML = '<option value="">— لا يوجد غلاف مستورد بعد —</option>' +
    covers.map(c => '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>').join('');
  if (selectedId && covers.some(c => c.id === selectedId)) customCoverSel.value = selectedId;
}

function renderCoverImportList() {
  if (!coverImportList) return;
  const covers = state.customCovers || [];
  coverImportList.innerHTML = covers.map(c => {
    const inUse = state.docs.some(d => d.coverTemplate === 'custom' && d.customCoverId === c.id);
    return '<div class="cover-chip"><b title="' + esc(c.name) + '">' + esc(c.name) + '</b>' +
      (inUse ? '<span class="in-use">مُستخدَم</span>' : '') +
      '<button type="button" data-del-cover="' + esc(c.id) + '">حذف</button></div>';
  }).join('');
}

if (openCoverDesignBtn) {
  openCoverDesignBtn.addEventListener('click', () => {
    const doc = activeDoc();
    if (!doc) return;
    if (coverLayoutEl) coverLayoutEl.value = doc.coverLayout || 'classic';
    if (coverTemplateEl) coverTemplateEl.value = doc.coverTemplate || 'soft';
    if (backTemplateEl) backTemplateEl.value = doc.backTemplate || 'tech';
    renderCustomCoverOptions(doc.customCoverId || (state.customCovers[0] || {}).id || '');
    renderCoverElementsToggles(doc);
    coverDesignDialog.showModal();
  });
}

if (importCoverBtn) {
  importCoverBtn.addEventListener('click', () => {
    renderCoverImportList();
    coverNameInput.value = '';
    coverHtmlFile.value = '';
    coverImportApplyBtn.disabled = true;
    pendingCover = null;
    coverImportDialog.showModal();
  });
}

if (coverDesignApplyBtn) {
  coverDesignApplyBtn.addEventListener('click', () => {
    const doc = activeDoc();
    if (!doc) return;
    doc.coverLayout = COVER_LAYOUTS.includes(coverLayoutEl.value) ? coverLayoutEl.value : 'classic';
    doc.coverTemplate = COVER_TEMPLATES.includes(coverTemplateEl.value) ? coverTemplateEl.value : 'soft';
    if (doc.coverTemplate === 'custom') {
      doc.customCoverId = customCoverSel.value || '';
      if (!doc.customCoverId || !(state.customCovers || []).some(c => c.id === doc.customCoverId)) {
        toast('اختر غلافًا مستوردًا أولًا، أو استورد ملفًا جديدًا.', 'error');
        doc.coverTemplate = 'soft';
      }
    }
    doc.backTemplate = BACK_TEMPLATES.includes(backTemplateEl.value) ? backTemplateEl.value : 'tech';
    const checked = [];
    if (coverElementsWrap) $$('input[data-cover-el]', coverElementsWrap).forEach(inp => {
      if (inp.checked) checked.push(inp.dataset.coverEl);
    });
    doc.coverElements = checked;
    coverDesignDialog.close();
    renderEditor(true);
    saveNow();
    toast('تم تطبيق تصميم الغلاف.');
  });
}

/* ---------- استيراد أغلفة HTML ---------- */
let pendingCover = null;

if (coverHtmlFile) {
  coverHtmlFile.addEventListener('change', async () => {
    const file = coverHtmlFile.files && coverHtmlFile.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCoverFile(text);
      if (!parsed.html.trim()) throw new Error('empty');
      pendingCover = parsed;
      if (!coverNameInput.value.trim()) coverNameInput.value = parsed.name;
      coverImportApplyBtn.disabled = false;
      toast('تمت قراءة الملف — اضغط «استيراد القالب» للحفظ.');
    } catch (err) {
      pendingCover = null;
      coverImportApplyBtn.disabled = true;
      toast('تعذّر قراءة الملف. تأكد أنه ملف HTML سليم.', 'error');
    } finally {
      coverHtmlFile.value = '';
    }
  });
}

if (coverImportApplyBtn) {
  coverImportApplyBtn.addEventListener('click', () => {
    if (!pendingCover) return;
    if ((state.customCovers || []).length >= 30) { toast('الحد الأقصى ٣٠ غلافًا مستوردًا.', 'error'); return; }
    const cc = normalizeCustomCover({
      name: coverNameInput.value.trim() || pendingCover.name,
      css: pendingCover.css,
      html: pendingCover.html
    });
    if (!cc) { toast('ملف غير صالح.', 'error'); return; }
    state.customCovers = (state.customCovers || []).concat([cc]);
    pendingCover = null;
    persist();
    syncCustomCoverStyles();
    renderCoverImportList();
    renderCustomCoverOptions(cc.id);
    coverImportDialog.close();
    toast('استُورد القالب «' + cc.name + '» — اختره ثم اضغط «تطبيق التصميم».');
  });
}

if (coverImportList) {
  coverImportList.addEventListener('click', async event => {
    const btn = event.target.closest('[data-del-cover]');
    if (!btn) return;
    const id = btn.dataset.delCover;
    const cc = (state.customCovers || []).find(c => c.id === id);
    const usedBy = state.docs.filter(d => d.coverTemplate === 'custom' && d.customCoverId === id);
    const confirmed = await askConfirm({
      title: 'حذف غلاف مستورد',
      text: 'سيُحذف القالب «' + ((cc && cc.name) || '') + '»' + (usedBy.length ? ' وستعود مشاريعه (' + toAr(usedBy.length) + ') إلى القالب الناعم.' : '.'),
      label: 'حذف'
    });
    if (!confirmed) return;
    state.customCovers = (state.customCovers || []).filter(c => c.id !== id);
    usedBy.forEach(d => { d.coverTemplate = 'soft'; d.customCoverId = ''; });
    persist();
    syncCustomCoverStyles();
    renderCoverImportList();
    renderCustomCoverOptions('');
    if (usedBy.some(d => d.id === state.activeId)) renderEditor(true);
    toast('حُذف القالب المستورد.');
  });
}

/* ---------- العلامة المائية ---------- */
let wmPendingImage = '';

function wmActivePosition() {
  const btn = wmPosGrid ? wmPosGrid.querySelector('.wm-pos.active') : null;
  return btn ? btn.dataset.pos : 'center';
}

function updateWmLabels() {
  if (wmSizeVal) wmSizeVal.textContent = '(' + wmSize.value + (wmType.value === 'image' ? 'px عرضًا' : 'px') + ')';
  if (wmOpacityVal) wmOpacityVal.textContent = '(' + wmOpacity.value + '%)';
  if (wmRotationVal) wmRotationVal.textContent = '(' + wmRotation.value + '°)';
}

function toggleWmGroups() {
  if (wmTextGroup) wmTextGroup.hidden = wmType.value !== 'text';
  if (wmImageGroup) wmImageGroup.hidden = wmType.value !== 'image';
}

function liveWatermark() {
  const doc = activeDoc();
  if (!doc || !watermarkDialog.open) return;
  doc.watermark = normalizeWatermark({
    type: wmType.value,
    text: wmText.value,
    image: wmPendingImage,
    color: wmColor.value,
    size: Number(wmSize.value),
    opacity: Number(wmOpacity.value) / 100,
    position: wmActivePosition(),
    rotation: Number(wmRotation.value),
    layer: wmLayer ? wmLayer.value : 'front'
  });
  updateWmLabels();
  applyWatermarks();
}

function syncWatermarkUi() {
  const doc = activeDoc();
  if (!doc) return;
  const wm = normalizeWatermark(doc.watermark);
  wmType.value = wm.type;
  wmText.value = wm.text;
  wmSize.value = String(wm.size);
  wmOpacity.value = String(Math.round(wm.opacity * 100));
  wmRotation.value = String(wm.rotation);
  wmColor.value = wm.color;
  if (wmLayer) wmLayer.value = wm.layer === 'behind' ? 'behind' : 'front';
  wmPendingImage = wm.image;
  if (wm.image) {
    wmPreview.hidden = false;
    const img = wmPreview.querySelector('img');
    if (img) img.src = wm.image;
  } else {
    wmPreview.hidden = true;
  }
  $$('.wm-pos', wmPosGrid).forEach(b => b.classList.toggle('active', b.dataset.pos === wm.position));
  toggleWmGroups();
  updateWmLabels();
}

if (openWatermarkBtn) {
  openWatermarkBtn.addEventListener('click', () => {
    if (!activeDoc()) return;
    syncWatermarkUi();
    watermarkDialog.showModal();
  });
}

if (wmType) {
  wmType.addEventListener('change', () => {
    toggleWmGroups();
    if (wmType.value === 'image' && !wmPendingImage) wmFile.click();
    liveWatermark();
  });
  wmText.addEventListener('input', liveWatermark);
  wmSize.addEventListener('input', liveWatermark);
  wmOpacity.addEventListener('input', liveWatermark);
  wmRotation.addEventListener('input', liveWatermark);
  wmColor.addEventListener('input', liveWatermark);
  if (wmLayer) wmLayer.addEventListener('change', liveWatermark);
}

if (wmFile) {
  wmFile.addEventListener('change', () => {
    const file = wmFile.files && wmFile.files[0];
    if (!file) return;
    compressImage(file).then(dataUrl => {
      wmPendingImage = dataUrl;
      wmPreview.hidden = false;
      const img = wmPreview.querySelector('img');
      if (img) img.src = dataUrl;
      liveWatermark();
      toast('جاهز! اضغط «تطبيق على كل الصفحات».');
    }).catch(() => toast('تعذّر تحميل الصورة.', 'error'));
    wmFile.value = '';
  });
}

if (wmPosGrid) {
  wmPosGrid.addEventListener('click', event => {
    const pos = event.target.closest('.wm-pos');
    if (!pos) return;
    $$('.wm-pos', wmPosGrid).forEach(b => b.classList.toggle('active', b === pos));
    liveWatermark();
  });
}

if (wmApplyBtn) {
  wmApplyBtn.addEventListener('click', () => {
    const doc = activeDoc();
    if (!doc) return;
    const type = wmType.value;
    if (type === 'text' && !wmText.value.trim()) { toast('اكتب النص المائي أولًا.', 'error'); wmText.focus(); return; }
    if (type === 'image' && !wmPendingImage) { toast('اختر صورة العلامة المائية أولًا.', 'error'); wmFile.click(); return; }
    doc.watermark = normalizeWatermark({
      type: type,
      text: wmText.value,
      image: wmPendingImage,
      color: wmColor.value,
      size: Number(wmSize.value),
      opacity: Number(wmOpacity.value) / 100,
      position: wmActivePosition(),
      rotation: Number(wmRotation.value),
      layer: wmLayer ? wmLayer.value : 'front'
    });
    applyWatermarks();
    scheduleSave();
    watermarkDialog.close();
    toast(type === 'none' ? 'أُزيلت العلامة المائية.' : 'طُبّقت العلامة المائية على كل الصفحات.');
  });
}

if (wmRemoveBtn) {
  wmRemoveBtn.addEventListener('click', () => {
    const doc = activeDoc();
    if (!doc) return;
    doc.watermark = normalizeWatermark({ type: 'none' });
    applyWatermarks();
    scheduleSave();
    watermarkDialog.close();
    toast('أُزيلت العلامة المائية.');
  });
}

/* ---------- اسم المؤلف في التذييل ---------- */
if (footerAuthorInput) {
  footerAuthorInput.addEventListener('input', () => {
    const doc = activeDoc();
    if (!doc) return;
    doc.footerAuthor = footerAuthorInput.value.trim().slice(0, 80);
    const spans = $$('.foot-author', docCanvas);
    if (!spans.length !== !doc.footerAuthor) {
      renderEditor(true);
    } else {
      spans.forEach(span => { span.textContent = doc.footerAuthor; });
    }
    scheduleSave();
  });
}

/* ---------- الألوان المخصصة ---------- */
function normalizeHexColor(input) {
  let value = String(input || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(value)) value = value.split('').map(c => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(value)) return '';
  return '#' + value.toLowerCase();
}

if (customColorInput && customColorHex) {
  customColorInput.addEventListener('input', () => { customColorHex.value = customColorInput.value; });
  customColorHex.addEventListener('input', () => {
    const hex = normalizeHexColor(customColorHex.value);
    if (hex) customColorInput.value = hex;
  });
}

if (addCustomColorBtn) {
  addCustomColorBtn.addEventListener('click', () => {
    const doc = activeDoc();
    if (!doc) return;
    const raw = customColorHex.value.trim() || customColorInput.value;
    const hex = normalizeHexColor(raw);
    if (!hex) { toast('كود اللون غير صالح. مثال: #C66B3D', 'error'); return; }
    doc.customColors = doc.customColors || [];
    if (!doc.customColors.includes(hex)) {
      doc.customColors.unshift(hex);
      doc.customColors = doc.customColors.slice(0, 40);
    }
    customColorHex.value = '';
    renderCustomColorsList(doc);
    saveNow();
    toast('أُضيف اللون ' + hex);
  });
}

if (customColorsList) {
  customColorsList.addEventListener('click', event => {
    const chip = event.target.closest('[data-custom-color]');
    if (!chip) return;
    const doc = activeDoc();
    if (!doc) return;
    const hex = chip.dataset.customColor;
    doc.customColors = (doc.customColors || []).filter(c => c !== hex);
    renderCustomColorsList(doc);
    saveNow();
    toast('أُزيل اللون ' + hex);
  });
}

/* ---------- الخطوط المخصصة ---------- */
if (addCustomFontBtn) {
  addCustomFontBtn.addEventListener('click', () => {
    const doc = activeDoc();
    if (!doc) return;
    const name = customFontName.value.trim().replace(/["'<>]/g, '');
    const url = customFontUrl.value.trim();
    if (!name || !/^https:\/\//i.test(url)) {
      toast('أدخل اسم الخط ورابطًا يبدأ بـ https.', 'error');
      return;
    }
    doc.customFonts = doc.customFonts || [];
    doc.customFonts.push({ name, url });
    doc.customFonts = doc.customFonts.slice(0, 12);
    customFontName.value = '';
    customFontUrl.value = '';
    registerCustomFonts();
    renderCustomFontsList(doc);
    populateFontOptions(doc);
    saveNow();
    toast('أُضيف الخط ' + name);
  });
}

if (customFontsList) {
  customFontsList.addEventListener('click', event => {
    const btn = event.target.closest('[data-remove-font]');
    if (!btn) return;
    const doc = activeDoc();
    if (!doc) return;
    const name = btn.dataset.removeFont;
    doc.customFonts = (doc.customFonts || []).filter(f => f.name !== name);
    /* إن كان الخط المحذوف مطبقًا على المستند نرجع للمدمج */
    if (doc.font === 'up:' + name) doc.font = 'cairo';
    const styleEl = document.getElementById('ff-' + name.replace(/[^a-z0-9]+/gi, '-').toLowerCase());
    if (styleEl) styleEl.remove();
    renderCustomFontsList(doc);
    populateFontOptions(doc);
    if (fontSelectEl) fontSelectEl.value = isValidFontValue(doc.font) ? doc.font : 'cairo';
    const stack = fontStackFor(doc);
    if (stack) docCanvas.style.setProperty('--doc-font', stack);
    else docCanvas.style.removeProperty('--doc-font');
    renderEditor(false);
    saveNow();
    toast('أُزيل الخط ' + name);
  });
}

/* ----- رفع ملف خط من الجهاز (TTF/OTF/WOFF/WOFF2) ----- */
if (uploadFontBtn && customFontFile) {
  uploadFontBtn.addEventListener('click', () => customFontFile.click());
  customFontFile.addEventListener('change', async () => {
    const file = customFontFile.files && customFontFile.files[0];
    if (!file) return;
    try {
      if (!/\.(ttf|otf|woff2?)$/i.test(file.name)) {
        toast('الصيغ المدعومة: TTF و OTF و WOFF و WOFF2.', 'error'); return;
      }
      if (file.size > 2 * 1024 * 1024) {
        toast('حجم ملف الخط يتجاوز ٢ م.ب.', 'error'); return;
      }
      const doc = activeDoc();
      if (!doc) return;
      const buf = await file.arrayBuffer();
      let bin = '';
      const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.length; i += 0x8000) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      }
      const b64 = btoa(bin);
      const mime = /\.woff2$/i.test(file.name) ? 'font/woff2' : /\.woff$/i.test(file.name) ? 'font/woff' : /\.otf$/i.test(file.name) ? 'font/otf' : 'font/ttf';
      let name = (customFontName.value.trim() || file.name.replace(/\.[^.]+$/, ''))
        .replace(/["'<>\\]/g, '').slice(0, 40) || 'خط مرفوع';
      if ((doc.customFonts || []).some(f => f.name === name)) {
        toast('يوجد خط باسم «' + name + '» بالفعل — اختر اسمًا آخر.', 'error'); return;
      }
      doc.customFonts = doc.customFonts || [];
      doc.customFonts.push({ name, url: 'data:' + mime + ';base64,' + b64 });
      doc.customFonts = doc.customFonts.slice(0, 12);
      registerCustomFonts();
      renderCustomFontsList(doc);
      /* اختيار الخط الجديد تلقائيًا وتطبيقه */
      doc.font = 'up:' + name;
      populateFontOptions(doc);
      if (fontSelectEl) fontSelectEl.value = doc.font;
      customFontName.value = '';
      renderEditor(false);
      saveNow();
      toast('أُضيف الخط «' + name + '» وطُبّق على المستند.');
    } catch (err) {
      toast('تعذّر قراءة ملف الخط.', 'error');
    } finally {
      customFontFile.value = '';
    }
  });
}

/* ---------- إعدادات متقدمة إضافية ---------- */
if (fontSelectEl) {
  fontSelectEl.addEventListener('change', () => {
    const doc = activeDoc();
    if (!doc) return;
    doc.font = isValidFontValue(fontSelectEl.value) ? fontSelectEl.value : 'cairo';
    const stack = fontStackFor(doc);
    if (stack) docCanvas.style.setProperty('--doc-font', stack);
    else docCanvas.style.removeProperty('--doc-font');
    renderEditor(false);
    saveNow();
  });
}

if (frameColorEl) {
  frameColorEl.addEventListener('input', () => {
    const doc = activeDoc();
    if (!doc) return;
    doc.frameColor = frameColorEl.value;
    docCanvas.style.setProperty('--frame-line', doc.frameColor);
    if (doc.frame === 'none') { doc.frame = 'thin'; if (frameSelect) frameSelect.value = 'thin'; docCanvas.dataset.frame = 'thin'; }
    scheduleSave();
  });
}

if (frameWidthEl) {
  frameWidthEl.addEventListener('change', () => {
    const doc = activeDoc();
    if (!doc) return;
    doc.frameWidth = Math.min(8, Math.max(1, Number(frameWidthEl.value) || 2));
    docCanvas.style.setProperty('--frame-w', doc.frameWidth + 'px');
    scheduleSave();
  });
}

/* ---------- الأشكال أدوات الرسم ---------- */
let selectedShape = 'box';
let drawStrokes = [];
let drawingNow = false;
let activeStroke = null;

function redrawPad() {
  if (!drawPad) return;
  const ctx = drawPad.getContext('2d');
  ctx.clearRect(0, 0, drawPad.width, drawPad.height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (!drawStrokes.length) return;
  drawStrokes.forEach(stroke => {
    if (!stroke.points.length) return;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    ctx.beginPath();
    stroke.points.forEach((pt, i) => i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y));
    if (stroke.points.length === 1) ctx.lineTo(stroke.points[0].x + .1, stroke.points[0].y + .1);
    ctx.stroke();
  });
}

function padPoint(event) {
  const r = drawPad.getBoundingClientRect();
  return {
    x: (event.clientX - r.left) * drawPad.width / r.width,
    y: (event.clientY - r.top) * drawPad.height / r.height
  };
}

function setShapeTab(cat) {
  if (shapeTabs) shapeTabs.querySelectorAll('.shape-tab').forEach(t => t.classList.toggle('active', t.dataset.shapetab === cat));
  const isDraw = cat === 'draw';
  if (shapePicker) {
    shapePicker.hidden = isDraw;
    $$('.shape-option', shapePicker).forEach(opt => {
      opt.hidden = isDraw || !(opt.dataset.cat || '').split(/\s+/).includes(cat);
    });
  }
  if (drawPanel) drawPanel.hidden = !isDraw;
  if (isDraw) redrawPad();
}

function openShapeDialog() {
  selectedShape = 'box';
  shapeText.value = '';
  shapeColor.value = 'navy';
  if (shapeArrowDir) shapeArrowDir.value = '';
  if (shapeStroke) shapeStroke.value = '';
  if (shapeFill) shapeFill.value = '';
  if (shapeStrokeWidth) shapeStrokeWidth.value = '2';
  if (shapeSize) shapeSize.value = '.95';
  if (shapeBoxSize) shapeBoxSize.value = '164';
  drawStrokes = [];
  activeStroke = null;
  redrawPad();
  setShapeTab('basic');
  $$('.shape-option', shapePicker).forEach(btn => {
    const active = btn.dataset.shape === 'box';
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });
  shapeDialog.showModal();
  setTimeout(() => shapeText.focus(), 60);
}

if (shapeTabs) shapeTabs.addEventListener('click', event => {
  const tab = event.target.closest('[data-shapetab]');
  if (tab) setShapeTab(tab.dataset.shapetab);
});

if (drawPad) {
  drawPad.addEventListener('pointerdown', event => {
    event.preventDefault();
    try { drawPad.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
    drawingNow = true;
    activeStroke = {
      color: drawColor ? drawColor.value : '#16283d',
      width: Number(drawWidth ? drawWidth.value : 3),
      points: [padPoint(event)]
    };
    drawStrokes.push(activeStroke);
    redrawPad();
  });
  drawPad.addEventListener('pointermove', event => {
    if (!drawingNow || !activeStroke) return;
    activeStroke.points.push(padPoint(event));
    redrawPad();
  });
  const stop = () => { drawingNow = false; activeStroke = null; };
  drawPad.addEventListener('pointerup', stop);
  drawPad.addEventListener('pointercancel', stop);
  drawPad.addEventListener('pointerleave', stop);
}
if (drawUndoBtn) drawUndoBtn.addEventListener('click', () => { drawStrokes.pop(); redrawPad(); });
if (drawClearBtn) drawClearBtn.addEventListener('click', () => { drawStrokes = []; redrawPad(); });
if (drawInsertBtn) drawInsertBtn.addEventListener('click', () => {
  if (!drawStrokes.length || !drawPad) { toast('ارسم شيئًا أولًا.', 'error'); return; }
  const data = drawPad.toDataURL('image/png');
  insertHtml('<div class="doc-figure"><img src="' + data + '" alt="رسم حر"></div><p><br></p>');
  shapeDialog.close();
  toast('أُدرج الرسم.');
});

shapePicker.addEventListener('click', event => {
  const btn = event.target.closest('[data-shape]');
  if (!btn) return;
  selectedShape = btn.dataset.shape;
  $$('.shape-option', shapePicker).forEach(option => {
    const active = option === btn;
    option.classList.toggle('active', active);
    option.setAttribute('aria-checked', String(active));
  });
});

shapeInsertBtn.addEventListener('click', () => {
  const shapeHex = shapeColor.value === 'custom' ? normalizeHexColor(shapeColor.dataset.customHex || '') : '';
  const color = shapeHex ? 'custom' : (shapeColor.value || 'navy');
  const text = shapeText.value.trim() || 'اكتب هنا';
  const sw = shapeStrokeWidth ? Number(shapeStrokeWidth.value || 2) : 2;
  const font = shapeSize ? (shapeSize.value || '.95') : '.95';
  const box = shapeBoxSize ? (shapeBoxSize.value || '164') : '164';
  const styleParts = ['--shape-stroke:' + sw + 'px', '--shape-font:' + font + 'em', '--shape-box:' + box + 'px'];
  if (shapeHex) { styleParts.unshift('--shape-color:' + shapeHex, '--shape-soft:' + shapeHex + '26'); }
  const customStyle = ' style="' + styleParts.join(';') + '"';
  const styles = [shapeArrowDir && shapeArrowDir.value, shapeStroke && shapeStroke.value, shapeFill && shapeFill.value]
    .filter(Boolean).join(' ');
  const cls = ['shape', 'shape-' + selectedShape, 'shape-' + color, styles].filter(Boolean).join(' ');
  insertHtml('<div class="' + cls + '"' + customStyle + '>' + esc(text) + '</div><p><br></p>');
  shapeDialog.close();
  toast('أُدرج الشكل. انقر داخله لتعديل النص.');
});

/* ---------- الرسوم الرياضية: دوال، محاور، هندسة، منحنيات، مخططات ---------- */
let mathKind = 'function';
const MATH_GALLERY = {
  axes: [['cartesian','شبكة إحداثيات'],['numberline','خط الأعداد'],['polar','شبكة قطبية']],
  geo: [['angle','زاوية'],['triangle','مثلث'],['circleR','دائرة ونصف قطر'],['perpendicular','خطان عموديان'],['parallel','خطان متوازيان'],['vector','متجه']],
  conic: [['parabola','قطع مكافئ'],['ellipse','قطع ناقص'],['hyperbola','قطع زائد'],['circle','دائرة']],
  chart: [['bar','مخطط أعمدة'],['line','مخطط خطي'],['pie','مخطط دائري']],
  plots: [], tech: []   /* تُربط بعد تعريف TECH_SHAPES وPLOT_TYPES أدناه */
};
const MATH_COLORS = ['#C66B3D','#606C38','#16283d','#7c5cff','#f5a524','#e84393','#5d707c','#b4623a'];

/* حاسبة تعابير صغيرة: + - * / ^ ودوال sin/cos/tan/sqrt/abs/log/exp */
function mathEval(expr, x) {
  const src = String(expr || '').replace(/\s+/g, '').replace(/(\d)(x|[a-zA-Z])/g, '$1*$2');
  let i = 0;
  const peek = () => src[i] || '';
  const primary = () => {
    const c = peek();
    if (c === '+') { i++; return primary(); }
    if (c === '-') { i++; return -primary(); }
    if (c === '(') { i++; const v = sum(); if (peek() === ')') i++; return v; }
    let name = '';
    while (i < src.length && /[a-zA-Z]/.test(src[i])) name += src[i++];
    if (name === 'x') return x;
    if (name === 'pi') return Math.PI;
    if (name === 'e') return Math.E;
    const fn = { sin:Math.sin, cos:Math.cos, tan:Math.tan, sqrt:Math.sqrt, abs:Math.abs, log:Math.log, ln:Math.log, exp:Math.exp }[name];
    if (fn) {
      let arg;
      if (peek() === '(') { i++; arg = sum(); if (peek() === ')') i++; }
      else arg = primary();
      return fn(arg);
    }
    if (name) return 0;
    let num = '';
    while (i < src.length && /[0-9.]/.test(src[i])) num += src[i++];
    return num ? parseFloat(num) : 0;
  };
  const power = () => { let v = primary(); while (peek() === '^') { i++; v = Math.pow(v, primary()); } return v; };
  const product = () => {
    let v = power();
    while (peek() === '*' || peek() === '/') { const op = src[i++]; const r = power(); v = op === '*' ? v * r : v / r; }
    return v;
  };
  const sum = () => {
    let v = product();
    while (peek() === '+' || peek() === '-') { const op = src[i++]; const r = product(); v = op === '+' ? v + r : v - r; }
    return v;
  };
  return sum();
}

function mathFigureAttrs() {
  const sw = mathStroke ? (mathStroke.value || '1.6') : '1.6';
  const w = mathSize ? (mathSize.value || '760') : '760';
  const color = mfColor ? mfColor.value : '#C66B3D';
  return ' style="--math-stroke:' + sw + ';--math-w:' + w + 'px;--math-color:' + color + '"' +
    ' data-math-stroke="' + sw + '" data-math-w="' + w + '" data-math-color="' + color + '"';
}
function svgFigure(content, caption) {
  return '<figure class="doc-figure math-figure"' + mathFigureAttrs() + '>' +
    '<svg viewBox="0 0 760 420" width="760" height="420" xmlns="http://www.w3.org/2000/svg">' + content + '</svg>' +
    (caption ? '<figcaption>' + esc(caption) + '</figcaption>' : '') + '</figure><p><br></p>';
}

function mathInput(el, dflt) {
  const v = Number(el && el.value);
  return Number.isFinite(v) ? v : dflt;
}

function mathAxisMap(xmin, xmax, ymin, ymax, grid) {
  const W = 760, H = 420, L = 46, R = 18, T = 18, B = 38;
  const sx = x => L + (x - xmin) / (xmax - xmin || 1) * (W - L - R);
  const sy = y => H - B - (y - ymin) / (ymax - ymin || 1) * (H - T - B);
  let out = '';
  if (grid) {
    for (let x = Math.ceil(xmin); x <= xmax; x++) {
      const X = sx(x);
      if (X < L || X > W - R) continue;
      out += '<line x1="' + X.toFixed(1) + '" y1="' + T + '" x2="' + X.toFixed(1) + '" y2="' + (H - B) + '" stroke="#e7eef3" stroke-width="1"/>';
    }
    for (let y = Math.ceil(ymin); y <= ymax; y++) {
      const Y = sy(y);
      if (Y < T || Y > H - B) continue;
      out += '<line x1="' + L + '" y1="' + Y.toFixed(1) + '" x2="' + (W - R) + '" y2="' + Y.toFixed(1) + '" stroke="#e7eef3" stroke-width="1"/>';
    }
  }
  const y0 = Math.max(T, Math.min(H - B, sy(0)));
  const x0 = Math.max(L, Math.min(W - R, sx(0)));
  out += '<line x1="' + L + '" y1="' + y0.toFixed(1) + '" x2="' + (W - R) + '" y2="' + y0.toFixed(1) + '" stroke="#16283d" stroke-width="1.6"/>';
  out += '<line x1="' + x0.toFixed(1) + '" y1="' + T + '" x2="' + x0.toFixed(1) + '" y2="' + (H - B) + '" stroke="#16283d" stroke-width="1.6"/>';
  out += '<text x="' + (W - R - 6) + '" y="' + (y0 - 9).toFixed(1) + '" text-anchor="end" font-size="14">x</text>';
  out += '<text x="' + (x0 + 10).toFixed(1) + '" y="' + (T + 14) + '" font-size="14">y</text>';
  out += '<text x="' + (x0 - 9).toFixed(1) + '" y="' + (y0 + 15).toFixed(1) + '" font-size="11">0</text>';
  for (let x = Math.ceil(xmin); x <= xmax; x++) {
    if (!x) continue;
    const X = sx(x);
    if (X < L + 6 || X > W - R - 6) continue;
    out += '<text x="' + X.toFixed(1) + '" y="' + (y0 + 18).toFixed(1) + '" text-anchor="middle" font-size="11">' + x + '</text>';
  }
  for (let y = Math.ceil(ymin); y <= ymax; y++) {
    if (!y) continue;
    const Y = sy(y);
    if (Y < T + 6 || Y > H - B - 6) continue;
    out += '<text x="' + (x0 - 9).toFixed(1) + '" y="' + (Y + 4).toFixed(1) + '" text-anchor="end" font-size="11">' + y + '</text>';
  }
  return { svg: out, sx, sy, W, H, T, B, L, R };
}

function mathPlot(expr, xmin, xmax, ymin, ymax, color, caption) {
  const m = mathAxisMap(xmin, xmax, ymin, ymax, true);
  let d = '';
  const N = 400;
  for (let k = 0; k <= N; k++) {
    const x = xmin + (xmax - xmin) * k / N;
    const y = mathEval(expr, x);
    if (!Number.isFinite(y)) continue;
    const X = m.sx(x).toFixed(1);
    const Y = Math.max(m.T, Math.min(m.H - m.B, m.sy(y))).toFixed(1);
    d += (d ? ' L ' : 'M ') + X + ' ' + Y;
  }
  return svgFigure(m.svg + '<path d="' + d + '" fill="none" stroke="' + esc(color) + '" style="stroke-width:var(--math-stroke,2.6)" stroke-linejoin="round"/>', caption);
}

function mathChart(values, labels, type) {
  const nums = (Array.isArray(values) ? values : String(values || '').split(/[,،\s]+/)).map(Number).filter(Number.isFinite);
  const names = labels.split(/[,،]/).map(s => s.trim()).filter(Boolean);
  const W = 760, H = 420, L = 54, R = 24, T = 30, B = 54;
  const max = Math.max(1, ...nums);
  let out = '<line x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '" stroke="#16283d" stroke-width="1.5"/>';
  if (type === 'bar') {
    const step = (W - L - R) / Math.max(1, nums.length);
    nums.forEach((v, i) => {
      const h = (v / max) * (H - T - B);
      const x = L + i * step + step * .18;
      out += '<rect x="' + x.toFixed(1) + '" y="' + (H - B - h).toFixed(1) + '" width="' + (step * .64).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + MATH_COLORS[i % MATH_COLORS.length] + '"/>';
      out += '<text x="' + (x + step * .32).toFixed(1) + '" y="' + (H - B + 20) + '" text-anchor="middle" font-size="12">' + esc(names[i] || String(i + 1)) + '</text>';
      out += '<text x="' + (x + step * .32).toFixed(1) + '" y="' + (H - B - h - 6).toFixed(1) + '" text-anchor="middle" font-size="11">' + v + '</text>';
    });
  } else if (type === 'line') {
    const step = (W - L - R) / Math.max(1, nums.length - 1);
    let d = '', dots = '';
    nums.forEach((v, i) => {
      const x = L + i * step, y = H - B - (v / max) * (H - T - B);
      d += (d ? ' L ' : 'M ') + x.toFixed(1) + ' ' + y.toFixed(1);
      dots += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4" fill="' + MATH_COLORS[0] + '"/>';
      out += '<text x="' + x.toFixed(1) + '" y="' + (H - B + 20) + '" text-anchor="middle" font-size="12">' + esc(names[i] || String(i + 1)) + '</text>';
    });
    out += '<path d="' + d + '" fill="none" stroke="' + MATH_COLORS[0] + '" stroke-width="2.6"/>' + dots;
  } else {
    const cx = 300, cy = 210, r = 150;
    const total = nums.reduce((a, b) => a + b, 0) || 1;
    let angle = -Math.PI / 2;
    nums.forEach((v, i) => {
      const a1 = angle + (v / total) * Math.PI * 2;
      const x0 = cx + r * Math.cos(angle), y0 = cy + r * Math.sin(angle);
      const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      const large = a1 - angle > Math.PI ? 1 : 0;
      out += '<path d="M ' + cx + ' ' + cy + ' L ' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' Z" fill="' + MATH_COLORS[i % MATH_COLORS.length] + '"/>';
      angle = a1;
    });
    nums.forEach((v, i) => {
      out += '<rect x="500" y="' + (110 + i * 34) + '" width="16" height="16" fill="' + MATH_COLORS[i % MATH_COLORS.length] + '"/>';
      out += '<text x="524" y="' + (124 + i * 34) + '" font-size="12">' + esc(names[i] || String(i + 1)) + ' (' + Math.round(v / total * 100) + '%)</text>';
    });
  }
  return svgFigure(out, type === 'pie' ? 'مخطط دائري' : (type === 'line' ? 'مخطط خطي' : 'مخطط أعمدة'));
}

/* رسم متناظر ±f(x) للمنحنيات المغلقة والمزدوجة */
function mathDualPlot(expr, caption) {
  let up = '', down = '';
  for (let k = 0; k <= 300; k++) {
    const x = -6 + 12 * k / 300;
    const y = mathEval(expr, x);
    if (!Number.isFinite(y)) continue;
    const X = (380 + x * 50).toFixed(1);
    up += (up ? ' L ' : 'M ') + X + ' ' + (210 - y * 36).toFixed(1);
    down += (down ? ' L ' : 'M ') + X + ' ' + (210 + y * 36).toFixed(1);
  }
  const axes = '<line x1="60" y1="210" x2="700" y2="210" stroke="#16283d" stroke-width="1.4"/>' +
    '<line x1="380" y1="20" x2="380" y2="400" stroke="#16283d" stroke-width="1.4"/>';
  return svgFigure(axes + '<path d="' + up + '" fill="none" stroke="' + color + '" style="stroke-width:var(--math-stroke,2.4)"/>' +
    '<path d="' + down + '" fill="none" stroke="' + color + '" style="stroke-width:var(--math-stroke,2.4)"/>', caption);
}

/* القيم إمّا قائمة مفصولة بفواصل أو ناتج تقييم المعادلة عند س = 1..5 */
function mathChartValues(expr) {
  if (/[,،]/.test(expr)) return expr.split(/[,،\s]+/).map(Number).filter(Number.isFinite);
  return [1, 2, 3, 4, 5].map(x => mathEval(expr, x));
}

/* الرسوم البيانية الإضافية من لوحة Mathcha */
function mathPlotType(kind, expr) {
  const vals = mathChartValues(expr);
  const color = mfColor ? mfColor.value : '#C66B3D';
  const names = mathLabels ? mathLabels.value : 'أ,ب,ج,د,هـ';
  if (kind === 'function') return mathPlot(expr, -5, 5, -3, 10, color, 'f(x) = ' + expr);
  if (kind === 'barplot') return mathChart(vals, names, 'bar');
  if (kind === 'lineplot') return mathChart(vals, names, 'line');
  if (kind === 'pieplot') return mathChart(vals, names, 'pie');
  if (kind === 'scatter') {
    const m = mathAxisMap(-5, 5, -5, 5, true);
    let dots = '';
    vals.forEach((v, i) => { dots += '<circle cx="' + m.sx(i - 2).toFixed(1) + '" cy="' + m.sy(v).toFixed(1) + '" r="5" fill="' + MATH_COLORS[i % MATH_COLORS.length] + '"/>'; });
    return svgFigure(m.svg + dots, 'مخطط نقاط: ' + expr);
  }
  if (kind === 'area') {
    const m = mathAxisMap(-5, 5, -3, 10, true);
    let d = '';
    for (let k = 0; k <= 200; k++) {
      const x = -5 + 10 * k / 200, y = mathEval(expr, x);
      if (!Number.isFinite(y)) continue;
      d += (d ? ' L ' : 'M ') + m.sx(x).toFixed(1) + ' ' + Math.max(m.T, Math.min(m.H - m.B, m.sy(y))).toFixed(1);
    }
    const base = ' L ' + m.sx(5).toFixed(1) + ' ' + m.sy(0).toFixed(1) + ' L ' + m.sx(-5).toFixed(1) + ' ' + m.sy(0).toFixed(1) + ' Z';
    return svgFigure(m.svg + '<path d="' + d + base + '" fill="' + color + '" fill-opacity=".25" stroke="' + color + '" stroke-width="2"/>', 'مخطط مساحة: ' + expr);
  }
  if (kind === 'contour') {
    let s = '';
    for (let r = 30; r <= 160; r += 30) s += '<ellipse cx="380" cy="210" rx="' + (r * 1.4).toFixed(0) + '" ry="' + r + '" fill="none" stroke="' + MATH_COLORS[(r / 30) % MATH_COLORS.length] + '" stroke-width="2"/>';
    return svgFigure(s, 'مخطط كفاف');
  }
  if (kind === 'heatmap') {
    let s = '';
    for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) {
      const v = Math.abs(Math.sin((r + 1) * (c + 1) / 4));
      s += '<rect x="' + (60 + c * 80) + '" y="' + (40 + r * 55) + '" width="78" height="53" fill="' + MATH_COLORS[Math.floor(v * 8) % 8] + '" fill-opacity="' + (0.25 + v * 0.7).toFixed(2) + '"/>';
    }
    return svgFigure(s, 'خريطة حرارية');
  }
  if (kind === 'xymatrix') {
    let s = '<rect x="180" y="90" width="120" height="80" fill="#fff2ec" stroke="#16283d" stroke-width="2"/><rect x="460" y="90" width="120" height="80" fill="#eef4f8" stroke="#16283d" stroke-width="2"/>' +
      '<rect x="180" y="250" width="120" height="80" fill="#ecfbf5" stroke="#16283d" stroke-width="2"/><rect x="460" y="250" width="120" height="80" fill="#f2efff" stroke="#16283d" stroke-width="2"/>' +
      '<path d="M300 130 L452 130 M240 170 L240 244 M300 290 L452 290 M520 170 L520 244" fill="none" stroke="#C66B3D" stroke-width="2"/>' +
      '<path d="M452 130 l-10 -6 l0 12 Z M240 244 l-6 -10 l12 0 Z M452 290 l-10 -6 l0 12 Z M520 244 l-6 -10 l12 0 Z" fill="#C66B3D"/>';
    return svgFigure(s, 'مصفوفة إحداثيات');
  }
  /* رسوم ثلاثية الأبعاد بإسقاط متساوي القياس */
  const iso = (x, y, z) => [380 + (x - y) * 42, 230 + (x + y) * 20 - z * 34];
  if (kind === 'scatter3d') {
    let s = '<path d="M180 300 L380 380 L640 250 M380 380 L380 130" fill="none" stroke="#16283d" stroke-width="1.4"/>';
    vals.forEach((v, i) => {
      const x = i - 2, y = v / 4, z = Math.sin(i * 1.4) * 2 + 2;
      const p = iso(x, y, z);
      s += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="5" fill="' + MATH_COLORS[i % MATH_COLORS.length] + '"/>';
    });
    return svgFigure(s, 'نقاط ثلاثية الأبعاد');
  }
  let s = '<path d="M180 300 L380 380 L640 250 M380 380 L380 130" fill="none" stroke="#16283d" stroke-width="1.4"/>';
  for (let row = -3; row <= 3; row++) {
    let d = '';
    for (let x = -4; x <= 4; x++) {
      const z = kind === 'mesh3d' ? 0 : (mathEval(expr, x) / 5 + 1);
      const p = iso(x, row, z);
      d += (d ? ' L ' : 'M ') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    }
    s += '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-opacity=".85"/>';
  }
  if (kind === 'surface3d' || kind === 'func3d') {
    for (let x = -4; x <= 4; x += 2) {
      let d = '';
      for (let row = -3; row <= 3; row++) {
        const z = mathEval(expr, x) / 5 + 1;
        const p = iso(x, row, z);
        d += (d ? ' L ' : 'M ') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
      }
      s += '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.4" stroke-opacity=".6"/>';
    }
  }
  return svgFigure(s, kind === 'mesh3d' ? 'شبكة ثلاثية الأبعاد' : 'سطح ثلاثي الأبعاد: ' + expr);
}

function mathBuild(eq) {
  const kind = mathKind;
  const expr = String(eq === undefined || eq === null ? (mfExpr ? mfExpr.value : '') : eq).trim() || 'x^2';
  const tech = TECH_SHAPES.find(s => s[0] === kind);
  if (tech) return techShapeFigure(tech);
  if (PLOT_TYPES.some(p => p[0] === kind)) return mathPlotType(kind, expr);
  if (kind === 'function') {
    const xmin = mathInput(mfXmin, -5), xmax = mathInput(mfXmax, 5);
    const ymin = mathInput(mfYmin, -3), ymax = mathInput(mfYmax, 10);
    return mathPlot(expr, xmin, xmax, ymin, ymax, mfColor ? mfColor.value : '#C66B3D', 'f(x) = ' + expr);
  }
  if (kind === 'cartesian') return svgFigure(mathAxisMap(-5, 5, -5, 5, true).svg, 'شبكة إحداثيات');
  if (kind === 'numberline') {
    let s = '<line x1="50" y1="210" x2="710" y2="210" stroke="#16283d" stroke-width="1.8"/><path d="M 710 210 l -12 -7 l 0 14 Z" fill="#16283d"/>';
    for (let i = -5; i <= 5; i++) {
      const x = 80 + (i + 5) * 59;
      s += '<line x1="' + x + '" y1="202" x2="' + x + '" y2="218" stroke="#16283d" stroke-width="1.4"/>';
      s += '<text x="' + x + '" y="240" text-anchor="middle" font-size="13">' + i + '</text>';
    }
    return svgFigure(s, 'خط الأعداد');
  }
  if (kind === 'polar') {
    let s = '<line x1="60" y1="210" x2="700" y2="210" stroke="#16283d" stroke-width="1.4"/><line x1="380" y1="30" x2="380" y2="390" stroke="#16283d" stroke-width="1.4"/>';
    for (let r = 60; r <= 180; r += 60) s += '<circle cx="380" cy="210" r="' + r + '" fill="none" stroke="#c9d6dc" stroke-width="1.2"/>';
    for (let a = 0; a < 12; a++) {
      const rad = a * Math.PI / 6;
      s += '<line x1="380" y1="210" x2="' + (380 + 180 * Math.cos(rad)).toFixed(1) + '" y2="' + (210 + 180 * Math.sin(rad)).toFixed(1) + '" stroke="#e2e9ed" stroke-width="1"/>';
    }
    return svgFigure(s, 'شبكة قطبية');
  }
  if (kind === 'angle') {
    const deg = Math.max(5, Math.min(175, mathEval(expr, 0) || 60));
    const rad = deg * Math.PI / 180;
    const ex = 140 + 480 * Math.cos(rad), ey = 330 - 480 * Math.sin(rad);
    const ax = 140 + 110 * Math.cos(rad), ay = 330 - 110 * Math.sin(rad);
    const s = '<line x1="140" y1="330" x2="620" y2="330" stroke="#16283d" stroke-width="2"/>' +
      '<line x1="140" y1="330" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '" stroke="#16283d" stroke-width="2"/>' +
      '<path d="M 250 330 A 110 110 0 0 0 ' + ax.toFixed(1) + ' ' + ay.toFixed(1) + '" fill="none" stroke="#C66B3D" stroke-width="2.4"/>' +
      '<text x="250" y="302" font-size="18" fill="#C66B3D">' + deg.toFixed(0) + '°</text>' +
      '<text x="100" y="340" font-size="14">O</text>';
    return svgFigure(s, 'زاوية ' + deg.toFixed(0) + '°');
  }
  if (kind === 'triangle') {
    const side = Math.max(80, Math.min(420, mathEval(expr, 0) || 180));
    const half = side / 2, h = side * .78, topY = 340 - h;
    const s = '<polygon points="380,' + topY.toFixed(1) + ' ' + (380 - half).toFixed(1) + ',340 ' + (380 + half).toFixed(1) + ',340" fill="#fff2ec" stroke="#16283d" stroke-width="2"/>' +
      '<text x="374" y="' + (topY - 12).toFixed(1) + '" font-size="16">A</text>' +
      '<text x="' + (380 - half - 22).toFixed(1) + '" y="362" font-size="16">B</text>' +
      '<text x="' + (380 + half + 8).toFixed(1) + '" y="362" font-size="16">C</text>' +
      '<text x="380" y="' + (topY + h * .55).toFixed(1) + '" text-anchor="middle" font-size="13">a = ' + side.toFixed(0) + '</text>';
    return svgFigure(s, 'مثلث: a = ' + side.toFixed(0));
  }
  if (kind === 'circleR') {
    const r = Math.max(50, Math.min(180, mathEval(expr, 0) || 150));
    const s = '<circle cx="380" cy="210" r="' + r.toFixed(1) + '" fill="#eef4f8" stroke="#16283d" stroke-width="2"/>' +
      '<circle cx="380" cy="210" r="4" fill="#16283d"/>' +
      '<line x1="380" y1="210" x2="' + (380 + r).toFixed(1) + '" y2="210" stroke="#C66B3D" stroke-width="2"/>' +
      '<text x="' + (380 + r / 2).toFixed(1) + '" y="198" text-anchor="middle" font-size="16" fill="#C66B3D">r = ' + r.toFixed(0) + '</text>' +
      '<text x="366" y="232" font-size="14">O</text>';
    return svgFigure(s, 'دائرة: r = ' + r.toFixed(0));
  }
  if (kind === 'perpendicular') {
    const s = '<line x1="150" y1="300" x2="640" y2="300" stroke="#16283d" stroke-width="2"/>' +
      '<line x1="300" y1="300" x2="300" y2="80" stroke="#16283d" stroke-width="2"/>' +
      '<path d="M 300 270 L 330 270 L 330 300" fill="none" stroke="#C66B3D" stroke-width="2"/>';
    return svgFigure(s, 'خطان عموديان');
  }
  if (kind === 'parallel') {
    const s = '<line x1="120" y1="150" x2="640" y2="150" stroke="#16283d" stroke-width="2"/>' +
      '<line x1="120" y1="290" x2="640" y2="290" stroke="#16283d" stroke-width="2"/>' +
      '<path d="M 300 140 l 14 10 l -14 10 M 440 140 l 14 10 l -14 10" fill="none" stroke="#C66B3D" stroke-width="2"/>' +
      '<path d="M 300 280 l 14 10 l -14 10 M 440 280 l 14 10 l -14 10" fill="none" stroke="#C66B3D" stroke-width="2"/>';
    return svgFigure(s, 'خطان متوازيان');
  }
  if (kind === 'vector') {
    const s = '<line x1="140" y1="320" x2="600" y2="100" stroke="#C66B3D" stroke-width="3"/>' +
      '<path d="M 600 100 l -24 5 l 12 20 Z" fill="#C66B3D"/>' +
      '<circle cx="140" cy="320" r="4" fill="#16283d"/>' +
      '<text x="380" y="188" font-size="18" fill="#C66B3D">v</text>';
    return svgFigure(s, 'متجه');
  }
  if (kind === 'parabola') return mathPlot(expr, -5, 5, -3, 12, '#C66B3D', 'قطع مكافئ: y = ' + expr);
  if (kind === 'ellipse') return mathDualPlot(expr, 'قطع ناقص: y = ±' + expr);
  if (kind === 'hyperbola') return mathDualPlot(expr, 'قطع زائد: y = ±' + expr);
  if (kind === 'circle') return mathDualPlot(expr, 'دائرة: y = ±' + expr);
  if (kind === 'bar' || kind === 'line' || kind === 'pie') {
    return mathChart(mathChartValues(expr), mathLabels ? mathLabels.value : 'أ,ب,ج,د,هـ', kind);
  }
  return svgFigure(mathAxisMap(-5, 5, -5, 5, true).svg, 'شبكة إحداثيات');
}

function renderMathGallery(cat) {
  if (!mathGallery) return;
  const items = MATH_GALLERY[cat] || [];
  mathGallery.hidden = !items.length;
  mathGallery.innerHTML = items.map(([key, label]) =>
    '<button class="math-choice' + (mathKind === key ? ' active' : '') + '" type="button" data-mathkind="' + key + '">' + esc(label) + '</button>'
  ).join('');
}

const MATH_EQ_DEFAULTS = {
  function:'x^2', cartesian:'0', numberline:'0', polar:'25-x^2',
  angle:'60', triangle:'180', circleR:'150', perpendicular:'0', parallel:'0', vector:'x^2',
  parabola:'x^2', ellipse:'sqrt(25-x^2)', hyperbola:'sqrt(x^2-1)', circle:'sqrt(25-x^2)',
  bar:'x^2', line:'2*x+1', pie:'x^2'
};
const MATH_EQ_LABELS = {
  function:'y = f(x)', cartesian:'قيمة اختيارية', numberline:'قيمة اختيارية', polar:'r² = f(x)',
  angle:'قيمة الزاوية بالدرجات', triangle:'طول الضلع', circleR:'نصف القطر',
  perpendicular:'قيمة اختيارية', parallel:'قيمة اختيارية', vector:'اتجاه المتجه f(x)',
  parabola:'y = f(x)', ellipse:'y = ±f(x)', hyperbola:'y = ±f(x)', circle:'y = ±f(x)',
  bar:'القيم أو f(x)', line:'القيم أو f(x)', pie:'القيم أو f(x)'
};
function mathDefaultEq(kind) {
  if (MATH_EQ_DEFAULTS[kind]) return MATH_EQ_DEFAULTS[kind];
  if (PLOT_TYPES.some(p => p[0] === kind)) return (kind === 'lineplot' ? '2*x+1' : (kind === 'area' || kind === 'sinewave' ? 'sin(x)' : 'x^2'));
  return 'x^2';
}
function mathEqLabelFor(kind) {
  if (MATH_EQ_LABELS[kind]) return MATH_EQ_LABELS[kind];
  if (PLOT_TYPES.some(p => p[0] === kind)) return 'القيم أو y = f(x)';
  if (TECH_SHAPES.some(s => s[0] === kind)) return 'شكل رسم (لا يتطلب معادلة)';
  return 'f(x)';
}

let mathTargetFigure = null;

function renderMathPreview() {
  if (!mathPreview) return;
  const expr = mfExpr ? mfExpr.value.trim() : 'x^2';
  mathPreview.innerHTML = mathBuild(expr);
  const fig = mathPreview.querySelector('.math-figure');
  if (fig) { fig.dataset.mathKind = mathKind; fig.dataset.mathEq = expr; }
}

function setMathTab(cat, keepKind) {
  if (mathDrawTabs) mathDrawTabs.querySelectorAll('.math-tab').forEach(t => t.classList.toggle('active', t.dataset.mathtab === cat));
  document.querySelectorAll('[data-mathpanel]').forEach(p => { p.hidden = p.dataset.mathpanel !== cat; });
  if (!keepKind) {
    if (cat !== 'function' && MATH_GALLERY[cat]) mathKind = MATH_GALLERY[cat][0][0];
    else if (cat === 'function') mathKind = 'function';
    if (mfExpr) mfExpr.value = mathDefaultEq(mathKind);
  }
  if (mathEqLabel) mathEqLabel.textContent = 'المعادلة: ' + (mathEqLabelFor(mathKind));
  renderMathGallery(cat);
  renderMathPreview();
}

function openMathDrawDialog(figure) {
  if (!mathDrawDialog) return;
  mathTargetFigure = figure || null;
  if (mathUpdateBtn) mathUpdateBtn.hidden = !mathTargetFigure;
  if (mathDrawInsert) mathDrawInsert.hidden = !!mathTargetFigure;
  if (mathStroke) mathStroke.value = figure && figure.dataset.mathStroke ? figure.dataset.mathStroke : '1.6';
  if (mathSize) mathSize.value = figure && figure.dataset.mathW ? figure.dataset.mathW : '260';
  if (mfColor) mfColor.value = figure && figure.dataset.mathColor ? figure.dataset.mathColor : '#C66B3D';
  const kind = figure ? (figure.dataset.mathKind || 'function') : 'function';
  if (mfExpr) mfExpr.value = figure ? (figure.dataset.mathEq || mathDefaultEq(kind)) : 'x^2';
  const tab = kind === 'function' ? 'function' :
    (Object.keys(MATH_GALLERY).find(k => MATH_GALLERY[k].some(i => i[0] === kind)) || 'function');
  mathKind = kind;
  setMathTab(tab, true);
  renderMathGallery(tab);
  renderMathPreview();
  mathDrawDialog.showModal();
}

if (mathDrawTabs) mathDrawTabs.addEventListener('click', event => {
  const tab = event.target.closest('[data-mathtab]');
  if (tab) setMathTab(tab.dataset.mathtab);
});
if (mathGallery) mathGallery.addEventListener('click', event => {
  const btn = event.target.closest('[data-mathkind]');
  if (!btn) return;
  mathKind = btn.dataset.mathkind;
  mathGallery.querySelectorAll('.math-choice').forEach(b => b.classList.toggle('active', b === btn));
  if (mathEqLabel) mathEqLabel.textContent = 'المعادلة: ' + (mathEqLabelFor(mathKind));
  if (mfExpr && !mfExpr.value.trim()) mfExpr.value = mathDefaultEq(mathKind);
  renderMathPreview();
});
[['input', mfExpr], ['input', mfXmin], ['input', mfXmax], ['input', mfYmin], ['input', mfYmax],
 ['input', mfColor], ['input', mathValues], ['input', mathLabels], ['input', mathStroke], ['input', mathSize]].forEach(([ev, el]) => {
  if (el) el.addEventListener(ev, renderMathPreview);
});
if (mathDrawInsert) mathDrawInsert.addEventListener('click', () => {
  const html = mathPreview ? mathPreview.innerHTML.trim() : '';
  if (!html) { toast('اختر رسمًا أولًا.', 'error'); return; }
  insertHtml(html);
  mathDrawDialog.close();
  toast('أُدرج الرسم الرياضي.');
});
if (mathUpdateBtn) mathUpdateBtn.addEventListener('click', () => {
  if (!mathTargetFigure || !mathPreview) return;
  mathTargetFigure.innerHTML = mathPreview.innerHTML;
  mathTargetFigure.dataset.mathKind = mathKind;
  mathTargetFigure.dataset.mathEq = mfExpr ? mfExpr.value.trim() : '';
  const body = mathTargetFigure.closest('.paper-body');
  if (body) syncBodyFromDom(body);
  scheduleSave();
  mathDrawDialog.close();
  toast('تُحدّث الرسم حسب المعادلة.');
});

/* النقر على رسم مُدرج يفتح محرّره */
if (docCanvas) docCanvas.addEventListener('click', event => {
  if (document.body.dataset.view !== 'editor') return;
  const fig = event.target.closest('.math-figure');
  if (!fig || event.target.closest('.move-handle,.ce-tools,.layer-overlay')) return;
  openMathDrawDialog(fig);
});

/* ===== أدوات الرسم والرسوم البيانية من Mathcha (css-expand) =====
   الأشكال: محاور، موجات، منحنيات، مسطرة، شبكة + مكتبة كهربائية كاملة */
const TECH_SHAPES = [
  ['axis','محاور','M11,2 L11,18 M9,4 L11,2 L13,4 M2,10 L20,10 M18,8 L20,10 L18,12'],
  ['wave','موجة','M2.59,10.62 C3.24,13.89 3.86,17 4.59,17 M4.59,17 C5.31,17 5.94,13.89 6.59,10.62 M6.59,10.62 C7.24,7.34 7.86,4.23 8.59,4.23 M8.59,4.23 C9.31,4.23 9.94,7.34 10.59,10.62 M10.59,10.62 C11.24,13.89 11.86,17 12.59,17 M12.59,17 C13.31,17 13.94,13.89 14.59,10.62 M14.59,10.62 C15.24,7.34 15.86,4.23 16.59,4.23 M16.59,4.23 C17.31,4.23 17.94,7.34 18.59,10.62'],
  ['parabola','y=x²','M3.664580556367241,4 Q9.83229027818362,28 16,4'],
  ['cubic','y=x³','M4,18 C8.333333333333332,-10.979999999999997 12.666666666666666,32.98 17,4'],
  ['spring','نابض','M2.87,9.35 C3.25,6.52 4.5,3.7 7,3.7 M7,3.7 C12,3.7 12,15 10,15 M10,15 C8,15 8,3.7 13,3.7 M13,3.7 C18,3.7 18,15 16,15 M16,15 C14,15 14,3.7 19,3.7'],
  ['brace','قوس','M6,6 Q6,13 13,13 L12.86,13 Q22.86,13 22.86,20 Q22.86,13 32.86,13 M29.86,13 L32,13 Q39,13 39,6','0 0 45 22'],
  ['ruler','مسطرة','M3,7 L23,7 M8,4 L8,10 M13,4 L13,10 M18,4 L18,10'],
  ['protractor','منقلة','M3,10 C8,4 16,4 21,11 M5.46,4.17 L8.25,9.48 M11.73,2.62 L11.68,8.62 M17.94,4.26 L15.07,9.53 M22.62,8.19 L17.99,12.01'],
  ['grid','شبكة','M2,4 L20,4 M2,11 L20,11 M2,18 L20,18 M4,2 L4,20 M11,2 L11,20 M18,2 L18,20'],
  ['andgate','بوابة AND','M5.8,4 L11.5,4 C14.65,4 17.2,6.69 17.2,10 C17.2,13.31 14.65,16 11.5,16 L5.8,16 L5.8,4 Z M2,6 L5.8,6 M2,14 L5.8,14 M17.2,10 L21,10'],
  ['nandgate','بوابة NAND','M5.52,4 L10.8,4 C13.71,4 16.07,6.69 16.07,10 C16.07,13.31 13.71,16 10.8,16 L5.52,16 L5.52,4 Z M2,6 L5.52,6 M2,14 L5.52,14 M18.19,10 L21,10 M16.07,10 C16.07,9.34 16.55,8.8 17.13,8.8 C17.71,8.8 18.19,9.34 18.19,10 C18.19,10.66 17.71,11.2 17.13,11.2 C16.55,11.2 16.07,10.66 16.07,10 Z'],
  ['orgate','بوابة OR','M4.85,4 L9.6,4 C12.91,4.11 15.88,6.45 17.2,10 C15.88,13.55 12.91,15.89 9.6,16 L4.85,16 C6.89,12.29 6.89,7.71 4.85,4 Z M2,6 L5.8,6 M2,14 L5.8,14 M17.2,10 L21,10'],
  ['xorgate','بوابة XOR','M4.85,4 L9.6,4 C12.91,4.11 15.88,6.45 17.2,10 C15.88,13.55 12.91,15.89 9.6,16 L4.85,16 C6.89,12.29 6.89,7.71 4.85,4 Z M2,6 L5.8,6 M2,14 L5.8,14 M17.2,10 L21,10 M3.9,4 C5.94,7.71 5.94,12.29 3.9,16'],
  ['norgate','بوابة NOR','M4.64,4 L9.04,4 C12.11,4.11 14.85,6.45 16.07,10 C14.85,13.55 12.11,15.89 9.04,16 L4.64,16 C6.52,12.29 6.52,7.71 4.64,4 Z M2,6 L5.52,6 M2,14 L5.52,14 M18.19,10 L21,10 M16.07,10 C16.07,9.34 16.55,8.8 17.13,8.8 C17.71,8.8 18.19,9.34 18.19,10 C18.19,10.66 17.71,11.2 17.13,11.2 C16.55,11.2 16.07,10.66 16.07,10 Z'],
  ['notgate','بوابة NOT','M5.52,4 L16.07,10 L5.52,16 L5.52,4 Z M2,10 L5.52,10 M18.19,10 L21,10 M16.07,10 C16.07,9.34 16.55,8.8 17.13,8.8 C17.71,8.8 18.19,9.34 18.19,10 C18.19,10.66 17.71,11.2 17.13,11.2 C16.55,11.2 16.07,10.66 16.07,10 Z'],
  ['resistor','مقاوم','M5.42,6 L17.58,6 L17.58,14 L5.42,14 L5.42,6 Z M2,10 L5.42,10 M17.58,10 L21,10'],
  ['resistor2','مقاوم متعرج','M2,10 L5.42,10 L6.18,6 L7.7,14 L9.22,6 L10.74,14 L12.26,6 L13.78,14 L15.3,6 L16.82,14 L17.58,10 L21,10'],
  ['memristor','ميمريستور','M2,10 L5.42,10 L5.42,6 L6.94,6 L6.94,14 L8.46,14 L8.46,6 L9.98,6 L9.98,14 L11.5,14 L11.5,6 L13.02,6 L13.02,14 L14.54,14 L14.54,6 L16.06,6 L16.06,14 L17.58,14 L17.58,10 L21,10'],
  ['capacitor','مكثف','M2,10 L10.55,10 M12.45,6 L12.45,14 M10.55,6 L10.55,14 M12.45,10 L21,10'],
  ['inductor','ملف','M2,14 L2,8.35 C2,7.05 3.06,6 4.38,6 C5.69,6 6.75,7.05 6.75,8.35 C6.75,7.05 7.81,6 9.13,6 C10.44,6 11.5,7.05 11.5,8.35 C11.5,7.05 12.56,6 13.88,6 C15.19,6 16.25,7.05 16.25,8.35 C16.25,7.05 17.31,6 18.63,6 C19.94,6 21,7.05 21,8.35 L21,14'],
  ['switch2','مفتاح ثنائي','M2,13.08 L5.8,13.08 M17.2,13.08 L21,13.08 M7.32,12.77 L16.44,8.15 M17.2,6.92 L21,6.92 M15.68,13.08 C15.68,12.57 16.02,12.15 16.44,12.15 C16.86,12.15 17.2,12.57 17.2,13.08 C17.2,13.59 16.86,14 16.44,14 C16.02,14 15.68,13.59 15.68,13.08 Z M5.8,13.08 C5.8,12.57 6.14,12.15 6.56,12.15 C6.98,12.15 7.32,12.57 7.32,13.08 C7.32,13.59 6.98,14 6.56,14 C6.14,14 5.8,13.59 5.8,13.08 Z'],
  ['switch','مفتاح بسيط','M2,12.74 L5.8,12.74 M17.2,12.74 L21,12.74 M7.32,12.32 L16.44,6 M15.68,12.74 C15.68,12.04 16.02,11.47 16.44,11.47 C16.86,11.47 17.2,12.04 17.2,12.74 C17.2,13.43 16.86,14 16.44,14 C16.02,14 15.68,13.43 15.68,12.74 Z'],
  ['diode','صمام ثنائي','M7.7,4 L15.3,10 L7.7,16 L7.7,4 Z M2,10 L7.7,10 M15.3,4 L15.3,16 M15.3,10 L21,10'],
  ['speaker','مكبر صوت','M21,16 L21,4 L13.4,7.6 L9.6,7.6 L9.6,12.4 L13.4,12.4 L21,16 Z M2,11.2 L9.6,11.2 M2,8.8 L9.6,8.8'],
  ['headphone','سماعة','M2,12.79 C2,11.01 3.03,9.57 4.3,9.57 C5.57,9.57 6.61,11.01 6.61,12.79 C6.61,14.56 5.57,16 4.3,16 C3.03,16 2,14.56 2,12.79 Z M16.39,12.79 C16.39,11.01 17.43,9.57 18.7,9.57 C19.97,9.57 21,11.01 21,12.79 C21,14.56 19.97,16 18.7,16 C17.43,16 16.39,14.56 16.39,12.79 Z M2.58,10.64 C2.58,6.98 6.57,4 11.5,4 C16.43,4 20.42,6.98 20.42,10.64'],
  ['battery','بطارية','M2,10 L10.55,10 M12.45,4 L12.45,16 M12.45,10 L21,10 M9.79,7 L10.55,7 L10.55,13 L9.79,13 L9.79,7 Z'],
  ['fuse','فتيل','M5.42,8 L17.58,8 L17.58,12 L5.42,12 L5.42,8 Z M2,10 L5.42,10 M17.58,10 L21,10 M6.75,8 L6.75,12 M16.25,8 L16.25,12'],
  ['bulb','مصباح','M3.58,10 C3.58,6.69 7.13,4 11.5,4 C15.87,4 19.42,6.69 19.42,10 C19.42,13.31 15.87,16 11.5,16 C7.13,16 3.58,13.31 3.58,10 Z M5.86,5.73 L17.14,14.27 M17.14,5.73 L5.86,14.27 M2,10 L3.58,10 M19.42,10 L21,10'],
  ['ground','تأريض','M2,8 L11.5,16 L21,8 L2,8 Z M11.5,4 L11.5,8'],
  ['antenna','هوائي','M2,4 L11.5,8.8 L21,4 M11.5,4 L11.5,16'],
  ['pulse','نبضة','M2,16 L7.28,16 L7.28,4 L15.72,4 L15.72,16 L21,16'],
  ['sawtooth','موجة سن المنشار','M2,16 L8.33,4 L8.33,16 L14.67,4 L14.67,16 L21,4 L21,16'],
  ['sinewave','موجة جيبية','M2,9.98 C5.87,4.03 7.69,4 11.5,9.98 C15.31,15.96 17.1,16 21,9.98'],
  ['squarewave','موجة مربعة','M2,10 L2,4 L11.5,4 L11.5,16 L21,16 L21,10']
];

/* ===== اللوحة الثانية: أنواع الرسوم البيانية ===== */
const PLOT_TYPES = [
  ['function','رسم دالة'], ['func3d','رسم دالة ثلاثي الأبعاد'], ['xymatrix','مصفوفة إحداثيات'],
  ['scatter','مخطط نقاط'], ['lineplot','مخطط خطي'], ['area','مخطط مساحة'],
  ['contour','مخطط كفاف'], ['heatmap','خريطة حرارية'], ['pieplot','مخطط دائري'],
  ['barplot','مخطط أعمدة'], ['surface3d','سطح ثلاثي الأبعاد'], ['scatter3d','نقاط ثلاثية الأبعاد'], ['mesh3d','شبكة ثلاثية الأبعاد']
];

function techShapeFigure(shape) {
  const [, label, d, vb] = shape;
  return '<figure class="doc-figure math-figure"' + mathFigureAttrs() + '><svg class="tech-symbol" viewBox="' + (vb || '0 0 23 20') +
    '" width="230" height="200"><path d="' + d + '"/></svg><figcaption>' + esc(label) + '</figcaption></figure><p><br></p>';
}

MATH_GALLERY.plots = PLOT_TYPES.map(([id, label]) => [id, label]);
MATH_GALLERY.tech = TECH_SHAPES.map(([id, label]) => [id, label]);

/* ---------- لوحة إكمال الرموز بنمط Mathcha (ac-main) ---------- */
const AC_CUSTOM_KEY = 'midad.acSymbols.v1';
const AC_SYMBOLS = [
  { name:'\\power', icon:'xⁿ', shortcut:'( ^ )', tex:'^{□}', cat:'composite' },
  { name:'\\index', icon:'xₙ', shortcut:'( _ )', tex:'_{□}', cat:'composite' },
  { name:'\\sqrt', icon:'√', shortcut:'⇧', tex:'\\sqrt{□}', cat:'composite' },
  { name:'\\frac', icon:'─', tex:'\\frac{□}{□}', cat:'composite' },
  { name:'\\binom', icon:'()', tex:'\\binom{n}{k}', cat:'composite' },
  { name:'\\lim', icon:'lim', tex:'\\lim_{x→0}', cat:'composite' },
  { name:'\\sum', icon:'∑', tex:'\\sum_{i=1}^{n}', cat:'composite' },
  { name:'\\prod', icon:'∏', tex:'\\prod_{i=1}^{n}', cat:'composite' },
  { name:'\\int', icon:'∫', tex:'\\int_{a}^{b}', cat:'composite' },
  { name:'\\hat', icon:'x̂', tex:'\\hat{x}', cat:'composite' },
  { name:'\\bar', icon:'x̄', tex:'\\bar{x}', cat:'composite' },
  { name:'\\vec', icon:'x⃗', tex:'\\vec{x}', cat:'composite' },
  { name:'\\tilde', icon:'x̃', tex:'\\tilde{x}', cat:'composite' },
  { name:'\\dot', icon:'ẋ', tex:'\\dot{x}', cat:'composite' },
  { name:'\\inline-diagram', icon:'◫', tex:'', cat:'composite', draw:'function' }
];
[['alpha','α'],['beta','β'],['gamma','γ'],['delta','δ'],['epsilon','ε'],['zeta','ζ'],['eta','η'],['theta','θ'],['iota','ι'],['kappa','κ'],['lambda','λ'],['mu','μ'],['nu','ν'],['xi','ξ'],['pi','π'],['rho','ρ'],['sigma','σ'],['tau','τ'],['upsilon','υ'],['phi','φ'],['chi','χ'],['psi','ψ'],['omega','ω'],['Gamma','Γ'],['Delta','Δ'],['Theta','Θ'],['Lambda','Λ'],['Xi','Ξ'],['Pi','Π'],['Sigma','Σ'],['Phi','Φ'],['Psi','Ψ'],['Omega','Ω']]
  .forEach(([n, i]) => AC_SYMBOLS.push({ name:'\\' + n, icon:i, tex:'\\' + n, cat:'categories' }));
[['times','×'],['div','÷'],['pm','±'],['mp','∓'],['cdot','·'],['infty','∞'],['partial','∂'],['nabla','∇'],['sum','∑'],['prod','∏'],['int','∫'],['sqrt','√'],['le','≤'],['ge','≥'],['neq','≠'],['approx','≈'],['propto','∝'],['in','∈'],['subset','⊂'],['cup','∪'],['cap','∩'],['emptyset','∅'],['forall','∀'],['exists','∃'],['to','→'],['leftarrow','←'],['leftrightarrow','↔'],['Rightarrow','⇒'],['mapsto','↦'],['angle','∠'],['perp','⊥'],['parallel','∥']]
  .forEach(([n, i]) => AC_SYMBOLS.push({ name:'\\' + n, icon:i, tex:'\\' + n, cat:'categories' }));
[['!','!'],['#','#'],['$','$'],['%','%'],['&','&'],['(', '('],[')', ')'],['*','*'],['+','+'],[',',','],['.','.'],['/','/']]
  .forEach(([n, i]) => AC_SYMBOLS.push({ name:n, icon:i, tex:n, cat:'categories' }));

function loadAcCustom() {
  try { const v = JSON.parse(localStorage.getItem(AC_CUSTOM_KEY) || '[]'); return Array.isArray(v) ? v : []; }
  catch (err) { return []; }
}
function saveAcCustom(list) { try { localStorage.setItem(AC_CUSTOM_KEY, JSON.stringify(list)); } catch (err) { /* ignore */ } }
function insertTextAtCaret(input, text) {
  if (!input) return;
  const start = typeof input.selectionStart === 'number' ? input.selectionStart : input.value.length;
  const end = typeof input.selectionEnd === 'number' ? input.selectionEnd : start;
  input.value = input.value.slice(0, start) + text + input.value.slice(end);
  input.focus();
  input.setSelectionRange(start + text.length, start + text.length);
}
let acItems = [];
function renderAc() {
  if (!acList) return;
  const active = acTabs && acTabs.querySelector('.ac-tab.active');
  const tab = active ? active.dataset.actab : 'all';
  const q = (acSearch && acSearch.value || '').trim().toLowerCase();
  acItems = tab === 'custom' ? loadAcCustom() : (tab === 'all' ? AC_SYMBOLS.slice() : AC_SYMBOLS.filter(s => s.cat === tab));
  if (q) acItems = acItems.filter(s => (s.name + ' ' + (s.icon || '') + ' ' + (s.shortcut || '')).toLowerCase().includes(q));
  if (!acItems.length) {
    acList.innerHTML = '<div class="ac-empty">لا توجد رموز مطابقة' + (tab === 'custom' ? ' — أضف رمزًا أدناه' : '') + '</div>' +
      (tab === 'custom' ? '<div style="padding:6px;display:flex;gap:4px"><input id="acNewName" aria-label="اسم الرمز" placeholder="\\اسم" dir="ltr" style="flex:1;min-width:0"><input id="acNewIcon" aria-label="رمز العرض" placeholder="الرمز" style="width:54px"><button class="btn btn-soft btn-sm" type="button" id="acAdd">إضافة</button></div>' : '');
    return;
  }
  acList.innerHTML = acItems.map((s, idx) =>
    '<div class="ac-item" role="option" data-acidx="' + idx + '" title="' + esc(s.name) + '">' +
      '<span class="ac-name">' + esc(s.name) + '</span>' +
      '<span class="ac-shortcut">' + esc(s.shortcut || '') + '</span><span class="ac-icon">' + s.icon + '</span></div>'
  ).join('');
}
if (mfExpr) mfExpr.addEventListener('input', () => {
  if (eqTexPreview) eqTexPreview.innerHTML = texToMath(mfExpr.value);
});
if (acSearch) acSearch.addEventListener('input', renderAc);
if (acTabs) acTabs.addEventListener('click', event => {
  const tab = event.target.closest('[data-actab]');
  if (!tab) return;
  acTabs.querySelectorAll('.ac-tab').forEach(t => t.classList.toggle('active', t === tab));
  renderAc();
});
if (acList) acList.addEventListener('click', event => {
  if (event.target.closest('#acAdd')) {
    const nameEl = acList.querySelector('#acNewName'), iconEl = acList.querySelector('#acNewIcon');
    const name = (nameEl && nameEl.value || '').trim();
    if (!name) { toast('اكتب اسم الرمز أولًا.', 'error'); return; }
    const list = loadAcCustom();
    list.push({ name: name.startsWith('\\') ? name : '\\' + name, icon: (iconEl && iconEl.value || name).trim(), tex: name.startsWith('\\') ? name : '\\' + name, cat:'custom' });
    saveAcCustom(list);
    renderAc();
    return;
  }
  const item = event.target.closest('[data-acidx]');
  if (!item) return;
  const sym = acItems[Number(item.dataset.acidx)];
  if (!sym) return;
  if (sym.draw) { if (!mathDrawDialog.open) openMathDrawDialog(); setMathTab(sym.draw); return; }
  if (mfExpr) {
    insertTextAtCaret(mfExpr, sym.tex);
    mfExpr.dispatchEvent(new Event('input', { bubbles:true }));
  }
  acList.querySelectorAll('.ac-item').forEach(el => el.classList.toggle('selected', el === item));
});

/* ---------- عمليات الأقسام ---------- */
function addBlankPage() {
  const doc = activeDoc();
  if (!doc) return;
  const section = { id: uid(), title: '', body: '', blank: true };
  markUndoState(doc);
  doc.sections.push(section);
  renderEditor(true);
  scheduleSave();
  commitUndo(doc, 'إضافة صفحة فارغة');
  requestAnimationFrame(() => {
    const paper = docCanvas.querySelector('[data-sec-paper="' + section.id + '"]');
    if (paper) {
      paper.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const body = paper.querySelector('.paper-body');
      if (body) body.focus();
    }
  });
  toast('أُضيفت صفحة فارغة.');
}

function addSection() {
  const doc = activeDoc();
  if (!doc) return;
  const section = { id: uid(), title: '', body: '', blank: false };
  markUndoState(doc);
  doc.sections.push(section);
  renderEditor(true);
  scheduleSave();
  commitUndo(doc, 'إضافة قسم');
  requestAnimationFrame(() => {
    const paper = docCanvas.querySelector('[data-sec-paper="' + section.id + '"]');
    if (paper) {
      paper.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const heading = paper.querySelector('h2');
      if (heading) heading.focus();
    }
  });
  toast('أُضيف قسم جديد.');
}

function moveSection(id, delta) {
  const doc = activeDoc();
  if (!doc) return;
  const index = doc.sections.findIndex(s => s.id === id);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= doc.sections.length) return;
  markUndoState(doc);
  const tmp = doc.sections[index];
  doc.sections[index] = doc.sections[target];
  doc.sections[target] = tmp;
  renderEditor(true);
  scheduleSave();
  commitUndo(doc, 'ترتيب الأقسام');
  const paper = docCanvas.querySelector('[data-sec-paper="' + id + '"]');
  if (paper) paper.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function deleteSection(id) {
  const doc = activeDoc();
  if (!doc) return;
  const section = doc.sections.find(s => s.id === id);
  if (section && ((section.body || '').trim() || (section.title || '').trim())) {
    const ok = await askConfirm({
      title: 'حذف القسم',
      text: 'سيُحذف «' + (section.title || 'قسم بدون عنوان') + '» ومحتواه نهائيًا.',
      label: 'حذف القسم'
    });
    if (!ok) return;
  }
  markUndoState(doc);
  doc.sections = doc.sections.filter(s => s.id !== id);
  renderEditor(true);
  scheduleSave();
  commitUndo(doc, 'حذف قسم');
  toast('تم حذف القسم.');
}

/* ---------- إعدادات المستند ---------- */
accentSwatches.addEventListener('click', event => {
  const btn = event.target.closest('[data-accent]');
  const doc = activeDoc();
  if (!btn || !doc) return;
  doc.accent = btn.dataset.accent;
  docCanvas.dataset.accent = doc.accent;
  syncEditorChrome(doc);
  scheduleSave();
});

/* لون هوية مخصص من مربع الألوان */
if (customAccentInput) {
  customAccentInput.addEventListener('input', () => {
    const doc = activeDoc();
    if (!doc) return;
    if (!/^#[0-9a-fA-F]{6}$/.test(customAccentInput.value)) return;
    doc.accent = 'custom';
    doc.customAccent = customAccentInput.value;
    docCanvas.dataset.accent = 'custom';
    docCanvas.style.setProperty('--custom-accent', doc.customAccent);
    syncEditorChrome(doc);
    scheduleSave();
  });
}

/* مفتاح شعار مِداد واسمه في الغلاف: يتحكم في عنصري brand و stamp معًا */
if (brandSwitch) {
  brandSwitch.addEventListener('click', () => {
    const doc = activeDoc();
    if (!doc) return;
    const show = !brandVisible(doc);
    let list = (doc.coverElements || []).slice();
    ['brand', 'stamp'].forEach(el => {
      const i = list.indexOf(el);
      if (show && i < 0) list.push(el);
      if (!show && i >= 0) list.splice(i, 1);
    });
    doc.coverElements = list;
    brandSwitch.setAttribute('aria-checked', String(show));
    renderCoverElementsToggles(doc);
    renderEditor(true);
    scheduleSave();
  });
}

/* ----- تكبير الصفحة وتصغيرها (يُحفظ لكل التطبيق ولا يؤثر في الطباعة) ----- */
const ZOOM_KEY = 'midad.canvasZoom';
const ZOOM_MIN = 0.5, ZOOM_MAX = 2;

function loadZoom() {
  let z = 1;
  try { z = Number(localStorage.getItem(ZOOM_KEY)) || 1; } catch (err) { z = 1; }
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 10) / 10));
}

function applyZoom() {
  if (!docCanvas) return;
  docCanvas.style.setProperty('--doc-zoom', String(canvasZoom));
  document.body.dataset.zoom = String(canvasZoom);
  if (zoomResetBtn) zoomResetBtn.textContent = toAr(Math.round(canvasZoom * 100)) + '٪';
  try { localStorage.setItem(ZOOM_KEY, String(canvasZoom)); } catch (err) { /* تجاهل */ }
}

let canvasZoom = loadZoom();
if (zoomInBtn) zoomInBtn.addEventListener('click', () => {
  canvasZoom = Math.min(ZOOM_MAX, Math.round((canvasZoom + 0.1) * 10) / 10);
  applyZoom();
});
if (zoomOutBtn) zoomOutBtn.addEventListener('click', () => {
  canvasZoom = Math.max(ZOOM_MIN, Math.round((canvasZoom - 0.1) * 10) / 10);
  applyZoom();
});
if (zoomResetBtn) zoomResetBtn.addEventListener('click', () => {
  canvasZoom = 1;
  applyZoom();
});
applyZoom();

fontScale.addEventListener('click', event => {
  const btn = event.target.closest('[data-font]');
  const doc = activeDoc();
  if (!btn || !doc) return;
  doc.fontSize = btn.dataset.font;
  docCanvas.dataset.font = doc.fontSize;
  syncEditorChrome(doc);
  scheduleSave();
});

frameSelect.addEventListener('change', () => {
  const doc = activeDoc();
  if (!doc) return;
  doc.frame = FRAME_KEYS.includes(frameSelect.value) ? frameSelect.value : 'none';
  docCanvas.dataset.frame = doc.frame;
  scheduleSave();
});

[[columnsSelect, 'columns', v => ['1','2','3'].indexOf(v) >= 0 ? v : '1', 'عدد الأعمدة'],
 [pageBorderSelect, 'pageBorder', v => ['none','solid','double','dashed'].indexOf(v) >= 0 ? v : 'none', 'حدود الصفحة']].forEach(pair => {
  const [el, key, norm, label] = pair;
  if (!el) return;
  el.addEventListener('change', () => {
    const doc = activeDoc();
    if (!doc) return;
    doc[key] = norm(el.value);
    applyAdvancedPage(doc);
    scheduleSave();
    toast(label + ': ' + el.options[el.selectedIndex].text);
  });
});
if (pageColorInput) pageColorInput.addEventListener('input', () => {
  const doc = activeDoc();
  if (!doc) return;
  doc.pageColor = /^#[0-9a-fA-F]{6}$/.test(pageColorInput.value) ? pageColorInput.value : '#ffffff';
  applyAdvancedPage(doc);
  scheduleSave();
});
if (firstHeadInput) firstHeadInput.addEventListener('input', () => {
  const doc = activeDoc();
  if (!doc) return;
  doc.firstPageHeader = firstHeadInput.value.slice(0, 160);
  const el = $('[data-first-head]', docCanvas);
  if (el) el.textContent = doc.firstPageHeader;
  scheduleSave();
});

marginSelect.addEventListener('change', () => {
  const doc = activeDoc();
  if (!doc) return;
  const val = MARGIN_KEYS.includes(marginSelect.value) ? marginSelect.value : 'normal';
  doc.margins = val;
  if (val !== 'custom') {
    /* القالب الجاهز يعيد ضبط الاتجاهات الأربعة إلى قيمه الافتراضية */
    doc.marginsMm = Object.assign({}, MARGIN_MM[val]);
    syncMarginInputs(doc);
  }
  docCanvas.dataset.margins = doc.margins;
  applyMargins(doc);
  scheduleSave();
});

/* الهوامش بالاتجاهات الأربعة: أي تعديل يجعل الهوامش مخصّصة */
function readMarginInputs() {
  const clamp = v => {
    const n = Math.round(Number(v) * 10) / 10;
    return isFinite(n) ? Math.min(80, Math.max(0, n)) : 0;
  };
  return {
    t: clamp(margTEl ? margTEl.value : 0),
    r: clamp(margREl ? margREl.value : 0),
    b: clamp(margBEl ? margBEl.value : 0),
    l: clamp(margLEl ? margLEl.value : 0)
  };
}

function applyCustomMargins() {
  const doc = activeDoc();
  if (!doc) return;
  doc.margins = 'custom';
  doc.marginsMm = readMarginInputs();
  syncMarginInputs(doc);  /* إظهار القيم المقيَّدة في المدخلات */
  if (marginSelect) marginSelect.value = 'custom';
  docCanvas.dataset.margins = 'custom';
  applyMargins(doc);
  scheduleSave();
}

[margTEl, margREl, margBEl, margLEl].forEach(el => {
  if (el) el.addEventListener('input', applyCustomMargins);

  [pageSizeSelect, orientationSelect].forEach(sel => {
    if (!sel) return;
    sel.addEventListener('change', () => {
      const doc = activeDoc();
      if (!doc) return;
      doc.pageSize = pageSizeSelect.value;
      doc.orientation = orientationSelect.value;
      applyPageSize(doc);
      renderEditor(true);
      const reflowed = autoPaginateAll();
      const d = pageDims(doc);
      toast(reflowed
        ? 'مقاس الصفحة: ' + d.name + ' — ' + (doc.orientation === 'landscape' ? 'أفقي' : 'عمودي') + ' — أُعيد توزيع الصفحات.'
        : 'مقاس الصفحة: ' + d.name + ' — ' + (doc.orientation === 'landscape' ? 'أفقي' : 'عمودي') + '.');
    });
  });
});

if (margDeleteBtn) {
  margDeleteBtn.addEventListener('click', () => {
    if (margTEl) margTEl.value = '0';
    if (margREl) margREl.value = '0';
    if (margBEl) margBEl.value = '0';
    if (margLEl) margLEl.value = '0';
    applyCustomMargins();
    toast('حُذفت هوامش الصفحة — المحتوى الآن بكامل عرض الورقة.');
  });
}

if (frameGradSwitch) {
  frameGradSwitch.addEventListener('click', () => {
    const doc = activeDoc();
    if (!doc) return;
    doc.frameGradient = doc.frameGradient === false;
    docCanvas.dataset.frameGradient = doc.frameGradient ? 'on' : 'off';
    frameGradSwitch.setAttribute('aria-checked', String(!!doc.frameGradient));
    scheduleSave();
  });
}

pageNumSwitch.addEventListener('click', () => {
  const doc = activeDoc();
  if (!doc) return;
  doc.showPageNumbers = !doc.showPageNumbers;
  docCanvas.classList.toggle('hide-foot', doc.showPageNumbers === false);
  pageNumSwitch.setAttribute('aria-checked', String(doc.showPageNumbers !== false));
  scheduleSave();
  toast(doc.showPageNumbers ? 'أُظهر ترقيم الصفحات.' : 'أُخفي ترقيم الصفحات.');
});

tocSwitch.addEventListener('click', () => {
  const doc = activeDoc();
  if (!doc) return;
  doc.showToc = !doc.showToc;
  renderEditor(true);
  scheduleSave();
  toast(doc.showToc ? 'أُضيفت صفحة الفهرس.' : 'أُخفيت صفحة الفهرس.');
});

if (coverSwitch) {
  coverSwitch.addEventListener('click', () => {
    const doc = activeDoc();
    if (!doc) return;
    doc.showCover = !(doc.showCover !== false);
    renderEditor(true);
    scheduleSave();
    toast(doc.showCover ? 'أُضيفت صفحة الغلاف.' : 'أُخفيت صفحة الغلاف.');
  });
}

if (backSwitch) {
  backSwitch.addEventListener('click', () => {
    const doc = activeDoc();
    if (!doc) return;
    doc.showBackCover = !doc.showBackCover;
    renderEditor(true);
    scheduleSave();
    toast(doc.showBackCover ? 'أُضيف الغلاف الخلفي — حرّر نصوصه مباشرة على الصفحة.' : 'أُخفي الغلاف الخلفي.');
  });
}

deleteDocBtn.addEventListener('click', () => {
  const doc = activeDoc();
  if (doc) removeDoc(doc.id, true);
});

addSectionBtn.addEventListener('click', () => {
  addSection();
  closeSidebar();
});

addBlankPageBtn.addEventListener('click', () => {
  addBlankPage();
  closeSidebar();
});

outlineList.addEventListener('click', event => {
  const btn = event.target.closest('[data-goto]');
  if (!btn) return;
  const paper = docCanvas.querySelector('[data-sec-paper="' + btn.dataset.goto + '"]');
  if (paper) paper.scrollIntoView({ behavior: 'smooth', block: 'start' });
  closeSidebar();
});

function closeSidebar() {
  document.body.classList.remove('sidebar-open');
  sidebarToggle.setAttribute('aria-expanded', 'false');
}

sidebarToggle.addEventListener('click', () => {
  const open = document.body.classList.toggle('sidebar-open');
  sidebarToggle.setAttribute('aria-expanded', String(open));
});

sidebarOverlay.addEventListener('click', closeSidebar);

docTitleInput.addEventListener('input', () => {
  const doc = activeDoc();
  if (!doc) return;
  doc.title = docTitleInput.value.slice(0, 120);
  const coverTitle = docCanvas.querySelector('[data-cover="title"]');
  if (coverTitle && document.activeElement !== coverTitle) coverTitle.textContent = doc.title;
  document.title = (doc.title || 'مستند') + ' — مِداد';
  updateDocTitleRefs(doc);
  updateTocDom();
  scheduleSave();
});

/* ---------- نافذة مستند جديد ---------- */
const TEMPLATE_KEYS = ['blank', 'lecture', 'summary', 'exam', 'book'];

function openNewDoc(template) {
  template = TEMPLATE_KEYS.includes(template) ? template : 'blank';
  newDocForm.reset();
  const radio = $('input[name="template"][value="' + template + '"]', templatePicker);
  if (radio) radio.checked = true;
  newTitle.value = '';
  newSubtitle.value = '';
  newAuthor.value = '';
  newInstitution.value = '';
  newYear.value = String(new Date().getFullYear());
  newAccent.value = 'coral';
  $('#newPageSize').value = 'A4';
  $('#newOrientation').value = 'portrait';
  newDocDialog.showModal();
  setTimeout(() => newTitle.focus(), 60);
}

newDocForm.addEventListener('submit', event => {
  event.preventDefault();
  const title = newTitle.value.trim();
  if (!title) {
    newTitle.focus();
    toast('اكتب عنوان المستند أولًا.', 'error');
    return;
  }
  const checked = $('input[name="template"]:checked', templatePicker);
  const template = checked ? checked.value : 'blank';
  const doc = normalizeDoc({
    title: title,
    subtitle: newSubtitle.value.trim(),
    author: newAuthor.value.trim(),
    institution: newInstitution.value.trim(),
    year: newYear.value.trim(),
    accent: newAccent.value,
    pageSize: $('#newPageSize').value,
    orientation: $('#newOrientation').value,
    type: template === 'blank' ? 'handout' : template,
    showToc: true,
    sections: templateSections(template)
  });
  doc.createdAt = doc.updatedAt = Date.now();
  state.docs.unshift(doc);
  persist();
  newDocDialog.close();
  openDoc(doc.id);
  toast('تم إنشاء المستند. ابدأ الكتابة!');
});

/* ---------- نافذة التأكيد ---------- */
let confirmResolve = null;

function askConfirm(options) {
  confirmHeading.textContent = options.title || 'تأكيد';
  confirmText.textContent = options.text || '';
  confirmOk.textContent = options.label || 'تأكيد';
  confirmDialog.showModal();
  return new Promise(resolve => { confirmResolve = resolve; });
}

confirmOk.addEventListener('click', () => {
  const resolve = confirmResolve;
  confirmResolve = null;
  confirmDialog.close();
  if (resolve) resolve(true);
});

confirmDialog.addEventListener('close', () => {
  if (confirmResolve) {
    const resolve = confirmResolve;
    confirmResolve = null;
    resolve(false);
  }
});

/* ---------- إغلاق النوافذ ---------- */
document.addEventListener('click', event => {
  if (!event.target || typeof event.target.closest !== 'function') return;
  const closeBtn = event.target.closest('[data-close]');
  if (closeBtn) {
    const dialog = closeBtn.closest('dialog');
    if (dialog) dialog.close();
  }
});

$$('dialog').forEach(dialog => {
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
});

/* ---------- المعاينة ---------- */
function prepareClone() {
  const clone = docCanvas.cloneNode(true);
  clone.removeAttribute('id');
  clone.style.zoom = '';       /* المعاينة والتصدير بالحجم الأصلي */
  clone.style.width = '';
  clone.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
  clone.querySelectorAll('.sheet-tools').forEach(el => el.remove());
  clone.querySelectorAll('.move-handle,.rz-corner,.layer-overlay,.ce-tools,.find-mark').forEach(el => el.remove());
  $$('.el-selected', clone).forEach(el => el.classList.remove('el-selected'));
  clone.querySelectorAll('.paper-body').forEach(el => {
    if (!el.textContent.trim() && !el.querySelector('table,.eq,.callout,.note,.problem-box,.qa-item,hr,figure,img,.shape')) el.innerHTML = '';
  });
  return clone;
}

function openPreview() {
  if (!activeDoc()) return;
  previewScroll.innerHTML = '';
  previewScroll.appendChild(prepareClone());
  previewDialog.showModal();
  previewScroll.scrollTop = 0;
}

function printDoc() {
  if (!activeDoc()) return;
  saveNow();
  if (previewDialog.open) previewDialog.close();
  setTimeout(() => window.print(), 80);
}

/* حفظ مباشر بصيغة PDF: في سطح المكتب يُكتب الملف فورًا، وفي المتصفح عبر نافذة الطباعة */
async function savePdf() {
  const doc = activeDoc();
  if (!doc) return;
  saveNow();
  if (previewDialog.open) previewDialog.close();
  const name = safeFileName(doc.title) + '.pdf';
  if (window.midadDesktop && typeof window.midadDesktop.savePdf === 'function') {
    try {
      const saved = await window.midadDesktop.savePdf(name);
      if (saved) toast('تم حفظ ملف PDF في: ' + saved);
      else toast('أُلغي حفظ PDF.');
    } catch (err) {
      toast('تعذّر حفظ PDF: ' + (err && err.message ? err.message : 'خطأ غير معروف'), 'error');
    }
    return;
  }
  toast('من نافذة الطباعة اختر «حفظ كملف PDF» كوجهة.');
  setTimeout(() => window.print(), 80);
}

previewBtn.addEventListener('click', openPreview);
previewPrintBtn.addEventListener('click', printDoc);
printBtn.addEventListener('click', printDoc);

/* ---------- التصدير ---------- */
function safeFileName(name) {
  const cleaned = String(name || 'مستند')
    .replace(/[\\/:*?"<>|\n\r]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return cleaned || 'مستند';
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

/** @module export ينتج نسخة HTML مستقلة من المستند الحالي. */
function exportHtml() {
  const doc = activeDoc();
  if (!doc) return;
  const css = document.querySelector('style:not(#pageSizePrint)').textContent;
  const clone = prepareClone();
  const page = pageDims(doc);
  const exportStyles = [
    '/* ملف مُصدَّر من مِداد */',
    'body{background:#eef3f6;margin:0;padding:26px}',
    '.view-editor{display:block!important;max-width:none!important;min-height:0!important;margin:0!important}',
    '.editor-main{padding:0!important}',
    '.canvas-wrap{padding:0!important}',
    '.canvas{width:min(var(--page-w,794px),100%)!important;margin:0 auto!important;gap:24px!important;zoom:1!important}',
    '@page{size:' + page.css + ';margin:0}',
    '.paper [contenteditable]:empty::before,.paper-body:empty::before,.blank-body:empty::before,.cover-title:empty::before,.cover-subtitle:empty::before,.paper-head h2:empty::before{content:none!important}',
    '.doc-stats-bar{display:none!important}',
    '@media print{body{padding:0;background:#fff}.canvas{width:auto!important;gap:0!important}}'
  ];
  (doc.customFonts || []).forEach(f => {
    if (f && f.name && f.url) exportStyles.push('@font-face{font-family:"' + f.name.replace(/"/g, '') + '";src:url("' + f.url.replace(/"/g, '') + '");font-display:swap;}');
  });
  (state.customCovers || []).forEach(cc => exportStyles.push('/* غلاف مستورد: ' + cc.name + ' */\n' + cc.css));
  const html = '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n' +
    '<meta charset="UTF-8" />\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n' +
    '<title>' + esc(doc.title) + '</title>\n' +
    
    '<style>' + css + '\n' + exportStyles.join('\n') + '\n</style>\n' +
    '</head>\n<body class="export-page">\n' +
    '<main class="view-editor"><div class="editor-main"><div class="canvas-wrap">' + clone.outerHTML + '</div></div></main>\n' +
    '</body>\n</html>';
  downloadBlob(safeFileName(doc.title) + '.html', new Blob([html], { type: 'text/html;charset=utf-8' }));
  toast('تم تنزيل ملف HTML مستقل.');
}

function exportJson() {
  const doc = activeDoc();
  if (!doc) return;
  const payload = {
    app: 'midad',
    version: 1,
    kind: 'document',
    exportedAt: new Date().toISOString(),
    document: doc
  };
  downloadBlob(safeFileName(doc.title) + '.json', new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }));
  toast('تم تنزيل النسخة الاحتياطية.');
}

/* نسخة احتياطية كاملة: كل المشاريع + الأغلفة المستوردة */
function exportFullBackup() {
  const payload = {
    app: 'midad',
    version: 1,
    kind: 'backup',
    exportedAt: new Date().toISOString(),
    docs: state.docs,
    customCovers: state.customCovers || []
  };
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob('midad-backup-' + stamp + '.json', new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }));
  toast('نُزّلت نسخة كاملة (' + toAr(state.docs.length) + ' مشروع' + (state.customCovers && state.customCovers.length ? ' + ' + toAr(state.customCovers.length) + ' غلاف مستورد' : '') + ').');
}

/* ---------- الدفعة ٣٤: ZIP (STORED method) ---------- */

function zipLocalHeader(filename, dataSize) {
  const name = new TextEncoder().encode(filename);
  const header = new Uint8Array(30 + name.length);
  let o = 0;
  header[o++] = 0x50; header[o++] = 0x4b; header[o++] = 0x03; header[o++] = 0x04; // signature
  header[o++] = 0x14; header[o++] = 0x00; // version needed
  header[o++] = 0x00; header[o++] = 0x00; // flags
  header[o++] = 0x00; header[o++] = 0x00; // method STORED
  header[o++] = 0x00; header[o++] = 0x00; // time
  header[o++] = 0x00; header[o++] = 0x00; // date
  header[o++] = 0x00; header[o++] = 0x00; header[o++] = 0x00; header[o++] = 0x00; // crc
  header[o++] = dataSize & 0xff; header[o++] = (dataSize >> 8) & 0xff; header[o++] = (dataSize >> 16) & 0xff; header[o++] = (dataSize >> 24) & 0xff; // compressed size
  header[o++] = dataSize & 0xff; header[o++] = (dataSize >> 8) & 0xff; header[o++] = (dataSize >> 16) & 0xff; header[o++] = (dataSize >> 24) & 0xff; // uncompressed size
  header[o++] = name.length & 0xff; header[o++] = (name.length >> 8) & 0xff; // name length
  header[o++] = 0x00; header[o++] = 0x00; // extra length
  return { header, name };
}

function zipCentralHeader(filename, dataSize, localOffset) {
  const name = new TextEncoder().encode(filename);
  const header = new Uint8Array(46 + name.length);
  let o = 0;
  header[o++] = 0x50; header[o++] = 0x4b; header[o++] = 0x01; header[o++] = 0x02; // signature
  header[o++] = 0x1e; header[o++] = 0x03; // version made by
  header[o++] = 0x14; header[o++] = 0x00; // version needed
  header[o++] = 0x00; header[o++] = 0x00; // flags
  header[o++] = 0x00; header[o++] = 0x00; // method STORED
  header[o++] = 0x00; header[o++] = 0x00; // time
  header[o++] = 0x00; header[o++] = 0x00; // date
  header[o++] = 0x00; header[o++] = 0x00; header[o++] = 0x00; header[o++] = 0x00; // crc
  header[o++] = dataSize & 0xff; header[o++] = (dataSize >> 8) & 0xff; header[o++] = (dataSize >> 16) & 0xff; header[o++] = (dataSize >> 24) & 0xff;
  header[o++] = dataSize & 0xff; header[o++] = (dataSize >> 8) & 0xff; header[o++] = (dataSize >> 16) & 0xff; header[o++] = (dataSize >> 24) & 0xff;
  header[o++] = name.length & 0xff; header[o++] = (name.length >> 8) & 0xff; // name length
  header[o++] = 0x00; header[o++] = 0x00; // extra length
  header[o++] = 0x00; header[o++] = 0x00; // comment length
  header[o++] = 0x00; header[o++] = 0x00; // disk start
  header[o++] = 0x00; header[o++] = 0x00; // internal attr
  header[o++] = 0x20; header[o++] = 0x00; header[o++] = 0x00; header[o++] = 0x00; // external attr (file)
  header[o++] = localOffset & 0xff; header[o++] = (localOffset >> 8) & 0xff; header[o++] = (localOffset >> 16) & 0xff; header[o++] = (localOffset >> 24) & 0xff; // local header offset
  return { header, name };
}

function zipEndCentralDirectory(numFiles, cdSize, cdOffset) {
  const header = new Uint8Array(22);
  let o = 0;
  header[o++] = 0x50; header[o++] = 0x4b; header[o++] = 0x05; header[o++] = 0x06; // signature
  header[o++] = 0x00; header[o++] = 0x00; // disk
  header[o++] = 0x00; header[o++] = 0x00; // cd disk
  header[o++] = numFiles & 0xff; header[o++] = (numFiles >> 8) & 0xff; // entries this disk
  header[o++] = numFiles & 0xff; header[o++] = (numFiles >> 8) & 0xff; // total entries
  header[o++] = cdSize & 0xff; header[o++] = (cdSize >> 8) & 0xff; header[o++] = (cdSize >> 16) & 0xff; header[o++] = (cdSize >> 24) & 0xff; // cd size
  header[o++] = cdOffset & 0xff; header[o++] = (cdOffset >> 8) & 0xff; header[o++] = (cdOffset >> 16) & 0xff; header[o++] = (cdOffset >> 24) & 0xff; // cd offset
  header[o++] = 0x00; header[o++] = 0x00; // comment length
  return header;
}

function createZip(files) {
  /* files: [{name, data: Uint8Array}] */
  let offset = 0;
  const parts = [];
  const central = [];
  for (const file of files) {
    const { header, name } = zipLocalHeader(file.name, file.data.length);
    parts.push(header, name, file.data);
    const { header: ch, name: cn } = zipCentralHeader(file.name, file.data.length, offset);
    central.push(ch, cn);
    offset += 30 + name.length + file.data.length;
  }
  const cdOffset = offset;
  let cdSize = 0;
  for (const p of central) cdSize += p.length;
  const eocd = zipEndCentralDirectory(files.length, cdSize, cdOffset);
  const all = [...parts, ...central, eocd];
  const total = all.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of all) { out.set(p, pos); pos += p.length; }
  return out;
}

/* ---------- الدفعة ٣٤: HTML -> WordprocessingML ---------- */

function escXml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wmlRun(text, props) {
  const pr = props || '';
  const t = escXml(text);
  return '<w:r>' + pr + '<w:t xml:space="preserve">' + t + '</w:t></w:r>';
}

function wmlBreak() {
  return '<w:r><w:br/></w:r>';
}

/* يُحوّل عقدة HTML واحدة إلى سلسلة من عناصر wml (فقرات/جداول/فواصل) */
function nodeToWml(node) {
  if (!node) return '';
  if (node.nodeType === 3) {
    /* عقدة نص */
    return wmlRun(node.nodeValue);
  }
  if (node.nodeType !== 1) return '';
  const tag = node.tagName.toLowerCase();
  
  /* فواصل السطر */
  if (tag === 'br') return wmlBreak();
  
  /* الفقرات */
  if (tag === 'p') {
    const align = node.style.textAlign || '';
    const dir = node.dir || (node.parentElement && node.parentElement.dir) || 'rtl';
    const bidi = dir === 'rtl' ? '<w:bidi/>' : '';
    const jc = align === 'center' ? '<w:jc w:val="center"/>' :
               align === 'left' ? '<w:jc w:val="start"/>' :
               align === 'right' ? '<w:jc w:val="end"/>' : '<w:jc w:val="right"/>';
    const inner = Array.from(node.childNodes).map(nodeToWml).join('');
    if (!inner) inner = wmlRun('');
    return '<w:p><w:pPr>' + jc + bidi + '</w:pPr>' + inner + '</w:p>';
  }
  
  /* العناوين */
  if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') {
    const level = tag.charAt(1);
    const style = '<w:pStyle w:val="Heading' + level + '"/>';
    const inner = Array.from(node.childNodes).map(nodeToWml).join('');
    return '<w:p><w:pPr>' + style + '<w:jc w:val="right"/><w:bidi/></w:pPr>' + inner + '</w:p>';
  }
  
  /* تنسيق الحروف */
  if (tag === 'strong' || tag === 'b') {
    const inner = Array.from(node.childNodes).map(nodeToWml).join('');
    return '<w:r><w:rPr><w:b/></w:rPr>' + inner + '</w:r>';
  }
  if (tag === 'em' || tag === 'i') {
    const inner = Array.from(node.childNodes).map(nodeToWml).join('');
    return '<w:r><w:rPr><w:i/></w:rPr>' + inner + '</w:r>';
  }
  if (tag === 'u') {
    const inner = Array.from(node.childNodes).map(nodeToWml).join('');
    return '<w:r><w:rPr><w:u w:val="single"/></w:rPr>' + inner + '</w:r>';
  }
  if (tag === 's' || tag === 'strike') {
    const inner = Array.from(node.childNodes).map(nodeToWml).join('');
    return '<w:r><w:rPr><w:strike/></w:rPr>' + inner + '</w:r>';
  }
  if (tag === 'span') {
    let rpr = '';
    const style = node.getAttribute('style') || '';
    const bold = /font-weight\s*:\s*bold/i.test(style) || node.classList.contains('bold');
    const italic = /font-style\s*:\s*italic/i.test(style) || node.classList.contains('italic');
    const underline = /text-decoration\s*:\s*underline/i.test(style) || node.classList.contains('underline');
    if (bold) rpr += '<w:b/>';
    if (italic) rpr += '<w:i/>';
    if (underline) rpr += '<w:u w:val="single"/>';
    const fs = style.match(/font-size\s*:\s*([\d.]+)(px|pt)/);
    if (fs) {
      const sizePt = fs[2] === 'px' ? Math.round(parseFloat(fs[1]) * 0.75) : parseFloat(fs[1]);
      rpr += '<w:sz w:val="' + Math.round(sizePt * 2) + '"/>';
    }
    const color = style.match(/color\s*:\s*([#\w]+)/);
    if (color) rpr += '<w:color w:val="' + color[1].replace('#', '') + '"/>';
    const font = style.match(/font-family\s*:\s*([^;]+)/);
    if (font) rpr += '<w:rFonts w:ascii="' + escXml(font[1].trim()) + '" w:hAnsi="' + escXml(font[1].trim()) + '" w:cs="' + escXml(font[1].trim()) + '"/>';
    const inner = Array.from(node.childNodes).map(nodeToWml).join('');
    return '<w:r>' + (rpr ? '<w:rPr>' + rpr + '</w:rPr>' : '') + inner + '</w:r>';
  }
  
  /* الجداول */
  if (tag === 'table') {
    const rows = [];
    for (const tr of node.querySelectorAll('tr')) {
      const cells = [];
      for (const cell of tr.querySelectorAll('td, th')) {
        const cellInner = Array.from(cell.childNodes).map(nodeToWml).join('');
        const colspan = cell.getAttribute('colspan') || '1';
        const rowspan = cell.getAttribute('rowspan') || '1';
        const vMerge = rowspan > 1 ? '<w:vMerge w:val="restart"/>' : '';
        const cellsXml = '<w:tc><w:tcPr><w:tcW w:w="' + (Math.floor(9000 / node.querySelectorAll('tr')[0].querySelectorAll('td, th').length) || 2000) + '" w:type="dxa"/>' + vMerge + '</w:tcPr><w:p>' + (cellInner || wmlRun('')) + '</w:p></w:tc>';
        cells.push(cellsXml);
      }
      rows.push('<w:tr>' + cells.join('') + '</w:tr>');
    }
    return '<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>' +
      '<w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
      '<w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
      '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
      '<w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
      '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
      '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
      '</w:tblBorders></w:tblPr>' + rows.join('') + '</w:tbl>';
  }
  
  /* القائمة غير المرتبة/المرتبة → فقرات عادية */
  if (tag === 'ul' || tag === 'ol') {
    return Array.from(node.childNodes).map(li => {
      const inner = Array.from(li.childNodes).map(nodeToWml).join('');
      return '<w:p><w:pPr><w:pStyle w:val="ListParagraph"/><w:jc w:val="right"/><w:bidi/></w:pPr>' + inner + '</w:p>';
    }).join('');
  }
  if (tag === 'li') {
    const inner = Array.from(node.childNodes).map(nodeToWml).join('');
    return '<w:p><w:pPr><w:pStyle w:val="ListParagraph"/><w:jc w:val="right"/><w:bidi/></w:pPr>' + inner + '</w:p>';
  }
  
  /* أي عنصر آخر → تحويل ילדים فقط */
  return Array.from(node.childNodes).map(nodeToWml).join('');
}

/* يقسّم HTML الجسم إلى فقرات وعناصر كتلية */
function bodyToWml(htmlString) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = htmlString;
  let out = '';
  for (const child of Array.from(wrapper.childNodes)) {
    out += nodeToWml(child);
  }
  return out || '<w:p><w:pPr><w:jc w:val="right"/><w:bidi/></w:pPr><w:r><w:t xml:space="preserve"></w:t></w:r></w:p>';
}

/* ---------- الدفعة ٣٤: تصدير DOCX ---------- */

function docxContentTypes() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '</Types>';
}

function docxRels() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '</Relationships>';
}

function docxDocumentRels(images) {
  let rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
  let i = 0;
  for (const img of images) {
    i++;
    rels += '<Relationship Id="rIdImg' + i + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image' + i + '.' + (img.ext || 'png') + '"/>';
  }
  rels += '</Relationships>';
  return rels;
}

function docxStyles() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Tajawal" w:hAnsi="Tajawal" w:cs="Tajawal"/><w:sz w:val="24"/><w:color w:val="1B2B36"/></w:rPr></w:rPrDefault></w:rPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="عادي"/><w:qFormat/><w:pPr><w:jc w:val="right"/><w:bidi/></w:pPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="عنوان 1"/><w:qFormat/><w:pPr><w:keepNext/><w:jc w:val="right"/><w:bidi/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="1E3D59"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="عنوان 2"/><w:qFormat/><w:pPr><w:keepNext/><w:jc w:val="right"/><w:bidi/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="1E3D59"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="عنوان 3"/><w:qFormat/><w:pPr><w:keepNext/><w:jc w:val="right"/><w:bidi/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/><w:color w:val="1E3D59"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="قائمة"/><w:pPr><w:jc w:val="right"/><w:bidi/></w:pPr></w:style>' +
    '</w:styles>';
}

function docxCoreProps(title) {
  const now = new Date().toISOString();
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    '<dc:title>' + escXml(title) + '</dc:title>' +
    '<dc:creator>مِداد استوديو</dc:creator>' +
    '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created>' +
    '<dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified>' +
    '</cp:coreProperties>';
}

function docxDocument(doc, images) {
  const bodyParts = [];
  for (const section of doc.sections || []) {
    if (section.blank) continue;
    if (section.title) {
      bodyParts.push('<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:jc w:val="right"/><w:bidi/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t xml:space="preserve">' + escXml(section.title) + '</w:t></w:r></w:p>');
    }
    bodyParts.push(bodyToWml(section.body));
  }
  const docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wps="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">' +
    '<w:body>' + bodyParts.join('') + '</w:body>' +
    '</w:document>';
  return docXml;
}

function collectImages(htmlString) {
  const images = [];
  const wrapper = document.createElement('div');
  wrapper.innerHTML = htmlString;
  for (const img of wrapper.querySelectorAll('img[src]')) {
    const src = img.getAttribute('src') || '';
    if (src.startsWith('data:image/')) {
      const match = src.match(/^data:image\/([^;]+);base64,/);
      if (match) {
        images.push({ ext: match[1], data: src.split(',')[1], node: img });
      }
    }
  }
  return images;
}

/** @module export ينتج ملف OOXML (DOCX) داخل ZIP أصلي. */
function exportDocx() {
  const doc = activeDoc();
  if (!doc) { toast('لا يوجد مستند نشط للتصدير.', 'error'); return; }
  
  const allImages = [];
  const sectionsXml = [];
  let imgIndex = 0;
  
  for (const section of doc.sections || []) {
    if (section.blank) continue;
    if (section.title) {
      sectionsXml.push('<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:jc w:val="right"/><w:bidi/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t xml:space="preserve">' + escXml(section.title) + '</w:t></w:r></w:p>');
    }
    
    /* جمع الصور من الجسم */
    const images = collectImages(section.body);
    for (const img of images) {
      imgIndex++;
      allImages.push({
        id: 'rIdImg' + imgIndex,
        name: 'word/media/image' + imgIndex + '.' + img.ext,
        data: img.data,
        ext: img.ext
      });
    }
    
    sectionsXml.push(bodyToWml(section.body));
  }
  
  const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wps="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">' +
    '<w:body>' + sectionsXml.join('') + '</w:body>' +
    '</w:document>';
  
  const relsImages = docxDocumentRels(allImages);
  
  /* بناء ملفات ZIP */
  const files = [
    { name: '[Content_Types].xml', data: new TextEncoder().encode(docxContentTypes()) },
    { name: '_rels/.rels', data: new TextEncoder().encode(docxRels()) },
    { name: 'word/document.xml', data: new TextEncoder().encode(documentXml) },
    { name: 'word/_rels/document.xml.rels', data: new TextEncoder().encode(relsImages) },
    { name: 'word/styles.xml', data: new TextEncoder().encode(docxStyles()) },
    { name: 'docProps/core.xml', data: new TextEncoder().encode(docxCoreProps(doc.title || 'مستند')) }
  ];
  
  for (const img of allImages) {
    try {
      files.push({ name: img.name, data: Uint8Array.from(atob(img.data), c => c.charCodeAt(0)) });
    } catch (e) { /* تجاهل صورة تالفة */ }
  }
  
  const zipBytes = createZip(files);
  const blob = new Blob([zipBytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  downloadBlob((safeFileName(doc.title) || 'وثيقة') + '.docx', blob);
  toast('تم تصدير ملف Word (DOCX).');
}

/* ---------- استيراد DOCX — الدفعة ٣٥ (بلا مكتبات خارجية) ---------- */
const docxFile = $('#docxFile');
const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG_REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';

function zipU16(b, o) { return b[o] | (b[o + 1] << 8); }
function zipU32(b, o) {
  return ((b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0);
}

async function inflateRawBytes(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('المتصفح لا يدعم فك ضغط DEFLATE');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/* قراءة حزمة DOCX: يقرأ الدليل المركزي ويفكّ STORED و DEFLATE */
/** @module docxIO يقرأ حزمة DOCX (STORED/DEFLATE) من ArrayBuffer. */
async function readDocxZip(buffer) {
  const bytes = new Uint8Array(buffer);
  let eocd = -1;
  const floor = Math.max(0, bytes.length - 66000);
  for (let i = bytes.length - 22; i >= floor; i--) {
    if (zipU32(bytes, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('ليس ملف ZIP صالحاً');
  const count = zipU16(bytes, eocd + 10);
  let ptr = zipU32(bytes, eocd + 16);
  const entries = new Map();
  const dec = new TextDecoder('utf-8');
  for (let i = 0; i < count; i++) {
    if (zipU32(bytes, ptr) !== 0x02014b50) break;
    const method = zipU16(bytes, ptr + 10);
    const csize = zipU32(bytes, ptr + 20);
    const nlen = zipU16(bytes, ptr + 28);
    const elen = zipU16(bytes, ptr + 30);
    const clen = zipU16(bytes, ptr + 32);
    const local = zipU32(bytes, ptr + 42);
    const name = dec.decode(bytes.subarray(ptr + 46, ptr + 46 + nlen)).replace(/^\/+/, '');
    if (zipU32(bytes, local) === 0x04034b50) {
      const ln = zipU16(bytes, local + 26);
      const le = zipU16(bytes, local + 28);
      const start = local + 30 + ln + le;
      const raw = bytes.subarray(start, start + csize);
      let data = raw;
      if (method === 8) data = await inflateRawBytes(raw);
      else if (method !== 0) throw new Error('ضغط غير مدعوم في DOCX');
      entries.set(name, data);
    }
    ptr += 46 + nlen + elen + clen;
  }
  return entries;
}

function xmlFrom(bytes) {
  const text = new TextDecoder('utf-8').decode(bytes);
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('XML تالف');
  return doc;
}
function docxKids(el, name) {
  return Array.from(el ? el.children : []).filter(c => c.localName === name);
}
function docxKid(el, name) { return docxKids(el, name)[0] || null; }
function docxVal(el) {
  if (!el) return '';
  return el.getAttributeNS(W_NS, 'val') || el.getAttribute('w:val') || '';
}
/* وسم Word النوعي (<w:b/>) يعني "فعّال" حتى بلا قيمة */
function docxFlag(el) {
  if (!el) return false;
  const v = docxVal(el).toLowerCase();
  return v !== '0' && v !== 'false' && v !== 'off';
}
function docxPlain(node) {
  let out = '';
  function walk(n) {
    for (const c of Array.from(n.children || [])) {
      if (c.localName === 't') out += c.textContent || '';
      else walk(c);
    }
  }
  walk(node);
  return out.trim();
}
function bytesToDataUrl(bytes, name) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  let mime = 'image/png';
  if (/\.jpe?g$/i.test(name)) mime = 'image/jpeg';
  else if (/\.gif$/i.test(name)) mime = 'image/gif';
  else if (/\.webp$/i.test(name)) mime = 'image/webp';
  else if (/\.svg$/i.test(name)) mime = 'image/svg+xml';
  else if (/\.bmp$/i.test(name)) mime = 'image/bmp';
  return 'data:' + mime + ';base64,' + btoa(bin);
}

function docxRelTarget(ctx, id) {
  const rel = ctx.rels.get(id);
  if (!rel) return '';
  if (rel.mode === 'External') return rel.target;
  if (!rel.target) return '';
  const path = rel.target.replace(/^\/+/, '').replace(/^word\//, '');
  const key = 'word/' + path;
  const data = ctx.zip.get(key) || ctx.zip.get(path);
  if (!data) return '';
  return bytesToDataUrl(data, path);
}
function docxImage(node, ctx) {
  let embed = '';
  for (const el of Array.from(node.getElementsByTagName('*'))) {
    if (el.localName === 'blip' || el.localName === 'imagedata') {
      embed = el.getAttributeNS(R_NS, 'embed') || el.getAttributeNS(R_NS, 'id') ||
              el.getAttribute('r:embed') || el.getAttribute('r:id') || '';
      if (embed) break;
    }
  }
  if (!embed) return '';
  const src = docxRelTarget(ctx, embed);
  if (!src) return '';
  return '<img class="doc-img" src="' + src + '" alt="" />';
}

function docxRun(run, ctx) {
  let text = '';
  for (const n of Array.from(run.children)) {
    if (n.localName === 't') text += esc(n.textContent || '');
    else if (n.localName === 'tab') text += '&nbsp;&nbsp;&nbsp;&nbsp;';
    else if (n.localName === 'br') text += '<br/>';
    else if (n.localName === 'drawing' || n.localName === 'pict') text += docxImage(n, ctx);
  }
  if (!text) return '';
  const rPr = docxKid(run, 'rPr');
  if (rPr) {
    if (docxFlag(docxKid(rPr, 'b')) || docxFlag(docxKid(rPr, 'bCs'))) text = '<strong>' + text + '</strong>';
    if (docxFlag(docxKid(rPr, 'i')) || docxFlag(docxKid(rPr, 'iCs'))) text = '<em>' + text + '</em>';
    if (docxFlag(docxKid(rPr, 'u'))) text = '<u>' + text + '</u>';
    if (docxFlag(docxKid(rPr, 'strike')) || docxFlag(docxKid(rPr, 'dstrike'))) text = '<s>' + text + '</s>';
    const va = docxVal(docxKid(rPr, 'vertAlign'));
    if (va === 'superscript') text = '<sup>' + text + '</sup>';
    else if (va === 'subscript') text = '<sub>' + text + '</sub>';
    const color = docxVal(docxKid(rPr, 'color'));
    if (/^[0-9a-fA-F]{6}$/.test(color)) text = '<span style="color:#' + color + '">' + text + '</span>';
    const sz = Number(docxVal(docxKid(rPr, 'sz'))) / 2;
    if (sz >= 6 && sz <= 72) {
      text = '<span style="font-size:' + Math.round(sz * 4 / 3) + 'px">' + text + '</span>';
    }
    const hl = docxVal(docxKid(rPr, 'highlight'));
    if (hl && /^(yellow|green|cyan|magenta)$/.test(hl)) text = '<mark class="hl-yellow">' + text + '</mark>';
  }
  return text;
}

function docxInline(node, ctx) {
  let out = '';
  for (const c of Array.from(node.children)) {
    if (c.localName === 'r') out += docxRun(c, ctx);
    else if (c.localName === 'hyperlink') {
      const href = docxRelTarget(ctx, c.getAttributeNS(R_NS, 'id') || c.getAttribute('r:id') || '');
      const inner = docxInline(c, ctx);
      out += href && /^(https?:|mailto:|data:image)/i.test(href)
        ? '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + inner + '</a>' : inner;
    } else if (['ins', 'smartTag', 'sdt', 'sdtContent', 'fldSimple'].indexOf(c.localName) >= 0) {
      out += docxInline(c, ctx);
    }
  }
  return out;
}

function docxParagraph(p, ctx, asListItem) {
  const pPr = docxKid(p, 'pPr');
  const sid = docxVal(docxKid(pPr, 'pStyle'));
  const h = /^Heading(\d)$/i.exec(sid);
  const tag = asListItem ? 'li' : (h ? (Number(h[1]) <= 2 ? 'h2' : 'h3') : 'p');
  const jc = docxVal(docxKid(pPr, 'jc'));
  const cls = jc === 'center' ? 'align-center' : jc === 'left' ? 'align-left'
    : (jc === 'both' || jc === 'justify') ? 'align-justify' : '';
  const dir = docxFlag(docxKid(pPr, 'bidi')) ? ' dir="rtl"' : '';
  return '<' + tag + (cls ? ' class="' + cls + '"' : '') + dir + '>' + docxInline(p, ctx) + '</' + tag + '>';
}

function docxTable(tbl, ctx) {
  let html = '<table class="doc-table">';
  const rows = docxKids(tbl, 'tr');
  rows.forEach((tr, index) => {
    const trPr = docxKid(tr, 'trPr');
    const head = index === 0 || !!docxKid(trPr, 'tblHeader');
    const tag = head ? 'th' : 'td';
    html += '<tr>';
    for (const tc of docxKids(tr, 'tc')) {
      let body = '';
      for (const p of docxKids(tc, 'p')) body += docxParagraph(p, ctx);
      html += '<' + tag + '>' + body + '</' + tag + '>';
    }
    html += '</tr>';
  });
  return html + '</table>';
}

function docxToSections(document, ctx) {
  const body = docxKid(document.documentElement, 'body');
  const sections = [];
  let cur = { title: '', body: '' };
  let listOpen = false;
  const closeList = () => { if (listOpen) { cur.body += '</ul>'; listOpen = false; } };
  const flush = () => {
    closeList();
    if (cur.title || cur.body.trim()) sections.push(cur);
    cur = { title: '', body: '' };
  };
  for (const node of Array.from(body ? body.children : [])) {
    if (node.localName === 'p') {
      const pPr = docxKid(node, 'pPr');
      const sid = docxVal(docxKid(pPr, 'pStyle'));
      if (/^Heading1$/i.test(sid)) { flush(); cur.title = docxPlain(node); continue; }
      const numbered = docxFlag(docxKid(pPr, 'numPr'));
      if (numbered && !listOpen) { cur.body += '<ul>'; listOpen = true; }
      if (!numbered) closeList();
      cur.body += docxParagraph(node, ctx, numbered);
    } else if (node.localName === 'tbl') {
      closeList();
      cur.body += docxTable(node, ctx);
    }
  }
  flush();
  if (!sections.length) sections.push({ title: '', body: '' });
  return sections;
}

function docxTitleFromZip(zip, fallback) {
  const core = zip.get('docProps/core.xml');
  if (core) {
    try {
      const doc = xmlFrom(core);
      const title = Array.from(doc.getElementsByTagName('*'))
        .find(n => n.localName === 'title');
      if (title && title.textContent.trim()) return title.textContent.trim();
    } catch (e) { /* تجاهل */ }
  }
  return fallback;
}

async function handleDocxImport() {
  const file = docxFile && docxFile.files && docxFile.files[0];
  if (!file) return;
  if (file.size > 25 * 1024 * 1024) {
    toast('الملف كبير جداً (أكثر من ٢٥ م.ب). قسّم المستند قبل الاستيراد.', 'error');
    docxFile.value = '';
    return;
  }
  const busyBtn = $('#importDocxBtn');
  if (busyBtn) busyBtn.classList.add('is-busy');
  toast('جارٍ قراءة ملف Word…');
  try {
    const zip = await readDocxZip(await file.arrayBuffer());
    const document = xmlFrom(zip.get('word/document.xml'));
    const rels = new Map();
    const relBytes = zip.get('word/_rels/document.xml.rels');
    if (relBytes) {
      const relDoc = xmlFrom(relBytes);
      for (const r of Array.from(relDoc.getElementsByTagName('*'))) {
        if (r.localName !== 'Relationship') continue;
        const id = r.getAttribute('Id');
        if (id) rels.set(id, {
          target: r.getAttribute('Target') || '',
          mode: r.getAttribute('TargetMode') || '',
          type: r.getAttribute('Type') || ''
        });
      }
    }
    const ctx = { zip, rels };
    const sections = docxToSections(document, ctx);
    const title = docxTitleFromZip(zip, file.name.replace(/\.docx$/i, ''));
    const doc = normalizeDoc({
      title: title.slice(0, 120),
      type: 'handout',
      sections
    });
    doc.createdAt = doc.updatedAt = Date.now();
    state.docs.unshift(doc);
    persist();
    renderLibrary();
    openDoc(doc.id);
    toast('تم استيراد Word: ' + toAr(sections.length) + ' قسمًا.');
  } catch (err) {
    toast('تعذّر استيراد DOCX: ' + (err && err.message ? err.message : 'ملف غير صالح'), 'error');
  } finally {
    if (busyBtn) busyBtn.classList.remove('is-busy');
    if (docxFile) docxFile.value = '';
  }
}

function closeExportMenu() {
  exportMenu.hidden = true;
  exportBtn.setAttribute('aria-expanded', 'false');
}

exportBtn.addEventListener('click', event => {
  event.stopPropagation();
  const willOpen = exportMenu.hidden;
  exportMenu.hidden = !willOpen;
  exportBtn.setAttribute('aria-expanded', String(willOpen));
});

document.addEventListener('click', event => {
  if (exportMenu.hidden) return;
  if (!event.target || typeof event.target.closest !== 'function') return;
  if (!event.target.closest('.export-wrap')) closeExportMenu();
});

exportHtmlBtn.addEventListener('click', () => { closeExportMenu(); exportHtml(); });
const exportDocxBtn = $('#exportDocxBtn');
if (exportDocxBtn) exportDocxBtn.addEventListener('click', () => { closeExportMenu(); exportDocx(); });
const importDocxBtn = $('#importDocxBtn');
if (importDocxBtn) importDocxBtn.addEventListener('click', () => { closeExportMenu(); if (docxFile) docxFile.click(); });
if (docxFile) docxFile.addEventListener('change', handleDocxImport);
if (exportPdfBtn) exportPdfBtn.addEventListener('click', () => { closeExportMenu(); savePdf(); });
exportJsonBtn.addEventListener('click', () => { closeExportMenu(); exportJson(); });
const exportBackupBtn = $('#exportBackupBtn');
if (exportBackupBtn) exportBackupBtn.addEventListener('click', () => { closeExportMenu(); exportFullBackup(); });
importJsonBtn.addEventListener('click', () => { closeExportMenu(); importFile.click(); });

/* ---------- الاستيراد ---------- */
async function handleImport() {
  const file = importFile.files && importFile.files[0];
  if (!file) return;
  if (file.size > 50 * 1024 * 1024) {
    toast('النسخة الاحتياطية كبيرة جداً (أكثر من ٥٠ م.ب).', 'error');
    importFile.value = '';
    return;
  }
  const busyBtn = $('#importBtn');
  if (busyBtn) busyBtn.classList.add('is-busy');
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    /* نسخة احتياطية كاملة: دمج ذكي حسب المعرّفات (لا يُحذف شيء) */
    if (data && (data.kind === 'backup' || (Array.isArray(data.docs) && Array.isArray(data.customCovers)))) {
      const incomingDocs = (data.docs || []).map(d => normalizeDoc(d, true)).filter(Boolean);
      const incomingCovers = (data.customCovers || []).map(normalizeCustomCover).filter(Boolean);
      if (!incomingDocs.length && !incomingCovers.length) throw new Error('empty');
      const byId = new Map(state.docs.map(d => [d.id, d]));
      incomingDocs.forEach(d => { if (!d.createdAt) d.createdAt = Date.now(); d.updatedAt = Date.now(); byId.set(d.id, d); });
      state.docs = Array.from(byId.values());
      if (Array.isArray(data.customDict)) {
        state.customDict = normalizeDict((state.customDict || []).concat(data.customDict));
      }
      const coverById = new Map((state.customCovers || []).map(c => [c.id, c]));
      incomingCovers.forEach(c => coverById.set(c.id, c));
      state.customCovers = Array.from(coverById.values());
      persist();
      syncCustomCoverStyles();
      renderLibrary();
      toast('دُمجت النسخة الاحتياطية: ' + toAr(incomingDocs.length) + ' مشروع و' + toAr(incomingCovers.length) + ' غلاف مستورد.');
      importFile.value = '';
      return;
    }
    let raws = [];
    if (Array.isArray(data)) raws = data;
    else if (Array.isArray(data.docs)) raws = data.docs;
    else if (data.document) raws = [data.document];
    else if (data.sections) raws = [data];
    if (!raws.length) throw new Error('empty');
    const imported = raws.slice(0, 100).map(normalizeDoc).filter(Boolean);
    if (!imported.length) throw new Error('invalid');
    imported.forEach(doc => { doc.createdAt = doc.updatedAt = Date.now(); });
    state.docs = imported.concat(state.docs);
    persist();
    renderLibrary();
    toast(imported.length === 1 ? 'تم استيراد المستند.' : 'تم استيراد ' + toAr(imported.length) + ' مستندات.');
    if (document.body.dataset.view === 'library' && imported.length === 1) openDoc(imported[0].id);
  } catch (err) {
    toast('ملف غير صالح. تأكد أنه نسخة JSON مُصدَّرة من مِداد.', 'error');
  } finally {
    if (busyBtn) busyBtn.classList.remove('is-busy');
    importFile.value = '';
  }
}

importFile.addEventListener('change', handleImport);

/* ---------- اختصارات لوحة المفاتيح ---------- */
document.addEventListener('keydown', event => {
  const mod = event.ctrlKey || event.metaKey;
  if (mod && !event.altKey) {
    const key = (event.key || '').toLowerCase();
    if (key === 'k') {
      event.preventDefault();
      openCommandPalette();
      return;
    }
    if (key === 'z' || key === 'y') {
      const target = event.target;
      const inDialog = target && target.closest && target.closest('dialog[open]');
      const plainField = target && target.closest && target.closest('input,textarea,select');
      if (document.body.dataset.view === 'editor' && !inDialog && !plainField) {
        if (key === 'z' && !event.shiftKey) {
          if (tryStructuralUndo()) event.preventDefault();
        } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
          if (tryStructuralRedo()) event.preventDefault();
        }
      }
      return;
    }
    if (key === 's') {
      event.preventDefault();
      if (activeDoc()) { saveNow(); toast('تم حفظ المستند.'); }
    } else if (key === 'p') {
      event.preventDefault();
      if (document.body.dataset.view === 'editor') printDoc();
    } else if (key === 'e') {
      event.preventDefault();
      if (document.body.dataset.view === 'editor') openPreview();
    }
  }
  if (event.key === 'Escape') {
    closeExportMenu();
    closeSidebar();
  }
});

window.addEventListener('beforeunload', () => {
  if (activeDoc()) persist();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && activeDoc()) persist();
});

/* ---------- البحث داخل المستند ---------- */
let findRanges = [];
let findIndex = 0;

function clearFind() {
  if (typeof unwrapFindMarks === 'function') unwrapFindMarks();
  findRanges = [];
  findIndex = 0;
  try {
    if (window.CSS && CSS.highlights) {
      CSS.highlights.delete('midad-find');
      CSS.highlights.delete('midad-find-current');
    }
  } catch (err) { /* تجاهل */ }
  if (findCount) findCount.textContent = '— / —';
}

function unwrapFindMarks() {
  $$('.find-mark', docCanvas).forEach(mark => {
    const parent = mark.parentNode;
    if (!parent) return;
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    mark.remove();
  });
}

function paintFindMarks(currentIndex) {
  unwrapFindMarks();
  findRanges.forEach((range, index) => {
    if (range.startContainer !== range.endContainer) return;
    try {
      const mark = document.createElement('span');
      mark.className = 'find-mark' + (index === currentIndex ? ' is-current' : '');
      range.surroundContents(mark);
    } catch (err) { /* نطاق يعبر عناصر متعددة */ }
  });
}

function paintFind() {
  try {
    if (!(window.CSS && CSS.highlights && window.Highlight)) {
      paintFindMarks(findIndex);
      return;
    }
    CSS.highlights.set('midad-find', new Highlight(...findRanges));
    CSS.highlights.set('midad-find-current', findRanges[findIndex] ? new Highlight(findRanges[findIndex]) : new Highlight());
  } catch (err) { /* تجاهل */ }
}

function findOptions() {
  const caseBox = $('#findCase');
  const wordBox = $('#findWord');
  const wildBox = $('#findWild');
  return {
    caseSensitive: !!(caseBox && caseBox.checked),
    wholeWord: !!(wordBox && wordBox.checked),
    wildcards: !!(wildBox && wildBox.checked)
  };
}

function isWordCharAt(ch) {
  return !!ch && /[\p{L}\p{N}_]/u.test(ch);
}

function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/* أكواد Word الخاصة داخل البحث: ^t جدولة، ^w فراغ، ^p فقرة، ^# رقم، ^$ حرف */
function specialCodeToRegex(code) {
  if (code === 't') return '\\t';
  if (code === 'w') return '\\s+';
  if (code === 'p') return '\\n';
  if (code === '#') return '\\d';
  if (code === '$') return '[\\p{L}]';
  return null;
}

function plainFindPattern(src) {
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const ch = src.charAt(i);
    if (ch === '^' && i + 1 < src.length) {
      const code = src.charAt(i + 1);
      const mapped = specialCodeToRegex(code);
      if (mapped) { out += mapped; i++; continue; }
      if (code === '^' || code === '?') { out += '\\' + code; i++; continue; }
    }
    out += escapeRegExp(ch);
  }
  return out;
}

/* ترجمة أحرف البدل في Word إلى تعبير نمطي (وليس Regex كاملًا) */
function wildcardFindPattern(src) {
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const ch = src.charAt(i);
    if (ch === '\\' && i + 1 < src.length) { out += escapeRegExp(src.charAt(++i)); continue; }
    if (ch === '^' && i + 1 < src.length) {
      const code = src.charAt(i + 1);
      const mapped = specialCodeToRegex(code);
      if (mapped) { out += mapped; i++; continue; }
      if (code === '^' || code === '?') { out += '\\' + code; i++; continue; }
    }
    if (ch === '?') { out += '.'; continue; }
    if (ch === '*') { out += '.*?'; continue; }
    if (ch === '@') { out += '+'; continue; }
    if (ch === '<') { out += '(?<![\\p{L}\\p{N}_])'; continue; }
    if (ch === '>') { out += '(?![\\p{L}\\p{N}_])'; continue; }
    if (ch === '[') {
      let j = i + 1;
      let cls = '';
      if (src.charAt(j) === '!') { cls += '^'; j++; }
      let closed = false;
      for (; j < src.length; j++) {
        const c = src.charAt(j);
        if (c === ']') { closed = true; break; }
        if (c === '\\' && j + 1 < src.length) { cls += '\\\\' + src.charAt(++j); continue; }
        cls += c === '^' ? '\\^' : c;
      }
      if (closed) { out += '[' + cls + ']'; i = j; }
      else out += '\\[';
      continue;
    }
    if (ch === '(' || ch === ')' || ch === '{' || ch === '}' || ch === '|') { out += ch; continue; }
    out += escapeRegExp(ch);
  }
  return out;
}

function buildFindRegExp(needle, opts) {
  if (!needle) return null;
  let pattern = opts.wildcards ? wildcardFindPattern(needle) : plainFindPattern(needle);
  if (opts.wholeWord && !opts.wildcards) {
    pattern = '(?<![\\p{L}\\p{N}_])(?:' + pattern + ')(?![\\p{L}\\p{N}_])';
  }
  const flags = 'g' + (opts.caseSensitive ? '' : 'i') + 'u';
  try { return new RegExp(pattern, flags); } catch (err) { return null; }
}

/* يجمع الكتل النصية (فقرات/خلايا/عناصر) بترتيب المستند */
function findTextBlocks() {
  const blocks = [];
  const seen = new Set();
  $$('.paper [contenteditable="true"]', docCanvas).forEach(root => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue) continue;
      const block = blockFromNode(node, root) || root;
      if (!seen.has(block)) { seen.add(block); blocks.push(block); }
    }
  });
  return blocks;
}

/* نص الكتلة كاملًا مع خريطة عقد النص ومواضعها — لتمكين المطابقة عبر التنسيقات */
function blockTextMap(block) {
  const nodes = [];
  let text = '';
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (!node.nodeValue) continue;
    const owner = blockFromNode(node, block);
    if (owner && owner !== block) continue;
    nodes.push({ node, start: text.length, end: text.length + node.nodeValue.length });
    text += node.nodeValue;
  }
  return { text, nodes };
}

function pointAtOffset(map, offset) {
  const nodes = map.nodes;
  if (!nodes.length) return null;
  for (let i = 0; i < nodes.length; i++) {
    const seg = nodes[i];
    if (offset <= seg.end) {
      const max = seg.node.nodeValue.length;
      return { node: seg.node, offset: Math.max(0, Math.min(max, offset - seg.start)) };
    }
  }
  const last = nodes[nodes.length - 1];
  return { node: last.node, offset: last.node.nodeValue.length };
}

function collectFindRanges(needle) {
  const out = [];
  if (!needle || document.body.dataset.view !== 'editor') return out;
  const opts = findOptions();
  const re = buildFindRegExp(needle, opts);
  if (!re) return out;
  unwrapFindMarks();
  findTextBlocks().forEach(block => {
    const map = blockTextMap(block);
    if (!map.text) return;
    re.lastIndex = 0;
    let match;
    let guard = 0;
    while ((match = re.exec(map.text)) && guard++ < 2000) {
      if (match[0] === '') { re.lastIndex++; continue; }
      const start = pointAtOffset(map, match.index);
      const end = pointAtOffset(map, match.index + match[0].length);
      if (!start || !end) continue;
      const range = document.createRange();
      try {
        range.setStart(start.node, start.offset);
        range.setEnd(end.node, end.offset);
      } catch (err) { continue; }
      range.__match = { text: match[0], groups: match.slice(1), index: match.index };
      out.push(range);
    }
  });
  return out;
}

function gotoFind(step) {
  if (!findRanges.length) return;
  findIndex = ((step % findRanges.length) + findRanges.length) % findRanges.length;
  paintFind();
  const range = findRanges[findIndex];
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  const host = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
  if (host && host.scrollIntoView) host.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (findCount) findCount.textContent = toAr(findIndex + 1) + ' / ' + toAr(findRanges.length);
}

function runFind(reset) {
  const q = findInput ? findInput.value.trim() : '';
  if (!q) { clearFind(); return; }
  if (reset) findIndex = 0;
  if (findOptions().wildcards && !buildFindRegExp(q, findOptions())) {
    findRanges = [];
    paintFind();
    if (findCount) findCount.textContent = toAr(0) + ' / ' + toAr(0);
    toast('صيغة أحرف البدل غير صالحة — تحقق من الأقواس.', 'error');
    return;
  }
  findRanges = collectFindRanges(q);
  if (findRanges.length) gotoFind(findIndex);
  else {
    paintFind();
    if (findCount) findCount.textContent = toAr(0) + ' / ' + toAr(0);
  }
}

function openFind() {
  if (document.body.dataset.view !== 'editor' || !findDialog) return;
  if (!findDialog.open) findDialog.show();
  const sel = window.getSelection();
  if (sel && sel.rangeCount && !findInput.value) {
    const picked = sel.toString().trim().slice(0, 120);
    if (picked) findInput.value = picked;
  }
  findInput.focus();
  findInput.select();
  if (findInput.value) runFind(true);
}

function closeFind() {
  if (findDialog && findDialog.open) findDialog.close();
  clearFind();
}

/* ---------- الاستبدال ---------- */
function replaceTextInNode(node, start, end, replacement) {
  const value = node.nodeValue || '';
  node.nodeValue = value.slice(0, start) + replacement + value.slice(end);
}

/* توسيع مراجع المجموعات (\1..\9) وأكواد ^t/^p في نص الاستبدال */
function expandReplacement(text, match) {
  let out = String(text == null ? '' : text);
  out = out.replace(/\^t/g, '\t').replace(/\^p/g, '\n').replace(/\^\^/g, '^');
  if (match && match.groups && match.groups.length) {
    out = out.replace(/\\([1-9])/g, (m, d) => {
      const group = match.groups[Number(d) - 1];
      return group != null ? group : '';
    });
  }
  return out;
}

function fragmentFromText(text) {
  const frag = document.createDocumentFragment();
  const parts = String(text).split('\n');
  parts.forEach((part, i) => {
    if (i) frag.appendChild(document.createElement('br'));
    if (part) frag.appendChild(document.createTextNode(part));
  });
  return frag;
}

function replaceRangeContent(range, text) {
  const frag = fragmentFromText(text);
  range.deleteContents();
  if (frag.childNodes.length) range.insertNode(frag);
}

function replaceCurrentMatch() {
  const q = findInput ? findInput.value.trim() : '';
  if (!q) return;
  const replacement = $('#replaceInput') ? $('#replaceInput').value : '';
  if (!findRanges.length) runFind(true);
  const range = findRanges[findIndex];
  if (!range || !range.startContainer || !range.startContainer.isConnected) {
    toast('لا يوجد موضع محدد للاستبدال.', 'error');
    return;
  }
  const body = bodyFromNode(range.startContainer);
  if (!body) return;
  const doc = activeDoc();
  if (doc) markUndoState(doc);
  replaceRangeContent(range, expandReplacement(replacement, range.__match));
  findRanges = [];
  syncBodyFromDom(body);
  if (doc) commitUndo(doc, 'استبدال');
  runFind(false);
  toast('تم الاستبدال.');
}

function replaceAllMatches() {
  const q = findInput ? findInput.value.trim() : '';
  if (!q) return;
  const replacement = $('#replaceInput') ? $('#replaceInput').value : '';
  const doc = activeDoc();
  let count = 0;
  let stopped = false;
  const changedBodies = new Set();
  let marked = false;
  const LIMIT = 3000;
  while (count < LIMIT) {
    const ranges = collectFindRanges(q);
    if (!ranges.length) break;
    const range = ranges[0];
    if (!range.startContainer || !range.startContainer.isConnected) break;
    const body = bodyFromNode(range.startContainer);
    if (!body) break;
    if (doc && !marked) { markUndoState(doc); marked = true; }
    replaceRangeContent(range, expandReplacement(replacement, range.__match));
    changedBodies.add(body);
    count++;
  }
  if (!count) { toast('لا توجد مطابقات للاستبدال.', 'error'); return; }
  if (count >= LIMIT) stopped = true;
  changedBodies.forEach(syncBodyFromDom);
  if (doc) commitUndo(doc, 'استبدال الكل');
  runFind(true);
  toast(stopped
    ? 'أُوقف الاستبدال بعد ' + toAr(LIMIT) + ' موضعًا — تحقق من نص الاستبدال.'
    : 'تم استبدال ' + toAr(count) + ' موضعًا.');
}

if (findBtn) findBtn.addEventListener('click', openFind);
if (findInput) {
  findInput.addEventListener('input', () => runFind(true));
  findInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      gotoFind(findIndex + (event.shiftKey ? -1 : 1));
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeFind();
    }
  });
}
const replaceInputEl = $('#replaceInput');
if (replaceInputEl) {
  replaceInputEl.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.shiftKey) replaceAllMatches();
      else replaceCurrentMatch();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeFind();
    }
  });
}
if ($('#replaceOne')) $('#replaceOne').addEventListener('click', replaceCurrentMatch);
if ($('#replaceAll')) $('#replaceAll').addEventListener('click', replaceAllMatches);
['findCase', 'findWord', 'findWild'].forEach(id => {
  const box = document.getElementById(id);
  if (box) box.addEventListener('change', () => runFind(true));
});
if ($('#findNext')) $('#findNext').addEventListener('click', () => gotoFind(findIndex + 1));
if ($('#findPrev')) $('#findPrev').addEventListener('click', () => gotoFind(findIndex - 1));
if ($('#findClose')) $('#findClose').addEventListener('click', closeFind);
document.addEventListener('keydown', event => {
  if (!(event.ctrlKey || event.metaKey)) return;
  const key = String(event.key).toLowerCase();
  if (key !== 'f' && key !== 'h') return;
  if (document.body.dataset.view !== 'editor') return;
  event.preventDefault();
  openFind();
  if (key === 'h' && replaceInputEl) replaceInputEl.focus();
});

/* ---------- مركز التحديثات: شريط التقدم + النافذة المستقلة ---------- */
const UPDATE_SNOOZE_KEY = 'midad.update.snoozedUntil';
const UPDATE_IGNORE_KEY = 'midad.update.ignoredVersion';
const UPDATE_LAST_CHECK_KEY = 'midad.update.lastCheck';

const updateDialogEl = $('#updateDialog');
const updActionBtn   = $('#updActionBtn');
const updSecondaryBtn= $('#updSecondaryBtn');
const updReleasesBtn = $('#updReleasesBtn');
const updLaterBtn    = $('#updLaterBtn');
const updCloseX      = $('#updCloseX');

let updStateName = 'idle';
let updInfo = null;
let updProgressData = null;
let updAppVersion = '';
let ubHideTimer = null;

function updateApi() {
  const d = window.midadDesktop;
  return (d && d.updates) || null;
}

function updNum(value) { return toAr(String(value)); }

function updMB(bytes) {
  const n = Number(bytes) || 0;
  if (!n) return '—';
  const mb = n / 1048576;
  return updNum(mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)).replace('.', '٫') + ' م.ب';
}

function updSpeed(bytesPerSecond) {
  const n = Number(bytesPerSecond) || 0;
  if (!n) return '—';
  const mb = n / 1048576;
  return updNum(mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)).replace('.', '٫') + ' م.ب/ث';
}

function updEta(seconds) {
  const n = Number(seconds);
  if (!isFinite(n) || n <= 0) return '—';
  if (n < 60) return updNum(Math.ceil(n)) + ' ث';
  const mins = Math.floor(n / 60);
  const secs = Math.round(n % 60);
  return updNum(mins) + ' د' + (secs ? ' ' + updNum(secs) + ' ث' : '');
}

function updDateText(value) {
  if (!value) return '';
  try {
    const d = new Date(value);
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('ar-u-nu-arab', { dateStyle: 'medium' }).format(d);
  } catch (err) { return ''; }
}

function updRender() {
  if (!updateDialogEl) return;
  const st = updStateName;
  const version = updInfo && updInfo.version ? String(updInfo.version) : '';
  const current = updAppVersion || (window.midadDesktop && window.midadDesktop.version) || '';

  const curEl = $('#updCurrent');
  if (curEl) curEl.textContent = current ? updNum(current) : '—';
  const newWrap = $('#updNewWrap');
  if (newWrap) {
    newWrap.hidden = !version;
    if (version) $('#updNew').textContent = updNum(version);
  }

  const box = $('#updState');
  if (box) box.dataset.state = st;
  const titleEl = $('#updStateTitle');
  const textEl = $('#updStateText');
  const copy = {
    idle: ['تحقّق من وجود تحديث', 'اضغط «فحص التحديثات» لعرض أحدث إصدار.'],
    checking: ['جارٍ التحقق من التحديثات…', 'يتم الاتصال بخادم الإصدارات.'],
    available: ['تحديث جديد جاهز للتنزيل', version ? ('الإصدار ' + updNum(version) + ' متاح — نزّله الآن داخل البرنامج.') : 'يتوفر إصدار أحدث.'],
    downloading: ['جارٍ تنزيل التحديث…', 'يمكنك متابعة العمل؛ سيستمر التنزيل في الخلفية.'],
    ready: ['التحديث جاهز للتثبيت', version ? ('أعد تشغيل البرنامج لتطبيق الإصدار ' + updNum(version) + '.') : 'أعد تشغيل البرنامج لتطبيق التحديث.'],
    onquit: ['سيُثبَّت عند الإغلاق', 'أغلق البرنامج ثم افتحه لتطبيق التحديث.'],
    none: ['أنت تستخدم أحدث إصدار', 'لا توجد تحديثات جديدة الآن.'],
    error: ['تعذّر إكمال التحديث', (updInfo && updInfo.message) || 'تحقّق من اتصالك بالإنترنت ثم أعد المحاولة.'],
    cancelled: ['أُلغي تنزيل التحديث', 'يمكنك إعادة التنزيل في أي وقت.'],
    unsupported: ['التحديث التلقائي غير متاح في هذه الحزمة', 'حزمة .deb ونسخة التطوير لا تُحدِّث نفسها. نزّل أحدث إصدار من صفحة الإصدارات.'],
    dev: ['نسخة التطوير لا تدعم التحديث التلقائي', 'افتح النسخة المثبّتة أو نزّل أحدث إصدار من صفحة الإصدارات.'],
    browser: ['مركز التحديثات في نسخة سطح المكتب', 'افتح تطبيق مِداد المثبّت على جهازك لتنزيل التحديثات وتثبيتها.']
  };
  const pair = copy[st] || copy.idle;
  if (titleEl) titleEl.textContent = pair[0];
  if (textEl) textEl.textContent = pair[1];

  const action = {
    idle: ['فحص التحديثات', false],
    checking: ['جارٍ الفحص…', true],
    available: ['تحميل التحديث', false],
    downloading: ['إلغاء التنزيل', false],
    ready: ['إعادة التشغيل والتثبيت', false],
    onquit: ['سيُثبَّت عند الإغلاق', true],
    none: ['فحص مرة أخرى', false],
    error: ['إعادة المحاولة', false],
    cancelled: ['إعادة التنزيل', false],
    unsupported: ['فتح صفحة الإصدارات', false],
    dev: ['فتح صفحة الإصدارات', false],
    browser: ['غير متاح في المتصفح', true]
  }[st] || ['فحص التحديثات', false];
  if (updActionBtn) {
    updActionBtn.textContent = action[0];
    updActionBtn.disabled = action[1];
    updActionBtn.dataset.mode = st;
  }
  if (updSecondaryBtn) updSecondaryBtn.hidden = st !== 'ready';

  const progWrap = $('#updProgress');
  const pct = st === 'ready' ? 100 : (updProgressData && typeof updProgressData.percent === 'number' ? updProgressData.percent : 0);
  if (progWrap) progWrap.hidden = ['downloading', 'ready'].indexOf(st) < 0;
  const fill = $('#updFill');
  if (fill) fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
  const pctEl = $('#updPercent');
  if (pctEl) pctEl.textContent = updNum(Math.round(pct)) + '٪';
  const sizeEl = $('#updSize');
  if (sizeEl) {
    const total = (updProgressData && updProgressData.total) || (updInfo && updInfo.size) || 0;
    sizeEl.textContent = total ? ('الحجم: ' + updMB(total)) : '';
  }
  const speedEl = $('#updSpeed');
  if (speedEl) speedEl.textContent = (updProgressData && updProgressData.speed) ? ('السرعة: ' + updSpeed(updProgressData.speed)) : '';
  const etaEl = $('#updEta');
  if (etaEl) etaEl.textContent = (updProgressData && updProgressData.eta) ? ('المتبقي: ' + updEta(updProgressData.eta)) : '';

  const notesWrap = $('#updNotesWrap');
  const notes = updInfo && updInfo.notes ? String(updInfo.notes) : '';
  if (notesWrap) {
    notesWrap.hidden = !(notes && ['available', 'ready'].indexOf(st) >= 0);
    if (!notesWrap.hidden) $('#updNotes').textContent = notes;
  }

  const hintEl = $('#updHint');
  if (hintEl) {
    let hint = '';
    const released = updDateText(updInfo && updInfo.releaseDate);
    if (st === 'available' && released) hint = 'تاريخ الإصدار: ' + released + '.';
    else if (['unsupported', 'dev', 'browser'].indexOf(st) >= 0) hint = 'يمكنك دائمًا تنزيل أحدث نسخة يدويًا من صفحة الإصدارات.';
    else {
      let last = 0;
      try { last = Number(localStorage.getItem(UPDATE_LAST_CHECK_KEY) || 0); } catch (err) { last = 0; }
      if (last) hint = 'آخر فحص: ' + updDateText(last) + '.';
    }
    hintEl.textContent = hint;
    hintEl.hidden = !hint;
  }
}

function updRememberCheck() {
  try { localStorage.setItem(UPDATE_LAST_CHECK_KEY, String(Date.now())); } catch (err) { /* تجاهل */ }
}

function setUpdState(name) {
  updStateName = name;
  updRender();
}

function updCheck() {
  const api = updateApi();
  if (!api || !api.check) { setUpdState('browser'); return; }
  if (updStateName === 'checking') return;
  updStateName = 'checking';
  updRender();
  try {
    const result = api.check();
    if (result && typeof result.then === 'function') {
      result.then(res => {
        if (res && res.status) handleUpdateResult(res);
        else if (res === false && updStateName === 'checking') setUpdState('unsupported');
      }).catch(() => {
        if (updStateName === 'checking') { updInfo = { message: 'تعذّر الاتصال بخادم التحديثات.' }; setUpdState('error'); }
      });
    }
  } catch (err) {
    updInfo = { message: 'تعذّر بدء فحص التحديثات.' };
    setUpdState('error');
  }
}

function updDownload() {
  const api = updateApi();
  if (!api || !api.download) { toast('التحديث متاح في نسخة سطح المكتب فقط.', 'error'); return; }
  if (updStateName === 'downloading') return;
  updProgressData = { percent: 0 };
  updStateName = 'downloading';
  updRender();
  try {
    const result = api.download();
    if (result && typeof result.then === 'function') {
      result.then(ok => {
        if (ok === false && updStateName === 'downloading') {
          updInfo = Object.assign({}, updInfo, { message: 'تعذّر بدء تنزيل التحديث.' });
          setUpdState('error');
        }
      }).catch(() => {
        if (updStateName === 'downloading') {
          updInfo = Object.assign({}, updInfo, { message: 'تعذّر بدء تنزيل التحديث.' });
          setUpdState('error');
        }
      });
    }
  } catch (err) {
    updInfo = Object.assign({}, updInfo, { message: 'تعذّر بدء تنزيل التحديث.' });
    setUpdState('error');
  }
}

function updCancel() {
  const api = updateApi();
  if (!api || !api.cancel) return;
  try { api.cancel(); } catch (err) { /* تجاهل */ }
  setUpdState('cancelled');
  hideUpdateBanner();
}

function updInstallNow() {
  const api = updateApi();
  if (!api || !api.installNow) { toast('التثبيت متاح في نسخة سطح المكتب فقط.', 'error'); return; }
  try {
    const result = api.installNow();
    if (result && typeof result.then === 'function') {
      result.then(ok => {
        if (ok === false) toast('تعذّر بدء التثبيت — أعد المحاولة.', 'error');
        else toast('سيُغلق البرنامج الآن لتثبيت التحديث.');
      }).catch(() => toast('تعذّر بدء التثبيت — أعد المحاولة.', 'error'));
    } else {
      toast('سيُغلق البرنامج الآن لتثبيت التحديث.');
    }
  } catch (err) { toast('تعذّر بدء التثبيت — أعد المحاولة.', 'error'); }
}

function updInstallOnQuit() {
  const api = updateApi();
  if (!api || !api.installOnQuit) return;
  try {
    const result = api.installOnQuit();
    Promise.resolve(result).then(ok => {
      if (ok) { setUpdState('onquit'); toast('سيُثبَّت التحديث عند إغلاق البرنامج.'); }
      else toast('التثبيت عند الإغلاق غير متاح الآن.', 'error');
    }).catch(() => toast('التثبيت عند الإغلاق غير متاح الآن.', 'error'));
  } catch (err) { toast('التثبيت عند الإغلاق غير متاح الآن.', 'error'); }
}

function updOpenReleases() {
  const api = updateApi();
  if (api && api.openReleases) { try { api.openReleases(); return; } catch (err) { /* تجاهل */ } }
  try { window.open('https://github.com/zulf96/midad/releases/latest', '_blank', 'noopener'); } catch (err) { /* تجاهل */ }
}

function openUpdateCenter(options) {
  options = options || {};
  if (!updateDialogEl) return;
  if (options.info) updInfo = options.info;
  if (options.status) updStateName = options.status;
  if (updateDialogEl.open !== true) {
    try {
      if (typeof updateDialogEl.showModal === 'function') updateDialogEl.showModal();
      else updateDialogEl.setAttribute('open', '');
    } catch (err) { updateDialogEl.setAttribute('open', ''); }
  }
  updRender();
  const api = updateApi();
  if (!api) {
    updStateName = 'browser';
    updRender();
    return;
  }
  if (api.getVersion) {
    Promise.resolve(api.getVersion()).then(v => {
      if (v) { updAppVersion = String(v); updRender(); }
    }).catch(() => {});
  }
  if (options.autoCheck && api && ['idle', 'none', 'error', 'cancelled', 'unsupported'].indexOf(updStateName) >= 0) {
    updCheck();
  }
}

/* ---------- شريط التقدم العائم ---------- */
function showUpdateBanner(text, percent, force) {
  const banner = document.getElementById('updateBanner');
  const label = document.getElementById('updateBannerText');
  const fill = document.getElementById('updateBannerFill');
  if (!banner || !label || !fill) return;
  if (!force && updateDialogEl && updateDialogEl.open) { banner.hidden = true; return; }
  clearTimeout(ubHideTimer);
  label.textContent = text;
  fill.style.width = Math.max(0, Math.min(100, percent)) + '%';
  banner.hidden = false;
}

function hideUpdateBanner() {
  const banner = document.getElementById('updateBanner');
  clearTimeout(ubHideTimer);
  if (banner) banner.hidden = true;
}

function showUpdateProgress(data) {
  data = data || {};
  if (data.failed) { hideUpdateBanner(); return; }
  if (data.done) { handleUpdateReady({ version: data.version }); return; }
  if (typeof data.percent !== 'number') return;
  const pct = Math.max(0, Math.min(100, data.percent));
  updProgressData = data;
  if (updStateName !== 'downloading') updStateName = 'downloading';
  updRender();
  let text = 'جارٍ تنزيل التحديث… ' + updNum(Math.round(pct)) + '٪';
  if (data.speed) text += ' — ' + updSpeed(data.speed);
  showUpdateBanner(text, pct);
}

/* ---------- أحداث التحديث ---------- */
function handleUpdateFound(info) {
  info = info || {};
  if (!info.version) return;
  updInfo = Object.assign({}, updInfo, info);
  if (['downloading', 'ready'].indexOf(updStateName) < 0) updStateName = 'available';
  updRender();
  showUpdatePrompt(updInfo);
}

function handleUpdateReady(info) {
  info = info || {};
  updInfo = Object.assign({}, updInfo, info);
  updProgressData = { percent: 100, total: updInfo.size || (updProgressData && updProgressData.total) || 0 };
  updStateName = 'ready';
  updRender();
  showUpdateBanner('اكتمل تنزيل التحديث — جاهز للتثبيت', 100);
  if (updateDialogEl && updateDialogEl.open) hideUpdateBanner();
  else ubHideTimer = setTimeout(hideUpdateBanner, 7000);
}

function handleUpdateError(info) {
  info = info || {};
  updInfo = Object.assign({}, updInfo, info);
  updStateName = 'error';
  updRender();
  hideUpdateBanner();
}

function handleUpdateCancelled() {
  updStateName = 'cancelled';
  updRender();
  hideUpdateBanner();
}

function handleUpdateResult(res) {
  res = res || {};
  if (res.status === 'found') {
    updInfo = Object.assign({}, updInfo, res);
    updStateName = 'available';
    updRender();
    showUpdatePrompt(updInfo);
    return;
  }
  if (res.status === 'checking') { setUpdState('checking'); return; }
  if (res.status === 'none') {
    updRememberCheck();
    setUpdState('none');
    if (!updateDialogEl || !updateDialogEl.open) toast('أنت تستخدم أحدث إصدار (' + updNum(updAppVersion || (window.midadDesktop && window.midadDesktop.version) || '') + ').');
    return;
  }
  if (res.status === 'error') {
    updInfo = Object.assign({}, updInfo, { message: res.message || '' });
    setUpdState('error');
    return;
  }
  if (res.status === 'unsupported') { setUpdState('unsupported'); return; }
}

/* ---------- إشعار التحديث المصغّر ---------- */
let pendingUpdate = null;

function showUpdatePrompt(info) {
  info = info || {};
  const version = String(info.version || '');
  if (!version || !updatePrompt) return;
  try {
    if (sessionStorage.getItem(UPDATE_IGNORE_KEY) === version) return;
    if (Number(localStorage.getItem(UPDATE_SNOOZE_KEY) || 0) > Date.now()) return;
  } catch (err) { /* تجاهل */ }
  pendingUpdate = info;
  if (upVersion) upVersion.textContent = 'الإصدار ' + updNum(version) + ' متاح الآن — افتح مركز التحديثات للتنزيل.';
  updatePrompt.hidden = false;
}

function hideUpdatePrompt(mode) {
  if (!updatePrompt) return;
  updatePrompt.hidden = true;
  try {
    if (mode === 'ignore' && pendingUpdate) sessionStorage.setItem(UPDATE_IGNORE_KEY, String(pendingUpdate.version));
    if (mode === 'later') localStorage.setItem(UPDATE_SNOOZE_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
  } catch (err) { /* تجاهل */ }
  if (mode === 'ignore') toast('تم تجاهل هذا التحديث لهذه الجلسة.');
  if (mode === 'later') toast('سيُذكَّر بالتحديث بعد ٢٤ ساعة.');
}

/* ---------- ربط الأزرار ---------- */
if (updActionBtn) {
  updActionBtn.addEventListener('click', () => {
    const st = updStateName;
    if (st === 'idle' || st === 'none' || st === 'error') updCheck();
    else if (st === 'available' || st === 'cancelled') updDownload();
    else if (st === 'downloading') updCancel();
    else if (st === 'ready') updInstallNow();
    else if (st === 'unsupported' || st === 'dev') updOpenReleases();
  });
}
if (updSecondaryBtn) updSecondaryBtn.addEventListener('click', updInstallOnQuit);
if (updReleasesBtn) updReleasesBtn.addEventListener('click', updOpenReleases);
/* إظهار الشريط العائم عند إغلاق المركز أثناء التنزيل (حتمي، لا يعتمد على توقيت الحدث) */
function showDownloadBanner() {
  if (updStateName !== 'downloading') return;
  const pct = (updProgressData && typeof updProgressData.percent === 'number') ? updProgressData.percent : 0;
  let text = 'جارٍ تنزيل التحديث… ' + updNum(Math.round(pct)) + '٪';
  if (updProgressData && updProgressData.speed) text += ' — ' + updSpeed(updProgressData.speed);
  showUpdateBanner(text, pct, true);
}
if (updLaterBtn) updLaterBtn.addEventListener('click', () => { if (updateDialogEl) updateDialogEl.close(); showDownloadBanner(); });
if (updCloseX) updCloseX.addEventListener('click', () => { if (updateDialogEl) updateDialogEl.close(); showDownloadBanner(); });
if (updateDialogEl) updateDialogEl.addEventListener('close', () => showDownloadBanner());

const upOpenBtn = $('#upOpenBtn');
const upIgnoreBtn = $('#upIgnoreBtn');
const upLaterBtn = $('#upLaterBtn');
if (upOpenBtn) upOpenBtn.addEventListener('click', () => {
  hideUpdatePrompt();
  openUpdateCenter({ info: pendingUpdate });
});
if (upIgnoreBtn) upIgnoreBtn.addEventListener('click', () => hideUpdatePrompt('ignore'));
if (upLaterBtn) upLaterBtn.addEventListener('click', () => hideUpdatePrompt('later'));

const updateBannerEl = document.getElementById('updateBanner');
if (updateBannerEl) updateBannerEl.addEventListener('click', () => openUpdateCenter());

/* ---------- جسور الأحداث (اختبار/متصفح + سطح المكتب) ---------- */
window.addEventListener('midad-update-found', event => handleUpdateFound(event && event.detail));
window.addEventListener('midad-update-progress', event => showUpdateProgress(event && event.detail));
window.addEventListener('midad-update-ready', event => handleUpdateReady(event && event.detail));
window.addEventListener('midad-update-error', event => handleUpdateError(event && event.detail));
window.addEventListener('midad-update-cancelled', () => handleUpdateCancelled());
window.addEventListener('midad-update-open', event => openUpdateCenter(Object.assign({ autoCheck: true }, (event && event.detail) || {})));
window.addEventListener('midad-update-check-result', event => handleUpdateResult(event && event.detail));

const upd = updateApi();
if (upd) {
  if (typeof upd.onAvailable === 'function') upd.onAvailable(handleUpdateFound);
  if (typeof upd.onCheckResult === 'function') upd.onCheckResult(handleUpdateResult);
  if (typeof upd.onProgress === 'function') upd.onProgress(showUpdateProgress);
  if (typeof upd.onReady === 'function') upd.onReady(handleUpdateReady);
  if (typeof upd.onError === 'function') upd.onError(handleUpdateError);
  if (typeof upd.onCancelled === 'function') upd.onCancelled(handleUpdateCancelled);
  if (typeof upd.onOpenCenter === 'function') upd.onOpenCenter(data => openUpdateCenter(Object.assign({ autoCheck: true }, data || {})));
  if (typeof upd.getVersion === 'function') {
    Promise.resolve(upd.getVersion()).then(v => { if (v) updAppVersion = String(v); }).catch(() => {});
  }
}

/* ---------- الدفعة ١٧: الوضع الليلي للواجهة + حقوق المبرمج + إشعار التحديث ---------- */
function setUiNight(on) {
  const active = !!on;
  document.body.dataset.night = active ? 'on' : 'off';
  try { document.documentElement.style.colorScheme = active ? 'dark' : 'light'; } catch (err) { /* تجاهل */ }
  nightModeBtns.forEach(btn => {
    btn.setAttribute('aria-pressed', String(active));
    btn.setAttribute('aria-label', active ? 'إيقاف الوضع الليلي للواجهة' : 'الوضع الليلي للواجهة');
    btn.title = active ? 'الوضع الليلي للواجهة (القوائم فقط)' : 'الوضع الليلي للواجهة (القوائم فقط)';
    const use = btn.querySelector('use');
    if (use) use.setAttribute('href', active ? '#i-sun' : '#i-moon');
  });
  try { localStorage.setItem('midad.uiNight', active ? 'on' : 'off'); } catch (err) { /* تجاهل */ }
}
nightModeBtns.forEach(btn => btn.addEventListener('click', () => setUiNight(document.body.dataset.night !== 'on')));
setUiNight(document.body.dataset.night === 'on');

function openCredits() {
  if (!creditsDialog) return;
  const verEl = $('#creditsVersion');
  if (verEl) verEl.textContent = toAr(updAppVersion || (window.midadDesktop && window.midadDesktop.version) || '1.2.8');
  if (typeof creditsDialog.showModal === 'function') creditsDialog.showModal();
  else creditsDialog.setAttribute('open', '');
}
creditsBtns.forEach(btn => btn.addEventListener('click', openCredits));
['creditsCloseBtn', 'creditsCloseX'].forEach(id => {
  const btn = document.getElementById(id);
  if (btn) btn.addEventListener('click', () => creditsDialog.close());
});

const creditsCheckBtn = $('#creditsCheckBtn');
if (creditsCheckBtn) {
  creditsCheckBtn.addEventListener('click', () => {
    if (creditsDialog) creditsDialog.close();
    openUpdateCenter({ autoCheck: true });
  });
}

/* شريحة اللصق */
const pasteChip = document.getElementById('pasteChip');
if (pasteChip) pasteChip.addEventListener('click', pasteMovable);

/* ---------- الإقلاع ---------- */
function init() {
  document.body.dataset.view = 'library';
  renderLibrary();
  renderEqPresets();
  setSaveState('saved');
  try {
    if (!localStorage.getItem(STORE_KEY)) persist();
  } catch (err) { /* ignore */ }
  hydrateFromDesktop();
  loadSystemFonts();

  const match = (location.hash || '').match(/^#doc=(.+)$/);
  if (match) {
    let id = match[1];
    try { id = decodeURIComponent(id); } catch (err) { /* ignore */ }
    if (state.docs.some(d => d.id === id)) {
      openDoc(id);
      return;
    }
  }
  setHash('');
}

init();

/* واجهة عامة مختصرة للوحدات (لا تغيّر مسارات الاستدعاء الداخلية) */
const MidadAPI = Object.freeze({
  storage: Object.freeze({ load: loadState, save: persist, schedule: scheduleSave }),
  model: Object.freeze({ normalize: normalizeDoc, comments: normalizeComments, revisions: normalizeRevisions }),
  sanitize: sanitizeHtml,
  export: Object.freeze({ html: exportHtml, docx: exportDocx, json: exportJson, print: printDoc }),
  docx: Object.freeze({ readZip: readDocxZip, toSections: docxToSections, importFile: handleDocxImport }),
  editor: Object.freeze({ render: renderEditor, sync: syncBodyFromDom, library: renderLibrary }),
  review: Object.freeze({ renumber: renumberReferences, grammar: runGrammarCheck, resolve: resolveRevision }),
  ui: Object.freeze({ commands: openCommandPalette, spell: runSpellCheck })
});
})();

