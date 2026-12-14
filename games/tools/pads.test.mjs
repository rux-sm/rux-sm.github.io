#!/usr/bin/env node
// pads.test.mjs -- runs pads.js's step before Play against a stand-in helper
// and Supabase: a layout this Mac has kept with the account where it keeps
// none, the account's layout written where this Mac's differs, nothing
// written where they match, the same controller by another ID, as by
// Bluetooth, bound to the ID it has now, and Mesen 2, which counts
// controllers by place, given the account's buttons in its player's place.

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const src = fs.readFileSync(fileURLToPath(new URL('../pads.js', import.meta.url)), 'utf8');
let fails = 0;
const check = (name, ok) => { if (!ok) fails++; console.log(ok ? '   ok   ' : '  FAIL  ', name); };
const enc = s => new TextEncoder().encode(s);
const dec = b => new TextDecoder().decode(b);

// An 8BitDo in Switch mode, as Nintendo's own Pro Controller, by cable and by Bluetooth.
const CABLE = '030000007e0500000920000000006800';
const RADIO = '050000007e0500000920000001000000';
const PAD = { vendor: '057e', product: '2009', name: 'Pro Controller', sdl2: CABLE, sdl3: CABLE, sdl2Index: 0, sdl3Index: 0 };

// mGBA's lines for a layout, by SDL 2's numbers for a Nintendo pad: 0 the
// button printed A, 1 B, 4 −, 6 +, 9 L, 10 R, 11 to 14 the D-pad.
const mgba = (device, a, b) => `[gba.input.SDLB]\nkeyA=${a}\nkeyB=${b}\nkeyL=9\nkeyR=10\nkeyStart=6\nkeySelect=4\nkeyUp=11\nkeyDown=12\nkeyLeft=13\nkeyRight=14\ndevice0=${device}\n`;
const EMU = { systems: { gba: { emulator: 'mGBA' }, nes: { emulator: 'Mesen 2' } } };

async function world({ files, layouts, report = [PAD], owner = true }) {
  const written = [];
  const disk = new Map(Object.entries(files));
  const rows = [{ id: '057e:2009', name: 'Pro', details: { player: 1, ...(layouts ? { layouts } : {}) } }];
  const helper = {
    controllers: async () => report,
    setting: async (emulator, rel) => { if (!disk.has(rel)) throw new Error('none'); return enc(disk.get(rel)); },
    putSetting: async (emulator, rel, bytes) => { written.push(rel); disk.set(rel, dec(bytes)); },
  };
  const data = {
    controllers: async () => rows.map(r => ({ ...r, details: JSON.parse(JSON.stringify(r.details)) })),
    setController: async (id, name, details) => { rows.find(r => r.id === id).details = details; },
    owner: async () => owner,
  };
  const window = { Emu: { data, emulators: async () => EMU } };
  new Function('window', 'console', src)(window, console);
  return { pads: window.Emu.pads, helper, written, disk, row: () => rows[0] };
}

const SWAPPED = { A: 'south', B: 'east', L: 'l', R: 'r', Start: 'plus', Select: 'minus' };
const OWN = { A: 'east', B: 'south', L: 'l', R: 'r', Start: 'plus', Select: 'minus' };
let w;

w = await world({ files: { 'config.ini': mgba(CABLE, 1, 0) } });
await w.pads.beforePlay('gba', w.helper, null);
const own = await w.pads.read('gba', w.helper, 'nintendo');
check('where the account keeps no layout, Games\' own is written over this Mac\'s, and nothing is kept', w.written.join() === 'config.ini'
  && !w.row().details.layouts && Object.entries(OWN).every(([k, c]) => own.players[0].map[c]?.split(' · ').includes(k)));

w = await world({ files: { 'config.ini': mgba(CABLE, 0, 1) }, owner: false });
await w.pads.beforePlay('gba', w.helper, null);
check('nothing is written where this Mac already has Games\' own layout', !w.written.length && !w.row().details.layouts);

w = await world({ files: { 'config.ini': mgba(CABLE, 0, 1) }, layouts: { gb: SWAPPED } });
await w.pads.beforePlay('gba', w.helper, null);
const after = await w.pads.read('gba', w.helper, 'nintendo');
check('the account\'s layout is written where this Mac\'s differs, and reads back the same', w.written.join() === 'config.ini'
  && Object.entries(SWAPPED).every(([k, c]) => after.players[0].map[c]?.split(' · ').includes(k)));

w = await world({ files: { 'config.ini': mgba(CABLE, 0, 1) }, layouts: { gb: OWN } });
await w.pads.beforePlay('gba', w.helper, null);
check('nothing is written where they match', !w.written.length);

w = await world({ files: { 'config.ini': mgba(CABLE, 0, 1) }, layouts: { gb: SWAPPED }, report: [{ ...PAD, sdl2: RADIO, sdl3: RADIO }] });
await w.pads.beforePlay('gba', w.helper, null);
check('the same controller by Bluetooth gets the account\'s layout, bound to the ID it has now', /device0=050000007e05/.test(w.disk.get('config.ini')) && /keyA=1\b/.test(w.disk.get('config.ini')));

w = await world({ files: { 'config.ini': mgba(CABLE, 0, 1) }, layouts: { gb: SWAPPED } });
w.helper.controllers = async () => { throw new Error('none of them is on this Mac'); };
await w.pads.beforePlay('gba', w.helper, null);
check('a Mac whose helper cannot read controllers plays with the buttons it has', !w.written.length);

// Mesen 2: player 1 the first controller, Apple's codes from 0x1000: 0 south, 1 east, 6 +, 7 −, 8 to 11 the D-pad.
const mesen = (a, b) => JSON.stringify({ Nes: { Port1: { Type: 'NesController', Mapping1: { A: 0x1000 + a, B: 0x1000 + b, Start: 0x1006, Select: 0x1007, Up: 0x1008, Down: 0x1009, Left: 0x100a, Right: 0x100b } } } }, null, 2);
w = await world({ files: { 'settings.json': mesen(1, 0) }, layouts: { nes: { A: 'south', B: 'east', Start: 'plus', Select: 'minus' } } });
await w.pads.beforePlay('nes', w.helper, null);
const port = JSON.parse(w.disk.get('settings.json')).Nes.Port1.Mapping1;
check('Mesen 2 takes the account\'s buttons in its player\'s place', port.A === 0x1000 && port.B === 0x1001);

// A controller's row: its own by serial where it has one, else its model's,
// else the row its model's row says it is the same controller as.
const key = w.pads.rowKey;
const ROWS = [{ id: '057e:2009', details: {} }, { id: '057e:2009@aa', details: {} }, { id: '045e:0b12', details: { sameAs: '045e:0b13' } }, { id: '045e:0b13', details: {} }];
check('a controller told apart by its serial has its own row', key({ vendor: '057e', product: '2009', serial: 'aa' }, ROWS) === '057e:2009@aa'
  && key({ vendor: '057e', product: '2009', found: { serial: 'aa' } }, ROWS) === '057e:2009@aa');
check('one with another serial has its model\'s row', key({ vendor: '057e', product: '2009', serial: 'bb' }, ROWS) === '057e:2009');
check('one controller over a cable plays as its Bluetooth row', key({ vendor: '045e', product: '0b12' }, ROWS) === '045e:0b13');

if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
