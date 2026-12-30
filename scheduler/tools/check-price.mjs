// Runs connector/price.ts, what `price_trip` answers in the team chat and the
// Claude app, on invented places, customers and rates, with the pages' own
// quote formulas, and fails when a price stops being the Billing tab's for the
// same miles, or a place is guessed where more than one fits. The office's own
// rates are in the database and never here.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';

process.removeAllListeners('warning');
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const scratch = mkdtempSync(join(tmpdir(), 'check-price-'));
let price;
try {
  writeFileSync(join(scratch, 'price.mjs'), stripTypeScriptTypes(read('connector/price.ts')));
  price = await import(pathToFileURL(join(scratch, 'price.mjs')).href);
} finally { rmSync(scratch, { recursive: true, force: true }); }
const { priceTrip, wordsOf } = price;
const window = {};
for (const file of ['places.js', 'quote-formulas.js', 'quote-lines.js']) runInNewContext(read(file), { window });

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

// ── an invented office ──────────────────────────────────────────────────────
const at = (name, address, lat, lng) => ({ name, address, lat, lng });
const YARD = at('the yard', '1 Depot Road, Mapleton, TX 70001', 26, -98);
const SCHOOL = at('Elm High School', '20 Elm Street, Mapleton, TX 70001', 26.1, -98);
const PLACES = [SCHOOL,
  at('Fun Park North', '5 Ride Way, Northville, TX 70100', 30, -98), at('Fun Park East', '9 Ride Way, Eastburg, TX 70200', 28, -94),
  at('Near Fun Park Inn', '7 Ride Way, Northville, TX 70100', 30.02, -98), at('Northville, TX', 'Northville, TX', 30.1, -98),
  at('Old Fort', '1 Fort Road, Northville, TX 70100', 30.2, -98), at('OLD FORT', 'Fort Road, Northville, TX 70100', 30.21, -98)];
const CUSTOMERS = [
  { id: 'c1', name: 'Oak Church', short_name: null, no_usual_pickup: false, usual: at('Oak Church Hall', '3 Oak Street, Mapleton, TX 70001', 26.2, -98) },
  { id: 'c2', name: 'Pine Academy', short_name: null, no_usual_pickup: false, usual: null },
  { id: 'c3', name: 'Any Broker', short_name: null, no_usual_pickup: true, usual: null },
];
const MILEAGE = [{ id: 'reg', rate: 3, note: 'Regular', is_default: true }, { id: 'busy', rate: 3.5, note: 'Busy season', is_default: false }, { id: 'old', rate: 1, note: '', is_default: false }];
const NAMED = { trip_local_daily: 501, trip_extra_day: 203, trip_dead_miles: 1.11, driver_local_daily: 101, driver_short_first_day: 152,
  driver_extra_day: 103, driver_per_mile: 0.31, driver_per_mile_1k_one: 0.77, driver_per_mile_1k_two: 0.27, driver_meal_daily: 31, driver_relief_flat: 222 };
const has = (words, ...fields) => words.every(w => fields.some(f => f?.toLowerCase().includes(w.toLowerCase())));
const searched = [];
// 60 miles and an hour a degree, so a drive's miles and minutes are read off the points.
const deps = (over = {}) => ({
  yard: YARD,
  locations: async words => PLACES.filter(p => has(words, p.name, p.address)),
  customers: async words => CUSTOMERS.filter(c => has(words, c.name, c.short_name)),
  latestPickup: async c => (c.id === 'c1' ? null : { ...SCHOOL, trip_ref: '7' }),
  search: async (text, { town }) => (searched.push([text, town]), text === 'Faraway, TX' ? [at('Faraway', 'Faraway, TX', 31, -98)] : text.startsWith('44') ? [at('46 Low Road', '46 Low Road, Mapleton, TX 70001', 26.3, -98)] : []),
  drive: async (a, b) => { const d = Math.hypot(a.lat - b.lat, a.lng - b.lng); return { min: Math.round(d * 60), miles: Math.round(d * 600) / 10 }; },
  addressFits: window.SchedulerPlaces.addressFits,
  rates: { named: NAMED, mileage: MILEAGE, months: { 5: 'busy' }, slow: 0 },
  lines: window.SchedulerQuoteLines, tripQuote: window.Rux.quote.tripQuote,
  quotedTo: async () => [],
  ...over,
});
const ask = (input, over) => priceTrip({ stops: [], days: 1, vehicles: 1, ...input }, deps(over));
const each = r => r.prices.map(p => p.per_vehicle);

// ── the price ───────────────────────────────────────────────────────────────
const day = await ask({ pickup: 'Elm High School', stops: [{ place: 'Fun Park North' }], vehicles: 2 });
expect('a trip is measured from the yard through its stops and back to the yard', [day.miles, day.hours_driving_a_day], [480, [8]]);
expect('it is priced at each rate the office has named, and at no other', day.prices.map(p => [p.rate, p.per_vehicle, p.total]),
  [['Regular', 1440, 2880], ['Busy season', 1680, 3360]]);
expect('each is Billing\'s own figure for those miles', each(day),
  [3, 3.5].map(rate => window.SchedulerQuoteLines.calculated('rental', { perDay: [480], days: 1, dead: 0, rate }, NAMED)));
expect('with no day, neither rate is called the trip\'s', day.prices.some(p => 'this_trips' in p), false);
const may = await ask({ pickup: 'Elm High School', stops: [{ place: 'Fun Park North' }], first_day: '2031-05-09' });
expect('with a day, the Calendar\'s rate for its month is', may.prices.map(p => p.this_trips), [false, true]);
const near = await ask({ pickup: 'Elm High School', stops: [{ place: '20 Elm Street, Mapleton' }] });
expect('a short trip is the local daily rate at every rate', [near.priced_by.startsWith('the local'), each(near)], [true, [505, 505]]);

// ── the driver ──────────────────────────────────────────────────────────────
const far = { pickup: 'Elm High School', stops: [{ place: 'Faraway, TX' }] };
expect('8 hours of driving in a day needs no second driver', day.second_driver.needed, false);
const long = await ask({ ...far, stops: [{ place: 'Faraway, TX' }, { place: 'Northville, TX' }, { place: 'Faraway, TX' }] });
expect('over 10 does, and what it adds is Billing\'s own figure', [long.second_driver.needed, long.second_driver.adds_per_vehicle],
  [true, window.SchedulerQuoteLines.calculated('second_driver', { perDay: [long.miles], days: 1 }, NAMED)]);
const two = await ask({ ...far, stops: [{ place: 'Faraway, TX', day: 1 }], days: 2 });
expect('over two days each day has its own hours', [two.hours_driving_a_day, two.second_driver.needed], [[5, 5], false]);
const loose = await ask({ ...far, stops: [{ place: 'Faraway, TX' }, { place: 'Northville, TX' }, { place: 'Faraway, TX' }, { place: 'Northville, TX' }, { place: 'Faraway, TX' }, { place: 'Fun Park East' }], days: 2 });
expect('with stops given no day, a long day is not known rather than said', loose.second_driver.needed, 'not known');

// ── the places ──────────────────────────────────────────────────────────────
const asked = r => r.unclear?.map(u => [u.asked, u.choices.map(c => c.name)]);
expect('a name two places start with is asked about, not priced', asked(await ask({ pickup: 'Elm High School', stops: [{ place: 'fun park' }] })),
  [['fun park', ['Fun Park North', 'Fun Park East']]]);
expect('a town beside the name tells them apart', (await ask({ pickup: 'Elm High School', stops: [{ place: 'Fun Park, Northville TX' }] })).stops?.map(s => s.name), ['Fun Park North']);
expect('one place saved twice under one name is one place', (await ask({ pickup: 'Elm High School', stops: [{ place: 'Old Fort' }] })).priced, true);
expect('a town is found with its state or without', (await ask({ pickup: 'Elm High School', stops: [{ place: 'northville' }] })).stops?.[0].name, 'Northville, TX');
searched.length = 0;
await ask(far);
expect('a town not saved is searched as a town', searched, [['Faraway, TX', true]]);
expect('a street address the search answers with another number is not taken',
  asked(await ask({ pickup: 'Elm High School', stops: [{ place: '44 Low Road, Mapleton' }] })), [['44 Low Road, Mapleton', ['46 Low Road']]]);
expect('a customer\'s usual pickup is used, by the customer or as the pickup',
  [(await ask({ customer: 'oak church', stops: [{ place: 'Fun Park North' }] })).pickup.name, (await ask({ pickup: 'Oak Church', stops: [{ place: 'Fun Park North' }] })).pickup.name],
  ['Oak Church Hall', 'Oak Church Hall']);
expect('or its latest trip\'s, said to be that', (await ask({ customer: 'Pine Academy', stops: [{ place: 'Fun Park North' }] })).pickup.found_by, 'the pickup of Pine Academy\'s latest trip, #7');
expect('but not for a customer marked as having no usual one', asked(await ask({ customer: 'Any Broker', stops: [{ place: 'Fun Park North' }] })), [['Any Broker', []]]);
expect('the words looked up leave the state out, as it is written two ways', [wordsOf('Six Lakes, TX'), wordsOf('(Texas)')], [['Six', 'Lakes'], ['Texas']]);

// ── what it is compared with, and what stops it ─────────────────────────────
const quote = (trip_ref, miles) => ({ trip_ref, miles, price_per_vehicle: 1 });
expect('other quotes come closest in miles first, and one with no miles is left out',
  (await ask({ pickup: 'Elm High School', stops: [{ place: 'Fun Park North' }] }, { quotedTo: async () => [quote('a', 15), quote('b', null), quote('c', 470), quote('d', 485)] })).quoted_before.map(q => q.trip_ref),
  ['d', 'c', 'a']);
const edge = await ask({ pickup: 'Elm High School', stops: [{ place: 'Fun Park North' }] }, { drive: async () => ({ min: 60, miles: 73.6 }) });
expect('a price a few miles from a step in the formula says so', [edge.miles, !!edge.close_call, !!day.close_call], [294, true, false]);
const refused = async (input, over) => { try { await ask(input, over); return null; } catch (e) { return e.message.split('.')[0]; } };
expect('a drive that cannot be measured is no price', await refused({ pickup: 'Elm High School', stops: [{ place: 'Fun Park North' }] }, { drive: async () => null }),
  'The drive from the yard to Elm High School could not be measured, so there is no price');
expect('nor is a trip with nowhere to go, no pickup, or a stop before the one ahead of it',
  (await Promise.all([refused({ pickup: 'Elm High School' }), refused({ stops: [{ place: 'Northville' }] }), refused({ pickup: 'Elm High School', days: 2, stops: [{ place: 'Northville', day: 2 }, { place: 'Old Fort', day: 1 }] })])).every(Boolean), true);

console.log(failed ? `\n  ${failed} price case(s) failed` : '\n  price: every case passed');
process.exit(failed ? 1 : 0);
