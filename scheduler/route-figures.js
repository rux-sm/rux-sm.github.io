/* ==========================================================================
   Rux Scheduler — ROUTE FIGURES, a leg's miles, drive and hours of service
   --------------------------------------------------------------------------
   Loaded by the board and by the forms page and owned by neither: the Route
   tab's Summary and the Detailed itinerary print the same figures, and two
   sums of the same leg are two answers waiting to disagree. Nothing here
   reads the page or the database; each function takes a leg's model.

   A LEG'S MODEL is what the Route tab edits, in one shape whichever side
   built it: the Route tab from its fields as they stand, `fromStops` from a
   leg's saved `trip_stops`.

     from, to   the leg's first and last day, ISO
     pre, post  the office's pre-trip and post-trip minutes (`route-times-v1`)
     late       the office's late-return hour as minutes after midnight
                (`late-return-v1`), 4:00 AM where the model leaves it out
     times      { depart, spot, leave, endtrip, back }: the yard departure,
                the spot, the group's departure, the trip's end and the yard
                return, "HH:MM" or empty
     out, home  [minutes, miles] of the drive from the yard and back to it
     drop       [minutes, miles] of the drive on to where the group is let
                off, and `dropCounts` whether that drive is part of the leg
     list       the stops between, in order: { arrive, leave, date,
                leaveDate, dwell, drive, miles, reliefs }; a stop's `drive`
                and `miles` are the leg into it, and `reliefs` its marks,
                { relief, swap, vehicle }, where a relief gets off or on
     pickupReliefs, dropReliefs
                the same marks on the pickup and on the drop-off
     vehicles   the ids of the route's vehicles our drivers take, which a
                mark's `vehicle` names one of where there are several
     located    (stop) -> whether the stop has a point on the map; a stop
                with none is passed over, its drive measured past it
   ========================================================================== */
(() => {
  'use strict';

  const DAY = 864e5;
  const parseISO = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayAfter = (d, n) => {
    if (!d) return null;
    const at = parseISO(d);
    return iso(new Date(at.getFullYear(), at.getMonth(), at.getDate() + n));
  };
  const daysFrom = (a, b) => Math.round((parseISO(b) - parseISO(a)) / DAY);

  // Minutes after midnight, from "HH:MM" or "HH:MM:SS".
  const toMin = t => {
    const m = /^(\d{1,2}):(\d{2})/.exec(String(t ?? ''));
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };

  // "4 h 03", "4 h" or "31 min": the Route tab's way of writing a length of time.
  const hm = n => {
    const h = Math.floor(n / 60), m = Math.round(n % 60);
    if (!h) return `${m} min`;
    return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
  };

  /* The day a stop is left: the day picked for it when that is after the day
     it is reached, a stay of nights; otherwise the day it is reached, or the
     next when it is left at an earlier time than it was reached, one night
     spent there. A saved day no later than the arrival is read the same way,
     which puts right a morning saved under the night before. */
  const leaveDayOf = (st, from) => {
    const d = st.date ?? from;
    if (d && st.leaveDate && st.leaveDate > d) return st.leaveDate;
    return d && st.arrive && st.leave && toMin(st.leave) < toMin(st.arrive) ? dayAfter(d, 1) : d;
  };

  const manyDays = m => !!(m.from && m.to && m.to > m.from);
  const isLocated = (m, st) => (m.located ? m.located(st) : !!st.located);
  const dayOf = (m, st) => st.date || m.from;

  /* The midnights a longer leg's end and yard return come after its last
     day, by past-midnight.js's rule: that day's times read in the order they
     happen, from the first stop reached or left on it, then the trip's end
     and the yard return, each earlier on the clock than the one before it
     past midnight. A group let off at 1:31 AM after leaving its last stop at
     9:00 PM that day is let off the next morning; one let off at 2:00 AM with
     nothing else on the day is let off that morning. */
  function endDays(m) {
    const run = m.list.flatMap(st => [
      ...(dayOf(m, st) === m.to ? [st.arrive] : []),
      ...(st.leave && leaveDayOf(st, m.from) === m.to ? [st.leave] : [])]);
    // With no stop on the last day, the day starts with the group's departure on it.
    if (!run.some(t => toMin(t) != null) && m.to === m.from) run.push(m.times.leave);
    const days = window.SchedulerPastMidnight.daysPast([...run, m.times.endtrip, m.times.back]);
    return { end: days.at(-2), back: days.at(-1) };
  }

  /* The last day a longer leg's figures count. A bus back at the yard on its
     last day's morning before the late-return hour came back the night
     before: the drive home is the day before's, which is then the last with
     a row. One back on a later day than the last, past midnight, keeps the
     last day's row. A one-day leg is its own day. */
  function countsTo(m) {
    if (!manyDays(m)) return m.to ?? m.from;
    const back = toMin(m.times.back);
    if (back == null || back >= (m.late ?? 240) || endDays(m).back > 0) return m.to;
    return dayAfter(m.to, -1);
  }

  // A longer leg's yard return: its last day, or as many days after as its times on that day pass midnight.
  function backDayOf(m) {
    return dayAfter(m.to, toMin(m.times.back) == null ? 0 : endDays(m).back);
  }

  // A wait runs from the arrival to the leave on the day each falls, which
  // may be the next day or, for a stay of nights, a later one.
  function waitOf(m, st) {
    const got = toMin(st.arrive), left = toMin(st.leave);
    if (got == null || left == null) return null;
    const d = st.date ?? m.from;
    if (!d) return left > got ? left - got : left < got ? left + 1440 - got : null;
    const span = daysFrom(d, leaveDayOf(st, m.from)) * 1440 + left - got;
    return span > 0 ? span : null;
  }

  // A leg's time and date as minutes from the leg's first day.
  function minutesAt(m, time, date) {
    const t = toMin(time);
    if (t == null) return null;
    return (date && m.from ? daysFrom(m.from, date) : 0) * 1440 + t;
  }

  /* The minutes the times leave for a drive: from leaving the place before
     to reaching the next, less any wait at a stop passed over on the way. On
     a one-day leg a time earlier than the one it follows is past midnight;
     on a longer leg every time has its day, so an arrival before the
     departure is left negative. Null when either end has no time. */
  function timeBetween(m, start, end, passed) {
    if (start == null || end == null) return null;
    let span = end - start;
    if (span < 0 && !manyDays(m)) span += 1440;
    return span - passed.reduce((n, st) => n + (waitOf(m, st) ?? 0), 0);
  }

  // Where the leg into the i-th stop starts: the last place on the map before it.
  function legInto(m, i) {
    let k = i - 1;
    const passed = [];
    while (k >= 0 && !isLocated(m, m.list[k])) passed.push(m.list[k--]);
    const start = k >= 0
      ? minutesAt(m, m.list[k].leave, leaveDayOf(m.list[k], m.from))
      : minutesAt(m, m.times.leave, m.from);
    return { first: k < 0, start, passed };
  }

  // The minutes the times leave for the drive into a stop, or null.
  function roomInto(m, st) {
    const into = legInto(m, m.list.indexOf(st));
    return timeBetween(m, into.start, minutesAt(m, st.arrive, st.date), into.passed);
  }

  // The same for the drive on to where the group is let off.
  function dropRoom(m) {
    const into = legInto(m, m.list.length);
    const end = minutesAt(m, m.times.endtrip, m.to);
    return timeBetween(m, into.start, end == null || !manyDays(m) ? end : end + 1440 * endDays(m).end, into.passed);
  }

  /* The days past the leg's first each undated time falls, the rule the
     bar's +1 keeps. On a one-day leg every time: the times in the order they
     happen, the yard out to the yard back, and one earlier on the clock than
     the one before it past midnight. The group's departure is on the leg's
     day, so a yard departure the night before counts back from it. Keyed
     'depart', 'spot', 'leave', 'endtrip' and 'return', and `${i}:arrive` and
     `${i}:leave` for the i-th stop. On a longer leg, whose stops carry their
     dates, only 'endtrip' and 'return', on the last day or as `endDays`
     moves them past it. */
  function midnights(m) {
    const at = new Map();
    const t = m.times;
    if (manyDays(m)) {
      const past = endDays(m), last = daysFrom(m.from, m.to);
      if (toMin(t.endtrip) != null) at.set('endtrip', last + past.end);
      if (toMin(t.back) != null) at.set('return', last + past.back);
      return at;
    }
    const run = [['depart', t.depart], ['spot', t.spot], ['leave', t.leave],
      ...m.list.flatMap((st, i) => [[`${i}:arrive`, st.arrive], [`${i}:leave`, st.leave]]),
      ['endtrip', t.endtrip], ['return', t.back]];
    const days = window.SchedulerPastMidnight.daysPast(run.map(([, time]) => time));
    run.forEach(([key, time], i) => { if (toMin(time) != null) at.set(key, days[i]); });
    const start = at.get('leave') ?? 0;
    for (const [key, n] of at) at.set(key, n - start);
    return at;
  }

  /* On duty needs its clock times: every stop's arrival, a leave time on a
     wait off the clock that is not the day's last, and the day's start and
     end. Missing any, it says so rather than giving a figure that is short;
     miles and driving come from the places alone and always show. */
  /* Which of a stop's times a day's stops, in order, still lack, as
     'arrive' and 'leave', for the stop's tile to say. */
  const timesMissing = stops => new Map(stops.map((st, i) => [st, [
    st.arrive ? null : 'arrive',
    i < stops.length - 1 && st.dwell && st.dwell !== 'on' && !st.leave ? 'leave' : null,
  ].filter(Boolean)]));
  const timesComplete = stops => [...timesMissing(stops).values()].every(gaps => !gaps.length);

  // A wait counted off the clock: off duty or in the sleeper berth.
  const restOf = (m, stops) => stops.reduce((n, st) => n + (st.dwell && st.dwell !== 'on' ? waitOf(m, st) ?? 0 : 0), 0);

  /* A row's cells: miles, drive, on duty as the clock runs and on duty less
     the waits off duty or in the sleeper berth, a dash for none. The row
     keeps its raw figures, which the Total adds up. A leg with no drive
     leaves Drive blank rather than a sum that reads short. */
  function figures(legs, span, rest, needsTimes = false) {
    const known = legs.filter(([n]) => n != null);
    const short = legs.length - known.length;
    const miles = legs.reduce((t, [, mi]) => t + (Number(mi) || 0), 0);
    const status = needsTimes === 'check' ? 'Check times' : needsTimes ? 'Needs times' : null;
    const cells = [
      // The column is headed Miles, so the figure goes bare.
      miles ? String(Math.round(miles)) : '—',
      // A leg not measured says so on its own line, so the cell stays short.
      !legs.length || short ? '—' : hm(known.reduce((n, [d]) => n + d, 0)),
      status ?? (span == null ? '—' : hm(span)),
      status || span == null ? '—' : hm(span - rest),
    ];
    const drive = legs.length && !short ? known.reduce((n, [d]) => n + d, 0) : null;
    return Object.assign(cells, { span: status ? null : span, rest, status, miles, drive });
  }

  /* WHO DRIVES EACH DRIVE of one vehicle: `(pos) -> relief number`, or null
     for the seated driver. A drive is numbered by the place it goes into, as
     the list is: the yard's drive out -1, a stop its index, the drive on to
     the drop-off the list's length and the drive home one past it, so a
     mark on the pickup is at -1 and one on the drop-off at the list's length.
     A relief who gets off at a place drives every drive up to it, and one
     who gets on drives every drive after it. On a route of more than one
     vehicle a mark counts on the vehicle it names alone. */
  // One vehicle's relief marks, each `{ relief, swap, at }` with `at` its place numbered as below.
  function marksOf(m, vehicle) {
    const alone = (m.vehicles?.length ?? 0) < 2;
    return [[-1, m.pickupReliefs], ...m.list.map((st, i) => [i, st.reliefs]), [m.list.length, m.dropReliefs]]
      .flatMap(([at, here]) => (here ?? []).map(mark => ({ ...mark, at })))
      .filter(mark => alone || String(mark.vehicle) === String(vehicle));
  }
  function driverOfDrive(m, vehicle = m.vehicles?.[0]) {
    const marks = marksOf(m, vehicle);
    return pos => marks.filter(k => (k.swap === 'off' ? pos <= k.at : pos > k.at))
      .map(k => k.relief).sort((a, b) => a - b)[0] ?? null;
  }

  /* THE DRIVES SHARED OUT BETWEEN THE PEOPLE WHO DRIVE THEM, for each of the
     route's vehicles a relief drives any of: `{ vehicle, crew }`, the crew
     the seated driver first, `relief` null, then each relief by number,
     each `{ relief, miles, drive }`, drive null where one of their drives
     is not measured. `legs` are [minutes, miles, place] as `driverOfDrive`
     numbers the place. A vehicle no relief drives on them is left out, its
     figures being its driver's. `duty`, where a day gives it, adds each
     person's `span` and `rest`, as it works them out from the vehicle's
     marks. */
  function crewsOf(m, legs, duty = null) {
    return (m.vehicles?.length ? m.vehicles : [undefined]).map(vehicle => {
      const who = driverOfDrive(m, vehicle);
      const by = new Map();
      for (const [min, mi, pos] of legs) {
        const k = who(pos);
        const c = by.get(k) ?? { relief: k, miles: 0, drive: 0 };
        c.miles += Number(mi) || 0;
        c.drive = min == null || c.drive == null ? null : c.drive + min;
        by.set(k, c);
      }
      const crew = [...by.values()].sort((a, b) => (a.relief ?? 0) - (b.relief ?? 0));
      if (duty) {
        const marks = marksOf(m, vehicle);
        for (const c of crew) Object.assign(c, duty(marks, c.relief));
      }
      return { vehicle, crew };
    }).filter(({ crew }) => crew.some(c => c.relief != null));
  }

  /* EACH PERSON'S TIME ON DUTY IN A DAY, from the bus's: the windows of the
     day's run they are on the bus for, `[from, to]` in its minutes. The
     driver starts where a relief who brought the bus from the yard gets off,
     and stops where one who takes it home gets on; a relief is on from the
     day's start, the yard's pre-trip on the first day, to where they get off,
     and from where they get on to its end, the post-trip on the last. A swap
     on an earlier or later day leaves the whole day to one side of it. A
     relief's own way to and from the swap is not the bus's, and not counted.
     `swapAt(at)` is the swap's minute in the run on this day, or undefined
     when its place is on another day, `dayOf(at)` that day. */
  function dutyWindows(marks, relief, run, d, swapAt, placeDay) {
    const from = run[0], to = run.at(-1);
    const own = [];
    let start = from, end = to, gone = false;
    for (const k of marks) {
      const day = placeDay(k.at);
      const at = day === d ? swapAt(k.at) : undefined;
      if (day === d && at == null) return null;
      if (relief == null) {
        if (k.swap === 'off') { if (day > d) gone = true; else if (day === d) start = Math.max(start, at); }
        else if (day < d) gone = true; else if (day === d) end = Math.min(end, at);
      } else if (k.relief === relief) {
        if (k.swap === 'off') { if (day > d) own.push([from, to]); else if (day === d) own.push([from, at]); }
        else if (day < d) own.push([from, to]); else if (day === d) own.push([at, to]);
      }
    }
    return relief == null ? (gone || end <= start ? [] : [[start, end]]) : own.filter(([a, b]) => b > a);
  }

  /* One day's figures: the legs that end that day, the yard's leg out on the
     first and the legs home on the last, and on duty from the day's first
     time to its last, less its waits marked off duty or sleeper. A later day
     starts when the bus leaves for its first stop. `last` is the last day
     with a row, and a time on a day after it is that row's. */
  function dayFigures(m, d, first, last) {
    const t = m.times;
    const rowOf = day => (day && day > last ? last : day);
    const reached = st => rowOf(dayOf(m, st)), left = st => rowOf(leaveDayOf(st, m.from));
    const mine = m.list.filter(st => reached(st) === d);
    const legs = [...(d === first ? [[...m.out, -1]] : []),
      ...mine.filter(st => isLocated(m, st)).map(st => [st.drive, st.miles, m.list.indexOf(st)]),
      ...(d === last ? [...(m.dropCounts ? [[...m.drop, m.list.length]] : []), [...m.home, m.list.length + 1]] : [])];
    /* Each time keeps the place it is reached at, numbered as
       `driverOfDrive` numbers it, where a relief may swap: the pickup's spot,
       a stop's arrival, and the trip's end for the drop-off. */
    const times = [], places = [];
    const put = (time, less = 0, place = null) => {
      const n = toMin(time);
      if (n != null) { times.push(n - less); places.push(place); }
    };
    /* A day starts with the yard on the first day, or with the bus leaving
       where it spent the night, or else the drive to its first stop. A stop
       left the next day ends its own day when it is reached. */
    const leftToday = m.list.filter(st => reached(st) !== d && st.leave && left(st) === d);
    if (d === first) { put(t.depart, m.pre); put(t.spot, 0, -1); put(t.leave); }
    else if (leftToday.length) put(leftToday.at(-1).leave);
    else {
      const timed = mine.find(st => st.arrive);
      if (timed) put(timed.arrive, timed.drive ?? 0);
      else if (d === last) put(t.endtrip, m.drop[0] ?? 0);
    }
    for (const st of mine) { put(st.arrive, 0, m.list.indexOf(st)); if (left(st) === d) put(st.leave); }
    if (d === last) { put(t.endtrip, 0, m.list.length); put(t.back, -m.post); }
    // A time earlier than the one before it is past midnight.
    const run = window.SchedulerPastMidnight.daysPast(times).map((days, i) => times[i] + 1440 * days);
    // A night's wait belongs to neither day, which each end or start at it.
    const rest = restOf(m, mine.filter(st => left(st) === d));
    const span = run.length > 1 ? run.at(-1) - run[0] : null;
    const needs = !timesComplete(mine) || (d === first && !t.leave) || (d === last && !t.endtrip);
    // A day with a stop reached before the bus left the last one has no
    // on-duty figure to give until its times are put right.
    const wrong = mine.some(st => isLocated(m, st) && (roomInto(m, st) ?? 0) < 0);
    const cells = figures(legs, span, rest, wrong ? 'check' : needs && (mine.length > 0 || d === first || d === last));
    /* Each person's on duty is their windows of the day's run, and their
       rest the waits off the clock inside those windows. */
    const placeDay = at => (at < 0 ? first : at >= m.list.length ? last : reached(m.list[at]));
    const swapAt = at => { const i = places.indexOf(at); return i < 0 ? null : run[i]; };
    const waits = mine.filter(st => left(st) === d && st.dwell && st.dwell !== 'on').map(st => {
      const i = places.indexOf(m.list.indexOf(st));
      return i < 0 ? null : [run[i], run[i] + (waitOf(m, st) ?? 0)];
    }).filter(Boolean);
    const overlap = (a, b) => Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));
    const duty = (marks, relief) => {
      const windows = cells.span == null ? null : dutyWindows(marks, relief, run, d, swapAt, placeDay);
      if (!windows) return { span: null, rest: 0 };
      return { span: windows.reduce((n, [a, b]) => n + b - a, 0),
        rest: windows.reduce((n, w) => n + waits.reduce((r, x) => r + overlap(w, x), 0), 0) };
    };
    return Object.assign(cells, { crews: crewsOf(m, legs, duty) });
  }

  /* THE SECOND-DRIVER TEST'S STRETCHES. A driver's day is the time between
     real rests, not a calendar day, as the passenger-carrier hours rule
     counts it. A wait of 8 hours off duty or in the sleeper berth is a rest
     and parts two stretches; a wait on duty is never one, however long. Two
     sleeper waits of at least 2 hours each, together 8 or more, are a rest
     too, split: the work before and after each of them is tested together,
     as the rule asks. A run through the night with no rest is one stretch
     over two dates, and a wait whose times are not in parts them where the
     bus leaves it on a later day than it reached it. A night between two
     stops, the bus leaving one and reaching the next on a later day with 8
     hours or more to spare past the drive, is a rest too, since an overnight
     trip always has its hotel night.

     One vehicle's stretches, since a relief takes drives of their own bus
     off its driver. Each entry is a span of work the rule tests, { drive,
     span, rest, reliefs }: the seated driver's drive, their on duty from its
     first time to its last, the pre-trip and post-trip on the leg's ends, or
     null where its times cannot say, their waits off duty or in the sleeper
     berth that are not a rest, and each relief's own drive by their number,
     as `driverOfDrive` hands the drives out. The seated driver's on duty
     starts where a relief who brought the bus from the yard gets off and
     ends where one who takes it home gets on, as the Worksheet counts it, so
     a stretch before or after it is no work of theirs. */
  const REST = 480;
  const SPLIT = 120;
  const addReliefs = (a, b) => {
    const sum = { ...a };
    for (const [n, min] of Object.entries(b)) sum[n] = (sum[n] ?? 0) + min;
    return sum;
  };
  function stretches(m, vehicle = m.vehicles?.[0]) {
    const t = m.times;
    const many = manyDays(m);
    const driverOf = driverOfDrive(m, vehicle);
    /* The seated driver's window, in the minutes `put` gives: from the
       latest swap where a relief gets off to the earliest where one gets
       on, at the place's arrival. A marked place with no time leaves it
       unknown, and the on duty with it. */
    const marks = marksOf(m, vehicle);
    let from = -Infinity, to = Infinity, unknown = false;
    const swapAt = (place, at) => {
      for (const k of marks.filter(x => x.at === place)) {
        if (at == null) unknown = true;
        else if (k.swap === 'off') from = Math.max(from, at);
        else to = Math.min(to, at);
      }
    };
    // Each stretch is pieces of work between sleeper waits of a split's
    // length; a wait off the clock keeps where it falls, [start, end].
    const list = [];
    let stretch = null, cur = null, prev = null;
    const piece = () => { cur = { drive: 0, reliefs: {}, waits: [], first: null, last: null, complete: true, stops: [] }; stretch.pieces.push(cur); };
    const open = () => { stretch = { pieces: [], waits: [] }; list.push(stretch); piece(); };
    // A time as minutes from the leg's first day, rolled past midnight when it
    // reads earlier than the time before it.
    const put = (time, date, shift = 0) => {
      const n = toMin(time);
      if (n == null) return null;
      const at = window.SchedulerPastMidnight.forward([prev, (many && date && m.from ? daysFrom(m.from, date) * 1440 : 0) + n])[1];
      prev = at;
      if (cur.first == null) cur.first = at + Math.min(shift, 0);
      cur.last = at + Math.max(shift, 0);
      return at;
    };
    const add = (n, pos) => {
      if (n == null) return;
      const who = driverOf(pos);
      if (who == null) cur.drive += n;
      else cur.reliefs[who] = (cur.reliefs[who] ?? 0) + n;
    };
    // Whether the bus reaches a time on a later day than the last, with a night's rest to spare past its drive.
    const nightBefore = (time, date, drive) => {
      const n = toMin(time);
      if (!many || prev == null || n == null || !date || !m.from) return false;
      const day = daysFrom(m.from, date);
      return day > Math.floor(prev / 1440) && day * 1440 + n - (drive ?? 0) - prev >= REST;
    };
    open();
    add(m.out[0], -1);
    put(t.depart, m.from, -m.pre); swapAt(-1, put(t.spot, m.from)); put(t.leave, m.from);
    if (!t.leave) cur.complete = false;
    m.list.forEach((st, i) => {
      if (nightBefore(st.arrive, dayOf(m, st), isLocated(m, st) ? st.drive : null)) open();
      if (isLocated(m, st)) add(st.drive, i);
      const reached = put(st.arrive, dayOf(m, st));
      swapAt(i, reached);
      cur.stops.push(st);
      if (isLocated(m, st) && (roomInto(m, st) ?? 0) < 0) cur.complete = false;
      const wait = waitOf(m, st);
      const resting = !!st.dwell && st.dwell !== 'on';
      const next = m.list[i + 1] ? dayOf(m, m.list[i + 1]) : m.to;
      if (wait == null && ((leaveDayOf(st, m.from) ?? '') > dayOf(m, st) || (next ?? '') > (dayOf(m, st) ?? ''))) { open(); prev = null; }
      else if (wait != null && resting && wait >= REST) open();
      else if (wait != null && st.dwell === 'sleeper' && wait >= SPLIT) { stretch.waits.push([reached, reached + wait]); piece(); }
      else if (resting && wait != null) cur.waits.push([reached, reached + wait]);
      put(st.leave, leaveDayOf(st, m.from));
    });
    if (nightBefore(t.endtrip, m.to, m.dropCounts ? m.drop[0] : null)) open();
    if (m.dropCounts) add(m.drop[0], m.list.length);
    add(m.home[0], m.list.length + 1);
    swapAt(m.list.length, put(t.endtrip, m.to)); put(t.back, m.to, m.post);
    if (!t.endtrip) cur.complete = false;

    // A span's minutes inside the seated driver's window.
    const inside = ([a, b]) => Math.max(0, Math.min(b, to) - Math.max(a, from));
    const spanOf = c => (!unknown && c.complete && timesComplete(c.stops) && c.first != null && c.last != null && c.last > c.first
      ? inside([c.first, c.last]) : null);
    return list.flatMap(({ pieces, waits: split }) => {
      const work = pieces.map(c => ({ drive: c.drive, reliefs: c.reliefs, rest: c.waits.reduce((n, w) => n + inside(w), 0), span: spanOf(c) }));
      // A sleeper wait is the whole of its length to the rule's pairing, and its part in the window to the driver's on duty.
      const waits = split.map(([a, b]) => b - a);
      const theirs = split.map(inside);
      /* A sleeper wait is half of a split rest when it and the wait before or
         after it come to 8 hours; any other is a wait off the clock inside
         the work around it, which joins that work. */
      const paired = i => (i > 0 && waits[i - 1] + waits[i] >= REST) || (i < waits.length - 1 && waits[i] + waits[i + 1] >= REST);
      const groups = [work[0]];
      theirs.forEach((w, i) => {
        const g = groups.at(-1), next = work[i + 1];
        if (paired(i)) { groups.push(next); return; }
        groups[groups.length - 1] = { drive: g.drive + next.drive, reliefs: addReliefs(g.reliefs, next.reliefs), rest: g.rest + w + next.rest,
          span: g.span != null && next.span != null ? g.span + w + next.span : null };
      });
      // Around each half of a split rest, the work before it and after it are one test.
      if (groups.length === 1) return groups;
      return groups.slice(1).map((g, k) => ({ drive: groups[k].drive + g.drive, reliefs: addReliefs(groups[k].reliefs, g.reliefs), rest: groups[k].rest + g.rest,
        span: groups[k].span != null && g.span != null ? groups[k].span + g.span : null }));
    });
  }

  /* The first of a vehicle's stretches past the second-driver rule, or null:
     over 10 hours driving for the seated driver or for one relief, whose
     number is then `relief` and whose drive `drive`, or over 15 on duty less
     rest. */
  function overIn(run) {
    for (const c of run) {
      if (c.drive > 600) return c;
      const long = Object.entries(c.reliefs).find(([, min]) => min > 600);
      if (long) return { ...c, drive: long[1], relief: Number(long[0]) };
      if (c.span != null && c.span - c.rest > 900) return c;
    }
    return null;
  }

  /* What a wait counts as before anyone says: off duty for a night of 8
     hours or more, as a night at a hotel is, a rest that parts two
     stretches; on duty for any other. */
  const nightDwell = (m, st) => {
    const wait = waitOf(m, st);
    return wait != null && wait >= REST && (leaveDayOf(st, m.from) ?? '') > (st.date ?? m.from ?? '') ? 'off' : 'on';
  };

  /* What a drafted stop's wait counts as before anyone says: a night as
     `nightDwell` reads it, and a long wait, 2 hours or more, off duty on a
     day of under 10 hours driving, since the driver goes off duty for it. A
     day of more driving keeps it on duty, for the second-driver notice to
     offer as rest in the sleeper, and so does a day not yet measured or a
     night too short to be a rest. `fig` is the leg's figures, where they are
     already worked out. */
  const LONG_WAIT = 120;
  const draftedDwell = (m, st, fig = legFigures(m)) => {
    if (nightDwell(m, st) === 'off') return 'off';
    const wait = waitOf(m, st);
    const day = dayOf(m, st);
    if (wait == null || wait < LONG_WAIT || (manyDays(m) && leaveDayOf(st, m.from) !== day)) return 'on';
    const drive = (fig.days ? fig.each[fig.dates.indexOf(day)] : fig.total)?.drive;
    return drive != null && drive < 600 ? 'off' : 'on';
  };

  /* THE LEG'S FIGURES. Miles and drive are every leg's: the yard's two and
     each stop's. On duty is the span from pre-trip to post-trip, and less
     rest is that less the waits the driver is off the clock for, the
     passenger rule's own sum. A leg of more than one day has a row a day,
     `each`, up to the last day `countsTo` gives, and its Total's on duty is
     theirs added up once every day has its times; one that counts a single
     day is that day's row alone.

     Returns { days, dates, each, total, backOn, dayMiles, legMiles, legDays,
     over, status, unmeasured }: `days` whether it has a row a day, `backOn`
     the day the bus is back when it is not the leg's first, `over` the first
     stretch past the second-driver rule (over 10 hours driving, or over 15
     on duty less rest), `stretches` how many the leg has, `status` Needs
     times or Check times when the times cannot give on duty. Each row and
     the total carry `crews`, their miles and drive shared out between the
     driver and the reliefs, as `crewsOf` gives them. */
  function legFigures(m) {
    const t = m.times;
    const legs = [[...m.out, -1], ...m.list.filter(st => isLocated(m, st)).map(st => [st.drive, st.miles, m.list.indexOf(st)]),
      ...(m.dropCounts ? [[...m.drop, m.list.length]] : []), [...m.home, m.list.length + 1]];
    /* Yard to yard, each end on the day `midnights` puts it, so a leg out
       past midnight and back after the hour it left is a day long. */
    const late = midnights(m);
    const out = toMin(t.depart), home = toMin(t.back);
    let span = out != null && home != null
      ? home + 1440 * (late.get('return') ?? 0) - out - 1440 * (late.get('depart') ?? 0) : null;
    if (span != null && span < 0) span += 1440;
    if (span != null) span += m.pre + m.post;
    const rest = restOf(m, m.list);
    // Over more than one day the yard-to-yard span is the days', not a clock's.
    const many = manyDays(m);
    if (many) span = null;
    const needs = !many && !(t.leave && t.endtrip && timesComplete(m.list));
    const wrong = !many && m.list.some(st => isLocated(m, st) && (roomInto(m, st) ?? 0) < 0);
    let total = figures(legs, span, rest, wrong ? 'check' : needs);
    // A leg of one day shares its on duty out as its day does; a longer one's total shares its miles and drive.
    total.crews = manyDays(m) ? crewsOf(m, legs) : dayFigures(m, m.from, m.from, m.from).crews;
    const lastRow = countsTo(m);
    const dates = [];
    let each = null;
    if (many) {
      for (let d = m.from; d <= lastRow && dates.length < 31; d = dayAfter(d, 1)) dates.push(d);
      each = dates.map(d => dayFigures(m, d, dates[0], dates.at(-1)));
      if (each.length === 1) {
        // Back the night of its first day: that day's row is the leg's.
        [total] = each;
        each = null;
      } else {
        const status = each.find(c => c.status === 'Check times')?.status ?? each.find(c => c.status)?.status;
        const on = each.reduce((n, c) => n + (c.span ?? 0), 0);
        const off = each.reduce((n, c) => n + (c.span == null ? 0 : c.rest), 0);
        total[2] = status ?? (on ? hm(on) : '—');
        total[3] = status || !on ? '—' : hm(on - off);
      }
    }
    const days = !!each;
    const runs = (m.vehicles?.length ? m.vehicles : [undefined]).map(id => stretches(m, id));
    const backDays = late.get('return') ?? 0;
    return {
      days,
      dates,
      each,
      total,
      // The day the bus is back, where it is not the first: a longer leg's
      // last day, or the day after where the yard return is earlier on the
      // clock than the trip's end, as countsTo reads it; or the next day a
      // one-day leg comes back on past midnight.
      backOn: many ? backDayOf(m) : backDays > 0 && m.from ? dayAfter(m.from, backDays) : null,
      // Each day's miles, for the quote calculator the trip opens.
      dayMiles: each ? each.map(c => c.miles) : [total.miles],
      legMiles: Math.round(legs.reduce((n, [, mi]) => n + (Number(mi) || 0), 0)),
      legDays: m.from && lastRow ? daysFrom(m.from, lastRow) + 1 : 1,
      over: runs.map(overIn).find(Boolean) ?? null,
      stretches: runs[0].length,
      status: days ? (each.find(c => c.status === 'Check times')?.status ?? each.find(c => c.status)?.status ?? null)
        : total.status,
      unmeasured: legs.some(([n]) => n == null),
    };
  }

  // -- a leg as saved -------------------------------------------------------
  const hhmm = v => (v ? String(v).slice(0, 5) : '');
  const numOrNull = v => (v === null || v === undefined || v === '' ? null : Number(v));
  // A drive as `trip_stops` keeps it, "H:MM", in minutes.
  const driveMin = v => {
    const m = /^(\d+):(\d{1,2})$/.exec(String(v ?? '').trim());
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  /* Two places are the same when both carry a Mapbox id and the ids match, or
     when their name and address both read the same, the Route tab's rule for
     telling a round trip. */
  const samePlace = (a, b) => {
    if (!a || !b) return !a && !b;
    if (a.mapbox_id && b.mapbox_id) return a.mapbox_id === b.mapbox_id;
    return (a.name ?? null) === (b.name ?? null) && (a.address ?? null) === (b.address ?? null);
  };

  /* A leg's model from its saved rows, read the way the Route tab opens them:
     the `pickup` row holds the yard departure, the drive from the yard and
     the spot; the first `stop` after it the group's departure; the last
     `return` row the trip's end, the yard return and the drive back. The
     stops between are the list, less the row the group is let off at: a
     one-way or split leg's last stop, or a round trip's row back at the
     pickup. `rows` are the trip's `trip_stops`; `routeTimes` the office's
     `{ pre, post, late }`. Each stop keeps its row as `row`.

     A TRIP READ WITH ITS LEGS is read through trip-shape.js: `leg` is the
     leg's id, or the old word a page still names it by, and the model is the
     stops of the route `routeId` names, or its first route's, on the leg's days. A trip read without them, such as
     a draft's, is read by the old word on each stop and the trip's date
     columns. */
  const SHAPE = window.SchedulerTripShape;
  const shapeLeg = (trip, leg) => (SHAPE && Array.isArray(trip?.trip_legs)
    ? SHAPE.legOf(trip, leg) ?? SHAPE.legOfWord(trip, leg) : null);
  function fromStops(trip, leg, rows, routeTimes = {}, routeId = null) {
    const shaped = shapeLeg(trip, leg);
    const route = shaped?.routes.find(r => r.id === routeId)?.id ?? shaped?.routes[0]?.id;
    const stops = (rows || []).filter(s => (shaped ? s.route_id === route : (s.leg || 'outbound') === leg))
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const pickup = stops.find(s => s.type === 'pickup') ?? null;
    const backIndex = stops.map(s => s.type).lastIndexOf('return');
    const back = backIndex >= 0 ? stops[backIndex] : null;
    const inner = stops.slice(pickup ? stops.indexOf(pickup) + 1 : 0, backIndex >= 0 ? backIndex : stops.length)
      .filter(s => s.type === 'stop');
    // Every leg the Route tab saves ends at its drop-off row, the last stop.
    const dropRow = inner.at(-1) ?? null;
    const middle = dropRow ? inner.slice(0, -1) : inner;
    const list = middle.map((st, i) => {
      const next = middle[i + 1] ?? dropRow;
      return {
        row: st,
        arrive: hhmm(st.arrive) || null, leave: hhmm(next?.depart_prev) || null,
        date: st.arrive_date ?? st.depart_prev_date ?? null,
        leaveDate: next?.depart_prev_date ?? null,
        dwell: st.dwell_status ?? null, drive: driveMin(st.drive), miles: numOrNull(st.miles),
        located: numOrNull(st.lat) != null,
        reliefs: st.relief_swaps ?? [],
      };
    });
    const from = shaped ? shaped.start : leg === 'return' ? trip.return_start_date ?? null : trip.start_date ?? null;
    const to = shaped ? shaped.end ?? from : leg === 'return' ? trip.return_end_date ?? from : trip.end_date ?? from;
    return {
      pickupReliefs: pickup?.relief_swaps ?? [], dropReliefs: dropRow?.relief_swaps ?? [],
      vehicles: (trip.trip_assignments || [])
        .filter(a => (shaped ? a.route_id === route : (a.leg || 'outbound') === leg) && !a.partner_id && !a.self_drive).map(a => a.id),
      from, to, pre: routeTimes.pre ?? 0, post: routeTimes.post ?? 0, late: routeTimes.late,
      times: { depart: hhmm(pickup?.depart_prev), spot: hhmm(pickup?.spot), leave: hhmm(inner[0]?.depart_prev),
        endtrip: hhmm(back?.depart_prev), back: hhmm(back?.arrive) },
      out: [driveMin(pickup?.drive), numOrNull(pickup?.miles)],
      home: [driveMin(back?.drive), numOrNull(back?.miles)],
      drop: dropRow ? [driveMin(dropRow.drive), numOrNull(dropRow.miles)] : [null, null],
      dropCounts: !!(dropRow || list.length),
      list,
      // The rows the Detailed itinerary names: where the bus is picked up,
      // let off and back at the yard.
      rows: { pickup, drop: dropRow, back },
    };
  }

  window.SchedulerRouteFigures = {
    toMin, hm, leaveDayOf, samePlace, driveMin,
    waitOf, minutesAt, timeBetween, legInto, roomInto, dropRoom, midnights, countsTo,
    REST, SPLIT, stretches, nightDwell, draftedDwell, legFigures, fromStops, timesMissing,
  };
})();
