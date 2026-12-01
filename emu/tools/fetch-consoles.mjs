#!/usr/bin/env node
// fetch-consoles.mjs -- each console's pictures from ScreenScraper's console
// list, written into emu/brand/ where the pages read them:
//
//   brand/screenscraper/controller/<system>.png   its controller
//   brand/screenscraper/console/<system>.png      the console itself
//   brand/screenscraper/background/<system>.jpg   its wash of colour, behind
//                                                 the Library's console tile
//   brand/buttons/<system>/<button>.png           each of its buttons, by name:
//                                                 a, start, up, stick-up, c-up ...
//
// The photos have their own folder because Sprites writes rux's drawings
// into brand/controllers/ and the folders beside it.
//
// Each is the USA picture where there are several, else World's, Europe's,
// then Japan's. A file is written only where its bytes change, and the tool
// says what it wrote in one line. A wash comes as a PNG 1920px wide, soft
// colour with no edge in it, so sips, the Mac's own, writes it as a JPEG half
// as wide, a twentieth of the bytes. It runs on this Mac, by hand, with Node
// and sips alone; the logins are read from the environment or from
// ~/.config/rux-emu/screenscraper.env, never from this repository.
//
//   node emu/tools/fetch-consoles.mjs

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import scanSave from '../scan-save.js';

const brand = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'brand');
const envFile = path.join(os.homedir(), '.config', 'rux-emu', 'screenscraper.env');
const fromFile = fs.existsSync(envFile) ? Object.fromEntries(fs.readFileSync(envFile, 'utf8').split('\n')
  .filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])) : {};
const given = key => process.env[key] || fromFile[key];
if (!given('SS_DEVID')) {
  console.error(`no ScreenScraper login: set SS_DEVID, SS_DEVPASSWORD, SS_USER and SS_PASSWORD, or write them in ${envFile}`);
  process.exit(1);
}

// A button's file name from ScreenScraper's code, which each console spells
// its own way: BTN-A and BTN_A are a, the shoulders l, r, l2 and r2, DPAD_UP
// and UP up, JOY1_UP stick-up and STICK stick. The second stick is the N64's
// C buttons, the GameCube's C stick, else the right stick. The Game Boy
// Advance's BTN-LEFT and BTN-RIGHT are its shoulders, not its D-pad.
const SAID = { LEFTBUTTON: 'l', RIGHTBUTTON: 'r', LEFTTRIGGER: 'l2', RIGHTTRIGGER: 'r2', MOINS: 'minus' };
function buttonName(code, system) {
  const c = code.trim().toUpperCase().replaceAll('-', '_');
  const second = { n64: 'c', gc: 'c-stick' }[system] ?? 'right-stick';
  let m;
  if ((m = c.match(/^(BTN_|DPAD_)?(UP|DOWN|LEFT|RIGHT)$/))) {
    return system === 'gba' && m[1] === 'BTN_' ? m[2][0].toLowerCase() : m[2].toLowerCase();
  }
  if ((m = c.match(/^JOY_?([12])(?:_(\w+))?$/))) return [m[1] === '1' ? 'stick' : second, m[2]?.toLowerCase()].filter(Boolean).join('-');
  if ((m = c.match(/^STICK(?:_(LEFT|RIGHT))?$/))) return m[1] === 'RIGHT' ? second : 'stick';
  const name = c.replace(/^BTN_/, '');
  return SAID[name] ?? name.toLowerCase().replaceAll('_', '-');
}
const REGIONS = ['us', 'wor', 'eu', 'jp'];
const rank = m => (REGIONS.indexOf(m.region) + 1 || REGIONS.length + 1);
const first = (medias, type) => medias.filter(m => m.type === type && m.url).sort((a, b) => rank(a) - rank(b))[0];

const q = new URLSearchParams({
  devid: given('SS_DEVID'), devpassword: given('SS_DEVPASSWORD'), softname: 'emu', output: 'json',
  ssid: given('SS_USER') ?? '', sspassword: given('SS_PASSWORD') ?? '',
});
const res = await fetch(`${scanSave.SS_AT}/systemesListe.php?${q}`);
if (!res.ok) throw new Error(`ScreenScraper answered ${res.status}.`);
const listed = (await res.json()).response.systemes;

let written = 0;
let same = 0;
const missing = [];
const asJpeg = (bytes) => {
  const png = path.join(os.tmpdir(), `emu-wash-${process.pid}.png`);
  const jpg = png.replace(/png$/, 'jpg');
  fs.writeFileSync(png, bytes);
  try {
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', '960', png, '--out', jpg], { stdio: 'ignore' });
    return fs.readFileSync(jpg);
  } finally { fs.rmSync(png, { force: true }); fs.rmSync(jpg, { force: true }); }
};
const put = async (media, file) => {
  const got = await fetch(media.url);
  if (!got.ok) throw new Error(`ScreenScraper answered ${got.status} for ${path.relative(brand, file)}.`);
  const fetched = Buffer.from(await got.arrayBuffer());
  if (scanSave.endingOf(fetched) !== 'png') { missing.push(path.relative(brand, file)); return; }
  const bytes = file.endsWith('.jpg') ? asJpeg(fetched) : fetched;
  if (fs.existsSync(file) && fs.readFileSync(file).equals(bytes)) { same += 1; return; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, bytes);
  written += 1;
};
for (const [system, id] of Object.entries(scanSave.SS_SYSTEMS)) {
  const medias = listed.find(s => Number(s.id) === id)?.medias ?? [];
  for (const [type, folder, ending] of [['controller', 'screenscraper/controller', 'png'], ['photo', 'screenscraper/console', 'png'], ['background', 'screenscraper/background', 'jpg']]) {
    const media = first(medias, type);
    if (media) await put(media, path.join(brand, folder, `${system}.${ending}`));
    else missing.push(`${folder}/${system}.${ending}`);
  }
  for (const media of medias.filter(m => m.type === 'controls' && m.url)) {
    const code = new URL(media.url).searchParams.get('media')?.match(/^controls\((.+)\)$/)?.[1];
    if (code) await put(media, path.join(brand, 'buttons', system, `${buttonName(code, system)}.png`));
  }
}
console.log(`${written} console pictures written, ${same} unchanged` + (missing.length ? `; ScreenScraper has none for ${missing.join(', ')}` : ''));
