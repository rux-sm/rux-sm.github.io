/* ==========================================================================
   departures.js — WHAT A LEG LEAVING ON A DAY STILL NEEDS
   --------------------------------------------------------------------------
   The one copy of the Departures panel's rules: which days a day preps for,
   which legs leave on a day, and for one leg its page, a block for the trip
   and a block for each bus, every status one line. A line is

     { key, state, label, value, at, by, action, mark, waive, waived }

   `state` is `done`, `todo` or `warn`: done, the office's to do, or a
   problem sorted out somewhere else. `label` is a short name and `value` the
   word or two at the line's end, as Confirmation and the PO that did it, or
   Itinerary and Missing, so a line is one line; `at` and `by` are when a step was done and whose
   profile did it, where the database kept them; `action` is where a `todo`
   is done, `forms:<form>` for that form in the board's document panel or
   `contacts` for the trip's Contact list; `mark` is the column a step
   is kept in, done or to do, for the panel to turn on where the step was
   done some other way and off where it was marked by mistake: on the seat
   for a crew member's line, on the trip's `trip_prep` row for the trip's,
   and on the leg's own row for its hotel, which the board marks. `waive` is
   the trip's column that says a need is not needed, the itinerary, the
   trip contact or the real times, and `waived` that it is set: a line
   waived is done with Not needed, and one wanted has the column to set.

   The trip's lines are the whole trip's: confirmed, the itinerary received,
   No times where the leg's stops have none, the trip contact, what the
   customer still owes, the hotel where the office books it, and the driver
   details sent to the booking contact. A bus's block
   holds what the bus needs, met or not, its fuel card among them where the
   trip has one, and anything in the bus's way, and each crew member's lines:
   confirmed, then the itinerary, the envelope, the reminder, the
   hours-of-service form for a part-time driver, anything in the driver's
   way, and a change since they accepted that they have not been told of, as
   driver-job.js reads it. What is in the way is clashes.js's standing rule, read against the
   `nearby` trips, time off and days out the caller hands in.

   `page` reads neither the database nor the page. The trip row brings its
   columns, read with its legs as trip-shape.js reads them, its `trip_prep`
   row and its seats with their steps, and the caller hands in the buses,
   the drivers and the driver statuses it read, as leg-facts.js takes them.
   A leg is named by its key, week.js's, which is its id. `readDay` and
   `readTrip`, handed a client and leg-facts.js's `readBasics`, read all of
   that, so Departures and the connector ask the same.
   Needs billing.js, follow-up.js, checklist.js, leg-facts.js, trip-shape.js,
   week.js and to-do.js, and for the reads clashes.js.
   ========================================================================== */
(() => {
  'use strict';

  const Billing = window.SchedulerBilling;
  const FollowUp = window.SchedulerFollowUp;
  const Checklist = window.SchedulerChecklist;
  const Facts = window.SchedulerLegFacts;
  const ToDo = window.SchedulerToDo;
  const Week = window.SchedulerWeek;
  const Shape = window.SchedulerTripShape;
  // The office's word for a vehicle, `n` of them, and a vehicle named in full, read when they are said.
  const vehicleWord = (n = 1, { capital = false } = {}) => window.SchedulerVehicles?.word(n, { capital })
    ?? `${capital ? 'V' : 'v'}ehicle${Number(n) === 1 ? '' : 's'}`;
  const vehicleName = bus => window.SchedulerVehicles?.name(bus) ?? `Vehicle ${bus?.number ?? ''}`.trim();

  const line = (key, state, label, more = {}) => ({ key, state, label, value: null, at: null, by: null, action: null, mark: null, waive: null, waived: false, ...more });
  const one = v => (Array.isArray(v) ? v[0] ?? null : v ?? null);
  const usd = n => Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  // A step a seat or the trip's prep row keeps: done with its stamp, or to do at `action` and kept in `column`.
  const step = (key, label, row, column, action, done = null) => (row?.[column]
    ? line(key, 'done', label, { value: done, at: row[`${column}_at`] ?? null, by: row[`${column}_by`] ?? null, mark: column })
    : line(key, 'todo', label, { action, mark: column }));

  // What confirmed a trip, in a word, a PO by its number; null where the trip says only that it is.
  const CONFIRMED_BY = { contract_signed: 'Contract', deposit_received: 'Deposit', paid_full: 'Paid', overpaid: 'Paid' };
  function confirmedBy(trip) {
    const rung = Billing.confirmRungOf(Billing.of(trip).rung);
    if (rung === 'po_received') return trip.po_ref ? `PO ${trip.po_ref}` : 'PO';
    return CONFIRMED_BY[rung] ?? null;
  }
  // What the customer still owes, as a short name.
  const OWED = { po: 'PO, deposit or payment', uncovered: 'Uncovered by PO', balance: 'Balance' };

  /* The days `today` preps for, each as `YYYY-MM-DD`: tomorrow, and every
     day after it until the office is open again, because nobody is in on a
     Saturday or a Sunday to prep the day that follows. A Friday preps
     Saturday, Sunday and Monday. */
  function prepDays(today) {
    const [y, m, d] = String(today).slice(0, 10).split('-').map(Number);
    const at = new Date(y, m - 1, d);
    const days = [];
    do {
      at.setDate(at.getDate() + 1);
      days.push(`${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`);
    } while (at.getDay() === 0 || at.getDay() === 6);
    return days;
  }

  /* The legs that leave on `day`, soonest trip first. A cancelled trip and a
     placeholder leave nothing. */
  function legsOn(trips, day) {
    const out = [];
    for (const trip of trips || []) {
      if (trip.cancelled_at || window.SchedulerBilling.placeholder(trip)) continue;
      for (const leg of Checklist.legsOf(trip)) {
        if (ToDo.legDay(trip, leg) === day) out.push({ trip, leg, day });
      }
    }
    return out;
  }

  function tripLines(trip, leg) {
    const lines = [];
    lines.push(trip.confirmed
      ? line('confirmed', 'done', 'Confirmation', { value: confirmedBy(trip) })
      : line('confirmed', 'warn', 'Confirmation', { value: 'Not yet' }));

    /* The leg's own, or the first leg's where it has none, handed to each of
       its routes: Received once every route is, at the newest of them. */
    const handed = Shape.handedItineraries(trip, leg);
    const itinerary = handed.every(Boolean) ? [...handed].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))[0] : null;
    if (itinerary) lines.push(line('itinerary', 'done', 'Itinerary', { value: 'Received', at: itinerary.created_at ?? null }));
    else if (trip.itinerary_not_needed) lines.push(line('itinerary', 'done', 'Itinerary', { value: 'Not needed', waive: 'itinerary_not_needed', waived: true }));
    else lines.push(line('itinerary', 'warn', 'Itinerary', { value: 'Missing', waive: 'itinerary_not_needed' }));
    // Said only while it is true, as what the customer owes is: a leg with times has no line for them.
    if (!ToDo.hasTimes(trip, leg)) lines.push(line('times', 'warn', 'Times', { value: 'Missing' }));
    /* Times the office only estimated are times the leg can leave on, so the
       line is done; it says how many while the to do list asks the customer for the
       real ones, and its Not needed dismisses that ask for the trip. */
    const guessed = ToDo.estimatesOf(trip, leg);
    if (guessed) {
      lines.push(trip.estimates_dismissed_at
        ? line('estimates', 'done', 'Real times', { value: 'Not needed', waive: 'estimates_dismissed_at', waived: true })
        : line('estimates', 'done', 'Real times', { value: `${guessed} estimated`, waive: 'estimates_dismissed_at' }));
    }

    const contact = Shape.contactsFor(trip, leg)[0] ?? null;
    if (contact) lines.push(line('contact', 'done', 'Contact', { value: contact.name || null }));
    else if (trip.contact_not_needed) lines.push(line('contact', 'done', 'Contact', { value: 'Not needed', waive: 'contact_not_needed', waived: true }));
    else lines.push(line('contact', 'warn', 'Contact', { value: 'Missing', waive: 'contact_not_needed' }));

    /* What the customer still owes, as follow-up.js counts it, with the
       figure, and what a partial PO leaves uncovered. A trip rux approved to
       run before it is paid, with nothing in hand, has the PO line done with
       its terms, which the Billing tab sets and takes off. */
    const waits = FollowUp.waitsOf(trip);
    const { price, remaining, uncovered, rung } = Billing.of(trip);
    if (rung === 'approved' && price > 0) lines.push(line('po', 'done', OWED.po, { value: Billing.TERMS[Billing.termsOf(trip)].tag }));
    for (const w of ['po', 'uncovered', 'balance']) {
      if (!waits.includes(w)) continue;
      const owed = w === 'uncovered' ? uncovered : remaining;
      lines.push(line(w, 'warn', OWED[w], { value: owed > 0 ? `${usd(owed)} due` : 'Due' }));
    }

    // The office books the room only where the trip says so, by its tag or the older column.
    const hotel = trip.trip_reqs?.hotel === true;
    if (hotel) {
      const marks = Week.legByKey(trip, leg);
      // A leg with a row of its own keeps the mark there; an older trip's is on its Billing tab alone.
      const mark = marks?.legId ? 'hotel_booked' : null;
      lines.push(marks?.hotelBooked
        ? line('hotel', 'done', 'Hotel', { value: marks.hotelNumber || 'Booked', mark })
        : line('hotel', 'todo', 'Hotel', { action: 'billing', mark }));
    }

    // The customer is sent who drives, unless they drive every bus of the leg themselves.
    const vehicles = (trip.trip_assignments || []).filter(a => Week.legKeyOfVehicle(trip, a) === leg);
    if (!vehicles.length || !vehicles.every(Facts.isSelfDrive)) {
      lines.push(step('driver-info', 'Driver info', one(trip.trip_prep), 'driver_info_sent', 'contacts', 'Sent'));
    }
    return lines;
  }

  /* One bus of the leg: what it needs, met or not, and its crew's lines. A
     row with no bus yet says so, and so does a seat with nobody in it. A bus
     a partner covers is the partner's, with its lines in a crew member's
     place: confirmed, its price and the driver it gave, and no fuel card or
     paperwork of ours. A bus the customer drives has no crew and no fuel
     card, and says Customer drives in a crew member's place. */
  function busBlock(trip, assign, { busesById = new Map(), driversById = new Map(), partnersById = new Map(), statuses = new Map() } = {}, clashes = []) {
    const bus = assign.bus_id != null ? busesById.get(assign.bus_id) ?? null : null;
    const covered = Facts.isCovered(assign);
    const partner = covered ? partnersById.get(assign.partner_id) ?? { id: assign.partner_id, name: 'A partner' } : null;
    const mine = clashes.filter(c => String(c.assignmentId) === String(assign.id));
    const needs = [];
    if (bus) {
      const type = Facts.wrongType(assign.vehicle_type, bus);
      if (assign.vehicle_type) needs.push({ id: 'type', label: assign.vehicle_type, met: !type });
      for (const id of Facts.needsFor(trip, assign)) {
        if (!Facts.isVehicleNeed(id)) continue;
        needs.push({ id, label: Facts.requirementLabel(id), met: !Facts.shortfall(id, bus) });
      }
    }
    // A trip with a fuel card asks one of every bus, by its number; it is typed on the first driver's envelope.
    const selfDrive = Facts.isSelfDrive(assign);
    const wantsCard = trip.trip_reqs?.fuelCard === true && !covered && !selfDrive;
    if (wantsCard) {
      const number = String(assign.fuel_card_number ?? '').trim();
      needs.push({ id: 'fuelCard', label: number ? `Fuel card ${number}` : 'Fuel card', met: !!number, action: 'forms:envelope' });
    }
    for (const c of mine.filter(x => x.driverId == null)) needs.push({ id: `clash:${c.what}`, label: c.what, met: false });
    const crew = [];
    if (covered) {
      const priced = assign.partner_price != null && assign.partner_price !== '';
      const named = Facts.partnerDriverOf(assign, partner);
      const driver = named ? [named.name, named.phone].filter(Boolean).join(' · ') : '';
      crew.push({ key: `${assign.id}:partner`, name: partner.name, role: 'Partner', partTime: false, seat: null, partnerId: assign.partner_id,
        lines: [
          assign.partner_confirmed
            ? line('confirmed', 'done', 'Confirmed', { at: assign.partner_confirmed_at ?? null })
            : line('confirmed', 'warn', 'Not confirmed'),
          priced ? line('price', 'done', 'Price', { value: `$${Number(assign.partner_price).toLocaleString('en-US')}` })
            : line('price', 'warn', 'No price'),
          ...(driver ? [line('partner-driver', 'done', 'Driver', { value: driver })] : []),
        ] });
    }
    if (selfDrive) {
      crew.push({ key: `${assign.id}:self-drive`, name: null, role: 'Customer drives', partTime: false, seat: null, lines: [] });
    }
    for (const c of Facts.crewOf(trip, assign, driversById, statuses, { riders: true })) {
      /* A co-driver riding this bus from another is named here, and their
         lines are on the bus their row is on, so each step is done once. */
      if (c.rides) {
        const from = c.rides.bus_id != null ? busesById.get(c.rides.bus_id) ?? null : null;
        crew.push({ key: `${assign.id}:rides:${c.driverId}`, name: c.who ? (c.who.short_name || c.who.name) : 'Unknown driver',
          role: c.label, partTime: false, seat: null, driverId: c.driverId,
          lines: [line('rides', 'done', from?.number != null ? `Rides from ${vehicleName(from)}` : `Rides from another ${vehicleWord(1)}`)] });
        continue;
      }
      /* A relief working two buses is named on each, and their lines are on
         the bus their row is on, so each step is done once. */
      if (c.partOf) {
        crew.push({ key: `${assign.id}:${c.role}:${c.driverId}`, name: c.who ? (c.who.short_name || c.who.name) : 'Unknown driver',
          role: c.label, partTime: false, seat: null, driverId: c.driverId,
          lines: [line('rides', 'done', `Relief ${c.relief}, its steps on their other ${vehicleWord(1)}`)] });
        continue;
      }
      if (c.needed) {
        crew.push({ key: `${assign.id}:${c.role}`, name: null, role: c.label, partTime: false, seat: null,
          lines: [line('seat', 'warn', `${c.label} needed`)] });
        continue;
      }
      const seat = Facts.seatRowsOf(trip, assign).find(d => d.driver_id === c.driverId && (d.role || 'driver') === c.role) ?? null;
      const partTime = c.who?.employment_type === 'part-time';
      const confirmed = c.status?.value === 'confirmed';
      const lines = [
        confirmed
          ? line('confirmed', 'done', 'Confirmed', { at: c.row?.acceptedAt ?? c.row?.updatedAt ?? null })
          : line('confirmed', 'warn', c.status?.value === 'off' || !c.status ? 'Trip not sent' : c.status.label),
        step('itinerary', 'Itinerary', seat, 'itinerary_printed', 'forms:itinerary'),
        step('envelope', 'Envelope', seat, 'envelope_printed', 'forms:envelope'),
        step('reminder', 'Reminder', seat, 'trip_reminder_sent', 'contacts'),
      ];
      if (partTime) lines.push(step('hos', 'HOS form', seat, 'hos_form_printed', 'forms:hos'));
      /* Where the customer asks for driver forms: a form the driver lacks is
         said by its kind, and once each is on file they are one step to print. */
      const forms = Facts.driverFormsOf(trip, Week.legKeyOfVehicle(trip, assign), c.driverId);
      for (const f of forms.filter(x => !x.ok)) lines.push(line(`form:${f.kindId}`, 'warn', `No current ${f.kind}`));
      if (forms.length && forms.every(f => f.ok)) lines.push(step('driver-forms', 'Driver forms', seat, 'driver_forms_printed', 'trip-forms'));
      for (const x of mine.filter(m => m.driverId === c.driverId)) lines.push(line(`clash:${x.what}`, 'warn', x.what));
      // By the bus's leg key, its id on a trip read with its legs, so a later leg with no old word is not weighed against the first.
      const changed = window.SchedulerDriverJob?.changesSince(trip, Week.legKeyOfVehicle(trip, assign), c.driverId, c.row,
        { busesById, driversById, nameOf: Facts.requirementLabel }) ?? [];
      if (changed.length) lines.push(line('told', 'todo', 'Tell of changes', { value: changed.join('; '), action: 'contacts' }));
      crew.push({ key: seat?.id ?? `${assign.id}:${c.role}:${c.driverId}`, name: c.who ? (c.who.short_name || c.who.name) : 'Unknown driver',
        role: c.label, partTime, seat, driverId: c.driverId, lines });
    }
    const left = (bus || covered ? 0 : 1) + needs.filter(n => !n.met).length
      + crew.reduce((n, c) => n + c.lines.filter(l => l.state !== 'done').length, 0);
    // Everything the bus is prepped by, done or not: the bus itself, its needs and its crew's lines.
    const total = 1 + needs.length + crew.reduce((n, c) => n + c.lines.length, 0);
    return { key: assign.id, assign, bus, partner, needs, crew, left, total };
  }

  /* A leg's page: the trip's lines, then a block for each bus the leg has, in
     the order the trip keeps them, how many lines are not done, and how many there are in all. */
  function page(trip, leg, read = {}) {
    const lines = tripLines(trip, leg);
    const clashes = read.nearby && window.SchedulerClashes ? window.SchedulerClashes.standing(trip, leg, read.nearby, read) : [];
    const buses = (trip.trip_assignments || [])
      .filter(a => Week.legKeyOfVehicle(trip, a) === leg)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map(a => busBlock(trip, a, read, clashes));
    const tripLeft = lines.filter(l => l.state !== 'done').length;
    const needed = Week.legByKey(trip, leg)?.count || 1;
    // A bus the leg needs and has no row for is one more thing left.
    const missing = Math.max(0, needed - buses.length);
    return { trip, leg, legName: ToDo.legName(trip, leg), day: ToDo.legDay(trip, leg), lines, tripLeft,
      buses, missing, left: tripLeft + missing + buses.reduce((n, b) => n + b.left, 0),
      total: lines.length + missing + buses.reduce((n, b) => n + b.total, 0) };
  }

  /* What a leg's page still lacks, each a line of words: the trip's lines
     not done, a bus the leg has no row for, and each bus's unmet needs and
     its crew's lines not done, named by the bus and the person. */
  function gapWords(p) {
    const said = l => (l.value ? `${l.label}: ${l.value}` : l.state === 'todo' ? `${l.label}: to do` : l.label);
    const out = p.lines.filter(l => l.state !== 'done').map(said);
    if (p.missing) out.push(`${p.missing} ${vehicleWord(p.missing)} not assigned`);
    for (const b of p.buses) {
      const name = b.bus ? vehicleName(b.bus) : b.partner ? b.partner.name : `No ${vehicleWord(1)} yet`;
      if (!b.bus && !b.partner) out.push(name);
      for (const n of b.needs.filter(x => !x.met)) out.push(`${name}: ${n.label}`);
      for (const c of b.crew) {
        // A partner's lines are the bus's own, already named by the partner.
        const who = c.partnerId ? name : `${name}, ${c.name ?? c.role}`;
        for (const l of c.lines.filter(x => x.state !== 'done')) out.push(`${who}: ${said(l)}`);
      }
    }
    return out;
  }

  // How many legs leave on a day and how many of them are ready.
  function summary(trips, day, read = {}) {
    const pages = legsOn(trips, day).map(l => page(l.trip, l.leg, read));
    return { legs: pages.length, ready: pages.filter(p => p.left === 0).length };
  }

  // -- reading ------------------------------------------------------------
  const STEPS = ['envelope_printed', 'trip_reminder_sent', 'itinerary_printed', 'hos_form_printed', 'driver_forms_printed'];
  const COLUMNS = ['id', 'trip_ref', 'destination', 'customer', 'customer_id', 'start_date',
    'trip_type', 'confirmed', 'trip_bar_color', 'cancelled_at', 'created_at', 'po_ref',
    // A quote marked sent, which ends a placeholder and is the day the customer was last told.
    'quote_sent_price', 'quote_sent_on',
    // The money, as follow-up.js reads it, for what the customer still owes.
    'quoted_price', 'contract_status', 'po_received', 'po_amount', 'deposit_amount', 'date_paid', 'balance_paid',
    'trip_payments(amount,date)', 'trip_pos(amount)', 'trip_updates(created_at,kind)',
    'itinerary_not_needed', 'contact_not_needed', 'pay_terms', 'estimates_dismissed_at',
    'trip_reqs', 'vehicle_type',
    'booking_contact_name', 'contacts:booking_contact_id(id,name,phone,email)',
    // The legs, their routes and the day-of contacts, as trip-shape.js reads them.
    ToDo.TRIP_LEGS, 'trip_contacts(id,position,leg_id,contact_id,name,phone)',
    'trip_prep(driver_info_sent,driver_info_sent_at,driver_info_sent_by)',
    `trip_assignments(id,bus_id,partner_id,partner_price,partner_confirmed,partner_confirmed_at,partner_vehicle,partner_driver_id,position,leg,route_id,active_roles,self_drive,needs,vehicle_type,fuel_card_number,trip_drivers(id,driver_id,role,relief_number,also_on,instructions,${STEPS.flatMap(s => [s, `${s}_at`, `${s}_by`]).join(',')}))`,
    // What a driver's job reads as, for a change they have not been told of.
    'spot_time', 'trip_documents(id,label,created_at,file_path,leg,leg_id,route_id)',
    // The group's two times, which the to-do rules read for a trip read here.
    'departure_time', 'return_time',
    'trip_stops(position,leg,route_id,type,label,name,address,arrive,spot,depart_prev,arrive_date,spot_date,depart_prev_date,'
      + 'arrive_estimated,depart_prev_estimated,spot_estimated,relief_swaps)'].join(',');

  const unwrap = r => { if (r.error) throw new Error(r.error.message); return r.data ?? []; };
  // The last day any of the legs takes, so what is read around them reaches its end.
  const lastOf = (legs, from) => legs.reduce((last, l) => {
    const to = Week.legByKey(l.trip, l.leg)?.to;
    return to && to > last ? to : last;
  }, from);

  /* The pages of `legs`, { trip, leg }, with the driver statuses of their
     trips and the trips, time off and days out around them from `from`, for
     what stands in each leg's way. */
  async function pagesOf(client, legs, from, basics) {
    const ids = [...new Set(legs.map(l => l.trip.id))];
    const [statusRows, nearby] = await Promise.all([
      ids.length ? client.rpc('get_trip_driver_statuses', { p_trip_ids: ids }).then(unwrap) : [],
      legs.length && window.SchedulerClashes ? window.SchedulerClashes.readNearby(client, from, lastOf(legs, from)) : null,
    ]);
    const statuses = Facts.statusMap(statusRows);
    const read = { ...basics, statuses, nearby };
    return { pages: legs.map(l => page(l.trip, l.leg, read)), read };
  }

  /* The legs leaving on a day, as pages: the trips with a leg that starts
     that day, by `leaving`, an embed that returns nothing. */
  async function readDay(client, day, basics) {
    const trips = await client.from('trips').select(`${COLUMNS},leaving:trip_legs!inner()`).is('cancelled_at', null)
      .eq('leaving.start_date', day).order('start_date').then(unwrap);
    return (await pagesOf(client, legsOn(trips, day), day, basics)).pages;
  }

  /* One trip with a page for each of its legs, whatever day they leave, and
     what was read for them, which to-do.js's `handed` takes too; null for a
     trip not found. */
  async function readTrip(client, tripId, basics) {
    const trip = (await client.from('trips').select(COLUMNS).eq('id', tripId).maybeSingle().then(r => {
      if (r.error) throw new Error(r.error.message);
      return r.data;
    })) ?? null;
    if (!trip) return null;
    const legs = Checklist.legsOf(trip).map(leg => ({ trip, leg }));
    const { pages, read } = await pagesOf(client, legs, trip.start_date ?? FollowUp.today(), basics);
    return { trip, pages, read };
  }

  window.SchedulerDepartures = { COLUMNS, prepDays, legsOn, page, gapWords, summary, readDay, readTrip };
})();
