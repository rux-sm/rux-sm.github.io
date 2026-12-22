/* ==========================================================================
   Rux Scheduler — BUS HEAD, what the bus column says of each bus
   --------------------------------------------------------------------------
   The head of a bus's row on the board says what belongs to the bus rather
   than a trip: the number at its top, the readings under it and the kit at
   its foot. On the Mac's board it is the bus's tile, app.css's, the
   readings at the start in their own rows. What it draws:
   - For a bus Samsara answers for, in whatever week is shown, its state:
     the speed and mph, green while moving, or Idle, Off or a dash and how
     long, amber past SPEEDING or IDLE_MS. The fuel
     is one gauge of four blocks over its percent on the phone's column.
     Fuel is grey until low, orange, or critical, red.
     On the Mac's tile the second line is the bus's sleeper and wheelchair
     lift, what the office picks a bus by. On its third line, after Carbon's
     location pin, where the bus is: `Yard` within a quarter mile of the
     yard, road.js's awayFrom, and otherwise its town, its state only
     outside Texas, for a bus parked or moving alike, on a trip or off it,
     since yard or away is what the column answers. At its foot the pump
     and the fuel's percent, and at that line's end the state, `62 mph`,
     `Idle 12m`, `Off 5h` or `No signal`; off a trip it shows only while
     the engine runs, the state warns or the signal is lost, so a bus at
     rest says nothing of an engine off. Its whole place, when it was last
     seen and its inspection are the number's toggletip's.
   - For a bus Samsara does not answer for: its inspection expiry, in the
     warning colour within WARN_DAYS, on the phone's column; the Mac's tile
     leaves it to the papers' mark and the tip. Its seats are the number's
     toggletip's.
   - In the kit, with data.js's out-of-service mark, one mark for its
     papers, the insurance, registration and inspection, as the Fleet page
     compares them: amber while one expires within WARN_DAYS and red once
     one has expired, as a driver's head marks their licence and medical
     card; the engine's lamp, amber or red, whose codes lead their line
     in the tip; an inspection in Samsara that marked the bus unsafe,
     red, until a mechanic resolves it there; and DEF while it is low,
     amber, or critical, red, since a normal DEF needs nothing of the
     office. The kit also marks maintenance Samsara counts overdue, a bar
     of the bus's not out past its yard-out and a bus speeding or idling
     too long, amber. The words of each are the number's toggletip's. The
     kit holds them worst first. The Mac's tile draws, at the number's line
     end, a sign for each kind of the bus's own alerts, SIGNS: a document
     for its papers and an engine for the lamp, an unsafe inspection, DEF,
     maintenance overdue and out of service, each in its kind's worst
     tone, as the pump is while the fuel is low; a bar not out is the trip's to say and a speed or a
     long idle the driver's, so neither draws a sign, and the state itself
     turns amber past its limit. A phone's narrow column shows the papers'
     mark with the out-of-service mark and the worst mark's tone as the
     drawing's dot, maintenance overdue aside, since it does not stop the
     bus going out today.
   Until samsara-now first answers, every bus is drawn at rest, Off with
   an empty fuel and a dash for its percent, so the column has its shape
   while it loads.

   `draw(head, bus, live, opts)` draws it inside a head data.js made: `bus`
   is the bus's row and `live` its bus of samsara-now's answer or null, and
   `opts.waiting` says no answer has come yet, `opts.yard` is the yard's
   point [lat, lng] and `opts.late`, `{ words }`, a bar of the bus's
   that is not out past its yard-out, an amber mark in the kit; what
   the bus is doing now stands in every week. `tipOf(bus, live)` is
   the lines the number's toggletip adds, and `tipLines(bus, live)` the same
   lines apart, which screens.js draws a bus's screen from. data.js draws
   every head with it, and tools/check-bar.mjs checks each state.
   ========================================================================== */
(() => {
  'use strict';
  // Every alert's icon, the shared pair; needs leg-facts.js loaded first.
  const { ALERT_ICON } = window.SchedulerLegFacts;

  const SVG = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const svgEl = (tag, attrs) => {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };
  const svgUse = (href, size, box) => {
    const svg = svgEl('svg', { width: size, height: size, viewBox: box, fill: 'currentColor', 'aria-hidden': 'true' });
    svg.appendChild(svgEl('use', { href }));
    return svg;
  };

  // Each tank's low and critical marks, in percent.
  const FUEL = { low: 25, critical: 10, letter: 'F', word: 'Fuel' };
  const DEF = { low: 15, critical: 5, letter: 'D', word: 'DEF' };
  // The speed past which a moving bus turns amber.
  const SPEEDING = 75;
  const IDLE_MS = 30 * 60e3;
  // An expiry this close shows as a warning, as the Fleet page warns.
  const WARN_DAYS = 45;
  const DAY = 864e5;
  // What the Mac's tile shows on its second line of what a bus has, as leg-facts.js names it.
  const TILE_KIT = ['sleeper', 'adaLift'];
  /* The Mac's tile's signs, one for each kind of the bus's own alerts: its
     drawing, Design's --tint twin, and the kit's marks it answers for. */
  const SIGNS = [
    ['#r-document--tint', ['scheduler-row-head__papers']],
    ['#r-engine--tint', ['scheduler-row-head__lamp', 'scheduler-row-head__unsafe', 'scheduler-row-head__def', 'scheduler-row-head__overdue', 'scheduler-row-head__oos']],
  ];
  // The one mark a phone's dot does not answer for.
  const UNDOTTED = 'scheduler-row-head__overdue';
  // A bus before samsara-now answers: at rest, its fuel not yet read.
  const WAITING = { engine: 'off', mph: 0, fuel: null, waiting: true };

  const levelOf = (pct, tank) => (pct == null ? null : pct <= tank.critical ? 'critical' : pct <= tank.low ? 'low' : 'normal');
  const ago = at => {
    const min = Math.max(0, Math.floor((Date.now() - Date.parse(at)) / 60e3));
    return min < 60 ? `${min}m` : min < 48 * 60 ? `${Math.floor(min / 60)}h` : `${Math.floor(min / 1440)}d`;
  };
  // How long a standing bus has run its engine, whether Samsara calls the
  // state idle or on: the head shows the span either way, so it judges it either way.
  const idleFor = live => ((live?.engine === 'idle' || live?.engine === 'on') && live.engine_at ? Date.now() - Date.parse(live.engine_at) : 0);
  const noSignal = live => live && live.engine == null;
  const moving = live => live?.mph > 0;
  // The engine running, moving or not: what writes the state in the primary ink.
  const running = live => moving(live) || live?.engine === 'idle' || live?.engine === 'on';

  // What the bus is doing, as the dial says it; the place is the tip's next line.
  function stateOf(live) {
    if (noSignal(live)) return { engine: 'none', dial: '–', under: live.seen ? ago(live.seen) : null, tone: 'quiet', words: live.seen ? `No signal, last seen ${ago(live.seen)} ago` : 'No signal' };
    if (moving(live)) {
      const fast = live.mph > SPEEDING;
      return { engine: 'moving', dial: String(live.mph), tone: fast ? 'warning' : 'moving', words: `Moving, ${live.mph} mph${fast ? `, over ${SPEEDING}` : ''}` };
    }
    if (live.engine === 'idle' || live.engine === 'on') {
      const long = idleFor(live) > IDLE_MS;
      const span = live.engine_at ? ago(live.engine_at) : null;
      return { engine: 'idle', dial: 'Idle', under: span, tone: long ? 'warning' : 'quiet',
        words: `Idling${span ? ` ${span}` : ''}${long ? `, past ${IDLE_MS / 60e3} minutes` : ''}` };
    }
    const off = live.engine_at ? ago(live.engine_at) : null;
    return { engine: 'off', dial: 'Off', under: off, tone: 'quiet', words: `Engine off${off ? ` ${off}` : ''}` };
  }

  // The engine's lamp, which leads its line in the number's toggletip.
  /* The newest inspection in Samsara that marked the bus unsafe and is not
     yet resolved, as `{ tone, word }`, or null. */
  const KIND_WORD = { pre: 'pre-trip', post: 'post-trip', mechanic: "mechanic's" };
  function unsafeOf(live) {
    const i = (live?.inspections ?? []).find(x => x.status === 'unsafe');
    if (!i) return null;
    const when = new Date(i.at).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    const defects = i.defects ? `, ${i.defects} defect${i.defects === 1 ? '' : 's'}` : '';
    const kind = KIND_WORD[i.kind] ? `${KIND_WORD[i.kind]} ` : '';
    return { tone: 'error', word: `Unsafe on its ${kind}inspection, ${when}${defects}` };
  }
  // The maintenance Samsara counts overdue, as `{ tone, word }`, or null.
  function overdueOf(live) {
    const late = (live?.due ?? []).filter(d => d.status === 'overdue');
    return late.length ? { tone: 'warning', word: late.map(d => `${d.title}: ${d.words.toLowerCase()}`).join('. ') } : null;
  }
  const lampOf = live => (live?.fault === 'stop' ? { tone: 'error', icon: ALERT_ICON.error, word: 'Engine stop lamp on' }
    : live?.fault === 'check' ? { tone: 'warning', icon: ALERT_ICON.warning, word: 'Engine warning lamp on' } : null);

  // The state: its reading over its unit, mph or how long, or beside it on
  // one row, in the primary ink while the engine runs, green moving, amber
  // in the warning tone, quiet with the engine off or no signal.
  function dial(live, state) {
    const box = el('span', `scheduler-row-head__dial scheduler-row-head__dial--${state.tone}${running(live) ? ' scheduler-row-head__dial--running' : ''}`);
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', state.words);
    const figure = /^\d+$/.test(state.dial);
    const speed = el('span', figure ? 'scheduler-row-head__speed' : 'scheduler-row-head__speed scheduler-row-head__speed--word');
    speed.append(el('span', null, state.dial));
    const under = figure ? 'mph' : state.under;
    if (under) speed.appendChild(el('span', 'scheduler-row-head__under', under));
    box.appendChild(speed);
    if (state.engine === 'none') {
      box.appendChild(el('span', 'scheduler-row-head__no-signal', 'No signal'));
    }
    return box;
  }

  // The fuel: a gauge of four blocks and its percent, grey until low or
  // critical.
  function fuelReadout(pct) {
    const box = el('span', 'scheduler-row-head__fuel');
    const lv = levelOf(pct, FUEL);
    if (lv) box.dataset.level = lv;
    // The gauge is lit in quarters, to the nearest, as a fuel gauge reads, and one while any fuel is left.
    const tank = Math.max(0, Math.min(100, pct ?? 0));
    box.style.setProperty('--scheduler-tank-lit', String(tank > 0 ? Math.max(1, Math.round(tank / 25)) : 0));
    const pump = svgUse('#r-gas-station--tint', '16', '0 0 32 32');
    pump.classList.add('scheduler-row-head__fuel-icon');
    const percent = el('span', 'scheduler-row-head__fuel-pct', pct == null ? '–' : String(pct));
    if (pct != null) percent.appendChild(el('span', 'scheduler-row-head__fuel-unit', '%'));
    box.append(pump, el('span', 'scheduler-row-head__fuel-meter'), percent);
    return box;
  }

  // The fuel's tank: its readout, and its words for a screen reader.
  function fuelLevel(pct, stale = false) {
    const lv = levelOf(pct, FUEL);
    const g = el('span', 'scheduler-row-head__level');
    if (lv) g.dataset.level = lv;
    g.dataset.tank = FUEL.letter;
    const name = stale ? 'Last reported fuel' : FUEL.word;
    const words = pct == null ? `${name} not read yet` : `${name} ${pct}%${lv === 'critical' ? ', critical' : lv === 'low' ? ', low' : ''}`;
    g.setAttribute('role', 'img');
    g.setAttribute('aria-label', words);
    g.appendChild(fuelReadout(pct));
    return g;
  }

  // The inspection's state, as the Fleet page words it.
  function inspection(bus) {
    const v = String(bus.inspection_exp ?? '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
    const [y, m, d] = v.split('-').map(Number);
    const when = new Date(y, m - 1, d);
    const now = new Date();
    const n = Math.round((when - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / DAY);
    const plural = k => `${k} day${k === 1 ? '' : 's'}`;
    return {
      // "Nov 18": the column has no room for a year, which the title gives.
      short: when.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      soon: n <= WARN_DAYS,
      words: n < 0 ? `Inspection expired ${plural(-n)} ago` : n === 0 ? 'Inspection expires today'
        : `Inspection expires ${n <= WARN_DAYS ? `in ${plural(n)}` : when.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`,
    };
  }

  // The papers the Fleet page compares, and the words it gives them.
  // Each paper's field and its word.
  const PAPERS = [['insurance_exp', 'Insurance'], ['registration_exp', 'Registration'], ['inspection_exp', 'Inspection']];
  /* Each paper that expires within WARN_DAYS or has expired, the soonest
     first: `{ tone, words }`, tone `error` once expired. */
  function papersOf(bus, today = new Date(new Date().setHours(0, 0, 0, 0))) {
    const out = [];
    for (const [field, word] of PAPERS) {
      const v = String(bus?.[field] ?? '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) continue;
      const [y, m, d] = v.split('-').map(Number);
      const n = Math.round((new Date(y, m - 1, d) - today) / DAY);
      if (n > WARN_DAYS) continue;
      const plural = k => `${k} day${k === 1 ? '' : 's'}`;
      out.push({ n, tone: n < 0 ? 'error' : 'warning',
        words: n < 0 ? `${word} expired ${plural(-n)} ago` : n === 0 ? `${word} expires today` : `${word} expires in ${plural(n)}` });
    }
    return out.sort((a, b) => a.n - b.n).map(({ tone, words }) => ({ tone, words }));
  }

  /* The kit's marks this draws, the papers' one mark in the worst tone and
     the engine's lamp, each with its words on its label, or none. `late`
     is `{ words }`. */
  function drawMarks(head, papers, lamp, live, unsafe = null, late = null, state = null) {
    const top = head.querySelector(':scope > .scheduler-row-head__top');
    if (!top) return;
    let kit = top.querySelector(':scope > .scheduler-row-head__kit');
    kit?.querySelectorAll(':scope > :is(.scheduler-row-head__papers, .scheduler-row-head__lamp, .scheduler-row-head__unsafe, .scheduler-row-head__def, .scheduler-row-head__overdue, .scheduler-row-head__late, .scheduler-row-head__state)').forEach(m => m.remove());
    const def = live?.def != null ? levelOf(live.def, DEF) : null;
    const overdue = overdueOf(live);
    const marks = [];
    if (papers.length) {
      const error = papers.some(p => p.tone === 'error');
      marks.push(['scheduler-row-head__papers', error ? 'error' : 'warning', ALERT_ICON[error ? 'error' : 'warning'],
        papers.map(p => p.words).join('. ')]);
    }
    if (lamp) marks.push(['scheduler-row-head__lamp', lamp.tone, '#i-car--front', [lamp.word, ...(live?.faults ?? [])].join('. ')]);
    if (unsafe) marks.push(['scheduler-row-head__unsafe', unsafe.tone, ALERT_ICON.error, unsafe.word]);
    if (overdue) marks.push(['scheduler-row-head__overdue', 'warning', ALERT_ICON.warning, overdue.word]);
    if (late) marks.push(['scheduler-row-head__late', 'warning', ALERT_ICON.warning, late.words]);
    // Speeding or idling too long.
    if (state?.tone === 'warning') marks.push(['scheduler-row-head__state', 'warning', ALERT_ICON.warning, state.words]);
    if (def === 'low' || def === 'critical') marks.push(['scheduler-row-head__def', def === 'critical' ? 'error' : 'warning',
      def === 'critical' ? ALERT_ICON.error : ALERT_ICON.warning, `DEF ${live.def}%, ${def}`]);
    if (!marks.length) {
      if (kit && !kit.childElementCount) kit.remove();
      markHead(head);
      return;
    }
    if (!kit) top.appendChild(kit = el('div', 'scheduler-row-head__kit'));
    // The worst first in the kit, before data.js's out-of-service mark.
    marks.sort((a, b) => (a[1] === b[1] ? 0 : a[1] === 'error' ? -1 : 1)).reverse();
    for (const [cls, tone, icon, words] of marks) {
      const mark = el('span', cls);
      mark.dataset.tone = tone;
      mark.setAttribute('role', 'img');
      mark.setAttribute('aria-label', words);
      mark.appendChild(svgUse(icon, '16', '0 0 32 32'));
      kit.prepend(mark);
    }
    markHead(head);
  }

  /* Where the bus is, as the tile's third line says it: `{ words, yard }`,
     `Yard` within a quarter mile of the yard and otherwise its town as a
     bar names a destination, bar.js's placeName, the home state dropped and
     any other kept, "Dallas" or "Marksville, LA", and a county, which
     Samsara names on the open road, as "Co.", "Atascosa Co.", so it fits
     the tile, the tip keeping its whole name; null where Samsara gives
     neither. */
  function placeOf(live, yard) {
    if (!live || live.waiting) return null;
    if (window.SchedulerRoad.awayFrom(yard, live) === false) return { words: 'Yard', yard: true };
    const town = live.place ? window.SchedulerBar.placeName(townOf(live.place)).replace(/ County\b/, ' Co.') : '';
    return town ? { words: town, yard: false } : null;
  }

  function draw(head, bus, live, opts = {}) {
    const shown = live ?? (opts.waiting ? WAITING : null);
    const papers = papersOf(bus);
    const where = placeOf(shown, opts.yard ?? null);
    const key = JSON.stringify([papers, where, opts.late ?? null, !!bus.sleeper, !!bus.ada_lift, ...(shown ? [shown.waiting, shown.engine, shown.mph, shown.fuel, shown.def, shown.place, shown.fault, unsafeOf(shown)?.word, overdueOf(shown)?.word,
      shown.seen && ago(shown.seen), shown.engine_at && ago(shown.engine_at)] : [bus.inspection_exp])]);
    // Marked again either way, since a head drawn before it joined the board could not yet tell which board it is on.
    if (head.dataset.live === key) { markHead(head); return; }
    head.dataset.live = key;
    head.toggleAttribute('data-signal-lost', !!noSignal(shown));
    const lamp = lampOf(shown);
    const state = shown ? stateOf(shown) : null;
    drawMarks(head, papers, lamp, shown, unsafeOf(shown), opts.late ?? null, state);

    // What the engine is doing, for a theme that quiets a bus at rest.
    if (state) head.dataset.engine = state.engine; else delete head.dataset.engine;
    const insp = shown ? null : inspection(bus);
    /* Whether the state says something off a trip: the engine running,
       idling or speeding too long, or the signal lost. Off a trip and
       without it, app.css leaves the state's place empty, so an engine off
       says nothing; the fuel shows on every tile, since it is what the
       office tops off before a trip. */
    head.toggleAttribute('data-tells', running(shown) || state?.tone === 'warning' || !!noSignal(shown));

    head.querySelector(':scope > .scheduler-row-head__place')?.remove();
    // The place, on the tile's third line, after its pin, as the pump leads the fuel.
    if (where) {
      const line = el('span', 'scheduler-row-head__place');
      line.append(svgUse('#i-location', '16', '0 0 32 32'), el('span', 'scheduler-row-head__place-name', where.words));
      if (where.yard) line.dataset.yard = '';
      head.appendChild(line);
    }
    head.querySelector(':scope > .scheduler-row-head__equipment')?.remove();
    // The sleeper and the wheelchair lift, each its drawing, named together for a screen reader.
    const kit = window.SchedulerLegFacts.equipmentOf(bus).filter(e => TILE_KIT.includes(e.id) && e.icon);
    if (kit.length) {
      const has = el('span', 'scheduler-row-head__equipment');
      has.setAttribute('role', 'img');
      has.setAttribute('aria-label', kit.map(e => e.label).join(', '));
      has.append(...kit.map(e => svgUse(e.icon, '16', '0 0 32 32')));
      head.appendChild(has);
    }
    head.querySelector('.scheduler-row-head__body')?.remove();
    const body = el('div', 'scheduler-row-head__body');
    if (shown) {
      body.classList.add('scheduler-row-head__body--live');
      const gauges = el('div', 'scheduler-row-head__gauges');
      gauges.append(dial(shown, state));
      if (shown.fuel != null || shown.waiting) gauges.appendChild(fuelLevel(shown.fuel, state.engine === 'none'));
      body.appendChild(gauges);
    } else if (insp) {
      const line = el('span', `scheduler-row-head__line scheduler-row-head__insp${insp.soon ? ' scheduler-row-head__insp--soon' : ''}`);
      // The word goes where the inspection has one row, and the date stays.
      line.append(el('span', 'scheduler-row-head__insp-word', 'Insp'), el('span', null, insp.short));
      line.setAttribute('aria-label', insp.words);
      body.appendChild(line);
    }
    if (body.childElementCount) head.appendChild(body);

    if (opts.tip) {
      const lines = tipLines(bus, live, opts.late ?? null);
      const warnings = lines.filter(l => l.tone);
      const facts = lines.filter(l => !l.tone);
      opts.tip.querySelectorAll(':scope > :is(.scheduler-tip__live, .scheduler-tip__facts)').forEach(n => n.remove());
      const tipHead = opts.tip.querySelector('.scheduler-tip__head');
      // Each warning leads with the alert's round icon in its tone.
      const warnBox = warnings.length ? el('div', 'scheduler-tip__row scheduler-tip__live') : null;
      warnBox?.append(...warnings.map(({ words, tone }) => {
        const said = el('div', `scheduler-tip__lamp scheduler-tip__lamp--${tone}`, words);
        said.prepend(svgUse(ALERT_ICON[tone], '16', '0 0 32 32'));
        return said;
      }));
      // Each fact is its label over a short value, the town a link to the bus on the Live map.
      const factBox = facts.length ? el('dl', 'scheduler-tip__row scheduler-tip__facts') : null;
      for (const f of facts) {
        const value = el('dd', null);
        if (f.place && bus.id != null) {
          const a = el('a', 'rux--link', f.words);
          a.href = `live.html?show=${encodeURIComponent(bus.id)}`;
          a.title = f.place;
          value.appendChild(a);
        } else value.textContent = f.words;
        factBox.append(el('dt', null, f.label), value);
      }
      tipHead?.after(...[warnBox, factBox].filter(Boolean));
    }
  }

  /* AN ALERT ON A BUS IS A DRAWING IN ITS COLOUR, AND ITS WORDS ARE THE TIP'S,
     docs/board-layout.md's alert rule. On the Mac's tile each kind of the
     bus's own alerts has its sign at the number's line end, SIGNS: the
     document for its papers and the engine for what is wrong with the bus
     itself, each in the colour of its kind's worst mark, red or yellow,
     and the bus's drawing stays plain. On a phone's narrow column, which
     has no room for them, the bus's drawing wears its --dot twin, red
     while a mark in the kit is red, else yellow, maintenance overdue
     raising none. The marks themselves are
     not drawn on the tile but stay for a screen reader, each with its
     words, and the tip says them all. The drawing holds both names, so
     data.js's out-of-service mark swaps it too. */
  function iconEl(plain, dot) {
    const svg = svgUse(plain, '16', '0 0 32 32');
    Object.assign(svg.dataset, { plain, dot });
    return svg;
  }
  const rankOf = m => (m.dataset.tone === 'error' ? 2 : 1);
  function markHead(head) {
    const marks = [...head.querySelectorAll('.scheduler-row-head__kit > *')];
    const worst = marks.filter(m => !m.classList.contains(UNDOTTED)).reduce((w, m) => (!w || rankOf(m) > rankOf(w) ? m : w), null);
    const tone = !worst ? null : rankOf(worst) === 2 ? 'error' : 'warning';
    const svg = head.querySelector('.scheduler-row-head__num > svg[data-dot]');
    if (svg) {
      const dot = tone && !!head.closest?.('[data-board="compact"]');
      svg.firstChild.setAttribute('href', dot ? svg.dataset.dot : svg.dataset.plain);
      if (dot) svg.dataset.tone = tone; else delete svg.dataset.tone;
    }
    const top = head.querySelector(':scope > .scheduler-row-head__top');
    let signs = top?.querySelector(':scope > .scheduler-row-head__signs');
    const drawn = SIGNS.map(([icon, classes]) => {
      const mine = marks.filter(m => classes.some(c => m.classList.contains(c)));
      if (!mine.length) return null;
      const sign = svgUse(icon, '16', '0 0 32 32');
      sign.dataset.tone = mine.some(m => rankOf(m) === 2) ? 'error' : 'warning';
      return sign;
    }).filter(Boolean);
    if (!drawn.length) { signs?.remove(); return; }
    if (!signs) {
      signs = el('span', 'scheduler-row-head__signs');
      // The kit's marks say it to a screen reader, each in full.
      signs.setAttribute('aria-hidden', 'true');
      top.appendChild(signs);
    }
    signs.replaceChildren(...drawn);
  }


  // A place as its town and state: "4910 East Chase, Baytown, TX, 77521" is "Baytown, TX".
  const townOf = place => {
    const parts = String(place).split(',').map(p => p.trim()).filter(Boolean);
    if (/^\d{5}(-\d{4})?$/.test(parts.at(-1) ?? '')) parts.pop();
    return parts.slice(-2).join(', ');
  };

  /* The lines the number's toggletip adds, warnings first, each
     `{ words, tone }` with the tone `warning` or `error`, each led by the
     alert's round icon in its tone: an engine lamp, an unsafe inspection, a bar not out
     past its yard-out, `late`, papers expiring within WARN_DAYS,
     maintenance overdue, a bus speeding or idling too long. Then the facts,
     each `{ label, words }` on a short row of its own: what it is doing now
     and when it was seen, the town it is in, its fuel and DEF, its miles,
     and an inspection further off. */
  function tipLines(bus, live, late = null) {
    const papers = papersOf(bus);
    const notOut = late ? { words: late.words, tone: 'warning' } : null;
    const insp = inspection(bus);
    // An inspection further off than WARN_DAYS is a fact, not an alert; a nearer one is among the papers.
    const later = !papers.length && insp ? { label: 'Inspection', words: insp.words.replace(/^Inspection expires /, '') } : null;
    if (!live) return [notOut, ...papers, later].filter(Boolean);
    const state = stateOf(live);
    const lamp = lampOf(live);
    const toned = found => (found ? { words: found.word, tone: found.tone } : null);
    const seen = live.seen && state.engine !== 'none' ? `seen ${ago(live.seen)} ago` : null;
    return [
      lamp ? { words: [lamp.word, ...(live.faults ?? [])].join(' · '), tone: lamp.tone } : null,
      toned(unsafeOf(live)),
      notOut,
      ...papers,
      toned(overdueOf(live)),
      state.tone === 'warning' ? { words: state.words, tone: 'warning' } : null,
      state.tone === 'warning' ? (seen ? { label: 'Now', words: seen.replace(/^s/, 'S') } : null)
        : { label: 'Now', words: [state.words, seen].filter(Boolean).join(' · ') },
      live.place ? { label: 'Where', words: townOf(live.place), place: live.place } : null,
      live.fuel != null || live.def != null
        ? { label: 'Fuel', words: [live.fuel != null ? `${live.fuel}%` : null, live.def != null ? `DEF ${live.def}%` : null].filter(Boolean).join(' · ') } : null,
      live.odometer != null ? { label: 'Miles', words: live.odometer.toLocaleString() } : null,
      later,
    ].filter(Boolean);
  }
  // The same lines as words alone, a fact's label before it.
  const tipOf = (bus, live) => tipLines(bus, live).map(line => (line.label ? `${line.label}: ${line.words}` : line.words));

  window.SchedulerBusHead = { draw, iconEl, markHead, tipOf, tipLines, stateOf, placeOf, papersOf, unsafeOf, overdueOf, FUEL, DEF, SPEEDING, IDLE_MS, WARN_DAYS };
})();
