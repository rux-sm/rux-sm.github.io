// Runs clashes.js, what stands in a bus's or a driver's way on a leg,
// against invented trips: a trip on the same days, time off, days out, a
// trip the day before or after and the rest between, the order drivers are
// asked in and picked in, a licence or medical card that runs out, two
// drivers kept apart on one trip, and allowed on one, and a bus a partner
// covers whose partner is Inactive or lacks a paper it must hold, and the
// part of a leg a relief driver works.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
for (const f of ['../billing.js', '../requirements.js', '../leg-facts.js', '../trip-shape.js', '../past-midnight.js', '../week.js', '../clashes.js']) {
  runInNewContext(readFileSync(new URL(f, import.meta.url), 'utf8'), { window, Intl, Date });
}
const { REST_HOURS, restBetween, seatRange, fitFor, rankDrivers, autoPicks, cardLapse, paperLapse, standing, apartPairs } = window.SchedulerClashes;
const { legsOf } = window.SchedulerWeek;

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

/* A trip of one leg: its dates, the yard out and back, and its buses, each
   [assignment id, bus id, driver ids...]. */
let made = 0;
function trip({ from, to = from, out = '08:00', back = '18:00', dest = `Trip ${++made}`, buses = [] }) {
  return {
    id: `t-${dest}`, destination: dest, start_date: from, end_date: to, trip_type: 'round_trip',
    trip_stops: [
      { leg: 'outbound', position: 0, type: 'pickup', depart_prev: out },
      { leg: 'outbound', position: 1, type: 'return', depart_prev: back, arrive: back },
    ],
    trip_assignments: buses.map(([id, bus, ...drivers]) => ({
      id, bus_id: bus, leg: 'outbound', active_roles: null,
      trip_drivers: drivers.map((d, i) => ({ driver_id: d, role: i ? 'co_driver' : 'driver' })),
    })),
  };
}
const legOf = t => legsOf(t)[0];
const fit = (trips, range, { off = [], oos = [], skip = {} } = {}) => fitFor({ trips, off, oos }, range, skip);
const said = (map, id) => map.get(id) ?? [];

// The leg every case asks about: Wednesday 14 October, 8 to 6.
const mine = legOf(trip({ from: '2026-10-14', dest: 'Mine' }));

// ── what is in the way ──────────────────────────────────────────────────────
let f = fit([trip({ from: '2026-10-13', to: '2026-10-15', dest: 'Austin', buses: [['a1', 'b1', 'd1', 'd2']] })], mine);
expect('a trip over the same days takes its bus and both drivers',
  [said(f.buses, 'b1'), said(f.drivers, 'd1'), said(f.drivers, 'd2')],
  [['On trip Austin'], ['On trip Austin'], ['On trip Austin']]);
f = fit([], mine, { off: [{ driver_id: 'd3', start_date: '2026-10-14', end_date: '2026-10-16' }],
  oos: [{ bus_id: 'b4', start_date: '2026-10-10', end_date: '2026-10-14' }] });
expect('time off takes a driver and days out a bus', [said(f.drivers, 'd3'), said(f.buses, 'b4')], [['Time off'], ['Out of service']]);
f = fit([trip({ from: '2026-10-14', dest: 'Austin', buses: [['a1', 'b1', 'd1']] })], mine, { skip: { tripId: 't-Austin' } });
expect('the trip being edited is left out', [f.buses.size, f.drivers.size], [0, 0]);
f = fit([trip({ from: '2026-10-14', dest: 'Austin', buses: [['a1', 'b1', 'd1'], ['a2', 'b2', 'd2']] })], mine, { skip: { assignmentId: 'a1' } });
expect('the bar\'s own bus is left out, and the trip\'s other bus is not', [said(f.buses, 'b1'), said(f.buses, 'b2')], [[], ['On trip Austin']]);
const early = (back, id = 'a1') => { const t = trip({ from: '2026-10-12', to: '2026-10-16', dest: 'Austin', buses: [['a1', 'b1', 'd1'], ['a2', 'b2', 'd2']] });
  t.trip_assignments.find(a => a.id === id).actual_yard_return_at = back; return t; };
f = fit([early('2026-10-13T23:00:00Z')], mine);
expect('a bus really back the day before is free with its driver, rested by the clock, and the trip\'s other bus is not',
  [said(f.buses, 'b1'), said(f.drivers, 'd1'), said(f.near, 'd1').length + said(f.rested, 'd1').length, said(f.buses, 'b2')], [[], [], 1, ['On trip Austin']]);
f = fit([early('2026-10-14T18:00:00Z')], mine);
expect('a bus back later on the day asked is still taken', said(f.buses, 'b1'), ['On trip Austin']);
f = fit([early('2026-10-01T18:00:00Z')], mine);
expect('a return from before the leg began frees nothing', said(f.buses, 'b1'), ['On trip Austin']);
window.SchedulerCloseOut = { returnOf: () => null };
f = fit([early('2026-10-13T23:00:00Z')], mine);
expect('a bus the board has out again is taken, whatever is stored', said(f.buses, 'b1'), ['On trip Austin']);
delete window.SchedulerCloseOut;
expect('an early bus is not in the way of itself on the trip it ran', standing(early('2026-10-13T23:00:00Z'), 'outbound', { trips: [trip({ from: '2026-10-14', dest: 'Next', buses: [['a9', 'b1', 'd1']] })], off: [], oos: [] }).filter(c => c.assignmentId === 'a1' && c.what.startsWith('On trip')), []);
const noCo = trip({ from: '2026-10-14', dest: 'Austin', buses: [['a1', 'b1', 'd1', 'd2']] });
noCo.trip_assignments[0].active_roles = ['driver:confirmed'];
f = fit([noCo], mine);
expect('a driver in a role turned off is not on the trip', [said(f.drivers, 'd1'), said(f.drivers, 'd2')], [['On trip Austin'], []]);

// ── the day before and the day after ────────────────────────────────────────
f = fit([trip({ from: '2026-10-13', back: '18:00', dest: 'Dallas', buses: [['a1', 'b1', 'd1']] })], mine);
expect('a trip back the evening before with enough rest is back-to-back, said with its rest, and warns of nothing',
  [f.buses.size, said(f.rested, 'd1'), said(f.near, 'd1')], [0, ['Back-to-back with Dallas, 14h rest'], []]);
f = fit([trip({ from: '2026-10-13', back: '23:30', dest: 'Dallas', buses: [['a1', 'b1', 'd1']] })], mine);
expect('back late the night before is under the rest a driver needs, and warns', [said(f.near, 'd1'), said(f.rested, 'd1')],
  [['Back-to-back with Dallas, 8.5h rest'], []]);
f = fit([trip({ from: '2026-10-15', out: '05:00', dest: 'Waco', buses: [['a1', 'b1', 'd1']] })], mine);
expect('a trip leaving early the morning after is back-to-back too, with enough rest', [said(f.rested, 'd1'), said(f.near, 'd1')],
  [['Back-to-back with Waco, 11h rest'], []]);
f = fit([trip({ from: '2026-10-13', back: null, dest: 'Dallas', buses: [['a1', 'b1', 'd1']] })], mine);
expect('a rest that cannot be told warns', [said(f.near, 'd1'), said(f.rested, 'd1')], [['Back-to-back with Dallas, rest unknown'], []]);

// ── by the clock ────────────────────────────────────────────────────────────
const on14 = (out, back, dest) => trip({ from: '2026-10-14', out, back, dest, buses: [['a1', 'b1', 'd1']] });
const sits = t => { const r = fit([t], mine); return r.buses.size ? 'clash' : said(r.near, 'd1')[0] ?? said(r.rested, 'd1')[0] ?? 'free'; };
expect('a run that morning, back before this one leaves, is back-to-back, not a clash',
  sits(on14('05:00', '07:30', 'School')), 'Back-to-back with School, 0.5h rest');
expect('a run that evening, leaving after this one is back, is back-to-back', sits(on14('19:00', '23:00', 'Game')), 'Back-to-back with Game, 1h rest');
expect('a run in the middle of the day clashes', sits(on14('12:00', '15:00', 'Lunch')), 'clash');
expect('a run that day with no times clashes, because unknown is not fine', sits(on14(null, null, 'Unknown')), 'clash');
expect('a two-day trip back the morning this one leaves, before it leaves, is back-to-back',
  sits(trip({ from: '2026-10-13', to: '2026-10-14', back: '07:00', dest: 'Houston', buses: [['a1', 'b1', 'd1']] })), 'Back-to-back with Houston, 1h rest');
expect('the same trip back after this one leaves clashes',
  sits(trip({ from: '2026-10-13', to: '2026-10-14', back: '09:00', dest: 'Houston', buses: [['a1', 'b1', 'd1']] })), 'clash');
expect('a trip leaving the evening this one is back, after it is back, is back-to-back',
  sits(trip({ from: '2026-10-14', to: '2026-10-16', out: '20:00', dest: 'Denver', buses: [['a1', 'b1', 'd1']] })), 'Back-to-back with Denver, 2h rest');
expect('a trip over a day this one runs through, past its edges, clashes',
  sits(trip({ from: '2026-10-12', to: '2026-10-16', dest: 'Denver', buses: [['a1', 'b1', 'd1']] })), 'clash');

// ── who to ask ──────────────────────────────────────────────────────────────
const D = (id, priority, extra = {}) => ({ id, name: id, priority, ...extra });
f = fit([
  trip({ from: '2026-10-14', dest: 'Austin', buses: [['a1', 'b1', 'busy']] }),
  trip({ from: '2026-10-13', back: '23:30', dest: 'Dallas', buses: [['a2', 'b2', 'tight']] }),
  trip({ from: '2026-10-13', back: '17:00', dest: 'Tyler', buses: [['a3', 'b3', 'rested']] }),
  trip({ from: '2026-10-01', to: '2026-10-03', dest: 'Laredo', buses: [['a4', 'b4', 'worked']] }),
], mine);
const ranked = rankDrivers([D('busy', 1), D('tight', 1), D('rested', 1), D('worked', 1), D('free', 1), D('later', 2)], f);
expect('free first, by priority, then a rested back-to-back, then a tight one; the day-counted last in their tier',
  ranked.map(r => r.d.id), ['free', 'worked', 'rested', 'tight', 'later', 'busy']);
expect('a driver\'s days in the last four weeks are counted', ranked.find(r => r.d.id === 'worked').days, 3);
expect('only the back-to-back short of rest warns; the rested one is said without a warning',
  ['rested', 'tight'].map(id => { const r = ranked.find(x => x.d.id === id); return [r.near, r.rested]; }),
  [['', 'Back-to-back with Tyler, 15h rest'], ['Back-to-back with Dallas, 8.5h rest', '']]);
expect('an automatic pick takes every free driver with no trip beside first, then a rested one, never a tight or busy one',
  autoPicks(ranked).map(r => r.d.id), ['free', 'worked', 'later', 'rested']);

const lapsed = rankDrivers([D('lapsed', 1, { license_exp: '2026-10-01' }), D('ok', 2)], fit([], mine));
expect('a card that runs out before the leg ends is said in words',
  lapsed.map(r => [r.d.id, r.lapse]), [['lapsed', 'Licence expired Oct 1, 2026'], ['ok', '']]);
expect('and that driver is never picked automatically, though a person still can', autoPicks(lapsed).map(r => r.d.id), ['ok']);
expect('with no leg read yet, nothing is said of a card', rankDrivers([D('lapsed', 1, { license_exp: '2026-10-01' })], null)[0].lapse, '');

// A leg out of the yard at 11:46 PM on Tuesday for Wednesday, as the bar marks −1.
const nightOut = t => ({ ...t, trip_stops: [
  { leg: 'outbound', position: 0, type: 'pickup', depart_prev: '23:46', depart_prev_date: '2026-10-13', spot: '00:05', spot_date: '2026-10-14' },
  { leg: 'outbound', position: 1, type: 'return', depart_prev: '18:00', arrive: '18:00' }] });
const lateMine = legOf(nightOut(trip({ from: '2026-10-14', dest: 'Late' })));
expect('a leg out after the night hour the evening before takes only its own day', [lateMine.from, lateMine.departDays], ['2026-10-14', 1]);
f = fit([trip({ from: '2026-10-13', out: '06:00', back: '13:00', dest: 'Early', buses: [['a1', 'b1', 'd1']] }),
  trip({ from: '2026-10-13', out: '15:00', back: '23:55', dest: 'Evening', buses: [['a2', 'b2', 'd2']] })], lateMine);
expect('the evening before is free for a trip back before it leaves, with the rest counted to it, and one still out is a clash',
  [said(f.buses, 'b1'), said(f.rested, 'd1'), said(f.buses, 'b2'), said(f.drivers, 'd2')],
  [[], ['Back-to-back with Early, 10.8h rest'], ['On trip Evening'], ['On trip Evening']]);

// ── rest ────────────────────────────────────────────────────────────────────
const leg = (from, to, depart, back, backDays = 0) => ({ from, to, depart, back, backDays });
expect('rest is from the yard return to the next departure', restBetween(leg('2026-10-13', '2026-10-13', '08:00', '20:00'), leg('2026-10-14', '2026-10-14', '06:00', '18:00')), 10);
expect('a return past midnight is on the day after the leg\'s last', restBetween(leg('2026-10-12', '2026-10-13', '08:00', '01:00', 1), leg('2026-10-14', '2026-10-14', '06:00', '18:00')), 5);
expect('a missing time is unknown', restBetween(leg('2026-10-13', '2026-10-13', '08:00', null), mine), null);
expect('a departure the evening before the leg, its −1, is on that evening',
  restBetween(leg('2026-10-13', '2026-10-13', '06:00', '13:30'), { ...leg('2026-10-14', '2026-10-14', '23:30', '18:00'), departDays: 1 }), 10);
expect('the rest a driver needs is ten hours', REST_HOURS, 10);

// ── cards ───────────────────────────────────────────────────────────────────
const lapse = (lic, med) => cardLapse({ license_exp: lic, med_card_expiry: med }, mine);
expect('a card lasting the trip says nothing', lapse('2027-01-01', '2026-10-14'), '');
expect('a card out before the trip has expired', lapse('2026-10-01', null), 'Licence expired Oct 1, 2026');
expect('both cards are said', lapse('2026-10-01', '2026-10-13').split(' · ').length, 2);
expect('no date on file says nothing', lapse(null, ''), '');

// ── the standing rule ───────────────────────────────────────────────────────
const saved = trip({ from: '2026-10-14', dest: 'Saved', buses: [['s1', 'b1', 'd1', 'd2']] });
const read = {
  busesById: new Map([['b1', { number: '897' }]]),
  driversById: new Map([['d1', { name: 'Rigoberto Gomez', short_name: 'Rigo', status: 'active', license_exp: '2026-10-10' }],
    ['d2', { name: 'Ana Ruiz', status: 'inactive' }]]),
};
const around = { trips: [saved, trip({ from: '2026-10-14', out: '12:00', back: '15:00', dest: 'Lunch', buses: [['x1', 'b1', 'd9']] })],
  off: [{ driver_id: 'd1', start_date: '2026-10-14', end_date: '2026-10-14' }], oos: [] };
expect('a saved leg says each thing in its way, by the bus\'s number and the driver\'s name',
  standing(saved, 'outbound', around, read).map(c => c.words),
  ['Vehicle 897: On trip Lunch', 'Rigo: Time off', 'Rigo: Licence expired Oct 10, 2026', 'Ana Ruiz: Inactive']);
expect('each thing names its assignment and driver', standing(saved, 'outbound', around, read).map(c => [c.assignmentId, c.driverId]),
  [['s1', null], ['s1', 'd1'], ['s1', 'd1'], ['s1', 'd2']]);
expect('what is in a driver\'s way has a few words for their seat, and a bus\'s has none', standing(saved, 'outbound', around, read).map(c => c.short ?? null),
  [null, 'Time off', 'Licence expired', 'Inactive']);
expect('a driver on another trip is double-booked', standing(saved, 'outbound', { trips: [saved, trip({ from: '2026-10-14', dest: 'Twice', buses: [['x2', 'b9', 'd2']] })], off: [], oos: [] },
  { ...read, driversById: new Map([['d2', { name: 'Ana Ruiz', status: 'active' }]]) }).map(c => [c.words, c.short]), [['Ana Ruiz: On trip Twice', 'Double-booked']]);
expect('a placeholder raises nothing on itself', standing({ ...saved, trip_bar_color: 'amber' }, 'outbound', around, read), []);
const blocking = { ...around, trips: [saved, { ...trip({ from: '2026-10-14', dest: 'Hold', buses: [['h1', 'b1']] }), trip_bar_color: 'amber' }], off: [] };
expect('and still stands in another trip\'s way', standing(saved, 'outbound', blocking, read).map(c => c.words)[0], 'Vehicle 897: On trip Hold');
expect('its own trip is never in its way', standing(saved, 'outbound', { trips: [saved], off: [], oos: [] }, { driversById: new Map() }), []);

// The same trips read with their legs: a leg is named by its id, and each vehicle is on its route's leg.
const shaped = t => ({ ...t, trip_legs: [{ id: `l-${t.id}`, leg: 'outbound', start_date: t.start_date, end_date: t.end_date, bus_count: 1,
  trip_routes: [{ id: `r-${t.id}`, position: 1 }] }],
trip_stops: t.trip_stops.map(x => ({ ...x, route_id: `r-${t.id}` })),
trip_assignments: t.trip_assignments.map(x => ({ ...x, route_id: `r-${t.id}`, leg: 'return' })) });
const shapedAround = { ...around, trips: around.trips.map(shaped) };
expect('a leg read with its legs says the same by its id or its old word, its vehicles found by their route',
  [standing(shaped(saved), `l-${saved.id}`, shapedAround, read).map(c => c.words), standing(shaped(saved), 'outbound', shapedAround, read).length],
  [['Vehicle 897: On trip Lunch', 'Rigo: Time off', 'Rigo: Licence expired Oct 10, 2026', 'Ana Ruiz: Inactive'], 4]);
expect('a leg the trip does not have stands in nothing\'s way', standing(shaped(saved), 'l-none', shapedAround, read), []);

// ── a bus a partner covers ──────────────────────────────────────────────────
const insurance = ends_on => ({ kind: 'Insurance certificate', held: ends_on !== undefined, ends_on: ends_on ?? null });
expect('a partner\'s paper is said when it is not on file or runs out before the leg ends, and nothing when it lasts or was not read',
  [paperLapse({ papers: [insurance('2027-03-01')] }, mine), paperLapse({ papers: [insurance()] }, mine),
    paperLapse({ papers: [insurance('2026-10-01')] }, mine), paperLapse({ papers: null }, mine), paperLapse(undefined, mine)],
  ['', 'Insurance certificate not on file', 'Insurance certificate expired Oct 1, 2026', '', '']);
const coveredSaved = { ...saved, trip_assignments: [{ id: 'c1', leg: 'outbound', bus_id: null, partner_id: 'p1', trip_drivers: [] }] };
const partnerRead = { ...read, partnersById: new Map([['p1', { name: 'Valley Coaches', status: 'inactive', papers: [insurance('2026-10-01')] }]]) };
expect('a covered bus stands in nothing\'s way but its partner\'s, by the partner\'s name',
  standing(coveredSaved, 'outbound', around, partnerRead).map(c => [c.assignmentId, c.partnerId, c.words]),
  [['c1', 'p1', 'Valley Coaches: Inactive'], ['c1', 'p1', 'Valley Coaches: Insurance certificate expired Oct 1, 2026']]);
expect('a partner the page did not read stands in nothing\'s way', standing(coveredSaved, 'outbound', around, read), []);

// ── kept apart ──────────────────────────────────────────────────────────────
// A pair is one row, the smaller id first: k1 and k2 are kept apart, read from both sides.
const K = (id, priority, extra = {}) => D(id, priority, { apart_with: [], apart_by: [], ...extra });
const pairWith = (allowed = []) => ({ apart_with: [{ id: 'pk', other_driver_id: 'k2', note: 'Not together', allowed }] });
const pairBy = (allowed = []) => ({ apart_by: [{ id: 'pk', driver_id: 'k1', note: 'Not together', allowed }] });
const k1 = K('k1', 1, { short_name: 'Kiko', ...pairWith() });
const k2 = K('k2', 1, { name: 'Karla', ...pairBy() });
const apartRanked = rankDrivers([k2, K('k3', 2)], fit([], mine), [k1]);
expect('a driver kept apart from one on the crew comes after every free driver who is not, said in words',
  apartRanked.map(r => [r.d.id, r.apart]), [['k3', ''], ['k2', 'Kept apart from Kiko']]);
expect('and is never picked automatically', autoPicks(apartRanked).map(r => r.d.id), ['k3']);
expect('the pair works both ways', rankDrivers([k1], null, [k2])[0].apart, 'Kept apart from Karla');
expect('with nobody kept apart on the crew nothing is said', rankDrivers([k1], null, [K('k3', 2)])[0].apart, '');
expect('a pair comes with its note', apartPairs(k1, [k2]).map(p => [p.pairId, p.other.id, p.note]), [['pk', 'k2', 'Not together']]);
expect('a pair the editor holds as allowed says nothing', rankDrivers([k1], null, [k2], 't-x', new Set(['pk']))[0].apart, '');
const apartRead = { busesById: new Map(), driversById: new Map([k1, k2, K('k3', 2)].map(d => [d.id, d])) };
const twoBuses = trip({ from: '2026-10-14', dest: 'Pair', buses: [['p1', 'b1', 'k1'], ['p2', 'b2', 'k2', 'k3']] });
expect('on two buses of one trip, each of the pair\'s seats says it',
  standing(twoBuses, 'outbound', { trips: [twoBuses], off: [], oos: [] }, apartRead).map(c => [c.assignmentId, c.words]),
  [['p1', 'Kiko: Kept apart from Karla'], ['p2', 'Karla: Kept apart from Kiko']]);
const allowedRead = { busesById: new Map(), driversById: new Map([
  K('k1', 1, { short_name: 'Kiko', ...pairWith([{ trip_id: 't-Pair' }]) }),
  K('k2', 1, { name: 'Karla', ...pairBy([{ trip_id: 't-Pair' }]) }), K('k3', 2)].map(d => [d.id, d])) };
expect('a pair allowed on the trip warns of nothing there',
  standing(twoBuses, 'outbound', { trips: [twoBuses], off: [], oos: [] }, allowedRead).map(c => c.words), []);
expect('and still warns on another trip', rankDrivers([allowedRead.driversById.get('k1')], null, [k2], 't-Other')[0].apart,
  'Kept apart from Karla');
// A split: the drop-off one way on the 14th, the pickup on the 17th, days apart.
const split = {
  ...trip({ from: '2026-10-14', to: '2026-10-17', dest: 'Split' }),
  trip_legs: [
    { id: 'l-out', leg: 'outbound', kind: 'one_way', start_date: '2026-10-14', end_date: '2026-10-14', bus_count: 1, trip_routes: [{ id: 'r-out', position: 1 }] },
    { id: 'l-back', leg: 'return', kind: 'round_trip', start_date: '2026-10-17', end_date: '2026-10-17', bus_count: 1, trip_routes: [{ id: 'r-back', position: 1 }] },
  ],
  trip_stops: [],
  trip_assignments: [
    { id: 'o1', bus_id: 'b1', leg: 'outbound', route_id: 'r-out', active_roles: null, trip_drivers: [{ driver_id: 'k1', role: 'driver' }] },
    { id: 'o2', bus_id: 'b1', leg: 'return', route_id: 'r-back', active_roles: null, trip_drivers: [{ driver_id: 'k2', role: 'driver' }] },
  ],
};
expect('legs of one trip days apart never meet, so they warn of nothing',
  standing(split, 'l-out', { trips: [split], off: [], oos: [] }, apartRead).map(c => c.words), []);

// ── a relief's part ─────────────────────────────────────────────────────────
const part = r => [r.from, r.to, r.depart, r.back, r.backDays];
const long = legOf(trip({ from: '2026-12-14', to: '2026-12-16', out: '03:30', back: '21:00' }));
expect('a relief at start drives two hours from the yard departure, on its first day',
  part(seatRange(long, 'relief-start')), ['2026-12-14', '2026-12-14', '03:30', '05:30', 0]);
expect('a relief at start with a swap time drives to it', part(seatRange(long, 'relief-start', '07:00')), ['2026-12-14', '2026-12-14', '03:30', '07:00', 0]);
expect('a relief at end drives the two hours before the yard return, on its last day',
  part(seatRange(long, 'relief-end')), ['2026-12-16', '2026-12-16', '19:00', '21:00', 0]);
const yardPickup = trip({ from: '2026-12-14', to: '2026-12-16', back: '21:00' });
yardPickup.trip_stops[0] = { leg: 'outbound', position: 0, type: 'pickup', depart_prev: null, spot: '03:15' };
expect('a leg whose pickup has no yard departure starts its relief at the spot',
  part(seatRange(legOf(yardPickup), 'relief-start')), ['2026-12-14', '2026-12-14', '03:15', '05:15', 0]);

// ── free by the day ─────────────────────────────────────────────────────────
for (const f of ['../vehicles.js', '../availability.js']) runInNewContext(readFileSync(new URL(f, import.meta.url), 'utf8'), { window, Intl, Date });
const freeOn = async (t, day) => {
  const rows = { buses: ['b1', 'b2'].map(id => ({ id, number: id, type: 'Coach', capacity: 56 })), drivers: ['d1', 'd2'].map(id => ({ id, name: id })), trips: [t],
    trip_assignments: t.trip_assignments.map(a => ({ ...a, trip_id: t.id })), bus_out_of_service: [], driver_time_off: [], settings: [] };
  const query = data => { const q = new Proxy({}, { get: (_, k) => (k === 'then' ? (...a) => Promise.resolve({ data, error: null }).then(...a) : () => q) }); return q; };
  const { free_buses, free_drivers } = await window.SchedulerAvailability.read({ from: table => query(rows[table]) }, { from: day });
  return [free_buses.map(b => b.id), free_drivers.map(d => d.id)];
};
expect('a bus back early is free with its driver from the next day, not on the day it is back, and its trip\'s other bus stays taken',
  [await freeOn(early('2026-10-13T23:00:00Z'), '2026-10-13'), await freeOn(early('2026-10-13T23:00:00Z'), '2026-10-14')], [[[], []], [['b1'], ['d1']]]);

console.log(failed ? `\n  ${failed} fault(s) in clashes` : '\n  clashes: every case passed');
process.exit(failed ? 1 : 0);
