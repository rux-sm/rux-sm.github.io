// Runs the trip-file-reader function's handler, which keeps the Claude API
// keys that turn on reading a trip's files, against a stand-in
// `claude_connections` table and a stand-in Claude API: who may ask, a key
// linked for the company and one for a person, what the page is told and that
// a key never comes back, a key the API refuses or cannot be reached about,
// one of the wrong shape, Remove, and which key a reading uses.
// The handler is TypeScript with no imports; its types are taken off and the
// rest is run as a module.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Taking the types off is new enough in Node to warn each time it is used.
process.removeAllListeners('warning');

const scratch = mkdtempSync(join(tmpdir(), 'check-trip-file-reader-'));
const file = join(scratch, 'handler.mjs');
writeFileSync(file, stripTypeScriptTypes(readFileSync(new URL('../trip-file-reader/handler.ts', import.meta.url), 'utf8')));
const { handle, keyFor, statusOf } = await import(pathToFileURL(file).href);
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
function world({ staff = { id: 'staff-a', name: 'Pat Example' }, verdict = () => 'ok' } = {}) {
  const rows = [];
  const checked = [];
  let n = 0;
  const deps = {
    async staff() { if (staff instanceof Error) throw staff; return staff; },
    async keys(user) { return rows.filter(r => r.user_id === null || r.user_id === user).map(r => ({ ...r })); },
    async link(row) {
      const at = rows.findIndex(r => r.user_id === row.user_id);
      if (at >= 0) rows.splice(at, 1);
      rows.push({ id: `row-${++n}`, linked_at: AT, ...row });
    },
    async unlink(user) {
      const at = rows.findIndex(r => r.user_id === user);
      if (at >= 0) rows.splice(at, 1);
    },
    async check(key) { checked.push(key); return verdict(key); },
  };
  return { deps, rows, checked, as(who) { staff = who; } };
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
  expect('the page is told its end, who and when', linked.body, { company: { end: 'abcd', by: 'Pat Example', at: AT }, own: null });
  expect('the key itself never comes back', linked.text.includes(GOOD), false);

  w.as({ id: 'staff-b', name: 'Sam Example' });
  expect('everyone at the company sees the company key', (await ask(w, { action: 'status' })).body.company?.end, 'abcd');
  await ask(w, { action: 'link', scope: 'me', key: OTHER });
  expect('a person links their own beside it', w.rows.map(r => [r.user_id, r.key_end]), [[null, 'abcd'], ['staff-b', 'wxyz']]);
  expect('they see both', (await ask(w, { action: 'status' })).body, { company: { end: 'abcd', by: 'Pat Example', at: AT }, own: { end: 'wxyz', at: AT } });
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
  expect('an unknown action is refused', (await ask(w, { action: 'read' })).body, { error: 'action' });
}

expect('a status with neither key', statusOf([], 'x'), { company: null, own: null });

if (failed) { console.log(`\n  FAIL  ${failed} case(s)`); process.exit(1); }
console.log('\n   ok   trip-file-reader');
