#!/usr/bin/env node
// Runs Ask, the `notes-ask` function, against a stand-in database and a
// stand-in Claude: who may ask, what a key's page is told, when the monthly
// limit stops a question, what an answer cost, that an answer citing nothing
// is not shown, and which pages the library finds for a question and how they
// read. The guides are the ones Notes publishes; the shelf's page is invented,
// because the real shelf never comes here. It calls nothing and costs nothing.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

// Taking the types off is new enough in Node to warn each time it is used.
process.removeAllListeners('warning');

const NOTES = join(dirname(fileURLToPath(import.meta.url)), '..');
const scratch = mkdtempSync(join(tmpdir(), 'check-ask-'));
for (const path of ['notes/ask/handler', 'notes/ask/library', 'scheduler/trip-file-reader/handler']) {
  mkdirSync(dirname(join(scratch, path)), { recursive: true });
  const ts = readFileSync(join(NOTES, '..', `${path}.ts`), 'utf8');
  writeFileSync(join(scratch, `${path}.mjs`), stripTypeScriptTypes(ts).replace(/(from '[./a-z-]+)\.ts'/g, "$1.mjs'"));
}
const load = (path) => import(pathToFileURL(join(scratch, path)).href);
const { HISTORY, RESERVE, handle, historyOf, linksOf, monthStart } = await load('notes/ask/handler.mjs');
const { cut, library, shelfPages, taskPage } = await load('notes/ask/library.mjs');
rmSync(scratch, { recursive: true, force: true });

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

// ---- What it answers ---------------------------------------------------------
const KEY = { api_key: 'sk-ant-test-0000000000abcd', key_end: 'abcd', linked_at: '2027-01-02T00:00:00Z', month_limit_usd: 10 };
const PAGE = { source: 'do/copy-an-item', title: 'Copy an item', href: 'do/copy-an-item.html', walked: false };
const USED = { model: 'claude-opus-5-6', input_tokens: 10000, output_tokens: 500 };
const ID = '00000000-0000-4000-8000-000000000001';
function world(over = {}) {
  const w = { owner: 'user-1', key: KEY, spent: 0, check: 'ok', rows: [], closed: [], asked: [], marks: [], since: null, closeFails: false,
    answer: { ok: { text: 'Open the item and click Copy.', cited: [PAGE] }, usage: [USED] }, ...over };
  w.deps = {
    async owner() { return w.owner; },
    async key() { return w.key; },
    async check() { return w.check; },
    async link(user, api_key, key_end) { w.key = { ...KEY, api_key, key_end }; },
    async unlink() { w.key = null; },
    async spent(user, from) { w.since = from; return w.spent; },
    async open(row) { w.rows.push(row); return ID; },
    async close(id, row) { if (w.closeFails) throw new Error('lost'); w.closed.push({ id, ...row }); },
    async mark(user, id, wrong) { w.marks.push([user, id, wrong]); },
    async ask(key, input) { w.asked.push({ key, input }); return w.answer; },
    now: () => new Date('2027-01-31T23:30:00-06:00'),
  };
  return w;
}
async function send(w, body, { method = 'POST', auth = 'Bearer t', origin = 'https://ruxio.net' } = {}) {
  const res = await handle(new Request('https://example.test/', { method, headers: { ...(auth ? { authorization: auth } : {}), origin },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) }), w.deps);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, allow: res.headers.get('Access-Control-Allow-Origin') };
}
const quiet = async (run) => { const warn = console.warn; console.warn = () => {}; try { return await run(); } finally { console.warn = warn; } };

let w = world(), r = await send(w, { action: 'ask', question: ' How do I copy an item? ' });
expect('an answer comes with its pages', r.body, { id: ID, found: true, answer: 'Open the item and click Copy.', links: [{ href: PAGE.href, title: PAGE.title, walked: false }] });
expect('the question is written down first, holding its reserve', w.rows, [{ user_id: 'user-1', question: 'How do I copy an item?', cost_usd: RESERVE }]);
expect('and then with what it cost', [w.closed[0].outcome, w.closed[0].cost_usd, w.closed[0].model], ['answered', 0.05, 'claude-opus-5-6']);
expect('it is asked with the linked key', w.asked[0].key, KEY.api_key);

w = world({ answer: { ok: { text: 'I think you click Copy.', cited: [] }, usage: [USED] } });
r = await send(w, { action: 'ask', question: 'x' });
expect('an answer that cites nothing is not shown', r.body, { id: ID, found: false });
expect('and is written down as not found, still counted', [w.closed[0].outcome, w.closed[0].answer, w.closed[0].cost_usd], ['not-found', null, 0.05]);

w = world({ owner: null });
expect('someone else is refused', (await send(w, { action: 'ask', question: 'x' })).body, { error: 'not-owner' });
expect('and for the key too', (await send(w, { action: 'status' })).body, { error: 'not-owner' });
expect('nothing was asked for them', w.asked.length, 0);
expect('no log-in is 401', (await send(world(), {}, { auth: '' })).status, 401);
expect('another site is not let in', (await send(world(), {}, { method: 'OPTIONS', origin: 'https://example.test' })).allow, 'https://ruxio.net');

w = world({ spent: 9.6 });
expect('the limit stops a question that could pass it', (await send(w, { action: 'ask', question: 'x' })).body, { error: 'limit' });
expect('and Claude is not asked', [w.asked.length, w.rows.length], [0, 0]);
expect('the month starts on its first day', [w.since, monthStart(new Date('2027-01-15T00:00:00Z'))], ['2027-02-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z']);
expect('at the limit less the reserve it still answers', (await send(world({ spent: 9.5 }), { action: 'ask', question: 'x' })).body.found, true);
expect('no key says so', (await send(world({ key: null }), { action: 'ask', question: 'x' })).body, { error: 'no-key' });
expect('an empty question is refused', (await send(world(), { action: 'ask', question: ' ' })).body, { error: 'question' });
expect('and one too long', (await send(world(), { action: 'ask', question: 'x'.repeat(501) })).body, { error: 'question' });

for (const [error, status, outcome] of [['key-refused', 400, 'failed'], ['no-credit', 400, 'failed'], ['declined', 400, 'declined'], ['unavailable', 502, 'failed']]) {
  w = world({ answer: { error, usage: [USED] } });
  r = await send(w, { action: 'ask', question: 'x' });
  expect(`${error} is said and its cost kept`, [r.status, r.body.error, w.closed[0].outcome, w.closed[0].cost_usd], [status, error, outcome, 0.05]);
}
expect('a cost that was not saved does not lose the answer', (await send(world({ closeFails: true }), { action: 'ask', question: 'x' })).body.found, true);
w = world(); w.deps.open = async () => { throw new Error('down'); };
r = await quiet(() => send(w, { action: 'ask', question: 'x' }));
expect('a question that cannot be written down is not asked', [r.body.error, w.asked.length], ['unavailable', 0]);

w = world({ key: null, spent: 1.25 });
expect('status with no key', (await send(w, { action: 'status' })).body, { key: null });
r = await send(w, { action: 'link', key: ' sk-ant-test-1111111111wxyz ' });
expect('a linked key is told by its last four', r.body, { key: { end: 'wxyz', at: KEY.linked_at }, limit: 10, spent: 1.25 });
expect('and never sent back', JSON.stringify(r.body).includes('sk-ant'), false);
expect('a remove forgets it', (await send(w, { action: 'remove' })).body, { key: null });
expect('what is not a key is not checked', (await send(world(), { action: 'link', key: 'hello' })).body, { error: 'key-shape' });
w = world({ key: null, check: 'refused' });
expect('a key Claude refuses is not kept', [(await send(w, { action: 'link', key: KEY.api_key })).body, w.key], [{ error: 'refused' }, null]);
w = world();
expect('an answer can be marked not right', [(await send(w, { action: 'mark', id: ID, wrong: true })).body, w.marks], [{ wrong: true }, [['user-1', ID, true]]]);
expect('by its id only', (await send(w, { action: 'mark', id: 'x' })).body, { error: 'id' });

expect('the last exchanges go along, whole ones only', historyOf([{ question: 'a', answer: 'b' }, { question: 'c' }, { question: 'd', answer: 'e' }, { question: 'f', answer: 'g' }, { question: 'h', answer: 'i' }]).map((x) => x.question), ['d', 'f', 'h']);
expect('and no more than HISTORY', HISTORY, 3);
expect('a page is linked once, one with no page not at all', linksOf([PAGE, PAGE, { ...PAGE, href: null }, { ...PAGE, href: 'b' }, { ...PAGE, href: 'c' }, { ...PAGE, href: 'd' }]).map((l) => l.href), [PAGE.href, 'b', 'c']);

// ---- What it reads -------------------------------------------------------------
const json = (path) => JSON.parse(readFileSync(join(NOTES, path), 'utf8'));
const said = (text) => ({ tokens: [{ t: 'text', v: text }], text });
const SHELF = [{ id: 'xxabc1100m000', kind: 'screen', body: { id: 'xxabc1100m000', kind: 'session', title: 'Widget Glazing (xxabc1100m000)', intro: [{ kind: 'prose', ...said('Where a widget gets its glaze.') }],
  topics: [{ n: 1, title: 'Fields', blocks: [{ kind: 'table', columns: ['Field', 'Notes'], rows: [{ cells: [said('Glaze Depth'), said('How deep the glaze goes, in microns.')] }] }] },
    { n: 2, title: 'Long', blocks: Array.from({ length: 40 }, (_, i) => ({ kind: 'prose', ...said(`Paragraph ${i} ${'on kilns '.repeat(30)}`) })) },
    { n: 3, title: 'Sources', blocks: [{ kind: 'prose', ...said('A manual about glaze depth.') }] }] } }];
const search = createRequire(import.meta.url)(join(NOTES, 'rank.js'));
const guide = async (id) => (existsSync(join(NOTES, `data/atlas/${id}.json`)) ? json(`data/atlas/${id}.json`) : null);
const lib = library({ search, index: json('search.json'), shelf: SHELF, guide });

let pages = await lib.search('how do I copy an item');
expect('a question finds its guide first', pages[0].source, 'do/copy-an-item');
expect('with its steps in order', pages[0].blocks.filter((b) => /^Step \d/.test(b)).map((b) => b.match(/\d+/)[0]).slice(0, 2), ['1', '2']);
pages = await lib.search('what does glaze depth mean');
expect('a field finds its section of the shelf', pages.find((p) => p.source.startsWith('screens/xxabc'))?.blocks, ['Glaze Depth. Notes: How deep the glaze goes, in microns.']);
expect('a shelf page Notes does not have carries no link', shelfPages(SHELF, new Set())[0].href, null);
expect('and one it has does', shelfPages(SHELF, new Set(['screens/xxabc1100m000.html']))[0].href, 'screens/xxabc1100m000.html');
expect('where the shelf got it from is not a page', shelfPages(SHELF, new Set()).map((p) => p.source), ['screens/xxabc1100m000#0', 'screens/xxabc1100m000#1', 'screens/xxabc1100m000#2']);
const whole = await lib.read('screens/xxabc1100m000#2');
expect('a shelf page is read whole', [whole.title, whole.blocks.length > 40], ['Widget Glazing (xxabc1100m000)', true]);
expect('a long page is cut and says so', cut(whole, 1000).blocks.at(-1), '(This page goes on. read_page screens/xxabc1100m000 gives the rest.)');
expect('a page that is not there is not read', [await lib.read('do/no-such-task'), await lib.read('../../etc/passwd'), await lib.read('screens/none')], [null, null, null]);
expect('a guide says when nobody has walked it', [taskPage({ id: 'a', kind: 'task', title: 'A', walked: null }).walked, taskPage({ id: 'a', kind: 'task', title: 'A', walked: '2027-01-01' }).walked], [false, true]);

// Every guide must come out as text: a new shape in atlas's export would otherwise go to Claude empty.
const rows = json('search.json').filter((e) => /^(do|follow)\/[\w-]+\.html$/.test(e.h) && !e.h.includes('/index.'));
const empty = [];
for (const h of new Set(rows.map((e) => e.h))) {
  const page = await lib.read(h);
  const bad = !page || page.blocks.length < 2 || page.blocks.some((b) => /undefined|\[object|null/.test(b)) || (h.startsWith('do/') && !page.blocks.some((b) => b.startsWith('Step ')));
  if (bad) empty.push(h);
}
expect(`every guide reads as text (${new Set(rows.map((e) => e.h)).size})`, empty, []);

console.log(failed ? `\n   ${failed} failed` : '\n   Ask answers as it should.');
process.exit(failed ? 1 : 0);
