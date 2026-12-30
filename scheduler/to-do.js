/* ==========================================================================
   to-do.js — WHAT THE TRIPS ASK OF THE OFFICE NOW
   --------------------------------------------------------------------------
   The one copy of the to-do list's computed rows. Nothing writes one and
   nothing stores one: each is worked out from the trips every time, so it
   asks while it is true and is gone once its trip is fixed. Nine rules, each
   read from the file that owns it:

     Follow-up     a trip that asks for a follow-up, as follow-up.js decides
     Leaving soon  a leg leaving today or in the next two days with an item
                   open in its checklist's Customer or Assign group, as
                   checklist.js decides
     Short         a confirmed trip with a leg leaving within 30 days that
                   has fewer buses than it needs
     No times      a confirmed trip with a leg leaving within a week whose
                   stops have no times in
     Real times    a leg leaving within a week with a time the office only
                   estimated, until Trip prep's Not needed dismisses it for
                   the trip; a time marked an estimate after that asks again
     Clash         a leg leaving within 30 days with something in a bus's or
                   a driver's way, as clashes.js's standing rule says, where
                   the page handed in what is around it
     Declined      a leg leaving within 30 days a driver said no to
     Tell          a leg leaving within 30 days that changed for a driver
                   since they accepted, as driver-job.js reads it
     Missing       a leg leaving within 30 days whose trip has no trip contact
                   or no itinerary, as checklist.js decides, an itinerary a
                   follow-up already asks for left to the follow-up

   A leaving-soon row leaves out what another row on the same trip already
   says, so one fault is one line.

   `driverAlerts` reads the same trips for the roster: each driver's legs
   leaving within 30 days that changed for them since they said yes, and
   those leaving within the leaving-soon days that they sit on and have not
   been sent, by driver id; the office sends a week's trips at a time, so a
   leg further off not yet sent is the usual case. They are no rows of the
   list, because Send trips and Tell answer them from the driver.

   `rows` reads neither the database nor the page. The trip row brings its
   own columns, and the caller hands in what only it can read, as the
   checklist takes it: `factsOf(trip, leg)` for the leg's buses and seats,
   and `contactOf(trip)` for whether it has a day-of contact; `handed` makes
   both from a read. `read`, handed a client, reads what the rows need, so
   the pages and the connector ask the same: every live trip from 90 days
   back for the follow-ups, and the buses, seats, stops and contacts of the
   ones leaving within 30 days, with the trips, time off and days out around
   them, which clashes.js's standing rule reads.
   A leg is named by its key, week.js's, which is its id on a trip read with
   its legs, as `read` reads the ones leaving within 30 days.
   Needs billing.js, follow-up.js, checklist.js, trip-shape.js and week.js
   loaded first, and for `read` requirements.js, leg-facts.js, clashes.js,
   share/driver-words.js and driver-job.js.
   ========================================================================== */
(() => {
  'use strict';

  const FollowUp = window.SchedulerFollowUp;
  const Checklist = window.SchedulerChecklist;

  const SOON_DAYS = 2;
  const SHORT_DAYS = 30;
  const { TIMES_DAYS } = FollowUp;
  // A trip contact or itinerary still missing asks this many days ahead, as
  // early as a clash, since the bars leave them to this list.
  const MISSING_DAYS = 30;
  const MISSING_ITEMS = ['contact', 'itinerary'];
  // The checklist groups a leaving-soon row reads; the rest is the Trip prep list's.
  const SOON_GROUPS = ['Customer', 'Assign'];

  // The office's word for a vehicle, `n` of them, read when it is said.
  const vehicleWord = (n = 1, { capital = false } = {}) => window.SchedulerVehicles?.word(n, { capital })
    ?? `${capital ? 'V' : 'v'}ehicle${Number(n) === 1 ? '' : 's'}`;

  // Each kind in the order a trip's row says them; short of vehicles in the office's word.
  const KINDS = {
    'short': { get label() { return `Short of ${vehicleWord(2)}`; } },
    'times': { label: 'No times' },
    'estimates': { label: 'Ask for the real times' },
    'clash': { label: 'Clash' },
    'declined': { label: 'Driver declined' },
    'tell': { label: 'Tell the driver' },
    'missing': { label: 'Missing' },
    'leaving': { label: 'Leaving soon' },
    'follow-up': { label: 'Follow-up' },
  };

  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parseISO = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  // Whole days from today to a day, 0 on the day, or null with no date.
  const daysTo = day => (day ? Math.round((parseISO(day) - parseISO(FollowUp.today())) / 864e5) : null);
  // The office's day `n` days from today.
  const dayFrom = n => { const d = parseISO(FollowUp.today()); d.setDate(d.getDate() + n); return iso(d); };
  const within = (day, days) => { const n = daysTo(day); return n != null && n >= 0 && n <= days; };

  const Week = () => window.SchedulerWeek;
  const legOf = (trip, leg) => Week().legByKey(trip, leg);
  // The day a leg leaves, as the Trip prep list reads it.
  const legDay = (trip, leg) => legOf(trip, leg)?.from ?? null;
  // A split trip's leg in the office's words, by trip-shape.js; any other trip names none.
  const legName = (trip, leg) => (window.SchedulerTripShape.isSplit(trip)
    ? (window.SchedulerTripShape.isPickup(trip, legOf(trip, leg)?.key) ? 'Pickup' : 'Drop-off') : null);
  const live = trip => !trip.cancelled_at && !window.SchedulerBilling.placeholder(trip);

  const needed = (trip, leg) => legOf(trip, leg)?.count || 1;
  // A bus is assigned when it is one of ours or a partner covers it, as leg-facts.js counts it.
  const assigned = (trip, leg) => (trip.trip_assignments || [])
    .filter(a => Week().legKeyOfVehicle(trip, a) === leg && (a.bus_id != null || a.partner_id != null)).length;
  // Every route of the leg has a time, since each is a group of its own to be at.
  const hasTimes = (trip, leg) => (Week().legByKey(trip, leg)?.routes ?? [{ routeId: null }])
    .every(r => Week().stopsOfLeg(trip, leg, r.routeId).stops.some(s => s.arrive || s.spot || s.depart_prev));

  // How many of the leg's times are the office's estimates, every route's.
  const estimatesOf = (trip, leg) => (Week().legByKey(trip, leg)?.routes ?? [{ routeId: null }])
    .flatMap(r => Week().stopsOfLeg(trip, leg, r.routeId).stops)
    .reduce((n, s) => n + [s.spot && s.spot_estimated, s.arrive && s.arrive_estimated, s.depart_prev && s.depart_prev_estimated]
      .filter(Boolean).length, 0);

  // An open checklist item as a fault, in the words the trip's card uses.
  const OPEN = {
    confirmed: () => FollowUp.WORDS.confirmation,
    itinerary: () => FollowUp.WORDS.itinerary,
    contact: () => 'Trip contact missing',
    buses: i => `${vehicleWord(1, { capital: true })} not assigned${i.detail ? ` (${i.detail})` : ''}`,
  };
  const openWords = item => {
    const id = item.id.split(':')[0];
    return OPEN[id] ? OPEN[id](item) : (item.detail || item.label);
  };

  const row = (kind, trip, leg, more) => ({
    kind, key: [kind, trip.id, leg].filter(Boolean).join(':'), trip, leg: leg || null,
    legName: leg ? legName(trip, leg) : null, day: leg ? legDay(trip, leg) : trip.start_date ?? null, ...more,
  });

  /* Every computed row the trips give, unfolded, soonest first. */
  function rows(trips, { factsOf = () => ({}), contactOf = () => false } = {}) {
    const out = [];
    for (const trip of trips || []) {
      // Follow-up decides for itself what a cancelled trip or a placeholder waits on: nothing.
      const waits = FollowUp.asks(trip) ? FollowUp.waitsOf(trip) : [];
      if (waits.length) {
        const since = FollowUp.quietSince(trip);
        out.push(row('follow-up', trip, null, {
          what: waits.map(w => FollowUp.WORDS[w]).join(' · '), due: FollowUp.due(trip),
          detail: since ? FollowUp.agoShort(since) : null,
        }));
      }
      if (!live(trip)) continue;

      const short = new Set();
      if (trip.confirmed) {
        for (const leg of Checklist.legsOf(trip)) {
          const want = needed(trip, leg), has = assigned(trip, leg);
          if (has < want && within(legDay(trip, leg), SHORT_DAYS)) {
            short.add(leg);
            out.push(row('short', trip, leg, { what: KINDS.short.label, detail: `${has} of ${want}` }));
          }
          // Asked of each leg, so a pickup leg with no times is not hidden
          // behind a drop-off that has them.
          if (within(legDay(trip, leg), TIMES_DAYS) && !hasTimes(trip, leg)) {
            out.push(row('times', trip, leg, { what: KINDS.times.label, detail: null }));
          }
        }
      }
      if (!trip.estimates_dismissed_at) {
        for (const leg of Checklist.legsOf(trip)) {
          const n = within(legDay(trip, leg), TIMES_DAYS) ? estimatesOf(trip, leg) : 0;
          if (n) out.push(row('estimates', trip, leg, { what: KINDS.estimates.label, detail: `${n} estimated` }));
        }
      }

      const clashed = new Set();
      const factsFor = new Map();
      const factsAt = leg => { if (!factsFor.has(leg)) factsFor.set(leg, factsOf(trip, leg)); return factsFor.get(leg); };
      for (const leg of Checklist.legsOf(trip)) {
        if (!within(legDay(trip, leg), SHORT_DAYS)) continue;
        const facts = factsAt(leg);
        const clashes = facts.clashes ?? [];
        if (clashes.length) {
          clashed.add(leg);
          out.push(row('clash', trip, leg, { what: clashes.join(' · '), detail: null }));
        }
        if (facts.declined?.length) out.push(row('declined', trip, leg, { what: facts.declined.map(d => `${d.name} declined`).join(' · '), detail: null }));
        if (facts.toTell?.length) {
          out.push(row('tell', trip, leg, { what: facts.toTell.map(d => `Tell ${d.name}: ${d.lines.join('; ')}`).join(' · '), detail: null }));
        }
      }

      for (const leg of Checklist.legsOf(trip)) {
        if (!within(legDay(trip, leg), MISSING_DAYS)) continue;
        const gone = Checklist.legItems(trip, leg, factsAt(leg), contactOf(trip)).filter(i => {
          const id = i.id.split(':')[0];
          return !i.done && MISSING_ITEMS.includes(id) && !(id === 'itinerary' && waits.includes('itinerary'));
        });
        if (gone.length) out.push(row('missing', trip, leg, { what: gone.map(openWords).join(' · '), detail: null }));
      }

      for (const leg of Checklist.legsOf(trip)) {
        if (!within(legDay(trip, leg), SOON_DAYS)) continue;
        // The missing rule asks for the contact and itinerary over the 30 days before.
        const said = new Set([...MISSING_ITEMS,
          ...(waits.includes('confirmation') ? ['confirmed'] : []),
          ...(waits.includes('itinerary') ? ['itinerary'] : []),
          ...(short.has(leg) ? ['buses'] : []),
          ...(clashed.has(leg) ? ['clashes'] : []),
          ...(within(legDay(trip, leg), SHORT_DAYS) ? ['declined', 'told'] : []),
        ]);
        const open = Checklist.legItems(trip, leg, factsAt(leg), contactOf(trip))
          .filter(i => !i.done && SOON_GROUPS.includes(i.group) && !said.has(i.id.split(':')[0]));
        if (open.length) out.push(row('leaving', trip, leg, { what: open.map(openWords).join(' · '), detail: null }));
      }
    }
    const order = Object.keys(KINDS);
    return out.sort((a, b) => String(a.day || '9').localeCompare(String(b.day || '9'))
      || String(a.trip.id).localeCompare(String(b.trip.id)) || order.indexOf(a.kind) - order.indexOf(b.kind));
  }

  // -- reading ------------------------------------------------------------
  // A trip's legs and routes, as trip-shape.js reads them, which say its days and buses.
  const TRIP_LEGS = 'trip_legs(id,leg,kind,start_date,end_date,bus_count,hotel_booked,hotel_itinerary_number,created_at,trip_routes(id,position,name))';
  const LIGHT = ['id', 'trip_ref', 'destination', 'customer', 'start_date', TRIP_LEGS,
    'trip_type', 'confirmed', 'trip_bar_color', 'cancelled_at', 'created_at',
    // A quote marked sent, which ends a placeholder and is the day the customer was last told.
    'quote_sent_price', 'quote_sent_on',
    // What the follow-up rules read: the money, the itinerary and the updates.
    'quoted_price', 'itinerary_not_needed', 'pay_terms', 'contract_status', 'po_received', 'po_ref', 'po_amount', 'deposit_amount',
    'date_paid', 'balance_paid', 'trip_payments(amount,date)', 'trip_pos(amount)', 'trip_documents(label,leg_id,route_id)',
    'trip_updates(created_at,kind)'].join(',');
  // What the other three rules read, of the trips leaving soon enough to be asked.
  const HEAVY = ['id', 'contact_not_needed', 'estimates_dismissed_at', 'trip_reqs', 'vehicle_type',
    'departure_time', 'return_time', 'spot_time', 'trip_documents(id,label,created_at,file_path,leg,leg_id,route_id)',
    // The legs, their routes and the day-of contacts, as trip-shape.js reads them.
    TRIP_LEGS, 'trip_contacts(id,position,leg_id,contact_id,name,phone)',
    'trip_assignments(id,bus_id,partner_id,partner_price,partner_confirmed,leg,route_id,active_roles,self_drive,needs,vehicle_type,trip_drivers(id,driver_id,role,relief_number,also_on,envelope_printed,instructions))',
    'trip_stops(position,leg,route_id,type,label,name,address,arrive,arrive_date,spot,spot_date,depart_prev,depart_prev_date,'
      + 'arrive_estimated,depart_prev_estimated,spot_estimated,relief_swaps)'].join(',');

  // What the rules are handed from a read's buses, drivers, statuses and what is around.
  const handed = read => ({
    factsOf: (t, leg) => window.SchedulerLegFacts.factsOf(t, leg, read),
    contactOf: t => window.SchedulerTripShape.contactsFor(t, Week().legsOf(t)[0]?.key).length > 0,
  });

  const unwrap = r => { if (r.error) throw new Error(r.error.message); return r.data ?? []; };
  const soonOn = col => `and(${col}.gte.${FollowUp.today()},${col}.lte.${dayFrom(SHORT_DAYS)})`;
  // A trip that left a season ago can still owe a balance; older than that is History's.
  const lightOf = client => client.from('trips').select(LIGHT).is('cancelled_at', null).gte('start_date', dayFrom(-90));
  // A trip with a leg that starts or ends in the window, by `soon`, an embed that returns nothing.
  const heavyOf = client => client.from('trips').select(`${HEAVY},soon:trip_legs!inner()`).is('cancelled_at', null)
    .or([soonOn('start_date'), soonOn('end_date')].join(','), { referencedTable: 'soon' });
  // What is around the trips leaving within 30 days, for the Clash rows.
  const nearbyOf = client => window.SchedulerClashes?.readNearby(client, FollowUp.today(), dayFrom(SHORT_DAYS + 30)) ?? null;
  // Each answer of the trips leaving within 30 days, for a decline or a change to tell.
  const statusesOf = (client, heavy) => (heavy.length
    ? client.rpc('get_trip_driver_statuses', { p_trip_ids: heavy.map(t => t.id) }).then(unwrap) : []);
  const merged = (light, heavy) => {
    const more = new Map(heavy.map(t => [t.id, t]));
    return light.map(t => ({ ...t, ...more.get(t.id) }));
  };
  /* The rows, each driver's alerts and the trips, with what they were worked
     out from, which `readAgain` starts from. A leg's facts are worked out
     once for both. */
  function finish(trips, basics, nearby, statuses) {
    const given = handed({ ...basics, nearby, statuses });
    const known = new Map();
    const factsOf = (t, leg) => {
      const key = `${t.id}:${leg}`;
      if (!known.has(key)) known.set(key, given.factsOf(t, leg));
      return known.get(key);
    };
    const all = [...trips.values()];
    return { rows: rows(all, { ...given, factsOf }), drivers: driverAlerts(all, { factsOf }), trips, basics, nearby, statuses };
  }

  /* Each driver's legs within 30 days to tell of a change, and within
     SOON_DAYS still to send, by driver id: `{ kind: 'tell' | 'unsent', trip, leg, legName, day, lines }`,
     soonest first. */
  function driverAlerts(trips, { factsOf = () => ({}) } = {}) {
    const out = new Map();
    const add = (id, alert) => {
      const key = String(id);
      if (!out.has(key)) out.set(key, []);
      out.get(key).push(alert);
    };
    for (const trip of trips || []) {
      if (!live(trip)) continue;
      for (const leg of Checklist.legsOf(trip)) {
        const day = legDay(trip, leg);
        if (!within(day, SHORT_DAYS)) continue;
        const facts = factsOf(trip, leg);
        const at = { trip, leg: leg || null, legName: leg ? legName(trip, leg) : null, day };
        for (const d of facts.toTell ?? []) add(d.driverId, { kind: 'tell', ...at, lines: d.lines });
        if (!within(day, SOON_DAYS)) continue;
        for (const d of facts.notSent ?? []) add(d.driverId, { kind: 'unsent', ...at, lines: [] });
      }
    }
    for (const list of out.values()) list.sort((a, b) => String(a.day).localeCompare(String(b.day)));
    return out;
  }

  /* Every row the trips give now, and the trips by id. */
  async function read(client) {
    const [light, heavy, basics, nearby] = await Promise.all([
      lightOf(client).order('start_date').limit(5000).then(unwrap),
      heavyOf(client).then(unwrap),
      window.SchedulerLegFacts.readBasics(client),
      nearbyOf(client),
    ]);
    const statuses = window.SchedulerLegFacts.statusMap(await statusesOf(client, heavy));
    return finish(new Map(merged(light, heavy).map(t => [t.id, t])), basics, nearby, statuses);
  }

  /* The trips whose follow-up is due, by follow-up.js's `due`, read alone:
     only a trip leaving within its days can be, so the read is short. */
  async function followUpsDue(client) {
    const [trips, settings] = await Promise.all([
      lightOf(client).gte('start_date', FollowUp.today()).lte('start_date', dayFrom(FollowUp.DUE_DAYS)).then(unwrap),
      client.from('settings').select('key,value').in('key', [FollowUp.KEY, 'billing-workflow-v1']).then(unwrap),
    ]);
    const setting = new Map(settings.map(s => [s.key, s.value]));
    FollowUp.set(setting.get(FollowUp.KEY));
    window.SchedulerBilling.setWorkflow(setting.get('billing-workflow-v1'));
    return trips.filter(FollowUp.due);
  }

  /* What `read` returned, with the trips `ids` read again by the same tests:
     one that no longer passes them is taken out. Their driver answers are
     read again, and what is around, which any of them may change. */
  async function readAgain(client, held, ids) {
    const [light, heavy, nearby] = await Promise.all([
      lightOf(client).in('id', ids).then(unwrap),
      heavyOf(client).in('id', ids).then(unwrap),
      nearbyOf(client),
    ]);
    const fresh = window.SchedulerLegFacts.statusMap(await statusesOf(client, heavy));
    const gone = new Set(ids.map(String));
    const statuses = new Map([...held.statuses].filter(([key]) => !gone.has(key.split(':')[0])));
    for (const [key, row] of fresh) statuses.set(key, row);
    const trips = [...held.trips.values()].filter(t => !gone.has(String(t.id))).concat(merged(light, heavy))
      .sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)));
    return finish(new Map(trips.map(t => [t.id, t])), held.basics, nearby, statuses);
  }

  window.SchedulerToDo = { KINDS, SOON_DAYS, SHORT_DAYS, TIMES_DAYS, LIGHT, HEAVY, TRIP_LEGS, rows, driverAlerts, handed, read, readAgain, followUpsDue, legDay, legName, hasTimes, estimatesOf };
})();
