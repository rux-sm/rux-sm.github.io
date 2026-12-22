/* ==========================================================================
   Rux Scheduler — A BUS'S, A DRIVER'S AND A CUSTOMER'S SCREEN, on a phone
   --------------------------------------------------------------------------
   A bus, a driver or a customer opens whole, pushed over the page it was
   opened from under the header, as a trip's screen is: Back and its name
   across the top, and the rest scrolling under them.

   A bus: what it is, Map, Call driver and Out of service, what Samsara says
   of it now with its alerts, its next 7 days as a strip with its trips
   under it, its days out, and Open full record, which goes to Fleet.
   A driver: Call and Text, the hours Samsara counts them, their next 7 days
   with each trip's answer and a Tell where they have not been told, their
   time off and papers ending, and Edit profile, which goes to their record.
   A customer: their coming trips, their contacts with Call and Text, where
   the bill goes, and Open full record, which goes to Customers.

   The screen has an address, the page's own with `?bus=`, `?driver=` or
   `?customer=`, put there by `history.pushState` with the screen as its
   state, so the screen's Back and the phone's own both close it, and a link
   to it opens it over its page. `open(kind, id)` opens one and answers
   whether it did, which it does on a phone alone; `sync()` shows or puts
   away the screen the address now names, which a page calls after a push
   of its own. A press on `[data-screen-open="kind:id"]` anywhere opens that
   screen.

   Each screen reads what it shows through the signed-in client, so it is
   the same on every page. Every value from the database is written with
   textContent. Needs pair.js and vehicles.js, and by kind: week.js, road.js
   and bus-head.js for a bus, and away.js for its days out; week.js,
   leg-facts.js, road.js, road-bar.js and driver-head.js for a driver.
   ========================================================================== */
(() => {
  'use strict';

  const { el, svgUse, statusTag } = window.SchedulerPair;
  const KINDS = ['bus', 'driver', 'customer'];
  const NOUN = { bus: () => window.SchedulerVehicles?.word(1, { capital: true }) ?? 'Vehicle', driver: () => 'Driver', customer: () => 'Customer' };
  const DAYS = 7;
  const MINUTE = 60e3;

  const narrow = matchMedia('(max-width: 41.98rem)');
  // A phone: below Carbon's md, or the board drawn compact, as data.js marks it.
  const phone = () => narrow.matches || document.documentElement.dataset.schedulerBoard === 'compact';

  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parseISO = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const dayFrom = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => iso(new Date());
  const DAY = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const WEEKDAY = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
  const span = (from, to) => (!to || to === from ? DAY.format(parseISO(from)) : `${DAY.format(parseISO(from))} – ${DAY.format(parseISO(to))}`);
  const enc = encodeURIComponent;
  const same = (a, b) => String(a) === String(b);
  const unwrap = r => { if (r.error) throw r.error; return r.data; };

  /* ── What a screen is made of ──────────────────────────────────────────
     The trip screen's own parts, by its classes, so the four read as one
     family: a part under its title, facts as a name beside what it is, a
     row that is a 48px press, and the large buttons. */
  function part(name, ...children) {
    const kept = children.filter(Boolean);
    if (!kept.length) return null;
    const box = el('section', 'scheduler-sheet__part');
    const head = el('div', 'scheduler-sheet__part-head');
    head.appendChild(el('h3', 'scheduler-sheet__part-title', name));
    box.append(head, ...kept);
    return box;
  }
  function facts(rows) {
    const list = el('dl', 'scheduler-sheet__facts');
    for (const [name, ...values] of rows) {
      const kept = values.filter(v => v != null && v !== '');
      if (!kept.length) continue;
      const dd = el('dd');
      dd.append(...kept);
      list.append(el('dt', null, name), dd);
    }
    return list.childElementCount ? list : null;
  }
  const none = words => el('p', 'scheduler-sheet__none', words);
  // A large button: a link, a press that carries `act`, or shown disabled with why not.
  function act(words, icon, { href = null, act: name = null, label = words } = {}) {
    const a = el(href ? 'a' : name ? 'button' : 'span', 'scheduler-bar-shortcut');
    if (href) a.href = href;
    else if (name) { a.type = 'button'; a.dataset.screenAct = name; } else a.setAttribute('aria-disabled', 'true');
    a.setAttribute('aria-label', label);
    a.append(svgUse(icon, '20', '0 0 32 32'), el('span', 'scheduler-bar-shortcut__label', words));
    return a;
  }
  function acts(...buttons) {
    const row = el('div', 'scheduler-sheet__acts');
    row.append(...buttons);
    return row;
  }
  // The row at a screen's foot that goes to the whole record.
  function recordLink(words, href) {
    const a = el('a', 'scheduler-sheet__row scheduler-sheet__row--press scheduler-screen__record');
    a.href = href;
    a.append(el('span', null, words), svgUse('#i-chevron--right', '16', '0 0 16 16'));
    return a;
  }
  // An alert, its mark in its tone before its words.
  function alertLine(words, tone) {
    const icons = window.SchedulerLegFacts?.ALERT_ICON ?? { warning: '#i-warning--filled', error: '#i-error--filled' };
    const line = el('p', `scheduler-screen__alert scheduler-screen__alert--${tone === 'error' ? 'error' : 'warning'}`);
    line.append(svgUse(icons[tone === 'error' ? 'error' : 'warning'], '16', '0 0 32 32'), el('span', null, words));
    return line;
  }
  // A range of days and why, a bus's days out or a driver's time off.
  function rangeList(rows, why) {
    const list = el('ul', 'scheduler-screen__list');
    for (const r of rows) {
      const li = el('li', 'scheduler-screen__range');
      li.append(el('span', null, span(String(r.start_date).slice(0, 10), String(r.end_date || r.start_date).slice(0, 10))),
        ...(why(r) ? [el('span', 'scheduler-sheet__when', why(r))] : []));
      list.appendChild(li);
    }
    return list;
  }

  /* THE NEXT 7 DAYS AS A STRIP, today first: each day its weekday over its
     date, filled in its trip's colour on a day out with a trip and hatched
     on a day off, the days' own trips listed under it. `marks` is by day:
     `{ hue, words }` for a trip, `{ off: true, words }` for a day away. */
  function strip(from, marks) {
    const row = el('ol', 'scheduler-screen__week');
    row.setAttribute('aria-label', `The next ${DAYS} days`);
    for (let i = 0; i < DAYS; i++) {
      const day = dayFrom(from, i);
      const mark = marks.get(day);
      const cell = el('li', `scheduler-screen__day${mark?.hue ? ` scheduler-bar--${mark.hue}` : ''}`);
      if (mark) cell.dataset.is = mark.off ? 'off' : 'trip';
      const date = parseISO(day);
      cell.append(el('span', 'scheduler-screen__weekday', i === 0 ? 'Today' : WEEKDAY.format(date)), el('span', 'scheduler-screen__date', String(date.getDate())));
      cell.setAttribute('aria-label', `${DAY.format(date)}: ${mark?.words ?? 'free'}`);
      row.appendChild(cell);
    }
    return row;
  }
  // The days from `from` on that a range of days covers, each marked.
  function markDays(marks, from, first, last, mark) {
    for (let i = 0; i < DAYS; i++) {
      const day = dayFrom(from, i);
      if (day >= first && day <= last && !marks.has(day)) marks.set(day, mark);
    }
  }

  /* A TRIP, a row that opens it: its days over where it goes and a line of
     what the screen says of it, then anything that stands at its end before
     the chevron. The board takes the link and opens the trip's screen over
     this one; any other page follows it to the board. */
  const tripHref = (trip, leg) => `./?trip=${enc(trip.id)}&date=${enc(leg?.from || trip.start_date || '')}${leg?.key ? `&leg=${enc(leg.key)}` : ''}`;
  function tripRow(trip, leg, lines, ...after) {
    const row = el('li', 'scheduler-screen__trip');
    const a = el('a', 'scheduler-sheet__row scheduler-sheet__row--press');
    a.href = tripHref(trip, leg);
    a.dataset.screenTrip = '';
    const words = el('span', 'scheduler-screen__trip-words');
    const hue = window.SchedulerWeek?.hueFor(trip);
    const where = el('span', 'scheduler-screen__where');
    where.append(...(hue ? [el('span', `scheduler-screen__pip scheduler-bar--${hue}`)] : []), el('strong', null, trip.destination || 'No destination'));
    words.append(el('span', 'scheduler-sheet__when', span(leg?.from || trip.start_date, leg?.to || trip.end_date)), where,
      ...lines.filter(Boolean).map(l => (typeof l === 'string' ? el('span', 'scheduler-sheet__when', l) : l)));
    a.append(words, svgUse('#i-chevron--right', '16', '0 0 16 16'));
    row.append(a, ...after.filter(Boolean));
    return row;
  }
  function tripList(rows) {
    const list = el('ul', 'scheduler-screen__list');
    list.append(...rows);
    return list;
  }

  /* ── What a screen reads ───────────────────────────────────────────────
     A trip with its legs, stops, vehicles, seats, contacts and files, as
     to-do.js reads the trips leaving soon, so leg-facts.js says who is to
     be told of a leg here as it does on the board. */
  const TRIP = 'id,trip_ref,destination,customer,customer_id,passengers,start_date,end_date,trip_type,confirmed,trip_bar_color,cancelled_at,'
    + 'contact_not_needed,itinerary_not_needed,trip_reqs,vehicle_type,departure_time,return_time,spot_time,'
    + 'trip_legs(id,leg,kind,start_date,end_date,bus_count,created_at,trip_routes(id,position,name)),'
    + 'trip_contacts(id,position,leg_id,contact_id,name,phone),'
    + 'trip_assignments(id,bus_id,partner_id,partner_confirmed,leg,route_id,active_roles,self_drive,needs,vehicle_type,'
    + 'trip_drivers(id,driver_id,role,relief_number,also_on,envelope_printed,instructions)),'
    + 'trip_stops(position,leg,route_id,type,label,name,address,arrive,arrive_date,spot,spot_date,depart_prev,depart_prev_date,'
    + 'arrive_estimated,depart_prev_estimated,spot_estimated,relief_swaps),'
    + 'trip_documents(id,label,created_at,file_path,leg,leg_id,route_id)';
  // The trips with a leg from `from` on that start by `to`, a bus leaving the yard days before its leg counted in.
  const tripsIn = (client, more, from, to) => client.from('trips').select(`${TRIP},ends:trip_legs!inner(),${more}`).is('cancelled_at', null)
    .lte('start_date', dayFrom(to, window.SchedulerWeek.AHEAD_DAYS))
    .or(`end_date.gte.${from},start_date.gte.${from}`, { referencedTable: 'ends' });
  // Each vehicle of the trips that `mine` says is the one asked for, on its route's days within the days shown.
  const legsOf = (trips, mine, from, to) => trips.flatMap(trip => window.SchedulerWeek.rangesOf(trip)
    .flatMap(leg => leg.vehicles.filter(mine).map(assign => ({ trip, leg, assign }))))
    .filter(x => x.leg.to >= from && x.leg.from <= to)
    .sort((a, b) => a.leg.from.localeCompare(b.leg.from) || String(a.leg.depart || '').localeCompare(String(b.leg.depart || '')));
  /* Samsara's answer for every bus and driver, or `{ failed }` where it
     gave none: one asker for the page, as road.js keeps a bus's path. */
  let asker = null;
  async function askLive(client) {
    if (!window.SchedulerRoad) return null;
    asker ??= window.SchedulerRoad.live(client);
    try { return await asker.ask(); } catch { return { failed: true }; }
  }

  async function readBus(client, id) {
    const from = today(), to = dayFrom(from, DAYS - 1);
    const [bus, out, trips, , live] = await Promise.all([
      client.from('buses').select('id,number,capacity,type,ada_lift,sleeper,equipment,status,make,model,year,vin,insurance_exp,registration_exp,inspection_exp')
        .eq('id', id).maybeSingle().then(unwrap),
      client.from('bus_out_of_service').select('id,start_date,end_date,reason').eq('bus_id', id).gte('end_date', from).order('start_date').then(unwrap),
      tripsIn(client, 'mine:trip_assignments!inner()', from, to).eq('mine.bus_id', id).then(unwrap),
      window.SchedulerVehicles?.read(client).catch(() => {}),
      askLive(client),
    ]);
    if (!bus) return null;
    const legs = legsOf(trips || [], a => same(a.bus_id, id), from, to);
    const ids = [...new Set(legs.flatMap(x => (x.assign.trip_drivers || []).map(d => d.driver_id)).filter(v => v != null))];
    const drivers = ids.length ? await client.from('drivers').select('id,name,short_name,phone').in('id', ids).then(unwrap) : [];
    return { from, bus, out: out || [], legs, drivers: new Map(drivers.map(d => [String(d.id), d])), live };
  }

  async function readDriver(client, id) {
    const Facts = window.SchedulerLegFacts;
    const from = today(), to = dayFrom(from, DAYS - 1);
    const [driver, off, basics, trips, live] = await Promise.all([
      client.from('drivers').select('id,name,short_name,phone,email,language,employment_type,status,license_exp,med_card_expiry')
        .eq('id', id).maybeSingle().then(unwrap),
      client.from('driver_time_off').select('id,start_date,end_date,reason,notes').eq('driver_id', id).gte('end_date', from).order('start_date').then(unwrap),
      Facts.readBasics(client),
      tripsIn(client, 'mine:trip_assignments!inner(seat:trip_drivers!inner())', from, to).eq('mine.seat.driver_id', id).then(unwrap),
      askLive(client),
    ]);
    if (!driver) return null;
    const legs = legsOf(trips || [], a => (a.trip_drivers || []).some(d => same(d.driver_id, id)), from, to);
    const tripIds = [...new Set(legs.map(x => x.trip.id))];
    const statuses = Facts.statusMap(tripIds.length ? await client.rpc('get_trip_driver_statuses', { p_trip_ids: tripIds }).then(unwrap) : []);
    return { from, driver, off: off || [], legs, basics, statuses, live };
  }

  async function readCustomer(client, id) {
    const from = today();
    const [customer, people, trips] = await Promise.all([
      client.from('customers').select('id,name,short_name,bill_to,usual_location_id,notes').eq('id', id).maybeSingle().then(unwrap),
      client.from('contacts').select('id,name,title,phone,email').eq('customer_id', id).order('name').then(unwrap),
      client.from('trips').select('id,trip_ref,destination,passengers,start_date,end_date,trip_type,confirmed,trip_bar_color')
        .eq('customer_id', id).is('cancelled_at', null).or(`end_date.gte.${from},start_date.gte.${from}`).order('start_date').limit(50).then(unwrap),
    ]);
    if (!customer) return null;
    const pickup = customer.usual_location_id != null && !String(customer.bill_to || '').trim()
      ? await client.from('locations').select('id,name,address').eq('id', customer.usual_location_id).maybeSingle().then(unwrap) : null;
    return { customer, people: people || [], trips: trips || [], pickup };
  }
  const READ = { bus: readBus, driver: readDriver, customer: readCustomer };

  /* ── A bus ─────────────────────────────────────────────────────────────── */
  function drawBus({ from, bus, out, legs, drivers, live }) {
    const V = window.SchedulerVehicles;
    const name = V?.name(bus) ?? `Vehicle ${bus.number ?? ''}`.trim();
    const now = today();
    const away = out.find(w => String(w.start_date).slice(0, 10) <= now && String(w.end_date || w.start_date).slice(0, 10) >= now);
    const onTrip = legs.find(x => x.leg.from <= now && x.leg.to >= now);
    const head = el('div', 'scheduler-sheet__head');
    const what = [bus.capacity ? `${bus.capacity} seats` : null, [bus.year, bus.make, bus.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
    const tags = el('div', 'scheduler-sheet__tags');
    if (away) tags.appendChild(statusTag('Out of service', 'rux--tag--red'));
    else if (onTrip) tags.appendChild(statusTag('On a trip today', 'rux--tag--green'));
    if (bus.status && bus.status !== 'active') tags.appendChild(statusTag(bus.status.charAt(0).toUpperCase() + bus.status.slice(1), 'rux--tag--gray'));
    head.append(el('h2', 'scheduler-sheet__dest', name), ...(what ? [el('p', 'scheduler-sheet__meta', what)] : []),
      ...(tags.childElementCount ? [tags] : []));

    // The driver to call: the first with a number on the trip it is on, else its next.
    const calls = legs.flatMap(x => (x.assign.trip_drivers || []).map(d => drivers.get(String(d.driver_id))))
      .find(d => d?.phone && window.SchedulerPhone?.dial(d.phone));
    const number = calls ? window.SchedulerPhone.dial(calls.phone) : '';

    // What Samsara says: its alerts, each a line, then what it is doing, where, and its levels.
    const mine = live?.buses?.find(b => same(b.bus_id, bus.id)) ?? null;
    const lines = window.SchedulerBusHead?.tipLines(bus, mine) ?? [];
    const alerts = lines.filter(l => !l.label).map(l => alertLine(l.words, l.tone));
    // What it is doing leads, a dot and a line as a trip's Now is, green while it moves.
    const doing = lines.find(l => l.label === 'Now');
    const state = doing ? el('div', `scheduler-sheet__now scheduler-sheet__now--${mine?.mph > 0 ? 'success' : 'quiet'}`) : null;
    state?.append(el('span', 'scheduler-sheet__pip'), el('span', null, doing.words));
    const read = facts(lines.filter(l => l.label && l !== doing).map(l => [l.label, l.words]));
    const quiet = !mine ? none(live?.failed ? "Samsara didn't answer" : 'Samsara has no reading for it') : null;

    const marks = new Map();
    for (const w of out) markDays(marks, from, String(w.start_date).slice(0, 10), String(w.end_date || w.start_date).slice(0, 10), { off: true, words: `out of service${w.reason ? `, ${w.reason}` : ''}` });
    for (const x of legs) markDays(marks, from, x.leg.from, x.leg.to, { hue: window.SchedulerWeek.hueFor(x.trip), words: x.trip.destination || 'a trip' });
    const rows = legs.map(x => {
      const crew = (x.assign.trip_drivers || []).map(d => drivers.get(String(d.driver_id))).filter(Boolean).map(d => d.short_name || d.name);
      return tripRow(x.trip, x.leg, [[x.trip.customer, crew.join(', ')].filter(Boolean).join(' · ')]);
    });
    const kit = (window.SchedulerLegFacts?.equipmentOf(bus) ?? []).map(e => e.label).filter(Boolean);

    return [name, [
      head,
      acts(act('Map', '#i-location', { href: `live.html?show=${enc(bus.id)}`, label: `Show ${name} on the map` }),
        act('Call driver', '#i-phone', number ? { href: `tel:${number}`, label: `Call ${calls.name}` } : { label: 'No driver to call' }),
        act('Out of service', '#i-error--outline', { act: 'away', label: `Mark ${name} out of service` })),
      part('Now', ...alerts, state, read, quiet),
      part(`Next ${DAYS} days`, strip(from, marks), rows.length ? tripList(rows) : none(`No trips in the next ${DAYS} days`)),
      out.length ? part('Days out', rangeList(out, w => w.reason)) : null,
      part('About', facts([['Equipment', kit.join(', ')], ['VIN', bus.vin]])),
      recordLink('Open full record', `fleet.html?id=${enc(bus.id)}`),
    ]];
  }
  // Out of service, in away.js's dialog: Done saves the days at once, and the screen reads them back.
  function markAway(trigger) {
    const { data, client } = held;
    const name = window.SchedulerVehicles?.name(data.bus) ?? 'this vehicle';
    window.SchedulerAway?.open('bus', {
      title: `Mark ${name} out of service`,
      trigger,
      done: async row => {
        await window.SchedulerAway.add(client, 'bus', data.bus.id, row);
        document.dispatchEvent(new CustomEvent('scheduler:away-saved', { detail: { kind: 'bus', id: data.bus.id } }));
        window.SchedulerToast?.toast?.('success', 'Days out saved', name);
        refresh();
      },
    });
  }

  /* ── A driver ──────────────────────────────────────────────────────────── */
  const ANSWER = { confirmed: ['Accepted', 'rux--tag--green'], declined: ['Declined', 'rux--tag--red'],
    'pending-response': ['Pending response', 'rux--tag--blue'], 'pending-assignment': ['Pending assignment', 'rux--tag--gray'], off: ['Not sent', 'rux--tag--gray'] };
  function drawDriver({ from, driver, off, legs, basics, statuses, live }) {
    const Facts = window.SchedulerLegFacts;
    const Head = window.SchedulerDriverHead;
    const RoadBar = window.SchedulerRoadBar;
    const name = driver.name || driver.short_name || 'Driver';
    const now = today();
    const away = off.find(w => String(w.start_date).slice(0, 10) <= now && String(w.end_date || w.start_date).slice(0, 10) >= now);
    const number = driver.phone ? window.SchedulerPhone?.dial(driver.phone) : '';
    const head = el('div', 'scheduler-sheet__head');
    const tags = el('div', 'scheduler-sheet__tags');
    if (away) tags.appendChild(statusTag(Head?.offShort?.(away) ?? 'Time off', 'rux--tag--purple'));
    if (driver.status && driver.status !== 'active') tags.appendChild(statusTag(driver.status.charAt(0).toUpperCase() + driver.status.slice(1), 'rux--tag--gray'));
    head.append(el('h2', 'scheduler-sheet__dest', name),
      ...(driver.phone ? [el('p', 'scheduler-sheet__meta', window.SchedulerPhone?.format(driver.phone) ?? driver.phone)] : []),
      ...(tags.childElementCount ? [tags] : []));

    /* THE HOURS LEFT, the drive, shift and cycle clocks Samsara counts for
       them, whether or not they are out; a driver Samsara does not match, or
       a key that may not read hours, shows none. */
    const mine = live?.hours ? live.drivers?.find(d => same(d.driver_id, driver.id)) ?? null : null;
    const clock = ms => (ms == null ? null : RoadBar.hours(Math.max(0, ms)));
    const over = mine ? Head?.overWords(mine) : null;
    // What they are doing leads, a dot and a line as a trip's Now is, green while on duty.
    const duty = mine && RoadBar ? el('div', `scheduler-sheet__now scheduler-sheet__now--${RoadBar.DUTY[mine.duty]?.tone === 'success' ? 'success' : 'quiet'}`) : null;
    duty?.append(el('span', 'scheduler-sheet__pip'), el('span', null, RoadBar.DUTY[mine.duty]?.word ?? 'Not logged in'));
    const hours = duty ? part('Hours left',
      over ? alertLine(over, 'error') : null, duty,
      facts([['Drive', clock(mine.drive_ms)], ['Shift', clock(mine.shift_ms)], ['Cycle', clock(mine.cycle_ms)]])) : null;

    const marks = new Map();
    for (const w of off) markDays(marks, from, String(w.start_date).slice(0, 10), String(w.end_date || w.start_date).slice(0, 10), { off: true, words: `time off${w.reason ? `, ${window.SchedulerAway?.reasonText(w.reason) ?? w.reason}` : ''}` });
    for (const x of legs) markDays(marks, from, x.leg.from, x.leg.to, { hue: window.SchedulerWeek.hueFor(x.trip), words: x.trip.destination || 'a trip' });
    const given = { ...basics, statuses };
    const rows = legs.map(x => {
      const seat = Facts.crewOf(x.trip, x.assign, basics.driversById, statuses, { riders: true }).find(c => same(c.driverId, driver.id));
      const said = Facts.factsOf(x.trip, x.leg.key, given);
      // Not told: the leg never sent, or changed since they accepted it, as the board's Trip prep says.
      const changed = said.toTell.find(d => same(d.driverId, driver.id));
      const unsent = said.notSent.some(d => same(d.driverId, driver.id));
      const [label, colour] = ANSWER[seat?.status?.value] ?? ANSWER.off;
      const answer = el('span', 'scheduler-screen__answer');
      answer.append(statusTag(changed ? 'Changed since accepted' : label, changed ? 'rux--tag--warm-gray' : colour));
      let tell = null;
      if (changed || unsent) {
        const row = (x.assign.trip_drivers || []).find(d => same(d.driver_id, driver.id));
        tell = el('a', 'rux--btn rux--btn--tertiary rux--layout--size-lg scheduler-screen__tell', 'Tell');
        tell.href = `${tripHref(x.trip, x.leg)}&open=contacts${row?.id ? `&press=${enc(row.id)}` : ''}`;
        tell.dataset.screenTrip = '';
        tell.setAttribute('aria-label', `Tell ${name} of ${x.trip.destination || 'the trip'}`);
      }
      const bus = x.assign.bus_id != null ? basics.busesById.get(x.assign.bus_id) : null;
      return tripRow(x.trip, x.leg, [[x.trip.customer, bus ? window.SchedulerVehicles?.name(bus) : null].filter(Boolean).join(' · '), answer], tell);
    });
    const papers = (Head?.marksOf(driver, [], mine) ?? []).filter(m => m.kind === 'papers' || m.kind === 'rules');

    return [name, [
      head,
      acts(act('Call', '#i-phone', number ? { href: `tel:${number}`, label: `Call ${name}` } : { label: 'No number to call' }),
        act('Text', '#i-chat', number ? { href: `sms:${number}`, label: `Text ${name}` } : { label: 'No number to text' })),
      hours,
      part(`Next ${DAYS} days`, strip(from, marks), rows.length ? tripList(rows) : none(`No trips in the next ${DAYS} days`)),
      off.length ? part('Time off', rangeList(off, w => [w.reason ? window.SchedulerAway?.reasonText(w.reason) ?? w.reason : null, w.notes].filter(Boolean).join(' · '))) : null,
      papers.length ? part('Papers', ...papers.map(m => alertLine(m.words, m.tone))) : null,
      recordLink('Edit profile', `drivers.html?id=${enc(driver.id)}`),
    ]];
  }

  /* ── A customer ────────────────────────────────────────────────────────── */
  function person(c) {
    const row = el('li', 'scheduler-screen__person');
    const who = el('span', 'scheduler-screen__who');
    const number = c.phone ? window.SchedulerPhone?.dial(c.phone) : '';
    who.append(el('strong', null, c.name || 'No name'),
      ...[c.title, c.phone ? window.SchedulerPhone?.format(c.phone) ?? c.phone : null].filter(Boolean).map(w => el('span', 'scheduler-sheet__when', w)));
    row.appendChild(who);
    if (number) {
      const both = el('span', 'scheduler-screen__reach');
      for (const [words, icon, href] of [['Call', '#i-phone', `tel:${number}`], ['Text', '#i-chat', `sms:${number}`]]) {
        const a = el('a', 'rux--btn rux--btn--ghost rux--btn--icon-only rux--layout--size-lg');
        a.href = href;
        a.setAttribute('aria-label', `${words} ${c.name || 'them'}`);
        a.appendChild(svgUse(icon, '16', '0 0 32 32', 'rux--btn__icon'));
        both.appendChild(a);
      }
      row.appendChild(both);
    }
    return row;
  }
  function drawCustomer({ customer, people, trips, pickup }) {
    const head = el('div', 'scheduler-sheet__head');
    head.appendChild(el('h2', 'scheduler-sheet__dest', customer.name || 'Customer'));
    const rows = trips.map(t => tripRow(t, null, [[t.passengers > 0 ? `${t.passengers} passengers` : null].filter(Boolean).join(''),
      statusTag(t.confirmed ? 'Confirmed' : 'Quote', t.confirmed ? 'rux--tag--blue' : 'rux--tag--gray')]));
    // Where the bill goes: the bill-to, else the usual pickup's address, as a quote prints it.
    const bill = String(customer.bill_to || '').split('\n').map(s => s.trim()).filter(Boolean);
    const billed = bill.length ? bill : [pickup?.address].filter(Boolean);
    const address = el('p', 'scheduler-screen__address');
    address.append(...billed.map(line => el('span', null, line)));
    const list = el('ul', 'scheduler-screen__list');
    list.append(...people.map(person));
    return [customer.name || 'Customer', [
      head,
      part('Coming trips', rows.length ? tripList(rows) : none('No coming trips')),
      part('Contacts', people.length ? list : none('No contacts')),
      part('Bill to', billed.length ? address : none('No bill address')),
      recordLink('Open full record', `customers.html?id=${enc(customer.id)}`),
    ]];
  }
  const DRAW = { bus: drawBus, driver: drawDriver, customer: drawCustomer };

  /* ── The screen itself ─────────────────────────────────────────────────
     One element for the page, made when first opened and kept: `held` is
     what it last drew, so a screen come back to, from the trip opened over
     it, stands as it was while it is read again. */
  let box = null;
  let shown = null;      // the screen the address names now
  let held = null;       // { kind, id, client, data } as last drawn
  let opener = null;
  let asked = 0;
  let timer = null;

  function frame() {
    if (box) return box;
    box = el('section', 'scheduler-screen');
    box.hidden = true;
    const top = el('div', 'scheduler-sheet__bar');
    const back = el('button', 'scheduler-sheet__back');
    back.type = 'button';
    back.dataset.screenBack = '';
    back.append(svgUse('#i-chevron--left', '20', '0 0 16 16'), 'Back');
    top.append(back, el('h1', 'scheduler-sheet__title'), el('span'));
    box.append(top, el('div', 'scheduler-sheet__body'));
    box.addEventListener('click', press);
    document.body.appendChild(box);
    return box;
  }
  // The bar across the top names the kind, and the head under it the one, `name`.
  function fill(name, children) {
    const body = box.querySelector('.scheduler-sheet__body');
    const at = body.scrollTop;
    box.querySelector('.scheduler-sheet__title').textContent = NOUN[shown?.kind ?? held?.kind ?? 'bus']();
    box.setAttribute('aria-label', name);
    body.replaceChildren(...children.filter(Boolean));
    body.scrollTop = at;
  }
  const draw = () => fill(...DRAW[held.kind](held.data));

  async function clientOf() {
    const account = window.Rux?.account;
    if (!account?.staffProfile) return null;
    return (await account.staffProfile()) ? account.client : null;
  }
  async function show(want) {
    const mine = ++asked;
    const again = held && held.kind === want.kind && held.id === want.id;
    shown = want;
    frame();
    if (!again) {
      held = null;
      fill(NOUN[want.kind](), [none('Loading…')]);
      box.querySelector('.scheduler-sheet__body').scrollTop = 0;
    }
    box.hidden = false;
    if (!again) box.querySelector('.scheduler-sheet__back').focus({ preventScroll: true });
    try {
      const client = await clientOf();
      if (!client) { if (mine === asked) fill(NOUN[want.kind](), [none('Log in on the cloud preview to see this.')]); return; }
      const data = await READ[want.kind](client, want.id);
      if (mine !== asked) return;
      if (!data) { held = null; fill(NOUN[want.kind](), [none(`That ${NOUN[want.kind]().toLowerCase()} is not in the list.`)]); return; }
      held = { ...want, client, data };
      draw();
    } catch {
      if (mine === asked && !again) fill(NOUN[want.kind](), [none("It didn't load. Go back and open it again.")]);
    }
  }
  const refresh = () => { if (shown) show(shown); };
  function hide() {
    asked++;
    shown = null;
    if (!box || box.hidden) return;
    clearInterval(timer);
    box.hidden = true;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  }
  // Samsara is asked again each minute a bus's or a driver's screen stands open.
  function watch() {
    clearInterval(timer);
    timer = setInterval(async () => {
      if (!shown || !held || shown.kind === 'customer' || document.hidden) return;
      const mine = asked;
      const live = await askLive(held.client);
      if (mine !== asked || !held) return;
      held.data.live = live;
      draw();
    }, MINUTE);
  }

  /* THE ADDRESS: the screen is whatever the history's state names, so a
     push, a Back and a reload all come through here. */
  function sync() {
    const want = history.state?.schedulerScreen ?? null;
    if (!want || !KINDS.includes(want.kind)) { hide(); return; }
    if (shown && shown.kind === want.kind && shown.id === want.id) return;
    show({ kind: want.kind, id: String(want.id) });
    watch();
  }
  function open(kind, id, from = null) {
    if (!KINDS.includes(kind) || id == null || id === '' || !phone()) return false;
    opener = from ?? document.activeElement;
    history.pushState({ schedulerScreen: { kind, id: String(id) } }, '', `${location.pathname}?${kind}=${enc(id)}`);
    sync();
    return true;
  }
  const close = () => { if (history.state?.schedulerScreen) history.back(); };

  function press(e) {
    if (e.target.closest('[data-screen-back]')) { close(); return; }
    const does = e.target.closest('[data-screen-act]');
    if (does?.dataset.screenAct === 'away' && held?.kind === 'bus') { markAway(does); return; }
    /* A trip's link is offered to the board, which opens the trip's screen
       over this one; where no board takes it, the link is followed. */
    const trip = e.target.closest('a[data-screen-trip]');
    if (trip && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      const took = !document.dispatchEvent(new CustomEvent('scheduler:open-trip', { detail: { href: trip.href, opener: trip }, cancelable: true }));
      if (took) e.preventDefault();
    }
  }
  // A press that names a screen opens it, wherever it is on the page.
  document.addEventListener('click', e => {
    const from = e.target.closest?.('[data-screen-open]');
    if (!from || e.defaultPrevented || from.getAttribute('aria-disabled') === 'true') return;
    const [kind, ...id] = from.dataset.screenOpen.split(':');
    if (open(kind, id.join(':'), from)) e.preventDefault();
  });
  addEventListener('popstate', sync);
  // Escape closes it, as Back does, unless a dialog over it has the key.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !shown || document.querySelector('.rux--modal.is-visible')) return;
    e.stopPropagation();
    close();
  }, true);
  // A window grown past a phone's has no screens: the page under it has the record.
  narrow.addEventListener('change', () => { if (shown && !phone()) close(); });

  /* A LINK TO A SCREEN opens it over its page: the page's own address goes
     under it in the history, so Back closes the screen onto the page. A
     reload finds the screen in the state it left. */
  function begin() {
    const q = new URLSearchParams(location.search);
    const kind = KINDS.find(k => q.get(k));
    if (kind && !history.state?.schedulerScreen && narrow.matches) {
      history.replaceState(null, '', location.pathname);
      history.pushState({ schedulerScreen: { kind, id: q.get(kind) } }, '', `${location.pathname}?${kind}=${enc(q.get(kind))}`);
    }
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin); else begin();

  window.SchedulerScreen = { KINDS, open, sync, close, isOpen: () => !!shown };
})();
