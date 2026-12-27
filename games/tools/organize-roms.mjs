#!/usr/bin/env node
// Puts the collection on the home server in order, from the nightly scan
// kept in CACHE, run on the server with its games folder writable:
//
//   CACHE=<the scan's cache> node games/tools/organize-roms.mjs <games folder>          what it would do
//   CACHE=<the scan's cache> node games/tools/organize-roms.mjs <games folder> --yes    do it
//
// - A PlayStation game on BIN and CUE becomes one CHD per disc, and a
//   PlayStation 2 ISO a CHD, each named by the list; a game on more than one
//   disc gets an .m3u playlist beside its discs. An Xbox full disc becomes a
//   game-only image. convert.mjs makes and checks each.
// - Every other file the list names differently is renamed to the list's name,
//   and so is a save under `<games>/saves/<system>/` named after it,
//   since an emulator that finds a save by the game's file name would lose it.
//   Each rename is kept in CACHE's `renames.json`, so the nightly scan moves
//   the game's notes with it.
// - Only a game whose every file is on the list is touched, so a bad copy is
//   never sealed into a new format or given a name it is not.
// - Nothing is deleted: a converted original moves to `<games>/to-delete/`,
//   for rux to empty once the new file plays.
// - The fingerprints of what a new file was made from are written to CACHE's
//   fingerprints.json, so the next scan matches it by them.
//
// The next nightly scan describes the collection as it now is.

import fs from 'node:fs';
import path from 'node:path';
import scanner from '../scan.js';
import { conversions, make } from './convert.mjs';

const root = process.argv[2];
const yes = process.argv.includes('--yes');
const romsDir = path.join(root ?? '', 'roms');
const cacheDir = process.env.CACHE ?? '';
if (!root || !fs.existsSync(romsDir) || !fs.existsSync(path.join(cacheDir, 'scan.json'))) {
  console.error('usage: CACHE=<the scan\'s cache, holding scan.json> organize-roms.mjs <games folder holding roms/> [--yes]');
  process.exit(1);
}
const scan = JSON.parse(fs.readFileSync(path.join(cacheDir, 'scan.json'), 'utf8'));
if (!scan.fingerprints || !Object.keys(scan.lists ?? {}).length) {
  console.error('The last scan has no fingerprints or no list matches; let the nightly scan run with the lists first');
  process.exit(1);
}
const cachePath = path.join(cacheDir, 'fingerprints.json');
const cache = scanner.bySecond(JSON.parse(fs.readFileSync(cachePath, 'utf8')));
const trash = path.join(root, 'to-delete');

const abs = rel => path.join(romsDir, rel);
const EMULATORS = JSON.parse(fs.readFileSync(new URL('../emulators.json', import.meta.url), 'utf8')).systems;
const renamesPath = path.join(cacheDir, 'renames.json');
const renames = fs.existsSync(renamesPath) ? JSON.parse(fs.readFileSync(renamesPath, 'utf8')) : [];
// A game's title, as the scan gives it: its file name less its track and disc.
const titleOf = rel => path.basename(rel).replace(/\.[^.]+$/, '').replace(/\s*\((Track|Disc) \d+\)/g, '').trim();
const stemOf = rel => path.basename(rel).replace(/\.[^.]+$/, '');
const walk = dir => (fs.existsSync(dir) ? fs.readdirSync(dir).filter(n => !n.startsWith('.')).flatMap(n => {
  const p = path.join(dir, n);
  return fs.statSync(p).isDirectory() ? walk(p) : [p];
}) : []);
// The saves of a game renamed from `from` to `to`, on a system whose
// emulator names a save after the game's file: each file named `from` plus
// its extensions becomes `to` plus the same.
const savesOf = (system, from) => (EMULATORS[system]?.saves === 'name' ? walk(path.join(root, 'saves', system)) : [])
  .filter(f => path.basename(f).startsWith(`${from}.`));
const gb = n => `${(n / 1e9).toFixed(1)} GB`;
const plan = [];
const skipped = [];

for (const game of scan.games) {
  const m = game.match;
  const { plan: made, skipped: not } = m?.listed ? conversions(game, name => fs.readFileSync(abs(name), 'latin1')) : { plan: [], skipped: [] };
  const wants = (game.system === 'psx' && game.formats.includes('cue')) || (game.system === 'ps2' && game.formats.some(f => f === 'iso' || f === 'cue'))
    || game.files.some(f => f.header?.fullDisc) || m?.renames?.length > 0;
  if (wants && !m?.listed) { skipped.push(`${game.system}/${game.title}: not every file is on the list`); continue; }
  skipped.push(...not);
  plan.push(...made);
  // A disc converted takes its list name as it is made.
  if (not.length || made.some(p => p.kind !== 'm3u')) continue;
  for (const r of m?.renames ?? []) {
    plan.push({ kind: 'rename', from: r.from, out: r.to });
    const [from, to] = [stemOf(r.from), stemOf(r.to)];
    for (const f of savesOf(game.system, from)) {
      plan.push({ kind: 'save', path: f, out: path.join(path.dirname(f), to + path.basename(f).slice(from.length)) });
    }
  }
}

const isDisc = p => p.kind === 'chd' || p.kind === 'xiso';
const totalIn = plan.filter(isDisc).flatMap(p => p.originals).reduce((a, f) => a + f.size, 0);
console.log(`The scan of ${fs.statSync(path.join(cacheDir, 'scan.json')).mtime.toISOString().slice(0, 16)}: ${plan.filter(isDisc).length} discs to convert (${gb(totalIn)}), `
  + `${plan.filter(p => p.kind === 'rename').length} files to rename, ${plan.filter(p => p.kind === 'save').length} saves to rename, `
  + `${plan.filter(p => p.kind === 'm3u').length} playlists`);
for (const p of plan) {
  const from = p.from ?? (p.path && path.relative(root, p.path));
  const out = p.kind === 'save' ? path.relative(root, p.out) : p.out;
  console.log(`  ${p.kind.padEnd(6)} ${from ?? ''}${from ? '\n         → ' : ''}${out}`);
}
for (const s of skipped) console.log(`  skip   ${s}`);
if (!yes) { console.log('\nNothing changed. Run again with --yes to do it.'); process.exit(0); }

const saveCache = () => fs.writeFileSync(cachePath, JSON.stringify(cache));
const moveToTrash = rel => {
  const to = path.join(trash, rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.renameSync(abs(rel), to);
};
let done = 0;
for (const p of plan) {
  const out = p.kind === 'save' ? p.out : abs(p.out);
  if (fs.existsSync(out) && p.kind !== 'm3u') { console.log(`  exists, left: ${p.out}`); continue; }
  if (p.kind === 'save') {
    fs.renameSync(p.path, out);
  } else if (p.kind === 'rename') {
    fs.renameSync(abs(p.from), out);
    const system = p.from.split('/')[0];
    const [from, to] = [titleOf(p.from), titleOf(p.out)];
    if (from !== to && !renames.some(r => r.system === system && r.from === from && r.to === to)) {
      renames.push({ at: new Date().toISOString(), system, from, to });
      fs.writeFileSync(renamesPath, JSON.stringify(renames, null, 1));
    }
  } else if (p.kind === 'm3u') {
    make(p, null, out);
  } else {
    const t = Date.now();
    try {
      make(p, abs(p.from), out);
    } catch (e) {
      console.log(`  FAILED ${p.from}: ${e.message}`);
      continue;
    }
    const st = fs.statSync(out);
    cache[scanner.fingerprintKey(path.relative(root, out), st.size, st.mtimeMs)] = { inner: p.inner };
    for (const f of p.originals) moveToTrash(f.name);
    saveCache();
    console.log(`  made   ${p.out} (${gb(st.size)} from ${gb(p.originals.reduce((a, f) => a + f.size, 0))}, ${Math.round((Date.now() - t) / 1000)}s)`);
  }
  done++;
}
saveCache();
console.log(`${done} of ${plan.length} done. Originals are in ${trash}. The next nightly scan picks them up.`);
