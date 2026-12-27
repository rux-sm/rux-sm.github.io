#!/usr/bin/env node
// The home server's nightly scan: reads the collection in its games folder,
// which it mounts read-only, and saves the scan to Supabase with
// scan-save.js: the games and saves, each BIOS, key, firmware and installer
// Supabase lacks, and each emulator's newest version out, asked of its
// project, keeping the last answer of any that does not answer. The scan
// itself is games/scan.js. It writes nothing beside the games: in CACHE it
// keeps `fingerprints.json`, every file's fingerprints by path, size and
// date so the next scan reads only new or changed files, and `scan.json`,
// the scan for the organize tool, and it takes the organize tool's
// `renames.json` from there, and from file-new.mjs the fingerprints of what
// it filed, `made.json`, and what waits in `new`, `waiting.json`. It takes
// away `rescan`, by which that tool asks for this scan. It says what changed
// in one line.
//
// Each game's pictures are kept too, a folder of CACHE each, as
// scan-save.js's PICTURES lists them: its covers, screenshots, logo, fan
// art, manual and clip. Each is fetched once, from ScreenScraper first, else
// libretro's thumbnails, and put in Supabase for the pages. A picture rux
// puts in the games folder at `<folder>/<system>/<title>.png`, or .jpg,
// .webp, .pdf or .mp4, is the game's in place of a fetched one. A game
// neither has a picture for is asked about again after a week, as each
// folder's `missing.json` keeps, or at once where how a picture is looked
// for has changed, which fetches every kept one again too.
//
// PKHeX's pictures of every Pokémon are kept too, in CACHE's `pokemon`
// folder, those of the release the Pokémon engine is built from, with the
// trainer card's players and badges, and put in Supabase under `pokemon/`
// for its page. Its `kept.json` names the release they are of, so they are
// asked for again only when the engine's changes, a night left some
// unfetched, or the cache lacks one of the trainer card's.
//
//   CACHE=/cache SUPABASE_KEY=<secret key> SS_DEVID=... SS_DEVPASSWORD=... \
//     SS_USER=... SS_PASSWORD=... node scan-roms.mjs /games --save
//
// CACHE         the folder its fingerprints and scan are kept in
// SUPABASE_KEY  a secret key of the project, kept only on the server
// SS_*          ScreenScraper's developer login and rux's own, kept only on
//               the server; without them, every picture is libretro's
//
// A CHD the organize tool did not make is looked inside here with chdman,
// which extracts it once to a temporary folder, so the lists can match the
// tracks it holds.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import scanner from '../scan.js';
import saveRules from '../saves-rules.js';
import scanSave from '../scan-save.js';

const root = process.argv[2];
// ruxio-apps' address, as /funnel.js has it.
const SUPABASE_URL = 'https://ulhnzeebufqkeldmdxty.supabase.co';
if (!root || !fs.existsSync(path.join(root, 'roms')) || !process.argv.includes('--save') || !process.env.SUPABASE_KEY || !process.env.CACHE) {
  console.error('usage: CACHE=<folder> SUPABASE_KEY=<secret key> scan-roms.mjs <games folder holding roms/> --save');
  process.exit(1);
}
const rules = JSON.parse(fs.readFileSync(new URL('../emulators.json', import.meta.url), 'utf8'));
const emulators = rules.systems;
const cacheDir = process.env.CACHE;
const cachePath = path.join(cacheDir, 'fingerprints.json');
const readJson = (file, fallback) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback);
const cache = scanner.bySecond(readJson(cachePath, {}));
for (const [key, kept] of Object.entries(readJson(path.join(cacheDir, 'made.json'), {}))) cache[key] = { ...cache[key], ...kept };
fs.rmSync(path.join(cacheDir, 'rescan'), { force: true });

const abs = (rel) => path.join(root, rel);
const sha1Of = async (file) => {
  const h = crypto.createHash('sha1');
  for await (const chunk of fs.createReadStream(file, { highWaterMark: 8 << 20 })) h.update(chunk);
  return h.digest('hex');
};
// chdman exits non-zero on --help, so only a missing program counts as none.
const chdman = spawnSync('chdman', ['--help'], { stdio: 'ignore' }).error ? null : 'chdman';
let lastReport = 0;

const drive = {
  async list(rel) {
    const dir = abs(rel);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter((n) => !n.startsWith('.')).sort().map((name) => {
      const st = fs.statSync(path.join(dir, name));
      return { name, dir: st.isDirectory(), size: st.size, mtimeMs: st.mtimeMs, birthtimeMs: st.birthtimeMs };
    });
  },
  async read(rel, offset, length) {
    const fd = fs.openSync(abs(rel), 'r');
    try {
      const buf = Buffer.alloc(length);
      const n = fs.readSync(fd, buf, 0, length, offset);
      return new Uint8Array(buf.buffer, buf.byteOffset, n);
    } finally { fs.closeSync(fd); }
  },
  async text(rel, enc) { return fs.existsSync(abs(rel)) ? fs.readFileSync(abs(rel), enc) : null; },
  async exists(rel) { return fs.existsSync(abs(rel)); },
  async fingerprint(rel) {
    const md5 = crypto.createHash('md5');
    const sha1 = crypto.createHash('sha1');
    let crc = 0;
    for await (const b of fs.createReadStream(abs(rel), { highWaterMark: 8 << 20 })) { md5.update(b); sha1.update(b); crc = zlib.crc32(b, crc); }
    return { crc32: (crc >>> 0).toString(16).padStart(8, '0'), md5: md5.digest('hex'), sha1: sha1.digest('hex') };
  },
  // The SHA-1 of what a CHD holds: each track of a CD, or the image of a DVD,
  // as the lists fingerprint them.
  async inside(rel) {
    if (!chdman) return null;
    const file = abs(rel);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'games-chd-'));
    try {
      let images;
      try {
        execFileSync(chdman, ['extractcd', '-i', file, '-o', path.join(tmp, 'disc.cue'), '-sb'], { stdio: 'ignore' });
        images = fs.readdirSync(tmp).filter((f) => f.endsWith('.bin')).sort();
      } catch {
        execFileSync(chdman, ['extractdvd', '-i', file, '-o', path.join(tmp, 'disc.iso')], { stdio: 'ignore' });
        images = ['disc.iso'];
      }
      const inner = [];
      for (const f of images) inner.push(await sha1Of(path.join(tmp, f)));
      return inner;
    } catch (e) {
      console.error(`  could not look inside ${path.basename(file)}: ${e.message}`);
      return null;
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  },
  unzstd(bytes) { return zlib.zstdDecompressSync(bytes); },
  progress(read, total) {
    if (Date.now() - lastReport < 5000) return;
    lastReport = Date.now();
    process.stderr.write(`  ${total ? ((read / total) * 100).toFixed(1) : '?'}% of ${(total / 1e9).toFixed(0)} GB new to fingerprint\n`);
  },
};

const renames = readJson(path.join(cacheDir, 'renames.json'), []);
const { scan, newBytes, gamesWithoutLists } = await scanner.scan(drive, { cache, emulators, saveRules, renames });
console.error(`${(newBytes / 1e9).toFixed(1)} GB new to fingerprint`);
if (gamesWithoutLists) console.error('no lists in <games>/lists/, so no game is matched');

fs.mkdirSync(cacheDir, { recursive: true });
fs.writeFileSync(cachePath, JSON.stringify(cache));
fs.writeFileSync(path.join(cacheDir, 'scan.json'), JSON.stringify(scan, null, 1));

const db = scanSave.restDb({ url: SUPABASE_URL, key: process.env.SUPABASE_KEY });
const [games, saves, [row], held] = await Promise.all([
  db.rows('emu_games', 'system,title,size'), db.rows('emu_saves', 'system,name,kind,location'), db.rows('emu_scan', 'newest'),
  db.rows('emu_files_now', 'path,size,saved_at,sha1')]);

const feeds = Object.entries(rules.macSaves).filter(([, r]) => r.feed);
const answers = await Promise.all(feeds.map(async ([name, r]) => [name, await scanSave.newestOf(r.feed)]));
// Each emulator still followed, by its answer now, else its last; a retired one drops out.
const newest = Object.fromEntries(answers.map(([name, v]) => [name, v ?? row?.newest?.[name]]).filter(([, v]) => v));
const unanswered = answers.filter(([, v]) => !v).map(([name]) => name);

const given = await scanSave.givenChanged(scan, async (rel) => {
  const st = fs.existsSync(abs(rel)) && fs.statSync(abs(rel));
  return st ? { size: st.size, mtimeMs: st.mtimeMs } : null;
}, held.filter((f) => f.sha1));
await scanSave.putGiven(db, given, {
  sha1Of: (rel) => sha1Of(abs(rel)),
  bytesOf: async (rel) => fs.readFileSync(abs(rel)),
  mac: 'home server',
  names: [...Object.keys(rules.macSaves), 'Rux Emu Helper'],
});

const change = scanSave.changes(scan, games, saves);
await scanSave.save(db, scanSave.rowsOf(scan, change, { newest, waiting: readJson(path.join(cacheDir, 'waiting.json'), []) }));
// The saves 30 days in the Library's bin go for good.
const binned = await scanSave.emptyBin(db, held);
// The pictures: each game's, each folder of scanSave.PICTURES in turn. Each
// is rux's own picture in the games folder's folder of that name, else the
// one kept in the cache, fetched now where the cache has none or holds one
// fetched an older way, which stays where nothing replaces it. A game is
// asked of ScreenScraper once for all its folders. Three answers in a row
// that are neither a picture nor a 404 end the asking for the night.
const WORDS = {
  art: ['cover', 'covers'], back: ['box back', 'box backs'], box3d: ['3D box', '3D boxes'],
  media: ['cartridge or disc', 'cartridges and discs'], shot: ['screenshot', 'screenshots'],
  title: ['title screen', 'title screens'], logo: ['logo', 'logos'], fanart: ['fan art', 'fan art pictures'],
  manual: ['manual', 'manuals'], clip: ['clip', 'clips'],
};
const wordsOf = (folder, n) => `${n} ${WORDS[folder][n === 1 ? 0 : 1]}`;
const ENDINGS = ['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.mp4'];
// ScreenScraper's logins, kept on the server beside the Supabase key; with
// none, every picture is libretro's.
const login = process.env.SS_DEVID ? {
  devid: process.env.SS_DEVID, devpassword: process.env.SS_DEVPASSWORD, user: process.env.SS_USER, password: process.env.SS_PASSWORD,
} : null;
const fetchFor = (agent, ms) => (to) => fetch(to, { headers: { 'user-agent': agent }, signal: AbortSignal.timeout(ms) });
const libretroFetch = fetchFor('rux-emu-scan', 30000);
const ssFetch = fetchFor('games-scan', 120000);
const entries = new Map();
const entryOf = (g) => () => {
  const at = `${g.system}/${g.title}`;
  if (!entries.has(at)) entries.set(at, scanSave.ssGame(g, login, ssFetch));
  return entries.get(at);
};
const askable = (g) => Boolean(scanSave.ART[g.system] || (login && scanSave.SS_SYSTEMS[g.system]));
const artLists = new Map();
const WEEK = 7 * 864e5;
let refused = 0;
let unasked = 0;
const pictures = [];
for (const folder of Object.keys(scanSave.PICTURES)) {
  const dir = path.join(cacheDir, folder);
  const missingPath = path.join(dir, 'missing.json');
  const missingKept = readJson(missingPath, {});
  // The way pictures are looked for is the asking number and whether
  // ScreenScraper is asked; a change asks again each game found none.
  const sameWay = missingKept.asking === scanSave.ART_ASKING && Boolean(missingKept.screenScraper) === Boolean(login);
  const missing = sameWay ? missingKept.games : {};
  const keptAt = (g) => ENDINGS.map((ext) => path.join(dir, g.system, `${g.title}${ext}`)).filter((f) => fs.existsSync(f));
  // Each picture kept from an older way, until it is asked again: every one,
  // where the change is to ask ScreenScraper, so all come from one source.
  const old = new Set(sameWay ? (missingKept.old ?? [])
    : login ? scan.games.filter((g) => keptAt(g).length).map((g) => scanSave.artKey(g, folder)) : []);
  const found = [];
  const keptFiles = new Set();
  let fetched = 0;
  for (const g of scan.games) {
    const key = scanSave.artKey(g, folder);
    let file = ENDINGS.map((ext) => abs(`${key}${ext}`)).find((f) => fs.existsSync(f));
    if (!file) {
      const askedAt = missing[key] ? Date.parse(missing[key]) : -Infinity;
      const due = keptAt(g).length ? old.has(key) : Date.now() - askedAt > WEEK;
      if (due && askable(g)) {
        if (refused >= 3) unasked += 1;
        else {
          try {
            const got = await scanSave.fetchPicture(g, folder, { fetch: libretroFetch, lists: artLists, entry: login ? entryOf(g) : undefined });
            refused = 0;
            old.delete(key);
            if (got) {
              const kept = path.join(dir, g.system, `${g.title}.${got.ending}`);
              fs.mkdirSync(path.dirname(kept), { recursive: true });
              fs.writeFileSync(`${kept}.part`, got.bytes);
              fs.renameSync(`${kept}.part`, kept);
              for (const other of keptAt(g)) if (other !== kept) fs.rmSync(other);
              delete missing[key];
              fetched += 1;
            } else if (!keptAt(g).length) missing[key] = new Date().toISOString();
          } catch { refused += 1; unasked += 1; }
        }
      }
      const kept = keptAt(g)[0];
      if (kept) { file = kept; keptFiles.add(kept); }
    }
    if (!file) continue;
    const st = fs.statSync(file);
    found.push({ path: `${key}${path.extname(file).toLowerCase()}`, size: st.size, mtimeMs: st.mtimeMs, file });
  }
  // A kept picture whose game is gone, or that rux's own replaced, leaves the cache.
  for (const system of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()) : []) {
    for (const name of fs.readdirSync(path.join(dir, system.name))) {
      const f = path.join(dir, system.name, name);
      if (!keptFiles.has(f)) fs.rmSync(f);
    }
  }
  const titles = new Set(scan.games.map((g) => scanSave.artKey(g, folder)));
  for (const key of Object.keys(missing)) if (!titles.has(key)) delete missing[key];
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(missingPath, JSON.stringify({ asking: scanSave.ART_ASKING, screenScraper: Boolean(login), games: missing, old: [...old].filter((k) => titles.has(k)) }, null, 1));

  const change = scanSave.artChanged(found, held.filter((f) => f.sha1 && f.path.startsWith(`${folder}/`)));
  const fileAt = new Map(found.map((c) => [c.path, c.file]));
  await scanSave.putArt(db, change, {
    sha1Of: (p) => sha1Of(fileAt.get(p)),
    bytesOf: async (p) => fs.readFileSync(fileAt.get(p)),
    mac: 'home server',
  });
  pictures.push(...(fetched ? [`${wordsOf(folder, fetched)} fetched`] : []),
    ...(change.put.length ? [`${wordsOf(folder, change.put.length)} put in Supabase`] : []),
    ...(change.gone.length ? [`${wordsOf(folder, change.gone.length)} removed`] : []));
}

// The Pokémon pictures: PKHeX's, of the release the engine is built from,
// brought into the cache where it keeps another release's or not all of
// this one's, then put in Supabase as the games' are. A night the release
// or its list cannot be read changes nothing, and one that leaves pictures
// unfetched takes none out of Supabase.
const pokemonDir = path.join(cacheDir, 'pokemon');
const pokemonKept = path.join(pokemonDir, 'kept.json');
const gitBlob = (bytes) => crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
// A file the cache keeps for the Pokémon page: a picture, or the field's
// palette and squares beside its tiles; not kept.json.
const pokemonFile = (n) => /\.(png|pal|bin)$/.test(n);
const pokemonWords = (n) => `${n} Pokémon ${n === 1 ? 'picture' : 'pictures'}`;
let pokemonWaiting = 0;
let pokemonLate = false;
try {
  const release = await scanSave.pokemonRelease(libretroFetch);
  let fetched = 0;
  if (readJson(pokemonKept, {}).release !== release || scanSave.CARD_NAMES.some((n) => !fs.existsSync(path.join(pokemonDir, n)))) {
    fs.mkdirSync(pokemonDir, { recursive: true });
    const list = [...await scanSave.pokemonList(release, libretroFetch), ...await scanSave.cardList(libretroFetch)];
    ({ fetched, waiting: pokemonWaiting } = await scanSave.keepPokemon(list, {
      names: () => fs.readdirSync(pokemonDir).filter(pokemonFile),
      blob: (name) => gitBlob(fs.readFileSync(path.join(pokemonDir, name))),
      blobOf: gitBlob,
      write: (name, bytes) => {
        fs.writeFileSync(path.join(pokemonDir, `${name}.part`), bytes);
        fs.renameSync(path.join(pokemonDir, `${name}.part`), path.join(pokemonDir, name));
      },
      remove: (name) => fs.rmSync(path.join(pokemonDir, name)),
    }, libretroFetch));
    if (!pokemonWaiting) fs.writeFileSync(pokemonKept, JSON.stringify({ release }));
  }
  const found = fs.readdirSync(pokemonDir).filter(pokemonFile).map((name) => {
    const file = path.join(pokemonDir, name);
    const st = fs.statSync(file);
    return { path: `pokemon/${name}`, size: st.size, mtimeMs: st.mtimeMs, file };
  });
  const change = scanSave.artChanged(found, held.filter((f) => f.sha1 && f.path.startsWith('pokemon/')));
  if (pokemonWaiting) change.gone = [];
  const fileAt = new Map(found.map((c) => [c.path, c.file]));
  await scanSave.putArt(db, change, {
    sha1Of: (p) => sha1Of(fileAt.get(p)),
    bytesOf: async (p) => fs.readFileSync(fileAt.get(p)),
    mac: 'home server',
  });
  pictures.push(...(fetched ? [`${pokemonWords(fetched)} fetched`] : []),
    ...(change.put.length ? [`${pokemonWords(change.put.length)} put in Supabase`] : []),
    ...(change.gone.length ? [`${pokemonWords(change.gone.length)} removed`] : []));
} catch (error) {
  console.error(`  the Pokémon pictures: ${error.message}`);
  pokemonLate = true;
}

// The facts: each game emu_info lacks, from the ScreenScraper entry the
// pictures asked, then libretro's database. A night either does not answer,
// they wait for tomorrow.
let looked = 0;
let factsLate = false;
try {
  looked = await scanSave.putInfo(db, scan.games, fetchFor('rux-emu-scan', 60000), login ? entryOf : undefined);
} catch { factsLate = true; }

const counts = [...Object.entries(change).filter(([, list]) => list.length).map(([k, list]) => `${list.length} ${k}`),
  ...(given.length ? [`${given.length} files every Mac is given put in Supabase`] : []),
  ...pictures,
  ...(looked ? [`${looked} ${looked === 1 ? 'game' : 'games'} looked up`] : []),
  ...(binned ? [`${binned} ${binned === 1 ? 'save' : 'saves'} deleted from the bin`] : [])];
console.log(`${new Date().toISOString()} ${scan.games.length} games, ${scan.saves.length} saves on the server; ${counts.join(', ') || 'nothing changed'}`
  + (unanswered.length ? `; no newest version from ${unanswered.join(', ')}` : '')
  + (unasked ? `; ScreenScraper or libretro did not answer, so ${unasked} ${unasked === 1 ? 'picture waits' : 'pictures wait'} for tomorrow` : '')
  + (pokemonWaiting ? `; GitHub did not answer, so ${pokemonWaiting === 1 ? '1 Pokémon picture waits' : `${pokemonWaiting} Pokémon pictures wait`} for tomorrow` : '')
  + (pokemonLate ? '; the Pokémon pictures could not be brought, so they wait for tomorrow' : '')
  + (factsLate ? '; the facts sources did not answer, so the facts wait for tomorrow' : ''));
