// Runs to-do.js, the to-do list's computed rules, against sample trips and
// fails when a row appears or disappears, or the Trip prep list joins them, where it should not.
// Then counts what is due with the files place-bar.js fetches on a phone, in its order.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
for (const file of ['billing.js', 'follow-up.js', 'checklist.js', 'trip-shape.js', 'past-midnight.js', 'week.js', 'to-do.js']) {
  runInNewContext(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), { window });
}
/* Each sample is read with its legs, as the page reads a trip: the leg on
   its start date is l1, a split trip's pickup l2, each with one route, and
   each stop and bus on the route of the leg its word names. */
const withLegs = t => {
  const legs = [['l1', 'outbound', t.start_date, t.end_date, t.bus_count],
    ...(t.return_start_date ? [['l2', 'return', t.return_start_date, t.return_end_date, t.return_bus_count]] : [])];
  const route = word => (word === 'return' ? 'rl2' : 'rl1');
  return { ...t,
    trip_legs: legs.filter(l => l[2]).map(([id, leg, start_date, end_date, bus_count]) =>
      ({ id, leg, kind: t.trip_type && t.trip_type !== 'round_trip' ? 'one_way' : 'round_trip', start_date, end_date, bus_count, trip_routes: [{ id: `r${id}`, position: 1 }] })),
    trip_stops: (t.trip_stops || []).map(x => ({ ...x, route_id: route(x.leg) })),
    trip_assignments: (t.trip_assignments || []).map(x => ({ ...x, route_id: route(x.leg) })) };
};
const rows = (trips, handed) => window.SchedulerToDo.rows(trips.map(withLegs), handed);

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Days from the office's today, as the rules count them, whatever clock the check runs on.
const day = n => { const [y, m, d] = window.SchedulerFollowUp.today().split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
// A moment n days back on the office's calendar: 18:00 UTC, the office's noon or one o'clock, so a clock change never moves it a day.
const ago = n => `${day(-n)}T18:00:00.000Z`;
const said = list => list.map(r => `${r.key} ${r.what}${r.detail ? ` [${r.detail}]` : ''}`);
// A Trip prep row: its day from today, its trip, its leg where it names one, and its gaps.

// A confirmed trip with nothing to ask: paid, its itinerary in, a bus on it and times in.
const bus = { leg: 'outbound', bus_id: 1 };
const good = {
  id: 'a', trip_type: 'round_trip', confirmed: true, quoted_price: 1000, date_paid: day(-1), created_at: ago(1),
  start_date: day(20), end_date: day(20), bus_count: 1, trip_assignments: [bus],
  trip_documents: [{ label: 'Itinerary' }], trip_stops: [{ arrive: '08:00' }], trip_updates: [],
};
const full = { busesNeeded: 1, busesAssigned: 1, busesShort: 0, seatsOpen: 0, seats: 1, unconfirmed: 0 };
const facts = { factsOf: () => full, contactOf: () => true };

expect('a trip waiting on nothing gives no row', said(rows([good], facts)), []);

expect('a quiet unconfirmed trip asks for a follow-up, with how long it has been quiet',
  said(rows([{ ...good, confirmed: false, created_at: ago(10) }], facts)),
  ['follow-up:a Trip unconfirmed [10d]']);

expect('a cancelled trip and a placeholder give no row',
  said(rows([{ ...good, confirmed: false, created_at: ago(10), cancelled_at: ago(1) },
    { ...good, confirmed: false, created_at: ago(10), trip_bar_color: 'amber', trip_assignments: [], trip_stops: [] }], facts)),
  []);

expect('a confirmed trip within 30 days with a leg short of a bus says so, and not past 30',
  said(rows([{ ...good, bus_count: 2 }, { ...good, id: 'b', bus_count: 2, start_date: day(31), end_date: day(31) }], facts)),
  ['short:a:l1 Short of vehicles [1 of 2]']);

expect('an unconfirmed trip short of a bus is not a Short row',
  said(rows([{ ...good, confirmed: false, trip_assignments: [] }], facts)), []);

expect('a split trip names the leg that is short',
  rows([{ ...good, trip_type: 'dropoff_pickup', return_start_date: day(22), return_bus_count: 1 }], facts)
    .map(r => [r.key, r.legName, r.day]),
  [['short:a:l2', 'Pickup', day(22)]]);

expect('a confirmed trip within a week with no times says so, and not past a week',
  said(rows([{ ...good, start_date: day(7), end_date: day(7), trip_stops: [{ arrive: null }] },
    { ...good, id: 'b', start_date: day(8), end_date: day(8), trip_stops: [] }], facts)),
  ['times:a:l1 No times']);

expect('a split trip dropped off with times and picked up in two days with none names the pickup',
  rows([{ ...good, trip_type: 'dropoff_pickup', start_date: day(-5), end_date: day(-5), return_start_date: day(2),
    return_bus_count: 1, trip_assignments: [bus, { leg: 'return', bus_id: 1 }],
    trip_stops: [{ leg: 'outbound', arrive: '08:00' }, { leg: 'return', arrive: null }] }], facts)
    .map(r => [r.key, r.legName, r.day]),
  [['times:a:l2', 'Pickup', day(2)]]);

const soon = { ...good, start_date: day(1), end_date: day(1) };
expect('a leg leaving tomorrow with a seat open and no contact asks for the contact as missing and the seat as leaving soon, and nothing from Paperwork',
  said(rows([soon], { factsOf: () => ({ ...full, seatsOpen: 1, seats: 0 }), contactOf: () => false })),
  ['missing:a:l1 Trip contact missing', 'leaving:a:l1 1 seat open']);

expect('a leg leaving in three days is not leaving soon, but its missing contact is asked for',
  said(rows([{ ...good, start_date: day(3), end_date: day(3) }], { factsOf: () => ({ ...full, seatsOpen: 1 }), contactOf: () => false })),
  ['missing:a:l1 Trip contact missing']);

expect('a missing contact is asked for from 30 days out, not 31',
  [30, 31].map(n => said(rows([{ ...good, start_date: day(n), end_date: day(n) }], { factsOf: () => full, contactOf: () => false }))),
  [['missing:a:l1 Trip contact missing'], []]);

const clash = ['Bus 897: On trip Austin', 'Rigo: Time off'];
expect('a leg within 30 days with something in its way is a Clash row, whatever its confirmation',
  said(rows([good, { ...good, id: 'b', confirmed: false, quoted_price: null, created_at: ago(0) }], { ...facts, factsOf: () => ({ ...full, clashes: clash }) }))
    .filter(r => r.startsWith('clash')),
  ['clash:a:l1 Bus 897: On trip Austin · Rigo: Time off', 'clash:b:l1 Bus 897: On trip Austin · Rigo: Time off']);
expect('a clash past 30 days, or on a placeholder, gives no row',
  said(rows([{ ...good, start_date: day(31), end_date: day(31) }, { ...good, id: 'p', confirmed: false, trip_bar_color: 'amber' }],
    { ...facts, factsOf: () => ({ ...full, clashes: clash }) })), []);
expect('leaving soon leaves out a clash the Clash row already says',
  said(rows([soon], { factsOf: () => ({ ...full, clashes: clash }), contactOf: () => true })),
  ['clash:a:l1 Bus 897: On trip Austin · Rigo: Time off']);

expect('a driver who declined and a change to tell are each a row, and leaving soon leaves them out',
  said(rows([soon], { factsOf: () => ({ ...full, unconfirmed: 1, declined: [{ name: 'Ana' }], toTell: [{ name: 'Rigo', lines: ['Bus: 470 → 763'] }] }), contactOf: () => true }))
    .map(r => r.split(' ')[0]),
  ['declined:a:l1', 'tell:a:l1', 'leaving:a:l1']);
const alerts = (trips, factsOf) => [...window.SchedulerToDo.driverAlerts(trips.map(withLegs), { factsOf })]
  .map(([id, list]) => [id, list.map(x => `${x.kind}:${x.trip.id}:${x.leg}${x.lines.length ? ` ${x.lines.join('; ')}` : ''}`)]);
expect('each driver\'s legs within 30 days to tell of a change, and within two days still to send, by driver id',
  alerts([good, { ...good, id: 'far', start_date: day(40), end_date: day(40) }, { ...good, id: 'b', start_date: day(1), end_date: day(1) }],
    (t, leg) => (t.id === 'far' ? { toTell: [{ driverId: 9, lines: ['x'] }] }
      : { toTell: t.id === 'a' ? [{ driverId: 7, lines: ['Bus: 470 → 763'] }] : [], notSent: [{ driverId: 8 }, { driverId: 7 }] })),
  [['7', ['unsent:b:l1', 'tell:a:l1 Bus: 470 → 763']], ['8', ['unsent:b:l1']]]);
expect('a cancelled trip asks nothing of its drivers',
  alerts([{ ...good, cancelled_at: ago(1) }], () => ({ notSent: [{ driverId: 8 }] })), []);

expect('leaving soon leaves out what the follow-up and Short rows already say',
  said(rows([{ ...soon, confirmed: false, trip_assignments: [], trip_documents: [] },
    { ...soon, id: 'b', bus_count: 2 }],
  { factsOf: t => ({ ...full, busesNeeded: t.bus_count, busesAssigned: (t.trip_assignments || []).length, unconfirmed: 1 }), contactOf: () => true })),
  ['leaving:a:l1 Vehicle not assigned (0 of 1) · 1 driver not confirmed',
    'follow-up:a Trip unconfirmed · Itinerary missing [1d]',
    'short:b:l1 Short of vehicles [1 of 2]',
    'leaving:b:l1 1 driver not confirmed']);

/* The bar of places counts with only the files it names, in that order, so
   each is loaded here alone: a file renamed or one that needs another loads
   nothing and the dot would never show. The three reads are stand-ins. */
const bar = {};
const named = [...readFileSync(new URL('../place-bar.js', import.meta.url), 'utf8').matchAll(/\['(Scheduler\w+)', '([\w-]+\.js)'\]/g)];
for (const [, , file] of named) runInNewContext(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), { window: bar });
expect('every file the bar of places fetches gives the name it is fetched for', named.filter(([, name]) => !bar[name]).map(m => m[1]), []);
bar.SchedulerWaiting.read = async () => [{ bus_free: true }, { bus_free: false }];
const answers = {
  to_dos: [{ due_on: day(-1) }, { due_on: day(0) }, { due_on: day(1) }],
  trips: [{ ...good, id: 'asks', confirmed: false, start_date: day(3), end_date: day(3) }, { ...good, id: 'far', confirmed: false, start_date: day(20), end_date: day(20) }].map(withLegs),
  settings: [],
};
const asking = table => { const q = new Proxy({}, { get: (_, key) => (key === 'then' ? done => done({ data: answers[table], error: null }) : () => q) }); return q; };
expect('due is a task of today or past, a customer whose days have a vehicle free, and a trip within a week still waiting on its customer',
  await bar.SchedulerToDoDue.read({ from: asking }), { tasks: 2, waiting: 1, followUps: 1, total: 4 });

console.log(failed ? `\n  ${failed} to-do case(s) failed` : '\n  to-do: every case passed');
process.exit(failed ? 1 : 0);
