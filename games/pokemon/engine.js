// SPDX-License-Identifier: GPL-3.0-or-later
/* ==========================================================================
   engine.js — PKHeX's engine, started once for the page
   --------------------------------------------------------------------------
   engine/_framework/ holds PKHeX.Core and the .NET runtime as WebAssembly,
   built by games/tools/build-pokemon.mjs from engine/Engine.cs, whose calls
   these are. `start` downloads and starts it, once, and says how far the
   download is to `progress(loaded, total)`; every other call starts it
   first. `open` reads a save file's bytes and `blank` makes an empty save
   of a game, each a save or null where PKHeX reads none. `describe` reads
   a Pokémon from its bytes alone, as a bank keeps it: `{ pokemon, facts }`.
   `showdown` is a Pokémon's bytes as a Showdown set, `toFile` as the file
   PKHeX and PKSM keep, `{ name, bytes }`, and `fromFile` reads such a file
   to `{ context, bytes }` or `{ error }`. `found(game, species)` lists where
   a game, named as PKHeX names it such as `RD`, gives a species: each way's
   `kind`, `wild`, `met`, `trade`, `egg` or `event`, the `species` and `name`
   it is found as, its `place` where the game names one, and its `min` and
   `max` levels. `livingDex(generation, kind)`, a kind being `{ forms,
   genders, final }`, lists a living dex's slots in National Pokédex order,
   each `{ species, name, form, label, gender }` with the form and gender
   only where the slot asks for them; `livingSlot(generation, kind, bytes,
   context)` is the slot a Pokémon takes, or `{ error }`: `generation`
   where it is not in that generation's games, `none` where the dex has no
   slot for it.

   A save: `info` is its game, trainer, play time and box names, with the
   `context` that says which game a Pokémon's bytes are from, the `box` the
   game stands at, whether its boxes are `list`s and whether they are
   `named`; `box` and `party` list their slots, an empty one null, each
   Pokémon with `legal` and, where it is not, `why`, a reason a line, each
   move named; `detail` is the rest of a Pokémon's facts, its nature,
   ability, item, trainer, where it was met and its moves; `read` is a
   Pokémon's bytes, empty for an empty slot; `key` tells a Pokémon apart
   wherever it moves in the save, its battle stats left out, and `keyOf`
   the same of bytes `read` gave; `make` the bytes of a
   Pokémon of a species as the save's game could give it, empty where it
   gives none; `daycare` lists the save's daycares, none for a game
   without one, each its `slots`, a Pokémon `{ pokemon, facts }` or an
   empty one null, and whether an `egg` waits; box -1 is the party
   to every call that takes a box, a list of six with no gaps, and box -2
   the first daycare, whose slots an egg does not go in; `clear`
   empties a slot; `preview` says how bytes from another game would arrive,
   `put` puts them in an empty slot, converted by the games' own route, and
   says the `slot`, and `replace` puts them in place of the Pokémon in a
   slot; `move` takes one to an empty slot of the same save and `swap`
   changes two over, each with its bytes as they are, or readied as the
   games ready one between a box and the party; `name` names a box, and
   says the name the game keeps;
   `lists` is the natures, items and moves the game has, each `{ id, name }`;
   `editable` a Pokémon's values the editor changes, with its species'
   `abilities` and the moves it `learns`, and `edit` sets any of them and
   answers its summary; `bag` is the money and each pocket's items and
   the items it can hold, named, and `setBag` sets them; `gifts` lists the
   event gifts PKHeX knows for the game, `{ index, title, species, name,
   level, shiny, egg }`, and `gift` is the bytes of one as the save's
   trainer receives it; `fromShowdown` is the bytes of a Pokémon made from
   a Showdown set, empty where the text is none; `trainer` is the trainer's
   name, gender, ID, secret ID and time played with the most each takes,
   and `setTrainer` sets any of them; `card` is the rest of a trainer
   card, each only where the game keeps it: `money`, the count of
   `badges` and `earned`, each badge `{ earned, name }` in the game's
   order with its name where the engine has one, the Pokédex's `seen` and
   `caught` counts, and the date the adventure `started`; `dex` is each species' name and
   whether it is seen and caught, a `1` or `0` a species in `seen` and
   `caught`, or `{ error: 'none' }`, and `setDex(seen, caught)` sets them;
   `trade(box, slot, other, toBox, toSlot)` trades the Pokémon in a slot to
   a slot of `other`, another open save, as the games trade: both ways
   where that slot holds one, else one way; it answers what arrived in `to`
   and what came back in `back`, each with its `slot` and summary and,
   where it evolved, the species it was in `evolved`, the item it used up
   in `used` and the moves it may learn in `learns`, which it has not
   learned; games that do not trade with each other answer `{ error:
   'notrade' }`, and `info` says a save's count of `trades` where the
   engine knows its place; `write` is the whole save file;
   `close` lets it go. A call the engine refuses answers `{ error }` with
   its reason, such as `occupied`, `locked`, `last`, where the party would
   keep no Pokémon that is not an egg, or `NoTransferRoute`, and changes
   nothing.

   `FOLDERS` are the emulators' save folders whose Pokémon games the engine
   is proved on, `isSave` whether a carried path is such a game's save file,
   and `gameName` a game's name from its title, as `Platinum`, or null for
   a game the engine is not proved to write a save of.
   ========================================================================== */
(() => {
  'use strict';

  const R = (window.Emu ??= {});
  const framework = new URL('engine/_framework/dotnet.js', document.currentScript.src).href;

  let started;
  const start = progress => started ??= (async () => {
    const { dotnet } = await import(framework);
    const runtime = await dotnet
      .withModuleConfig({ onDownloadResourceProgress: (loaded, total) => progress?.(loaded, total) })
      .create();
    const exports = await runtime.getAssemblyExports(runtime.getConfig().mainAssemblyName);
    return exports.RuxPokemon.Engine;
  })();

  const save = (E, id) => id ? {
    id,
    info: () => JSON.parse(E.Info(id)),
    box: n => JSON.parse(E.Box(id, n)).slots,
    party: () => JSON.parse(E.Party(id)).slots,
    daycare: () => JSON.parse(E.Daycare(id)).daycares,
    detail: (box, slot) => JSON.parse(E.Detail(id, box, slot)),
    read: (box, slot) => E.Read(id, box, slot),
    key: (box, slot) => E.Key(id, box, slot),
    keyOf: (bytes, context) => E.KeyOfBytes(bytes, context),
    make: species => E.Make(id, species),
    clear: (box, slot) => JSON.parse(E.Clear(id, box, slot)),
    preview: (bytes, context) => JSON.parse(E.Preview(id, bytes, context)),
    put: (box, slot, bytes, context) => JSON.parse(E.Put(id, box, slot, bytes, context)),
    replace: (box, slot, bytes, context) => JSON.parse(E.Replace(id, box, slot, bytes, context)),
    move: (box, slot, toBox, toSlot) => JSON.parse(E.Move(id, box, slot, toBox, toSlot)),
    swap: (box, slot, toBox, toSlot) => JSON.parse(E.Swap(id, box, slot, toBox, toSlot)),
    name: (box, name) => JSON.parse(E.Name(id, box, name)),
    lists: () => JSON.parse(E.Lists(id)),
    editable: (box, slot) => JSON.parse(E.Editable(id, box, slot)),
    edit: (box, slot, changes) => JSON.parse(E.Edit(id, box, slot, JSON.stringify(changes))),
    bag: () => JSON.parse(E.Bag(id)),
    setBag: bag => JSON.parse(E.SetBag(id, JSON.stringify(bag))),
    gifts: () => JSON.parse(E.Gifts(id)).gifts,
    gift: index => E.Gift(id, index),
    fromShowdown: text => E.FromShowdown(id, text),
    trainer: () => JSON.parse(E.Trainer(id)),
    setTrainer: trainer => JSON.parse(E.SetTrainer(id, JSON.stringify(trainer))),
    card: () => JSON.parse(E.Card(id)),
    dex: () => JSON.parse(E.Dex(id)),
    setDex: (seen, caught) => JSON.parse(E.SetDex(id, seen, caught)),
    trade: (box, slot, other, toBox, toSlot) => JSON.parse(E.Trade(id, box, slot, other.id, toBox, toSlot)),
    write: () => E.Write(id),
    close: () => E.Close(id),
  } : null;

  // Each folder with the name of its games' save file: mGBA's, generations
  // 1 to 3, and melonDS's, 4 and 5, a `.sav` named as the game, and
  // Azahar's SD card, 6, `main` in the game's folder.
  const FOLDERS = [['saves/gb/', /\.sav$/], ['saves/nds/', /\.sav$/], ['saves/n3ds/sdmc/', /\/main$/]];
  const isSave = path => FOLDERS.some(([folder, file]) => path.startsWith(folder) && file.test(path)) && R.saveRules.kindOf(path) === 'save';
  // The main games, by the name a title gives them: `Pokemon - Black
  // Version 2` is Black 2, `Pokemon - Yellow Version - Special Pikachu
  // Edition` is Yellow, and `Pokemon X (USA)` is X; a side game is none.
  const WRITTEN = new Set(['Red', 'Blue', 'Yellow', 'Gold', 'Silver', 'Crystal', 'Ruby', 'Sapphire', 'Emerald', 'FireRed', 'LeafGreen',
    'Diamond', 'Pearl', 'Platinum', 'HeartGold', 'SoulSilver', 'Black', 'White', 'Black 2', 'White 2', 'X', 'Y']);
  const gameName = title => {
    const m = title.match(/^Pok[eé]mon - (.+?) Version\b([^(]*)/) ?? title.match(/^Pok[eé]mon ([^([]+?)\s*(?:[([]|$)/);
    const name = m ? `${m[1]}${(m[2] ?? '').split(' - ')[0]}`.trim() : null;
    return WRITTEN.has(name) ? name : null;
  };

  const bytesOf = base64 => Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const file = ({ data, ...rest }) => data ? { ...rest, bytes: bytesOf(data) } : rest;

  R.pokemon = {
    FOLDERS, isSave, gameName,
    start: progress => start(progress).then(() => {}),
    open: async (bytes, name = 'save') => { const E = await start(); return save(E, E.Open(bytes, name)); },
    blank: async game => { const E = await start(); return save(E, E.Blank(game)); },
    describe: async (bytes, context) => JSON.parse((await start()).Describe(bytes, context)),
    showdown: async (bytes, context) => (await start()).ToShowdown(bytes, context),
    toFile: async (bytes, context) => file(JSON.parse((await start()).ToFile(bytes, context))),
    fromFile: async (bytes, name) => file(JSON.parse((await start()).FromFile(bytes, name))),
    livingDex: async (generation, { forms = false, genders = false, final = false } = {}) =>
      JSON.parse((await start()).LivingDex(generation, forms, genders, final)),
    livingSlot: async (generation, { forms = false, genders = false, final = false } = {}, bytes, context) =>
      JSON.parse((await start()).LivingSlot(generation, forms, genders, final, bytes, context)),
    found: async (game, species) => JSON.parse((await start()).Found(game, species)).found ?? [],
  };
})();
