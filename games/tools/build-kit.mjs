#!/usr/bin/env node
// Puts each emulator's newest Mac installer in the home server's emulators
// folder, downloaded from its project's own releases, where the nightly scan
// takes it to Supabase in place of the older one and Rux Emu Helper sets up
// each Mac from it:
//
//   node games/tools/build-kit.mjs <the server's games folder, over its share>          what it would do
//   node games/tools/build-kit.mjs <the server's games folder, over its share> --yes    do it
//
// Each emulator's `feed` in emulators.json names its newest version, and its
// `mac` where that version's installer is: a `url` with `{version}` in it,
// else the GitHub release tagged with it, from `mac.github` or the feed's
// project, whose file the `asset` pattern matches. A rolling build's release
// is the feed's second `count` tag. An emulator with no `mac`, as Cemu, whose
// Apple silicon build is no release, is put in the folder by hand.
//
// Each installer is named `<emulator>-<version>-macOS` and its ending, the
// name scan-save.js reads its emulator and version from. One the folder
// already holds at that version is left alone; a new one arrives whole
// before it takes its name, and the emulator's older installer in the folder
// then goes.

import fs from 'node:fs';
import path from 'node:path';
import scanSave from '../scan-save.js';

const root = process.argv[2];
const yes = process.argv.includes('--yes');
if (!root || !fs.existsSync(path.join(root, 'roms'))) {
  console.error('usage: build-kit.mjs <the server\'s games folder holding roms/> [--yes]');
  process.exit(1);
}
const rules = JSON.parse(fs.readFileSync(new URL('../emulators.json', import.meta.url), 'utf8'));
const folder = path.join(root, 'emulators');
fs.mkdirSync(folder, { recursive: true });
const held = () => fs.readdirSync(folder).filter((n) => !n.startsWith('.') && !n.endsWith('.part'));
// The ending a helper opens an installer by: a disk image, a zip or a tarball.
const endingOf = (name) => name.match(/(\.app)?\.tar\.(gz|xz)$|\.(dmg|zip|tgz)$/i)?.[0] ?? null;

// Where the newest version's installer is, or why there is none: a url
// takes the version as the installer names it, a release its tag as is.
const addressOf = async (feed, mac, newest) => {
  if (mac.url) return { url: mac.url.replaceAll('{version}', scanSave.plainVersion(newest)) };
  const project = mac.github ?? feed.github;
  const tag = feed.count?.[1] ?? newest;
  const release = await scanSave.askJson(`https://api.github.com/repos/${project}/releases/tags/${tag}`);
  if (!release) return { why: `no release ${tag} on GitHub` };
  const asset = release.assets?.find((a) => new RegExp(mac.asset).test(a.name));
  return asset ? { url: asset.browser_download_url } : { why: `release ${tag} has no file like ${mac.asset}` };
};

const plan = [];
const told = [];
for (const [name, rule] of Object.entries(rules.macSaves)) {
  if (!rule.mac || !rule.feed) { told.push(`${name}: no download, so its installer is put in by hand`); continue; }
  const newest = await scanSave.newestOf(rule.feed);
  if (!newest) { told.push(`${name}: its project did not say its newest version`); continue; }
  const version = scanSave.plainVersion(newest);
  const mine = held().filter((n) => scanSave.installs(n, name));
  if (mine.some((n) => scanSave.keptVersion(n) === version)) { told.push(`${name} ${version}: already here`); continue; }
  const at = await addressOf(rule.feed, rule.mac, newest);
  const ending = at.url && endingOf(new URL(at.url).pathname);
  if (!at.url || !ending) { told.push(`${name} ${version}: ${at.why ?? `no installer ending in ${at.url}`}`); continue; }
  plan.push({ name, version, url: at.url, file: `${name.replace(/\s+/g, '')}-${version}-macOS${ending}`, old: mine });
}

for (const t of told) console.log(`  ${t}`);
for (const p of plan) {
  console.log(`  get    ${p.file}\n         from ${p.url}`);
  for (const o of p.old) console.log(`  remove ${o}`);
}
if (!plan.length) { console.log('Every installer is the newest.'); process.exit(0); }
if (!yes) { console.log('\nNothing changed. Run again with --yes to do it.'); process.exit(0); }

let done = 0;
for (const p of plan) {
  const out = path.join(folder, p.file);
  const part = `${out}.part`;
  try {
    const res = await fetch(p.url, { headers: { 'user-agent': 'rux-emu-kit' }, signal: AbortSignal.timeout(30 * 60000) });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    fs.writeFileSync(part, Buffer.from(await res.arrayBuffer()));
    fs.renameSync(part, out);
  } catch (e) {
    fs.rmSync(part, { force: true });
    console.log(`  FAILED ${p.file}: ${e.message}`);
    continue;
  }
  for (const o of p.old) fs.rmSync(path.join(folder, o));
  console.log(`  got    ${p.file} (${(fs.statSync(out).size / 1e6).toFixed(0)} MB)`);
  done += 1;
}
console.log(`${done} of ${plan.length} installers are in ${folder}; the nightly scan puts them in Supabase.`);
