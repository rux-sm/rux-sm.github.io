/* ==========================================================================
   Rux Scheduler — CLASHES, what stands in a bus's or a driver's way
   --------------------------------------------------------------------------
   The one reading of what a trip collides with, loaded by every page that
   picks a bus or a driver or says a trip is short of one, so a picker, a bar
   and Trip prep give one answer. `fitFor` says what stands in each bus's and
   driver's way on one leg, and `driversInTheWay` in each driver's on a whole
   trip; `rankDrivers` puts drivers in the order to ask
   them and `autoPicks` in the order an automatic pick takes them;
   `restBetween` is a driver's rest between two legs; `cardLapse` says a
   licence or medical card that runs out before a leg ends, and
   `paperLapse` a paper a partner must hold that it lacks or that runs out.
   `seatRange` is the part of a leg a seat works: all of it, or a relief
   driver's few hours at one end, and `heldBy` the part a vehicle holds, which
   ends the day it is really back.

   THE STANDING RULE: `standing(trip, leg, nearby, read)` is what stands in
   a saved leg's way, bus by bus and seat by seat: another trip, a bus's
   days out, a driver's time off, a driver set Inactive, a card that runs
   out before the leg ends, or a driver kept apart from another on the trip;
   and for a bus a partner covers, the partner set Inactive or a paper it
   must hold that it lacks or that runs out before the leg ends.
   The leg is named by its key, week.js's, or by the old word a page still
   names it by. The bar, the checklist, Trip prep and
   the Trips page all read it, so they cannot disagree. A placeholder raises
   nothing on itself, though it still stands in another trip's way.

   KEPT APART: two drivers the office does not put on one trip, on one bus
   or two. A driver row read with APART_COLUMNS carries its pairs from both
   sides, each with its note and the trips it is allowed on; `apartPairs`
   lists who on a crew a driver is kept apart from and `apartWords` names
   them. A pair allowed on a trip, as the office says when it assigns one
   anyway, raises nothing there. It warns and never rules a driver out, but
   an automatic pick never takes one.

   Nothing here reads the page. The one read is `readNearby`, handed the
   page's client, so every page reads the same trips, time off and days out
   around a range. Needs week.js and leg-facts.js loaded first.
   ========================================================================== */
(() => {
  'use strict';

  const { legsOf, rangesOf, legByKey, legKeyOfVehicle } = window.SchedulerWeek;
  const { activeRolesOf, seatRowsOf } = window.SchedulerLegFacts;
  /* A vehicle's seats with a driver in a role that is on, each relief part
     its own, with `swap_at` the arrival of the stop the Route tab marks. */
  const seatedOf = (trip, a) => {
    const on = activeRolesOf(a);
    return seatRowsOf(trip, a).filter(d => d.driver_id != null && (d.relief_number != null || on.has(d.role || 'driver')));
  };

  const DAY = 864e5;
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parseISO = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const daysBetween = (a, b) => Math.round((b - a) / DAY);
  // The days a leg's yard return comes after its last day, the bar's +1.
  const daysBack = leg => leg.backDays ?? 0;
  // The day a leg's bus leaves the yard: its first, or the evening before, the bar's −1.
  const departDay = leg => addDays(parseISO(leg.from), -(leg.departDays ?? 0));

  /* The embeds a `drivers` select adds to carry a driver's pairs: a pair is
     one row, the smaller id first, so a driver is on either side of it. Each
     comes with its note and the trips it is allowed on. */
  const PAIR = 'id,note,allowed:driver_kept_apart_allowed(trip_id)';
  const APART_COLUMNS = `apart_with:driver_kept_apart!driver_id(other_driver_id,${PAIR}),apart_by:driver_kept_apart!other_driver_id(driver_id,${PAIR})`;
  const pairsOf = d => [
    ...(d?.apart_with ?? []).map(r => ({ ...r, otherId: String(r.other_driver_id) })),
    ...(d?.apart_by ?? []).map(r => ({ ...r, otherId: String(r.driver_id) })),
  ];
  const shortName = d => d?.short_name || d?.name || 'a driver';
  /* Each driver on `crew`, a list of driver rows, the driver is kept apart
     from: `{ pairId, other, note }`. The driver on the crew themself is passed
     over, and so is a pair allowed on the trip `tripId` or among the pair ids
     in `allowed`, which the editor holds until its save. */
  function apartPairs(d, crew, tripId = null, allowed = null) {
    const out = [];
    for (const p of pairsOf(d)) {
      if (allowed?.has(String(p.id))) continue;
      if (tripId != null && (p.allowed ?? []).some(a => String(a.trip_id) === String(tripId))) continue;
      const other = (crew ?? []).find(c => c && String(c.id) !== String(d?.id) && String(c.id) === p.otherId);
      if (other && !out.some(o => o.pairId === String(p.id))) out.push({ pairId: String(p.id), other, note: p.note || '' });
    }
    return out;
  }
  // The pairs `apartPairs` lists, in words, or ''.
  const pairWords = pairs => (pairs.length ? `Kept apart from ${pairs.map(p => shortName(p.other)).join(', ')}` : '');
  const apartWords = (d, crew, tripId = null, allowed = null) => pairWords(apartPairs(d, crew, tripId, allowed));

  // How far back a driver's days are counted, to spread work within a priority.
  const RECENT_DAYS = 28;
  const datesOverlap = (a, b) => a.from <= b.to && b.from <= a.to;

  /* A back-to-back driver has enough rest with REST_HOURS between leaving
     one trip at the yard and leaving for the next: the earlier leg's return
     arrival to the later leg's departure. Less warns, and so does a leg
     missing either time, which cannot show the rest; such a driver is never
     picked automatically. */
  const REST_HOURS = 10;
  const clockHours = t => {
    const m = /^(\d{1,2}):(\d{2})/.exec(t || '');
    return m ? Number(m[1]) + Number(m[2]) / 60 : null;
  };
  /* Hours from the earlier leg's return to the later leg's departure, or null
     without both times. The return is on the earlier leg's last day, or the
     day after it when the leg comes back past midnight, and the departure on
     the later leg's first day, or the evening before it when the bus leaves
     the night before. Below zero, the two legs overlap. */
  const restBetween = (earlier, later) => {
    const end = clockHours(earlier.back), start = clockHours(later.depart);
    if (end == null || start == null) return null;
    const backDay = addDays(parseISO(earlier.to), daysBack(earlier));
    return daysBetween(backDay, departDay(later)) * 24 - end + start;
  };

  /* THE PART OF A LEG A SEAT WORKS. A driver or co-driver works the whole
     leg. A relief driver drives RELIEF_HOURS or less at one end: relief at
     start from the yard departure to the swap, on the day the bus leaves,
     and relief at end from the swap to the yard return, on the day it is
     back, so they are free on the leg's other days. The swap is the arrival
     at the stop the Route tab marks, or RELIEF_HOURS from the leg's own time when it has none,
     its yard departure at the start, else its spot; a leg with no time at
     that end gives the relief its day with no times,
     which clashes with a trip that shares the day, because unknown is not
     fine. `range` is a route as `rangesOf` gives it, and comes back whole
     for any seat but a relief's. */
  const RELIEF_HOURS = 2;
  const clockOf = h => { const m = Math.round(((h % 24) + 24) % 24 * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  function seatRange(range, role, swap = null) {
    if (!range || (role !== 'relief-start' && role !== 'relief-end')) return range;
    const at = clockHours(swap);
    if (role === 'relief-start') {
      const day = iso(departDay(range));
      // The bus is out of the yard by its spot, so a leg with no yard departure starts its relief there.
      const start = clockHours(range.depart) ?? clockHours(range.spot);
      const end = at ?? (start == null ? null : start + RELIEF_HOURS);
      return { ...range, from: day, to: day, ends: day, departDays: 0, outDays: 0,
        depart: start == null ? null : clockOf(start),
        back: end == null ? null : clockOf(end), backDays: start != null && end != null && (end >= 24 || end < start) ? 1 : 0 };
    }
    const day = iso(addDays(parseISO(range.to), daysBack(range)));
    const end = clockHours(range.back);
    const start = at ?? (end == null ? null : end - RELIEF_HOURS);
    return { ...range, from: day, to: day, ends: day, backDays: 0, outDays: 0,
      depart: start == null ? null : clockOf(start), departDays: start != null && end != null && (start < 0 || start > end) ? 1 : 0 };
  }

  /* THE DAYS A VEHICLE HOLDS ITS LEG: the leg's own, or up to the day it was
     really back at the yard, at that time, where that is an earlier day, so
     the bus and its crew are free from the next. The board's word is
     close-out.js's, which knows a bus out again; a page without it, and the
     connector, read the return stored on its row. */
  const REAL_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' });
  const REAL_CLOCK = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
  function heldBy(a, range) {
    const CloseOut = window.SchedulerCloseOut;
    const at = CloseOut ? CloseOut.returnOf(a)?.at : Date.parse(a.actual_yard_return_at ?? '');
    if (at == null || !Number.isFinite(at)) return range;
    const day = REAL_DAY.format(at);
    return day >= range.from && day < range.to ? { ...range, to: day, back: REAL_CLOCK.format(at), backDays: 0 } : range;
  }

  /* How another leg sits against this one, by the clock: 'clash', 'near'
     with the hours of rest between them, or null when it is days away. Legs
     over the same days clash. Two that share only the day one ends and the
     other begins clash when the second leaves before the first is back, and
     when either time is missing, because unknown is not fine; otherwise
     they are back-to-back, as legs on days side by side are. */
  function besideOf(range, l) {
    const before = iso(addDays(parseISO(range.from), -1));
    const after = iso(addDays(parseISO(range.to), 1));
    if (datesOverlap(range, l)) {
      const edge = l.to === range.from || l.from === range.to;
      const oneDay = (l.to < range.to ? l.to : range.to) === (l.from > range.from ? l.from : range.from);
      if (!edge || !oneDay) return { kind: 'clash' };
      // Of two legs on one day, the earlier is the one that leaves first.
      const outOf = x => `${iso(departDay(x))} ${x.depart ?? ''}`;
      const lFirst = outOf(l) < outOf(range);
      const rest = lFirst ? restBetween(l, range) : restBetween(range, l);
      return rest == null || rest < 0 ? { kind: 'clash' } : { kind: 'near', rest };
    }
    if (l.to !== before && l.from !== after) return null;
    const rest = l.to === before ? restBetween(l, range) : restBetween(range, l);
    // A leg the day before that runs past midnight into this one is a clash.
    return rest != null && rest < 0 ? { kind: 'clash' } : { kind: 'near', rest };
  }

  /* What stands in each bus's and driver's way on one leg's dates, or on a
     seat's part of them as `seatRange` gives it, each seat around read on its
     own part. `buses`
     and `drivers` are clashes, which a pick warns of, as `besideOf` reads
     them; `near` is a trip back-to-back with it with rest under REST_HOURS
     or unknown, which warns but does not rule the driver out, and `rested`
     one back-to-back with REST_HOURS of rest or more, which warns of nothing
     and only ranks the driver after one with no trip beside; `worked` is
     the days each driver drove in the RECENT_DAYS before the leg, which ranks
     drivers of one priority so the work spreads. `range` is the leg's dates, with its `depart` and `back`
     times when it has them, and comes back with the answer. `skip` leaves out the editor's whole trip, whose
     buses it holds unsaved, or the one bus a bar is. */
  /* Every route around, each with its vehicles, worked out once for each
     list of what is around: a draw hands its one list to every bar, and
     working them out again for each bar was most of a draw's clash reading. */
  const around = new WeakMap();
  const memoOf = nearby => {
    if (!around.has(nearby)) around.set(nearby, { all: null });
    return around.get(nearby);
  };

  // What a driver's time off is called among what stands in their way.
  const TIME_OFF = 'Time off';
  function fitFor(nearby, range, skip) {
    const { trips, off, oos } = nearby;
    const memo = memoOf(nearby);
    const buses = new Map(), drivers = new Map(), near = new Map(), rested = new Map(), worked = new Map();
    const add = (map, id, text) => { if (id == null) return; if (!map.has(id)) map.set(id, []); if (!map.get(id).includes(text)) map.get(id).push(text); };
    if (!range) return { buses, drivers, near, rested, worked, range };
    const before = iso(addDays(parseISO(range.from), -1));
    const after = iso(addDays(parseISO(range.to), 1));
    const recent = { from: iso(addDays(parseISO(range.from), -RECENT_DAYS)), to: before };
    /* Every route around, in trip order, once for the list, on its own
       days and times, since a bus is out when its route is. A route that ends
       before the days lately or starts after the day after the range can be
       neither a clash, back-to-back nor a day worked, so it is passed over
       before anything is worked out for it. */
    memo.all ??= trips.flatMap(t => rangesOf(t).map(l => ({ t, l })));
    for (const { t, l } of memo.all) {
      if (skip.tripId != null && String(t.id) === String(skip.tripId)) continue;
      if ((l.to && l.to < recent.from) || l.from > after) continue;
      const text = `On trip ${t.destination || 'with no destination'}`;
      for (const a of l.vehicles) {
        if (skip.assignmentId != null && String(a.id) === String(skip.assignmentId)) continue;
        // The bus is out for the whole route, or until it is really back; each seat on it for its own part.
        const held = heldBy(a, l);
        if (besideOf(range, held)?.kind === 'clash') add(buses, a.bus_id, text);
        for (const d of seatedOf(t, a)) {
          const part = seatRange(held, d.role || 'driver', d.swap_at);
          const beside = besideOf(range, part);
          if (beside?.kind === 'clash') add(drivers, d.driver_id, text);
          else if (beside?.kind === 'near') {
            const rest = beside.rest;
            const said = rest == null ? 'rest unknown' : `${Math.round(rest * 10) / 10}h rest`;
            add(rest == null || rest < REST_HOURS ? near : rested, d.driver_id, `Back-to-back with ${t.destination || 'a trip'}, ${said}`);
          }
          if (!datesOverlap(recent, part)) continue;
          if (!worked.has(d.driver_id)) worked.set(d.driver_id, new Set());
          for (let day = parseISO(part.from > recent.from ? part.from : recent.from); iso(day) <= (part.to < recent.to ? part.to : recent.to); day = addDays(day, 1)) worked.get(d.driver_id).add(iso(day));
        }
      }
    }
    for (const r of off) if (datesOverlap(range, { from: r.start_date, to: r.end_date })) add(drivers, r.driver_id, TIME_OFF);
    for (const r of oos) if (datesOverlap(range, { from: r.start_date, to: r.end_date })) add(buses, r.bus_id, 'Out of service');
    return { buses, drivers, near, rested, worked, range };
  }

  /* Who to ask next, first: drivers free on the leg's dates before those on
     another trip or away, then strictly by priority, the order the office
     calls in; within one priority a driver with no back-to-back trip first,
     then one back-to-back with enough rest, then one without, then whoever
     drove the fewest days lately, so the work spreads. This is the order a
     person picks from, each with `near`, a back-to-back trip short of rest
     that warns, `rested`, one with enough that does not, and `lapse`, a
     licence or medical card that runs out before the leg ends, in words. A driver kept apart from one on
     `crew`, the driver rows in the trip's other seats, comes after every
     free driver who is not, with `apart` in words, unless the pair is allowed
     on the trip `tripId` or among `allowed`. `fit` is null until it is read,
     and then only priority and name order. */
  function rankDrivers(drivers, fit, crew = [], tripId = null, allowed = null) {
    const text = (map, id) => (map?.get(id) ?? []).join(' · ');
    return drivers.map(d => {
      const days = fit?.worked.get(d.id)?.size ?? 0;
      const busy = text(fit?.drivers, d.id);
      const near = text(fit?.near, d.id);
      const rested = text(fit?.rested, d.id);
      const lapse = fit?.range ? cardLapse(d, fit.range) : '';
      const apart = apartWords(d, crew, tripId, allowed);
      return {
        d, days, busy, near, rested, lapse, apart,
        rank: [busy ? 1 : 0, apart ? 1 : 0, d.priority ?? 9, near ? 2 : rested ? 1 : 0, days],
        detail: [
          d.status && d.status !== 'active' ? 'Inactive' : '',
          d.priority != null ? `Priority ${d.priority}` : '',
          fit ? `${days} ${days === 1 ? 'day' : 'days'} in ${RECENT_DAYS / 7} weeks` : '',
        ].filter(Boolean).join(' · '),
      };
    }).sort((a, b) => a.rank.reduce((c, v, i) => c || v - b.rank[i], 0)
      || String(a.d.name ?? '').localeCompare(String(b.d.name ?? '')));
  }

  /* The order an automatic pick takes, from a ranked list: every free driver
     with no back-to-back trip, whatever their priority, before a back-to-back
     one, who is a last resort and only with REST_HOURS of rest. A driver
     whose card runs out before the leg ends, or who is kept apart from one on
     the trip, is never picked automatically; a person can still pick them,
     told why, since the date on file may be old and the office may have no
     one else. */
  const autoPicks = ranked => [
    ...ranked.filter(r => !r.busy && !r.lapse && !r.apart && !r.near && !r.rested),
    ...ranked.filter(r => !r.busy && !r.lapse && !r.apart && !r.near && r.rested),
  ];

  /* What runs out before the leg ends, on its last day as saved, the licence
     or the medical card, in words, or '' when both last the trip. A date not
     on file says nothing. */
  const cardDay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const cardLapses = (d, range) => [['Licence', 'Licence', d.license_exp], ['Medical card', 'Medical', d.med_card_expiry]]
    .map(([what, short, v]) => ({ what, short, day: String(v ?? '').slice(0, 10) }))
    .filter(({ day }) => /^\d{4}-\d{2}-\d{2}$/.test(day) && day < (range.ends ?? range.to))
    .map(c => ({ ...c, word: c.day < range.from ? 'expired' : 'expires' }));
  const cardLapse = (d, range) => cardLapses(d, range).map(c => `${c.what} ${c.word} ${cardDay.format(parseISO(c.day))}`).join(' · ');

  /* What stands in each driver's way on a whole trip, by driver id, in
     words: another trip on any of its routes' days, time off, Inactive, or a
     licence or medical card that runs out first, as a pick on its Assign tab
     is warned of. A driver with nothing in the way is free for it. `trip` is
     read as `readNearby` reads trips, and `drivers` are rows with `status`,
     `license_exp` and `med_card_expiry`. */
  function driversInTheWay(trip, nearby, drivers) {
    const out = new Map();
    const add = (id, what) => { if (!out.has(id)) out.set(id, []); if (!out.get(id).includes(what)) out.get(id).push(what); };
    for (const range of rangesOf(trip)) {
      for (const [id, whats] of fitFor(nearby, range, { tripId: trip.id }).drivers) for (const what of whats) add(id, what);
      for (const d of drivers) {
        if (d.status && d.status !== 'active') add(d.id, 'Inactive');
        const lapse = cardLapse(d, range);
        if (lapse) add(d.id, lapse);
      }
    }
    return out;
  }

  /* What a partner lacks or what runs out before the leg ends, among the
     papers every partner must hold, in words, or '' when each is held and
     lasts the trip. A partner read without its papers says nothing, since
     the page could not look. */
  function paperLapse(p, range) {
    if (!Array.isArray(p?.papers)) return '';
    return p.papers.map(paper => {
      if (!paper.held) return `${paper.kind} not on file`;
      const day = String(paper.ends_on ?? '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day >= (range.ends ?? range.to)) return '';
      return `${paper.kind} ${day < range.from ? 'expired' : 'expires'} ${cardDay.format(parseISO(day))}`;
    }).filter(Boolean).join(' · ');
  }

  /* The drivers in a trip's seats that are on, on the legs whose days
     overlap `range`, each with the vehicle it is in: the crew a driver on
     that leg works beside, on their bus or another. */
  function tripCrew(trip, range) {
    const keys = new Set(legsOf(trip).filter(l => datesOverlap(range, l)).map(l => l.key));
    return (trip.trip_assignments || []).filter(a => keys.has(legKeyOfVehicle(trip, a))).flatMap(a => seatedOf(trip, a)
      .map(d => ({ assignmentId: a.id, role: d.role || 'driver', driverId: d.driver_id })));
  }

  /* What stands in a saved leg's way, one entry for each thing: the
     assignment and the driver it is on, `what` it is, and `words`, the
     vehicle's name, the driver's or the partner's name before it. A driver's
     has `short` too, the few words their seat on the bar has room for: Time
     off, Double-booked, Inactive, Medical expired or Kept apart. `read` holds the
     page's `driversById`, read with APART_COLUMNS, `busesById`, and
     `partnersById`, read with their papers by leg-facts.js's
     `readPartners`. */
  function standing(trip, leg, nearby, { driversById = new Map(), busesById = new Map(), partnersById = new Map() } = {}) {
    if (!trip || trip.cancelled_at || window.SchedulerBilling.placeholder(trip)) return [];
    // Each route of the leg on its own days and times, with the vehicles on it.
    const key = legByKey(trip, leg)?.key;
    const routes = key == null ? [] : rangesOf(trip).filter(r => r.key === key);
    const out = [];
    const put = (a, driverId, subject, what, extra = {}) => {
      if (!out.some(o => o.assignmentId === a.id && o.driverId === driverId && o.what === what)) {
        out.push({ assignmentId: a.id, busId: a.bus_id ?? null, driverId, partnerId: a.partner_id ?? null, what, words: `${subject}: ${what}`, ...extra });
      }
    };
    for (const range of routes) {
      const fit = fitFor(nearby, range, { tripId: trip.id });
      const crew = tripCrew(trip, range).map(c => driversById.get(c.driverId)).filter(Boolean);
      for (const a of range.vehicles) {
        // A bus a partner covers has no bus of ours and no seat; only its partner can stand in its way.
        if (a.partner_id != null) {
          const partner = partnersById.get(a.partner_id);
          const name = partner?.name || 'The partner';
          if (partner?.status && partner.status !== 'active') put(a, null, name, 'Inactive');
          const lapse = paperLapse(partner, range);
          if (lapse) put(a, null, name, lapse);
          continue;
        }
        const held = heldBy(a, range);
        const heldFit = held === range ? fit : fitFor(nearby, held, { tripId: trip.id });
        if (a.bus_id != null) {
          const bus = busesById.get(a.bus_id);
          const Vehicles = window.SchedulerVehicles;
          const subject = bus?.number != null
            ? Vehicles?.name(bus) ?? `Vehicle ${bus.number}`
            : `The ${Vehicles?.word(1) ?? 'vehicle'}`;
          for (const what of heldFit.buses.get(a.bus_id) ?? []) put(a, null, subject, what);
        }
        for (const d of seatedOf(trip, a)) {
          const who = driversById.get(d.driver_id);
          const name = who?.short_name || who?.name || 'A driver';
          // A relief is in the way of nothing off their own part of the leg.
          const part = seatRange(held, d.role || 'driver', d.swap_at);
          const seatFit = part === held ? heldFit : fitFor(nearby, part, { tripId: trip.id });
          for (const what of seatFit.drivers.get(d.driver_id) ?? []) put(a, d.driver_id, name, what, { short: what === TIME_OFF ? what : 'Double-booked' });
          if (who?.status && who.status !== 'active') put(a, d.driver_id, name, 'Inactive', { short: 'Inactive' });
          const [lapse] = who ? cardLapses(who, range) : [];
          if (lapse) put(a, d.driver_id, name, cardLapse(who, range), { short: `${lapse.short} ${lapse.word}` });
          const apart = who ? apartWords(who, crew, trip.id) : '';
          // `apart` marks it as one the office may allow on the trip.
          if (apart) put(a, d.driver_id, name, apart, { apart: true, short: 'Kept apart' });
        }
      }
    }
    return out;
  }

  /* The trips, time off and out-of-service days around a range: every trip
     with a leg that ends within RECENT_DAYS and a week of it, a leg with no
     end by its start, so a driver's days lately are counted and a trip still
     running into it is seen, and that starts by a day past it, so one
     starting the day after reads as back-to-back. The week covers a leg back
     past midnight, which takes a day past the one it ends on. `ends` is that
     test, an embed that returns nothing. Each trip comes with its legs and
     routes, as trip-shape.js reads them, and its times and stops, with the
     days the yard departure and the spot are on, which say when it leaves
     and is back. */
  async function readNearby(client, lo, hi) {
    const past = iso(addDays(parseISO(hi), 1));
    const ended = iso(addDays(parseISO(lo), -(RECENT_DAYS + 7)));
    const unwrap = r => { if (r.error) throw new Error(r.error.message); return r.data ?? []; };
    const [trips, off, oos] = await Promise.all([
      client.from('trips')
        .select('id,destination,start_date,end_date,return_start_date,return_end_date,departure_time,return_time,bus_count,return_bus_count,trip_type,'
          + 'trip_legs(id,leg,kind,start_date,end_date,bus_count,created_at,trip_routes(id,position,name)),'
          + 'trip_stops(position,leg,route_id,type,name,depart_prev,depart_prev_date,arrive,arrive_date,spot,spot_date,relief_swaps),'
          + 'trip_assignments(id,bus_id,leg,route_id,partner_id,active_roles,self_drive,actual_yard_return_at,trip_drivers(id,driver_id,role,relief_number)),'
          + 'ends:trip_legs!inner()')
        .is('cancelled_at', null).lte('start_date', past)
        .or(`end_date.gte.${ended},start_date.gte.${ended}`, { referencedTable: 'ends' })
        .then(unwrap),
      client.from('driver_time_off').select('driver_id,start_date,end_date,reason').lte('start_date', hi).gte('end_date', lo).then(unwrap),
      client.from('bus_out_of_service').select('bus_id,start_date,end_date,reason').lte('start_date', hi).gte('end_date', lo).then(unwrap),
    ]);
    return { trips, off, oos };
  }

  window.SchedulerClashes = {
    REST_HOURS, RECENT_DAYS, RELIEF_HOURS, APART_COLUMNS, datesOverlap, seatRange, heldBy, restBetween, besideOf, fitFor, rankDrivers, autoPicks, cardLapse, paperLapse,
    apartPairs, pairWords, apartWords, tripCrew, standing, readNearby, driversInTheWay,
  };
})();
