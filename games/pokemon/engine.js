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

   A save: `info` is its game, trainer, play time and box names, with the
   `context` that says which game a Pokémon's bytes are from, the `box` the
   game stands at and whether its boxes are `list`s; `box` and `party` list
   their slots, an empty one null, each Pokémon with `legal` and, where it
   is not, `why`; `detail` is the rest of a Pokémon's facts, its nature,
   ability, item, trainer, where it was met and its moves; `read` is a
   Pokémon's bytes, empty for an empty slot, and `make` the bytes of a
   Pokémon of a species as the save's game could give it, empty where it
   gives none; a box under zero is the party
   to every call that takes a box, a list of six with no gaps; `clear`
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
   the items it can hold, named, and `setBag` sets them;
   `write` is the whole save file;
   `close` lets it go. A call the engine refuses answers `{ error }` with
   its reason, such as `occupied`, `locked`, `last`, where the party would
   keep no Pokémon that is not an egg, or `NoTransferRoute`, and changes
   nothing.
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
    info: () => JSON.parse(E.Info(id)),
    box: n => JSON.parse(E.Box(id, n)).slots,
    party: () => JSON.parse(E.Party(id)).slots,
    detail: (box, slot) => JSON.parse(E.Detail(id, box, slot)),
    read: (box, slot) => E.Read(id, box, slot),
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
    write: () => E.Write(id),
    close: () => E.Close(id),
  } : null;

  R.pokemon = {
    start: progress => start(progress).then(() => {}),
    open: async (bytes, name = 'save') => { const E = await start(); return save(E, E.Open(bytes, name)); },
    blank: async game => { const E = await start(); return save(E, E.Blank(game)); },
    describe: async (bytes, context) => JSON.parse((await start()).Describe(bytes, context)),
  };
})();
