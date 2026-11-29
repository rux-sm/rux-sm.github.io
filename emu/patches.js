/* ==========================================================================
   patches.js — a game's patches, in the Library and at Play
   --------------------------------------------------------------------------
   The widescreen and frame-rate patches a game's emulator lists for it, read
   on this Mac through the helper. patches.json says which names are shown,
   and the ones recommended for each game, with a line on what each does; a
   recommended patch starts on and every other one off, until the account
   keeps a choice for the game in `emu_prefs` under `patches_<game>`.
   `read` is the game's patches with each one's state, or null where this
   Mac's emulator lists none; `keep` keeps a change for the account;
   `toggle` is one patch's Carbon switch; and `forPlay` is what Play sends
   the helper: each shown patch on or off, the preset for each category a
   recommended Cemu graphic pack is turned on at, and the IDs the scan read
   that find the game in its emulator's list.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const { el } = R;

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

  // Carbon's small toggle for one patch, with its tick and no On or Off
  // beside it, so it fits a list row's action; its words are said to a
  // screen reader only, since the row shows them. `onChange` is told each change.
  function toggle(id, words, on, onChange) {
    const root = el('div', 'rux--toggle');
    const button = el('button', 'rux--toggle__button');
    Object.assign(button, { id, type: 'button' });
    button.setAttribute('role', 'switch');
    button.setAttribute('aria-labelledby', `${id}-l`);
    button.setAttribute('aria-checked', String(on));
    const label = el('label', 'rux--toggle__label');
    label.htmlFor = id;
    label.id = `${id}-l`;
    const look = el('div', 'rux--toggle__appearance rux--toggle__appearance--sm');
    const sw = el('div', `rux--toggle__switch${on ? ' rux--toggle__switch--checked' : ''}`);
    sw.insertAdjacentHTML('beforeend', '<svg class="rux--toggle__check" width="6px" height="5px" viewBox="0 0 6 5" aria-hidden="true"><path d="M2.2 2.7L5 0 6 1 2.2 5 0 2.7 1 1.5z"/></svg>');
    look.append(sw);
    label.append(el('span', 'rux--toggle__label-text rux--visually-hidden', words), look);
    root.append(button, label);
    root.addEventListener('rux:toggle', e => onChange(e.detail.on));
    return root;
  }

  window.Emu = Object.assign(window.Emu || {}, { patches: { read, keep, toggle, forPlay } });
})();
