#!/usr/bin/env node
// file-new.test.mjs -- runs file-new.mjs against a games folder of invented
// games: what it files and under which name, what it converts, every reason a
// file waits, and that the scan then finds each game good and each original
// its own. The Xbox disc is invented too, in the shape of a real one. A case
// that needs chdman or 7-Zip is left out, and said so, where it is missing.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import scanner from '../scan.js';
import saveRules from '../saves-rules.js';
import { startsInXemu } from './convert.mjs';
import { fileNew } from './file-new.mjs';

let failed = 0;
let cases = 0;
const check = (name, ok, got) => {
  cases++;
  if (ok) return;
  failed++;
  console.error(`  fail  ${name}${got === undefined ? '' : `: got ${JSON.stringify(got)}`}`);
};
const has = p => !spawnSync(p, [], { stdio: 'ignore' }).error;
const seven = ['7zz', '7z'].find(has);
const chdman = has('chdman');
const sha = b => createHash('sha1').update(b).digest('hex');
const SECTOR = 2048;
const CHECK = Buffer.from('e8cafdffff85c07d', 'hex');

// An Xbox disc of three files, one in a folder, spread out as a real disc's
// are, with a disc check in its program and noise where nothing is.
function xboxDisc({ part = scanner.XBOX_PART, id = 0x494e0007, regions = 1, checks = true, text = 'level one' } = {}) {
  const xbe = Buffer.alloc(6000, 0x11);
  xbe.write('XBEH', 0, 'latin1');
  xbe.writeUInt32LE(0x10000, 0x104);
  xbe.writeUInt32LE(0x10200, 0x118);
  xbe.writeUInt32LE(id, 0x208);
  xbe.writeUInt32LE(regions, 0x2a0);
  if (checks) CHECK.copy(xbe, 5000);
  const entry = (left, right, sector, size, attributes, name) => {
    const b = Buffer.alloc(Math.ceil((14 + name.length) / 4) * 4, 0xff);
    b.writeUInt16LE(left, 0); b.writeUInt16LE(right, 2); b.writeUInt32LE(sector, 4); b.writeUInt32LE(size, 8);
    b[12] = attributes; b[13] = name.length; b.write(name, 14, 'latin1');
    return b;
  };
  const level = Buffer.from(text);
  const inner = entry(0, 0, 900, level.length, 32, 'level.bin');
  // default.xbe, whose right branch is the folder, whose right branch is an empty file.
  const a = entry(0, 7, 400, xbe.length, 32, 'default.xbe');
  const b = entry(0, 12, 300, inner.length, 16, 'maps');
  const c = entry(0, 0, 0, 0, 32, 'none.txt');
  const root = Buffer.alloc(80, 0xff);
  a.copy(root, 0); b.copy(root, 28); c.copy(root, 48);
  const disc = Buffer.alloc(1000 * SECTOR, 0x5a);
  const head = Buffer.alloc(SECTOR);
  head.write('MICROSOFT*XBOX*MEDIA', 0, 'latin1');
  head.write('MICROSOFT*XBOX*MEDIA', 0x7ec, 'latin1');
  head.writeUInt32LE(700, 20); head.writeUInt32LE(root.length, 24);
  head.copy(disc, 32 * SECTOR); root.copy(disc, 700 * SECTOR); inner.copy(disc, 300 * SECTOR);
  xbe.copy(disc, 400 * SECTOR); level.copy(disc, 900 * SECTOR);
  return { part, disc, xbe, level };
}
// Written with a gap in place of what a full disc holds before the game.
function writeDisc(file, { part, disc }) {
  const fd = fs.openSync(file, 'w');
  fs.writeSync(fd, disc, 0, disc.length, part);
  fs.closeSync(fd);
}
const shaOfFile = file => {
  const h = createHash('sha1');
  const fd = fs.openSync(file, 'r');
  const b = Buffer.alloc(8 << 20);
  for (let n; (n = fs.readSync(fd, b, 0, b.length, null));) h.update(b.subarray(0, n));
  fs.closeSync(fd);
  return h.digest('hex');
};
// A CD of one data track, 2352 bytes a sector.
const track = seed => Buffer.concat(Array.from({ length: 300 }, (_, i) => Buffer.concat([Buffer.from([0, ...Array(10).fill(255), 0]), Buffer.alloc(2340, (seed + i) % 251)])));

const list = games => `clrmamepro (\n\tversion "1"\n)\n\n${games.map(g => `game (\n\tname "${g.name}"\n\tregion "${g.region ?? 'USA'}"\n${g.serial ? `\tserial "${g.serial}"\n` : ''}\trom ( name "${g.file}" size 1 crc 00000000 md5 ${'0'.repeat(32)} sha1 ${g.sha1.toUpperCase()} )\n)\n`).join('')}`;

const top = fs.mkdtempSync(path.join(tmpdir(), 'file-new-'));
// A games folder with a list for each console the games are of.
function world(name) {
  const root = path.join(top, name);
  const cache = path.join(top, `${name}-cache`);
  for (const d of ['roms', 'lists', 'new']) fs.mkdirSync(path.join(root, d), { recursive: true });
  fs.mkdirSync(cache);
  const put = (rel, bytes) => { const at = path.join(root, rel); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, bytes); return at; };
  const lists = (system, games) => put(`lists/${scanner.LIST_FILES[system][0].split('/').pop()}.dat`, list(games));
  const run = (more = {}) => fileNew({ root, cache, yes: true, quiet: 0, patience: 0, log: () => {}, ...more });
  const there = rel => fs.existsSync(path.join(root, rel));
  const why = (r, n) => r.waiting.find(w => w.name === n)?.why;
  return { root, cache, put, lists, run, there, why };
}
const everything = dir => fs.readdirSync(dir, { recursive: true }).filter(n => fs.statSync(path.join(dir, n)).isFile()).sort();

// The scan the server runs each night, as scan-roms.mjs hands it the games.
async function nightly({ root, cache }) {
  const made = JSON.parse(fs.readFileSync(path.join(cache, 'made.json'), 'utf8'));
  const abs = rel => path.join(root, rel);
  const drive = {
    list: async rel => (fs.existsSync(abs(rel)) ? fs.readdirSync(abs(rel)).filter(n => !n.startsWith('.')).sort().map(name => { const st = fs.statSync(path.join(abs(rel), name)); return { name, dir: st.isDirectory(), size: st.size, mtimeMs: st.mtimeMs, birthtimeMs: st.birthtimeMs }; }) : []),
    read: async (rel, at, n) => { const fd = fs.openSync(abs(rel), 'r'); const b = Buffer.alloc(n); const got = fs.readSync(fd, b, 0, n, at); fs.closeSync(fd); return new Uint8Array(b.subarray(0, got)); },
    text: async (rel, enc) => (fs.existsSync(abs(rel)) ? fs.readFileSync(abs(rel), enc) : null),
    exists: async rel => fs.existsSync(abs(rel)),
    fingerprint: async rel => ({ sha1: shaOfFile(abs(rel)) }),
  };
  return (await scanner.scan(drive, { cache: made, emulators: {}, saveRules })).scan;
}

try {
  // ---- cartridges, names and the reasons a file waits
  {
    const w = world('cartridges');
    const [good, other, bad] = [Buffer.from('a good game'), Buffer.from('another good game'), Buffer.from('a changed copy')];
    w.lists('nes', [{ name: 'Good Game (USA)', file: 'Good Game (USA).nes', sha1: sha(good) }, { name: 'Other Game (USA)', file: 'Other Game (USA).nes', sha1: sha(other) }]);
    w.put('roms/nes/Other Game (USA).nes', other);
    w.put('new/good_game.nes', good);
    w.put('new/other.nes', other);
    w.put('new/changed.nes', bad);
    w.put('new/notes.txt', 'hello');
    w.put('new/Box/readme.txt', 'nothing here');
    w.put('new/lost.sfc', 'x');
    w.put('new/.DS_Store', 'x');
    fs.mkdirSync(path.join(w.root, 'new', 'Empty'));
    const before = everything(w.root);
    const dry = await w.run({ yes: false });
    check('a run without --yes changes nothing', JSON.stringify(everything(w.root)) === JSON.stringify(before) && !everything(w.cache).length, everything(w.cache));
    check('and says what it would file', dry.ready === 1 && dry.filed === 0, dry);
    const r = await w.run();
    check('a game takes its list name', w.there('roms/nes/Good Game (USA).nes') && !w.there('new/good_game.nes'));
    check('one the Library has waits', w.why(r, 'other.nes') === 'Already in the Library', r.waiting);
    check('one not on the list waits', /^Not on the list/.test(w.why(r, 'changed.nes')), r.waiting);
    check('a file that is no game waits', w.why(r, 'notes.txt') === 'Not a game the server knows', r.waiting);
    check('a folder with no game waits', w.why(r, 'Box') === 'No game the server knows in it', r.waiting);
    check('an empty folder waits', w.why(r, 'Empty') === 'An empty folder', r.waiting);
    check('a console with no list waits', w.why(r, 'lost.sfc') === 'The server has no list of SNES games', r.waiting);
    check('what waits is untouched', ['other.nes', 'changed.nes', 'notes.txt', 'Box/readme.txt', 'lost.sfc'].every(f => w.there(`new/${f}`)));
    check('the reasons are kept for the scan', JSON.parse(fs.readFileSync(path.join(w.cache, 'waiting.json'))).length === 6, r.waiting);
    check('the scan is asked to run again', fs.existsSync(path.join(w.cache, 'rescan')));
    check('the work folder is gone', !w.there('new/.work'));
    const scan = await nightly(w);
    check('the scan finds it on the list', scan.games.find(g => g.title === 'Good Game (USA)')?.match.listed === true);
    fs.rmSync(path.join(w.cache, 'rescan'));
    const again = await w.run();
    check('a run that files nothing asks for no scan', again.filed === 0 && !fs.existsSync(path.join(w.cache, 'rescan')));
    const busy = await w.run({ quiet: 60e3 });
    check('a file still changing waits', w.why(busy, 'changed.nes') === 'Still being copied', busy.waiting);
  }

  // ---- a folder, two of one game and a Switch update
  {
    const w = world('folders');
    const [one, two] = [Buffer.from('one'), Buffer.from('two')];
    w.lists('gb', [{ name: 'One (USA)', file: 'One (USA).gb', sha1: sha(one) }, { name: 'Two (USA)', file: 'Two (USA).gb', sha1: sha(two) }]);
    w.put('new/Pair/one.gb', one);
    w.put('new/Pair/manual.txt', 'read me');
    w.put('new/Pair/.DS_Store', 'x');
    w.put('new/two-a.gb', two);
    w.put('new/two-b.gb', two);
    const nsp = Buffer.concat([Buffer.from('PFS0'), Buffer.alloc(600)]);
    w.put('new/Thing [0100000000010000][v0].nsp', nsp);
    w.put('new/Thing [0100000000010800][v65536].nsp', nsp);
    w.put('new/Broken [0100000000020000][v0].nsp', 'an error page');
    const r = await w.run();
    check('a game in a folder is filed', w.there('roms/gb/One (USA).gb'));
    check('what is left of its folder goes to to-delete', !w.there('new/Pair') && w.there('to-delete/gb/Pair/manual.txt'), everything(w.root));
    check('one of two copies is filed and the other waits', w.there('roms/gb/Two (USA).gb') && r.waiting.filter(x => x.why === 'Another copy of this game is in new').length === 1, r.waiting);
    check('a Switch game keeps its name', w.there('roms/switch/Thing [0100000000010000][v0].nsp'));
    check('its update goes beside it', w.there('roms/switch/updates_dlc/Thing [0100000000010800][v65536].nsp'), everything(w.root));
    check('a download that is not a game waits', /^Not a whole game/.test(w.why(r, 'Broken [0100000000020000][v0].nsp')), r.waiting);
    const scan = await nightly(w);
    check('to-delete holds nothing unknown', scan.toDelete.files === 1 && !scan.toDelete.unknown.length, scan.toDelete);
  }

  // ---- the Xbox
  {
    const w = world('xbox');
    const full = xboxDisc();
    writeDisc(path.join(w.root, 'new', 'disc.iso'), full);
    const fullSha = shaOfFile(path.join(w.root, 'new', 'disc.iso'));
    const plain = xboxDisc({ part: 0, id: 0x494e0008, text: 'level two' });
    writeDisc(path.join(w.root, 'new', 'plain.iso'), plain);
    const cut = xboxDisc({ part: 0, id: 0x494e0008 });
    writeDisc(path.join(w.root, 'new', 'cut.iso'), { part: 0, disc: cut.disc.subarray(0, 880 * SECTOR) });
    writeDisc(path.join(w.root, 'new', 'badfull.iso'), xboxDisc({ text: 'level bad' }));
    w.lists('xbox', [
      { name: 'Seven (USA)', file: 'Seven (USA).iso', sha1: fullSha, serial: 'IN-007' },
      { name: 'Eight (Europe)', region: 'Europe', file: 'Eight (Europe).iso', sha1: '1'.repeat(40), serial: 'IN-008' },
      { name: 'Eight (USA)', file: 'Eight (USA).iso', sha1: '2'.repeat(40), serial: 'IN-008' },
    ]);
    const r = await w.run();
    const seven7 = path.join(w.root, 'roms/xbox/Seven (USA).xiso.iso');
    check('a full disc becomes a converted image', fs.existsSync(seven7) && startsInXemu(seven7), everything(w.root));
    const image = fs.readFileSync(seven7);
    check('smaller than the disc', image.length < 400 * SECTOR, image.length);
    const xbe = Buffer.from(full.xbe);
    xbe[5007] = 0xeb;
    check('with its program whole but for the disc check', image.includes(xbe) && !image.includes(CHECK));
    check('and its other file', image.includes(full.level));
    check('the disc goes to to-delete', w.there('to-delete/xbox/disc.iso') && shaOfFile(path.join(w.root, 'to-delete/xbox/disc.iso')) === fullSha);
    const eight = path.join(w.root, 'roms/xbox/Eight (USA).xiso.iso');
    check('a converted image is named by its ID and region', fs.existsSync(eight) && startsInXemu(eight), r.waiting);
    check('one cut off waits', /^Not a whole game/.test(w.why(r, 'cut.iso')), r.waiting);
    check('a full disc not on the list waits', /^Not on the list/.test(w.why(r, 'badfull.iso')), r.waiting);
    const scan = await nightly(w);
    const g = scan.games.find(x => x.title === 'Seven (USA)');
    check('the scan matches it by the disc it came from', g?.match.listed && g.match.by[0] === 'fingerprint inside' && !g.match.renames.length, g?.match);
    check('and knows the original as its own', g?.originals?.[0]?.name === 'xbox/disc.iso' && !scan.toDelete.unknown.length, scan.toDelete);
    fs.copyFileSync(path.join(w.root, 'to-delete/xbox/disc.iso'), path.join(w.root, 'roms/xbox/Straight In.iso'));
    const later = await nightly(w);
    check('a full disc put straight in is told as one', later.games.find(x => x.title === 'Straight In')?.files[0].header.fullDisc === true);
  }

  // ---- PlayStation discs
  if (chdman) {
    const w = world('playstation');
    const cue = n => `FILE "${n}" BINARY\n  TRACK 01 MODE2/2352\n    INDEX 01 00:00:00\n`;
    const [d1, d2, solo, p2] = [track(1), track(2), track(3), track(4)];
    const game = (name, b) => ({ name, file: `${name}.bin`, sha1: sha(b) });
    w.lists('psx', [game('Long One (USA) (Disc 1)', d1), game('Long One (USA) (Disc 2)', d2), game('Half (USA) (Disc 1)', solo), game('Half (USA) (Disc 2)', track(9))]);
    w.lists('ps2', [game('Second (USA)', p2)]);
    for (const [n, b] of [['l1', d1], ['l2', d2], ['h1', solo], ['second', p2]]) { w.put(`new/${n}.bin`, b); w.put(`new/${n}.cue`, cue(`${n}.bin`)); }
    w.put('new/alone.bin', track(5));
    w.put('new/gone.cue', cue('gone.bin'));
    const r = await w.run();
    check('each disc becomes a CHD', w.there('roms/psx/Long One (USA) (Disc 1).chd') && w.there('roms/psx/Long One (USA) (Disc 2).chd'), r.waiting);
    check('with a playlist', w.there('roms/psx/Long One (USA).m3u') && fs.readFileSync(path.join(w.root, 'roms/psx/Long One (USA).m3u'), 'utf8') === 'Long One (USA) (Disc 1).chd\nLong One (USA) (Disc 2).chd\n');
    check('a PlayStation 2 CD goes to its own console', w.there('roms/ps2/Second (USA).chd'), r.waiting);
    check('a set without every disc waits', /^Missing Half \(USA\) \(Disc 2\)/.test(w.why(r, 'h1.cue')) && w.there('new/h1.bin'), r.waiting);
    check('a BIN with no CUE waits', w.why(r, 'alone.bin') === 'Its CUE file is missing', r.waiting);
    check('a CUE with no BIN waits', w.why(r, 'gone.cue') === 'Its disc is missing gone.bin', r.waiting);
    const scan = await nightly(w);
    check('the scan finds the set whole', scan.games.find(g => g.title === 'Long One (USA)')?.match.listed === true, scan.games.map(g => g.title));
    check('and every original its own', scan.toDelete.files === 6 && !scan.toDelete.unknown.length, scan.toDelete);
  } else console.log('  note  chdman is not installed: the PlayStation cases were not run');

  // ---- archives
  if (seven) {
    const w = world('archives');
    const [one, two, three] = ['one', 'two', 'three'].map(t => Buffer.from(`${t} zipped`));
    w.lists('gba', [{ name: 'One (USA)', file: 'One (USA).gba', sha1: sha(one) }, { name: 'Two (USA)', file: 'Two (USA).gba', sha1: sha(two) }]);
    const zip = (name, files) => {
      const from = fs.mkdtempSync(path.join(top, 'zip-'));
      for (const [n, b] of Object.entries(files)) fs.writeFileSync(path.join(from, n), b);
      fs.mkdirSync(path.dirname(path.join(w.root, 'new', name)), { recursive: true });
      execFileSync(seven, ['a', path.join(w.root, 'new', name), '.'], { cwd: from, stdio: 'ignore' });
    };
    zip('good.zip', { 'one.gba': one, 'readme.txt': Buffer.from('hi') });
    zip('mixed.7z', { 'two.gba': two, 'three.gba': three });
    zip('shelf/inner.zip', { 'one-again.gba': one });
    w.put('new/broken.zip', 'not a zip');
    const r = await w.run();
    check('a zipped game is filed and its ZIP follows', w.there('roms/gba/One (USA).gba') && w.there('to-delete/gba/good.zip') && !w.there('new/good.zip'), everything(w.root));
    check('an archive with a game that waits stays whole', w.there('new/mixed.7z') && !w.there('roms/gba/Two (USA).gba') && /^Not on the list/.test(w.why(r, 'mixed.7z')), r.waiting);
    check('one that will not open waits', w.why(r, 'broken.zip') === 'An archive that could not be opened', r.waiting);
    check('a ZIP in a folder is named by both', /^Another copy/.test(w.why(r, 'shelf/inner.zip')), r.waiting);
    const scan = await nightly(w);
    check('the ZIP is known as its game\'s', scan.games[0].originals?.[0]?.name === 'gba/good.zip' && !scan.toDelete.unknown.length, scan.toDelete);
  } else console.log('  note  7-Zip is not installed: the archive cases were not run');
} finally { fs.rmSync(top, { recursive: true, force: true }); }

console.log(failed ? `  ${failed} of ${cases} failed` : `  ok    ${cases} cases`);
process.exit(failed ? 1 : 0);
