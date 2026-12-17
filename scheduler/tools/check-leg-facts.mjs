// Runs leg-facts.js's seat count against invented legs: the seats a leg's
// buses have between them, and when the passengers are more than that; and
// what a leg with a bus a partner covers asks for.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
for (const f of ['../requirements.js', '../leg-facts.js', '../trip-shape.js', '../past-midnight.js', '../week.js']) runInNewContext(readFileSync(new URL(f, import.meta.url), 'utf8'), { window });
const { seatsOf, overSeats, dayContactsOf, dayOfContact, crewOf, factsOf } = window.SchedulerLegFacts;

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

const buses = new Map([['b56', { capacity: 56 }], ['b36', { capacity: 36 }], ['bx', { capacity: null }]]);
const trip = (...ids) => ({ trip_assignments: ids.map(bus_id => ({ leg: 'outbound', bus_id })) });

expect('a leg\'s seats are its buses\' seats added up', seatsOf(trip('b56', 'b36'), 'outbound', buses), 92);
expect('a vehicle with no bus yet leaves the leg uncounted', seatsOf(trip('b56', null), 'outbound', buses), null);
expect('a bus with its seats unrecorded leaves the leg uncounted', seatsOf(trip('b56', 'bx'), 'outbound', buses), null);
expect('a leg with no vehicles is uncounted', seatsOf(trip(), 'outbound', buses), null);
expect('the other leg\'s buses are not counted', seatsOf({ trip_assignments: [{ leg: 'return', bus_id: 'b56' }] }, 'outbound', buses), null);
expect('more passengers than seats is said in words', overSeats(60, 56), '60 passengers and 56 seats');
expect('as many as the seats fit', overSeats(56, 56), null);
expect('no headcount or no count of seats says nothing', [overSeats(null, 56), overSeats(0, 56), overSeats(60, null)], [null, null, null]);

// A split trip's day-of contacts, read with its legs and contact list by the leg's id or its old word.
const split = { trip_type: 'dropoff_pickup', start_date: '2026-10-13', end_date: '2026-10-13', return_start_date: '2026-10-15', return_end_date: '2026-10-15' };
const listed = { ...split, trip_legs: [{ id: 'l1', leg: 'outbound', start_date: '2026-10-13', end_date: '2026-10-13', trip_routes: [] },
  { id: 'l2', leg: 'return', start_date: '2026-10-15', end_date: '2026-10-15', trip_routes: [] }],
  trip_contacts: [{ id: 'c2', position: 2, name: 'Luis', leg_id: 'l2' }, { id: 'c1', position: 1, name: 'Ana', phone: '9565550101', leg_id: null }] };
const names = list => list.map(c => c.name);
expect('a leg\'s contacts come from the list, the leg named by its id or its old word, and a trip read without the list has none',
  [names(dayContactsOf(listed, 'l1')), names(dayContactsOf(listed, 'l2')), names(dayContactsOf(listed, 'return')), names(dayContactsOf(split, 'outbound'))],
  [['Ana'], ['Luis'], ['Luis'], []]);
expect('a leg with none of its own takes the first leg\'s, and the contact is the first',
  [names(dayContactsOf({ ...listed, trip_contacts: listed.trip_contacts.slice(1) }, 'l2')), dayOfContact(listed, 'l1')?.phone, dayOfContact(listed)?.name],
  [['Ana'], '9565550101', 'Ana']);

// A leg of three buses: one of ours with a driver, one a partner covers and confirmed with its price, one a partner covers and has not.
const partnersById = new Map([['p1', { id: 'p1', name: 'Valley Coaches' }], ['p2', { id: 'p2', name: 'Delta Lines' }]]);
const coveredTrip = { start_date: '2026-11-20', end_date: '2026-11-20', bus_count: 3, trip_type: 'round_trip', trip_reqs: { fuelCard: true },
  trip_assignments: [
    { id: 'a1', leg: 'outbound', bus_id: 'b56', fuel_card_number: '4410', trip_drivers: [{ driver_id: 'd1', role: 'driver', pay: 300 }] },
    { id: 'a2', leg: 'outbound', bus_id: null, partner_id: 'p1', partner_confirmed: true, partner_price: 2400, trip_drivers: [] },
    { id: 'a3', leg: 'outbound', bus_id: null, partner_id: 'p2', partner_confirmed: false, partner_price: null, trip_drivers: [] }] };
const covered = factsOf(coveredTrip, 'outbound', { busesById: buses, partnersById });
expect('a bus a partner covers has no crew, so no seat open', crewOf(coveredTrip, coveredTrip.trip_assignments[1], new Map()), []);
expect('a covered bus counts as assigned and opens no seat',
  [covered.busesNeeded, covered.busesAssigned, covered.seatsOpen, covered.seats], [3, 3, 0, 1]);
expect('the leg says how many buses partners cover and how many are ours, and asks no fuel card of theirs',
  [covered.covered, covered.ours, covered.fuelCardsLeft], [2, 1, 0]);
expect('each partner not confirmed and each with no price is named',
  [covered.partnersUnconfirmed, covered.partnerPricesLeft], [['Delta Lines'], ['Delta Lines']]);
expect('a partner the page did not read is still named as a partner',
  factsOf(coveredTrip, 'outbound', { busesById: buses }).partnersUnconfirmed, ['A partner']);

// A leg of three buses and one co-driver, seated on the first and also on the other two.
const sharedTrip = { start_date: '2026-11-20', end_date: '2026-11-20', bus_count: 3, trip_type: 'round_trip',
  trip_assignments: [
    { id: 's1', leg: 'outbound', bus_id: 'b56', active_roles: ['driver', 'co-driver'], trip_drivers: [
      { driver_id: 'd1', role: 'driver', pay: 300 }, { driver_id: 'd9', role: 'co-driver', pay: null, also_on: ['s2', 's3'] }] },
    { id: 's2', leg: 'outbound', bus_id: 'b36', active_roles: ['driver'], trip_drivers: [{ driver_id: 'd2', role: 'driver', pay: 300 }] },
    { id: 's3', leg: 'outbound', bus_id: 'bx', active_roles: ['driver', 'co-driver'], trip_drivers: [{ driver_id: 'd3', role: 'driver', pay: 300 }] }] };
const seatsOn = (i, opts) => crewOf(sharedTrip, sharedTrip.trip_assignments[i], new Map(), null, opts)
  .map(c => [c.role, c.driverId ?? null, c.rides?.id ?? null, !!c.needed]);
expect('a bus the co-driver rides draws them in its co-driver seat, from the bus their row is on',
  seatsOn(1, { riders: true }), [['driver', 'd2', null, false], ['co-driver', 'd9', 's1', false]]);
expect('and anything that counts rows does not see them there', seatsOn(1), [['driver', 'd2', null, false]]);
expect('a ridden bus with its co-driver seat still on shows no seat open', seatsOn(2), [['driver', 'd3', null, false]]);
expect('the co-driver may be in any bus they ride, from their own seat or a ridden one',
  [crewOf(sharedTrip, sharedTrip.trip_assignments[0], new Map()).find(c => c.driverId === 'd9').buses,
    crewOf(sharedTrip, sharedTrip.trip_assignments[2], new Map(), null, { riders: true }).find(c => c.driverId === 'd9').buses],
  [['b56', 'b36', 'bx'], ['b56', 'b36', 'bx']]);
const shared = factsOf(sharedTrip, 'outbound', { busesById: buses });
expect('the leg counts the co-driver once: one seat, one pay to set, one envelope',
  [shared.seats, shared.seatsOpen, shared.payLeft, shared.envelopesLeft], [4, 0, 1, 4]);

// Numbered reliefs, from the marks on the stops: Relief 1 off at Raymondville on the way out and on there on the way back.
{
  const { reliefPartsOf, seatRowsOf } = window.SchedulerLegFacts;
  const stops = (marks1, marks3) => [
    { id: 'p', route_id: 'r1', type: 'pickup', name: 'Yard', position: 0, relief_swaps: [] },
    { id: 's1', route_id: 'r1', type: 'stop', name: 'Raymondville, TX', arrive: '05:50:00', position: 1, relief_swaps: marks1 },
    { id: 's2', route_id: 'r1', type: 'stop', name: 'Paragon Casino Resort', arrive: '17:30:00', position: 2, relief_swaps: [] },
    { id: 's3', route_id: 'r1', type: 'stop', name: 'Raymondville, TX', arrive: '19:20:00', position: 3, relief_swaps: marks3 }];
  const one = { id: 't1', trip_stops: stops([{ relief: 1, swap: 'off' }], [{ relief: 1, swap: 'on' }]),
    trip_assignments: [{ id: 'a1', route_id: 'r1', leg: 'outbound', bus_id: 'b56', active_roles: ['driver'],
      trip_drivers: [{ id: 'x1', driver_id: 'd1', role: 'driver' }, { id: 'x2', driver_id: 'd7', role: 'relief', relief_number: 1, pay: 150 }] }] };
  expect('a mark with no vehicle is the route\'s one bus, and the swap time is the stop\'s arrival',
    reliefPartsOf(one).map(p => [p.relief, p.role, p.assign?.id, p.at, p.d?.id]),
    [[1, 'relief-start', 'a1', '05:50', 'x2'], [1, 'relief-end', 'a1', '19:20', 'x2']]);
  expect('the bus\'s seats show the relief at both ends, the row\'s own pay once',
    seatRowsOf(one, one.trip_assignments[0]).map(d => [d.role, d.driver_id, d.swap_at, d.swap_place, d.pay ?? null]),
    [['driver', 'd1', undefined, undefined, null], ['relief-start', 'd7', '05:50', 'Raymondville, TX', 150], ['relief-end', 'd7', '19:20', 'Raymondville, TX', null]]);
  expect('the crew shows Relief 1 at each end with the swap time',
    crewOf(one, one.trip_assignments[0], new Map()).map(c => [c.role, c.driverId, c.relief ?? null, c.swapAt ?? null]),
    [['driver', 'd1', null, null], ['relief-start', 'd7', 1, '05:50'], ['relief-end', 'd7', 1, '19:20']]);
  const two = { id: 't2', trip_stops: stops([{ relief: 1, swap: 'off', vehicle: 'a1' }], [{ relief: 1, swap: 'on', vehicle: 'a2' }, { relief: 2, swap: 'on' }]),
    trip_assignments: [
      { id: 'a1', route_id: 'r1', leg: 'outbound', bus_id: 'b56', trip_drivers: [{ id: 'x2', driver_id: 'd7', role: 'relief', relief_number: 1, pay: 150 }] },
      { id: 'a2', route_id: 'r1', leg: 'outbound', bus_id: 'b36', trip_drivers: [] }] };
  expect('on a route of two buses the relief gets off one and on the other, and a mark naming no bus names none',
    reliefPartsOf(two).map(p => [p.relief, p.role, p.assign?.id ?? null]), [[1, 'relief-start', 'a1'], [1, 'relief-end', 'a2'], [2, 'relief-end', null]]);
  expect('the second bus carries the part with no pay, pointing at the row',
    seatRowsOf(two, two.trip_assignments[1]).map(d => [d.role, d.driver_id, d.part_of ?? null, d.pay ?? null]), [['relief-end', 'd7', 'x2', null]]);
  const empty = { ...one, trip_assignments: [{ ...one.trip_assignments[0], trip_drivers: [{ id: 'x1', driver_id: 'd1', role: 'driver' }] }] };
  expect('a marked relief with nobody in it is a seat open',
    crewOf(empty, empty.trip_assignments[0], new Map()).filter(c => c.needed).map(c => [c.role, c.relief]), [['relief-start', 1], ['relief-end', 1]]);
  // A relief who only brings the bus to the pickup gets off there at its spot, when the bus is there.
  const atPickup = { ...one, trip_stops: [{ ...one.trip_stops[0], name: 'Lyford High School', spot: '06:15:00', relief_swaps: [{ relief: 1, swap: 'off' }] },
    ...one.trip_stops.slice(1).map(s => ({ ...s, relief_swaps: [] }))] };
  expect('a relief off at the pickup swaps at its spot',
    seatRowsOf(atPickup, atPickup.trip_assignments[0]).filter(d => d.relief_number).map(d => [d.role, d.driver_id, d.swap_at, d.swap_place]),
    [['relief-start', 'd7', '06:15', 'Lyford High School']]);
}

// Restroom is equipment, asked of a vehicle and held in `buses.equipment`,
// with no list saved as with one that names it.
{
  const { setRequirementList, isVehicleNeed, editableNeeds, shortfall, equipmentOf } = window.SchedulerLegFacts;
  setRequirementList([]);
  expect('restroom is a vehicle need with no list saved, and a new office is offered it',
    [isVehicleNeed('restroom'), editableNeeds().some(r => r.id === 'restroom')], [true, true]);
  expect('a vehicle without a restroom falls short of one, and one with it does not',
    [shortfall('restroom', { equipment: {} }), shortfall('restroom', { equipment: { restroom: true } })], ['Restroom needed', null]);
  setRequirementList([
    { id: 'sleeper', label: 'Sleeper', type: 'vehicle', sortOrder: 0 },
    { id: 'adaLift', label: 'ADA Lift', type: 'vehicle', sortOrder: 1 },
    { id: 'wifi', label: 'Wi-Fi', type: 'vehicle', icon: 'wifi', sortOrder: 3 },
    { id: 'restroom', label: 'Restroom', type: 'vehicle', sortOrder: 2 },
  ]);
  expect('a vehicle lists its sleeper and lift, then its equipment in the office\'s order, and one the list lost last',
    equipmentOf({ sleeper: true, ada_lift: true, equipment: { wifi: true, restroom: true, gone: true } }).map(e => e.label),
    ['Sleeper', 'ADA Lift', 'Restroom', 'Wi-Fi', 'gone']);
  expect('equipment with no drawing has none, so it shows its initial, and a vehicle with nothing lists nothing',
    [equipmentOf({ equipment: { restroom: true } })[0].icon, equipmentOf({ equipment: {} })], [null, []]);
}

console.log(failed ? `\n  ${failed} fault(s) in leg facts` : '\n  leg facts: every case passed');
process.exit(failed ? 1 : 0);
