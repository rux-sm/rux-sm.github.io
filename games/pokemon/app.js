// SPDX-License-Identifier: GPL-3.0-or-later
/* ==========================================================================
   app.js — the Pokémon page
   --------------------------------------------------------------------------
   The saves of the main Pokémon games that Games carries, read from the
   files Supabase lists under saves/ and opened by PKHeX's engine, engine.js,
   and the account's banks, from data.js. At the left a row for each save
   and each bank; in the middle the chosen bank's box over the chosen
   save's, one of each at a time, the save's party the stop before its Box
   1; at the right the chosen Pokémon, with whether the games accept it. A
   Pokémon's picture is the one the nightly scan keeps in Supabase under
   pokemon/, and where Supabase holds none it is the Pokémon's name.

   A Pokémon is dragged to an empty slot of either box, or sent to the
   other box by Move, and Duplicate puts a copy of it in the bank. A party
   is shown and copied from, and not changed. Nothing is written until
   Save, which lists what it will change. What waits is not kept as a list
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

  // The emulators' save folders whose Pokémon games the engine is proved on:
  // mGBA's, generations 1 to 3, and melonDS's, generations 4 and 5.
  const FOLDERS = ['saves/gb/', 'saves/nds/'];
  // A main game's file is named `Pokemon - <name> Version`, which no side
  // game's is.
  const MAIN = /^Pok[eé]mon - (.+?) Version\b([^(]*)/;
  // The game's name as the row says it, from its file's: `Black Version 2`
  // is Black 2, and `Yellow Version - Special Pikachu Edition` is Yellow.
  const gameOf = file => {
    const m = file.match(MAIN);
    return m ? `${m[1]}${m[2].split(' - ')[0]}`.trim() : null;
  };
  const fileOf = s => s.file.path.split('/').pop();
  const PARTY = -1;
  // A bank's box holds thirty, and a bank at most two hundred boxes, as
  // emu_pokemon allows.
  const BANK_SLOTS = 30;
  const BANK_BOXES = 200;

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
  // picture's place if Supabase holds none or it does not arrive.
  const face = (p, none) => {
    const url = pictureOf(p);
    if (!url) return none();
    const img = el('img');
    img.alt = '';
    img.width = 68;
    img.height = 56;
    img.decoding = 'async';
    img.draggable = false;
    const gone = () => img.replaceWith(none());
    img.addEventListener('error', gone);
    url.then(address => { img.src = address; }, gone);
    return img;
  };
  // A bank's Pokémon whose bytes the engine reads nothing from.
  const UNREADABLE = { species: 0, form: 0, name: 'Not readable', nickname: '', level: 0, egg: false, shiny: false, legal: false, why: 'The engine cannot read it.' };

  const time = info => `${info.hours}h ${String(info.minutes).padStart(2, '0')}m`;
  const words = text => { $('games-pk-words').textContent = text; };

  // THE SAVES. Each is its file in Supabase, its bytes as the page opened
  // them, its game's name, and once the engine has read it, the engine's
  // save and what it says of it; one the engine reads none of has neither
  // and is listed as not readable.
  let saves = [];
  let chosen = null;      // the save shown
  let stop = PARTY;       // its box shown, PARTY for its party
  // THE BANKS as they stand on the page, each `{ id, name, boxes, position }`,
  // and their Pokémon, each `{ id, bank, box, slot, data, context, game }`
  // with `p`, what the engine says of it, and `facts`. `kept` is both as
  // Supabase holds them, and `inSupabase` the ids of the banks it holds: an
  // account with no bank is shown one, which its first Save writes.
  let banks = [];
  let mons = [];
  const kept = { banks: [], mons: [] };
  let inSupabase = new Set();
  let bank = null;        // the bank shown
  let bankBox = 0;        // its box shown
  // The two boxes shown: `bank` its Pokémon's rows and `save` the engine's
  // summaries, an empty slot null in both.
  const shown = { bank: [], save: [] };
  let picked = null;      // the chosen Pokémon, `{ side, slot }`, or null
  // The save's boxes as they were before the first change to each: by box,
  // each slot's Pokémon as `{ key, name }`, its bytes as text, or null.
  const before = new Map();
  // A bank's Pokémon put in the save, by the bytes it has there, which the
  // game's own format may have changed: taken back before Save, it is the
  // bank's own Pokémon again, bytes and all.
  const arrived = new Map();
  let owed = null;        // a save written whose bank is not yet: its game, card and emulator
  let busy = false;       // a Save is running
  let said = null;        // what the bar says in place of its by-line
  let after = null;       // what goes on once the Save dialog is done with

  const pokemonAt = at => (at.side === 'bank' ? shown.bank[at.slot]?.p : shown.save[at.slot]) ?? null;
  const bankOf = m => banks.find(k => k.id === m.bank);
  // A bank always has an empty box after its last one that holds any.
  const grow = k => {
    const last = k.boxes.length - 1;
    if (last + 1 < BANK_BOXES && mons.some(m => m.bank === k.id && m.box === last)) k.boxes.push(`Box ${last + 2}`);
  };

  // WHAT WAITS FOR SAVE, read from the difference. The save's side reads
  // the boxes touched, and is kept until the next change to the save.
  const snap = box => chosen.open.box(box).map((p, n) => (p ? { key: hex(chosen.open.read(box, n)), name: nameOf(p) } : null));
  const touch = box => { if (!before.has(box)) before.set(box, snap(box)); };
  let saveMemo = null;
  const edited = () => { saveMemo = null; };
  function saveChanges() {
    if (saveMemo) return saveMemo;
    const was = [];
    const now = [];
    for (const [box, slots] of before) {
      slots.forEach((s, slot) => s && was.push({ ...s, box, slot }));
      snap(box).forEach((s, slot) => s && now.push({ ...s, box, slot }));
    }
    // Each Pokémon now is paired with itself before: where it was, else in
    // its box, else anywhere.
    const pair = same => {
      for (const n of now) {
        if (n.was) continue;
        const w = was.find(x => !x.now && x.key === n.key && same(x, n));
        if (w) { w.now = n; n.was = w; }
      }
    };
    pair((w, n) => w.box === n.box && w.slot === n.slot);
    pair((w, n) => w.box === n.box);
    pair(() => true);
    // In a Game Boy's list a Pokémon moves up when one before it leaves,
    // which is no move of its own.
    const list = chosen?.info.list;
    saveMemo = {
      added: now.filter(n => !n.was),
      out: was.filter(w => !w.now),
      moved: now.filter(n => n.was && (n.was.box !== n.box || (!list && n.was.slot !== n.slot))),
      changed: was.some(w => !w.now) || now.some(n => !n.was || n.was.box !== n.box || n.was.slot !== n.slot),
    };
    return saveMemo;
  }
  function bankChanges() {
    const was = new Map(kept.mons.map(m => [m.id, m]));
    const now = new Set(mons.map(m => m.id));
    return {
      added: mons.filter(m => !was.has(m.id)),
      out: kept.mons.filter(m => !now.has(m.id)),
      moved: mons.filter(m => { const w = was.get(m.id); return w && (w.bank !== m.bank || w.box !== m.box || w.slot !== m.slot); }),
    };
  }
  // Each change as a name and what happens to it. A Pokémon that leaves one
  // side and arrives at the other is one change.
  function changes() {
    const s = chosen ? saveChanges() : { added: [], out: [], moved: [], changed: false };
    const b = bankChanges();
    const game = chosen?.game;
    const added = [...b.added];
    const out = [...b.out];
    const lines = [];
    for (const x of s.out) {
      const n = added.findIndex(m => hex(m.data) === x.key);
      lines.push([x.name, n < 0 ? `Out of ${game}` : `${game} to ${bankOf(added.splice(n, 1)[0]).name}`]);
    }
    for (const x of s.added) {
      const row = arrived.get(x.key);
      const n = row ? out.findIndex(m => m.id === row.id) : -1;
      if (n >= 0) lines.push([x.name, `${bankOf(out.splice(n, 1)[0])?.name ?? 'Bank'} to ${game}`]);
      else lines.push([x.name, `Into ${game}`]);
    }
    lines.push(...added.map(m => [nameOf(m.p), `New in ${bankOf(m).name}`]),
      ...out.map(m => [nameOf(m.p), 'Out of the bank']),
      ...b.moved.map(m => [nameOf(m.p), `Moved in ${bankOf(m).name}`]),
      ...s.moved.map(x => [x.name, `Moved in ${game}`]));
    if (s.changed && !s.added.length && !s.out.length && !s.moved.length) lines.push(['A box', `In a new order in ${game}`]);
    return { lines, saveChanged: s.changed, bank: b, dirty: lines.length > 0 };
  }

  // THE LEFT: the saves, then the banks.
  function saveRow(s) {
    const li = el('li', 'games-lists__row');
    const b = el('button', 'games-list');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(s === chosen));
    const pic = el('span', 'games-list__icon games-pk-lead');
    pic.append(s.lead ? face(s.lead, () => icon('#m-pets', 20)) : icon(s.open ? '#m-pets' : '#m-warning', 20));
    const main = el('span', 'games-row__main');
    main.append(el('span', 'games-list__name', s.game),
      el('span', 'games-row__sub', s.open ? `${s.info.trainer} · ${time(s.info)}` : 'Not readable'));
    b.append(pic, main);
    if (s.open) b.addEventListener('click', () => choose(s));
    else b.disabled = true;
    li.append(b);
    return li;
  }
  const drawSaves = () => $('games-pk-saves').replaceChildren(...saves.map(saveRow));
  function bankRow(k) {
    const li = el('li', 'games-lists__row');
    const b = el('button', 'games-list');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(k === bank));
    const pic = el('span', 'games-list__icon games-pk-lead');
    pic.append(icon('#m-pets', 20));
    const main = el('span', 'games-row__main');
    main.append(el('span', 'games-list__name', k.name), el('span', 'games-row__sub', `${mons.filter(m => m.bank === k.id).length} Pokémon`));
    b.append(pic, main);
    b.addEventListener('click', () => { bank = k; bankBox = 0; repick('bank'); draw(); });
    li.append(b);
    return li;
  }

  // THE BOXES SHOWN. A slot that holds a Pokémon is a button, dragged from
  // unless it is the party's or one the game locks; an empty one is where a
  // Pokémon is dropped. One changed since the last Save has a dot.
  const canTake = side => side === 'bank' || (chosen && stop !== PARTY);
  function slotOf(side, item, n, fresh) {
    const p = side === 'bank' ? item?.p : item;
    const li = el('li');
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
    b.draggable = Boolean(canTake(side) && !p.locked);
    b.setAttribute('aria-pressed', String(picked?.side === side && picked.slot === n));
    const said = `${nameOf(p)}${p.egg ? '' : `, level ${p.level}`}${p.legal ? '' : ', not accepted by the games'}${fresh ? ', not saved yet' : ''}`;
    b.setAttribute('aria-label', said);
    b.title = said;
    b.append(face(p, () => el('span', 'games-pk-slot__name', nameOf(p))));
    if (!p.legal) { const mark = icon('#i-warning--alt--filled'); mark.setAttribute('class', 'games-pk-slot__mark'); b.append(mark); }
    b.addEventListener('click', () => pick(side, n));
    li.append(b);
    return li;
  }
  function drawBox(side, name, owner, fresh) {
    const list = shown[side];
    $(`games-pk-${side}-owner`).textContent = owner;
    $(`games-pk-${side}-name`).textContent = name;
    $(`games-pk-${side}-count`).textContent = `${list.filter(Boolean).length} of ${list.length}`;
    $(`games-pk-${side}-grid`).replaceChildren(...list.map((item, n) => slotOf(side, item, n, fresh(item, n))));
  }

  function draw() {
    shown.bank = Array(BANK_SLOTS).fill(null);
    for (const m of mons) if (m.bank === bank.id && m.box === bankBox) shown.bank[m.slot] = m;
    // The party is six places, however many it holds.
    shown.save = !chosen ? [] : stop === PARTY ? Object.assign(Array(6).fill(null), chosen.open.party()) : chosen.open.box(stop);
    // A chosen Pokémon that is no longer there gives way to the first that is.
    if (!picked || !pokemonAt(picked)) repick(chosen ? 'save' : 'bank');
    const c = changes();
    const newInBank = new Set([...c.bank.added, ...c.bank.moved].map(m => m.id));
    drawBox('bank', bank.boxes[bankBox], bank.name, m => Boolean(m && newInBank.has(m.id)));
    $('games-pk-save-grid').closest('section').hidden = !chosen;
    if (chosen) {
      const s = saveChanges();
      const newInSave = new Set([...s.added, ...s.moved].map(x => `${x.box}/${x.slot}`));
      drawBox('save', stop === PARTY ? 'Party' : chosen.info.boxes[stop], chosen.game, (p, n) => newInSave.has(`${stop}/${n}`));
    }
    $('games-pk-banks').replaceChildren(...banks.map(bankRow));
    drawFoot(c);
    drawMon();
  }

  // The first Pokémon of a side's box is chosen, else the other side's.
  function repick(side) {
    const inBank = mons.filter(m => m.bank === bank.id && m.box === bankBox).map(m => m.slot);
    const first = s => (s === 'bank' ? (inBank.length ? Math.min(...inBank) : -1)
      : !chosen ? -1 : (stop === PARTY ? chosen.open.party() : chosen.open.box(stop)).findIndex(Boolean));
    const other = side === 'bank' ? 'save' : 'bank';
    picked = first(side) >= 0 ? { side, slot: first(side) } : first(other) >= 0 ? { side: other, slot: first(other) } : null;
  }
  function show(to) { stop = to; repick('save'); draw(); }
  const stepSave = by => {
    const stops = [PARTY, ...chosen.info.boxes.keys()];
    show(stops[(stops.indexOf(stop) + by + stops.length) % stops.length]);
  };
  const stepBank = by => {
    bankBox = (bankBox + by + bank.boxes.length) % bank.boxes.length;
    repick('bank');
    draw();
  };
  $('games-pk-save-before').addEventListener('click', () => stepSave(-1));
  $('games-pk-save-after').addEventListener('click', () => stepSave(1));
  $('games-pk-bank-before').addEventListener('click', () => stepBank(-1));
  $('games-pk-bank-after').addEventListener('click', () => stepBank(1));

  function pick(side, n) {
    picked = { side, slot: n };
    for (const b of $('games-pk-boxes').querySelectorAll('button.games-pk-slot')) {
      b.setAttribute('aria-pressed', String(b.dataset.side === side && Number(b.dataset.slot) === n));
    }
    drawFoot(changes());
    drawMon();
  }
  // The arrow keys go from one Pokémon to the next in its box, across a row
  // and up and down a column, past the empty places.
  $('games-pk-boxes').addEventListener('keydown', e => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -6, ArrowDown: 6 }[e.key];
    const b = e.target.closest?.('button.games-pk-slot');
    if (!by || !b) return;
    const { side } = b.dataset;
    for (let n = Number(b.dataset.slot) + by; n >= 0 && n < shown[side].length; n += by) {
      if (!shown[side][n]) continue;
      e.preventDefault();
      $(`games-pk-${side}-grid`).querySelector(`button[data-slot="${n}"]`).focus();
      pick(side, n);
      return;
    }
  });

  // A MOVE, from a slot that holds a Pokémon to an empty one, or a copy of
  // it left there. The engine puts a Pokémon in a save by the games' own
  // route, and where it will not, the bar says why and nothing changes.
  const whyNot = (error, name) => ({
    occupied: 'That slot is taken.',
    full: 'That box is full.',
    locked: 'The game locks that slot.',
    unreadable: `${name} cannot be read.`,
    IncompatibleSpecies: `${chosen.game} has no ${name}.`,
  }[error] ?? `${name} cannot go to ${chosen.game}: the games have no way there.`);
  const say = text => { said = text; draw(); };
  function move(from, to, copy = false) {
    said = null;
    const open = chosen?.open;
    const p = pokemonAt(from);
    if (!p || !canTake(to.side) || (!copy && (!canTake(from.side) || p.locked))) return;
    let at = to.slot;
    if (from.side === 'bank') {
      const row = shown.bank[from.slot];
      if (to.side === 'bank') {
        if (copy) mons.push({ ...row, id: crypto.randomUUID(), box: bankBox, slot: at });
        else Object.assign(row, { box: bankBox, slot: at });
      } else {
        touch(stop);
        const put = open.put(stop, at, row.data, row.context);
        edited();
        if (put.error) { say(whyNot(put.error, nameOf(p))); return; }
        at = put.slot;
        mons.splice(mons.indexOf(row), 1);
        if (kept.mons.some(m => m.id === row.id)) arrived.set(hex(open.read(stop, at)), row);
      }
    } else {
      const bytes = open.read(stop, from.slot);
      const context = chosen.info.context;
      if (to.side === 'bank') {
        const facts = open.detail(stop, from.slot);
        if (!copy) {
          touch(stop);
          const cleared = open.clear(stop, from.slot);
          edited();
          if (cleared.error) { say(whyNot(cleared.error, nameOf(p))); return; }
        }
        const key = hex(bytes);
        const back = copy ? null : arrived.get(key);
        if (back) {
          arrived.delete(key);
          mons.push(Object.assign(back, { bank: bank.id, box: bankBox, slot: at }));
        } else {
          mons.push({ id: crypto.randomUUID(), bank: bank.id, box: bankBox, slot: at, data: bytes, context, game: chosen.game.slice(0, 20),
            p: { ...p, locked: false }, facts: facts.error ? null : facts });
        }
      } else {
        touch(stop);
        const cleared = open.clear(stop, from.slot);
        edited();
        if (cleared.error) { say(whyNot(cleared.error, nameOf(p))); return; }
        const put = open.put(stop, at, bytes, context);
        if (put.error) { open.put(stop, from.slot, bytes, context); say(whyNot(put.error, nameOf(p))); return; }
        at = put.slot;
      }
    }
    grow(bank);
    picked = { side: to.side, slot: at };
    draw();
  }

  // Dragging: a Pokémon is picked up from its slot and let go over an
  // empty one, which is ringed while it is over it.
  let dragged = null;
  const boxes = $('games-pk-boxes');
  const gapAt = e => (dragged ? e.target.closest?.('.games-pk-slot--empty') : null);
  boxes.addEventListener('dragstart', e => {
    const b = e.target.closest?.('button.games-pk-slot');
    if (!b?.draggable) return;
    dragged = { side: b.dataset.side, slot: Number(b.dataset.slot) };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', b.title);
  });
  boxes.addEventListener('dragover', e => {
    const gap = gapAt(e);
    if (!gap || !canTake(gap.dataset.side)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    gap.classList.add('games-pk-slot--over');
  });
  boxes.addEventListener('dragleave', e => e.target.closest?.('.games-pk-slot--empty')?.classList.remove('games-pk-slot--over'));
  boxes.addEventListener('drop', e => {
    const gap = gapAt(e);
    if (!gap) return;
    e.preventDefault();
    const from = dragged;
    dragged = null;
    move(from, { side: gap.dataset.side, slot: Number(gap.dataset.slot) });
  });
  boxes.addEventListener('dragend', () => {
    dragged = null;
    for (const gap of boxes.querySelectorAll('.games-pk-slot--over')) gap.classList.remove('games-pk-slot--over');
  });

  // Move sends the chosen Pokémon to the first empty slot of the other
  // box shown, and Duplicate leaves a copy in the bank's.
  const firstGap = side => shown[side].findIndex(x => !x);
  $('games-pk-move').addEventListener('click', () => {
    if (!picked) return;
    const side = picked.side === 'bank' ? 'save' : 'bank';
    if (side === 'save' && stop === PARTY) { say('Show one of the save’s boxes first. A party is not changed.'); return; }
    const slot = firstGap(side);
    if (slot < 0) { say('That box is full.'); return; }
    move(picked, { side, slot });
  });
  $('games-pk-copy').addEventListener('click', () => {
    if (!picked) return;
    const slot = firstGap('bank');
    if (slot < 0) { say('That box is full.'); return; }
    move(picked, { side: 'bank', slot }, true);
  });

  // THE BAR AT THE FOOT: the save's name over what waits, or its trainer
  // and the time played.
  function drawFoot(c) {
    $('games-foot-name').textContent = chosen?.game ?? bank.name;
    const n = c.lines.length;
    $('games-foot-by').textContent = said ?? (n ? `${n} change${n === 1 ? '' : 's'} not saved` : chosen ? `${chosen.info.trainer} · ${time(chosen.info)}` : '');
    $('games-pk-save').disabled = busy || !c.dirty;
    const p = picked && pokemonAt(picked);
    $('games-pk-move').disabled = !p || !chosen || (picked.side === 'save' && (stop === PARTY || Boolean(p.locked)));
    $('games-pk-copy').disabled = !p;
  }

  // THE CHOSEN POKÉMON'S PANE.
  const fact = (name, value) => {
    const row = el('div', 'games-about__row');
    row.append(el('dt', '', name), el('dd', '', value));
    return row;
  };
  function drawMon() {
    const p = picked && pokemonAt(picked);
    const [name, art, legal, about, moves] = ['games-pk-name', 'games-pk-art', 'games-pk-legal', 'games-pk-about', 'games-pk-moves'].map($);
    legal.hidden = about.hidden = moves.hidden = !p;
    if (!p) {
      name.textContent = 'No Pokémon';
      art.replaceChildren(el('p', 'games-row__sub', 'These boxes are empty.'));
      return;
    }
    name.textContent = nameOf(p);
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

    const row = picked.side === 'bank' ? shown.bank[picked.slot] : null;
    const read = row ? null : chosen.open.detail(stop, picked.slot);
    const f = row ? row.facts : read.error ? null : read;
    const rows = [['Species', p.name], p.egg ? null : ['Level', String(p.level)]];
    if (f) {
      rows.push(f.nature && ['Nature', f.nature], f.ability && ['Ability', f.ability], f.item && ['Item', f.item],
        ['Trainer', `${f.trainer}, ${f.id}`],
        f.met && ['Met', f.metLevel ? `${f.met}, at level ${f.metLevel}` : f.met],
        f.from && ['From', f.from]);
    }
    if (row) rows.push(['Kept from', row.game]);
    $('games-pk-facts').replaceChildren(...rows.filter(Boolean).map(([k, v]) => fact(k, v)));
    const known = f?.moves ?? [];
    moves.hidden = !known.length;
    $('games-pk-moves-list').replaceChildren(...known.map(m => el('li', '', m)));
  }

  // A SAVE CHOSEN: its row, the bar at the foot, and its party, or the box
  // the game stands at where the party holds none. Another save is chosen
  // only once what waits is saved or undone, since a Save writes one save.
  function choose(s) {
    if (s !== chosen && chosen && changes().dirty) { openSave(() => choose(s)); return; }
    chosen = s;
    said = null;
    drawSaves();
    $('games-foot-logo').replaceChildren(...(s.lead ? [face(s.lead, () => icon('#m-pets', 20))] : []));
    show(s.info.party ? PARTY : s.info.box);
  }

  // THE BANKS, read from Supabase, each Pokémon described by the engine.
  async function loadBank() {
    const [rows, pokemon] = await Promise.all([B.banks(), B.pokemon()]);
    inSupabase = new Set(rows.map(k => k.id));
    kept.banks = rows.length ? rows : [{ id: crypto.randomUUID(), name: 'Bank', boxes: ['Box 1'], position: 0 }];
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
    bank = banks.find(k => k.id === bank?.id) ?? banks[0];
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
    Object.assign(s, { open, info, lead: info.party ? open.party()[0] : null });
  }
  async function undo() {
    if (chosen && before.size) take(chosen, await reopen(chosen));
    before.clear();
    edited();
    resetBank();
    said = null;
  }

  // SAVE. The emulator a save's folder is carried for, as emulators.json
  // names it.
  const emulatorOf = (all, path) => Object.keys(all.macSaves).find(name => (all.macSaves[name].places ?? []).some(p => p.stored && path.startsWith(`${p.stored}/`)));
  const carries = async () => Boolean(R.carry && R.helper?.onMac && await R.helper.status().catch(() => null));
  const rowOf = async path => (await R.data.files(path)).find(f => f.path === path) ?? null;
  // Whether two saves hold the same Pokémon in every box slot and the party.
  const sameAs = (a, b) => {
    const [ia, ib] = [a.info(), b.info()];
    if (ia.boxes.length !== ib.boxes.length || ia.party !== ib.party) return false;
    for (let box = PARTY; box < ia.boxes.length; box += 1) {
      const slots = box === PARTY ? ia.party : ia.slots;
      for (let n = 0; n < slots; n += 1) if (hex(a.read(box, n)) !== hex(b.read(box, n))) return false;
    }
    return true;
  };
  const cardName = () => `Before the bank, ${new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;

  async function writeSave(s, tell) {
    const emulator = emulatorOf(await R.emulators(), s.file.path);
    const onMac = emulator && await carries();
    tell('Looking at the save.');
    if (onMac && (await R.carry.run(emulator))?.running) throw new Error(`Quit ${emulator} first. A save is not written while its emulator runs.`);
    if ((await rowOf(s.file.path))?.sha1 !== s.file.sha1) throw new Error(`${s.game} was played since this page opened it. Reload the page, then move the Pokémon again.`);

    tell('Reading the new save back.');
    const bytes = s.open.write();
    const again = await reopen(s, bytes);
    if (!sameAs(again, s.open)) { again.close(); throw new Error('The new save did not read back the same, so nothing was written.'); }
    const sha1 = await sha1Of(bytes);

    tell('Keeping the save as it stood.');
    const card = await R.carry.keepCard([{ path: s.file.path, sha1: s.file.sha1, size: s.file.size, saved: s.file.saved_at, mac: s.file.mac }], cardName());

    tell('Writing the save.');
    await R.data.keepCopy({ path: s.file.path, sha1, size: bytes.length, saved: new Date().toISOString(), mac: null }, async () => new Blob([bytes]));
    const row = await rowOf(s.file.path);
    if (row?.sha1 !== sha1) { again.close(); throw new Error('Supabase does not show the new save. Reload the page and look before saving again.'); }
    Object.assign(s, { file: row, bytes });
    take(s, again);
    before.clear();
    edited();
    return { card, emulator: onMac ? emulator : null };
  }
  async function writeBank(b) {
    const same = k => { const w = kept.banks.find(x => x.id === k.id); return inSupabase.has(k.id) && w.name === k.name && w.boxes.join('\n') === k.boxes.join('\n'); };
    for (const k of banks) if (!same(k)) await B.keepBank(k);
    await B.drop(b.out.map(m => m.id));
    await B.keep([...b.added, ...b.moved]);
    await loadBank();
  }
  async function save(tell) {
    const c = changes();
    if (c.saveChanged) owed = { game: chosen.game, ...await writeSave(chosen, tell) };
    if (c.bank.added.length || c.bank.out.length || c.bank.moved.length) {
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
      : c.saveChanged ? `${chosen.game} as it stands is kept first, as a card in its game’s Save list.`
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

  // THE PANE'S BUTTON, as the Library's: from 65.25rem the pane stands
  // beside the boxes until it is hidden, which the browser remembers under
  // the Library's own key; under that it is hidden until pressed, and then
  // stands over the boxes' right side.
  const PANE = 'emu-game-pane';
  const roomy = window.matchMedia('(min-width: 65.25rem)');
  let paneShut = false;
  try { paneShut = localStorage.getItem(PANE) === 'shut'; } catch { /* a browser that keeps nothing starts with the pane shown */ }
  let paneOver = false;
  const paneShown = () => (roomy.matches ? !paneShut : paneOver);
  function showPane() {
    const open = paneShown();
    $('games-library').classList.toggle('games-library--no-game', !open);
    const b = $('games-pane');
    b.setAttribute('aria-pressed', String(open));
    b.title = open ? "Hide the Pokémon's pane" : "Show the Pokémon's pane";
    b.querySelector('use').setAttribute('href', open ? '#m-dock_to_right-fill' : '#m-dock_to_right');
  }
  $('games-pane').addEventListener('click', () => {
    if (roomy.matches) {
      paneShut = !paneShut;
      try { localStorage.setItem(PANE, paneShut ? 'shut' : 'open'); } catch { /* it lasts until the page closes */ }
    } else paneOver = !paneOver;
    showPane();
  });
  roomy.addEventListener('change', () => { paneOver = false; showPane(); });
  showPane();

  // THE START. On a Mac the saves are carried first, so the page reads each
  // as it was last played. Then the files, the pictures' fingerprints, the
  // banks and the engine are asked for together; each save is read as its
  // bytes arrive; the rows are in the games' order, a generation after the
  // one before.
  async function start() {
    words('Reading the saves.');
    const engine = R.pokemon.start((loaded, total) => {
      if (total && loaded < total) words(`Getting the Pokémon engine, ${Math.floor(100 * loaded / total)}%.`);
    });
    const pictured = R.data.pictures('pokemon').catch(error => { console.error(error); return new Map(); });
    if (await carries()) {
      const all = await R.emulators();
      const names = new Set(FOLDERS.map(folder => emulatorOf(all, folder)).filter(Boolean));
      await Promise.all([...names].map(name => R.carry.run(name).catch(error => console.error(error))));
    }
    const files = (await R.data.files('saves/'))
      .filter(f => FOLDERS.some(folder => f.path.startsWith(folder)))
      .map(f => ({ file: f, game: gameOf(f.path.split('/').pop()) }))
      .filter(s => s.game);
    pictures = await pictured;
    await engine;
    words('Reading the saves.');
    const banked = loadBank();
    saves = await Promise.all(files.map(async s => {
      const bytes = await R.data.fileBytes(s.file.sha1);
      const open = await R.pokemon.open(bytes, fileOf(s));
      if (!open) return { ...s, open: null };
      const info = open.info();
      return { ...s, bytes, open, info, lead: info.party ? open.party()[0] : null };
    }));
    saves.sort((a, b) => (a.info?.generation ?? 99) - (b.info?.generation ?? 99) || a.game.localeCompare(b.game));
    await banked;
    drawSaves();
    $('games-library').removeAttribute('aria-busy');
    const first = saves.find(s => s.open);
    words(first ? '' : saves.length ? 'None of the Pokémon saves could be read.'
      : 'No Pokémon save is carried yet. Play a Pokémon game from the Library, and its save is here once it is carried.');
    $('games-pk-boxes').hidden = !first && !mons.length;
    if (first) choose(first);
    else { repick('bank'); draw(); }
  }
  start().catch(error => {
    console.error(error);
    words('');
    $('games-library').removeAttribute('aria-busy');
    R.notice('Games could not read the Pokémon saves. Reload the page to try again.');
  });
})();
