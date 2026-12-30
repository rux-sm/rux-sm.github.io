// Runs bar.js and road-bar.js against components-data.js's invented samples,
// trip-tips.js and trip-sheet.js against the tips drawn from them,
// and bus-head.js against invented Samsara readings,
// the ones components.html draws, and checks each sample's bar carries the
// classes, marks and words its state should: the colours, stripes, times,
// update ages and crew of the trip bar, the alerts it counts, and each light
// and warning of a bus out on its trip. The rule files they read are loaded
// beside them, in components.html's order, into a stand-in page that builds
// elements and finds them by the selectors the two files use.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

/* The samples are drawn from an ordinary noon in McAllen, 27 October 2026,
   the clock running on from there, so none of their times falls in the hour
   the clocks go back, which reads twice; that hour is checked on its own. */
const RealDate = Date;
const NOON = RealDate.parse('2026-10-27T12:00:00-05:00'), STARTED = RealDate.now();
globalThis.Date = class extends RealDate {
  constructor(...args) { super(...(args.length ? args : [RealDate.now() - STARTED + NOON])); }
  static now() { return RealDate.now() - STARTED + NOON; }
};

/* ── A stand-in page ──────────────────────────────────────────────────────
   Elements with classes, attributes, a dataset kept in those attributes,
   style properties, children and text, found by class and attribute
   selectors joined by spaces and `>`, `:scope` being the element asked. */
const kebab = s => s.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);
class Node {
  constructor() { this.childNodes = []; this.parentNode = null; }
  get children() { return this.childNodes.filter(n => n instanceof Element); }
  get childElementCount() { return this.children.length; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get parentElement() { return this.parentNode instanceof Element ? this.parentNode : null; }
  get textContent() { return this.childNodes.map(n => n.textContent).join(''); }
  set textContent(v) { this.replaceChildren(); if (v != null && v !== '') this.appendChild(new Text(String(v))); }
  adopt(n) {
    if (typeof n === 'string') return [new Text(n)];
    if (n instanceof Fragment) { const kids = [...n.childNodes]; n.childNodes = []; return kids; }
    n.parentNode?.removeChild(n);
    return [n];
  }
  insertAt(i, ...nodes) {
    const kids = nodes.flatMap(n => this.adopt(n));
    for (const k of kids) k.parentNode = this;
    this.childNodes.splice(i, 0, ...kids);
  }
  appendChild(n) { this.insertAt(this.childNodes.length, n); return n; }
  append(...nodes) { this.insertAt(this.childNodes.length, ...nodes); }
  prepend(...nodes) { this.insertAt(0, ...nodes); }
  insertBefore(n, ref) { const i = ref ? this.childNodes.indexOf(ref) : -1; this.insertAt(i < 0 ? this.childNodes.length : i, n); return n; }
  removeChild(n) { this.childNodes = this.childNodes.filter(c => c !== n); n.parentNode = null; return n; }
  replaceChildren(...nodes) { for (const c of this.childNodes) c.parentNode = null; this.childNodes = []; this.append(...nodes); }
  remove() { this.parentNode?.removeChild(this); }
  after(...nodes) { const p = this.parentNode; if (p) p.insertAt(p.childNodes.indexOf(this) + 1, ...nodes); }
  replaceWith(n) { const p = this.parentNode; if (!p) return; const i = p.childNodes.indexOf(this); p.removeChild(this); p.insertAt(i, n); }
  *walk() { for (const c of this.children) { yield c; yield* c.walk(); } }
  querySelectorAll(sel) { const lists = sel.split(',').map(parse); return [...this.walk()].filter(e => lists.some(steps => matches(e, steps, this))); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
}
class Text extends Node { constructor(t) { super(); this.text = t; } get textContent() { return this.text; } }
class Fragment extends Node {}
class Element extends Node {
  constructor(tag) {
    super();
    this.tagName = tag.toUpperCase();
    this.attributes = new Map();
    this.classList = {
      add: (...c) => this.setClasses([...this.classes(), ...c]),
      remove: (...c) => this.setClasses(this.classes().filter(x => !c.includes(x))),
      contains: c => this.classes().includes(c),
      toggle: (c, on = !this.classList.contains(c)) => { (on ? this.classList.add : this.classList.remove)(c); return on; },
    };
    const props = new Map();
    this.style = new Proxy({
      setProperty: (k, v) => props.set(k, String(v)), removeProperty: k => props.delete(k),
      getPropertyValue: k => props.get(k) ?? '',
    }, {
      get: (t, k) => (k in t ? t[k] : props.get(kebab(String(k))) ?? ''),
      set: (t, k, v) => { props.set(kebab(String(k)), v); return true; },
    });
    this.dataset = new Proxy({}, {
      get: (_, k) => this.attributes.get(`data-${kebab(String(k))}`),
      set: (_, k, v) => { this.attributes.set(`data-${kebab(String(k))}`, String(v)); return true; },
      deleteProperty: (_, k) => { this.attributes.delete(`data-${kebab(String(k))}`); return true; },
      has: (_, k) => this.attributes.has(`data-${kebab(String(k))}`),
    });
  }
  classes() { return (this.attributes.get('class') ?? '').split(/\s+/).filter(Boolean); }
  setClasses(list) { this.attributes.set('class', [...new Set(list)].join(' ')); }
  get className() { return this.attributes.get('class') ?? ''; }
  set className(v) { this.attributes.set('class', String(v)); }
  get title() { return this.attributes.get('title') ?? ''; }
  set title(v) { this.attributes.set('title', String(v)); }
  set tabIndex(v) { this.attributes.set('tabindex', String(v)); }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.get(k) ?? null; }
  hasAttribute(k) { return this.attributes.has(k); }
  removeAttribute(k) { this.attributes.delete(k); }
  toggleAttribute(k, on = !this.attributes.has(k)) { if (on) this.attributes.set(k, ''); else this.attributes.delete(k); return on; }
  closest(sel) {
    const lists = sel.split(',').map(parse);
    for (let e = this; e; e = e.parentElement) if (lists.some(steps => matches(e, steps, null))) return e;
    return null;
  }
}
// A selector as steps, each a compound and the combinator before it.
const parse = sel => {
  const steps = [];
  let comb = ' ';
  for (const tok of sel.trim().split(/\s*(>)\s*|\s+/).filter(Boolean)) {
    if (tok === '>') { comb = '>'; continue; }
    steps.push({ comb, scope: tok === ':scope', tag: tok.match(/^[a-z]+/)?.[0].toUpperCase(), classes: [...tok.matchAll(/\.([\w-]+)/g)].map(m => m[1]),
      attrs: [...tok.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].map(m => [m[1], m[2]]) });
    comb = ' ';
  }
  return steps;
};
const fits = (e, s, scope) => (s.scope ? e === scope
  : (!s.tag || e.tagName === s.tag) && s.classes.every(c => e.classList.contains(c)) && s.attrs.every(([k, v]) => e.hasAttribute(k) && (v == null || e.getAttribute(k) === v)));
function matches(e, steps, scope, i = steps.length - 1) {
  if (!e || !fits(e, steps[i], scope)) return false;
  if (i === 0) return steps[0].scope || true;
  if (steps[i].comb === '>') return matches(e.parentElement ?? (e.parentNode === scope ? scope : null), steps, scope, i - 1);
  for (let p = e.parentElement ?? (e.parentNode === scope ? scope : null); p; p = p.parentElement) if (matches(p, steps, scope, i - 1)) return true;
  return false;
}
const document = {
  createElement: tag => new Element(tag),
  createElementNS: (_, tag) => new Element(tag),
  createDocumentFragment: () => new Fragment(),
};

/* ── The page's scripts ─────────────────────────────────────────────────── */
const window = {};
const context = { window, document, Intl, Date, Math, Number, String, Map, Set, Array, Object, JSON, Promise, WeakMap, RegExp,
  setTimeout: () => 0, console };
for (const file of ['requirements.js', 'trip-shape.js', 'leg-facts.js', 'phone.js', 'billing.js', 'follow-up.js', 'past-midnight.js', 'week.js', 'road.js', 'live-trip.js',
  'share/driver-words.js', 'driver-job.js', 'clashes.js', 'close-out.js', 'bar.js', 'road-bar.js', 'bus-head.js', 'driver-head.js', 'trip-tips.js', 'trip-sheet.js',
  'components-data.js']) {
  runInNewContext(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), context, { filename: file });
}
const { SchedulerBar: Bar, SchedulerRoadBar: RoadBar, SchedulerBusHead: BusHead, SchedulerDriverHead: DriverHead, SchedulerLiveTrip: Live, SchedulerWeek: Week } = window;
const data = window.SchedulerComponentsData.build();

// Each sample's bars drawn as components.js draws them.
const factsByBar = new WeakMap();
// `later` draws each as the second of two buses on its leg.
function drawn(sectionId, name, later = false) {
  const sample = data.sections.find(s => s.id === sectionId)?.samples.find(s => s.name === name);
  if (!sample) throw new Error(`no sample ${sectionId} / ${name}`);
  return sample.rows.flatMap(r => r.bars).map(spec => {
    const assigns = spec.trip.trip_assignments.filter(a => (a.leg || 'outbound') === spec.leg);
    const assign = 'assign' in spec ? spec.assign : assigns[spec.slot] ?? null;
    const found = Week.legByKey(spec.trip, Week.legsOf(spec.trip).find(l => l.leg === spec.leg)?.key, assign?.route_id ?? null);
    const leg = later ? { ...found, count: 2 } : found;
    const b = { trip: spec.trip, leg, slot: spec.slot, nth: later ? 2 : (spec.slot ?? 0) + 1, lane: 0, assign,
      place: { start: spec.start, span: spec.span, fromPrev: !!spec.fromPrev, toNext: !!spec.toNext } };
    const { bar, facts } = Bar.draw(b, { ...data, saving: () => !!spec.state?.saving, nearby: spec.nearby });
    factsByBar.set(bar, facts);
    if (spec.live) {
      const { bus, look, before, drivers = [] } = spec.live;
      const driverOf = id => drivers.find(d => d.driver_id === id) ?? null;
      const said = Live.saidOf;
      const seen = spec.live.seen ?? true;
      if (before) RoadBar.draw(bar, before, { next: look.next, said: said({ ...look, bus: before }), at: look.now, seen });
      RoadBar.draw(bar, bus, { next: look.next, said: said(look), at: look.now, day: look.day, driverOf, seen });
    }
    return bar;
  });
}
const has = (bar, sel) => !!bar.querySelector(sel);
const text = (bar, sel) => bar.querySelector(sel)?.textContent ?? null;
// A seat's state as a word, from the symbol its icon draws.
const STATE_CODES = { '#i-radio-button': 'ASGN', '#i-pending--filled': 'SENT', '#i-checkmark--filled': 'ACPT', '#i-misuse': 'DECL', '#i-checkmark--outline': 'COMP',
  '#r-duty--driving': 'D', '#r-duty--on': 'ON', '#r-duty--yard': 'YM', '#r-duty--sleeper': 'SB', '#r-duty--off': 'OFF', '#r-duty--personal': 'PC', '#r-duty--none': '?' };
const codeOf = p => p ? STATE_CODES[[...p.walk()].find(n => n.tagName === 'USE')?.getAttribute('href')] ?? null : null;
const badgeOf = p => p?.querySelector('svg')?.dataset.badge ?? null;
// The alert a bar's Updates mark wears, its colour and its words.
const mark = bar => {
  const m = bar.querySelector('.scheduler-bar__chat');
  const said = m?.getAttribute('aria-label') ?? '';
  if (!['error', 'warning'].includes(m?.dataset.tone) || !said.startsWith('Alerts: ')) return null;
  return `${m.dataset.tone === 'error' ? 'red' : 'amber'} ${said.slice(8).split('. Updates: ')[0]}`;
};
const hue = bar => bar.classes().find(c => /^scheduler-bar--(blue|red|green|amber)$/.test(c))?.slice(15);

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

console.log('\n  The trip bar');
expect('each colour paints its hue, with no alert', drawn('trip-bar', 'Colours').map(b => [hue(b), mark(b)]),
  [['blue', null], ['red', null], ['amber', null], ['green', null], ['blue', null]]);
expect('only a trip that is back is marked back, which app.css draws outlined in place of its hue',
  drawn('trip-bar', 'Colours').map(b => b.classList.contains('scheduler-bar--back')),
  [false, false, false, false, true]);
const [holder] = drawn('trip-bar', 'A placeholder');
expect('a placeholder: no times, the named driver, no empty seat, no alert',
  [text(holder, '.scheduler-bar__dest > .scheduler-bar__at'), [...holder.querySelectorAll('.scheduler-crew__name')].map(n => n.textContent), mark(holder)],
  [null, ['Ben'], null]);
expect('a bar\'s track is empty before the trip leaves, filled as its time goes, and full once it is back, the next day\'s return counted',
  [['2026-10-29T07:00'], ['2026-10-29T09:52:30'], ['2026-10-29T13:00'], ['2026-10-30T01:00']].map(([at]) => Bar.tripDone({ from: '2026-10-29', to: '2026-10-29', depart: '07:45:00', back: '12:00:00', backDays: 0 }, Date.parse(at)))
    .concat(Bar.tripDone({ from: '2026-10-29', to: '2026-10-29', depart: '22:00:00', back: '02:00:00', backDays: 1 }, Date.parse('2026-10-30T00:00')))
    // Out the evening before its day, the bar's −1, and back past midnight after it.
    .concat(Bar.tripDone({ from: '2026-10-30', to: '2026-10-30', depart: '23:00:00', departDays: 1, back: '01:00:00', backDays: 1 }, Date.parse('2026-10-30T12:00'))),
  [0, 50, 100, 100, 50, 50]);
const kindOf = b => { const k = b.querySelector('.scheduler-bar__dest > .scheduler-bar__tags > .scheduler-bar__kind'); return k ? [k.querySelector('use')?.getAttribute('href') ?? null, k.getAttribute('aria-label')] : null; };
expect('one way wears its arrow in a tag right after the destination\'s name, none on the drivers row', drawn('trip-bar', 'One way').map(b => b.querySelector('.scheduler-bar__drivers .scheduler-bar__tags') ? 'on the drivers row' : [kindOf(b), b.querySelector('.scheduler-bar__dest').children[1]?.classList.contains('scheduler-bar__tags')]), [[['#i-arrow--right', 'One way'], true]]);
expect('a split\'s drop-off points down and its pickup up, its arrows saying which leg without a number; a round trip of one leg wears none',
  [...drawn('trip-bar', 'Drop-off and pickup'), ...drawn('trip-bar', 'Colours').slice(0, 1)].map(b => [kindOf(b), text(b, '.scheduler-bar__tag-word')]),
  [[['#i-download', 'Drop-off'], null], [['#i-upload', 'Pickup'], null], [null, null]]);
expect('three buses: no bar says which of them it is, and the third asks for a vehicle',
  drawn('trip-bar', 'More than one vehicle').map(b => [has(b, '.scheduler-bar__tags'), text(b, '.scheduler-bar__crew .scheduler-crew__name')]),
  [[false, 'Marco'], [false, 'Lena'], [false, 'Assign vehicle']]);
expect('three routes: each bar\'s route name leads the customer\'s, and who booked after them, the destination stands alone',
  drawn('trip-bar', 'More than one route').map(b => [text(b, '.scheduler-bar__dest > :first-child'), [...b.querySelector('.scheduler-bar__client .scheduler-bar__run').childNodes].map(n => n.textContent)]),
  [['San Antonio', ['Riverbend HS', 'Riverbend School District', 'Dana Flores']], ['San Antonio', ['Oakmont HS', 'Riverbend School District', 'Dana Flores']], ['San Antonio', ['Westlake HS', 'Riverbend School District', 'Dana Flores']]]);
expect('every one of them carries Updates\' mark at the destination row\'s end, and no bar has an update row',
  drawn('trip-bar', 'More than one vehicle').map(b => [has(b, '.scheduler-bar__dest > .scheduler-bar__end > .scheduler-bar__chat--tag'), has(b, '.scheduler-bar__update')]),
  [[true, false], [true, false], [true, false]]);
// The samples are dated from today, so the weekdays are whichever they fall on.
expect('a leg crossing the week\'s edge shows both its times and names both days on its tooltip, with no +1',
  drawn('trip-bar', 'Either side of the week').map(b => [[...b.querySelectorAll('.scheduler-bar__at .scheduler-bar__when')].map(w => w.textContent),
    /^Out [A-Z][a-z]{2} \d{1,2}:\d\d[ap], back [A-Z][a-z]{2} \d{1,2}:\d\d[ap]$/.test(b.querySelector('.scheduler-bar__at')?.title ?? ''), has(b, '.scheduler-bar__next-day')]),
  [[['7:30a', '6:00p'], true, false], [['7:30a', '6:00p'], true, false]]);
expect('either side of the week', drawn('trip-bar', 'Either side of the week').map(b => [b.classList.contains('scheduler-bar--from-prev'), b.classList.contains('scheduler-bar--to-next')]),
  [[true, false], [false, true]]);
const [back] = drawn('trip-bar', 'Back at the yard');
expect('a trip back stays put and raises no alert, though its record lacks miles and pay', [back.classList.contains('scheduler-bar--back'), mark(back)],
  [true, null]);
expect('a trip back keeps only the alert it had before it ran, nothing paid and no PO, its Updates mark solid yellow, and wears Paid, Invoiced or nothing last at the same row\'s end',
  drawn('trip-bar', 'Back at the yard').map(b => {
    const chat = b.querySelector('.scheduler-bar__dest > .scheduler-bar__end > .scheduler-bar__chat');
    const billed = b.querySelector('.scheduler-bar__end > .scheduler-bar__billed:last-child');
    return [chat.dataset.tone ?? null, chat.getAttribute('aria-label').split('. Updates: ')[0].replace(/^Updates: .*/, '') || null,
      [...chat.walk()].find(n => n.tagName === 'USE')?.getAttribute('href') ?? null, billed?.dataset.billed ?? null, billed ? text(billed, '.rux--tag__label') : null];
  }),
  [['warning', 'Close-out: PO or payment missing', '#r-chat--warning', null, null],
    [null, null, '#r-chat--plain', 'paid', 'Paid'],
    [null, null, '#r-chat--plain', 'invoiced', 'Invoiced'],
    [null, null, '#r-chat--plain', null, null]]);
expect('a trip back keeps Updates and its drivers wear no mark, their state the outline check',
  drawn('trip-bar', 'Back at the yard').map(b => [has(b, '.scheduler-bar__dest .scheduler-bar__chat--tag'), has(b, '.scheduler-bar__complete'), [...b.querySelectorAll('.scheduler-crew__mark use')].map(u => u.getAttribute('href')).join(),
    [...b.querySelectorAll('.scheduler-crew__state')].every(p => codeOf(p) === 'COMP') && has(b, '.scheduler-crew__state')]),
  Array.from({ length: 4 }, () => [true, false, '', true]));
// The times a bar shows: "No times" alone stands for both parts of a leg with neither.
const saidTimes = at => (at.dataset.empty != null ? at.querySelector(':scope > .scheduler-bar__none') : at).textContent;
expect('the times lead the third row, over the drivers, the rows in the order destination, customer, times, drivers', drawn('trip-bar', 'Times').map(b => { const first = b.children[2].children[0]; return [b.children.map(c => c.classes().find(x => /__(dest|times|client|drivers)$/.test(x))).filter(Boolean).join(), first?.classList.contains('scheduler-bar__at') ? saidTimes(first) : null]; }),
  ['7:30a \u2013 6:00p', '2:10p \u2013 12:30a+1', '7:30a \u2013 No return time', 'No departure time \u2013 6:00p', 'No times', 'No times', '7:00a \u2013 11:30a'].map(t => ['scheduler-bar__dest,scheduler-bar__client,scheduler-bar__times,scheduler-bar__drivers', t.replace(' \u2013 ', '\u00a0\u2013\u00a0')]));
expect('a time not set is marked to ask for once the leg leaves within a week, and not a month off, and a time set never',
  drawn('trip-bar', 'Times').map(b => b.querySelector('.scheduler-bar__at').dataset.due != null), [false, false, true, true, true, false, false]);
expect('two seats show and the rest of the head\'s are a count after them, so two names read whole',
  ['Co-driver and relief', 'Empty seats'].flatMap(n => drawn('crew', n)).map(b => [b.querySelectorAll('.scheduler-bar__crew > .scheduler-crew').length, text(b, '.scheduler-bar__crew > .scheduler-bar__more')]),
  [[4, '+1'], [3, null], [2, null]]);
// Each crew on the drivers line in order, its day or `head`, and each seat in it after the swap arrows or not.
const lineOf = b => [...b.querySelectorAll('.scheduler-bar__drivers > .scheduler-bar__crew')].map(box => [box.dataset.day ?? 'head',
  box.children.flatMap((c, i) => (c.classList.contains('scheduler-crew') ? [(box.children[i - 1]?.classList.contains('scheduler-bar__join--swap') ? '⇄ ' : '') + c.dataset.seat] : [])),
  text(box, ':scope > .scheduler-bar__more')]);
expect('a relief stands on the day they get off or on, after the swap arrows, and a one-day bar counts them in its head',
  ['Co-driver and relief', 'A crew that does not fit'].flatMap(n => drawn('crew', n)).map(lineOf),
  [[['head', ['relief-start', '⇄ driver', 'co-driver'], '+1'], ['1', ['⇄ relief-end'], null]],
    [['head', ['driver', 'co-driver', 'relief-end'], '+1']]]);
{
  // The Empty seats sample's bus with an empty relief at start too, on a two-day bar.
  const spec = data.sections.find(s => s.id === 'crew').samples.find(s => s.name === 'Empty seats').rows[0].bars[0];
  const trip = JSON.parse(JSON.stringify(spec.trip));
  const assign = trip.trip_assignments[0];
  trip.trip_stops.find(st => st.relief_swaps?.length).relief_swaps.push({ relief: 9, swap: 'off', vehicle: assign.id });
  const leg = Week.legByKey(trip, Week.legsOf(trip)[0].key, assign.route_id ?? null);
  const ends = b => [...b.querySelectorAll('.scheduler-bar__crew--day')].map(x => x.classList.contains('scheduler-bar__crew--end'));
  const empty = Bar.draw({ trip, leg, slot: 0, nth: 1, lane: 0, assign, place: { start: 0, span: 2 } }, data).bar;
  const moved = drawn('crew', 'Co-driver and relief')[0];
  Bar.standCrew(moved, 1);
  expect('a relief at start stands first in the head filled or empty, joined to the driver by the swap arrows, and a relief at end on their own day ends on the bar\'s end, one at start on theirs starting on its start',
    [[lineOf(empty), ends(empty)], [lineOf(moved), ends(moved)]],
    [[[['head', ['relief-start', '⇄ driver', 'co-driver'], '+1'], ['1', ['⇄ relief-end'], null]], [true]],
      [[['0', ['⇄ relief-start'], null], ['head', ['driver', 'co-driver', 'relief-end'], '+1']], [false]]]);
}
expect('with the head on a relief\'s day, today while the bus is out, they stand in it in the order they drive, and one whose day it is not stays on theirs',
  drawn('crew', 'Co-driver and relief').map(b => { Bar.standCrew(b, 1); return lineOf(b); }),
  [[['0', ['⇄ relief-start'], null], ['head', ['driver', 'co-driver', 'relief-end'], '+1']]]);
expect('a leg with no vehicle asks for one with a button', drawn('trip-bar', 'Needs a vehicle').map(b => text(b, '.scheduler-bar__crew > [data-assign-vehicle] > .scheduler-crew__name')), ['Assign vehicle']);

console.log('\n  The crew');
// The href of the symbol a mark draws: its svg's one <use>.
const useOf = m => m ? [...m.walk()].find(n => n.tagName === 'USE')?.getAttribute('href') ?? null : null;
const icon = c => useOf(c.querySelector('.scheduler-crew__mark'));
const pillOf = c => codeOf(c.querySelector(':scope > .scheduler-crew__state'));
expect('each answer is its own circle after the name, a ring, dots, a check or an X, and no glyph before it',
  drawn('crew', 'Each status').map(b => { const c = b.querySelector('.scheduler-crew'); return [icon(c), c.querySelector('.scheduler-crew__mark svg')?.dataset.badge ?? null, c.classList.contains('scheduler-crew--declined'), pillOf(c)]; }),
  [[null, null, false, 'ASGN'], [null, null, false, 'SENT'],
    [null, null, false, 'ACPT'], [null, null, false, 'ACPT'], [null, null, true, 'DECL']]);
expect('an answer\'s circle is in its status colour, a ring in the name\'s ink until the driver is asked, its full word its tooltip and its name',
  drawn('crew', 'Each status').map(b => b.querySelector('.scheduler-crew__state'))
    .map(p => [badgeOf(p), p.title, p.getAttribute('aria-label')]),
  [['outline', 'Not sent', 'Not sent'], ['yellow', 'Pending response', 'Pending response'],
    ['green', 'Confirmed', 'Confirmed'], ['green', 'Confirmed', 'Confirmed'],
    ['red', 'Declined', 'Declined']]);
expect('a driver with something in their way wears the red alert in their answer\'s place and what it is after the name, their answer in the tooltip and the crew tip, and nobody beside them does',
  drawn('crew', 'Something in a driver\'s way').map(b => [...b.querySelectorAll('.scheduler-crew')].map(c => {
    const state = c.querySelector('.scheduler-crew__state');
    return [useOf(state), badgeOf(state), text(c, '.scheduler-crew__name'), text(c, '.scheduler-crew__why'), state.title, c.dataset.said];
  })),
  [[['#i-error--filled', 'red', 'MarcoTime off', 'Time off', 'Time off · Confirmed', 'Driver · Time off · Confirmed']],
    [['#i-error--filled', 'red', 'MarcoDouble-booked', 'Double-booked', 'On trip Galveston, TX · Pending response', 'Driver · On trip Galveston, TX · Pending response']],
    [['#i-error--filled', 'red', 'MarcoTime off', 'Time off', 'Time off · Confirmed', 'Driver · Time off · Confirmed'],
      ['#i-checkmark--filled', 'green', 'Alejandra', null, 'Confirmed', 'Co-driver · Confirmed']]]);
const inTheWay = [{ driverId: 'd1', what: 'Time off', short: 'Time off' }];
expect('once the bus has left a seat no longer says what is in its driver\'s way',
  ['out', 'back'].map(stage => (c => [text(c, '.scheduler-crew__why'), pillOf(c)])(Bar.crewEl({ role: 'driver', label: 'Driver', driverId: 'd1', who: { name: 'Alex' }, status: window.SchedulerLegFacts.DRIVER_STATUSES[3] }, stage, inTheWay))),
  [[null, null], [null, 'COMP']]);
const [relief] = drawn('crew', 'Co-driver and relief');
const SEAT_PARTS = ['scheduler-crew__role', 'scheduler-crew__mark', 'scheduler-crew__name'];
const roleOf = c => c.querySelector('.scheduler-crew__role')?.textContent ?? null;
const reliefOf = c => c.classList.contains('scheduler-crew--relief');
const NAMED_ONLY = ['scheduler-crew__name'];
const WITH_STATE = ['scheduler-crew__name', 'scheduler-crew__state'];
expect('every seat is its name and answer\'s circle with no label, in the order they drive, a relief at start first, a relief marked as one',
  [...relief.querySelectorAll('.scheduler-crew')].map(c => [c.dataset.seat, roleOf(c), reliefOf(c), pillOf(c), c.children.map(e => e.classes()[0])]),
  [['relief-start', null, true, 'ACPT', WITH_STATE], ['driver', null, false, 'ACPT', WITH_STATE], ['co-driver', null, false, 'SENT', WITH_STATE], ['relief-end', null, true, 'ASGN', WITH_STATE]]);
expect('the first two seats are joined by the swap arrows where one is a relief, and by & for a co-driver',
  ['Co-driver and relief', 'Empty seats'].flatMap(n => drawn('crew', n)).map(b => {
    const join = b.querySelector('.scheduler-bar__crew > .scheduler-bar__join');
    return join ? [join.classList.contains('scheduler-bar__join--swap'), join.getAttribute('aria-label') ?? join.textContent] : null;
  }),
  [[true, 'Hands over with'], [false, '&'], [false, '&']]);
expect('once the vehicle has left, every seat is its name alone, one who had declined too',
  [...drawn('crew', 'Under way')[0].querySelectorAll('.scheduler-crew')].map(c => [c.dataset.seat, roleOf(c), icon(c)]),
  [['driver', null, null], ['co-driver', null, null], ['relief-end', null, null]]);
expect('a vehicle has left from its departure in the office\'s time',
  [Bar.hasLeft({ from: '2026-10-27', to: '2026-10-27', depart: '07:30' }), Bar.hasLeft({ from: '2026-10-27', to: '2026-10-27', depart: '13:00' })], [true, false]);

expect('staffing warning includes day fourteen, excludes day fifteen and ended legs',
  [0, 14, 15, -1].map(days => {
    const now = new Date(2026, 9, 27, 12);
    const day = new Date(2026, 9, 27 + days);
    const date = `${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`;
    return Bar.staffingDue({from:date,to:date}, now);
  }), [true,true,false,false]);
const emptyDriver = {needed:true,role:'driver',label:'Driver'};
expect('an empty seat is a bare plus and Assign driver, both placeholders, due or not: the alert\'s dot says how urgent',
  (c => [icon(c), c.querySelector('.scheduler-crew__mark svg').dataset.badge ?? null, c.querySelectorAll('.scheduler-placeholder').length])(Bar.crewEl(emptyDriver,null)),
  ['#i-add','outline',2]);
const declinedDriver = {role:'driver',label:'Driver',who:{name:'Alex'},status:window.SchedulerLegFacts.DRIVER_STATUSES.find(s=>s.value==='declined')};
expect('a finished seat is the check in outline, in the name\'s ink', [codeOf(Bar.doneMark()), badgeOf(Bar.doneMark()), Bar.doneMark().title], ['COMP', 'outline', 'Complete']);
expect('a decline is a red X until the vehicle leaves, then as any driver none while it is out and the outline check once back',
  [null, 'out', 'back'].map(stage => (c => [icon(c), pillOf(c)])(Bar.crewEl(declinedDriver,stage))), [[null, 'DECL'], [null, null], [null, 'COMP']]);

expect('a seat and the "+1" are read and never pressed, on every kind of bar, each seat saying which it is',
  [...['Co-driver and relief', 'Empty seats', 'Under way'].flatMap(n => drawn('crew', n)), ...drawn('trip-bar', 'Back at the yard')]
    .map(b => [b.querySelectorAll('button.scheduler-crew, button.scheduler-bar__more').length, [...b.querySelectorAll('.scheduler-crew')].every(c => c.dataset.seat)]),
  Array.from({ length: 8 }, () => [0, true]));
expect('a filled seat\'s answer is named for a screen reader, and an empty one reads by its words',
  [...relief.querySelectorAll('.scheduler-crew')].map(c => c.querySelector('.scheduler-crew__state').getAttribute('aria-label'))
    .concat([...drawn('crew', 'Empty seats')[0].querySelectorAll('.scheduler-crew__name.scheduler-placeholder')].map(n => n.textContent)),
  ['Confirmed', 'Confirmed', 'Pending response', 'Not sent', 'Assign driver', 'Assign relief']);

console.log('\n  Alerts');
const alerts = ['A hotel to book', 'No one to call on the day', 'More passengers than seats', 'A driver said no', 'A driver to tell',
  'Hours of service', 'The wrong type of vehicle', 'A vehicle short of a need', 'Both', 'Nothing paid'];
expect('every alert, paperwork too, puts its mark on the Updates bubble in the worst one\'s colour', alerts.map(n => mark(drawn('alerts', n)[0])), [
  'amber Hotel booking pending', 'amber Trip contact missing', 'amber More passengers than seats: 52 passengers and 49 seats',
  'amber Rosa declined', 'amber Tell Ben: New pickup: Lakeview High School (was Riverside Middle School)', 'amber HOS form pending', 'red Coach needed', 'red Sleeper needed',
  'red Sleeper needed · Trip contact missing', 'amber PO, deposit or payment pending']);
expect('a later vehicle of a leg wears only its own alerts: a misfit or a driver, not the trip\'s',
  alerts.map(n => mark(drawn('alerts', n, true)[0])), [
  null, null, null, 'amber Rosa declined', 'amber Tell Ben: New pickup: Lakeview High School (was Riverside Middle School)', null, 'red Coach needed', 'red Sleeper needed', 'red Sleeper needed', null]);
expect('each empty seat inside fourteen days is an alert the badge counts',
  mark(drawn('crew', 'Empty seats')[0]), 'red Co-driver missing · Relief end missing');
/* The road's answer, data.js's roadOf: an empty relief at start whose
   handover stop the bus has passed asks for nobody, and a crew short on
   hours is a warning the alert counts, saying when they can leave. */
{
  const spec = data.sections.find(s => s.id === 'crew').samples.find(s => s.name === 'Empty seats').rows[0].bars[0];
  const trip = JSON.parse(JSON.stringify(spec.trip));
  const assign = trip.trip_assignments[0];
  assign.active_roles = [...assign.active_roles, 'relief-start'];
  const swap = trip.trip_stops.find(st => st.relief_swaps?.length);
  swap.relief_swaps.push({ relief: 9, swap: 'off', vehicle: assign.id });
  const leg = Week.legByKey(trip, Week.legsOf(trip)[0].key, assign.route_id ?? null);
  const draw = roadOf => Bar.draw({ trip, leg, slot: 0, nth: 1, lane: 0, assign, place: { start: 0, span: 1 } }, { ...data, roadOf }).facts;
  expect('an empty relief at start whose handover stop the bus has passed asks for nobody, and a crew short on hours is a warning the alert counts',
    [draw(() => null).emptySeats, Bar.alertsOf(trip, draw(() => ({ passed: [String(swap.id)], hours: 'Can leave 3:11p' }))).filter(a => ['driver', 'hours'].includes(a.spot)).map(a => [a.row, a.spot, a.words])],
    [['Co-driver missing', 'Relief start missing', 'Relief end missing'],
      [['scheduler-card__error', 'driver', 'Co-driver missing'], ['scheduler-card__error', 'driver', 'Relief end missing'],
        ['scheduler-card__warn', 'hours', 'Short on hours: Can leave 3:11p']]]);
}
expect('an empty seat further off is a warning',
  Bar.alertsOf({}, { openSeats: ['Driver missing'] }).filter(a => a.spot === 'seat-open').map(a => [a.row, a.words]), [['scheduler-card__asks', 'Driver missing']]);
expect('the alert is the Updates mark at the destination row\'s end, the bubble solid with its own mark in its own colour', alerts.filter(n => mark(drawn('alerts', n)[0])).map(n => {
    const chat = drawn('alerts', n)[0].querySelector('.scheduler-bar__dest > .scheduler-bar__end:last-child > .scheduler-bar__chat');
    return [!!chat, [...chat.walk()].find(x => x.tagName === 'USE')?.getAttribute('href'), badgeOf(chat)];
  }), alerts.map(n => mark(drawn('alerts', n)[0])).filter(Boolean).map(m => (m.startsWith('red') ? [true, '#r-chat--error', 'red'] : [true, '#r-chat--warning', 'yellow'])));
expect('a partner wears a driver\'s answer after its name: yellow dots until it confirms, the green check once it has and while the trip runs, the outline check once it is back',
  [[false, null], [true, null], [true, 'out'], [true, 'back']].map(([ok, stage]) => {
    const seat = Bar.partnerEl({ partner_id: 'p1', partner_confirmed: ok }, { name: 'Valley Coach' }, stage);
    const m = seat.querySelector('.scheduler-crew__state');
    return [!!seat.querySelector('.scheduler-crew__mark'), useOf(m), m.querySelector('svg').dataset.badge ?? null];
  }),
  [[false, '#i-pending--filled', 'yellow'], [false, '#i-checkmark--filled', 'green'], [false, '#i-checkmark--filled', 'green'], [false, '#i-checkmark--outline', 'outline']]);
expect('the Components page draws a partner confirmed, waited on and back, a bus the customer drives and a cancelled trip, each icon in its place',
  [...["A partner's answer and its trip back", 'Customer drives', 'Cancelled'].flatMap(n => drawn('trip-bar', n)).map(b => b.querySelector('.scheduler-crew'))
    .map(c => c.dataset.partnerId ? useOf(c.querySelector('.scheduler-crew__state')) : icon(c)),
    useOf(drawn('trip-bar', 'Cancelled')[0].querySelector('.scheduler-bar__cancelled'))],
  [['#i-checkmark--filled', '#i-pending--filled', '#i-checkmark--outline', '#i-car', '#i-error--outline'], '#i-misuse--outline'].flat());
expect('a driver\'s and a partner\'s icon is their status, named for a screen reader, and opens no tip: a bar\'s tip opens from its Updates mark alone',
  [drawn('crew', 'Empty seats').flatMap(b => [...b.querySelectorAll('.scheduler-crew__mark')]).every(m => m.tagName === 'SPAN' && m.dataset.cardOpener == null),
    (() => { const m = drawn('crew', 'Each status')[1].querySelector('.scheduler-crew > .scheduler-crew__state'); return [m.getAttribute('role'), !!m.getAttribute('aria-label')]; })(),
    drawn('trip-bar', 'Update ages').flatMap(b => [...b.querySelectorAll('[data-card-opener]')]).every(o => o.classList.contains('scheduler-bar__chat'))],
  [true, ['img', true], true]);
expect('every bar\'s Updates mark is the button at the destination row\'s end, including a settled trip, its age with no clock',
  drawn('trip-bar', 'Update ages').map(b => {
    const chat = b.querySelector('.scheduler-bar__dest > .scheduler-bar__end > .scheduler-bar__chat');
    return [chat.tagName, chat.hasAttribute('data-card-opener'), chat.getAttribute('aria-expanded'), chat.querySelectorAll('use').length];
  }),
  Array.from({ length: 4 }, () => ['BUTTON', true, 'false', 1]));
expect('empty updates remain a visible Updates entry point: the glyph alone',
  [holder.querySelector('.scheduler-bar__chat').tagName, has(holder, '.scheduler-bar__chat .scheduler-bar__tag-word')], ['BUTTON', false]);
expect('neither Updates\' pill nor a crew member carries a hover label',
  drawn('trip-bar', 'Update ages').map(b => [
    [...b.querySelectorAll('.scheduler-crew')].map(c => c.title === '').every(Boolean),
    !b.querySelector('.scheduler-bar__chat').title]),
  Array.from({ length: 4 }, () => [true, true]));
expect('a mark with an alert says its alerts first and then its updates, and its expansion state',
  alerts.filter(n => mark(drawn('alerts', n)[0])).map(n => {
    const badge = drawn('alerts', n)[0].querySelector('.scheduler-bar__chat');
    const said = badge.getAttribute('aria-label');
    return [badge.tagName, said.startsWith('Alerts:') && said.includes('. Updates: '), badge.getAttribute('aria-expanded')];
  }), alerts.map(() => ['BUTTON', true, 'false']));
// Four months off, with an update written today: the follow-up does not ask, and the money still does.
const far = new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10);
const unpaidTrip = (more = {}) => ({ id: 'np', confirmed: true, quoted_price: 4885, contract_status: 'Signed', start_date: far, end_date: far,
  trip_updates: [{ id: 'nu', created_at: new Date().toISOString(), kind: 'update', body: 'Quote signed' }],
  trip_contacts: [{ position: 1, name: 'Coach Ortiz', leg_id: null }], itinerary_not_needed: true, trip_assignments: [], trip_stops: [], ...more });
const money = t => Bar.alertsOf(t, {}).filter(a => a.unpaid).map(a => a.words);
expect('a confirmed trip with nothing paid is a need on its card however far off it leaves, until a PO, deposit or payment is in',
  [money(unpaidTrip()), money(unpaidTrip({ deposit_amount: 500, trip_payments: [{ amount: 500, date: far }] })),
    money(unpaidTrip({ po_received: true, po_amount: 4885 })), money(unpaidTrip({ confirmed: false })), money(unpaidTrip({ quoted_price: 0 }))],
  [['PO, deposit or payment pending'], [], [], [], []]);
const counted = t => Bar.alertsOf(t, {}).map(a => a.words);
expect('a partial PO is an alert however far off it leaves, until a PO or payment covers the rest',
  [counted(unpaidTrip({ po_received: true, trip_pos: [{ amount: 3910 }] })),
    counted(unpaidTrip({ po_received: true, trip_pos: [{ amount: 3910 }], trip_payments: [{ amount: 975, date: far }] })),
    counted(unpaidTrip({ po_received: true, po_amount: 4885 }))],
  [['Uncovered balance due'], [], []]);
// Four months off, with no trip contact and no itinerary.
const bare = (more = {}) => unpaidTrip({ trip_contacts: [], itinerary_not_needed: false, po_received: true, po_amount: 4885, ...more });
const missing = t => Bar.alertsOf(t, {}).map(a => a.words).filter(w => /contact|tinerary/.test(w));
const soonDay = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
const order = t => Bar.alertsOf(t, { misfits: ['Coach needed'], hours: 'Can leave 3:11p' }).map(a => a.spot ?? 'misfit');
const soonBare = () => bare({ start_date: soonDay, po_received: false, po_amount: null });
expect('a trip\'s alerts run a mistake, what can make it go wrong, then paperwork, a missing contact and itinerary ahead of the rest of it within the office\'s days',
  [order(soonBare()), (Bar.setMissingDays({ days: 3 }), order(soonBare()))],
  [['misfit', 'hours', 'itinerary', 'contact', 'po'], ['misfit', 'hours', 'po', 'itinerary', 'contact']]);
Bar.setMissingDays(null);
expect('a trip\'s missing contact and itinerary are alerts however far off it leaves, confirmed or not, until marked not needed',
  [missing(bare()).length, missing(bare({ confirmed: false })).length, missing(bare({ contact_not_needed: true, itinerary_not_needed: true }))],
  [2, 2, []]);
expect('same section toggles closed, another switches, and closed cards open',
  [Bar.opensSection(true, 'updates', 'updates'), Bar.opensSection(true, 'route:', 'updates'), Bar.opensSection(false, 'updates', 'updates')],
  [false, true, true]);
expect('trip groups do not swallow their child button semantics',
  [holder.getAttribute('role'), holder.getAttribute('aria-current')], ['group', 'false']);
const sampleTrip = n => data.sections.find(s => s.id === 'alerts').samples.find(s => s.name === n).rows[0].bars[0].trip;
expect('the alert is on the one mark, its tone the worst alert\'s, named for the exact list the card heads Alerts, with no hover label',
  alerts.map(n => {
    const badge = drawn('alerts', n)[0].querySelector('.scheduler-bar__chat');
    return [badge.querySelectorAll('svg').length, badge.dataset.tone ?? '', badge.getAttribute('aria-label').split('. Updates: ')[0].replace(/^Updates: .*/, ''), badge.title];
  }), alerts.map(n => {
    const facts = factsByBar.get(drawn('alerts', n)[0]);
    const list = Bar.alertsOf(sampleTrip(n), facts);
    return [1, list.some(a => a.row === 'scheduler-card__error') ? 'error' : 'warning', `Alerts: ${list.map(a => a.words).join(' · ')}`, ''];
  }));

expect('a bar being saved says so', drawn('handled', 'Saving').map(b => b.classList.contains('scheduler-bar--saving')), [true]);

console.log('\n  The trip\'s tips');
/* Each tips sample drawn as components.js draws it: its bar by bar.js, then
   what a press on it opens by trip-tips.js or trip-sheet.js, handed the
   sample in place of the board. `more` stands in for what the board would
   say of the seat around it. */
const { SchedulerTripTips: Tips, SchedulerTripSheet: Sheet } = window;
const roadLooks = new WeakMap();
const tipSample = name => data.sections.find(s => s.id === 'tips').samples.find(s => s.name === name);
function tipBoard(sample, more = {}) {
  return {
    driversById: data.driversById, busesById: data.busesById, statuses: data.statuses,
    facts: b => factsByBar.get(b) ?? null,
    road: b => {
      const look = roadLooks.get(b);
      return look ? { bus: look.bus, next: look.next, said: Live.saidOf(look) } : null;
    },
    seat: (b, role) => {
      const trip = sample.rows[0].bars[0].trip;
      const assign = trip.trip_assignments.find(a => String(a.id) === b.dataset.assignmentId);
      return assign ? { trip, assign, role, range: Week.legByKey(trip, Week.legKeyOfVehicle(trip, assign)) } : null;
    },
    standing: () => [], near: () => null, photo: () => Promise.resolve(''), staff: () => null,
    editor: () => ({ opened: false, editing: null, quick: null, ...sample.tip.editor }),
    map: {}, section: sample.tip.section ?? '',
    action: id => ({ id, label: id, short: id, icon: '#r-route', blocked: () => null }),
    ...more,
  };
}
function tipDrawn(name, more) {
  const sample = tipSample(name);
  const [b] = drawn('tips', name);
  const spec = sample.rows[0].bars[0];
  if (spec.live) roadLooks.set(b, spec.live.look);
  const board = tipBoard(sample, more);
  const { kind } = sample.tip;
  if (kind === 'sheet') {
    const box = new Element('div');
    box.append(...Sheet.draw(spec.trip, b, board));
    return box;
  }
  return Tips[kind](spec.trip, b, board);
}
const tipHead = tip => [tip.querySelector('.scheduler-tip__name')?.childNodes[0]?.textContent, tip.querySelector('.scheduler-tip__count')?.textContent ?? null];
const tipRows = tip => [...tip.querySelectorAll('.scheduler-tip__row')].map(r => [r.classes().find(c => /^scheduler-tip__(lamp--\w+|answer|call|clocks|map|next|links|update|add|box|more|none|post|close)$/.test(c))?.slice(15) ?? 'row', r.textContent]);

const [alertsBar] = drawn('tips', 'Alerts');
const alertsTip = tipDrawn('Alerts');
const alertKind = r => r.classes().find(c => /^scheduler-tip__lamp--\w+$/.test(c))?.slice(15);
const alertsTipList = Bar.alertsOf(tipSample('Alerts').rows[0].bars[0].trip, factsByBar.get(alertsBar));
expect('Alerts heads every alert with their count, each a lamp in its tone, its words a Carbon link that goes where it is put right',
  [tipHead(alertsTip), alertsTip.classList.contains('scheduler-tip--card'), alertsTip.querySelectorAll('.scheduler-tip__alert').map(alertKind),
    alertsTip.querySelectorAll('.scheduler-tip__alert').every(r => r.querySelector('a.rux--link[data-go]')?.textContent === r.textContent)
      && !alertsTip.querySelector('[role="button"]')],
  [['Alerts', String(alertsTipList.length)], true, alertsTipList.map(a => (a.row === 'scheduler-card__error' ? 'lamp--error' : 'lamp--warning')), true]);
const headsOf = t => [...t.querySelectorAll('.scheduler-tip__head .scheduler-tip__name')].map(n => [n.childNodes[0].textContent, n.querySelector('.scheduler-tip__count')?.textContent ?? null]);
expect('a trip with nothing to put right opens straight on its updates, with no Alerts group',
  [headsOf(tipDrawn('No updates')), tipDrawn('No updates').querySelectorAll('.scheduler-tip__alert').length], [[['Updates', null]], 0]);
const paperTrip = data.sections.find(s => s.id === 'alerts').samples.find(s => s.name === 'A hotel to book').rows[0].bars[0].trip;
const [paperBar] = drawn('alerts', 'A hotel to book');
const paperTip = Tips.card(paperTrip, paperBar, tipBoard({ tip: {} }));
expect('paperwork alone heads Alerts too, and the tip goes on to Updates',
  [headsOf(paperTip).map(([n]) => n), tipHead(paperTip)], [['Alerts', 'Updates'], ['Alerts', '1']]);
expect('a mistake and paperwork stand under the one Alerts heading, ahead of Updates', headsOf(alertsTip).map(([n]) => n), ['Alerts', 'Updates']);
const updatesTip = tipDrawn('Updates');
const footOf = tip => { const f = tip.children.at(-1); return [f.classList.contains('rux--toggletip-actions'), f.children.map(c => [c.tagName, c.textContent, c.dataset.cardAction ?? c.dataset.editAct])]; };
expect('Updates heads with its count, each update its words over who wrote it and how long ago with a pencil at its end, and Carbon\'s footer with Add update',
  [tipHead(updatesTip), updatesTip.querySelectorAll('.scheduler-tip__update').map(u => [text(u, '.scheduler-tip__words'), text(u, '.scheduler-tip__by')]),
    updatesTip.querySelectorAll('.scheduler-tip__update > .scheduler-tip__pencil button.rux--btn--icon-only[data-update-open]').length,
    text(updatesTip, '.scheduler-tip__pencil .rux--tooltip-content'), footOf(updatesTip), updatesTip.querySelector('.rux--user-avatar, .scheduler-tip__row')],
  [['Updates', '3'], [['Gate 4 at the stadium, not the main doors', 'Dana · 2h'], ['Coach Ortiz has the rooming list', 'Luis · 1d · edited'],
    ['Quote sent for two coaches', 'Dana · 6d']], 3, 'Edit update', [true, [['BUTTON', 'Add update', 'update']]], null]);
expect('a trip with no updates says so, over Add update', [tipHead(tipDrawn('No updates')), text(tipDrawn('No updates'), '.scheduler-tip__none'), footOf(tipDrawn('No updates'))],
  [['Updates', null], 'No updates yet.', [true, [['BUTTON', 'Add update', 'update']]]]);
expect('more than five: Show all is a link at the footer\'s start, Add update at its end',
  footOf(tipDrawn('More than five')), [true, [['A', 'Show all 7', 'show-all'], ['BUTTON', 'Add update', 'update']]]);
const everyUpdate = tipDrawn('More than five', { editor: () => ({ opened: true, editing: null, quick: null }) });
expect('more than five: the newest five and Show all with the count, and every one once opened, with Show less',
  [tipDrawn('More than five').querySelectorAll('.scheduler-tip__update').length, text(tipDrawn('More than five'), '.scheduler-tip__more'),
    everyUpdate.querySelectorAll('.scheduler-tip__update').length, text(everyUpdate, '.scheduler-tip__more')],
  [5, 'Show all 7', 7, 'Show less']);
const adding = [tipDrawn('Writing an update'), tipDrawn('Writing an update')];
/* The same tip with the newest update open to change or delete, as the
   board's editor holds it after its pencil or its Delete. */
const newest = tipSample('Writing an update').rows[0].bars[0].trip.trip_updates[0].id;
const editing = mode => tipDrawn('Writing an update', { editor: () => ({ opened: false, editing: { id: newest, mode, draft: null }, quick: null }) });
expect('adding: one box in Add\'s place across redraws, keeping what is typed, with Cancel and a primary Save',
  adding.map(c => [c.querySelectorAll('[data-quick] input').map(n => n.value), c.querySelector('.scheduler-tip__add'), c.querySelectorAll('[data-card-action]').map(b => b.dataset.cardAction),
    c.querySelector('[data-card-action="save"]').classList.contains('rux--btn--primary')]),
  Array(2).fill([['Driver to call Coach Ortiz at 7'], null, ['cancel', 'save'], true]));
const changing = editing('edit');
expect('changing: the update open in its place as its words in a box, with Delete, Cancel and Save, Save off until the words change',
  [changing.querySelectorAll('[data-editing]').length, changing.querySelector('[data-editing] textarea')?.value,
    changing.querySelectorAll('[data-editing] [data-edit-act]').map(b => [b.dataset.editAct, !!b.disabled])],
  [1, 'Gate 4 at the stadium, not the main doors', [['ask-delete', false], ['cancel', false], ['save', true]]]);
expect('deleting asks first', [text(editing('delete'), '.scheduler-tip__ask'), editing('delete').querySelectorAll('[data-editing] [data-edit-act]').map(b => b.dataset.editAct)],
  ['Delete this update?', ['cancel', 'delete']]);
const after = tipDrawn('Close-out');
expect('close-out: its heading and count, the post-trip entry, back at the yard against the plan, the money and where it is from, then a link for what close-out asks',
  [tipHead(after), /^Back at the yard .*, 40 min late$/.test(after.querySelector('.scheduler-tip__post .scheduler-tip__words')?.textContent ?? ''), text(after, '.scheduler-tip__by'),
    after.querySelectorAll('.scheduler-tip__close a.rux--link').map(a => [a.dataset.go, a.textContent])],
  [['Close-out', '2'], true, 'After the trip · Samsara and Billing', [['billing', 'Invoice missing'], ['billing', 'Balance due']]]);
expect('a trip back\'s tip leads with Close-out and goes on to its Updates and Add update, with no Alerts',
  [headsOf(after).map(([n]) => n), after.querySelectorAll('.scheduler-tip__lamp').length, !!after.querySelector('.rux--toggletip-actions [data-card-action="update"]')],
  [['Close-out', 'Updates'], 0, true]);

const routeTip = tipDrawn('The route');
const routeNames = tip => tip.querySelectorAll('.scheduler-route__point').map(p => p.getAttribute('aria-label'));
const routeDays = tip => tip.querySelectorAll('.scheduler-route__day').map(d => /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}$/.test(d.textContent));
expect('the route: its head, a heading for each of its two days, a point for the yard out, the pickup\'s spot late in red with its minutes, and the yard back',
  [text(routeTip, '.scheduler-tip__name'), routeDays(routeTip), routeNames(routeTip), text(routeTip, '.scheduler-route__actual--late .scheduler-route__late'),
    routeTip.querySelectorAll('.scheduler-route__point').map(p => p.querySelectorAll('.scheduler-route__word').map(w => w.childNodes[0]?.textContent))],
  ['Route', [true, true], ['Yard out', 'Spot · Lakeview High School', 'Yard back'], '+4 minutes late', [['Yard out'], ['Spot'], ['Yard back']]]);
expect('the route on the road: what happened under each planned time, the pickup\'s time by Samsara\'s path judged late, and the next stop\'s estimate after a tilde',
  tipDrawn('The route on the road').querySelectorAll('.scheduler-route__actual').map(a => [a.textContent.replace(/[\d:]+[ap]/, 'T'), a.classes().filter(c => c.includes('--')).map(c => c.split('--')[1])]),
  [['--:--', ['none']], ['T+64 minutes late', ['late']], ['~T', ['expected']]]);
const fullRoute = tip => tip.querySelectorAll(':scope > .rux--toggletip-actions > a.rux--link').map(a => [a.textContent, a.dataset.go]);
const longTip = tipDrawn('A long route');
expect('a long route shows five points from the yard out, a stop the band stays at with when it departs, and Full route with the count of stops, a link to the editor\'s Route tab',
  [routeNames(longTip), longTip.querySelectorAll('.scheduler-route__point').map(p => p.querySelectorAll('.scheduler-route__word').length), fullRoute(longTip)],
  [['Yard out', 'Spot · Lakeview High School', 'Arrives · Riverside Middle School', 'Arrives · Harbor Elementary', 'Arrives · Oak Park Diner'],
    [1, 1, 1, 1, 2], [['Full route · 7 stops', 'route']]]);
expect('a stop\'s departure is its own time, on the same day, after the word Departs',
  [...longTip.querySelectorAll('.scheduler-route__point')].at(-1).querySelectorAll('.scheduler-route__word').map(w => w.textContent), ['Arrives', 'Departs']);
const longSample = tipSample('A long route');
const [longBar] = drawn('tips', 'A long route');
expect('a long route on the road shows the five points from the last stop reached; a short route, or the trip screen\'s, every point with no Full route',
  [routeNames(tipDrawn('A long route on the road')), fullRoute(tipDrawn('The route')), routeNames(tipDrawn('The route')).length,
    routeNames(Tips.route(longSample.rows[0].bars[0].trip, longBar, tipBoard(longSample), Infinity)).length],
  [['Arrives · Oak Park Diner', 'Arrives · Mission Plaza', 'Arrives · Lakeview Arena', 'Arrives · Bayfront Hotel', 'Yard back'], [], 3, 9]);
const liveCard = tipDrawn("The trip's screen on the road").querySelector('.scheduler-card--live');
expect('the live card, on a phone\'s trip screen: the map of the leg, where the vehicle is and its links, the stops to come with the next in green, each driver\'s clocks and the engine lamp',
  [liveCard.classList.contains('scheduler-card--live'), !!liveCard.querySelector('.scheduler-card__live-map .scheduler-card__live-map-box'),
    text(liveCard, '.scheduler-card__live-place'), liveCard.querySelectorAll('.scheduler-card__live-link').map(a => a.textContent),
    liveCard.querySelectorAll('.scheduler-card__road-stop').map(s => [text(s, '.scheduler-card__road-name'), s.classList.contains('scheduler-card__road-stop--next')]),
    liveCard.querySelectorAll('.scheduler-card__live-clock').length, text(liveCard, '.scheduler-card__road-lamp .scheduler-card__road-name')],
  [true, true, 'I-37 N near Three Rivers', ['Google Maps', 'Live map'], [['Alamodome', true], ['Yard', false]], 3, 'Engine warning lamp on']);
const screen = tipDrawn("The trip's screen");
const partsOf = el => el.querySelectorAll('.scheduler-sheet__part').map(p => [text(p, '.scheduler-sheet__part-title'),
  p.querySelector('[data-screen-edit]')?.dataset.screenEdit ?? null]);
expect('the trip\'s screen: Back, its number and its ⋮ across its top, then where it goes, its band, its four large buttons, and its parts, Crew first, Route, People and Money each with an Edit at its tab, and Updates titled by its card',
  [screen.querySelectorAll('.scheduler-sheet__bar [data-screen]').map(b => b.dataset.screen), text(screen, '.scheduler-sheet__title'),
    text(screen, '.scheduler-sheet__dest'), has(screen, '.scheduler-sheet__band'),
    screen.querySelectorAll('.scheduler-sheet__acts .scheduler-bar-shortcut__label').map(l => l.textContent), partsOf(screen)],
  [['back', 'menu'], 'Trip', 'San Antonio, TX', true, ['Call', 'Text', 'itinerary', 'Track'],
    [['Crew', null], ['Now', null], ['Route', 'route'], ['People', 'details'], ['Money', 'billing'], ['Files', null], [null, null]]]);
expect('its Crew is the vehicle and driver, each a press that opens its list, People the customer, pickup and contacts, Money the price, and Files says when there are none',
  [screen.querySelectorAll('.scheduler-sheet__part').map(p => p.querySelectorAll('.scheduler-sheet__facts > dt').map(d => d.textContent)).filter(n => n.length),
    screen.querySelectorAll('.scheduler-sheet__facts [data-shortcut]').map(b => b.dataset.shortcut), text(screen, '.scheduler-sheet__none')],
  [[['Vehicle', 'Driver'], ['Customer', 'Pickup', 'Contacts'], ['Price']], ['move', 'driver'], 'No files']);
expect('Track waits for the vehicle to be out, and on the road it opens the Live map on it',
  [screen.querySelectorAll('.scheduler-sheet__acts > *').map(a => a.getAttribute('aria-disabled')).at(-1),
    /^live\.html\?show=/.test(tipDrawn("The trip's screen on the road").querySelectorAll('.scheduler-sheet__acts > a').at(-1)?.href ?? '')],
  ['true', true]);
expect('its Updates hold the card\'s, with one box kept across redraws, the draft preserved, and its alerts are under Now',
  [screen.querySelectorAll('.scheduler-sheet__part').at(-1).querySelectorAll('.scheduler-card__update').length,
    [0, 1].map(() => tipDrawn("The trip's screen", { editor: () => ({ opened: false, editing: null, quick: 'Draft still being written' }) })
      .querySelectorAll('[data-quick] input').map(n => n.value))],
  [2, [['Draft still being written'], ['Draft still being written']]]);
expect('on the road Now says so, and the live card is under it',
  [text(tipDrawn("The trip's screen on the road"), '.scheduler-sheet__now'),
    tipDrawn("The trip's screen on the road").querySelectorAll('.scheduler-sheet__part').find(p => p.querySelector('.scheduler-sheet__now'))?.children.map(c => c.classes().find(x => /^scheduler-(sheet__now|sheet__part-head|card--live)$/.test(x)))],
  ['On the road · on time', ['scheduler-sheet__part-head', 'scheduler-sheet__now', 'scheduler-card--live']]);

console.log('\n  Out on the road');
const lit = n => drawn('road', n)[0];
expect('a bar out is drawn as any bar is: its own times, rows, alert and colour, with no live times, light, alarm or today\'s column',
  ['At the wheel', 'Two drivers', 'Wrong vehicle'].map(n => [
    lit(n).children.map(c => c.classes().find(x => /__(dest|times|client|update|drivers)$/.test(x))).filter(Boolean),
    has(lit(n), '.scheduler-bar__times > .scheduler-bar__at'), has(lit(n), '.scheduler-road__times, .scheduler-road__who, .scheduler-road__say'),
    lit(n).hasAttribute('data-light'), lit(n).hasAttribute('data-alarm'), lit(n).style.getPropertyValue('--scheduler-today')]),
  ['At the wheel', 'Two drivers', 'Wrong vehicle'].map(() => [['scheduler-bar__dest', 'scheduler-bar__client', 'scheduler-bar__times', 'scheduler-bar__drivers'], true, false, false, false, '']));
const progress = b => b.querySelector(':scope > .scheduler-bar__dest > .scheduler-bar__progress');
expect('a trip out is green and wears no tag, says In progress to a screen reader alone after its destination, with no line of stops, and loses both once the vehicle is not out',
  (() => {
    const bar = lit('Two drivers'), p = progress(bar);
    const was = [bar.dataset.progress ?? null, bar.classList.contains('scheduler-bar--green'), p?.textContent ?? null, p?.classList.contains('rux--visually-hidden') ?? null, [...bar.querySelectorAll('.rux--tag')].some(t => t.textContent.includes('In progress')), has(bar, '.scheduler-road')];
    RoadBar.draw(bar, null);
    return [was, bar.dataset.progress ?? null, !!progress(bar)];
  })(), [['0', true, 'In progress', true, false, false], null, false]);
expect('a trip late to the spot says how late after its times, and nothing once it is not out',
  (() => {
    const bar = lit('Two drivers');
    RoadBar.draw(bar, { drivers: [] }, { stops: [{ type: 'pickup' }, { type: 'return' }], next: { stops: [{ type: 'pickup' }, { type: 'return' }], where: { reached: -1 }, late: 12, stop: { type: 'pickup' } }, seen: true });
    const late = [bar.dataset.progress, text(bar, ':scope > .scheduler-bar__times > .scheduler-bar__late')];
    RoadBar.draw(bar, null);
    return [late, has(bar, '.scheduler-bar__late')];
  })(), [['12', '12m late'], false]);
expect('a trip in progress is green while its tag shows, and its own colour again once it goes',
  (() => {
    const bar = lit('At the wheel'), hue = () => ['blue', 'red', 'green', 'amber'].filter(h => bar.classList.contains(`scheduler-bar--${h}`));
    const was = [hue(), !!progress(bar)];
    RoadBar.draw(bar, null);
    return [was, hue(), bar.dataset.hueHeld ?? null];
  })(), [[['green'], true], ['blue'], null]);
expect('a bus watched on its leg but still at the yard keeps its colour and says Not out once its yard-out is past by more than ten minutes',
  (() => {
    const bar = lit('Two drivers');
    RoadBar.draw(bar, null);
    bar.dataset.roadFrom = String(Date.now() - 2 * 3600e3 - 25 * 60e3);
    RoadBar.draw(bar, { drivers: [] }, { stops: [], seen: false });
    const said = [bar.classList.contains('scheduler-bar--green'), text(bar, ':scope > .scheduler-bar__times > .scheduler-bar__late'), bar.dataset.notOut];
    RoadBar.draw(bar, { drivers: [] }, { stops: [], seen: false, departed: Date.now() - 3600e3 });
    return [said, has(bar, '.scheduler-bar__late')];
  })(), [[false, 'Not out 25m', '25'], false]);
expect('a trip seen out shows the yard-out it left at and No return time where it has no return, and its own times again once it is not',
  (() => {
    const bar = lit('Two drivers');
    RoadBar.draw(bar, null);
    delete bar.dataset.back;
    RoadBar.draw(bar, { drivers: [] }, { stops: [], seen: true, departed: Date.now() - 60e3 });
    const live = [...bar.querySelectorAll('.scheduler-bar__at > [data-live]')].map(n => n.classList.contains('scheduler-bar__unset') ? n.textContent : 'when');
    RoadBar.draw(bar, null);
    return [live, bar.querySelectorAll('.scheduler-bar__at > [data-live]').length, bar.querySelectorAll('.scheduler-bar__at > [hidden]').length];
  })(), [['when', 'No return time'], 0, 0]);
expect('a bus that may be back is asked about in place of the return not set, out or not, and not where one is planned',
  (() => {
    const bar = lit('Two drivers');
    RoadBar.draw(bar, null);
    const asked = () => { const b = bar.querySelector('.scheduler-bar__at > [data-back-ask]'); return b && [b.tagName.toLowerCase(), b.textContent, bar.querySelectorAll('.scheduler-bar__at > [data-live]').length]; };
    const planned = bar.dataset.back;
    RoadBar.draw(bar, null, { asks: 'Is 897 back?' });
    const got = [!!planned, asked()];
    delete bar.dataset.back;
    RoadBar.draw(bar, null, { asks: 'Is 898 back?' });
    got.push(asked());
    RoadBar.draw(bar, null);
    return [...got, asked()];
  })(), [true, null, ['button', 'Is 898 back?', 1], null]);
const badge = b => b.querySelector(':scope > .scheduler-bar__dest > .scheduler-bar__end > .scheduler-bar__chat')?.getAttribute('aria-label') ?? '';
expect('a live warning is no part of the bar\'s alert', badge(lit('Wrong vehicle')).includes('Wrong'), false);
const pills = b => [...b.querySelectorAll('.scheduler-bar__drivers .scheduler-crew')].map(c => codeOf(c.querySelector('.scheduler-crew__state')));
expect('a trip in progress wears no vehicle icon and no duty buttons: each driver its name and after it what Samsara has them doing',
  ['At the wheel', 'Two drivers'].map(n => {
    const drivers = lit(n).querySelector(':scope > .scheduler-bar__drivers');
    return [has(lit(n), '.scheduler-road'), drivers.hasAttribute('data-card-opener'), has(drivers, '.scheduler-crew__duty'), [...drivers.querySelectorAll('.scheduler-crew')].every(c => icon(c) === null)];
  }),
  [[false, false, false, true], [false, false, false, true]]);
expect('a driver\'s square out is their duty in Samsara\'s letters, at the wheel D, in the seats\' own order, their own duty when not in the vehicle, a red ? with none',
  ['Two drivers', 'Resting', 'Off duty', 'Logged out at a stop', 'Signed out'].map(n => pills(lit(n))),
  [['D', 'SB'], ['SB', 'ON'], ['OFF'], ['OFF'], ['?']]);
expect('a relief at start is the outline check once the vehicle reaches the stop they hand it over at, and live before it',
  (() => {
    const b = lit('Relief handed over'), done = pills(b), at = b.querySelector('[data-handoff]').dataset.handoff;
    RoadBar.draw(b, { drivers: [{ driver_id: 'd1', wheel: true, duty: 'driving' }] }, { next: { stops: ['p', at, 'y'].map((key, i) => ({ key, type: ['pickup', 'stop', 'return'][i], due: Date.now() + i * 3600e3 })), where: { reached: 0, next: 1 } } });
    return [done, pills(b)];
  })(), [['COMP', 'D'], ['?', 'D']]);
expect('a duty\'s square is in its kind\'s colour, its full word its tooltip and its name',
  (p => [badgeOf(p), p.title, p.getAttribute('aria-label')])(lit('Two drivers').querySelector('.scheduler-crew__state')),
  ['working', 'Driving', 'Driving']);
expect('a duty that works, D, ON and YM, is told from one that does not, OFF, PC and a ? not logged in, for the theme to colour; SB is blue and a ? not in Samsara red',
  Object.fromEntries(Object.entries(RoadBar.STATES).map(([k, v]) => [k, [v.badge, v.href]])),
  { driving: ['working', '#r-duty--driving'], on: ['working', '#r-duty--on'], yard: ['working', '#r-duty--yard'], sleeper: ['blue', '#r-duty--sleeper'],
    off: ['idle', '#r-duty--off'], personal: ['idle', '#r-duty--personal'], unknown: ['idle', '#r-duty--none'], none: ['red', '#r-duty--none'] });
expect('a seat out says its duty in its words too, for the crew tip, and a driver resting under eight hours when the eight hours end, on the rest blue',
  [...lit('Two drivers').querySelectorAll('.scheduler-crew')].map(c => [c.dataset.said.split(' · ').at(-1).replace(/ \d+:\d\d[ap]$/, ' …'),
    c.querySelector('[data-duty] svg')?.dataset.badge ?? null]),
  [['Driving', 'working'], ['Sleeper, resting to …', 'blue']]);
expect('a bar out draws no hours, meters or rest of its drivers: those are their tiles\' in the driver rail',
  ['At the wheel', 'Two drivers', 'Resting', 'Off duty', 'Wrong vehicle'].map(n =>
    has(lit(n), '.scheduler-crew__hours, .scheduler-crew__left, .scheduler-crew__rest, .scheduler-crew__rest-time')), [false, false, false, false, false]);
const wrong = lit('Wrong vehicle').querySelector('.scheduler-crew');
expect('wrong bus: yellow with a ! cut out before the name, and its square after',
  [icon(wrong), wrong.querySelector('svg').dataset.badge, wrong.children.map(c => c.classes()[0]), wrong.dataset.said.includes('In 119')],
  ['#i-warning--filled', 'yellow', ['scheduler-crew__mark', 'scheduler-crew__name', 'scheduler-crew__state'], true]);
const riding = [...lit('Co-driver in another vehicle they ride').querySelectorAll('.scheduler-crew')].find(c => c.dataset.driverId === 'd2');
expect('a co-driver in another vehicle they ride: an arrow in the name\'s ink before the name, and its square after',
  [icon(riding), riding.children.map(c => c.classes()[0])], ['#i-next--filled', ['scheduler-crew__mark', 'scheduler-crew__name', 'scheduler-crew__state']]);
expect('each duty is one of Design\'s duty squares',
  Object.entries(RoadBar.STATES).map(([duty, st]) => [duty, st.href.startsWith('#r-duty--')]),
  ['driving', 'on', 'yard', 'sleeper', 'off', 'personal', 'unknown', 'none'].map(d => [d, true]));
expect('a driver not yet confirmed shows their duty while the vehicle is out, and their answer again once it is not', (() => {
  const b = drawn('crew', 'Each status')[1];
  const id = b.querySelector('.scheduler-crew').dataset.driverId;
  const shown = () => [...b.querySelectorAll('.scheduler-crew__state')].filter(p => !p.hidden).map(codeOf);
  const before = shown();
  RoadBar.draw(b, { drivers: [{ driver_id: id, wheel: true, duty: 'driving' }] }, {});
  const out = shown(); RoadBar.draw(b, null);
  return [id ? 'seat' : 'no driver', before, out, shown()];
})(), ['seat', ['SENT'], ['D'], ['SENT']]);
expect('a bus back at its yard before the clock says so wears the outline check on every seat, as a trip back does', (() => {
  const b = lit('Two drivers');
  RoadBar.draw(b, { drivers: [] }, { home: true, next: { stops: [{}, {}], where: { reached: 1 } }, stops: [{}, {}] });
  return [...b.querySelectorAll('.scheduler-crew__state')].filter(p => !p.hidden).map(codeOf);
})(), ['COMP', 'COMP']);
expect('a bus back says when it really was, behind a pin, its return planned or not, with the day it is after, and the plan where that is not known', (() => {
  const { trip: t } = tipSample('Close-out').rows[0].bars[0], a = t.trip_assignments[0];
  const leg = Week.legByKey(t, Week.legsOf(t)[0].key, a.route_id ?? null), none = { ...leg, back: null };
  const times = (l, seat = a) => Bar.draw({ place: { start: 0, span: 2 }, ...tipSample('Close-out').rows[0].bars[0], leg: l, assign: seat }, { ...data, busesById: data.busesById, driversById: data.driversById, statuses: data.statuses }).bar.querySelector('.scheduler-bar__at');
  const real = [none, leg].map(l => times(l).querySelector('.scheduler-bar__real'));
  const next = times(leg, { ...a, actual_yard_return_at: new Date(Date.parse(a.actual_yard_return_at) + 8 * 3600_000).toISOString() });
  const unknown = times(leg, { ...a, actual_yard_return_at: null });
  return [real.map(n => [n?.textContent, !!n?.querySelector('svg'), n?.title.split(', ').at(-1).replace(/^planned [A-Z]\w+ /, 'planned ')]), next.querySelector('.scheduler-bar__real')?.textContent,
    unknown.querySelector('.scheduler-bar__real'), unknown.querySelectorAll('.scheduler-bar__when')[1].textContent];
})(), [[['5:40p', true, 'planned not set'], ['5:40p', true, 'planned 5:00p']], '1:40a+1', null, '5:00p']);
expect('back two hours late or more is behind a warning mark in the route and the close-out, under that is plain', (() => {
  const { trip: t } = tipSample('Close-out').rows[0].bars[0], a = t.trip_assignments[0];
  const at = min => ({ ...t, trip_assignments: [{ ...a, actual_yard_return_at: new Date(Date.parse(a.actual_yard_return_at) + min * 60e3).toISOString() }] });
  const post = x => window.SchedulerTripTips.postTripRows(window.SchedulerTripTips.postTripOf(x), 'scheduler-tip', () => null)[0].querySelector('.scheduler-over')?.textContent ?? null;
  const sample = tipSample('Close-out'), [b] = drawn('tips', 'Close-out');
  const route = x => Tips.route(x, b, tipBoard(sample)).querySelectorAll('.scheduler-route__point').at(-1);
  const over = x => [!!route(x).querySelector('.scheduler-over svg'), route(x).querySelector('.scheduler-route__place').textContent];
  return [post(at(79)), post(at(80)), post(at(150)), over(at(79)), over(at(150))];
})(), [null, '2 h 0 min late', '3 h 10 min late', [false, ''], [true, '3 h 10 min late']]);
expect('a vehicle no longer out gives each seat back as bar.js drew it, no state and no mark it did not have', (() => {
  const b = lit('Wrong vehicle'); RoadBar.draw(b, null);
  return [b.classList.contains('scheduler-bar--road'), b.hasAttribute('data-road'), [...b.querySelectorAll('.scheduler-crew')].map(c => [icon(c), has(c, '.scheduler-crew__state'), c.dataset.said.includes('In 119')])];
})(), [false, false, [[null, false, false]]]);

expect('rest elapsed does not assert a reset of the HOS clocks',
  RoadBar.restWords({ duty: 'sleeper', rest_since: new Date(Date.now() - 3 * RoadBar.HOUR).toISOString() }), 'Rested 3h 00m');
expect('movement can be reported without an engine reading', RoadBar.vehicleState({ mph: 20, engine: null }), 'moving');

const REST_AT = Date.parse('2026-10-28T20:00:00Z');
const restDriver = elapsed => ({ duty: 'sleeper', rest_since: new Date(REST_AT - elapsed).toISOString() });
expect('rest fills toward eight hours and stays full beyond the reference',
  [0, 3.25, 8, 10].map(h => RoadBar.restMeter(restDriver(h * RoadBar.HOUR), REST_AT).style.getPropertyValue('--scheduler-rest')),
  ['0%', '40.6%', '100%', '100%']);
expect('missing, invalid, future or non-rest duty has unknown rest, rather than zero',
  [{ duty: 'sleeper' }, { duty: 'off', rest_since: 'invalid' }, restDriver(-RoadBar.HOUR),
    { ...restDriver(RoadBar.HOUR), duty: 'on' }].map(d => RoadBar.restElapsed(d, REST_AT)), [null, null, null, null]);
expect('missing logs never expose a made-up numeric rest value',
  (m => [m.classList.contains('scheduler-crew__rest--unknown'), m.getAttribute('aria-valuenow')])(RoadBar.restMeter({ duty: 'sleeper' }, REST_AT)), [true, null]);

expect('the board and components pages embed every duty drawing they render',
  ['index.html', 'components.html'].map(page => {
    const html = readFileSync(new URL(`../${page}`, import.meta.url), 'utf8');
    return [...new Set(Object.values(RoadBar.DUTY).map(d => d.icon.slice(1)))].filter(id => !html.includes(`id="${id}"`));
  }), [[], []]);

console.log('\n  Seat marks');
expect('every status icon has a labeled specimen', window.SchedulerLegFacts.DRIVER_STATUSES.map(({ mark: { href } }) =>
  drawn('crew', 'Each status').some(b => has(b, `.scheduler-crew use[href="${href}"]`))),
  window.SchedulerLegFacts.DRIVER_STATUSES.map(() => true));
expect('the vehicle\'s state is its speed first, then its engine',
  [{ mph: 64, engine: 'on' }, { mph: 0, engine: 'idle' }, { mph: 0, engine: 'off' }, { mph: 0, engine: 'on' }, { mph: null, engine: null }].map(RoadBar.vehicleState),
  ['moving', 'idle', 'off', 'on', 'unknown']);
const confirmed = window.SchedulerLegFacts.DRIVER_STATUSES.find(s => s.value === 'confirmed');
expect('no seat wears a label, either end of a relief is marked as a relief alone, and a yes wears no mark in any', window.SchedulerLegFacts.ROLES.map(({ role, label }) => {
  const seat = Bar.crewEl({ role, label, who: { name: 'Sam' }, status: confirmed }, null);
  return [roleOf(seat), reliefOf(seat), icon(seat)];
}), [[null, false, null], [null, false, null], [null, true, null], [null, true, null]]);
expect('an empty relief seat is a plus to fill reading Assign relief, No relief with no plus once the trip is under way, and a relief back at the yard its name with no mark',
  [[{ role: 'relief-end', label: 'Relief end', needed: true }, null], [{ role: 'relief-end', label: 'Relief end', needed: true }, 'out'],
    [{ role: 'relief-end', label: 'Relief end', who: { name: 'Sam' }, status: window.SchedulerLegFacts.DRIVER_STATUSES[0] }, 'back']]
    .map(([c, stage]) => { const seat = Bar.crewEl(c, stage); return [icon(seat), seat.querySelector('.scheduler-crew__name').textContent]; }),
  [['#i-add', 'Assign relief'], [null, 'No relief'], [null, 'Sam']]);

console.log('\n  The vehicle column');
/* A head as data.js makes one, its number in the top row, drawn with a bus
   of samsara-now's answer. */
const busHead = (live, bus = { id: 'b1', capacity: 52 }) => {
  const head = document.createElement('div');
  head.className = 'scheduler-row-head';
  const top = document.createElement('div');
  top.className = 'scheduler-row-head__top';
  head.appendChild(top);
  BusHead.draw(head, bus, live && { bus_id: 'b1', drivers: [], fault: null, faults: [], seen: new Date().toISOString(), ...live });
  return head;
};
// The signs at a head's number, one for each kind of the bus's own alerts: each its drawing and its tone.
const signs = (live, bus) => busHead(live, bus).querySelectorAll('.scheduler-row-head__top > .scheduler-row-head__signs > svg').map(s => [s.querySelector('use').getAttribute('href'), s.dataset.tone]);
const levels = h => h.querySelectorAll('.scheduler-row-head__level').map(g => g.dataset.level);
const marks = h => h.querySelectorAll('.scheduler-row-head__mark').map(m => m.classes().find(c => /__mark--/.test(c)).split('--')[1]);
const dial = h => [text(h, '.scheduler-row-head__speed'), h.querySelector('.scheduler-row-head__dial').classes().find(c => /__dial--/.test(c)).split('--')[1], has(h, '.scheduler-row-head__dial--running')];
const ago = min => new Date(Date.now() - min * 60e3).toISOString();
// The day `n` days on, as the head counts an inspection's days from the day it is.
const dayIn = n => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// The state's sign at the start of its line, and the state the head is marked with.
const engine = h => [h.dataset.engine ?? null, h.querySelector('.scheduler-row-head__dial > .scheduler-row-head__engine > use')?.getAttribute('href') ?? null];
expect('every vehicle Samsara answers for draws its state\'s sign, the first thing on its line: the power mark off, the pause bars idling, the dial moving and the crossed-out antenna unheard; one it does not answer for draws none',
  [busHead({ engine: 'off', mph: 0, fuel: 80, engine_at: ago(300) }), busHead({ engine: 'idle', mph: 0, fuel: 80, engine_at: ago(5) }),
    busHead({ engine: 'on', mph: 52, fuel: 80 }), busHead({ engine: 'on', mph: 0, fuel: 80, engine_at: ago(5) }),
    busHead({ engine: null, mph: null, fuel: 55, seen: ago(180) }), busHead(null, { id: 'b2', inspection_exp: dayIn(200) })]
    .map(h => [...engine(h), h.querySelector('.scheduler-row-head__dial')?.children.at(0).classes().includes('scheduler-row-head__engine') ?? null]),
  [['off', '#i-power', true], ['idle', '#i-pause--filled', true], ['moving', '#r-meter--plain', true], ['idle', '#i-pause--filled', true], ['none', '#i-connection-signal--off', true], [null, null, null]]);
expect('each kind of the bus\'s own alerts has its sign, the document for its papers and the engine for the bus itself, each in its kind\'s worst tone; a speed or a long idle is the driver\'s and draws none',
  [signs({ engine: 'off', mph: 0 }), signs({ engine: 'off', mph: 0, fault: 'check' }),
    signs({ engine: 'off', mph: 0, fault: 'check' }, { id: 'b1', capacity: 52, insurance_exp: dayIn(-2) }),
    signs({ engine: 'off', mph: 0 }, { id: 'b1', capacity: 52, registration_exp: dayIn(12) }),
    signs({ engine: 'on', mph: 79 }), signs({ engine: 'idle', mph: 0, engine_at: ago(45) }),
    signs({ engine: 'off', mph: 0, fault: 'check', def: 4 }), signs({ engine: 'off', mph: 0, inspections: [{ status: 'unsafe', kind: 'pre', at: ago(60) }] })],
  [[], [['#r-engine--tint', 'warning']], [['#r-document--tint', 'error'], ['#r-engine--tint', 'warning']],
    [['#r-document--tint', 'warning']], [], [], [['#r-engine--tint', 'error']], [['#r-engine--tint', 'error']]]);
{
  const head = busHead({ engine: 'off', mph: 0 });
  BusHead.draw(head, { id: 'b1', capacity: 52 }, { bus_id: 'b1', drivers: [], fault: null, faults: [], seen: new Date().toISOString(), engine: 'off', mph: 0 }, { late: { words: 'Not out 12 minutes past its yard-out' } });
  expect('a bar not out past its yard-out is the trip\'s to say: a mark in the kit and a line of the tip, and no sign on the tile',
    [has(head, '.scheduler-row-head__late'), has(head, '.scheduler-row-head__signs')], [true, false]);
}
/* The tile's place line: its icon and its words, or null while it is empty. */
const tilePlace = (live, yard = null) => {
  const head = document.createElement('div');
  head.className = 'scheduler-row-head';
  const top = document.createElement('div');
  top.className = 'scheduler-row-head__top';
  head.appendChild(top);
  BusHead.draw(head, { id: 'b1', capacity: 52 }, { bus_id: 'b1', drivers: [], fault: null, faults: [], seen: new Date().toISOString(), engine: 'off', mph: 0, ...live }, { yard });
  const icon = n => n.querySelector('use').getAttribute('href');
  const place = head.querySelector('.scheduler-row-head__place');
  return place ? [icon(place), text(place, '.scheduler-row-head__place-name')] : null;
};
expect('the tile\'s place is empty in the yard and its town away, after its pin',
  [tilePlace({ lat: 26.2, lng: -98.2, place: 'McAllen, TX, 78501' }, [26.2, -98.2]), tilePlace({ lat: 27.5, lng: -99.5, place: '100 Main St, Laredo, TX, 78040', fault: 'check' }, [26.2, -98.2])],
  [null, ['#i-location', 'Laredo']]);
expect('a place Samsara cannot say is Unknown, never the empty line of the yard: no point, no signal or an old position though last seen in the yard, but an engine off in the yard stands there',
  [tilePlace({}, [26.2, -98.2]), tilePlace({ engine: null, mph: null, lat: 26.2, lng: -98.2, place: null }, [26.2, -98.2]),
    tilePlace({ engine: 'on', mph: null, lat: 26.2, lng: -98.2, place: null }, [26.2, -98.2]), tilePlace({ engine: null, mph: null, lat: 27.5, lng: -99.5, place: null }, [26.2, -98.2]),
    tilePlace({ engine: 'off', lat: 26.2, lng: -98.2, place: null }, [26.2, -98.2])],
  [['#i-location', 'Unknown'], ['#i-location', 'Unknown'], ['#i-location', 'Unknown'], ['#i-location', 'Unknown'], null]);
const kitAt = bus => { const k = busHead({ engine: 'off', mph: 0, fuel: 50 }, { id: 'b1', capacity: 52, ...bus }).querySelector('.scheduler-row-head__equipment');
  return k ? [k.getAttribute('aria-label'), k.querySelectorAll('use').map(u => u.getAttribute('href'))] : null; };
expect('the tile names a sleeper and a wheelchair lift at its fuel\'s line end, each its drawing, and nothing else the bus holds',
  [kitAt({ sleeper: true, ada_lift: true, equipment: { wifi: true } }), kitAt({ ada_lift: true }), kitAt({ equipment: { wifi: true } })],
  [['Sleeper, Wheelchair lift', ['#r-seat--sleeper', '#i-accessibility']], ['Wheelchair lift', ['#i-accessibility']], null]);
{
  const unsafe = { id: 'r9', kind: 'post', at: ago(90), status: 'unsafe', driver_id: null, defects: 2 };
  const head = busHead({ engine: 'off', mph: 0, inspections: [{ ...unsafe, id: 'r10', kind: 'pre', status: 'safe', at: ago(30) }, unsafe] });
  const mark = head.querySelector('.scheduler-row-head__unsafe');
  expect('an inspection Samsara still counts unsafe is a red mark on the vehicle and a line of the tip; a resolved one is neither',
    [mark?.dataset.tone, /^Unsafe on its post-trip inspection, .+, 2 defects$/.test(mark?.getAttribute('aria-label') ?? ''),
      BusHead.tipOf({}, { engine: 'off', mph: 0, inspections: [unsafe] }).some(l => l.startsWith('Unsafe on its post-trip inspection')),
      BusHead.unsafeOf({ inspections: [{ ...unsafe, status: 'resolved' }] })],
    ['error', true, true, null]);
}
{
  const due = [{ title: 'Oil change', status: 'overdue', words: 'Overdue by 2,533 mi' }, { title: 'Brakes', status: 'upcoming', words: 'Due in 900 mi' }];
  const head = busHead({ engine: 'off', mph: 0, due });
  const mark = head.querySelector('.scheduler-row-head__overdue');
  expect('maintenance Samsara counts overdue is an amber mark on the vehicle, a warning of the tip, the engine sign\'s yellow; upcoming is none of them',
    [mark?.dataset.tone, mark?.getAttribute('aria-label'), BusHead.tipOf({}, { engine: 'off', mph: 0, due }).includes('Oil change: overdue by 2,533 mi'),
      signs({ engine: 'off', mph: 0, due }),
      BusHead.overdueOf({ due: [due[1]] }), has(busHead({ engine: 'off', mph: 0, due: [due[1]] }), '.scheduler-row-head__overdue')],
    ['warning', 'Oil change: overdue by 2,533 mi', true, [['#r-engine--tint', 'warning']], null, false]);
}
expect('moving: the speed in green, the fuel\'s percent, alone while DEF is normal, no marks',
  (() => { const h = busHead({ engine: 'on', mph: 64, fuel: 72, def: 60, place: '625 Gregsons Bend, San Marcos, TX, 78666' }); return [dial(h), levels(h), text(h, '.scheduler-row-head__fuel-pct'), marks(h)]; })(),
  [['64 mph', 'moving', true], ['normal'], '72%', []]);
expect('fuel is low at 25% and critical at 10%; DEF is a mark on the vehicle only while low, at 15%, amber, and critical at 5%, red',
  [[25, 15], [10, 5], [26, 16]].map(([fuel, def]) => (h => [levels(h), (m => m && [m.dataset.tone, m.getAttribute('aria-label')])(h.querySelector('.scheduler-row-head__def'))])(busHead({ engine: 'off', mph: 0, fuel, def, place: 'McAllen, TX, 78504' }))),
  [[['low'], ['warning', 'DEF 15%, low']], [['critical'], ['error', 'DEF 5%, critical']], [['normal'], null]]);
expect('a county is Co. on the tile, its state kept off home, and whole in the tip',
  ['San Patricio County, TX', 'Caddo Parish County, LA', 'Countyline, TX'].map(place => BusHead.placeOf({ place, lat: 1, lng: 1 }, null))
    .concat(BusHead.tipOf({}, { engine: 'off', mph: 0, place: 'San Patricio County, TX' }).some(l => l.includes('San Patricio County'))),
  ['San Patricio Co.', 'Caddo Parish Co., LA', 'Countyline', true]);
expect('a vehicle that reports no DEF draws the fuel alone', levels(busHead({ engine: 'off', mph: 0, fuel: 50, def: null })), ['normal']);
expect('over 75 mph the display turns amber', dial(busHead({ engine: 'on', mph: 79, fuel: 50 })), ['79 mph', 'warning', true]);
expect('a vehicle standing with its engine on past 30 minutes is as long idle as one Samsara calls idle',
  [busHead({ engine: 'on', mph: 0, engine_at: ago(45), fuel: 50 }), busHead({ engine: 'idle', mph: 0, engine_at: ago(45), fuel: 50 }), busHead({ engine: 'on', mph: 0, engine_at: ago(10), fuel: 50 })].map(dial),
  [['Idle 45m', 'warning', true], ['Idle 45m', 'warning', true], ['Idle 10m', 'quiet', true]]);
expect('standing: how long it has idled, amber past 30 minutes, or how long the engine has been off, and the state alone where Samsara gives no time; the whole words its label\'s and the place left to the tip',
  [[busHead({ engine: 'idle', engine_at: ago(14), mph: 0, fuel: 50, place: 'Laredo, TX' })], [busHead({ engine: 'idle', engine_at: ago(45), mph: 0, fuel: 50, place: 'Laredo, TX' })], [busHead({ engine: 'off', engine_at: ago(130), mph: 0, fuel: 50, place: 'McAllen, TX, 78504' })], [busHead({ engine: 'off', mph: 0, fuel: 50 })]]
    .map(([h]) => [...dial(h), h.querySelector('.scheduler-row-head__dial').getAttribute('aria-label')]),
  [['Idle 14m', 'quiet', true, 'Idling 14m'], ['Idle 45m', 'warning', true, 'Idling 45m, past 30 minutes'], ['Off 2h', 'quiet', false, 'Engine off 2h'], ['Off', 'quiet', false, 'Engine off']]);
const kitOrder = (bus, live) => busHead(live, { id: 'b1', capacity: 52, ...bus }).querySelectorAll('.scheduler-row-head__kit > *').map(m => m.classes().find(c => /__(papers|lamp)$/.test(c)).split('__')[1]);
expect('the kit holds the worst mark first, which is the one the tile shows',
  [kitOrder({ insurance_exp: dayIn(-2) }, { engine: 'on', mph: 40, fuel: 50, fault: 'check' }), kitOrder({ insurance_exp: dayIn(20) }, { engine: 'on', mph: 40, fuel: 50, fault: 'stop' })],
  [['papers', 'lamp'], ['lamp', 'papers']]);
const lamp = h => { const m = h.querySelector('.scheduler-row-head__lamp'); return m ? [m.dataset.tone, m.getAttribute('aria-label')] : null; };
expect('the engine lamp is a mark in the kit, amber or red, with its codes on its label',
  [lamp(busHead({ engine: 'on', mph: 40, fuel: 50, fault: 'check', faults: ['Coolant level: Low'] })), lamp(busHead({ engine: 'on', mph: 40, fuel: 50, fault: 'stop' })), lamp(busHead({ engine: 'on', mph: 40, fuel: 50 }))],
  [['warning', 'Engine warning lamp on. Coolant level: Low'], ['error', 'Engine stop lamp on'], null]);
expect('no signal: how long since it was seen, the head marked with no engine, and that said on its label',
  (() => { const h = busHead({ engine: null, mph: null, fuel: 55, place: null, seen: ago(180) }); return [text(h, '.scheduler-row-head__speed'), h.dataset.engine, h.querySelector('.scheduler-row-head__dial').getAttribute('aria-label')]; })(),
  ['No signal 3h', 'none', 'No signal, last seen 3h ago']);
{
  const head = busHead(null);
  BusHead.draw(head, { id: 'b1', capacity: 52 }, null, { waiting: true });
  expect('until Samsara first answers a vehicle has the power mark with no words, since nothing says its engine is off',
    [engine(head), has(head, '.scheduler-row-head__speed')], [['off', '#i-power'], false]);
}
expect('a vehicle with its engine running writes its state in the primary ink, moving or idling; one off, or with no signal, is quiet',
  [{ engine: 'on', mph: 40, fuel: 50 }, { engine: 'idle', engine_at: ago(5), mph: 0, fuel: 50 }, { engine: 'off', mph: 0, fuel: 50 }, { engine: null, mph: null, fuel: 50 }]
    .map(l => has(busHead(l), '.scheduler-row-head__dial--running')),
  [true, true, false, false]);
expect('no answer for the bus: no readings, its inspection the papers\' mark within 45 days',
  [has(busHead(null), '.scheduler-row-head__body'),
    has(busHead(null, { capacity: 56, inspection_exp: dayIn(20) }), '.scheduler-row-head__papers'),
    has(busHead(null, { capacity: 56, inspection_exp: dayIn(90) }), '.scheduler-row-head__papers')],
  [false, true, false]);
expect('a live vehicle\'s tip puts its warnings first, the lamp then the inspection, and its state after them',
  BusHead.tipOf({ inspection_exp: dayIn(20) }, { engine: 'off', mph: 0, fault: 'check', faults: [] }),
  ['Engine warning lamp on', 'Inspection expires in 20 days', 'Now: Engine off']);
expect('an inspection further off than 45 days is a fact of the tip, under its label',
  BusHead.tipOf({ inspection_exp: dayIn(90) }, { engine: 'off', mph: 0 }).at(-1).startsWith('Inspection: '), true);
const fuel = h => { const f = h.querySelector('.scheduler-row-head__fuel'); return f ? [text(f, '.scheduler-row-head__fuel-pct'), f.dataset.level ?? null] : null; };
expect('the fuel: its percent, low at 25% and critical at 10%',
  [{ engine: 'on', mph: 52, fuel: 68 }, { engine: 'on', mph: 52, fuel: 20 }, { engine: 'idle', engine_at: ago(5), mph: 0, fuel: 8 }].map(l => fuel(busHead(l))),
  [['68%', 'normal'], ['20%', 'low'], ['8%', 'critical']]);
expect('a vehicle that reports no fuel draws no fuel', fuel(busHead({ engine: 'on', mph: 30, fuel: null })), null);
expect('the tip words what the head shows',
  BusHead.tipOf({}, { engine: 'on', mph: 64, place: 'San Marcos, TX', fuel: 72, def: 60, odometer: 292044, seen: new Date().toISOString(), fault: 'check', faults: ['Coolant level: Low'] }),
  ['Engine warning lamp on · Coolant level: Low', 'Now: Moving, 64 mph · seen 0m ago', 'Where: San Marcos, TX', 'Fuel: 72% · DEF 60%', 'Miles: 292,044']);
expect('a standing vehicle\'s tip says its state, then its town, the street and ZIP left to the link\'s title',
  BusHead.tipOf({}, { engine: 'idle', engine_at: ago(12), mph: 0, place: '4015 South Interstate 35, San Marcos, TX, 78666', seen: new Date().toISOString() }).slice(0, 2),
  ['Now: Idling 12m · seen 0m ago', 'Where: San Marcos, TX']);
const papers = h => { const m = h.querySelector('.scheduler-row-head__papers'); return m ? [m.dataset.tone, m.getAttribute('aria-label')] : null; };
expect('the papers\' one mark: amber while one expires within 45 days, red once one has expired, the soonest first, and none further off',
  [papers(busHead(null, { capacity: 56, inspection_exp: dayIn(20) })),
    papers(busHead({ engine: 'on', mph: 40 }, { capacity: 56, inspection_exp: dayIn(20), insurance_exp: dayIn(-3), registration_exp: dayIn(90) })),
    papers(busHead(null, { capacity: 56, insurance_exp: dayIn(90) }))],
  [['warning', 'Inspection expires in 20 days'], ['error', 'Insurance expired 3 days ago. Inspection expires in 20 days'], null]);
expect('the tip words each paper in the inspection\'s place',
  [BusHead.tipOf({ registration_exp: dayIn(10), inspection_exp: dayIn(90) }, null),
    BusHead.tipOf({ insurance_exp: dayIn(0) }, { engine: 'off', mph: 0, fault: null, faults: [] })],
  [['Registration expires in 10 days'], ['Insurance expires today', 'Now: Engine off']]);

console.log('\n  The roster');
const H = 3600e3;
expect('a driver\'s time left in any duty, amber under two hours, none and red at none; all ten hours for a free driver; none with no clock',
  [{ duty: 'driving', left_ms: 6.5 * H }, { duty: 'driving', left_ms: 1.5 * H }, { duty: 'on', left_ms: 0.6 * H }, { duty: 'on', left_ms: 0 },
    { duty: 'off', left_ms: 4 * H, rest_since: ago(3 * 60) }, { duty: 'off', left_ms: 10 * H, rest_since: ago(14 * 60) },
    { duty: 'off', rest_since: ago(30 * 60) }, null]
    .map(l => { const st = DriverHead.stateOf(l); return [st.tone, st.left, st.bare, st.free]; }),
  [['normal', 6.5 * H, false, false], ['warning', 1.5 * H, false, false], ['warning', 0.6 * H, false, false], ['error', null, true, false],
    ['normal', 4 * H, false, false], ['quiet', 10 * H, false, true], ['quiet', null, false, false], ['quiet', null, false, false]]);
expect('what Samsara says now: not logged in on a trip and nothing off one, another vehicle on a trip, over hours, and out of hours, each its mark with no gauge',
  [[{ duty: null, left_ms: 4 * H }, true], [{ duty: null, left_ms: 4 * H }, null], [{ duty: 'driving', left_ms: 4 * H }, { away: '133' }],
    [{ duty: 'driving', left_ms: 0, over_ms: 25 * 60e3 }, true], [{ duty: 'on', left_ms: 0 }, true]]
    .map(([l, t]) => { const st = DriverHead.stateOf(l, t); return [st.tone, st.bare, st.mark?.kind ?? null]; }),
  [['warning', true, 'unlogged'], ['quiet', false, null], ['error', true, 'away'],
    ['error', true, 'over'], ['error', true, 'out']]);
const today = new Date(new Date().setHours(0, 0, 0, 0));
expect('a driver\'s marks, the most urgent first: an expired card, then a card expiring, a change to tell and a leg not sent',
  DriverHead.marksOf({ license_exp: dayIn(12), med_card_expiry: dayIn(-2) },
    [{ kind: 'unsent', trip: { destination: 'McAllen' }, legName: null }, { kind: 'tell', trip: { destination: 'Austin' }, legName: 'Return' }], null, today)
    .map(m => [m.kind, m.tone, m.words]),
  [['papers', 'error', 'Medical card expired 2 days ago'], ['papers', 'warning', 'Licence expires in 12 days'],
    ['tell', 'warning', 'Tell of a change: Austin, Return'], ['unsent', 'warning', 'Not sent: McAllen']]);
expect('hours rules that are not a passenger carrier\'s are a red mark first; passenger rules or none read mark nothing',
  [DriverHead.marksOf({}, [], { rules: ['US Interstate Property, USA 70 hour / 8 day'] }, today).map(m => [m.kind, m.tone, m.words]),
    DriverHead.marksOf({}, [], { rules: ['US Interstate Passenger, USA 70 hour / 8 day'] }, today), DriverHead.marksOf({}, [], { rules: null }, today)],
  [[['rules', 'error', 'Samsara keeps them to US Interstate Property, USA 70 hour / 8 day, not a passenger carrier\'s hours rules']], [], []]);
expect('a card further off than 45 days, or none on file, marks nothing',
  DriverHead.marksOf({ license_exp: dayIn(46), med_card_expiry: null }, [], null, today), []);
const cell = document.createElement('div');
// The sign before the tile's status, its icon and tone, or null with none; the alert's at the name's line's end; and a paper's days after it.
const partSign = (c, part) => { const n = c.querySelector(`.scheduler-avail__${part}`); return n.hidden ? null : [n.querySelector('use').getAttribute('href'), n.dataset.tone]; };
const signOf = c => partSign(c, 'lead');
const cornerOf = c => partSign(c, 'sign');
const daysOf = c => c.querySelector('.scheduler-avail__until')?.textContent ?? null;
DriverHead.draw(cell, { id: 'd1', name: 'Rigoberto Soto', short_name: 'Rigo', priority: 2, license_exp: dayIn(5) }, { duty: 'driving', left_ms: 2 * H }, []);
expect('the tile draws the short name, its most urgent mark\'s sign and a paper\'s days at the name\'s line\'s end, the duty and the time left for the status with the person plain, and no check of its own for a trip it is free for',
  [text(cell, '.scheduler-avail__who'), cornerOf(cell), daysOf(cell), signOf(cell), cell.querySelector('.scheduler-avail__kind use').getAttribute('href'),
    text(cell, '.scheduler-avail__duty'), cell.querySelector('.scheduler-avail__duty').dataset.tone, cell.querySelector('.scheduler-avail__status').dataset.duty, text(cell, '.scheduler-avail__left'), cell.querySelectorAll('svg').length, cell.hasAttribute('data-cannot')],
  ['Rigo', ['#r-identification--tint', 'warning'], '5d', null, '#i-user--filled', 'Driving', 'quiet', 'driving', '2h', 2, false]);
expect('each kind of mark has its sign in its tone, a page with a cross for the medical card, a clock for the hours, a bus for the bus they are in or not in and send for a trip to send or tell of; and none with no mark',
  [[{ duty: 'off' }, [], null, { med_card_expiry: dayIn(-1) }], [{ duty: 'driving', left_ms: 0, over_ms: 60e3 }, [], true], [{ duty: 'on', left_ms: 0 }, [], true],
    [{ duty: 'off', rules: ['US Interstate Property'] }, []], [{ duty: null }, [], true], [{ duty: 'driving', left_ms: 4 * H }, [], { away: '133' }],
    [{ duty: 'off' }, [{ kind: 'tell' }]], [{ duty: 'off' }, [{ kind: 'unsent' }]], [{ duty: 'off' }, []]]
    .map(([l, alerts, trip = null, papers = {}]) => { const c = document.createElement('div'); DriverHead.draw(c, { id: 'd1', name: 'Rigoberto Soto', ...papers }, l, alerts, trip); return [cornerOf(c), signOf(c)].filter(Boolean).flat(); }),
  [['#r-document--medical--tint', 'error'], ['#r-time--tint', 'error'], ['#r-time--tint', 'error'], ['#r-time--tint', 'error'], ['#r-coach--side--tint', 'warning'], ['#r-coach--side--tint', 'error'],
    ['#r-send--tint', 'warning'], ['#r-send--tint', 'warning'], []]);
expect('a paper counts its days at the name\'s line\'s end after its own sign, an ID card for the licence and a page with a cross for the medical card, the soonest of two, from today and past its end too, beside a status of its own; where both have a sign the lesser is second, the status standing on a tie',
  [[{ duty: 'off' }, { med_card_expiry: dayIn(34) }], [{ duty: 'off' }, { license_exp: dayIn(30), med_card_expiry: dayIn(5) }], [{ duty: 'off' }, { med_card_expiry: dayIn(0) }],
    [{ duty: 'off' }, { license_exp: dayIn(-3) }], [{ duty: 'off', left_ms: 3 * H, rest_since: ago(120) }, { med_card_expiry: dayIn(34) }],
    [{ duty: null }, { med_card_expiry: dayIn(34) }, true], [{ duty: null }, { med_card_expiry: dayIn(-1) }, true]]
    .map(([l, papers, trip = null]) => { const c = document.createElement('div'); DriverHead.draw(c, { id: 'd1', name: 'Rigoberto Soto', ...papers }, l, [], trip);
      return [cornerOf(c)[1], /medical/.test(cornerOf(c)[0]) ? 'medical' : /identification/.test(cornerOf(c)[0]) ? 'licence' : null, daysOf(c), signOf(c)?.[0] ?? null, ['sign', 'lead'].find(part => c.querySelector(`.scheduler-avail__${part}`).hasAttribute('data-second')) ?? null]; }),
  [['warning', 'medical', '34d', null, null], ['warning', 'medical', '5d', null, null], ['warning', 'medical', '0d', null, null], ['error', 'licence', '−3d', null, null],
    ['warning', 'medical', '34d', '#i-asleep', 'lead'], ['warning', 'medical', '34d', '#r-coach--side--tint', 'sign'], ['error', 'medical', '−1d', '#r-coach--side--tint', 'lead']]);
expect('the green card only while their bus is seen out on their trip',
  [null, { away: null, unlogged: false, out: false }, { away: null, unlogged: false, out: true }].map(trip => { const c = document.createElement('div');
    DriverHead.draw(c, { id: 'd1', name: 'Rigoberto Soto' }, { duty: 'driving', left_ms: 4 * H }, [], trip); return c.hasAttribute('data-on-trip'); }),
  [false, false, true]);
expect('the person before the name: solid for a full-time driver and one with no type saved, outline for the rest, the type on the hover',
  [undefined, 'full-time', 'part-time', 'contract', 'seasonal'].map(t => {
    const c = document.createElement('div');
    DriverHead.draw(c, { id: 'd4', name: 'Ana Ruiz', employment_type: t }, null, []);
    return [c.querySelector('.scheduler-avail__kind use').getAttribute('href'), c.title];
  }),
  [['#i-user--filled', 'Ana Ruiz · No priority'], ['#i-user--filled', 'Ana Ruiz · No priority · Full-time'], ['#i-user', 'Ana Ruiz · No priority · Part-time'],
    ['#i-user', 'Ana Ruiz · No priority · Contract'], ['#i-user', 'Ana Ruiz · No priority · Seasonal']]);
expect('the tile\'s one button is the toggletip button of the driver\'s card, labelled with the name, the clock and the marks; the name and mark are words, and the hover is the driver\'s own',
  [cell.querySelectorAll('button').length, cell.querySelector('.scheduler-avail__card > button.rux--toggletip-button.scheduler-avail__line') != null,
    cell.querySelector('.scheduler-avail__card .rux--popover-content') != null, cell.querySelector('.scheduler-avail__line').getAttribute('aria-label'), cell.title],
  [1, true, true, 'Rigoberto Soto\'s card. Driving · 2:00 driving left. Licence expires in 5 days', 'Rigoberto Soto · Priority 2']);
DriverHead.draw(cell, { id: 'd1', name: 'Rigoberto Soto', short_name: 'Rigo', priority: 2, license_exp: dayIn(5) }, { duty: 'off', left_ms: 1.5 * H, rest_since: ago(90) }, [], true);
expect('a live answer changes the tile\'s status in place, so a card open from it stays open; a paper\'s alert keeps its place while they rest, the time left giving way to when they are ready and the bar of their rest',
  [daysOf(cell), text(cell, '.scheduler-avail__duty').replace(/\d+:\d\d[ap]$/, '…'), text(cell, '.scheduler-avail__left'), cell.querySelectorAll('.scheduler-avail__line').length, cell.querySelector('.scheduler-avail__meter').hidden], ['5d', 'Ready at …', '', 1, false]);
const tripCell = document.createElement('div');
const tripTile = (live, onTrip, driver = { id: 'd2', name: 'Ana Ruiz' }, off = null) => {
  DriverHead.draw(tripCell, driver, live, [], onTrip, off);
  const status = tripCell.querySelector('.scheduler-avail__status');
  const left = tripCell.querySelector('.scheduler-avail__left');
  return [signOf(tripCell)?.[1] ?? null, status.hidden ? null : text(tripCell, '.scheduler-avail__duty'),
    left.hidden ? null : left.textContent, left.hidden ? null : left.dataset.tone];
};
expect('the status is Samsara\'s duty and the time left, at the wheel driving, a yard move on duty and personal conveyance off, amber under two hours and minutes under one; off the job the name alone unless the time is low',
  [tripTile({ duty: 'on', left_ms: 6.5 * H, wheel: true }, true), tripTile({ duty: 'sleeper', left_ms: 8 * H }, true),
    tripTile({ duty: 'yard', left_ms: 1.5 * H }, true), tripTile({ duty: 'personal', left_ms: 0.75 * H }, true),
    tripTile({ duty: 'off', left_ms: 10 * H }, false), tripTile({ duty: 'off', left_ms: 4 * H }, false), tripTile({ duty: 'on', left_ms: 5 * H }, false),
    tripTile({ duty: 'off', left_ms: 1.5 * H }, false)],
  [[null, 'Driving', '6h', 'normal'], [null, 'Sleeper', '8h', 'normal'], [null, 'On duty', '1h', 'warning'],
    [null, 'Off duty', '45m', 'warning'], [null, null, null, null], [null, null, null, null], [null, 'On duty', '5h', 'normal'],
    [null, 'Off duty', '1h', 'warning']]);
// The tile's bar, its share and tone, or null with none; and its words, a clock time as a dash.
const barOf = c => { const n = c.querySelector('.scheduler-avail__meter'); return n.hidden ? null : [n.style.getPropertyValue('--scheduler-filled'), n.dataset.tone]; };
const restTile = (...args) => { const [, words, left] = tripTile(...args); return [signOf(tripCell)?.[0] ?? null, words?.replace(/\d+:\d\d[ap]$/, '…') ?? null, left, barOf(tripCell)]; };
expect('a driver resting under eight hours has the moon, when they are ready and the bar filling, on a trip or off one, in personal conveyance too and out of hours; rested, the name alone off a trip and Rested with the hours on one',
  [restTile({ duty: 'off', left_ms: 0.25 * H, rest_since: ago(240) }, null), restTile({ duty: 'sleeper', left_ms: 3 * H, rest_since: ago(120) }, true),
    restTile({ duty: 'personal', left_ms: 3 * H, rest_since: ago(360) }, null), restTile({ duty: 'off', left_ms: 0, cycle_ms: 20 * H, rest_since: ago(240) }, null),
    restTile({ duty: 'off', left_ms: 10 * H, rest_since: ago(540) }, null), restTile({ duty: 'off', left_ms: 10 * H, rest_since: ago(540) }, true)],
  [['#i-asleep', 'Ready at …', null, ['50%', 'quiet']], ['#i-asleep', 'Ready at …', null, ['25%', 'quiet']],
    ['#i-asleep', 'Ready at …', null, ['75%', 'quiet']], ['#i-asleep', 'Ready at …', null, ['50%', 'quiet']],
    [null, null, null, null], [null, 'Rested', '10h', ['100%', 'normal']]]);
expect('no ready time for a driver the rest does not make ready: the cycle\'s hours spent, an expired paper, time off',
  [restTile({ duty: 'off', left_ms: 0, cycle_ms: 0, rest_since: ago(240) }, null),
    restTile({ duty: 'off', left_ms: 3 * H, rest_since: ago(240) }, null, { id: 'd2', name: 'Ana Ruiz', med_card_expiry: dayIn(-3) }),
    restTile({ duty: 'off', left_ms: 3 * H, rest_since: ago(240) }, null, { id: 'd2', name: 'Ana Ruiz' }, { start_date: dayIn(-1), end_date: dayIn(0) })],
  [['#r-time--tint', 'Out of hours', null, null], [null, null, null, null], [null, 'Time off today', null, null]]);
expect('the bar beside the time left is its share of ten hours, amber with it, and there is none where no time shows',
  [restTile({ duty: 'driving', left_ms: 6 * H }, true)[3], restTile({ duty: 'driving', left_ms: H }, true)[3], restTile({ duty: 'driving', left_ms: 11 * H }, true)[3],
    restTile({ duty: 'driving', left_ms: 0, over_ms: 60e3 }, true)[3], restTile({ duty: 'off', left_ms: 4 * H }, null)[3], restTile(null, true)[3]],
  [['60%', 'normal'], ['10%', 'warning'], ['100%', 'normal'], null, null, null]);
expect('an alert of what they are doing stands for the duty with no time: out of hours, another vehicle, over hours; an expired paper and the wrong hours rules are no status and take the time away, and an amber paper keeps it',
  [tripTile({ duty: 'on', left_ms: 0 }, true), tripTile({ duty: 'driving', left_ms: 5 * H }, { away: '133' }),
    tripTile({ duty: 'off', left_ms: 10 * H }, false, { id: 'd2', name: 'Ana Ruiz', med_card_expiry: dayIn(-3) }), tripCell.hasAttribute('data-cannot'),
    tripTile({ duty: 'off', left_ms: 5 * H }, true, { id: 'd2', name: 'Ana Ruiz', license_exp: dayIn(5) }),
    tripTile({ duty: 'driving', left_ms: 5 * H }, { away: '133' }, { id: 'd2', name: 'Ana Ruiz', license_exp: dayIn(5) }),
    tripTile({ duty: 'driving', left_ms: 0, over_ms: 25 * 60e3 }, true), tripTile({ duty: 'off', left_ms: 8 * H, rules: ['US Interstate Property, USA 70 hour / 8 day'] }, false),
    tripCell.querySelector('.scheduler-avail__status').dataset.duty],
  [['error', 'Out of hours', null, null], ['error', 'In vehicle 133', null, null],
    [null, null, null, null], true,
    [null, 'Off duty', '5h', 'normal'], ['error', 'In vehicle 133', null, null],
    ['error', 'Over hours', null, null], [null, null, null, null], 'off']);
expect('off the job an amber paper leaves the status empty unless the time is low',
  [tripTile({ duty: 'off', left_ms: 10 * H }, false, { id: 'd2', name: 'Ana Ruiz', license_exp: dayIn(20) }),
    tripTile({ duty: 'off', left_ms: 1.5 * H }, false, { id: 'd2', name: 'Ana Ruiz', med_card_expiry: dayIn(0) })],
  [[null, null, null, null], [null, 'Off duty', '1h', 'warning']]);
expect('Logged out on a trip, with the amber mark, and nothing off one; nothing before Samsara answers',
  [tripTile({ duty: null, left_ms: 4 * H }, false), tripTile({ duty: null, left_ms: 4 * H }, true), tripTile(null, true)],
  [[null, null, null, null], ['warning', 'Logged out', null, null], [null, null, null, null]]);
// Time off under way is the status on no trip, and a trip under way keeps its own.
const offNow = { start_date: dayIn(-1), end_date: dayIn(2), reason: 'personal' };
expect('a driver on time off today says until when on the dimmed tile and in full on its label; on a trip under way the duty stands, undimmed',
  [tripTile({ duty: 'off', left_ms: 10 * H }, null, { id: 'd3', name: 'Ana Ruiz' }, offNow), /Time off through /.test(tripCell.querySelector('.scheduler-avail__line').getAttribute('aria-label')),
    tripCell.hasAttribute('data-away'),
    tripTile({ duty: 'driving', left_ms: 6 * H, wheel: true }, true, { id: 'd3', name: 'Ana Ruiz' }, offNow), tripCell.hasAttribute('data-away')],
  [[null, `Time off to ${new Date(new Date(dayIn(2)).getTime() + 12 * H).toLocaleDateString(undefined, { weekday: 'short' })}`, null, null], true, true, [null, 'Driving', '6h', 'normal'], false]);
// A trip about to leave, twenty minutes from now and five.
const [leaves, nearly] = [20, 5].map(min => Date.now() + min * 60e3);
const due = more => ({ away: null, unlogged: false, out: false, leaves, late: 0, ...more });
const at = ms => `Leaves ${Live.clock(ms)}`;
const soon = (live, trip, papers = {}) => {
  const words = tripTile(live, trip, { id: 'd2', name: 'Ana Ruiz', ...papers })[1];
  return [tripCell.querySelector('.scheduler-avail__duty').dataset.tone, words, signOf(tripCell)?.[0] ?? null];
};
const onDuty = { duty: 'on', left_ms: 10 * H };
expect('a trip about to leave is the tile\'s words, information with no sign, logged in or not and with no driver of Samsara\'s, beside a paper\'s alert and under a red one of what they are doing',
  [soon({ duty: null }, due({ unlogged: true })), soon(onDuty, due()), soon(null, due({ unlogged: true })), soon(onDuty, due(), { med_card_expiry: dayIn(34) }),
    soon(onDuty, due(), { med_card_expiry: dayIn(-1) }), soon(onDuty, due({ away: '133' }))],
  [['info', at(leaves), null], ['info', at(leaves), null], ['info', at(leaves), null], ['info', at(leaves), null],
    ['info', at(leaves), null], ['error', 'In vehicle 133', '#r-coach--side--tint']]);
expect('in its last ten minutes it is amber with the bus for a driver not logged in, and information still for one who is; Not out once the bus is late, logged in or not',
  [soon({ duty: null }, due({ unlogged: true, leaves: nearly })), soon({ duty: 'off', left_ms: 10 * H }, due({ unlogged: true, leaves: nearly })), soon(onDuty, due({ leaves: nearly })),
    soon(onDuty, due({ leaves: null, late: 12 })), soon({ duty: null }, due({ unlogged: true, leaves: null, late: 65 }))],
  [['warning', at(nearly), '#r-coach--side--tint'], ['warning', at(nearly), '#r-coach--side--tint'], ['info', at(nearly), null],
    ['warning', 'Not out 12m', '#r-coach--side--tint'], ['warning', 'Not out 1h05m', '#r-coach--side--tint']]);
expect('once the bus is out the tile says the duty again, beside an amber paper or not',
  [soon({ duty: 'driving', left_ms: 10 * H }, due({ out: true, leaves: null })), soon({ duty: 'driving', left_ms: 10 * H }, due({ out: true, leaves: null }), { med_card_expiry: dayIn(34) })],
  [['quiet', 'Driving', null], ['quiet', 'Driving', null]]);
expect('time off in the tile\'s words: today on its last day, the weekday within the week, the date beyond',
  [DriverHead.offShort({ start_date: dayIn(-3), end_date: dayIn(0) }, today), /^Time off to \w{3}$/.test(DriverHead.offShort({ end_date: dayIn(3) }, today)),
    /^Time off to \w{3} \d{1,2}$/.test(DriverHead.offShort({ end_date: dayIn(20) }, today))],
  ['Time off today', true, true]);
expect('time off in words: through its last day with its reason, and today on that day',
  [/^Time off through \w{3}, \w{3} \d{1,2} · personal$/.test(DriverHead.offWords(offNow, today)), DriverHead.offWords({ start_date: dayIn(-3), end_date: dayIn(0) }, today)],
  [true, 'Time off today']);
const factsOf = tip => {
  const [labels, values] = ['dt', 'dd'].map(tag => [...tip.querySelectorAll(tag)].map(n => n.textContent));
  return Object.fromEntries(labels.map((label, i) => [label, values[i]]));
};
const cardOf = info => Tips.driverCard({ driver: { id: 'd3', name: 'Ana Ruiz' }, ...info }, { photo: () => Promise.resolve('') });
const H8 = { drive_ms: 10 * H, shift_ms: 15 * H, cycle_ms: 70 * H };
expect('a driver\'s card says now their time off while they are on it, and what they do beside it only when they work',
  [factsOf(cardOf({ off: 'Time off today', live: { duty: 'off', ...H8 } })).Now, factsOf(cardOf({ off: 'Time off today', live: { duty: 'driving', wheel: true, ...H8 }, bus: '218' })).Now],
  ['Time off today', 'Time off today · Driving in 218']);
const restCard = cardOf({ live: { duty: 'sleeper', ...H8, rest_since: ago(3 * 60) }, bus: '470' }), restedCard = cardOf({ live: { duty: 'off', ...H8, rest_since: ago(24 * 60) } });
expect('a driver\'s card has their clocks on a trip or off one, their rest while it runs, and rested once it is done; with no clock it says so',
  [restCard.querySelectorAll('.scheduler-tip__clock').length, factsOf(restCard).Now, /^3h 00m, ready at /.test(factsOf(restCard).Rest),
    restedCard.querySelectorAll('.scheduler-tip__clock').length, factsOf(restedCard).Now, factsOf(restedCard).Rest,
    factsOf(cardOf({ live: null })).Now, factsOf(cardOf({ live: null })).Phone],
  [3, 'Sleeper in 470', true, 3, 'Off duty, rested', undefined, 'No clock from Samsara', 'No number']);
const card = Tips.driverCard({
  driver: { id: 'd1', name: 'Rigoberto Soto', short_name: 'Rigo', priority: 2, employment_type: 'part-time', phone: '9565550142', language: 'es', license_exp: dayIn(5), med_card_expiry: dayIn(400) },
  live: { duty: 'driving', left_ms: 2 * H, drive_ms: 2 * H, shift_ms: 5 * H, cycle_ms: 40 * H, wheel: true }, bus: '218',
  marks: DriverHead.marksOf({ license_exp: dayIn(5), med_card_expiry: dayIn(400) }, [], null, today), trip: 'Galveston · back Thu', next: 'Sat, Nov 7 · Austin',
  text: { href: 'sms:9565550142', away: false } }, { photo: () => Promise.resolve('') });
expect('a driver\'s card: their name over their priority and language, what is wrong before their clocks, a row a fact, and Call, Text, Send trips and Open driver',
  [text(card, '.scheduler-tip__name'), text(card, '.scheduler-tip__by'), [...card.children].map(n => n.className.split('__').pop()), text(card, '.scheduler-tip__lamp--warning'),
    factsOf(card), [...card.querySelectorAll('.scheduler-tip__foot a')].map(a => a.textContent)],
  ['Rigoberto Soto', 'Priority 2 · Part-time · Spanish', ['head', 'live', 'clocks', 'facts', 'foot'], 'Licence expires in 5 days',
    { Now: 'Driving in 218', Trip: 'Galveston · back Thu', Next: 'Sat, Nov 7 · Austin', Phone: '(956) 555-0142' }, ['Call', 'Text', 'Send trips', 'Open driver']]);

const tellAlerts = [
  { kind: 'tell', trip: { destination: 'Galveston' }, legName: 'Outbound' },
  { kind: 'tell', trip: { destination: 'Austin' }, legName: null },
];
const told = Tips.driverCard({
  driver: { id: 'd1', name: 'Rigoberto Soto', short_name: 'Rigo', priority: 2 }, live: null, bus: null,
  marks: DriverHead.marksOf({}, tellAlerts, null, today),
  tells: [{ words: 'Galveston, Outbound', href: './?trip=t1&open=contacts&press=s1' }, { words: 'Austin', href: './?trip=t2&open=contacts&press=s2' }] },
  { photo: () => Promise.resolve('') });
expect('a change to tell is a row a leg on the driver\'s card, each ending in Tell, which asks the board for that leg\'s Contact list pressed for their seat',
  [[...told.querySelectorAll('.scheduler-tip__lamp')].map(r => r.textContent),
    [...told.querySelectorAll('a[data-tell-leg]')].map(a => a.href)],
  [['Tell of a change: Galveston, OutboundTell', 'Tell of a change: AustinTell'], ['./?trip=t1&open=contacts&press=s1', './?trip=t2&open=contacts&press=s2']]);

console.log(failed ? `\n  ${failed} fault(s) in the bar` : '\n  bar: every case passed');
process.exit(failed ? 1 : 0);
