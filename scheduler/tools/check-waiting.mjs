// Runs waiting.js and availability.js's `spareFor` against invented rows and
// counts, and fails when the waiting list's first-call order or its Vehicle free
// rule moves.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
for (const file of ['../vehicles.js', '../availability.js', '../waiting.js']) {
  runInNewContext(readFileSync(new URL(file, import.meta.url), 'utf8'), { window });
}
const { spareFor } = window.SchedulerAvailability;
const { order, on, withSpare } = window.SchedulerWaiting;

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

// The office's types, its first the one a row naming none is promised.
window.SchedulerVehicles.set([{ key: 'motorcoach', name: 'Coach' }, { key: 'passenger-van', name: 'Van' }]);
const count = { spare_buses: { Coach: 2, Van: 1 } };
expect('a row naming no type is promised the office\'s first type, never the van', spareFor(count, null), 2);
expect('a row naming a type is promised that type alone', [spareFor(count, 'Van'), spareFor(count, 'Minibus')], [1, 0]);

const row = (id, first, last, extra = {}) => ({ id, first_day: first, last_day: last, bus_count: 1, third_party: false, created_at: `2026-12-0${id.length}T00:00:00Z`, ...extra });
const rows = [
  row('later', '2027-05-17', '2027-05-22'),
  row('reseller', '2027-03-25', '2027-03-25', { third_party: true, created_at: '2026-12-01T00:00:00Z' }),
  row('direct', '2027-03-25', '2027-03-25', { created_at: '2026-12-02T00:00:00Z' }),
  row('free', '2027-06-01', '2027-06-01', { bus_free: true }),
];
expect('a vehicle free first, then by first day, a direct customer before a third party on the same days',
  order(rows).map(r => r.id), ['free', 'direct', 'reseller', 'later']);
expect('the rows waiting on a range are those whose days overlap it',
  on(rows, '2027-05-20', '2027-05-31').map(r => r.id), ['later']);

// Vehicle free is the row's vehicles against what its days can promise, by a stand-in count.
window.SchedulerAvailability.readEach = async (_client, ranges) => ranges.map(({ from }) => ({ spare_buses: { Coach: from === '2027-03-25' ? 2 : 0, Van: 3 } }));
const spared = await withSpare(null, [row('two', '2027-03-25', '2027-03-25', { bus_count: 2 }),
  row('three', '2027-03-25', '2027-03-25', { bus_count: 3 }), row('none', '2027-04-01', '2027-04-01')]);
expect('a row has a vehicle free only when its days can promise all its vehicles',
  spared.map(r => [r.id, r.spare, r.bus_free]), [['two', 2, true], ['three', 2, false], ['none', 0, false]]);

if (failed) { console.log(`\n  FAIL  ${failed} waiting-list rule(s)`); process.exit(1); }
console.log('   ok   waiting  first-call order and Vehicle free hold');
