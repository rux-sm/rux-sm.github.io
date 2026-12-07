// SPDX-License-Identifier: GPL-3.0-or-later
/* ==========================================================================
   data.js — the Pokémon bank's reads and writes
   --------------------------------------------------------------------------
   The account's banks, in emu_pokemon_banks, and the Pokémon they keep, in
   emu_pokemon, each as the exact bytes it had with the game it came from.
   Every call goes as the signed-in account, whose rules, in
   docs/database-access.md, keep each account to its own banks. The client
   is the account's, from /account.js.

   `banks` is each bank with its boxes' names, in their order, and
   `pokemon` every Pokémon of every bank, its bytes as bytes. `keepBank`
   adds a bank or changes its name and boxes, and `dropBank` deletes one,
   with any Pokémon it keeps. `keep` adds Pokémon and
   places ones already kept, all in one statement, so two may change
   places; `drop` takes Pokémon out by their ids.
   ========================================================================== */
(() => {
  'use strict';

  const client = window.Rux?.account?.client ?? null;
  if (!client) return;
  const fail = error => { if (error) throw error; };
  // Postgres gives and takes bytes as `\x` and two hex digits a byte.
  const hex = bytes => `\\x${[...bytes].map(b => b.toString(16).padStart(2, '0')).join('')}`;
  const bytesOf = text => Uint8Array.from(text.slice(2).match(/../g) ?? [], pair => parseInt(pair, 16));
  // Supabase answers at most 1000 rows a request.
  const all = async make => {
    const out = [];
    for (let n = 0; ; n += 1) {
      const { data, error } = await make().range(n * 1000, n * 1000 + 999);
      fail(error);
      out.push(...data);
      if (data.length < 1000) return out;
    }
  };

  (window.Emu ??= {}).pokemonBank = {
    async banks() {
      const { data, error } = await client.from('emu_pokemon_banks').select('id, name, boxes, position').order('position').order('created_at');
      fail(error);
      return data;
    },
    pokemon: async () => (await all(() => client.from('emu_pokemon').select('id, bank, box, slot, data, context, game').order('id')))
      .map(r => ({ ...r, data: bytesOf(r.data) })),
    async keepBank({ id, name, boxes, position }) {
      fail((await client.from('emu_pokemon_banks').upsert({ id, name, boxes, position }, { onConflict: 'id' })).error);
    },
    async keep(rows) {
      if (!rows.length) return;
      fail((await client.from('emu_pokemon').upsert(rows.map(r => ({ id: r.id, bank: r.bank, box: r.box, slot: r.slot, data: hex(r.data), context: r.context, game: r.game })), { onConflict: 'id' })).error);
    },
    async dropBank(id) {
      fail((await client.from('emu_pokemon_banks').delete().eq('id', id)).error);
    },
    async drop(ids) {
      if (!ids.length) return;
      fail((await client.from('emu_pokemon').delete().in('id', ids)).error);
    },
  };
})();
