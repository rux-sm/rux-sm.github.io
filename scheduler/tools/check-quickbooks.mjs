// Runs the quickbooks function's handler, the Scheduler's door to QuickBooks
// Online, against a stand-in Intuit and a stand-in connections table: who may
// ask, the address Connect sends the browser to, the signed state the
// callback takes back and the ones it refuses, the row a connection saves,
// a key renewed when it is old and the new refresh key kept, a company that
// must be allowed again, and Disconnect. The handler is TypeScript with no
// imports; its types are taken off and the rest is run as a module.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Taking the types off is new enough in Node to warn each time it is used.
process.removeAllListeners('warning');
// The handler logs Intuit's refusals, which the cases below make on purpose.
console.warn = () => {};

const source = readFileSync(new URL('../quickbooks/handler.ts', import.meta.url), 'utf8');
const scratch = mkdtempSync(join(tmpdir(), 'check-quickbooks-'));
const file = join(scratch, 'handler.mjs');
writeFileSync(file, stripTypeScriptTypes(source));
const { accessFor, API, AUTHORIZE, handle, readState, REVOKE, SCOPE, signState, TOKENS } = await import(pathToFileURL(file).href);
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
const config = { clientId: 'practice-id', clientSecret: SECRET, redirectUri: `${FN}/callback`, practice: true };
const iso = ms => new Date(ms).toISOString();
const row = (more = {}) => ({
  realm_id: '9341', practice: true, refresh_token: 'refresh-1', refresh_expires_at: iso(NOW + 100 * 86400_000),
  access_token: 'access-1', access_expires_at: iso(NOW + 3600_000), connected_by: 'staff-1',
  connected_at: iso(NOW - 86400_000), updated_at: iso(NOW - 86400_000), ...more,
});

// A stand-in for everything the handler reaches: the table, the caller, Intuit.
function parts({ staff = 'staff-1', rows = [], keyed = true, token = null, company = 'Practice Co', companyStatus = 200 } = {}) {
  const table = new Map(rows.map(r => [r.realm_id, { ...r }]));
  const calls = [];
  const deps = {
    config: keyed ? config : { ...config, clientId: '', clientSecret: '' },
    now: () => NOW,
    staff: async () => staff,
    connections: async () => [...table.values()],
    connection: async realm => (table.has(realm) ? { ...table.get(realm) } : null),
    save: async r => { table.set(r.realm_id, { ...r }); },
    remove: async realm => { table.delete(realm); },
    async fetch(url, init = {}) {
      calls.push({ url, method: init.method ?? 'GET', auth: init.headers?.Authorization ?? '', body: init.body ?? '' });
      if (url === TOKENS) {
        const form = new URLSearchParams(init.body);
        const t = typeof token === 'function' ? token(form) : token;
        return t?.error
          ? new Response(JSON.stringify({ error: t.error }), { status: 400 })
          : new Response(JSON.stringify(t ?? { access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 3600, x_refresh_token_expires_in: 8726400 }), { status: 200 });
      }
      if (url === REVOKE) return new Response('', { status: 200 });
      if (url.includes('/companyinfo/')) {
        return new Response(JSON.stringify({ CompanyInfo: { CompanyName: company } }), { status: companyStatus });
      }
      return new Response('', { status: 404 });
    },
  };
  return { deps, table, calls };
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
expect('another page is not let read the answer', r.allow, 'https://rux-sm.github.io');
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
expect('a state it did not sign saves nothing', [b.to, b.table.size, b.calls.length], [settings('https://rux-sm.github.io', 'expired'), 0, 0]);
b = await back({ error: 'access_denied', state: good });
expect('a company refused is said so', [b.to, b.table.size], [settings('http://localhost:8641', 'declined'), 0]);
b = await back({ code: 'code-1', realmId: '../x', state: good });
expect('a company id that is not one saves nothing', [b.to, b.table.size, b.calls.length], [settings('http://localhost:8641', 'failed'), 0, 0]);
b = await back({ code: 'code-1', realmId: '9341', state: good }, { token: { error: 'invalid_grant' } });
expect('a code Intuit refuses saves nothing', [b.to, b.table.size], [settings('http://localhost:8641', 'failed'), 0]);
b = await back({ code: 'code-1', realmId: '9341', state: good }, { keyed: false });
expect('with no keys the callback saves nothing', [b.to, b.table.size], [settings('https://rux-sm.github.io', 'failed'), 0]);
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

console.log(failed ? `\n  ${failed} fault(s) in quickbooks` : '');
process.exit(failed ? 1 : 0);
