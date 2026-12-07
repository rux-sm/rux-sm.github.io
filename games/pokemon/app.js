// SPDX-License-Identifier: GPL-3.0-or-later
/* ==========================================================================
   app.js — the Pokémon page
   --------------------------------------------------------------------------
   The saves of the main Pokémon games that Games carries, read from the
   files Supabase lists under saves/ and opened by PKHeX's engine, engine.js.
   At the left a row for each save; in the middle the chosen save's party
   and boxes, one at a time, the party the stop before Box 1; at the right
   the chosen Pokémon, with whether the games accept it. A Pokémon's picture
   is the one the nightly scan keeps in Supabase under pokemon/, and where
   Supabase holds none it is the Pokémon's name. Nothing is written.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const $ = id => document.getElementById(id);
  const { el } = R;
  if (!R?.data) { R?.notice('Games needs a log-in to read the saves.'); return; }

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
  const PARTY = -1;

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
    const gone = () => img.replaceWith(none());
    img.addEventListener('error', gone);
    url.then(address => { img.src = address; }, gone);
    return img;
  };

  const time = info => `${info.hours}h ${String(info.minutes).padStart(2, '0')}m`;
  const words = text => { $('games-pk-words').textContent = text; };

  // THE SAVES. Each is its file in Supabase, its game's name, and once the
  // engine has read it, the engine's save and what it says of it; one the
  // engine reads none of has neither and is listed as not readable.
  let saves = [];
  let chosen = null;      // the save shown
  let stop = PARTY;       // its box shown, PARTY for its party
  let slots = [];         // that box's slots, an empty one null
  let picked = null;      // the chosen slot's place in it, or null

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

  // THE BOX SHOWN. Its stops are the party and then every box, and the
  // arrows go round from the last to the first.
  const stopsOf = s => [PARTY, ...s.info.boxes.keys()];
  const stopName = () => (stop === PARTY ? 'Party' : chosen.info.boxes[stop]);
  // The party is six places, however many it holds.
  const read = () => (stop === PARTY ? Object.assign(Array(6).fill(null), chosen.open.party()) : chosen.open.box(stop));

  function slotOf(p, n) {
    const li = el('li');
    if (!p) { li.append(el('span', 'games-pk-slot games-pk-slot--empty')); return li; }
    const b = el('button', 'games-pk-slot');
    b.type = 'button';
    b.dataset.slot = n;
    b.setAttribute('aria-pressed', String(n === picked));
    const said = `${nameOf(p)}${p.egg ? '' : `, level ${p.level}`}${p.legal ? '' : ', not accepted by the games'}`;
    b.setAttribute('aria-label', said);
    b.title = said;
    b.append(face(p, () => el('span', 'games-pk-slot__name', nameOf(p))));
    if (!p.legal) { const mark = icon('#i-warning--alt--filled'); mark.setAttribute('class', 'games-pk-slot__mark'); b.append(mark); }
    b.addEventListener('click', () => pick(n));
    li.append(b);
    return li;
  }

  function drawBox() {
    $('games-pk-owner').textContent = chosen.game;
    $('games-pk-box-name').textContent = stopName();
    $('games-pk-count').textContent = `${slots.filter(Boolean).length} of ${slots.length}`;
    $('games-pk-grid').replaceChildren(...slots.map(slotOf));
  }

  function show(to) {
    stop = to;
    slots = read();
    const first = slots.findIndex(Boolean);
    picked = first < 0 ? null : first;
    drawBox();
    drawMon();
  }
  const step = by => {
    const stops = stopsOf(chosen);
    show(stops[(stops.indexOf(stop) + by + stops.length) % stops.length]);
  };
  $('games-pk-before').addEventListener('click', () => step(-1));
  $('games-pk-after').addEventListener('click', () => step(1));

  function pick(n) {
    picked = n;
    for (const b of $('games-pk-grid').querySelectorAll('button')) b.setAttribute('aria-pressed', String(Number(b.dataset.slot) === n));
    drawMon();
  }
  // The arrow keys go from one Pokémon to the next in the box, across a row
  // and up and down a column, past the empty places.
  $('games-pk-grid').addEventListener('keydown', e => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -6, ArrowDown: 6 }[e.key];
    const from = Number(e.target.dataset?.slot);
    if (!by || Number.isNaN(from)) return;
    for (let n = from + by; n >= 0 && n < slots.length; n += by) {
      if (!slots[n]) continue;
      e.preventDefault();
      $('games-pk-grid').querySelector(`button[data-slot="${n}"]`).focus();
      pick(n);
      return;
    }
  });

  // THE CHOSEN POKÉMON'S PANE.
  const fact = (name, value) => {
    const row = el('div', 'games-about__row');
    row.append(el('dt', '', name), el('dd', '', value));
    return row;
  };
  function drawMon() {
    const p = picked == null ? null : slots[picked];
    const [name, art, legal, about, moves] = ['games-pk-name', 'games-pk-art', 'games-pk-legal', 'games-pk-about', 'games-pk-moves'].map($);
    legal.hidden = about.hidden = moves.hidden = !p;
    if (!p) {
      name.textContent = 'No Pokémon';
      art.replaceChildren(el('p', 'games-row__sub', 'This box is empty.'));
      return;
    }
    name.textContent = nameOf(p);
    // With no picture the pane starts at the verdict: its head already says the name.
    art.replaceChildren(face(p, () => document.createDocumentFragment()));

    legal.className = `games-pk-mon__legal${p.legal ? '' : ' games-pk-mon__legal--no'}`;
    const said = el('div', '', p.legal ? 'The games accept it' : 'The games would not accept it');
    if (!p.legal) {
      const why = el('ul', 'games-pk-mon__why');
      why.setAttribute('role', 'list');
      why.append(...(p.why ?? '').split('\n').map(line => line.trim()).filter(Boolean).map(line => el('li', '', line)));
      said.append(why);
    }
    legal.replaceChildren(icon(p.legal ? '#i-checkmark--filled' : '#i-warning--alt--filled'), said);

    const f = chosen.open.detail(stop, picked);
    const rows = [['Species', p.name], p.egg ? null : ['Level', String(p.level)]];
    if (!f.error) {
      rows.push(f.nature && ['Nature', f.nature], f.ability && ['Ability', f.ability], f.item && ['Item', f.item],
        ['Trainer', `${f.trainer}, ${f.id}`],
        f.met && ['Met', f.metLevel ? `${f.met}, at level ${f.metLevel}` : f.met],
        f.from && ['From', f.from]);
    }
    $('games-pk-facts').replaceChildren(...rows.filter(Boolean).map(([k, v]) => fact(k, v)));
    const known = f.error ? [] : f.moves;
    moves.hidden = !known.length;
    $('games-pk-moves-list').replaceChildren(...known.map(m => el('li', '', m)));
  }

  // A SAVE CHOSEN: its row, the bar at the foot, and its party, or the box
  // the game stands at where the party holds none.
  function choose(s) {
    chosen = s;
    drawSaves();
    $('games-foot-name').textContent = s.game;
    $('games-foot-by').textContent = `${s.info.trainer} · ${time(s.info)}`;
    $('games-foot-logo').replaceChildren(...(s.lead ? [face(s.lead, () => icon('#m-pets', 20))] : []));
    show(s.info.party ? PARTY : s.info.box);
  }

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
    const shown = paneShown();
    $('games-library').classList.toggle('games-library--no-game', !shown);
    const b = $('games-pane');
    b.setAttribute('aria-pressed', String(shown));
    b.title = shown ? "Hide the Pokémon's pane" : "Show the Pokémon's pane";
    b.querySelector('use').setAttribute('href', shown ? '#m-dock_to_right-fill' : '#m-dock_to_right');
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

  // THE START: the files, the pictures' fingerprints and the engine are
  // asked for together; each save is read as its bytes arrive; the rows are
  // in the games' order, a generation after the one before.
  async function start() {
    words('Reading the saves.');
    const engine = R.pokemon.start((loaded, total) => {
      if (total && loaded < total) words(`Getting the Pokémon engine, ${Math.floor(100 * loaded / total)}%.`);
    });
    const kept = R.data.pictures('pokemon').catch(error => { console.error(error); return new Map(); });
    const files = (await R.data.files('saves/'))
      .filter(f => FOLDERS.some(folder => f.path.startsWith(folder)))
      .map(f => ({ file: f, game: gameOf(f.path.split('/').pop()) }))
      .filter(s => s.game);
    pictures = await kept;
    await engine;
    if (files.length) words('Reading the saves.');
    saves = await Promise.all(files.map(async s => {
      const open = await R.pokemon.open(await R.data.fileBytes(s.file.sha1), s.file.path.split('/').pop());
      if (!open) return { ...s, open: null };
      const info = open.info();
      return { ...s, open, info, lead: info.party ? open.party()[0] : null };
    }));
    saves.sort((a, b) => (a.info?.generation ?? 99) - (b.info?.generation ?? 99) || a.game.localeCompare(b.game));
    drawSaves();
    $('games-library').removeAttribute('aria-busy');
    const first = saves.find(s => s.open);
    if (!first) {
      words(saves.length ? 'None of the Pokémon saves could be read.'
        : 'No Pokémon save is carried yet. Play a Pokémon game from the Library, and its save is here once it is carried.');
      $('games-pk-name').textContent = 'No Pokémon';
      return;
    }
    words('');
    $('games-pk-boxes').hidden = false;
    choose(first);
  }
  start().catch(error => {
    console.error(error);
    words('');
    $('games-library').removeAttribute('aria-busy');
    R.notice('Games could not read the Pokémon saves. Reload the page to try again.');
  });
})();
