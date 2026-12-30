// Runs the two rules that say two records are the same one, the phone
// digits in phone.js and the address key in places.js, and the two that say
// what a drafted place is, only a town or one an earlier trip had, against
// sample spellings, and fails when one stops reading them right.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
// Both draw with the page too; only their rules are run here, on a page with no fields to dress or draw on.
const document = new Proxy({}, { get: (_, key) => (key === 'querySelectorAll' ? () => [] : () => ({})) });
for (const file of ['phone.js', 'places.js']) {
  runInNewContext(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), { window, document });
}
const { digits } = window.SchedulerPhone;
const { addressKey } = window.SchedulerPlaces;

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

expect('a number is its digits, however it is typed',
  ['(956) 555-0142', '956.555.0142', '956 555 0142'].map(digits), ['9565550142', '9565550142', '9565550142']);
expect('a US number\'s leading 1 is dropped, with a plus or without',
  ['+1 (956) 555-0142', '1-956-555-0142'].map(digits), ['9565550142', '9565550142']);
expect('a 1 that is not a country code stays, and no number is no digits',
  [digits('155-0142'), digits(''), digits(null)], ['1550142', '', '']);

const same = (a, b) => addressKey(a) === addressKey(b);
expect('a road and a compass point match in full or in short',
  same('150 North Ohio Avenue, Mercedes, TX 78570', '150 N Ohio Ave, Mercedes, TX 78570'), true);
expect('the state\'s name, the country and a ZIP\'s last four make no second place',
  same('1200 W Sample Dr, Edinburg, Texas 78539-2909, United States', '1200 W Sample Dr, Edinburg, TX 78539'), true);
expect('punctuation and capitals do not count', same('100 MAIN ST., SUITE #4', '100 Main St Ste 4'), true);
expect('another street number is another place', same('150 N Ohio Ave', '160 N Ohio Ave'), false);

const { isTown, pastPlace } = window.SchedulerPlaces;
expect('a place is only a town by its address, with no name or the town\'s own',
  [{ name: 'Pharr, TX', address: 'Pharr, TX' }, { name: 'Pharr', address: 'Pharr, TX, United States of America' }, { address: 'Three Rivers, TX 78071' },
    { name: 'Edinburg TX' }].map(isTown), [true, true, true, true]);
expect('a venue, a street and a place with no words are no town',
  [{ name: 'Example Fieldhouse', address: 'Edinburg, TX' }, { name: 'Example Trail', address: 'Example Trail, Edinburg, TX 78541' },
    { name: 'Example Fieldhouse' }, { address: '100 Example Ave, Donna, TX' }, null].map(isTown), [false, false, false, false, false]);
const hall = { name: 'Example Hall', address: 'Example Trail, Edinburg, TX 78541', lat: 26.3067, lng: -98.1698 };
const past = (address, rows, name = 'Example Hall') => pastPlace({ name, address }, rows)?.address ?? null;
expect('a place an earlier trip had is taken in the town asked, by its address or its name',
  [past('N. Example Ave., Edinburg TX 78539', [hall, { ...hall, lat: 26.3068 }]), past('', [hall], 'Example Hall Edinburg')], [hall.address, hall.address]);
expect('it is not taken in another town, with no town asked, at two spots, at another house number, or where it was only a town',
  [past('Laredo, TX', [hall]), past('', [hall]), past('Edinburg, TX', [hall, { ...hall, lat: 26.32 }]),
    past('200 Example Trail, Edinburg, TX 78541', [{ ...hall, address: '100 Example Trail, Edinburg, TX 78541' }]),
    past('Edinburg, TX', [{ ...hall, name: 'Edinburg', address: 'Edinburg, TX' }], 'Edinburg'), past('Edinburg, TX', [])],
  [null, null, null, null, null, null]);

console.log(failed ? `\n  ${failed} same-record case(s) failed` : '\n  same record: every case passed');
process.exit(failed ? 1 : 0);
