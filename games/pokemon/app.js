// SPDX-License-Identifier: GPL-3.0-or-later
/* ==========================================================================
   app.js — the Pokémon page
   --------------------------------------------------------------------------
   The saves of the main Pokémon games that Games carries, read from the
   files Supabase lists under saves/ and opened by PKHeX's engine, engine.js,
   and the account's banks, from data.js. At the left the open save's
   profile, with its party; beside it the save's box and the bank's, one
   of each at a time, under one strip for the Pokémon picked, with whether
   the games accept it. A
   Pokémon's picture is the one the nightly scan keeps in Supabase under
   pokemon/, and where Supabase holds none it is the Pokémon's name.

   A Pokémon is dragged to an empty slot of either box, or onto another to
   swap the two, or sent to the other box by Move; Duplicate puts a copy of
   it in the bank and Release lets a bank's go. With ⌘, Ctrl or Shift a
   click chooses several, which move together. A box's options choose all
   of it, rename it and swap it whole with the other box shown; a bank's
   rename or delete it, and New bank, in the banks menu, adds one. Find looks through
   every save and bank by name or move. A party is a list of six, so one
   put in goes to its end, and it keeps a Pokémon that is not an egg.
   Edit, in the right pane, turns a save's Pokémon's facts into fields,
   and a save box's options open its bag, its trainer and its Pokédex;
   each is set on the save at Done. The box's options also put in an
   event gift, a Showdown set or a Pokémon file, and the pane copies a
   Pokémon's set or keeps it as a file.
   A living dex is a bank with a slot for each Pokémon its generation and
   four switches ask for, made from New bank. A Pokémon let go
   anywhere in it goes to its own slot, and is refused where that slot is
   taken; an empty slot shows the Pokémon it waits for, greyed, and the
   pane says where the account's games give it. Its switches are changed
   from its box's options, each Pokémon moving to its new slot once none
   is left without one.
   Trade, in the bar, swaps a save's Pokémon for one in another save of a
   game it trades with, made on copies and written to both at once, or
   trades a bank's Pokémon into the save shown, which waits for Save; each
   evolves as the games evolve a traded one, and the pane offers the moves
   it may learn as it does.
   Nothing is written until Save, which lists what it will change. What waits is not kept as a list
   of steps: it is the difference between the boxes as they stand on the
   page and as Supabase holds them, so a Pokémon put back where it was is
   no change.

   Save writes the save first and the bank after it. No save is written
   while its emulator runs, or over a copy newer than the page opened. The
   written file is read back by the engine and has to hold what the page
   shows; the save as it stood is kept as a card of its game; then the new
   file takes its place in Supabase, and the carry brings it to this Mac.
   Only then is the bank changed, so a Save that stops halfway leaves every
   Pokémon in the bank or in the card, and Save again finishes it.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const $ = id => document.getElementById(id);
  const { el } = R;
  const B = R.pokemonBank;
  if (!R?.data || !B) { R?.notice('Games needs a log-in to read the saves.'); return; }

  // A save's game is the one the site's save rules find for its path, by
  // its name in engine.js, which knows the folders and games it is proved on.
  const { FOLDERS, isSave } = R.pokemon;
  // A save's game in the Library, and that game's name as PKHeX gives it.
  const gameOf = (path, games, systems, titleIds) => {
    const entry = R.saveRules.at(path, games, systems, titleIds)?.game ?? null;
    return { entry, game: R.pokemon.gameName(entry?.title ?? '') };
  };
  const fileOf = s => s.file.path.split('/').pop();
  const PARTY = -1;
  const DAYCARE = -2;
  // A bank's box holds thirty, and a bank at most two hundred boxes, as
  // emu_pokemon allows.
  const BANK_SLOTS = 30;
  const BANK_BOXES = 200;
  // Each game by the name PKHeX gives it, which says where it gives a
  // Pokémon; Blue is Green's, as PKHeX keeps the Blue sold outside Japan.
  // They stand in the order the games came out, which the left pane lists
  // them in.
  const CODES = { Red: 'RD', Blue: 'GN', Yellow: 'YW', Gold: 'GD', Silver: 'SI', Crystal: 'C', Ruby: 'R', Sapphire: 'S',
    FireRed: 'FR', LeafGreen: 'LG', Emerald: 'E', Diamond: 'D', Pearl: 'P', Platinum: 'Pt', HeartGold: 'HG', SoulSilver: 'SS',
    Black: 'B', White: 'W', 'Black 2': 'B2', 'White 2': 'W2', X: 'X', Y: 'Y' };
  // Each generation's games, the first generation's first.
  const GENERATIONS = [['Red', 'Blue', 'Yellow'], ['Gold', 'Silver', 'Crystal'], ['Ruby', 'Sapphire', 'Emerald', 'FireRed', 'LeafGreen'],
    ['Diamond', 'Pearl', 'Platinum', 'HeartGold', 'SoulSilver'], ['Black', 'White', 'Black 2', 'White 2'], ['X', 'Y']];
  // The games that trade with each other, as the engine groups them: the
  // Time Capsule joins the Game Boy games, and each later generation
  // trades within itself.
  const TRADES = [[...GENERATIONS[0], ...GENERATIONS[1]], ...GENERATIONS.slice(2)];
  // The pairs of games a trade is proved on, each by a copy of a real save
  // of both played after the trade; only these are offered.
  const PROVED = new Set(['Black and Black 2', 'Crystal and Red', 'HeartGold and Platinum']);
  const trades = (a, b) => TRADES.some(g => g.includes(a) && g.includes(b)) && PROVED.has([a, b].sort().join(' and '));
  // The games whose daycare a Pokémon is moved in and out of, each proved by
  // a copy of a real save played after the move. A card is a copy, so on a
  // card every game's daycare takes moves, and that is how one is proved.
  const DAYCARE_PROVED = new Set([]);
  const daycareMoves = s => Boolean(s.card) || DAYCARE_PROVED.has(s.game);

  const icon = (name, size = 16) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', name);
    svg.append(use);
    return svg;
  };
  const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
  // A save's bag, trainer and Pokédex, each as text, to tell whether it changed.
  const optionsOf = open => {
    const dex = open.dex();
    return { bag: JSON.stringify(open.bag()), trainer: JSON.stringify(open.trainer()), dex: dex.error ? '' : dex.seen + dex.caught };
  };
  const sha1Of = async bytes => hex(new Uint8Array(await crypto.subtle.digest('SHA-1', bytes)));

  // A POKÉMON'S PICTURE, PKHeX's, by the names its set gives them: `b_` and
  // the species' number, `-` and a form's above the first, `s` for a shiny,
  // and one picture for every egg. A form or a shiny with no picture of its
  // own takes the plain one's. `pictures` is each name's fingerprint in
  // Supabase, empty until the nightly scan has kept them.
  let pictures = new Map();
  const pictureOf = p => {
    const shiny = p.shiny ? 's' : '';
    const names = p.egg ? ['b_egg'] : [`b_${p.species}${p.form ? `-${p.form}` : ''}${shiny}`, `b_${p.species}${shiny}`, `b_${p.species}`];
    const sha1 = names.map(n => pictures.get(`pokemon/${n}`)).find(Boolean);
    return sha1 ? R.data.pictureUrl(sha1) : null;
  };
  // What a Pokémon is called: its nickname, or its species where it has
  // none, which the older games write as the species in capitals.
  const nameOf = p => (p.egg ? 'Egg' : p.nickname && p.nickname.toLowerCase() !== p.name.toLowerCase() ? p.nickname : p.name);
  // The picture, or what stands for it: `none()` makes that, and takes the
  // picture's place if Supabase holds none or it does not arrive. A
  // picture stands at the foot of its 68 by 56, so it is shown with its
  // empty edges cut away, in the middle of its slot or well.
  const face = (p, none) => {
    const url = pictureOf(p)?.then(R.trim);
    if (!url) return none();
    const img = el('img');
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    const gone = () => img.replaceWith(none());
    img.addEventListener('error', gone);
    // A cut picture tells app.css its size, which it zooms by.
    img.addEventListener('load', () => {
      img.style.setProperty('--games-pk-w', img.naturalWidth);
      img.style.setProperty('--games-pk-h', img.naturalHeight);
    });
    url.then(address => { img.src = address; }, gone);
    return img;
  };
  // A bank's Pokémon whose bytes the engine reads nothing from.
  const UNREADABLE = { species: 0, form: 0, name: 'Not readable', nickname: '', level: 0, egg: false, shiny: false, legal: false, why: 'The engine cannot read it.' };

  const time = info => `${info.hours}h ${String(info.minutes).padStart(2, '0')}m`;
  const words = text => { $('games-pk-words').textContent = text; };

  // THE SAVES. Each is its file in Supabase, its bytes as the page opened
  // them, its game's name and the game in the Library, its name in the
  // game's Save list and its note, `card` the id of the card it is where it
  // is out and null for the one in use, and once the engine has read it,
  // the engine's save and what it says of it; one the engine reads none of
  // has neither and is listed as not readable. `listed` is every Pokémon
  // game in the Library, in `CODES`'s order, each `{ game, entry }`.
  let saves = [];
  let listed = [];
  const shownOf = new Map(); // each game's save its row opens, the one last shown
  let chosen = null;      // the save shown
  let stop = 0;           // its box shown; its party is in the profile
  // THE BANKS as they stand on the page, each `{ id, name, boxes, position }`,
  // and their Pokémon, each `{ id, bank, box, slot, data, context, game }`
  // with `p`, what the engine says of it, and `facts`. `kept` is both as
  // Supabase holds them, and `inSupabase` the ids of the banks it holds: an
  // account with no bank is shown one, which its first Save writes.
  let banks = [];
  let mons = [];
  const kept = { banks: [], mons: [] };
  let inSupabase = new Set();
  const made = new Set();  // the banks named or made on the page that Supabase holds none of
  let bank = null;        // the bank shown
  let bankBox = 0;        // its box shown
  // THE FIELD: the account's one bank of one box, kept as a bank is and
  // drawn as grass under the boxes whatever bank is shown, its Pokémon
  // standing about in it. An account with none is shown one, which the
  // first Save writes.
  let field = null;
  // The boxes shown: `bank` and `field` their Pokémon's rows, `save` the
  // engine's summaries of the save's box shown and `party` of its party,
  // in the profile, an empty slot null in each.
  const shown = { bank: [], field: [], save: [], party: [], daycare: [] };
  let picked = null;      // the chosen Pokémon, `{ side, slot }`, or null
  // The save's boxes as they were before the first change to each: by box,
  // each slot's Pokémon as `{ key, name }`, its bytes as text, or null.
  const before = new Map();
  // A bank's Pokémon put in the save, by the bytes it has there, which the
  // game's own format may have changed: taken back before Save, it is the
  // bank's own Pokémon again, bytes and all.
  const arrived = new Map();
  // An edited Pokémon's bytes, by the bytes it had before its first edit,
  // so Save pairs it with itself and says it was edited.
  const editedFrom = new Map();
  // A bank's Pokémon traded into the save, by the bytes it arrived as, so
  // Save names it a trade.
  const tradedIn = new Set();
  // The moves a Pokémon may learn as its trade evolved it, by its bytes,
  // each `{ id, name }`, offered in its pane until it learns them.
  const learnable = new Map();
  let editing = null;     // the Pokémon whose fields the pane shows, `{ box, slot }`
  let owed = null;        // a save written whose bank is not yet: its game, card and emulator
  let busy = false;       // a Save is running
  let said = null;        // what the bar says in place of its by-line
  let after = null;       // what goes on once the Save dialog is done with

  // The bank's two sides, its box shown and the field, and the bank and box of each.
  const bankSide = side => side === 'bank' || side === 'field';
  const bankFor = side => (side === 'field' ? field : bank);
  const boxFor = side => (side === 'field' ? 0 : bankBox);
  const pokemonAt = at => (bankSide(at.side) ? shown[at.side][at.slot]?.p : shown[at.side][at.slot]) ?? null;
  // The save's three sides, its party, its daycare and its box shown, and
  // the engine's box for each: the party is box -1 and the daycare -2. A
  // daycare's Pokémon is not edited, as the games leave it alone there.
  const inSave = side => side === 'save' || side === 'party' || side === 'daycare';
  const editable = side => side === 'save' || side === 'party';
  const boxOf = side => (side === 'party' ? PARTY : side === 'daycare' ? DAYCARE : stop);
  const bankOf = m => banks.find(k => k.id === m.bank);
  // A Pokémon's bytes and the format they are in, wherever it is.
  const bytesAt = at => {
    const row = bankSide(at.side) ? shown[at.side][at.slot] : null;
    return row ? [row.data, row.context] : [chosen.open.read(boxOf(at.side), at.slot), chosen.info.context];
  };
  // A bank always has an empty box after its last one that holds any; a
  // living dex has the boxes its slots fill, and the field its one.
  const grow = k => {
    if (k.dex || k.field) return;
    const last = k.boxes.length - 1;
    if (last + 1 < BANK_BOXES && mons.some(m => m.bank === k.id && m.box === last)) k.boxes.push(`Box ${last + 2}`);
  };

  // A LIVING DEX: a bank whose `dex` is its generation and its switches.
  // Its slots, `{ species, name, form, label, gender }` in National Pokédex
  // order, are the engine's, asked for once for each kind; slot `i` is box
  // `i / 30`, place `i % 30`.
  const dexSlots = new Map();
  const kindOf = d => `${d.generation}${+d.forms}${+d.genders}${+d.final}`;
  const loadDex = async d => {
    if (!dexSlots.has(kindOf(d))) dexSlots.set(kindOf(d), (await R.pokemon.livingDex(d.generation, d)).slots ?? []);
    return dexSlots.get(kindOf(d));
  };
  const slotsOfDex = k => dexSlots.get(kindOf(k.dex)) ?? [];
  const boxesFor = n => Math.max(1, Math.ceil(n / BANK_SLOTS));
  const indexOf = m => m.box * BANK_SLOTS + m.slot;
  const GENDER = ['♂', '♀'];
  const slotName = x => [x.name, x.label, x.gender != null && !GENDER.includes(x.label) ? GENDER[x.gender] : ''].filter(Boolean).join(' ');
  // A living dex counts only the Pokémon the games accept.
  const counted = k => mons.filter(m => m.bank === k.id && m.p.legal).length;
  const sameKind = (a, b) => (a && b ? kindOf(a) === kindOf(b) && Boolean(a.shiny) === Boolean(b.shiny) : a === b);
  // Where a Pokémon's bytes go in a living dex: its slot, or why it cannot.
  async function dexPlace(k, bytes, context, p) {
    const name = nameOf(p);
    const g = k.dex.generation;
    if (p.egg) return { why: 'An egg does not go in a living dex. Hatch it first.' };
    if (k.dex.shiny && !p.shiny) return { why: `${k.name} keeps only shiny Pokémon.` };
    const r = await R.pokemon.livingSlot(g, k.dex, bytes, context);
    if (r.error === 'generation') return { why: `${name} is not from a generation ${g} game. Put it in a generation ${g} save first.` };
    if (r.error) return { why: `${k.name} has no slot for ${name}.` };
    return { at: r.slot };
  }
  const holderOf = (k, at) => mons.find(m => m.bank === k.id && indexOf(m) === at);
  let awaited = null;     // the empty living dex slot chosen, `{ bank, at }`, whose Pokémon the pane shows
  let finding = '';       // the words Find greys every other Pokémon by, lowercased, or none

  // WHAT WAITS FOR SAVE, read from the difference. The save's side reads
  // the boxes touched, and is kept until the next change to the save.
  const slotsOf = box => (box === PARTY ? Object.assign(Array(6).fill(null), chosen.open.party())
    : box === DAYCARE ? (chosen.open.daycare()[0]?.slots ?? []).map(x => x?.pokemon ?? null) : chosen.open.box(box));
  const snap = box => slotsOf(box).map((p, n) => (p ? { key: chosen.open.key(box, n), name: nameOf(p) } : null));
  const touch = box => { if (!before.has(box)) before.set(box, snap(box)); };
  let saveMemo = null;
  const edited = () => { saveMemo = null; };
  function saveChanges() {
    if (saveMemo) return saveMemo;
    const was = [];
    const now = [];
    for (const [box, slots] of before) {
      slots.forEach((s, slot) => s && was.push({ ...s, box, slot }));
      snap(box).forEach((s, slot) => s && now.push({ ...s, box, slot, from: editedFrom.get(s.key) ?? s.key }));
    }
    // Each Pokémon now is paired with itself before: where it was, else in
    // its box, else anywhere.
    const pair = same => {
      for (const n of now) {
        if (n.was) continue;
        const w = was.find(x => !x.now && x.key === n.from && same(x, n));
        if (w) { w.now = n; n.was = w; }
      }
    };
    pair((w, n) => w.box === n.box && w.slot === n.slot);
    pair((w, n) => w.box === n.box);
    pair(() => true);
    // In a list, a party or a Game Boy's box, a Pokémon moves up when one
    // before it leaves, which is no move of its own.
    const list = box => box === PARTY || chosen.info.list;
    const renamed = chosen.info.boxes.flatMap((name, box) => (name !== chosen.names[box] ? [[chosen.names[box], name]] : []));
    const edits = now.filter(n => n.was && n.key !== n.was.key);
    const o = optionsOf(chosen.open);
    const options = ['bag', 'trainer', 'dex'].filter(k => o[k] !== chosen.at[k]);
    saveMemo = {
      renamed,
      edits,
      options,
      added: now.filter(n => !n.was),
      out: was.filter(w => !w.now),
      moved: now.filter(n => n.was && (n.was.box !== n.box || (!list(n.box) && n.was.slot !== n.slot))),
      changed: renamed.length > 0 || edits.length > 0 || options.length > 0 || was.some(w => !w.now) || now.some(n => !n.was || n.was.box !== n.box || n.was.slot !== n.slot),
    };
    return saveMemo;
  }
  function bankChanges() {
    const was = new Map(kept.mons.map(m => [m.id, m]));
    const now = new Set(mons.map(m => m.id));
    return {
      banks: banks.some(k => made.has(k.id)) || kept.banks.some(w => inSupabase.has(w.id) && !banks.some(k => k.id === w.id))
        || banks.some(k => { const w = kept.banks.find(x => x.id === k.id); return inSupabase.has(k.id) && (w.name !== k.name || !sameKind(w.dex, k.dex) || w.boxes.some((n, i) => k.boxes[i] !== n)); }),
      added: mons.filter(m => !was.has(m.id)),
      out: kept.mons.filter(m => !now.has(m.id)),
      moved: mons.filter(m => { const w = was.get(m.id); return w && (w.bank !== m.bank || w.box !== m.box || w.slot !== m.slot); }),
    };
  }
  // Each change as a name and what happens to it. A Pokémon that leaves one
  // side and arrives at the other is one change.
  function changes() {
    const s = chosen ? saveChanges() : { added: [], out: [], moved: [], renamed: [], edits: [], options: [], changed: false };
    const b = bankChanges();
    const game = chosen?.game;
    const added = [...b.added];
    const out = [...b.out];
    const lines = [];
    for (const x of s.out) {
      const n = added.findIndex(m => chosen.open.keyOf(m.data, m.context) === x.key);
      lines.push([x.name, n < 0 ? `Released from ${game}` : `${game} to ${bankOf(added.splice(n, 1)[0]).name}`]);
    }
    for (const x of s.added) {
      const row = arrived.get(x.key);
      const n = row ? out.findIndex(m => m.id === row.id) : -1;
      if (n >= 0) lines.push([x.name, `${tradedIn.has(x.key) ? 'Traded from ' : ''}${bankOf(out.splice(n, 1)[0])?.name ?? 'Bank'} to ${game}`]);
      else lines.push([x.name, `Into ${game}`]);
    }
    lines.push(...added.map(m => [nameOf(m.p), `New in ${bankOf(m).name}`]),
      ...out.map(m => [nameOf(m.p), 'Released from the bank']),
      ...b.moved.map(m => {
        const w = kept.mons.find(x => x.id === m.id);
        return [nameOf(m.p), w.bank === m.bank ? `Moved in ${bankOf(m).name}` : `${bankOf(w)?.name ?? 'Bank'} to ${bankOf(m).name}`];
      }),
      ...s.moved.map(x => [x.name, x.box === DAYCARE ? `Into the daycare in ${game}` : x.was.box === DAYCARE ? `Out of the daycare in ${game}` : `Moved in ${game}`]),
      ...s.edits.map(x => [x.name, `Edited in ${game}`]));
    const OPTION = { bag: 'Bag', trainer: 'Trainer', dex: 'Pokédex' };
    lines.push(...s.options.map(k => [OPTION[k], `Changed in ${game}`]));
    lines.push(...s.renamed.map(([was, now]) => [`${was} to ${now}`, `Box renamed in ${game}`]));
    for (const k of banks) {
      const w = inSupabase.has(k.id) ? kept.banks.find(x => x.id === k.id) : null;
      if (!w) { if (made.has(k.id)) lines.push([k.name, k.dex ? 'New living dex' : 'New bank']); continue; }
      if (w.name !== k.name) lines.push([`${w.name} to ${k.name}`, 'Bank renamed']);
      if (!sameKind(w.dex, k.dex)) lines.push([k.name, 'Living dex switches changed']);
      w.boxes.forEach((name, i) => { if (k.boxes[i] !== undefined && k.boxes[i] !== name) lines.push([`${name} to ${k.boxes[i]}`, `Box renamed in ${k.name}`]); });
    }
    for (const w of kept.banks) if (inSupabase.has(w.id) && !banks.some(k => k.id === w.id)) lines.push([w.name, 'Bank deleted']);
    if (s.changed && !s.added.length && !s.out.length && !s.moved.length && !s.renamed.length && !s.edits.length && !s.options.length) lines.push(['A box', `In a new order in ${game}`]);
    return { lines, saveChanged: s.changed, bank: b, dirty: lines.length > 0 };
  }

  // THE PROFILE at the left: a field naming the save open, the game's
  // cover beside the game's name over the save's, whose menu lists the
  // saves of every game in `listed` that has one, the one open ticked;
  // under it the trainer. A game's cover is made once and kept, so the
  // field drawn again does not fetch or fade it in again.
  const covers = new Map();
  const savesOf = game => saves.filter(s => s.game === game);
  // What a save is called: its game, and its name in the Save list where
  // its game has more than one.
  const titleOf = s => (savesOf(s.game).length > 1 ? `${s.game}, ${s.name}` : s.game);
  function drawProfile() {
    const pick = $('games-pk-pick');
    pick.hidden = !chosen;
    pick.disabled = !chosen;
    if (!chosen) { drawTrainer(); return; }
    const entry = listed.find(x => x.game === chosen.game)?.entry;
    if (entry && !covers.has(chosen.game)) covers.set(chosen.game, R.cover(entry, 'games-cover-art'));
    $('games-pk-pick-cover').replaceChildren(...(covers.has(chosen.game) ? [covers.get(chosen.game)] : []));
    $('games-pk-pick-game').textContent = chosen.game;
    pick.setAttribute('aria-label', `Save open: ${chosen.game}, ${chosen.name}`);
    drawTrainer();
  }
  // The menu of saves, a group under a heading for each generation, its
  // games in the order they came out, a game's one in use then its cards
  // out. Each save is a row of its game's cover beside the game's name over
  // the save's, its trainer and the time played; the open one is ticked,
  // and one the engine cannot read is listed and cannot be chosen.
  function openSavesMenu(trigger) {
    const menu = $('games-pk-box-menu');
    if (window.Rux.menu.isOpen(menu) && menu.dataset.side === 'saves') { window.Rux.menu.close(menu); return; }
    menu.dataset.side = 'saves';
    menu.classList.add('rux--menu--with-selectable-items', 'rux--menu--lg');
    menu.setAttribute('aria-label', 'Saves');
    const row = x => {
      const li = menuItem(menu, '', () => { if (x !== chosen) choose(x); }, { off: !x.open });
      li.setAttribute('role', 'menuitemradio');
      li.setAttribute('aria-checked', String(x === chosen));
      if (x === chosen) li.firstChild.append(icon('#i-checkmark', 16));
      const entry = listed.find(l => l.game === x.game)?.entry;
      const art = el('span', 'games-pk-save-row__cover');
      if (entry) art.append(R.cover(entry, 'games-cover-art'));
      const words = el('span', 'games-pk-save-row__words');
      const about = el('span', 'games-pk-save-row__save', x.open ? `${x.name} · ${x.open.trainer().name} · ${time(x.info)}` : `${x.name} · Not readable`);
      about.title = about.textContent;
      words.append(el('span', 'games-pk-save-row__game', x.game), about);
      const label = li.querySelector('.rux--menu-item__label');
      label.classList.add('games-pk-save-row');
      label.append(art, words);
      return li;
    };
    const line = () => Object.assign(el('li', 'rux--menu-item-divider'), { role: 'separator' });
    menu.replaceChildren(...GENERATIONS.map((games, n) => [`Generation ${n + 1}`, games.flatMap(savesOf)]).filter(([, here]) => here.length)
      .flatMap(([name, here], n) => {
        const head = el('li', 'games-pk-menu-h', name);
        head.setAttribute('role', 'presentation');
        const group = el('li', 'rux--menu-item-group');
        group.setAttribute('role', 'none');
        const list = el('ul');
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', name);
        list.append(...here.map(row));
        group.append(list);
        return [...(n ? [line()] : []), head, group];
      }));
    // As wide as the field at least, as a dropdown's list is, and 20rem,
    // so a save's name and its trainer read whole.
    menu.style.minInlineSize = `max(${trigger.offsetWidth}px, 20rem)`;
    menu.addEventListener('rux:menu-closed', () => {
      menu.style.removeProperty('min-inline-size');
      menu.classList.remove('rux--menu--lg');
    }, { once: true });
    window.Rux.menu.open(menu, trigger);
  }
  $('games-pk-pick').addEventListener('click', e => openSavesMenu(e.currentTarget));
  const narrow = window.matchMedia('(max-width: 55.98rem)');
  narrow.addEventListener('change', () => { if (chosen) { drawMon(); drawTrainer(); } });
  // The banks' menu, from the bank's name at the head of its box: the
  // banks, then the living dexes, the one shown ticked, then New bank.
  function openBanksMenu(trigger) {
    const menu = $('games-pk-box-menu');
    if (window.Rux.menu.isOpen(menu) && menu.dataset.side === 'banks') { window.Rux.menu.close(menu); return; }
    menu.dataset.side = 'banks';
    menu.classList.add('rux--menu--with-selectable-items');
    menu.setAttribute('aria-label', 'Banks');
    const row = k => {
      const li = menuItem(menu, k.name, () => { if (k !== bank) { bank = k; bankBox = 0; awaited = null; repick('bank'); draw(); } });
      li.setAttribute('role', 'menuitemradio');
      li.setAttribute('aria-checked', String(k === bank));
      if (k === bank) li.firstChild.append(icon('#i-checkmark', 16));
      return li;
    };
    const line = () => Object.assign(el('li', 'rux--menu-item-divider'), { role: 'separator' });
    const free = banks.filter(k => !k.dex && !k.field);
    const dexes = banks.filter(k => k.dex);
    menu.replaceChildren(...free.map(row), ...(dexes.length ? [line(), ...dexes.map(row)] : []), line(), menuItem(menu, 'New bank', () => openKind()));
    menu.style.minInlineSize = `${trigger.offsetWidth}px`;
    menu.addEventListener('rux:menu-closed', () => menu.style.removeProperty('min-inline-size'), { once: true });
    window.Rux.menu.open(menu, trigger);
  }
  $('games-pk-bank-pick').addEventListener('click', e => openBanksMenu(e.currentTarget));

  // THE BOXES SHOWN. A slot that holds a Pokémon is a button, dragged from
  // unless the game locks it. One changed since the
  // last Save has a dot. The chosen ones are ringed: a click chooses one,
  // and with ⌘, Ctrl or Shift held it adds one to those chosen or takes it
  // out, so a group moves together.
  const canTake = side => bankSide(side) || (Boolean(chosen) && (side !== 'daycare' || daycareMoves(chosen)));
  // Whether a bank's Pokémon can go to the open save, asked of the engine
  // once for each Pokémon and save.
  const fits = new WeakMap();
  const goesIn = row => {
    if (!chosen?.open) return true;
    const asked = fits.get(row);
    if (asked?.save === chosen) return asked.ok;
    const ok = !chosen.open.preview(row.data, row.context).error;
    fits.set(row, { save: chosen, ok });
    return ok;
  };
  let group = new Set();  // the chosen slots, all on picked's side
  const chosenSlots = () => (picked ? [...group].filter(n => pokemonAt({ side: picked.side, slot: n })).sort((a, b) => a - b) : []);
  const isChosen = (side, n) => picked?.side === side && group.has(n);
  function slotOf(side, item, n, fresh) {
    const p = bankSide(side) ? item?.p : item;
    const li = el('li');
    const waits = !p && side === 'bank' && bank.dex ? slotsOfDex(bank)[bankBox * BANK_SLOTS + n] : null;
    if (waits) {
      // An empty living dex slot shows the Pokémon it waits for, greyed.
      const gap = el('button', 'games-pk-slot games-pk-slot--empty games-pk-slot--awaited');
      gap.type = 'button';
      gap.dataset.side = side;
      gap.dataset.slot = n;
      const at = bankBox * BANK_SLOTS + n;
      gap.setAttribute('aria-pressed', String(awaited?.bank === bank.id && awaited.at === at));
      const words = `${slotName(waits)}, not held yet`;
      gap.setAttribute('aria-label', words);
      gap.title = words;
      gap.append(face({ ...waits, form: waits.form ?? 0, shiny: bank.dex.shiny }, () => el('span', 'games-pk-slot__name', slotName(waits))));
      gap.addEventListener('click', () => (awaited?.bank === bank.id && awaited.at === at ? unpick() : wait(at)));
      li.append(gap);
      return li;
    }
    if (!p) {
      const gap = el('span', 'games-pk-slot games-pk-slot--empty');
      gap.dataset.side = side;
      gap.dataset.slot = n;
      li.append(gap);
      return li;
    }
    const b = el('button', `games-pk-slot${fresh ? ' games-pk-slot--new' : ''}`);
    b.type = 'button';
    b.dataset.side = side;
    b.dataset.slot = n;
    b.classList.toggle('games-pk-slot--grab', Boolean(canTake(side) && !p.locked));
    b.setAttribute('aria-pressed', String(isChosen(side, n)));
    // A bank's Pokémon the open save cannot take is marked at its other corner.
    const stays = bankSide(side) && !goesIn(item);
    // While Find has words, a Pokémon they do not match is greyed.
    const lost = Boolean(finding) && matchOf(finding, p, () => (bankSide(side) ? item.facts?.moves : chosen.open.detail(boxOf(side), n).moves) ?? []) === undefined;
    const said = `${nameOf(p)}${p.egg ? '' : `, level ${p.level}`}${p.legal ? '' : ', not accepted by the games'}${stays ? `, cannot go to ${chosen.game}` : ''}${lost ? `, not found for “${finding}”` : ''}${fresh ? ', not saved yet' : ''}`;
    b.setAttribute('aria-label', said);
    b.title = said;
    b.classList.toggle('games-pk-slot--stays', stays);
    b.classList.toggle('games-pk-slot--lost', lost);
    b.append(face(p, () => el('span', 'games-pk-slot__name', nameOf(p))));
    if (!p.legal) { const mark = icon('#i-warning--alt--filled'); mark.setAttribute('class', 'games-pk-slot__mark'); b.append(mark); }
    if (stays) { const mark = icon('#m-block'); mark.setAttribute('class', 'games-pk-slot__mark games-pk-slot__mark--stays'); b.append(mark); }
    b.addEventListener('click', e => {
      const add = e.metaKey || e.ctrlKey || e.shiftKey;
      if (!add && isChosen(side, n) && group.size === 1) unpick();
      else pick(side, n, add);
    });
    li.append(b);
    return li;
  }
  // An egg waiting at the daycare, made by the game as it is collected
  // there, so it is shown and not picked.
  function eggWaiting() {
    const li = el('li');
    const words = 'An egg waits at the daycare. Collect it in the game.';
    const egg = el('span', 'games-pk-slot');
    egg.setAttribute('role', 'img');
    egg.setAttribute('aria-label', words);
    egg.title = words;
    egg.append(face({ species: 0, form: 0, egg: true, shiny: false }, () => el('span', 'games-pk-slot__name', 'Egg')));
    li.append(egg);
    return li;
  }
  function drawBox(side, name, owner, fresh) {
    const list = shown[side];
    $(`games-pk-${side}-owner`).textContent = owner;
    $(`games-pk-${side}-name`).textContent = name;
    // A living dex's head counts the whole dex, and only what the games accept.
    const dex = side === 'bank' && bank.dex;
    const count = $(`games-pk-${side}-count`);
    count.textContent = dex ? `${counted(bank)} of ${slotsOfDex(bank).length}` : `${list.filter(Boolean).length} of ${list.length}`;
    count.title = dex ? 'Pokémon the games accept, of the whole living dex' : '';
    $(`games-pk-${side}-grid`).replaceChildren(...list.map((item, n) => slotOf(side, item, n, fresh(item, n))));
  }

  // THE FIELD'S GROUND is FireRed's, as the nightly scan keeps it from
  // pret's copy of the game: a sheet of 8 by 8 tiles in sixteen shades,
  // the palette they are painted in, and the squares of 16 by 16 the
  // tiles make, each two layers of four tiles, a tile flipped as its
  // square says, the upper layer's first colour clear. The squares used
  // are named by their number among FireRed's: mown grass, with tufts or
  // without; tall grass; the flower, whose four tiles from 508 are drawn
  // from its five frames in turn; a wide tree, two squares by two; and a
  // thin one, a square wide. Until every file is kept the field keeps its
  // drawn grass.
  const GROUND = { grass: 8, tufts: [1, 9], tall: 13, flower: 4, tree: [[14, 15], [36, 37]], thin: [19, 35], flowerTiles: 508 };
  const FIELD_FILES = ['field_tiles.png', 'field_palette.pal', 'field_squares.bin', ...[0, 1, 2, 3, 4].map(n => `field_flower_${n}.png`), 'field_tall_grass.png'];
  let ground = null;      // FireRed's pieces once read
  let groundAsked = false;
  const fieldBytes = async name => {
    const sha1 = pictures.get(`pokemon/${name.replace(/\.[^.]+$/, '')}`);
    if (!sha1) throw new Error(`Supabase holds no ${name}.`);
    return new Uint8Array(await (await fetch(await R.data.pictureUrl(sha1))).arrayBuffer());
  };
  // A picture of sixteen colours as the place of each pixel's colour in its
  // own list, read from its PLTE chunk, since a browser hands back colours.
  async function shadesOf(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const place = new Map();
    for (let at = 8; at + 8 <= bytes.length; at += view.getUint32(at) + 12) {
      if (String.fromCharCode(...bytes.subarray(at + 4, at + 8)) !== 'PLTE') continue;
      for (let i = 0; i < view.getUint32(at) / 3; i += 1) {
        const rgb = (bytes[at + 8 + i * 3] << 16) | (bytes[at + 9 + i * 3] << 8) | bytes[at + 10 + i * 3];
        if (!place.has(rgb)) place.set(rgb, i);
      }
      break;
    }
    const img = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d');
    c.drawImage(img, 0, 0);
    const px = c.getImageData(0, 0, img.width, img.height).data;
    const shades = new Uint8Array(img.width * img.height);
    for (let i = 0; i < shades.length; i += 1) shades[i] = place.get((px[i * 4] << 16) | (px[i * 4 + 1] << 8) | px[i * 4 + 2]) ?? 0;
    return { w: img.width, shades };
  }
  async function readGround() {
    const [tilesPng, pal, squares, ...rest] = await Promise.all(FIELD_FILES.map(fieldBytes));
    const tiles = await shadesOf(tilesPng);
    const flowers = await Promise.all(rest.slice(0, 5).map(shadesOf));
    const colours = new TextDecoder().decode(pal).trim().split(/\s+/).slice(3).map(Number);
    const view = new DataView(squares.buffer, squares.byteOffset, squares.byteLength);
    // One square, as the four channels of 16 by 16 pixels, the flower's
    // tiles from `frame` where one is given.
    const square = (n, frame) => {
      const out = new ImageData(16, 16);
      for (let k = 0; k < 8; k += 1) {
        const t = view.getUint16(n * 16 + k * 2, true);
        const tile = t & 0x3ff;
        const flip = [(t >> 10) & 1, (t >> 11) & 1];
        const flower = frame != null && tile >= GROUND.flowerTiles && tile < GROUND.flowerTiles + 4 ? tile - GROUND.flowerTiles : -1;
        if (tile >= tiles.shades.length / 64 && flower < 0) continue;
        for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) {
          const u = flip[0] ? 7 - x : x;
          const v = flip[1] ? 7 - y : y;
          const shade = flower >= 0
            ? flowers[frame].shades[((flower >> 1) * 8 + v) * 16 + (flower & 1) * 8 + u]
            : tiles.shades[((tile >> 4) * 8 + v) * tiles.w + (tile & 15) * 8 + u];
          if (!shade && k >= 4) continue;
          const at = (((k & 2) * 4 + y) * 16 + (k & 1) * 8 + x) * 4;
          out.data.set([colours[shade * 3], colours[shade * 3 + 1], colours[shade * 3 + 2], 255], at);
        }
      }
      return out;
    };
    const tall = await createImageBitmap(new Blob([rest[5]], { type: 'image/png' }));
    const sheet = new OffscreenCanvas(16, 80);
    sheet.getContext('2d').drawImage(tall, 0, 0);
    const flowerStrip = new OffscreenCanvas(16, 80);
    for (let f = 0; f < 5; f += 1) flowerStrip.getContext('2d').putImageData(square(GROUND.flower, f), 0, f * 16);
    const url = async canvas => URL.createObjectURL(await canvas.convertToBlob());
    return { square, tallUrl: await url(sheet), flowerUrl: await url(flowerStrip), laid: null };
  }
  // The ground laid for the grass's size, the same for the same size: a
  // row of trees along the top, mown grass with a tuft here and there, a
  // patch of tall grass and a few flowers, placed by a fixed seed.
  function layGround(size) {
    const cols = Math.ceil(size.w / 16);
    const rows = Math.ceil(size.h / 16);
    const at = Array.from({ length: rows }, () => new Array(cols).fill(GROUND.grass));
    let seed = cols * 977 + rows;
    const next = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % Math.max(1, n); };
    for (let y = 2; y < rows; y += 1) for (let x = 0; x < cols; x += 1) if (!next(5)) at[y][x] = GROUND.tufts[next(2)];
    for (let x = 0; x + 1 < cols; x += 2) [at[0][x], at[0][x + 1], at[1][x], at[1][x + 1]] = [...GROUND.tree[0], ...GROUND.tree[1]];
    if (cols % 2) [at[0][cols - 1], at[1][cols - 1]] = GROUND.thin;
    const tall = new Set();
    if (rows >= 7 && cols >= 6) {
      const w = Math.min(6, Math.floor(cols / 3));
      const left = 1 + next(cols - w - 1);
      const top = 3 + next(rows - 6);
      for (let y = top; y < top + 3; y += 1) for (let x = left; x < left + w; x += 1) { at[y][x] = GROUND.tall; tall.add(`${x},${y}`); }
    }
    const flowers = [];
    for (let n = Math.max(2, Math.floor((cols * rows) / 45)); n > 0; n -= 1) {
      const x = next(cols);
      const y = 2 + next(rows - 2);
      if (at[y][x] === GROUND.tall || at[y][x] === GROUND.flower) continue;
      at[y][x] = GROUND.flower;
      flowers.push({ x, y });
    }
    return { size, cols, rows, at, tall, flowers };
  }
  // The ground as the grass's picture, its flowers each a list item over
  // their square swaying in their five frames, and its tall grass.
  async function paintGround(laid) {
    const canvas = new OffscreenCanvas(laid.cols * 16, laid.rows * 16);
    const c = canvas.getContext('2d');
    const made = new Map();
    laid.at.forEach((row, y) => row.forEach((n, x) => {
      if (!made.has(n)) made.set(n, ground.square(n, n === GROUND.flower ? 0 : null));
      c.putImageData(made.get(n), x * 16, y * 16);
    }));
    return URL.createObjectURL(await canvas.convertToBlob());
  }
  function drawGround(grass, size) {
    if (!ground && !groundAsked && FIELD_FILES.every(n => pictures.has(`pokemon/${n.replace(/\.[^.]+$/, '')}`))) {
      groundAsked = true;
      readGround().then(read => { ground = read; drawField(); }, error => console.warn('The field keeps its drawn grass:', error));
    }
    if (!ground || (ground.laid && ground.laid.size.w === size.w && ground.laid.size.h === size.h)) return;
    const laid = layGround(size);
    ground.laid = laid;
    paintGround(laid).then(url => {
      if (ground.laid !== laid) return;
      grass.classList.add('games-pk-field__grass--ground');
      grass.style.setProperty('--games-pk-ground', `url("${url}")`);
      grass.style.setProperty('--games-pk-tall', `url("${ground.tallUrl}")`);
      grass.style.setProperty('--games-pk-flower', `url("${ground.flowerUrl}")`);
      grass.style.setProperty('--games-pk-ground-w', laid.cols * 16);
      grass.style.setProperty('--games-pk-ground-h', laid.rows * 16);
      grass.querySelectorAll('.games-pk-field__flower').forEach(n => n.remove());
      grass.prepend(...laid.flowers.map(f => {
        const li = el('li', 'games-pk-field__flower');
        li.setAttribute('aria-hidden', 'true');
        li.style.setProperty('--x', f.x * 16);
        li.style.setProperty('--y', f.y * 16);
        return li;
      }));
      for (const li of grass.querySelectorAll('.games-pk-roam')) settle(li);
    });
  }
  // The run of tall grass under a Pokémon's feet, in whole squares, where
  // the square its feet are at least halfway into is tall grass, so the
  // grass, in line with the ground's squares, covers half a square of it
  // or more; its feet are its picture's foot, above its button's padding.
  function tallUnder(li, at) {
    const laid = ground?.laid;
    if (!laid) return null;
    const wide = li.offsetWidth / unit();
    const feet = at.y - parseFloat(getComputedStyle(li.firstChild).paddingBottom) / unit();
    const y = Math.floor((feet - 8) / 16);
    const mid = Math.floor((at.x + wide / 2) / 16);
    if (!laid.tall.has(`${mid},${y}`)) return null;
    let from = mid;
    let to = mid;
    while (from > Math.floor(at.x / 16) && laid.tall.has(`${from - 1},${y}`)) from -= 1;
    while (to < Math.floor((at.x + wide - 1) / 16) && laid.tall.has(`${to + 1},${y}`)) to += 1;
    return { from, to, y };
  }
  // Tall grass stands over the lower part of a Pokémon in it, in line with
  // the ground's squares, and shakes in its five frames as one steps into
  // a square of it, at the game's pace of a sixth of a second a frame.
  const lastSquare = new Map();
  function grassOver(li, at) {
    const run = tallUnder(li, at);
    let tuft = li.querySelector('.games-pk-roam__grass');
    const key = run ? `${Math.floor(at.x / 16)},${run.y}` : '';
    const was = lastSquare.get(li.dataset.id);
    lastSquare.set(li.dataset.id, key);
    if (!run) { tuft?.remove(); return; }
    if (!tuft) {
      tuft = el('span', 'games-pk-roam__grass');
      tuft.setAttribute('aria-hidden', 'true');
      li.append(tuft);
    }
    tuft.style.setProperty('--gx', run.from * 16 - at.x);
    tuft.style.setProperty('--gy', (run.y + 1) * 16 - at.y);
    tuft.style.setProperty('--gw', (run.to - run.from + 1) * 16);
    if (was === undefined || was === key || calm.matches) return;
    [1, 2, 3, 4, 0].forEach((frame, n) => setTimeout(() => tuft.style.setProperty('--frame', frame), n * 167));
  }

  // THE FIELD'S POKÉMON stand about in its grass, each a slot's button
  // with no well, at a place kept on the page for each by its id: where
  // it was let go, else a place its id picks, so the field opens the same
  // each time. A place is whole art pixels, `x` its left and `y` its feet,
  // so a picture stays sharp wherever it stands; one further down stands
  // in front. Where the open save cannot take one it has the block mark,
  // and where the living dex shown lacks it, a "!" over its head.
  const spots = new Map();
  let dropAt = null;      // where in the field the Pokémon dragged in were let go
  let fieldFresh = () => false;
  const grassOf = () => $('games-pk-field-grid');
  const unit = () => parseFloat(getComputedStyle(grassOf()).getPropertyValue('--games-pk-px')) || 1;
  const grassSize = () => { const r = grassOf().getBoundingClientRect(); const u = unit(); return { w: Math.floor(r.width / u), h: Math.floor(r.height / u) }; };
  const seedOf = id => [...id].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
  // A place kept inside the grass: its feet clear of the trees' row, or a
  // small Pokémon's height down on the drawn grass, so one stands where it
  // is let go; its left a typical Pokémon's width from the right edge.
  const inGrass = (at, size) => ({ ...at,
    x: Math.max(0, Math.min(at.x, size.w - 28)),
    y: Math.max(ground?.laid ? 40 : 24, Math.min(at.y, size.h - 2)) });
  function spotOf(row, size) {
    let at = spots.get(row.id);
    if (!at && dropAt) {
      // The first let go stands centred where the pointer let go, as its
      // picture followed it there; any with it stand about it.
      const n = dropAt.n++;
      at = { x: dropAt.cx, y: dropAt.cy, cx: dropAt.cx + (n ? ((n * 13) % 32) - 16 : 0), cy: dropAt.cy + (n ? ((n * 7) % 12) - 6 : 0), face: 1 };
      landing.add(row.id);
      spots.set(row.id, at);
      return at;
    }
    if (!at) {
      const h = seedOf(row.id);
      at = { x: h % Math.max(1, size.w - 28), y: Math.ceil(size.h / 2) + ((h >>> 12) % Math.max(1, Math.floor(size.h / 2) - 2)), face: h & 1 ? 1 : -1 };
    }
    at = inGrass(at, size);
    spots.set(row.id, at);
    return at;
  }
  const stand = (li, at) => {
    li.style.setProperty('--x', at.x);
    li.style.setProperty('--y', at.y);
    li.style.setProperty('--face', at.face);
    li.style.zIndex = at.y;
    grassOver(li, at);
  };
  // Whether a field's Pokémon fills an empty slot of the living dex shown,
  // asked of the engine once for each Pokémon and living dex.
  const fills = new WeakMap();
  function fillsDex(row) {
    if (!bank.dex) return false;
    const asked = fills.get(row);
    if (asked?.bank === bank && asked.data === row.data) return asked.at != null && !holderOf(bank, asked.at);
    if (asked?.bank === bank) return false;
    const k = bank;
    fills.set(row, { bank: k, data: null });
    dexPlace(k, row.data, row.context, row.p).then(r => {
      fills.set(row, { bank: k, data: row.data, at: r.at ?? null });
      if (!dragging && bank === k) drawField();
    });
    return false;
  }
  function drawField() {
    const grass = grassOf();
    $('games-pk-field-name').textContent = field.name;
    $('games-pk-field-count').textContent = `${shown.field.filter(Boolean).length} of ${BANK_SLOTS}`;
    const size = grassSize();
    drawGround(grass, size);
    grass.querySelectorAll('.games-pk-roam').forEach(n => n.remove());
    grass.append(...shown.field.flatMap((row, n) => {
      if (!row) return [];
      const li = slotOf('field', row, n, fieldFresh(row));
      li.className = 'games-pk-roam';
      li.dataset.id = row.id;
      const b = li.firstChild;
      b.classList.add('games-pk-roam__mon');
      b.addEventListener('click', () => hop(li));
      if (fillsDex(row)) {
        const seen = el('span', 'games-pk-roam__seen', '!');
        seen.setAttribute('aria-hidden', 'true');
        b.append(seen);
        b.setAttribute('aria-label', `${b.getAttribute('aria-label')}, missing from ${bank.name}`);
        b.title = b.getAttribute('aria-label');
      }
      spotOf(row, size);
      return [li];
    }));
    // Stood once in the grass, where their width is known for the tall
    // grass over them, and again as each picture arrives.
    for (const li of grass.querySelectorAll('.games-pk-roam')) settle(li);
  }
  // Let go in the field: a field's Pokémon moves to where it was let go,
  // and those from elsewhere come in around there.
  function toField(to) {
    const r = grassOf().getBoundingClientRect();
    const u = unit();
    const cx = Math.round((to.x - r.left) / u);
    const cy = Math.round((to.y - r.top) / u);
    if (picked?.side === 'field') {
      const row = shown.field[picked.slot];
      spots.set(row.id, { ...spots.get(row.id), cx, cy });
      landing.add(row.id);
      drawField();
      return;
    }
    dropAt = { cx, cy, n: 0 };
    move('field', to.slot);
    dropAt = null;
  }
  // A place given by its middle, as where a Pokémon was let go, made its
  // left and feet once its picture's size is known, and the Pokémon stood
  // there, dropping into place where it was just let go.
  const landing = new Set();
  function settle(li) {
    let at = spots.get(li.dataset.id);
    if (!at) return;
    if (at.cx != null) {
      const img = li.querySelector('img');
      const u = unit();
      const pad = parseFloat(getComputedStyle(li.firstChild).paddingLeft) / u;
      const size = img ? (img.naturalWidth ? { w: img.naturalWidth + 2 * pad, h: img.naturalHeight + 2 * pad } : null) : { w: li.offsetWidth / u, h: li.offsetHeight / u };
      if (!size) { stand(li, at); return; }
      at = inGrass({ x: Math.round(at.cx - size.w / 2), y: Math.round(at.cy + size.h / 2), face: at.face }, grassSize());
      spots.set(li.dataset.id, at);
    }
    stand(li, at);
    if (landing.delete(li.dataset.id) && !calm.matches) flick(li, 'games-pk-roam--drop', 330);
  }
  // THE FIELD ALIVE: now and then a Pokémon bobs an art pixel, as box
  // icons do in the games, or walks a short way, turned to face where it
  // goes, an art pixel a step with a bob every few steps; two walk at
  // most. A step is whole art pixels, so the pictures stay sharp. Carbon
  // has no motion for a creature, so these times are the page's own:
  // slow enough to read as calm. Where motion is reduced they stand still.
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const walking = new Set();
  const rosterOf = id => grassOf().querySelector(`[data-id="${id}"]`);
  const flick = (li, cls, ms) => { li.classList.add(cls); setTimeout(() => li.classList.remove(cls), ms); };
  const hop = li => { if (!calm.matches) flick(li, 'games-pk-roam--hop', 160); };
  function walk(id) {
    const size = grassSize();
    const from = spots.get(id);
    const goal = inGrass({ x: from.x + Math.round((Math.random() - 0.5) * 80), y: from.y + Math.round((Math.random() - 0.5) * 12) }, size);
    if (goal.x === from.x) return;
    walking.add(id);
    let steps = 0;
    const step = setInterval(() => {
      const at = spots.get(id);
      const li = rosterOf(id);
      if (!at || !li || calm.matches || dragging || (at.x === goal.x && at.y === goal.y)) { clearInterval(step); walking.delete(id); return; }
      steps += 1;
      const next = { x: at.x + Math.sign(goal.x - at.x), y: steps % 3 ? at.y : at.y + Math.sign(goal.y - at.y), face: goal.x > from.x ? -1 : 1 };
      spots.set(id, next);
      stand(li, next);
      if (steps % 4 === 0) flick(li, 'games-pk-roam--bob', 90);
    }, 90);
  }
  setInterval(() => {
    if (calm.matches || document.hidden || dragging || held) return;
    const all = [...grassOf().querySelectorAll('.games-pk-roam')];
    if (!all.length) return;
    const li = all[Math.floor(Math.random() * all.length)];
    const id = li.dataset.id;
    if (walking.has(id)) return;
    if (walking.size >= 2 || Math.random() < 0.65) flick(li, 'games-pk-roam--bob', 180);
    else walk(id);
  }, 900);
  // The field's options: every Pokémon in it dropped into a box shown, in
  // order, or all of them chosen.
  function openFieldMenu(trigger) {
    const menu = $('games-pk-box-menu');
    if (window.Rux.menu.isOpen(menu) && menu.dataset.side === 'field') { window.Rux.menu.close(menu); return; }
    menu.dataset.side = 'field';
    menu.classList.remove('rux--menu--with-selectable-items');
    const empty = !shown.field.some(Boolean);
    const dropAll = to => () => { chooseAll('field'); move(to, 0); };
    menu.setAttribute('aria-label', field.name);
    menu.replaceChildren(
      menuItem(menu, `Drop all into ${bank.name}, ${bank.boxes[bankBox]}`, dropAll('bank'), { off: empty }),
      menuItem(menu, chosen ? `Drop all into ${chosen.game}, ${chosen.info.boxes[stop]}` : 'Drop all into a save', dropAll('save'), { off: empty || !chosen }),
      menuItem(menu, 'Choose all in the field', () => chooseAll('field'), { off: empty }));
    window.Rux.menu.open(menu, trigger);
  }
  $('games-pk-field-more').addEventListener('click', e => openFieldMenu(e.currentTarget));
  // The field's places follow its width as the window's changes.
  new ResizeObserver(() => { if (field && !dragging) drawField(); }).observe($('games-pk-field-grid'));
  $('games-pk-field-grid').addEventListener('load', e => {
    const li = e.target.closest?.('.games-pk-roam');
    if (li) settle(li);
  }, true);

  function draw() {
    shown.bank = Array(BANK_SLOTS).fill(null);
    for (const m of mons) if (m.bank === bank.id && m.box === bankBox) shown.bank[m.slot] = m;
    shown.field = Array(BANK_SLOTS).fill(null);
    for (const m of mons) if (m.bank === field.id) shown.field[m.slot] = m;
    // The party is six places, however many it holds.
    shown.save = chosen ? slotsOf(stop) : [];
    shown.party = chosen?.info.party ? slotsOf(PARTY) : [];
    // The daycare, where the game has one; only Omega Ruby and Alpha
    // Sapphire keep a second, and the page lists neither.
    const care = chosen?.open.daycare()[0] ?? null;
    shown.daycare = care ? slotsOf(DAYCARE) : [];
    // An awaited slot stays chosen while it is shown and still empty.
    if (awaited && (awaited.bank !== bank.id || Math.floor(awaited.at / BANK_SLOTS) !== bankBox || holderOf(bank, awaited.at))) awaited = null;
    // A chosen Pokémon that is no longer there gives way to the first that
    // is; with none chosen, a save chosen shows its trainer card.
    // On a phone a save with nothing chosen shows its trainer in the strip.
    if (!awaited && (picked ? !pokemonAt(picked) : !chosen || !narrow.matches)) repick(chosen ? 'party' : 'bank');
    if (picked) group = new Set([picked.slot, ...[...group].filter(n => shown[picked.side][n])]);
    const c = changes();
    const newInBank = new Set([...c.bank.added, ...c.bank.moved].map(m => m.id));
    drawBox('bank', bank.boxes[bankBox], bank.name, m => Boolean(m && newInBank.has(m.id)));
    fieldFresh = m => newInBank.has(m.id);
    drawField();
    $('games-pk-save-grid').closest('section').hidden = !chosen;
    $('games-pk-party').hidden = !shown.party.length;
    if (chosen) {
      const s = saveChanges();
      const newInSave = new Set([...s.added, ...s.moved, ...s.edits].map(x => `${x.box}/${x.slot}`));
      // The profile names the save, so the box's head names its game alone.
      drawBox('save', chosen.info.boxes[stop], chosen.game, (p, n) => newInSave.has(`${stop}/${n}`));
      $('games-pk-party-count').textContent = `${shown.party.filter(Boolean).length} of ${shown.party.length}`;
      $('games-pk-party-grid').replaceChildren(...shown.party.map((p, n) => slotOf('party', p, n, newInSave.has(`${PARTY}/${n}`))));
    }
    $('games-pk-daycare').hidden = !care;
    if (care) {
      const s = saveChanges();
      const newInSave = new Set([...s.added, ...s.moved].map(x => `${x.box}/${x.slot}`));
      const grid = $('games-pk-daycare-grid');
      grid.style.setProperty('--games-pk-daycare-slots', shown.daycare.length + (care.egg ? 1 : 0));
      $('games-pk-daycare-count').textContent = `${shown.daycare.filter(Boolean).length} of ${shown.daycare.length}`;
      grid.replaceChildren(...shown.daycare.map((p, n) => slotOf('daycare', p, n, newInSave.has(`${DAYCARE}/${n}`))),
        ...(care.egg ? [eggWaiting()] : []));
    }
    drawFoot(c);
    drawMon();
  }

  // The first Pokémon of a side's box is chosen, else the other side's.
  function repick(side) {
    const holds = s => mons.filter(m => m.bank === bankFor(s).id && m.box === boxFor(s)).map(m => m.slot);
    const first = s => (bankSide(s) ? (holds(s).length ? Math.min(...holds(s)) : -1)
      : !chosen || (s === 'party' && !chosen.info.party) ? -1 : slotsOf(boxOf(s)).findIndex(Boolean));
    const order = [side, ...['party', 'save', 'bank', 'field'].filter(s => s !== side)];
    const found = order.find(s => first(s) >= 0);
    picked = found ? { side: found, slot: first(found) } : null;
    group = new Set(picked ? [picked.slot] : []);
    awaited = null;
  }
  function show(to) { stop = to; repick('save'); draw(); }
  const stepSave = by => {
    const stops = [...chosen.info.boxes.keys()];
    show(stops[(stops.indexOf(stop) + by + stops.length) % stops.length]);
  };
  const stepBank = by => toBank((bankBox + by + bank.boxes.length) % bank.boxes.length);
  const toBank = n => { bankBox = n; awaited = null; repick('bank'); draw(); };
  // A box's name opens the list of its side's boxes, each with how many it
  // holds, the one shown ticked, so any box is one choice away.
  function openBoxesMenu(side, trigger) {
    const menu = $('games-pk-box-menu');
    const key = `${side}-boxes`;
    if (window.Rux.menu.isOpen(menu) && menu.dataset.side === key) { window.Rux.menu.close(menu); return; }
    menu.dataset.side = key;
    menu.classList.add('rux--menu--with-selectable-items');
    menu.setAttribute('aria-label', 'Boxes');
    const inBank = side === 'bank';
    const names = inBank ? bank.boxes : chosen.info.boxes;
    const now = inBank ? bankBox : stop;
    const held = n => (inBank ? [mons.filter(m => m.bank === bank.id && m.box === n).length, BANK_SLOTS]
      : (box => [box.filter(Boolean).length, box.length])(slotsOf(n)));
    // While Find has words, how many in each box they match.
    const hits = n => (inBank
      ? mons.filter(m => m.bank === bank.id && m.box === n && matchOf(finding, m.p, () => m.facts?.moves ?? []) !== undefined).length
      : slotsOf(n).filter((p, slot) => p && matchOf(finding, p, () => chosen.open.detail(n, slot).moves ?? []) !== undefined).length);
    menu.replaceChildren(...names.map((name, n) => {
      const li = menuItem(menu, name, () => { if (n !== now) (inBank ? toBank : show)(n); });
      li.setAttribute('role', 'menuitemradio');
      li.setAttribute('aria-checked', String(n === now));
      if (n === now) li.firstChild.append(icon('#i-checkmark', 16));
      const [has, of] = held(n);
      li.append(el('div', 'rux--menu-item__shortcut', finding ? `${hits(n)} found` : `${has} of ${of}`));
      return li;
    }));
    window.Rux.menu.open(menu, trigger);
  }
  $('games-pk-save-jump').addEventListener('click', e => { if (chosen) openBoxesMenu('save', e.currentTarget); });
  $('games-pk-bank-jump').addEventListener('click', e => openBoxesMenu('bank', e.currentTarget));
  $('games-pk-save-before').addEventListener('click', () => stepSave(-1));
  $('games-pk-save-after').addEventListener('click', () => stepSave(1));
  $('games-pk-bank-before').addEventListener('click', () => stepBank(-1));
  $('games-pk-bank-after').addEventListener('click', () => stepBank(1));

  function pick(side, n, add = false) {
    if (add && picked?.side === side) {
      if (!group.has(n)) group.add(n);
      else if (group.size > 1) {
        group.delete(n);
        if (picked.slot === n) n = Math.min(...group);
      }
    } else group = new Set([n]);
    picked = { side, slot: n };
    awaited = null;
    for (const b of $('games-pk-body').querySelectorAll('button.games-pk-slot')) {
      b.setAttribute('aria-pressed', String(isChosen(b.dataset.side, Number(b.dataset.slot))));
    }
    drawFoot(changes());
    drawMon();
  }
  // Nothing chosen: a chosen Pokémon clicked again, or a click away from
  // the Pokémon, anywhere but on a control, the pane that shows the one
  // chosen, the bar at the foot or a menu or dialog over the page.
  function unpick() {
    if (!picked && !awaited) return;
    picked = null;
    group = new Set();
    awaited = null;
    for (const b of $('games-pk-body').querySelectorAll('button.games-pk-slot')) b.setAttribute('aria-pressed', 'false');
    drawFoot(changes());
    drawMon();
  }
  document.addEventListener('click', e => {
    if (e.target.closest?.('button, a, input, select, textarea, label, [role="menu"], [role="dialog"], dialog, .rux--modal, .games-foot, #games-pk-strip, header')) return;
    unpick();
  });
  // An empty living dex slot chosen: the pane shows the Pokémon it waits for.
  function wait(at) {
    awaited = { bank: bank.id, at };
    picked = null;
    group = new Set();
    drawFoot(changes());
    for (const b of $('games-pk-body').querySelectorAll('button.games-pk-slot')) {
      b.setAttribute('aria-pressed', String(b.dataset.side === 'bank' && bankBox * BANK_SLOTS + Number(b.dataset.slot) === at && !shown.bank[b.dataset.slot]));
    }
    drawMon();
  }
  // The arrow keys go from one Pokémon to the next in its box, across a row
  // and up and down a column, past the empty places.
  $('games-pk-body').addEventListener('keydown', e => {
    const b = e.target.closest?.('button.games-pk-slot');
    if (!b) return;
    const { side } = b.dataset;
    const row = getComputedStyle($(`games-pk-${side}-grid`)).gridTemplateColumns.split(' ').length;
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -row, ArrowDown: row }[e.key];
    if (!by) return;
    for (let n = Number(b.dataset.slot) + by; n >= 0 && n < shown[side].length; n += by) {
      if (!shown[side][n]) continue;
      e.preventDefault();
      $(`games-pk-${side}-grid`).querySelector(`button[data-slot="${n}"]`).focus();
      pick(side, n);
      return;
    }
  });

  // ONE POKÉMON CROSSING, with nothing drawn: each answers the slot it lands
  // in, or `{ error }` with nothing changed. The engine puts a Pokémon in a
  // save by the games' own route, and moves one inside a save as it is.
  const whyNot = (error, name = 'It') => ({
    occupied: 'That slot is taken.',
    full: 'That box is full.',
    locked: 'The game locks that slot.',
    last: 'A party keeps one Pokémon that is not an egg.',
    egg: 'An egg does not go in the daycare.',
    unreadable: `${name} cannot be read.`,
    IncompatibleSpecies: `${chosen.game} has no ${name}.`,
  }[error] ?? `${name} cannot go to ${chosen.game}: the games have no way there.`);
  const say = text => { said = text; draw(); };
  // Out of the save's party or box shown, `from`, or a copy of it, into
  // bank `k`'s box `box` at `at`.
  function saveToBank(k, from, slot, p, box, at, copy) {
    const open = chosen.open;
    const bytes = open.read(from, slot);
    const facts = open.detail(from, slot);
    if (!copy) {
      touch(from);
      const cleared = open.clear(from, slot);
      edited();
      if (cleared.error) return cleared;
    }
    return intoBank(k, bytes, facts, p, box, at, copy);
  }
  // A save's Pokémon, by its bytes, into bank `k`'s box `box` at `at`. One
  // that came from the bank before Save is the bank's own again.
  function intoBank(k, bytes, facts, p, box, at, copy) {
    const key = chosen.open.keyOf(bytes, chosen.info.context);
    const back = copy ? null : arrived.get(key);
    if (back) {
      arrived.delete(key);
      mons.push(Object.assign(back, { bank: k.id, box, slot: at }));
    } else {
      mons.push({ id: crypto.randomUUID(), bank: k.id, box, slot: at, data: bytes, context: chosen.info.context,
        game: chosen.game.slice(0, 20), p: { ...p, locked: false }, facts: facts.error ? null : facts });
    }
    return { slot: at };
  }
  // A bank's Pokémon into the save's party or box shown, `box`, the bytes
  // it arrives as remembered, so it goes back to the bank as it was.
  function bankToSave(row, box, at) {
    const open = chosen.open;
    touch(box);
    const put = open.put(box, at, row.data, row.context);
    edited();
    if (put.error) return put;
    leftBank(row, box, put.slot);
    return { slot: put.slot };
  }
  function leftBank(row, box, slot) {
    const i = mons.indexOf(row);
    if (i >= 0) mons.splice(i, 1);
    if (kept.mons.some(m => m.id === row.id)) arrived.set(chosen.open.key(box, slot), row);
  }
  function cross(from, item, to, copy) {
    if (bankSide(from)) {
      if (inSave(to.side)) return bankToSave(item.row, boxOf(to.side), to.slot);
      const place = { bank: bankFor(to.side).id, box: to.box ?? boxFor(to.side), slot: to.slot };
      if (copy) mons.push({ ...item.row, id: crypto.randomUUID(), ...place });
      else Object.assign(item.row, place);
      return { slot: to.slot };
    }
    if (bankSide(to.side)) return saveToBank(bankFor(to.side), boxOf(from), item.slot, item.p, to.box ?? boxFor(to.side), to.slot, copy);
    touch(boxOf(from));
    touch(boxOf(to.side));
    const moved = chosen.open.move(boxOf(from), item.slot, boxOf(to.side), to.slot);
    edited();
    return moved;
  }

  // A MOVE of the chosen Pokémon to a box shown, into its empty slots from
  // `at` on, or copies of them left there. Each is asked of the engine
  // first, so where one cannot go, the bar says why and none moves.
  function move(to, at, copy = false) {
    said = null;
    const from = picked?.side;
    const slots = chosenSlots();
    if (!slots.length || !canTake(from) || !canTake(to)) return;
    if (!copy && from === 'party' && to !== 'party'
      && !shown.party.some((p, n) => p && !p.egg && !slots.includes(n))) { say(whyNot('last')); return; }
    const items = slots.map(slot => ({ slot, p: pokemonAt({ side: from, slot }), row: bankSide(from) ? shown[from][slot] : null }));
    if (to === 'bank' && bank.dex) { toDex(from, items, copy); return; }
    const size = shown[to].length;
    const gaps = [];
    for (let i = 0; i < size; i += 1) if (!shown[to][(at + i) % size]) gaps.push((at + i) % size);
    const room = to === 'field' ? 'The field' : 'That box';
    if (gaps.length < items.length) { say(gaps.length ? `${room} has room for ${gaps.length}.` : `${room} is full.`); return; }
    for (const it of items) {
      const no = !copy && inSave(from) && it.p.locked ? 'locked'
        : bankSide(from) && inSave(to) ? chosen.open.preview(it.row.data, it.row.context).error : null;
      if (no) { say(whyNot(no, nameOf(it.p))); return; }
    }
    // The last first, so a Game Boy list closing its gaps moves none still to go.
    const landed = [];
    for (let i = items.length - 1; i >= 0; i -= 1) {
      const r = cross(from, items[i], { side: to, slot: gaps[i] }, copy);
      if (r.error) { say(whyNot(r.error, nameOf(items[i].p))); return; }
      landed.push(r.slot);
    }
    grow(bank);
    picked = { side: to, slot: Math.min(...landed) };
    group = new Set(landed);
    draw();
  }

  // A TRADE FROM THE BANK into the save shown, one way: the Pokémon is put
  // in an empty save of the game it was kept from and traded from there,
  // so it evolves as that trade evolves it; it waits for Save like a move,
  // and taken back to the bank before Save it is the bank's own again.
  const TRADE_WHY = { notrade: 'Those games do not trade with each other.', same: 'A save does not trade with itself.', empty: 'There is no Pokémon to trade.' };
  // What a trade did to one Pokémon, in words.
  const became = (r, game) => {
    const name = nameOf(r.pokemon);
    if (!r.evolved) return `${name} arrives in ${game}.`;
    return `${r.evolved} evolves into ${r.pokemon.name} in ${game}${r.used ? `, using up its ${r.used}` : ''}.`;
  };
  // Where a save's box shown takes one more: its first empty slot.
  const roomIn = () => shown.save.findIndex(x => !x);
  async function tradeIn(row) {
    said = null;
    const at = roomIn();
    if (at < 0) { say('That box is full.'); return; }
    const from = await R.pokemon.blank(CODES[row.game]);
    if (!from) { say(`${nameOf(row.p)} cannot be traded from ${row.game}.`); return; }
    try {
      const given = from.put(0, 0, row.data, row.context);
      if (given.error) { say(whyNot(given.error, nameOf(row.p))); return; }
      touch(stop);
      const r = from.trade(0, given.slot, chosen.open, stop, at);
      edited();
      if (r.error) { say(TRADE_WHY[r.error] ?? whyNot(r.error, nameOf(row.p))); return; }
      leftBank(row, stop, r.to.slot);
      const key = chosen.open.key(stop, r.to.slot);
      tradedIn.add(key);
      if (r.to.learns?.length) learnable.set(key, r.to.learns);
      grow(bank);
      picked = { side: 'save', slot: r.to.slot };
      group = new Set([r.to.slot]);
      said = became(r.to, chosen.game);
      draw();
    } finally { from.close(); }
  }

  // INTO A LIVING DEX, each Pokémon to its own slot, in whichever box that
  // is. Each is asked first, so where one has no slot, or its slot is
  // taken, the bar says why and none moves.
  async function toDex(from, items, copy) {
    if (from === 'bank') { say('In a living dex each Pokémon keeps its own slot.'); return; }
    const k = bank;
    const places = [];
    for (const it of items) {
      if (!copy && it.p.locked) { say(whyNot('locked', nameOf(it.p))); return; }
      const place = await dexPlace(k, ...bytesAt({ side: from, slot: it.slot }), it.p);
      if (place.why) { say(place.why); return; }
      const holder = holderOf(k, place.at);
      if (holder) { say(`${nameOf(it.p)}’s slot in ${k.name} holds ${nameOf(holder.p)}.`); return; }
      if (places.includes(place.at)) { say(`Two of those chosen take the same slot in ${k.name}.`); return; }
      places.push(place.at);
    }
    if (bank !== k) return;
    // The last first, so a Game Boy list closing its gaps moves none still to go.
    for (let i = items.length - 1; i >= 0; i -= 1) {
      const at = places[i];
      const r = cross(from, items[i], { side: 'bank', box: Math.floor(at / BANK_SLOTS), slot: at % BANK_SLOTS }, copy);
      if (r.error) { say(whyNot(r.error, nameOf(items[i].p))); return; }
    }
    // The box of the first to land is shown, with those that landed in it chosen.
    const first = Math.min(...places);
    bankBox = Math.floor(first / BANK_SLOTS);
    picked = { side: 'bank', slot: first % BANK_SLOTS };
    group = new Set(places.filter(at => Math.floor(at / BANK_SLOTS) === bankBox).map(at => at % BANK_SLOTS));
    draw();
  }

  // A SWAP: one Pokémon dropped on another, each going to the other's place.
  // In a living dex a swap is only between a Pokémon and one that takes
  // the same slot, such as a better one of the same species.
  async function swap(a, b) {
    said = null;
    if (!canTake(a.side) || !canTake(b.side)) return;
    const [pa, pb] = [pokemonAt(a), pokemonAt(b)];
    if (pa.locked || pb.locked) { say(whyNot('locked')); return; }
    if (bank.dex && (a.side === 'bank' || b.side === 'bank')) {
      if (a.side === b.side) { say('In a living dex each Pokémon keeps its own slot.'); return; }
      const [inDex, other] = a.side === 'bank' ? [a, b] : [b, a];
      const place = await dexPlace(bank, ...bytesAt(other), pokemonAt(other));
      if (place.why) { say(place.why); return; }
      if (place.at !== bankBox * BANK_SLOTS + inDex.slot) { say(`${nameOf(pokemonAt(other))} does not take ${nameOf(pokemonAt(inDex))}’s slot.`); return; }
    }
    if (bankSide(a.side) && bankSide(b.side)) {
      const [ra, rb] = [shown[a.side][a.slot], shown[b.side][b.slot]];
      [ra.bank, ra.box, ra.slot, rb.bank, rb.box, rb.slot] = [rb.bank, rb.box, rb.slot, ra.bank, ra.box, ra.slot];
    } else if (!bankSide(a.side) && !bankSide(b.side)) {
      touch(boxOf(a.side));
      touch(boxOf(b.side));
      const r = chosen.open.swap(boxOf(a.side), a.slot, boxOf(b.side), b.slot);
      edited();
      if (r.error) { say(whyNot(r.error, nameOf(pa))); return; }
    } else {
      // The bank's Pokémon takes the save's place, so a list keeps its
      // order, and the save's goes to the bank's.
      const [inBank, inSave] = bankSide(a.side) ? [a, b] : [b, a];
      const row = shown[inBank.side][inBank.slot];
      const open = chosen.open;
      const box = boxOf(inSave.side);
      const bytes = open.read(box, inSave.slot);
      const facts = open.detail(box, inSave.slot);
      const p = pokemonAt(inSave);
      touch(box);
      const put = open.replace(box, inSave.slot, row.data, row.context);
      edited();
      if (put.error) { say(whyNot(put.error, nameOf(row.p))); return; }
      leftBank(row, box, inSave.slot);
      intoBank(bankFor(inBank.side), bytes, facts, p, boxFor(inBank.side), inBank.slot, false);
    }
    picked = b;
    group = new Set([b.slot]);
    draw();
  }

  // DRAGGING is the page's own, by mouse, pen or finger alike, since a
  // browser's own drag stops short on some pages and phones: the chosen
  // Pokémon, or the one pressed where it is not among them, are picked up
  // as the pointer moves with it pressed, a picture of them following it,
  // and let go where it is released, between the party, the two boxes and
  // the field. Let go over an empty slot, they fill the box's empty slots
  // from there; one let go over another swaps with it. What it is over is
  // ringed. A finger is held still a moment first, as a finger that moves
  // at once scrolls the page; the hold is a press's length, not a motion,
  // so Carbon's durations do not set it.
  let dragging = false;
  const boxes = $('games-pk-body');
  // What a slot or the field it is over is marked with, and the marks taken away.
  const OVER = ['games-pk-slot--over', 'games-pk-field__grass--over'];
  const unmark = () => { for (const t of boxes.querySelectorAll(OVER.map(c => `.${c}`).join())) t.classList.remove(...OVER); };
  // A place in the field for the Pokémon picked: its own where it is the
  // field's, else the field's first free one.
  const inField = (grass, e) => {
    const slot = picked?.side === 'field' ? picked.slot : shown.field.findIndex(x => !x);
    return slot < 0 ? null : { side: 'field', slot, empty: true, t: grass, x: e.clientX, y: e.clientY };
  };
  const targetOf = e => {
    if (!dragging) return null;
    // Let go anywhere in the field, a Pokémon stands where it was let go:
    // one from the field moves there, one from elsewhere takes the field's
    // first free place.
    const grass = e.target.closest?.('.games-pk-field__grass');
    if (grass) return inField(grass, e);
    const t = e.target.closest?.('.games-pk-slot');
    if (!t || !canTake(t.dataset.side)) return null;
    const to = { side: t.dataset.side, slot: Number(t.dataset.slot), empty: t.classList.contains('games-pk-slot--empty'), t };
    // A Pokémon from elsewhere let go anywhere in a living dex goes to its own slot.
    if (to.side === 'bank' && bank.dex && picked?.side !== 'bank') to.empty = true;
    return to.empty || (chosenSlots().length === 1 && !isChosen(to.side, to.slot)) ? to : null;
  };
  const land = to => {
    if (to.side === 'field') toField(to);
    else if (to.empty) move(to.side, to.slot);
    else swap(picked, to);
  };
  const HOLD = 350;
  let held = null;        // the press on a Pokémon: where it went down, whether it lifted, and its picture
  let swallow = false;    // the click a release sends after a drop
  const letGo = () => {
    clearTimeout(held?.timer);
    held?.ghost?.remove();
    held = null;
    dragging = false;
    unmark();
  };
  const follow = e => { if (held?.ghost) held.ghost.style.translate = `${e.clientX}px ${e.clientY}px`; };
  function lift(e) {
    const b = held.b;
    held.lifted = true;
    if (!isChosen(b.dataset.side, Number(b.dataset.slot))) pick(b.dataset.side, Number(b.dataset.slot));
    dragging = true;
    window.getSelection()?.removeAllRanges();
    const ghost = el('div', 'games-pk-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    const img = b.querySelector('img');
    if (img) {
      const copy = img.cloneNode();
      copy.style.inlineSize = `${img.offsetWidth}px`;
      copy.style.blockSize = `${img.offsetHeight}px`;
      ghost.append(copy);
    }
    if (group.size > 1) ghost.append(el('span', 'games-pk-ghost__count', String(group.size)));
    held.ghost = ghost;
    document.body.append(ghost);
    follow(e);
    navigator.vibrate?.(10);
  }
  const overAt = e => targetOf({ target: document.elementFromPoint(e.clientX, e.clientY) ?? boxes, clientX: e.clientX, clientY: e.clientY });
  boxes.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const b = e.target.closest?.('button.games-pk-slot--grab');
    if (!b) return;
    held = { b, x: e.clientX, y: e.clientY, lifted: false, touch: e.pointerType !== 'mouse' };
    if (held.touch) held.timer = setTimeout(() => { if (held && !held.lifted) lift(held.last ?? e); }, HOLD);
  });
  window.addEventListener('pointermove', e => {
    if (!held) return;
    held.last = e;
    if (!held.lifted) {
      if (Math.hypot(e.clientX - held.x, e.clientY - held.y) <= 4) return;
      if (held.touch) { letGo(); return; }
      lift(e);
    }
    e.preventDefault();
    follow(e);
    unmark();
    const to = overAt(e);
    to?.t.classList.add(OVER[to.side === 'field' ? 1 : 0]);
  });
  window.addEventListener('pointerup', e => {
    if (!held?.lifted) { letGo(); return; }
    const to = overAt(e);
    letGo();
    swallow = true;
    setTimeout(() => { swallow = false; });
    if (to) land(to);
  });
  window.addEventListener('pointercancel', letGo);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && held?.lifted) letGo(); });
  // Once a Pokémon is picked up the pointer moves it, not the page, and no
  // menu of the browser's own opens under it.
  boxes.addEventListener('touchmove', e => { if (held?.lifted) e.preventDefault(); }, { passive: false });
  boxes.addEventListener('contextmenu', e => { if (held) e.preventDefault(); });
  window.addEventListener('click', e => { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, true);

  // Move sends the chosen Pokémon to the other box shown, and the field's
  // to the bank's; the paw puts them in the field; Duplicate leaves copies
  // in the bank's, and Release lets the bank's or the field's go.
  $('games-pk-move').addEventListener('click', () => { if (picked) move(picked.side === 'bank' ? 'save' : 'bank', 0); });
  $('games-pk-hold').addEventListener('click', () => { if (picked && picked.side !== 'field') move('field', 0); });
  $('games-pk-copy').addEventListener('click', () => move('bank', 0, true));
  $('games-pk-release').addEventListener('click', () => {
    if (!bankSide(picked?.side)) return;
    const rows = chosenSlots().map(n => shown[picked.side][n]);
    mons = mons.filter(m => !rows.includes(m));
    for (const [key, row] of arrived) if (rows.includes(row)) arrived.delete(key);
    picked = null;
    draw();
  });

  // A BOX'S OPTIONS, from the button at the end of its head.
  function menuItem(menu, label, run, { off = false, danger = false } = {}) {
    const li = el('li', `rux--menu-item${danger ? ' rux--menu-item--danger' : ''}${off ? ' rux--menu-item--disabled' : ''}`);
    li.setAttribute('role', 'menuitem');
    li.tabIndex = off ? -1 : 0;
    if (off) li.setAttribute('aria-disabled', 'true');
    li.append(el('div', 'rux--menu-item__selection-icon'), el('div', 'rux--menu-item__icon'), el('div', 'rux--menu-item__label', label));
    if (!off) li.addEventListener('click', () => { window.Rux.menu.close(menu); run(); });
    return li;
  }
  function chooseAll(side) {
    const slots = shown[side].flatMap((x, n) => (x ? [n] : []));
    if (!slots.length) return;
    picked = { side, slot: slots[0] };
    group = new Set(slots);
    said = null;
    draw();
  }
  // SORTING the box shown: its Pokémon packed to its start in the order
  // chosen, eggs last, as the games' own Sort does; it waits for Save as a
  // move does. A living dex keeps each Pokémon in its own slot, so it has
  // no Sort.
  // Each order's name in the menu, in the bar's words, and its rule.
  const SORTS = [
    ['Pokédex number', 'Pokédex number', (a, b) => a.species - b.species || (a.form ?? 0) - (b.form ?? 0) || b.level - a.level],
    ['Name', 'name', (a, b) => nameOf(a).localeCompare(nameOf(b)) || a.species - b.species],
    ['Level', 'level', (a, b) => b.level - a.level || a.species - b.species],
  ];
  function sortBox(side, [, words, by]) {
    said = null;
    const order = shown[side].flatMap((x, slot) => { const p = side === 'bank' ? x?.p : x; return p ? [{ p, slot, x }] : []; })
      .sort((a, b) => Number(Boolean(a.p.egg)) - Number(Boolean(b.p.egg)) || by(a.p, b.p) || a.slot - b.slot);
    if (side === 'bank') order.forEach(({ x }, i) => { x.slot = i; });
    else {
      if (order.some(o => o.p.locked)) { say(whyNot('locked')); return; }
      touch(stop);
      // Where each slot's Pokémon stood before the sort, followed as they move.
      const now = shown.save.map((p, n) => (p ? n : -1));
      for (const [i, o] of order.entries()) {
        const at = now.indexOf(o.slot);
        if (at === i) continue;
        const r = now[i] < 0 ? chosen.open.move(stop, at, stop, i) : chosen.open.swap(stop, i, stop, at);
        if (r.error) { edited(); say(whyNot(r.error, nameOf(o.p))); return; }
        [now[i], now[at]] = [now[at], now[i]];
      }
      edited();
    }
    repick(side);
    said = `${side === 'bank' ? bank.boxes[bankBox] : chosen.info.boxes[stop]} sorted by ${words}.`;
    draw();
  }
  // Sort's item holds its orders as a submenu, Carbon's own, which Design's
  // menu opens on a hover, a click or the arrow key.
  function sortItem(menu, side, { off }) {
    if (off) return menuItem(menu, 'Sort this box', () => {}, { off });
    const li = el('li', 'rux--menu-item');
    li.setAttribute('role', 'menuitem');
    li.setAttribute('aria-haspopup', 'true');
    li.setAttribute('aria-expanded', 'false');
    li.tabIndex = 0;
    const end = el('div', 'rux--menu-item__shortcut');
    end.append(icon('#i-caret--right', 16));
    const sub = el('ul', 'rux--menu rux--menu--md');
    sub.setAttribute('role', 'menu');
    sub.setAttribute('aria-label', 'Sort by');
    sub.tabIndex = -1;
    sub.append(...SORTS.map(sort => menuItem(menu, sort[0], () => sortBox(side, sort))));
    li.append(el('div', 'rux--menu-item__selection-icon'), el('div', 'rux--menu-item__icon'), el('div', 'rux--menu-item__label', 'Sort this box'), end, sub);
    return li;
  }
  function openBoxMenu(side, trigger) {
    const menu = $('games-pk-box-menu');
    if (window.Rux.menu.isOpen(menu) && menu.dataset.side === side) { window.Rux.menu.close(menu); return; }
    menu.dataset.side = side;
    menu.classList.remove('rux--menu--with-selectable-items');
    const empty = !shown[side].some(Boolean);
    const items = side === 'bank' ? [
      menuItem(menu, 'Choose all in this box', () => chooseAll('bank'), { off: empty }),
      sortItem(menu, 'bank', { off: empty || Boolean(bank.dex) }),
      menuItem(menu, 'Rename this box', () => askName({ title: 'Rename box', label: 'Box name', value: bank.boxes[bankBox], max: 20, done: name => renameBankBox(name) })),
      menuItem(menu, chosen ? `Swap with ${chosen.game}’s box` : 'Swap with a save’s box', swapBoxes, { off: !chosen || Boolean(bank.dex) }),
      ...(bank.dex ? [menuItem(menu, 'Change the living dex switches', () => openKind(bank))] : []),
      menuItem(menu, 'Rename this bank', () => askName({ title: 'Rename bank', label: 'Bank name', value: bank.name, max: 60, done: name => renameBank(name) })),
      menuItem(menu, 'Delete this bank', deleteBank, { danger: true, off: banks.filter(k => !k.field).length < 2 || mons.some(m => m.bank === bank.id) }),
    ] : [
      menuItem(menu, 'Choose all in this box', () => chooseAll('save'), { off: empty }),
      sortItem(menu, 'save', { off: empty }),
      menuItem(menu, 'Rename this box', () => askName({ title: 'Rename box', label: 'Box name', value: chosen.info.boxes[stop], max: 16, done: name => renameSaveBox(name) }), { off: !chosen.info.named }),
      menuItem(menu, `Swap with ${bank.name}’s box`, swapBoxes, { off: Boolean(bank.dex) }),
      menuItem(menu, 'Open the bag', openBag),
      menuItem(menu, 'Edit the trainer', openTrainer),
      menuItem(menu, 'Open the Pokédex', openDex, { off: Boolean(chosen.open.dex().error) }),
      menuItem(menu, 'Receive an event gift', () => window.Rux.modal.open(giftModal), { off: !chosen.open.gifts().length }),
      menuItem(menu, 'Put in a Showdown set', openSet),
      menuItem(menu, 'Put in a Pokémon file', () => $('games-pk-file').click()),
    ];
    menu.setAttribute('aria-label', side === 'bank' ? bank.name : titleOf(chosen));
    menu.replaceChildren(...items);
    window.Rux.menu.open(menu, trigger);
  }
  $('games-pk-bank-more').addEventListener('click', e => openBoxMenu('bank', e.currentTarget));
  $('games-pk-save-more').addEventListener('click', e => openBoxMenu('save', e.currentTarget));

  // A WHOLE BOX SWAPPED: every Pokémon of the bank's box shown goes to the
  // save's, and every one of the save's to the bank's, each at its slot.
  function swapBoxes() {
    said = null;
    if (!chosen || bank.dex) return;
    const inSave = shown.save.flatMap((p, slot) => (p ? [{ p, slot }] : []));
    const inBank = shown.bank.filter(Boolean);
    if (inSave.some(x => x.p.locked)) { say(whyNot('locked')); return; }
    if (chosen.info.list ? inBank.length > shown.save.length : inBank.some(r => r.slot >= shown.save.length)) {
      say(`${chosen.game}’s box holds ${shown.save.length}, and this bank box’s Pokémon do not fit it.`);
      return;
    }
    for (const r of inBank) {
      const no = chosen.open.preview(r.data, r.context).error;
      if (no) { say(whyNot(no, nameOf(r.p))); return; }
    }
    mons = mons.filter(m => !inBank.includes(m));
    for (const x of [...inSave].reverse()) saveToBank(bank, stop, x.slot, x.p, bankBox, x.slot, false);
    for (const r of inBank) bankToSave(r, stop, r.slot);
    grow(bank);
    repick('bank');
    draw();
  }

  // NAMES: a bank's, a bank box's and a save box's, the last as long as
  // its game allows. A name is changed on the page and written by Save.
  const dialogName = $('games-pk-name-modal');
  let naming = null;
  function askName({ title, label, value, max, done }) {
    naming = done;
    $('games-pk-name-h').textContent = title;
    $('games-pk-name-label').textContent = label;
    $('games-pk-name-note').textContent = '';
    const input = $('games-pk-name-input');
    input.maxLength = max;
    input.value = value;
    window.Rux.modal.open(dialogName);
    input.select();
  }
  $('games-pk-name-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('games-pk-name-input').value.trim().replace(/\s+/g, ' ');
    said = null;
    const no = name ? naming?.(name) : 'Type a name.';
    if (no) { $('games-pk-name-note').textContent = no; return; }
    window.Rux.modal.close(dialogName);
    draw();
  });
  // A bank named on the page that Supabase holds none of is one to write.
  const toWrite = k => { if (!inSupabase.has(k.id)) made.add(k.id); };
  const taken = (name, k = null) => banks.some(x => x !== k && x.name === name);
  function renameBank(name) {
    if (taken(name, bank)) return 'Another bank has that name.';
    bank.name = name;
    toWrite(bank);
    return null;
  }
  function renameBankBox(name) {
    bank.boxes[bankBox] = name;
    toWrite(bank);
    return null;
  }
  // A game keeps a box's name to its own length, which the page learns by
  // the name it keeps, and says.
  function renameSaveBox(name) {
    const r = chosen.open.name(stop, name);
    const kept = r.name.trim();
    if (kept !== r.name) chosen.open.name(stop, kept);
    chosen.info = chosen.open.info();
    edited();
    said = kept === name ? null : `${chosen.game} keeps a box name to ${r.name.length} letters: ${kept}.`;
    return null;
  }
  // A NEW BANK, or a living dex's switches changed: its name, what it keeps
  // and the four switches, which only a living dex has.
  const kindModal = $('games-pk-new-modal');
  const SWITCHES = ['forms', 'genders', 'shiny', 'final'];
  const switchOf = w => $(`games-pk-new-${w}`);
  let changing = null;    // the living dex whose switches the dialog changes, or null for a new bank
  let namedByHand = false;
  const dexName = d => {
    const on = [d.forms && 'forms', d.genders && 'genders', d.shiny && 'shiny', d.final && 'final evolutions'].filter(Boolean);
    return `Generation ${d.generation} living dex${on.length ? `, ${on.join(', ')}` : ''}`;
  };
  const kindAsked = () => {
    const generation = Number($('games-pk-new-kind').value);
    return generation ? { generation, ...Object.fromEntries(SWITCHES.map(w => [w, switchOf(w).checked])) } : null;
  };
  const freeName = () => { let n = banks.length + 1; while (taken(`Bank ${n}`)) n += 1; return `Bank ${n}`; };
  function drawKind() {
    const d = kindAsked();
    const box = $('games-pk-new-switches');
    box.hidden = !d;
    if (!changing && !namedByHand) $('games-pk-new-name').value = d ? dexName(d) : freeName();
    $('games-pk-new-note').textContent = '';
  }
  function openKind(k = null) {
    changing = k;
    namedByHand = false;
    $('games-pk-new-h').textContent = k ? 'Living dex switches' : 'New bank';
    const kind = $('games-pk-new-kind');
    kind.value = String(k?.dex.generation ?? 0);
    kind.disabled = Boolean(k);
    for (const w of SWITCHES) switchOf(w).checked = Boolean(k?.dex[w]);
    $('games-pk-new-name').closest('.rux--form-item').hidden = Boolean(k);
    drawKind();
    window.Rux.modal.open(kindModal);
    if (!k) $('games-pk-new-name').select();
  }
  $('games-pk-new-kind').addEventListener('change', drawKind);
  for (const w of SWITCHES) switchOf(w).addEventListener('change', drawKind);
  $('games-pk-new-name').addEventListener('input', () => { namedByHand = true; });
  // A generation keeps one living dex of each kind, the one on the page or
  // one deleted on the page that Supabase still holds until Save.
  const kindTaken = (d, k) => banks.find(x => x !== k && x.dex && sameKind(x.dex, d))
    ?? kept.banks.find(w => inSupabase.has(w.id) && w.id !== k?.id && w.dex && sameKind(w.dex, d));
  $('games-pk-new-form').addEventListener('submit', async e => {
    e.preventDefault();
    const note = $('games-pk-new-note');
    const d = kindAsked();
    const k = changing;
    const other = d && kindTaken(d, k);
    if (other) { note.textContent = banks.includes(other) ? `${other.name} is already that kind of living dex.` : 'A living dex of that kind is deleted but not saved yet. Save first.'; return; }
    const slots = d ? await loadDex(d) : [];
    if (k) {
      if (sameKind(k.dex, d)) { window.Rux.modal.close(kindModal); return; }
      if (!await changeKind(k, d, note)) return;
    } else {
      const name = $('games-pk-new-name').value.trim().replace(/\s+/g, ' ');
      if (!name) { note.textContent = 'Type a name.'; return; }
      if (taken(name)) { note.textContent = 'Another bank has that name.'; return; }
      const made1 = { id: crypto.randomUUID(), name, position: Math.max(-1, ...banks.map(x => x.position)) + 1, dex: d,
        boxes: Array.from({ length: d ? boxesFor(slots.length) : 1 }, (_, i) => `Box ${i + 1}`) };
      banks.push(made1);
      made.add(made1.id);
      bank = made1;
      bankBox = 0;
      repick('bank');
    }
    window.Rux.modal.close(kindModal);
    said = null;
    draw();
  });
  // A living dex's switches changed: each of its Pokémon to its slot of the
  // new kind, once none is left with no slot of its own, which are named
  // to be moved out first.
  async function changeKind(k, d, note) {
    const moves = [];
    const left = [];
    for (const m of mons.filter(x => x.bank === k.id).sort((a, b) => indexOf(a) - indexOf(b))) {
      const place = await dexPlace({ ...k, dex: d }, m.data, m.context, m.p);
      if (place.why || moves.some(x => x.at === place.at)) left.push(`${nameOf(m.p)} in ${k.boxes[m.box]}`);
      else moves.push({ m, at: place.at });
    }
    if (left.length) {
      note.textContent = `Move ${left.length === 1 ? 'this' : 'these'} out of ${k.name} first, as the new kind has no slot ${left.length === 1 ? 'it fills' : 'they fill'}: ${left.join(', ')}.`;
      return false;
    }
    const length = boxesFor((await loadDex(d)).length);
    k.dex = d;
    k.boxes = Array.from({ length }, (_, i) => k.boxes[i] ?? `Box ${i + 1}`);
    for (const { m, at } of moves) Object.assign(m, { box: Math.floor(at / BANK_SLOTS), slot: at % BANK_SLOTS });
    toWrite(k);
    bankBox = Math.min(bankBox, length - 1);
    repick('bank');
    return true;
  }
  function deleteBank() {
    if (banks.filter(k => !k.field).length < 2 || mons.some(m => m.bank === bank.id)) return;
    banks.splice(banks.indexOf(bank), 1);
    made.delete(bank.id);
    bank = banks[0];
    bankBox = 0;
    repick('bank');
    draw();
  }

  // FIND: every Pokémon of every save and bank, by its name, its nickname
  // or a move it knows, the moves read the first time a search needs them.
  // Closed with words that match, the words stay: every box greys the
  // Pokémon they do not match, as the games' own Search does, each box in
  // the box list says how many it holds that match, and Find, pressed
  // while they stay, shows every Pokémon again.
  const MOST = 50;
  // What of a Pokémon the words match: '' its name or nickname, else the
  // move it knows that they name, else undefined.
  const matchOf = (q, p, moves) => (p.name.toLowerCase().includes(q) || nameOf(p).toLowerCase().includes(q) ? ''
    : moves().find(m => m.toLowerCase().includes(q)));
  let everyone = [];
  function gather() {
    everyone = [];
    for (const s of saves) {
      if (!s.open) continue;
      for (const box of [PARTY, ...s.info.boxes.keys()]) {
        (box === PARTY ? s.open.party() : s.open.box(box)).forEach((p, slot) => {
          if (p) everyone.push({ p, save: s, box, slot, where: `${titleOf(s)} · ${box === PARTY ? 'Party' : s.info.boxes[box]}`, moves: () => s.open.detail(box, slot).moves ?? [] });
        });
      }
    }
    for (const m of mons) {
      const k = bankOf(m);
      everyone.push({ p: m.p, bank: k, box: m.box, slot: m.slot, where: k.field ? k.name : `${k.name} · ${k.boxes[m.box]}`, moves: () => m.facts?.moves ?? [] });
    }
  }
  function drawFound() {
    const q = $('games-pk-find-input').value.trim().toLowerCase();
    const list = $('games-pk-find-list');
    const note = $('games-pk-find-note');
    list.replaceChildren();
    if (!q) { list.hidden = true; note.hidden = true; return; }
    const found = [];
    for (const x of everyone) {
      const hit = matchOf(q, x.p, () => (x.known ??= x.moves()));
      if (hit !== undefined) found.push([x, hit || null]);
    }
    for (const [x, move] of found.slice(0, MOST)) {
      const li = el('li', 'rux--contained-list-item rux--contained-list-item--clickable');
      const b = el('button', 'rux--contained-list-item__content games-row');
      b.type = 'button';
      const main = el('span', 'games-row__main');
      main.append(el('span', '', `${nameOf(x.p)}${x.p.egg ? '' : `, level ${x.p.level}`}`), el('span', 'games-row__sub', move ? `${x.where} · knows ${move}` : x.where));
      b.append(main);
      b.addEventListener('click', () => goTo(x));
      li.append(b);
      list.append(li);
    }
    list.hidden = !found.length;
    note.hidden = false;
    note.textContent = !found.length ? 'No Pokémon match.'
      : found.length > MOST ? `The first ${MOST} of ${found.length}. Type more to narrow them.`
        : `${found.length} Pokémon`;
  }
  const findModal = $('games-pk-find-modal');
  const findInput = $('games-pk-find-input');
  findModal.addEventListener('rux:modal-opened', () => { gather(); drawFound(); findInput.select(); });
  findModal.addEventListener('rux:modal-closed', () => {
    const q = findInput.value.trim().toLowerCase();
    const n = q ? everyone.filter(x => matchOf(q, x.p, () => (x.known ??= x.moves())) !== undefined).length : 0;
    finding = n ? q : '';
    if (finding) said = `${n} found for “${q}” in all your saves and banks. Find again shows every Pokémon.`;
    draw();
  });
  $('games-pk-find').addEventListener('click', () => {
    if (!finding) { window.Rux.modal.open(findModal); return; }
    finding = '';
    said = null;
    findInput.value = '';
    findInput.dispatchEvent(new Event('input', { bubbles: true }));
    draw();
  });
  $('games-pk-find-input').addEventListener('input', drawFound);
  $('games-pk-find-input').addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const first = $('games-pk-find-list').querySelector('button');
    if (first) { e.preventDefault(); first.click(); }
  });
  // A Pokémon found is shown and chosen, and the dialog closes after, so
  // the words stay.
  function goTo(x) {
    said = null;
    if (x.save) choose(x.save, x.box, x.slot);
    else if (x.bank.field) {
      picked = { side: 'field', slot: x.slot };
      group = new Set([x.slot]);
      draw();
    } else {
      bank = x.bank;
      bankBox = x.box;
      picked = { side: 'bank', slot: x.slot };
      group = new Set([x.slot]);
      draw();
    }
    window.Rux.modal.close(findModal);
  }

  // THE BAR AT THE FOOT: the save open, its name under its game's or, once
  // something is done, what was done, said too to a screen reader; Save
  // says how many changes it writes, and the tools act on the Pokémon
  // chosen.
  function drawFoot(c) {
    const p = picked && pokemonAt(picked);
    const line = $('games-pk-pick-save');
    line.textContent = said ?? chosen?.name ?? '';
    line.title = said ?? '';
    $('games-foot-by').textContent = said ?? '';
    const find = $('games-pk-find');
    find.classList.toggle('rux--btn--selected', Boolean(finding));
    find.setAttribute('aria-pressed', String(Boolean(finding)));
    find.title = finding ? 'Show every Pokémon again' : 'Find a Pokémon';
    find.setAttribute('aria-label', find.title);
    const n = c.lines.length;
    $('games-pk-save').textContent = n ? `Save ${n} change${n === 1 ? '' : 's'}` : 'Save';
    $('games-pk-save').disabled = busy || !c.dirty;
    // A daycare's Pokémon stays where it is.
    const stays = !p || !canTake(picked.side);
    $('games-pk-move').disabled = stays || (picked.side !== 'field' && !chosen);
    $('games-pk-hold').disabled = stays || picked.side === 'field';
    $('games-pk-copy').disabled = stays;
    $('games-pk-release').disabled = !p || !bankSide(picked.side);
    const trade = $('games-pk-trade');
    const partners = !stays && chosen && group.size === 1 && !p.egg
      ? bankSide(picked.side) ? (trades(shown[picked.side][picked.slot].game, chosen.game) ? [chosen] : []) : saves.filter(o => o !== chosen && o.open && trades(chosen.game, o.game))
      : [];
    trade.disabled = busy || !partners.length;
    const tradeWords = !p || !chosen ? 'Trade' : bankSide(picked.side) ? `Trade into ${chosen.game}` : 'Trade with another save';
    trade.title = tradeWords;
    trade.setAttribute('aria-label', tradeWords);
    const moveWords = `Move ${group.size > 1 ? `${group.size} ` : ''}to ${picked?.side === 'field' ? `${bank.name}’s box` : 'the other box'}`;
    $('games-pk-move').title = moveWords;
    $('games-pk-move').setAttribute('aria-label', moveWords);
  }

  // THE CHOSEN POKÉMON'S PANE.
  const fact = (name, value) => {
    const row = el('div', 'games-about__row');
    const dd = el('dd', '', value);
    dd.title = value;
    row.append(el('dt', '', name), dd);
    return row;
  };
  const STAT_ORDER = ['HP', 'Attack', 'Defense', 'Special', 'Sp. Atk', 'Sp. Def', 'Speed'];
  const STAT_SHORT = { Attack: 'Atk', Defense: 'Def', Special: 'Spc', 'Sp. Atk': 'SpA', 'Sp. Def': 'SpD', Speed: 'Spe' };
  function drawMon() {
    const p = picked && pokemonAt(picked);
    const [name, art, legal, about, moves] = ['games-pk-name', 'games-pk-art', 'games-pk-legal', 'games-pk-about', 'games-pk-moves'].map($);
    // The fields stay as they are typed while the Pokémon they edit is the chosen one.
    if (editing && !(p && editable(picked.side) && editing.box === boxOf(picked.side) && editing.slot === picked.slot)) editing = null;
    const go = $('games-pk-edit-go');
    go.hidden = Boolean(editing) || !p || !editable(picked.side) || Boolean(p.locked);
    const banked = !go.hidden && arrived.has(chosen.open.key(boxOf(picked.side), picked.slot));
    go.disabled = banked;
    if (p) go.title = banked ? 'It is the bank’s until Save. Save, then edit it.' : `Edit ${nameOf(p)}`;
    legal.hidden = about.hidden = moves.hidden = !p;
    $('games-pk-out').hidden = !p || Boolean(editing) || !p.species;
    $('games-pk-forms').hidden = $('games-pk-where').hidden = true;
    paneDrawn += 1;
    placeMon(Boolean(awaited || p));
    art.classList.toggle('games-pk-mon__art--awaited', Boolean(awaited));
    drawCard();
    if (awaited) { drawAwaited(); return; }
    if (!p) return;
    name.replaceChildren(nameOf(p), ...(p.egg ? [] : [el('span', 'games-pk-mon__level', `Lv ${p.level}`)]));
    // With no picture the pane starts at the verdict: its head already says the name.
    art.replaceChildren(face(p, () => document.createDocumentFragment()));

    legal.className = `games-pk-mon__legal${p.legal ? '' : ' games-pk-mon__legal--no'}`;
    const verdict = el('div', '', p.legal ? 'The games accept it' : 'The games would not accept it');
    if (!p.legal) {
      const why = el('ul', 'games-pk-mon__why');
      why.setAttribute('role', 'list');
      why.append(...(p.why ?? '').split('\n').map(line => line.trim()).filter(Boolean).map(line => el('li', '', line)));
      verdict.append(why);
    }
    legal.replaceChildren(icon(p.legal ? '#i-checkmark--filled' : '#i-warning--alt--filled'), verdict);

    const row = bankSide(picked.side) ? shown[picked.side][picked.slot] : null;
    const read = row ? null : chosen.open.detail(boxOf(picked.side), picked.slot);
    const f = row ? row.facts : read.error ? null : read;
    // In a living dex its species' forms stand in place of where it was
    // met, where it came from and its moves.
    const dex = Boolean(picked.side === 'bank' && bank.dex && !bank.dex.forms && !p.egg);
    const rows = [nameOf(p) === p.name ? null : ['Species', p.name]];
    if (f) {
      rows.push(f.nature && ['Nature', f.nature], f.ability && ['Ability', f.ability], f.item && ['Item', f.item],
        ['Trainer', `${f.trainer}, ${f.id}`]);
      if (!dex) rows.push(f.met && ['Met', f.metLevel ? `${f.met}, at level ${f.metLevel}` : f.met], f.from && ['From', f.from]);
    }
    if (row && !dex) rows.push(['Kept from', row.game]);
    $('games-pk-facts').replaceChildren(...rows.filter(Boolean).map(([k, v]) => fact(k, v)));
    // Its stats at its level, in the order the games' summary lists them,
    // each saying its IV and EV under the pointer.
    const stats = [...(f?.stats ?? [])].sort((x, y) => STAT_ORDER.indexOf(x.name) - STAT_ORDER.indexOf(y.name));
    $('games-pk-stats').replaceChildren(...stats.map(st => {
      const cell = fact(STAT_SHORT[st.name] ?? st.name, String(st.value));
      cell.querySelector('dd').title = `${st.name}: IV ${st.iv}, EV ${st.ev}`;
      return cell;
    }));
    const known = dex ? [] : f?.moves ?? [];
    moves.hidden = !known.length;
    $('games-pk-moves-list').replaceChildren(...known.map(m => el('li', '', m)));
    drawLearn(p, banked);
    if (dex) drawForms(p.species);
  }

  // THE TRAINER, in the chosen game's tile and on a phone in the save's
  // strip. Each game's player, a boy's then a girl's, by the names the nightly scan keeps them under:
  // `walk_` where the game's own walking sheet is kept, else `trainer_`.
  const PLAYERS = {
    Red: ['red-gen1'], Blue: ['red-gen1'], Yellow: ['red-gen1'], Gold: ['ethan-gen2'], Silver: ['ethan-gen2'], Crystal: ['ethan-gen2', 'kris-gen2'],
    Ruby: ['brendan-gen3rs', 'may-gen3rs'], Sapphire: ['brendan-gen3rs', 'may-gen3rs'], Emerald: ['brendan-gen3', 'may-gen3'],
    FireRed: ['red-gen3', 'leaf-gen3'], LeafGreen: ['red-gen3', 'leaf-gen3'], Diamond: ['lucas', 'dawn'], Pearl: ['lucas', 'dawn'],
    Platinum: ['lucas-gen4pt', 'dawn-gen4pt'], HeartGold: ['ethan', 'lyra'], SoulSilver: ['ethan', 'lyra'], Black: ['hilbert', 'hilda'],
    White: ['hilbert', 'hilda'], 'Black 2': ['nate', 'rosa'], 'White 2': ['nate', 'rosa'], X: ['calem', 'serena'], Y: ['calem', 'serena'],
    'Omega Ruby': ['brendan', 'may'], 'Alpha Sapphire': ['brendan', 'may'],
  };
  // Each game's badges in the order the engine gives them, by PokeAPI's
  // numbers: Kanto's 1 to 8, Johto's 9 to 16, Hoenn's 17 to 24, Sinnoh's
  // 25 to 32, Unova's 33 to 42 and Kalos's 43 to 50. Johto's games keep
  // Johto's eight before Kanto's.
  const eight = from => Array.from({ length: 8 }, (_, i) => from + i);
  const KANTO = eight(1); const JOHTO = [...eight(9), ...KANTO]; const HOENN = eight(17); const SINNOH = eight(25);
  const BADGES = {
    Red: KANTO, Blue: KANTO, Yellow: KANTO, FireRed: KANTO, LeafGreen: KANTO, Gold: JOHTO, Silver: JOHTO, Crystal: JOHTO,
    HeartGold: JOHTO, SoulSilver: JOHTO, Ruby: HOENN, Sapphire: HOENN, Emerald: HOENN, 'Omega Ruby': HOENN, 'Alpha Sapphire': HOENN,
    Diamond: SINNOH, Pearl: SINNOH, Platinum: SINNOH, Black: eight(33), White: eight(33),
    'Black 2': [34, 41, 35, 36, 37, 38, 40, 42], 'White 2': [34, 41, 35, 36, 37, 38, 40, 42], X: eight(43), Y: eight(43),
  };
  // A Game Boy sheet is grey, which the Game Boy Color tints: the player's
  // colours in Crystal, white, skin, the player's own and black, by shade.
  const rgb = (r, g, b) => [r * 8, g * 8, b * 8];
  const TINTS = { 'kris-gen2': [rgb(27, 31, 27), rgb(31, 19, 10), rgb(10, 9, 31), [0, 0, 0]] };
  const RED = [rgb(27, 31, 27), rgb(31, 19, 10), rgb(31, 7, 1), [0, 0, 0]];
  const picture = name => { const sha1 = pictures.get(`pokemon/${name}`); return sha1 ? R.data.pictureUrl(sha1) : null; };
  const loaded = url => url.then(address => new Promise((ready, fail) => {
    const img = new Image();
    img.onload = () => ready(img);
    img.onerror = fail;
    img.src = address;
  }));

  // The trainer's facts: name, ID, time played, money and the Pokédex's
  // caught and seen, a row each so the profile's three rows hold them, then
  // the badges, earned ones in colour.
  function trainerParts() {
    const t = chosen.open.trainer();
    const c = chosen.open.card();
    const facts = el('dl', 'games-pk-told');
    facts.append(fact('Trainer', `${t.name}${t.gender == null ? '' : t.gender ? ' ♀' : ' ♂'}`), fact('ID', String(t.id).padStart(5, '0')),
      fact('Played', time(chosen.info)), ...(c.money != null ? [fact('Money', `₽${c.money.toLocaleString('en-US')}`)] : []),
      ...(c.seen != null ? [fact('Caught', String(c.caught)), fact('Seen', String(c.seen))] : []));
    const badges = BADGES[chosen.game];
    if (!c.earned || !badges) return [facts];
    const list = el('ul', 'games-pk-card__badges');
    list.setAttribute('role', 'list');
    list.append(...c.earned.map((b, i) => {
      const li = el('li');
      const url = picture(`badge_${badges[i]}`);
      if (!url) return li;
      const img = el('img', b.earned ? '' : 'games-pk-card__badge--no');
      img.alt = `${b.name ?? `Badge ${i + 1}`}${b.earned ? '' : ', not earned'}`;
      img.width = img.height = 24;
      img.draggable = false;
      url.then(address => { img.src = address; }, () => img.remove());
      li.append(img);
      return li;
    }));
    return [facts, list];
  }
  // The strip shows the Pokémon picked, or asks for one.
  const placeMon = shown => $('games-pk-strip').classList.toggle('games-pk-strip--mon', shown);
  // On a phone, where the profile holds no trainer, the strip shows the
  // save's trainer while nothing is picked: the player beside the
  // trainer's facts, the badges under them.
  function drawCard() {
    const card = $('games-pk-card');
    const strip = $('games-pk-strip');
    const shown = Boolean(narrow.matches && chosen?.open && !strip.classList.contains('games-pk-strip--mon'));
    card.hidden = !shown;
    strip.classList.toggle('games-pk-strip--card', shown);
    if (!shown) { card.replaceChildren(); return; }
    const t = chosen.open.trainer();
    const player = el('div', 'games-pk-card__player');
    const [facts, badges] = trainerParts();
    const top = el('div', 'games-pk-card__top');
    top.append(player, facts);
    card.replaceChildren(top, ...(badges ? [badges] : []));
    const ask = paneDrawn;
    drawPlayer(player, playerOf(t), () => ask === paneDrawn);
  }
  const playerOf = t => (PLAYERS[chosen.game] ?? [])[t.gender ?? 0] ?? PLAYERS[chosen.game]?.[0];
  // The profile's trainer, from 56rem: the player in a well, the
  // trainer's facts, then the badges, four a row, under how many are earned.
  let profileDrawn = 0;
  function drawTrainer() {
    const ask = ++profileDrawn;
    const box = $('games-pk-trainer');
    const held = $('games-pk-badges');
    if (narrow.matches || !chosen?.open) { box.replaceChildren(); held.replaceChildren(); return; }
    const t = chosen.open.trainer();
    const c = chosen.open.card();
    const player = el('div', 'games-pk-card__player games-pk-profile__player');
    const [facts, badges] = trainerParts();
    box.replaceChildren(player, facts);
    held.replaceChildren();
    if (badges) {
      const head = el('h3', 'games-pk-profile__h');
      head.append(el('span', '', 'Badges'), el('span', 'games-pk-box__count', `${c.badges} of ${c.earned.length}`));
      const part = el('section', 'games-pk-profile__badges');
      part.append(head, badges);
      held.append(part);
    }
    drawPlayer(player, playerOf(t), () => ask === profileDrawn);
  }

  // The player: walking on the spot where the game's walking sheet is
  // kept, else standing. The sheet's frames facing down are found by its
  // shape: a Game Boy's of 16 by 16 in a column, stepping on one foot then
  // that frame mirrored; a Game Boy Advance's of 16 by 32 in a row; a DS's
  // of 32 by 32 in a column. Each frame's background, the colour at its
  // corner, is cleared from its edges in. Carbon has no motion for a sprite
  // walking, so it steps as the games step it, a frame each 200ms, and
  // stands still where motion is reduced.
  async function drawPlayer(box, who, current) {
    if (!who) return;
    const still = () => {
      const url = picture(`trainer_${who}`);
      if (!url) return;
      loaded(url).then(img => { if (current()) box.replaceChildren(img); }, () => {});
    };
    const url = picture(`walk_${who}`);
    if (!url) { still(); return; }
    let sheet;
    try { sheet = await loaded(url); } catch { still(); return; }
    if (!current()) return;
    const W = sheet.naturalWidth;
    const H = sheet.naturalHeight;
    const kind = W === 16 && H === 96 ? { w: 16, h: 16, at: [0, 3, 0, 3], flip: [0, 0, 0, 1], scale: 4 }
      : H === 32 && W >= 144 ? { w: 16, h: 32, at: [0, 3, 0, 4], scale: 3 }
      : W === 32 && H >= 256 ? { w: 32, h: 32, at: [4, 5, 6, 7], scale: 3 } : null;
    if (!kind) { still(); return; }
    const across = H === 32;
    const frames = [...new Set(kind.at)].map(n => {
      const c = document.createElement('canvas');
      c.width = kind.w;
      c.height = kind.h;
      const g = c.getContext('2d');
      g.drawImage(sheet, across ? n * kind.w : 0, across ? 0 : n * kind.h, kind.w, kind.h, 0, 0, kind.w, kind.h);
      const image = g.getImageData(0, 0, kind.w, kind.h);
      clearBackground(image, W === 16 && H === 96 ? TINTS[who] ?? RED : null);
      g.putImageData(image, 0, 0);
      return [n, c];
    });
    const byFrame = new Map(frames);
    const canvas = document.createElement('canvas');
    canvas.width = kind.w;
    canvas.height = kind.h;
    canvas.style.inlineSize = `${kind.w * kind.scale}px`;
    canvas.style.blockSize = `${kind.h * kind.scale}px`;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'The player');
    const g = canvas.getContext('2d');
    const paint = step => {
      g.clearRect(0, 0, kind.w, kind.h);
      g.save();
      if (kind.flip?.[step]) { g.translate(kind.w, 0); g.scale(-1, 1); }
      g.drawImage(byFrame.get(kind.at[step]), 0, 0);
      g.restore();
    };
    paint(0);
    box.replaceChildren(canvas);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let step = 0;
    const timer = setInterval(() => {
      if (!canvas.isConnected || !current()) { clearInterval(timer); return; }
      step = (step + 1) % kind.at.length;
      paint(step);
    }, 200);
  }
  // Clears a frame's background, the colour at its corner, from its edges
  // in, and tints a Game Boy frame's four greys, lightest first.
  function clearBackground(image, tint) {
    const { data, width, height } = image;
    const same = (i, j) => data[i] === data[j] && data[i + 1] === data[j + 1] && data[i + 2] === data[j + 2] && data[i + 3] === data[j + 3];
    const clear = new Uint8Array(width * height);
    const todo = [];
    for (let x = 0; x < width; x++) todo.push(x, x + (height - 1) * width);
    for (let y = 0; y < height; y++) todo.push(y * width, y * width + width - 1);
    while (todo.length) {
      const n = todo.pop();
      if (clear[n] || !same(n * 4, 0)) continue;
      clear[n] = 1;
      const x = n % width;
      if (x > 0) todo.push(n - 1);
      if (x < width - 1) todo.push(n + 1);
      if (n >= width) todo.push(n - width);
      if (n + width < width * height) todo.push(n + width);
    }
    for (let n = 0; n < width * height; n++) {
      const i = n * 4;
      if (clear[n]) { data[i + 3] = 0; continue; }
      if (tint) [data[i], data[i + 1], data[i + 2]] = tint[3 - Math.round(data[i] / 85)];
    }
  }

  // A LIVING DEX IN THE PANE. Each part the engine is asked for is drawn
  // only while the pane still shows what asked for it.
  let paneDrawn = 0;
  const lines = (name, list) => {
    const row = el('div', 'games-about__row');
    const dd = el('dd');
    dd.append(...list.map(line => el('div', '', line)));
    row.append(el('dt', '', name), dd);
    return row;
  };
  // An empty slot: the Pokémon it waits for, where its box is, and where
  // the account's games of the generation give it.
  function drawAwaited() {
    const x = slotsOfDex(bank)[awaited.at];
    $('games-pk-name').replaceChildren(slotName(x));
    $('games-pk-art').replaceChildren(face({ ...x, form: x.form ?? 0, shiny: bank.dex.shiny }, () => document.createDocumentFragment()));
    $('games-pk-about').hidden = false;
    $('games-pk-facts').replaceChildren(fact('Pokédex', `No. ${String(x.species).padStart(3, '0')}`),
      fact('Its slot', `${bank.boxes[Math.floor(awaited.at / BANK_SLOTS)]}, place ${awaited.at % BANK_SLOTS + 1}`),
      fact('Held', bank.dex.shiny ? 'Not yet. Only a shiny one fills it.' : 'Not yet'));
    if (!bank.dex.forms) drawForms(x.species);
    drawWhere(x);
  }
  // With Forms off, the forms of a species held in the generation's saves
  // and banks, and those missing.
  async function drawForms(species) {
    const ask = paneDrawn;
    const g = bank.dex.generation;
    const all = (await loadDex({ generation: g, forms: true, genders: false, final: false })).filter(x => x.species === species);
    if (ask !== paneDrawn || all.length < 2) return;
    const held = new Set(mons.filter(m => m.context === g && m.p.species === species && !m.p.egg).map(m => m.p.form));
    for (const s of saves) {
      if (!s.open || s.info.generation !== g) continue;
      for (const box of [PARTY, ...s.info.boxes.keys()]) {
        for (const q of box === PARTY ? s.open.party() : s.open.box(box)) if (q?.species === species && !q.egg) held.add(q.form);
      }
    }
    const label = x => x.label || `Form ${x.form + 1}`;
    const has = all.filter(x => held.has(x.form)).map(label);
    const lacks = all.filter(x => !held.has(x.form)).map(label);
    $('games-pk-forms-list').replaceChildren(fact('Held', has.join(', ') || 'None'), fact('Missing', lacks.join(', ') || 'None'));
    $('games-pk-forms').hidden = false;
  }
  // Where each of the account's games of the generation gives a Pokémon.
  const KIND = { wild: 'Wild', met: 'Met', trade: 'Traded in the game', egg: 'Hatched from an egg', event: 'An event gift' };
  const foundOf = new Map();
  async function drawWhere(x) {
    const ask = paneDrawn;
    const g = bank.dex.generation;
    const list = $('games-pk-where-list');
    const games = [...new Set(saves.filter(s => s.open && s.info.generation === g && CODES[s.game]).map(s => s.game))];
    $('games-pk-where').hidden = false;
    if (!games.length) { list.replaceChildren(fact('Games', `No game of generation ${g} is carried yet.`)); return; }
    list.replaceChildren(fact('Games', 'Looking…'));
    const found = await Promise.all(games.map(async game => {
      const key = `${CODES[game]}/${x.species}`;
      if (!foundOf.has(key)) foundOf.set(key, R.pokemon.found(CODES[game], x.species));
      return [game, await foundOf.get(key)];
    }));
    if (ask !== paneDrawn) return;
    const way = w => [KIND[w.kind] ?? w.kind, w.place, w.species !== x.species && `as ${w.name}`,
      w.kind !== 'egg' && (w.min === w.max ? `level ${w.min}` : `levels ${w.min} to ${w.max}`)].filter(Boolean).join(' · ');
    list.replaceChildren(...found.map(([game, ways]) => lines(game, ways.length ? ways.map(way) : ['Not in this game'])));
  }

  // THE EDITOR, in the pane in place of the facts: a field for each value
  // the Pokémon's game keeps, the moves it can learn first among the moves.
  // Done sets on the save only what was changed; what the games would not
  // accept is set all the same, and the mark says so.
  let fields = null;      // the values the fields started from, and the fields
  const idOf = label => `games-pk-f-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const labelFor = (label, input) => {
    input.id = idOf(label);
    const tag = el('label', 'rux--label', label);
    tag.htmlFor = input.id;
    return tag;
  };
  const textBox = (label, value, max, placeholder) => {
    const input = el('input', 'rux--text-input rux--layout--size-md');
    Object.assign(input, { type: 'text', value, maxLength: max, placeholder, autocomplete: 'off' });
    const outer = el('div', 'rux--text-input__field-outer-wrapper');
    const inner = el('div', 'rux--text-input__field-wrapper');
    inner.append(input);
    outer.append(inner);
    const item = el('div', 'rux--form-item rux--text-input-wrapper');
    item.append(labelFor(label, input), outer);
    return [item, input];
  };
  const numberBox = (label, value, min, max) => {
    const input = el('input');
    Object.assign(input, { type: 'number', value: String(value), min: String(min), max: String(max), step: '1', inputMode: 'numeric' });
    const wrap = el('div', 'rux--number__input-wrapper');
    wrap.append(input);
    const item = el('div', 'rux--form-item');
    const box = el('div', 'rux--number rux--number--md rux--number--nosteppers');
    box.append(labelFor(label, input), wrap);
    item.append(box);
    return [item, input];
  };
  // A count in a narrow column, named by its row: Carbon's number input
  // keeps room for its steppers, so a small text input takes digits.
  const countBox = (label, value) => {
    const input = el('input', 'rux--text-input rux--layout--size-sm');
    Object.assign(input, { type: 'text', value: String(value), inputMode: 'numeric', autocomplete: 'off' });
    input.setAttribute('aria-label', label);
    const outer = el('div', 'rux--text-input__field-outer-wrapper');
    const inner = el('div', 'rux--text-input__field-wrapper');
    inner.append(input);
    outer.append(inner);
    const item = el('div', 'rux--form-item rux--text-input-wrapper');
    item.append(outer);
    return [item, input];
  };
  const option = (value, text) => {
    const o = el('option', 'rux--select-option', text);
    o.value = String(value);
    return o;
  };
  const selectBox = (label, groups, value) => {
    const select = el('select', 'rux--select-input');
    for (const [name, list] of groups) {
      const into = name ? el('optgroup') : select;
      if (name) { into.label = name; select.append(into); }
      into.append(...list.map(([v, t]) => option(v, t)));
    }
    select.value = String(value);
    const wrap = el('div', 'rux--select-input__wrapper');
    const arrow = icon('#i-chevron--down');
    arrow.setAttribute('class', 'rux--select__arrow');
    wrap.append(select, arrow);
    const item = el('div', 'rux--form-item');
    const box = el('div', 'rux--select rux--layout--size-md');
    box.append(labelFor(label, select), wrap);
    item.append(box);
    return [item, select];
  };
  // An edit set on the save, the Pokémon's new bytes paired with its first
  // ones so Save names it edited, and its offered moves kept with it.
  function applyEdit(box, slot, want) {
    touch(box);
    const old = chosen.open.key(box, slot);
    const r = chosen.open.edit(box, slot, want);
    if (r.error) return r;
    const now = chosen.open.key(box, slot);
    const from = editedFrom.get(old) ?? old;
    editedFrom.delete(old);
    if (now !== from) editedFrom.set(now, from);
    if (learnable.has(old)) { learnable.set(now, learnable.get(old)); learnable.delete(old); }
    edited();
    return r;
  }
  // THE MOVES A TRADE'S EVOLUTION OFFERS, as the game asks: one learned in
  // place of a move it knows, or in an empty place; left alone, none is.
  function drawLearn(p, banked) {
    const area = $('games-pk-learn');
    const key = editable(picked?.side) && !editing ? chosen.open.key(boxOf(picked.side), picked.slot) : null;
    const offer = key ? learnable.get(key) : null;
    $('games-pk-learn-go').hidden = !offer?.length;
    if (!offer?.length) {
      area.replaceChildren();
      window.Rux.modal.close($('games-pk-learn-modal'));
      return;
    }
    const { moves: ids } = chosen.open.editable(boxOf(picked.side), picked.slot);
    const names = chosen.open.detail(boxOf(picked.side), picked.slot).moves ?? [];
    let named = 0;
    const places = ids.flatMap((id, n) => (id ? [[n, names[named++] ?? `Move ${id}`]] : []));
    const empty = ids.indexOf(0);
    if (empty >= 0) places.unshift([empty, 'An empty place']);
    const [learnItem, learnSelect] = selectBox('Can learn as it evolved', [[null, offer.map(m => [m.id, m.name])]], offer[0].id);
    const [placeItem, placeSelect] = selectBox('In place of', [[null, places]], places[0][0]);
    const go = el('button', 'rux--btn rux--btn--secondary rux--layout--size-md', 'Learn');
    go.type = 'button';
    go.disabled = banked;
    if (banked) go.title = 'It is the bank’s until Save. Save, then teach it.';
    go.addEventListener('click', () => {
      const id = Number(learnSelect.value);
      const moves = [...ids];
      moves[Number(placeSelect.value)] = id;
      const r = applyEdit(boxOf(picked.side), picked.slot, { moves });
      if (r.error) { say(whyNot(r.error, nameOf(p))); return; }
      const now = chosen.open.key(boxOf(picked.side), picked.slot);
      const left = (learnable.get(now) ?? []).filter(m => m.id !== id);
      if (left.length) learnable.set(now, left); else learnable.delete(now);
      said = null;
      window.Rux.modal.close($('games-pk-learn-modal'));
      draw();
    });
    const row = el('div', 'games-pk-learn__go');
    row.append(go);
    area.replaceChildren(learnItem, placeItem, row);
  }
  $('games-pk-learn-go').addEventListener('click', () => window.Rux.modal.open($('games-pk-learn-modal')));
  function startEdit() {
    const p = picked && pokemonAt(picked);
    if (!p || !editable(picked.side)) return;
    const was = chosen.open.editable(boxOf(picked.side), picked.slot);
    if (was.error) { say(whyNot(was.error, nameOf(p))); return; }
    chosen.lists ??= chosen.open.lists();
    const L = chosen.lists;
    const named = new Map(L.moves.map(m => [m.id, m.name]));
    const parts = [];
    const f = { was };
    [parts[0], f.nickname] = textBox('Nickname', was.nickname, chosen.info.generation >= 6 ? 12 : 10, was.species);
    [parts[1], f.level] = numberBox('Level', was.level, 1, 100);
    if (was.nature !== undefined) [parts[2], f.nature] = selectBox('Nature', [[null, L.natures.map(n => [n.id, n.name])]], was.nature);
    if (was.abilities) {
      // A species with one ability lists it in both places; it is offered once.
      const once = was.abilities.filter((a, i) => was.abilities.findIndex(b => b.name === a.name) === i);
      const now = once.find(a => a.name === was.abilities[was.ability]?.name) ?? once[0];
      [parts[3], f.ability] = selectBox('Ability', [[null, once.map(a => [a.id, a.name])]], now.id);
      f.abilityWas = now.id;
    }
    if (was.item !== undefined) [parts[4], f.item] = selectBox('Held item', [[null, [[0, 'None'], ...L.items.filter(i => i.id).map(i => [i.id, i.name])]]], was.item);
    const learns = new Set(was.learns);
    const byName = ids => ids.map(id => [id, named.get(id) ?? `Move ${id}`]).sort((a, b) => a[1].localeCompare(b[1]));
    const others = byName(L.moves.map(m => m.id).filter(id => id && !learns.has(id)));
    f.moves = was.moves.map((m, n) => {
      const [item, select] = selectBox(`Move ${n + 1}`, [[null, [[0, 'None']]], ['It can learn', byName(was.learns)], ['Others', others]], m);
      parts.push(item);
      return select;
    });
    if (was.shiny !== undefined) {
      const wrap = el('div', 'rux--form-item rux--checkbox-wrapper');
      const box = el('input', 'rux--checkbox');
      Object.assign(box, { type: 'checkbox', id: 'games-pk-f-shiny', checked: was.shiny });
      const tag = el('label', 'rux--checkbox-label');
      tag.htmlFor = box.id;
      tag.append(el('span', 'rux--checkbox-label-text', 'Shiny'));
      wrap.append(box, tag);
      parts.push(wrap);
      f.shiny = box;
    }
    // The stats, each its name over its value at this level, its IV and its EV.
    const table = el('div', 'games-pk-edit__stats');
    table.setAttribute('role', 'group');
    table.setAttribute('aria-label', 'Stats');
    table.append(el('span', 'games-pk-edit__stat-head', 'Stat'), el('span', 'games-pk-edit__stat-head', 'IV'), el('span', 'games-pk-edit__stat-head', 'EV'));
    f.stats = was.stats.map((st, index) => {
      const [ivItem, iv] = countBox(`${st.name} IV, 0 to ${st.maxIv}`, st.iv);
      const [evItem, ev] = countBox(`${st.name} EV, 0 to ${st.maxEv}`, st.ev);
      if (st.ivFixed) { iv.readOnly = true; iv.title = 'It follows from the other IVs.'; }
      const name = el('span', 'games-pk-edit__stat');
      name.append(el('span', '', st.name), el('span', 'games-row__sub', String(st.value)));
      table.append(name, ivItem, evItem);
      return { index, st, iv, ev };
    });
    parts.push(table);
    $('games-pk-edit-fields').replaceChildren(...parts.filter(Boolean));
    $('games-pk-edit-note').textContent = was.evTotal ? `The games allow ${was.evTotal} EVs in all.` : '';
    fields = f;
    editing = { box: boxOf(picked.side), slot: picked.slot };
    $('games-pk-edit-h').textContent = `Edit ${nameOf(p)}`;
    window.Rux.modal.open($('games-pk-edit-modal'));
    f.nickname.focus();
  }
  $('games-pk-edit-go').addEventListener('click', startEdit);
  // Cancel, the close button or Escape leaves the Pokémon as it was.
  $('games-pk-edit-modal').addEventListener('rux:modal-closed', () => { if (editing) { editing = null; drawMon(); } });
  // A whole number from a field, or null where it is not one in its range.
  const whole = (input, min, max) => {
    const n = Number(input.value);
    return input.value.trim() !== '' && Number.isInteger(n) && n >= min && n <= max ? n : null;
  };
  $('games-pk-edit').addEventListener('submit', e => {
    e.preventDefault();
    if (!editing || !fields) return;
    const { was } = fields;
    const note = $('games-pk-edit-note');
    const want = {};
    const nickname = fields.nickname.value.trim();
    if (nickname !== was.nickname && !(nickname === was.species && !was.nickname)) want.nickname = nickname;
    const level = whole(fields.level, 1, 100);
    if (level == null) { note.textContent = 'A level is 1 to 100.'; fields.level.focus(); return; }
    if (level !== was.level) want.level = level;
    if (fields.nature && Number(fields.nature.value) !== was.nature) want.nature = Number(fields.nature.value);
    if (fields.ability && Number(fields.ability.value) !== fields.abilityWas) want.ability = Number(fields.ability.value);
    if (fields.item && Number(fields.item.value) !== was.item) want.item = Number(fields.item.value);
    const moves = fields.moves.map(m => Number(m.value));
    if (moves.join() !== was.moves.join()) want.moves = moves;
    if (fields.shiny && fields.shiny.checked !== was.shiny) want.shiny = fields.shiny.checked;
    const stats = [];
    for (const { index, st, iv, ev } of fields.stats) {
      const [i, v] = [whole(iv, 0, st.maxIv), whole(ev, 0, st.maxEv)];
      if (i == null) { note.textContent = `An IV is 0 to ${st.maxIv}.`; iv.focus(); return; }
      if (v == null) { note.textContent = `An EV is 0 to ${st.maxEv}.`; ev.focus(); return; }
      const change = { index };
      if (i !== st.iv && !st.ivFixed) change.iv = i;
      if (v !== st.ev) change.ev = v;
      if (Object.keys(change).length > 1) stats.push(change);
    }
    if (stats.length) want.stats = stats;
    if (Object.keys(want).length) {
      const r = applyEdit(editing.box, editing.slot, want);
      if (r.error) { note.textContent = whyNot(r.error, nameOf(pokemonAt(picked))); return; }
    }
    editing = null;
    said = null;
    window.Rux.modal.close($('games-pk-edit-modal'));
    draw();
  });

  // THE BAG of the save shown: a copy is changed in the dialog, and Done
  // sets it on the save.
  const bagModal = $('games-pk-bag-modal');
  let bag = null;         // the bag in the dialog, as the engine gives it
  let bagStart = '';
  const POCKETS = { Items: 'Items', KeyItems: 'Key items', TMHMs: 'TMs and HMs', Medicine: 'Medicine', Berries: 'Berries', Balls: 'Poké Balls',
    BattleItems: 'Battle items', MailItems: 'Mail', PCItems: 'PC', ZCrystals: 'Z-Crystals', Treasure: 'Treasures', Candy: 'Candy', Ingredients: 'Ingredients', FreeSpace: 'Free space' };
  const pocketName = type => POCKETS[type] ?? type.replace(/([a-z])([A-Z])/g, '$1 $2');
  function openBag() {
    bag = chosen.open.bag();
    if (bag.error) { say(`${chosen.game}’s bag cannot be read.`); return; }
    bagStart = JSON.stringify(bag);
    $('games-pk-bag-h').textContent = `${chosen.game}’s bag`;
    $('games-pk-bag-money').value = String(bag.money);
    $('games-pk-bag-money').max = String(bag.maxMoney);
    $('games-pk-bag-pocket').replaceChildren(...bag.pockets.map((p, i) => option(i, pocketName(p.type))));
    $('games-pk-bag-note').textContent = '';
    drawPocket();
    window.Rux.modal.open(bagModal);
  }
  const pocketShown = () => bag.pockets[Number($('games-pk-bag-pocket').value) || 0];
  function drawPocket() {
    const pocket = pocketShown();
    const rows = pocket.items.map(it => {
      const li = el('li', 'games-pk-bag__item');
      const [count, input] = countBox(`${it.name}, how many, 1 to ${pocket.max}`, it.count);
      input.addEventListener('input', () => { it.count = Number(input.value); });
      const drop = el('button', 'rux--btn rux--btn--ghost rux--btn--icon-only rux--layout--size-sm');
      drop.type = 'button';
      drop.title = `Take out ${it.name}`;
      drop.setAttribute('aria-label', drop.title);
      drop.append(icon('#i-trash-can'));
      drop.addEventListener('click', () => { pocket.items.splice(pocket.items.indexOf(it), 1); drawPocket(); });
      li.append(el('span', 'games-pk-bag__name', it.name), count, drop);
      return li;
    });
    $('games-pk-bag-items').replaceChildren(...(rows.length ? rows : [el('li', 'games-row__sub', 'Nothing in this pocket.')]));
    const held = new Set(pocket.items.map(it => it.id));
    const can = pocket.can.filter(it => !held.has(it.id));
    $('games-pk-bag-new').replaceChildren(...can.map(it => option(it.id, it.name)));
    $('games-pk-bag-new').disabled = $('games-pk-bag-add').disabled = !can.length || pocket.items.length >= pocket.room;
  }
  $('games-pk-bag-pocket').addEventListener('change', () => { $('games-pk-bag-note').textContent = ''; drawPocket(); });
  $('games-pk-bag-add').addEventListener('click', () => {
    const pocket = pocketShown();
    const id = Number($('games-pk-bag-new').value);
    const it = pocket.can.find(x => x.id === id);
    if (!it || pocket.items.length >= pocket.room) return;
    pocket.items.push({ id, name: it.name, count: 1 });
    drawPocket();
    $('games-pk-bag-items').querySelector('li:last-child input')?.focus();
  });
  $('games-pk-bag-money').addEventListener('input', e => { bag.money = Number(e.target.value); });
  $('games-pk-bag-form').addEventListener('submit', e => {
    e.preventDefault();
    const note = $('games-pk-bag-note');
    if (!Number.isInteger(bag.money) || bag.money < 0 || bag.money > bag.maxMoney) { note.textContent = `Money is 0 to ${bag.maxMoney}.`; return; }
    for (const p of bag.pockets) {
      const bad = p.items.find(it => !Number.isInteger(it.count) || it.count < 1 || it.count > p.max);
      if (bad) { note.textContent = `${pocketName(p.type)} holds 1 to ${p.max} of ${bad.name}.`; return; }
    }
    if (JSON.stringify(bag) !== bagStart) {
      const r = chosen.open.setBag({ money: bag.money, pockets: bag.pockets.map(p => ({ type: p.type, items: p.items.map(({ id, count }) => ({ id, count })) })) });
      if (r.error) { note.textContent = r.error === 'room' ? `${pocketName(r.pocket)} has no room for so many items.` : 'That pocket cannot hold one of its items.'; return; }
      edited();
    }
    window.Rux.modal.close(bagModal);
    said = null;
    draw();
  });

  // A POKÉMON FROM OUTSIDE, an event gift, a Showdown set or a file, into
  // the first empty slot of the save's box shown by the games' own route.
  // The reason it cannot go, or null.
  function arrive(bytes, context, name) {
    if (!bytes?.length) return whyNot('unreadable', name);
    const at = shown.save.findIndex(x => !x);
    if (at < 0) return 'This box is full. Show one with room.';
    touch(stop);
    const r = chosen.open.put(stop, at, bytes, context);
    edited();
    if (r.error) return whyNot(r.error, name);
    picked = { side: 'save', slot: r.slot };
    group = new Set([r.slot]);
    said = null;
    draw();
    return null;
  }

  // THE TRAINER of the save shown: Done sets what was changed on the save.
  const trainerModal = $('games-pk-trainer-modal');
  let trainer = null;     // the trainer as the engine gives it, and its fields
  function openTrainer() {
    const was = chosen.open.trainer();
    const f = {};
    const parts = [];
    let item;
    [item, f.name] = textBox('Name', was.name, was.maxName, '');
    parts.push(item);
    if (was.gender != null) {
      [item, f.gender] = selectBox('Gender', [['', [[0, 'Boy'], [1, 'Girl']]]], was.gender);
      parts.push(item);
    }
    const digits = (label, value) => { const [i, input] = textBox(label, String(value), 10, ''); input.inputMode = 'numeric'; parts.push(i); return input; };
    f.id = digits('ID', was.id);
    if (was.sid != null) f.sid = digits('Secret ID', was.sid);
    f.hours = digits('Hours played', was.hours);
    f.minutes = digits('Minutes', was.minutes);
    f.seconds = digits('Seconds', was.seconds);
    $('games-pk-trainer-fields').replaceChildren(...parts);
    $('games-pk-trainer-h').textContent = `${chosen.game}’s trainer`;
    $('games-pk-trainer-note').textContent = '';
    trainer = { was, f };
    window.Rux.modal.open(trainerModal);
  }
  $('games-pk-trainer-form').addEventListener('submit', e => {
    e.preventDefault();
    const { was, f } = trainer;
    const note = $('games-pk-trainer-note');
    const want = {};
    const name = f.name.value.trim();
    if (!name) { note.textContent = 'A trainer has a name.'; f.name.focus(); return; }
    if (name !== was.name) want.name = name;
    if (f.gender && Number(f.gender.value) !== was.gender) want.gender = Number(f.gender.value);
    const LIMITS = [['id', 'An ID', was.maxId], ['sid', 'A secret ID', was.maxSid], ['hours', 'Hours played', 999], ['minutes', 'Minutes', 59], ['seconds', 'Seconds', 59]];
    for (const [key, words, max] of LIMITS) {
      if (!f[key]) continue;
      const n = whole(f[key], 0, max);
      if (n == null) { note.textContent = `${words} is 0 to ${max}.`; f[key].focus(); return; }
      if (n !== was[key]) want[key] = n;
    }
    if (Object.keys(want).length) {
      chosen.open.setTrainer(want);
      const now = chosen.open.trainer();
      Object.assign(chosen.info, { trainer: now.name, hours: now.hours, minutes: now.minutes });
      edited();
      drawProfile();
    }
    window.Rux.modal.close(trainerModal);
    said = null;
    draw();
  });

  // THE POKÉDEX of the save shown: each species' state is changed in the
  // dialog, and Done sets the whole on the save. A species caught is seen.
  const dexModal = $('games-pk-dex-modal');
  let dex = null;         // `{ names, state }`, each species 0 not seen, 1 seen, 2 caught
  const DEX_STATES = [[0, 'Not seen'], [1, 'Seen'], [2, 'Caught']];
  const dexText = which => dex.state.map(n => (n >= which ? '1' : '0')).join('');
  function openDex() {
    const d = chosen.open.dex();
    if (d.error) return;
    dex = { names: d.names, state: d.names.map((_, i) => (d.caught[i] === '1' ? 2 : d.seen[i] === '1' ? 1 : 0)) };
    dex.start = dexText(1) + dexText(2);
    $('games-pk-dex-h').textContent = `${chosen.game}’s Pokédex`;
    $('games-pk-dex-input').value = '';
    drawDex();
    window.Rux.modal.open(dexModal);
  }
  const dexShown = () => {
    const q = $('games-pk-dex-input').value.trim().toLowerCase();
    return dex.names.flatMap((name, i) => (!q || name.toLowerCase().includes(q) || String(i + 1) === q ? [i] : []));
  };
  const drawDexCount = () => {
    const count = n => dex.state.filter(x => x >= n).length;
    $('games-pk-dex-count').textContent = `${count(1)} seen, ${count(2)} caught of ${dex.names.length}`;
  };
  function drawDex() {
    drawDexCount();
    $('games-pk-dex-list').replaceChildren(...dexShown().map(i => {
      const li = el('li', 'games-pk-dex__row');
      const select = el('select', 'rux--select-input');
      select.append(...DEX_STATES.map(([v, t]) => option(v, t)));
      select.value = String(dex.state[i]);
      select.setAttribute('aria-label', dex.names[i]);
      select.addEventListener('change', () => { dex.state[i] = Number(select.value); drawDexCount(); });
      const wrap = el('div', 'rux--select-input__wrapper');
      const arrow = icon('#i-chevron--down');
      arrow.setAttribute('class', 'rux--select__arrow');
      wrap.append(select, arrow);
      const box = el('div', 'rux--select rux--layout--size-sm');
      box.append(wrap);
      li.append(el('span', 'games-pk-dex__name', `${String(i + 1).padStart(3, '0')} ${dex.names[i]}`), box);
      return li;
    }));
  }
  $('games-pk-dex-input').addEventListener('input', drawDex);
  $('games-pk-dex-all').addEventListener('click', () => { for (const i of dexShown()) dex.state[i] = 2; drawDex(); });
  $('games-pk-dex-none').addEventListener('click', () => { for (const i of dexShown()) dex.state[i] = 0; drawDex(); });
  $('games-pk-dex-form').addEventListener('submit', e => {
    e.preventDefault();
    if (dexText(1) + dexText(2) !== dex.start) {
      chosen.open.setDex(dexText(1), dexText(2));
      edited();
    }
    window.Rux.modal.close(dexModal);
    said = null;
    draw();
  });

  // EVENT GIFTS for the game shown, found by title or species; a gift's
  // title is in the language of its event, and where it has none its
  // species stands for it.
  const giftModal = $('games-pk-gift-modal');
  function drawGifts() {
    const q = $('games-pk-gift-input').value.trim().toLowerCase();
    const all = chosen.open.gifts();
    const found = all.filter(g => !q || g.title.toLowerCase().includes(q) || g.name.toLowerCase().includes(q));
    $('games-pk-gift-list').replaceChildren(...found.slice(0, MOST).map(g => {
      const li = el('li', 'rux--contained-list-item rux--contained-list-item--clickable');
      const b = el('button', 'rux--contained-list-item__content games-row');
      b.type = 'button';
      const main = el('span', 'games-row__main');
      const about = [g.egg ? `${g.name} egg` : `${g.name}, level ${g.level}`, g.shiny && 'shiny'].filter(Boolean).join(' · ');
      main.append(el('span', '', g.title.trim() || g.name), el('span', 'games-row__sub', about));
      b.append(main);
      b.addEventListener('click', () => {
        const why = arrive(chosen.open.gift(g.index), chosen.info.context, g.name);
        $('games-pk-gift-note').textContent = why ?? '';
        if (!why) window.Rux.modal.close(giftModal);
      });
      li.append(b);
      return li;
    }));
    $('games-pk-gift-note').textContent = !found.length ? 'No gift matches.'
      : found.length > MOST ? `The first ${MOST} of ${found.length}. Type more to narrow them.` : `${found.length} gift${found.length === 1 ? '' : 's'}`;
  }
  giftModal.addEventListener('rux:modal-opened', () => { $('games-pk-gift-h').textContent = `${chosen.game}’s event gifts`; drawGifts(); $('games-pk-gift-input').select(); });
  $('games-pk-gift-input').addEventListener('input', drawGifts);

  // A SHOWDOWN SET made into a Pokémon of the game shown, the save's
  // trainer its trainer.
  const setModal = $('games-pk-set-modal');
  function openSet() {
    $('games-pk-set-note').textContent = '';
    window.Rux.modal.open(setModal);
  }
  $('games-pk-set-form').addEventListener('submit', e => {
    e.preventDefault();
    const text = $('games-pk-set-text').value;
    const bytes = chosen.open.fromShowdown(text);
    const why = bytes.length ? arrive(bytes, chosen.info.context, text.split('\n')[0].split('@')[0].trim()) : `That is no set ${chosen.game} can make.`;
    $('games-pk-set-note').textContent = why ?? '';
    if (!why) { $('games-pk-set-text').value = ''; window.Rux.modal.close(setModal); }
  });

  // A POKÉMON FILE, as PKHeX and PKSM keep one, of any game: it arrives by
  // the games' own route, as one from the bank does.
  $('games-pk-file').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const read = await R.pokemon.fromFile(new Uint8Array(await file.arrayBuffer()), file.name);
    const why = read.error ? `${file.name} is no Pokémon file the engine reads.` : arrive(read.bytes, read.context, file.name);
    if (why) say(why);
  });

  // THE CHOSEN POKÉMON OUT: its Showdown set copied, or its file kept.
  const chosenBytes = () => bytesAt(picked);
  $('games-pk-to-set').addEventListener('click', async () => {
    const text = await R.pokemon.showdown(...chosenBytes());
    try { await navigator.clipboard.writeText(text); say(`${nameOf(pokemonAt(picked))}’s Showdown set is copied.`); }
    catch { say('The set could not be copied.'); }
  });
  $('games-pk-to-file').addEventListener('click', async () => {
    const out = await R.pokemon.toFile(...chosenBytes());
    if (out.error) { say('That Pokémon cannot be kept as a file.'); return; }
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([out.bytes]));
    a.download = out.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 0);
  });

  // A SAVE CHOSEN: its profile, the bar at the foot, its party and the box
  // the game stands at, or the box and slot asked for. Another save is chosen
  // only once what waits is saved or undone, since a Save writes one save.
  function choose(s, box = null, slot = null) {
    if (s !== chosen && chosen && changes().dirty) { openSave(() => choose(s, box, slot)); return; }
    chosen = s;
    shownOf.set(s.game, s);
    said = null;
    editing = null;
    drawProfile();
    stop = box == null || box === PARTY ? s.info.box : box;
    picked = slot == null ? null : { side: box === PARTY ? 'party' : 'save', slot };
    group = new Set(slot == null ? [] : [slot]);
    awaited = null;
    draw();
  }

  // THE BANKS, read from Supabase, each Pokémon described by the engine.
  async function loadBank() {
    const [rows, pokemon] = await Promise.all([B.banks(), B.pokemon()]);
    inSupabase = new Set(rows.map(k => k.id));
    const named = name => rows.some(k => k.name === name);
    kept.banks = [...rows,
      ...(rows.some(k => !k.field) ? [] : [{ id: crypto.randomUUID(), name: 'Bank', boxes: ['Box 1'], position: 0, dex: null, field: false }]),
      ...(rows.some(k => k.field) ? [] : [{ id: crypto.randomUUID(), name: named('Field') ? 'The field' : 'Field', boxes: ['Field'], position: 0, dex: null, field: true }])];
    await Promise.all(rows.filter(k => k.dex).map(k => loadDex(k.dex)));
    kept.mons = await Promise.all(pokemon.map(async m => {
      const d = await R.pokemon.describe(m.data, m.context);
      return { ...m, p: d.pokemon ?? UNREADABLE, facts: d.facts ?? null };
    }));
    resetBank();
  }
  function resetBank() {
    banks = kept.banks.map(k => ({ ...k, boxes: [...k.boxes] }));
    mons = kept.mons.map(m => ({ ...m }));
    arrived.clear();
    made.clear();
    bank = banks.find(k => k.id === bank?.id && !k.field) ?? banks.find(k => !k.field);
    field = banks.find(k => k.field);
    banks.forEach(grow);
    bankBox = Math.min(bankBox, bank.boxes.length - 1);
  }
  // A save opened again from its bytes, in place of the one changed.
  async function reopen(s, bytes = s.bytes) {
    const open = await R.pokemon.open(bytes, fileOf(s));
    if (!open) throw new Error(`${s.game} could not be read again. Reload the page.`);
    return open;
  }
  function take(s, open) {
    s.open?.close();
    const info = open.info();
    Object.assign(s, { open, info, names: [...info.boxes], at: optionsOf(open) });
  }
  async function undo() {
    if (chosen && saveChanges().changed) take(chosen, await reopen(chosen));
    before.clear();
    editedFrom.clear();
    tradedIn.clear();
    editing = null;
    edited();
    resetBank();
    said = null;
  }

  // SAVE. The emulator a save's folder is carried for, as emulators.json
  // names it.
  const emulatorOf = (all, path) => Object.keys(all.macSaves).find(name => (all.macSaves[name].places ?? []).some(p => p.stored && path.startsWith(`${p.stored}/`)));
  const carries = async () => Boolean(R.carry && R.helper?.onMac && await R.helper.status().catch(() => null));
  const rowOf = async path => (await R.data.files(path)).find(f => f.path === path) ?? null;
  // Whether two saves hold the same box names, the same bag, trainer and
  // Pokédex, and the same Pokémon in every box slot and the party.
  const sameAs = (a, b) => {
    const [ia, ib] = [a.info(), b.info()];
    if (ia.boxes.join('\n') !== ib.boxes.join('\n') || ia.party !== ib.party || JSON.stringify(optionsOf(a)) !== JSON.stringify(optionsOf(b))) return false;
    for (let box = PARTY; box < ia.boxes.length; box += 1) {
      const slots = box === PARTY ? ia.party : ia.slots;
      for (let n = 0; n < slots; n += 1) if (hex(a.read(box, n)) !== hex(b.read(box, n))) return false;
    }
    return true;
  };
  const cardName = () => `Before the bank, ${new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;

  // A save written in three steps, so a trade checks both saves before it
  // keeps either and keeps both before it writes either: `readySave` looks at
  // the save and reads the new one back, from `open`, the save as changed;
  // `keepSave` keeps the save as it stood; `putSave` writes the new one.
  async function readySave(s, tell, open = s.open) {
    const emulator = emulatorOf(await R.emulators(), s.file.path);
    const onMac = emulator && await carries();
    tell(`Looking at ${s.game}.`);
    if (onMac && (await R.carry.run(emulator))?.running) throw new Error(`Quit ${emulator} first. A save is not written while its emulator runs.`);
    if ((await rowOf(s.file.path))?.sha1 !== s.file.sha1) throw new Error(`${s.game} was played since this page opened it. Reload the page, then move the Pokémon again.`);

    tell(`Reading the new ${s.game} back.`);
    const bytes = open.write();
    const again = await reopen(s, bytes);
    if (!sameAs(again, open)) { again.close(); throw new Error(`The new ${s.game} did not read back the same, so nothing was written.`); }
    return { s, open, bytes, again, sha1: await sha1Of(bytes), emulator: onMac ? emulator : null };
  }
  // What Save keeps of a save before writing it: a card out keeps itself
  // among its copies, the save in use becomes a card of its own.
  const keptAs = s => (s.card ? `${titleOf(s)} as it stands is kept first, among its earlier copies.`
    : `${s.game} as it stands is kept first, as a card in its game’s Save list.`);
  // A card out keeps itself as it stood among its file's copies, which the
  // write below adds to; the save in use is kept as a card of its own.
  async function keepSave(w, tell) {
    const { s } = w;
    if (s.card) return;
    tell(`Keeping ${s.game} as it stood.`);
    w.card = await R.carry.keepCard([{ path: s.file.path, sha1: s.file.sha1, size: s.file.size, saved: s.file.saved_at, mac: s.file.mac }], cardName());
  }
  async function putSave(w, tell) {
    const { s, bytes, sha1, again } = w;
    tell(`Writing ${s.game}.`);
    await R.data.keepCopy({ path: s.file.path, sha1, size: bytes.length, saved: new Date().toISOString(), mac: null }, async () => new Blob([bytes]));
    const row = await rowOf(s.file.path);
    if (row?.sha1 !== sha1) throw new Error(`Supabase does not show the new ${s.game}. Reload the page and look before saving again.`);
    Object.assign(s, { file: row, bytes });
    if (w.open !== s.open) w.open.close();
    take(s, again);
    w.written = true;
  }
  const letGoOf = w => { if (!w.written) w.again.close(); };
  async function writeSave(s, tell) {
    const w = await readySave(s, tell);
    try {
      await keepSave(w, tell);
      await putSave(w, tell);
    } finally { letGoOf(w); }
    before.clear();
    editedFrom.clear();
    tradedIn.clear();
    edited();
    return { card: w.card, emulator: w.emulator };
  }
  async function writeBank(b) {
    const same = k => { const w = kept.banks.find(x => x.id === k.id); return inSupabase.has(k.id) && w.name === k.name && sameKind(w.dex, k.dex) && w.boxes.join('\n') === k.boxes.join('\n'); };
    for (const k of banks) if (!same(k)) await B.keepBank(k);
    await B.drop(b.out.map(m => m.id));
    await B.keep([...b.added, ...b.moved]);
    // A bank deleted holds no Pokémon by now, so none goes with it.
    for (const w of kept.banks) if (inSupabase.has(w.id) && !banks.some(k => k.id === w.id)) await B.dropBank(w.id);
    await loadBank();
  }
  async function save(tell) {
    const c = changes();
    if (c.saveChanged) owed = { game: titleOf(chosen), ...await writeSave(chosen, tell) };
    if (c.bank.banks || c.bank.added.length || c.bank.out.length || c.bank.moved.length) {
      tell('Writing the bank.');
      try { await writeBank(c.bank); } catch (error) {
        console.error(error);
        throw new Error(owed ? 'The save is written. The bank is not yet: Save again.' : 'The bank could not be written. Save again.');
      }
    }
    const wrote = owed;
    owed = null;
    if (wrote?.emulator) {
      tell('Bringing the save to this Mac.');
      await R.carry.run(wrote.emulator).catch(error => console.error(error));
    }
    if (!wrote) return 'Saved.';
    return wrote.card ? `Saved. ${wrote.game} as it stood is the card “${wrote.card.name}”.` : `Saved. ${wrote.game} as it stood is among its kept copies.`;
  }

  // THE SAVE DIALOG: each change, and what Save keeps first. Cancel leaves
  // everything waiting; Undo puts the boxes back as Supabase holds them.
  const dialog = $('games-pk-save-modal');
  function openSave(then = null) {
    const c = changes();
    $('games-pk-changes').replaceChildren(...c.lines.map(([name, word]) => {
      const li = el('li');
      li.append(el('span', '', name), el('span', 'games-row__sub', word));
      return li;
    }));
    $('games-pk-save-note').textContent = owed ? 'The save is written. The bank is not yet.'
      : c.saveChanged ? keptAs(chosen)
        : 'Only the bank changes. No save is written.';
    $('games-pk-undo').disabled = Boolean(owed);
    window.Rux.modal.open(dialog, $('games-pk-save'));
    after = then;
  }
  dialog.addEventListener('rux:modal-closed', () => { if (!busy) after = null; });
  $('games-pk-save').addEventListener('click', () => openSave());
  const working = on => {
    busy = on;
    for (const id of ['games-pk-save-go', 'games-pk-undo']) $(id).disabled = on || (id === 'games-pk-undo' && Boolean(owed));
  };
  // What the dialog was opened on the way to goes on once it is done with.
  const done = text => {
    const go = after;
    after = null;
    window.Rux.modal.close(dialog);
    go?.();
    said = text;
    draw();
  };
  $('games-pk-save-go').addEventListener('click', async () => {
    if (busy) return;
    working(true);
    const note = $('games-pk-save-note');
    try {
      const text = await save(words => { note.textContent = words; });
      working(false);
      done(text);
    } catch (error) {
      console.error(error);
      working(false);
      note.textContent = error?.message ?? 'Save did not finish. Try again.';
      draw();
    }
  });
  $('games-pk-undo').addEventListener('click', async () => {
    if (busy) return;
    working(true);
    try { await undo(); } catch (error) { console.error(error); R.notice(error?.message ?? 'The changes could not be undone. Reload the page.'); }
    working(false);
    done(null);
  });
  // Leaving the page with changes waiting asks first.
  window.addEventListener('beforeunload', e => { if (bank && changes().dirty) e.preventDefault(); });

  // A SWAP WITH ANOTHER SAVE, from the bar's Trade. The trade is made on
  // copies of both saves, opened from their bytes, so the dialog says what
  // each Pokémon becomes before anything is written; Trade and save checks
  // both copies, keeps both saves as cards, then writes both. It starts
  // only with nothing waiting, because the save shown holds no change then
  // and the copies are the saves as Supabase holds them.
  const tradeDialog = $('games-pk-trade-modal');
  let trading = null;     // `{ given, other, box, slot, copies, r }`, the trade the dialog shows
  const dropCopies = () => { for (const c of trading?.copies ?? []) c.close(); if (trading) trading.copies = null; };
  function openTrade() {
    const p = picked && pokemonAt(picked);
    if (!p || !chosen) return;
    if (bankSide(picked.side)) { tradeIn(shown[picked.side][picked.slot]); return; }
    if (changes().dirty) { say('Save or undo what waits first, then trade.'); return; }
    const others = saves.filter(o => o !== chosen && o.open && trades(chosen.game, o.game));
    if (!others.length) return;
    trading = { given: { box: boxOf(picked.side), slot: picked.slot, p }, other: others[0], box: others[0].info.party ? PARTY : 0, slot: null, copies: null, r: null };
    drawTrade(others);
    window.Rux.modal.open(tradeDialog, $('games-pk-trade'));
  }
  // The other save's Pokémon in a box, each `[slot, name]`.
  const offered = (o, box) => (box === PARTY ? o.open.party() : o.open.box(box)).flatMap((x, n) => (x && !x.egg ? [[n, `${nameOf(x)}, level ${x.level}`]] : []));
  function drawTrade(others) {
    const { other } = trading;
    const boxes = [...(other.info.party ? [[PARTY, 'Party']] : []), ...other.info.boxes.map((name, n) => [n, name])];
    const held = offered(other, trading.box);
    if (trading.slot == null || !held.some(([n]) => n === trading.slot)) trading.slot = held[0]?.[0] ?? null;
    const [saveItem, saveSelect] = selectBox('Trade with', [[null, others.map((o, n) => [n, `${titleOf(o)}, ${o.info.trainer}`])]], others.indexOf(other));
    const [boxItem, boxSelect] = selectBox('From', [[null, boxes]], trading.box);
    const [monItem, monSelect] = selectBox('For', [[null, held.length ? held : [['', 'No Pokémon here']]]], trading.slot ?? '');
    monSelect.disabled = !held.length;
    saveSelect.addEventListener('change', () => { trading.other = others[Number(saveSelect.value)]; trading.box = trading.other.info.party ? PARTY : 0; trading.slot = null; drawTrade(others); });
    boxSelect.addEventListener('change', () => { trading.box = Number(boxSelect.value); trading.slot = null; drawTrade(others); });
    monSelect.addEventListener('change', () => { trading.slot = Number(monSelect.value); tryTrade(); });
    $('games-pk-trade-fields').replaceChildren(saveItem, boxItem, monItem);
    tryTrade();
  }
  // The trade made on fresh copies of both saves, and what it did.
  async function tryTrade() {
    dropCopies();
    trading.r = null;
    const ask = trading;
    const note = $('games-pk-trade-note');
    const go = $('games-pk-trade-go');
    go.disabled = true;
    $('games-pk-trade-result').replaceChildren();
    note.textContent = '';
    if (trading.slot == null) { note.textContent = `Choose a Pokémon of ${trading.other.game} to trade for ${nameOf(trading.given.p)}.`; return; }
    const copies = [await reopen(chosen), await reopen(trading.other)];
    if (trading !== ask || ask.copies) { copies.forEach(c => c.close()); return; }
    ask.copies = copies;
    const r = copies[0].trade(ask.given.box, ask.given.slot, copies[1], ask.box, ask.slot);
    if (r.error) { note.textContent = TRADE_WHY[r.error] ?? whyNot(r.error, nameOf(ask.given.p)); return; }
    ask.r = r;
    $('games-pk-trade-result').replaceChildren(...[[r.to, ask.other.game], [r.back, chosen.game]].map(([x, game]) => {
      const li = el('li');
      li.append(el('span', '', became(x, game)));
      return li;
    }));
    note.textContent = [chosen, ask.other].map(keptAs).join(' ');
    go.disabled = false;
  }
  tradeDialog.addEventListener('rux:modal-closed', () => { if (!busy) { dropCopies(); trading = null; } });
  $('games-pk-trade').addEventListener('click', openTrade);
  $('games-pk-trade-form').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy || !trading?.r) return;
    const { other, r, copies } = trading;
    const note = $('games-pk-trade-note');
    const tell = words => { note.textContent = words; };
    busy = true;
    $('games-pk-trade-go').disabled = true;
    const ws = [];
    let text;
    try {
      ws.push(await readySave(chosen, tell, copies[0]), await readySave(other, tell, copies[1]));
      for (const w of ws) await keepSave(w, tell);
      for (const w of ws) await putSave(w, tell);
      trading.copies = null;
      for (const [x, s, box] of [[r.back, chosen, trading.given.box], [r.to, other, trading.box]]) {
        if (x.learns?.length) learnable.set(s.open.key(box, x.slot), x.learns);
      }
      for (const w of ws) if (w.emulator) { tell('Bringing the saves to this Mac.'); await R.carry.run(w.emulator).catch(error => console.error(error)); }
      const cards = ws.map(w => (w.card ? `${w.s.game} as it stood is the card “${w.card.name}”.` : '')).filter(Boolean).join(' ');
      text = `Traded. ${became(r.back, chosen.game)} ${cards}`.trim();
    } catch (error) {
      console.error(error);
      const written = ws.filter(w => w.written).map(w => w.s.game);
      busy = false;
      $('games-pk-trade-go').disabled = Boolean(written.length);
      note.textContent = written.length
        ? `${written.join(' and ')} is written and the other is not. Its card keeps it as it stood. Reload the page.`
        : error?.message ?? 'The trade did not finish. Nothing was written.';
      return;
    } finally { ws.forEach(letGoOf); }
    busy = false;
    const side = trading.given.box === PARTY ? 'party' : 'save';
    if (side === 'save') stop = trading.given.box;
    picked = { side, slot: r.back.slot };
    group = new Set([r.back.slot]);
    window.Rux.modal.close(tradeDialog);
    drawProfile();
    said = text;
    draw();
  });

  // THE START. On a Mac the saves are carried first, so the page reads each
  // as it was last played. Then the files, the pictures' fingerprints, the
  // banks and the engine are asked for together; each save is read as its
  // bytes arrive, the one in use of each game and each of its cards out;
  // the games are listed in the order they came out. Until then the page
  // stands in its skeleton, and the Pokémon's pane says how far it is.
  const told = text => { $('games-pk-ask').textContent = text; };
  const loadedAll = () => {
    told('Pick a Pokémon to see it here');
    $('games-library').classList.remove('games-pk-library--loading');
    $('games-library').removeAttribute('aria-busy');
    $('games-pk-body').inert = false;
  };
  async function start() {
    const engine = R.pokemon.start((loaded, total) => {
      if (total && loaded < total) told(`Getting the Pokémon engine, ${Math.floor(100 * loaded / total)}%.`);
    });
    const pictured = R.data.pictures('pokemon').catch(error => { console.error(error); return new Map(); });
    const all = await R.emulators();
    if (await carries()) {
      const names = new Set(FOLDERS.map(([folder]) => emulatorOf(all, folder)).filter(Boolean));
      await Promise.all([...names].map(name => R.carry.run(name).catch(error => console.error(error))));
    }
    const games = await R.data.games();
    const [rows, away, cards] = await Promise.all([R.data.files('saves/'), R.data.files('cards/'), R.data.cards()]);
    const titleIds = await R.data.titleIds(rows);
    const order = Object.keys(CODES);
    const place = game => (order.includes(game) ? order.indexOf(game) : order.length);
    const named = new Map();
    for (const entry of games) {
      const game = R.pokemon.gameName(entry.title);
      if (game && !named.has(game)) named.set(game, entry);
    }
    listed = [...named].map(([game, entry]) => ({ game, entry })).sort((a, b) => place(a.game) - place(b.game) || a.game.localeCompare(b.game));
    const cardOf = entry => cards.find(c => c.inserted && c.system === entry.system && c.game === entry.title);
    const inUse = rows
      .filter(f => isSave(f.path))
      .map(f => ({ file: f, ...gameOf(f.path, games, all.systems, titleIds) }))
      .filter(s => s.game)
      .map(s => ({ ...s, card: null, name: cardOf(s.entry)?.name ?? 'Save 1', note: cardOf(s.entry)?.note ?? null }));
    // A card out is the save file among its files, read as the one in use is.
    const out = cards.filter(c => !c.inserted && !c.binned_at).sort((a, b) => b.created_at.localeCompare(a.created_at)).flatMap(c => {
      const at = `cards/${c.id}/`;
      const file = away.find(f => f.path.startsWith(at) && isSave(f.path.slice(at.length)));
      const s = file && gameOf(file.path.slice(at.length), games, all.systems, titleIds);
      return s?.game ? [{ file, ...s, card: c.id, name: c.name, note: c.note ?? null }] : [];
    });
    const files = [...inUse, ...out];
    pictures = await pictured;
    await engine;
    told('Reading the saves.');
    const banked = loadBank();
    saves = await Promise.all(files.map(async s => {
      const bytes = await R.data.fileBytes(s.file.sha1);
      const open = await R.pokemon.open(bytes, fileOf(s));
      if (!open) return { ...s, open: null };
      const info = open.info();
      return { ...s, bytes, open, info, names: [...info.boxes], at: optionsOf(open) };
    }));
    saves.sort((a, b) => place(a.game) - place(b.game));
    await banked;
    drawProfile();
    loadedAll();
    const first = saves.find(s => s.open && !s.card) ?? saves.find(s => s.open);
    words(first ? '' : saves.length ? 'None of the Pokémon saves could be read.'
      : 'No Pokémon save is carried yet. Play a Pokémon game from the Library, and its save is here once it is carried.');
    $('games-pk-boxes').hidden = !first && !mons.length;
    if (first) choose(first);
    else { repick('bank'); draw(); }
  }
  start().catch(error => {
    console.error(error);
    loadedAll();
    for (const id of ['games-pk-pick', 'games-pk-party', 'games-pk-boxes']) $(id).hidden = true;
    drawTrainer();
    R.notice('Games could not read the Pokémon saves. Reload the page to try again.');
  });
})();
