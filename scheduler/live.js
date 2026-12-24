/* ==========================================================================
   live.js — THE LIVE MAP
   --------------------------------------------------------------------------
   live.html answers at a glance whether anything is wrong: every bus Samsara
   has is on the map, and the panel beside it opens with one line, how many
   buses are out, how many need attention and how many are on no trip, and
   when Samsara last answered.

   A bus is its drawing in its own paint, facing the way it heads, live-map.js's,
   with its number beside it. A bus out wears its trip's colour on the number,
   leaves a faint tail of where it went in the last hour, and has a tile under
   On the road. The tile says what its bar on the board says: its warnings,
   live-trip.js's, worst first, its driver with the hours they may still
   drive, its speed, and its next stop. On the way to a pickup it gives the
   spot and when the bus arrives; on the way to any other stop, only when it
   arrives, since only the spot is held to. Buses with a warning come first,
   and its number takes its worst warning's colour. A bus on no trip has a
   small grey number, and a small tile under Not on a trip. A bus Samsara has heard
   nothing fresh from since it was last seen running, which the board says
   is No signal, is faded, and says when it was last seen; a bus last seen
   with its engine off is parked, however old the reading, as samsara-now
   counts it.
   Pins too close to tell apart are one pin with every number in it.

   The map opens fitted to every bus and then stays where it is put; Show
   all fits them again. Pressing a bus, on the map or its tile, shows it:
   for a bus out, its leg, the path it has driven since it left the yard,
   its stops, filled once reached, the road on to its next stop dashed and
   on through the stops after dotted, and in the panel the board's live card
   with Call, Open trip and Google Maps, All buses going back to the list.
   live.html?show=<bus id> opens on that bus, as the board's Show on map
   does. road.js says which stop is next and when the bus gets
   there, so the map and the board always agree.

   ON A PHONE the map fills the page and the list is a sheet over it. Its
   head says the counts and always shows; it opens halfway, and a finger
   pulls it up over the map, on through the list, or down to its head, as
   does a press on the head. A bus's tile opens the bus's own screen,
   screens.js's, at `?bus=`; a bus pressed on the map is shown there with its
   leg, its tile alone in the sheet. The map is fitted to what the sheet
   leaves of it.

   samsara-now is asked once a minute while the page is in view, and the
   trips around today are read again every five minutes.
   ========================================================================== */
(() => {
  'use strict';

  const { $, el } = window.SchedulerPair;
  const pair = window.SchedulerPair.page({ list: 'buses', one: 'bus' });
  const { say } = pair;
  const Road = window.SchedulerRoad;
  const Live = window.SchedulerLiveTrip;
  const W = window.SchedulerWeek;
  const Places = window.SchedulerPlaces;
  const LiveMap = window.SchedulerLiveMap;
  const Tips = window.SchedulerTripTips;
  const { format: showPhone, dial } = window.SchedulerPhone;
  const Vehicles = window.SchedulerVehicles;

  const ASK_EVERY = 60e3;
  const TRIPS_EVERY = 5 * 60e3;
  // A pin's size, its drawing and number, near enough, so pins that would overlap are joined.
  const PIN_BOX = [64, 32];
  const TONE_RANK = { error: 0, warning: 1 };

  let client = null, road = null, map = null, slow = 0, yard = null;
  let busesById = new Map(), driversById = new Map(), legsByBus = new Map(), answer = null;
  let tripsRead = 0, asked = 0, asking = false, stopped = false;
  const phone = matchMedia('(max-width: 41.98rem)');
  // A link to a bus's screen, opened where there are no screens, shows the bus on the map.
  const asks = new URLSearchParams(location.search);
  let chosen = asks.get('show') ?? (phone.matches ? null : asks.get('bus'));
  const pins = new Map();
  let legLayer = null, trailLayer = null, fitted = false, states = [];

  const { clock, hours } = Live;
  // A driver by their first name, so their hours and the speed fit the tile.
  const short = name => String(name || '').trim().split(/\s+/)[0];
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayFrom = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  // When a bus was last heard from: the time today, the weekday before.
  const seenWords = at => (new Date(at).toDateString() === new Date().toDateString()
    ? clock(at) : new Date(at).toLocaleDateString([], { weekday: 'short' }));

  const arrivals = Road.arrivals(
    (a, b) => Places.drive(a, b).then(d => (d ? Math.round(d.min * (1 + slow / 100)) : null)),
    () => draw());

  // ── reading ─────────────────────────────────────────────────────────────
  /* A trip with its legs and routes, as trip-shape.js reads them, its crew
     and stop drives, as live-trip.js's lookOf reads them, and `ends`, an
     embed that returns nothing, which the read below tests. */
  const TRIP_COLUMNS = 'id,destination,customer,confirmed,trip_bar_color,trip_type,start_date,end_date,'
    + 'departure_time,return_time,'
    + 'trip_legs(id,leg,kind,start_date,end_date,bus_count,created_at,trip_routes(id,position,name)),'
    + 'trip_stops(id,position,leg,route_id,type,name,address,lat,lng,depart_prev,depart_prev_date,arrive,arrive_date,spot,spot_date,drive,dwell_status,relief_swaps),'
    + 'trip_assignments(id,bus_id,leg,route_id,partner_id,active_roles,self_drive,actual_yard_depart_at,actual_yard_return_at,yard_return_by,trip_drivers(id,driver_id,role,relief_number,also_on)),ends:trip_legs!inner()';

  /* Each bus's legs from yesterday to tomorrow, with when it counts as out
     on each, so a bus is matched to the leg it is out on now: a trip that
     starts by tomorrow, or as many days on as a bus can leave the yard
     before its leg, with a leg that ends, or with no end starts, since two
     days ago. A leg is named by its key, week.js's. */
  async function readTrips() {
    const from = dayFrom(-2), to = dayFrom(Math.max(1, W.AHEAD_DAYS));
    const { data, error } = await client.from('trips').select(TRIP_COLUMNS)
      .is('cancelled_at', null)
      .lte('start_date', to)
      .or(`end_date.gte.${from},start_date.gte.${from}`, { referencedTable: 'ends' });
    if (error) throw error;
    const legs = new Map();
    // Each bus on its route's span, the hours that route keeps.
    for (const trip of data || []) {
      for (const leg of W.rangesOf(trip)) {
        const span = Road.span(leg);
        if (!span) continue;
        for (const a of leg.vehicles) {
          if (!a.bus_id) continue;
          if (!legs.has(a.bus_id)) legs.set(a.bus_id, []);
          legs.get(a.bus_id).push({ trip, assign: a, leg: leg.key, span });
        }
      }
    }
    legsByBus = legs;
    tripsRead = Date.now();
  }

  // The leg a bus is inside the span of now, the latest to start of two.
  const legNow = busId => (legsByBus.get(busId) || [])
    .filter(l => l.span[0] <= Date.now() && Date.now() <= l.span[1])
    .sort((a, b) => b.span[0] - a.span[0])[0] ?? null;

  async function ask() {
    if (stopped || asking || !client || document.hidden) return;
    asking = true;
    try {
      if (Date.now() - tripsRead > TRIPS_EVERY) await readTrips();
      const since = {};
      for (const busId of legsByBus.keys()) {
        const leg = legNow(busId);
        if (leg) since[busId] = leg.span[0];
      }
      road ??= Road.live(client);
      // A bus in the yard whose return is not dated yet has its path asked whole, as the board asks it.
      const whole = states.filter(s => s.whole).map(s => s.bus.bus_id);
      answer = await road.ask(since, whole);
      say(null);
    } catch (error) {
      const status = error?.context?.status;
      if (status === 503) { stopped = true; say('info', 'Samsara is not connected', 'Its key has not been set.'); }
      else if (status === 404) { stopped = true; say('info', `No ${Vehicles.word(2)} to show`, 'This account cannot read the fleet.'); }
      else say('error', "Samsara didn't answer", 'The map asks again in a minute.');
    } finally {
      asking = false;
      asked = Date.now();
    }
    draw();
  }

  // ── what a bus is doing ─────────────────────────────────────────────────
  /* One bus as the map and the list draw it: whether it is out, its leg and
     trip, the driver at the wheel, whether its reading is old, and, out, its
     next stop and what live-trip.js warns of, as the board reads them. */
  function stateOf(bus) {
    const leg = legNow(bus.bus_id);
    const stops = leg ? Road.stopsOf(leg.trip, leg.leg, leg.assign?.route_id ?? null) : [];
    const nextFrom = leg ? Math.min(...legsByBus.get(bus.bus_id).map(l => l.span[0]).filter(at => at > leg.span[0])) : Infinity;
    // Out on its leg until it is home from it, by the board's rule.
    const home = leg ? Road.homeOf({ stops, bus, span: leg.span, yard, assign: leg.assign, drivers: answer?.drivers, nextFrom }) : null;
    const out = !!leg && Live.outOn(bus, leg.span) && !home;
    const here = bus.lat != null ? [bus.lat, bus.lng] : null;
    const wheel = bus.drivers?.find(d => d.wheel) ?? null;
    // Samsara has heard nothing fresh from a bus last seen running, as the board's No signal.
    const stale = bus.engine == null;
    const s = { bus, number: busesById.get(bus.bus_id)?.number ?? '?', out, leg: out ? leg : null, whole: !!leg && Road.wantsWhole({ bus, span: leg.span, yard, home }), here, wheel, stale, warnings: [] };
    if (!out) return s;
    s.hue = W.hueFor(leg.trip);
    s.stops = stops;
    s.next = Road.nextOn(s.stops, bus, arrivals);
    s.said = Live.saidOf(Live.lookOf({
      trip: leg.trip, assign: leg.assign, span: leg.span, bus, next: s.next,
      others: answer?.buses ?? [], numberOf: id => busesById.get(id)?.number ?? null, yard,
    }));
    s.warnings = s.said.warnings;
    s.tone = s.warnings[0]?.tone ?? null;
    return s;
  }

  const motion = b => (b.engine === 'idle' ? 'Idle' : b.engine === 'off' ? 'Off'
    : b.mph ? `${b.mph} mph` : b.mph === 0 ? 'Stopped' : b.engine === 'on' ? 'Running' : 'No reading');
  // What a bus is doing, or when it was last heard from once that is old.
  const doing = s => (s.stale ? (s.bus.seen ? `Last seen ${seenWords(Date.parse(s.bus.seen))}` : 'Not reporting') : motion(s.bus));

  // ── the map ─────────────────────────────────────────────────────────────
  /* live-map.js draws the pins and the leg, as the board's live card does.
     The tiles follow the theme, read off the page's own background. */
  let style = null;
  function styleMap() {
    const want = LiveMap.style();
    if (map && want !== style) { style = want; map.style(want); }
  }

  const paintOf = s => busesById.get(s.bus.bus_id)?.color ?? null;
  const pinOf = s => LiveMap.pinHtml({ id: s.bus.bus_id, number: s.number, paint: paintOf(s), heading: s.bus.heading, hue: s.hue,
    chosen: s.bus.bus_id === chosen, light: s.out ? LiveMap.lightOf(s.bus) : null, tone: s.tone, parked: !s.out, stale: s.stale });
  const worst = list => list.map(s => s.tone).filter(Boolean).sort((a, b) => TONE_RANK[a] - TONE_RANK[b])[0] ?? null;
  function groupOf(list) {
    const sorted = [...list].sort(byNumber);
    return LiveMap.groupHtml({
      members: sorted.map(s => ({ id: s.bus.bus_id, number: s.number, paint: paintOf(s), heading: s.bus.heading, chosen: s.bus.bus_id === chosen })),
      hue: sorted[0].hue, tone: worst(sorted), parked: !sorted[0].out, stale: sorted.every(s => s.stale),
    });
  }

  /* Every bus with a position, the buses out and those on no trip joined
     apart, each join one pin at the middle of its buses. A pin is kept by the
     buses in it, so it moves rather than being made again. */
  function drawPins() {
    const L = window.L;
    const placed = states.filter(s => s.here);
    const want = new Map();
    for (const out of [true, false]) {
      const kind = placed.filter(s => s.out === out);
      const byId = new Map(kind.map(s => [s.bus.bus_id, s]));
      const points = kind.map(s => ({ id: s.bus.bus_id, xy: (({ x, y }) => [x, y])(map.latLngToContainerPoint(s.here)) }));
      for (const ids of LiveMap.groups(points, PIN_BOX)) {
        const list = ids.map(id => byId.get(id));
        const at = [list.reduce((n, s) => n + s.here[0], 0) / list.length, list.reduce((n, s) => n + s.here[1], 0) / list.length];
        want.set(ids.slice().sort().join(' '), { list, at, html: list.length > 1 ? groupOf(list) : pinOf(list[0]) });
      }
    }
    for (const [key, pin] of pins) if (!want.has(key)) { pin.remove(); pins.delete(key); }
    for (const [key, { list, at, html }] of want) {
      let pin = pins.get(key);
      if (!pin) {
        pin = L.marker(at, { keyboard: false, riseOnHover: true,
          icon: L.divIcon({ className: 'scheduler-live-pin-box', html, iconSize: null }) }).addTo(map);
        pin.on('click', e => {
          const id = e.originalEvent?.target?.closest?.('[data-bus-id]')?.dataset.busId ?? pin.ids[0];
          choose(id);
        });
        pins.set(key, pin);
      } else {
        pin.setLatLng(at);
        if (pin.html !== html) pin.setIcon(L.divIcon({ className: 'scheduler-live-pin-box', html, iconSize: null }));
      }
      pin.ids = list.map(s => s.bus.bus_id);
      pin.html = html;
      pin.setZIndexOffset(pin.ids.includes(chosen) ? 1000 : list[0].out ? 500 : 0);
    }
  }

  // The last hour's tail of every bus out, under the pins.
  function drawTrails() {
    trailLayer?.remove();
    trailLayer = window.L.layerGroup().addTo(map);
    for (const s of states) {
      const line = s.out ? LiveMap.trailOf(s.bus.path) : [];
      if (line.length > 1) window.L.polyline(line, { className: 'scheduler-live-trail', interactive: false }).addTo(trailLayer);
    }
  }

  // A bus's leg, as live-map.js draws it.
  const legOf = s => ({ path: s.bus.path, here: s.here, stop: s.next?.stop ?? null, at: !!s.next?.at, stops: s.stops,
    reached: s.next?.where?.reached ?? -1, clock });

  // The chosen bus's leg, with the road ahead once live-map.js has it.
  function drawLeg() {
    legLayer?.remove();
    const s = states.find(x => x.out && x.bus.bus_id === chosen);
    if (!s?.next) { legLayer = null; return; }
    const leg = legOf(s);
    leg.ahead = LiveMap.ahead(s.bus.bus_id, leg, drawLeg);
    legLayer = LiveMap.drawLeg(map, leg);
  }

  // ── the panel ───────────────────────────────────────────────────────────
  // A warning as a line of its tile: its sign in its colour, its title and its few words.
  const { ALERT_ICON } = window.SchedulerLegFacts;
  function warningLine(w) {
    const line = el('span', `scheduler-live__line scheduler-live__warning scheduler-live__warning--${w.tone}`);
    line.append(window.SchedulerPair.svgUse(ALERT_ICON[w.tone], '16', '0 0 32 32'), el('span', 'scheduler-live__warning-words', `${w.title} · ${w.detail}`));
    line.title = w.sentence;
    return line;
  }

  /* The next stop as two lines: where, and when. A pickup gives its spot and
     when the bus arrives, bold once that is late; any other stop only when
     the bus arrives. A parked bus says when it leaves, where that is planned,
     in place of an arrival. */
  function nextLines(s) {
    const n = s.next;
    if (!n?.stop) return n ? [el('span', 'scheduler-live__line', '→ Yard')] : [];
    const name = n.stop.type === 'return' ? 'Yard' : n.stop.name;
    if (n.at) return [el('span', 'scheduler-live__line', `At ${name}`)];
    const lines = [el('span', 'scheduler-live__line', `→ ${name}`)];
    const when = el('span', 'scheduler-live__line scheduler-live__when');
    if (n.stop.type === 'pickup' && n.stop.due != null) when.append(`Spot ${clock(n.stop.due)}`);
    const { arrival, leaves } = Live.headingOf({ bus: s.bus, next: n });
    if (arrival != null || leaves != null) {
      if (when.childNodes.length) when.append(' · ');
      when.appendChild(el('span', n.late ? 'scheduler-live__late' : '', arrival != null ? `arrives ${clock(arrival)}` : `leaves ${clock(leaves)}`));
    }
    if (when.childNodes.length) lines.push(when);
    return lines;
  }

  /* A tile presses to its bus: on a phone its screen, elsewhere the bus on
     the map, the tile pressed while it is shown. */
  function pressTo(tile, s) {
    const id = s.bus.bus_id;
    if (!phone.matches) tile.setAttribute('aria-pressed', String(id === chosen));
    tile.addEventListener('click', () => { if (!window.SchedulerScreen.open('bus', id, tile)) choose(id); });
  }

  /* A bus out on a trip, as a tile: its number on its trip's colour, the
     destination, its warnings, the driver at the wheel with their hours,
     what the bus is doing, and its next stop. */
  function roadTile(s) {
    const item = el('li');
    const chosenNow = !phone.matches && s.bus.bus_id === chosen;
    const tile = el('button', `rux--tile rux--tile--selectable scheduler-live__tile${chosenNow ? ' rux--tile--is-selected' : ''}${s.stale ? ' scheduler-live__tile--stale' : ''}`);
    tile.type = 'button';
    pressTo(tile, s);
    const said = el('span', 'scheduler-live__said');
    said.appendChild(el('span', 'scheduler-live__dest', s.leg.trip.destination || 'Trip'));
    said.append(...s.warnings.map(warningLine));
    const who = el('span', 'scheduler-live__line');
    if (s.wheel) {
      who.append(short(s.wheel.name));
      if (s.wheel.left_ms != null) who.appendChild(el('span', `scheduler-live__hours${s.wheel.left_ms < Road.LOW_LEFT ? ' scheduler-live__hours--low' : ''}`, ` ${hours(s.wheel.left_ms)}`));
      who.append(' · ');
    }
    who.append(doing(s));
    said.append(who, ...nextLines(s));
    tile.append(el('span', `scheduler-live__num scheduler-bar--${s.hue}`, s.number), said);
    item.appendChild(tile);
    return item;
  }

  // A bus on no trip, as a small tile: its number, and what it is doing.
  function parkedTile(s) {
    const item = el('li');
    const chosenNow = !phone.matches && s.bus.bus_id === chosen;
    const tile = el('button', `rux--tile rux--tile--selectable scheduler-live__yard-tile${chosenNow ? ' rux--tile--is-selected' : ''}`);
    tile.type = 'button';
    pressTo(tile, s);
    tile.disabled = !s.here && !phone.matches;
    tile.append(el('span', 'scheduler-live__yard-num', s.number), el('span', 'scheduler-live__line', doing(s)));
    item.appendChild(tile);
    return item;
  }

  const group = words => el('h2', 'scheduler-to-do__group', words);
  // "6 out · 1 needs attention · 3 not on a trip", and when Samsara answered.
  function summary(out, parked) {
    const need = out.filter(s => s.warnings.length).length;
    const line = el('span', 'scheduler-live__counts');
    line.append(`${out.length} out · `,
      el('span', need ? 'scheduler-live__need' : '', `${need} ${need === 1 ? 'needs' : 'need'} attention`),
      ` · ${parked.length} not on a trip`);
    const at = answer?.at ? Date.parse(answer.at) : asked;
    return [line, el('span', 'scheduler-live__line', `Updated ${clock(at)}`)];
  }

  /* A pressed bus has the panel to itself: All vehicles back to the list, then
     for a bus out its number, destination and what it is doing over the
     board's live card, trip-tips.js's, which says the rest, with Call for
     the driver at the wheel, Open trip and Google Maps where the board's
     card has its map; for a bus on no trip, or on a phone, its tile. */
  function drawChosen(s) {
    const back = el('button', 'rux--btn rux--btn--ghost rux--layout--size-sm scheduler-live__back', `All ${Vehicles.word(2)}`);
    back.type = 'button';
    back.addEventListener('click', () => choose(chosen));
    const parts = [back];
    if (!s.out) {
      const list = el('ul', 'scheduler-live__yard');
      list.appendChild(parkedTile(s));
      parts.push(list);
    } else if (phone.matches) {
      const list = el('ul', 'scheduler-live__tiles');
      list.appendChild(roadTile(s));
      parts.push(list);
    } else {
      const head = el('div', 'scheduler-live__head');
      const said = el('span', 'scheduler-live__said');
      said.append(el('span', 'scheduler-live__dest', s.leg.trip.destination || 'Trip'), el('span', 'scheduler-live__line', doing(s)));
      head.append(el('span', `scheduler-live__num scheduler-bar--${s.hue}`, s.number), said);
      parts.push(head);
      const inBus = [...s.bus.drivers].sort((a, b) => b.wheel - a.wheel);
      const caller = inBus.map(d => ({ d, who: driversById.get(d.driver_id) })).find(x => x.who?.phone);
      const links = [
        ...(caller ? [{ words: `Call ${short(caller.d.name)}`, href: `tel:${dial(caller.who.phone)}` }] : []),
        { words: 'Open trip', href: `./?trip=${encodeURIComponent(s.leg.trip.id)}&date=${iso(new Date())}` },
      ];
      const card = el('div', 'scheduler-live__card');
      card.appendChild(Tips.liveOn(s.leg.trip, { bus: s.bus, next: s.next, said: s.said }, s.bus.bus_id, { busesById }, { links }));
      if (caller) card.querySelector('a[href^="tel:"]')?.setAttribute('aria-label', `Call ${caller.d.name}, ${showPhone(caller.who.phone)}`);
      parts.push(card);
    }
    $('scheduler-live-list').replaceChildren(...parts);
  }

  function drawPanel(out, parked) {
    $('scheduler-live-sheet').hidden = false;
    $('scheduler-live-pull-words').replaceChildren(...summary(out, parked), el('span', 'rux--visually-hidden', `List of ${Vehicles.word(2)}`));
    const shown = chosen && states.find(s => s.bus.bus_id === chosen);
    if (shown) { drawChosen(shown); return; }
    const parts = [group('On the road')];
    if (!phone.matches) {
      const said = el('div', 'scheduler-live__summary');
      said.append(...summary(out, parked));
      parts.unshift(said);
    }
    if (out.length) {
      const list = el('ul', 'scheduler-live__tiles');
      list.append(...out.map(roadTile));
      parts.push(list);
    } else parts.push(el('p', 'rux--tile scheduler-to-do__none', `No ${Vehicles.word(1)} is out.`));
    if (parked.length) {
      const list = el('ul', 'scheduler-live__yard');
      list.append(...parked.map(parkedTile));
      parts.push(group('Not on a trip'), list);
    }
    $('scheduler-live-list').replaceChildren(...parts);
  }

  /* ── the sheet ───────────────────────────────────────────────────────────
     On a phone the panel is a scroller laid over the map that only its sheet
     takes a finger on, so pulling the sheet is the browser's own scroll and
     app.css says where it rests. How far up it is, in pixels scrolled: 0 is
     its head alone, HALF of the panel shows the first few buses, and a bus
     shown on the map has its whole tile up. Smooth scrolling is the
     browser's, since Carbon has no motion for a scroll. */
  const HALF = 0.45;
  const panel = $('scheduler-live-panel');
  const sheet = $('scheduler-live-sheet');
  const pull = $('scheduler-live-pull');
  // How much of the map the sheet covers once it is up, and at most, so a fit always has room.
  const upTo = () => Math.min(sheet.offsetHeight, panel.clientHeight * (chosen ? 0.6 : HALF));
  function rest(up, behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth') {
    if (phone.matches) panel.scrollTo({ top: up ? upTo() - pull.offsetHeight : 0, behavior });
  }
  const isUp = () => panel.scrollTop > (upTo() - pull.offsetHeight) / 2;
  panel.addEventListener('scroll', () => pull.setAttribute('aria-expanded', String(isUp())), { passive: true });
  pull.addEventListener('click', () => rest(!isUp()));
  // The room a fit keeps round the buses, the sheet's part of the map left out: `up` where it is on its way to.
  const room = (up = isUp()) => ({ paddingTopLeft: [48, 48], paddingBottomRight: [48, 48 + (phone.matches ? (up ? upTo() : pull.offsetHeight) : 0)] });

  // Each group by bus number, and On the road with its warned buses first, the worst first.
  const byNumber = (a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true });
  const byWarning = (a, b) => (TONE_RANK[a.tone] ?? 2) - (TONE_RANK[b.tone] ?? 2) || byNumber(a, b);
  function draw() {
    if (!map || !answer) return;
    styleMap();
    states = (answer.buses || []).map(stateOf).sort(byNumber);
    const out = states.filter(s => s.out).sort(byWarning);
    drawTrails();
    drawPins();
    drawPanel(out, states.filter(s => !s.out));
    drawLeg();
    $('scheduler-live-all').hidden = !states.some(s => s.here);
    if (!fitted) {
      fitted = true;
      rest(true, 'instant');
      const chosenState = states.find(s => s.bus.bus_id === chosen && s.here);
      if (chosenState) focus(chosenState);
      else showAll();
    }
  }

  // The map fitted to every bus with a position.
  function showAll() {
    const points = states.filter(s => s.here).map(s => s.here);
    if (points.length) map.fitBounds(points, { ...room(), maxZoom: 13 });
  }

  // The map moves to a bus: one out, with its whole leg; one on no trip, to where it is.
  function focus(s) {
    const points = s.out ? LiveMap.pointsOf(legOf(s)) : [];
    map.fitBounds(points.length ? points : [s.here], { ...room(true), maxZoom: 15 });
  }

  function choose(busId) {
    chosen = chosen === busId ? null : busId;
    history.replaceState(null, '', chosen ? `live.html?show=${encodeURIComponent(chosen)}` : 'live.html');
    draw();
    rest(true);
    const s = chosen && states.find(x => x.bus.bus_id === chosen);
    if (s?.here) focus(s);
  }

  // ── start ───────────────────────────────────────────────────────────────
  pair.start(async signedIn => {
    client = signedIn;
    const [busRows, settings, driverRows] = await Promise.all([
      client.from('buses').select('id,number,color'),
      client.from('settings').select('key,value').in('key', ['route-times-v1', 'yard-location-v1', Vehicles.WORD_KEY]),
      client.from('drivers').select('id,name,phone'),
      Places.init(client),
    ]);
    if (busRows.error) throw busRows.error;
    busesById = new Map((busRows.data || []).map(b => [b.id, b]));
    // Without the drivers the card has no Call, and the rest stands.
    driversById = new Map((driverRows.data || []).map(d => [d.id, d]));
    const setting = key => settings.data?.find(r => r.key === key)?.value;
    Vehicles.setWord(setting(Vehicles.WORD_KEY));
    slow = Number(setting('route-times-v1')?.drive_slowdown_percent) || 0;
    const yardRow = setting('yard-location-v1');
    yard = yardRow?.lat != null && yardRow?.lng != null ? [Number(yardRow.lat), Number(yardRow.lng)] : null;
    map = Places.baseMap($('scheduler-live-map'), LiveMap.style());
    // The pins move as much as the board's Motion says, which the board keeps with its view.
    let moving = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'calm' : 'full';
    try { moving = JSON.parse(localStorage.getItem('scheduler.view') || '{}').motion || moving; } catch { /* the default stands */ }
    $('scheduler-live-map').dataset.motion = moving;
    if (!map) { say('error', "The map didn't load", Places.unavailable() || 'Reload the page to try again.'); return; }
    style = LiveMap.style();
    map.setView(yard ?? [26.2, -98.2], 9);
    // The bus drawings, before the first pins.
    await LiveMap.load();
    // Pins join and part as the map zooms.
    map.on('zoomend', () => { if (answer) drawPins(); });
    $('scheduler-live-all').addEventListener('click', showAll);
    // Turned past a phone's width or back, the list is drawn as that width has it.
    phone.addEventListener('change', () => { draw(); rest(true, 'instant'); });
    new ResizeObserver(() => map.invalidateSize()).observe($('scheduler-live-map'));
    // A theme picked while the page is open turns the tiles with it.
    new MutationObserver(() => requestAnimationFrame(styleMap))
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    await ask();
  });

  setInterval(ask, ASK_EVERY);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - asked > ASK_EVERY) ask();
  });
})();
