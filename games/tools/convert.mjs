// The disc conversions organize-roms.mjs and file-new.mjs share: which discs
// of a game its emulator wants in another form, and making each one.
//
// - A PlayStation or PlayStation 2 disc becomes a CHD, which chdman makes and
//   then checks.
// - An Xbox disc becomes a game-only image, since xemu never starts a full
//   one: the same files and folder tables with the unused sectors left out,
//   and the disc check in each program switched off, as extract-xiso does,
//   because a game that has it starts and then stops.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import scanner from '../scan.js';

// What a scanned game's discs become, each as `{ kind, system, from, out,
// originals, inner }`, and the playlist of a PlayStation game on more than
// one; `inner` is the fingerprints of what the new file is made from.
// `cueText(name)` gives a CUE's text. A disc that cannot be converted is in
// `skipped` with why. A game with nothing to convert gives no plan.
export function conversions(game, cueText) {
  const plan = [];
  const skipped = [];
  const discs = [];
  const { system, formats, files } = game;
  const playstation = system === 'psx' || system === 'ps2';
  if (playstation && formats.includes('cue')) {
    for (const cue of files.filter(f => f.ext === 'cue')) {
      // The data track, the first, names the disc; audio tracks are on no list.
      const bins = [...cueText(cue.name).matchAll(/^\s*FILE\s+"(.+?)"/gim)]
        .map(m => files.find(f => path.basename(f.name) === m[1])).filter(Boolean);
      const name = bins[0]?.match?.name;
      if (!name || bins.some(b => b.match && b.match.name !== name)) { skipped.push(`${cue.name}: its data track is not a listed disc`); continue; }
      discs.push(name);
      plan.push({ kind: 'chd', tool: 'createcd', system, from: cue.name, out: `${system}/${name}.chd`, originals: [cue, ...bins], inner: bins.map(b => b.sha1) });
    }
  } else if (system === 'ps2' && formats.includes('iso')) {
    for (const iso of files.filter(f => f.ext === 'iso')) {
      discs.push(iso.match.name);
      plan.push({ kind: 'chd', tool: 'createdvd', system, from: iso.name, out: `ps2/${iso.match.name}.chd`, originals: [iso], inner: [iso.sha1] });
    }
  } else if (system === 'xbox') {
    for (const iso of files.filter(f => f.header?.fullDisc)) {
      plan.push({ kind: 'xiso', system, from: iso.name, out: `xbox/${iso.match.name}.xiso.iso`, originals: [iso], inner: [iso.sha1] });
    }
  } else {
    discs.push(...(game.match?.names ?? []));
  }
  if (system === 'psx' && discs.length > 1 && !formats.includes('m3u')) {
    const name = discs[0].replace(/\s*\(Disc \d+\)/, '');
    plan.push({ kind: 'm3u', system, out: `psx/${name}.m3u`, discs: discs.sort().map(d => `${d}.chd`) });
  }
  return { plan, skipped };
}

// One of the plan's files made at `out` from the file at `from`, and checked;
// a file that fails is removed and the reason thrown.
export function make(item, from, out) {
  if (item.kind !== 'm3u' && fs.existsSync(out)) throw new Error(`${path.basename(out)} is already there`);
  try {
    if (item.kind === 'm3u') fs.writeFileSync(out, `${item.discs.join('\n')}\n`);
    else if (item.kind === 'xiso') makeXiso(from, out);
    else {
      chdman(item.tool, '-i', from, '-o', out);
      chdman('verify', '-i', out);
    }
  } catch (error) {
    fs.rmSync(out, { force: true });
    throw error;
  }
}

// chdman run with its progress kept quiet; what it says when it fails is thrown.
function chdman(...args) {
  try { execFileSync('chdman', args, { stdio: ['ignore', 'ignore', 'pipe'] }); } catch (error) {
    const said = String(error.stderr ?? '').split(/[\r\n]+/).filter(l => l.trim()).at(-1);
    throw new Error(`chdman ${args[0]}: ${said ?? error.message}`);
  }
}

// ---- the Xbox's disc -------------------------------------------------------

const SECTOR = 2048;
const HEAD = 32;
const MAGIC = 'MICROSOFT*XBOX*MEDIA';
// Where extract-xiso, whose images the collection's others are, starts the files.
const FIRST = 264;
const FOLDER = 16;
const CHUNK = 4 << 20;
// The call that asks the drive for a real disc and the jump taken when it is
// one: its last byte is the kind of jump, made one that is always taken.
const DISC_CHECK = Buffer.from('e8cafdffff85c07d', 'hex');
const ALWAYS = 0xeb;

const readAt = (fd, at, length) => {
  const b = Buffer.alloc(length);
  for (let n = 0; n < length;) {
    const got = fs.readSync(fd, b, n, length - n, at + n);
    if (!got) throw new Error('the disc is cut off');
    n += got;
  }
  return b;
};

// A disc's folders and files, from the part of it that starts at `part`: each
// entry's path, sector and size, and where the entry itself is written.
function treeOf(fd, part) {
  const head = readAt(fd, part + HEAD * SECTOR, SECTOR);
  if (head.toString('latin1', 0, 20) !== MAGIC || head.toString('latin1', 0x7ec) !== MAGIC) throw new Error('not an Xbox disc');
  const root = { path: '', sector: head.readUInt32LE(20), size: head.readUInt32LE(24), folder: true };
  const entries = [];
  const end = fs.fstatSync(fd).size - part;
  for (const folders = [root]; folders.length;) {
    const dir = folders.pop();
    if (!dir.size) continue;
    const d = readAt(fd, part + dir.sector * SECTOR, dir.size);
    const seen = new Set();
    for (const todo = [0]; todo.length;) {
      const at = todo.pop();
      if (seen.has(at)) continue;
      seen.add(at);
      if (at + 14 > d.length) throw new Error('a folder on the disc is damaged');
      if (d.readUInt16LE(at) === 0xffff) continue;
      for (const branch of [d.readUInt16LE(at), d.readUInt16LE(at + 2)]) if (branch) todo.push(branch * 4);
      const entry = {
        path: `${dir.path}/${d.toString('latin1', at + 14, at + 14 + d[at + 13])}`,
        sector: d.readUInt32LE(at + 4), size: d.readUInt32LE(at + 8), folder: Boolean(d[at + 12] & FOLDER), dir: dir.sector, at,
      };
      if (entry.size && entry.sector * SECTOR + entry.size > end) throw new Error('the disc is cut off');
      entries.push(entry);
      if (entry.folder) folders.push(entry);
    }
  }
  return { head, root, entries };
}

const partOf = fd => {
  for (const part of [0, scanner.XBOX_PART]) {
    const b = Buffer.alloc(20);
    if (fs.readSync(fd, b, 0, 20, part + HEAD * SECTOR) === 20 && b.toString('latin1') === MAGIC) return part;
  }
  throw new Error('not an Xbox disc');
};

// Every place in the image's programs where the disc check is on.
function discChecksIn(fd, part, entries) {
  const out = [];
  for (const e of entries) {
    if (e.folder || !e.size || !/\.xbe$/i.test(e.path)) continue;
    const at = part + e.sector * SECTOR;
    const b = readAt(fd, at, e.size);
    for (let i = b.indexOf(DISC_CHECK); i >= 0; i = b.indexOf(DISC_CHECK, i + 1)) out.push(at + i + DISC_CHECK.length - 1);
  }
  return out;
}

// Whether xemu would start the image as it is: game-only, no disc check on.
export function startsInXemu(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const part = partOf(fd);
    return part === 0 && !discChecksIn(fd, 0, treeOf(fd, 0).entries).length;
  } finally { fs.closeSync(fd); }
}

// The sectors `from` uses, copied in order to `out` with the unused ones left
// out, each run read back before any table is changed, then every table
// pointed at where its files now are.
export function makeXiso(from, out) {
  const src = fs.openSync(from, 'r');
  const dst = fs.openSync(out, 'wx+');
  try {
    const part = partOf(src);
    const { head, root, entries } = treeOf(src, part);
    const used = [root, ...entries].filter(e => e.size)
      .map(e => [e.sector, e.sector + Math.ceil(e.size / SECTOR)]).sort((a, b) => a[0] - b[0]);
    const runs = [];
    for (const [start, end] of used) {
      const last = runs.at(-1);
      if (last && start <= last.end) last.end = Math.max(last.end, end);
      else runs.push({ start, end });
    }
    let next = FIRST;
    for (const r of runs) { r.to = next; next += r.end - r.start; }
    const moved = sector => {
      const r = runs.find(x => sector >= x.start && sector < x.end);
      return r.to + sector - r.start;
    };
    const sum = (fd, at, length, each) => {
      const h = crypto.createHash('sha1');
      for (let n = 0; n < length; n += CHUNK) {
        const b = readAt(fd, at + n, Math.min(CHUNK, length - n));
        h.update(b);
        each?.(b, n);
      }
      return h.digest('hex');
    };
    for (const r of runs) {
      const length = (r.end - r.start) * SECTOR;
      const want = sum(src, part + r.start * SECTOR, length, (b, n) => fs.writeSync(dst, b, 0, b.length, r.to * SECTOR + n));
      if (sum(dst, r.to * SECTOR, length) !== want) throw new Error('the copy differs from the disc');
    }
    const word = Buffer.alloc(4);
    for (const e of entries) {
      word.writeUInt32LE(e.size ? moved(e.sector) : 0);
      fs.writeSync(dst, word, 0, 4, moved(e.dir) * SECTOR + e.at + 4);
    }
    head.writeUInt32LE(moved(root.sector), 20);
    fs.writeSync(dst, head, 0, SECTOR, HEAD * SECTOR);
    fs.ftruncateSync(dst, Math.ceil(next * SECTOR / 0x10000) * 0x10000);
    // Read anew: every file by its name and size, where its bytes were checked.
    const made = treeOf(dst, 0).entries;
    const same = made.length === entries.length && made.every((m, i) => m.path === entries[i].path && m.size === entries[i].size
      && m.folder === entries[i].folder && (!m.size || m.sector === moved(entries[i].sector)));
    if (!same) throw new Error('the copy\'s folders differ from the disc\'s');
    for (const at of discChecksIn(dst, 0, made)) fs.writeSync(dst, Buffer.from([ALWAYS]), 0, 1, at);
    fs.fsyncSync(dst);
  } finally { fs.closeSync(src); fs.closeSync(dst); }
}
