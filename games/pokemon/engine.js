// SPDX-License-Identifier: GPL-3.0-or-later
/* ==========================================================================
   engine.js — PKHeX's engine, started once for the page
   --------------------------------------------------------------------------
   engine/_framework/ holds PKHeX.Core and the .NET runtime as WebAssembly,
   built by games/tools/build-pokemon.mjs from engine/Engine.cs, whose calls
   these are. `start` downloads and starts it, once, and says how far the
   download is to `progress(loaded, total)`; every other call starts it
   first. `open` reads a save file's bytes and `blank` makes an empty save
   of a game, each a save or null where PKHeX reads none.

   A save: `info` is its game, trainer and box names, with the `context`
   that says which game a Pokémon's bytes are from; `box` and `party` list
   their slots, an empty one null, each Pokémon with `legal` and, where it
   is not, `why`; `read` is a boxed Pokémon's bytes, empty for an empty
   slot; `clear` empties a slot; `preview` says how bytes from another game
   would arrive and `put` puts them in an empty slot, converted by the
   games' own route, and says the `slot`; `write` is the whole save file;
   `close` lets it go. A call the engine refuses answers `{ error }` with
   its reason, such as `occupied`, `locked` or `NoTransferRoute`, and
   changes nothing.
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
    read: (box, slot) => E.Read(id, box, slot),
    clear: (box, slot) => JSON.parse(E.Clear(id, box, slot)),
    preview: (bytes, context) => JSON.parse(E.Preview(id, bytes, context)),
    put: (box, slot, bytes, context) => JSON.parse(E.Put(id, box, slot, bytes, context)),
    write: () => E.Write(id),
    close: () => E.Close(id),
  } : null;

  R.pokemon = {
    start: progress => start(progress).then(() => {}),
    open: async (bytes, name = 'save') => { const E = await start(); return save(E, E.Open(bytes, name)); },
    blank: async game => { const E = await start(); return save(E, E.Blank(game)); },
  };
})();
