// Runs route-figures.js, the Route tab's and the Detailed itinerary's
// arithmetic, against sample legs and fails when a figure moves. The legs'
// times, dates, miles and waits are real trips' as saved; their places are
// letters, since only which rows share a place matters here. The figures
// wanted are what the Route tab showed for them.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
for (const file of ['../past-midnight.js', '../trip-shape.js', '../route-figures.js']) {
  runInNewContext(readFileSync(new URL(file, import.meta.url), 'utf8'), { window });
}
const { fromStops, legFigures, roomInto, dropRoom, midnights, countsTo, stretches, nightDwell, draftedDwell } = window.SchedulerRouteFigures;

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

// One saved row: [type, place, depart_prev, depart_prev_date, arrive, arrive_date, miles, drive, dwell, spot].
const rows = list => list.map(([type, place, dp, dpd, ar, ard, miles, drive, dwell, spot], position) => ({
  leg: 'outbound', position, type, name: place, address: place, lat: place ? 1 : null,
  depart_prev: dp, depart_prev_date: dpd, arrive: ar, arrive_date: ard,
  spot: spot ?? null, spot_date: spot ? dpd : null, miles, drive, dwell_status: dwell,
}));
// The Summary's table, as the Route tab draws it.
const table = f => (f.days ? [...f.each.map((c, n) => [String(n + 1), ...c]), ['Total', ...f.total]] : [[...f.total]])
  .map(r => r.join(' | '));
const times = { pre: 0, post: 0 };

// Two days with a night at a hotel, every wait off duty, the group let off
// where it was picked up.
const overnight = fromStops({ trip_type: 'round_trip', start_date: '2026-10-02', end_date: '2026-10-03' }, 'outbound', rows([
  ['pickup', 'A', '05:54', '2026-10-02', null, null, 43, '0:51', 'on', '06:45'],
  ['stop', 'B', '07:00', '2026-10-02', '09:00', '2026-10-02', 100.9, '1:42', 'off'],
  ['stop', 'C', '09:30', '2026-10-02', '12:00', '2026-10-02', 156.3, '2:14', 'off'],
  ['stop', 'D', '19:30', '2026-10-02', '20:00', '2026-10-02', 15, '0:16', 'off'],
  ['stop', 'E', '07:00', '2026-10-03', '07:30', '2026-10-03', 19.8, '0:26', 'off'],
  ['stop', 'A', '15:00', '2026-10-03', '20:00', '2026-10-03', 289.4, '4:30', 'on'],
  ['return', 'Y', '20:00', '2026-10-03', '20:51', '2026-10-03', 43, '0:51', 'on'],
]), times);
const overnightFig = legFigures(overnight);
expect('an overnight leg has a row a day and a Total', table(overnightFig), [
  '1 | 315 | 5 h 03 | 14 h 06 | 6 h 06',
  '2 | 352 | 5 h 47 | 13 h 51 | 6 h 21',
  'Total | 667 | 10 h 50 | 27 h 57 | 12 h 27',
]);
expect('the group let off at the pickup is not a stop of its own', overnight.list.length, 4);
expect('its miles and days, for the fuel card', [overnightFig.legMiles, overnightFig.legDays, overnightFig.backOn], [667, 2, '2026-10-03']);

// One day that runs past midnight, a sleeper-berth wait in the middle.
const late = fromStops({ trip_type: 'round_trip', start_date: '2026-10-03', end_date: '2026-10-03' }, 'outbound', rows([
  ['pickup', 'A', '03:10', null, null, null, 152.3, '3:05', 'on', '06:15'],
  ['stop', 'B', '06:30', '2026-10-03', '10:30', '2026-10-03', 208, '2:57', 'sleeper'],
  ['stop', 'A', '19:00', '2026-10-03', '00:30', null, 204, '2:55', 'on'],
  ['return', 'Y', '00:30', null, '03:35', null, 152.3, '3:05', 'on'],
]), times);
const lateFig = legFigures(late);
expect('a leg past midnight is one row, the sleeper taken off', table(lateFig), ['717 | 12 h 02 | 24 h 25 | 15 h 55']);
expect('and is back the next day', [lateFig.backOn, midnights(late).get('return')], ['2026-10-04', 1]);
expect('its 8 h 30 in the sleeper is a rest, parting two stretches under the second-driver rule',
  [stretches(late).map(c => [c.drive, c.span]), lateFig.over], [[[362, 440], [360, 515]], null]);
const shortRest = fromStops({ trip_type: 'round_trip', start_date: '2026-10-03', end_date: '2026-10-03' }, 'outbound', rows([
  ['pickup', 'A', '03:10', null, null, null, 152.3, '3:05', 'on', '06:15'],
  ['stop', 'B', '06:30', '2026-10-03', '10:30', '2026-10-03', 208, '2:57', 'sleeper'],
  ['stop', 'A', '17:30', '2026-10-03', '23:00', null, 204, '2:55', 'on'],
  ['return', 'Y', '23:00', null, '02:05', null, 152.3, '3:05', 'on'],
]), times);
expect('the same day with 7 hours at the stop is one stretch, over 10 hours driving',
  [stretches(shortRest).length, legFigures(shortRest).over?.drive], [1, 722]);

// One day whose customer's times leave less than the drive.
const tight = fromStops({ trip_type: 'round_trip', start_date: '2026-10-02', end_date: '2026-10-02' }, 'outbound', rows([
  ['pickup', 'A', '06:19', '2026-10-02', null, null, 45.7, '0:56', 'on', '07:15'],
  ['stop', 'B', '07:30', '2026-10-02', '10:00', '2026-10-02', 146.1, '2:33', 'on'],
  ['stop', 'C', '11:45', '2026-10-02', '12:00', '2026-10-02', 6, '0:11', 'on'],
  ['stop', 'D', '13:00', '2026-10-02', '13:15', '2026-10-02', 8.1, '0:15', 'on'],
  ['stop', 'A', '15:15', '2026-10-02', '17:30', '2026-10-02', 150, '2:37', 'on'],
  ['return', 'Y', '17:30', '2026-10-02', '18:26', '2026-10-02', 45.7, '0:56', 'on'],
]), times);
expect('a day trip is one row with no second driver', [table(legFigures(tight)), legFigures(tight).over], [['402 | 7 h 28 | 12 h 07 | 12 h 07'], null]);
expect('the room the times leave for the first drive and the drive home',
  [roomInto(tight, tight.list[0]), dropRoom(tight)], [150, 135]);

// A stop with neither times nor a place, as a leg is before it is filled in.
const empty = fromStops({ trip_type: 'round_trip', start_date: '2026-09-30' }, 'outbound', rows([
  ['pickup', null, null, '2026-09-30', null, null, null, null, 'on'],
  ['stop', null, null, '2026-09-30', null, '2026-09-30', null, null, 'on'],
  ['return', 'Y', null, '2026-09-30', null, '2026-09-30', null, null, 'on'],
]), times);
expect('a leg with no times says so', table(legFigures(empty)), ['— | — | Needs times | —']);

// A one-way leg ends at its last stop, whose drive is the drop-off's.
const oneWay = fromStops({ trip_type: 'one_way', start_date: '2026-10-26' }, 'outbound', rows([
  ['pickup', 'A', '15:38', '2026-10-26', null, null, 50, '0:52', 'on', '16:30'],
  ['stop', 'B', '17:30', '2026-10-26', '18:13', '2026-10-26', 41, '0:43', 'on'],
  ['return', 'Y', '18:13', '2026-10-26', '18:26', '2026-10-26', 9, '0:13', 'on'],
]), times);
expect('a one-way leg has no stops between, and counts the drop-off', [oneWay.list.length, oneWay.dropCounts, table(legFigures(oneWay))],
  [0, true, ['100 | 1 h 48 | 2 h 48 | 2 h 48']]);

// A round trip with no stop between is let off back at the pickup, whose row
// holds the departure, and runs past midnight.
const noStop = fromStops({ trip_type: 'round_trip', start_date: '2026-12-05' }, 'outbound', rows([
  ['pickup', 'A', '11:30', '2026-12-05', null, null, 5, '0:15', 'on', '11:45'],
  ['stop', 'A', '12:00', '2026-12-05', '00:00', '2026-12-05', 0, '0:00', 'on'],
  ['return', 'Y', '00:00', '2026-12-05', '00:15', '2026-12-05', 5, '0:15', 'on'],
]), times);
expect('a round trip with no stop between keeps its departure and hours', [noStop.list.length, noStop.times.leave, table(legFigures(noStop))],
  [0, '12:00', ['10 | 30 min | 12 h 45 | 12 h 45']]);

// The office's pre-trip and post-trip time go on the ends of the day.
const withChecks = { ...tight, pre: 15, post: 10 };
expect('pre-trip and post-trip add to on duty', table(legFigures(withChecks)), ['402 | 7 h 28 | 12 h 32 | 12 h 32']);

/* THE LATE RETURN. Out Friday, the group let off at 2:00 the third morning
   and the bus at the yard at 2:17, before the office's hour: the bus came
   back the night before, so the drive home is Saturday's and the leg is two
   days, back on the Sunday. */
const awayRows = rows([
  ['pickup', 'A', '11:28', '2026-10-16', null, null, 5, '0:15', 'on', '11:45'],
  ['stop', 'B', '12:00', '2026-10-16', '17:00', '2026-10-16', 229, '3:26', 'on'],
  ['stop', 'A', '22:00', '2026-10-17', '02:00', '2026-10-18', 229, '3:26', 'on'],
  ['return', 'Y', '02:00', '2026-10-18', '02:17', '2026-10-18', 6, '0:17', 'on'],
]);
const awayTrip = { trip_type: 'round_trip', start_date: '2026-10-16', end_date: '2026-10-18' };
const away = fromStops(awayTrip, 'outbound', awayRows, times);
const awayFig = legFigures(away);
expect('a bus back before the hour on its last morning gives that morning no row',
  [countsTo(away), table(awayFig), awayFig.legDays, awayFig.dayMiles, awayFig.backOn, dropRoom(away)],
  ['2026-10-17', ['1 | 234 | 3 h 41 | 5 h 32 | 5 h 32', '2 | 235 | 3 h 43 | 4 h 17 | 4 h 17', 'Total | 469 | 7 h 24 | 9 h 49 | 9 h 49'],
    2, [234, 235], '2026-10-18', 240]);
const awayAtTwo = legFigures(fromStops(awayTrip, 'outbound', awayRows, { ...times, late: 120 }));
expect('with the hour at 2 the same leg keeps its three days', [awayAtTwo.legDays, awayAtTwo.dayMiles], [3, [234, 0, 235]]);
// Saved over two days and back at 1:30 the second morning: one day, one row.
const night = legFigures(fromStops({ trip_type: 'round_trip', start_date: '2026-10-16', end_date: '2026-10-17' }, 'outbound', rows([
  ['pickup', 'A', '12:50', '2026-10-16', null, null, 12, '0:25', 'on', '13:15'],
  ['stop', 'B', '13:30', '2026-10-16', '16:00', '2026-10-16', 122, '2:05', 'on'],
  ['stop', 'A', '22:30', '2026-10-16', '01:00', '2026-10-17', 122, '2:02', 'on'],
  ['return', 'Y', '01:00', '2026-10-17', '01:30', '2026-10-17', 12, '0:25', 'on'],
]), times));
expect('a two-day leg back before the hour on its second morning is one row',
  [night.days, table(night), night.legDays, night.backOn], [false, ['268 | 4 h 57 | 12 h 40 | 12 h 40'], 1, '2026-10-17']);

/* LET OFF PAST MIDNIGHT ON THE LAST DAY. Out Sunday, a night at a hotel,
   the group leaves its last stop at 9:00 PM Monday and is let off at 1:31
   Tuesday, the bus at the yard at 1:50, before the office's hour. The end
   and the return are saved with the last day's date and read in order after
   the evening, so Monday keeps its row and the bus is back Tuesday. */
const lateEnd = fromStops({ trip_type: 'one_way', start_date: '2026-12-06', end_date: '2026-12-07' }, 'outbound', rows([
  ['pickup', 'A', '06:40', '2026-12-06', null, null, 10, '0:20', 'on', '07:00'],
  ['stop', 'B', '07:15', '2026-12-06', '12:00', '2026-12-06', 300, '4:45', 'off'],
  ['stop', 'C', '08:00', '2026-12-07', '18:00', '2026-12-07', 5, '0:10', 'on'],
  ['stop', 'D', '21:00', '2026-12-07', '01:31', '2026-12-07', 290, '4:31', 'on'],
  ['return', 'Y', '01:31', '2026-12-07', '01:50', '2026-12-07', 10, '0:19', 'on'],
]), times);
const lateEndFig = legFigures(lateEnd);
expect('a group let off past midnight on the last day is let off the next morning, and that day keeps its row',
  [countsTo(lateEnd), dropRoom(lateEnd), [...midnights(lateEnd)], lateEndFig.legDays, lateEndFig.backOn, lateEndFig.status],
  ['2026-12-07', 271, [['endtrip', 2], ['return', 2]], 2, '2026-12-08', null]);

/* BACK THE MORNING AFTER. Two days, the group let off at 17:15 on the last
   and the bus at the yard at 3:59 the next morning, after the office's hour:
   it is back the day after the trip's last. */
const after = legFigures(fromStops({ trip_type: 'round_trip', start_date: '2026-11-06', end_date: '2026-11-07' }, 'outbound', rows([
  ['pickup', 'A', '04:02', '2026-11-06', null, null, 585, '11:18', 'on', '15:20'],
  ['stop', 'B', '16:15', '2026-11-06', '16:30', '2026-11-06', 5, '0:09', 'off'],
  ['stop', 'C', '09:45', '2026-11-07', '10:40', '2026-11-07', 58, '0:56', 'sleeper'],
  ['stop', 'A', '16:15', '2026-11-07', '17:15', '2026-11-07', 56, '0:56', 'on'],
  ['return', 'Y', '17:15', '2026-11-07', '03:59', null, 594, '10:44', 'on'],
]), times));
expect('a longer leg back after midnight of its last day is back the day after', [after.days, after.backOn], [true, '2026-11-08']);

/* A RUN THROUGH THE NIGHT. Out at 17:00, driving all night with short
   stops, at the hotel at 6:00 the next morning and back the day after:
   each date's row is under the rule, but the night is one stretch of 12 h
   30 driving. */
const nightRun = fromStops({ trip_type: 'round_trip', start_date: '2026-11-06', end_date: '2026-11-08' }, 'outbound', rows([
  ['pickup', 'A', '16:30', '2026-11-06', null, null, 20, '0:30', 'on', '16:45'],
  ['stop', 'B', '17:00', '2026-11-06', '21:00', '2026-11-06', 260, '4:00', 'on'],
  ['stop', 'C', '21:30', '2026-11-06', '02:30', '2026-11-07', 330, '5:00', 'on'],
  ['stop', 'D', '03:00', '2026-11-07', '06:00', '2026-11-07', 200, '3:00', 'off'],
  ['stop', 'A', '08:00', '2026-11-08', '17:00', '2026-11-08', 590, '9:00', 'on'],
  ['return', 'Y', '17:00', '2026-11-08', '17:30', '2026-11-08', 20, '0:30', 'on'],
]), times);
const nightFig = legFigures(nightRun);
expect('a run through the night is one stretch over two dates, and asks for a second driver',
  [nightFig.each.map(c => c.drive), stretches(nightRun).map(c => c.drive), nightFig.over?.drive, nightFig.stretches],
  [[270, 480, 570], [750, 570], 750, 2]);
// The same night with 8 hours at the second stop.
const brokenRows = dwell => rows([
  ['pickup', 'A', '16:30', '2026-11-06', null, null, 20, '0:30', 'on', '16:45'],
  ['stop', 'B', '17:00', '2026-11-06', '21:00', '2026-11-06', 260, '4:00', 'on'],
  ['stop', 'C', '21:30', '2026-11-06', '02:30', '2026-11-07', 330, '5:00', dwell],
  ['stop', 'D', '10:30', '2026-11-07', '13:30', '2026-11-07', 200, '3:00', 'off'],
  ['stop', 'A', '08:00', '2026-11-08', '17:00', '2026-11-08', 590, '9:00', 'on'],
  ['return', 'Y', '17:00', '2026-11-08', '17:30', '2026-11-08', 20, '0:30', 'on'],
]);
const brokenTrip = { trip_type: 'round_trip', start_date: '2026-11-06', end_date: '2026-11-08' };
expect('8 hours in the sleeper or off duty part the night; 8 hours on duty is no rest',
  ['sleeper', 'off', 'on'].map(d => stretches(fromStops(brokenTrip, 'outbound', brokenRows(d), times)).map(c => [c.drive, c.span])),
  [[[570, 600], [180, 180], [570, 570]], [[570, 600], [180, 180], [570, 570]], [[750, 1260], [570, 570]]]);

/* THE SPLIT SLEEPER REST. Out at 6:00, 3 hours in the sleeper at the
   first stop and 5 at the second, then on through the night: the two
   waits come to 8, so the work before and after each is tested together,
   and neither test passes 10 hours driving. With 4 hours at the second
   stop they come to 7, no rest, and the run is one test of 14 h 30
   driving. */
const splitRows = second => rows([
  ['pickup', 'A', '05:30', '2026-11-06', null, null, 20, '0:30', 'on', '05:45'],
  ['stop', 'B', '06:00', '2026-11-06', '11:00', '2026-11-06', 330, '5:00', 'sleeper'],
  ['stop', 'C', '14:00', '2026-11-06', '18:00', '2026-11-06', 260, '4:00', 'sleeper'],
  ['stop', 'D', second, '2026-11-06', '04:00', '2026-11-07', 330, '5:00', 'off'],
  ['stop', 'A', '08:00', '2026-11-08', '17:00', '2026-11-08', 590, '9:00', 'on'],
  ['return', 'Y', '17:00', '2026-11-08', '17:30', '2026-11-08', 20, '0:30', 'on'],
]);
const split = second => stretches(fromStops(brokenTrip, 'outbound', splitRows(second), times));
expect('two sleeper waits of 3 and 5 hours are a split rest, each tested with the work on both sides',
  split('23:00').map(c => [c.drive, c.span, c.rest]), [[570, 570, 0], [540, 540, 0], [570, 570, 0]]);
expect('3 and 4 hours are not, and the run is one test, its sleeper time taken off',
  split('22:00').map(c => [c.drive, c.rest]), [[870, 420], [570, 0]]);
// The same leg read with its legs: its route's stops on the leg's days,
// named by the leg's id, beside a second leg's stop it must leave out.
const shapedTrip = {
  trip_type: 'round_trip', start_date: '2026-09-01', end_date: '2026-09-01',
  trip_legs: [
    { id: 'L1', leg: 'outbound', start_date: '2026-10-02', end_date: '2026-10-03', trip_routes: [{ id: 'R1', position: 1 }] },
    { id: 'L2', leg: 'return', start_date: '2026-10-09', end_date: '2026-10-09', trip_routes: [{ id: 'R2', position: 1 }] },
  ],
};
const shapedRows = [overnight.rows.pickup, ...overnight.list.map(e => e.row), overnight.rows.drop, overnight.rows.back]
  .map(r => ({ ...r, leg: undefined, route_id: 'R1' }))
  .concat([{ type: 'pickup', position: 0, route_id: 'R2', name: 'Z', depart_prev: '04:00' }]);
const shaped = fromStops(shapedTrip, 'L1', shapedRows, times);
expect('a leg read with its legs has the figures its old word gave, on its own days',
  [table(legFigures(shaped)), shaped.from, shaped.to], [table(overnightFig), '2026-10-02', '2026-10-03']);
expect('its old word still finds it', table(legFigures(fromStops(shapedTrip, 'outbound', shapedRows, times))), table(overnightFig));

expect('a night without its times still parts where the bus leaves on a later day',
  stretches({ ...overnight, list: overnight.list.map((st, i) => (i === 2 ? { ...st, leave: null } : st)) }).map(c => c.drive), [303, 347]);

/* A NIGHT BETWEEN TWO STOPS. Dinner left at 19:00, the next stop reached
   at 9:44 the next morning after a 14-minute drive: the night is the hotel
   night an overnight trip always has, so it parts two stretches with no
   hotel row of its own. */
// A relief takes their drives off the seated driver: off at B on the way
// out, on at B on the way home.
const relieved = (marks, assignments = [], [near, far, farHome] = ['1:08', '10:30', '10:34']) => {
  const list = rows([
    ['pickup', 'A', '03:15', '2026-11-16', null, null, 0, '0:00', 'on', '03:15'],
    ['stop', 'B', '03:30', '2026-11-16', '04:40', '2026-11-16', 45, near, 'on'],
    ['stop', 'C', '04:50', '2026-11-16', '15:30', '2026-11-16', 566, far, 'off'],
    ['stop', 'B', '08:00', '2026-11-18', '18:40', '2026-11-18', 566, farHome, 'on'],
    ['stop', 'A', '18:50', '2026-11-18', '20:00', '2026-11-18', 45, near, 'on'],
    ['return', 'A', '20:00', '2026-11-18', '20:00', '2026-11-18', 0, '0:00', 'on'],
  ]).map((row, i) => ({ ...row, relief_swaps: marks[i] ?? [] }));
  return fromStops({ trip_type: 'round_trip', start_date: '2026-11-16', end_date: '2026-11-18', trip_assignments: assignments }, 'outbound', list, times);
};
const off1 = { relief: 1, swap: 'off' }, on2 = { relief: 2, swap: 'on' };
expect('with no relief the seated driver drives it all', stretches(relieved({})).map(c => c.drive), [698, 702]);
expect('a relief off at a stop and one on at a stop drive their ends',
  stretches(relieved({ 1: [off1], 3: [on2] })).map(c => [c.drive, c.reliefs]), [[630, { 1: 68 }], [634, { 2: 68 }]]);
expect('the seated driver still over 10 hours needs a second driver', legFigures(relieved({ 1: [off1], 3: [on2] })).over?.drive, 630);
expect('reliefs who take enough of the drive clear the rule', legFigures(relieved({ 1: [off1], 3: [on2] }, [], ['1:45', '9:53', '9:57'])).over, null);
expect('a relief who drives over 10 hours is the one named',
  [legFigures(relieved({ 2: [off1] })).over?.relief, legFigures(relieved({ 2: [off1] })).over?.drive], [1, 698]);
expect('a mark on the drop-off leaves that relief only the drive home',
  stretches(relieved({ 4: [on2] })).map(c => [c.drive, c.reliefs]), [[698, {}], [702, { 2: 0 }]]);
const two = relieved({ 1: [{ ...off1, vehicle: 'v1' }] }, [{ id: 'v1' }, { id: 'v2' }]);
expect('a relief takes drives off their own bus alone',
  ['v1', 'v2'].map(id => stretches(two, id)[0].drive), [630, 698]);
// Each day's miles and drive shared out between the driver and the reliefs, as the Detailed itinerary prints them.
const crewDays = f => f.each.map(c => c.crews.map(({ vehicle, crew }) => [vehicle ?? null, crew.map(p => [p.relief, p.miles, p.drive])]));
expect('each day shares its drives between the driver and the relief who drives them',
  crewDays(legFigures(relieved({ 1: [off1], 3: [on2] }))),
  [[[null, [[null, 566, 630], [1, 45, 68]]]], [], [[null, [[null, 566, 634], [2, 45, 68]]]]]);
expect('a day no relief drives on has no share, the bus\'s figures being its driver\'s',
  crewDays(legFigures(relieved({}))), [[], [], []]);
expect('on a route of two buses the share is the relief\'s own bus alone',
  crewDays(legFigures(two)), [[['v1', [[null, 566, 630], [1, 45, 68]]]], [], []]);
// On duty: the relief from the yard to the swap, the driver from the swap on, and back the other way home.
const dutyDays = f => f.each.map(c => c.crews.flatMap(({ crew }) => crew.map(p => [p.relief, p.span, p.rest])));
expect('the driver is on duty from the swap, the relief up to it, and the other way round on the way home',
  dutyDays(legFigures(relieved({ 1: [off1], 3: [on2] }))), [[[null, 650, 0], [1, 85, 0]], [], [[null, 640, 0], [2, 80, 0]]]);
// One day, Relief 1 bringing the bus to the pickup and taking it home from
// the drop-off, a wait off duty in the driver's part of the day.
const relievedDay = fromStops({ trip_type: 'one_way', start_date: '2026-11-20', end_date: '2026-11-20' }, 'outbound', rows([
  ['pickup', 'A', '06:00', '2026-11-20', null, null, 60, '1:00', 'on', '07:15'],
  ['stop', 'B', '07:30', '2026-11-20', '09:30', '2026-11-20', 120, '2:00', 'off'],
  ['stop', 'C', '13:30', '2026-11-20', '15:30', '2026-11-20', 120, '2:00', 'on'],
  ['return', 'Y', '15:30', '2026-11-20', '16:30', '2026-11-20', 60, '1:00', 'on'],
]).map((row, i) => ({ ...row, relief_swaps: i === 0 ? [{ relief: 1, swap: 'off' }] : i === 2 ? [{ relief: 1, swap: 'on' }] : [] })), times);
// A long day on duty, 16 hours yard to yard, that the driver starts two hours in, where Relief 1 gets off.
const longDay = marks => fromStops({ trip_type: 'one_way', start_date: '2026-11-21', end_date: '2026-11-21' }, 'outbound', rows([
  ['pickup', 'A', '03:00', '2026-11-21', null, null, 0, '0:00', 'on', '03:00'],
  ['stop', 'B', '03:10', '2026-11-21', '05:00', '2026-11-21', 100, '1:50', 'on'],
  ['stop', 'C', '05:10', '2026-11-21', '12:00', '2026-11-21', 300, '5:00', 'on'],
  ['stop', 'D', '16:00', '2026-11-21', '18:00', '2026-11-21', 120, '2:00', 'on'],
  ['return', 'Y', '18:00', '2026-11-21', '19:00', '2026-11-21', 60, '1:00', 'on'],
]).map((row, i) => ({ ...row, relief_swaps: i === 1 ? marks : [] })), times);
expect('the second-driver rule counts the driver on duty from the swap, so 16 hours of the bus\'s are 14 of theirs',
  [legFigures(longDay([])).over?.span, stretches(longDay([{ relief: 1, swap: 'off' }])).map(c => c.span), legFigures(longDay([{ relief: 1, swap: 'off' }])).over],
  [960, [840], null]);
expect('over two days the driver is tested from the swap out to the swap home',
  stretches(relieved({ 1: [off1], 3: [on2] })).map(c => c.span), [650, 640]);
expect('a relief at both ends of a day is on duty for both, and the driver for the rest less the wait off duty',
  legFigures(relievedDay).total.crews[0].crew.map(p => [p.relief, p.miles, p.drive, p.span, p.rest]),
  [[null, 240, 240, 495, 240], [1, 120, 120, 135, 0]]);

const hotelNight = fromStops({ trip_type: 'round_trip', start_date: '2027-03-03', end_date: '2027-03-04' }, 'outbound', rows([
  ['pickup', 'A', '08:43', '2027-03-03', null, null, 6.6, '0:17', 'on', '09:00'],
  ['stop', 'B', '09:15', '2027-03-03', '12:15', '2027-03-03', 149.5, '2:54', 'off'],
  ['stop', 'C', '17:00', '2027-03-03', '17:17', '2027-03-03', 10.3, '0:17', 'off'],
  ['stop', 'D', '19:00', '2027-03-03', '09:44', '2027-03-04', 7.7, '0:14', 'off'],
  ['stop', 'E', '13:00', '2027-03-04', '13:30', '2027-03-04', 6, '0:12', 'on'],
  ['stop', 'A', '14:30', '2027-03-04', '17:30', '2027-03-04', 147.4, '2:48', 'on'],
  ['return', 'Y', '17:30', '2027-03-04', '17:47', '2027-03-04', 6.6, '0:17', 'on'],
]), times);
expect('a night between two stops is a rest, so the trip needs no second driver',
  [stretches(hotelNight).map(c => c.drive), legFigures(hotelNight).over], [[208, 211], null]);

// What a wait counts as before anyone says.
const on = { from: '2026-11-06' };
expect('a night of 8 hours or more starts off duty; a long day wait, a short night and a wait with no times start on duty',
  [nightDwell(on, { date: '2026-11-06', arrive: '20:00', leave: '07:00' }),
    nightDwell(on, { date: '2026-11-06', arrive: '19:00', leave: '16:00', leaveDate: '2026-11-09' }),
    nightDwell(on, { date: '2026-11-06', arrive: '08:00', leave: '18:00' }),
    nightDwell(on, { date: '2026-11-06', arrive: '23:00', leave: '05:00' }),
    nightDwell(on, { date: '2026-11-06', arrive: '20:00', leave: null })],
  ['off', 'off', 'on', 'on', 'on']);

// What a drafted wait counts as: two days, the first of 5 hours' driving and the second of `second` minutes.
const drafted = second => ({ from: '2026-11-06', to: '2026-11-07', pre: 0, post: 0,
  times: { depart: '06:00', spot: '06:15', leave: '06:30', endtrip: '22:00', back: '22:30' },
  out: [30, 20], home: [30, 20], drop: [second, 100], dropCounts: true, located: () => true, list: [
    { date: '2026-11-06', arrive: '11:00', leave: '13:00', drive: 240, miles: 200 },
    { date: '2026-11-06', arrive: '13:30', leave: '15:29', drive: 30, miles: 20 },
    { date: '2026-11-06', arrive: '16:00', leave: '08:00', drive: 0, miles: 0 },
    { date: '2026-11-07', arrive: '09:00', leave: '12:30', drive: 60, miles: 50 },
    { date: '2026-11-07', arrive: '13:00', leave: null, drive: 0, miles: 0 },
  ] });
const waits = m => m.list.map(st => draftedDwell(m, st));
expect('a drafted wait of 2 hours or more is off duty on a day of under 10 hours driving, and a shorter one or one with no end on duty',
  waits(drafted(120)), ['off', 'on', 'off', 'off', 'on']);
expect('on a day of 10 hours driving or more it stays on duty, and so does a day not yet measured, each day by itself',
  [waits(drafted(510)), waits(drafted(509)), waits(drafted(null))],
  [['off', 'on', 'off', 'on', 'on'], ['off', 'on', 'off', 'off', 'on'], ['off', 'on', 'off', 'on', 'on']]);
expect('a wait past midnight on a one-day leg is one wait',
  (m => draftedDwell(m, m.list[0]))({ ...drafted(60), to: '2026-11-06', list: [{ date: '2026-11-06', arrive: '19:00', leave: '00:30', drive: 60, miles: 50 }] }), 'off');

console.log(failed ? `\n  ${failed} route figure case(s) failed` : '\n  route figures: every case passed');
process.exit(failed ? 1 : 0);
