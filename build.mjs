import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('.', import.meta.url).pathname;
const read = (p) => readFileSync(root + p, 'utf8');

function collect(dir, ext) {
  const out = [];
  try {
    for (const name of readdirSync(root + dir).sort()) {
      const path = join(dir, name);
      if (statSync(root + path).isDirectory()) out.push(...collect(path, ext));
      else if (name.endsWith(ext)) out.push(path);
    }
  } catch { /* empty dir */ }
  return out;
}

const template = read('template.html');
if (/<script[^>]+src="https?:\/\//i.test(template) || /<link[^>]+href="https?:\/\//i.test(template) || /<img[^>]+src="https?:\/\//i.test(template)) {
  throw new Error('template.html contains an external runtime reference');
}
const css = collect('styles', '.css').map((p) => read(p)).join('\n');
const fontDir = root + 'assets/fonts/';
const ranges = JSON.parse(read('assets/fonts/ranges.json'));
const faces = Object.entries(ranges).map(([file, range]) => {
  const parts = file.replace(/\.woff2$/, '').split('-');
  const weight = parts[parts.length - 2];
  const family = parts.slice(0, -2).map((p) => p[0].toUpperCase() + p.slice(1)).join(' ');
  const data = readFileSync(fontDir + file).toString('base64');
  return `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${data}) format('woff2');unicode-range:${range};}`;
}).join('\n');
const js = collect('src', '.js').map((p) => read(p).replace(/^import\s+[^;]+;\s*$/gm, '').replace(/^export\s+/gm, '')).join('\n');
const html = template
  .replace('<style id="appStyles"></style>', () => `<style id="appStyles">\n${faces}\n${css}\n</style>`)
  .replace('<script id="appCode"></script>', () => `<script id="appCode">\n${js}\n</script>`);

if (html.includes('<style id="appStyles"></style>') || html.includes('<script id="appCode"></script>')) {
  throw new Error('build markers were not replaced');
}
for (const target of ['midad-app.html', 'midad-app-v2.html', 'midad-desktop/app/index.html', 'midad/midad-desktop/app/index.html']) {
  const full = root + target;
  mkdirSync(full.slice(0, full.lastIndexOf('/')), { recursive: true });
  writeFileSync(full, html, 'utf8');
}
console.log(`built midad-app.html (${html.length} chars) and 2 copies`);
