#!/usr/bin/env node
//
// The one check. Reads switcher.json -- the one list of apps -- and runs
// Design's shared check on every app except Design, which has its own; an app
// with a tools/check.mjs of its own (Notes, the Scheduler) runs that instead,
// and it includes the shared check, then that app's own rules. Then the account panel rule for the pages that carry
// Design's panel between markers, the sprite currency rule for the pages that paste the
// sprite by hand, the same rule for the home screen icons drawn from a
// favicon, the parse rule for every script, the names sweep over every text
// file in the repository, the switcher rule, the lock rule, the print rule, the
// selector rule and the Rux 100 rule.
// `--full` adds Design's `npm run verify` and Notes' paper check, which
// prints every Document and warns of a near-empty last page. Exits 1 on any failure. The
// pre-commit hook runs the fast form; CI runs --full.
//
//   node tools/check.mjs
//   node tools/check.mjs --full
//
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..');
// THE COMMIT HOOK SWITCHES ITSELF ON. A clone that never ran
// `git config core.hooksPath .githooks` commits with no hook at all, and the
// hook is the only place the names sweep reads atlas, so the check sets it
// wherever it runs in a checkout outside CI; on one already set it does nothing.
if (!process.env.CI && existsSync(join(ROOT, '.git'))) {
  const set = spawnSync('git', ['config', 'core.hooksPath'], { cwd: ROOT, encoding: 'utf8' }).stdout?.trim();
  if (set !== '.githooks') {
    spawnSync('git', ['config', 'core.hooksPath', '.githooks'], { cwd: ROOT });
    console.log('  commit hook: switched on, core.hooksPath is .githooks');
  }
}
// Every check runs on the office's clock, so a day a page counts from is the
// day its samples are dated in, wherever the check runs; CI's clock is UTC.
process.env.TZ = 'America/Chicago';
const DS = join(ROOT, 'design');
const APP_CHECK = join(DS, 'tools', 'check-app.mjs');
const FULL = process.argv.includes('--full');
// A full check tells every step so, as CHECK_FULL=1, and a step that has a
// longer reading for CI, such as the Scheduler's every theme, takes it.
if (FULL) process.env.CHECK_FULL = '1';
const failed = [];
const step = (name, cmd, args, opts = {}) => {
  console.log(`\n── ${name}`);
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', ...opts, env: { ...process.env, DS, ...(opts.env ?? {}) } });
  if (r.status !== 0) failed.push(name);
};

if (!existsSync(APP_CHECK)) { console.log(`  FAIL  no design/tools/check-app.mjs in this repository`); process.exit(1); }

// THE APP LIST IS THE CHECK'S LIST. An app is checked because switcher.json
// names it, which it must to appear in the switcher; no folder scan, no
// exclusion list. Measured 2026-09-12: the shared check pointed at Design's own
// tree fails in every class, so the root is never walked as one app.
let apps = [];
try { apps = JSON.parse(readFileSync(join(ROOT, 'switcher.json'), 'utf8')).apps; }
catch (e) { console.log(`  FAIL  switcher.json: ${e.message}`); failed.push('switcher'); }
const folders = apps.filter(a => a.path !== '/' && a.path !== '/design/').map(a => a.path.replace(/\//g, ''));

step('hub', process.execPath, [APP_CHECK, ROOT, '--ds', DS, '--hub', ROOT],
  { env: { APP_CHECK_SKIP: ['design', ...folders].join(',') } });
for (const f of folders) {
  const dir = join(ROOT, f);
  if (!existsSync(join(dir, 'index.html'))) { console.log(`\n  FAIL  ${f}: switcher.json lists /${f}/ and there is no ${f}/index.html`); failed.push(f); continue; }
  if (existsSync(join(dir, 'tools', 'check.mjs'))) step(f, process.execPath, ['tools/check.mjs'], { cwd: dir });
  else step(f, process.execPath, [APP_CHECK, dir, '--ds', DS, '--hub', ROOT]);
}

// THE ACCOUNT PANEL. A page outside Design that carries its markers holds the
// panel Design writes, to the byte; Design's own templates are held to it by
// Design's verify.
const sitePages = (spawnSync('git', ['ls-files', '*.html'], { cwd: ROOT, encoding: 'utf8' }).stdout ?? '').split('\n')
  .filter(p => p && !p.startsWith('design/') && existsSync(join(ROOT, p)));
step('account panel', process.execPath, ['design/tools/inline-account.mjs', '--check', ...sitePages]);
step('sprite', process.execPath, ['tools/inline-sprite.mjs', '--check']);
step('app icons', process.execPath, ['tools/build-app-icons.mjs', '--check']);
step('pixels solver', process.execPath, ['pixels/tools/check-solver.mjs']);
step('pixels inks', process.execPath, ['pixels/tools/build-inks.mjs', '--check']);
step('emu downloads', process.execPath, ['games/tools/serve-games.test.mjs']);
step('emu saves carry', process.execPath, ['games/tools/carry.test.mjs']);
step('emu controller layouts', process.execPath, ['games/tools/pads.test.mjs']);
step('emu server copy', process.execPath, ['games/tools/copy-supabase.test.mjs']);
step('emu scan save', process.execPath, ['games/tools/scan-save.test.mjs']);
step('emu new games', process.execPath, ['games/tools/file-new.test.mjs']);
// The Pokémon engine is an ES module in a folder Node reads as CommonJS,
// which Node says each time it loads it.
step('emu pokemon engine', process.execPath, ['--no-warnings', 'games/tools/pokemon.test.mjs']);

// THE PARSE RULE. Every tracked script, and every script written into a page,
// parses the way it is loaded; the flag lets Node parse a module unrun.
step('scripts', process.execPath, ['--experimental-vm-modules', '--no-warnings', 'tools/check-scripts.mjs']);
// THE SHADOW RULES. No call reaches a local hiding a function of its file's
// own level, and no function is declared twice in one scope.
step('shadow', process.execPath, ['tools/check-shadow.mjs']);

// THE DOCUMENT RULES from AGENTS.md "Documents", then the fixtures that prove
// each rule still fires.
step('docs', process.execPath, ['tools/check-docs.mjs']);
step('docs fixtures', process.execPath, ['tools/check-docs.test.mjs']);

// THE STAMPS. The copy the deploy publishes can be made: every script and
// stylesheet a page loads is in the site; then the fixtures for its rules.
step('stamps', process.execPath, ['tools/stamp-files.mjs', '--check']);
step('stamps fixtures', process.execPath, ['tools/stamp-files.test.mjs']);

// THE NAMES SWEEP, EVERY TRACKED TEXT FILE. A public repository publishes
// every tracked file, and only those: the list comes from git, so an ignored
// quarry or working folder under design/ is not swept (walking the tree
// swept 949 files where git tracks 372, the day the quarry moved in). The
// rule and the private list it reads live with Notes; this passes it
// everything. Measured 2026-09-12: 12 entries, 0.08 s over the whole family.
const EXT = new Set(['.html', '.md', '.js', '.mjs', '.json', '.css', '.svg', '.yml', '.yaml', '.toml', '.sh', '.txt']);
const tracked = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).stdout ?? '';
// A file deleted but not yet staged is still in the index, so git lists a name
// with no bytes behind it and the sweep died reading it. There is nothing to
// sweep and nothing left to publish, so it is dropped here rather than in the
// sweep, which is also run by hand on paths a person named and should still
// say so when one of those is missing.
const text = tracked.split('\0')
  .filter(p => p && EXT.has(extname(p)) && existsSync(join(ROOT, p)));
step(`names (${text.length} text files)`, process.execPath, ['notes/tools/check-publishable.mjs', ...text]);

// THE SWITCHER RULE. Three things can go wrong and all are quiet: a list that
// does not parse, a path no site can have, and an app with no icon file, whose
// tile on Home would be drawn with an empty space where the icon goes. Home
// is never a tile, and has one for its row in the account panel's list.
console.log('\n── switcher');
let bad = 0;
const fail = m => { console.log('  FAIL  ' + m); bad++; };
for (const a of apps) {
  for (const k of ['name', 'path']) if (typeof a[k] !== 'string' || !a[k]) fail(`switcher.json: an app is missing ${k}`);
  if (a.path && !(a.path === '/' || /^\/[a-z0-9-]+\/$/.test(a.path))) fail(`switcher.json: ${a.name}: path must be "/" or "/name/", got ${a.path}`);
  if (!(typeof a.icon === 'string' && /^\/[a-z0-9/-]+\.svg$/.test(a.icon) && existsSync(join(ROOT, a.icon)))) fail(`switcher.json: ${a.name}: icon must be an absolute path to an .svg that exists, got ${a.icon}`);
}
if (!apps.some(a => a.path === '/')) fail('switcher.json: no app at "/"');
console.log(`  ${bad ? 'FAIL' : ' ok '}  apps    ${apps.length} in switcher.json${bad ? '' : ', every path and icon well formed'}`);
if (bad) failed.push('switcher');

// THE LOCK RULE. A page that forgets /funnel.js, or the style after it, opens
// without a log-in, and one that forgets account.js never learns that its
// login ended; nothing on either looks wrong. Every full page loads the script
// before any other and the style straight after, so the page stays hidden
// until the script lets it open, and later loads a pinned supabase-js and
// account.js, which confirm the login once the page is open.
console.log('\n── funnel');
const LOCK = '<script src="/funnel.js"></script>\n<style>html:not([data-rux-unlocked]){visibility:hidden}</style>';
const CONFIRM = /<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@\d+\.\d+\.\d+\/dist\/umd\/supabase\.js" integrity="sha384-[A-Za-z0-9+/=]+" crossorigin="anonymous"><\/script>[\s\S]*<script src="(?:\.\.\/|\/)?account\.js"><\/script>/;
// A PAGE THAT ONLY FORWARDS IS PUBLIC, and the rule leaves it out: it holds
// nothing, and whoever opens it has no account. The not-found page sends the
// company website's old addresses to the website's own repository, and d/ sends
// a driver's short link to their page. Every other page stays held to the rule.
const PUBLIC = ['404.html', 'd/index.html'];
const pages = text.filter(p => p.endsWith('.html') && !PUBLIC.some(d => p.startsWith(d)))
  .map(p => [p, readFileSync(join(ROOT, p), 'utf8')])
  .filter(([, s]) => s.includes('<head>'));
const open = pages.filter(([, s]) => s.match(/<script\b[^>]*>/)?.[0] !== '<script src="/funnel.js">' || !s.includes(LOCK) || !CONFIRM.test(s)).map(([p]) => p);
for (const p of open) console.log(`  FAIL  ${p}: it needs <script src="/funnel.js"> first with the lock style after it, and a pinned supabase-js before account.js`);
console.log(`  ${open.length ? 'FAIL' : ' ok '}  pages   ${pages.length} full pages${open.length ? '' : ', each locked first and confirming its login once open'}`);
if (open.length) failed.push('funnel');

// THE PRINT RULE. A printed form stays vector -- type, rules and fills Chrome
// writes as shapes -- only while nothing on it has to be painted as a picture:
// a gradient, a filter, a mask, a shadow or a background image comes out of
// the print dialog as pixels, and so does an image that is not an SVG or a
// page drawn to a canvas. Every form is drawn by print.js and styled by
// print.css; the pages round them hold only the screen's header and menus.
// What sits in an `@media screen` block never prints, so it is left out.
console.log('\n── print');
const FORMS = ['scheduler/print.css', 'scheduler/print.js', 'notes/print.css'];
const PAINTED = [
  [/gradient\(/, 'a gradient'], [/(?:^|[\s;{])(?:-webkit-)?(?:backdrop-)?filter\s*:/m, 'a filter'],
  [/(?:^|[\s;{])(?:-webkit-)?mask(?:-[a-z]+)?\s*:/m, 'a mask'], [/(?:box|text)-shadow\s*:/, 'a shadow'],
  [/(?:background|background-image|border-image|list-style|content)\s*:[^;{}]*url\(/, 'a background image'],
  [/\.(?:png|jpe?g|webp|gif)\b/i, 'an image that is not an SVG'], [/html2canvas|jspdf|toDataURL|getContext\(/i, 'a page drawn to a canvas'],
];
// Comments out, then every `@media screen { ... }` block, matched to its brace.
const printed = s => {
  s = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '');
  for (let at; (at = s.search(/@media\s+screen\b[^{]*\{/)) >= 0;) {
    let i = s.indexOf('{', at) + 1;
    for (let depth = 1; depth && i < s.length; i++) depth += s[i] === '{' ? 1 : s[i] === '}' ? -1 : 0;
    s = s.slice(0, at) + s.slice(i);
  }
  return s;
};
let painted = 0;
for (const f of FORMS) {
  const s = printed(readFileSync(join(ROOT, f), 'utf8'));
  for (const [re, what] of PAINTED) if (re.test(s)) { painted++; console.log(`  FAIL  ${f}: ${what} prints as pixels; draw it with rules, fills, text or an SVG`); }
}
console.log(`  ${painted ? 'FAIL' : ' ok '}  forms   ${FORMS.length} files${painted ? '' : ', nothing on a form is painted as a picture'}`);
if (painted) failed.push('print');

// THE SELECTOR RULE. A selector that matches class names by a fragment,
// `[class*=…]`, `[class^=…]`, `[class$=…]` or `[class|=…]`, cannot say which
// class it means, so the browser restyles everything under any element whose
// classes change: one in Design's rux-overrides.css made every class change
// on the scheduler's grid restyle its 6,500 elements, about 40ms. A selector
// names its classes. Every stylesheet and every page's <style> is read.
console.log('\n── selectors');
const FRAGMENT = /\[\s*class\s*[*^$|]=/;
const sheets = text.filter(p => p.endsWith('.css') || p.endsWith('.html'));
let fragments = 0;
for (const p of sheets) {
  let s = readFileSync(join(ROOT, p), 'utf8');
  if (p.endsWith('.html')) s = [...s.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
  if (FRAGMENT.test(s.replace(/\/\*[\s\S]*?\*\//g, ''))) { fragments++; console.log(`  FAIL  ${p}: a selector matches class names by a fragment; name the classes it means`); }
}
console.log(`  ${fragments ? 'FAIL' : ' ok '}  sheets  ${sheets.length} files${fragments ? '' : ', every selector names its classes'}`);
if (fragments) failed.push('selectors');

// THE RUX 100 RULE. The theme says each colour once, in its own block in
// Design's rux-theme.css, in three sets: `--stone-*`, its own greys, its own
// seven hues, `--blood-*`, `--forest-*`, `--gold-*`, `--mana-*`, `--frost-*`,
// `--arcane-*` and `--fae-*`, and `--geist-*`, the Geist values it takes. Every other
// declaration in a rule that names the theme reads a token, never a
// literal colour or a mix, and every one of those names it reads is declared.
// A `--stone-*` is a pure grey, so colour comes only from the other two sets.
console.log('\n── rux 100');
const LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color|color-mix)\(/i;
const GREY = /^(?:hsl\(0 0% [\d.]+%\)|#([0-9a-f]{2})\1\1)$/i;
const SETS = ['stone', 'blood', 'forest', 'gold', 'mana', 'frost', 'arcane', 'fae', 'geist'];
const PALETTE = new RegExp(`^--(?:${SETS.join('|')})-`);
const READS = new RegExp(`var\\(\\s*(--(?:${SETS.join('|')})-[a-z0-9-]+)`, 'g');
const SHEET = 'design/css/rux-theme.css';
const ruxRules = text.filter(f => f.endsWith('.css')).flatMap(p => {
  const s = readFileSync(join(ROOT, p), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  return [...s.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, sel]) => sel.includes('[data-theme="rux-100"]'))
    .map(([, sel, body]) => ({
      p, sel: sel.trim().replace(/\s+/g, ' '),
      decls: body.split(';').map(d => d.split(':')).filter(d => d.length > 1).map(([prop, ...v]) => [prop.trim(), v.join(':').trim()]),
    }));
});
const isPalette = (r, prop) => r.p === SHEET && r.sel === '[data-theme="rux-100"]' && PALETTE.test(prop);
const declared = new Set(ruxRules.flatMap(r => r.decls.filter(([prop]) => isPalette(r, prop)).map(([prop]) => prop)));
let wrong = 0;
const say = (r, why) => { wrong++; console.log(`  FAIL  ${r.p}: ${r.sel.slice(0, 70)} ${why}`); };
for (const r of ruxRules) {
  for (const [prop, value] of r.decls) {
    if (isPalette(r, prop)) {
      if (prop.startsWith('--stone-') && !GREY.test(value)) say(r, `sets ${prop} to ${value}, which is not a pure grey`);
      continue;
    }
    if (PALETTE.test(prop)) say(r, `declares ${prop}; the theme's colours are declared in its block in ${SHEET}`);
    if (LITERAL.test(value)) say(r, `sets ${prop} to a literal colour; read one of the theme's own, ${SETS.map(s => `--${s}-*`).join(', ')}, or a --rux-* token`);
    for (const [, name] of value.matchAll(READS)) {
      if (!declared.has(name)) say(r, `reads ${name}, which the theme does not declare`);
    }
  }
}
if (!declared.size) { wrong++; console.log(`  FAIL  ${SHEET}: no Rux 100 colours found where the theme declares them`); }
console.log(`  ${wrong ? 'FAIL' : ' ok '}  rules   ${ruxRules.length} rules name Rux 100${wrong ? '' : `, every colour in them one of the theme's ${declared.size}`}`);
if (wrong) failed.push('rux 100');

if (FULL) step('design verify', 'npm', ['run', 'verify', '--silent'], { cwd: DS });
if (FULL) step('paper', process.execPath, ['notes/tools/check-paper.mjs']);

console.log('');
if (failed.length) { console.log(`  FAILED: ${failed.join(', ')}`); process.exit(1); }
console.log(`  check passed${FULL ? ' (full)' : ''}: ${apps.length} apps in switcher.json, ${text.length} text files swept.`);
