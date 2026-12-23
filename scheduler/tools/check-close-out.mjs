// Runs close-out.js, what a trip that is back still asks, against sample
// trips: when a trip counts as back on the office's clock, which trips ask
// nothing, the invoice and the PO or payment it asks for, and what a trip that is back came
// to, its yard times and its money. The scripts it needs are loaded
// beside it as a page loads them.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
const context = { window, Intl, Date, Math, Number, String, Map, Set, Array, JSON };
for (const file of ['trip-shape.js', 'billing.js', 'past-midnight.js', 'week.js', 'close-out.js']) {
  runInNewContext(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), context);
}
const { FROM, isBack, asks, backAt } = window.SchedulerCloseOut;

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

const at = s => Date.parse(s);
const stops = (depart, back) => [
  { leg: 'outbound', type: 'pickup', position: 0, depart_prev: depart },
  { leg: 'outbound', type: 'stop', position: 1, depart_prev: '08:00' },
  { leg: 'outbound', type: 'return', position: 2, depart_prev: '17:00', arrive: back },
];
const seat = { leg: 'outbound', bus_id: 'b1', active_roles: ['driver'], trip_drivers: [{ driver_id: 'd1', role: 'driver', pay: 250 }] };
// A day trip on Tuesday 20 October 2026, back at the yard at 6 PM, closed
// out: an invoice and paid.
const done = {
  id: 't1', start_date: '2026-10-20', end_date: '2026-10-20', bus_count: 1,
  trip_stops: stops('06:00', '18:00'), trip_assignments: [seat],
  actual_miles: 212, invoice_number: '15800', quoted_price: 1000, trip_payments: [{ amount: 1000, date: '2026-10-21' }],
};

// ── when a trip is back ─────────────────────────────────────────────────────
expect('back at its yard return, read as McAllen time', new Date(backAt(done)).toISOString(), '2026-10-20T23:00:00.000Z');
expect('not back a minute before, back a minute after',
  [isBack(done, at('2026-10-20T22:59:00Z')), isBack(done, at('2026-10-20T23:01:00Z'))], [false, true]);
const late = { ...done, trip_stops: stops('18:00', '01:30') };
expect('a return past midnight is back the next morning', new Date(backAt(late)).toISOString(), '2026-10-21T06:30:00.000Z');
const untimed = { ...done, trip_stops: [] };
expect('a leg with no times is back at the late-return hour after its last day',
  new Date(backAt(untimed)).toISOString(), '2026-10-21T09:00:00.000Z');
expect('a cancelled trip is never back', isBack({ ...done, cancelled_at: '2026-10-19T00:00:00Z' }, at('2026-11-01T00:00:00Z')), false);

// ── what it asks ────────────────────────────────────────────────────────────
const after = at('2026-10-22T12:00:00Z');
expect('a whole record asks nothing', asks(done, after), []);
expect('a trip not back yet asks nothing', asks({ ...done, actual_miles: null }, at('2026-10-20T20:00:00Z')), []);
expect('a trip that ended before close-out began asks nothing',
  asks({ ...done, start_date: '2026-10-01', end_date: '2026-10-01', actual_miles: null }, after), []);
expect('close-out begins on its own day', FROM, '2026-10-15');
expect('a placeholder asks nothing', asks({ ...done, trip_bar_color: 'amber', actual_miles: null }, after), []);
expect('it asks nothing it does not need: no miles, no pay, no bus or driver',
  asks({ ...done, actual_miles: null, bus_count: 2, trip_assignments: [] }, after), []);
expect('no invoice', asks({ ...done, invoice_number: null }, after), ['invoice']);
expect('neither a PO nor a payment', asks({ ...done, trip_payments: [] }, after), ['covered']);
expect('part of the price paid and no PO asks for the balance', asks({ ...done, trip_payments: [{ amount: 400, date: '2026-10-21' }] }, after), ['balance']);
expect('part paid on a PO asks nothing', asks({ ...done, po_ref: 'PO-1', trip_payments: [{ amount: 400, date: '2026-10-21' }] }, after), []);
expect('a PO with nothing paid', asks({ ...done, po_ref: 'PO-1', trip_payments: [] }, after), []);
expect('a trip with no price asks for no PO or payment', asks({ ...done, quoted_price: null, trip_payments: [] }, after), []);
expect('both at once, in the card\'s order', asks({ ...done, invoice_number: null, trip_payments: [] }, after), ['invoice', 'covered']);

// ── the real return ─────────────────────────────────────────────────────────
const { saw, returnOf } = window.SchedulerCloseOut;
const openEnd = { ...done, return_time: null, trip_stops: done.trip_stops.filter(s => s.type !== 'return') };
const noon = at('2026-10-20T17:00:00Z'), real = '2026-10-20T16:30:00Z';
const two = (a, b) => ({ ...openEnd, trip_assignments: [{ ...seat, id: 'a1', bus_id: 'b1', ...a }, { ...seat, id: 'a2', bus_id: 'b2', ...b }] });
expect('a stored return ends a trip with no return time, but only once every bus on it is back',
  [isBack(two({}, {}), noon), isBack(two({ actual_yard_return_at: real }, {}), noon), isBack(two({ actual_yard_return_at: real }, { actual_yard_return_at: real }), noon)], [false, false, true]);
expect('a partner\'s bus beside it still ends by the clock',
  [isBack(two({ actual_yard_return_at: real }, { bus_id: null, partner_id: 'p1' }), noon), isBack(two({ actual_yard_return_at: real }, { bus_id: null, partner_id: 'p1' }), at('2026-10-21T10:00:00Z'))], [false, true]);
const oneBus = two({ actual_yard_return_at: real }, { actual_yard_return_at: real });
expect('what the board sees counts before it is stored, and the same again changes nothing',
  [saw(new Map([['a1', { at: Date.parse(real), left: null }], ['a2', { at: null, left: null }]]), new Set()), isBack(two({}, {}), noon), returnOf({ id: 'a2', bus_id: 'b2' }).at,
    saw(new Map([['a1', { at: Date.parse(real), left: null }], ['a2', { at: null, left: null }]]), new Set())], [true, true, null, false]);
saw(new Map(), new Set(['a1']));
expect('a bus seen out is not back, its return stored or its clock passed', [isBack(oneBus, noon), isBack(two({}, {}), at('2026-10-21T10:00:00Z'))], [false, false]);
saw(new Map(), new Set());

// ── what it came to ─────────────────────────────────────────────────────────
const { report } = window.SchedulerCloseOut;
const iso = n => (n == null ? null : new Date(n).toISOString());
const timed = { ...done, trip_assignments: [{ ...seat, actual_yard_depart_at: '2026-10-20T11:04:00Z', actual_yard_return_at: '2026-10-20T22:16:00Z' }] };
const came = report(timed, after);
expect('a trip back reports the earliest yard out and latest yard back of its buses beside the planned ones',
  [iso(came.out), iso(came.plannedOut), iso(came.back), iso(came.plannedBack), came.timed, came.buses],
  ['2026-10-20T11:04:00.000Z', '2026-10-20T11:00:00.000Z', '2026-10-20T22:16:00.000Z', '2026-10-20T23:00:00.000Z', 1, 1]);
expect('a bus with no Samsara times is counted and gives none',
  [came.timed, report(done, after).back, report(done, after).timed, report(done, after).buses], [1, null, 0, 1]);
const money = t => { const r = report(t, after); return [r.paid, r.paidOn, r.po, r.invoice, r.owed, r.asks]; };
expect('paid in full, on the day its last payment landed, with its invoice', money(done), [true, '2026-10-21', null, '15800', 0, []]);
expect('a balance owed with no PO', money({ ...done, trip_payments: [{ amount: 400, date: '2026-10-21' }] }), [false, null, null, '15800', 600, ['balance']]);
expect('the invoice is the first row with a number when the column has none',
  money({ ...done, invoice_number: null, invoiced: true, trip_invoices: [{ number: null }, { number: '15801' }] })[3], '15801');
expect('a PO carries its reference and owes nothing', money({ ...done, po_ref: 'PO-1', trip_payments: [] }), [false, null, 'PO-1', '15800', 0, []]);
expect('a trip before close-out began still reports its money, and asks nothing',
  money({ ...done, start_date: '2026-10-01', end_date: '2026-10-01', actual_miles: null }), [true, '2026-10-21', null, '15800', 0, []]);
expect('a trip not back, or a placeholder, reports nothing',
  [report(done, at('2026-10-20T20:00:00Z')), report({ ...done, trip_bar_color: 'amber', confirmed: false }, after)], [null, null]);
window.SchedulerBilling.setWorkflow({ workflow: { invoiced: { active: false } } });
expect('an office that does not invoice is not asked for one', asks({ ...done, invoice_number: null }, after), []);

console.log(failed ? `\n  ${failed} fault(s) in close-out` : '');
process.exit(failed ? 1 : 0);
