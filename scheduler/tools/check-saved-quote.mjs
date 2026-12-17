// Runs saved-quote.js, the printed quote's lines, against sample trips and
// fails when a rental stops naming what it rents: Van Rental and the van's own
// seats where every vehicle on its leg is a van, or the trip asks for a van
// and has none yet, a leg's one type by name, as Coach Rental, and Vehicle
// Rental on a line whose vehicles are of no one type.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
const context = { window };
for (const file of ['past-midnight.js', 'trip-shape.js', 'quote-text.js', 'saved-quote.js']) {
  runInNewContext(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), context);
}
const { lines } = window.SchedulerSavedQuote;

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

const trip = {
  trip_type: 'round_trip', destination: 'Brownsville, TX', start_date: '2026-12-17', end_date: '2026-12-17',
  trip_legs: [{ id: 'leg', leg: 'outbound', kind: 'round_trip', start_date: '2026-12-17', end_date: '2026-12-17', bus_count: 1,
    trip_routes: [{ id: 'route', position: 1 }] }],
  trip_stops: [
    { route_id: 'route', type: 'pickup', position: 0, address: '700 Convention Center Blvd, McAllen, Texas 78501' },
    { route_id: 'route', type: 'stop', position: 1, depart_prev: '09:30' },
    { route_id: 'route', type: 'return', position: 2, depart_prev: '13:30' },
  ],
  trip_quote_lines: [{ position: 0, kind: 'rental', item: 'Bus Rental', description: null, quantity: 1, cost: 700, amount: 700 }],
};
const rental = t => lines(t)[0];
const head = t => [rental(t).item, rental(t).desc.split('\n')[0]];

expect('a van\'s rental is Van Rental and names the van\'s seats',
  head({ ...trip, vehicle_type: 'Van', trip_assignments: [{ route_id: 'route', vehicle_type: 'Van', buses: { type: 'Van', capacity: 15 } }] }),
  ['Van Rental', '15 seats · Round trip']);
expect('a trip asking for a van with none assigned yet is Van Rental with no seats',
  head({ ...trip, vehicle_type: 'Van', trip_assignments: [] }), ['Van Rental', 'Round trip']);
expect('a coach\'s rental is Coach Rental at 52 seats, by its vehicle\'s type',
  head({ ...trip, vehicle_type: null, trip_assignments: [{ route_id: 'route', vehicle_type: null, buses: { type: 'Coach', capacity: 56 } }] }),
  ['Coach Rental', '52 seats · Round trip']);
expect('a rental with no vehicle and no type is Vehicle Rental',
  head({ ...trip, vehicle_type: null, trip_assignments: [] })[0], 'Vehicle Rental');
expect('a leg of a van and a coach is a Vehicle Rental',
  head({ ...trip, vehicle_type: null, trip_legs: [{ ...trip.trip_legs[0], bus_count: 2 }], trip_assignments: [
    { route_id: 'route', buses: { type: 'Van', capacity: 15 } }, { route_id: 'route', buses: { type: 'Coach', capacity: 52 } }] })[0],
  'Vehicle Rental');
expect('a rental given its type is named by it, and Self-Drive before it',
  [window.SchedulerQuoteText.rentalItem(null, { type: 'Coach' }), window.SchedulerQuoteText.rentalItem(null, { selfDrive: true, type: 'SUV' })],
  ['Coach Rental', 'Self-Drive SUV Rental']);
expect('typed words are printed as typed, under the van\'s Item',
  (t => [rental(t).item, rental(t).desc])({ ...trip, vehicle_type: 'Van', trip_assignments: [{ route_id: 'route', buses: { type: 'Van', capacity: 15 } }],
    trip_quote_lines: [{ ...trip.trip_quote_lines[0], description: 'Dec 17 shuttle' }] }),
  ['Van Rental', 'Dec 17 shuttle']);

console.log(failed ? `\n  ${failed} failed` : '\n  saved quote: every rental names what it rents');
process.exit(failed ? 1 : 0);
