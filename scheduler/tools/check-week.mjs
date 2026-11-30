// Runs week.js, where a trip sits on a week, against sample trips and fails
// when a leg covers the wrong days.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
runInNewContext(readFileSync(new URL('../trip-shape.js', import.meta.url), 'utf8'), { window, Date });
for (const file of ['../past-midnight.js', '../week.js']) runInNewContext(readFileSync(new URL(file, import.meta.url), 'utf8'), { window });
const { legsOf, legKeyOfVehicle, legByKey, clip, setLateReturn } = window.SchedulerWeek;

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

const days = trip => legsOf(trip).map(l => [l.leg, l.from, l.to, l.count]);
// The week of Monday 12 October 2026, as the board hands it to `clip`.
const week = [new Date(2026, 9, 12), new Date(2026, 9, 18)];
const span = trip => legsOf(trip).map(l => clip(l.from, l.to, ...week)?.span ?? null);

const trip = { trip_type: 'round_trip', start_date: '2026-10-13', end_date: '2026-10-15', bus_count: 2, trip_stops: [] };

expect('a three-day trip is one leg over its three days',
  [days(trip), span(trip)], [[['outbound', '2026-10-13', '2026-10-15', 2]], [3]]);

expect('a trip with no end date is its start day',
  [days({ ...trip, end_date: null }), span({ ...trip, end_date: null })], [[['outbound', '2026-10-13', '2026-10-13', 2]], [1]]);

expect('a leg saved with its end before its start is its start day, so it still has a bar',
  [days({ ...trip, start_date: '2026-10-15', end_date: '2026-10-12' }), span({ ...trip, start_date: '2026-10-15', end_date: '2026-10-12' })],
  [[['outbound', '2026-10-15', '2026-10-15', 2]], [1]]);

const split = { ...trip, trip_type: 'dropoff_pickup', end_date: '2026-10-13', return_start_date: '2026-10-16', return_end_date: '2026-10-14', return_bus_count: 1 };
expect('a split trip is two legs, and a pickup leg ending before it starts is its start day',
  [days(split), span(split)],
  [[['outbound', '2026-10-13', '2026-10-13', 2], ['return', '2026-10-16', '2026-10-16', 1]], [1, 1]]);

// THE LATE RETURN: a bus back at the yard before the hour came back the night
// before. Each leg is [from, the last day it takes, its last day as saved,
// the days after it the bus is back].
const taken = t => legsOf(t).map(l => [l.from, l.to, l.ends, l.backDays]);
const stops = list => list.map(([type, depart_prev, arrive], position) => ({ leg: 'outbound', position, type, depart_prev, arrive }));
// Out Friday, the group home at 2:00 the third morning, the bus at the yard at 2:17.
const away = { start_date: '2026-10-16', end_date: '2026-10-18', trip_stops: stops([
  ['pickup', '11:28', null], ['stop', '12:00', '17:00'], ['stop', '22:00', '02:00'], ['return', '02:00', '02:17']]) };
expect('a longer leg back before the hour does not take the morning it is back, and its bar says +1',
  [taken(away), span(away)], [[['2026-10-16', '2026-10-17', '2026-10-18', 1]], [2]]);
const dawn = { ...away, trip_stops: stops([
  ['pickup', '11:28', null], ['stop', '12:00', '17:00'], ['stop', '23:30', '04:10'], ['return', '04:10', '04:30']]) };
expect('back at or after the hour, it takes that day', taken(dawn), [['2026-10-16', '2026-10-18', '2026-10-18', 0]]);
// A leg whose trip ends late on its last day and reaches the yard past midnight.
const far = { start_date: '2026-10-16', end_date: '2026-10-17', trip_stops: stops([
  ['pickup', '08:00', null], ['stop', '08:30', '12:00'], ['return', '23:30', '00:20']]) };
expect('a yard return earlier on the clock than the trip\'s end is the day after the last',
  taken(far), [['2026-10-16', '2026-10-17', '2026-10-17', 1]]);
const day = (end, back) => ({ start_date: '2026-10-16', end_date: '2026-10-16', trip_stops: stops([
  ['pickup', '12:50', null], ['stop', '13:30', '16:00'], ['stop', '22:30', end], ['return', end, back]]) });
expect('a one-day leg back past midnight and before the hour is its own day, +1',
  [taken(day('00:30', '00:55')), span(day('00:30', '00:55'))], [[['2026-10-16', '2026-10-16', '2026-10-16', 1]], [1]]);
expect('a one-day leg back at or after the hour takes the next day too',
  [taken(day('04:45', '05:10')), span(day('04:45', '05:10'))], [[['2026-10-16', '2026-10-17', '2026-10-16', 0]], [2]]);
expect('a one-day leg back the same day is its own day', taken(day('23:15', '23:40')), [['2026-10-16', '2026-10-16', '2026-10-16', 0]]);
expect('a leg with no yard return takes its own dates',
  taken({ ...away, trip_stops: [] }), [['2026-10-16', '2026-10-18', '2026-10-18', 0]]);
// Saved rows carry dates: a group let off at 1:31 after leaving its last stop at 9:00 PM on the
// last day is let off the next morning, and one let off at 2:00 with nothing else that day that morning.
const dated = list => list.map(([type, depart_prev, depart_prev_date, arrive, arrive_date], position) =>
  ({ leg: 'outbound', position, type, depart_prev, depart_prev_date, arrive, arrive_date }));
const lateEnd = { start_date: '2026-12-06', end_date: '2026-12-08', trip_stops: dated([
  ['pickup', '06:40', '2026-12-06', null, null], ['stop', '07:15', '2026-12-06', '12:00', '2026-12-06'],
  ['stop', '08:00', '2026-12-08', '18:00', '2026-12-08'], ['stop', '21:00', '2026-12-08', '01:31', '2026-12-08'],
  ['return', '01:31', '2026-12-08', '01:50', '2026-12-08']]) };
expect('a longer leg let off past midnight on its last day takes that day, and its bar says +1',
  taken(lateEnd), [['2026-12-06', '2026-12-08', '2026-12-08', 1]]);
const lateMorning = { start_date: '2026-12-06', end_date: '2026-12-08', trip_stops: dated([
  ['pickup', '06:40', '2026-12-06', null, null], ['stop', '07:15', '2026-12-06', '12:00', '2026-12-06'],
  ['stop', '21:00', '2026-12-07', '02:00', '2026-12-08'], ['return', '02:00', '2026-12-08', '02:20', '2026-12-08']]) };
expect('a longer leg let off before the hour with nothing else on its last day still gives that morning back',
  taken(lateMorning), [['2026-12-06', '2026-12-07', '2026-12-08', 1]]);
setLateReturn({ hour: 2 });
expect('the hour is the office\'s: at 2, a bus back at 2:17 takes that day', taken(away), [['2026-10-16', '2026-10-18', '2026-10-18', 0]]);
setLateReturn({ hour: 0 });
expect('hour 0 counts no return as the night before', taken(day('00:30', '00:55')), [['2026-10-16', '2026-10-17', '2026-10-16', 0]]);
setLateReturn(undefined);
expect('with no row saved the hour is 4', taken(away), [['2026-10-16', '2026-10-17', '2026-10-18', 1]]);

// THE EARLY START: a bus that leaves the yard the day before the leg, to be
// at a far pickup by its spot, takes that day. Each leg is [from, to, starts,
// ends, the days before its first the bus leaves].
const early = t => legsOf(t).map(l => [l.from, l.to, l.starts, l.ends, l.outDays]);
const far2 = (out, spot = '2026-10-16') => ({ start_date: '2026-10-16', end_date: '2026-10-18', trip_stops: [
  { leg: 'outbound', position: 0, type: 'pickup', depart_prev: '16:39', depart_prev_date: out, spot: '04:45', spot_date: spot },
  { leg: 'outbound', position: 1, type: 'stop', depart_prev: '05:00', depart_prev_date: '2026-10-16', arrive: '23:30', arrive_date: '2026-10-16' },
  { leg: 'outbound', position: 2, type: 'return', depart_prev: '13:00', arrive: '13:00' }] });
expect('a leg whose bus leaves the yard the evening before takes that day, and its bar starts there',
  [early(far2('2026-10-15')), span(far2('2026-10-15'))], [[['2026-10-15', '2026-10-18', '2026-10-16', '2026-10-18', 1]], [4]]);
expect('and it leaves at its departure on that day',
  window.SchedulerWeek.departAt(legsOf(far2('2026-10-15'))[0]), window.SchedulerWeek.officeInstant('2026-10-15', '16:39'));
expect('a yard departure on the group\'s day takes no day before', early(far2('2026-10-16')), [['2026-10-16', '2026-10-18', '2026-10-16', '2026-10-18', 0]]);
const noSpot = far2('2026-10-15', null);
noSpot.trip_stops[0] = { ...noSpot.trip_stops[0], spot: null };
expect('with no spot the group\'s day is its departure from the pickup', early(noSpot), [['2026-10-15', '2026-10-18', '2026-10-16', '2026-10-18', 1]]);
expect('an undated yard departure takes no day before',
  early({ ...far2(null), trip_stops: far2(null).trip_stops.map(s => ({ ...s, depart_prev_date: s.type === 'pickup' ? null : s.depart_prev_date })) }),
  [['2026-10-16', '2026-10-18', '2026-10-16', '2026-10-18', 0]]);
expect('the editor\'s own dates keep the days before, so a moved leg moves with them',
  window.SchedulerWeek.takes('2026-10-23', '2026-10-25', legsOf(far2('2026-10-15'))[0]), { from: '2026-10-22', outDays: 1, departDays: 0, to: '2026-10-25', backDays: 0 });

// THE NIGHT DEPARTURE: a bus that leaves the yard the evening just before the
// leg at or after the night hour, 11:00 PM, left for the leg's first day.
// Each leg is [from, to, the days before its first the bus leaves, the bar's −1].
const night = (depart, out = '2026-10-15') => {
  const t = far2(out);
  t.trip_stops[0] = { ...t.trip_stops[0], depart_prev: depart };
  return t;
};
const nightly = t => legsOf(t).map(l => [l.from, l.to, l.outDays, l.departDays]);
expect('a bus out at 11:46 PM the evening before takes only the leg\'s days, and its bar says −1',
  [nightly(night('23:46')), span(night('23:46'))], [[['2026-10-16', '2026-10-18', 0, 1]], [3]]);
expect('and it still leaves at its departure on the evening before',
  window.SchedulerWeek.departAt(legsOf(night('23:46'))[0]), window.SchedulerWeek.officeInstant('2026-10-15', '23:46'));
expect('out at 11:00 PM sharp it is the next day\'s too', nightly(night('23:00')), [['2026-10-16', '2026-10-18', 0, 1]]);
expect('out before the hour it takes the evening\'s day', nightly(night('22:59')), [['2026-10-15', '2026-10-18', 1, 0]]);
expect('out late two evenings before it takes both days', nightly(night('23:30', '2026-10-14')), [['2026-10-14', '2026-10-18', 2, 0]]);
setLateReturn({ hour: 4, night_hour: 10 });
expect('the night hour is the office\'s: at 10, out at 10:30 PM is the next day\'s', nightly(night('22:30')), [['2026-10-16', '2026-10-18', 0, 1]]);
setLateReturn({ hour: 4, night_hour: 12 });
expect('night hour 12, midnight, counts no departure so', nightly(night('23:46')), [['2026-10-15', '2026-10-18', 1, 0]]);
setLateReturn(undefined);

// The same split trip read by its old columns and read with its legs: the same bars, each leg's id and number beside.
const withRows = { trip_type: 'dropoff_pickup', start_date: '2026-10-13', end_date: '2026-10-13', return_start_date: '2026-10-15',
  return_end_date: '2026-10-15', bus_count: 2, return_bus_count: 1,
  trip_stops: [{ leg: 'outbound', route_id: 'r1', position: 0, type: 'pickup', depart_prev: '06:00', spot: '07:00' },
    { leg: 'outbound', route_id: 'r1', position: 1, type: 'return', arrive: '23:30' },
    { leg: 'return', route_id: 'r2', position: 2, type: 'pickup', depart_prev: '05:00', spot: '06:00' },
    { leg: 'return', route_id: 'r2', position: 3, type: 'return', arrive: '02:15' }] };
const shapedTrip = { ...withRows, trip_legs: [
  { id: 'l2', leg: 'return', start_date: '2026-10-15', end_date: '2026-10-15', bus_count: 1, trip_routes: [{ id: 'r2', position: 1 }] },
  { id: 'l1', leg: 'outbound', start_date: '2026-10-13', end_date: '2026-10-13', bus_count: 2, trip_routes: [{ id: 'r1', position: 1 }] }] };
const bare = l => { const { legId, key, routes, ...rest } = l; return { ...rest, routes: routes.map(({ routeId, ...r }) => r) }; };
expect('a trip read with its legs gives the bars its columns give, keyed by each leg\'s id',
  [legsOf(shapedTrip).map(bare), legsOf(shapedTrip).map(l => [l.key, l.legId, l.number])],
  [legsOf(withRows).map(bare), [['l1', 'l1', 1], ['l2', 'l2', 2]]]);
expect('a trip read without its legs keys them by the old word, numbered in order',
  legsOf(withRows).map(l => [l.key, l.number]), [['outbound', 1], ['return', 2]]);
expect('a vehicle is on its route\'s leg, or the leg its word names before it has a route',
  [legKeyOfVehicle(shapedTrip, { route_id: 'r2', leg: 'outbound' }), legKeyOfVehicle(shapedTrip, { leg: 'return' }),
    legKeyOfVehicle(shapedTrip, {}), legKeyOfVehicle(withRows, { route_id: 'r2', leg: 'return' }), legKeyOfVehicle(withRows, {})],
  ['l2', 'l2', 'l1', 'return', 'outbound']);
expect('a leg is found by its key, or by the old word a link names',
  [legByKey(shapedTrip, 'l2')?.leg, legByKey(shapedTrip, 'return')?.key, legByKey(withRows, 'return')?.key, legByKey(shapedTrip, 'l9')],
  ['return', 'l2', 'return', null]);

// Two routes on one leg: each bus on its route's times and days, the leg over every route's days.
const twoRoutes = { ...shapedTrip,
  trip_legs: [{ id: 'l1', leg: 'outbound', start_date: '2026-10-13', end_date: '2026-10-13', bus_count: 3,
    trip_routes: [{ id: 'r1', position: 1, name: 'Football' }, { id: 'rb', position: 2, name: 'Band' }] }],
  trip_stops: [{ route_id: 'r1', position: 0, type: 'pickup', depart_prev: '06:00', spot: '07:00' },
    { route_id: 'r1', position: 1, type: 'return', arrive: '18:00' },
    { route_id: 'rb', position: 0, type: 'pickup', depart_prev: '21:00', depart_prev_date: '2026-10-12', spot: '05:30', spot_date: '2026-10-13' },
    { route_id: 'rb', position: 1, type: 'return', arrive: '02:15' }],
  trip_assignments: [{ id: 'a2', route_id: 'rb', position: 2 }, { id: 'a1', route_id: 'r1', position: 0 }, { id: 'a0', position: 1 }] };
expect('each route of a leg has its own times and days, and the leg takes every route\'s days with its first route\'s times',
  [legsOf(twoRoutes).map(l => [l.from, l.to, l.depart, l.routes.map(r => [r.routeId, r.routeName, r.routeNumber, r.depart, r.back])])],
  [[['2026-10-12', '2026-10-13', '06:00', [['r1', 'Football', 1, '06:00', '18:00'], ['rb', 'Band', 2, '21:00', '02:15']]]]]);
expect('a vehicle is on its route, and one with no route on the leg\'s first',
  window.SchedulerWeek.rangesOf(twoRoutes).map(r => [r.routeId, r.routeName, r.routeCount, r.from, r.depart, r.vehicles.map(a => a.id)]),
  [['r1', 'Football', 2, '2026-10-13', '06:00', ['a1', 'a0']], ['rb', 'Band', 2, '2026-10-12', '21:00', ['a2']]]);
expect('a leg found with a route named is that route, its first with none it has',
  [legByKey(twoRoutes, 'l1', 'rb')?.depart, legByKey(twoRoutes, 'l1', null)?.routeName, legByKey(twoRoutes, 'l1', 'r9')?.routeId, legByKey(twoRoutes, 'l1')?.routeId],
  ['21:00', 'Football', 'r1', undefined]);

// A third leg, made by the editor once it writes legs, mirrors no old word: it still has a bar, read by its id.
const third = { ...shapedTrip, trip_legs: [...shapedTrip.trip_legs,
  { id: 'l3', leg: null, start_date: '2026-10-17', end_date: '2026-10-17', bus_count: 1, trip_routes: [{ id: 'r3', position: 1 }] }],
  trip_stops: [...shapedTrip.trip_stops, { leg: 'outbound', route_id: 'r3', position: 4, type: 'pickup', depart_prev: '08:00', spot: '08:30' },
    { leg: 'outbound', route_id: 'r3', position: 5, type: 'return', arrive: '18:45' }] };
expect('a leg that mirrors no old word has its bar, its times read by its id',
  legsOf(third).map(l => [l.key, l.leg, l.number, l.from, l.to, l.depart, l.back]),
  [['l1', 'outbound', 1, '2026-10-13', '2026-10-13', '06:00', '23:30'], ['l2', 'return', 2, '2026-10-15', '2026-10-15', '05:00', '02:15'],
    ['l3', null, 3, '2026-10-17', '2026-10-17', '08:00', '18:45']]);
expect('a leg\'s stops and times are found by its id or by its old word',
  [window.SchedulerWeek.stopsOfLeg(third, 'l3').stops.length, window.SchedulerWeek.timesOf(third, 'l2').depart,
    window.SchedulerWeek.timesOf(third, 'return').depart, legByKey(third, null)],
  [2, '05:00', '05:00', null]);
expect('a leg with no pickup departure takes the trip\'s time for its word, and one with no word none',
  ['l1', 'l2', 'l3'].map(k => window.SchedulerWeek.timesOf({ ...third, departure_time: '05:30', return_time: '04:30',
    trip_stops: third.trip_stops.map(s => ({ ...s, depart_prev: null })) }, k).depart),
  ['05:30', '04:30', null]);

console.log(failed ? `\n  week: ${failed} case(s) failed` : '\n  week: every case passed');
process.exit(failed ? 1 : 0);
