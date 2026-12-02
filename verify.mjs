import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('.', import.meta.url).pathname;
const read = (p) => readFileSync(root + p, 'utf8');
const md5 = (p) => createHash('md5').update(readFileSync(root + p)).digest('hex');
let fails = 0;
function check(name, fn) {
  try {
    const ok = fn();
    if (!ok) throw new Error('assertion false');
    console.log(`PASS  ${name}`);
  } catch (err) {
    fails += 1;
    console.log(`FAIL  ${name} — ${err.message}`);
  }
}

const html = read('midad-app.html');
const textOnly = html.replace(/data:[^'")]+/g, '');
check('JS syntax', () => {
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  writeFileSync('/tmp/opencode/midad-check.js', scripts.at(-1));
  execFileSync('node', ['--check', '/tmp/opencode/midad-check.js']);
  return true;
});
check('HTML validate', () => {
  execFileSync('npx', ['--yes', 'html-validate', '--config', 'html-validate.json', 'midad-app.html'], { cwd: root, stdio: 'ignore' });
  return true;
});
check('single h1', () => (html.match(/<h1\b/g) || []).length === 1);
check('no legacy stack refs', () => !/(rust|cargo|dioxus|wasm)/i.test(textOnly));
check('single copy exists', () => {
  return existsSync(root + 'midad-app.html')
    && !existsSync(root + 'midad-app-v2.html')
    && !existsSync(root + 'midad-desktop/app/index.html');
});
check('brand icon present', () => html.includes('i-midad'));
check('command palette present', () => html.includes('commandDialog'));

console.log(`TOTAL_FAIL=${fails}`);
process.exit(fails ? 1 : 0);
