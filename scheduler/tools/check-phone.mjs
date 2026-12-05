// Runs phone.js's rule against every shape of number the database holds:
// what each is shown and saved as, and which a phone field refuses.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
runInNewContext(readFileSync(new URL('../phone.js', import.meta.url), 'utf8'), { window });
const { format, problem, digits } = window.SchedulerPhone;

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

// [typed, saved, refused]
const SHAPES = [
  ['956-555-0142', '(956) 555-0142', false],
  ['(956)555-0142', '(956) 555-0142', false],
  ['(956) 555-0142', '(956) 555-0142', false],
  ['9565550142', '(956) 555-0142', false],
  ['956.555.0142', '(956) 555-0142', false],
  ['1-956-555-0142', '(956) 555-0142', false],
  ['+1 (956) 555-0142', '(956) 555-0142', false],
  ['956-555-0142 ext 1234', '(956) 555-0142 ext. 1234', false],
  ['956-555-0142 x12', '(956) 555-0142 ext. 12', false],
  ['(956) 555-0142 Ext. 7', '(956) 555-0142 ext. 7', false],
  ['956-555-0142, ext 30', '(956) 555-0142 ext. 30', false],
  ['  956 555 0142  ', '(956) 555-0142', false],
  ['+52 1 899 555 0142', '+52 1 899 555 0142', false],
  ['+52 899-555-0142', '+52 899-555-0142', false],
  ['956–555–0142', '(956) 555-0142', false],
  ['956-555–0142', '(956) 555-0142', false],
  ['956--555-0142', '(956) 555-0142', false],
  ['(956)-555-0142', '(956) 555-0142', false],
  ['956)555-0142', '(956) 555-0142', false],
  ['956-555-0142.', '(956) 555-0142', false],
  ['956-555-01-42', '(956) 555-0142', false],
  ['956555-0142', '(956) 555-0142', false],
  ['956-5550142', '(956) 555-0142', false],
  ['+503 7254-6728', '+503 7254-6728', false],
  ['', '', false],
  ['555-0142', '555-0142', true],
  ['555014', '555014', true],
  ['956-5555-01424', '956-5555-01424', true],
  ['+52', '+52', true],
  ['DO NOT BOOK', 'DO NOT BOOK', true],
  ['someone@example.org', 'someone@example.org', true],
  ['956-555-0142 call after 5', '956-555-0142 call after 5', true],
];
for (const [typed, saved, refused] of SHAPES) {
  expect(`${JSON.stringify(typed)} saves as ${JSON.stringify(saved)}${refused ? ', refused' : ''}`,
    [format(typed), !!problem(typed)], [saved, refused]);
}
expect('a saved number reads back the same', SHAPES.every(([t]) => format(format(t)) === format(t)), true);
expect('matching still compares digits alone', digits('+1 (956) 555-0142'), digits('956.555.0142'));

if (failed) { console.log(`\n  FAIL  phone  ${failed} case(s)`); process.exit(1); }
console.log(`   ok   phone  ${SHAPES.length} shapes`);
