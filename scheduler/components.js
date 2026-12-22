/* ==========================================================================
   Rux Scheduler — COMPONENTS, the page of every state a bar can be in
   --------------------------------------------------------------------------
   Draws components-data.js's invented samples with the board's own code:
   each bar by bar.js, and a bus out on its trip by road-bar.js from what
   live-trip.js says of it. So a change to the board shows here at once.

   Each sample is a board of its own a few days wide, a bus to a row, under
   its name and a sentence saying what it shows. Above them, Motion, the
   board are the view menu's, opening as the board was last left and
   changing only this page: Motion is `data-motion` on the page and the
   compact board `data-board`. The theme is the account's, from the header, as on the board.
   A sample that plays once has a button to play it again, drawn afresh.
   A sample with a tip draws, under its bar, what a press on the bar opens,
   by trip-tips.js or the phone's trip screen by trip-sheet.js, each handed
   the sample in place of the board.
   The last section, Bus drawings, is the fleet's own: each active bus from
   the database as its tile on the board, rux's side view standing at its
   foot where the board will stand it, and the Live map's eight views, all
   painted by bus-paint.js with the figures picked above them, which start
   at its LOOK and change nothing outside the page, to tune the paint rule.
   ========================================================================== */
(() => {
  'use strict';

  const root = document.getElementById('scheduler-components');
  if (!root) return;
  const Bar = window.SchedulerBar;
  const RoadBar = window.SchedulerRoadBar;
  const Live = window.SchedulerLiveTrip;
  const Tips = window.SchedulerTripTips;
  const Sheet = window.SchedulerTripSheet;
  const BusHead = window.SchedulerBusHead;
  const { legsOf, assignLanes, legByKey, legKeyOfVehicle } = window.SchedulerWeek;
  const page = root.closest('.scheduler-page') ?? root;
  const Vehicles = window.SchedulerVehicles;
  // A sprite icon at 16px, as the board draws its marks.
  const icon = href => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '16'); svg.setAttribute('height', '16');
    svg.setAttribute('viewBox', '0 0 32 32'); svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', href);
    svg.appendChild(use);
    return svg;
  };

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // Each sample's board, dressed for a full board or a compact one as data.js dresses the board's.
  const { dress } = window.SchedulerView;
  const MOTIONS = ['full', 'calm', 'off'];
  /* The board's view as it was last left, read and never written, so the
     page opens as the board looks and changing it here changes nothing
     there. */
  const view = { compact: false,
    motion: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'calm' : 'full' };
  try {
    const saved = JSON.parse(localStorage.getItem('scheduler.view') || '{}');
    if (MOTIONS.includes(saved.motion)) view.motion = saved.motion;
  } catch { /* no storage: the defaults stand */ }

  /* What the board hands bar.js for one sample bar: the trip, its leg, the
     bus's assignment on that leg, or none for a bar in the No bus row, and
     where it sits in the sample's days. */
  function placed(spec) {
    const assigns = (spec.trip.trip_assignments || []).filter(a => (a.leg || 'outbound') === spec.leg)
      .sort((x, y) => (x.position ?? 0) - (y.position ?? 0));
    const assign = 'assign' in spec ? spec.assign : assigns[spec.slot] ?? null;
    // The leg as its bus's route runs it, or its first route for a bar with no bus.
    const leg = legByKey(spec.trip, legsOf(spec.trip).find(l => l.leg === spec.leg)?.key, assign?.route_id ?? null);
    return {
      // A sample's rows run in slot order, so its slot counts its buses down the board.
      spec, trip: spec.trip, leg, slot: spec.slot, nth: (spec.slot ?? 0) + 1,
      assign,
      place: { start: spec.start, span: spec.span, fromPrev: !!spec.fromPrev, toNext: !!spec.toNext },
    };
  }

  // What bar.js handed back for each bar drawn, and the sample's bar it was drawn from.
  const drawnBars = new WeakMap();
  function barOf(b, data) {
    const { spec } = b;
    const { bar, facts } = Bar.draw(b, {
      driversById: data.driversById, busesById: data.busesById, statuses: data.statuses, partnersById: data.partnersById,
      saving: () => !!spec.state?.saving,
      // Seats as the full board draws them, buttons that fill each one.
      seatButtons: true,
    });
    if (spec.state?.pressed) bar.setAttribute('aria-current', 'true');
    for (const c of spec.state?.classes ?? []) bar.classList.add(c);
    if (spec.live) {
      const { bus, look, drivers } = spec.live;
      // A sample out is seen out, its bus away from the yard, unless it says otherwise.
      RoadBar.draw(bar, bus, { next: look.next, said: Live.saidOf(look), driverOf: id => drivers.find(d => d.driver_id === id) ?? null, seen: spec.live.seen ?? true });
    }
    if (spec.marks === 'seats') seatsOn(bar, Bar.stageOf(b.trip, b.leg));
    if (MARKS[spec.marks]) linesOn(bar, MARKS[spec.marks]());
    // Parts of other bars, each drawn as the board draws it and taken from it.
    if (Array.isArray(spec.marks)) linesOn(bar, spec.marks.map(line => line.map(({ of, take, said }) => {
      const part = barOf(placed(of), data).querySelector(take);
      if (said) part.title = said;
      return part;
    })));
    // A bar standing for a trip state says which, over its marks.
    if (spec.named) bar.prepend(el('div', 'scheduler-bar__row scheduler-components__state rux--type-heading-compact-01', spec.named));
    drawnBars.set(bar, { spec, facts });
    return bar;
  }

  /* EVERY SEAT MARK A TRIP STATE SHOWS, laid on its bar in place of its
     four lines, one line to each kind of mark, each from the code that
     draws it on the board, so a change there shows here. Every seat wears
     the same marks, its label saying its role. Before the vehicle leaves,
     `stage` null: bar.js's empty seat's plus and each answer's circle, a
     partner's two among them. While it is out:
     road-bar.js's driver in another vehicle and one riding another of the
     trip's, each duty square it draws after a name, and the partner's check
     out. Once back: bar.js's outline check, a driver's and a partner's.
     A partner wears a driver's answers, so its words join theirs. Each mark has
     its words under it, and a mark two states share is laid once, its words
     naming each. */
  function seatsOn(bar, stage) {
    const { DRIVER_STATUSES } = window.SchedulerLegFacts;
    const seat = (role, more = {}) => ({ role, label: '', ...more });
    const answers = role => [
      [Bar.crewGlyph(seat(role, { needed: true }), null), 'Seat to fill'],
      ...DRIVER_STATUSES.map(status => [Bar.crewGlyph(seat(role, { status }), null) ?? Bar.answerMark(seat(role, { status }), null), status.label]).filter(([g]) => g),
    ];
    const mark = value => DRIVER_STATUSES.find(s => s.value === value).mark;
    const lines = {
      out: [[[RoadBar.AWAY, 'In another vehicle'], [RoadBar.RIDING, 'Riding another of the trip\'s vehicles']],
        Object.keys(RoadBar.STATES).map(key => [RoadBar.stateEl(key)]),
        [[mark('confirmed'), 'Partner confirmed, on the trip']]],
      back: [[[Bar.doneMark(), 'Complete, a driver or a partner']]],
    }[stage] ?? [[...answers('driver'), [mark('pending-response'), 'Partner not confirmed'], [mark('confirmed'), 'Partner confirmed']]];
    bar.replaceChildren(...lines.map(line => {
      const row = el('div', 'scheduler-bar__row scheduler-components__marks');
      const laid = new Map();
      for (const [g, said] of line) {
        // A state is drawn whole, its words its own.
        if (g instanceof Element) { row.appendChild(worded(g, said ?? g.title)); continue; }
        const key = `${g.href}|${g.badge ?? ''}`;
        const mark = laid.get(key) ?? el('span', 'scheduler-crew__mark');
        const words = mark.title ? `${mark.title} · ${said}` : said;
        mark.setAttribute('aria-label', words);
        mark.title = words;
        if (laid.has(key)) { mark.parentElement.lastChild.textContent = words; continue; }
        laid.set(key, mark);
        mark.setAttribute('role', 'img');
        mark.appendChild(Bar.glyphEl({ box: '0 0 32 32', indicator: null, ...g }));
        row.appendChild(worded(mark, words));
      }
      return row;
    }));
  }

  // A mark with its words under it, for a mark that is only an icon.
  const worded = (mark, words) => {
    const box = el('span', 'scheduler-components__mark');
    box.append(mark, el('span', 'scheduler-components__word rux--type-label-01', words));
    return box;
  };

  /* EVERY MARK OF A KIND, each made by the bar.js function the board
     makes it with, one line to each kind, a mark that is only an icon
     paired with its words:
     - alerts, the destination row's end: Updates' mark with no update and
       with the newest one's age, then with its dot, red for a mistake and
       yellow for a problem or another need; a trip back
       with nothing paid; and a cancelled trip's tag;
     - tags, after the destination's name and at its row's end: the way a
       leg goes, one way, a split's drop-off and its pickup; which leg it
       is, alone and with its way; and a trip back's billing. */
  const MARKS = {
    alerts: () => {
      const latest = { kind: 'note', actor_name: 'Dana', body: 'Pickup moved to the gym doors', created_at: new Date(Date.now() - 3 * 3600e3).toISOString() };
      return [
        [[Bar.chatTag(null), 'No updates'], [Bar.chatTag(latest), 'Newest update\'s age']],
        [[Bar.chatTag(latest, { tone: 'error', words: 'A vehicle that does not fit · Driver missing', count: 2 }), 'Mistake'],
          [Bar.chatTag(latest, { tone: 'warning', words: 'A driver said no', count: 1 }), 'Problem'],
          [Bar.chatTag(latest, { tone: 'warning', name: 'Other needs', words: 'Itinerary missing · PO, deposit or payment pending', count: 2 }), 'Other needs']],
        [[Bar.chatTag(latest, Bar.closeAlert({ asks: ['covered'] })), 'Back, nothing paid'], [Bar.cancelledTag(), 'Cancelled']],
      ];
    },
    tags: () => [
      [[Bar.tagsEl({ kind: 'one way', number: 1, legs: 1 }), 'One way'], [Bar.tagsEl({ kind: 'drop-off', number: 1, legs: 2, split: true }), 'Drop-off'],
        [Bar.tagsEl({ kind: 'pickup', number: 2, legs: 2, split: true }), 'Pickup']],
      [[Bar.tagsEl({ kind: null, number: 2, legs: 3 }), 'Which leg'], [Bar.tagsEl({ kind: 'one way', number: 2, legs: 3 }), 'Which leg and its way']],
      [[Bar.billedTag({ invoice_number: '4107' }, { paid: false }), 'Back, invoiced'], [Bar.billedTag({}, { paid: true }), 'Back, paid in full']],
    ],
  };
  /* Lines of marks laid on a bar in place of its own, each named in its
     tooltip, and one given words, `[mark, words]`, with them under it. */
  function linesOn(bar, lines) {
    bar.replaceChildren(...lines.map(line => {
      const row = el('div', 'scheduler-bar__row scheduler-components__marks');
      for (const item of line) {
        const [mark, words] = Array.isArray(item) ? item : [item];
        mark.title ||= mark.querySelector('[title]')?.title || mark.getAttribute('aria-label') || '';
        row.appendChild(words ? worded(mark, words) : mark);
      }
      return row;
    }));
  }

  /* The bar menu's actions as the trip's screen draws them, their words and
     icons as data.js's menu has them; on this page a press does nothing.
     Move to vehicle says the office's word as it is when drawn. */
  const ACTIONS = Object.fromEntries([
    ['itinerary', 'Upload itinerary', 'Itinerary', '#i-upload'],
    ['move', () => `Move to ${Vehicles.word(1)}`, () => Vehicles.word(1, { capital: true }), '#i-bus'],
    ['driver', 'Change driver', 'Driver', '#i-user'],
  ].map(([id, label, short, icon]) => [id, {
    id, get label() { return typeof label === 'function' ? label() : label; },
    get short() { return typeof short === 'function' ? short() : short; }, icon, blocked: () => null,
  }]));

  /* What a tip reads from the board, trip-tips.js's `board`, answered from
     the sample: its drivers, buses and answers, its bar's facts, its bus out
     as components-data.js wrote it, and the updates open as `tip.editor`
     says. No other trip stands near it, no photo is signed and no staff are
     read, so a seat clashes with nothing and a face is its initial; what
     stands in the way is only a sample's own, such as a partner's paper. A
     sample holds no files. */
  function tipBoard(sample, data) {
    return {
      driversById: data.driversById, busesById: data.busesById, statuses: data.statuses, partnersById: data.partnersById,
      facts: bar => drawnBars.get(bar)?.facts ?? null,
      road: bar => {
        const look = drawnBars.get(bar)?.spec.live?.look;
        return look ? { bus: look.bus, next: look.next, said: Live.saidOf(look) } : null;
      },
      seat: (bar, role) => {
        const { trip } = drawnBars.get(bar).spec;
        const assign = trip.trip_assignments.find(a => String(a.id) === bar.dataset.assignmentId);
        return assign ? { trip, assign, role, range: legByKey(trip, legKeyOfVehicle(trip, assign)) } : null;
      },
      standing: (trip, leg) => window.SchedulerClashes.standing(trip, leg, { trips: [], off: [], oos: [] }, data),
      near: () => null,
      photo: () => Promise.resolve(''),
      staff: () => null,
      editor: () => ({ opened: false, editing: null, quick: null, ...sample.tip.editor }),
      map: {},
      section: sample.tip.section ?? '',
      action: id => ACTIONS[id],
      files: () => [],
    };
  }

  /* The tip in the board's own frame, as data.js draws it: a tip in
     Carbon's toggletip container, or the trip's screen. */
  function tipOf(sample, board, data) {
    const bar = board.querySelector('.scheduler-bar');
    const { trip } = drawnBars.get(bar).spec;
    const { kind } = sample.tip;
    const said = tipBoard(sample, data);
    if (kind === 'card' || kind === 'route') {
      const frame = el('div', `${Tips.CONTAINER} scheduler-components__tip`);
      const tip = kind === 'card' ? Tips.card(trip, bar, said) : Tips.route(trip, bar, said);
      frame.appendChild(Tips.surface(tip));
      return frame;
    }
    const frame = el('div', 'scheduler-bar-shortcuts scheduler-components__tip');
    frame.toggleAttribute('data-card', true);
    frame.toggleAttribute('data-docked', true);
    frame.append(...Sheet.draw(trip, bar, said));
    return frame;
  }

  /* A bus's tile as the board draws it, its drawing and number on line 1,
     then bus-head.js's place, alert, readings and kit. `yard` is the yard's
     point, and `out` a bus seen out on its trip, whose card is green. */
  function tileOf(head, bus, live, { yard = null, out = false } = {}) {
    const top = el('div', 'scheduler-row-head__top');
    // A button, as the board's number is the button of its tip.
    const num = el('button', 'scheduler-row-head__num');
    num.type = 'button';
    /* A vehicle of a later type than the coach wears its type's drawing in
       its number's place, as data.js draws it. */
    const typeIcon = Vehicles.iconOf(bus.type);
    if (typeIcon && typeIcon !== Vehicles.ICONS.coach.href) num.append(BusHead.iconEl(typeIcon, Vehicles.dotOf(bus.type)));
    else {
      const icon = BusHead.iconEl('#r-coach--side--filled', '#r-coach--side--filled--dot');
      icon.classList.add('scheduler-row-head__num-icon');
      num.append(icon, String(bus.number));
    }
    top.append(num);
    head.appendChild(top);
    head.dataset.busId = bus.id;
    head.title = [bus.number, `${bus.capacity} pax`, bus.type].join(' · ');
    head.toggleAttribute('data-on-trip', out);
    BusHead.draw(head, bus, live, { yard });
  }

  function boardOf(sample, data) {
    // A sample of the Mac's vehicle tile is drawn on a board of the Mac's own kind.
    const board = el('div', `scheduler-week scheduler-components__board${sample.tiles ? ' scheduler-week--scroll' : ''}${sample.bare ? ' scheduler-components__board--bare' : ''}`);
    board.style.setProperty('--scheduler-days', sample.days);
    const grid = el('div', 'scheduler-grid');
    for (const r of sample.rows) {
      const none = r.head === 'No vehicle';
      const row = el('div', `scheduler-row${none ? ' scheduler-row--unassigned' : r.partner ? ' scheduler-row--partner' : ''}`);
      const head = el('div', 'scheduler-row-head');
      if (r.bus) tileOf(head, data.busesById.get(r.bus), r.live, r);
      else {
        // A partner's and the unassigned row's tiles, as data.js draws them: the name, and the partner's mark or the vehicles still wanting one.
        const top = el('div', 'scheduler-row-head__top');
        top.appendChild(r.partner ? window.SchedulerLegFacts.partnerHeadEl(r.head) : el('div', 'scheduler-row-head__num', none ? `No\n${Vehicles.word(1)}` : r.head));
        head.appendChild(top);
      }
      if (none) {
        head.title = `Trips with no ${Vehicles.word(1)} yet`;
        head.dataset.unassigned = '';
        const open = el('span', 'scheduler-row-head__open');
        open.setAttribute('role', 'img');
        open.setAttribute('aria-label', `${r.bars.length} ${r.bars.length === 1 ? 'place' : 'places'} with no ${Vehicles.word(1)} yet`);
        open.append(icon('#r-bus--alert'), el('span', 'scheduler-row-head__open-count', String(r.bars.length)));
        open.hidden = !r.bars.length;
        head.appendChild(open);
      }
      if (r.partner) {
        head.title = `${r.head}, a partner covering ${Vehicles.word(2)} with its own ${Vehicles.word(1)} and driver`;
        head.dataset.partner = r.head;
        const mark = el('span', 'scheduler-row-head__partner');
        mark.appendChild(icon('#i-collaborate'));
        head.appendChild(mark);
      }
      const track = el('div', 'scheduler-track');
      const bars = r.bars.map(placed);
      track.style.setProperty('--scheduler-lanes', assignLanes(bars));
      for (const b of bars) track.appendChild(barOf(b, data));
      row.append(head, track);
      grid.appendChild(row);
    }
    board.appendChild(grid);
    dress(board, view.compact);
    return board;
  }

  function sampleOf(sample, data, where) {
    const figure = el('figure', `scheduler-components__sample${sample.wide ? ' scheduler-components__sample--wide' : ''}`);
    const caption = el('figcaption', 'scheduler-components__caption');
    caption.append(el('span', 'scheduler-components__name rux--type-heading-compact-01', sample.name),
      el('span', 'scheduler-components__note rux--type-body-compact-01', sample.note));
    const board = boardOf(sample, data);
    figure.append(caption, board);
    if (sample.tip) figure.appendChild(tipOf(sample, board, data));
    if (sample.replay) {
      const again = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm scheduler-components__again', 'Play again');
      again.type = 'button';
      again.dataset.where = where;
      caption.appendChild(again);
    }
    return figure;
  }

  function draw() {
    const data = window.SchedulerComponentsData.build();
    const nav = el('nav', 'scheduler-components__nav');
    nav.setAttribute('aria-label', 'Component sections');
    for (const section of data.sections) {
      const link = el('a', 'rux--link', section.title);
      link.href = `#scheduler-components-${section.id}`;
      nav.appendChild(link);
    }
    const out = [nav];
    data.sections.forEach((section, s) => {
      const box = el('section', 'scheduler-components__section');
      box.setAttribute('aria-labelledby', `scheduler-components-${section.id}`);
      const title = el('h2', 'rux--type-heading-03', section.title);
      title.id = `scheduler-components-${section.id}`;
      const list = el('div', 'scheduler-components__samples');
      section.samples.forEach((sample, i) => list.appendChild(sampleOf(sample, data, `${s}:${i}`)));
      box.append(title, el('p', 'rux--type-body-01 scheduler-components__intro', section.intro), list);
      out.push(box);
    });
    root.replaceChildren(...out);
  }

  // ── Bus drawings ──────────────────────────────────────────────────────────
  const Paint = window.SchedulerBusPaint;
  const VIEWS = ['bus-1-up', 'bus-2-up-right', 'bus-3-right', 'bus-4-down-right', 'bus-5-down'];
  // A reading for the tile, so it shows its state as on the board.
  const RESTING = () => ({ engine: 'off', mph: 0, fuel: 75, engine_at: new Date(Date.now() - 2 * 3600e3).toISOString() });
  const lookFrom = inputs => {
    const look = { ...Paint.LOOK };
    for (const input of inputs) {
      const key = input.dataset.look;
      look[key] = input.type === 'color' ? input.value : key === 'floor' ? Number(input.value) || 0 : (Number(input.value) || 0) / 100;
    }
    return look;
  };
  const sayLook = look => [`lift ${look.floor}`, `side ${Math.round(look.side * 100)}%`, `front and back ${Math.round(look.end * 100)}%`,
    `roof details ${Math.round(look.detail * 100)}%`, `glass and tyres ${look.black}`, `hubs ${look.hub}`].join(' · ');

  async function drawBuses(client) {
    const [{ data: buses }, side, ...views] = await Promise.all([
      client.from('buses').select('id,number,capacity,type,status,sort_order,ada_lift,sleeper,equipment,color,insurance_exp,registration_exp,inspection_exp')
        .eq('status', 'active').order('sort_order'),
      Paint.read('bus-side'), ...VIEWS.map(Paint.read)]);
    if (!buses?.length) return;
    const data = { busesById: new Map(buses.map(b => [b.id, b])) };
    const box = el('section', 'scheduler-components__section');
    box.setAttribute('aria-labelledby', 'scheduler-components-buses');
    const title = el('h2', 'rux--type-heading-03', `${Vehicles.word(1, { capital: true })} drawings`);
    title.id = 'scheduler-components-buses';
    const controls = document.getElementById('scheduler-components-paint').content.cloneNode(true);
    const inputs = [...controls.querySelectorAll('[data-look]')];
    const figures = controls.querySelector('.scheduler-components__figures');
    const list = el('div', 'scheduler-components__buses');
    const drawn = buses.map(bus => {
      const figure = el('figure', 'scheduler-components__sample scheduler-components__bus');
      const caption = el('figcaption', 'scheduler-components__caption');
      caption.append(el('span', 'scheduler-components__name rux--type-heading-compact-01', bus.number),
        el('span', 'scheduler-components__note rux--type-body-compact-01', bus.color ?? 'No paint'));
      const board = boardOf({ tiles: true, days: 1, rows: [{ bus: bus.id, live: RESTING(), bars: [] }] }, data);
      const foot = el('span', 'scheduler-components__foot');
      foot.setAttribute('aria-hidden', 'true');
      board.querySelector('.scheduler-row-head').appendChild(foot);
      const turns = el('div', 'scheduler-components__views');
      turns.setAttribute('aria-hidden', 'true');
      const row = el('div', 'scheduler-components__drawn');
      row.append(board, turns);
      figure.append(caption, row);
      list.appendChild(figure);
      return { bus, foot, turns };
    });
    // Each view facing its way: up, the four turning right, then the three left, mirrored.
    const paint = () => {
      const look = lookFrom(inputs);
      figures.textContent = sayLook(look);
      for (const { bus, foot, turns } of drawn) {
        foot.innerHTML = Paint.painted(side, bus.color, look);
        turns.innerHTML = [0, 1, 2, 3, 4, 5, 6, 7].map(t => `<span class="scheduler-live-bus${t > 4 ? ' scheduler-live-bus--mirrored' : ''}">${Paint.painted(views[t <= 4 ? t : 8 - t], bus.color, look)}</span>`).join('');
      }
    };
    controls.querySelector('.scheduler-components__look').addEventListener('input', paint);
    controls.querySelector('.scheduler-components__look').addEventListener('change', paint);
    controls.querySelector('.scheduler-components__reset').addEventListener('click', () => {
      for (const input of inputs) {
        const v = Paint.LOOK[input.dataset.look];
        input.value = input.type === 'color' ? v : input.dataset.look === 'floor' ? v : Math.round(v * 100);
      }
      paint();
    });
    box.append(title, el('p', 'rux--type-body-01 scheduler-components__intro',
      `Every active ${Vehicles.word(1)} in its own paint: its tile with the side view at its foot, and the Live map's eight directions. The figures change this page alone.`), controls, list);
    root.appendChild(box);
    const link = el('a', 'rux--link', `${Vehicles.word(1, { capital: true })} drawings`);
    link.href = '#scheduler-components-buses';
    root.querySelector('.scheduler-components__nav')?.appendChild(link);
    paint();
  }

  // Play again: the sample drawn from fresh samples, so it starts as new.
  root.addEventListener('click', e => {
    const again = e.target.closest('.scheduler-components__again');
    if (!again) return;
    const [s, i] = again.dataset.where.split(':').map(Number);
    const data = window.SchedulerComponentsData.build();
    const old = again.closest('.scheduler-components__sample');
    old.replaceWith(sampleOf(data.sections[s].samples[i], data, again.dataset.where));
  });

  // ── The view ──────────────────────────────────────────────────────────────
  const motionSwitch = document.getElementById('scheduler-components-motion');
  const boardSwitch = document.getElementById('scheduler-components-board');
  const select = (switcher, value, key) => {
    const option = switcher?.querySelector(`[data-${key}="${value}"]`);
    if (option) window.Rux?.contentSwitcher?.select?.(switcher, option, { focus: false, silent: true });
  };
  function applyView() {
    page.dataset.motion = view.motion;
    if (view.compact) page.dataset.board = 'compact'; else delete page.dataset.board;
    if (view.compact) document.documentElement.dataset.schedulerBoard = 'compact'; else delete document.documentElement.dataset.schedulerBoard;
    for (const board of root.querySelectorAll('.scheduler-components__board')) dress(board, view.compact);
    // A bus tile spells its alert on the Mac's board and wears its dot on a phone's, so each is marked again.
    for (const head of root.querySelectorAll('.scheduler-row-head[data-bus-id]')) BusHead.markHead(head);
  }
  motionSwitch?.addEventListener('rux:content-switcher-selected', e => {
    view.motion = e.detail?.option?.dataset.motion ?? view.motion;
    applyView();
  });
  boardSwitch?.addEventListener('rux:content-switcher-selected', e => {
    view.compact = e.detail?.option?.dataset.board === 'compact';
    applyView();
  });

  /* The live card's map draws Geoapify's streets with the key the office
     keeps, so the page is drawn once it is read, or refused. */
  const client = window.Rux?.account?.client;
  Promise.resolve(client && Promise.all([window.SchedulerPlaces.init(client), Vehicles.read(client)])).finally(() => {
    draw();
    select(motionSwitch, view.motion, 'motion');
    applyView();
    if (client) drawBuses(client).then(applyView);
  });
})();
