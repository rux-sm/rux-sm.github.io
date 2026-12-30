// Runs the trip-file-reader function's handler, which keeps the Claude API
// keys that turn on reading a trip's files, against a stand-in
// `claude_connections` table and a stand-in Claude API: who may ask, a key
// linked for the company and one for a person, what the page is told and that
// a key never comes back, a key the API refuses or cannot be reached about,
// one of the wrong shape, Remove, and which key a reading uses; a key's
// credit, what each reading costs and the credit left; and a PO
// an itinerary or a contract read with that key, each answer kept to its shape, and
// each reason a file is not read.
// The handler is TypeScript with no imports; its types are taken off and the
// rest is run as a module.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

// Taking the types off is new enough in Node to warn each time it is used.
process.removeAllListeners('warning');

const scratch = mkdtempSync(join(tmpdir(), 'check-trip-file-reader-'));
const file = join(scratch, 'handler.mjs');
writeFileSync(file, stripTypeScriptTypes(readFileSync(new URL('../trip-file-reader/handler.ts', import.meta.url), 'utf8')));
const { cleanCertificate, cleanContract, cleanInvoice, cleanItinerary, cleanLicence, cleanMedical, cleanPayment, cleanPo, cleanRequest, costOf, handle, isPdf, isType, keyFor, statusOf } = await import(pathToFileURL(file).href);
rmSync(scratch, { recursive: true, force: true });

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

// Invented keys, accounts and names.
const GOOD = 'sk-ant-test-good-key-0000-abcd';
const OTHER = 'sk-ant-test-other-key-1111-wxyz';
const AT = '2026-12-10T15:00:00.000Z';

// A stand-in table, caller and Claude API.
// Invented stored files: a PO, an itinerary, an invoice, a payment, a hotel confirmation, a contract and a PO that is not a PDF.
const PO_ID = '11111111-1111-4111-8111-111111111111';
const ITIN_ID = '22222222-2222-4222-8222-222222222222';
const PNG_ID = '33333333-3333-4333-8333-333333333333';
const INVOICE_ID = '55555555-5555-4555-8555-555555555555';
const PAYMENT_ID = '88888888-8888-4888-8888-888888888888';
const HOTEL_ID = '77777777-7777-4777-8777-777777777777';
const CONTRACT_ID = '66666666-6666-4666-8666-666666666666';
const PDF = new TextEncoder().encode('%PDF-1.7 an invented PO');
const FILES = {
  [PO_ID]: { label: 'PO', bytes: PDF },
  [ITIN_ID]: { label: 'Itinerary', bytes: PDF },
  [INVOICE_ID]: { label: 'Invoice', bytes: PDF },
  [PAYMENT_ID]: { label: 'Payment', bytes: PDF },
  [HOTEL_ID]: { label: 'Hotel confirmation', bytes: PDF },
  [CONTRACT_ID]: { label: 'Contract', bytes: PDF },
  [PNG_ID]: { label: 'PO', bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]) },
};
const BILLED = { number: ' 15831 ', date: '2026-12-01', amount: 1400.004, customer: 'Example ISD', notes: null,
  payments: [{ amount: 400, date: '2026-12-02', method: 'Check', ref: ' 1001 ' }, { amount: 0, date: '', method: '', ref: '' },
    { amount: 1000, date: 'soon', method: 'Wire', ref: '' }] };
// An invented check.
const PAID = { amount: 1137.504, date: '2026-12-04', method: 'Check', ref: ' 2044 ', payer: ' Example ISD ', notes: '' };
const READ = { ref: ' PO-2026-0412 ', date: '2026-11-02', amount: 1705.004, customer: 'Example Independent School District', notes: null };
// An invented two-day itinerary, with a night at a hotel and parts the answer must drop.
const TRIP = {
  day: '2026-03-06', pickup_name: 'Example High School', pickup_address: '100 School Road, Exampleton, TX',
  departure_time: '5:30',
  stops: [
    { name: 'Example Travel Center', address: null, arrive: '09:15', leave: '09:45', date: '2026-03-06', leave_date: null },
    { name: 'Example Hotel', address: '200 Main Street, Sampleville, TX', arrive: '15:00', leave: '08:00', date: '2026-03-06', leave_date: '2026-03-07' },
    { name: null, address: null, arrive: '12:00', leave: null, date: null, leave_date: null },
    { name: 'Example Arena', address: null, arrive: '25:00', leave: '9am', date: '03/07/2026', leave_date: null },
  ],
  end_name: null, end_address: null, return_time: '19:30', passengers: 48,
  contacts: [{ name: 'Pat Example', phone: '(555) 010-0199' }, { name: 'Sam Sample', phone: 'call the office' }, { name: null, phone: '555 010 0100' }],
  notes: 'The return time is marked TBD.',
};
// An invented contract, signed by the customer.
// An invented certificate, medical card and licence, as the Claude API answers them.
const CERT = { holder: ' Example ISD ', insured: 'Example Tours LLC', parts: [
  { name: 'general liability', ends_on: '2027-03-01' }, { name: 'Auto', ends_on: '2027-03-01' },
  { name: 'Auto', ends_on: '2027-04-01' }, { name: 'Pet cover', ends_on: '2027-03-01' }, { name: 'Umbrella', ends_on: '3/1/2027' },
], notes: '' };
const MED = { name: 'Pat Example', ends_on: '2028-01-15', notes: 'Needs corrective lenses.' };
const LIC = { name: 'Pat Example', ends_on: '2029-06-30', number: ' 12345678 ', state: 'tx', class: 'b', endorsements: ['p', 'S', 'Q', 'P'], notes: '' };
const PARTS = ['General liability', 'Auto', 'Umbrella', "Workers' comp"];
const b64 = bytes => Buffer.from(bytes).toString('base64');
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
// An invented quote request, as the Claude API answers it.
const ASKED = {
  customer: 'Example High School', contact_name: 'Pat Example', contact_phone: '(555) 010-0199', contact_email: 'pat@example.org',
  trip_type: 'round_trip', start_date: '2027-03-06', end_date: '2027-03-06', departure_time: '7:00', return_time: '19:30',
  pickup_name: 'Example High School', pickup_address: '100 Example Rd, Exampletown, TX', destination: 'San Antonio',
  dropoff_name: 'Hotel', dropoff_address: '1 Hotel Way', stops: [{ name: 'Example Zoo', address: '', date: '2027-03-06', arrive: '10:00', leave: '' }],
  passengers: 52, buses: 1, wheelchair: true, notes: 'Ask whether they need a second bus for the band.',
};
const SIGNED = { signed: true, signed_on: '2026-02-20', signed_by: ' Pat Example ', trip_day: '2026-03-06', total: 2275.004, notes: '' };

// What every stand-in reading used: 3,000 tokens in and 200 out, about 1.6 cents.
const USED = { model: 'claude-opus-5-5', input_tokens: 3000, output_tokens: 200 };
function world({ staff = { id: 'staff-a', name: 'Pat Example', profile: 'profile-a' }, verdict = () => 'ok', reading = (key, kind) => ({ ok: { po: READ, itinerary: TRIP, contract: SIGNED, invoice: BILLED, payment: PAID, certificate: CERT, medical: MED, licence: LIC, request: ASKED }[kind], usage: USED }), spendFails = false } = {}) {
  const rows = [];
  const checked = [];
  const reads = [];
  const spends = [];
  let n = 0;
  const deps = {
    async staff() { if (staff instanceof Error) throw staff; return staff; },
    async keys(user) {
      return rows.filter(r => r.user_id === null || r.user_id === user).map(r => ({ ...r,
        ...(r.credit_set_at ? { spent_usd: spends.filter(x => x.connection_id === r.id && x.at >= r.credit_set_at).reduce((t, x) => t + x.cost_usd, 0) } : {}) }));
    },
    async credit(user, amount) {
      const row = rows.find(r => r.user_id === user);
      Object.assign(row, { credit_usd: amount, credit_set_at: amount == null ? null : `${AT}#${++n}` });
    },
    async spend(row) { if (spendFails) throw new Error('down'); spends.push({ ...row, at: `${AT}#${++n}` }); },
    async link(row) {
      const at = rows.findIndex(r => r.user_id === row.user_id);
      if (at >= 0) rows.splice(at, 1);
      // The stand-in's own clock, so a credit and a cost compare in order.
      rows.push({ id: `row-${++n}`, linked_at: AT, ...row, credit_set_at: row.credit_set_at ? `${AT}#${n}` : null });
    },
    async unlink(user) {
      const at = rows.findIndex(r => r.user_id === user);
      if (at >= 0) rows.splice(at, 1);
    },
    async check(key) { checked.push(key); return verdict(key); },
    async document(id) { return FILES[id] ?? null; },
    async read(key, kind, file, extra) { reads.push(key); w.last = { kind, type: file?.type ?? null, ...extra }; return reading(key, kind, file); },
  };
  const w = { deps, rows, checked, reads, spends, as(who) { staff = who; } };
  return w;
}

async function ask(w, body, { method = 'POST', auth = 'Bearer jwt', origin = 'https://ruxio.net' } = {}) {
  const headers = { origin };
  if (auth) headers.authorization = auth;
  const res = await handle(new Request('https://example.supabase.co/functions/v1/trip-file-reader', {
    method, headers, body: method === 'POST' ? JSON.stringify(body) : undefined,
  }), w.deps);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, text, cors: res.headers.get('access-control-allow-origin') };
}

console.log('\n── trip-file-reader');

{
  const w = world();
  expect('a page from elsewhere is answered for ruxio.net only', (await ask(w, { action: 'status' }, { origin: 'https://evil.example' })).cors, 'https://ruxio.net');
  expect('the preview is answered for itself', (await ask(w, { action: 'status' }, { origin: 'http://localhost:8641' })).cors, 'http://localhost:8641');
  expect('no log-in is refused', (await ask(w, { action: 'status' }, { auth: null })).status, 401);
  expect('GET is refused', (await ask(w, null, { method: 'GET' })).status, 405);
  w.as(null);
  expect('an account that is not staff is refused', (await ask(w, { action: 'status' })).body, { error: 'not-staff' });
  w.as(new Error('down'));
  expect('a staff check that fails says unavailable', (await ask(w, { action: 'status' })).body, { error: 'unavailable' });
}

{
  const w = world();
  expect('with nothing linked, neither key is', (await ask(w, { action: 'status' })).body, { company: null, own: null });
  const linked = await ask(w, { action: 'link', scope: 'company', key: `  ${GOOD}\n` });
  expect('a company key is linked, trimmed', w.rows.map(r => [r.user_id, r.api_key, r.key_end, r.linked_by, r.linked_by_name]),
    [[null, GOOD, 'abcd', 'staff-a', 'Pat Example']]);
  expect('the API was asked about the trimmed key', w.checked, [GOOD]);
  expect('the page is told its end, who and when', linked.body, { company: { end: 'abcd', by: 'Pat Example', at: AT, credit: null }, own: null });
  expect('the key itself never comes back', linked.text.includes(GOOD), false);

  w.as({ id: 'staff-b', name: 'Sam Example', profile: 'profile-b' });
  expect('everyone at the company sees the company key', (await ask(w, { action: 'status' })).body.company?.end, 'abcd');
  await ask(w, { action: 'link', scope: 'me', key: OTHER });
  expect('a person links their own beside it', w.rows.map(r => [r.user_id, r.key_end]), [[null, 'abcd'], ['staff-b', 'wxyz']]);
  expect('they see both', (await ask(w, { action: 'status' })).body, { company: { end: 'abcd', by: 'Pat Example', at: AT, credit: null }, own: { end: 'wxyz', at: AT, credit: null } });
  expect('their reading uses their own key', keyFor(w.rows, 'staff-b')?.api_key, OTHER);
  expect('anyone else reads with the company key', keyFor(w.rows, 'staff-a')?.api_key, GOOD);

  w.as({ id: 'staff-a', name: 'Pat Example' });
  expect('a personal key is not shown to anyone else', (await ask(w, { action: 'status' })).body.own, null);
  await ask(w, { action: 'remove', scope: 'me' });
  expect("removing your own never touches another person's", w.rows.length, 2);

  w.as({ id: 'staff-b', name: 'Sam Example' });
  await ask(w, { action: 'link', scope: 'company', key: OTHER });
  expect('anyone can replace the company key, and one is kept', w.rows.filter(r => r.user_id === null).map(r => [r.key_end, r.linked_by_name]), [['wxyz', 'Sam Example']]);
  w.as({ id: 'staff-a', name: 'Pat Example' });
  expect('anyone can remove the company key', (await ask(w, { action: 'remove', scope: 'company' })).body, { company: null, own: null });
  expect('with no key of their own and none for the company, a reading has none', keyFor(w.rows, 'staff-a'), null);
}

{
  const w = world({ verdict: key => (key === GOOD ? 'ok' : key.includes('gone') ? 'no-model' : key.includes('down') ? 'unavailable' : 'refused') });
  expect('a key the API refuses is not kept', [(await ask(w, { action: 'link', scope: 'me', key: 'sk-ant-test-refused-key-0000' })).body, w.rows.length], [{ error: 'refused' }, 0]);
  expect('a key without the model is not kept', (await ask(w, { action: 'link', scope: 'me', key: 'sk-ant-test-gone-model-0000' })).body, { error: 'no-model' });
  const down = await ask(w, { action: 'link', scope: 'me', key: 'sk-ant-test-down-api-00000' });
  expect('an API not reached says unavailable and keeps nothing', [down.status, down.body, w.rows.length], [502, { error: 'unavailable' }, 0]);
  expect('a key of the wrong shape is refused without asking the API', [(await ask(w, { action: 'link', scope: 'me', key: 'not a key' })).body, w.checked.includes('not a key')], [{ error: 'key-shape' }, false]);
  expect('a link with no scope is refused', (await ask(w, { action: 'link', key: GOOD })).body, { error: 'scope' });
  expect('an unknown action is refused', (await ask(w, { action: 'print' })).body, { error: 'action' });
}

{
  const w = world();
  expect('with no key, nothing is read', [(await ask(w, { action: 'read', document: PO_ID })).body, w.reads.length], [{ error: 'no-key' }, 0]);
  await ask(w, { action: 'link', scope: 'company', key: GOOD });
  const read = await ask(w, { action: 'read', document: PO_ID });
  expect('a PO is read with the company key', w.reads, [GOOD]);
  expect('its answer is kept to its shape', read.body,
    { purchase_order: { ref: 'PO-2026-0412', date: '2026-11-02', amount: 1705 }, customer: 'Example Independent School District', notes: null });
  await ask(w, { action: 'link', scope: 'me', key: OTHER });
  await ask(w, { action: 'read', document: PO_ID });
  expect('a person with their own key reads with it', w.reads.at(-1), OTHER);
  expect('a hotel confirmation is not read', [(await ask(w, { action: 'read', document: HOTEL_ID })).body, w.reads.length], [{ error: 'kind' }, 2]);
  expect('a file that is not a PDF is not sent', [(await ask(w, { action: 'read', document: PNG_ID })).body, w.reads.length], [{ error: 'not-pdf' }, 2]);
  expect('an invoice is read into an invoice row', (await ask(w, { action: 'read', document: INVOICE_ID })).body,
    { invoice: { number: '15831', date: '2026-12-01', amount: 1400 },
      payments: [{ method: 'Check', amount: 400, date: '2026-12-02', ref: '1001' }, { method: null, amount: 1000, date: null, ref: null }],
      customer: 'Example ISD', notes: null });
  expect('a payment is read into a payment row, with who paid', (await ask(w, { action: 'read', document: PAYMENT_ID })).body,
    { payments: [{ method: 'Check', amount: 1137.5, date: '2026-12-04', ref: '2044' }], payer: 'Example ISD', notes: null });
  expect('an itinerary is read as one', (await ask(w, { action: 'read', document: ITIN_ID })).body, {
    fields: {
      departure_time: '05:30', return_time: '19:30', passengers: 48,
      trip_contacts: [{ name: 'Pat Example', phone: '(555) 010-0199' }, { name: 'Sam Sample' }],
      stops: [
        { name: 'Example Travel Center', address: null, arrive: '09:15', leave: '09:45', date: '2026-03-06', leave_date: null },
        { name: 'Example Hotel', address: '200 Main Street, Sampleville, TX', arrive: '15:00', leave: '08:00', date: '2026-03-06', leave_date: '2026-03-07' },
        { name: 'Example Arena', address: null, arrive: null, leave: null, date: null, leave_date: null },
      ],
    },
    day: '2026-03-06',
    pickup: { name: 'Example High School', address: '100 School Road, Exampleton, TX' },
    end: null, loads: [], estimated: [],
    notes: 'The return time is marked TBD.',
  });
  expect('a file the caller cannot open is not there', (await ask(w, { action: 'read', document: '44444444-4444-4444-8444-444444444444' })).status, 404);
  expect('an id of the wrong shape is refused', (await ask(w, { action: 'read', document: '1 or 1=1' })).body, { error: 'document' });
}

for (const [error, status] of [['key-refused', 400], ['no-credit', 400], ['declined', 400], ['unreadable', 400], ['unavailable', 502]]) {
  const w = world({ reading: () => ({ error }) });
  await ask(w, { action: 'link', scope: 'me', key: GOOD });
  const got = await ask(w, { action: 'read', document: PO_ID });
  expect(`a reading that comes back ${error} says so`, [got.status, got.body], [status, { error }]);
}

expect('an invoice with no total and an odd day keeps neither', cleanInvoice({ ...BILLED, amount: -1, date: '12/01/2026' }).invoice,
  { number: '15831', date: null, amount: null });
expect('a payment with no amount is none', cleanPayment({ ...PAID, amount: null }).payments, []);
expect('a payment keeps only a method the editor has, and a day that is one', cleanPayment({ ...PAID, method: '', date: '12/04/2026' }).payments,
  [{ method: null, amount: 1137.5, date: null, ref: '2044' }]);
expect('a day that is not one is left out', cleanPo({ ...READ, date: '11/02/2026' }).purchase_order.date, null);
expect('a day that cannot be is left out', cleanPo({ ...READ, date: '2026-13-45' }).purchase_order.date, null);
expect('an amount below zero is left out', cleanPo({ ...READ, amount: -5 }).purchase_order.amount, null);
expect('empty words are none', cleanPo({ ...READ, ref: '  ', customer: '' }), { purchase_order: { ref: null, date: '2026-11-02', amount: 1705 }, customer: null, notes: null });
{
  const w = world();
  await ask(w, { action: 'link', scope: 'me', key: GOOD });
  expect('a contract is read as one', (await ask(w, { action: 'read', document: CONTRACT_ID })).body,
    { signed: true, contract: { signed_on: '2026-02-20', signed_by: 'Pat Example' }, day: '2026-03-06', total: 2275, notes: null });
expect('a contract with no day or total says none', [cleanContract({ ...SIGNED, trip_day: '', total: 0 }).day, cleanContract({ ...SIGNED, trip_day: '', total: 0 }).total], [null, null]);
}
expect('a contract not signed carries no contract to mark', cleanContract({ ...SIGNED, signed: false }).contract, null);
expect('a signed contract with no day or name still marks it signed', cleanContract({ ...SIGNED, signed_on: '', signed_by: '' }).contract,
  { signed_on: null, signed_by: null });
expect('an itinerary with nothing in it fills nothing',
  cleanItinerary({ ...TRIP, departure_time: 'TBD', return_time: null, passengers: 0, stops: [], contacts: [], notes: ' ' }).fields, {});
expect('empty strings and a headcount of 0 are what the paper does not say', cleanItinerary({ ...TRIP, day: '', departure_time: '', return_time: '',
  passengers: 0, stops: [{ name: '', address: '', arrive: '', leave: '', date: '', leave_date: '' }], contacts: [{ name: '', phone: '' }],
  pickup_name: '', pickup_address: '', end_name: '', end_address: '', notes: '' }), { fields: {}, day: null, pickup: null, end: null, loads: [], estimated: [], notes: null });
{
  const [travel, hotel] = TRIP.stops;
  const got = cleanItinerary({ ...TRIP, departure_estimated: true, return_time: '', return_estimated: true, stops: [
    { ...travel, arrive_estimated: true, leave_estimated: false, load: '09:45' }, { ...hotel, leave_estimated: true, load: '07:40' },
    { ...travel, arrive: '', arrive_estimated: true, load: 'early' }] });
  expect('a stop time the paper marks an estimate carries the mark, and a time it does not give carries none',
    got.fields.stops.map(s => [s.arrive_estimated, s.leave_estimated]), [[true, undefined], [undefined, true], [undefined, undefined]]);
  expect('the departure and the return are marked only where they have a time', got.estimated, ['departure_time']);
  expect('when the group loads at a stop is said on the day it leaves, and one that is only the leaving time is not',
    got.loads, [{ place: 'Example Hotel', day: '2026-03-07', time: '07:40' }]);
}
expect('a time to meet at the pickup is the spot, apart from the departure, and one that is no time is left out',
  [cleanItinerary({ ...TRIP, spot_time: '04:30' }).fields.spot_time, cleanItinerary({ ...TRIP, spot_time: 'early' }).fields.spot_time], ['04:30', undefined]);
expect('a request\'s spot time is kept the same way', [cleanRequest({ ...ASKED, spot_time: '6:15' }).fields.spot_time, cleanRequest({ ...ASKED, spot_time: '' }).fields.spot_time], ['06:15', undefined]);
expect('stops past thirty are left off', cleanItinerary({ ...TRIP, stops: Array.from({ length: 40 }, (_, i) => ({ name: `Stop ${i}` })) }).fields.stops.length, 30);
expect('a place let off elsewhere is kept apart', cleanItinerary({ ...TRIP, end_name: 'Example Airport', end_address: null }).end, { name: 'Example Airport', address: null });
expect('a PDF is known by its first bytes', [isPdf(PDF), isPdf(FILES[PNG_ID].bytes)], [true, false]);
expect('a status with neither key', statusOf([], 'x'), { company: null, own: null });

{
  const w = world();
  const paper = (paper, extra = {}) => ask(w, { action: 'read-paper', paper, type: 'application/pdf', file: b64(PDF), parts: PARTS, ...extra });
  expect('a paper with no key is not read', [(await paper('medical')).body, w.reads.length], [{ error: 'no-key' }, 0]);
  await ask(w, { action: 'link', scope: 'company', key: GOOD });
  expect('a certificate keeps the parts asked for, each once, with a day', (await paper('certificate')).body, {
    holder: 'Example ISD', insured: 'Example Tours LLC',
    parts: [{ name: 'General liability', ends_on: '2027-03-01' }, { name: 'Auto', ends_on: '2027-03-01' }], notes: null,
  });
  expect('the parts are handed to the reading', w.last, { kind: 'certificate', type: 'application/pdf', parts: PARTS });
  expect('a certificate with no parts named is not read', (await paper('certificate', { parts: [] })).body, { error: 'kind' });
  expect('a medical card is read', (await paper('medical')).body, { name: 'Pat Example', ends_on: '2028-01-15', notes: 'Needs corrective lenses.' });
  expect('a licence keeps the profile\'s own fields', (await paper('licence')).body,
    { name: 'Pat Example', ends_on: '2029-06-30', number: '12345678', state: 'TX', class: 'B', endorsements: ['P', 'S'], notes: null });
  expect('a photo is read as one', [(await paper('licence', { type: 'image/jpeg', file: b64(JPEG) })).status, w.last.type], [200, 'image/jpeg']);
  const before = w.reads.length;
  expect('a PDF said to be a photo is not read', (await paper('licence', { type: 'image/jpeg' })).body, { error: 'not-pdf' });
  expect('a file of another type is not read', (await paper('licence', { type: 'text/plain' })).body, { error: 'not-pdf' });
  expect('a file that is not base64 is not read', (await paper('licence', { file: '%%%' })).body, { error: 'not-pdf' });
  expect('a photo over 5 MB is not read', (await paper('licence', { type: 'image/jpeg', file: 'A'.repeat(7 * 1024 * 1024) })).body, { error: 'too-big' });
  expect('another kind is not read', (await paper('po')).body, { error: 'kind' });
  expect('none of those reached Claude', w.reads.length, before);
}
{
  const w = world();
  const request = body => ask(w, { action: 'read-request', today: '2027-01-10', ...body });
  expect('a request with no key is not read', (await request({ text: 'A bus please' })).body, { error: 'no-key' });
  await ask(w, { action: 'link', scope: 'me', key: GOOD });
  expect('a request is read into a draft\'s fields', (await request({ text: 'We need a bus to San Antonio on March 6.' })).body, {
    fields: {
      customer: 'Example High School', booking_contact_name: 'Pat Example', booking_contact_phone: '(555) 010-0199',
      booking_contact_email: 'pat@example.org', trip_type: 'round_trip', start_date: '2027-03-06', end_date: '2027-03-06',
      departure_time: '07:00', return_time: '19:30', pickup_location: 'Example High School',
      pickup_address: '100 Example Rd, Exampletown, TX', destination: 'San Antonio',
      stops: [{ name: 'Example Zoo', date: '2027-03-06', arrive: '10:00' }], passengers: 52, req_ada: true,
    },
    notes: 'Ask whether they need a second bus for the band.',
  });
  expect('its words and day are handed to the reading', [w.last.kind, w.last.type, w.last.today, w.last.text],
    ['request', null, '2027-01-10', 'We need a bus to San Antonio on March 6.']);
  expect('a screenshot of one is read with it', [(await request({ type: 'image/jpeg', file: b64(JPEG) })).status, w.last.type, w.last.text], [200, 'image/jpeg', '']);
  const before = w.reads.length;
  expect('nothing to read is not read', (await request({ text: '   ' })).body, { error: 'empty' });
  expect('a request over 20,000 characters is not read', (await request({ text: 'x'.repeat(20001) })).body, { error: 'too-big' });
  expect('a screenshot that is not one is not read', (await request({ text: 'hi', type: 'image/png', file: b64(JPEG) })).body, { error: 'not-pdf' });
  expect('none of those reached Claude', w.reads.length, before);
}
{
  const w = world();
  expect('a credit that is not money is refused, and nothing is linked',
    [(await ask(w, { action: 'link', scope: 'company', key: GOOD, credit: 'lots' })).body, w.rows.length], [{ error: 'credit' }, 0]);
  const linked = await ask(w, { action: 'link', scope: 'company', key: GOOD, credit: '$100' });
  expect('a key is linked with its credit, all of it left', linked.body.company.credit && [linked.body.company.credit.amount, linked.body.company.credit.left], [100, 100]);
  await ask(w, { action: 'read', document: PO_ID });
  await ask(w, { action: 'read', document: INVOICE_ID });
  expect('each reading writes its cost to the key that paid, and who asked',
    w.spends.map(x => [x.connection_id, x.kind, x.model, x.cost_usd, x.profile_id]),
    [['row-1', 'reading', 'claude-opus-5-5', 0.016, 'profile-a'], ['row-1', 'reading', 'claude-opus-5-5', 0.016, 'profile-a']]);
  expect('the credit left is the credit less what was spent', (await ask(w, { action: 'status' })).body.company.credit.left, 99.97);
  expect('a reading that is not sent costs nothing', [(await ask(w, { action: 'read', document: HOTEL_ID })).body.error, w.spends.length], ['kind', 2]);
  const topped = await ask(w, { action: 'credit', scope: 'company', credit: 250 });
  expect('a new credit counts from when it is typed', [topped.body.company.credit.amount, topped.body.company.credit.left], [250, 250]);
  expect('a credit for a key not linked is refused', (await ask(w, { action: 'credit', scope: 'me', credit: 5 })).body, { error: 'no-key' });
  expect('a credit can be cleared', (await ask(w, { action: 'credit', scope: 'company', credit: null })).body.company.credit, null);
  expect('a credit over the most is refused', (await ask(w, { action: 'credit', scope: 'company', credit: 1e9 })).body, { error: 'credit' });
}
{
  const w = world({ spendFails: true });
  await ask(w, { action: 'link', scope: 'company', key: GOOD, credit: 50 });
  expect('a cost that is not written never loses the reading', (await ask(w, { action: 'read', document: PO_ID })).body.purchase_order?.ref, 'PO-2026-0412');
}
{
  const w = world({ reading: () => ({ error: 'declined', usage: USED }) });
  await ask(w, { action: 'link', scope: 'company', key: GOOD });
  await ask(w, { action: 'read', document: PO_ID });
  expect('a paper Claude declines still costs what it used', w.spends.length, 1);
}
expect('a cost is by the model that answered', [costOf(USED), costOf({ ...USED, model: 'claude-sonnet-5-5' })], [0.016, 0.008]);
expect('a model the table does not know is counted at the dearest price', costOf({ ...USED, model: 'claude-new-9' }), 0.04);
expect('a token read from the cache costs the cache price, one written to it a quarter more',
  costOf({ model: 'claude-opus-5-5', input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 10000, cache_creation_input_tokens: 10000 }), 0.052);
expect('a model without its own cache price reads from the cache at a tenth',
  costOf({ model: 'claude-opus-4-8', input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 10000 }), 0.005);
{
  // A request's fields are ones the editor's own list of draft fields takes.
  const page = { window: {} };
  vm.runInNewContext(readFileSync(new URL('../draft-fields.js', import.meta.url), 'utf8'), page);
  const { problems } = page.window.SchedulerDraftFields;
  const one = cleanRequest({ ...ASKED, trip_type: 'one_way', buses: 3 }).fields;
  expect('a request\'s fields are all draft fields', [problems(cleanRequest(ASKED).fields), problems(one)], [[], []]);
}
expect('a round trip naming no stop goes to its destination', cleanRequest({ ...ASKED, stops: [] }).fields.stops, [{ name: 'San Antonio' }]);
{
  const one = cleanRequest({ ...ASKED, trip_type: 'one_way', stops: [], return_time: '19:30', buses: 3 }).fields;
  expect('a one-way trip ends at its drop-off, with no return time', [one.dropoff_location, one.dropoff_address, one.stops, one.return_time, one.bus_count],
    ['Hotel', '1 Hotel Way', undefined, undefined, 3]);
}
{
  const bare = cleanRequest({ ...ASKED, trip_type: '', end_date: '2027-03-01', contact_phone: 'call me', contact_email: 'pat at example', passengers: 0, wheelchair: false }).fields;
  expect('what a request does not say, or says wrong, is left out', ['trip_type', 'end_date', 'booking_contact_phone', 'booking_contact_email', 'passengers', 'req_ada'].filter(k => k in bare), []);
}
expect('a licence with no class and an odd state keeps neither', [cleanLicence({ ...LIC, class: 'D', state: 'Texas' }).class, cleanLicence({ ...LIC, class: 'D', state: 'Texas' }).state], [null, null]);
expect('a medical card with an unreadable day has none', cleanMedical({ ...MED, ends_on: '01/15/2028' }).ends_on, null);
expect('a certificate answers no parts where it shows none', cleanCertificate({ ...CERT, parts: [] }, PARTS).parts, []);
expect('a JPEG and a PNG are known by their first bytes',
  [isType(JPEG, 'image/jpeg'), isType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0]), 'image/png'), isType(JPEG, 'image/png')], [true, true, false]);

if (failed) { console.log(`\n  FAIL  ${failed} case(s)`); process.exit(1); }
console.log('\n   ok   trip-file-reader');
