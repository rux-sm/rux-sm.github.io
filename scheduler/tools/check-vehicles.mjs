// Runs vehicles.js against invented settings rows and fails when the standard
// types, the office's row laid over them, the word or a vehicle's name moves.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
runInNewContext(readFileSync(new URL('../vehicles.js', import.meta.url), 'utf8'), { window });
const V = window.SchedulerVehicles;

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

// No row: every standard type, on offer, the first the default.
expect('with no row every standard type is offered, in the catalog order',
  V.offered().map(t => t.name), V.STANDARD.map(t => t.name));
expect('with no row a count assumes the first standard type', V.defaultType(), 'Motorcoach');
expect('a standard type keeps its seats', V.seatsOf('passenger van'), 15);
expect('every standard icon is a drawing this file has', V.STANDARD.every(t => t.icon === null || !!V.ICONS[t.icon]), true);

// An office row of the old shape: its types first, as its own, then the standard ones.
V.set([{ name: 'Coach', icon: 'bus' }, { name: 'Van', icon: 'shuttle' }]);
expect('an old row\'s types come first, as the office\'s own',
  V.types.slice(0, 3).map(t => [t.name, t.key ?? null, t.icon]), [['Coach', null, 'bus'], ['Van', null, 'shuttle'], ['Motorcoach', 'motorcoach', 'coach']]);

// The office's types tied to standard ones keep their names, icons and order.
V.set([
  { key: 'motorcoach', name: 'Coach', icon: 'bus' },
  { key: 'minibus', name: 'Minibus', icon: 'shuttle' },
  { key: 'passenger-van', name: 'Van', icon: 'shuttle' },
  { key: 'sedan', name: 'Car', label: 'Car / SUV', icon: 'car' },
  { key: 'trailer', name: 'Trailer', hidden: true },
]);
expect('tied types keep the office\'s names, in its order, the rest after them',
  V.types.slice(0, 5).map(t => t.name), ['Coach', 'Minibus', 'Van', 'Car', 'Trailer']);
expect('a tied type keeps the standard seats', V.seatsOf('Coach'), 56);
expect('a tied type with no label of its own writes its name', V.title('Minibus'), 'Minibus');
expect('a tied type keeps its label', V.title('car'), 'Car / SUV');
expect('a hidden type is not offered', V.offered().some(t => t.name === 'Trailer'), false);
expect('a standard type appears once', V.types.filter(t => t.key === 'motorcoach').length, 1);
expect('the default is the office\'s first type', V.defaultType(), 'Coach');
expect('a picker keeps a hidden type a record holds',
  V.choices('Trailer').map(c => c.name).filter(n => n === 'Trailer'), ['Trailer']);
expect('a picker keeps a type the list has lost',
  V.choices('Hovercraft').at(-1), { name: 'Hovercraft', text: 'Hovercraft' });

// The word, and a vehicle named in full.
expect('the word is vehicle by default', [V.word(1), V.word(2, { capital: true })], ['vehicle', 'Vehicles']);
expect('a vehicle is its type and number', V.name({ type: 'coach', number: '218' }), 'Coach 218');
expect('a vehicle with no type takes the word', V.name({ number: '7' }), 'Vehicle 7');
expect('a vehicle with no number is its type', V.name({ type: 'Van' }), 'Van');
expect('a vehicle numbered as its type is its type once', [V.name({ type: 'Sprinter', number: 'Sprinter' }), V.name({ type: 'sprinter', number: 'SPRINTER' })], ['Sprinter', 'Sprinter']);
expect('a count of a type reads in a sentence',
  [V.count(2, 'Coach'), V.count(1, 'Van'), V.count(3, 'SUV'), V.count(2, 'Party bus'), V.count(2, null)],
  ['2 coaches', '1 van', '3 SUVs', '2 party buses', '2 vehicles']);
V.setWord({ word: 'unit' });
expect('the office may call them units', [V.word(1), V.word(3), V.name({ number: '7' })], ['unit', 'units', 'Unit 7']);
expect('the driver pages say it in Spanish', [V.word(1, { lang: 'es' }), V.name({ number: '7' }, { lang: 'es' })], ['unidad', 'Unidad 7']);
V.setWord({ word: 'nonsense' });
expect('a word the app does not know reads as vehicle', V.word(1), 'vehicle');

if (failed) { console.log(`\n  ${failed} failed`); process.exit(1); }
