/* ==========================================================================
   Rux Scheduler — ROAD, where a bus out on its trip is and where it goes next
   --------------------------------------------------------------------------
   Loaded by the board and the Live map, and owned by neither, so a bar and a
   map pin never say two different things about one bus. Nothing here draws.

   `span(leg)` is when a leg's bus counts as out on it, and `isOut(bus, span)`
   whether it is now. `seenOut(bus, span, { yard, departed })` is whether
   it has been seen leaving the yard and is not back in it, and
   `leftAt(path, yard)` when its path last left the yard.

   `live(client)` asks the samsara-now Edge Function what every bus is doing
   and keeps each bus's path, the GPS points since its leg left the yard, by
   asking each time for the points since the last one it has.

   `stopsOf(trip, leg, route)` lists a route's stops in order with the time
   the bus is due at each and the town its address names, the leg named by its key, week.js's, or by its old
   word, and the route by its id, the leg's first with none: the
   pickup at its Spot, every other stop and the yard return
   at their Arrives. `whereOn(stops, path, bus)` follows the path through
   them: a stop is reached when the bus comes within a quarter mile of it, in
   order, and no sooner than two hours before it is due, so a bus driving
   past a later stop on its way has not reached it; a bus that stands ten
   minutes within that quarter mile is at the stop however early, the
   stops before it skipped, but for the yard return. A pickup is also reached
   by a bus that stands still for two minutes within half a mile of it, since
   a pin on a campus or a stadium is rarely where the bus loads, and passed
   by one that stood still five minutes within a mile and a half of it and is
   now more than two and a half miles off, since it loaded at a lot further
   out and drove on. The next stop is the first after the last one reached
   that has a map point. A bus with no path yet is nowhere known on its leg.
   `nextOn(stops, bus, eta)` is that reading as the bar and the map use it:
   { stops, where, stop, at, arrival, late }, or null with no path.

   `homeOf(...)` is whether a bus is home from its leg, and since when.

   `arrivals(drive)` works out when a bus gets to a stop from where it is,
   Geoapify's drive slowed by the office's percent, asked at most once every
   five minutes for each bus and stop, so two legs out on one bus never ask
   in turn for each other's stop.
   A bus is late only to a pickup, when it gets there more than 10 minutes
   after its spot; every other stop moves with the day, so nobody is told
   how late the bus is to it.

   `pickupLate(due, at)` says whether a bus that reached its pickup at `at`,
   as samsara-miles finds it in the GPS history, was on time: at or before it
   was due, which earns the Driver seat `ON_TIME_PAY` dollars.
   ========================================================================== */
(() => {
  'use strict';

  const NEAR_MILES = 0.25;
  const EARLY_MS = 2 * 3600e3;
  const ARRIVAL_EVERY = 5 * 60e3;
  // The furthest back a path is asked from, so a leg days long loads quickly.
  const PATH_BACK = 12 * 3600e3;
  // The furthest back Samsara's points are asked for at all, samsara-now's own limit.
  const PATH_WHOLE = 4 * 24 * 3600e3;
  const LATE_MIN = 10;
  /* Driving time left this short is low and drawn amber, on the wheel, the
     tips, the cards, the driver rail and the live page alike: under two hours
     a driver cannot take one more leg out and back. */
  const LOW_LEFT = 2 * 3600e3;
  /* A bus parked this near a pickup is there. Parked is standing still this
     long: points within GPS wander of each other, or two points this little
     apart with that long between them, since Samsara sends few points from a
     bus that sits, or the engine idle or off that long. */
  const PARKED_MILES = 0.5;
  const STILL_MILES = 0.03;
  const CREPT_MILES = 0.15;
  const PARKED_MS = 2 * 60e3;
  /* A bus that stood this long this near a pickup, and is now further off
     than GONE_MILES, loaded there and left: long enough that a red light or
     a slow lane does not count, far enough that a bus still finding its way
     in has not gone. */
  const AREA_MILES = 1.5;
  const LOADED_MS = 5 * 60e3;
  const GONE_MILES = 2.5;
  /* A bus that stands this long within a quarter mile of a stop is there
     however early it is, and the stops before it were skipped: long enough
     that a light or a slow pass by it does not count. */
  const SKIP_MS = 10 * 60e3;

  // The miles between two points as the crow flies; each is [lat, lng].
  const miles = (a, b) => {
    const rad = Math.PI / 180;
    const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
    return 3958.8 * 2 * Math.asin(Math.sqrt(h));
  };

  const dayFrom = (day, n) => {
    const [y, m, d] = String(day).split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1, d + n));
    return t.toISOString().slice(0, 10);
  };

  /* A route's stops in order, from the pickup to the yard return, each with
     its name, its map point and when the bus is due there, an instant on
     the office's clock or null. A time saved with no date is on the leg's
     first day, or the next day where it is earlier on the clock than the
     time before it, by past-midnight.js's rule. A stop is never due before
     the one before it: in the hour the clocks go back it takes the second
     reading of the time, and a dated time that would still be is on the next
     day, since an older row dates a time past midnight a day early. `leaves`
     is when the bus leaves a stop, saved on the stop after it as that one's
     `depart_prev`, on the first day from its own date, or the stop's, that
     is not before the arrival, as a due time is; null where the bus leaves
     as it gets there, as the itinerary prints an arrival alone. */
  /* A PLACE'S TOWN, read from its address, the part before its state:
     "670 Old San Antonio Road, Buda, TX 78610" is "Buda", and "Edinburg, TX"
     is "Edinburg". Null where the address names none, a place typed as its
     name alone or a part before the state that is a street. */
  const COUNTRY = /^(united states( of america)?|usa|us|mexico|méxico)$/i;
  const STATE = /^[a-z]+(?: [a-z]+)?(?:\s+\d[\d-]*)?$/i;
  const townOf = address => {
    const parts = String(address ?? '').split(',').map(p => p.trim()).filter(Boolean);
    if (COUNTRY.test(parts.at(-1) ?? '')) parts.pop();
    if (/^\d{5}(-\d{4})?$/.test(parts.at(-1) ?? '')) parts.pop();
    const town = parts.length > 1 && STATE.test(parts.at(-1)) ? parts.at(-2) : '';
    return town && !/\d/.test(town) ? town : null;
  };

  function stopsOf(trip, leg, route = null) {
    const W = window.SchedulerWeek;
    const legOf = W.legByKey(trip, leg, route);
    if (!legOf) return [];
    const { stops, pickup } = W.stopsOfLeg(trip, legOf.key, route);
    let day = legOf.from, last = null, before = null;
    return stops.slice(Math.max(stops.indexOf(pickup), 0)).map((s, i, legStops) => {
      const [time, date] = s.type === 'pickup' ? (s.spot ? [s.spot, s.spot_date] : [s.depart_prev, s.depart_prev_date])
        : [s.arrive, s.arrive_date];
      let due = null;
      if (time) {
        if (date) day = date;
        else if (window.SchedulerPastMidnight.after(last, time)) day = dayFrom(day, 1);
        last = time;
        due = W.officeInstant(day, time);
        if (before != null && due < before) due = W.officeInstant(day, time, true);
        while (before != null && due < before) { day = dayFrom(day, 1); due = W.officeInstant(day, time); }
        before = due;
      }
      const after = legStops[i + 1];
      let leaves = null;
      if (due != null && after?.depart_prev) {
        let on = after.depart_prev_date || day;
        leaves = W.officeInstant(on, after.depart_prev);
        while (leaves < due) { on = dayFrom(on, 1); leaves = W.officeInstant(on, after.depart_prev); }
        if (leaves === due) leaves = null;
      }
      return {
        key: String(s.id ?? `${leg}-${s.position}`),
        type: s.type,
        name: s.type === 'return' ? 'Yard' : (s.name || s.address || '').trim(),
        town: s.type === 'return' ? null : townOf(s.address || s.name),
        point: s.lat != null && s.lng != null ? [Number(s.lat), Number(s.lng)] : null,
        due,
        leaves,
      };
    });
  }

  /* Where a bus is on its leg, from its path, the points [lat, lng, ms]
     oldest first: `reached`, the index of the last stop it has reached or -1,
     `at`, true while it is still within a quarter mile of that stop, and
     `next`, the index of the first stop after it with a map point, or -1
     when there is none left; and `arrived`, by a stop's index, when the bus
     got there: the first point within reach, or where it came to rest for a
     stop reached by standing, unknown for a stop taken as reached because
     it was due before the path begins. A stop reached is left behind once the bus is
     out of its reach, and only then can the next be reached, so a bus waiting
     at a pickup it comes back to at the end has not come back yet. The path
     starts where the bus waited before it left, the yard, and nothing is
     reached until the bus has left there, so a short trip's yard return is
     not reached as the bus pulls out. A bus that has stood SKIP_MS within
     a quarter mile of a later stop has reached it, however early, and
     skipped the stops between; the yard return waits for its time, since a
     bus may stop at the yard before it is done. A path begins at most twelve hours
     back, so a stop due before it begins is taken as reached. A pickup is
     also reached by a bus that has stood still within half a mile of it,
     and left behind once the bus is half a mile off; and it is passed, the
     bus never at it, once a bus that stood still five minutes within a mile
     and a half of it is two and a half miles off. `bus`, samsara-now's
     reading, ends the path where it stands while it is stopped, idle or
     off, standing as long as its engine has idled or been off by `now`,
     so a bus that sends no new points still counts its wait. With no
     `path` at all, as before the board has asked for the bus's, where the
     bus is on its leg is not known, and the answer is null, so a bus just
     drawn is never read as one that has reached nothing. */
  function whereOn(stops, path, bus = null, now = Date.now()) {
    if (!path) return null;
    let reached = -1, inside = false, left = false, reach = NEAR_MILES, rest = null, before = null, waited = -1, waitedAt = null;
    const arrived = [];
    const points = [...(path || [])];
    const standing = bus?.lat != null && bus?.lng != null && (bus.mph === 0 || bus.engine === 'idle' || bus.engine === 'off');
    const still = standing && (bus.engine === 'idle' || bus.engine === 'off') ? now - Date.parse(bus.engine_at) || 0 : 0;
    let last = null;
    if (standing) {
      last = [bus.lat, bus.lng, Math.max(Date.parse(bus.seen) || now, (points.at(-1)?.[2] ?? -Infinity) + 1)];
      points.push(last);
    }
    const begins = points[0]?.[2];
    if (begins != null) stops.forEach((s, i) => { if (s.due != null && s.due < begins) reached = i; });
    for (const p of points) {
      left ||= miles(points[0], p) > NEAR_MILES;
      // Where the bus came to rest, kept while it stays within GPS wander of it.
      if (!rest || miles(rest, p) > STILL_MILES) rest = p;
      // How long the bus has stood here: since it came to rest, across a
      // long quiet with little ground between two points, or as its engine says.
      const crept = before && p[2] - before[2] >= PARKED_MS && miles(before, p) <= CREPT_MILES;
      const stood = Math.max(p[2] - rest[2], crept ? p[2] - before[2] : 0, p === last ? still : 0);
      before = p;
      if (!left) continue;
      if (inside && miles(stops[reached].point, p) > reach) inside = false;
      if (inside) continue;
      if (waited > reached && miles(stops[waited].point, p) > GONE_MILES) { reached = waited; arrived[reached] = waitedAt; continue; }
      for (let j = reached + 1; j < stops.length; j++) {
        const s = stops[j];
        if (!s.point) continue;
        // A yard return with no time is reached from the stop before it, never on a visit with stops still to make.
        if (s.type === 'return' && s.due == null && (j < 2 || reached < j - 1)) continue;
        const d = miles(s.point, p);
        if (s.due != null && p[2] < s.due - EARLY_MS) {
          if (s.type !== 'return' && stood >= SKIP_MS && d <= NEAR_MILES) { reached = j; arrived[j] = rest[2]; inside = true; reach = NEAR_MILES; break; }
          continue;
        }
        if (d <= NEAR_MILES) { reached = j; arrived[j] = p[2]; inside = true; reach = NEAR_MILES; break; }
        if (s.type !== 'pickup') continue;
        if (stood >= PARKED_MS && d <= PARKED_MILES) { reached = j; arrived[j] = rest[2]; inside = true; reach = PARKED_MILES; break; }
        if (stood >= LOADED_MS && d <= AREA_MILES) { if (waited !== j) waitedAt = rest[2]; waited = j; }
      }
    }
    const next = stops.findIndex((s, i) => i > reached && s.point);
    return { reached, at: inside, next, arrived };
  }

  /* A leg's stretch on the road, from its yard-out to its yard-back as
     week.js reads both on the office's clock, padded two hours at each end:
     a bus counts as out on its leg inside the padding while its engine runs,
     and between yard-out and yard-back whatever the engine is doing. */
  const MARGIN = 2 * 3600e3;
  const span = leg => {
    if (!leg?.from || !leg?.to) return null;
    const W = window.SchedulerWeek;
    const from = W.departAt(leg);
    return [from - MARGIN, Math.max(W.backAt(leg), from) + MARGIN];
  };
  const isOut = (bus, [from, to], now = Date.now()) => !!bus && from <= now && now <= to
    && (bus.engine === 'on' || bus.engine === 'idle' || (from + MARGIN <= now && now <= to - MARGIN));

  /* WHETHER A BUS IS SEEN OUT ON ITS LEG, the one rule its bar's green and
     its tile's follow: inside the leg's span, more than a quarter mile from
     the yard, and either its engine running, its yard-out passed, or its
     leaving the yard seen, `departed`, in the span. A bus within the yard's
     quarter mile is not out, whatever the clock says; one Samsara gives no
     point for is out only once its leaving was seen. `yard` is
     `yard-location-v1`'s point [lat, lng]. */
  const awayFrom = (yard, bus) => (yard && bus?.lat != null && bus?.lng != null ? miles(yard, [bus.lat, bus.lng]) > NEAR_MILES : null);
  function seenOut(bus, span, { yard = null, departed = null, now = Date.now() } = {}) {
    if (!bus || !span || now < span[0] || now > span[1]) return false;
    const away = awayFrom(yard, bus);
    if (away === false) return false;
    if (departed != null && departed >= span[0]) return true;
    return away === true && (bus.engine === 'on' || bus.engine === 'idle' || now >= span[0] + MARGIN);
  }
  /* WHETHER A VEHICLE WITH NO TRACKER IS OUT ON ITS LEG, by its plan, which
     is all the office knows of it: from its yard-out to its yard-back, the
     span without its padding, since nothing can show it leaving early. */
  const plannedOut = (span, now = Date.now()) => !!span && span[0] + MARGIN <= now && now <= span[1] - MARGIN;
  // Whole minutes a bus still at the yard is past its yard-out, an instant, once that is more than LATE_MIN, or 0.
  const notOutBy = (yardOut, now = Date.now()) => {
    const min = Math.floor((now - yardOut) / 60e3);
    return min > LATE_MIN ? min : 0;
  };
  /* WHEN A PATH LAST LEFT THE YARD, as samsara-miles stores it: the last
     point within a quarter mile of the yard before one more than LEFT_MILES
     off, so a run out for fuel and back is passed over; null where the path
     never did. */
  const LEFT_MILES = 2;
  function leftAt(path, yard) {
    if (!yard || !path?.length) return null;
    let depart = null, lastIn = null;
    for (const p of path) {
      const d = miles(yard, p);
      if (d <= NEAR_MILES) lastIn = p[2];
      else if (d > LEFT_MILES && lastIn != null) { depart = lastIn; lastIn = null; }
    }
    return depart;
  }

  // An instant as the office's clock reads it, "17:40".
  const OFFICE_CLOCK = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
  const clockOf = ms => OFFICE_CLOCK.format(new Date(ms));

  // How many minutes late to `stop` a bus that gets there at `arrival` is:
  // 0 on time, or for any stop but a pickup.
  const lateBy = (stop, arrival) => {
    if (stop?.type !== 'pickup' || stop.due == null || arrival == null) return 0;
    const min = Math.round((arrival - stop.due) / 60e3);
    return min > LATE_MIN ? min : 0;
  };

  // 0 for a pickup reached on time, the minutes late, or null when either
  // time is missing.
  const ON_TIME_PAY = 20;
  const pickupLate = (due, at) => (due == null || at == null ? null
    : at <= due ? 0 : Math.max(1, Math.round((at - due) / 60e3)));

  /* Each bus's arrival at its next stop, as an instant: `get(busId, stop,
     here)` hands back the last one worked out for that bus and stop, and asks
     again when it is five minutes old, or at once for a stop not asked yet.
     Kept by bus and stop, since a bus out on two legs at once asks for two
     stops on every draw, and an answer that redraws must not set off another
     ask. `drive` is (from, to) => Promise<minutes | null>, from places.js and
     the route times; `onChange` is called when an answer comes. */
  function arrivals(drive, onChange, now = () => Date.now()) {
    const known = new Map();
    return {
      get(busId, stop, here) {
        if (!stop?.point || !here) return null;
        const id = `${busId}\u0000${stop.key}`;
        const had = known.get(id);
        if (!had || (!had.asking && now() - had.asked >= ARRIVAL_EVERY)) {
          const entry = { asked: now(), asking: true, at: had?.at ?? null };
          known.set(id, entry);
          Promise.resolve(drive({ lat: here[0], lng: here[1] }, { lat: stop.point[0], lng: stop.point[1] }))
            .then(min => { if (min != null) entry.at = entry.asked + min * 60e3; })
            .catch(() => {})
            .finally(() => { entry.asking = false; onChange?.(); });
          return entry.at;
        }
        return had.at;
      },
    };
  }

  /* What samsara-now says about every bus, with each bus's path kept between
     answers. `ask(since)` takes { busId: ms } for the buses out on a leg, the
     time each left the yard, and asks for the points after the newest it
     has, twelve hours back at most; a bus whose leg starts at another time
     starts a new path, which
     the board and the map start two hours before the leg leaves the yard,
     while the bus is still there. It
     resolves to the answer with every bus's `path` whole, or throws the
     function's error. A bus out whose path has never come, because
     Samsara would not give it, has none, which whereOn reads as not known;
     once one has come, an answer without it adds nothing, and the next ask
     goes on from the newest point held, so no stretch is missed. A path's
     bus has `path_from`, the instant its path is asked from.
     A bus in `whole`, a list of ids, has its path asked again once from its
     leg's start, four days back at most, and keeps the one it had until that
     comes. */
  function live(client, now = () => Date.now()) {
    const paths = new Map();   // busId -> { from, points }
    return {
      async ask(since = {}, whole = []) {
        const want = {}, widen = new Map();
        for (const [busId, from] of Object.entries(since)) {
          const had = paths.get(busId);
          if (!had || had.from !== from) paths.set(busId, { from, asked: Math.max(from, now() - PATH_BACK), points: [], read: false });
          const held = paths.get(busId), start = Math.max(from, now() - PATH_WHOLE);
          if (whole.includes(busId) && !held.whole && held.read && start < held.asked) {
            widen.set(busId, start);
            want[busId] = new Date(start).toISOString();
            continue;
          }
          const last = held.points.at(-1);
          want[busId] = new Date(last ? last[2] + 1 : paths.get(busId).asked).toISOString();
        }
        for (const busId of [...paths.keys()]) if (!(busId in since)) paths.delete(busId);
        const r = await client.functions.invoke('samsara-now', { body: Object.keys(want).length ? { paths: want } : {} });
        if (r.error) throw r.error;
        for (const bus of r.data?.buses ?? []) {
          const held = paths.get(bus.bus_id);
          if (!held) continue;
          if (Array.isArray(bus.path)) {
            held.read = true;
            if (widen.has(bus.bus_id)) Object.assign(held, { asked: widen.get(bus.bus_id), whole: true, points: [] });
          }
          held.points.push(...(bus.path ?? []).filter(p => !held.points.length || p[2] > held.points.at(-1)[2]));
          bus.path = held.read ? held.points : undefined;
          bus.path_from = held.asked;
        }
        return r.data;
      },
    };
  }

  /* Where a bus is on its leg's stops, as the board's bar and the Live map
     both read it: `whereOn`'s answer, the stop it is at or goes to next, and,
     on the way, when it gets there by `eta`, an `arrivals`, and how late. */
  function nextOn(stops, bus, eta) {
    const where = whereOn(stops, bus.path, bus);
    if (!where) return null;
    if (where.at) return { stops, where, stop: stops[where.reached], at: true };
    if (where.next < 0) return { stops, where, stop: null };
    const stop = stops[where.next];
    const arrival = eta.get(bus.bus_id, stop, bus.lat != null ? [bus.lat, bus.lng] : null);
    return { stops, where, stop, at: false, arrival, late: lateBy(stop, arrival) };
  }

  /* WHETHER A BUS IS HOME FROM ITS LEG, the one rule the bar, the tiles, the
     Live map and close-out.js follow: null while it is not, else `{ at, left }`,
     when it came into the yard and when it left, each null where not known.

     The return stored on `assign`, its row, is the answer until the bus goes
     more than LEFT_MILES off again; one a person marked, with `yard_return_by`,
     is given with `by` and stands but while the bus is that far off. Else the bus has left on this leg, by the
     departure stored, by its path or by a stop it reached, has come back
     within the yard's quarter mile since, and one of these holds: it has made
     the last stop before the yard; nobody is logged into it, and its post-trip
     inspection was filed or one of its crew went off duty since it came in;
     it has been in for HOME_MS; or it has gone out on its next trip. So a
     visit to the yard on the way is not a return, and a run for fuel after
     one does not undo it. `nextFrom` is when the bus's next leg may begin:
     leaving from then on is that leg's. `drivers` is samsara-now's list.
     A bus whose whole path is in the yard left before the path begins, by
     its stored departure, and when it came in is not known.

     `stayOf` is the same with `home`, whether the rule holds, for a bus in the
     yard since `at` that it does not call home yet. */
  const HOME_MS = 60 * 60e3;
  function stayOf({ stops = [], bus = null, span = null, yard = null, assign = null, drivers = [], nextFrom = Infinity, now = Date.now() }) {
    const time = v => (v && Number.isFinite(Date.parse(v)) ? Date.parse(v) : null);
    const stored = time(assign?.actual_yard_return_at), out = time(assign?.actual_yard_depart_at);
    const path = [...(bus?.path ?? [])];
    if (bus?.lat != null && bus?.lng != null) path.push([bus.lat, bus.lng, Math.max(time(bus.seen) ?? now, (path.at(-1)?.[2] ?? -Infinity) + 1)]);
    const points = yard ? path.map(p => ({ t: p[2], d: miles(yard, p) })) : [];
    // The stay in the yard the points from `from` end in, `came` where it is already in.
    const stay = (from, came = null) => {
      let far = false;
      for (const { t, d } of points) {
        if (t < from) continue;
        if (d <= NEAR_MILES) came ??= t;
        else if (d > LEFT_MILES) {
          if (came != null && t >= nextFrom) return { came, far, gone: true };
          came = null; far = true;
        }
      }
      return { came, far, gone: false };
    };
    if (stored != null && assign.yard_return_by) {
      const last = points.at(-1);
      if (!last || last.t < stored || last.t >= nextFrom || last.d <= LEFT_MILES) return { at: stored, left: out, home: true, by: assign.yard_return_by };
    } else if (stored != null && stay(stored, stored).came === stored) return { at: stored, left: out, home: true };
    if (!bus?.path || !yard || !span || now < span[0] + MARGIN) return null;

    let left = out != null && out >= span[0] ? out : null;
    for (let i = 0, lastIn = null; left == null && i < points.length; i++) {
      const { t, d } = points[i];
      if (t < span[0]) continue;
      if (t >= nextFrom) break;
      if (d <= NEAR_MILES) lastIn = t;
      else if (d > LEFT_MILES && lastIn != null) left = lastIn;
    }
    const where = whereOn(stops, bus.path, bus, now);
    // When it got to the last stop away from the yard it is known to have reached.
    const reachedAt = stops.reduce((last, s, i) => (s.type !== 'return' && s.point && miles(yard, s.point) > NEAR_MILES
      && where.arrived[i] != null ? Math.max(last ?? 0, where.arrived[i]) : last), null);
    const begins = bus.path_from ?? path[0]?.[2] ?? now;
    const from = Math.max(left ?? -Infinity, reachedAt ?? -Infinity, where.reached >= 0 ? begins : -Infinity);
    if (from === -Infinity) return null;
    const { came, far, gone } = stay(from);
    const seen = far || reachedAt != null;
    if (came == null || (!seen && !(left != null && left < begins))) return null;

    const since = seen ? came : begins;
    const last = stops.length - 1, before = stops[last]?.type === 'return' ? last - 1 : last;
    const made = last >= 0 && (where.reached === last || (before >= 1 && where.reached >= before));
    const crew = new Set((assign?.trip_drivers ?? []).map(d => String(d.driver_id)));
    const finished = !bus.drivers?.length && ((bus.inspections ?? []).some(i => i.kind === 'post' && time(i.at) >= since)
      || drivers.some(d => crew.has(String(d.driver_id)) && ['off', 'sleeper'].includes(d.duty) && time(d.rest_since) >= since));
    return { at: seen ? came : null, left, home: made || gone || finished || now - since >= HOME_MS };
  }
  function homeOf(what) {
    const { home, ...back } = stayOf(what) ?? {};
    return home ? back : null;
  }

  /* WHETHER THE OFFICE IS ASKED IF A BUS IS BACK: on a leg with no planned
     return, `back`, where `homeOf` has not said so, for a bus in the yard since
     it left on this leg, or one Samsara has not heard from on the leg's last
     day, `to`, from noon and two hours past its yard-out. */
  function asksBack({ back = null, to = null, ...what }) {
    const { bus = null, span = null, yard = null, now = Date.now() } = what;
    if (back || !to || !span || now < span[0] + MARGIN || now > span[1]) return false;
    const stay = stayOf(what);
    if (stay) return !stay.home && awayFrom(yard, bus) === false;
    const at = time => window.SchedulerWeek.officeInstant(to, time);
    const heard = bus?.lat != null && Date.parse(bus.seen ?? '') >= at('00:00');
    return !heard && now >= Math.max(at('12:00'), span[0] + 2 * MARGIN);
  }

  /* Whether a bus's path is to be asked whole, `live`'s `whole`: it is in the
     yard, its path begins after its leg did, and when it came back is neither
     stored nor seen, `home` being its `homeOf`. */
  const wantsWhole = ({ bus, span, yard, home }) => !!bus?.path && !!span && bus.path_from > span[0]
    && home?.at == null && awayFrom(yard, bus) === false;

  window.SchedulerRoad = { NEAR_MILES, PARKED_MILES, LATE_MIN, LOW_LEFT, MARGIN, miles, span, isOut, seenOut, plannedOut, notOutBy, leftAt, awayFrom, townOf, stopsOf, whereOn, nextOn, homeOf, stayOf, asksBack, wantsWhole, clockOf, lateBy, ON_TIME_PAY, pickupLate, arrivals, live };
})();
