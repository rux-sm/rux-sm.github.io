// Runs the scheduler-chat function's handler, Rux in the team chat, against a
// stand-in database and a stand-in Claude: who may ask, which message may be
// asked about and only once, which earlier exchanges it reads, which key pays, what an answer cost, an answer
// kept to a chat message with only the links and buttons the chat draws, which round's words are the answer, and
// what Rux says when Claude refuses the key, has no credit or cannot be
// reached. The handler and the file reader's rules it imports are TypeScript;
// their types are taken off and the rest is run as modules.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Taking the types off is new enough in Node to warn each time it is used.
process.removeAllListeners('warning');

const scratch = mkdtempSync(join(tmpdir(), 'check-chat-'));
for (const [folder, name] of [['trip-file-reader', 'handler'], ['chat', 'handler']]) {
  mkdirSync(join(scratch, folder), { recursive: true });
  const ts = readFileSync(new URL(`../${folder}/${name}.ts`, import.meta.url), 'utf8');
  writeFileSync(join(scratch, folder, `${name}.mjs`), stripTypeScriptTypes(ts).replace(/(from '\.\.\/[a-z-]+\/[a-z-]+)\.ts'/g, "$1.mjs'"));
}
const { MAX_BODY, SORRY, answerWords, cleanActions, cleanLinks, fit, handle, spentOn } = await import(pathToFileURL(join(scratch, 'chat', 'handler.mjs')).href);
rmSync(scratch, { recursive: true, force: true });

let failed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`}`);
}

// Invented accounts, keys and messages.
const SCHEDULER = 'https://example.test/scheduler/';
const ME = { id: 'user-1', name: 'Pat', profile: 'profile-1' };
const COMPANY = { id: 'key-company', user_id: null, api_key: 'sk-ant-test-company', key_end: 'pany' };
const MINE = { id: 'key-mine', user_id: 'user-1', api_key: 'sk-ant-test-mine', key_end: 'mine' };
const USED = { model: 'claude-opus-5-5', input_tokens: 4000, output_tokens: 200, cache_read_input_tokens: 10000, cache_creation_input_tokens: 0 };

function world(over = {}) {
  const w = {
    staff: ME,
    messages: { 7: { id: 7, author_id: 'profile-1', body: 'Is a bus free May 14?', to_rux: true, private_to: null },
      8: { id: 8, author_id: 'profile-2', body: 'Someone else asks', to_rux: true },
      9: { id: 9, author_id: 'profile-1', body: 'Just chatting', to_rux: false },
      10: { id: 10, author_id: 'profile-1', body: 'Which driver is off Friday?', to_rux: true, private_to: 'profile-1' } },
    keys: [COMPANY], replies: new Set(), posts: [], spends: [], asked: [], history: [], read: [],
    answer: { ok: { text: 'Yes, 3 buses are free on Thu, May 14.', links: [{ kind: 'trip', id: 't1', label: '#100948', date: '2027-05-15' }], actions: [] }, usage: [USED] },
    staffFails: false, spendFails: false,
    ...over,
  };
  w.deps = {
    async staff() { if (w.staffFails) throw new Error('down'); return w.staff; },
    async question(id) { return w.messages[id] ?? null; },
    async answered(id) { return w.replies.has(id); },
    async keys() { return w.keys; },
    async history(profile, thread, before, count) { w.read.push({ profile, thread, before, count }); return w.history; },
    async ask(key, input) { w.asked.push({ key, input }); return w.answer; },
    async post(row) { w.posts.push(row); w.replies.add(row.reply_to); return 100 + w.posts.length; },
    async spend(row) { if (w.spendFails) throw new Error('lost'); w.spends.push(row); },
    today: () => '2026-12-10',
  };
  return w;
}
async function call(w, body, { auth = 'Bearer a-session', method = 'POST', origin = 'https://ruxio.net' } = {}) {
  const res = await handle(new Request('https://fn.test/scheduler-chat', {
    method, headers: { ...(auth ? { authorization: auth } : {}), origin, 'content-type': 'application/json' },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
  }), w.deps, SCHEDULER);
  return { status: res.status, body: res.status === 204 ? null : await res.json(), allow: res.headers.get('access-control-allow-origin') };
}

// Who may ask.
{
  const w = world();
  expect('a page from the site may ask', (await call(w, null, { method: 'OPTIONS' })).status, 204);
  expect('another site is answered for the site', (await call(w, null, { method: 'OPTIONS', origin: 'https://evil.test' })).allow, 'https://ruxio.net');
  expect('no log-in is refused', (await call(w, { message: 7 }, { auth: '' })).body, { error: 'log-in' });
  expect('an account that is not staff is refused', (await call(world({ staff: null }), { message: 7 })).body, { error: 'not-staff' });
  expect('a database that cannot be reached says so', (await call(world({ staffFails: true }), { message: 7 })).body, { error: 'unavailable' });
}

// Which message may be asked about.
{
  const w = world();
  expect('no message id is refused', (await call(w, {})).body, { error: 'message' });
  expect('a message that is not there is refused', (await call(w, { message: 70 })).body, { error: 'message' });
  expect('a message not to Rux is refused', (await call(w, { message: 9 })).body, { error: 'message' });
  expect('someone else\'s question is refused', (await call(w, { message: 8 })).body, { error: 'not-yours' });
  expect('none of those asked Claude or posted', [w.asked.length, w.posts.length], [0, 0]);
  expect('no key linked is refused', (await call(world({ keys: [] }), { message: 7 })).body, { error: 'no-key' });
}

// An answer.
{
  const w = world();
  const r = await call(w, { message: 7 });
  expect('the answer is posted', r, { status: 200, body: { answer: 101 }, allow: 'https://ruxio.net' });
  expect('Claude was asked with the company key, the question, who asked and today', w.asked[0],
    { key: 'sk-ant-test-company', input: { question: 'Is a bus free May 14?', history: [], asker: 'Pat', today: '2026-12-10' } });
  expect('a room question reads the asker\'s earlier exchanges in the room', w.read[0], { profile: 'profile-1', thread: null, before: 7, count: 3 });
  const thread = world();
  await call(thread, { message: 10 });
  expect('a question in the asker\'s own thread reads only that thread', thread.read[0], { profile: 'profile-1', thread: 'profile-1', before: 10, count: 3 });
  expect('Rux\'s message answers the question with its links', w.posts[0],
    { body: 'Yes, 3 buses are free on Thu, May 14.', reply_to: 7, links: [{ kind: 'trip', id: 't1', label: '#100948', date: '2027-05-15' }], actions: [] });
  expect('what it cost is written against the key and the asker', w.spends[0],
    { connection_id: 'key-company', kind: 'answer', profile_id: 'profile-1', model: 'claude-opus-5-5', input_tokens: 14000, output_tokens: 200, cost_usd: 0.022 });
  expect('asking again is refused and posts nothing', [(await call(w, { message: 7 })).body, w.posts.length], [{ error: 'answered' }, 1]);
  const own = world({ keys: [COMPANY, MINE] });
  await call(own, { message: 7 });
  expect('the asker\'s own key pays before the company\'s', [own.asked[0].key, own.spends[0].connection_id], ['sk-ant-test-mine', 'key-mine']);
  const lost = world({ spendFails: true });
  expect('a cost that cannot be written never loses the answer', [(await call(lost, { message: 7 })).status, lost.posts.length], [200, 1]);
  const silent = world({ answer: { ok: { text: '  ', links: [], actions: [] }, usage: [USED] } });
  await call(silent, { message: 7 });
  expect('an empty answer still says something', silent.posts[0].body, 'I found nothing to say to that.');
}

// When Claude cannot answer.
for (const [error, status] of [['key-refused', 400], ['no-credit', 400], ['declined', 400], ['unavailable', 502]]) {
  const w = world({ answer: { error, usage: error === 'declined' ? [USED] : [] } });
  const r = await call(w, { message: 7 });
  expect(`${error}: the page is told and Rux says why in the room`, [r.status, r.body.error, w.posts[0]?.body], [status, error, SORRY[error]]);
  expect(`${error}: a cost is written only for a call that was made`, w.spends.length, error === 'declined' ? 1 : 0);
}

// What an answer may carry.
expect('a short answer is kept as it is', fit('  Line one.\r\n\n\n\nLine two.  '), 'Line one.\n\nLine two.');
expect('bold and heading marks are taken out, as the chat shows text as written',
  fit('## Free buses\n- **No coaches:** all 9 are out.\n- The __Van__ is free.'), 'Free buses\n- No coaches: all 9 are out.\n- The Van is free.');
{
  const long = fit(`${'word '.repeat(600)}`);
  expect('a long answer fits a message and says how to get the rest', [long.length <= MAX_BODY, long.endsWith('Ask me for the rest.')], [true, true]);
}
expect('only kinds the chat draws, each once, with an id and a label', cleanLinks([
  { kind: 'trip', id: 't1', label: '#1', date: '2027-05-15' }, { kind: 'trip', id: 't1', label: 'again' },
  { kind: 'missive', id: 'm1', label: 'a thread' }, { kind: 'driver', id: '', label: 'nobody' }, { kind: 'bus', id: 'b1', label: 'Bus 4', date: 'soon' }, 'junk',
]), [{ kind: 'trip', id: 't1', label: '#1', date: '2027-05-15' }, { kind: 'bus', id: 'b1', label: 'Bus 4' }]);
expect('a button opens only the scheduler, and a task or a reply needs its words', cleanActions([
  { type: 'open', label: 'Open the change', href: `${SCHEDULER}?draft=d1` }, { type: 'open', label: 'Elsewhere', href: 'https://evil.test/' },
  { type: 'copy', label: 'Copy the reply', text: ' Hello ' }, { type: 'copy', label: 'Empty', text: ' ' },
  { type: 'task', label: 'Add to to do list', task: { body: 'Send the PO' } }, { type: 'task', label: 'No words', task: {} },
  { type: 'send', label: 'Send it', text: 'x' },
], SCHEDULER), [{ type: 'open', label: 'Open the change', href: `${SCHEDULER}?draft=d1` },
  { type: 'copy', label: 'Copy the reply', text: 'Hello' }, { type: 'task', label: 'Add to to do list', task: { body: 'Send the PO' } }]);
expect('an answer that made no call costs nothing', spentOn([]), null);
expect("an answer is its last round's words", answerWords([
  { text: 'Only the Sprinter is free.', dressed: true }, { text: 'Only the Sprinter is free on Fri, May 7.', dressed: false },
]), 'Only the Sprinter is free on Fri, May 7.');
expect('an answer written beside its links, then nothing, keeps those words', answerWords([
  { text: 'Checking the calendar.', dressed: false }, { text: 'Only the Sprinter is free.', dressed: true }, { text: '', dressed: false },
]), 'Only the Sprinter is free.');
expect('words beside a look-up are no answer', answerWords([{ text: 'Checking the calendar.', dressed: false }, { text: ' ', dressed: false }]), '');
expect('no rounds are no words', answerWords([]), '');

if (failed) { console.log(`\n  FAIL  chat  ${failed} case(s)`); process.exit(1); }
console.log('   ok   chat');
