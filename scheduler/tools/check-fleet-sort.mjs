// Runs fleet-sort.js against an invented fleet and fails when what the Fleet
// column's Sort puts first, or the order it keeps, moves.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
runInNewContext(readFileSync(new URL('../fleet-sort.js', import.meta.url), 'utf8'), { window });
const V = window.SchedulerFleetSort;

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

// The board's sort: what fits leads, and both parts keep the order given.
const fleet = [
  { number: '11', capacity: 56, ada_lift: true },
  { number: '12', capacity: 52, ada_lift: true, sleeper: true },
  { number: '13', capacity: 56 },
  { number: '14', capacity: 52, sleeper: true },
  { number: '15', capacity: 60, sleeper: true, ada_lift: true, status: 'inactive' },
];
const most = V.mostSeats(fleet);
const sorted = (picks, free = []) => V.fitFirst(fleet, v => V.fits(v, picks, { free: free.includes(v.number), most })).map(v => v.number).join(' ');
expect('the most seats are an active vehicle\'s', most, 56);
expect('the sleepers lead, in the fleet\'s order', sorted(['sleeper']), '12 14 11 13 15');
expect('two picks lead with the buses that have both', sorted(['sleeper', 'lift']), '12 11 13 14 15');
expect('the most seats lead', sorted(['seats']), '11 13 12 14 15');
expect('free is the caller\'s word, and joins the rest', sorted(['free', 'sleeper'], ['13', '14', '15']), '14 11 12 13 15');
expect('where none fits the order stands', sorted(['seats', 'sleeper']), '11 12 13 14 15');

if (failed) { console.log(`\n  ${failed} failed`); process.exit(1); }
