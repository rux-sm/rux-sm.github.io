/* ==========================================================================
   share/maintenance.js — THE MAINTENANCE LINK
   --------------------------------------------------------------------------
   maintenance.html?s=<token> shows, without a log-in, which bus is out on
   which days over two weeks from this week's Monday in Chicago time, and the
   recent changes to those trips and to the buses' days out.
   get_maintenance_schedule and
   get_maintenance_schedule_changes check the token and return only what this
   page draws, so it keeps working once the database admits only staff.

   It redraws when the window comes back into focus and every 30 seconds. A
   refresh that fails keeps the last schedule on screen and says when it was
   loaded. A bus's days out are drawn on its row as Out of service, never with
   the reason typed, since the link needs no log-in.

   The grid and bars are the schedule's own (app.css), placed by data.js's
   rules: a leg clipped to the range with a dotted edge where it runs past,
   lanes packed greedily, and the colour `hueFor` picks, or green while its
   bus is out and grey once it is back. A local preview
   other than the cloud preview has no client, and says so.
   ========================================================================== */
(() => {
  'use strict';

  const DAYS = 14;
  const POLL_MS = 30000;

  const $ = id => document.getElementById(id);
  const weekEl = $('scheduler-week');
  const gridEl = $('scheduler-grid');
  const rangeEl = $('scheduler-share-range');
  const changesEl = $('scheduler-share-changes');
  const changesList = $('scheduler-share-changes-list');
  const changeRows = $('scheduler-share-changes-rows');
  const changesNote = $('scheduler-share-changes-empty');
  const changesMore = $('scheduler-share-changes-more');

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // -- the notice -------------------------------------------------------------
  // Every class is written out in full: check-classes reads the source and
  // cannot see through an interpolation.
  const NOTE = {
    info: { cls: 'rux--inline-notification rux--inline-notification--info', icon: '#i-information--filled' },
    warning: { cls: 'rux--inline-notification rux--inline-notification--warning', icon: '#i-warning--filled' },
    error: { cls: 'rux--inline-notification rux--inline-notification--error', icon: '#i-error--filled' },
  };
  const say = (kind, title, text) => {
    $('scheduler-share-notice').hidden = !kind;
    if (!kind) return;
    $('scheduler-share-notice-box').className = NOTE[kind].cls;
    $('scheduler-share-notice-icon').setAttribute('href', NOTE[kind].icon);
    $('scheduler-share-notice-title').textContent = title;
    $('scheduler-share-notice-text').textContent = text;
  };

  // -- dates and times, all local ----------------------------------------------
  const DAY = 864e5;
  const isDate = s => /^\d{4}-\d{2}-\d{2}/.test(String(s ?? ''));
  const parseISO = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  // Rounded, because a span across a daylight-saving change is 23 or 25 hours.
  const daysBetween = (a, b) => Math.round((b - a) / DAY);
  const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const stamp = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const rangeFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const formatRange = (a, b) => (typeof rangeFormat.formatRange === 'function'
    ? rangeFormat.formatRange(a, b)
    : `${rangeFormat.format(a)} – ${rangeFormat.format(b)}`);

  // Twelve-hour and compact, "7:50a", as the board writes a bar's times.
  const hhmm = t => {
    if (!t) return '';
    const [h, m] = String(t).split(':');
    const hr = Number(h);
    if (!Number.isFinite(hr) || m === undefined) return String(t).slice(0, 5);
    return `${hr % 12 || 12}:${m}${hr < 12 ? 'a' : 'p'}`;
  };

  // -- placing -----------------------------------------------------------------
  /* The board's colours, as week.js's `hueFor` picks them: amber for a trip
     the office marked a placeholder, or else red for an unconfirmed trip and blue for the rest.
     `confirmed` is the function's own reading, which also counts a signed
     contract, a covering PO, a deposit or a payment. */
  const hueClass = trip => (String(trip.tripBarColor || '').toLowerCase() === 'amber' ? 'scheduler-bar--amber'
    : trip.confirmed === false ? 'scheduler-bar--red' : 'scheduler-bar--blue');

  /* A vehicle's leg, its days and its yard times, through trip-shape.js: the
     leg its route is on, that leg's own days, and the route's first pickup's
     departure and last return stop's arrival, or else the trip's own
     departure and return times. `key` is the leg's id and `word` the old
     word it mirrors; `inbound` is a split trip's pickup, every leg after its
     first. A vehicle on no leg the trip has is not drawn. */
  const Shape = window.SchedulerTripShape;
  const shapeOf = trip => ({
    trip_legs: (trip.legs || []).map(l => ({ id: l.id, leg: l.leg, kind: l.kind, start_date: l.startDate,
      end_date: l.endDate, created_at: l.createdAt, trip_routes: l.routes || [] })),
    trip_stops: (trip.stops || []).map(s => ({ ...s, route_id: s.routeId })),
  });
  const legOf = (trip, shaped, a) => {
    const leg = Shape.legOfRoute(shaped, a.routeId) ?? Shape.legOfWord(shaped, a.leg);
    if (!leg) return null;
    const stops = Shape.stopsOfRoute(shaped, leg.routes.some(r => r.id === a.routeId) ? a.routeId : leg.routes[0]?.id);
    const pickup = stops.find(s => s.type === 'pickup');
    const back = [...stops].reverse().find(s => s.type === 'return');
    return { key: leg.id, word: leg.word, inbound: Shape.isPickup(shaped, leg.id),
      from: leg.start, to: leg.end || leg.start, depart: pickup?.departPrev || trip.departureTime, back: back?.arrive || trip.returnTime };
  };

  const clip = (from, to, start, end) => {
    if (!isDate(from)) return null;
    const a = parseISO(from);
    const b = isDate(to) && parseISO(to) >= a ? parseISO(to) : a;
    if (b < start || a > end) return null;
    const vs = a < start ? start : a;
    const ve = b > end ? end : b;
    return { start: daysBetween(start, vs), span: daysBetween(vs, ve) + 1, fromPrev: a < start, toNext: b > end };
  };

  // Greedy lane packing, as data.js does it: sorted by start, each bar takes
  // the first lane whose last day ends before it begins.
  const assignLanes = bars => {
    const lastEnd = [];
    bars.sort((x, y) => x.place.start - y.place.start || x.place.span - y.place.span);
    for (const bar of bars) {
      let lane = 0;
      while (lastEnd[lane] !== undefined && lastEnd[lane] >= bar.place.start) lane++;
      bar.lane = lane;
      lastEnd[lane] = bar.place.start + bar.place.span - 1;
    }
    return lastEnd.length || 1;
  };

  // -- drawing -----------------------------------------------------------------
  const barEl = ({ trip, info, place, lane, busId, busNumber }) => {
    const bar = el('article', `scheduler-bar ${hueClass(trip)}`);
    if (place.fromPrev) bar.classList.add('scheduler-bar--from-prev');
    if (place.toNext) bar.classList.add('scheduler-bar--to-next');
    bar.style.setProperty('--scheduler-start', place.start);
    bar.style.setProperty('--scheduler-span', place.span);
    bar.style.setProperty('--scheduler-lane', lane);

    const dest = trip.destination || 'No destination';
    const destRow = el('div', 'scheduler-bar__row scheduler-bar__dest');
    destRow.append(el('span', null, dest));

    // Only the times these two weeks hold: a leg that began before them has no
    // departure on screen, and one that runs past them no return. A trip with
    // no yard time recorded at all says so, rather than leaving a blank row.
    const dep = place.fromPrev ? '' : hhmm(info.depart);
    const back = place.toNext ? '' : hhmm(info.back);
    const unset = !info.depart && !info.back ? 'No times yet' : !info.back && !place.toNext ? 'No return time' : '';
    const timeRow = el('div', 'scheduler-bar__row scheduler-bar__time');
    timeRow.append(el('span', null, dep && back ? `${dep} – ${back}` : dep ? `Dep ${dep}` : back ? `Ret ${back}` : unset));
    bar.append(destRow, timeRow);

    const label = [
      dest, info.inbound ? 'return leg' : null,
      dep ? `leaves the yard ${dep}` : null, back ? `back ${back}` : null,
      place.fromPrev ? 'began before these two weeks' : null,
      place.toNext ? 'runs past these two weeks' : null,
      trip.confirmed === false ? 'unconfirmed' : null,
    ].filter(Boolean).join(', ');
    bar.setAttribute('aria-label', label);
    bar.title = label;
    barsOn.push({ bar, label, hue: hueClass(trip), leg: { tripId: String(trip.id), leg: info.key, word: info.word, busId: String(busId), from: info.from, to: info.to } });
    opens(bar, () => showLeg({ trip, info, busId, busNumber }, bar));
    return bar;
  };

  // Every bar on the page, with the leg its status is found by.
  let barsOn = [];
  let drawn = false;
  const render = data => {
    barsOn = [];
    const start = parseISO(data.rangeStart);
    const end = addDays(start, DAYS - 1);
    rangeEl.textContent = formatRange(start, end);

    // Every bus in the fleet, in the fleet's order, then any bus a trip uses
    // that the fleet list lacks, so no assigned trip goes missing.
    const rows = new Map();
    for (const bus of data.buses || []) {
      if (bus?.number == null || !String(bus.number).trim()) continue;
      rows.set(String(bus.id), { number: String(bus.number), bars: [], out: [] });
    }
    // Each bus's days out in the two weeks, as get_maintenance_schedule gives them.
    for (const o of data.outOfService || []) {
      const place = clip(o.startDate, o.endDate, start, end);
      if (place && rows.has(String(o.busId))) rows.get(String(o.busId)).out.push({ ...place, from: o.startDate, to: o.endDate });
    }
    for (const trip of data.trips || []) {
      const shaped = shapeOf(trip);
      for (const a of trip.assignments || []) {
        if (a.busNumber == null) continue;
        const info = legOf(trip, shaped, a);
        if (!info) continue;
        const place = clip(info.from, info.to, start, end);
        if (!place) continue;
        const key = a.busId != null ? String(a.busId) : `number:${a.busNumber}`;
        if (!rows.has(key)) rows.set(key, { number: String(a.busNumber), bars: [], out: [] });
        rows.get(key).bars.push({ trip, info, place, busId: a.busId });
      }
    }

    const scroll = { left: weekEl.scrollLeft, top: weekEl.scrollTop };
    gridEl.replaceChildren();
    const corner = el('div', 'scheduler-corner frame-sticky', '#');
    corner.title = 'Vehicle number';
    gridEl.append(corner);

    const today = iso(new Date());
    let todayCell = null;
    const band = el('div', 'scheduler-days frame-sticky');
    for (let i = 0; i < DAYS; i++) {
      const d = addDays(start, i);
      const cell = el('div', 'scheduler-day');
      if (iso(d) === today) {
        cell.classList.add('scheduler-day--today');
        cell.setAttribute('aria-current', 'date');
        todayCell = cell;
      }
      // One box, as the board's day has, which today's mark is drawn round.
      const date = el('span', 'scheduler-day__date', d.toLocaleDateString(undefined, { weekday: 'short' }));
      date.append(el('span', 'scheduler-day__num', String(d.getDate())));
      cell.append(date);
      band.append(cell);
    }
    gridEl.append(band);

    // A rule at each inner day boundary, drawn by app.css as the track's
    // background from these stops, as data.js writes them for seven days.
    const stops = [];
    let prev = '0';
    for (let i = 1; i < DAYS; i++) {
      const at = `${(i * 100) / DAYS}%`;
      stops.push(`transparent ${prev} calc(${at} - 1px)`, `var(--scheduler-day-rule) calc(${at} - 1px) ${at}`);
      prev = at;
    }
    stops.push(`transparent ${prev} 100%`);
    const dayRules = stops.join(', ');

    for (const row of rows.values()) {
      const lanes = row.bars.length ? assignLanes(row.bars) : 1;
      const rowEl = el('div', 'scheduler-row');
      const head = el('div', 'scheduler-row-head');
      head.title = `Vehicle ${row.number}`;
      head.append(el('div', 'scheduler-row-head__num', row.number));
      const track = el('div', 'scheduler-track');
      track.style.setProperty('--scheduler-lanes', lanes);
      track.style.setProperty('--scheduler-day-rules', dayRules);
      for (const place of row.out) {
        const span = el('div', 'scheduler-oos');
        span.style.setProperty('--scheduler-start', place.start);
        span.style.setProperty('--scheduler-span', place.span);
        const words = `Out of service, Vehicle ${row.number}, ${days(place.from, place.to)}`;
        span.setAttribute('aria-label', words);
        span.title = words;
        opens(span, () => showOut({ busNumber: row.number, from: place.from, to: place.to }, span));
        track.append(span);
      }
      for (const bar of row.bars) track.append(barEl({ ...bar, busNumber: row.number }));
      rowEl.append(head, track);
      gridEl.append(rowEl);
    }

    weekEl.hidden = false;
    // A bar's words stop at the vehicle column as its days scroll under it, which app.css places by this.
    weekEl.style.setProperty('--scheduler-head-px', `${corner.offsetWidth}px`);
    paintStatus();
    if (drawn) {
      weekEl.scrollLeft = scroll.left;
      weekEl.scrollTop = scroll.top;
    } else if (todayCell) {
      // Where today does not fit beside the vehicles, as on a phone, the first draw starts at it.
      const from = todayCell.getBoundingClientRect().left - band.getBoundingClientRect().left;
      if (corner.offsetWidth + from + todayCell.offsetWidth > weekEl.clientWidth) weekEl.scrollLeft = from;
    }
    drawn = true;
  };

  // -- whether each bus is out -------------------------------------------------
  /* maintenance-status is asked once a minute, while a leg on the page is on
     its days, whether each bus has left, is on the road or is back. A bar is
     green while its bus is out and grey once it is back, as the board's is,
     and so is one whose days are over with its bus not still out. */
  const STATUS_MS = 60000;
  const KEEP_MS = 5 * STATUS_MS;
  let askedAt = 0, answeredAt = 0;
  const officeTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
  const officeClock = at => (Number.isNaN(Date.parse(at)) ? '' : hhmm(officeTime.format(new Date(at))));
  const officeDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' });
  const officeToday = () => officeDay.format(new Date());

  // On its days, or the day after them, since a bus can come in past midnight.
  const onDays = ({ from, to }) => {
    const today = officeToday();
    return isDate(from) && from <= today && iso(addDays(parseISO(to || from), 1)) >= today;
  };
  let statuses = [];
  // A bus by its trip and its leg's id, or by the old word from a function that names no leg id.
  const statusOf = leg => statuses.find(b => String(b.tripId) === leg.tripId && String(b.busId) === leg.busId
    && (b.legId ? b.legId === leg.leg : b.leg === leg.word)) ?? null;

  function paintStatus() {
    for (const { bar, label, hue, leg } of barsOn) {
      const state = statusOf(leg)?.state;
      const out = state === 'road';
      const back = state === 'back' || (!out && isDate(leg.from) && (leg.to || leg.from) < officeToday());
      bar.classList.toggle(hue, !out);
      bar.classList.toggle('scheduler-bar--green', out);
      bar.toggleAttribute('data-progress', out);
      bar.classList.toggle('scheduler-bar--back', back);
      const words = [label, out ? 'on the road' : back ? 'back' : null].filter(Boolean).join(', ');
      bar.setAttribute('aria-label', words);
      bar.title = words;
    }
  }

  /* One ask fills every bar and the details open. Staff also name the bus
     whose details are open, and are answered with its page in Samsara, the
     town it is in and its next stop, which the public link is never given. */
  async function askStatus() {
    const shown = current;
    askedAt = Date.now();
    const body = { token, ...(staffPage && shown?.busId ? { bus: shown.busId, trip: shown.tripId, leg: shown.leg } : {}) };
    let failed = false;
    try {
      const { data, error } = await client.functions.invoke('maintenance-status', { body });
      if (error) throw error;
      statuses = data?.buses || [];
      answeredAt = Date.now();
      if (shown && data?.detail) shown.detail = data.detail;
    } catch (error) {
      // One answer missed keeps the last; several leave a bar its own colour.
      if (Date.now() - answeredAt > KEEP_MS) statuses = [];
      failed = ![404, 503].includes(error?.context?.status);
    }
    paintStatus();
    if (!shown) return;
    Object.assign(shown, { waiting: false, failed });
    if (current === shown) drawNow(shown);
  }
  // Each refresh of the schedule asks again once a minute has gone by.
  const askIfDue = () => {
    if (!document.hidden && Date.now() - askedAt >= STATUS_MS - 1000 && barsOn.some(b => onDays(b.leg))) askStatus();
  };

  // -- a bar's details ---------------------------------------------------------
  /* A tap on a bar or a day out opens its details in a passive dialog, which
     Design's modal.js opens and closes and hands focus back from: the yard
     times, what the bus is doing now while its leg is on its days, and for
     staff its next stop with when it gets there. The staff page's footer
     opens the trip on the board and the bus on Samsara's map. */
  const detailsEl = $('scheduler-share-details');
  const detailsBody = $('scheduler-share-details-body');
  const detailsFoot = $('scheduler-share-details-foot');
  const tripLink = $('scheduler-share-details-trip');
  const mapLink = $('scheduler-share-details-map');

  // A bar and a day out open as a button does, by a click or Enter or Space.
  function opens(node, onOpen) {
    node.setAttribute('role', 'button');
    node.tabIndex = 0;
    node.addEventListener('click', onOpen);
    node.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); }
    });
  }

  // A label over its value, with the lines under it that are given.
  const fact = (label, value, ...more) => {
    const box = el('div', 'scheduler-share-fact');
    box.append(el('span', 'rux--type-label-01', label), el('span', 'rux--type-body-01', value));
    box.append(...more.filter(Boolean).map(line => el('span', 'rux--type-body-01', line)));
    return box;
  };

  // What the dialog shows now.
  let current = null;
  detailsEl?.addEventListener('rux:modal-closed', () => { current = null; });

  // When a bus came in, with its day where that is not today.
  const officeWeekday = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short' });
  const dayClock = at => (officeDay.format(new Date(at)) === officeToday() ? '' : `${officeWeekday.format(new Date(at))} `) + officeClock(at);
  const nowFact = (s, town) => (s.state === 'yard' ? fact('Now', 'Not left yet')
    : s.state === 'back' ? fact('Now', 'Back at the yard', s.back ? dayClock(s.back) : '')
      : fact('Now', 'On the road', town ? `In ${town}` : '', s.back ? `Back about ${dayClock(s.back)}` : ''));
  /* The stop a bus is at, or goes to next and when it gets there or, parked,
     when it leaves. A bus on its way whose drive is not known has the stop alone. */
  const nextFact = n => {
    const place = n.name ? [n.name, n.town && !n.name.includes(n.town) ? n.town : null].filter(Boolean).join(', ') : 'The yard';
    return n.at ? fact('At', place)
      : fact('Next stop', place, n.arrives ? `About ${dayClock(n.arrives)}` : n.leaves ? `Leaves ${dayClock(n.leaves)}` : n.parked ? 'Stopped on the way' : '');
  };

  /* The part of the details that changes: a leg the function has no word of,
     outside its stretch on the road or with a bus Samsara does not know, says
     nothing of now, and one that cannot be asked says so. */
  function drawNow(shown) {
    const parts = [];
    if (onDays(shown)) {
      const s = statusOf(shown);
      if (s) parts.push(nowFact(s, shown.detail?.place));
      else if (shown.waiting) parts.push(fact('Now', 'Checking…'));
      else if (shown.failed) parts.push(fact('Now', "Can't be checked right now"));
      if (shown.detail?.next) parts.push(nextFact(shown.detail.next));
    }
    shown.facts.replaceChildren(...shown.fixed, ...parts);
    if (!mapLink) return;
    const url = shown.detail?.url;
    mapLink.hidden = !url && !shown.waiting;
    mapLink.classList.toggle('rux--btn--disabled', !url);
    if (url) mapLink.href = url;
    else mapLink.removeAttribute('href');
  }

  function show(label, heading, trigger, shown) {
    $('scheduler-share-details-label').textContent = label;
    $('scheduler-share-details-h').textContent = heading;
    shown.facts = el('div', 'scheduler-share-facts');
    detailsBody.replaceChildren(shown.facts);
    current = shown;
    drawNow(shown);
    window.Rux?.modal?.open(detailsEl, trigger);
  }

  function showLeg({ trip, info, busId, busNumber }, trigger) {
    // A one-day leg back earlier on the clock than it left comes in the next day.
    const nextDay = (info.to || info.from) === info.from && info.back && info.depart && info.back < info.depart;
    const shown = {
      tripId: String(trip.id), leg: info.key, word: info.word, busId: busId == null ? null : String(busId), from: info.from, to: info.to,
      fixed: [
        fact('Leaves the yard', hhmm(info.depart) || 'No time yet'),
        fact('Due back', hhmm(info.back) || 'No time yet', nextDay ? 'The next day' : ''),
      ],
    };
    const asks = shown.busId != null && (staffPage || onDays(shown));
    shown.waiting = asks;
    if (staffPage) {
      detailsFoot.hidden = false;
      tripLink.href = `./?trip=${encodeURIComponent(trip.id)}&date=${encodeURIComponent(info.from || '')}`;
    }
    show([busName(busNumber), days(info.from, info.to), info.inbound ? 'Return' : null].filter(Boolean).join(' · '),
      trip.destination || 'No destination', trigger, shown);
    if (asks) askStatus();
  }

  function showOut({ busNumber, from, to }, trigger) {
    if (detailsFoot) detailsFoot.hidden = true;
    show(busName(busNumber), 'Out of service', trigger, { fixed: [fact('Days', days(from, to))] });
  }

  // -- recent changes ------------------------------------------------------------
  /* Every change names the same things in the same columns: when, the bus,
     what happened, the days, the trip and who. get_maintenance_schedule_changes
     returns only changes whose days touch these two weeks, before or after
     the change. The history records a bus only for a bus change, as its
     number before and after. An added, reinstated or moved trip shows the
     buses it is on now, read from the schedule on this page and marked "now",
     because a later move is a row of its own; a removed trip's bus was never
     recorded, and a cancelled one's only as a count. */
  const shortDates = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  const days = (from, to) => {
    if (!isDate(from)) return '';
    const a = parseISO(from);
    const b = isDate(to) ? parseISO(to) : a;
    if (b <= a) return shortDates.format(a);
    return typeof shortDates.formatRange === 'function'
      ? shortDates.formatRange(a, b)
      : `${shortDates.format(a)} – ${shortDates.format(b)}`;
  };
  // A vehicle's name never breaks inside itself, so a narrow column wraps
  // only between vehicles.
  const keep = s => String(s).replace(/ /g, '\u00a0');
  // "Vehicle 506", since the link has its number and not its type; a vehicle
  // named rather than numbered, such as the van, keeps its name alone.
  const busName = n => keep(/^\d/.test(String(n)) ? `Vehicle ${n}` : String(n));
  // The list's Vehicle column says the word once, so its cells have the number alone.
  const busesNow = (row, tripsById) => {
    const buses = [...new Set((tripsById.get(String(row.tripId))?.assignments || [])
      .filter(a => a.busNumber != null)
      .map(a => keep(a.busNumber)))];
    return buses.length ? `${buses.join(', ')} now` : 'No vehicle yet';
  };
  const describe = (row, tripsById) => {
    const trip = row.destination || row.tripRef || 'Unnamed trip';
    const dates = days(row.tripStartDate, row.tripEndDate);
    const now = { bus: busesNow(row, tripsById), dates, trip };
    switch (row.action) {
      case 'created': return { ...now, change: 'Trip added' };
      case 'reinstated': return { ...now, change: 'Trip reinstated' };
      case 'deleted': return { change: 'Trip removed', bus: 'Not recorded', dates, trip };
      case 'cancelled': {
        const n = Number(row.busesFreed) || 0;
        return { change: 'Trip cancelled', bus: n === 1 ? '1 vehicle freed' : n ? `${n} vehicles freed` : 'Not recorded', dates, trip };
      }
      case 'dates_changed':
        return { ...now, change: `Dates moved, was ${days(row.wasStartDate, row.wasEndDate)}` };
      case 'days_out': {
        const bus = row.busNumber != null ? keep(row.busNumber) : 'A vehicle';
        const was = days(row.wasStartDate, row.wasEndDate);
        const out = days(row.outStartDate, row.outEndDate);
        const trip = 'Out of service';
        if (was && out) return { bus, change: `Days out moved, was ${was}`, dates: out, trip };
        if (out) return { bus, change: 'Days out added', dates: out, trip };
        return { bus, change: 'Days out removed', dates: was, trip };
      }
    }
    const bus = (row.changes || []).find(c => c.field === 'bus');
    if (bus?.before && bus?.after) return { ...now, change: 'Vehicle changed', bus: `${keep(bus.before)} → ${keep(bus.after)}` };
    if (bus?.after) return { ...now, change: 'Vehicle assigned', bus: keep(bus.after) };
    if (bus?.before) return { ...now, change: 'Vehicle unassigned', bus: `${keep(bus.before)} → none` };
    return { ...now, change: 'Trip changed' };
  };

  // The newest few, with the rest behind Show all, which stays pressed as the list redraws.
  const FIRST = 10;
  let showAll = false;
  let lastChanges = null;
  changesMore.addEventListener('click', () => { showAll = true; renderChanges(...lastChanges); });

  function renderChanges(result, data) {
    lastChanges = [result, data];
    changesMore.hidden = true;
    changesEl.hidden = false;
    changeRows.replaceChildren();
    if (result.error) {
      changesList.hidden = true;
      changesNote.textContent = "Recent changes can't be loaded right now.";
      changesNote.hidden = false;
      return;
    }
    /* A trip's change is written once for each leg it touches, so rows that
       would read the same, made in the same minute, are one. */
    const seen = new Set();
    const rows = [];
    const tripsById = new Map((data.trips || []).map(t => [String(t.id), t]));
    // Short cells stay on one line; the bus and the trip's name may wrap, so
    // on a phone the first columns fit before the list scrolls sideways.
    const NOWRAP = 'rux--structured-list-td rux--structured-list-content--nowrap';
    const cell = (text, cls = NOWRAP) => {
      const td = el('div', cls, text);
      td.setAttribute('role', 'cell');
      return td;
    };
    for (const row of result.data?.changes || []) {
      const when = new Date(row.createdAt);
      const words = { ...describe(row, tripsById), when: Number.isNaN(when.getTime()) ? '' : stamp.format(when), who: String(row.actorName || '').trim() || 'Dispatcher' };
      const key = JSON.stringify([words.when, words.bus, words.change, words.dates, words.trip, words.who, row.tripId]);
      if (!seen.has(key)) { seen.add(key); rows.push(words); }
    }
    for (const { when, bus, change, dates, trip, who } of showAll ? rows : rows.slice(0, FIRST)) {
      const tr = el('div', 'rux--structured-list-row');
      tr.setAttribute('role', 'row');
      // In the order the maintenance crew reads a change: when, which bus,
      // what happened, the days that bus is out, then the trip and who did it.
      // A change that says what the days were may wrap.
      tr.append(
        cell(when),
        cell(bus, 'rux--structured-list-td'),
        cell(change, change.includes(', was ') ? 'rux--structured-list-td' : NOWRAP),
        cell(dates),
        cell(trip, 'rux--structured-list-td'),
        cell(who),
      );
      changeRows.append(tr);
    }
    changesList.hidden = !rows.length;
    changesNote.textContent = 'No changes to these two weeks.';
    changesNote.hidden = rows.length > 0;
    changesMore.hidden = showAll || rows.length <= FIRST;
    changesMore.textContent = `Show all ${rows.length} changes`;
  }

  // -- loading -------------------------------------------------------------------
  /* Two pages load this. The public page, share/maintenance.html, takes the
     link's token from its address. The staff page, maintenance.html, marks its
     body data-maintenance="staff": it waits for the staff profile, reads the
     current token through get_maintenance_schedule_share, shows the public
     link to copy, and replaces it through replace_maintenance_schedule_share,
     which also makes the first one where there is none. */
  const staffPage = document.body.dataset.maintenance === 'staff';
  const account = window.Rux?.account;
  const client = account?.client;
  let token = staffPage ? '' : (new URLSearchParams(location.search).get('s') ?? '').trim().toLowerCase();
  // The staff page loads nothing until the account is known to be staff.
  let ready = !staffPage;
  if (!staffPage && !token) {
    rangeEl.textContent = '';
    say('error', 'This link has no schedule in it', 'Ask dispatch for the current maintenance link.');
    return;
  }
  if (!client) {
    rangeEl.textContent = '';
    say('info', 'This preview has no connection', 'Open http://localhost:8641/, the cloud preview, to load the schedule.');
    return;
  }

  // -- the staff page's public link ----------------------------------------------
  const linkEl = $('scheduler-maintenance-link');
  const linkUrl = $('scheduler-maintenance-link-url');
  const linkNote = $('scheduler-maintenance-link-note');
  const createBtn = $('scheduler-maintenance-create');
  const replaceModal = $('scheduler-maintenance-replace-modal');
  const replaceBtn = $('scheduler-maintenance-replace-confirm');
  const replaceError = $('scheduler-maintenance-replace-error');
  const publicUrl = () => `${location.origin}/scheduler/share/maintenance.html?s=${encodeURIComponent(token)}`;
  /* Whether the staff page knows the link, or knows there is none. Until a
     read of it has answered, Create stays off the page: it replaces the
     link, so offering it after a failed read would end a live one. */
  let linkKnown = false;
  const showLink = () => {
    if (!staffPage) return;
    linkUrl.textContent = token ? publicUrl() : '';
    linkEl.hidden = !token;
    createBtn.hidden = !!token || !linkKnown;
  };
  /* The current link, read fresh: its token, '' where there is none, or null
     when the read failed. The client answers a failed read with an error and
     does not throw, so the error is looked at. */
  const readLink = async () => {
    try {
      const { data, error } = await client.rpc('get_maintenance_schedule_share');
      if (error) return null;
      linkKnown = true;
      return data?.token ?? '';
    } catch { return null; }
  };

  let loadedAt = null;
  const load = async (again = false) => {
    if (!ready) return;
    // A link whose first read failed is read again before anything is drawn.
    if (staffPage && !linkKnown) {
      const found = await readLink();
      if (found == null) throw new Error('The link could not be read');
      token = found;
      showLink();
    }
    const [schedule, changes] = await Promise.all([
      client.rpc('get_maintenance_schedule', { p_token: token }),
      client.rpc('get_maintenance_schedule_changes', { p_token: token }),
    ]);
    if (schedule.error) throw schedule.error;
    if (!schedule.data) {
      /* A revoked or unknown token. On the staff page that is believed only
         once the link itself has been read again: a link replaced from another
         window is shown, and a read that fails leaves the page as it was. */
      if (staffPage) {
        const found = await readLink();
        if (found == null || (found && (found === token || again))) throw new Error('The link could not be read');
        if (found) { token = found; showLink(); return load(true); }
      }
      // Checking again costs nothing, so the page keeps checking, and a
      // restored link shows its schedule. The staff page offers to make one.
      weekEl.hidden = true;
      changesEl.hidden = true;
      rangeEl.textContent = '';
      if (staffPage) {
        token = '';
        showLink();
        say('info', 'There is no public link', 'Create one to see the schedule here and send it to the maintenance crew.');
      } else {
        say('error', 'This link is no longer active', 'Ask dispatch for the current maintenance link.');
      }
      return;
    }
    render(schedule.data);
    renderChanges(changes, schedule.data);
    askIfDue();
    loadedAt = new Date();
    say(null);
  };
  const failed = () => {
    if (loadedAt) say('warning', "The schedule didn't refresh", `Showing it as of ${clock.format(loadedAt)}. It tries again every 30 seconds.`);
    else {
      rangeEl.textContent = '';
      say('error', "The schedule can't be loaded right now", 'Check your connection. It tries again every 30 seconds.');
    }
  };

  // One load at a time; an ask while one runs gets one more after it.
  let running = null;
  let again = false;
  let timer = 0;
  const refresh = () => {
    if (running) { again = true; return; }
    running = load().catch(failed).finally(() => {
      running = null;
      if (again) { again = false; refresh(); }
    });
  };
  const soon = () => { clearTimeout(timer); timer = setTimeout(refresh, 300); };

  addEventListener('focus', soon);
  setInterval(soon, POLL_MS);
  addEventListener('pagehide', () => clearTimeout(timer), { once: true });
  if (!staffPage) {
    refresh();
    return;
  }

  /* Replacing the link, or making the first one, is one call: the old token
     stops working at once, so a public page someone has open says so on its
     next refresh. */
  const replaceLink = async () => {
    const { data, error } = await client.rpc('replace_maintenance_schedule_share');
    if (error || !data?.token) throw error || new Error('No token came back');
    token = data.token;
    showLink();
    refresh();
  };
  // The link's overflow menu. design/js/menu.js closes the menu on a click and
  // puts focus back on its trigger, so the dialog opens after that and keeps
  // the focus it takes; closing the dialog returns focus to the trigger.
  $('scheduler-maintenance-open-public').addEventListener('click', () => {
    if (token) window.open(publicUrl(), '_blank', 'noopener');
  });
  $('scheduler-maintenance-replace-open').addEventListener('click', () => {
    replaceError.hidden = true;
    setTimeout(() => window.Rux?.modal?.open(replaceModal, $('scheduler-maintenance-menu-trigger')), 0);
  });
  replaceBtn.addEventListener('click', async () => {
    replaceBtn.disabled = true;
    replaceError.hidden = true;
    try {
      await replaceLink();
      window.Rux?.modal?.close(replaceModal);
      linkNote.textContent = `New link made at ${clock.format(new Date())}. The old one no longer works.`;
      linkNote.hidden = false;
    } catch {
      replaceError.hidden = false;
    } finally {
      replaceBtn.disabled = false;
    }
  });
  createBtn.addEventListener('click', async () => {
    createBtn.disabled = true;
    try {
      // A link made since this page last looked is shown, not replaced.
      const found = await readLink();
      if (found == null) throw new Error('The link could not be read');
      if (found) {
        token = found;
        showLink();
        refresh();
        linkNote.textContent = 'There is a link already. It is shown here.';
      } else {
        await replaceLink();
        linkNote.textContent = `Link made at ${clock.format(new Date())}. Copy it to send it.`;
      }
      linkNote.hidden = false;
    } catch {
      say('error', "The link couldn't be created", 'Nothing changed. Try again.');
    } finally {
      createBtn.disabled = false;
    }
  });

  (async () => {
    let staff;
    try {
      staff = await account.staffProfile();
    } catch {
      rangeEl.textContent = '';
      say('error', "The schedule can't be loaded right now", 'Check your connection, then reload the page.');
      return;
    }
    if (!staff) {
      rangeEl.textContent = '';
      say('info', "This account isn't set up as staff yet", 'Ask the owner to set it up.');
      return;
    }
    // A read that fails here is tried again by the load, and offers no Create.
    token = (await readLink()) ?? '';
    ready = true;
    showLink();
    refresh();
  })();
})();
