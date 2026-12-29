#!/usr/bin/env node
//
// Builds assets/icons.svg — an SVG sprite of just the icons this system uses.
//
// @carbon/styles ships no icons, and components whose visual identity IS an icon
// render blank without them: dropdown chevrons, checkbox ticks, progress steps, the
// two-handle slider thumbs. @carbon/icons is 123 MB / 2,828 files
// and is NOT a dependency (§3) — it is quarried here, and the 5 KB sprite is committed.
//
// Carbon ships only 68 icons at 16px and 18 unsized; the full set is at 32px. SVG
// scales, so each icon is taken from the smallest available source and the viewBox
// normalises it. Add an icon by adding its name below and re-running, then run
// `npm run glyphs`: check-glyphs compares the sprite against a committed snapshot
// of Carbon's own drawings, and a new symbol has no entry until that is rebuilt.
// Only `npm run check -- --full` runs that gate, so the fast check passes without it.
//
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { spritePages } from './lib/sources.mjs';
import { symbolsFor, subset } from './lib/icon-scan.mjs';
import { ICONS as SHEET, PREFIX } from './lib/icon-map.mjs';

const SRC = 'node_modules/@carbon/icons/svg';
const SIZES = ['16', '20', '32', ''];   // preference order; '' is the unsized root

/* THE OTHER TWO FAMILIES. Every row of the sheet that names a Material drawing
   is quarried as `m-<name>`, and every SVG drawn in assets/icons-rux/ as
   `r-<name>`. An app draws from one family; see tools/lib/icon-map.mjs.

   Material's settings are pinned there too and there is nothing to choose
   here: weight 400, the fill the sheet names, and sharp unless the row names
   another style. */
const MATERIAL_SRC = style => `node_modules/@material-symbols/svg-400/${style ?? 'sharp'}`;
const RUX_SRC = 'assets/icons-rux';

const ICONS = [
  'chevron--down', 'chevron--left', 'chevron--right', 'chevron--up',
  'caret--down', 'caret--up', 'caret--left', 'caret--right',
  'checkmark', 'checkmark--filled', 'checkmark--outline',
  'close', 'close--filled',
  'warning--filled', 'warning--alt--filled', 'error--filled',
  'information', 'information--filled',
  'circle-dash', 'incomplete', 'radio-button',
  'calendar', 'time', 'search', 'add', 'subtract',
  'overflow-menu--vertical', 'overflow-menu--horizontal',
  'copy', 'menu', 'notification', 'user--avatar',
  'view', 'view--off', 'arrow--right', 'arrow--up',
  // data-table/sort: the sorted column shows arrow--down (CSS rotates it for
  // ascending), an unsorted one the double-headed arrows--vertical
  'arrow--down', 'arrows--vertical', 'arrows--horizontal',
  'document', 'folder', 'edit', 'trash-can',
  // shape-indicator: Carbon maps each status to a distinct SHAPE, so colour is not
  // the only signal (web-components/shape-indicator.js:55-65)
  'critical', 'critical-severity', 'caution', 'diamond-fill', 'low-severity',
  'circle-fill', 'circle-stroke',
  // icon-indicator status set (web-components/icon-indicator.js:50-97)
  'warning--alt-inverted--filled', 'undefined--filled', 'in-progress',
  'pending--filled', 'unknown--filled', 'warning-square--filled',
  // state demos in the sink: the icon-only content switcher and a disabled menu item
  'list', 'grid', 'location', 'download',
  // AN APP TILE'S ICON, asked for by rux 2026-09-07. Rux Home's grid gives each
  // app a 32px glyph until drawn marks exist, and the design system's tile had
  // no honest candidate in the sprite: `grid` is what the header's app-switcher
  // button already is, so the same shape would have meant two things on one
  // screen. `color-palette` is Carbon's own mark for a palette. It is not
  // referenced by any page HERE -- it is used by rux-sm.github.io, which inlines
  // this sprite -- which is why check-icons counts it among the symbols nothing
  // points at rather than failing on it.
  'color-palette',
  // A TRIP BAR'S DRIVERS LINE in the Scheduler, which always starts with an
  // icon: a driver out on the trip, a trip with no bus, a vehicle the customer
  // drives and a cancelled trip's reason.
  'user--filled', 'bus', 'car', 'error--outline',
  // A SEAT'S ANSWER on that line, a circle for every seat, whose label says
  // its role: add, a bare plus, for a seat to fill, in outline while the
  // driver has not answered, circle-dash once assigned, then pending--filled, checkmark--filled and misuse; while the
  // trip runs, next--filled riding another of its buses and warning--filled
  // in the wrong one; once back, checkmark--filled.
  'next--filled',
  // THE REST OF WHAT THE SCHEDULER NAMES, which draws from Carbon and, where
  // Carbon has no drawing, from assets/icons-rux/.
  'accessibility', 'add-comment', 'arrow--left', 'attachment', 'building', 'calculator',
  'car--front', 'delivery-truck', 'email', 'erase', 'hotel', 'launch', 'maximize', 'minimize',
  'misuse', 'misuse--outline', 'notebook', 'notification--filled', 'notification--new',
  'partnership', 'phone', 'printer', 'recently-viewed', 'request-quote', 'reset', 'send',
  'upload', 'volume--mute', 'volume--up', 'wifi',
  // A SIDE PANEL'S TOGGLE, Carbon's open-panel at each side, outline while the
  // panel is shut and filled while it is open, for a head that opens a panel
  // from an icon button.
  'open-panel--left', 'open-panel--filled--left', 'open-panel--right', 'open-panel--filled--right',
  // A GROUP OF PEOPLE, asked for by Scheduler 2026-09-07. A roster control
  // sitting in a toolbar Carbon draws as icons had to be a text button, because
  // the sprite held exactly one person in 62 -- `user--avatar`, which the shell's
  // Account button already uses on the same screen. `events` was asked for beside
  // this one, to be judged at 16 by LOOKING, and is DECLINED ON THE PIXELS:
  // rasterised at 16 device px its front figure smears into its own shoulders
  // while the two behind stay rings, so it reads as noise under two circles.
  // `user--multiple` keeps a whole ring and a shoulder arc in front and a legible
  // partial behind, at 16 and at 32. `events--alt` was tried unasked and is worse
  // than either. Both candidates are 32-unit drawings shown at 16 -- Carbon draws
  // no multi-person glyph among its 68 sixteens, which is its own judgement about
  // this same risk, and the reason the ask was for two and not one.
  'user--multiple',
  // A PERSON: `user`, one figure, where `user--avatar` would mean the account
  // that is signed in.
  'user',
  // the guide banner's mark, the one glyph that component draws itself
  'idea',
  // the notifications panel's settings button
  'settings',
  // the floating coachmark's drag handle
  'draggable',
  'task--user', 'shuttle',
  // The scheduler's Trip prep button: a clipboard with a tick.
  'task--complete',
  // A vehicle type's drawing, where the scheduler has none of its own yet.
  'van', 'tram',
  'BPMN-link--fill', 'time--filled', 'asleep--filled', 'subtract--filled',
  // A driver resting, on their tile in the scheduler's rail.
  'asleep',
  // Pixels' pause, its Material twin.
  'pause--outline--filled',
  // A driver off duty during their trip, on their tile in the scheduler's
  // rail: the bare bars, since a disc beside the tile's hours ring reads as a
  // second ring; on duty, the bare triangle, for the same reason.
  'pause--filled', 'play--filled--alt',
  // A partner, a company that covers a bus with its own coach and driver, at
  // the foot of its tile in the scheduler's bus column.
  'collaborate',
  // A BUS'S FUEL in the scheduler's bus column, at Carbon's 16px.
  'gas-station',
  // A BUS'S ENGINE in the same column, at 16px, a drawing for each state at
  // its fuel line's end: the dial moving, pause--filled's bars idling, the
  // power mark with the engine off and the crossed-out antenna while the bus
  // is not heard from.
  'meter', 'power', 'connection-signal--off',
  // THE UPDATES BUTTON on a scheduler trip bar, leading the row that opens
  // them, in the family of the crew's marks under it.
  'chat',
  // A GAME CONTROLLER, the Controllers button in the foot of the Library.
  'game--console',
  // A LOW BATTERY, on a game controller's seat in the Library's foot.
  'battery--low',
  // THE ACCOUNT PANEL'S THEME AND LOG OUT rows; Profile is `user`.
  'brightness-contrast', 'logout',
];

/* CARBON COLOURS ONE PATH OF AN ICON, AND A SYMBOL'S PATHS ARE OUT OF REACH.
   A warning's "!" is a path of its own, drawn with no fill, and Carbon
   blackens it where the icon is a warning: `path:first-of-type { fill: #000 }`,
   `path[opacity="0"]`, `path[fill]`. No selector outside a symbol reaches
   inside it, but a custom property set on the <use> is inherited there. So
   each path Carbon's rules can single out reads its fill from one:

     --rux-icon-path-1, --rux-icon-path-2   the first and second path
     --rux-icon-inner                        the path Carbon marks inner-path

   and tools/lib/transform.mjs writes the rules that set them. Unset, an inner
   path has no fill, as Carbon draws it, and any other path takes the fill it
   inherits. `opacity: 1` answers the `opacity="0"` some inner paths carry,
   which Carbon's rules lift together with the fill.

   Carbon's family only: the order of the paths is Carbon's, and a rule that
   means "the mark inside" would blacken the whole of another family's glyph. */
const hooked = body => {
  let n = 0;
  return body.replace(/<path\b([^>]*?)(\/?)>/g, (tag, attrs, close) => {
    n++;
    const nth = n <= 2 ? `--rux-icon-path-${n}` : null;
    const inner = /data-icon-path="inner-path"/.test(attrs);
    if (!inner && !nth) return tag;
    // Keep explicit transparent details transparent when no component overrides them.
    const originalFill = attrs.match(/\bfill="([^"]+)"/)?.[1];
    const fill = !inner ? `var(${nth}${originalFill ? `,${originalFill}` : ''})`
      : nth ? `var(${nth},var(--rux-icon-inner,none))` : 'var(--rux-icon-inner,none)';
    return `<path${attrs} style="fill:${fill}${inner ? ';opacity:1' : ''}"${close}>`;
  });
};

const symbols = [], missing = [], from = {};
for (const name of ICONS) {
  const size = SIZES.find(s => existsSync(s ? `${SRC}/${s}/${name}.svg` : `${SRC}/${name}.svg`));
  if (size === undefined) { missing.push(name); continue; }
  const raw = readFileSync(size ? `${SRC}/${size}/${name}.svg` : `${SRC}/${name}.svg`, 'utf8');
  const viewBox = (raw.match(/viewBox="([^"]+)"/) ?? [, '0 0 32 32'])[1];
  const body = raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  symbols.push(`<symbol id="i-${name}" viewBox="${viewBox}">${hooked(body)}</symbol>`);
  from[size || 'root'] = (from[size || 'root'] ?? 0) + 1;
}

if (missing.length) console.log(`  NOT FOUND in @carbon/icons: ${missing.join(', ')}`);

/* A symbol from a file, with its wrapper rewritten: the sprite writes the
   viewBox and the id, and a page sizes the symbol itself. */
const symbolFrom = (raw, id, fallbackBox) => {
  const viewBox = (raw.match(/viewBox="([^"]+)"/) ?? [, fallbackBox])[1];
  const body = raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  return `<symbol id="${id}" viewBox="${viewBox}">${body}</symbol>`;
};

/* Material, from the sheet, AND THE SOLID TWIN OF EVERY OUTLINE ONE. Material
   ships both and a surface chooses: a trip bar draws its marks at 12px, where
   an outline loses its strokes and a solid keeps its silhouette, while a
   toolbar at 20px reads either. Carrying both means a surface can change its
   mind without the build changing, and costs a page nothing -- a page carries
   only the symbols it names.

   A row naming a file the package does not have is named rather than skipped,
   because a silent gap is a mark that draws nothing. */
const matMissing = [];
let matCount = 0;
for (const [carbon, row] of Object.entries(SHEET)) {
  if (!row.material) continue;
  const at = `${MATERIAL_SRC(row.style)}/${row.material}.svg`;
  if (!existsSync(at)) { matMissing.push(`${carbon} -> ${row.material}`); continue; }
  symbols.push(symbolFrom(readFileSync(at, 'utf8'), `${PREFIX.material}${row.material}`, '0 -960 960 960'));
  matCount++;
  /* Its solid twin, unless the sheet already carries that twin as a row of its
     own -- `info` and `info-fill` are both rows, being Carbon's outline and
     filled pair, and emitting one from the other would write the id twice. */
  if (row.material.endsWith('-fill')) continue;
  if (Object.values(SHEET).some(r => r.material === `${row.material}-fill`)) continue;
  const solid = `${MATERIAL_SRC(row.style)}/${row.material}-fill.svg`;
  if (!existsSync(solid)) continue;
  symbols.push(symbolFrom(readFileSync(solid, 'utf8'), `${PREFIX.material}${row.material}-fill`, '0 -960 960 960'));
  matCount++;
}
if (matMissing.length) console.log(`  NOT FOUND in @material-symbols: ${matMissing.join(', ')}`);

/* A DRAWING'S COLOUR IS THE BADGE'S COLOUR. A design tool can only save a
   colour, so each solid fill on a shape in a drawing, as an attribute or in
   its style, is rewritten to --rux-icon-badge, falling back to the ink, and
   an export drops in unchanged whatever colour it was drawn in; a shape with
   no fill already takes the ink, and `none` or a var() is left as it is. The
   first filled shape is the icon's body, and a later shape filled in another
   colour is drawn on it as the shape inside a solid icon, as Carbon marks its
   inner path: it takes --rux-icon-inner, the dark ink inside a filled status
   icon, and with none set it is not drawn, so the shape is cut out. */
const KEPT = /^(none|transparent|currentColor|var\(.*\))$/i;
const SHAPE = /<(path|rect|circle|ellipse|polygon|polyline)\b([^>]*?)(\/?)>/g;
const fillOf = attrs => {
  const style = attrs.match(/\bstyle="([^"]*)"/)?.[1] ?? '';
  const fill = style.match(/(?:^|;)\s*fill:\s*([^;]+)/)?.[1]?.trim() ?? attrs.match(/\bfill="([^"]*)"/)?.[1];
  return fill && !KEPT.test(fill) ? fill.toLowerCase() : null;
};
const inked = raw => {
  let body = null;
  return raw.replace(SHAPE, (tag, el, attrs, close) => {
    const fill = fillOf(attrs);
    if (!fill) return tag;
    body ??= fill;
    const style = attrs.match(/\bstyle="([^"]*)"/)?.[1] ?? '';
    const rest = style.split(';').map(d => d.trim()).filter(d => d && !/^fill(-opacity)?\s*:/.test(d));
    const kept = attrs.replace(/\s*\b(fill|style)="[^"]*"/g, '');
    const ink = fill === body ? 'fill:var(--rux-icon-badge,currentColor)' : 'fill:var(--rux-icon-inner,none)';
    return `<${el}${kept} style="${[ink, ...rest].join(';')}"${close}>`;
  });
};

// And whatever has been drawn here. The sheet says which idea each one is of,
// so a name with no row is a drawing nothing can place.
const ruxOrphans = [];
let ruxCount = 0;
for (const f of (existsSync(RUX_SRC) ? readdirSync(RUX_SRC) : []).filter(f => f.endsWith('.svg')).sort()) {
  const name = f.replace(/\.svg$/, '');
  if (!Object.values(SHEET).some(r => r.rux === name)) { ruxOrphans.push(name); continue; }
  symbols.push(symbolFrom(inked(readFileSync(`${RUX_SRC}/${f}`, 'utf8')), `${PREFIX.rux}${name}`, '0 0 32 32'));
  ruxCount++;
}
if (ruxOrphans.length) {
  console.log(`  NOT ON THE SHEET, so not in the sprite: ${ruxOrphans.join(', ')}` +
    ` — give each a row in tools/lib/icon-map.mjs`);
}
const sprite = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">
<!-- Generated by tools/build-icons.mjs. Do not edit by hand.
     i- path data: Carbon Design System, Copyright IBM Corp. 2015, 2026.
     m- path data: Material Symbols, Copyright Google LLC.
     Both licensed under the Apache License, Version 2.0. r- is drawn here.
     The sprite wrapper and the symbol naming are Design. See NOTICE. -->
${symbols.join('\n')}
</svg>
`;
writeFileSync('assets/icons.svg', sprite);
console.log(`  assets/icons.svg — ${symbols.length} icons, ${(sprite.length / 1024).toFixed(1)} KB` +
  ` (${symbols.length - matCount - ruxCount} Carbon, ${matCount} Material, ${ruxCount} drawn here)`);

// THE TEMPLATES CARRY THEIR OWN COPY, because a template is copied rather than
// assembled and cannot reference the file: WebKit has never supported a
// cross-document <use>, and file:// blocks the fetch everywhere. Both fail
// silently, with a fully styled page and no icons on it. Refreshing the copies
// here is what keeps `npm run icons` the only command anyone has to remember.
const BEGIN = /<!-- SPRITE:BEGIN[\s\S]*?-->\n/;
const END = '<!-- SPRITE:END -->';
// ROOT PAGES TOO, and they are the case this loop used to miss. It read
// templates/ and nothing else, so a consumer page at the root -- exactly the
// artefact Phase 6 exists to make possible -- carried a sprite frozen at the day
// someone spliced it by hand. dashboard.html shipped that way and §4.6's fifth
// exit attempt had to splice its own. `spritePages()` finds them by their
// markers, which keeps the GENERATED pages out: kitchen-sink.html has no
// block, because build-sink inlines the sprite as it assembles and must stay
// the only writer.
/* A TEMPLATE KEEPS THE WHOLE SPRITE and a page carries what it names. A
   template is a starting point to copy, so the next icon someone adds to their
   copy should already be there; a page that ships has no use for 78 symbols
   when it draws five. See tools/lib/icon-scan.mjs. */
let refreshed = 0;
const targets = [
  ...(existsSync('templates') ? readdirSync('templates') : [])
    .filter(f => f.endsWith('.html')).sort().map(f => `templates/${f}`),
  ...spritePages().map(p => p.path),
];
for (const path of targets) {
  const html = readFileSync(path, 'utf8');
  const open_ = html.match(BEGIN);
  const close = html.indexOf(END);
  if (!open_ || close === -1) continue;          // a template with no block wants none
  const head = html.slice(0, open_.index + open_[0].length);
  const mine = path.startsWith('templates/') ? sprite.trim()
    : subset(sprite.trim(), symbolsFor(path, '.'));
  const next = head + mine + '\n' + html.slice(close);
  if (next !== html) { writeFileSync(path, next); refreshed++; }
}
console.log(`  pages refreshed: ${refreshed} of ${targets.length}`);
console.log(`  sourced from: ${Object.entries(from).map(([k, v]) => `${k}px:${v}`).join('  ')}`);
