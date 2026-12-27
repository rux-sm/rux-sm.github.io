#!/usr/bin/env node
// Files the games put in the home server's `new` folder, run on the server
// with its games folder writable:
//
//   CACHE=<the scan's cache> node games/tools/file-new.mjs <games folder>          what it would do
//   CACHE=<the scan's cache> node games/tools/file-new.mjs <games folder> --yes    do it
//
// - A game is a file, a folder or a ZIP or 7z of either. Its console is read
//   from its ending where one console alone uses it, else from the disc.
// - It is matched against the lists as the nightly scan matches it, by the
//   scan itself, handed `new` as if it were `roms`; so what is filed is what
//   the scan will find good.
// - A disc its emulator wants in another form is converted by convert.mjs,
//   and every file takes its list name. A Switch or Wii U game, whose lists
//   name games and not copies, keeps its own.
// - A new file is made in `new/.work/` and moved whole into `roms/`, so a
//   scan reading meanwhile never meets half a game.
// - Nothing in `roms/` is moved, renamed or written over, and nothing is
//   deleted: what a game was made from moves to `to-delete/<system>/`.
// - What cannot be filed stays where it is, and CACHE's `waiting.json` says
//   why, which the scan saves for the Problems page. An archive or a set of
//   discs is filed whole or not at all.
//
// It keeps the fingerprints of what it filed, and of what each was made from,
// in CACHE's `made.json`, which the scan takes in; a file of its own, since
// the scan writes fingerprints.json. When it filed anything it leaves
// `rescan` in CACHE, and the scan's container scans again.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import scanner from '../scan.js';
import saveRules from '../saves-rules.js';
import { conversions, make, startsInXemu } from './convert.mjs';

const ONE_CONSOLE = {
  nes: 'nes', sfc: 'snes', smc: 'snes', z64: 'n64', n64: 'n64', v64: 'n64', gb: 'gb', gbc: 'gbc', gba: 'gba', nds: 'nds',
  '3ds': 'n3ds', cci: 'n3ds', nsp: 'switch', xci: 'switch', wua: 'wiiu',
};
const ARCHIVE = new Set(['zip', '7z']);
// The endings PlayStation and PlayStation 2 discs share, told apart by the lists.
const PLAYSTATION = new Set(['cue', 'bin', 'chd']);
const NAMES = {
  nes: 'NES', snes: 'SNES', n64: 'Nintendo 64', gb: 'Game Boy', gbc: 'Game Boy Color', gba: 'Game Boy Advance', nds: 'DS', n3ds: '3DS',
  gc: 'GameCube', wii: 'Wii', psx: 'PlayStation', ps2: 'PlayStation 2', xbox: 'Xbox', switch: 'Switch', wiiu: 'Wii U',
};
// What a Mac or a PC leaves in a folder it opened.
const LITTER = new Set(['Thumbs.db', 'desktop.ini', '@eaDir']);

const extOf = name => path.extname(name).slice(1).toLowerCase();
const stemOf = name => path.basename(name).replace(/\.[^.]+$/, '');
const titleOf = name => scanner.titleOf(stemOf(name)).toLowerCase();
const visible = dir => (fs.existsSync(dir) ? fs.readdirSync(dir).filter(n => !n.startsWith('.') && !LITTER.has(n)).sort() : []);
// Every visible file in a folder, or the file itself. A link is left out,
// since an archive can hold one that points anywhere.
const filesIn = at => {
  const st = fs.lstatSync(at);
  if (st.isDirectory()) return visible(at).flatMap(n => filesIn(path.join(at, n)));
  return st.isFile() ? [at] : [];
};
const readAt = (file, at, length) => {
  const fd = fs.openSync(file, 'r');
  try {
    const b = Buffer.alloc(length);
    return b.subarray(0, fs.readSync(fd, b, 0, length, at));
  } finally { fs.closeSync(fd); }
};
const sumsOf = async file => {
  const [md5, sha1] = [crypto.createHash('md5'), crypto.createHash('sha1')];
  let crc = 0;
  for await (const b of fs.createReadStream(file, { highWaterMark: 8 << 20 })) { md5.update(b); sha1.update(b); crc = zlib.crc32(b, crc); }
  return { crc32: (crc >>> 0).toString(16).padStart(8, '0'), md5: md5.digest('hex'), sha1: sha1.digest('hex') };
};
const writeJson = (file, value) => {
  fs.writeFileSync(`${file}.part`, JSON.stringify(value));
  fs.renameSync(`${file}.part`, file);
};

// The consoles a file may be a game of, by its ending and its first bytes, or
// none. `whole` is why a file of the right ending is not one, where its own
// first bytes say so.
function consolesOf(file) {
  const ext = extOf(file);
  if (ext === 'nsp' || ext === 'xci') {
    const good = ext === 'nsp' ? readAt(file, 0, 4).toString('latin1') === 'PFS0' : readAt(file, 0x100, 4).toString('latin1') === 'HEAD';
    return { systems: ['switch'], whole: good ? null : 'Not a whole game: its first bytes are wrong' };
  }
  if (ONE_CONSOLE[ext]) return { systems: [ONE_CONSOLE[ext]] };
  if (PLAYSTATION.has(ext)) return { systems: ['psx', 'ps2'] };
  // An RVZ's header says which of the two consoles its disc is.
  if (ext === 'rvz') {
    const h = readAt(file, 0, 0x4c);
    const system = h.length === 0x4c && h.toString('latin1', 0, 3) === 'RVZ' && { 1: 'gc', 2: 'wii' }[h.readUInt32BE(0x48)];
    return system ? { systems: [system] } : { systems: [], whole: 'Not a whole game: its first bytes are wrong' };
  }
  if (ext === 'iso') {
    const h = readAt(file, 0, 0x20);
    if (h.length === 0x20 && h.readUInt32BE(0x18) === 0x5d1c9ea3) return { systems: ['wii'] };
    if (h.length === 0x20 && h.readUInt32BE(0x1c) === 0xc2339f3d) return { systems: ['gc'] };
    for (const part of [0, scanner.XBOX_PART]) if (readAt(file, part + 0x10000, 20).toString('latin1') === 'MICROSOFT*XBOX*MEDIA') return { systems: ['xbox'] };
    if (readAt(file, 0x8001, 5).toString('latin1') === 'CD001') return { systems: ['ps2', 'psx'] };
  }
  return { systems: [] };
}

// An archive's files, extracted to a folder of the work folder.
const SEVEN = () => ['7zz', '7z'].find(p => !spawnSync(p, [], { stdio: 'ignore' }).error);
function extract(file, to) {
  const seven = SEVEN();
  if (!seven) throw new Error('7-Zip is not installed');
  fs.mkdirSync(to, { recursive: true });
  // An empty password, so a locked archive fails instead of asking.
  execFileSync(seven, ['x', '-y', '-p', `-o${to}`, '--', file], { stdio: 'ignore' });
}

export async function fileNew({ root, cache, yes = false, quiet = 2 * 60e3, patience = 30 * 60e3, log = console.log }) {
  const inbox = path.join(root, 'new');
  const work = path.join(inbox, '.work');
  const romsDir = path.join(root, 'roms');
  const trashDir = path.join(root, 'to-delete');
  const madePath = path.join(cache, 'made.json');
  if (!fs.existsSync(romsDir)) throw new Error(`${root} holds no roms folder`);
  if (yes) fs.mkdirSync(inbox, { recursive: true });
  fs.rmSync(work, { recursive: true, force: true });

  // ---- what is in `new`, once it has stopped changing
  // By the server's own clock on each file, since a copy keeps its old date.
  const changing = name => {
    const at = path.join(inbox, name);
    return [at, ...filesIn(at)].some(f => Date.now() - Math.floor(fs.lstatSync(f).ctimeMs) < quiet);
  };
  const until = Date.now() + patience;
  while (visible(inbox).some(changing) && Date.now() < until) await new Promise(r => setTimeout(r, Math.min(quiet, 15e3)));

  const waiting = [];
  const wait = (name, why, system = null) => {
    if (waiting.some(w => w.name === name)) return;
    waiting.push({ name, system, why });
    log(`  waits  ${name}: ${why}`);
  };
  // A file and what it came in: `whole` is an archive or folder that goes with it.
  const files = [];
  const units = [];
  const inboxName = file => path.relative(inbox, file);
  for (const name of visible(inbox)) {
    const at = path.join(inbox, name);
    if (changing(name)) { wait(name, 'Still being copied'); continue; }
    const folder = fs.lstatSync(at).isDirectory() ? { kind: 'folder', at, name } : null;
    if (folder) units.push(folder);
    const inside = filesIn(at);
    if (inside.some(f => /\/meta\/meta\.xml$/i.test(f))) { wait(name, 'A Wii U folder: make it a WUA in Cemu first', 'wiiu'); continue; }
    if (!inside.length) { wait(name, 'An empty folder'); continue; }
    for (const file of inside) {
      if (!ARCHIVE.has(extOf(file))) { files.push({ at: file, name: inboxName(file), folder }); continue; }
      const archive = { kind: 'archive', at: file, name: inboxName(file), folder };
      const to = path.join(work, `in-${units.length}`);
      units.push(archive);
      try { extract(file, to); } catch (error) {
        log(`  ${archive.name}: ${error.message.split('\n')[0]}`);
        wait(archive.name, 'An archive that could not be opened');
        continue;
      }
      for (const f of filesIn(to)) files.push({ at: f, name: archive.name, folder, archive });
    }
  }

  // ---- each file's console
  const candidates = [];
  const add = f => {
    const { systems, whole } = consolesOf(f.at);
    if (whole) { wait(f.name, whole, systems[0]); f.bad = true; return; }
    if (!systems.length) return;
    // Two files of one name cannot both be looked at, or filed.
    if (candidates.some(c => path.basename(c.at) === path.basename(f.at))) { wait(f.name, 'Another file in new has this name', systems[0]); f.bad = true; return; }
    candidates.push(Object.assign(f, { systems }));
  };
  files.forEach(add);
  const holds = u => candidates.some(c => c[u.kind] === u);
  for (const u of units) if (!holds(u) && !waiting.some(w => w.name === u.name || w.name.startsWith(`${u.name}/`))) wait(u.name, 'No game the server knows in it');
  for (const f of files) if (!f.systems && !f.bad && !f.archive && !f.folder) wait(f.name, 'Not a game the server knows');

  // ---- each game against the lists, by the scan itself
  // `new` as the scan's drive: every candidate under `roms/<its console>/`,
  // with the server's own lists, and nothing else.
  const sums = new Map();
  const tracks = new Map();
  const scanAs = async placed => {
    const at = new Map(placed.map(({ file, system }) => [`roms/${system}/${path.basename(file.at)}`, file]));
    const stat = (name, file) => {
      const st = fs.statSync(file.at);
      return { name, dir: false, size: st.size, mtimeMs: st.mtimeMs, birthtimeMs: st.birthtimeMs };
    };
    const folderOf = rel => [...at].filter(([p]) => path.posix.dirname(p) === rel).map(([p, f]) => stat(path.posix.basename(p), f));
    const drive = {
      list: async rel => (rel === 'roms' ? [...new Set(placed.map(p => p.system))].map(name => ({ name, dir: true, size: 0, mtimeMs: 0, birthtimeMs: 0 })) : folderOf(rel)),
      read: async (rel, from, length) => new Uint8Array(readAt(at.get(rel).at, from, length)),
      text: async (rel, enc) => {
        const file = rel.startsWith('lists/') ? path.join(root, rel) : at.get(rel)?.at;
        return file && fs.existsSync(file) ? fs.readFileSync(file, enc) : null;
      },
      exists: async rel => at.has(rel),
      fingerprint: async rel => {
        const { at: file } = at.get(rel);
        if (!sums.has(file)) sums.set(file, await sumsOf(file));
        return sums.get(file);
      },
      inside: async rel => {
        const { at: file } = at.get(rel);
        if (!tracks.has(file)) tracks.set(file, await tracksOf(file, path.join(work, 'tracks')));
        return tracks.get(file);
      },
      unzstd: bytes => zlib.zstdDecompressSync(bytes),
    };
    const { scan } = await scanner.scan(drive, { emulators: {}, saveRules });
    return scan.games.map(g => ({ ...g, from: g.files.map(f => at.get(`roms/${f.name}`)), lists: scan.lists }));
  };
  // A Switch update or add-on belongs beside its game, not in a game's place.
  const extra = f => f.systems[0] === 'switch' && !['game', undefined].includes(scanner.switchName(path.basename(f.at)).kind);
  const extras = candidates.filter(extra);
  const games = await scanAs(candidates.filter(f => !extra(f)).map(file => ({ file, system: file.systems[0] })));
  // A disc the first console's list does not have is looked for on the other's.
  for (const game of games.filter(g => !g.match?.listed && g.from.every(f => f.systems.length > 1))) {
    const [other] = await scanAs(game.from.map(file => ({ file, system: file.systems[1] })));
    if (other?.match?.listed) games.splice(games.indexOf(game), 1, other);
  }

  // ---- what each game becomes, or why it waits
  const inLibrary = new Map();
  const has = (system, name) => {
    if (!inLibrary.has(system)) inLibrary.set(system, new Set(visible(path.join(romsDir, system)).map(titleOf)));
    return inLibrary.get(system).has(titleOf(name));
  };
  const jobs = [];
  const taken = new Set();
  for (const file of extras) {
    const name = path.basename(file.at);
    const there = fs.existsSync(path.join(romsDir, 'switch', 'updates_dlc', name));
    jobs.push({ system: 'switch', from: [file], why: there ? 'Already in the Library' : null, plan: [], moves: [{ file, out: `switch/updates_dlc/${name}` }] });
  }
  for (const game of games) {
    const { system, match, formats } = game;
    const headers = game.files.map(f => f.header ?? {});
    const byTitle = system === 'switch' || system === 'wiiu';
    const missing = headers.flatMap(h => h.missingTracks ?? []);
    const why = missing.length ? `Its disc is missing ${missing.join(', ')}`
      : formats.includes('bin') && !formats.includes('cue') ? 'Its CUE file is missing'
        : byTitle && headers.some(h => h.header || h.readError) ? 'Not a whole game: it could not be read'
          : headers.some(h => h.encrypted) ? 'Encrypted, so its emulator cannot start it'
            : byTitle ? null
              : !match ? `The server has no list of ${NAMES[system]} games`
                : !match.listed ? 'Not on the list: a bad, changed or unknown copy'
                  : match.missingDiscs.length ? `Missing ${match.missingDiscs.join(', ')}: put every disc in new together`
                    : null;
    const job = { system, from: game.from, why, plan: [], moves: [] };
    jobs.push(job);
    if (why) continue;
    const by = new Map(game.files.map((f, i) => [f.name, game.from[i]]));
    const { plan, skipped } = conversions(game, name => fs.readFileSync(by.get(name).at, 'latin1'));
    if (skipped.length) { job.why = 'Its disc is not on the list'; continue; }
    const named = new Map((match?.renames ?? []).map(r => [r.from, r.to]));
    const made = new Set(plan.flatMap(p => p.originals ?? []).map(f => f.name));
    job.plan = plan.map(p => ({ ...p, file: by.get(p.from), originals: (p.originals ?? []).map(f => by.get(f.name)) }));
    for (const f of game.files.filter(x => !made.has(x.name))) {
      const out = named.get(f.name) ?? f.name;
      // A game-only image that still looks for a real disc is made again without.
      let starts = true;
      if (system === 'xbox') try { starts = startsInXemu(by.get(f.name).at); } catch { job.why = 'Not a whole game: it could not be read'; break; }
      if (!starts) job.plan.push({ kind: 'xiso', system, from: f.name, out, file: by.get(f.name), originals: [by.get(f.name)], inner: [f.sha1] });
      else job.moves.push({ file: by.get(f.name), out });
    }
    const outs = [...job.plan, ...job.moves].map(x => x.out);
    job.why ??= outs.some(out => has(system, out)) ? 'Already in the Library'
      : new Set(outs).size < outs.length || outs.some(out => taken.has(out)) ? 'Another copy of this game is in new' : null;
    if (!job.why) for (const out of outs) taken.add(out);
  }
  // An archive is filed whole or not at all, so one game that waits keeps
  // the others it came with, and theirs.
  for (let more = true; more;) {
    more = false;
    for (const job of jobs.filter(j => !j.why)) {
      const held = job.from.find(f => f.archive && (jobs.some(j => j.why && j.from.some(x => x.archive === f.archive)) || files.some(x => x.bad && x.archive === f.archive)));
      if (held) { job.held = true; job.why = `Another game in ${path.basename(held.archive.name)} waits`; more = true; }
    }
  }
  // A reason of a game's own comes before one it shares.
  for (const job of jobs.filter(j => j.why).sort((a, b) => Boolean(a.held) - Boolean(b.held))) for (const f of job.from) wait(f.name, job.why, job.system);

  // ---- doing it
  const ready = jobs.filter(j => !j.why);
  const made = fs.existsSync(madePath) ? JSON.parse(fs.readFileSync(madePath, 'utf8')) : {};
  const keyAt = (rel, file) => { const st = fs.statSync(file); return scanner.fingerprintKey(`roms/${rel}`, st.size, st.mtimeMs); };
  // A file moved to `to-delete/<system>/`, its fingerprint kept under the
  // place the scan looks an original up by.
  const discard = async (system, file, rel) => {
    let to = `${system}/${rel}`;
    for (let n = 2; fs.existsSync(path.join(trashDir, to)); n++) to = `${system}/${rel.replace(/(\.[^./]+)?$/, ` (${n})$1`)}`;
    const { sha1 } = sums.get(file) ?? await sumsOf(file);
    fs.mkdirSync(path.dirname(path.join(trashDir, to)), { recursive: true });
    fs.renameSync(file, path.join(trashDir, to));
    made[keyAt(to, path.join(trashDir, to))] = { sha1 };
    return sha1;
  };
  let filed = 0;
  for (const job of ready) {
    for (const p of job.plan) log(`  ${p.kind.padEnd(6)} ${p.file?.name ?? ''}${p.file ? '\n         → ' : ''}${p.out}`);
    for (const m of job.moves) log(`  file   ${m.file.name}\n         → ${m.out}`);
    if (!yes) continue;
    try {
      const outs = [];
      fs.mkdirSync(path.join(work, 'out'), { recursive: true });
      for (const p of job.plan) {
        const at = path.join(work, 'out', path.basename(p.out));
        make(p, p.file?.at, at);
        outs.push({ at, out: p.out, kept: p.inner ? { inner: p.inner } : null });
      }
      for (const m of job.moves) outs.push({ at: m.file.at, out: m.out, kept: { ...sums.get(m.file.at), ...(tracks.get(m.file.at) ? { inner: tracks.get(m.file.at) } : {}) } });
      for (const o of outs) {
        const to = path.join(romsDir, o.out);
        if (fs.existsSync(to)) throw new Error(`${o.out} is already there`);
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.renameSync(o.at, to);
        if (o.kept) made[keyAt(o.out, to)] = o.kept;
      }
      job.key = keyAt(outs[0].out, path.join(romsDir, outs[0].out));
      for (const f of job.plan.flatMap(p => p.originals ?? []).filter(x => !x.archive)) await discard(job.system, f.at, path.basename(f.at));
      job.filed = true;
      filed++;
    } catch (error) {
      log(`  FAILED ${job.from[0].name}: ${error.message.split('\n')[0]}`);
      job.why = 'Could not be filed: the games app\'s Logs, in TrueNAS, say why';
      for (const f of job.from) wait(f.name, job.why, job.system);
    }
    writeJson(madePath, made);
  }
  // An archive or folder every game of which is filed follows them out, its
  // own files' fingerprints kept with the last game it held. Archives first,
  // since a folder may hold one.
  for (const u of yes ? [...units].sort((a, b) => a.kind.localeCompare(b.kind)) : []) {
    const its = jobs.filter(j => j.from.some(f => f[u.kind] === u));
    if (!its.length || its.some(j => !j.filed) || files.some(f => f.bad && f[u.kind] === u)) continue;
    if (waiting.some(w => w.name === u.name || w.name.startsWith(`${u.name}/`))) continue;
    const { system, key } = its.at(-1);
    const left = [];
    for (const f of filesIn(u.at)) left.push(await discard(system, f, u.kind === 'folder' ? inboxName(f) : path.basename(f)));
    if (left.length) made[key] = { ...made[key], inner: [...(made[key]?.inner ?? []), ...left] };
    // Nothing but empty folders and the files a computer hides in one is left.
    if (u.kind === 'folder') fs.rmSync(u.at, { recursive: true });
    writeJson(madePath, made);
  }
  fs.rmSync(work, { recursive: true, force: true });
  if (yes) {
    writeJson(path.join(cache, 'waiting.json'), waiting);
    if (filed) fs.writeFileSync(path.join(cache, 'rescan'), '');
  }
  return { filed, ready: ready.length, waiting };
}

// The fingerprint of each track a CHD holds, or of the image of a DVD.
async function tracksOf(file, to) {
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  try {
    try { execFileSync('chdman', ['extractcd', '-i', file, '-o', path.join(to, 'disc.cue'), '-sb'], { stdio: 'ignore' }); } catch {
      execFileSync('chdman', ['extractdvd', '-i', file, '-o', path.join(to, 'disc.bin')], { stdio: 'ignore' });
    }
    const inner = [];
    for (const f of visible(to).filter(n => n.endsWith('.bin'))) inner.push((await sumsOf(path.join(to, f))).sha1);
    return inner;
  } catch { return null; } finally { fs.rmSync(to, { recursive: true, force: true }); }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [root] = process.argv.slice(2);
  const yes = process.argv.includes('--yes');
  if (!root || !process.env.CACHE || !fs.existsSync(process.env.CACHE)) {
    console.error('usage: CACHE=<the scan\'s cache> file-new.mjs <games folder holding roms/> [--yes]');
    process.exit(1);
  }
  const say = line => console.log(`${new Date().toISOString()} ${line}`);
  try {
    const { filed, ready, waiting } = await fileNew({ root, cache: process.env.CACHE, yes });
    const games = n => `${n} ${n === 1 ? 'game' : 'games'}`;
    say(`${yes ? `${games(filed)} filed` : `${games(ready)} to file`}, ${waiting.length} waiting in new${yes ? '' : '. Nothing changed: run again with --yes to do it'}`);
  } catch (error) {
    say(`nothing filed: ${error.message}`);
    process.exit(1);
  }
}
