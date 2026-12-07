#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// pokemon.test.mjs -- runs the Pokémon page's engine, games/pokemon/engine/
// _framework, in Node, on empty saves the engine makes and Pokémon it makes
// for them, so no save or Pokémon of anyone's is read. It proves the calls
// the page makes: a Pokémon put in a box, moved to the party and back, the
// party's last kept, two swapped, one carried by its bytes to a later game
// as the bank carries it, one refused where the games have no way, a
// Pokémon edited, a bag changed, a save written and read back the same,
// and generation 7 signed and Brilliant Diamond hashed with the wrapper's
// own AES and MD5.

import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const FRAMEWORK = join(dirname(fileURLToPath(import.meta.url)), '..', 'pokemon', 'engine', '_framework');
const { dotnet } = await import(pathToFileURL(join(FRAMEWORK, 'dotnet.js')).href);
const runtime = await dotnet.create();
const E = (await runtime.getAssemblyExports(runtime.getConfig().mainAssemblyName)).RuxPokemon.Engine;

let failed = 0;
let cases = 0;
const check = (name, ok, got) => {
  cases++;
  if (ok) return;
  failed++;
  console.error(`  fail  ${name}${got === undefined ? '' : `: got ${JSON.stringify(got)}`}`);
};
const J = text => JSON.parse(text);
const PARTY = -1;
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// A game of each generation the page reads, the context PKHeX gives its
// Pokémon, and species each can give. An empty save is not a whole game's
// file: generation 3's has no trainer to read, so each game's context, and
// whether its boxes are lists, are said here, and Info is read of the save
// written at the end.
const GAMES = [['RD', 1, 1], ['C', 2, 2], ['FR', 3, 3], ['HG', 4, 4], ['B2', 5, 5], ['SN', 7, 7], ['BD', 8, 13]];
const SPECIES = [16, 19, 25, 10, 504, 506, 519];
const made = {};
for (const [game, gen, context] of GAMES) {
  const h = E.Blank(game);
  check(`${game}: an empty save is made`, h > 0, h);
  if (!h) continue;
  const info = { context, list: gen <= 2 };
  check(`${game}: with no party`, J(E.Party(h)).slots.length === 0);
  let species = 0;
  let bytes = new Uint8Array();
  for (const s of SPECIES) { bytes = E.Make(h, s); if (bytes.length) { species = s; break; } }
  check(`${game}: makes a Pokémon its game gives`, bytes.length > 0);
  if (!bytes.length) continue;
  const told = J(E.Describe(bytes, info.context));
  check(`${game}: which the games accept`, told.pokemon?.legal === true, told.pokemon?.why ?? told.error);
  made[game] = { h, info, species, bytes };

  // Put in a box, then a second; a list takes it at its end.
  let r = J(E.Put(h, 0, 4, bytes, info.context));
  check(`${game}: put in a box`, r.ok && r.slot === (info.list ? 0 : 4), r);
  const first = r.slot;
  r = J(E.Put(h, 0, first, bytes, info.context));
  check(`${game}: not on a taken slot`, info.list ? r.ok && r.slot === 1 : r.error === 'occupied', r);
  if (!info.list) r = J(E.Put(h, 0, 5, bytes, info.context));
  const second = r.slot;

  // To the party, its battle stats worked out; the party's last stays.
  r = J(E.Move(h, 0, first, PARTY, 3));
  check(`${game}: box to party, at its start`, r.ok && r.slot === 0 && J(E.Party(h)).slots.length === 1, r);
  const stored = { 1: 33, 2: 32, 3: 80, 4: 136, 5: 136, 7: 232, 8: 328 }[gen];
  check(`${game}: with its battle stats`, E.Read(h, PARTY, 0).slice(stored).some(x => x !== 0));
  check(`${game}: the party's last is not cleared`, J(E.Clear(h, PARTY, 0)).error === 'last');
  check(`${game}: nor moved out`, J(E.Move(h, PARTY, 0, 1, 0)).error === 'last');
  const back = info.list ? 0 : second;
  r = J(E.Move(h, 0, back, PARTY, 5));
  check(`${game}: a second to the party's end`, r.ok && r.slot === 1, r);
  r = J(E.Move(h, PARTY, 0, 2, 7));
  check(`${game}: party to box, the party closing up`, r.ok && J(E.Party(h)).slots.length === 1 && J(E.Box(h, 2)).slots[info.list ? 0 : 7]?.species === species, r);
  r = J(E.Swap(h, PARTY, 0, 2, info.list ? 0 : 7));
  check(`${game}: party and box swap`, r.ok, r);
  check(`${game}: an empty slot is not cleared`, J(E.Clear(h, 3, 0)).error === 'empty');
}

// THE BANK'S MOVE: a Pokémon's bytes and the context of its game, as the
// bank keeps them, put in a later game by the games' own route.
for (const [from, to] of [['RD', 'C'], ['C', 'RD'], ['FR', 'HG'], ['HG', 'B2'], ['B2', 'SN']]) {
  const a = made[from];
  const b = made[to];
  if (!a || !b) continue;
  const bytes = E.Read(a.h, 2, 0).length ? E.Read(a.h, 2, 0) : E.Read(a.h, PARTY, 0);
  const preview = J(E.Preview(b.h, bytes, a.info.context));
  check(`${from} to ${to}: Preview says it can go`, !preview.error && preview.pokemon?.species === a.species, preview);
  const r = J(E.Put(b.h, 5, 0, bytes, a.info.context));
  check(`${from} to ${to}: put`, r.ok && J(E.Box(b.h, 5)).slots[0]?.species === a.species, r);
}
// One the games have no way for changes nothing.
if (made.B2 && made.FR) {
  const r = J(E.Put(made.FR.h, 6, 0, made.B2.bytes, made.B2.info.context));
  check('B2 to FR: refused', Boolean(r.error), r);
  check('B2 to FR: nothing put', J(E.Box(made.FR.h, 6)).slots.every(x => !x));
}

// THE EDITOR: a Pokémon's level, nickname, moves, stats and, where its
// game has them, nature, ability, item and shininess, set and read back;
// an empty nickname gives back its species' name. THE BAG: money and an
// item each pocket can hold, set and read back.
for (const [game, { h, info, bytes }] of Object.entries(made)) {
  const put = J(E.Put(h, 9, 0, bytes, info.context));
  const at = put.slot;
  const lists = J(E.Lists(h));
  const was = J(E.Editable(h, 9, at));
  check(`${game}: offers the moves it learns`, was.learns?.length > 0 && was.learns.every(m => lists.moves.some(x => x.id === m)), was.error);
  const gen = J(E.Info(h)).generation;
  const want = { level: 42, nickname: 'Testy', moves: was.learns.slice(-2), stats: [{ index: 1, iv: was.stats[1].maxIv, ev: 60 }] };
  if (gen >= 2) Object.assign(want, { item: lists.items.at(-1).id, shiny: true });
  if (gen >= 3) Object.assign(want, { nature: (was.nature + 1) % 25, ability: was.abilities.at(-1).id });
  const r = J(E.Edit(h, 9, at, JSON.stringify(want)));
  check(`${game}: edited`, r.pokemon?.level === 42 && r.pokemon.nickname === 'Testy', r);
  const now = J(E.Editable(h, 9, at));
  check(`${game}: its moves`, same(now.moves.filter(Boolean), [...want.moves].sort((x, y) => x - y)) || same(now.moves.filter(Boolean), want.moves), now.moves);
  check(`${game}: its stats`, now.stats[1].iv === want.stats[0].iv && now.stats[1].ev === 60, now.stats[1]);
  if (gen >= 2) check(`${game}: its item and shininess`, now.item === want.item && now.shiny === true, now);
  if (gen >= 3) check(`${game}: its nature and ability`, now.nature === want.nature && now.ability === (now.abilities.length > 2 || was.abilities[0].name !== was.abilities.at(-1).name ? want.ability : now.ability), now);
  J(E.Edit(h, 9, at, JSON.stringify({ nickname: '' })));
  check(`${game}: a nickname cleared`, J(E.Editable(h, 9, at)).nickname === '');
  check(`${game}: a locked or empty slot is not edited`, J(E.Edit(h, 9, 29, '{"level":5}')).error === 'empty');

  const bag = J(E.Bag(h));
  const pocket = bag.pockets[0];
  const set = J(E.SetBag(h, JSON.stringify({ money: 4321, pockets: [{ type: pocket.type, items: [{ id: pocket.can[0].id, count: 1 }] }] })));
  const back = J(E.Bag(h));
  check(`${game}: the bag set`, set.ok && back.money === 4321 && back.pockets[0].items.length === 1 && back.pockets[0].items[0].count === 1, back.pockets?.[0]);
  const can = x => x.can.map(i => i.id);
  const wrong = bag.pockets.find(x => bag.pockets.some(y => y !== x && can(y).some(id => !can(x).includes(id))));
  if (wrong) {
    const id = bag.pockets.flatMap(can).find(i => !can(wrong).includes(i));
    check(`${game}: an item its pocket cannot hold is refused`, J(E.SetBag(h, JSON.stringify({ pockets: [{ type: wrong.type, items: [{ id, count: 1 }] }] }))).error === 'pocket');
  }
}

// A SAVE WRITTEN AND READ BACK. Of the empty saves generation 5's and
// Brilliant Diamond's are whole files the engine writes, Brilliant
// Diamond's checked by an MD5 of the whole.
for (const [game, gen] of [['B2', 5], ['BD', 8]]) {
  if (!made[game]) continue;
  const { h } = made[game];
  check(`${game}: a box renamed`, J(E.Name(h, 0, 'Keepers')).name === 'Keepers');
  const file = E.Write(h);
  const again = E.Open(file, 'test.sav');
  check(`${game}: written and opened again`, again > 0);
  if (!again) continue;
  const [x, y] = [J(E.Info(h)), J(E.Info(again))];
  check(`${game}: of generation ${gen}`, x.generation === gen && y.game === game, y);
  check(`${game}: checksums hold`, y.checksums === true);
  check(`${game}: same boxes and party`, x.boxes.join() === y.boxes.join() && x.party === y.party, y);
  let all = true;
  for (let box = PARTY; box < x.boxes.length; box++) {
    for (let slot = 0; slot < (box === PARTY ? 6 : x.slots); slot++) all &&= same(E.Read(h, box, slot), E.Read(again, box, slot));
  }
  check(`${game}: every slot the same bytes`, all);
  check(`${game}: the same bag`, E.Bag(h) === E.Bag(again));
  check(`${game}: written the same twice`, same(file, E.Write(again)));
}
// Generation 7's empty save is not a whole file, but writing it signs it
// with AES, which .NET in a browser lacks.
if (made.SN) {
  let got;
  try { got = E.Write(made.SN.h).length; } catch (e) { got = String(e.message ?? e); }
  check('SN: written and signed', got > 0, got);
}

console.log(`  ${cases - failed} of ${cases} passed`);
process.exit(failed ? 1 : 0);
