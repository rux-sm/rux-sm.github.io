/* ==========================================================================
   availability.js — WHICH BUSES AND DRIVERS ARE FREE ACROSS A RANGE OF DAYS
   --------------------------------------------------------------------------
   The one copy of the count the connector's `find_availability` answers and
   the board's Waiting list asks, so both say the same of a day.

   A bus is busy on the days its leg takes, as week.js counts them, or while
   out of service; a driver on the days of the leg they drive, a relief only
   on the day of their part, as clashes.js's `seatRange` gives it, or on time
   off. A bus really back at the yard on an earlier day than its leg's last is
   free from the next, and so is its crew, by clashes.js's `heldBy`. Between a drop-off and its pickup the trip holds neither. A trip still
   short of buses will take free ones of its own type, or of any where it
   names none, so `spare` is, for each type, the free ones left once those are
   taken: the number that can be promised. A placeholder asks for no bus.

   `read(client, { from, to, vehicleType })` reads what it needs and answers
   the whole count; `readEach(client, ranges)` answers one count for each
   range, reading once for the ranges that lie within a month of each other;
   `spareFor(count, vehicleType)` is how many vehicles of a
   type it can promise, of the office's first type, vehicles.js's
   `defaultType`, where none is named.
   ========================================================================== */
(() => {
  'use strict';

  const Week = window.SchedulerWeek;
  const Vehicles = window.SchedulerVehicles;
  const Clashes = window.SchedulerClashes;
  const Billing = window.SchedulerBilling;
  const TRIP_LEGS = window.SchedulerToDo?.TRIP_LEGS
    ?? 'trip_legs(id,leg,kind,start_date,end_date,bus_count,hotel_booked,hotel_itinerary_number,created_at,trip_routes(id,position,name))';

  const unwrap = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  // The day `n` days from a day, as YYYY-MM-DD.
  const dayFrom = (day, n) => {
    const d = new Date(`${day}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  // Whether a row with its own days, a bus's days out or a driver's time off, overlaps a range.
  const overlaps = (row, from, to) => {
    const start = row.start_date ?? '';
    return start <= to && (row.end_date ?? start) >= from;
  };
  const isPlaceholder = trip => Billing.placeholder(trip);

  /* Each leg with the days it takes, as week.js counts them: `start` the day
     its first bus leaves the yard, `end` its last day counted, and `needed`
     how many buses it takes. Each route is its own bus's timeline, so each
     has its own `back`, the day and time it is back at the yard when that is
     past the late-return hour's night after the leg's last day, and `out`,
     the day and time it leaves the yard when that is the evening before the
     leg's first day, after the night hour. The leg's `back` is its routes'
     latest and its `out` their earliest. */
  function legsTaken(trip) {
    return Week.legsOf(trip).map(l => {
      const after = dayFrom(l.to, 1), before = dayFrom(l.from, -1);
      // A route back or out within the leg's own days is inside what the leg takes already.
      const routes = l.routes.map(r => ({
        id: r.routeId, name: r.routeName, number: r.routeNumber,
        back: r.backDays && dayFrom(r.to, r.backDays) === after ? `${after} ${String(r.back).slice(0, 5)}` : null,
        out: r.departDays && dayFrom(r.from, -r.departDays) === before ? `${before} ${String(r.depart).slice(0, 5)}` : null,
      }));
      const backs = routes.flatMap(r => (r.back ? [r.back] : [])).sort();
      const outs = routes.flatMap(r => (r.out ? [r.out] : [])).sort();
      return {
        key: l.key, leg: l.leg, number: l.number, start: l.from, end: l.to, needed: l.count, routes,
        back: backs.at(-1) ?? null, out: outs[0] ?? null,
      };
    });
  }

  /* What the trip needs from a vehicle, in words: its type, then each vehicle
     need it asks for by the office's name for it, Restroom and Wi-Fi as much
     as Sleeper, as the editor's Assign tab asks. */
  const busNeeds = trip => {
    const LegFacts = window.SchedulerLegFacts;
    const asked = LegFacts.requirementsOf(trip).filter(LegFacts.isVehicleNeed).map(LegFacts.requirementLabel);
    return [trip.vehicle_type, ...asked].filter(Boolean);
  };

  // A trip runs on the days its legs take: the days between a drop-off and its pickup are nobody's.
  const legRuns = (l, from, until) => l.start <= until && l.end >= from;
  // A leg that took the day before and is back on the first day asked, past midnight.
  const backThatMorning = (l, from, until) => !legRuns(l, from, until) && !!l.back && l.back.slice(0, 10) === from;
  // A leg that takes the day after and leaves the yard on the last day asked, after the night hour.
  const outThatNight = (l, from, until) => !legRuns(l, from, until) && !!l.out && l.out.slice(0, 10) === until;

  /* What a count of any days from `from` to `until` is made from: the buses
     and drivers, the trips around those days with the days their legs take,
     and the vehicles on each. */
  async function gather(client, { from, until, vehicleType }) {
    let busQuery = client.from('buses').select('id, number, type, capacity, ada_lift, sleeper, equipment').eq('status', 'active').order('sort_order');
    if (vehicleType) busQuery = busQuery.eq('type', vehicleType);

    // A leg that ended the day before may take the first day asked, or be back on it past midnight,
    // and one that starts after the last day asked may leave the yard on it.
    const since = dayFrom(from, -1), ahead = dayFrom(until, Week.AHEAD_DAYS);
    const [buses, drivers, trips, offRoad, timeOff, office] = await Promise.all([
      busQuery.then(unwrap),
      client.from('drivers').select('id, name, short_name, phone, priority').eq('status', 'active').order('sort_order').then(unwrap),
      // A trip with a leg that ends, or with no end starts, on or after the day before, by `ends`.
      client.from('trips').select(`id, trip_ref, customer, destination, trip_type, confirmed, trip_bar_color, quote_sent_price, quote_sent_on, start_date, end_date, departure_time, return_time, vehicle_type, trip_reqs, ${TRIP_LEGS}, trip_stops(leg, route_id, position, type, name, depart_prev, depart_prev_date, arrive, arrive_date, spot, spot_date, relief_swaps), ends:trip_legs!inner()`)
        .is('cancelled_at', null).lte('start_date', ahead)
        .or(`end_date.gte.${since},start_date.gte.${since}`, { referencedTable: 'ends' }).then(unwrap),
      client.from('bus_out_of_service').select('bus_id, start_date, end_date, reason').then(unwrap),
      client.from('driver_time_off').select('driver_id, start_date, end_date, reason').then(unwrap),
      client.from('settings').select('key,value').in('key', ['late-return-v1', 'requirements-v1', Vehicles.KEY]).then(unwrap),
    ]);

    // Each leg with the days it takes: `end` its last day counted, `back` when it is back after that.
    const setting = key => office.find(r => r.key === key)?.value;
    Week.setLateReturn(setting('late-return-v1'));
    // The office's types, which say the type a count assumes where none is named.
    Vehicles.set(setting(Vehicles.KEY) ?? []);
    // The office's needs, which name what a trip asks of a vehicle and what each one has.
    window.SchedulerLegFacts.setRequirementList(setting('requirements-v1'));
    const takenOf = new Map(trips.map(t => [t.id, legsTaken(t)]));
    const wanted = trips.filter(t => takenOf.get(t.id).some(l => legRuns(l, from, until)
      || backThatMorning(l, from, until) || outThatNight(l, from, until))).map(t => t.id);
    const assignments = wanted.length
      ? unwrap(await client.from('trip_assignments')
        .select('id, bus_id, trip_id, leg, route_id, partner_id, self_drive, actual_yard_return_at, trip_drivers(id, driver_id, role, relief_number)').in('trip_id', wanted))
      : [];
    return { buses, drivers, trips, offRoad, timeOff, takenOf, assignments };
  }

  // The count of the days from `from` to `until`, out of what `gather` read around them.
  function countOf({ buses, drivers, trips, offRoad, timeOff, takenOf, assignments }, from, until) {
    const takenBy = t => takenOf.get(t.id) ?? [];
    const runs = l => legRuns(l, from, until);
    const backLate = l => backThatMorning(l, from, until);
    const outEarly = l => outThatNight(l, from, until);
    const runningTrips = trips.filter(t => takenBy(t).some(runs));
    const running = runningTrips.map(t => t.id);
    const lateTrips = trips.filter(t => takenBy(t).some(backLate));
    const nightTrips = trips.filter(t => takenBy(t).some(outEarly));

    /* A bus and its crew are busy only on their own leg's days, and a relief
       driver only on the day of their part of it, each part where the Route
       tab marks it, as leg-facts.js reads it. A row whose leg the trip does
       not have is counted busy. */
    const tripOf = new Map(trips.map(t => [t.id, t]));
    const withVehicles = new Map(trips.map(t => [t.id, { ...t, trip_assignments: assignments.filter(a => a.trip_id === t.id) }]));
    // The key of the leg a vehicle is on, by its route, as week.js reads it.
    const keyOf = a => Week.legKeyOfVehicle(tripOf.get(a.trip_id), a);
    const legOf = new Map(runningTrips.map(t => [t.id, new Map(takenBy(t).map(l => [l.key, l]))]));
    const busyBuses = new Set();
    const busyDrivers = new Set();
    for (const a of assignments) {
      if (!legOf.has(a.trip_id)) continue;
      const leg = legOf.get(a.trip_id)?.get(keyOf(a));
      if (leg && !runs(leg)) continue;
      const range = leg ? Week.legByKey(tripOf.get(a.trip_id), leg.key, a.route_id ?? null) : null;
      const week = range ? Clashes.heldBy(a, range) : null;
      if (week !== range && week.to < from) continue;
      if (a.bus_id) busyBuses.add(a.bus_id);
      for (const d of window.SchedulerLegFacts.seatRowsOf(withVehicles.get(a.trip_id) ?? { trip_assignments: [a] }, a)) {
        if (!d.driver_id) continue;
        const part = week ? Clashes.seatRange(week, d.role ?? 'driver', d.swap_at) : null;
        if (!part || (part.from <= until && part.to >= from)) busyDrivers.add(d.driver_id);
      }
    }
    for (const o of offRoad) if (overlaps(o, from, until)) busyBuses.add(o.bus_id);
    for (const o of timeOff) if (overlaps(o, from, until)) busyDrivers.add(o.driver_id);

    const numberOf = new Map(buses.map(b => [b.id, b.number]));
    const tripLines = runningTrips.map(t => {
      const mine = assignments.filter(a => a.trip_id === t.id);
      const legs = takenBy(t).filter(runs).map(l => {
        const onLeg = mine.filter(a => keyOf(a) === l.key && a.bus_id);
        return {
          leg: l.leg ?? `leg ${l.number}`, takes_to: l.end, ...(l.back ? { back: l.back } : {}), needed: l.needed,
          buses: onLeg.map(a => numberOf.get(a.bus_id) ?? 'another type'),
          missing: isPlaceholder(t) ? 0 : Math.max(0, l.needed - onLeg.length),
          drivers: mine.filter(a => keyOf(a) === l.key).reduce((n, a) => n + (a.trip_drivers ?? []).length, 0),
          // The buses the customer drives, which want no driver of ours.
          ...(onLeg.some(a => a.self_drive) ? { customer_drives: onLeg.filter(a => a.self_drive).length } : {}),
        };
      });
      return {
        trip_ref: t.trip_ref, customer: t.customer, destination: t.destination,
        start_date: t.start_date, end_date: t.end_date, confirmed: t.confirmed,
        placeholder: isPlaceholder(t), needs: busNeeds(t), legs,
      };
    });

    const shortOf = new Map(drivers.map(d => [d.id, d.short_name ?? d.name]));
    /* The buses and drivers on one route of a leg, by number and short name:
       a vehicle whose route the leg lacks is on its first, as week.js's
       `rangesOf` reads it. */
    const crewOn = (t, l, r) => {
      const onRoute = assignments.filter(a => a.trip_id === t.id && keyOf(a) === l.key
        && (l.routes.some(x => x.id === a.route_id) ? a.route_id === r.id : r.number === 1));
      return {
        buses: onRoute.filter(a => a.bus_id && numberOf.has(a.bus_id)).map(a => numberOf.get(a.bus_id)),
        drivers: onRoute.flatMap(a => (a.trip_drivers ?? []).map(d => shortOf.get(d.driver_id)).filter(Boolean)),
      };
    };
    // One line for each route of a leg, naming the route when the leg has more than one.
    const routeLine = (t, l, r) => ({
      trip_ref: t.trip_ref, customer: t.customer, destination: t.destination, leg: l.leg ?? `leg ${l.number}`,
      ...(l.routes.length > 1 ? { route: r.name ?? `route ${r.number}` } : {}), ...crewOn(t, l, r),
    });
    // Back at the yard on the first day asked, past midnight, from a leg that took the day before.
    const backAfterMidnight = lateTrips.flatMap(t => takenBy(t).filter(backLate)
      .flatMap(l => l.routes.filter(r => r.back).map(r => ({ ...routeLine(t, l, r), back: r.back }))));
    // Out of the yard on the last day asked, in the evening, for a leg that takes the day after.
    const leavesThatNight = nightTrips.flatMap(t => takenBy(t).filter(outEarly)
      .flatMap(l => l.routes.filter(r => r.out).map(r => ({ ...routeLine(t, l, r), out: r.out }))));

    const missingOn = line => line.legs.reduce((m, l) => m + l.missing, 0);
    // Each free vehicle with its type and everything it has, by name, Restroom among them.
    const free = buses.filter(b => !busyBuses.has(b.id)).map(({ equipment, ...b }) =>
      ({ ...b, equipment: window.SchedulerLegFacts.equipmentOf({ ...b, equipment }).map(e => e.label) }));
    /* Each type's spare is its free buses less what the trips that could take
       that type still need: a trip of that type, or one naming none. One
       type's spare is never counted toward another's. */
    const spare = Object.fromEntries([...new Set(buses.map(b => b.type))].map(type => {
      const claimed = runningTrips.reduce((n, t, i) => n + (!t.vehicle_type || t.vehicle_type === type ? missingOn(tripLines[i]) : 0), 0);
      return [type, Math.max(0, free.filter(b => b.type === type).length - claimed)];
    }));
    return {
      from, to: until,
      free_buses: free,
      free_drivers: drivers.filter(d => !busyDrivers.has(d.id)),
      buses_still_needed: tripLines.reduce((n, t) => n + missingOn(t), 0),
      spare_buses: spare,
      busy: { buses: busyBuses.size, drivers: busyDrivers.size, trips: running.length },
      back_after_midnight: backAfterMidnight,
      leaves_that_night: leavesThatNight,
      trips: tripLines,
    };
  }

  async function read(client, { from, to, vehicleType } = {}) {
    const until = to ?? from;
    if (until < from) throw new Error('to is before from.');
    return countOf(await gather(client, { from, until, vehicleType }), from, until);
  }

  /* One count for each `{ from, to }`, in the order given. The ranges are
     read a month at a time, so a long list of days asks for each month once
     and no read is longer than one answer holds. */
  const WINDOW_DAYS = 31;
  async function readEach(client, ranges) {
    const windows = [];
    for (const r of [...ranges].sort((a, b) => a.from.localeCompare(b.from))) {
      const w = windows.at(-1);
      if (w && r.to <= dayFrom(w.from, WINDOW_DAYS)) {
        w.ranges.push(r);
        if (r.to > w.until) w.until = r.to;
      } else windows.push({ from: r.from, until: r.to, ranges: [r] });
    }
    const counts = new Map();
    await Promise.all(windows.map(async w => {
      const around = await gather(client, w);
      for (const r of w.ranges) counts.set(r, countOf(around, r.from, r.to));
    }));
    return ranges.map(r => counts.get(r));
  }

  /* How many vehicles a count can promise of a type, the office's first type
     where none is named, since one type is never offered in place of another. */
  const spareFor = (count, vehicleType) => count?.spare_buses?.[vehicleType || Vehicles.defaultType()] ?? 0;

  window.SchedulerAvailability = { read, readEach, spareFor, dayFrom };
})();
