#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// pokemon.test.mjs -- runs the Pokémon page's engine, games/pokemon/engine/
// _framework, in Node, on empty saves the engine makes and Pokémon it makes
// for them, so no save or Pokémon of anyone's is read. It proves the calls
// the page makes: a Pokémon put in a box, moved to the party and back, the
// party's last kept, two swapped, one carried by its bytes to a later game
// as the bank carries it, one refused where the games have no way, a
// Pokémon edited, a bag changed, an event gift received, a Pokémon made
// from a Showdown set and carried as a file, the trainer and the Pokédex
// changed, where a game gives a species, a living dex's slots and the slot
// a Pokémon takes, a trainer card, a game's daycares and a Pokémon moved
// in and out of one keeping its key, a trade between two saves as the games trade, a move
// it cannot learn named in
// its reasons, whether a game's
// boxes take names, a save written and read back the same,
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
const DAYCARE = -2;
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
  if (gen !== 3) check(`${game}: ${gen === 1 ? 'no box names' : 'box names'}`, J(E.Info(h)).named === (gen !== 1));
  let species = 0;
  let bytes = new Uint8Array();
  for (const s of SPECIES) { bytes = E.Make(h, s); if (bytes.length) { species = s; break; } }
  check(`${game}: makes a Pokémon its game gives`, bytes.length > 0);
  if (!bytes.length) continue;
  const told = J(E.Describe(bytes, info.context));
  check(`${game}: which the games accept`, told.pokemon?.legal === true, told.pokemon?.why ?? told.error);
  made[game] = { h, info, species, bytes };
  // An empty save's daycare: one slot in generation 1, two from 2.
  const care = J(E.Daycare(h)).daycares;
  check(`${game}: an empty daycare of ${gen === 1 ? 1 : 2}`, care.length === 1 && care[0].slots.length === (gen === 1 ? 1 : 2) && care[0].slots.every(x => x === null), care);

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

  // Into the daycare and out again, as its bytes are; the party's last
  // stays, and there is no slot past the daycare's own.
  const inBox = info.list ? 0 : 7;
  check(`${game}: the party's last stays out of the daycare`, J(E.Move(h, PARTY, 0, DAYCARE, 0)).error === 'last');
  check(`${game}: no daycare slot past its own`, J(E.Move(h, 2, inBox, DAYCARE, 2)).error === 'full');
  const kept = E.Read(h, 2, inBox);
  r = J(E.Move(h, 2, inBox, DAYCARE, 0));
  const held = J(E.Daycare(h)).daycares[0].slots[0];
  check(`${game}: box to daycare`, r.ok && held?.pokemon?.species === species && same(E.Read(h, DAYCARE, 0), kept) && !E.Read(h, 2, inBox).length, r);
  check(`${game}: not on a taken daycare slot`, J(E.Move(h, PARTY, 0, DAYCARE, 0)).error === 'occupied' || J(E.Move(h, PARTY, 0, DAYCARE, 0)).error === 'last');
  r = J(E.Move(h, DAYCARE, 0, PARTY, 5));
  check(`${game}: daycare to party, with its battle stats`, r.ok && J(E.Party(h)).slots.length === 2 && E.Read(h, PARTY, 1).slice(stored).some(x => x !== 0) && J(E.Daycare(h)).daycares[0].slots[0] === null, r);
  const known = E.Key(h, PARTY, 1);
  check(`${game}: its key is its bytes' key`, known && known === E.KeyOfBytes(E.Read(h, PARTY, 1), info.context));
  r = J(E.Move(h, PARTY, 1, DAYCARE, 0));
  check(`${game}: its key the same in the daycare as in the party`, E.Key(h, DAYCARE, 0) === known);
  check(`${game}: party to daycare`, r.ok && J(E.Party(h)).slots.length === 1 && J(E.Daycare(h)).daycares[0].slots[0]?.pokemon?.species === species, r);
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
  const never = lists.moves.find(m => m.id && !was.learns.includes(m.id));
  const wrongMove = J(E.Edit(h, 9, at, JSON.stringify({ moves: [never.id] }))).pokemon;
  check(`${game}: a move it cannot learn is named`, wrongMove?.legal === false && wrongMove.why.includes(never.name) && !/Invalid/.test(wrongMove.why), wrongMove?.why);
  J(E.Edit(h, 9, at, JSON.stringify({ moves: want.moves })));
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

// EVENT GIFTS, where PKHeX knows the game's, each received as the save's
// trainer would. SHOWDOWN TEXT: a set made into a Pokémon of the game and
// back. FILES: a Pokémon as PKHeX keeps one, read back. THE TRAINER and
// THE POKÉDEX set and read back, a species seen, caught, then forgotten.
const SET = 'Pikachu @ Light Ball\nLevel: 30\n- Thunder Shock\n- Growl';
for (const [game, { h, info, bytes }] of Object.entries(made)) {
  const gen = J(E.Info(h)).generation;
  const gifts = J(E.Gifts(h)).gifts;
  if (gen >= 4) {
    check(`${game}: lists its event gifts`, gifts.length > 0 && gifts.every((g, i) => g.index === i && g.species > 0), gifts.length);
    const gift = E.Gift(h, gifts.findIndex(g => !g.egg));
    const r = J(E.Put(h, 10, 0, gift, info.context));
    check(`${game}: a gift received`, r.ok && r.pokemon.species === gifts.find(g => !g.egg).species, r);
  }
  check(`${game}: no gift past its list`, E.Gift(h, gifts.length).length === 0);

  const set = E.FromShowdown(h, SET);
  const r = J(E.Put(h, 10, 2, set, info.context));
  check(`${game}: a Showdown set made`, r.ok && r.pokemon.species === 25 && r.pokemon.level === 30, r);
  check(`${game}: and given back as one`, E.ToShowdown(set, info.context).startsWith('Pikachu'), E.ToShowdown(set, info.context));
  check(`${game}: text that is no set makes none`, E.FromShowdown(h, 'hello').length === 0);

  const file = J(E.ToFile(bytes, info.context));
  const read = J(E.FromFile(Uint8Array.from(Buffer.from(file.data, 'base64')), file.name));
  check(`${game}: carried as a file`, read.context === info.context && J(E.Describe(Uint8Array.from(Buffer.from(read.data, 'base64')), read.context)).pokemon?.species === J(E.Describe(bytes, info.context)).pokemon.species, read);
  check(`${game}: a file of nothing is refused`, J(E.FromFile(new Uint8Array(10), 'x.pk3')).error === 'unreadable');

  const trainer = J(E.Trainer(h));
  const want = { name: 'Ash', id: 4321, hours: 7, minutes: 8 };
  if (gen >= 2) want.gender = 1;
  if (gen >= 3) want.sid = 1234;
  J(E.SetTrainer(h, JSON.stringify(want)));
  const now = J(E.Trainer(h));
  check(`${game}: the trainer set`, Object.entries(want).every(([k, v]) => now[k] === v) && now.maxName === trainer.maxName, now);

  const dex = J(E.Dex(h));
  check(`${game}: its Pokédex`, dex.names?.length === dex.seen?.length && dex.caught?.length === dex.seen.length, dex.error);
  const flag = (text, i, c) => text.slice(0, i) + c + text.slice(i + 1);
  const mark = (seen, caught) => { J(E.SetDex(h, flag(dex.seen, 0, seen), flag(dex.caught, 0, caught))); const d = J(E.Dex(h)); return d.seen[0] + d.caught[0]; };
  check(`${game}: a species caught`, mark('1', '1') === '11');
  check(`${game}: only seen`, mark('1', '0') === '10');
  check(`${game}: forgotten`, mark('0', '0') === '00');
  J(E.SetDex(h, dex.seen, flag(dex.caught, 3, '1')));
  check(`${game}: caught is seen`, J(E.Dex(h)).seen[3] === '1');
}

// WHERE A GAME GIVES A SPECIES, from PKHeX's encounter lists: a wild one
// at its place, one a game hands over, one found as an earlier species,
// an egg, a version's own, and a game PKHeX has no name for.
{
  const found = (game, species) => J(E.Found(game, species)).found ?? [];
  const has = (list, f) => list.some(x => Object.entries(f).every(([k, v]) => x[k] === v));
  check('RD: Pikachu wild in Viridian Forest', has(found('RD', 25), { kind: 'wild', species: 25, place: 'Viridian Forest' }), found('RD', 25));
  check('RD: Venusaur found as Bulbasaur', has(found('RD', 3), { species: 1, name: 'Bulbasaur' }), found('RD', 3));
  check('RD: no wild Vulpix, which is Blue’s', !has(found('RD', 37), { kind: 'wild' }), found('RD', 37));
  check('C: Chikorita handed over in New Bark Town', has(found('C', 152), { kind: 'met', place: 'New Bark Town' }), found('C', 152));
  check('C: and hatched from an egg', has(found('C', 152), { kind: 'egg' }), found('C', 152));
  check('HG: Lugia met at Whirl Islands', has(found('HG', 249), { kind: 'met', place: 'Whirl Islands', min: 70 }), found('HG', 249));
  check('X: nothing of Omega Ruby’s', found('X', 6).every(x => x.place !== 'Battle Resort'), found('X', 6));
  check('a game PKHeX has no name for', J(E.Found('Nope', 25)).error === 'game');
}

// A LIVING DEX: its slots for each switch, from PKHeX's own species,
// forms, genders and evolutions, and the slot a Pokémon takes.
{
  const dex = (gen, forms = false, genders = false, final = false) => J(E.LivingDex(gen, forms, genders, final)).slots ?? [];
  const of = (slots, species) => slots.filter(x => x.species === species);
  check('a standard dex of each generation', [1, 2, 3, 4, 5, 6].map(g => dex(g).length).join() === '151,251,386,493,649,721');
  check('in National Pokédex order', dex(1)[0].name === 'Bulbasaur' && dex(6).at(-1).species === 721);
  check('final: Venusaur, not Bulbasaur', of(dex(1, false, false, true), 3).length === 1 && of(dex(1, false, false, true), 1).length === 0);
  check('final: Golbat in generation 1, not once Crobat is', of(dex(1, false, false, true), 42).length === 1 && of(dex(2, false, false, true), 42).length === 0);
  check('forms: 28 Unown in generation 3', of(dex(3, true), 201).length === 28, of(dex(3, true), 201).length);
  check('forms: one Deoxys in generation 3, four in 4', of(dex(3, true), 386).length === 1 && of(dex(4, true), 386).length === 4);
  check('forms: no battle-only Castform', of(dex(4, true), 351).length === 1);
  check('genders: none in generation 1', dex(1, false, true).length === 151);
  check('genders: two Bulbasaur, one Magnemite, one Nidoran♀', of(dex(2, false, true), 1).length === 2 && of(dex(2, false, true), 81).length === 1 && of(dex(2, false, true), 29).length === 1);
  check('Meowstic’s forms are its genders', JSON.stringify(of(dex(6, true, true), 678).map(x => [x.form, x.gender])) === '[[0,0],[1,1]]', of(dex(6, true, true), 678));
  check('a generation the engine does not read', J(E.LivingDex(7, false, false, false)).error === 'generation');
  if (made.RD) {
    const { bytes, info, species } = made.RD;
    const at = J(E.LivingSlot(1, false, false, false, bytes, info.context));
    check('RD: a Pokémon to its species’ slot', at.slot === species - 1, at);
    check('RD: not in a final dex where it evolves', J(E.LivingSlot(1, false, false, true, bytes, info.context)).error === 'none');
    check('RD: not in another generation’s dex', J(E.LivingSlot(2, false, false, false, bytes, info.context)).error === 'generation');
  }
}

// THE TRAINER CARD of an empty save of each generation: the money and
// the Pokédex's counts set and read back, every badge unearned, Johto's
// and Kanto's in the games that have both, generation 3's by name, and no
// start date while the adventure has none.
{
  const BADGES = { RD: 8, C: 16, R: 8, E: 8, FR: 8, D: 8, Pt: 8, HG: 16, B: 8, B2: 8, X: 8, OR: 8 };
  for (const [game, count] of Object.entries(BADGES)) {
    const h = E.Blank(game);
    J(E.SetBag(h, JSON.stringify({ money: 1234 })));
    const dex = J(E.Dex(h));
    const mark = (text, n) => '1'.repeat(n) + text.slice(n);
    J(E.SetDex(h, mark(dex.seen, 5), mark(dex.caught, 3)));
    const card = J(E.Card(h));
    check(`${game}: the card's money`, card.money === 1234, card);
    check(`${game}: the card's Pokédex counts`, card.seen === 5 && card.caught === 3, card);
    check(`${game}: ${count} badges, none earned`, card.badges === 0 && card.earned?.length === count && card.earned.every(b => !b.earned), card.earned);
    check(`${game}: no start date while unset`, !('started' in card), card.started);
  }
  const names = game => J(E.Card(E.Blank(game))).earned.map(b => b.name).join();
  check('R: its badges named', names('R') === 'Stone Badge,Knuckle Badge,Dynamo Badge,Heat Badge,Balance Badge,Feather Badge,Mind Badge,Rain Badge', names('R'));
  check('FR: its badges named', names('FR').startsWith('Boulder Badge,Cascade Badge') && names('FR').endsWith('Earth Badge'), names('FR'));
  check('C: no names PKHeX does not have', J(E.Card(E.Blank('C'))).earned.every(b => !('name' in b)));
}

// A TRADE between two empty saves, each with its own trainer, of Pokémon
// made from Showdown sets: one that evolves by trade evolves in the game
// it arrives in, one that needs an item uses it up, an Everstone stops
// it, Karrablast and Shelmet evolve only for each other, the original
// trainer is kept, generation 6 records the new holder, the evolved form
// is added to the Pokédex, and games that do not trade with each other
// are refused with nothing changed. Generation 6's empty saves keep a
// count of trades from zero; the others' empty saves hold none a game
// wrote, so their counts are not proved here.
{
  const saveOf = (game, name) => { const h = E.Blank(game); J(E.SetTrainer(h, JSON.stringify({ name }))); return h; };
  const give = (h, box, set) => J(E.Put(h, box, 0, E.FromShowdown(h, set), J(E.Info(h)).context ?? 3)).slot;
  const caught = (h, species) => J(E.Dex(h)).caught[species - 1] === '1';
  const trade = (from, set, to, back, games) => {
    const a = saveOf(games[0], 'Ann');
    const b = saveOf(games[1], 'Ben');
    give(a, 0, set);
    if (back) give(b, 0, back);
    return { a, b, r: J(E.Trade(a, 0, 0, b, 0, 0)) };
  };
  const learnsRight = (h, side) => {
    const can = J(E.Editable(h, 0, side.slot));
    return side.learns.every(m => can.learns.includes(m.id) && !can.moves.includes(m.id));
  };

  let { a, b, r } = trade('RD', 'Kadabra\nLevel: 30\n- Confusion', 'C', 'Haunter\nLevel: 30\n- Lick', ['RD', 'C']);
  check('RD and C: a trade both ways, by the Time Capsule', r.ok && r.to?.pokemon.name === 'Alakazam' && r.back?.pokemon.name === 'Gengar', r);
  check('RD and C: each says what it was', r.to?.evolved === 'Kadabra' && r.back?.evolved === 'Haunter', r);
  check('RD and C: a name it was not given follows the species', r.to?.pokemon.nickname === 'ALAKAZAM', r.to?.pokemon);
  check('RD and C: its original trainer kept', J(E.Detail(b, 0, 0)).trainer === 'Ann' && J(E.Detail(a, 0, 0)).trainer === 'Ben');
  check('C: the evolved form caught in its Pokédex', caught(b, 65));
  check('RD and C: the moves offered are ones it can learn', learnsRight(b, r.to) && learnsRight(a, r.back));

  ({ a, b, r } = trade('C', 'Onix @ Metal Coat\nLevel: 30\n- Tackle', null, null, ['C', 'C']));
  check('C: an item evolution uses the item up', r.to?.pokemon.name === 'Steelix' && r.to.used === 'Metal Coat' && !J(E.Detail(b, 0, 0)).item, r);
  check('C: a trade one way empties the slot it left', J(E.Box(a, 0)).slots.every(x => !x));
  for (const set of ['Onix\nLevel: 30\n- Tackle', 'Poliwhirl\nLevel: 30\n- Bubble']) {
    ({ a, b, r } = trade('C', set, null, null, ['C', 'C']));
    check(`C: ${set.split('\n')[0]} without its item stays as it is`, r.ok && !r.to.evolved, r);
  }
  ({ a, b, r } = trade('HG', 'Onix\nLevel: 30\n- Tackle', null, null, ['HG', 'HG']));
  check('HG: so does Onix in generation 4', r.ok && !r.to.evolved, r);
  ({ a, b, r } = trade('C', 'Haunter @ Everstone\nLevel: 30\n- Lick', null, null, ['C', 'C']));
  check('C: an Everstone stops it', r.ok && r.to.pokemon.name === 'Haunter' && !r.to.evolved && J(E.Detail(b, 0, 0)).item === 'Everstone', r);
  ({ a, b, r } = trade('C', 'Onix @ Metal Coat\nLevel: 30\n- Tackle', null, null, ['C', 'RD']));
  check('C to RD: Onix does not evolve where its evolution is not', r.ok && r.to.pokemon.name === 'Onix', r);
  ({ a, b, r } = trade('C', 'Chikorita\nLevel: 10\n- Tackle', null, null, ['C', 'RD']));
  check('C to RD: a species the older game has not is refused', r.error === 'IncompatibleSpecies' && J(E.Box(a, 0)).slots[0]?.name === 'Chikorita', r);
  ({ a, b, r } = trade('C', 'Pikachu\nLevel: 30\n- Thunder Shock\n- Dynamic Punch', null, null, ['C', 'RD']));
  check('C to RD: so is one knowing a move it has not', r.error === 'IncompatibleMoves' && J(E.Box(b, 0)).slots.every(s => !s), r);
  ({ a, b, r } = trade('C', 'Haunter\nLevel: 8\n- Lick', null, null, ['C', 'C']));
  check('C: Gengar offers Spite at level 8, not learned', JSON.stringify(r.to?.learns) === '[{"id":180,"name":"Spite"}]' && J(E.Detail(b, 0, 0)).moves.join() === 'Lick', r);
  // Each item a Gold, Silver or Crystal trade evolution needs, set by its
  // number, since Showdown text names some of them otherwise.
  for (const [set, item, into] of [['Poliwhirl', "King's Rock", 'Politoed'], ['Slowpoke', "King's Rock", 'Slowking'], ['Seadra', 'Dragon Scale', 'Kingdra'], ['Porygon', 'Up-Grade', 'Porygon2'], ['Scyther', 'Metal Coat', 'Scizor']]) {
    const c = saveOf('C', 'Ann');
    const d = saveOf('C', 'Ben');
    give(c, 0, `${set}\nLevel: 30\n- Tackle`);
    J(E.Edit(c, 0, 0, JSON.stringify({ item: J(E.Lists(c)).items.find(i => i.name === item).id })));
    r = J(E.Trade(c, 0, 0, d, 0, 0));
    check(`C: ${set} with ${item} becomes ${into}`, r.to?.pokemon.name === into && r.to.used === item, r);
  }

  ({ a, b, r } = trade('HG', 'Scyther @ Metal Coat\nLevel: 30\n- Quick Attack', 'Pt', 'Kadabra @ Everstone\nLevel: 30\n- Confusion', ['HG', 'Pt']));
  check('HG and Pt: Scizor for Kadabra, kept by its Everstone', r.to?.pokemon.name === 'Scizor' && r.to.used === 'Metal Coat' && r.back?.pokemon.name === 'Kadabra' && !r.back.evolved, r);
  check('Pt: Scizor caught in its Pokédex', caught(b, 212));

  ({ a, b, r } = trade('B2', 'Karrablast\nLevel: 30\n- Peck', 'B', 'Shelmet\nLevel: 30\n- Absorb', ['B2', 'B']));
  check('B2 and B: Karrablast and Shelmet evolve for each other', r.to?.pokemon.name === 'Escavalier' && r.back?.pokemon.name === 'Accelgor', r);
  check('B2 and B: the moves offered are ones it can learn', learnsRight(b, r.to) && learnsRight(a, r.back));
  ({ a, b, r } = trade('B2', 'Karrablast\nLevel: 30\n- Peck', 'B', 'Pikachu\nLevel: 30\n- Thunder Shock', ['B2', 'B']));
  check('B2 and B: but not for another', r.ok && r.to.pokemon.name === 'Karrablast' && r.back.pokemon.name === 'Pikachu', r);

  ({ a, b, r } = trade('X', 'Haunter\nLevel: 30\n- Lick', null, null, ['X', 'OR']));
  const held = J(E.Detail(b, 0, 0));
  check('X to OR: Haunter evolves', r.to?.pokemon.name === 'Gengar', r);
  check('X to OR: Ann stays its trainer, Ben its holder', held.trainer === 'Ann' && held.holder === 'Ben', held);
  check('X and OR: each save counts the trade', J(E.Info(a)).trades === 1 && J(E.Info(b)).trades === 1, [J(E.Info(a)).trades, J(E.Info(b)).trades]);

  ({ a, b, r } = trade('FR', 'Machoke\nLevel: 30\n- Low Kick', null, null, ['FR', 'E']));
  check('FR to E: Machoke evolves', r.to?.pokemon.name === 'Machamp', r);

  for (const [x, y] of [['RD', 'FR'], ['HG', 'B2'], ['X', 'SN'], ['E', 'HG']]) {
    ({ a, b, r } = trade(x, 'Pikachu\nLevel: 10\n- Thunder Shock', null, null, [x, y]));
    check(`${x} and ${y} do not trade`, r.error === 'notrade' && J(E.Box(a, 0)).slots[0]?.name === 'Pikachu' && J(E.Box(b, 0)).slots.every(s => !s), r);
  }
  const x = saveOf('X', 'Ann');
  const y = saveOf('OR', 'Ben');
  J(E.Put(x, PARTY, 0, E.FromShowdown(x, 'Pikachu\nLevel: 10\n- Thunder Shock'), 6));
  check('the party’s last is not traded away', J(E.Trade(x, PARTY, 0, y, 0, 0)).error === 'last' && J(E.Info(x)).trades === 0 && J(E.Info(y)).trades === 0);
  check('an empty slot is not traded', J(E.Trade(x, 0, 0, y, 0, 0)).error === 'empty');
  check('a save does not trade with itself', J(E.Trade(x, PARTY, 0, x, 0, 0)).error === 'same');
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
  check(`${game}: the same daycare`, E.Daycare(h) === E.Daycare(again) && J(E.Daycare(again)).daycares[0].slots[0] !== null);
  check(`${game}: the same bag`, E.Bag(h) === E.Bag(again));
  check(`${game}: the same trainer`, E.Trainer(h) === E.Trainer(again));
  check(`${game}: the same Pokédex`, E.Dex(h) === E.Dex(again));
  check(`${game}: written the same twice`, same(file, E.Write(again)));
}
// Generation 7's empty save is not a whole file, but writing it signs it
// with AES, which .NET in a browser lacks.
if (made.SN) {
  let got;
  try { got = E.Write(made.SN.h).length; } catch (e) { got = String(e.message ?? e); }
  check('SN: written and signed', got > 0, got);
}

// Omega Ruby keeps two daycares, and Let's Go none.
for (const [game, count] of [['OR', 2], ['GP', 0]]) {
  const h = E.Blank(game);
  check(`${game}: ${count} daycares`, h > 0 && J(E.Daycare(h)).daycares.length === count, h && J(E.Daycare(h)));
  if (h) E.Close(h);
}

console.log(`  ${cases - failed} of ${cases} passed`);
process.exit(failed ? 1 : 0);
