/* ==========================================================================
   Rux Scheduler — COMPONENTS DATA, the invented samples components.html draws
   --------------------------------------------------------------------------
   Trips, buses, drivers and Samsara answers made up for the components page,
   one sample for each state a bar can be in, dated from the moment the page
   opens so a bar due today is due and a bus out is out. Nothing here is the
   office's: every name, number and place is invented.

   `build()` makes them afresh and hands back `{ busesById, driversById,
   partnersById, statuses, sections }`. A section is `{ id, title, intro, samples }`, and a
   sample `{ name, note, days, rows, replay, wide }`, where each row
   is `{ head, bars }` and each bar `{ trip, leg, slot, start, span, fromPrev, toNext,
   state, live, marks }`: `state` the classes and attributes the board puts on a bar
   as it is used, `live` a bus out on its trip, `{ bus, look }`, `look`
   what live-trip.js reads of it, and `marks` a bar drawn with every seat glyph, `seats`, every alert
   mark, `alerts`, or every tag, `tags`, in place of its words, or with
   lines of parts taken from other bars, each `{ of, take, said }`.
   A sample with `replay` plays once as drawn, and again from scratch on its
   button. A `wide` sample takes the page's whole width rather than a
   column of it. A sample with `tip` is one bar and what a press on it opens,
   `{ kind, editor }`: `kind` route, driver, partner, card or sheet, and
   `editor` the updates as open, as trip-tips.js reads them.
   ========================================================================== */
(() => {
  'use strict';

  const { statusKey } = window.SchedulerLegFacts;
  const MIN = 60e3, HOUR = 3600e3, DAY = 864e5;
  const OFFICE = 'America/Chicago';
  // A day and a clock as the office keeps them, YYYY-MM-DD and HH:MM.
  const dateAt = ms => new Intl.DateTimeFormat('en-CA', { timeZone: OFFICE }).format(ms);
  const clockAt = ms => new Intl.DateTimeFormat('en-GB', { timeZone: OFFICE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);

  const BUSES = [
    { id: 'b101', number: '101', capacity: 56, type: 'Coach', sleeper: true, ada_lift: true },
    { id: 'b102', number: '102', capacity: 56, type: 'Coach' },
    { id: 'b103', number: '103', capacity: 49, type: 'Coach' },
    { id: 'b104', number: '104', capacity: 28, type: 'Mini coach' },
    { id: 'b105', number: '105', capacity: 56, type: 'Coach' },
    { id: 'b106', number: '106', capacity: 56, type: 'Coach', sleeper: true },
    { id: 'b119', number: '119', capacity: 56, type: 'Coach' },
    { id: 'b120', number: '1207 Prevost (sold)', capacity: 56, type: 'Coach' },
    { id: 'b121', number: '121', capacity: 56, type: 'Coach', ada_lift: true, inspection_exp: dateAt(Date.now() + 12 * DAY) },
    { id: 'b130', number: '130', capacity: 24, type: 'Minibus' },
    { id: 'b122', number: '122', capacity: 56, type: 'Coach', insurance_exp: dateAt(Date.now() - 3 * DAY) },
  ].map(b => ({ status: 'active', ada_lift: false, sleeper: false, equipment: {}, ...b }));
  const DRIVERS = [
    { id: 'd1', name: 'Marco Ruiz', short_name: 'Marco', phone: '9565550188' },
    { id: 'd2', name: 'Lena Garza', short_name: 'Lena' },
    { id: 'd3', name: 'Rosa Peña', short_name: 'Rosa', phone: '9565550142' },
    { id: 'd4', name: 'Ben Ochoa', short_name: 'Ben' },
    { id: 'd5', name: 'Ivy Tran', short_name: 'Ivy', employment_type: 'part-time' },
    { id: 'd6', name: 'Sam Cole', short_name: 'Sam' },
    { id: 'd7', name: 'Alejandra Villarreal', short_name: 'Alejandra' },
    { id: 'd8', name: 'Maximiliano Cárdenas', short_name: 'Maximiliano' },
  ].map(d => ({ employment_type: 'full-time', status: 'active', ...d }));

  function build() {
    const now = Date.now();
    // Calendar days from the office's today, so a day the clocks change is no shorter or longer than the rest.
    const today = dateAt(now);
    const day = n => { const d = new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    const busesById = new Map(BUSES.map(b => [b.id, b]));
    const driversById = new Map(DRIVERS.map(d => [d.id, d]));
    /* Two partners that cover a bus with their own coach and driver, each
       with the one paper every partner must hold: one whose insurance lasts,
       and one whose ran out last week. */
    const insurance = ends_on => [{ kind: 'Insurance certificate', held: true, ends_on }];
    const partnersById = new Map([
      { id: 'p1', name: 'Valley Coach Lines', phone: '9565550175', status: 'active', papers: insurance(day(200)),
        drivers: [{ id: 'pd1', partner_id: 'p1', name: 'Luis Treviño', phone: '9565550163', status: 'active' }] },
      { id: 'p2', name: 'Delta Motorcoach', phone: null, status: 'active', papers: insurance(day(-7)), drivers: [] },
    ].map(p => [p.id, p]));
    const statuses = new Map();
    let ids = 0;

    // A leg's two stops: the pickup, which carries the departure, and the
    // return to the yard, which carries the time the bus is back.
    const RELIEF_ROLES = new Set(['relief-start', 'relief-end']);
    const stopsFor = (leg, depart, back) => [
      { id: `s${++ids}`, leg, position: 0, type: 'pickup', name: 'Lakeview High School', depart_prev: depart },
      { id: `s${++ids}`, leg, position: 1, type: 'return', name: 'Yard', arrive: back },
    ].filter(s => (s.type === 'pickup' ? s.depart_prev : s.arrive));

    /* A trip, settled unless `o` says otherwise: confirmed, a booking and a
       day-of contact, no itinerary asked for, and its buses from `o.buses`,
       each `{ bus, crew, roles, needs, type, leg, position, partner }` with
       `crew` a list of `[driver, role, status, more]`, a status row written
       for each status but Not sent, and `partner` a partner covering it in
       place of a bus and crew, `{ id, confirmed, price, vehicle, driver }`,
       `driver` the id of one of the partner's own; `route`, on a trip with
       `o.routes`, the index of the drop-off's route the bus runs. */
    function trip(o = {}) {
      const id = `sample-${++ids}`;
      const { buses = [], routes = [null], depart = '07:30', back = '18:00', returnDepart, returnBack, ...rest } = o;
      const t = {
        id, destination: 'San Antonio, TX', customer: 'Lakeview High School', confirmed: true, trip_type: 'round_trip',
        start_date: day(0), end_date: day(1), bus_count: 1, passengers: 24,
        booking_contact_name: 'Dana Flores', booking_contact_phone: '9565550142',
        trip_contacts: [{ id: `k${++ids}`, position: 1, name: 'Coach Ortiz', phone: null, leg_id: null }],
        itinerary_not_needed: true, created_at: new Date(now - 20 * DAY).toISOString(),
        trip_updates: [], trip_documents: [],
        ...rest,
      };
      /* Its legs and their routes, as the board reads a trip: the drop-off,
         with a route for each name in `routes`, and on a split the pickup,
         with one, each leg named by its old word too. */
      const legId = word => `${id}-${word}`;
      const routeId = (word, k = 0) => `${legId(word)}-r${k || ''}`;
      const routesOf = word => (word === 'outbound' ? routes : [null]);
      t.trip_legs = [['outbound', t.start_date, t.end_date, t.bus_count],
        ...(t.return_start_date ? [['return', t.return_start_date, t.return_end_date, t.return_bus_count ?? t.bus_count]] : [])]
        .map(([word, start, end, count]) => ({
          id: legId(word), leg: word, kind: t.trip_type === 'round_trip' ? 'round_trip' : 'one_way',
          start_date: start, end_date: end ?? start, bus_count: count ?? 1,
          hotel_booked: !!t[`hotel_booked_${word}`], hotel_itinerary_number: t[`hotel_itinerary_number_${word}`] ?? null,
          created_at: t.created_at, trip_routes: routesOf(word).map((name, k) => ({ id: routeId(word, k), position: k + 1, name })),
        }));
      t.trip_stops = [...routes.flatMap((_, k) => stopsFor('outbound', depart, back).map(st => ({ ...st, route_id: routeId('outbound', k) }))),
        ...(t.return_start_date ? stopsFor('return', returnDepart, returnBack).map(st => ({ ...st, route_id: routeId('return') })) : [])];
      t.trip_assignments = buses.map((b, i) => ({
        id: `a${++ids}`, leg: b.leg ?? 'outbound', route_id: routeId(b.leg ?? 'outbound', b.route ?? 0), position: b.position ?? i, bus_id: b.bus ?? null,
        vehicle_type: b.type ?? null, needs: b.needs ?? {}, active_roles: b.roles,
        actual_yard_return_at: b.backAt ? new Date(window.SchedulerWeek.officeInstant(...b.backAt)).toISOString() : null,
        pickup_at: b.spotAt ? new Date(window.SchedulerWeek.officeInstant(...b.spotAt)).toISOString() : null,
        trip_drivers: (b.crew ?? []).map(([driver_id, role = 'driver', , more]) => ({ driver_id, role, pay: 180, ...more })),
        partner_id: b.partner?.id ?? null, partner_confirmed: !!b.partner?.confirmed,
        partner_confirmed_at: b.partner?.confirmed ? new Date(now - 3 * DAY).toISOString() : null,
        partner_price: b.partner?.price ?? null, partner_vehicle: b.partner?.vehicle ?? null,
        partner_driver_id: b.partner?.driver ?? null, self_drive: !!b.selfDrive,
      }));
      /* A relief in `crew` or `roles`, relief-start or relief-end, is a
         numbered relief, as the Route tab marks one: a `relief` row for its
         driver, one number a person on the leg, and its mark at a stop
         halfway on the bus's route, off for the start and on for the end. */
      const reliefs = new Map();
      t.trip_assignments.forEach((a, i) => {
        const b = buses[i];
        const wanted = [...(b.crew ?? []).filter(([, role]) => RELIEF_ROLES.has(role)).map(([driver, role]) => [driver, role]),
          ...(b.roles ?? []).filter(role => RELIEF_ROLES.has(role) && !(b.crew ?? []).some(([, r]) => r === role)).map(role => [null, role])];
        a.trip_drivers = a.trip_drivers.filter(d => !RELIEF_ROLES.has(d.role));
        if (Array.isArray(a.active_roles)) a.active_roles = a.active_roles.filter(role => !RELIEF_ROLES.has(role));
        if (!wanted.length) return;
        let swap = t.trip_stops.find(st => st.route_id === a.route_id && st.type === 'stop');
        if (!swap) {
          const back = t.trip_stops.find(st => st.route_id === a.route_id && st.type === 'return');
          swap = { id: `s${++ids}`, leg: a.leg, route_id: a.route_id, position: 1, type: 'stop', name: 'Midway Travel Center',
            depart_prev: depart, arrive: depart, relief_swaps: [] };
          if (back) back.position = 2;
          t.trip_stops.push(swap);
        }
        for (const [driver, role] of wanted) {
          const numbers = reliefs.get(a.leg) ?? new Map();
          reliefs.set(a.leg, numbers);
          const key = driver ?? `${a.id}:${role}`;
          const fresh = !numbers.has(key);
          if (fresh) numbers.set(key, numbers.size + 1);
          const n = numbers.get(key);
          if (driver && fresh) a.trip_drivers.push({ driver_id: driver, role: 'relief', relief_number: n, pay: 180 });
          swap.relief_swaps.push({ relief: n, swap: role === 'relief-start' ? 'off' : 'on', vehicle: a.id });
        }
      });
      t.trip_assignments.forEach((a, i) => {
        for (const [driverId, role = 'driver', status, more] of buses[i].crew ?? []) {
          if (!status || status === 'off') continue;
          const row = { status, source: more?.source ?? 'driver', updatedAt: new Date(now - 2 * DAY).toISOString() };
          if (status === 'confirmed') row.acceptedAt = row.updatedAt;
          if (status === 'declined') row.declinedAt = row.updatedAt;
          statuses.set(statusKey(t.id, driverId, legId(a.leg), RELIEF_ROLES.has(role) ? 'relief' : role), row);
        }
      });
      return t;
    }
    const update = (body, ago) => ({ id: `u${++ids}`, kind: 'note', actor_name: 'Dana', body, created_at: new Date(now - ago).toISOString() });
    // One bar on one bus, the trip's first bus on its outbound leg unless said.
    const bar = (t, more = {}) => ({ trip: t, leg: 'outbound', slot: 0, start: 0, span: 2, ...more });
    const row = (head, ...bars) => ({ head, bars });
    // A partner's row, headed with its name.
    const partnerRowOf = (id, ...bars) => ({ head: partnersById.get(id).name, partner: true, bars });
    const crewed = (bus, status = 'confirmed') => ({ bus, crew: [['d1', 'driver', status]] });
    // Three buses: one of ours, one a partner confirmed with its price, one a partner has not confirmed.
    const covered = trip({ customer: 'Northside Band', destination: 'Austin, TX', bus_count: 3, buses: [crewed('b101'),
      { partner: { id: 'p1', confirmed: true, price: 2400, vehicle: 'Prevost H3-45, unit 52', driver: 'pd1' } },
      { partner: { id: 'p2' } }] });
    // The same two partners on a trip still to leave, and one on a trip that is back.
    const answered = { id: 'p1', confirmed: true, price: 2400, vehicle: 'Prevost H3-45, unit 52', driver: 'pd1' };
    const ahead = trip({ customer: 'Riverbend Seniors', destination: 'Laredo, TX', start_date: day(5), end_date: day(6), bus_count: 2,
      buses: [{ partner: answered }, { partner: { id: 'p2' } }] });
    const coveredBack = trip({ customer: 'Harbor Tours', start_date: day(-2), end_date: day(-1), depart: '07:00', back: '17:00', quoted_price: 1850,
      buses: [{ partner: answered }] });

    // ── A trip out now ──────────────────────────────────────────────────────
    const yard = [26.2034, -98.2300];
    const away = [26.9000, -98.4000];
    /* A trip out now, three hours gone and five to go, and what live-trip.js
       reads of its bus: on its way from the pickup to the Alamodome. */
    const liveStops = () => [
      { key: 'p', type: 'pickup', name: 'Lakeview High School', point: [26.25, -98.2], due: now - 2 * HOUR },
      { key: 's', type: 'stop', name: 'Alamodome', town: 'San Antonio', point: [29.41, -98.48], due: now + 2 * HOUR },
      { key: 'y', type: 'return', name: 'Yard', point: yard, due: now + 5 * HOUR },
    ];
    const toStop = (over = {}) => {
      const stops = liveStops();
      return { stops, where: { reached: 0, at: false, next: 1 }, stop: stops[1], at: false, arrival: now + 50 * MIN, late: 0, ...over };
    };
    const atStop = () => { const stops = liveStops(); return { stops, where: { reached: 1, at: true, next: 2 }, stop: stops[1], at: true }; };
    const driver = (id, over = {}) => ({ driver_id: id, name: driversById.get(id)?.name ?? 'Omar Diaz', duty: 'driving', left_ms: 7 * HOUR, wheel: true, ...over });
    const samsara = (over = {}) => ({
      bus_id: 'b101', engine: 'on', engine_at: new Date(now - 2 * HOUR).toISOString(), mph: 64, heading: 20, place: 'I-37 N near Three Rivers',
      fuel: 72, fault: null, faults: [], seen: new Date(now - MIN).toISOString(), lat: away[0], lng: away[1], drivers: [driver('d1')], path: [], ...over,
    });
    function live(customer, o = {}) {
      const out = o.yardOut ?? now - 3 * HOUR;
      const back = o.back ?? now + 5 * HOUR;
      const t = trip({
        customer, start_date: dateAt(out), end_date: dateAt(back), depart: clockAt(out), back: clockAt(back),
        buses: [{ bus: 'b101', crew: o.crew ?? [['d1', 'driver', 'confirmed']] }],
        ...o.trip,
      });
      // Each sample its own bus to Samsara, since the brake lights compare a bus with its last answer.
      const busId = `sam-${++ids}`;
      const bus = samsara({ bus_id: busId, ...o.bus });
      // The midway stop the bus reads is the trip's own, where a relief hands it over.
      const next = o.next ?? toStop();
      const swap = t.trip_stops.find(st => st.relief_swaps?.length);
      if (swap) next.stops[1].key = String(swap.id);
      const look = {
        bus, next, named: (o.crew ?? [['d1']]).map(c => c[0]), now, yard, yardOut: out,
        others: o.others ?? [], buses: o.buses ?? new Map(), numberOf: id => busesById.get(id)?.number ?? null, drives: o.drives ?? [], day: o.day ?? 0,
      };
      return bar(t, { span: o.span ?? 2, live: { bus, look, drivers: o.drivers ?? [] }, road: { passed: [], hours: null, out: true } });
    }

    // ── The trip bar ────────────────────────────────────────────────────────
    const colours = [
      ['Standard, confirmed', {}],
      ['Standard, unconfirmed', { confirmed: false, start_date: day(90), end_date: day(91) }],
      ['Placeholder', { trip_bar_color: 'amber', confirmed: false, start_date: day(90), end_date: day(91) }],
      ['Out on the road', null],
      ['Back from its trip', { start_date: day(-3), end_date: day(-3) }],
    ].map(([customer, o], i) => {
      const bus = BUSES[i];
      const buses = [crewed(bus.id)];
      return row(bus.number, o ? bar(trip({ customer, buses, ...o })) : live(customer, { trip: { buses } }));
    });

    const split = trip({
      destination: 'Corpus Christi, TX', customer: 'Coastal Youth Choir', trip_type: 'dropoff_pickup',
      start_date: day(0), end_date: day(0), return_start_date: day(2), return_end_date: day(2),
      depart: '08:00', back: '13:00', returnDepart: '14:00', returnBack: '19:30',
      buses: [crewed('b102'), { ...crewed('b102'), leg: 'return', position: 0 }],
    });
    const three = trip({
      destination: 'Austin, TX', customer: 'Northside Band', bus_count: 3,
      buses: [crewed('b101'), { bus: 'b102', crew: [['d2', 'driver', 'pending-response']] }],
    });
    // Three buses on a one-way leg, each with a school's route of its own.
    const schools = trip({
      customer: 'Riverbend School District', trip_type: 'one_way', bus_count: 3, start_date: day(0), end_date: day(0),
      routes: ['Riverbend HS', 'Oakmont HS', 'Westlake HS'],
      buses: [{ ...crewed('b101'), route: 0 }, { bus: 'b102', route: 1, crew: [['d2', 'driver', 'confirmed']] }, { bus: 'b103', route: 2, crew: [['d3', 'driver', 'confirmed']] }],
    });
    const times = [
      ['Out and back', { depart: '07:30', back: '18:00' }],
      ['Back after midnight', { depart: '14:10', back: '00:30', start_date: day(0), end_date: day(0) }],
      ['A departure only', { depart: '07:30', back: null }],
      ['A return only', { depart: null, back: '18:00' }],
      ['No times yet', { depart: null, back: null, confirmed: false }],
      ['No times, next month', { depart: null, back: null, start_date: day(30), end_date: day(31) }],
      ['One half of the day', { depart: '07:00', back: '11:30' }],
    ].map(([customer, o], i) => row(BUSES[i].number, bar(trip({ customer, buses: [crewed(BUSES[i].id)], ...o }), { span: o.end_date === day(0) ? 1 : 2 })));
    // Open and settled trips share neutral update ages.
    const aged = [
      ['Today', 3 * HOUR, true], ['This week', 4 * DAY, true], ['Older', 12 * DAY, true], ['Settled', 12 * DAY, false],
    ].map(([customer, ago, open], i) => row(BUSES[i].number, bar(trip({
      customer, buses: [crewed(BUSES[i].id)], trip_updates: [update('Pickup moved to the gym doors', ago)],
      // Ten days out, so the missing contact that keeps it open is no warning yet.
      start_date: day(10), end_date: day(11),
      ...(open ? { trip_contacts: [] } : {}),
    }))));

    const tripBar = {
      id: 'trip-bar', title: 'The trip bar',
      intro: 'One vehicle on one leg of a trip: where, who booked it, the times, the newest update and the crew.',
      samples: [
        { name: 'Colours', note: 'Blue, red until confirmed, amber for a placeholder, green while out on the road and grey once back.', days: 3, rows: colours },
        { name: 'A placeholder', note: 'Amber, with no times, empty seats or alerts, and a driver someone named still shown.', days: 3,
          rows: [row('104', bar(trip({ trip_bar_color: 'amber', confirmed: false, customer: 'Mesa Robotics Club', destination: 'Houston, TX', depart: null, back: null,
            start_date: day(40), end_date: day(41), buses: [{ bus: 'b104', crew: [['d4', 'driver']], roles: ['driver', 'co-driver'] }] })))] },
        { name: 'One way', note: 'A one-way arrow right after the destination\'s name.', days: 3,
          rows: [row('103', bar(trip({ trip_type: 'one_way', customer: 'Harbor Tours', destination: 'Galveston, TX', buses: [crewed('b103')] })))] },
        { name: 'Drop-off and pickup', note: 'A drop-off tag on the first leg and a pickup tag on the second.', days: 3,
          rows: [row('102', bar(split, { span: 1 }), bar(split, { leg: 'return', start: 2, span: 1 }))] },
        { name: 'More than one vehicle', note: 'A bar to each vehicle, the first carrying the trip\'s alerts and one still without a vehicle in the No vehicle row.', days: 3,
          rows: [row('101', bar(three)), row('102', bar(three, { slot: 1 })), row('No vehicle', bar(three, { slot: 2, assign: null }))] },
        { name: 'More than one route', note: 'Each bar\'s route name follows the customer\'s, and the customer gives way.', days: 3,
          rows: [row('101', bar(schools, { span: 1 })), row('102', bar(schools, { slot: 1, span: 1 })), row('103', bar(schools, { slot: 2, span: 1 }))] },
        { name: 'Either side of the week', note: 'A trip from last week runs off the start and says the day it left, one into next week runs off the end and says the day it is back.', days: 3,
          rows: [row('105', bar(trip({ customer: 'Riverbend Seniors', destination: 'Laredo, TX', buses: [crewed('b105')] }), { fromPrev: true })),
            row('106', bar(trip({ customer: 'Coastal Youth Choir', destination: 'Dallas, TX', buses: [crewed('b106')] }), { start: 1, toNext: true }))] },
        { name: 'Back at the yard', note: 'Grey, every seat a check, the warning while nothing is paid, and Paid, Invoiced or nothing before it is invoiced.', days: 3,
          rows: [row('102', bar(trip({ customer: 'Northside Band', start_date: day(-2), end_date: day(-1), depart: '07:00', back: '17:00', actual_miles: null, quoted_price: 1850,
            buses: [{ bus: 'b102', crew: [['d2', 'driver', 'pending-response', { pay: null }]] }] }))),
            row('103', bar(trip({ customer: 'Harbor Tours', start_date: day(-2), end_date: day(-1), depart: '07:00', back: '17:00', quoted_price: 1850, actual_miles: 412,
              trip_payments: [{ amount: 1850, date: day(-3) }], buses: [{ bus: 'b103', crew: [['d4', 'driver', 'confirmed']] }] }))),
            row('104', bar(trip({ customer: 'Mesa Robotics Club', start_date: day(-2), end_date: day(-1), depart: '07:00', back: '17:00', quoted_price: 1850,
              trip_payments: [{ amount: 610, date: day(-9) }], invoice_number: '4107', buses: [{ bus: 'b104', backAt: [day(-1), '17:40'], crew: [['d6', 'driver', 'confirmed']] }] }))),
            row('105', bar(trip({ customer: 'Coastal Youth Choir', start_date: day(-2), end_date: day(-1), depart: '07:00', back: '17:00', quoted_price: 1850,
              trip_payments: [{ amount: 500, date: day(-9) }], actual_miles: 388, buses: [{ bus: 'b105', spotAt: [day(-2), '06:52'], backAt: [day(-1), '16:52'], crew: [['d1', 'driver', 'confirmed']] }] })))] },
        { name: 'Times', note: 'Out and back in short form, +1 after midnight, and a time not set said in words, yellow once the trip leaves within a week.', days: 3, rows: times },
        { name: 'Update ages', note: "The newest update's age in neutral text, the row a button that opens Updates.", days: 3, rows: aged },
        { name: 'A vehicle a partner covers', note: 'A partner\'s coach in its partner\'s row, the partner where the drivers go.', days: 3,
          rows: [row('101', bar(covered)), partnerRowOf('p1', bar(covered, { slot: 1 })), partnerRowOf('p2', bar(covered, { slot: 2 }))] },
        { name: 'Needs a vehicle', note: 'A leg with no vehicle yet, in the No vehicle row.', days: 3,
          rows: [row('No vehicle', bar(trip({ customer: 'Mesa Robotics Club', destination: 'Port Aransas, TX' }), { assign: null }))] },
        { name: "A partner's answer and its trip back", note: 'Yellow dots after the partner\'s name until it confirms, the green check once it has, and the outline check once back.', days: 3,
          rows: [partnerRowOf('p1', bar(ahead)), partnerRowOf('p2', bar(ahead, { slot: 1 })), partnerRowOf('p1', bar(coveredBack))] },
        { name: 'Customer drives', note: 'No seat, and Customer drives where the crew goes.', days: 3,
          rows: [row('104', bar(trip({ customer: 'Mesa Robotics Club', destination: 'Corpus Christi, TX', buses: [{ bus: 'b104', selfDrive: true }] })))] },
        { name: 'Cancelled', note: 'The cancelled mark where the alert would stand and the reason where the crew goes.', days: 3,
          rows: [row('105', bar(trip({ customer: 'Lakeview High School', cancelled_at: new Date(now - DAY).toISOString(),
            cancellation_reason: 'The game moved to a home field.', buses: [crewed('b105')] })))] },
      ],
    };

    // ── The crew ────────────────────────────────────────────────────────────
    const statusRows = [
      ['Not sent', 'off'], ['Pending assignment', 'pending-assignment'], ['Pending response', 'pending-response'],
      ['Confirmed', 'confirmed'], ['Confirmed by dispatch', 'confirmed', { source: 'dispatch' }], ['Declined', 'declined'],
    ].map(([customer, status, more], i) => row(BUSES[i].number, bar(trip({
      customer, start_date: day(1), end_date: day(2), buses: [{ bus: BUSES[i].id, crew: [[['d1', 'd2', 'd3', 'd4', 'd6', 'd7'][i], 'driver', status, more]] }],
    }))));
    // Marco off that day, on another trip, and off beside a co-driver, where the row is short.
    const other = trip({ customer: 'Harbor Tours', destination: 'Galveston, TX', start_date: day(20), end_date: day(21), buses: [crewed('b104')] });
    const dayOff = { trips: [], oos: [], off: [{ driver_id: 'd1', start_date: day(20), end_date: day(21) }] };
    const blockedRows = [
      ['Time off', dayOff, [['d1', 'driver', 'confirmed']]], ['On another trip', { trips: [other], off: [], oos: [] }, [['d1', 'driver', 'pending-response']], { confirmed: false }],
      ['Beside a co-driver', dayOff, [['d1', 'driver', 'confirmed'], ['d7', 'co-driver', 'confirmed']]],
    ].map(([customer, nearby, seats, more], i) => row(BUSES[i].number, bar(trip({
      customer, start_date: day(20), end_date: day(20), buses: [{ bus: BUSES[i].id, crew: seats }], ...more,
    }), { span: 1, nearby })));
    const crew = {
      id: 'crew', title: 'The crew',
      intro: "Each seat in role order, its name and the driver's answer, and once the vehicle leaves, no answer.",
      samples: [
        { name: 'Each status', note: 'A circle to each answer after the name, its shape saying it so colour is never the only sign: a gray ring not sent, dots waited on, a check yes, an X no.', days: 3, rows: statusRows },
        { name: 'Something in a driver\'s way', note: 'The red alert in the answer\'s place and what it is after the name, cut before the name where the row is short.', days: 3, rows: blockedRows },
        { name: 'Co-driver and relief', note: 'Every seat is its answer and then its name, in the order they drive, a relief in amber joined by the swap arrows in the bar’s ink, a co-driver by &.', days: 3,
          rows: [row('101', bar(trip({ customer: 'Coastal Youth Choir', destination: 'El Paso, TX', start_date: day(1), end_date: day(2), buses: [{ bus: 'b101',
            crew: [['d1', 'driver', 'confirmed'], ['d2', 'co-driver', 'pending-response'], ['d3', 'relief-start', 'confirmed'], ['d6', 'relief-end']] }] }), { span: 3 }))] },
        { name: 'Empty seats', note: 'A plus in the name\'s ink, counted in the red alert inside fourteen days and among the yellow other needs before.', days: 3,
          rows: [row('102', bar(trip({ customer: 'Due now', start_date: day(1), end_date: day(2), buses: [{ bus: 'b102', crew: [['d4', 'driver', 'confirmed']], roles: ['driver', 'co-driver', 'relief-end'] }] }))),
            row('103', bar(trip({ customer: 'Next month', start_date: day(30), end_date: day(31), buses: [{ bus: 'b103', roles: ['driver', 'co-driver'] }] })))] },
        { name: 'A crew that does not fit', note: 'Every name gives way in an ellipsis, so each seat and its mark still show.', days: 3,
          rows: [row('105', bar(trip({ customer: 'Riverbend Seniors', start_date: day(1), end_date: day(1), back: '17:00', buses: [{ bus: 'b105',
            crew: [['d7', 'driver', 'confirmed'], ['d8', 'co-driver', 'pending-response'], ['d6', 'relief-end', 'confirmed']] }] }), { span: 1 }))] },
        { name: 'Under way', note: 'Each driver\'s name with no answer once the vehicle has left, one who had declined too.', days: 3,
          rows: [row('106', bar(trip({ customer: 'Coastal Youth Choir', destination: 'El Paso, TX', buses: [{ bus: 'b106',
            crew: [['d1', 'driver', 'confirmed'], ['d2', 'co-driver', 'declined'], ['d3', 'relief-end', 'confirmed']] }] })))] },
      ],
    };

    // ── Alerts ──────────────────────────────────────────────────────────────
    /* A confirmed driver whom the leg changed for since they said yes: the
       view they accepted is the leg with its old pickup place. */
    const told = trip({ customer: 'Northside Band', destination: 'Austin, TX', buses: [{ bus: 'b105', crew: [['d4', 'driver', 'confirmed']] }] });
    const before = { ...told, trip_stops: told.trip_stops.map(s => (s.type === 'pickup' ? { ...s, name: 'Riverside Middle School' } : s)) };
    const toldRow = statuses.get(statusKey(told.id, 'd4', `${told.id}-outbound`, 'driver'));
    toldRow.acceptedView = window.SchedulerDriverJob?.viewNow(before, `${told.id}-outbound`, 'd4',
      { busesById, driversById, nameOf: window.SchedulerLegFacts.requirementLabel }) ?? null;
    const alerts = {
      id: 'alerts', title: 'Alerts',
      intro: "The alert ends the destination row with its count: red for a mistake or a due seat, amber for a problem, and nothing for paperwork, which the card lists.",
      samples: [
        { name: 'A hotel to book', note: 'A need that is a job, not equipment.', days: 3,
          rows: [row('101', bar(trip({ customer: 'Coastal Youth Choir', trip_reqs: { hotel: true }, buses: [crewed('b101')] })))] },
        { name: 'No one to call on the day', note: 'No day-of contact on a trip not marked as needing none.', days: 3,
          rows: [row('102', bar(trip({ customer: 'Harbor Tours', trip_contacts: [], buses: [crewed('b102')] })))] },
        { name: 'More passengers than seats', note: 'Said on every bar of the leg.', days: 3,
          rows: [row('103', bar(trip({ customer: 'Northside Band', passengers: 52, buses: [crewed('b103')] })))] },
        { name: 'A driver said no', note: 'The Contact list puts it right.', days: 3,
          rows: [row('104', bar(trip({ customer: 'Mesa Robotics Club', buses: [{ bus: 'b104', crew: [['d3', 'driver', 'declined']] }] })))] },
        { name: 'A driver to tell', note: 'The leg changed since they said yes.', days: 3, rows: [row('105', bar(told))] },
        { name: 'Hours of service', note: "A part-time driver's form not printed yet.", days: 3,
          rows: [row('106', bar(trip({ customer: 'Riverbend Seniors', buses: [{ bus: 'b106', crew: [['d5', 'driver', 'confirmed', { hos_form_printed: false }]] }] })))] },
        { name: 'The wrong type of vehicle', note: 'A mistake on the board, so red.', days: 3,
          rows: [row('104', bar(trip({ customer: 'Lakeview High School', buses: [{ ...crewed('b104'), type: 'Coach' }] })))] },
        { name: 'A vehicle short of a need', note: 'The trip asks for a sleeper this vehicle lacks.', days: 3,
          rows: [row('102', bar(trip({ customer: 'Coastal Youth Choir', destination: 'El Paso, TX', buses: [{ ...crewed('b102'), needs: { sleeper: true } }] })))] },
        { name: 'Both', note: 'A trip with a mistake and a job shows red for the mistake; the card lists both.', days: 3,
          rows: [row('103', bar(trip({ customer: 'Harbor Tours', trip_contacts: [], buses: [{ ...crewed('b103'), needs: { sleeper: true } }] })))] },
        { name: 'Nothing paid', note: 'A signed contract with nothing paid, followed up until a PO or payment is in.', days: 3,
          rows: [row('101', bar(trip({ customer: 'Riverbend Seniors', start_date: day(1), end_date: day(2), quoted_price: 4885, contract_status: 'Signed', buses: [crewed('b101')],
            trip_updates: [{ id: `u${++ids}`, created_at: new Date(now).toISOString(), kind: 'update', body: 'Quote signed' }] })))] },
      ],
    };

    // ── Selected and moved ──────────────────────────────────────────────────
    const pair = trip({ customer: 'Northside Band', destination: 'Austin, TX', bus_count: 2, buses: [crewed('b101'), { bus: 'b102', crew: [['d2', 'driver', 'confirmed']] }] });
    const used = (customer, state, bus = 'b101') => bar(trip({ customer, buses: [crewed(bus)] }), { state });
    const handled = {
      id: 'handled', title: 'Selected and moved',
      intro: 'What a bar wears while someone works with it.',
      samples: [
        { name: 'Selected', note: "Pressed, with the trip's other vehicles lifted beside it.", days: 3,
          rows: [row('101', bar(pair, { state: { pressed: true } })), row('102', bar(pair, { slot: 1, state: { classes: ['scheduler-bar--same-trip'] } }))] },
        { name: 'Card open', note: 'The trip whose card is showing.', days: 3, rows: [row('101', used('Coastal Youth Choir', { pressed: true, classes: ['scheduler-bar--open'] }))] },
        { name: 'Lifted', note: 'Held, ready to move to another vehicle.', days: 3, rows: [row('101', used('Harbor Tours', { classes: ['scheduler-bar--pressed'] }))] },
        { name: 'Left behind', note: 'Where a bar being dragged came from.', days: 3, rows: [row('101', used('Mesa Robotics Club', { classes: ['scheduler-bar--dragging'] }))] },
        { name: 'Saving', note: 'Moved, and the database has not answered yet.', days: 3, rows: [row('102', used('Riverbend Seniors', { saving: true }, 'b102'))] },
        { name: 'Saved', note: 'A ring that grows and fades once the move is kept.', days: 3, replay: true,
          rows: [row('103', used('Lakeview High School', { classes: ['scheduler-bar--saved'] }, 'b103'))] },
        { name: 'Refused', note: 'The same ring in red when a move or a change of seats is turned away.', days: 3, replay: true,
          rows: [row('104', used('Northside Band', { classes: ['scheduler-bar--refused'] }, 'b104'))] },
      ],
    };

    // ── Out on the road ─────────────────────────────────────────────────────
    const one = (name, note, b, more = {}) => ({ name, note, days: 3, rows: [row('101', b)], ...more });
    const road = {
      id: 'road', title: 'Out on the road',
      intro: 'While its vehicle is out, a bar is drawn as any bar is, and each driver\'s seat ends in a square of what Samsara has them doing.',
      samples: [
        one('At the wheel', 'The driver at the wheel, a green D.', live('Lakeview High School')),
        one('Two drivers', 'Each by their duty: D at the wheel and SB in the sleeper berth.', live('Riverbend Seniors', {
          span: 1, crew: [['d2', 'driver', 'confirmed'], ['d3', 'co-driver', 'confirmed']],
          bus: { drivers: [driver('d2', { left_ms: 48 * MIN }), driver('d3', { duty: 'sleeper', wheel: false, left_ms: 9 * HOUR, rest_since: new Date(now - 3 * HOUR - 15 * MIN).toISOString() })] } })),
        one('Resting', 'Neither driver at the wheel: one in the sleeper, one on duty.', live('Riverbend Seniors', {
          bus: { engine: 'idle', mph: 0, engine_at: new Date(now - 40 * MIN).toISOString(), drivers: [driver('d1', { duty: 'sleeper', wheel: false, left_ms: 2 * HOUR }), driver('d2', { duty: 'on', wheel: false })] },
          crew: [['d1', 'driver', 'confirmed'], ['d2', 'co-driver', 'confirmed']], next: atStop() })),
        one('Off duty', 'The engine off and its driver off duty.', live('Harbor Tours', { bus: { engine: 'off', mph: 0, engine_at: new Date(now - 70 * MIN).toISOString(), drivers: [driver('d1', { duty: 'off', wheel: false })] }, next: atStop() })),
        one('Waiting to leave', 'Parked near its last stop until its planned departure, which stands in place of an arrival.', live('Harbor Tours', {
          bus: { engine: 'off', mph: 0, engine_at: new Date(now - 3 * HOUR).toISOString(), lat: 26.27, lng: -98.21, drivers: [driver('d1', { duty: 'off', wheel: false })] },
          next: (() => { const n = toStop(); n.stops[0].leaves = now + 2 * HOUR; return n; })() })),
        one('Stopped on the way', 'Idling with its driver off duty, so no arrival until it moves.', live('Harbor Tours', {
          bus: { engine: 'idle', mph: 0, engine_at: new Date(now - 21 * MIN).toISOString(), drivers: [driver('d1', { duty: 'off', wheel: false })] } })),
        one('Relief handed over', 'A relief at start is done at the stop they hand the vehicle over at, the outline check while the driver drives on.', live('Riverbend Seniors', {
          crew: [['d1', 'driver', 'confirmed'], ['d3', 'relief-start', 'confirmed']], next: atStop() })),
        one('Logged out at a stop', 'No driver in the vehicle, so the driver\'s own duty, an OFF while they rest.', live('Harbor Tours', { bus: { engine: 'off', mph: 0, engine_at: new Date(now - 3 * HOUR).toISOString(), drivers: [] }, drivers: [driver('d1', { duty: 'off', wheel: false })], next: atStop() })),
        one('Signed out', 'Samsara has no duty for the driver at all, a red ?.', live('Mesa Robotics Club', { bus: { drivers: [] } })),
        one('Wrong vehicle', 'A driver logged into another vehicle, yellow with a ! cut out before the name.', live('Coastal Youth Choir', {
          crew: [['d2', 'driver', 'confirmed']], bus: { drivers: [] }, others: [{ bus_id: 'b119', drivers: [driver('d2')] }] })),
        one('Co-driver in another vehicle they ride', 'A co-driver in another of the trip\'s vehicles, the circle with an arrow before the name.', live('Coastal Youth Choir', {
          crew: [['d1', 'driver', 'confirmed'], ['d2', 'co-driver', 'confirmed']], bus: { drivers: [driver('d1')] },
          others: [{ bus_id: 'b119', drivers: [driver('d2', { wheel: false, duty: 'on' })] }], buses: new Map([['d2', ['b119']]]) })),
        one('Out, not confirmed', 'A vehicle out on a trip still unconfirmed: the red alert, since the bar\'s green has taken its red.', live('Mesa Robotics Club', { trip: { confirmed: false } })),
        one('In the vehicle, not yet confirmed', 'Samsara has the driver in the vehicle, and the board confirms them near yard-out.', live('Northside Band', {
          crew: [['d1', 'driver', 'pending-response']] })),
      ],
    };

    // ── The trip's tips ─────────────────────────────────────────────────────
    /* Each sample one bar and what a press on it opens, `tip`: `kind` the
       tip and `editor` the trip's updates as the office has them open, as
       trip-tips.js reads them. */
    const tipOf = (name, note, b, tip) => ({ name, note, days: 3,
      rows: [b.trip.trip_assignments[b.slot ?? 0]?.partner_id ? partnerRowOf(b.trip.trip_assignments[b.slot ?? 0].partner_id, b)
        : row(busesById.get(b.trip.trip_assignments[0]?.bus_id)?.number ?? '101', b)], tip });
    const said = [
      update('Gate 4 at the stadium, not the main doors', 2 * HOUR),
      { ...update('Coach Ortiz has the rooming list', DAY), actor_name: 'Luis', edited_at: new Date(now - DAY + HOUR).toISOString() },
      update('Quote sent for two coaches', 6 * DAY),
    ];
    const chatty = trip({ customer: 'Northside Band', destination: 'Austin, TX', buses: [crewed('b102')],
      trip_updates: [...said, ...['Deposit in', 'Asked for the stops', 'Stops in', 'Hotel booked'].map((body, i) => update(body, (8 + i) * DAY))] });
    const quiet = trip({ customer: 'Coastal Youth Choir', buses: [crewed('b101')], trip_updates: said });
    const shut = trip({ customer: 'Mesa Robotics Club', start_date: day(-2), end_date: day(-1), depart: '07:00', back: '17:00', quoted_price: 1850,
      trip_payments: [{ amount: 610, date: day(-9) }], buses: [{ bus: 'b104', backAt: [day(-1), '17:40'], crew: [['d6', 'driver', 'confirmed']] }] });
    const routed = trip({ customer: 'Riverbend Seniors', destination: 'Laredo, TX', buses: [{ bus: 'b105', spotAt: [day(0), '07:34'], crew: [['d1', 'driver', 'confirmed']] }] });
    // A bus out past its pickup and on its way back to the yard, by the trip's own stops.
    const onRoute = live('Lakeview High School');
    const routeStops = window.SchedulerRoad.stopsOf(onRoute.trip, 'outbound');
    onRoute.live.look.next = { stops: routeStops, where: { reached: 0, at: false, next: 1, arrived: [now - 2 * HOUR + 4 * MIN] }, stop: routeStops[1], at: false, arrival: now + 50 * MIN, late: 0 };
    // A long route: six stops between the pickup and the yard, the yard last.
    const lengthen = (t, clocks) => {
      const pickup = t.trip_stops.find(s => s.type === 'pickup');
      t.trip_stops.find(s => s.type === 'return').position = 99;
      t.trip_stops.push(...['Riverside Middle School', 'Harbor Elementary', 'Oak Park Diner', 'Mission Plaza', 'Lakeview Arena', 'Bayfront Hotel']
        .map((name, k) => ({ id: `s${++ids}`, leg: 'outbound', position: k + 1, type: 'stop', name, arrive: clocks[k], route_id: pickup.route_id })));
      return t;
    };
    const longTrip = lengthen(trip({ customer: 'Northside Band', destination: 'San Antonio, TX', back: '21:30', buses: [crewed('b106')] }),
      ['08:30', '08:50', '11:30', '15:45', '17:00', '18:45']);
    // The band stays two hours at the diner, so the tip says when it departs.
    longTrip.trip_stops.find(s => s.name === 'Mission Plaza').depart_prev = '13:30';
    const longOut = live('Harbor Tours');
    lengthen(longOut.trip, [-150, -120, -90, -40, 30, 80].map(m => clockAt(now + m * MIN)));
    const longStops = window.SchedulerRoad.stopsOf(longOut.trip, 'outbound');
    longOut.live.look.next = { stops: longStops, where: { reached: 4, at: false, next: 5, arrived: [-175, -148, -118, -86, -38].map(m => now + m * MIN) },
      stop: longStops[5], at: false, arrival: now + 34 * MIN, late: 4 };
    const tips = {
      id: 'tips', title: "The trip's tips",
      intro: 'What a press on a bar opens: its tip, what is wrong and then Updates, the route and the live card, and on a phone the trip\'s screen.',
      samples: [
        tipOf('Alerts', 'What is wrong first, each alert its icon and its words, a link to where it is put right, then Updates.',
          bar(trip({ customer: 'Harbor Tours', trip_contacts: [], buses: [{ ...crewed('b103'), needs: { sleeper: true } }] })), { kind: 'card' }),
        tipOf('Updates', 'Newest first, each over who wrote it and when, then Add update.', bar(quiet), { kind: 'card' }),
        tipOf('No updates', 'Said so, over Add update.', bar(trip({ customer: 'Lakeview High School', buses: [crewed('b101')] })), { kind: 'card' }),
        tipOf('More than five', 'The newest five, and the rest behind Show all.', bar(chatty), { kind: 'card' }),
        tipOf('Writing an update', 'Add update opens a box in its place, as an update\'s pencil opens it with a Delete that asks first.', bar(quiet),
          { kind: 'card', editor: { quick: 'Driver to call Coach Ortiz at 7' } }),
        tipOf('Close-out', 'A trip back: what it came to and a link to each thing close-out still asks, then Updates.', bar(shut), { kind: 'card' }),
        tipOf("A partner's vehicle on the phone", 'The partner, its coach and its driver, each phone a press that calls.',
          bar(covered, { slot: 1 }), { kind: 'sheet' }),
        tipOf('The route', 'The yard out, the pickup, each stop and the yard back, planned beside what happened.', bar(routed), { kind: 'route' }),
        tipOf('The route on the road', 'A stop reached checked with when, and the next one\'s estimate.', onRoute, { kind: 'route' }),
        tipOf('A long route', 'Five rows, then Full route with the count of stops.',
          bar(longTrip), { kind: 'route' }),
        tipOf('A long route on the road', 'The five rows from the last stop reached.',
          longOut, { kind: 'route' }),
        tipOf("The trip's screen", 'On a phone: the trip whole, Call, Text, Itinerary and Track, and its parts, Now, Crew, Route, People, Money, Files and Updates, each a part the editor changes with an Edit.',
          bar(quiet), { kind: 'sheet' }),
        tipOf("The trip's screen on the road", 'A vehicle out says how it is doing, Track opens it on the Live map, and its live card is under Now: its warnings, the map, the stops to come, each driver\'s clocks and an engine lamp that is on.',
          live('Northside Band', { bus: { fault: 'check', faults: ['Check engine lamp'], drivers: [driver('d1', { drive_ms: 6 * HOUR, shift_ms: 9 * HOUR, cycle_ms: 40 * HOUR })] } }), { kind: 'sheet' }),
      ],
    };

    /* EVERY MARK AT ONCE, on a bar of each colour: every flag one bar can
       hold set together. The blue is confirmed and leaves in two days, so
       its problems are due and its alert is the error; the red is
       unconfirmed and a month off, so its alert is the warning and its empty
       seat is not yet one. */
    const everything = trip({
      destination: 'Fort Davis, TX', customer: 'Cedar Ridge Marching Band', trip_type: 'one_way',
      start_date: day(2), end_date: day(3), depart: '23:30', back: '01:30', passengers: 60,
      routes: ['Varsity', 'Junior varsity'], trip_contacts: [], itinerary_not_needed: false,
      trip_updates: [update('Gate 4 at the stadium, not the main doors', 3 * HOUR)],
      buses: [{ bus: 'b104', type: 'Coach', needs: { sleeper: true }, route: 0,
        crew: [['d1', 'driver', 'confirmed'], ['d2', 'co-driver', 'pending-response'], ['d3', 'relief-start', 'declined'], ['d6', 'relief-end']] }],
    });
    // Out of the yard at 11:30 the night before the group's 5:30 spot, so the departure is marked −1.
    for (const s of everything.trip_stops) if (s.type === 'pickup') Object.assign(s, { depart_prev_date: day(1), spot: '05:30', spot_date: day(2) });
    const unconfirmed = trip({
      destination: 'Santa Fe, NM', customer: 'Pine Hollow Seniors', confirmed: false, passengers: 60,
      start_date: day(30), end_date: day(31), return_start_date: day(33), return_end_date: day(34), returnDepart: '08:00', returnBack: '18:00',
      trip_updates: [update('Asked for the rooming list', 4 * DAY)],
      buses: [{ bus: 'b106', roles: ['driver', 'relief-start'], crew: [['d8', 'driver', 'declined'], ['d7', 'relief-end']] }],
    });
    /* A partner's coach on a trip that is back, paid in full and not yet
       invoiced, so it wears Paid and its partner's the
       outline check; and a partner's coach, not yet confirmed, on a
       trip since cancelled. A cancelled trip is never back, so the two are
       bars of their own. */
    const coveredHome = trip({
      destination: 'Big Spring, TX', customer: 'Juniper Creek Chorale', start_date: day(-3), end_date: day(-2), depart: '07:00', back: '17:00',
      quoted_price: 2400, trip_payments: [{ amount: 2400, date: day(-5) }], trip_updates: [update('Back at the church, all accounted for', DAY)],
      buses: [{ partner: answered }],
    });
    const coveredCancelled = trip({
      destination: 'Abilene, TX', customer: 'Mesquite Valley Riders', start_date: day(4), end_date: day(5),
      cancelled_at: new Date(now - DAY).toISOString(), cancellation_reason: 'The show moved to the spring.',
      trip_updates: [update('Cancelled by phone; the partner is told', DAY)], buses: [{ partner: { id: 'p2' } }],
    });
    /* A BAR OF EACH STATE a trip passes through, unconfirmed, confirmed,
       out, back and cancelled, each the board's own; `count` how many,
       from the first. */
    const stateTrips = (count = 5) => [
      ['Unconfirmed', bar(trip({ customer: 'Unconfirmed', confirmed: false, start_date: day(30), end_date: day(30), buses: [crewed('b101')] }))],
      ['Confirmed', bar(trip({ customer: 'Confirmed', start_date: day(3), end_date: day(3), buses: [crewed('b101')] }))],
      ['Out', live('Out')],
      ['Back', bar(trip({ customer: 'Back', start_date: day(-2), end_date: day(-2), depart: '07:00', back: '17:00', buses: [crewed('b101')] }))],
      ['Cancelled', bar(trip({ customer: 'Cancelled', start_date: day(5), end_date: day(5), cancelled_at: new Date(now - DAY).toISOString(),
        cancellation_reason: 'The game moved to a home field.', buses: [crewed('b101')] }))],
    ].slice(0, count);
    /* EVERY SEAT MARK, ALERT MARK, TAG AND NOTE: a bar to each state, one
       under another across the whole board, the state's name its first
       line, with `marks` set, so components.js lays every mark of that kind
       on it in place of its words. `bare`, so the rows have no head. */
    const stateRows = (marks, count = 5) => stateTrips(count)
      .map(([state, b]) => row(state, { ...b, start: 0, span: 1, marks, named: state }));
    /* EVERY HANDLING STATE, a row to each, side by side on one vehicle's row
       of a week, the bars with their own words and the state's in place of
       the destination, `more` what each bar adds and `count` how many of
       the states it is ever in, as the first three, unconfirmed, confirmed
       and out, are the only ones that move. */
    const stateBars = (more, dest, count) => row('101',
      ...stateTrips(count).map(([, b], start) => ({ ...b, trip: { ...b.trip, destination: dest }, start, span: 1, ...more })));
    const alertMarks = { name: 'Every alert mark', days: 1, bare: true, wide: true, rows: stateRows('alerts'),
      note: 'Updates with no update and with its age, its dot red for a mistake and yellow for a problem or another need, a trip back with nothing paid, and a cancelled trip\'s tag.' };
    const tagMarks = { name: 'Every tag', days: 1, bare: true, wide: true, rows: stateRows('tags'),
      note: 'The way a leg goes, which leg it is, and a trip back\'s billing.' };
    const seatMarks = { name: 'Every seat mark', days: 1, bare: true, wide: true, rows: stateRows('seats', 4),
      note: 'What a seat shows in each state. A cancelled trip shows its reason instead.' };
    const allMarks = { name: 'Every mark at once', days: 4, wide: true,
      note: 'Every flag set at once on a blue bar and a red one, then a partner\'s coach on a trip back and on one cancelled.',
      rows: [row('104', bar(everything)), row('106', bar(unconfirmed)), partnerRowOf('p1', bar(coveredHome)), partnerRowOf('p2', bar(coveredCancelled))] };

    const handling = { name: 'Every handling state', days: 7, wide: true, replay: true,
      note: 'A row to each, named where the destination goes, on the trip states it happens to, since a trip back or cancelled never moves.',
      rows: [['Selected', { pressed: true }, 5], ['Card open', { pressed: true, classes: ['scheduler-bar--open'] }, 5],
        ['Lifted', { classes: ['scheduler-bar--pressed'] }, 3], ['Left behind', { classes: ['scheduler-bar--dragging'] }, 3],
        ['Saving', { saving: true }, 3], ['Saved', { classes: ['scheduler-bar--saved'] }, 3], ['Refused', { classes: ['scheduler-bar--refused'] }, 3],
      ].map(([dest, state, count]) => stateBars({ state }, dest, count)) };

    // A sample further down, whose bars the note and time marks are taken from.
    const sample = (section, name) => section.samples.find(s => s.name === name);
    /* EVERY NOTE AND TIME MARK, each the part bar.js or road-bar.js draws on
       a sample's bar, `take` the selector it is taken from that bar by and
       `said` its tooltip where the part has none. */
    const part = (of, take, said) => ({ of, take, said });
    const first = name => sample(tripBar, name).rows[0].bars[0];
    const timed = customer => sample(tripBar, 'Times').rows.find(r => r.bars[0].trip.customer === customer).bars[0];
    const noteMarks = { name: 'Every note and time mark', days: 1, bare: true, wide: true,
      note: 'No vehicle, the customer driving, a cancelled trip\'s reason, and the planned times\' marks.',
      rows: stateRows([
        [part(first('Needs a vehicle'), '.scheduler-crew')],
        [part(first('Customer drives'), '.scheduler-crew')],
        [part(first('Cancelled'), '.scheduler-crew')],
        [part(bar(everything), '.scheduler-bar__when:has(> .scheduler-bar__day-before)'),
          part(timed('Back after midnight'), '.scheduler-bar__when:has(> .scheduler-bar__next-day)'),
          part(timed('No times yet'), '.scheduler-bar__none', 'Times not set')],
      ]) };
    const marks = {
      id: 'marks', title: 'Every mark',
      intro: 'Each kind of mark and each handling state on a bar of each trip state, unconfirmed, confirmed, out, back and cancelled, then every mark at once.',
      samples: [seatMarks, alertMarks, tagMarks, noteMarks, handling, allMarks],
    };
    /* THE BUS TILE, a bus's head on the Mac's board, each with what
       samsara-now says of it, `live`, or null for a bus it does not answer
       for. A bus is in the yard unless its sample puts it away, and `out`
       is a bus seen out on its trip. */
    const tile = (bus, live, ...bars) => ({ head: busesById.get(bus).number, bus, live, yard, bars });
    const tileLive = o => ({ engine: 'off', engine_at: new Date(now - 6 * HOUR).toISOString(), fuel: 80, def: 60, fault: null, faults: [], place: 'McAllen, TX, 78501', lat: yard[0], lng: yard[1], ...o });
    const tileAway = place => ({ place, lat: away[0], lng: away[1] });
    const busTile = {
      id: 'bus-tile', title: 'The vehicle tile',
      intro: 'A vehicle\'s tile level with its bar: its drawing and number, with a sign at the line\'s end for its papers and one for the vehicle itself while either has an alert; then, up from the foot, its fuel with its sleeper and lift at the line\'s end, its state over that, and over the state its pin and where it is while it is out of the yard. An alert\'s words are the tip\'s.',
      samples: [
        { name: 'At rest in the yard', note: 'The number, an empty second line since it is in the yard, the power mark before how long the engine has been off, and the pump filled as far as the tank before its percent, both quieted, since a bus at rest asks nothing, with the sleeper and lift at the fuel\'s line end.', days: 3, tiles: true,
          rows: [tile('b101', tileLive({ fuel: 78 }),
            bar(trip({ customer: 'Coastal Youth Choir', destination: 'El Paso, TX', buses: [crewed('b101')] })))] },
        { name: 'Moving', note: 'Its town after the pin under the number, the dial before its speed, in green, and the fuel alone on its line for a vehicle with no sleeper or lift.', days: 3, tiles: true,
          rows: [tile('b102', tileLive({ engine: 'on', engine_at: new Date(now - 2 * HOUR).toISOString(), mph: 57, fuel: 64, ...tileAway('Falfurrias, TX, 78355') }),
            bar(trip({ customer: 'Harbor Tours', destination: 'Galveston, TX', buses: [crewed('b102')] })))] },
        { name: 'A yellow alert', note: 'A low DEF is the engine in yellow at the number\'s line end. Idling past 30 minutes is the driver\'s, so it draws no sign at the number, and the pause bars and how long turn yellow; a low tank\'s pump, the fuel in it and its percent are orange.', days: 3, tiles: true,
          rows: [tile('b106', tileLive({ engine: 'idle', engine_at: new Date(now - 34 * MIN).toISOString(), fuel: 22, def: 9 }),
            bar(trip({ customer: 'Riverbend Seniors', destination: 'Laredo, TX', buses: [crewed('b106')] })))] },
        { name: 'A red alert', note: 'The engine\'s stop lamp, the engine in red.', days: 3, tiles: true,
          rows: [tile('b119', tileLive({ fuel: 72, fault: 'stop' }),
            bar(trip({ customer: 'Northside Band', destination: 'Austin, TX', buses: [crewed('b119')] })))] },
        { name: 'Maintenance overdue', note: 'Maintenance Samsara counts overdue is the engine in yellow, and a speed over 75 is yellow.', days: 3, tiles: true,
          rows: [tile('b103', tileLive({ engine: 'on', mph: 79, fuel: 58, due: [{ title: 'Oil change', status: 'overdue', words: 'Overdue by 933 mi' }], ...tileAway('Encino, TX, 78353') }),
            bar(trip({ customer: 'Mesa Robotics Club', destination: 'Houston, TX', buses: [crewed('b103')] })))] },
        { name: 'Its papers and the vehicle, both', note: 'The document in red for an expired paper, then the engine in yellow for the engine\'s warning lamp.', days: 3, tiles: true,
          rows: [tile('b122', tileLive({ fuel: 66, fault: 'check' }),
            bar(trip({ customer: 'Lakeview High School', destination: 'Corpus Christi, TX', buses: [crewed('b122')] })))] },
        { name: 'Out on a trip', note: 'The card green, every word and icon in its dark ink, the state over the fuel.', days: 3, tiles: true,
          rows: [{ ...tile('b105', tileLive({ engine: 'idle', engine_at: new Date(now - 14 * MIN).toISOString(), fuel: 100, ...tileAway('Brownsville, TX, 78520') })), out: true }] },
        { name: 'Out on a trip, with an alert', note: 'On green a sign is black and filled with its colour, as a low tank\'s pump is, and a speed over 75 is the dark ink in semibold, since yellow does not read there.', days: 3, tiles: true,
          rows: [{ ...tile('b106', tileLive({ engine: 'on', mph: 79, fuel: 21, fault: 'check', ...tileAway('Abbott, TX, 76621') })), out: true }] },
        { name: 'No signal', note: 'Unknown after its pin, the crossed-out antenna before how long since it was heard from, the last fuel, and an unsafe inspection the engine in red.', days: 3, tiles: true,
          rows: [tile('b103', { engine: null, seen: new Date(now - 25 * MIN).toISOString(), fuel: 64,
            inspections: [{ status: 'unsafe', kind: 'post', at: new Date(now - HOUR).toISOString() }] },
            bar(trip({ customer: 'Harbor Tours', destination: 'Galveston, TX', buses: [crewed('b103')] })))] },
        { name: 'A minibus', note: 'A vehicle of a later type wears its type\'s drawing for its number, here the solid shuttle, and a low DEF is the engine in yellow.', days: 3, tiles: true,
          rows: [tile('b130', tileLive({ fuel: 70, def: 9 }), bar(trip({ customer: 'Riverbend Seniors', destination: 'Brownsville, TX', buses: [crewed('b130')] })))] },
        { name: 'A long number', note: 'Cut short with an ellipsis before its sign on line 1, the whole of it in the tip and title.', days: 3, tiles: true,
          rows: [tile('b120', tileLive({ fuel: 100, def: 9 }), bar(trip({ customer: 'Northside Band', destination: 'Austin, TX', buses: [crewed('b120')] })))] },
        { name: 'A vehicle Samsara does not answer for', note: 'No place and no fuel, and an inspection within 45 days the document in yellow.', days: 3, tiles: true,
          rows: [tile('b121', null, bar(trip({ customer: 'Mesa Robotics Club', destination: 'Houston, TX', buses: [crewed('b121')] })))] },
        { name: 'A partner\'s vehicle and No vehicle', note: 'A partner\'s name over its mark, and No vehicle over how many still want one.', days: 3, tiles: true,
          rows: [partnerRowOf('p1', bar(covered, { slot: 1 })), row('No vehicle', bar(trip({ customer: 'Mesa Robotics Club', destination: 'Port Aransas, TX' }), { assign: null }))] },
        { name: 'Stacked trips', note: 'Two trips on one day 8px apart, the tile on the first trip\'s lines.', days: 3, tiles: true,
          rows: [tile('b105', tileLive({}), bar(trip({ customer: 'Riverbend Seniors', destination: 'San Antonio, TX', buses: [crewed('b105')] }), { span: 2 }),
            bar(trip({ customer: 'Lakeview High School', destination: 'Corpus Christi, TX', buses: [crewed('b105')] }), { start: 1, span: 2 }))] },
      ],
    };
    return { busesById, driversById, partnersById, statuses, sections: [marks, tripBar, crew, alerts, handled, road, tips, busTile] };
  }

  window.SchedulerComponentsData = { build };
})();
