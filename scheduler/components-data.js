/* ==========================================================================
   Rux Scheduler — COMPONENTS DATA, the invented samples components.html draws
   --------------------------------------------------------------------------
   Trips, buses, drivers and Samsara answers made up for the components page,
   one sample for each state a bar can be in, dated from the moment the page
   opens so a bar due today is due and a bus out is out. Nothing here is the
   office's: every name, number and place is invented.

   `build()` makes them afresh and hands back `{ busesById, driversById,
   partnersById, statuses, sections }`. A section is `{ id, title, intro, samples }`, and a
   sample `{ name, note, days, rows, replay, wide, lines }`, where each row
   is `{ head, bars }` and each bar `{ trip, leg, slot, start, span, fromPrev, toNext,
   state, live, marks }`: `state` the classes and attributes the board puts on a bar
   as it is used, `live` a bus out on its trip, `{ bus, look, before }`,
   `look` what live-trip.js reads and `before` the answer before this one,
   and `marks` a bar drawn with every seat glyph, `seats`, every alert
   mark, `alerts`, or every tag, `tags`, in place of its words, or with
   lines of parts taken from other bars, each `{ of, take, said }`. A
   sample's `lines` is how many lines its bars stand where it lays more
   than the board's.
   A sample with `replay` plays once as drawn, and again from scratch on its
   button. A `wide` sample takes the page's whole width rather than a
   column of it. A sample with `tip` is one bar and what a press on it opens,
   `{ kind, section, editor }`: `kind` route, driver, partner, live, card or sheet,
   `section` the card's part, and `editor` the updates as open, as
   trip-tips.js reads them.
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

    // ── The trip bar ────────────────────────────────────────────────────────
    const colours = [
      ['Standard, confirmed', {}],
      ['Standard, unconfirmed', { confirmed: false, start_date: day(90), end_date: day(91) }],
      ['Teal', { trip_bar_color: 'teal' }],
      ['Green', { trip_bar_color: 'green' }],
      ['Purple', { trip_bar_color: 'purple' }],
      ['Placeholder', { trip_bar_color: 'amber', confirmed: false, start_date: day(90), end_date: day(91) }],
      ['Back from its trip', { start_date: day(-3), end_date: day(-3) }],
    ].map(([customer, o], i) => {
      const bus = BUSES[i % BUSES.length];
      return row(bus.number, bar(trip({ customer, buses: [crewed(bus.id)], ...o })));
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
      ['No times yet', { depart: null, back: null }],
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
        { name: 'Colours', note: 'Blue, red until confirmed, a colour the office paints, amber for a placeholder and grey once back.', days: 3, rows: colours },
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
        { name: 'Back at the yard', note: 'Grey, the drivers in outline, and how it closed where the alert would stand: Paid, a balance warning or Incomplete.', days: 3,
          rows: [row('102', bar(trip({ customer: 'Northside Band', start_date: day(-2), end_date: day(-1), depart: '07:00', back: '17:00', actual_miles: null,
            buses: [{ bus: 'b102', crew: [['d2', 'driver', 'pending-response', { pay: null }]] }] }))),
            row('103', bar(trip({ customer: 'Harbor Tours', start_date: day(-2), end_date: day(-1), depart: '07:00', back: '17:00', quoted_price: 1850, actual_miles: 412,
              trip_payments: [{ amount: 1850, date: day(-3) }], buses: [{ bus: 'b103', crew: [['d4', 'driver', 'confirmed']] }] }))),
            row('104', bar(trip({ customer: 'Mesa Robotics Club', start_date: day(-2), end_date: day(-1), depart: '07:00', back: '17:00', quoted_price: 1850,
              trip_payments: [{ amount: 610, date: day(-9) }], buses: [{ bus: 'b104', backAt: [day(-1), '17:40'], crew: [['d6', 'driver', 'confirmed']] }] }))),
            row('105', bar(trip({ customer: 'Coastal Youth Choir', start_date: day(-2), end_date: day(-1), depart: '07:00', back: '17:00', quoted_price: 1850,
              trip_payments: [{ amount: 1850, date: day(-3) }], actual_miles: 388, invoice_number: '4108', buses: [{ bus: 'b105', spotAt: [day(-2), '06:52'], backAt: [day(-1), '16:52'], crew: [['d1', 'driver', 'confirmed']] }] })))] },
        { name: 'Times', note: 'Out and back in short form, +1 after midnight and a dimmed dash for a time not set.', days: 3, rows: times },
        { name: 'Update ages', note: "The newest update's age in neutral text, the row a button that opens Updates.", days: 3, rows: aged },
        { name: 'A vehicle a partner covers', note: 'A partner\'s coach in its partner\'s row, the partner where the drivers go.', days: 3,
          rows: [row('101', bar(covered)), partnerRowOf('p1', bar(covered, { slot: 1 })), partnerRowOf('p2', bar(covered, { slot: 2 }))] },
        { name: 'Needs a vehicle', note: 'A leg with no vehicle yet, in the No vehicle row.', days: 3,
          rows: [row('No vehicle', bar(trip({ customer: 'Mesa Robotics Club', destination: 'Port Aransas, TX' }), { assign: null }))] },
        { name: "A partner's answer and its trip back", note: 'A yellow clock until the partner confirms, a green check once it has, and the building in outline once back.', days: 3,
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
    const crew = {
      id: 'crew', title: 'The crew',
      intro: "Each seat in role order behind the driver's answer, and once the vehicle leaves, what Samsara has them doing.",
      samples: [
        { name: 'Each status', note: 'A shape to each answer, so colour is never the only sign.', days: 3, rows: statusRows },
        { name: 'Co-driver and relief', note: 'Every seat wears its answer before its name; a relief at either end is the clock.', days: 3,
          rows: [row('101', bar(trip({ customer: 'Coastal Youth Choir', destination: 'El Paso, TX', start_date: day(1), end_date: day(2), buses: [{ bus: 'b101',
            crew: [['d1', 'driver', 'confirmed'], ['d2', 'co-driver', 'pending-response'], ['d3', 'relief-start', 'confirmed'], ['d6', 'relief-end']] }] }), { span: 3 }))] },
        { name: 'Empty seats', note: 'A person in outline, counted in the red alert inside fourteen days and on the quiet mark before.', days: 3,
          rows: [row('102', bar(trip({ customer: 'Due now', start_date: day(1), end_date: day(2), buses: [{ bus: 'b102', crew: [['d4', 'driver', 'confirmed']], roles: ['driver', 'co-driver', 'relief-end'] }] }))),
            row('103', bar(trip({ customer: 'Next month', start_date: day(30), end_date: day(31), buses: [{ bus: 'b103', roles: ['driver', 'co-driver'] }] })))] },
        { name: 'A crew that does not fit', note: 'Every name gives way in an ellipsis, so each seat and its mark still show.', days: 3,
          rows: [row('105', bar(trip({ customer: 'Riverbend Seniors', start_date: day(1), end_date: day(1), back: '17:00', buses: [{ bus: 'b105',
            crew: [['d7', 'driver', 'confirmed'], ['d8', 'co-driver', 'pending-response'], ['d6', 'relief-end', 'confirmed']] }] }), { span: 1 }))] },
        { name: 'Under way', note: 'Each driver a grey question mark until Samsara says what they are doing.', days: 3,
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
    const yard = [26.2034, -98.2300];
    const away = [26.9000, -98.4000];
    /* A trip out now, three hours gone and five to go, and what live-trip.js
       reads of its bus: on its way from the pickup to the Alamodome. */
    const liveStops = () => [
      { key: 'p', type: 'pickup', name: 'Lakeview High School', point: [26.25, -98.2], due: now - 2 * HOUR },
      { key: 's', type: 'stop', name: 'Alamodome', point: [29.41, -98.48], due: now + 2 * HOUR },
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
      });
      // Each sample its own bus to Samsara, since the brake lights compare a bus with its last answer.
      const busId = `sam-${++ids}`;
      const bus = samsara({ bus_id: busId, ...o.bus });
      const look = {
        bus, next: o.next ?? toStop(), named: (o.crew ?? [['d1']]).map(c => c[0]), now, yard, yardOut: out,
        others: o.others ?? [], buses: o.buses ?? new Map(), numberOf: id => busesById.get(id)?.number ?? null, drives: o.drives ?? [], day: o.day ?? 0,
      };
      return bar(t, { span: o.span ?? 2, live: { bus, look, before: o.before ? samsara({ bus_id: busId, ...o.bus, ...o.before }) : null } });
    }
    const one = (name, note, b, more = {}) => ({ name, note, days: 3, rows: [row('101', b)], ...more });
    /* The live bars a road sample and the note and time marks both draw,
       each call its own trip and bus, so each starts as a bus does. */
    const lateBack = () => live('Harbor Tours', { span: 1, back: now + 20 * MIN,
      next: (() => { const stops = liveStops(); return { stops, where: { reached: 1, at: false, next: 2 }, stop: stops[2], at: false, arrival: now + 65 * MIN, late: 0 }; })() });
    const pastReturn = () => live('Mesa Robotics Club', { span: 1, yardOut: now - 9 * HOUR, back: now - 45 * MIN });
    const noSignal = () => live('Mesa Robotics Club', { bus: { engine: null, mph: null, heading: null, fuel: null, seen: new Date(now - 25 * MIN).toISOString(), drivers: [] } });
    const road = {
      id: 'road', title: 'Out on the road',
      intro: 'While its vehicle is out, a bar lights from Samsara with its times, its warnings and each driver\'s duty; Motion above sets how much it moves.',
      samples: [
        one('At highway speed', 'A green bar lit for every 16 mph.', live('Lakeview High School')),
        one('One day wide', 'The narrowest a bar gets: the rows are laid out for it.', live('Northside Band', { span: 1 })),
        one('Two drivers', 'Both by name, the one at the wheel first.', live('Riverbend Seniors', {
          span: 1, crew: [['d2', 'driver', 'confirmed'], ['d3', 'co-driver', 'confirmed']],
          bus: { drivers: [driver('d2', { left_ms: 48 * MIN }), driver('d3', { duty: 'sleeper', wheel: false, left_ms: 9 * HOUR, rest_since: new Date(now - 3 * HOUR - 15 * MIN).toISOString() })] },
          next: toStop({ arrival: now + 2 * HOUR + 22 * MIN }) })),
        one('Late back to the yard', 'When it is now expected back, in amber, in place of the planned return.', lateBack()),
        one('Past its return', 'Still out after the planned return, its time in amber.', pastReturn()),
        one('On its second day', 'A longer trip stands its rows in today\'s column while out.', live('Coastal Youth Choir', { span: 3, day: 1 })),
        one('At a crawl', 'No bar lit yet.', live('Northside Band', { bus: { mph: 6, place: 'Downtown San Antonio' } })),
        one('Idling', 'The engine running and the vehicle still.', live('Coastal Youth Choir', { bus: { engine: 'idle', mph: 0, engine_at: new Date(now - 16 * MIN).toISOString() }, next: atStop() })),
        one('Resting', 'Neither driver at the wheel.', live('Riverbend Seniors', {
          bus: { engine: 'idle', mph: 0, engine_at: new Date(now - 40 * MIN).toISOString(), drivers: [driver('d1', { duty: 'sleeper', wheel: false, left_ms: 2 * HOUR }), driver('d2', { duty: 'on', wheel: false })] },
          crew: [['d1', 'driver', 'confirmed'], ['d2', 'co-driver', 'confirmed']], next: atStop() })),
        one('Engine off', 'The engine off and its driver off duty.', live('Harbor Tours', { bus: { engine: 'off', mph: 0, engine_at: new Date(now - 70 * MIN).toISOString(), drivers: [driver('d1', { duty: 'off', wheel: false })] }, next: atStop() })),
        one('No signal', 'No signal in place of the times, and the drivers unknown.', noSignal()),
        one('Starting', 'The bar shudders while its engine cranks, once a page load.', live('Lakeview High School'), { replay: true }),
        one('Not rolling', 'Red, the engine still off at the yard near yard-out, its badge blinking its first minute.', live('Northside Band', {
          yardOut: now + 5 * MIN, bus: { engine: 'off', mph: 0, engine_at: new Date(now - 70 * MIN).toISOString(), lat: yard[0], lng: yard[1], drivers: [] },
          next: { stops: liveStops(), where: { reached: -1, at: false, next: 0 }, stop: liveStops()[0], at: false, arrival: null, late: 0 } }), { replay: true }),
        one('Wrong vehicle', 'Red, a driver logged into another vehicle, named in the crew with it.', live('Coastal Youth Choir', {
          crew: [['d2', 'driver', 'confirmed']], bus: { drivers: [] }, others: [{ bus_id: 'b119', drivers: [driver('d2')] }] })),
        one('Co-driver in another vehicle they ride', 'A co-driver in another of the trip\'s vehicles, named in the row\'s ink with no warning.', live('Coastal Youth Choir', {
          crew: [['d1', 'driver', 'confirmed'], ['d2', 'co-driver', 'confirmed']], bus: { drivers: [driver('d1')] },
          others: [{ bus_id: 'b119', drivers: [driver('d2', { wheel: false, duty: 'on' })] }], buses: new Map([['d2', ['b119']]]) })),
        one('Late to spot', 'Amber, the vehicle reaching the pickup after its spot.', live('Riverbend Seniors', {
          next: (() => { const stops = liveStops(); stops[0].due = now + 6 * MIN; return { stops, where: { reached: -1, at: false, next: 0 }, stop: stops[0], at: false, arrival: now + 25 * MIN, late: 19 }; })() })),
        one('Short on hours', 'Amber, the hours left short of the drive before the next rest.', live('Harbor Tours', {
          crew: [['d3', 'driver', 'confirmed']], bus: { drivers: [driver('d3', { left_ms: 50 * MIN })] }, drives: [{}, { min: 270 }, { min: 300 }] })),
        one('Low fuel', 'Under a quarter of a tank, the tank amber.', live('Northside Band', { bus: { fuel: 18 } })),
        one('Stop lamp', 'Red, the engine\'s stop lamp on.', live('Riverbend Seniors', { bus: { fault: 'stop', faults: ['Coolant temperature high'], mph: 0, engine: 'idle' }, next: atStop() }), { replay: true }),
        one('In the vehicle, not yet confirmed', 'Samsara has the driver in the vehicle, and the board confirms them near yard-out.', live('Northside Band', {
          crew: [['d1', 'driver', 'pending-response']] })),
        one('Someone else at the wheel', 'A driver the bar does not name, in red as not on the trip.', live('Harbor Tours', { bus: { drivers: [driver('d9', { name: 'Omar Diaz', left_ms: 6 * HOUR })] } })),
      ],
    };

    // ── The trip's tips ─────────────────────────────────────────────────────
    /* Each sample one bar and what a press on it opens, `tip`: `kind` the
       tip, `section` the card's part open, and `editor` the trip's updates
       as the office has them open, as trip-tips.js reads them. */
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
      intro: 'What a press on a bar opens: Alerts, Updates, the route and the live card, and on a phone the half sheet.',
      samples: [
        tipOf('Alerts', 'Each alert its icon and its words, a link to where it is put right.',
          bar(trip({ customer: 'Harbor Tours', trip_contacts: [], buses: [{ ...crewed('b103'), needs: { sleeper: true } }] })), { kind: 'card', section: 'needs' }),
        tipOf('No alerts', 'A trip with nothing to put right.', bar(trip({ customer: 'Lakeview High School', buses: [crewed('b101')] })), { kind: 'card', section: 'needs' }),
        tipOf('Alerts on the road', 'A vehicle out\'s warnings lead, each in its sentence.', live('Riverbend Seniors', {
          next: (() => { const stops = liveStops(); stops[0].due = now + 6 * MIN; return { stops, where: { reached: -1, at: false, next: 0 }, stop: stops[0], at: false, arrival: now + 25 * MIN, late: 19 }; })() }),
          { kind: 'card', section: 'needs' }),
        tipOf('Updates', 'Newest first, each over who wrote it and when, then Add update.', bar(quiet), { kind: 'card', section: 'updates' }),
        tipOf('No updates', 'Said so, over Add update.', bar(trip({ customer: 'Harbor Tours', buses: [crewed('b103')] })), { kind: 'card', section: 'updates' }),
        tipOf('More than five', 'The newest five, and the rest behind Show all.', bar(chatty), { kind: 'card', section: 'updates' }),
        tipOf('Writing an update', 'Add update opens a box in its place, as an update\'s pencil opens it with a Delete that asks first.', bar(quiet),
          { kind: 'card', section: 'updates', editor: { quick: 'Driver to call Coach Ortiz at 7' } }),
        tipOf('Close-out', 'A trip back: what it came to, and a link to each thing close-out still asks.', bar(shut), { kind: 'card', section: 'close' }),
        tipOf("A partner's vehicle on the phone", 'The partner, its coach and its driver, each phone a press that calls.',
          bar(covered, { slot: 1 }), { kind: 'sheet' }),
        tipOf('The route', 'The yard out, the pickup, each stop and the yard back, planned beside what happened.', bar(routed), { kind: 'route', section: 'route:' }),
        tipOf('The route on the road', 'A stop reached checked with when, and the next one\'s estimate.', onRoute, { kind: 'route', section: 'route:' }),
        tipOf('A long route', 'Five rows, then Full route with the count of stops.',
          bar(longTrip), { kind: 'route', section: 'route:' }),
        tipOf('A long route on the road', 'The five rows from the last stop reached.',
          longOut, { kind: 'route', section: 'route:' }),
        tipOf('The live card', 'Its warnings, the map, the stops to come, each driver\'s clocks and an engine lamp that is on.',
          live('Coastal Youth Choir', { bus: { fault: 'check', faults: ['Check engine lamp'], drivers: [driver('d1', { drive_ms: 6 * HOUR, shift_ms: 9 * HOUR, cycle_ms: 40 * HOUR })] } }), { kind: 'live' }),
        tipOf('The half sheet', 'On a phone: the trip, what is happening now, its vehicle and drivers, and three large buttons.',
          bar(quiet), { kind: 'sheet' }),
        tipOf('The half sheet on the road', 'A vehicle out says how it is doing, and its live card leads the rest.', live('Northside Band'), { kind: 'sheet' }),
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
       invoiced, so its close-out mark is Incomplete and its partner the
       building in outline; and a partner's coach, not yet confirmed, on a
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
    /* EVERY SEAT MARK, ALERT MARK, TAG AND NOTE, each kind on a bar of each state
       a trip passes through, side by side on one vehicle's row of a week:
       each bar the board's own, one day wide, with `marks` set, so
       components.js lays every mark of that kind on it in place of its
       words. And every handling state, a row to each, the bars with their
       own words and the state's in place of the destination, `more` what
       each bar adds and `count` how many of the states it is ever in, as
       the first three, unconfirmed, confirmed and out, are the only ones
       that move. */
    const stateBars = (more, dest = null, count = 5) => row('101',
      ...[bar(trip({ customer: 'Unconfirmed', confirmed: false, start_date: day(30), end_date: day(30), buses: [crewed('b101')] })),
        bar(trip({ customer: 'Confirmed', start_date: day(3), end_date: day(3), buses: [crewed('b101')] })),
        live('Out'),
        bar(trip({ customer: 'Back', start_date: day(-2), end_date: day(-2), depart: '07:00', back: '17:00', buses: [crewed('b101')] })),
        bar(trip({ customer: 'Cancelled', start_date: day(5), end_date: day(5), cancelled_at: new Date(now - DAY).toISOString(),
          cancellation_reason: 'The game moved to a home field.', buses: [crewed('b101')] }))].slice(0, count)
        .map((b, start) => ({ ...b, trip: dest ? { ...b.trip, destination: dest } : b.trip, start, span: 1, ...more })));
    const alertMarks = { name: 'Every alert mark', days: 7, wide: true, rows: [stateBars({ marks: 'alerts' })],
      note: 'A line to each kind: the alert and its count in red, amber and quiet, what a trip back still asks, and a cancelled trip\'s mark.' };
    const tagMarks = { name: 'Every tag', days: 7, wide: true, rows: [stateBars({ marks: 'tags' })],
      note: 'A line to each kind: the way a leg goes, which leg it is, and Updates with no update and with the newest one\'s age.' };
    const seatMarks = { name: 'Every seat mark', days: 7, wide: true,
      note: 'A line to each kind, the driver, the relief, a duty while out and the partner, a mark two states share hovered for both.',
      rows: [stateBars({ marks: 'seats' })] };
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
    const noteMarks = { name: 'Every note and time mark', days: 7, wide: true, lines: 5,
      note: 'A line to each: no vehicle, the customer driving, a cancelled trip\'s reason, the planned times\' marks, and the times while out.',
      rows: [stateBars({ marks: [
        [part(first('Needs a vehicle'), '.scheduler-crew')],
        [part(first('Customer drives'), '.scheduler-crew')],
        [part(first('Cancelled'), '.scheduler-crew')],
        [part(bar(everything), '.scheduler-bar__when:has(> .scheduler-bar__day-before)'),
          part(timed('Back after midnight'), '.scheduler-bar__when:has(> .scheduler-bar__next-day)'),
          part(timed('No times yet'), '.scheduler-bar__when', 'Time not set')],
        [part(lateBack(), '.scheduler-road__when--late'), part(pastReturn(), '.scheduler-road__when--late'),
          part(noSignal(), '.scheduler-road__say')],
      ] })] };
    const marks = {
      id: 'marks', title: 'Every mark',
      intro: 'Each kind of mark and each handling state on a bar of each trip state, unconfirmed, confirmed, out, back and cancelled, then every mark at once.',
      samples: [seatMarks, alertMarks, tagMarks, noteMarks, handling, allMarks],
    };
    /* THE BUS TILE, a bus's head on the Mac's board of six lines, each with
       what samsara-now says of it, `live`, or null for a bus it does not
       answer for. */
    const tile = (bus, live, ...bars) => ({ head: busesById.get(bus).number, bus, live, bars });
    const tileLive = o => ({ engine: 'off', engine_at: new Date(now - 6 * HOUR).toISOString(), fuel: 80, def: 60, fault: null, faults: [], ...o });
    const busTile = {
      id: 'bus-tile', title: 'The vehicle tile',
      intro: 'A vehicle\'s tile level with its bar: the number and alert, the state under it, and the fuel on the last line.',
      samples: [
        { name: 'Moving', note: 'The speed in green in its box, and the fuel in quarters on line 6.', days: 3, tiles: true,
          rows: [tile('b101', tileLive({ engine: 'on', engine_at: new Date(now - 2 * HOUR).toISOString(), mph: 57, fuel: 78 }),
            bar(trip({ customer: 'Coastal Youth Choir', destination: 'El Paso, TX', buses: [crewed('b101')] })))] },
        { name: 'A low DEF', note: 'Idling past 30 minutes in amber, a low tank in orange and a low DEF the amber mark.', days: 3, tiles: true,
          rows: [tile('b106', tileLive({ engine: 'idle', engine_at: new Date(now - 34 * MIN).toISOString(), fuel: 22, def: 9 }),
            bar(trip({ customer: 'Riverbend Seniors', destination: 'Laredo, TX', buses: [crewed('b106')] })))] },
        { name: 'No signal', note: 'The last fuel stays, the age under No signal, and the inspection alert red.', days: 3, tiles: true,
          rows: [tile('b103', { engine: null, seen: new Date(now - 25 * MIN).toISOString(), fuel: 64,
            inspections: [{ status: 'unsafe', kind: 'post', at: new Date(now - HOUR).toISOString() }] },
            bar(trip({ customer: 'Harbor Tours', destination: 'Galveston, TX', buses: [crewed('b103')] })))] },
        { name: 'A long number', note: 'Cut short with an ellipsis on line 1, the whole of it in the tip and title.', days: 3, tiles: true,
          rows: [tile('b120', tileLive({ fuel: 100 }), bar(trip({ customer: 'Northside Band', destination: 'Austin, TX', buses: [crewed('b120')] })))] },
        { name: 'An inspection date only', note: 'A vehicle Samsara does not answer for shows its inspection, amber within 45 days.', days: 3, tiles: true,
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
