// Proves what the scheduler draws stands on Carbon's scales. Serves the
// site on a free port and opens, in headless Chrome with the account stood
// in, `components.html`, every state of the trip bar, the bus tile, the crew
// and the tips drawn by the board's own code from invented trips, on its
// Full board and its Compact one, and then each list page, which the
// stand-in gives no rows, so its frame, toolbar and empty state. It reads
// what Chrome drew on each, in each theme asked for:
//   - no text under 10px, the role over a seat's name, two steps under
//     Carbon's smallest 12px;
//   - every size with a tracking the theme gives a type role of that size,
//     which in Carbon's themes is 0.32px at 12px, 0.16px at 14px and none
//     from 16px, a single letter aside, which has no tracking to speak of;
//   - every text 4.5 to 1 on what is behind it, 3 to 1 from 24px, a bar
//     being saved or dragged aside, which is dimmed on purpose for a moment;
//   - every gap in a row or a grid of the scheduler's own on Carbon's
//     spacing scale;
//   - every mark in a bar taking a press on 24px by its row's 18px;
//   - every bar's crew ending inside its row, so no seat's mark is cut.
// `--themes=g100,white` names the themes, `--themes=all` every one the
// profile's theme picker offers; Gray 100 alone when none is named, and every
// one in a full check (CHECK_FULL=1, as `npm run check -- --full` and CI run
// it); `--pages=full,trips` names the pages, every one
// when none is named; `DRAWN_LINES=60` lists more of each fault than eight. Needs Chrome on this Mac, or `CHROME` naming
// one; says so and passes when there is none.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHROMES, SETTLE, openHeadless, waitFor, within } from './lib/headless.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..', '..');
// Every theme a person can pick: the options of the profile's theme picker.
const picker = readFileSync(join(ROOT, 'scheduler', 'index.html'), 'utf8').match(/<select id="rux-profile-theme"[^>]*>([\s\S]*?)<\/select>/)?.[1] ?? '';
const ALL = [...picker.matchAll(/value="([a-z0-9-]+)"/g)].map(m => m[1]);
if (!ALL.length) { console.log('  FAIL  drawn   no theme picker in scheduler/index.html to read the themes from'); process.exit(1); }
const asked = process.argv.find(a => a.startsWith('--themes='))?.slice(9) ?? (process.env.CHECK_FULL === '1' ? 'all' : undefined);
const THEMES = asked === 'all' ? ALL : asked ? asked.split(',') : ['g100'];

/* What is read: the components page on each board, then the list pages. */
const LISTS = ['trips', 'customers', 'contacts', 'locations', 'drivers', 'buses', 'fleet', 'maintenance', 'partners', 'documents', 'quickbooks', 'history', 'settings'];
const PAGES = [
  { name: 'full', path: 'components.html', ready: "document.querySelectorAll('.scheduler-bar').length > 100" },
  { name: 'compact', path: 'components.html', ready: "document.querySelectorAll('.scheduler-bar').length > 100",
    // The page's own Board switcher, pressed as a person presses it.
    then: "document.querySelector('#scheduler-components-board [data-board=\"compact\"]').click()", after: "document.documentElement.dataset.schedulerBoard === 'compact'" },
  ...LISTS.map(name => ({ name, path: `${name}.html`, ready: "document.readyState === 'complete'" })),
];
const named = process.argv.find(a => a.startsWith('--pages='))?.slice(8).split(',');
const READ = named ? PAGES.filter(p => named.includes(p.name)) : PAGES;

const ok = (name, words) => console.log(`   ok   ${name.padEnd(7)} ${words}`);
const fail = (name, words) => { console.log(`  FAIL  ${name.padEnd(7)} ${words}`); process.exitCode = 1; };

/* What runs in the page: reads every drawn text, gap and mark under the
   page's main part and answers what is off, each kind as a list of
   `{ what, where, n }`, the same fault on the same kind of element counted
   once. */
const DRAWN = `(async theme => {
  document.documentElement.dataset.theme = theme;
  // Its colours move over Carbon's fast-01, so they are read once every move has ended.
  await (${SETTLE})();
  const SCALE = new Set([0, 1, 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 160]);
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const seen = new Map();
  // Any colour Chrome can compute, as red, green, blue and alpha.
  const rgba = s => {
    if (seen.has(s)) return seen.get(s);
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = s; cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data, a = d[3] / 255;
    const v = a ? [d[0], d[1], d[2], a] : [0, 0, 0, 0];
    seen.set(s, v); return v;
  };
  const over = (top, under) => [0, 1, 2].map(i => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const hex = c => '#' + [0, 1, 2].map(i => Math.round(c[i]).toString(16).padStart(2, '0')).join('');
  const cls = e => (typeof e.className === 'string' ? e.className : e.className?.baseVal ?? '');
  const name = e => e.tagName.toLowerCase() + (cls(e) ? '.' + cls(e).split(/\\s+/).filter(Boolean).slice(0, 2).join('.') : '');
  const where = e => [e.parentElement, e].filter(Boolean).map(name).join(' > ');
  const drawn = e => {
    if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    for (let a = e; a; a = a.parentElement) if (getComputedStyle(a).clipPath !== 'none' && a.getBoundingClientRect().width <= 2) return false;
    return true;
  };
  /* What is behind an element: every ancestor's fill from the page up, and
     the card a tile draws behind its parts, a pseudo-element a layer under
     them. A gradient stands for itself and is not read. */
  const behind = e => {
    const layers = [];
    for (let a = e; a; a = a.parentElement) {
      const cs = getComputedStyle(a), b = rgba(cs.backgroundColor);
      // A card drawn as a part under its element's words is over that element's own fill, so it is read first.
      if (a !== e) for (const part of ['::before', '::after']) {
        const p = getComputedStyle(a, part);
        if (p.content !== 'none' && p.position === 'absolute' && p.zIndex === '-1' && rgba(p.backgroundColor)[3]) layers.push(rgba(p.backgroundColor));
      }
      if (b[3]) layers.push(b);
      if (b[3] === 1) break;
    }
    return layers.reverse().reduce((under, top) => over(top, under), [255, 255, 255, 1]);
  };
  const strength = e => { let o = 1; for (let a = e; a; a = a.parentElement) o *= parseFloat(getComputedStyle(a).opacity); return o; };
  const faults = { small: new Map(), tracking: new Map(), contrast: new Map(), gap: new Map(), press: new Map(), cut: new Map() };
  const note = (kind, what, e) => { const k = what + ' — ' + where(e); const v = faults[kind].get(k) ?? { what, where: where(e), n: 0 }; v.n++; faults[kind].set(k, v); };
  const root = document.querySelector('main') ?? document.body;
  const counts = { text: 0, gaps: 0, marks: 0, crews: 0 };
  /* The trackings the theme gives each size, read off a probe set in every
     type role, since a theme with its own typeface sets its own and may
     track a heading and a body of one size apart. */
  const probe = document.body.appendChild(document.createElement('span'));
  const TRACK = new Map();
  for (const role of ['label-01', 'helper-text-01', 'body-compact-01', 'body-01', 'heading-compact-01', 'heading-01', 'body-compact-02', 'body-02', 'heading-compact-02', 'heading-02', 'heading-03', 'heading-04', 'heading-05']) {
    probe.style.cssText = 'position:absolute;font-size:var(--rux-' + role + '-font-size);letter-spacing:var(--rux-' + role + '-letter-spacing)';
    const cs = getComputedStyle(probe), size = parseFloat(cs.fontSize);
    TRACK.set(size, [...(TRACK.get(size) ?? []), cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing)]);
  }
  probe.remove();

  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const done = new Set();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const words = n.nodeValue.trim(), e = n.parentElement;
    if (!words || !e || done.has(e) || e.closest('svg, script, style, .leaflet-pane') || !drawn(e)) continue;
    done.add(e);
    const cs = getComputedStyle(e), size = parseFloat(cs.fontSize);
    if (!size) continue;
    counts.text++;
    if (size < 10) note('small', size + 'px', e);
    const ls = cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing);
    const want = TRACK.get(size);
    if (want && words.length > 1 && !want.some(v => Math.abs(ls - v) < 0.011)) note('tracking', size + 'px with ' + ls + 'px, not ' + [...new Set(want)].join(' or ') + 'px', e);
    // Design's content switcher fills its chosen button with a part this cannot read behind, and Design's own gates hold it.
    if (e.closest('[disabled], [aria-disabled="true"], .rux--btn--disabled, .rux--content-switcher, .scheduler-bar--saving, .scheduler-bar--dragging, .scheduler-ghost')) continue;
    const bg = behind(e), ink = rgba(cs.color), on = over([ink[0], ink[1], ink[2], ink[3] * strength(e)], bg);
    const r = ratio(on, bg), large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 600);
    if (r < (large ? 3 : 4.5)) note('contrast', (Math.round(r * 100) / 100) + ' to 1, ' + hex(on) + ' on ' + hex(bg) + ', ' + size + 'px', e);
  }

  for (const e of root.querySelectorAll('[class*="scheduler-"]')) {
    const cs = getComputedStyle(e);
    if (!/flex|grid/.test(cs.display) || !drawn(e)) continue;
    counts.gaps++;
    for (const side of ['rowGap', 'columnGap']) {
      if (cs[side] === 'normal') continue;
      const v = Math.round(parseFloat(cs[side]) * 100) / 100;
      if (!SCALE.has(v)) note('gap', v + 'px', e);
    }
  }

  /* A mark's press: 11px either side of its middle and 8px above and below
     must still be the mark, where its middle is, which an open tip or the
     page's header may cover. A bar held, saving or on the move is under the
     pointer already, so its marks are not pressed. */
  for (const e of root.querySelectorAll('.scheduler-bar [data-card-opener]')) {
    if (!drawn(e) || e.closest('.scheduler-bar--pressed, .scheduler-bar--saving, .scheduler-bar--dragging, .scheduler-ghost')) continue;
    e.scrollIntoView({ block: 'center', inline: 'center' });
    const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    const hit = (dx, dy) => { const at = document.elementFromPoint(x + dx, y + dy); return at === e || e.contains(at); };
    if (!hit(0, 0)) continue;
    counts.marks++;
    if (![[-11, 0], [11, 0], [0, -8], [0, 8]].every(([dx, dy]) => hit(dx, dy))) note('press', 'under 24px by 18px', e);
  }
  /* A crew member keeps its icons inside its own box, so none is drawn over
     the next driver: a row too short for its members cuts at its end. A lone
     member has the row to itself and gives way inside it. */
  for (const e of root.querySelectorAll('.scheduler-bar .scheduler-bar__crew')) {
    if (!drawn(e) || !e.lastElementChild) continue;
    counts.crews++;
    if (e.children.length === 1) {
      const past = Math.round(e.firstElementChild.getBoundingClientRect().right - e.getBoundingClientRect().right);
      if (past > 0) note('cut', past + 'px past its row', e);
    }
    for (const seat of e.children) {
      const end = seat.getBoundingClientRect().right;
      for (const icon of seat.querySelectorAll(':scope > .scheduler-crew__mark')) {
        const past = Math.round(icon.getBoundingClientRect().right - end);
        if (past > 0) note('cut', 'an icon ' + past + 'px past its driver', seat);
      }
    }
  }
  return { theme, counts, faults: Object.fromEntries(Object.entries(faults).map(([k, m]) => [k, [...m.values()].sort((a, b) => b.n - a.n)])) };
})`;

const SAID = { small: 'text under 10px', tracking: 'a size without its tracking', contrast: 'text under 4.5 to 1', gap: 'a gap off the scale', press: 'a mark with too small a press', cut: 'a crew member or icon past its space' };

async function main() {
  const chrome = CHROMES.find(p => existsSync(p));
  if (!chrome) { ok('drawn', 'skipped: no Chrome here (set CHROME to one) to draw the components in'); return; }
  let headless = null;
  try {
    headless = await openHeadless({ root: ROOT, chrome, name: 'check-drawn', data: {} });
    const { port, page } = headless;
    let landed = () => {};
    page.on('Page.loadEventFired', () => landed());
    const run = async expression => {
      const { result, exceptionDetails } = await page.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: 90000 });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    };
    for (const at of READ) {
      const loaded = new Promise(r => { landed = r; });
      await page.send('Page.navigate', { url: `http://localhost:${port}/scheduler/${at.path}` });
      await within(loaded, 20000, `${at.path} never loaded`);
      // The page has drawn once what it is known by is there, and is read once that has settled.
      await waitFor(() => run(at.ready), 20000, at.name);
      if (at.then) { await run(at.then); await waitFor(() => run(at.after), 10000, at.name); }
      await run(`(${SETTLE})()`);
      for (const theme of THEMES) {
        const { counts, faults } = await run(`${DRAWN}(${JSON.stringify(theme)})`);
        const bad = Object.entries(faults).filter(([, list]) => list.length);
        if (!bad.length) { ok('drawn', `${at.name}, ${theme}: ${counts.text} texts on their size, tracking and contrast, ${counts.gaps} rows and grids on the scale, ${counts.marks} marks pressed on 24px by 18px, ${counts.crews} crews inside their rows`); continue; }
        for (const [kind, list] of bad) {
          fail('drawn', `${at.name}, ${theme}: ${SAID[kind]}, ${list.reduce((n, f) => n + f.n, 0)} in ${list.length} place${list.length > 1 ? 's' : ''}`);
          for (const f of list.slice(0, Number(process.env.DRAWN_LINES) || 8)) console.log(`          ${String(f.n).padStart(4)}× ${f.what}  ${f.where}`);
        }
      }
    }
  } catch (e) {
    fail('drawn', e.message);
  } finally {
    await headless?.close();
  }
}

main();
