/* ==========================================================================
   patches.js — a game's patches, in the Library and at Play
   --------------------------------------------------------------------------
   The widescreen and frame-rate patches a game's emulator lists for it, read
   on this Mac through the helper. patches.json says which names are shown,
   and the ones recommended for each game, with a line on what each does; a
   recommended patch starts on and every other one off, until the account
   keeps a choice for the game in `emu_prefs` under `patches_<game>`.
   `read` is the game's patches with each one's state, or null where this
   Mac's emulator lists none, which the Library's game menu shows; `keep`
   keeps a change for the account; and `forPlay` is what Play sends
   the helper: each shown patch on or off, the preset for each category a
   recommended Cemu graphic pack is turned on at, and the IDs the scan read
   that find the game in its emulator's list.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;

  let listRead = null;
  const listed = () => (listRead ??= fetch('patches.json')
    .then(r => { if (!r.ok) throw new Error(`patches.json: ${r.status}`); return r.json(); }));
  const keyOf = g => `patches_${R.slug(`${g.system} ${g.title}`)}`;
  // The disc ID and revision Dolphin names a game by, the serials PCSX2 and
  // DuckStation do, the version the Library names, which tells apart PCSX2's
  // files for one serial, and the title ID Cemu's graphic packs name a Wii U
  // game by; Gopher64's cart key the helper reads from the file.
  const idsOf = g => {
    const h = (g.files ?? []).map(f => f.header ?? {}).find(x => x.discId) ?? {};
    return { discId: h.discId, revision: h.revision ?? 0, serials: g.match?.serials ?? [], version: g.revision ?? '', titleId: g.title_id ?? '' };
  };
  // A patch's words as the helper gives them, its author's credit in brackets left off.
  const wordsOf = words => words.replace(/\s*\[[^\]]*\]\s*$/, '');

  async function read(g) {
    const [all, here, kept] = await Promise.all([listed(), R.helper.patches(g, idsOf(g)).catch(() => null),
      R.data.pref(keyOf(g)).catch(() => null)]);
    if (!here?.patches?.length) return null;
    const show = new RegExp(all.show, 'i');
    const picks = all.games?.[`${g.system}/${g.title}`] ?? [];
    const patches = here.patches.filter(p => show.test(p.name) || picks.some(r => r.name === p.name)).map(p => {
      const pick = picks.find(r => r.name === p.name);
      return { name: p.name, words: wordsOf(p.words ?? p.name), note: pick ? `Recommended. ${pick.note}` : null, recommended: Boolean(pick),
        presets: pick?.presets ?? null };
    });
    if (!patches.length) return null;
    return { patches, chosen: Object.fromEntries(patches.map(p => [p.name, kept?.[p.name] ?? p.recommended])) };
  }

  const keep = (g, chosen) => R.data.setPref(keyOf(g), chosen);

  async function forPlay(g) {
    const r = await read(g);
    return r ? { patches: r.chosen, ids: idsOf(g),
      presets: Object.fromEntries(r.patches.filter(p => p.presets).map(p => [p.name, p.presets])) } : {};
  }

  window.Emu = Object.assign(window.Emu || {}, { patches: { read, keep, forPlay } });
})();
