// Runs the quickbooks function's handler, the Scheduler's door to QuickBooks
// Online, against a stand-in Intuit and a stand-in connections table: who may
// ask, the address Connect sends the browser to, the signed state the
// callback takes back and the ones it refuses, the row a connection saves,
// a key renewed when it is old and the new refresh key kept, a company that
// must be allowed again, and Disconnect; a trip as the invoice QuickBooks
// is sent, from the printed quote's lines in rules.ts, and the trips held back;
// and a trip's invoice previewed and made, in the real company and the
// practice one, with its row, its PDF and its history.
// The handler and the invoice are TypeScript with no imports; their types are
// taken off and the rest is run as a module.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Taking the types off is new enough in Node to warn each time it is used.
process.removeAllListeners('warning');
// The handler logs Intuit's refusals, which the cases below make on purpose.
console.warn = () => {};

const scratch = mkdtempSync(join(tmpdir(), 'check-quickbooks-'));
async function load(name) {
  const file = join(scratch, `${name}.mjs`);
  writeFileSync(file, stripTypeScriptTypes(readFileSync(new URL(`../quickbooks/${name}.ts`, import.meta.url), 'utf8')));
  return import(pathToFileURL(file).href);
}
const { accessFor, API, AUTHORIZE, changesIn, companyOf, handle, methodOf, officeDay, paymentsOf, readState, REVOKE, SCOPE, signedBy, signState, TOKENS } = await load('handler');
const { CHOICES, choiceOf, invoiceOf } = await load('invoice');
const { SchedulerSavedQuote: quote, SchedulerBilling: billing } = (await load('rules')).default;
rmSync(scratch, { recursive: true, force: true });

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

const NOW = Date.parse('2026-12-07T15:00:00Z');
const SECRET = 'practice-secret';
const FN = 'https://example.supabase.co/functions/v1/quickbooks';
const config = { clientId: 'practice-id', clientSecret: SECRET, redirectUri: `${FN}/callback`, practice: true, webhookToken: 'verifier', nightKey: 'night' };
const iso = ms => new Date(ms).toISOString();
const row = (more = {}) => ({
  realm_id: '9341', practice: true, refresh_token: 'refresh-1', refresh_expires_at: iso(NOW + 100 * 86400_000),
  access_token: 'access-1', access_expires_at: iso(NOW + 3600_000), connected_by: 'staff-1',
  connected_at: iso(NOW - 86400_000), updated_at: iso(NOW - 86400_000), ...more,
});

// A stand-in for everything the handler reaches: the table, the caller, Intuit.
// The practice company's lists, as Intuit answers them.
const QB_ITEMS = [
  { Id: '19', Name: 'Bus Rental', Type: 'Service' }, { Id: '20', Name: "Addt'l Driver", Type: 'Service' },
  { Id: '21', Name: 'Deductions', Type: 'Service' }, { Id: '22', Name: 'Hotel', Type: 'Service' },
  { Id: '23', Name: 'Landscaping', Type: 'Category' }, { Id: '24', Name: 'Mileage', Type: 'NonInventory' },
];
const PREFS = { Preferences: { SalesFormsPrefs: { CustomField: [
  { CustomField: [
    { Name: 'SalesFormsPrefs.UseSalesCustom1', Type: 'BooleanType', BooleanValue: true },
    { Name: 'SalesFormsPrefs.UseSalesCustom2', Type: 'BooleanType', BooleanValue: false },
    { Name: 'SalesFormsPrefs.UseSalesCustom3', Type: 'BooleanType', BooleanValue: true },
  ] },
  { CustomField: [
    { Name: 'SalesFormsPrefs.SalesCustomName1', Type: 'StringType', StringValue: 'P.O. Number' },
    { Name: 'SalesFormsPrefs.SalesCustomName2', Type: 'StringType', StringValue: 'Unused' },
  ] },
] } } };
// The latest invoices: a newer field by its id, the same again, an older field
// by its number, an empty field, a number field, and a field named by none.
const QB_INVOICES = [
  { Id: '151', CustomField: [{ DefinitionId: '1000000001', Name: 'P.O. Number', Type: 'StringType', StringValue: '44568937' }] },
  { Id: '150', CustomField: [{ DefinitionId: '1000000001', Name: 'P.O. Number', Type: 'StringType', StringValue: '0482' },
    { DefinitionId: '1', Name: 'P.O. Number', Type: 'StringType', StringValue: '0482' }] },
  { Id: '149', CustomField: [{ DefinitionId: '1000000002', Name: 'Dock', Type: 'StringType', StringValue: '' },
    { DefinitionId: '1000000003', Name: 'Miles', Type: 'NumberType', NumberValue: 12 },
    { DefinitionId: '1000000004', Name: 'Department', Type: 'StringType', StringValue: 'Band' }] },
  { Id: '148' },
];

function parts({ staff = 'staff-1', rows = [], keyed = true, token = null, company = 'Practice Co', companyStatus = 200, saved = null, listStatus = 200,
  trip = null, customers = [], invoiceStatus = 200, pdfStatus = 200, qb = {}, payments = {}, methods = {}, invoices = QB_INVOICES, cdc = [] } = {}) {
  const table = new Map(rows.map(r => [r.realm_id, { ...r }]));
  const calls = [];
  // The trip's rows as the caller writes them, and what each write did, in order.
  const store = { invoices: (trip?.trip_invoices ?? []).map(i => ({ ...i })), payments: (trip?.trip_payments ?? []).map(p => ({ ...p })),
    trip: null, docs: [], history: [], steps: [] };
  // Intuit answers a requestid it has seen with the invoice it made then.
  const made = new Map();
  const deps = {
    config: keyed ? config : { ...config, clientId: '', clientSecret: '' },
    now: () => NOW,
    staff: async () => staff,
    connections: async () => [...table.values()],
    connection: async realm => (table.has(realm) ? { ...table.get(realm) } : null),
    save: async r => { table.set(r.realm_id, { ...r }); },
    remove: async realm => { table.delete(realm); },
    saved: async () => saved,
    choices: CHOICES,
    choiceOf,
    invoiceOf: (t, choice, on) => invoiceOf(t, quote, choice, on),
    trip: async id => (trip?.id === id ? { ...trip, trip_invoices: store.invoices.map(i => ({ ...i })), trip_documents: [...(trip.trip_documents ?? []), ...store.docs] } : null),
    async startInvoice(tripId, position, at) {
      const id = `00000000-0000-4000-8000-00000000000${store.invoices.length + 1}`;
      store.invoices.push({ id, position, number: null, amount: null, date: null, qb_id: null, qb_status: null, sending_at: at });
      store.steps.push('start');
      return id;
    },
    async storeLegacyInvoice(tripId, position, row) {
      const id = `legacy-${store.invoices.length + 1}`;
      store.invoices.push({ id, position, ...row, qb_id: null, qb_status: null, sending_at: null });
      store.steps.push('legacy');
      return id;
    },
    async finishInvoice(id, patch) { Object.assign(store.invoices.find(i => i.id === id), patch); store.steps.push('finish'); },
    async dropInvoice(id) { store.invoices = store.invoices.filter(i => i.id !== id); store.steps.push('drop'); },
    async fileInvoice(t, pdf, qbId) { store.docs.push({ label: 'Invoice', file_path: `${t.id}/quickbooks/${qbId}/invoice.pdf`, size: pdf.byteLength }); store.steps.push('file'); return 'invoice.pdf'; },
    async history(t, changes, metadata) { store.history.push({ changes, metadata }); },
    async writePayments(tripId, inserts, updates, deletes) {
      store.payments = store.payments.filter(p => !deletes.includes(p.id));
      for (const u of updates) Object.assign(store.payments.find(p => p.id === u.id), u.row);
      store.payments.push(...inserts.map((p, i) => ({ id: `new-${i}`, ...p })));
      store.steps.push('payments');
    },
    async updateTrip(id, patch) { store.trip = patch; store.steps.push('trip'); },
    billing,
    workflow: async () => null,
    async tripsTouched(inv, pay) {
      store.asked = { invoices: inv, payments: pay };
      return trip && (store.invoices.some(i => inv.includes(i.qb_id)) || store.payments.some(p => pay.includes(p.qb_id))) ? [trip.id] : [];
    },
    get unattended() { return deps; },
    later(work) { store.later = work; },
    async fetch(url, init = {}) {
      calls.push({ url, method: init.method ?? 'GET', auth: init.headers?.Authorization ?? '', body: init.body ?? '' });
      if (url.includes('/invoice?')) {
        store.steps.push('send');
        if (invoiceStatus !== 200) return new Response(JSON.stringify({ Fault: { Error: [{ Message: 'refused' }] } }), { status: invoiceStatus });
        const id = new URL(url).searchParams.get('requestid');
        if (!made.has(id)) {
          const sent = JSON.parse(init.body);
          made.set(id, { Id: String(500 + made.size), DocNumber: String(1043 + made.size), TxnDate: sent.TxnDate,
            TotalAmt: sent.Line.reduce((n, l) => n + l.Amount, 0) });
        }
        return new Response(JSON.stringify({ Invoice: made.get(id) }), { status: 200 });
      }
      const got = url.match(/\/(invoice|payment|paymentmethod)\/(\d+)\?/);
      if (got) {
        const one = { invoice: qb, payment: payments, paymentmethod: methods }[got[1]][got[2]];
        const key = { invoice: 'Invoice', payment: 'Payment', paymentmethod: 'PaymentMethod' }[got[1]];
        // QuickBooks' answer for an object deleted or never made.
        if (one?.fault) return new Response(JSON.stringify({ Fault: { Error: [{ Message: 'failed', code: one.fault.code }] } }), { status: one.fault.status });
        return one ? new Response(JSON.stringify({ [key]: one }), { status: 200 })
          : new Response(JSON.stringify({ Fault: { Error: [{ Message: 'Object Not Found', code: '610' }], type: 'ValidationFault' } }), { status: 400 });
      }
      if (url.includes('/cdc?')) return new Response(JSON.stringify({ CDCResponse: [{ QueryResponse: cdc }] }), { status: 200 });
      if (/\/invoice\/\d+\/pdf\?/.test(url)) return new Response(pdfStatus === 200 ? '%PDF-1.4 practice' : '', { status: pdfStatus });
      if (url === TOKENS) {
        const form = new URLSearchParams(init.body);
        const t = typeof token === 'function' ? token(form) : token;
        return t?.error
          ? new Response(JSON.stringify({ error: t.error }), { status: 400 })
          : new Response(JSON.stringify(t ?? { access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 3600, x_refresh_token_expires_in: 8726400 }), { status: 200 });
      }
      if (url === REVOKE) return new Response('', { status: 200 });
      if (url.includes('/query?')) {
        const asked = decodeURIComponent(url);
        const ref = asked.match(/CustomerRef = '([^']*)'/)?.[1];
        const answer = asked.includes('from Invoice') ? { Invoice: invoices.filter(i => !ref || i.CustomerRef?.value === ref) }
          : asked.includes('from Customer') ? { Customer: customers.filter(c => asked.includes(`DisplayName = '${c.DisplayName.replace(/'/g, "\\'")}'`)) }
            : { Item: QB_ITEMS };
        return new Response(JSON.stringify({ QueryResponse: answer }), { status: listStatus });
      }
      if (url.includes('/preferences?')) return new Response(JSON.stringify(PREFS), { status: listStatus });
      if (url.includes('/companyinfo/')) {
        return new Response(JSON.stringify({ CompanyInfo: { CompanyName: company } }), { status: companyStatus });
      }
      return new Response('', { status: 404 });
    },
  };
  return { deps, table, calls, store };
}

async function post(body, { auth = 'Bearer staff', method = 'POST', origin = 'http://localhost:8641', ...opts } = {}) {
  const q = parts(opts);
  const req = new Request(FN, {
    method,
    headers: { ...(origin ? { origin } : {}), 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) },
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
  const res = await handle(req, q.deps);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, allow: res.headers.get('access-control-allow-origin'), ...q };
}

async function back(query, opts = {}) {
  const q = parts(opts);
  const res = await handle(new Request(`${FN}/callback?${new URLSearchParams(query)}`), q.deps);
  return { status: res.status, to: res.headers.get('location'), ...q };
}

const state = (more = {}) => signState(SECRET, { u: 'staff-1', o: 'http://localhost:8641', e: NOW + 600_000, n: 'n', ...more });
const settings = (origin, result) => `${origin}/scheduler/settings.html?quickbooks=${result}`;

// ── who is answered ─────────────────────────────────────────────────────────
let r = await post(null, { method: 'OPTIONS' });
expect('the log-in preview may ask', [r.status, r.allow], [204, 'http://localhost:8641']);
r = await post({ action: 'status' }, { origin: 'https://example.org' });
expect('another page is not let read the answer', r.allow, 'https://ruxio.net');
r = await post({ action: 'status' }, { auth: null });
expect('no log-in is turned away', [r.status, r.body], [401, { error: 'log-in' }]);
r = await post({ action: 'status' }, { staff: null });
expect('an account that is not staff is turned away', [r.status, r.body], [403, { error: 'not-staff' }]);
r = await post({ action: 'status' }, { keyed: false });
expect('with no Intuit keys it says so', [r.status, r.body], [503, { error: 'no-key' }]);
r = await post({ action: 'sing' });
expect('an action it does not know is refused', [r.status, r.body], [400, { error: 'action' }]);

// ── connect ─────────────────────────────────────────────────────────────────
r = await post({ action: 'connect' });
const sent = new URL(r.body.url);
expect('connect sends the browser to Intuit for the accounting scope, back to the callback',
  [r.status, `${sent.origin}${sent.pathname}`, sent.searchParams.get('client_id'), sent.searchParams.get('scope'),
    sent.searchParams.get('response_type'), sent.searchParams.get('redirect_uri')],
  [200, AUTHORIZE, 'practice-id', SCOPE, 'code', `${FN}/callback`]);
const read = await readState(SECRET, sent.searchParams.get('state'), NOW);
expect('its state names the caller and the page, for ten minutes', [read?.u, read?.o, read?.e], ['staff-1', 'http://localhost:8641', NOW + 600_000]);
r = await post({ action: 'connect' }, { origin: 'https://example.org' });
expect('a page that does not ask is not sent', [r.status, r.body], [400, { error: 'origin' }]);

// ── the state ───────────────────────────────────────────────────────────────
const good = await state();
expect('a state signed with another secret is refused', await readState('other', good, NOW), null);
expect('a state past its ten minutes is refused', await readState(SECRET, good, NOW + 600_000), null);
const [, sig] = good.split('.');
const forged = `${Buffer.from(JSON.stringify({ u: 'staff-2', o: 'http://localhost:8641', e: NOW + 600_000, n: 'n' })).toString('base64url')}.${sig}`;
expect('a state whose words were changed is refused', await readState(SECRET, forged, NOW), null);
expect('a state naming a page that does not ask is refused',
  await readState(SECRET, await state({ o: 'https://example.org' }), NOW), null);

// ── the callback ────────────────────────────────────────────────────────────
let b = await back({ code: 'code-1', realmId: '9341', state: good });
const saved = b.table.get('9341');
expect('a connection is saved and the browser goes back to Settings',
  [b.status, b.to, saved?.practice, saved?.refresh_token, saved?.access_token, saved?.connected_by],
  [303, settings('http://localhost:8641', 'connected'), true, 'refresh-2', 'access-2', 'staff-1']);
expect('its keys end when Intuit says', [saved?.access_expires_at, saved?.refresh_expires_at],
  [iso(NOW + 3600_000), iso(NOW + 8726400_000)]);
const exchange = new URLSearchParams(b.calls[0]?.body);
expect('the code is traded on the app\'s own keys, for the same callback',
  [b.calls[0]?.url, b.calls[0]?.auth, exchange.get('grant_type'), exchange.get('redirect_uri')],
  [TOKENS, `Basic ${btoa('practice-id:practice-secret')}`, 'authorization_code', `${FN}/callback`]);
b = await back({ code: 'code-1', realmId: '9341', state: 'nope.nope' });
expect('a state it did not sign saves nothing', [b.to, b.table.size, b.calls.length], [settings('https://ruxio.net', 'expired'), 0, 0]);
b = await back({ error: 'access_denied', state: good });
expect('a company refused is said so', [b.to, b.table.size], [settings('http://localhost:8641', 'declined'), 0]);
b = await back({ code: 'code-1', realmId: '../x', state: good });
expect('a company id that is not one saves nothing', [b.to, b.table.size, b.calls.length], [settings('http://localhost:8641', 'failed'), 0, 0]);
b = await back({ code: 'code-1', realmId: '9341', state: good }, { token: { error: 'invalid_grant' } });
expect('a code Intuit refuses saves nothing', [b.to, b.table.size], [settings('http://localhost:8641', 'failed'), 0]);
b = await back({ code: 'code-1', realmId: '9341', state: good }, { keyed: false });
expect('with no keys the callback saves nothing', [b.to, b.table.size], [settings('https://ruxio.net', 'failed'), 0]);
const real = { ...config, practice: false };
b = parts();
b.deps.config = real;
await handle(new Request(`${FN}/callback?${new URLSearchParams({ code: 'c', realmId: '77', state: good })}`), b.deps);
expect('a connection made with the real keys is not practice', b.table.get('77')?.practice, false);

// ── a key, renewed when old ─────────────────────────────────────────────────
let p = parts({ rows: [row()] });
let a = await accessFor(p.deps, '9341');
expect('a fresh key is used as it is', [a.token, a.base, p.calls.length], ['access-1', API.practice, 0]);
p = parts({ rows: [row({ access_expires_at: iso(NOW + 60_000) })] });
a = await accessFor(p.deps, '9341');
const renewal = new URLSearchParams(p.calls[0]?.body);
expect('a key about to end is renewed, and the new refresh key kept',
  [a.token, renewal.get('grant_type'), renewal.get('refresh_token'), p.table.get('9341').refresh_token, p.table.get('9341').connected_by],
  ['access-2', 'refresh_token', 'refresh-1', 'refresh-2', 'staff-1']);
p = parts({ rows: [row({ access_token: null, access_expires_at: null })], token: { error: 'invalid_grant' } });
expect('a refresh key Intuit no longer takes means allowing again', await accessFor(p.deps, '9341'), { problem: 'allow-again' });
p = parts({ rows: [row({ access_token: null, refresh_expires_at: iso(NOW - 1) })] });
a = await accessFor(p.deps, '9341');
expect('a refresh key past its end is not tried', [a, p.calls.length], [{ problem: 'allow-again' }, 0]);
p = parts({ rows: [row({ access_token: null })], token: { error: 'server_error' } });
expect('Intuit failing otherwise is unavailable, not allowing again', await accessFor(p.deps, '9341'), { problem: 'unavailable' });
expect('a company never connected says so', await accessFor(parts().deps, '9341'), { problem: 'not-connected' });
p = parts({ rows: [row({ practice: false })] });
expect('a real company is asked at the real address', (await accessFor(p.deps, '9341')).base, API.real);

// ── status ──────────────────────────────────────────────────────────────────
r = await post({ action: 'status' }, { rows: [row()] });
expect('status names each company, and when to allow it again', [r.status, r.body], [200, {
  practice_keys: true,
  connections: [{ realm: '9341', practice: true, company: 'Practice Co', problem: null, allow_by: row().refresh_expires_at, connected_at: row().connected_at }],
}]);
expect('its name is asked of the practice company', r.calls[0]?.url, `${API.practice}/v3/company/9341/companyinfo/9341?minorversion=75`);
r = await post({ action: 'status' }, { rows: [row({ access_expires_at: iso(NOW) })] });
expect('a renewal moves the day to allow it again by', r.body.connections[0].allow_by, iso(NOW + 8726400_000));
r = await post({ action: 'status' }, { rows: [row()], companyStatus: 401 });
expect('a company that took the app back must be allowed again', [r.body.connections[0].company, r.body.connections[0].problem], [null, 'allow-again']);
r = await post({ action: 'status' });
expect('with none connected the list is empty', r.body, { practice_keys: true, connections: [] });

// ── disconnect ──────────────────────────────────────────────────────────────
r = await post({ action: 'disconnect', realm: '9341' }, { rows: [row()] });
expect('disconnect tells Intuit and removes the row',
  [r.status, r.calls[0]?.url, JSON.parse(r.calls[0]?.body ?? '{}').token, r.table.size], [200, REVOKE, 'refresh-1', 0]);
r = await post({ action: 'disconnect', realm: '1' }, { rows: [row()] });
expect('a company not connected is not found', [r.status, r.table.size, r.calls.length], [404, 1, 0]);
r = await post({ action: 'disconnect', realm: 'x' });
expect('a company id that is not one is refused', [r.status, r.body], [400, { error: 'no-realm' }]);

// ── the invoice ─────────────────────────────────────────────────────────────
const LISTED = QB_ITEMS.filter(i => i.Type !== 'Category').map(i => ({ id: i.Id, name: i.Name }));
const FIELDS = [{ id: '1', name: 'P.O. Number', max: 31 }, { id: '3', name: 'Custom field 3', max: 31 },
  { id: '1000000004', name: 'Department', max: 1000 }, { id: '1000000001', name: 'P.O. Number', max: 1000 }];
const ITEMS = choiceOf(null, '9341', LISTED, FIELDS);
const quoteTrip = (more = {}) => ({
  trip_ref: 900001, trip_type: 'round_trip', destination: 'Exampleville, TX', start_date: '2026-12-12', end_date: '2026-12-14',
  customers: { name: 'Invented Unified School District', qb_id: '58' }, vehicle_type: null, quoted_price: 5000,
  trip_legs: [{ id: 'leg', leg: 'outbound', kind: 'round_trip', start_date: '2026-12-12', end_date: '2026-12-14', bus_count: 3,
    trip_routes: [{ id: 'route', position: 1 }] }],
  trip_stops: [
    { route_id: 'route', type: 'pickup', position: 0, address: '100 Invented Way, Sampletown, TX 78500' },
    { route_id: 'route', type: 'stop', position: 1, depart_prev: '06:00' },
    { route_id: 'route', type: 'return', position: 2, depart_prev: '18:00' },
  ],
  trip_assignments: [], trip_quote_lines: [], ...more,
});
const qline = (kind, quantity, cost, amount, more = {}) => ({ position: 0, kind, item: '', description: null, quantity, cost, amount, ...more });

let built = invoiceOf(quoteTrip({ trip_quote_lines: [
  qline('rental', 2, 1500, 3000),
  qline('discount', 1, -200, -200, { position: 1, item: 'Deductions', description: 'Returning customer' }),
], po_ref: '0482' }), quote, ITEMS, '2026-12-07');
expect('a trip is its customer, its day, its trip number, and the quote\'s lines',
  [built.invoice?.CustomerRef, built.invoice?.TxnDate, built.invoice?.PrivateNote, built.total],
  [{ value: '58' }, '2026-12-07', 'Trip 900001', 2800]);
expect('a line goes with its item, quantity and rate when they make its amount',
  built.invoice?.Line?.[0]?.SalesItemLineDetail, { ItemRef: { value: '19' }, Qty: 2, UnitPrice: 1500 });
expect('a rental\'s words are the printed quote\'s, line breaks and all',
  built.invoice?.Line?.[0]?.Description, quote.lines(quoteTrip({ trip_quote_lines: [qline('rental', 2, 1500, 3000)] }))[0].desc);
expect('a discount is a negative line on Deductions',
  [built.invoice?.Line?.[1]?.Amount, built.invoice?.Line?.[1]?.SalesItemLineDetail?.ItemRef, built.invoice?.Line?.[1]?.Description],
  [-200, { value: '21' }, 'Returning customer']);
expect('no line names tax', built.invoice?.Line?.some(l => 'TaxCodeRef' in l.SalesItemLineDetail), false);
expect('the PO goes in the chosen custom field', built.invoice?.CustomField, [{ DefinitionId: '1', Type: 'StringType', StringValue: '0482' }]);
expect('a PO longer than the field keeps is held back',
  invoiceOf(quoteTrip({ po_ref: 'P'.repeat(32) }), quote, ITEMS, '2026-12-07'),
  { held: 'its PO number is longer than the 31 characters QuickBooks keeps' });
expect('a long PO with no field chosen is no reason to hold the trip',
  'invoice' in invoiceOf(quoteTrip({ po_ref: 'P'.repeat(32) }), quote, { ...ITEMS, poField: null }, '2026-12-07'), true);
expect('a newer field takes a PO by its id, up to the 1,000 characters it keeps',
  invoiceOf(quoteTrip({ po_ref: 'P'.repeat(1000) }), quote, { ...ITEMS, poField: FIELDS[3] }, '2026-12-07').invoice?.CustomField?.[0]?.DefinitionId,
  '1000000001');
expect('a PO longer than a newer field keeps is held back',
  invoiceOf(quoteTrip({ po_ref: 'P'.repeat(1001) }), quote, { ...ITEMS, poField: FIELDS[3] }, '2026-12-07'),
  { held: 'its PO number is longer than the 1000 characters QuickBooks keeps' });
expect('with no PO field chosen the PO is left off',
  'CustomField' in invoiceOf(quoteTrip({ po_ref: '0482' }), quote, { ...ITEMS, poField: null }, '2026-12-07').invoice, false);

built = invoiceOf(quoteTrip(), quote, ITEMS, '2026-12-07');
expect('a price that three buses do not share evenly goes as its amount alone',
  [built.invoice?.Line?.length, built.invoice?.Line?.[0]?.Amount, built.invoice?.Line?.[0]?.SalesItemLineDetail],
  [1, 5000, { ItemRef: { value: '19' } }]);
built = invoiceOf(quoteTrip({ trip_type: 'dropoff_pickup', quoted_price: 1000.01, trip_legs: [
  { id: 'drop', leg: 'outbound', kind: 'one_way', start_date: '2026-12-12', end_date: '2026-12-12', bus_count: 1, trip_routes: [{ id: 'r1', position: 1 }] },
  { id: 'pick', leg: 'return', kind: 'one_way', start_date: '2026-12-14', end_date: '2026-12-14', bus_count: 1, trip_routes: [{ id: 'r2', position: 1 }] },
] }), quote, ITEMS, '2026-12-07');
expect('a drop-off and pickup is two rentals sharing the price to the cent', [built.lines?.map(l => l.amount), built.total], [[500.01, 500], 1000.01]);
expect('a long description is cut to what QuickBooks keeps',
  invoiceOf(quoteTrip({ trip_quote_lines: [qline('rental', 1, 5000, 5000, { description: 'x'.repeat(5000) })] }), quote, ITEMS, '2026-12-07')
    .lines?.[0]?.desc.length, 4000);
expect('relief and second drivers both post to the additional driver\'s item',
  invoiceOf(quoteTrip({ trip_quote_lines: [qline('relief', 1, 100, 100), qline('second_driver', 1, 100, 100, { position: 1 })] }), quote, ITEMS, '2026-12-07')
    .lines?.map(l => l.itemId), ['20', '20']);
const CARD = { ...ITEMS, items: { ...ITEMS.items, card_fee: { id: '30', name: 'Credit Card Fee' } } };
built = invoiceOf(quoteTrip({ quoted_price: 4368, trip_quote_lines: [qline('rental', 3, 1400, 4200),
  qline('card_fee', 1, 168, 168, { position: 1, item: 'Credit Card Fee', description: '4% credit card processing fee.' })] }), quote, CARD, '2026-12-07');
expect('a card fee is a line of its own on its own item',
  [built.invoice?.Line?.[1]?.SalesItemLineDetail, built.invoice?.Line?.[1]?.Description, built.total],
  [{ ItemRef: { value: '30' }, Qty: 1, UnitPrice: 168 }, '4% credit card processing fee.', 4368]);
expect('a card fee with no item chosen is held back, as a company with no Credit Card Fee item has none',
  invoiceOf(quoteTrip({ trip_quote_lines: [qline('card_fee', 1, 168, 168)] }), quote, ITEMS, '2026-12-07'),
  { held: 'no QuickBooks item is chosen for card fee lines' });

expect('a customer not linked to QuickBooks is held back',
  invoiceOf(quoteTrip({ customers: { name: 'Invented Unified School District', qb_id: null } }), quote, ITEMS, '2026-12-07'),
  { held: "Invented Unified School District isn't linked to a QuickBooks customer" });
expect('an Other line is held back',
  invoiceOf(quoteTrip({ trip_quote_lines: [qline('rental', 1, 100, 100), qline('other', 1, 50, 50, { position: 1, item: 'Parking' })] }), quote, ITEMS, '2026-12-07'),
  { held: 'its line "Parking" has no QuickBooks item' });
expect('a kind with no item chosen is held back',
  invoiceOf(quoteTrip({ trip_quote_lines: [qline('hotel', 1, 100, 100)] }), quote, { ...ITEMS, items: { ...ITEMS.items, hotel: null } }, '2026-12-07'),
  { held: 'no QuickBooks item is chosen for hotel lines' });
expect('a trip with no price is held back',
  invoiceOf(quoteTrip({ quoted_price: null }), quote, ITEMS, '2026-12-07'), { held: 'it has no price' });

// ── the company's choice ────────────────────────────────────────────────────
const ids = c => [Object.fromEntries(Object.entries(c.items).map(([k, v]) => [k, v?.id ?? null])), c.poField?.id ?? null];
expect('with nothing saved each item is found by the office\'s name, and the PO is the first field it has',
  ids(choiceOf(null, '9341', LISTED, FIELDS)), [{ rental: '19', driver: '20', hotel: '22', discount: '21', card_fee: null }, '1']);
expect('a saved choice is kept',
  ids(choiceOf({ realm: '9341', items: { rental: '24' }, po_field: '3' }, '9341', LISTED, FIELDS))[0].rental, '24');
expect('a choice saved for another company is not used',
  ids(choiceOf({ realm: '77', items: { rental: '24' }, po_field: '3' }, '9341', LISTED, FIELDS)), ids(choiceOf(null, '9341', LISTED, FIELDS)));
expect('a saved item the company no longer has is none',
  ids(choiceOf({ realm: '9341', items: { rental: '99' } }, '9341', LISTED, FIELDS))[0].rental, null);
expect('a PO field saved as none stays none', ids(choiceOf({ realm: '9341', po_field: '' }, '9341', LISTED, FIELDS))[1], null);
const NEWER = [{ id: '1000000002', name: 'Booking Contact', max: 1000 }, { id: '1000000001', name: 'P.O. Number', max: 1000 }];
const fieldIds = c => [c.poField?.id ?? null, c.contactField?.id ?? null];
expect('with no field chosen, the PO and the contact go to the fields named for them, whatever their order',
  [fieldIds(choiceOf(null, '9341', LISTED, NEWER)), fieldIds(choiceOf({ realm: '9341', po_field: null }, '9341', LISTED, NEWER))],
  [['1000000001', '1000000002'], ['1000000001', '1000000002']]);
expect('a field named for something else is never the PO\'s or the contact\'s',
  fieldIds(choiceOf(null, '9341', LISTED, [FIELDS[1], FIELDS[2]])), [null, null]);
expect('PO field names QuickBooks companies use are all known',
  ['PO', 'P.O. #', 'PO Number', 'Purchase Order', 'p.o. no.'].map(name => choiceOf(null, '9341', LISTED, [{ id: 'x', name, max: 31 }]).poField?.id ?? null),
  ['x', 'x', 'x', 'x', 'x']);
expect('names are matched whatever their case',
  ids(choiceOf(null, '9341', [{ id: '5', name: 'bus rental' }], []))[0].rental, '5');

r = await post({ action: 'options', realm: '9341' }, { rows: [row()], saved: { realm: '9341', items: { hotel: '24' }, po_field: '3' } });
expect('options lists the items a line can name, not a category, by name',
  r.body.items?.map(i => i.name), ["Addt'l Driver", 'Bus Rental', 'Deductions', 'Hotel', 'Mileage']);
expect('options lists the older fields turned on, then the newer text fields its latest invoices carry a value in, by name',
  r.body.fields, FIELDS);
expect('options asks for the latest invoices with their newer fields',
  r.calls?.some(c => decodeURIComponent(c.url).includes('from Invoice orderby MetaData.CreateTime desc') && c.url.includes('include=enhancedAllCustomFields')), true);
expect('options answers the choice the page shows, saved or found by name',
  r.body.chosen, { items: { rental: '19', driver: '20', hotel: '24', discount: '21', card_fee: null }, po_field: '3', contact_field: null });
expect('options names each choice for the page', r.body.choices?.map(c => c.key), ['rental', 'driver', 'hotel', 'discount', 'card_fee']);
r = await post({ action: 'options', realm: '9341' });
expect('options for a company not connected says so', [r.status, r.body], [409, { error: 'not-connected' }]);
r = await post({ action: 'options', realm: '9341' }, { rows: [row()], listStatus: 500 });
expect('a list QuickBooks does not answer is unavailable', [r.status, r.body], [502, { error: 'unavailable' }]);

// ── a trip's invoice ────────────────────────────────────────────────────────
const TRIP_ID = '11111111-1111-4111-8111-111111111111';
const realCo = row({ practice: false });
const invoiceTrip = (more = {}) => quoteTrip({ id: TRIP_ID, confirmed: true, cancelled_at: null, trip_invoices: [], trip_documents: [],
  trip_quote_lines: [qline('rental', 2, 1500, 3000)], ...more });

expect('an invoice goes to the one real company, or with none the one practice company',
  [companyOf([row(), realCo])?.practice, companyOf([row()])?.practice, companyOf([realCo, { ...realCo, realm_id: '2' }]), companyOf([])],
  [false, true, null, null]);
expect('an invoice is dated the office\'s day', officeDay(Date.parse('2026-12-08T03:00:00Z')), '2026-12-07');

r = await post({ action: 'preview', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip() });
expect('preview shows the customer, the lines and the total, and nothing holding it back',
  [r.status, r.body.customer, r.body.lines?.map(l => [l.item, l.qty, l.rate, l.amount]), r.body.total, r.body.held, 'invoice' in r.body],
  [200, 'Invented Unified School District', [['Bus Rental', 2, 1500, 3000]], 3000, null, false]);
expect('preview writes nothing', [r.store.steps, r.store.history.length], [[], 0]);
r = await post({ action: 'preview', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip({ confirmed: false }) });
expect('a trip not confirmed is held back', r.body.held, "it isn't confirmed");
r = await post({ action: 'preview', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip({ trip_invoices: [{ id: 'x', position: 0, number: '1001', amount: 3000, date: '2026-11-01', qb_id: null, qb_status: null, sending_at: null }] }) });
expect('a legacy invoice remains visible while QuickBooks can preview its separate invoice', [r.body.held, r.body.total], [null, 3000]);
const unlinked = { Id: '500', DocNumber: '1043', TxnDate: '2026-12-07', TotalAmt: 3000, Balance: 3000, PrivateNote: 'Trip 900001', CustomerRef: { value: '58' } };
r = await post({ action: 'preview', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip(), invoices: [unlinked] });
const invoiceQuery = decodeURIComponent(r.calls.find(c => c.url.includes('/query?') && decodeURIComponent(c.url).includes('from Invoice'))?.url ?? '');
expect('an invoice made before its row was saved is found among the trip customer\'s invoices only',
  [r.body.made?.qb_id, invoiceQuery.includes("where CustomerRef = '58'")], ['500', true]);
r = await post({ action: 'preview', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip(), invoices: [{ ...unlinked, CustomerRef: { value: '99' } }] });
expect('another customer\'s invoice with the same note is not the trip\'s', [r.body.made, r.body.total], [undefined, 3000]);
r = await post({ action: 'preview', trip: '22222222-2222-4222-8222-222222222222' }, { rows: [realCo], trip: invoiceTrip() });
expect('a trip the caller cannot read is not found', [r.status, r.body], [404, { error: 'no-trip' }]);
r = await post({ action: 'preview', trip: TRIP_ID }, { trip: invoiceTrip() });
expect('with no company connected it says so', [r.status, r.body], [409, { error: 'not-connected' }]);

r = await post({ action: 'create', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip() });
const send = r.calls.find(c => c.url.includes('/invoice?'));
expect('create saves the row as sending, then sends it under the row\'s id, fills the row in, and files the PDF',
  [r.status, r.store.steps, new URL(send?.url ?? FN).searchParams.get('requestid'), r.store.invoices[0]],
  [200, ['start', 'send', 'finish', 'trip', 'file'], r.store.invoices[0]?.id,
    { id: r.store.invoices[0]?.id, position: 0, number: '1043', amount: 3000, date: '2026-12-07', qb_id: '500', qb_status: 'active', sending_at: null }]);
expect('it answers the invoice made, filed',
  r.body.made, { id: r.store.invoices[0]?.id, qb_id: '500', number: '1043', amount: 3000, date: '2026-12-07', qb_status: 'active', filed: true });
expect('the trip\'s history names the invoice, and the file',
  r.store.history.map(h => h.changes[0].after), ['1043 · $3,000.00', 'Invoice uploaded']);

r = await post({ action: 'create', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip({
  invoice_number: '1001', invoiced: true, invoice_status: 'Invoiced',
}) });
expect('creating Online keeps the old manual invoice in a separate history row',
  [r.store.steps, r.store.invoices.map(i => [i.position, i.number, i.qb_id, i.qb_status]), r.store.trip],
  [['legacy', 'start', 'send', 'finish', 'trip', 'file'], [[0, '1001', null, null], [1, '1043', '500', 'active']],
    { invoice_number: '1043' }]);

r = await post({ action: 'create', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip(), invoiceStatus: 400 });
expect('an invoice QuickBooks refuses takes its row back out', [r.status, r.body, r.store.invoices.length, r.store.history.length],
  [502, { error: 'refused' }, 0, 0]);
r = await post({ action: 'create', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip(), invoiceStatus: 503 });
expect('an invoice QuickBooks may have made leaves its row sending', [r.status, r.store.invoices.map(i => !!i.sending_at)], [502, [true]]);
const sending = { id: '33333333-3333-4333-8333-333333333333', position: 0, number: null, amount: null, date: null, qb_id: null, sending_at: iso(NOW - 60_000) };
r = await post({ action: 'create', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip({ trip_invoices: [sending] }) });
expect('a row left sending is sent again under its own id, so Intuit answers the invoice already made',
  [r.store.steps, new URL(r.calls.find(c => c.url.includes('/invoice?')).url).searchParams.get('requestid'), r.store.invoices.length],
  [['send', 'finish', 'trip', 'file'], sending.id, 1]);
const madeRow = { ...sending, sending_at: null, qb_id: '500', qb_status: 'active', number: '1043', amount: 3000, date: '2026-12-07' };
r = await post({ action: 'create', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip({ trip_invoices: [madeRow] }) });
expect('an invoice made with no PDF filed is only filed', [r.store.steps, r.body.made?.filed], [['file'], true]);
r = await post({ action: 'create', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip({ trip_invoices: [madeRow], trip_documents: [{ label: 'Invoice', file_path: `${TRIP_ID}/quickbooks/500/invoice.pdf` }] }) });
expect('an invoice made and filed is never made again', [r.store.steps, r.body.made?.number], [[], '1043']);
r = await post({ action: 'create', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip(), pdfStatus: 500 });
expect('a PDF that does not come leaves the invoice made, not filed', [r.status, r.body.made?.filed, r.store.invoices[0]?.qb_id], [200, false, '500']);
r = await post({ action: 'create', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip({ cancelled_at: iso(NOW) }) });
expect('a trip held back is not sent', [r.status, r.body, r.store.steps], [409, { error: 'held', held: 'it is cancelled' }, []]);

const PRACTICE_CUSTOMERS = [{ Id: '7', DisplayName: 'Invented Unified School District' }];
r = await post({ action: 'preview', trip: TRIP_ID }, { rows: [row()], trip: invoiceTrip({ customers: { name: 'Invented Unified School District', qb_id: '58' } }), customers: PRACTICE_CUSTOMERS });
expect('in the practice company the customer is found by its name, not the real company\'s id',
  [r.body.practice, r.body.held, r.body.lines?.length], [true, null, 1]);
r = await post({ action: 'create', trip: TRIP_ID }, { rows: [row()], trip: invoiceTrip(), customers: PRACTICE_CUSTOMERS });
expect('create in the practice company makes the invoice there and writes nothing on the trip',
  [r.status, r.store.steps, r.store.history.length, JSON.parse(r.calls.find(c => c.url.includes('/invoice?')).body).CustomerRef, r.body.made?.number],
  [200, ['send'], 0, { value: '7' }, '1043']);
r = await post({ action: 'preview', trip: TRIP_ID }, { rows: [row()], trip: invoiceTrip() });
expect('a customer the practice company has no one of that name for is held back',
  r.body.held, 'the practice company has no customer named Invented Unified School District');

// ── what comes back ──
expect('a payment method is named as the scheduler names it',
  ['Check', 'Visa', 'American Express', 'ACH Transfer', 'Zelle', 'Cash', 'Venmo', ''].map(methodOf),
  ['Check', 'Card', 'Card', 'ACH', 'Zelle', 'Cash', 'Other', null]);
const paidInv = { Id: '500', DocNumber: '1043', TxnDate: '2026-12-07', TotalAmt: 3000, Balance: 0,
  LinkedTxn: [{ TxnId: '900', TxnType: 'Payment' }, { TxnId: '901', TxnType: 'Payment' }] };
const PAYS = {
  900: { Id: '900', TxnDate: '2026-12-10', PaymentRefNum: '4417', PaymentMethodRef: { value: '2' },
    Line: [{ Amount: 1000, LinkedTxn: [{ TxnId: '500', TxnType: 'Invoice' }] }] },
  // One payment paying this invoice and another: only this invoice's share is the trip's.
  901: { Id: '901', TxnDate: '2026-12-12', PaymentMethodRef: { value: '3', name: 'Visa' },
    Line: [{ Amount: 2000, LinkedTxn: [{ TxnId: '500', TxnType: 'Invoice' }] }, { Amount: 750, LinkedTxn: [{ TxnId: '501', TxnType: 'Invoice' }] }] },
};
const METHODS = { 2: { Id: '2', Name: 'Check' } };
expect('a payment is read for this invoice\'s share, its method by name',
  paymentsOf('500', [PAYS[900], PAYS[901]], new Map([['2', 'Check']])),
  [{ qb_id: '900', amount: 1000, date: '2026-12-10', method: 'Check', ref: '4417' },
    { qb_id: '901', amount: 2000, date: '2026-12-12', method: 'Card', ref: null }]);

const typedPay = { id: 'typed-1', position: 0, amount: 0.5, date: '2026-11-01', method: 'Cash', ref: null, qb_id: null };
const madeTrip = (more = {}) => invoiceTrip({ trip_invoices: [madeRow], trip_documents: [{ label: 'Invoice', file_path: `${TRIP_ID}/quickbooks/500/invoice.pdf` }], trip_payments: [],
  quoted_price: 3000, contract_status: 'Signed', date_paid: null, balance_paid: false,
  invoice_status: 'Invoiced', invoiced: true, invoice_number: '1043', ...more });
r = await post({ action: 'refresh', trip: TRIP_ID }, { rows: [realCo], trip: madeTrip(), qb: { 500: paidInv }, payments: PAYS, methods: METHODS });
expect('refresh writes each payment against the invoice as a QuickBooks row',
  [r.status, r.body.changed, r.store.payments.map(p => [p.qb_id, p.amount, p.method, p.ref, p.position])],
  [200, true, [['900', 1000, 'Check', '4417', 0], ['901', 2000, 'Card', null, 1]]]);
r = await post({ action: 'refresh', trip: TRIP_ID }, { rows: [realCo], trip: madeTrip(), qb: { 500: { ...paidInv, Balance: 3000, LinkedTxn: [],
  CustomField: [{ DefinitionId: '1000000002', Name: 'Booking Contact', Type: 'StringType', StringValue: 'Ada' },
    { DefinitionId: '1000000001', Name: 'P.O. Number', Type: 'StringType', StringValue: '0482' }] } } });
expect('the PO read back is the one in the field named for it', r.body.invoice?.po, '0482');
r = await post({ action: 'refresh', trip: TRIP_ID }, { rows: [realCo], trip: madeTrip(), qb: { 500: paidInv }, payments: PAYS, methods: METHODS });
expect('a trip paid in full reads paid, on the last payment\'s day', r.store.trip,
  { balance_paid: true, date_paid: '2026-12-12' });
expect('the trip\'s history names each payment read',
  r.store.history[0]?.changes.map(c => c.after), ['$1,000.00 · Check · 2026-12-10', '$2,000.00 · Card · 2026-12-12']);

r = await post({ action: 'refresh', trip: TRIP_ID }, { rows: [realCo], qb: { 500: paidInv }, payments: PAYS, methods: METHODS,
  trip: madeTrip({ trip_payments: [typedPay, { id: 'qb-900', position: 1, qb_id: '900', amount: 1000, date: '2026-12-10', method: 'Check', ref: '4417' },
    { id: 'qb-777', position: 2, qb_id: '777', amount: 400, date: '2026-12-01', method: 'Card', ref: null }], balance_paid: false }) });
expect('a payment read before is kept, a typed one is left, and one QuickBooks no longer has goes',
  r.store.payments.map(p => p.id), ['typed-1', 'qb-900', 'new-0']);
expect('the new row comes after every row the trip has', r.store.payments.find(p => p.id === 'new-0')?.position, 3);

const unpaidInv = { ...paidInv, Balance: 3000, LinkedTxn: [] };
r = await post({ action: 'refresh', trip: TRIP_ID }, { rows: [realCo], trip: madeTrip(), qb: { 500: unpaidInv } });
expect('nothing new in QuickBooks writes nothing', [r.body.changed, r.store.steps, r.store.history.length], [false, [], 0]);
r = await post({ action: 'refresh', trip: TRIP_ID }, { rows: [realCo], trip: madeTrip({
  trip_payments: [{ id: 'qb-900', position: 0, qb_id: '900', amount: 1000, date: '2026-12-10', method: 'Check', ref: '4417' }],
}) });
expect('a deleted QuickBooks invoice is retired and its QuickBooks payment no longer counts',
  [r.body.invoiceStatus, r.store.invoices[0].qb_status, r.store.payments, r.store.trip],
  ['deleted', 'deleted', [], { invoice_status: 'Pending', invoiced: false, invoice_number: null }]);
expect('the deleted invoice\'s history names each payment it took off', r.store.history[0]?.changes[1],
  { field: 'payment', label: 'Payment', before: '$1,000.00 · Check · 2026-12-10', after: null });
for (const fault of [{ status: 400, code: '2010' }, { status: 404, code: '' }, { status: 503, code: '' }]) {
  r = await post({ action: 'refresh', trip: TRIP_ID }, { rows: [realCo], trip: madeTrip({
    trip_payments: [{ id: 'qb-900', position: 0, qb_id: '900', amount: 1000, date: '2026-12-10', method: 'Check', ref: '4417' }],
  }), qb: { 500: { fault } } });
  expect(`a ${fault.status} that is not Object Not Found changes nothing`,
    [r.status === 200, r.store.invoices[0].qb_status, r.store.payments.length, r.store.trip, r.store.history.length],
    [false, 'active', 1, null, 0]);
}
r = await post({ action: 'refresh', trip: TRIP_ID }, { rows: [realCo], trip: madeTrip({
  trip_payments: [{ id: 'qb-900', position: 0, qb_id: '900', amount: 1000, date: '2026-12-10', method: 'Check', ref: '4417' }],
}), qb: { 500: { ...unpaidInv, PrivateNote: 'Voided by QuickBooks' } } });
expect('a voided QuickBooks invoice stays historical and cannot be printed',
  [r.body.invoiceStatus, r.body.invoice.status, r.store.invoices[0].qb_status, r.store.payments, r.store.trip],
  ['voided', 'voided', 'voided', [], { invoice_status: 'Pending', invoiced: false, invoice_number: null }]);
r = await post({ action: 'refresh', trip: TRIP_ID }, { rows: [realCo], trip: madeTrip(), qb: { 500: { ...unpaidInv, TotalAmt: 3200 } } });
expect('an invoice changed in QuickBooks is changed on the trip', [r.store.invoices[0].amount, r.store.history[0]?.changes[0]],
  [3200, { field: 'invoice', label: 'Invoice', before: '$3,000.00', after: '$3,200.00' }]);
r = await post({ action: 'refresh', trip: TRIP_ID }, { rows: [realCo], trip: invoiceTrip() });
expect('a trip with no invoice made has nothing to read', [r.status, r.body.invoice, r.calls.length], [200, null, 0]);

const practiceInv = { ...paidInv, PrivateNote: 'Trip 100873', CustomerRef: { value: '7' } };
r = await post({ action: 'refresh', trip: TRIP_ID }, { rows: [row()], customers: PRACTICE_CUSTOMERS, invoices: [{ Id: '9', PrivateNote: 'Trip 1', CustomerRef: { value: '7' } }, practiceInv],
  trip: madeTrip({ trip_ref: '100873', trip_invoices: [] }), payments: PAYS, methods: METHODS });
expect('in the practice company the invoice is found by its note and nothing is written',
  [r.body.practice, r.body.invoice?.qb_id, r.body.would?.inserts.length, r.body.would?.tripPatch, r.store.steps],
  [true, '500', 2, { balance_paid: true, date_paid: '2026-12-12' }, []]);

// ── what QuickBooks says changed ──
expect('a message in Intuit\'s older shape names each invoice and payment, by company',
  [...changesIn({ eventNotifications: [{ realmId: '9', dataChangeEvent: { entities: [
    { name: 'Payment', id: '900', operation: 'Create' }, { name: 'Customer', id: '4', operation: 'Update' }, { name: 'Payment', id: '777', operation: 'Delete' }] } }] })],
  [['9', [{ name: 'Payment', id: '900', deleted: false }, { name: 'Payment', id: '777', deleted: true }]]]);
expect('a message of CloudEvents names them the same',
  [...changesIn([{ type: 'qbo.invoice.updated.v1', intuitaccountid: '9', intuitentityid: '500' }, { type: 'qbo.payment.voided.v1', intuitaccountid: '9', intuitentityid: '901' }])],
  [['9', [{ name: 'Invoice', id: '500', deleted: false }, { name: 'Payment', id: '901', deleted: true }]]]);
const sign = async (token, text) => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(token), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Buffer.from(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text))).toString('base64');
};
expect('a message is taken only under the verifier token\'s signature',
  [await signedBy('verifier', 'body', await sign('verifier', 'body')), await signedBy('verifier', 'body', await sign('other', 'body')),
    await signedBy('', 'body', await sign('verifier', 'body')), await signedBy('verifier', 'body', null)], [true, false, false, false]);

async function hook(body, { token = 'verifier', ...opts } = {}) {
  const q = parts(opts);
  const text = JSON.stringify(body);
  const res = await handle(new Request(`${FN}/webhook`, { method: 'POST', headers: { 'intuit-signature': await sign(token, text) }, body: text }), q.deps);
  await q.store.later;
  return { status: res.status, ...q };
}
const realRow = { ...realCo, realm_id: '9' };
const told = { eventNotifications: [{ realmId: '9', dataChangeEvent: { entities: [{ name: 'Payment', id: '900', operation: 'Create' }] } }] };
r = await hook(told, { rows: [realRow], trip: madeTrip(), qb: { 500: paidInv }, payments: PAYS, methods: METHODS });
expect('a payment QuickBooks tells of is read back onto the trip its invoice is on',
  [r.status, r.store.asked, r.store.payments.map(p => p.qb_id), r.store.trip], [200, { invoices: ['500'], payments: ['900'] }, ['900', '901'], { balance_paid: true, date_paid: '2026-12-12' }]);
r = await hook(told, { token: 'other', rows: [realRow], trip: madeTrip(), qb: { 500: paidInv }, payments: PAYS });
expect('a message not signed with the verifier token is refused and read nothing', [r.status, r.calls.length], [401, 0]);
r = await hook({ ...told, eventNotifications: [{ ...told.eventNotifications[0], realmId: realRow.realm_id }] }, { rows: [{ ...realRow, practice: true }], trip: madeTrip(), qb: { 500: paidInv }, payments: PAYS });
expect('a message about the practice company writes nothing', [r.status, r.store.steps], [200, []]);

async function nightRun({ key = 'night', ...opts } = {}) {
  const q = parts(opts);
  const res = await handle(new Request(FN, { method: 'POST', headers: { 'x-night-key': key }, body: '{}' }), q.deps);
  return { status: res.status, body: await res.json(), ...q };
}
r = await nightRun({ rows: [realRow], trip: madeTrip(), qb: { 500: paidInv }, payments: PAYS, methods: METHODS,
  cdc: [{ Payment: [{ Id: '901' }] }, { Invoice: [{ Id: '148', status: 'Deleted' }] }] });
expect('the nightly run reads back what QuickBooks changed since the night before',
  [r.status, r.body, decodeURIComponent(r.calls.find(c => c.url.includes('/cdc?')).url).includes(`changedSince=${new Date(NOW - 29 * 24 * 3600_000).toISOString()}`)],
  [200, { companies: 1, trips: 1, written: 1 }, true]);
r = await nightRun({ key: 'wrong', rows: [realRow] });
expect('the nightly run without its key is refused', [r.status, r.calls.length], [401, 0]);
r = await nightRun({ rows: [row()] });
expect('the nightly run asks no practice company', [r.status, r.body, r.calls.length], [200, { companies: 0, trips: 0, written: 0 }, 0]);

console.log(failed ? `\n  ${failed} fault(s) in quickbooks` : '');
process.exit(failed ? 1 : 0);
