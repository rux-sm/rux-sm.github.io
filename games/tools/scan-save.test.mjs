#!/usr/bin/env node
// scan-save.test.mjs -- runs scan-save.js against a stand-in of Supabase's
// REST address holding invented rows: what a scan changes, the requests the
// secret-key calls make, and a save's renames, writes and deletions.

import scanSave from '../scan-save.js';

let failed = 0;
let cases = 0;
const check = (name, ok, got) => {
  cases++;
  if (ok) return;
  failed++;
  console.error(`  fail  ${name}${got === undefined ? '' : `: got ${JSON.stringify(got)}`}`);
};
const url = 'https://example.supabase.co';
const KEY = 'a-secret-key';

// The stand-in: rows by table, every request it was asked kept, answering as PostgREST does.
function world(tables) {
  const asked = [];
  const objects = new Map();
  const fetch = async (to, init = {}) => {
    const u = new URL(to);
    const table = u.pathname.split('/').pop();
    // The bucket's answer to whether it holds some bytes.
    if (u.pathname.startsWith('/storage/v1/object/info/emu-collection/')) {
      const held = objects.has(table);
      return { ok: held, status: held ? 200 : 400, text: async () => '' };
    }
    if (u.pathname.startsWith('/storage/v1/object/emu-collection/')) {
      asked.push({ method: init.method, table: 'bucket', query: table });
      if (init.method === 'DELETE') objects.delete(table); else objects.set(table, init.body);
      return { ok: true, status: 200, text: async () => '' };
    }
    asked.push({ method: init.method ?? 'GET', table, query: u.search, body: init.body ? JSON.parse(init.body) : null, prefer: init.headers?.prefer });
    if (init.headers?.apikey !== KEY || init.headers?.authorization !== `Bearer ${KEY}`) return { ok: false, status: 401, text: async () => '' };
    // emu_sha1_used(): whether any row of emu_files names those bytes.
    if (u.pathname.endsWith('/rpc/emu_sha1_used')) {
      const { sha1 } = JSON.parse(init.body);
      return { ok: true, status: 200, json: async () => (tables.emu_files ?? []).some(r => r.sha1 === sha1) };
    }
    const rows = tables[table] ?? [];
    const match = [...u.searchParams].filter(([k, v]) => v.startsWith('eq.')).map(([k, v]) => [k, v.slice(3)]);
    const hits = r => match.every(([k, v]) => String(r[k]) === v);
    if (!init.method) {
      const from = Number(u.searchParams.get('offset'));
      return { ok: true, status: 200, json: async () => rows.filter(hits).slice(from, from + Number(u.searchParams.get('limit'))) };
    }
    if (init.method === 'PATCH') for (const r of rows.filter(hits)) Object.assign(r, JSON.parse(init.body));
    if (init.method === 'DELETE') tables[table] = rows.filter(r => !hits(r));
    if (init.method === 'POST' && !u.searchParams.get('on_conflict')) { tables[table] = [...rows, JSON.parse(init.body)]; return { ok: true, status: 201, text: async () => '' }; }
    if (init.method === 'POST') {
      const keys = u.searchParams.get('on_conflict').split(',');
      for (const row of JSON.parse(init.body)) {
        const at = rows.findIndex(r => keys.every(k => r[k] === row[k]));
        if (at < 0) rows.push(row); else rows[at] = { ...rows[at], ...row };
        tables[table] = rows;
      }
    }
    return { ok: true, status: 201, text: async () => '' };
  };
  return { fetch, asked, tables, objects };
}

const game = (title, size, extra = {}) => ({ system: 'gb', title, size, files: [{ name: `gb/${title}.gb`, size }], ...extra });
const scan = {
  scanned: '2026-11-13T04:00:00.000Z',
  games: [game('Kept', 100), game('Grown', 300), game('New', 50), game('Renamed (Rev 1)', 70)],
  saves: [{ system: 'gb', name: 'Kept', kind: 'save', game: 'Kept', files: [], size: 8 }],
  toDelete: [], unsortedSaves: [],
  renames: [{ system: 'gb', from: 'Renamed', to: 'Renamed (Rev 1)' }],
};

// What a scan changes.
{
  const c = scanSave.changes(scan,
    [game('Kept', 100), game('Grown', 200), game('Gone', 10)],
    [{ system: 'gb', name: 'Old', kind: 'save', location: 'drive' }, { system: 'gb', name: 'Kept', kind: 'state', location: 'a Mac' }]);
  check('a new game is added', c.added.map(g => g.title).join() === 'New,Renamed (Rev 1)', c.added.map(g => g.title));
  check('a game of another size is changed', c.changed.map(g => g.title).join() === 'Grown', c.changed.map(g => g.title));
  check('a game no longer scanned is gone', c.gone.map(g => g.title).join() === 'Gone', c.gone.map(g => g.title));
  check('a server save not scanned is gone', c.savesGone.map(s => s.name).join() === 'Old', c.savesGone);
  check('a Mac\'s save is never the server\'s', !c.savesGone.some(s => s.location !== 'drive'), c.savesGone);
  check('a scanned save not saved is new', c.savesNew.map(s => s.name).join() === 'Kept', c.savesNew);
}

// A save through the secret-key calls.
{
  const w = world({
    emu_games: [game('Kept', 100), game('Grown', 200), game('Gone', 10)],
    emu_notes: [{ system: 'gb', title: 'Renamed', note: 'rux wrote this' }],
    emu_playlists: [{ id: 'one', art_system: 'gb', art_title: 'Renamed' }, { id: 'two', art_system: 'gb', art_title: 'Kept' }],
    emu_playlist_games: [{ playlist: 'one', system: 'gb', title: 'Renamed', position: 3 }, { playlist: 'one', system: 'gb', title: 'Kept', position: 4 },
      { playlist: 'two', system: 'gb', title: 'Renamed', position: 0 }, { playlist: 'two', system: 'gb', title: 'Renamed (Rev 1)', position: 1 }],
    emu_saves: [{ system: 'gb', name: 'Renamed', kind: 'save', location: 'a Mac', game: 'Renamed' },
      { system: 'gb', name: 'Old', kind: 'save', location: 'drive' }],
    emu_scan: [{ id: 1, newest: { mGBA: '0.10.5' } }],
  });
  const db = scanSave.restDb({ url, key: KEY, fetch: w.fetch });
  const games = await db.rows('emu_games', 'system,title,size');
  const saves = await db.rows('emu_saves', 'system,name,kind,location');
  const [row] = await db.rows('emu_scan', 'newest');
  const change = scanSave.changes(scan, games, saves);
  await scanSave.save(db, scanSave.rowsOf(scan, change, { newest: row.newest, waiting: [{ name: 'a.nes', system: 'nes', why: 'a reason' }] }));
  const t = w.tables;

  check('every request carries the key', w.asked.length > 0);
  check('a read names its columns and pages', w.asked[0].query === '?select=system,title,size&limit=1000&offset=0', w.asked[0].query);
  check('a renamed game keeps its note', t.emu_notes[0].title === 'Renamed (Rev 1)' && t.emu_notes[0].note === 'rux wrote this', t.emu_notes);
  const inOne = t.emu_playlist_games.filter(l => l.playlist === 'one'), inTwo = t.emu_playlist_games.filter(l => l.playlist === 'two');
  check('a renamed game keeps its place in a playlist', inOne.some(l => l.title === 'Renamed (Rev 1)' && l.position === 3) && inOne.length === 2, inOne);
  check('a playlist holding both names keeps the new one alone', inTwo.length === 1 && inTwo[0].title === 'Renamed (Rev 1)' && inTwo[0].position === 1, inTwo);
  check('a playlist\'s picture follows a renamed game', t.emu_playlists[0].art_title === 'Renamed (Rev 1)' && t.emu_playlists[1].art_title === 'Kept', t.emu_playlists);
  check('a renamed game\'s save moves with it', t.emu_saves.some(s => s.name === 'Renamed (Rev 1)' && s.location === 'a Mac'), t.emu_saves);
  check('what waits in new is written with the scan', t.emu_scan.find(r => r.id === 1)?.waiting?.[0].why === 'a reason', t.emu_scan);
  check('every scanned game is written', ['Kept', 'Grown', 'New', 'Renamed (Rev 1)'].every(n => t.emu_games.some(g => g.title === n)), t.emu_games.map(g => g.title));
  check('a game of another size takes its new size', t.emu_games.find(g => g.title === 'Grown').size === 300);
  check('a game gone is deleted', !t.emu_games.some(g => g.title === 'Gone'), t.emu_games.map(g => g.title));
  check('a server save gone is deleted', !t.emu_saves.some(s => s.name === 'Old'), t.emu_saves);
  check('the scanned save is written as the server\'s', t.emu_saves.some(s => s.name === 'Kept' && s.location === 'drive'), t.emu_saves);
  check('the scan\'s row keeps its newest versions', t.emu_scan[0].newest?.mGBA === '0.10.5', t.emu_scan[0]);
  check('the scan\'s row takes the scan\'s time', t.emu_scan[0].scanned_at === scan.scanned, t.emu_scan[0]);
  const upserts = w.asked.filter(a => a.method === 'POST');
  check('a write merges over the row with the same key', upserts.every(a => a.prefer?.includes('resolution=merge-duplicates')), upserts);
  const del = w.asked.find(a => a.method === 'DELETE' && a.table === 'emu_games');
  check('a deletion names the row exactly', del?.query === '?system=eq.gb&title=eq.Gone', del?.query);
}

// A title with the characters a filter treats specially still names one row.
{
  const w = world({ emu_games: [game('A, B (USA) & C', 5)] });
  const db = scanSave.restDb({ url, key: KEY, fetch: w.fetch });
  await db.remove('emu_games', { system: 'gb', title: 'A, B (USA) & C' });
  check('a title with commas, brackets and an ampersand is deleted', w.tables.emu_games.length === 0, w.asked.at(-1).query);
}

// The bin: a save 30 days in it goes, with its files and the bytes no
// other file has; a younger one, and one not in the bin, stay.
{
  const now = Date.parse('2026-12-31T00:00:00Z');
  const ago = days => new Date(now - days * 864e5).toISOString();
  const s = c => c.repeat(40);
  const w = world({
    emu_cards: [{ id: 'old', binned_at: ago(31) }, { id: 'new', binned_at: ago(3) }, { id: 'kept', binned_at: null }],
    emu_files: [{ path: 'cards/old/saves/gb/A.sav', sha1: s('a') }, { path: 'cards/old/saves/gb/A.sav', sha1: s('b') },
      { path: 'cards/old/saves/gb/states/A.ss1', sha1: s('c') }, { path: 'cards/new/saves/gb/A.sav', sha1: s('d') },
      { path: 'saves/gb/A.sav', sha1: s('c') }],
  });
  for (const x of 'abcd') w.objects.set(s(x), 'bytes');
  const held = [{ path: 'cards/old/saves/gb/A.sav', sha1: s('b') }, { path: 'cards/old/saves/gb/states/A.ss1', sha1: s('c') },
    { path: 'cards/new/saves/gb/A.sav', sha1: s('d') }, { path: 'saves/gb/A.sav', sha1: s('c') }];
  const gone = await scanSave.emptyBin(scanSave.restDb({ url, key: KEY, fetch: w.fetch }), held, now);
  const t = w.tables;
  check('the bin empties the save 30 days in it, alone', gone === 1 && t.emu_cards.map(c => c.id).join() === 'new,kept', t.emu_cards);
  check('its files go, every copy of them', !t.emu_files.some(f => f.path.startsWith('cards/old/')) && t.emu_files.length === 2, t.emu_files);
  check('bytes no other file has go', !w.objects.has(s('a')) && !w.objects.has(s('b')), [...w.objects.keys()]);
  check('bytes another file has stay', w.objects.has(s('c')) && w.objects.has(s('d')), [...w.objects.keys()]);
}

// The files every Mac is given: which differ, and putting them in Supabase.
{
  const held = [
    { path: 'bios/psx/same.bin', size: 10, saved_at: '2026-11-01T00:00:00.400Z', sha1: 'a'.repeat(40) },
    { path: 'bios/psx/grown.bin', size: 10, saved_at: '2026-11-01T00:00:00Z', sha1: 'b'.repeat(40) },
    { path: 'emulators/Dolphin-2512-macOS.dmg', size: 5, saved_at: '2026-10-01T00:00:00Z', sha1: 'c'.repeat(40) },
  ];
  const disk = {
    'bios/psx/same.bin': { size: 10, mtimeMs: Date.parse('2026-11-01T00:00:00.900Z') },
    'bios/psx/grown.bin': { size: 12, mtimeMs: Date.parse('2026-11-01T00:00:00Z') },
    'bios/psx/new.bin': { size: 3, mtimeMs: Date.parse('2026-11-02T00:00:00Z') },
    'emulators/Dolphin-2609b-macOS.dmg': { size: 6, mtimeMs: Date.parse('2026-11-03T00:00:00Z') },
  };
  const found = { bios: ['psx/same.bin', 'psx/grown.bin', 'psx/new.bin', 'psx/gone.bin'].map(name => ({ name })),
    installers: [{ name: 'Dolphin-2609b-macOS.dmg' }] };
  const given = await scanSave.givenChanged(found, async p => disk[p] ?? null, held);
  check('a file the same to the second is left', !given.some(f => f.path === 'bios/psx/same.bin'), given.map(f => f.path));
  check('a file of another size and a new one go', ['bios/psx/grown.bin', 'bios/psx/new.bin'].every(p => given.some(f => f.path === p)), given.map(f => f.path));
  check('a file no longer on the server is not asked for', !given.some(f => f.path === 'bios/psx/gone.bin'), given.map(f => f.path));

  const w = world({
    emu_files: held.map(({ path, sha1, size }) => ({ path, sha1, size })),
    emu_files_now: held.map(({ path, sha1 }) => ({ path, sha1 })),
  });
  w.objects.set('a'.repeat(40), 'same');
  w.objects.set('b'.repeat(40), 'grown');
  w.objects.set('c'.repeat(40), 'old installer');
  const sha = { 'bios/psx/grown.bin': 'b'.repeat(40), 'bios/psx/new.bin': 'd'.repeat(40), 'emulators/Dolphin-2609b-macOS.dmg': 'e'.repeat(40) };
  const read = [];
  const ordered = given.sort((a, b) => a.path.localeCompare(b.path));
  // The stand-in's emu_files_now follows emu_files, as the view does.
  const fetchNow = w.fetch;
  w.fetch = async (to, init) => { w.tables.emu_files_now = w.tables.emu_files.map(({ path, sha1 }) => ({ path, sha1 })); return fetchNow(to, init); };
  await scanSave.putGiven(scanSave.restDb({ url, key: KEY, fetch: w.fetch }), ordered, {
    sha1Of: async p => sha[p], bytesOf: async p => { read.push(p); return `bytes of ${p}`; }, mac: 'home server', names: ['Dolphin'],
  });
  check('bytes Supabase already has are not read again', !read.includes('bios/psx/grown.bin'), read);
  check('new bytes are read and put in the bucket', read.includes('bios/psx/new.bin') && w.objects.has('d'.repeat(40)), read);
  check('each file gets a row naming the server', ['bios/psx/new.bin', 'emulators/Dolphin-2609b-macOS.dmg'].every(p => w.tables.emu_files.some(f => f.path === p && f.mac === 'home server')), w.tables.emu_files);
  check('a newer installer takes its emulator\'s older one\'s place', !w.tables.emu_files.some(f => f.path === 'emulators/Dolphin-2512-macOS.dmg'), w.tables.emu_files.map(f => f.path));
  check('the older installer\'s bytes go with it', !w.objects.has('c'.repeat(40)));
}

// A game's cover and screenshot from libretro's thumbnails, by its names, a link followed.
{
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
  const text = t => new TextEncoder().encode(t);
  const at = 'https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Game_Boy/HEAD/Named_Boxarts/';
  const shelf = {
    [`${at}${encodeURIComponent('Plain Game (World).png')}`]: png,
    [`${at}${encodeURIComponent('Linked Game (USA).png')}`]: text('Linked Game (World).png'),
    [`${at}${encodeURIComponent('Linked Game (World).png')}`]: png,
    [`${at}${encodeURIComponent('Odd Link (USA).png')}`]: text('../somewhere/else.png'),
    [`${at}${encodeURIComponent('Tom _ Jerry (USA).png')}`]: png,
    [`${at}${encodeURIComponent('Two Discs (USA).png')}`]: png,
    [`${at}${encodeURIComponent('Many Regions (USA).png')}`]: png,
    [`${at}${encodeURIComponent('First Disc (USA) (Disc 1).png')}`]: png,
  };
  const listing = ['Odd - Game & Friends (USA).png', 'Odd Game and Friends (Europe).png', 'Odd Game and Friends (USA) (Demo).png'];
  shelf[`${at}${encodeURIComponent(listing[0])}`] = png;
  const asked = [];
  const fetch = async to => {
    asked.push(to);
    if (to.includes('Broken')) return { ok: false, status: 503 };
    if (to.endsWith('/git/trees/HEAD:Named_Boxarts')) return { ok: true, status: 200, json: async () => ({ tree: listing.map(path => ({ path })) }) };
    const body = shelf[to];
    return body ? { ok: true, status: 200, arrayBuffer: async () => body.buffer } : { ok: false, status: 404 };
  };
  const cover = (title, names) => scanSave.fetchArt({ system: 'gb', title, match: names ? { names } : null }, fetch);
  check('a cover is found by the game\'s list name', (await cover('plain', ['Plain Game (World)']))?.length === png.length);
  check('a picture that is a link is followed', (await cover('Linked Game (USA)'))?.length === png.length);
  check('a link that leaves the folder is not', (await cover('Odd Link (USA)')) === null);
  check('a name\'s & is asked for as _', (await cover('Tom & Jerry (USA)'))?.length === png.length);
  check('a disc finds its game\'s one cover', (await cover('Two Discs (USA) (Disc 2)'))?.length === png.length);
  check('a game of more regions finds the plain USA cover', (await cover('Many Regions (USA, Canada) (En,Fr)'))?.length === png.length);
  check('a game of several discs finds its first disc\'s cover', (await cover('First Disc (USA, Canada)'))?.length === png.length);
  check('a game of another region does not take the USA cover', (await cover('Many Regions (Japan)')) === null);
  check('a name written another way is found, its own region first and no demo', (await cover('Odd Game, The - Friends (USA)'))?.length === png.length && asked.at(-1).endsWith(encodeURIComponent(listing[0])), asked.at(-1));
  check('a game libretro lacks has none', (await cover('Nobody Has This')) === null);
  const before = asked.length;
  check('a system libretro has no art for is not asked', (await scanSave.fetchArt({ system: 'switch', title: 'Any' }, fetch)) === null && asked.length === before);
  let threw = false;
  try { await cover('Broken Night'); } catch { threw = true; }
  check('a night GitHub fails is an error, not a missing cover', threw);
  // A screenshot is a moment in play, else the title screen.
  const snaps = at.replace('Named_Boxarts', 'Named_Snaps'), titles = at.replace('Named_Boxarts', 'Named_Titles');
  const big = new Uint8Array([...png, 2, 3]);
  shelf[`${snaps}${encodeURIComponent('Plain Game (World).png')}`] = big;
  shelf[`${titles}${encodeURIComponent('Title Only (USA).png')}`] = big;
  const shot = title => scanSave.fetchArt({ system: 'gb', title }, fetch, new Map(), ['Named_Snaps', 'Named_Titles']);
  check('a screenshot is a moment in play', (await shot('Plain Game (World)'))?.length === big.length);
  check('a game with no moment in play gives its title screen', (await shot('Title Only (USA)'))?.length === big.length);
  check('a game with neither has no screenshot', (await shot('Nobody Has This')) === null);
}

// ScreenScraper first: one entry a game, its pictures by kind and region,
// libretro behind it, and its facts.
{
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 1]);
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 2]);
  const mp4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0, 0, 0, 0, 3]);
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0, 0, 0, 0, 0, 0, 4]);
  check('a picture\'s ending is read from its bytes', [png, jpg, mp4, pdf].map(scanSave.endingOf).join() === 'png,jpg,mp4,pdf');
  check('text is no picture', scanSave.endingOf(new TextEncoder().encode('NOMEDIA for this game')) === null);
  const jeu = {
    medias: [
      { type: 'box-2D', region: 'jp', url: 'ss/box-jp' }, { type: 'box-2D', region: 'us', url: 'ss/box-us' },
      { type: 'box-2D', region: 'eu', url: 'ss/box-eu' }, { type: 'fanart', url: 'ss/fan' },
      { type: 'video-normalized', url: 'ss/clip' }, { type: 'manuel', region: 'us', url: 'ss/manual' },
      { type: 'ss', region: 'wor', url: 'ss/gone' },
      { type: 'wheel-hd', region: 'jp', url: 'ss/logo-hd-jp' }, { type: 'wheel', region: 'wor', url: 'ss/logo-wor' },
    ],
    dates: [{ region: 'jp', text: '1990-12-16' }, { region: 'us', text: '1991-10-01' }],
    genres: [{ principale: '0', noms: [{ langue: 'en', text: 'Platform' }] }, { principale: '1', noms: [{ langue: 'fr', text: 'Action' }, { langue: 'en', text: 'Action' }] }],
    developpeur: { text: 'Some Studio' }, editeur: { text: 'Some Publisher' }, joueurs: { text: '1-4' },
    synopsis: [{ langue: 'fr', text: 'Un jeu.' }, { langue: 'en', text: ' A game. ' }],
  };
  const shelf = { 'ss/box-jp': jpg, 'ss/box-us': png, 'ss/box-eu': jpg, 'ss/fan': jpg, 'ss/clip': mp4, 'ss/manual': pdf, 'ss/logo-hd-jp': jpg, 'ss/logo-wor': png };
  const asked = [];
  const fetch = async to => {
    asked.push(to);
    if (to.includes('jeuInfos.php')) {
      const q = new URL(to).searchParams;
      if (q.get('romnom') === 'Down.gb') return { ok: false, status: 430 };
      return q.get('romnom') === 'Known.gb' ? { ok: true, status: 200, json: async () => ({ response: { jeu } }) } : { ok: false, status: 404 };
    }
    const body = shelf[to];
    return body ? { ok: true, status: 200, arrayBuffer: async () => body.buffer } : { ok: false, status: 404 };
  };
  const login = { devid: 'dev', devpassword: 'devpass', user: 'me', password: 'mine' };
  const game = (title, name) => ({ system: 'gb', title, files: [{ name: `gb/${name}`, size: 32768, crc32: 'abcd1234', md5: 'm', sha1: 's' }] });
  const usa = game('Known (USA)', 'Known.gb');
  const entry = await scanSave.ssGame(usa, login, fetch);
  const q = new URL(asked.at(-1)).searchParams;
  check('a game is asked by its file\'s name, size and fingerprints, with both logins',
    q.get('systemeid') === '9' && q.get('romnom') === 'Known.gb' && q.get('romtaille') === '32768' && q.get('crc') === 'abcd1234'
    && q.get('sha1') === 's' && q.get('devid') === 'dev' && q.get('ssid') === 'me', asked.at(-1));
  check('a game ScreenScraper knows gives its entry', entry === jeu);
  check('a game it does not know gives none', (await scanSave.ssGame(game('Unknown (USA)', 'Unknown.gb'), login, fetch)) === null);
  check('no login asks nothing', (await scanSave.ssGame(usa, null, fetch)) === null);
  let threw = false;
  try { await scanSave.ssGame(game('Down (USA)', 'Down.gb'), login, fetch); } catch { threw = true; }
  check('a day\'s calls spent is an error, not a missing game', threw);

  const pic = (g, folder) => scanSave.fetchPicture(g, folder, { fetch, entry: async () => jeu });
  check('a USA game takes the USA box', (await pic(usa, 'art'))?.ending === 'png');
  check('a Europe game takes the Europe box', (await pic(game('Known (Europe)', 'Known.gb'), 'art'))?.ending === 'jpg');
  check('a game of Japan and the USA takes the USA box', (await pic(game('Known (Japan, USA) (En)', 'Known.gb'), 'art'))?.ending === 'png');
  check('a Japan game takes the Japan box', (await pic(game('Known (Japan)', 'Known.gb'), 'art'))?.ending === 'jpg');
  check('a USA game takes the World logo over Japan\'s sharper one', (await pic(usa, 'logo'))?.ending === 'png');
  check('a Japan game takes its own sharp logo', (await pic(game('Known (Japan)', 'Known.gb'), 'logo'))?.ending === 'jpg');
  check('fan art with no region is taken', (await pic(usa, 'fanart'))?.ending === 'jpg');
  check('a clip is kept as a video', (await pic(usa, 'clip'))?.ending === 'mp4');
  check('a manual is kept as a PDF', (await pic(usa, 'manual'))?.ending === 'pdf');
  check('a kind it lacks with no libretro place gives none', (await pic(usa, 'back')) === null);
  // A picture ScreenScraper lists but cannot give falls to libretro's.
  const lr = [];
  const withLibretro = async to => (to.startsWith('https://raw.githubusercontent.com/libretro-thumbnails') ? (lr.push(to), { ok: true, status: 200, arrayBuffer: async () => png.buffer }) : fetch(to));
  const fromLibretro = await scanSave.fetchPicture(usa, 'shot', { fetch: withLibretro, entry: async () => jeu });
  check('a screenshot ScreenScraper cannot give is libretro\'s moment in play', fromLibretro?.ending === 'png' && lr[0]?.includes('Named_Snaps'), lr[0]);
  const noEntry = await scanSave.fetchPicture(usa, 'art', { fetch: withLibretro });
  check('with no entry, the cover is libretro\'s', noEntry?.ending === 'png' && lr.at(-1).includes('Named_Boxarts'));

  const facts = scanSave.ssFacts(usa, jeu);
  check('facts are the own region\'s year, the main genre in English, and the most players',
    facts.year === '1991' && facts.genre === 'Action' && facts.players === 4 && facts.developer === 'Some Studio'
    && facts.publisher === 'Some Publisher' && facts.description === 'A game.', JSON.stringify(facts));
  const coded = scanSave.ssFacts(usa, { synopsis: [{ langue: 'en', text: 'The &quot;podship&quot; &amp; Mario&#039;s ball &#x2014; &lt;go&gt;.' }], developpeur: { text: 'Some &amp; Sons' } });
  check('ScreenScraper\'s character references become their characters', coded.description === 'The "podship" & Mario\'s ball \u2014 <go>.' && coded.developer === 'Some & Sons', JSON.stringify(coded));
  check('a Japan game takes the Japan year', scanSave.ssFacts(game('Known (Japan)', 'Known.gb'), jeu).year === '1990');
  check('a game of Japan and the USA takes the USA year', scanSave.ssFacts(game('Known (Japan, USA) (En)', 'Known.gb'), jeu).year === '1991');
  // putInfo: ScreenScraper's facts over libretro's, and a game whose entry failed waits.
  const rows = [];
  const db = { rows: async () => [], upsert: async (t, r) => rows.push(...r) };
  const dat = 'game (\n\tcomment "Known (USA)"\n\tgenre "Puzzle"\n\treleaseyear "1989"\n)\n';
  const libretro = async to => (to.includes('libretro-database') ? (to.includes('/genre/') ? { ok: true, status: 200, text: async () => dat } : { ok: false, status: 404 }) : fetch(to));
  const failing = game('Failing (USA)', 'Failing.gb');
  await scanSave.putInfo(db, [usa, failing], libretro, g => async () => { if (g === failing) throw new Error('down'); return jeu; });
  check('ScreenScraper\'s facts stand over libretro\'s', rows.length === 1 && rows[0].facts.genre === 'Action' && rows[0].description === 'A game.' && rows[0].asked === scanSave.INFO_ASKING, JSON.stringify(rows));
}

// The covers the server keeps: which differ, and putting them in Supabase.
{
  const held = [
    { path: 'art/gb/Same (World).png', size: 10, saved_at: '2026-11-01T00:00:00.400Z', sha1: 'a'.repeat(40) },
    { path: 'art/gb/Redrawn (World).png', size: 10, saved_at: '2026-11-01T00:00:00Z', sha1: 'b'.repeat(40) },
    { path: 'art/gb/Gone (World).png', size: 10, saved_at: '2026-11-01T00:00:00Z', sha1: 'c'.repeat(40) },
    { path: 'art/gb/Now Own (World).png', size: 10, saved_at: '2026-11-01T00:00:00Z', sha1: 'd'.repeat(40) },
  ];
  const covers = [
    { path: 'art/gb/Same (World).png', size: 10, mtimeMs: Date.parse('2026-11-01T00:00:00.900Z') },
    { path: 'art/gb/Redrawn (World).png', size: 14, mtimeMs: Date.parse('2026-11-05T00:00:00Z') },
    { path: 'art/gb/New (World).png', size: 7, mtimeMs: Date.parse('2026-11-06T00:00:00Z') },
    { path: 'art/gb/Now Own (World).jpg', size: 9, mtimeMs: Date.parse('2026-11-07T00:00:00Z') },
  ];
  const change = scanSave.artChanged(covers, held);
  const puts = change.put.map(f => f.path).sort();
  check('a cover the same to the second is left', !puts.includes('art/gb/Same (World).png'), puts);
  check('a redrawn cover and a new one are put', ['art/gb/New (World).png', 'art/gb/Redrawn (World).png'].every(p => puts.includes(p)), puts);
  check('a cover whose game is gone goes', change.gone.includes('art/gb/Gone (World).png'), change.gone);
  check('rux\'s own picture takes the place of libretro\'s', puts.includes('art/gb/Now Own (World).jpg') && change.gone.includes('art/gb/Now Own (World).png'), change);

  const w = world({ emu_files: held.map(({ path, sha1, size }) => ({ path, sha1, size })) });
  for (const f of held) w.objects.set(f.sha1, 'old');
  const sha = { 'art/gb/Redrawn (World).png': 'e'.repeat(40), 'art/gb/New (World).png': 'f'.repeat(40), 'art/gb/Now Own (World).jpg': '9'.repeat(40) };
  await scanSave.putArt(scanSave.restDb({ url, key: KEY, fetch: w.fetch }), change, {
    sha1Of: async p => sha[p], bytesOf: async p => `bytes of ${p}`, mac: 'home server',
  });
  const rows = w.tables.emu_files.map(f => f.path).sort();
  check('Supabase then holds one row a cover the server keeps', JSON.stringify(rows) === JSON.stringify(covers.map(c => c.path).sort()), rows);
  check('a redrawn cover\'s old bytes go and its new ones arrive', !w.objects.has('b'.repeat(40)) && w.objects.has('e'.repeat(40)), [...w.objects.keys()]);
  check('a gone cover\'s bytes go with it', !w.objects.has('c'.repeat(40)) && !w.objects.has('d'.repeat(40)), [...w.objects.keys()]);
  check('an untouched cover keeps its bytes', w.objects.has('a'.repeat(40)));
  check('each cover put names the server', w.tables.emu_files.filter(f => sha[f.path]).every(f => f.mac === 'home server'), w.tables.emu_files);
}

// PKHeX's pictures of every Pokémon: the release the engine's project file
// names, that release's list, and a cache brought to it.
{
  const project = version => ({ ok: true, status: 200, text: async () => `<PackageReference Include="PKHeX.Core" Version="${version}" />` });
  check('the release is the engine\'s PKHeX version, each part two digits', await scanSave.pokemonRelease(async () => project('26.12.2')) === '26.12.02');
  check('a project file naming no version is an error', await scanSave.pokemonRelease(async () => ({ ok: true, status: 200, text: async () => '<Project />' })).then(() => false, () => true));
  check('a project file that does not arrive is an error', await scanSave.pokemonRelease(async () => ({ ok: false, status: 503 })).then(() => false, () => true));

  const trees = {
    'Big%20Pokemon%20Sprites': [{ path: 'b_1.png', type: 'blob', sha: 'one' }, { path: 'b_3-1.png', type: 'blob', sha: 'three' }, { path: 'notes.txt', type: 'blob', sha: 'x' }, { path: 'old', type: 'tree', sha: 'y' }],
    'Big%20Shiny%20Sprites': [{ path: 'b_1s.png', type: 'blob', sha: 'ones' }],
  };
  const asked = [];
  const lister = async to => {
    asked.push(to);
    const folder = to.split('/').pop();
    return to.includes('/26.01.01:') ? { ok: false, status: 404 } : { ok: true, status: 200, json: async () => ({ tree: trees[folder], truncated: folder === 'cut' }) };
  };
  const list = await scanSave.pokemonList('26.12.02', lister);
  check('a release lists its plain and shiny pictures, and nothing else', list.map(p => p.name).join() === 'b_1.png,b_3-1.png,b_1s.png', list);
  check('the list is asked of the release\'s own tag', asked[0] === 'https://api.github.com/repos/kwsch/PKHeX/git/trees/26.12.02:PKHeX.Drawing.PokeSprite/Resources/img/Big%20Pokemon%20Sprites', asked);
  check('each names its fingerprint and its address at that tag', list[1].blob === 'three'
    && list[1].address === 'https://raw.githubusercontent.com/kwsch/PKHeX/26.12.02/PKHeX.Drawing.PokeSprite/Resources/img/Big%20Pokemon%20Sprites/b_3-1.png', list[1]);
  check('a release GitHub does not have is an error', await scanSave.pokemonList('26.01.01', lister).then(() => false, () => true));

  // The cache: each picture's text stands for its bytes, and its fingerprint is that text.
  const cache = kept => {
    const files = new Map(Object.entries(kept));
    return { files, names: () => [...files.keys()], blob: name => files.get(name), blobOf: bytes => new TextDecoder().decode(bytes),
      write: (name, bytes) => files.set(name, new TextDecoder().decode(bytes)), remove: name => files.delete(name) };
  };
  const shelf = { 'b_1.png': 'one', 'b_3-1.png': 'three', 'b_1s.png': 'ones' };
  const fetched = [];
  const shop = async to => {
    const name = to.split('/').pop();
    fetched.push(name);
    return shelf[name] ? { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(shelf[name]).buffer } : { ok: false, status: 503 };
  };
  let c = cache({ 'b_1.png': 'one', 'b_3-1.png': 'an older drawing', 'b_9.png': 'left the release' });
  let out = await scanSave.keepPokemon(list, c, shop);
  check('a picture kept with the same bytes is not fetched', !fetched.includes('b_1.png'), fetched);
  check('one redrawn and one new are fetched', out.fetched === 2 && c.files.get('b_3-1.png') === 'three' && c.files.get('b_1s.png') === 'ones', [...c.files]);
  check('one the release lacks leaves the cache', !c.files.has('b_9.png'), [...c.files.keys()]);
  check('and nothing waits', out.waiting === 0, out);

  c = cache({});
  out = await scanSave.keepPokemon([{ name: 'b_1.png', blob: 'another', address: 'https://example.com/b_1.png' }], c, shop);
  check('bytes that are not the ones the list names are not kept', out.fetched === 0 && out.waiting === 1 && c.files.size === 0, out);

  fetched.length = 0;
  const many = ['a', 'b', 'c', 'd', 'e'].map(n => ({ name: `b_${n}.png`, blob: n, address: `https://example.com/b_${n}.png` }));
  out = await scanSave.keepPokemon(many, cache({}), shop);
  check('three in a row that do not arrive end the fetching, and all wait', fetched.length === 3 && out.waiting === 5 && out.fetched === 0, { fetched, out });

  // The trainer card's pictures: Showdown's players name no fingerprint, and PokeAPI's badges do.
  const badgeTree = { ok: true, status: 200, json: async () => ({ tree: Array.from({ length: 77 }, (_, i) => ({ path: `${i + 1}.png`, sha: `badge${i + 1}` })) }) };
  const card = await scanSave.cardList(async () => badgeTree);
  check('the card lists each player, the field\'s files and the badges of generations 1 to 6', card.map(p => p.name).join() === scanSave.CARD_NAMES.join() && card.length === 95, card.length);
  check('a player is Showdown\'s, with no fingerprint', card[0].blob === null && card[0].address === 'https://play.pokemonshowdown.com/sprites/trainers/red-gen1.png', card[0]);
  const walk = card.find(p => p.name === 'walk_lucas-gen4pt.png');
  check('a walking sheet is pret\'s, with no fingerprint', walk?.blob === null && walk.address === 'https://raw.githubusercontent.com/pret/pokeplatinum/HEAD/res/graphics/field_sprites/player/player_m.png', walk);
  const squares = card.find(p => p.name === 'field_squares.bin');
  check('the field\'s squares are FireRed\'s, from pret, with no fingerprint', squares?.blob === null && squares.address === 'https://raw.githubusercontent.com/pret/pokefirered/HEAD/data/tilesets/primary/general/metatiles.bin', squares);
  check('the field keeps five flower frames', card.filter(p => /^field_flower_\d\.png$/.test(p.name)).length === 5);
  check('a badge names PokeAPI\'s fingerprint', card.at(-1).name === 'badge_50.png' && card.at(-1).blob === 'badge50', card.at(-1));
  check('a badge PokeAPI lacks is an error', await scanSave.cardList(async () => ({ ok: true, status: 200, json: async () => ({ tree: [] }) })).then(() => false, () => true));
  shelf['trainer_red-gen1.png'] = 'red';
  fetched.length = 0;
  c = cache({ 'trainer_ethan.png': 'kept before' });
  const players = [{ name: 'trainer_red-gen1.png', blob: null, address: 'https://example.com/trainer_red-gen1.png' }, { name: 'trainer_ethan.png', blob: null, address: 'https://example.com/trainer_ethan.png' }];
  out = await scanSave.keepPokemon(players, c, shop);
  check('one with no fingerprint is fetched once and kept as it came', out.fetched === 1 && c.files.get('trainer_red-gen1.png') === 'red', out);
  check('and one already kept is not fetched again', !fetched.includes('trainer_ethan.png') && c.files.get('trainer_ethan.png') === 'kept before', fetched);
}

// A refusal is an error, never a quiet success.
{
  const db = scanSave.restDb({ url, key: 'the-wrong-key', fetch: world({}).fetch });
  let threw = false;
  try { await db.rows('emu_games', 'system'); } catch { threw = true; }
  check('a refused key stops the save', threw);
}

// libretro's facts: a fact a file, read by the game's comment, and the
// PlayStation's one file a game, named, with its description.
{
  const facts = scanSave.readDat(`clrmamepro (\n\tname "Invented"\n)\n\ngame (\n\tcomment "Plain Game (USA)"\n\tgenre "Puzzle"\n\trom ( crc 00000000 )\n)\n`);
  scanSave.readDat(`game (\n\tcomment "Plain Game (USA)"\n\treleaseyear "1991"\n)\ngame (\n\tcomment "Plain Game (USA)"\n\tusers 2\n)\n`, facts);
  scanSave.readDat(`game (\n\tname "Disc Game (USA)"\n\tdescription "A \\"quoted\\" tale."\n\tdeveloper "Some Studio"\n\tusers "1"\n\trom (\n\t\tname "Disc Game (USA).cue"\n\t)\n)\n`, facts);
  const plain = scanSave.factsOf({ system: 'gb', title: 'Plain Game (USA)' }, facts);
  check('a game\'s facts are gathered from each file', plain?.genre === 'Puzzle' && plain.year === '1991' && plain.players === 2, plain);
  const disc = scanSave.factsOf({ system: 'psx', title: 'Disc Game (USA)' }, facts);
  check('a named game keeps its description and not its file\'s name', disc?.description === 'A "quoted" tale.' && disc.developer === 'Some Studio' && disc.players === 1, disc);
  check('a game libretro lacks has no facts', scanSave.factsOf({ system: 'gb', title: 'Nobody Has This' }, facts) === null);
}

// A file put: its row before its bytes, the bytes sent where the bucket
// lacks them, and no row left where the bytes are refused.
{
  const file = { path: 'saves/gb/A.sav', sha1: 'a'.repeat(40), size: 1, saved: '2026-01-01T00:00:00.000Z', mac: 'a Mac' };
  const world = (held, refuse) => {
    const calls = [], rows = [];
    return { calls, rows, db: {
      used: async () => true,
      stored: async () => { calls.push('asked'); return held; },
      insert: async (table, row) => { calls.push('row'); rows.push(row); },
      upload: async () => { calls.push('bytes'); if (refuse) throw new Error('refused'); },
      remove: async (table, match) => { calls.push('row out'); rows.splice(rows.findIndex(r => r.path === match.path && r.sha1 === match.sha1), 1); },
    } };
  };
  let w = world(false, false);
  await scanSave.putFile(w.db, file, async () => new Uint8Array(1));
  check('a file\'s row is written before its bytes', w.calls.join() === 'row,asked,bytes' && w.rows.length === 1, w.calls);
  w = world(true, false);
  await scanSave.putFile(w.db, file, async () => { throw new Error('never read'); });
  check('bytes Supabase holds are not sent again', w.calls.join() === 'row,asked' && w.rows.length === 1, w.calls);
  w = world(false, true);
  let threw = false;
  try { await scanSave.putFile(w.db, file, async () => new Uint8Array(1)); } catch { threw = true; }
  check('bytes refused leave no row', threw && w.calls.join() === 'row,asked,bytes,row out' && w.rows.length === 0, w.calls);
  w = world(false, false);
  threw = false;
  try { await scanSave.putFile(w.db, file, async () => { throw new Error('changed as it was read'); }); } catch { threw = true; }
  check('bytes that cannot be read leave no row', threw && w.rows.length === 0, w.calls);
}

console.log(`  ${failed ? 'fail' : 'ok  '}  ${cases - failed} of ${cases} cases`);
process.exit(failed ? 1 : 0);
