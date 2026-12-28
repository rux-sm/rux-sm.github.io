/* ==========================================================================
   library.js — the Library, Games' front page
   --------------------------------------------------------------------------
   Three panes: the consoles and the handhelds, a tile each, over the
   account's playlists, a row each; the chosen game, its fan art,
   its name, facts and cartridge or disc, its save and the one next move,
   over every game of the chosen console or playlist, a wall of covers; and the chosen
   console, its logo, its controllers, its settings and the strip. Without
   Rux Emu Helper, such as on a phone, there is no console's pane and no
   chosen game, and pressing a game opens its side panel, game-panel.js.

   One console and one game are chosen, always, and everything follows them;
   while a playlist is chosen the wall is its games and the console is the
   chosen game's.
   The page opens on the console last played on, and a console chosen
   chooses its first game, the wall's top left. Nothing about
   the page is kept.

   Which consoles are set up, and which games this Mac holds, are read from
   the helper. A
   console not set up is faded among the consoles. A console's settings
   have Set up or Remove, which the strip asks about first, naming every
   console that goes with its emulator.

   The strip, at the foot of the console's pane, is the page's one place for words. At rest it
   says only what is wrong, each opening Status: a helper to update, little room
   left, no library or a late scan; while a move runs it names it, and after one it
   says what it did. Each move makes a small sound, made here with no sound
   files, which Sound, in Game settings, turns off, remembered in this browser.

   Save says which card the game will play, from carry.js; its list is the
   game's cards and Start a new save where the console's cards can move.
   The bar's seats say each controller connected, as Chrome's Gamepad
   API has it, and where its buttons are set.

   Play, the one way a game starts, lifts its cover into its tile as it
   starts. A cover dragged onto its console
   plays too, and a word under the pointer says what letting go will do. A
   controller moves the focus through three areas, the consoles, the wall
   and the game's pane, A to press, B to go back and Start to play,
   a bumper to the next area, a trigger to the next console and the right
   stick to scroll;
   the arrow keys and Enter do the same. Show, over the wall, chooses which of the console's games
   the wall shows, beside their count, and Sort the order they stand in.

   ?game=<system>/<title>, from Search, chooses that game; with &details,
   from Problems, its panel opens.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const $ = id => document.getElementById(id);
  const { el, nameOf, cover } = R;
  // The tiles leave their skeletons, or go where there is nothing to show.
  const loaded = shown => { const lib = $('games-library'); lib.classList.remove('games-library--loading'); lib.removeAttribute('aria-busy'); lib.hidden = !shown; };
  // The box shape of the console the page last opened on, kept in this
  // browser, which skeleton.js gives the skeleton covers at the first paint,
  // and how many playlists the account has, a skeleton row each there;
  // how many facts About held for the game the page opened on and
  // whether it had words, the skeleton lines About stands in; and 1 where the
  // helper answers, so the emulator and the controllers stand in the
  // skeleton, or 0 where there is no helper and neither.
  const OPENS = 'emu-box';
  const LISTS = 'emu-lists';
  const ABOUT = 'emu-about';
  const FOOT = 'emu-foot';
  if (!R?.data) { loaded(false); R?.notice('Games needs a log-in to read the collection.'); return; }

  let games = [];
  let saves = [];
  let emulators = null;
  let helper = null;
  // How a game stands on this Mac, from the helper's library and downloads.
  let stands = () => ({ state: 'away' });
  // Whether the helper keeps a library on this Mac, to download to and remove
  // from, and is new enough for this page.
  let keeps = false;
  // The bytes this Mac has free for games, or null where no helper says.
  let free = null;
  // The console and the game chosen.
  let chosen = null;
  let game = null;
  // The last scan's row, for when the server last scanned, and the version
  // of Rux Emu Helper Supabase holds, the one a Mac should run.
  let driveRow = null;
  let newestHelper = null;
  // Whether the owner is signed in: a member uses Games' settings, the
  // controllers and the notes on a game as the owner set them, and changes none.
  let owner = false;
  // Consoles whose emulator is being set up now.
  const settingUp = new Set();
  // Consoles whose emulator is being taken off this Mac now, its saves and
  // settings kept first.
  const keeping = new Set();
  // Games whose Download waits on their console's setup, games to play as
  // soon as they have arrived, and the one being started, by key.
  const waiting = new Set();
  const wanted = new Set();
  let starting = null;
  // Play's state, which renderStart draws.
  let launch = null;
  let launchEnds = 0;
  // THE PAGE'S FACE. A move tells the face in front what has changed, and the
  // face draws it: `stood` once how the games stand on this Mac has, `coming`
  // once only how far a download has come has, `launch` once Play's state
  // has, with whether Play has just begun, `saying` once the page's words
  // have, `players` once the controllers that are on or their status have,
  // `saves` once what is known of the chosen game's saves has, `chosen`
  // once what is known of the chosen game has, and `playing` once whether a
  // game plays has. The Library is one face,
  // `desk`, and a view of it, such as tv.js's, another: `inFront` puts a
  // view's face in front, or the Library back with none. What a view's face
  // does not draw, the Library draws for it, and whatever the Library draws
  // again whole, a view in front is told of. A face with `move` takes the
  // controller's moves where no menu or window is open.
  const desk = {
    // Nothing is drawn again under a held game or an open panel.
    stood: () => { if (!panelOpen() && !drag?.on) render(); },
    coming: () => showComing(),
    launch: began => drawLaunch(began),
    saying: () => drawSaying(),
    // The hints say X and Y only where they open something, so they follow.
    players: () => { renderPlayers(); renderHints(); },
    saves: () => { writeSave(); fillSaves(); renderHints(); },
    chosen: () => renderChosen(),
    // The strip's words say a game plays.
    playing: () => {},
  };
  let face = desk;
  const toFace = (what, ...more) => (face[what] ?? desk[what])(...more);
  // The Library back in front is drawn again whole, since it drew no game
  // while a view was, with the focus on the chosen game's cover.
  function inFront(other) {
    face = other ?? desk;
    if (face !== desk) { stopClip(); renderHints(); return; }
    render();
    drawSaying();
    showChosen();
    coverOf(game)?.focus({ preventScroll: true });
  }
  let spinner = null;
  // Whether a save is being moved, which holds Play until it is done.
  let moving = false;

  const keyOf = g => `${g.system}/${g.title}`;
  const gamesOf = system => games.filter(g => g.system === system);
  // Every console with games, in the collection's order.
  const consoles = () => Object.keys(R.SYSTEMS).filter(sys => gamesOf(sys).length);
  // Whether this Mac has a system's emulator, where a helper answers.
  const plays = system => Boolean(helper?.systems?.includes(system));
  const emulatorOf = system => emulators?.systems?.[system]?.emulator ?? null;
  // The consoles with games that one emulator plays.
  const playedBy = emulator => consoles().filter(sys => emulatorOf(sys) === emulator);
  // A console: set up, being set up, being removed, or away. Without the
  // helper which is not known, and none is marked.
  const stateOf = system => (!helper ? 'unknown' : settingUp.has(system) ? 'setting' : keeping.has(system) ? 'keeping' : plays(system) ? 'on' : 'away');
  const BUSY = { setting: system => `Setting up ${emulatorOf(system)}…`, keeping: system => `Removing ${emulatorOf(system)}…` };
  // Whether a game is on this Mac or on its way.
  const isHere = g => waiting.has(keyOf(g)) || ['held', 'arriving'].includes(stands(g).state);
  const playedAt = g => g.notes?.played_at ?? '';
  // How long a game has been played in all, in seconds, and as words, from
  // its first whole minute: 45 min, or 3 h 20 min.
  const secondsOf = g => g.notes?.seconds_played ?? 0;
  const forOf = g => {
    const min = Math.floor(secondsOf(g) / 60);
    return !min ? '' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
  };
  // A console's games as the wall lists them, in the order Sort has: the
  // playlist's own; A to Z; the one played last first; the one played
  // longest first; or by the year the scan looked up, the oldest first and
  // those with none last. Games level in an order stand A to Z, as `games`
  // is sorted. Installed and favourites are Show's, which picks them out.
  const SORTS = [['order', 'Playlist order'], ['name', 'A to Z'], ['played', 'Last played'], ['most', 'Most played'], ['year', 'Year']];
  const yearOf = g => Number(info.get(keyOf(g))?.facts?.year) || Infinity;
  const ORDERS = {
    name: (a, b) => a.title.localeCompare(b.title),
    played: (a, b) => playedAt(b).localeCompare(playedAt(a)),
    most: (a, b) => secondsOf(b) - secondsOf(a),
    year: (a, b) => yearOf(a) - yearOf(b),
  };
  // Sort offers Playlist order in a playlist. Until one is chosen the wall
  // stands in the first it offers, and a chosen order the wall no longer
  // offers gives way to it, so the name under the pointer is always the
  // order shown.
  let sorting = null;
  const sortsNow = () => SORTS.filter(([id]) => id !== 'order' || Boolean(playlist));
  const sortNow = () => (sorting && sortsNow().some(([id]) => id === sorting) ? sorting : sortsNow()[0][0]);
  const inOrder = system => gamesOf(system).sort(ORDERS[sortNow()]);
  // THE PLAYLISTS are the account's own, read once after the page shows:
  // each a name and its games, of any console, in the order they were put
  // in, which the wall keeps until Sort has another.
  let own = [];
  // Whether they have been read; until then their skeleton rows stand.
  let listsRead = false;
  // Each playlist's own picture, uploaded, by the playlist's id: its bytes' SHA-1.
  let ownArt = new Map();
  const ownOf = id => own.find(p => p.id === id);
  const gamesIn = p => p.games.map(r => games.find(g => g.system === r.system && g.title === r.title)).filter(Boolean);
  const listOf = id => { const p = ownOf(id); return p ? gamesIn(p) : []; };
  // The playlist chosen, by its id, or null while a console is; and the
  // games the wall stands on, the playlist's or the chosen console's.
  let playlist = null;
  const walled = () => (!playlist ? inOrder(chosen) : sortNow() === 'order' ? listOf(playlist) : listOf(playlist).sort(ORDERS[sortNow()]));
  // A console's first game, the one at the wall's top left.
  const firstOf = system => inOrder(system)[0];
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const list = words => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

  const SVG = 'http://www.w3.org/2000/svg';
  const svgOf = (cls, box) => {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', cls);
    svg.setAttribute('viewBox', box);
    svg.setAttribute('aria-hidden', 'true');
    return svg;
  };
  const useOf = (svg, id) => { const use = document.createElementNS(SVG, 'use'); use.setAttribute('href', `#${id}`); svg.append(use); return svg; };
  // SOUND, made in the browser: a click to pick up, a thud to put down, a
  // thunk and a rising tone to set up, a chime when something is done, a
  // jingle to play and a buzz for no. Sound, in Game settings, turns it off.
  const KEPT = 'emu-sound';
  let loud = true;
  try { loud = localStorage.getItem(KEPT) !== 'off'; } catch { /* a browser that keeps nothing starts with sound */ }
  let audio = null;
  function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
    if (!loud || !helper) return;
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator();
      const gain = audio.createGain();
      const t = audio.currentTime;
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(gain).connect(audio.destination);
      o.start(t);
      o.stop(t + dur);
    } catch { /* a browser with no sound makes none */ }
  }
  const later = (ms, f) => setTimeout(f, ms);
  const sfx = {
    pick: () => tone(660, 0.05, 'triangle', 0.06),
    drop: () => tone(330, 0.08, 'triangle', 0.08),
    plug: () => { tone(90, 0.12, 'square', 0.1); later(140, () => tone(520, 0.15, 'sine', 0.08, 880)); },
    unplug: () => tone(400, 0.2, 'sine', 0.08, 120),
    insert: () => { tone(180, 0.04, 'square', 0.1); later(50, () => tone(240, 0.05, 'square', 0.08)); },
    start: () => [523, 659, 784].forEach((f, i) => later(i * 90, () => tone(f, 0.14, 'triangle', 0.07))),
    no: () => tone(110, 0.28, 'sawtooth', 0.07, 80),
    done: () => [784, 1047].forEach((f, i) => later(i * 80, () => tone(f, 0.12, 'sine', 0.06))),
  };

  // Sound, ticked in the game's menu while the page's own sounds are on,
  // kept in this browser.
  function setLoud(on) {
    loud = on;
    try { localStorage.setItem(KEPT, loud ? 'on' : 'off'); } catch { /* it lasts until the page closes */ }
    sfx.pick();
  }
  // FULL SCREEN OR A WINDOW, kept with the account, which Play hands the
  // helper each time: Full screen, ticked in a game's menu, is full screen,
  // as every game starts until it is changed.
  let full = true;
  async function readFull() {
    full = (await R.data.pref('full_screen').catch(() => undefined)) ?? true;
  }
  async function setFull(on) {
    full = on;
    sfx.pick();
    try { await R.data.setPref('full_screen', full); } catch (error) { console.error(error); full = !on; sayNo('That did not save. Try again.'); }
  }

  // A MENU ITEM, Design's: its label, whether it can be pressed, and, where
  // `checked` is given, a box ticked while it is on.
  function menuItem(menu, label, run, { off = false, danger = false, checked = null } = {}) {
    const li = el('li', `rux--menu-item${danger ? ' rux--menu-item--danger' : ''}${off ? ' rux--menu-item--disabled' : ''}`);
    li.setAttribute('role', checked === null ? 'menuitem' : 'menuitemcheckbox');
    if (checked !== null) li.setAttribute('aria-checked', String(checked));
    li.setAttribute('aria-haspopup', 'false');
    li.tabIndex = off ? -1 : 0;
    if (off) li.setAttribute('aria-disabled', 'true');
    const tick = el('div', 'rux--menu-item__selection-icon');
    if (checked) tick.append(iconOf('#i-checkmark'));
    li.append(tick, el('div', 'rux--menu-item__icon'), el('div', 'rux--menu-item__label', label));
    if (!off) li.addEventListener('click', () => { window.Rux.menu.close(menu); run(); });
    return li;
  }
  // An icon by its whole name, `#m-…`, so the sprite's scan finds it.
  const iconOf = href => {
    const svg = useOf(svgOf('', '0 0 32 32'), href.slice(1));
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('fill', 'currentColor');
    return svg;
  };
  // A REDRAW keeps the pictures already shown, so a list drawn again never
  // blinks them out while they load again: a cover takes the old cover's
  // loaded art, or its name where it has none, by its game; any other picture takes the old one showing its file.
  function redraw(parent, ...nodes) {
    const covers = new Map([...parent.querySelectorAll('.games-cover[data-game]')].map(c => [c.dataset.game, c]));
    const shown = new Map();
    for (const img of parent.querySelectorAll('img')) if (!img.closest('.games-cover-art') && !shown.has(img.src)) shown.set(img.src, img);
    for (const node of nodes) {
      if (!(node instanceof Element)) continue;
      for (const c of node.querySelectorAll('.games-cover[data-game]')) {
        const was = covers.get(c.dataset.game);
        const old = was?.querySelector('.games-cover-art > :is(img, .games-cover-title)');
        if (!old || (old.matches('img') && !(old.complete && old.naturalWidth))) continue;
        covers.delete(c.dataset.game);
        c.querySelector('.games-cover-art > :is(img, .games-cover-title)')?.replaceWith(old);
      }
      for (const img of node.querySelectorAll('img')) {
        if (img.closest('.games-cover-art')) continue;
        const was = shown.get(img.src);
        if (was) { shown.delete(img.src); img.replaceWith(was); }
      }
    }
    // The focus goes on to what stands in its place.
    const at = parent.contains(document.activeElement) ? document.activeElement.dataset : null;
    parent.replaceChildren(...nodes);
    if (!at) return;
    const key = at.game ? `[data-game="${CSS.escape(at.game)}"]` : at.console ? `[data-console="${at.console}"]` : null;
    if (key) parent.querySelector(key)?.focus({ preventScroll: true });
  }
  // THE STRIP AT REST says only what is wrong, as Carbon's icon indicators:
  // "Update the helper" where the helper is older than this page needs or
  // Supabase holds a newer one, how much room this
  // Mac has free once it is under LOW, a failure where a current helper keeps
  // no library, "Needs sync" once the server's nightly scan is more than
  // STALE days old, one missed night's grace, and "Home server not
  // answering" where it answers at neither its home address nor its public
  // name, asked as the page opens, comes back into view, and every two
  // minutes. Each opens Status.
  const LOW = 10e9;
  const STALE = 2;
  const INDICATOR = { warn: ['rux--icon-indicator--caution-minor', '#i-warning--alt--filled'], bad: ['rux--icon-indicator--caution-major', '#i-warning--alt-inverted--filled'] };
  function indicator(kind, text, cls = '', title = '') {
    const li = el('li', `rux--icon-indicator ${cls}`.trim());
    if (title) li.title = title;
    const [status, icon] = INDICATOR[kind];
    const svg = iconOf(icon);
    svg.setAttribute('class', status);
    const a = el('a', 'rux--link', text);
    a.href = 'status.html';
    li.append(svg, a);
    return li;
  }
  let stripSaid = '';
  // What the helper last said of the home server, { home, public }, each
  // true, false or null where it has no such address; null where unasked or
  // from a helper too old to say.
  let server = null;
  const serverAway = () => Boolean(server) && (server.home ?? server.public) != null && !server.home && !server.public;
  async function askServer() {
    if (!helper || !R.helper.server) return;
    server = await R.helper.server().catch(() => null);
    renderStrip();
    if (face !== desk) face.saying?.();
  }
  setInterval(() => { if (document.visibilityState === 'visible') askServer(); }, 120000);
  function renderStrip() {
    const old = R.helper.tooOld(helper.version);
    const behind = !old && newestHelper != null && Number(helper.version) < Number(newestHelper);
    const days = driveRow?.scanned_at ? (Date.now() - new Date(driveRow.scanned_at)) / 864e5 : null;
    const facts = [
      old ? ['bad', 'Update the helper', `Rux Emu Helper ${helper.version}, older than the ${R.helper.NEEDS} this page needs`] : null,
      behind ? ['warn', 'Update the helper', `Rux Emu Helper ${helper.version}, ${newestHelper} is out`] : null,
      !helper.library && !behind && !old ? ['bad', 'No library on this Mac'] : null,
      free != null && free < LOW ? ['warn', `${R.size(free)} free`] : null,
      days == null || days > STALE ? ['warn', 'Needs sync', days == null ? 'The server has never scanned' : `The server's scan is late: last scanned ${R.when(driveRow.scanned_at)}`] : null,
      serverAway() ? ['warn', 'Home server not answering', 'Downloads wait until it answers, at home or from outside'] : null,
    ].filter(Boolean);
    // Drawn again only when what it says has changed.
    const said = JSON.stringify(facts);
    if (said === stripSaid) return;
    stripSaid = said;
    $('games-strip-facts').replaceChildren(...facts.map(([kind, text, title]) => indicator(kind, text, '', title)));
  }
  // THE CONSOLES AND THE HANDHELDS, the page's first pane, each under its
  // own label: a row a console with games, as a playlist's, its drawing in
  // pixels from brand/consoles/ in the picture's square, or its name there
  // where that does not load, beside its name, the chosen one pressed. One not set up is faded, and one being set up
  // or removed fades on and off, here and in the chosen console's logo over
  // its games, which shakes its head when the console refuses.
  const kitOf = system => (system === chosen && !playlist ? $('games-console-logo') : null);
  function renderConsoles() {
    const tile = system => {
      const state = stateOf(system);
      const name = R.systemName(system);
      const button = el('button', `games-list games-picker__console games-kit--${state}`);
      button.type = 'button';
      button.dataset.console = system;
      button.title = BUSY[state]?.(system) ?? name;
      const mark = el('span', 'games-list__icon');
      const art = el('img', 'games-picker__art');
      Object.assign(art, { src: `brand/consoles/${system}.png`, alt: '', decoding: 'async' });
      art.addEventListener('error', () => art.replaceWith(el('span', 'games-picker__word', name)));
      mark.append(art);
      const main = el('span', 'games-row__main');
      main.append(el('span', 'games-list__name', name));
      if (state === 'away') main.append(el('span', 'rux--visually-hidden', ', not set up'));
      button.append(mark, main);
      button.addEventListener('click', () => choose(system));
      const li = el('li');
      li.append(button);
      return li;
    };
    const hand = consoles().filter(system => R.HANDHELDS.has(system));
    redraw($('games-consoles'), ...consoles().filter(system => !R.HANDHELDS.has(system)).map(tile));
    redraw($('games-handhelds'), ...hand.map(tile));
    $('games-handhelds-group').hidden = !hand.length;
    renderConsole();
  }
  // How light a colour is, by WCAG's measure, which drawLogos uses to tell
  // a dark theme from a light one.
  const lightOf = ([r, g, b]) => [r, g, b].map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  // The chosen console: its button pressed among the consoles, but while a
  // playlist is chosen; at the start of the row over its games its logo, from
  // brand/wordmarks/ where it has one, else its name; then its settings. A
  // chosen playlist stands there in the console's place: its picture beside
  // its name.
  function renderConsole() {
    if (!chosen) return;
    const state = stateOf(chosen);
    const name = R.systemName(chosen);
    for (const b of $('games-picker').querySelectorAll('[data-console]')) b.setAttribute('aria-pressed', String(!playlist && b.dataset.console === chosen));
    const label = $('games-console-logo');
    const list = ownOf(playlist);
    if (list) {
      delete label.dataset.console;
      label.className = 'games-console__logo';
      label.title = '';
      // Rename puts a field in the name's place, left standing while it is typed in.
      if (naming !== list.id || !label.querySelector('.games-option__field')) {
        const line = el('span', 'games-option');
        const words = naming === list.id ? el('span', 'games-option__field') : el('span', 'games-option__name', list.name);
        if (naming === list.id) words.append(field(listField(list, 'name')));
        else words.title = list.name;
        line.append(listPicture(list), words);
        redraw(label, line);
      }
    } else {
      label.dataset.console = chosen;
      label.className = `games-console__logo${BUSY[state] ? ` games-kit--${state}` : ''}`;
      label.title = BUSY[state]?.(chosen) ?? '';
      const logo = wordmarkOf(chosen);
      logo?.setAttribute('preserveAspectRatio', 'xMinYMid meet');
      const line = el('span', 'games-option');
      line.append(logo ?? el('span', 'games-option__name', name));
      if (logo) line.append(el('span', 'rux--visually-hidden', name));
      if (state === 'away') line.append(el('span', 'rux--visually-hidden', ', not set up'));
      label.replaceChildren(line);
    }
    // The row's menu is a playlist's own, where it is the account's.
    const more = $('games-wall-more');
    more.hidden = !list;
    more.title = `${list?.name ?? name}, options`;
    more.setAttribute('aria-label', more.title);
    more.setAttribute('aria-controls', 'games-list-menu');
    renderEmulator();
  }
  $('games-wall-more').addEventListener('click', e => { if (ownOf(playlist)) openListMenu(ownOf(playlist), e.currentTarget); });

  // THE EMULATOR, in the row over the chosen console's games, where the
  // helper answers: Settings at the row's end, in a window, where Remove
  // takes the emulator off this Mac. It says nothing more while it is ready;
  // a console not set up has Set up, and one being set up or removed says so.
  // A playlist, whose games are of many consoles, has none.
  // The emulators on this Mac, by name, as the helper last listed them.
  let apps = new Map(), appsFor = null;
  async function readApps() {
    const mac = helper ? await R.helper.mac() : null;
    apps = new Map((mac?.emulators ?? []).map(e => [e.emulator, e.app ?? null]));
    renderEmulator();
    sayWindowState();
  }
  // How the chosen console's emulator stands over its wall: its name where
  // its settings can be opened, what it is busy with, whether Set up is
  // offered, and what the two buttons say. A playlist's wall has none.
  function emulatorNow() {
    const state = stateOf(chosen), emulator = emulatorOf(chosen), here = Boolean(helper) && !playlist;
    return { name: here && emulator ? emulator : null, busy: (here && { setting: 'Setting up…', keeping: 'Removing…' }[state]) || null, away: here && state === 'away',
      settings: `${emulator} settings`, setUp: `Set up the ${R.systemName(chosen)}` };
  }
  function renderEmulator() {
    // Until the page opens on a console it is as skeleton.js left it.
    if (!chosen) return;
    const e = emulatorNow();
    const says = $('games-emulator-state'), gear = $('games-emulator-settings'), setup = $('games-emulator-setup');
    says.hidden = !e.busy;
    says.textContent = e.busy ?? '';
    gear.hidden = !e.name;
    gear.disabled = Boolean(e.busy);
    setup.hidden = !e.away;
    for (const [button, words] of [[gear, e.settings], [setup, e.setUp]]) { button.title = words; button.setAttribute('aria-label', words); }
  }
  // A WINDOW OVER THE LIBRARY, which stays in use behind it: Design's
  // `frame-window`, in the middle of the page under the header each time it
  // opens, 32px clear of the header and the window's foot and 16px of its sides at
  // least, and where it was dragged until it is closed. `size` answers how wide and
  // tall it is, given the height it has room for and a rem in px. The one
  // opened or pressed last stands over the other. Escape in it is `close`,
  // which the page gives, as its own close button is.
  function floating(box, { head, label, size, close }) {
    let dragged = false;
    const place = window.Rux.frameWindow.attach(box, { head, label, moved: () => { dragged = true; }, reset: () => centre() });
    function centre() {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const top = document.querySelector('.rux--header')?.getBoundingClientRect().bottom ?? 0;
      const across = document.documentElement.clientWidth;
      const { w: wide, h } = size(innerHeight - top - 4 * rem, rem);
      const w = Math.min(wide, across - 2 * rem);
      dragged = false;
      place.place({ x: (across - w) / 2, y: top + (innerHeight - top - h) / 2, w, h });
    }
    const front = () => { for (const b of document.querySelectorAll('.games-window')) b.classList.toggle('games-window--front', b === box); };
    window.addEventListener('resize', () => { if (!box.hidden && !dragged) centre(); });
    box.addEventListener('pointerdown', front);
    box.addEventListener('focusin', front);
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    return () => { const was = !box.hidden; box.hidden = false; front(); if (!was) centre(); };
  }
  // AN EMULATOR'S SETTINGS, in a window of its own. One emulator is in it at
  // a time. Under 56rem, where it would cover everything, Settings opens the
  // Emulators page.
  const settingsWindow = $('games-emulator-window');
  const windowFits = window.matchMedia('(min-width: 56rem)');
  let shownEmulator = null;
  const showSettings = floating(settingsWindow, {
    head: $('games-emulator-window-head'), label: "the emulator's settings", close: () => closeWindow(),
    size: (room, rem) => ({ w: 24 * rem, h: Math.min(40 * rem, room) }),
  });
  // What each tab holds, read as the window opens and again after each step.
  let windowRead = 0;
  async function fillWindow() {
    const emulator = shownEmulator, mine = ++windowRead;
    if (!emulator) return;
    const put = (tab, ...nodes) => {
      const stack = el('div', 'rux--stack-vertical rux--stack-scale-6');
      stack.append(...nodes);
      $(`games-emulator-panel-${tab}`).replaceChildren(stack);
    };
    let p;
    try { p = (await R.emulatorProfile.read()).parts(emulator, async () => { await readMac(); await readApps(); render(); await fillWindow(); }, remove); } catch (error) {
      console.error(error);
      if (mine === windowRead) for (const tab of ['settings', 'version', 'files', 'about']) put(tab, el('p', 'rux--type-body-01', 'Games could not read this emulator. Close this and try again.'));
      return;
    }
    if (mine !== windowRead) return;
    put('settings', ...p.choices);
    put('version', ...p.version);
    const more = el('a', 'rux--link', `Every file ${emulator} writes`);
    more.href = `emulators.html#${R.slug(emulator)}`;
    put('files', ...p.own, ...p.copies, ...p.need, more);
    put('about', ...p.about);
  }
  function openWindow(emulator) {
    if (shownEmulator !== emulator) {
      for (const panel of $('games-emulator-window-body').children) {
        const lines = [70, 100, 85, 100, 60].map(wide => { const line = el('span', 'rux--skeleton__text'); line.style.inlineSize = `${wide}%`; return line; });
        panel.replaceChildren(...lines);
      }
      $('games-emulator-window-body').scrollTop = 0;
    }
    shownEmulator = emulator;
    $('games-emulator-window-h').textContent = emulator;
    sayWindowState();
    showSettings();
    settingsWindow.querySelector('[role="tab"][aria-selected="true"]').focus();
    fillWindow();
  }
  function closeWindow() {
    const within = settingsWindow.contains(document.activeElement);
    windowRead += 1;
    shownEmulator = null;
    settingsWindow.hidden = true;
    if (within) $('games-emulator-settings').focus();
  }
  function sayWindowState() {
    if (shownEmulator) $('games-emulator-window-state').replaceChildren(apps.get(shownEmulator) ? padIndicator('ok', 'Ready') : padIndicator('off', 'Not set up'));
  }
  $('games-emulator-window-close').addEventListener('click', closeWindow);
  settingsWindow.addEventListener('rux:tab-selected', () => { $('games-emulator-window-body').scrollTop = 0; });
  function openSettings() {
    const emulator = emulatorOf(chosen);
    if (windowFits.matches) openWindow(emulator);
    else location.href = `emulators.html#${R.slug(emulator)}`;
  }
  $('games-emulator-settings').addEventListener('click', openSettings);
  $('games-emulator-setup').addEventListener('click', () => getConsole(chosen));

  // A console is always chosen, the first where none is yet.
  function keepShown() {
    if (consoles().includes(chosen)) return;
    chosen = consoles()[0];
    game = firstOf(chosen);
  }

  // THE WALL, the chosen console's games as covers, under the console's
  // wordmark, or its name.
  let marks = new Map();
  fetch('brand/marks.svg').then(r => (r.ok ? r.text() : '')).then(text => {
    marks = new Map([...new DOMParser().parseFromString(text, 'image/svg+xml').querySelectorAll('symbol')].map(s => [s.id, s]));
    if (chosen) renderGames();
  }).catch(error => console.error(error));
  // The consoles whose logo brand/wordmarks/ holds in its own colours, its
  // black parts drawn in the text colour so they show on every theme.
  const WORDMARKS = ['nes', 'snes', 'n64', 'gc', 'wii', 'wiiu', 'switch', 'gb', 'gbc', 'gba', 'nds', 'n3ds', 'psx', 'ps2', 'xbox'];
  let wordmarks = new Map();
  Promise.all(WORDMARKS.map(system => fetch(`brand/wordmarks/${system}.svg`).then(r => (r.ok ? r.text() : ''))
    .then(text => [system, new DOMParser().parseFromString(text, 'image/svg+xml').documentElement]))).then(all => {
    wordmarks = new Map(all.filter(([, svg]) => svg.localName === 'svg'));
    if (chosen) renderConsole();
  }).catch(error => console.error(error));
  // A console's logo, drawn in the text colour, with its width over its
  // height, --games-mark-r, which app.css sizes it by; null where it has none.
  function markOf(system) { return drawMark(marks.get(system)); }
  // The chosen console's logo from brand/wordmarks/, else from brand/marks.svg.
  function wordmarkOf(system) { return drawMark(wordmarks.get(system)) ?? markOf(system); }
  function ratioOf(mark) {
    const [, , w, h] = mark.getAttribute('viewBox').split(/\s+/).map(Number);
    return Math.round((w / h) * 100) / 100;
  }
  function drawMark(mark) {
    if (!mark) return null;
    const svg = svgOf('games-mark', mark.getAttribute('viewBox'));
    svg.style.setProperty('--games-mark-r', String(ratioOf(mark)));
    svg.append(...[...mark.childNodes].map(n => document.importNode(n, true)));
    return svg;
  }
  function coverItem(g) {
    const li = el('li');
    const s = stands(g);
    const key = keyOf(g);
    const away = helper && !isHere(g);
    const b = el('button', `games-cover${away ? ' games-cover--away' : ''}`);
    b.type = 'button';
    b.dataset.game = key;
    b.dataset.system = g.system;
    b.title = nameOf(g);
    // Where it is, and whether it is a favourite or finished, are read
    // aloud; the cover shows its art alone.
    const marks = [g.notes?.favourite && 'favorite', g.notes?.finished && 'finished'].filter(Boolean);
    b.setAttribute('aria-label', [`${nameOf(g)}${away ? ', on the server' : helper ? ', on this Mac' : ''}`, ...marks].join(', '));
    if (helper) b.setAttribute('aria-pressed', String(g === game));
    const art = cover(g, 'games-cover-art');
    // Its name, across its foot while it is under the pointer or has the
    // focus; the button's label already says it aloud.
    const name = el('span', 'games-cover__name', nameOf(g));
    name.setAttribute('aria-hidden', 'true');
    art.append(name);
    if (waiting.has(key) || s.state === 'arriving') {
      const veil = el('span', 'games-cover__veil');
      veil.style.blockSize = waiting.has(key) ? '100%' : veilOf(s);
      art.append(veil);
    }
    b.append(art);
    b.addEventListener('click', () => { if (!helper) { openGame(g, b); return; } pick(g); openPane(); });
    b.addEventListener('contextmenu', e => { if (!helper) return; e.preventDefault(); pick(g); openGameMenu(g, b); });
    li.append(b);
    return li;
  }
  const coverOf = g => $('games-games').querySelector(`.games-cover[data-game="${CSS.escape(keyOf(g))}"]`);
  // SHOW, a row of Design's large selectable tags over the wall, one each way to
  // show the chosen console's games, the one in use pressed. Every tag can
  // be pressed, so the row is the same on every console, and one that shows
  // no games says in the wall's place how one gets there. Another console
  // shows all of its games again.
  const SHOWS = [['all', 'All', () => true, ''],
    ['here', 'Installed', g => isHere(g), 'Nothing installed yet. Download a game to play it on this Mac.'],
    ['favourite', 'Favorites', g => Boolean(g.notes?.favourite), 'No favorites yet. Press the star beside a game\'s name to add one.']];
  let showing = 'all';
  // The Shows there are, Installed only where the helper answers, and the
  // games of a wall the chosen one leaves.
  const showsNow = () => SHOWS.filter(([id]) => helper || id !== 'here');
  const underShow = all => all.filter(SHOWS.find(([id]) => id === showing)[2]);
  function setShow(id) {
    if (id === showing) return;
    showing = id;
    showAgain();
  }
  // The wall drawn again from its top, the chosen game in view.
  function showAgain() {
    renderGames();
    $('games-games').parentElement.scrollTop = 0;
    showChosen();
  }
  function renderShow(all) {
    const row = $('games-shows');
    // The tags stand once, and again where the helper comes or goes, and
    // are changed where they stand, so the one pressed keeps the focus.
    if (row.dataset.mac !== String(Boolean(helper))) row.replaceChildren(...showsNow().map(([id, words]) => {
      const tag = el('button', 'rux--tag rux--tag--selectable rux--layout--size-lg');
      tag.type = 'button';
      tag.dataset.show = id;
      const label = el('span');
      label.append(el('span', 'rux--tag__label', words));
      tag.append(label);
      tag.addEventListener('click', () => setShow(id));
      return tag;
    }));
    row.dataset.mac = String(Boolean(helper));
    for (const tag of row.children) {
      const on = tag.dataset.show === showing;
      tag.classList.toggle('rux--tag--selectable-selected', on);
      tag.setAttribute('aria-pressed', String(on));
    }
    $('games-next').hidden = !ownOf(playlist) || !helper || !all.length;
    renderSort();
  }
  // PLAY NEXT, beside Sort in a playlist of the account's own where the
  // helper answers: the first game in its order not finished, or its first.
  // It plays the game where its move is Play, and leaves it chosen where it
  // is not.
  function goTo(g) {
    if (!g) return;
    pick(g);
    showChosen();
    if (nextOf(g)[0] === 'Play') $('games-chosen-go').click();
  }
  const upNext = () => { const all = listOf(playlist); return all.find(g => !g.notes?.finished) ?? all[0]; };
  $('games-next').addEventListener('click', () => goTo(upNext()));
  // SORT, an icon at the row's end whose menu picks the order the wall
  // stands in, the same for every console until it is changed; its name
  // under the pointer says the order shown.
  function renderSort() {
    const words = sortsNow().find(([id]) => id === sortNow())[1];
    const pick = $('games-sort-pick');
    pick.title = `Sort: ${words}`;
    pick.setAttribute('aria-label', pick.title);
  }
  function openSortMenu(trigger) {
    const menu = $('games-sort-menu');
    if (window.Rux.menu.isOpen(menu)) { window.Rux.menu.close(menu); return; }
    const now = sortNow();
    const group = el('ul');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Sort');
    group.append(...sortsNow().map(([id, words]) => {
      const li = menuItem(menu, words, () => { if (id !== sortNow()) { sorting = id; showAgain(); } }, { checked: id === now });
      li.setAttribute('role', 'menuitemradio');
      return li;
    }));
    const radios = el('li', 'rux--menu-item-radio-group');
    radios.setAttribute('role', 'none');
    radios.append(group);
    menu.replaceChildren(radios);
    window.Rux.menu.open(menu, trigger);
  }
  $('games-sort-pick').addEventListener('click', e => openSortMenu(e.currentTarget));
  // THE PLAYLISTS, over the consoles: a row each, its icon and its name,
  // the chosen one pressed, each with its first
  // game's picture, its own where one was uploaded; its menu, Rename, its
  // line of words, its picture, and Delete, is the wall's while it is
  // chosen. New, beside their label, puts a field at the rows' end; Rename
  // puts one in the playlist's name over its covers, and its words one where
  // they stand; Return or leaving a field keeps it and Escape drops it.
  // Delete asks in a window first. The rows stand again only when what they
  // are has changed, and are changed where they stand otherwise.
  let naming = null, wording = null;
  const warn = text => (helper ? sayNo(text) : R.notice(text));
  const saved = async (run, after) => {
    try { await run(); } catch (error) { console.error(error); warn('That did not save. Try again.'); return; }
    after();
  };
  // WHAT IS TYPED FOR A PLAYLIST, its name or its line of words, as
  // `saveField` is for a save: `save` is handed what was typed, trimmed,
  // where it has changed; a name is never empty nor another playlist's, and
  // words may be emptied. `keep` answers false where nothing changed, true
  // where it was refused and said, else with the save being made.
  const listTyped = (value, save, { label = 'Playlist name', max = 60, words = false } = {}) => ({ label, was: value, max, hint: '', keep: text => {
    const typed = text.trim();
    if (typed === value || (!typed && !words)) return false;
    if (!words && own.some(p => p.name === typed)) { warn('A playlist has that name already.'); return true; }
    return save(typed);
  } });
  const listField = (p, what) => (what === 'name' ? listTyped(p.name, typed => renameList(p, typed))
    : listTyped(p.words ?? '', words => wordList(p, words), { label: 'Playlist words', max: 200, words: true }));
  // A field for it in the three panes, which stand again once it is kept.
  function field(typing) {
    const item = el('div', 'rux--form-item rux--text-input-wrapper');
    const outer = el('div', 'rux--text-input__field-outer-wrapper');
    const inner = el('div', 'rux--text-input__field-wrapper');
    const input = el('input', 'rux--text-input rux--layout--size-md');
    Object.assign(input, { type: 'text', autocomplete: 'off', maxLength: typing.max, value: typing.was });
    input.setAttribute('aria-label', typing.label);
    let over = false;
    const end = kept => {
      if (over) return;
      over = true;
      naming = wording = null;
      if (!((kept && typing.keep(input.value)) instanceof Promise)) renderGames();
    };
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') end(true);
      else if (e.key === 'Escape') { e.stopPropagation(); end(false); }
    });
    input.addEventListener('blur', () => end(true));
    inner.append(input);
    outer.append(inner);
    item.append(outer);
    queueMicrotask(() => { input.focus(); input.select(); });
    return item;
  }
  const newList = name => saved(async () => { own.push(await R.data.addPlaylist(name, own.length)); }, renderLists);
  const renameList = (p, name) => saved(() => R.data.setPlaylist(p.id, { name }), () => { p.name = name; renderGames(); });
  const wordList = (p, words) => saved(() => R.data.setPlaylist(p.id, { words: words || null }), () => { p.words = words || null; renderGames(); });
  // A playlist's picture is the game's it was given, while that game is in
  // it, else its first game's.
  const pictureOf = p => gamesIn(p).find(g => g.system === p.art_system && g.title === p.art_title) ?? gamesIn(p)[0];
  const pictureList = (p, g) => saved(() => R.data.setPlaylist(p.id, { art_system: g.system, art_title: g.title }),
    () => { Object.assign(p, { art_system: g.system, art_title: g.title }); renderLists(); renderConsole(); });
  const dropList = p => saved(async () => { if (ownArt.has(p.id)) await R.data.dropPlaylistArt(p.id); await R.data.dropPlaylist(p.id); },
    () => { own = own.filter(o => o !== p); ownArt.delete(p.id); if (playlist === p.id) choose(chosen); else renderGames(); });
  // Delete asks in its window, Cancel first under the keys, as Carbon's
  // danger modal does; its Delete button holds what it asked about, a
  // playlist or a save. The playlist shown, once deleted, gives way to its
  // game's console.
  let asked = null;
  function askDelete(name, words, run) {
    asked = run;
    $('games-drop-h').textContent = `Delete ${name}?`;
    $('games-drop-words').textContent = words;
    window.Rux.modal.open('games-drop-modal');
  }
  $('games-drop-go').addEventListener('click', () => { const run = asked; asked = null; window.Rux.modal.close('games-drop-modal'); run?.(); });
  $('games-drop-modal').addEventListener('rux:modal-closed', () => { asked = null; });
  // A PICTURE OF ONE'S OWN for a playlist, chosen from this Mac's files: it
  // is drawn no larger than 512px on its longer side and sent as a PNG, so
  // what is clear in it stays clear and a drawing's edges stay sharp, in
  // place of any the playlist had, and stands for the playlist until it is
  // removed, when a game's picture stands again.
  function uploadArt(p) {
    const pick = Object.assign(el('input'), { type: 'file', accept: 'image/*' });
    pick.addEventListener('change', async () => {
      const file = pick.files[0];
      if (!file) return;
      let bytes;
      try {
        const picture = await createImageBitmap(file);
        const by = Math.min(1, 512 / Math.max(picture.width, picture.height));
        const canvas = Object.assign(el('canvas'), { width: Math.round(picture.width * by), height: Math.round(picture.height * by) });
        canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
        bytes = await (await new Promise(done => canvas.toBlob(done, 'image/png'))).arrayBuffer();
      } catch (error) { console.error(error); warn('That picture could not be read. Try another.'); return; }
      let sha1;
      saved(async () => { sha1 = await R.data.putPlaylistArt(p.id, bytes); }, () => { ownArt.set(p.id, sha1); renderLists(); renderConsole(); });
    });
    pick.click();
  }
  const dropArt = p => saved(() => R.data.dropPlaylistArt(p.id), () => { ownArt.delete(p.id); renderLists(); renderConsole(); });
  $('games-list-new').addEventListener('click', () => { naming = 'new'; wording = null; renderLists(); });
  // A PLAYLIST'S OPTIONS, one list for its menu and for a view's panel, in
  // groups: Rename and its line of words, each put in a field here by `run`
  // and typed in a view by `type`; its picture, uploaded from this Mac and,
  // where it has one, removed; and Delete, which is asked first.
  const listActs = p => [
    { group: 'words', id: 'rename', words: 'Rename', run: () => { naming = p.id; wording = null; renderGames(); }, type: () => listField(p, 'name') },
    { group: 'words', id: 'words', words: p.words ? 'Change its words' : 'Add a line of words', run: () => { wording = p.id; naming = null; renderGames(); }, type: () => listField(p, 'words') },
    { group: 'picture', id: 'picture', words: ownArt.has(p.id) ? 'Change the picture' : 'Upload a picture', run: () => uploadArt(p) },
    ...(ownArt.has(p.id) ? [{ group: 'picture', id: 'no-picture', words: 'Remove the picture', run: () => dropArt(p) }] : []),
    { group: 'delete', id: 'delete', words: 'Delete', danger: true, ask: 'Its games stay in the library.', yes: 'Delete', run: () => dropList(p) },
  ];
  function openListMenu(p, trigger) {
    const menu = $('games-list-menu');
    if (window.Rux.menu.isOpen(menu)) { window.Rux.menu.close(menu); return; }
    menu.setAttribute('aria-label', p.name);
    menu.replaceChildren(...listActs(p).map(a => menuItem(menu, a.words, a.ask ? () => askDelete(p.name, a.ask, a.run) : a.run, { danger: a.danger })));
    window.Rux.menu.open(menu, trigger);
  }
  // A game put in a playlist, at its end, or taken out of it.
  function inList(p, g) {
    const at = p.games.findIndex(r => r.system === g.system && r.title === g.title);
    const position = Math.max(-1, ...p.games.map(r => r.position)) + 1;
    return saved(() => (at >= 0 ? R.data.dropFromPlaylist(p.id, g) : R.data.addToPlaylist(p.id, g, position)), () => {
      if (at >= 0) p.games.splice(at, 1); else p.games.push({ playlist: p.id, system: g.system, title: g.title, position });
      renderGames();
    });
  }
  // A game moved to another's place in its playlist, the rest closing up,
  // shown at once and put back if it does not save.
  function moveIn(p, g, to) {
    const at = r => p.games.findIndex(x => x.system === r.system && x.title === r.title);
    const before = [...p.games];
    const [row] = p.games.splice(at(g), 1);
    p.games.splice(before.findIndex(x => x.system === to.system && x.title === to.title), 0, row);
    p.games.forEach((r, i) => { r.position = i; });
    // A view in front is told, since its wall stands in the same order.
    const drawn = () => { renderGames(); if (face !== desk) face.stood?.(); };
    drawn();
    R.data.orderPlaylist(p.games).catch(error => {
      console.error(error);
      p.games = before;
      before.forEach((r, i) => { r.position = i; });
      drawn();
      warn('That did not save. Try again.');
    });
  }
  let listsSaid = '';
  // A playlist's picture: its own where it has one, else its chosen game's
  // fan art or its first game's, else the list's icon.
  function listPicture(p) {
    const mark = el('span', 'games-list__icon');
    const first = pictureOf(p);
    if (ownArt.has(p.id)) {
      const img = Object.assign(el('img', 'games-list__own'), { alt: '', decoding: 'async' });
      R.data.pictureUrl(ownArt.get(p.id)).then(url => { img.src = url; }, () => img.replaceWith(iconOf('#m-list')));
      mark.append(img);
    } else if (first) mark.append(R.backdrop(first, () => mark.append(iconOf('#m-list')))); else mark.append(iconOf('#m-list'));
    return mark;
  }
  // A new playlist's one option, its name, once the playlists are read:
  // put in a field in the left pane, and typed in a view by `type`.
  const listNew = () => (listsRead ? [{ group: 'words', id: 'name', words: 'Name', type: () => listTyped('', newList) }] : []);
  function newField() {
    const li = el('li', 'games-lists__field');
    li.append(field(listNew()[0].type()));
    return li;
  }
  function renderLists() {
    if (!listsRead) return;
    const rows = $('games-lists');
    const said = JSON.stringify([Boolean(helper), own.map(p => [p.id, p.name, ownArt.get(p.id) ?? (pictureOf(p) && keyOf(pictureOf(p)))]), naming === 'new']);
    if (said !== listsSaid) {
      listsSaid = said;
      try { localStorage.setItem(LISTS, own.length); } catch { /* the next load shows no playlist's skeleton */ }
      rows.replaceChildren(...own.map(p => {
        const id = p.id, words = p.name;
        const li = el('li', 'games-lists__row');
        const b = el('button', 'games-list');
        b.type = 'button';
        b.dataset.list = id;
        const mark = listPicture(p);
        const main = el('span', 'games-row__main');
        main.append(el('span', 'games-list__name', words));
        b.append(mark, main);
        b.addEventListener('click', () => chooseList(id));
        li.append(b);
        return li;
      }), ...(naming === 'new' ? [newField()] : []));
      if (face !== desk) face.lists?.();
    }
    for (const b of $('games-picker').querySelectorAll('[data-list]')) b.setAttribute('aria-pressed', String(b.dataset.list === playlist));
    showChoice();
  }
  // THE LIBRARY PANEL, under 56rem: the tile over the wall says what is
  // chosen and opens Carbon's side panel from the left, the picker moved
  // into it while it is open and back to its place once it has closed.
  // It closes on Carbon's exit when a console or playlist is chosen, on its
  // close button, its overlay or Escape, and at once where the window grows
  // past 56rem, where the picker is a pane again. Its labels' sticky rows
  // are Design's, told each time they change scroller.
  const shelf = $('games-shelf');
  const shelfFade = $('games-shelf-overlay');
  const pickerHome = [$('games-picker').parentElement, $('games-picker').nextElementSibling];
  function showChoice() {
    const on = $('games-picker').querySelector('[data-console][aria-pressed="true"], [data-list][aria-pressed="true"]');
    $('games-choice-name').textContent = $('games-games-h').textContent;
    $('games-choice-icon').replaceChildren(...(on ? [...on.querySelector('.games-list__icon').children].map(n => n.cloneNode(true)) : []));
  }
  function openShelf() {
    $('games-shelf-body').append($('games-picker'));
    window.Rux?.frameSticky?.sync();
    for (const n of [shelf, shelfFade]) { n.hidden = false; n.classList.remove('rux--side-panel--closing', 'rux--side-panel__overlay--closing'); }
    shelf.classList.add('rux--side-panel--open');
    $('games-choice').setAttribute('aria-expanded', 'true');
    ($('games-picker').querySelector('[aria-pressed="true"]') ?? $('games-shelf-close')).focus({ preventScroll: true });
    $('games-picker').querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  }
  function shutShelf(atOnce = false) {
    if (shelf.hidden) return;
    const held = shelf.contains(document.activeElement);
    const done = () => {
      for (const n of [shelf, shelfFade]) { n.hidden = true; n.classList.remove('rux--side-panel--open', 'rux--side-panel--closing', 'rux--side-panel__overlay--closing'); }
      pickerHome[0].insertBefore($('games-picker'), pickerHome[1]);
      window.Rux?.frameSticky?.sync();
    };
    $('games-choice').setAttribute('aria-expanded', 'false');
    if (held) $('games-choice').focus({ preventScroll: true });
    if (atOnce || calm()) { done(); return; }
    shelf.classList.add('rux--side-panel--closing');
    shelfFade.classList.add('rux--side-panel__overlay--closing');
    const ended = e => { if (e.target === shelf) { shelf.removeEventListener('animationend', ended); done(); } };
    shelf.addEventListener('animationend', ended);
  }
  $('games-choice').addEventListener('click', openShelf);
  $('games-shelf-close').addEventListener('click', () => shutShelf());
  shelfFade.addEventListener('click', () => shutShelf());
  shelf.addEventListener('click', e => { if (e.target.closest('[data-console], [data-list]')) shutShelf(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') shutShelf(); });
  matchMedia('(max-width: 55.98rem)').addEventListener('change', e => { if (!e.matches) shutShelf(true); });
  let lastShown = null;
  function renderGames() {
    renderConsole();
    renderLists();
    $('games-games-h').textContent = playlist ? ownOf(playlist).name : R.systemName(chosen);
    showChoice();
    // A playlist's line of words stands over its covers, and the field for
    // them in its place, left standing while it is typed in.
    const line = $('games-games-words');
    const list = ownOf(playlist);
    const typing = line.previousElementSibling?.matches('.games-games__field') ? line.previousElementSibling : null;
    if (typing && wording !== list?.id) typing.remove();
    if (!typing && wording && wording === list?.id) {
      const box = el('div', 'games-games__field');
      box.append(field(listField(list, 'words')));
      line.before(box);
    }
    line.textContent = list?.words ?? '';
    line.hidden = !line.textContent || wording === list?.id;
    const all = walled();
    const at = playlist ? `list ${playlist}` : chosen;
    const ul = $('games-games');
    // Boxes much wider than they are tall go fewer across, and a playlist's
    // covers, of every console's shape, each stand on a square.
    ul.classList.toggle('games-games__list--wide', !playlist && R.BOX[chosen] > 1.2);
    ul.classList.toggle('games-games__list--mixed', Boolean(playlist));
    if (lastShown !== at) showing = 'all';
    if (showing === 'here' && !helper) showing = 'all';
    renderShow(all);
    const empty = SHOWS.find(([id]) => id === showing)[3];
    const shown = underShow(all);
    // A wall with no games says how one gets there, where its covers would
    // be: a playlist's how one is put in, a Show's how a game comes to it.
    const none = $('games-games-none');
    none.textContent = !shown.length ? (showing === 'all' && playlist ? `No games yet. Put one in from a game's menu, under In ${ownOf(playlist).name}.` : empty) : '';
    none.hidden = !none.textContent;
    redraw(ul, ...shown.map(coverItem));
    oneStop();
    if (lastShown !== at) {
      ul.parentElement.scrollTop = 0;
      if (lastShown && !calm()) ul.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 110, easing: 'cubic-bezier(0, 0, 0.38, 0.9)' });
      lastShown = at;
    }
  }

  // How far a game arriving has come: how much of its cover its veil still
  // hides, and the words on its button.
  const veilOf = s => `${Math.round(100 - (s.total ? s.done / s.total : 0) * 100)}%`;
  const comingOf = s => (s.total ? `Downloading ${Math.round(s.done / s.total * 100)}%` : 'Downloading…');
  // Only that, and the room this Mac has free, follow while a game arrives:
  // its veil and its button change in place, and nothing else is drawn again.
  function showComing() {
    renderStrip();
    for (const g of playlist ? listOf(playlist) : gamesOf(chosen)) {
      const s = stands(g);
      if (s.state !== 'arriving') continue;
      const veil = coverOf(g)?.querySelector('.games-cover__veil');
      if (veil) veil.style.blockSize = veilOf(s);
    }
    renderGo();
  }

  // CHOOSING. A console chosen chooses the game last chosen on it while the
  // page is open, where the wall still shows it, else its first game, the
  // wall's top left, or the one it is chosen with, and no playlist is chosen
  // then.
  const lastOn = new Map();
  function choose(system, g = null) {
    if (system === chosen && !g && !playlist) return;
    playlist = null;
    chosen = system;
    const was = inOrder(system).find(x => keyOf(x) === lastOn.get(system));
    game = g ?? was ?? firstOf(system);
    lastOn.set(system, keyOf(game));
    renderGames();
    showChosen();
    renderChosen();
  }
  // A playlist chosen chooses its first game, and the chosen console is
  // that game's.
  function chooseList(id) {
    if (id === playlist) return;
    playlist = id;
    game = walled()[0] ?? game;
    chosen = game.system;
    renderGames();
    showChosen();
    renderChosen();
  }
  // Where the wall scrolls alone, the chosen game in its view: the wall
  // scrolls and the page does not, so a page taller than its window, as the
  // tiles one over the other make it, still opens at its top.
  function showChosen() {
    const cover = helper ? coverOf(game) : null;
    if (!cover) return;
    const wall = $('games-games').parentElement;
    // The wall's top is the foot of the row that stays there.
    const c = cover.getBoundingClientRect(), w = wall.getBoundingClientRect();
    const top = Math.max(w.top, wall.querySelector('.games-games__head').getBoundingClientRect().bottom);
    if (c.top < top) wall.scrollTop -= top - c.top + 8;
    else if (c.bottom > w.bottom) wall.scrollTop += c.bottom - w.bottom + 8;
  }
  // THE WALL IS ONE TAB STOP, the chosen game's cover, else the first: the
  // arrow keys move over the rest, so Tab passes the wall in one press.
  function oneStop() {
    const covers = [...$('games-games').querySelectorAll('.games-cover')];
    const stop = covers.find(b => game && b.dataset.game === keyOf(game)) ?? covers[0];
    for (const b of covers) b.tabIndex = b === stop ? 0 : -1;
  }
  // A game picked in a playlist brings its console with it.
  function pick(g) {
    game = g;
    lastOn.set(g.system, keyOf(g));
    if (g.system !== chosen) { chosen = g.system; renderConsole(); }
    for (const b of $('games-games').querySelectorAll('.games-cover')) b.setAttribute('aria-pressed', String(b.dataset.game === keyOf(g)));
    oneStop();
    renderChosen();
  }

  // THE CHOSEN GAME, in its pane: its fan art behind its logo and its
  // cartridge or disc in its corner, the fan art faded where this Mac lacks
  // it, and each fetched again only when the game changes, staying as
  // it was until the next game's has loaded; under them its name in words
  // over who made it. When it was last played, its
  // genre, players, year and version are in About this game; under the
  // picture is Play, the one next move.
  const playedOf = g => {
    if (!playedAt(g)) return 'Not played yet';
    const day = d => new Date(d).toDateString();
    const when = day(playedAt(g)) === day(Date.now()) ? 'Played today' : `Played ${R.date(playedAt(g))}`;
    return [when, forOf(g)].filter(Boolean).join(' · ');
  };
  let artFor = null;
  // A PICTURE OF THE CHOSEN GAME TAKES ITS PLACE ONCE IT HAS LOADED, so the
  // tile is never empty between two games: `next` stands under what its
  // place held, and each picture there before it fades out over it on
  // Carbon's fast-02 productive exit, or goes at once where motion is
  // reduced; anything else there, a name in words or a skeleton, goes at
  // once. With no `next` the place is emptied the same way. A clip is the
  // clip's own to take away.
  function settle(place, next = null) {
    const old = [...place.childNodes].filter(n => n !== next && n.localName !== 'video');
    if (next) place.prepend(next);
    for (const n of old) {
      if (n.localName !== 'img' || calm()) { n.remove(); continue; }
      if (getComputedStyle(n).position !== 'absolute') Object.assign(n.style, { position: 'absolute', inset: '0' });
      n.animate({ opacity: 0 }, { duration: 110, easing: 'cubic-bezier(0.2, 0, 1, 0.9)' }).finished.then(() => n.remove(), () => n.remove());
    }
  }
  // `next` settles in its place when it loads, and `none` runs where the
  // game has no such picture, each only while the game is still the chosen one.
  function showWhenLoaded(g, place, make, none) {
    const next = make(() => { if (game === g) none(); });
    next.addEventListener('load', () => { if (game === g && !next.isConnected) settle(place, next); }, { once: true });
  }
  // The chosen game's logo, which names it on its picture; a game with no
  // logo has its name in words over the picture, on glass. On a dark theme,
  // one whose words are lighter than its fill, the logo's black is drawn
  // white, and drawn again when the theme changes. A logo is a name, so when the game
  // changes the last one's fades out at once on Carbon's fast-02 productive
  // exit, or goes at once where motion is reduced, and its place stands empty
  // at its size until the new one loads, where the fan art behind stays until
  // the next game's has loaded; a theme change keeps the logo until it is
  // drawn again.
  const darkNow = () => {
    const probe = el('span');
    $('games-game').append(probe);
    const colourOf = value => { probe.style.color = value; return (getComputedStyle(probe).color.match(/[\d.]+/g) ?? [0, 0, 0]).slice(0, 3).map(Number); };
    const dark = lightOf(colourOf('var(--rux-text-primary)')) > lightOf(colourOf('var(--rux-layer-01)'));
    probe.remove();
    return dark;
  };
  function drawLogos(changed = false) {
    const g = game;
    if (!g) return;
    const dark = darkNow();
    const place = $('games-chosen-logo');
    const title = $('games-chosen-title');
    if (changed) {
      title.classList.remove('frame-translucent--over');
      for (const old of place.querySelectorAll('img')) {
        if (calm()) old.style.opacity = '0';
        else old.animate({ opacity: 0 }, { duration: 110, easing: 'cubic-bezier(0.2, 0, 1, 0.9)', fill: 'forwards' });
      }
    }
    showWhenLoaded(g, place, none => Object.assign(R.logo(g, none, dark), { alt: '' }), () => { settle(place); title.classList.add('frame-translucent--over'); });
  }
  new MutationObserver(() => drawLogos()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  // A picture or clip for the game's picture, marked to be drawn with
  // square pixels, as a console's own screen is: always on a console whose
  // games are drawn in pixels, where a picture is often its screen made
  // larger, and on any other where it is made larger to fill its place.
  // Fan art, and a larger picture of another console's, is an illustration,
  // which square pixels would roughen as it is made smaller.
  const sizeOf = media => media.localName === 'video' ? [media.videoWidth, media.videoHeight] : [media.naturalWidth, media.naturalHeight];
  // How much larger a picture or clip is drawn in its place: a picture
  // fills it and a clip stands whole in it, as app.css sets each.
  function scaleOf(media) {
    const place = media.getBoundingClientRect();
    const [nw, nh] = sizeOf(media);
    if (!nw || !nh || !place.width) return 0;
    const fit = getComputedStyle(media).objectFit === 'cover' ? Math.max : Math.min;
    return fit(place.width / nw, place.height / nh);
  }
  const PIXEL_ART = new Set(['nes', 'snes', 'n64', 'gb', 'gbc', 'gba', 'nds']);
  function pixelsWhenSmall(media, system) {
    const check = () => {
      if (PIXEL_ART.has(system) && !media.hasAttribute('data-drawn')) { media.classList.add('games-chosen__pixels'); return; }
      media.classList.toggle('games-chosen__pixels', scaleOf(media) > 1);
    };
    media.addEventListener(media.localName === 'video' ? 'loadedmetadata' : 'load', check);
    return media;
  }
  // Each game's facts and description by its key, as the scan looked them up,
  // read once after the page shows; until they are, the Library is marked
  // as reading, and About keeps its loading shapes.
  let info = new Map();
  let infoRead = false;
  // The game the page opened on, whose About skeleton.js shapes the next load's by.
  let opened = null;
  function renderChosen() {
    if (!helper || !game) return;
    const art = $('games-chosen-art');
    // Its pictures and clip are fetched only while the Library is in front;
    // what is read of it, its saves and controllers, a view draws from too.
    if (face === desk && artFor !== game) {
      artFor = game;
      waitClip();
      const g = game;
      showWhenLoaded(g, art, none => pixelsWhenSmall(R.backdrop(g, none), g.system), () => settle(art));
      drawLogos(true);
      renderManual(g);
      $('games-chosen-name').textContent = $('games-chosen-name').title = nameOf(g);
    }
    writeFacts();
    // Favorite, the owner's mark beside the game's name, its star filled
    // while the game is one.
    const fav = $('games-chosen-fav');
    const loved = Boolean(game.notes?.favourite);
    fav.hidden = !owner;
    fav.setAttribute('aria-pressed', String(loved));
    fav.querySelector('use').setAttribute('href', loved ? '#m-star-fill' : '#m-star');
    renderSave();
    renderPatches();
    renderPad();
    renderGo();
    if (face !== desk) face.chosen?.();
  }
  // THE VERSION, as About this game says it. On a console that downloads updates, the
  // update the server has and whether a newer one is out, the warning
  // colour's icon beside it where one is; each number by the name
  // versions.json gives it, else as the file says it. On a disc or cartridge
  // console, the printing its name says, such as v1.40 or Rev 1, never a
  // warning, since a later printing can cut what an earlier one has.
  const UPDATES = new Set(['wiiu', 'switch']);
  const { versionName } = R;
  function versionOf(g) {
    if (UPDATES.has(g.system)) {
      const have = Math.max(0, ...(g.extras ?? []).filter(x => x.kind === 'update').map(x => x.version));
      const newest = g.match?.newest ?? null;
      const text = `Version ${versionName(g, have)}`;
      if (newest == null) return { text };
      return newest > have ? { text: `${text} · update available`, warn: true } : { text: `${text} · up to date` };
    }
    const printing = g.title.match(/\((Rev \w+|v\d[\d.]*)\)/)?.[1];
    return printing ? { text: printing } : null;
  }

  // THE CLIP: after four seconds on a game, its gameplay clip, muted and
  // looping, fades in over its fan art, fetched only then; another game, or
  // the window or the game's pane hidden, stops it. Under reduced motion it never plays.
  const CLIP_WAIT = 4000;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let clipTimer = 0;
  let clipFor = null;
  function stopClip() {
    clearTimeout(clipTimer);
    clipFor = null;
    const art = $('games-chosen-art');
    art.classList.remove('games-chosen__art--clip');
    const video = art.querySelector('video');
    if (!video) return;
    video.pause();
    URL.revokeObjectURL(video.src);
    video.remove();
  }
  function waitClip() {
    stopClip();
    if (still.matches || document.hidden || !helper || !game || !paneShown()) return;
    const g = game;
    clipFor = g;
    clipTimer = setTimeout(async () => {
      const url = await R.clip(g).catch(error => { console.error(error); return null; });
      if (!url) return;
      if (clipFor !== g) { URL.revokeObjectURL(url); return; }
      const video = el('video');
      Object.assign(video, { muted: true, loop: true, playsInline: true, src: url });
      video.setAttribute('aria-hidden', 'true');
      pixelsWhenSmall(video, g.system);
      video.addEventListener('playing', () => $('games-chosen-art').classList.add('games-chosen__art--clip'), { once: true });
      $('games-chosen-art').append(video);
      video.play().catch(() => { /* a clip Chrome will not play leaves the fan art */ });
    }, CLIP_WAIT);
  }
  document.addEventListener('visibilitychange', waitClip);
  still.addEventListener('change', waitClip);

  // THE GAME'S PANE always shows where the three panes stand side by side,
  // from 65.25rem. In a narrower window it is hidden until a game is
  // chosen, and then stands over the wall's right side until its ✕ closes
  // it. A question in the strip shows the pane until it is answered, since
  // its answers are there.
  const roomy = window.matchMedia('(min-width: 65.25rem)');
  let paneOver = false;
  let asking = false;
  // THE PANE'S VIEW, as Spotify's Queue takes its pane: Saves stands in
  // the game's place, shown by its button beside Play and closed
  // by its ✕. A view open shows the pane wherever it was hidden, and the
  // pane hidden again closes it.
  let view = null;
  // A view opened by a press takes the focus to its ✕, and gives it back to
  // what opened it as it closes, where the focus was in it.
  let viewFrom = null;
  function showView(id) {
    const at = document.activeElement;
    const within = view && $(view).contains(at);
    if (id && !view) viewFrom = at;
    view = id;
    $('games-game').classList.toggle('games-game--view', Boolean(view));
    for (const v of ['games-saves', 'games-pads']) $(v).hidden = v !== view;
    if (view === 'games-pads') fillPads();
    for (const b of document.querySelectorAll('[data-view]')) {
      const on = b.dataset.view === view;
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('rux--btn--selected', on);
    }
    showPane();
    if (id) $(id).querySelector('.games-view__close').focus();
    else if (within && shown(viewFrom)) viewFrom.focus();
  }
  // Escape closes a view, from in it, or from the page where what had the
  // focus is gone.
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && view && !e.defaultPrevented && (e.target === document.body || $(view).contains(e.target))) showView(null);
  });
  for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => showView(view === b.dataset.view ? null : b.dataset.view));
  for (const b of document.querySelectorAll('.games-view__close')) b.addEventListener('click', () => showView(null));
  const paneShown = () => asking || Boolean(view) || roomy.matches || paneOver;
  function showPane() {
    const shown = paneShown();
    $('games-library').classList.toggle('games-library--no-game', !shown);
    waitClip();
    writeFacts();
  }
  function openPane() {
    if (roomy.matches || paneOver) return;
    paneOver = true;
    showPane();
  }
  $('games-game-close').addEventListener('click', () => {
    paneOver = false;
    showView(null);
    land(AREAS[1].own());
  });
  roomy.addEventListener('change', () => { paneOver = false; showPane(); });
  showPane();

  // The one next move, its words and what it does, or null where it waits.
  function nextOf(g) {
    // With no helper answering there is no move.
    if (!helper) return [''];
    const s = stands(g);
    const state = stateOf(g.system);
    if (starting === keyOf(g)) return ['Starting…'];
    if (s.state === 'arriving') return [comingOf(s)];
    if (waiting.has(keyOf(g))) return [`Setting up ${emulatorOf(g.system)}…`];
    if (s.state === 'held') return state === 'on' ? ['Play', () => play(g)]
      : state === 'away' ? ['Set up', () => getConsole(g.system)] : [BUSY[state](g.system)];
    if (!keeps) return ['Update the helper', () => { location.href = 'status.html'; }];
    if (state === 'keeping') return [BUSY[state](g.system)];
    return [s.state === 'failed' ? 'Try again' : s.done ? 'Resume download' : `Download ${R.size(g.size)}`, () => getGame(g)];
  }
  function renderGo() {
    const [words, run] = nextOf(game);
    const b = $('games-chosen-go');
    b.textContent = b.title = words;
    b.disabled = !run || moving;
    renderStart();
  }
  // PLAY'S CHECKLIST, Carbon's small modal while Play starts a game: a row
  // for each of this-mac.js's steps in Carbon's inline loading, a dashed
  // circle for one to come, the spinner for the one under way and the green
  // tick for one done, or the caution where Play asks and the error where it
  // stopped, with why in Carbon's inline notification and the answers in the
  // footer. Once the game runs every row is ticked for a moment and the
  // modal closes itself. Closed while Play goes on, Play's inline loading
  // stands in the game's pane in the button's place and says the step under way.
  // `launch` is the game starting: its key, name and emulator, the step at,
  // how that step stands ('going', 'ask', 'failed' or 'done'), the words
  // that stopped it, a notice's kind and the answers.
  const STEPS = () => R.thisMac.STEPS;
  const STEP_ICON = { done: ['#i-checkmark--filled', 'rux--inline-loading__checkmark-container'], failed: ['#i-error--filled', 'rux--inline-loading--error'],
    ask: ['#i-warning--alt-inverted--filled', 'rux--icon-indicator--caution-major'], wait: ['#i-circle-dash', ''] };
  // A notice's class and icon by its kind.
  const NOTE = { error: ['rux--inline-notification--error', '#m-error-fill'], warning: ['rux--inline-notification--warning', '#m-warning'],
    info: ['rux--inline-notification--info', '#i-information--filled'] };
  const SPINNER = '<div class="rux--loading rux--loading--small"><svg class="rux--loading__svg" viewBox="0 0 100 100"><circle class="rux--loading__background" cx="50%" cy="50%" r="42"></circle><circle class="rux--loading__stroke" cx="50%" cy="50%" r="42"></circle></svg></div>';
  // How a step stands against the step Play is at.
  const standing = (i, at) => (i < at.at ? 'done' : i > at.at ? 'wait' : at.state);
  // A step's words as it stands; one to come is said as it will be done.
  function stepWords(step, how, at) {
    if (step.id === 'saves' && at.anyway && how !== 'wait') return "Using this Mac's saves";
    return how === 'done' ? step.done(at.emulator) : how === 'going' ? `${step.going(at.emulator)}…` : step.going(at.emulator);
  }
  function renderStart() {
    // The pane, while the modal is closed or behind it.
    const at = launch && launch.key === keyOf(game) ? launch : null;
    $('games-chosen-go').hidden = Boolean(at);
    $('games-chosen-starting').hidden = !at;
    if (at) {
      const step = STEPS()[at.at];
      const words = at.state === 'done' ? 'Playing' : at.state === 'failed' ? 'Did not start' : at.state === 'ask' ? 'Waiting for you' : stepWords(step, 'going', at);
      const spin = $('games-chosen-spin');
      if (spin.dataset.shows !== at.state) {
        spin.dataset.shows = at.state;
        spinner ??= spin.firstElementChild;
        if (at.state === 'going') { if (spinner) spin.replaceChildren(spinner); } else spin.replaceChildren(stepIcon(at.state));
      }
      $('games-chosen-step').textContent = words;
      $('games-chosen-step').title = words;
    }
    // The modal.
    if (!launch) return;
    $('games-start-label').textContent = launch.state === 'done' ? 'Playing' : launch.state === 'failed' ? 'Did not start' : 'Starting';
    $('games-start-h').textContent = launch.name;
    const list = $('games-start-steps');
    if (list.children.length !== STEPS().length) list.replaceChildren(...STEPS().map(() => el('li', 'rux--inline-loading games-start__step')));
    STEPS().forEach((step, i) => {
      const li = list.children[i];
      const how = standing(i, launch);
      li.className = `rux--inline-loading games-start__step games-start__step--${how}`;
      if (li.dataset.how !== how) {
        const was = li.dataset.how;
        li.dataset.how = how;
        const box = el('div', 'rux--inline-loading__animation');
        if (how === 'going') box.innerHTML = SPINNER; else box.append(stepIcon(how));
        li.replaceChildren(box, el('div', 'rux--inline-loading__text'));
        // A tick arrives as a small expansion, Carbon's productive entrance
        // over moderate-01, 150ms; nothing moves where motion is reduced.
        if (how === 'done' && was && !calm()) box.firstChild.animate([{ transform: 'scale(0.4)', opacity: 0 }, { transform: 'none', opacity: 1 }],
          { duration: 150, easing: 'cubic-bezier(0, 0, 0.38, 0.9)' });
      }
      li.lastChild.textContent = stepWords(step, how, launch);
    });
    const note = $('games-start-note');
    if (!launch.note) note.replaceChildren();
    else {
      const kind = launch.kind;
      const [cls, href] = NOTE[kind];
      const box = el('div', `rux--inline-notification rux--inline-notification--low-contrast rux--inline-notification--hide-close-button ${cls}`);
      box.setAttribute('role', kind === 'error' ? 'alert' : 'status');
      const icon = iconOf(href);
      icon.setAttribute('class', 'rux--inline-notification__icon');
      icon.setAttribute('width', '20');
      icon.setAttribute('height', '20');
      const words = el('div', 'rux--inline-notification__text-wrapper');
      words.append(el('div', 'rux--inline-notification__subtitle', launch.note));
      const details = el('div', 'rux--inline-notification__details');
      details.append(icon, words);
      box.append(details);
      note.replaceChildren(box);
    }
    const answers = $('games-start-answers');
    answers.hidden = !launch.answers.length;
    answers.replaceChildren(...launch.answers.map(([label, run], i, all) => {
      const b = el('button', `rux--btn ${i === all.length - 1 ? 'rux--btn--primary' : 'rux--btn--secondary'}`, label);
      b.type = 'button';
      b.addEventListener('click', () => { if (run) run(); else endLaunch(); });
      return b;
    }));
  }
  // The Library's face of Play: its window opened as Play begins and closed
  // once Play's state is let go, the checklist, and the pane's button or loading.
  function drawLaunch(began) {
    const modal = $('games-start-modal');
    if (!launch && modal.classList.contains('is-visible')) window.Rux.modal.close('games-start-modal');
    if (began) $('games-start-steps').replaceChildren();
    renderGo();
    if (began && !modal.classList.contains('is-visible')) window.Rux.modal.open('games-start-modal');
  }
  function stepIcon(how) {
    const [href, cls] = STEP_ICON[how];
    const svg = iconOf(href);
    if (cls) svg.setAttribute('class', cls);
    return svg;
  }
  // Play begins: the checklist from its first step.
  function startLaunch(g, how) {
    clearTimeout(launchEnds);
    launch = { key: keyOf(g), name: nameOf(g), emulator: emulatorOf(g.system) ?? 'the emulator', at: 0, state: 'going',
      note: '', kind: '', answers: [], anyway: Boolean(how.anyway) };
    toFace('launch', true);
  }
  // The step Play is at, by its id, under way.
  function startStep(id) {
    const at = STEPS().findIndex(x => x.id === id);
    if (!launch || at < 0) return;
    Object.assign(launch, { at, state: 'going', note: '', kind: '', answers: [] });
    toFace('launch');
  }
  // Play waits on rux: the step under way asks, with the answers.
  function startAsk(note, answers) {
    if (!launch) return;
    Object.assign(launch, { state: 'ask', note, kind: 'warning', answers });
    toFace('launch');
  }
  // Play stopped at its step, saying why, with the answers or Close.
  function startFail(note, answers = []) {
    if (!launch) return;
    Object.assign(launch, { state: 'failed', note, kind: 'error', answers: answers.length ? answers : [['Close']] });
    toFace('launch');
  }
  // The game runs: every step ticked, and Play's state let go after `ms`.
  function startDone(note = '', ms = 1500) {
    if (!launch) return;
    Object.assign(launch, { at: STEPS().length - 1, state: 'done', note, kind: 'info', answers: [] });
    toFace('launch');
    launchEnds = setTimeout(endLaunch, ms);
  }
  // Play's state let go: a moment after the game runs, or by rux once Play
  // has asked or stopped, which ends a wait on him too.
  function endLaunch() {
    clearTimeout(launchEnds);
    if (!launch) return;
    launch.closed = true;
    launch = null;
    toFace('launch');
  }
  // Closing the window while Play goes on leaves the pane's loading; closing
  // it once Play has asked, stopped or begun the game lets Play's state go.
  $('games-start-modal').addEventListener('rux:modal-closed', () => { if (launch && launch.state !== 'going') endLaunch(); });
  $('games-chosen-go').addEventListener('click', () => { const [, run] = nextOf(game); run?.(); });
  // RUX'S MARKS on a game, saved as each changes, the rest of its notes left
  // as they are. Played is the date Play keeps, so it is not asked.
  async function keepNotes(g, change) {
    const n = g.notes ?? {};
    const row = { system: g.system, title: g.title, note: n.note ?? null, played: Boolean(n.played), finished: Boolean(n.finished),
      favourite: Boolean(n.favourite), plays: Boolean(n.plays), controller: n.controller ?? null, ...change };
    try {
      await R.data.saveNotes(row);
    } catch (error) {
      console.error(error);
      sayNo('That did not save. Try again.');
      return false;
    }
    g.notes = { ...n, ...row };
    g.status = R.statusOf(g);
    return true;
  }
  // A favourite leads its console's wall and is counted by Show, so the
  // wall is drawn again.
  async function mark(g, key) {
    if (!await keepNotes(g, { [key]: !g.notes?.[key] })) return;
    if (key === 'favourite') renderGames();
    if (g === game) renderChosen();
  }

  // A GAME'S OPTIONS, one list for its menu and for a view's panel, in
  // groups: its patches, each on or off, its note beside it; Favorite and
  // Finished, the owner's, and About this copy, which opens the panel on
  // what the scan read of the game, with Manual where it is asked for, off
  // where the scan kept none; the account's playlists, each on while the
  // game is in it, and in a playlist of the account's own whether the game
  // is its picture; what is for every game, Controllers, which opens the
  // Controllers view, Sound, on while the page's own sounds are, and Full
  // screen, the owner's, on while games open full screen; and, where any
  // of the game is here, Remove from this Mac, with the words a view asks
  // first. `opens` marks one that opens something of its own.
  async function optionsOf(g, { from = null, manual = false } = {}) {
    const r = await patchesOf(g);
    const has = manual && await R.keeps(g, 'manual').catch(() => false);
    const n = g.notes ?? {};
    const s = stands(g);
    const list = ownOf(playlist);
    return [
      ...(owner ? r?.patches ?? [] : []).map(p => ({ group: 'patches', id: `patch-${p.name}`, words: p.words, note: p.note, on: Boolean(r.chosen[p.name]), run: () => setPatch(g, r, p.name, !r.chosen[p.name]) })),
      ...(owner ? [{ group: 'marks', id: 'favourite', words: 'Favorite', on: Boolean(n.favourite), run: () => mark(g, 'favourite') },
        { group: 'marks', id: 'finished', words: 'Finished', on: Boolean(n.finished), run: () => mark(g, 'finished') }] : []),
      { group: 'marks', id: 'about', words: 'About this copy', opens: true, run: () => openGame(g, from, { about: true }) },
      ...(manual ? [{ group: 'marks', id: 'manual', words: 'Manual', note: has ? null : 'No manual for this game', off: !has, opens: true, run: () => openManual(g) }] : []),
      ...own.map(p => ({ group: 'lists', id: `list-${p.id}`, words: `In ${p.name}`, on: p.games.some(row => row.system === g.system && row.title === g.title), run: () => inList(p, g) })),
      ...(list && listOf(playlist).includes(g) ? [{ group: 'lists', id: 'picture', words: `Picture of ${list.name}`, on: pictureOf(list) === g, run: () => pictureList(list, g) }] : []),
      ...(padNow ? [{ group: 'every', id: 'pads', words: 'Controllers', opens: true, run: () => showView('games-pads') }] : []),
      { group: 'every', id: 'sound', words: 'Sound', on: loud, run: () => setLoud(!loud) },
      ...(owner ? [{ group: 'every', id: 'full', words: 'Full screen', on: full, run: () => setFull(!full) }] : []),
      ...(keeps && s.state !== 'arriving' && (s.state === 'held' || s.done)
        ? [{ group: 'remove', id: 'remove', words: 'Remove from this Mac', off: moving, danger: true, ask: 'It can be downloaded again, and its saves are kept.', yes: 'Remove', run: () => removeGame(g) }] : []),
    ];
  }
  // A GAME'S MENU, from Game settings in the chosen game's card or a
  // right-click on its cover, which chooses it: the game's options, a line
  // between its groups, what is for every game from Game settings alone.
  async function openGameMenu(g, trigger, { settings = false } = {}) {
    const menu = $('games-game-menu');
    if (window.Rux.menu.isOpen(menu)) { window.Rux.menu.close(menu); return; }
    const rows = (await optionsOf(g, { from: trigger })).filter(o => settings || o.group !== 'every');
    const divider = () => Object.assign(el('li', 'rux--menu-item-divider'), { role: 'separator' });
    menu.setAttribute('aria-label', nameOf(g));
    menu.replaceChildren(...rows.flatMap((o, at) => {
      const item = menuItem(menu, o.words, o.run, { off: o.off, danger: o.danger, checked: o.on ?? null });
      if (o.note) item.title = o.note;
      return at && rows[at - 1].group !== o.group ? [divider(), item] : [item];
    }));
    window.Rux.menu.open(menu, trigger);
  }
  $('games-chosen-settings').addEventListener('click', e => { if (game) openGameMenu(game, e.currentTarget, { settings: true }); });
  $('games-chosen-fav').addEventListener('click', () => { if (game) mark(game, 'favourite'); });
  // MANUAL, beside Play: the chosen game's manual in a window over
  // the Library, headed by the game's name, a page at a time, in Chrome's own
  // PDF viewer without its toolbar, which a button beside the close opens in
  // a tab of its own with it. The window is as tall as it has room for and
  // as wide as a page that tall, about 7 wide by 10 tall under its 3rem
  // head, with room for the scroll bar; never under 22rem, where a game's
  // name would be cut. It keeps its game when another is chosen, and
  // Manual puts that one in it. Its address is let go when it closes or
  // takes another. The keys are the viewer's once a page of it is pressed,
  // so Escape closes the window only from its head. Manual is greyed where
  // the scan kept none, and while that is being asked.
  const manualWindow = $('games-manual-window');
  const showManual = floating(manualWindow, {
    head: $('games-manual-head'), label: 'the manual', close: () => closeManual(),
    size: (room, rem) => ({ w: Math.max(22 * rem, (room - 3 * rem) * 0.7 + 1.5 * rem), h: room }),
  });
  async function renderManual(g) {
    const b = $('games-manual');
    b.disabled = true;
    b.title = 'Manual';
    const has = await R.keeps(g, 'manual').catch(() => false);
    if (g !== game) return;
    b.disabled = !has;
    b.title = has ? 'Manual' : 'No manual for this game';
  }
  async function openManual(g) {
    say('Opening the manual…', { ms: LONG });
    const url = await R.manual(g).catch(error => { console.error(error); return null; });
    if (!url) { sayNo('The manual could not be opened. Try again.'); return; }
    say('');
    dropManual();
    $('games-manual-h').textContent = $('games-manual-h').title = nameOf(g);
    $('games-manual-pdf').src = `${url}#toolbar=0&view=Fit`;
    showManual();
    $('games-manual-close').focus();
  }
  function dropManual() {
    const frame = $('games-manual-pdf');
    if (frame.src.startsWith('blob:')) URL.revokeObjectURL(frame.src.split('#')[0]);
    frame.removeAttribute('src');
  }
  function closeManual() {
    const within = manualWindow.contains(document.activeElement);
    manualWindow.hidden = true;
    dropManual();
    if (within && shown($('games-manual'))) $('games-manual').focus();
  }
  $('games-manual').addEventListener('click', () => { if (game) openManual(game); });
  $('games-manual-tab').addEventListener('click', () => {
    const url = $('games-manual-pdf').src.split('#')[0];
    if (url) window.open(url, '_blank', 'noopener');
  });
  $('games-manual-close').addEventListener('click', closeManual);
  async function removeGame(g) {
    try { await R.helper.remove(g); } catch (error) { sayNo(error.message); return; }
    say(`${nameOf(g)} is off this Mac. Its saves are kept.`);
    await look();
    render();
  }

  // SAVE, Design's inline dropdown, as the console picker is: the field the
  // save to play, its console's kind of save in pixels beside its name and
  // when it was saved; its list every save of the game, the one in use
  // ticked, then Start a new save. A save is called by rux's name for it,
  // else Save and the first number none of the game's other saves has; it
  // is renamed from the game's menu. The chosen console's cards are read
  // from carry.js and kept half a minute, so going from game to game asks
  // once.
  let cards = { system: null, at: 0, read: null, error: false };
  let reading = 0;
  const states = n => (n ? `${n} save ${n === 1 ? 'state' : 'states'}` : '');
  // When a save was last played, to the minute, so two saves of one day
  // are told apart; the year only where it is not this one. The date and
  // the time each hold together, so a narrow row breaks the line only after
  // the date's comma.
  const whole = text => text.replace(/\s/g, '\u00a0');
  const minute = iso => {
    const d = new Date(iso);
    const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
    return `${whole(date)}, ${whole(d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }))}`;
  };
  const savedOf = c => [c.saved ? `Played\u00a0${minute(c.saved)}` : null, states(c.states)].filter(Boolean).join(' · ');
  // The same as a save's row says it, short enough for one line of the pane;
  // the whole is under the pointer.
  const savedLine = c => [c.saved ? minute(c.saved) : null, c.states ? `${c.states} ${c.states === 1 ? 'state' : 'states'}` : null].filter(Boolean).join(' · ');
  const wordOf = system => emulators?.systems?.[system]?.saveWord ?? 'Save';
  const saveName = (c, all) => {
    if (c.name) return c.name;
    for (let n = 1; ; n += 1) if (!all.some(o => o !== c && o.name === `Save ${n}`)) return `Save ${n}`;
  };
  // A console's kind of save drawn in pixels, as Paint writes it from the
  // word the console calls its save: brand/saves/cartridge-save.png.
  const cardSrc = system => {
    const word = emulators?.systems?.[system]?.saveWord;
    return word ? `brand/saves/${word.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png` : null;
  };
  const cardPic = system => {
    const src = cardSrc(system);
    if (!src) return null;
    const img = el('img', 'games-save-pic');
    Object.assign(img, { src, alt: '', decoding: 'async' });
    return img;
  };
  const mineOf = g => (cards.system === g.system ? cards.read?.games.get(g.title) : null) ?? { in: null, out: [], bin: [] };
  const allOf = mine => [mine.in, ...mine.out].filter(Boolean);
  // Where a console's cards cannot move, its files may not say which game
  // each is, so one not found is never called new: it is what the scan knows
  // of the game's save, or kept in its emulator.
  const unsaid = g => {
    const last = saves.filter(s => s.system === g.system && s.game === g.title).map(s => s.saved_at ?? '').sort().at(-1);
    return last ? `Saved ${R.date(last)}` : `Save kept in ${emulatorOf(g.system)}`;
  };
  // UNDER PLAY: what stands in the way of its move, that Download sets its
  // console up too or why a download failed.
  // What stands between a game and its next move: its console to set up, or why its download stopped.
  const inWayOf = g => (stateOf(g.system) === 'away' && !isHere(g) ? `Download sets up the ${R.systemName(g.system)} too`
    : stands(g).state === 'failed' ? stands(g).error : '');
  function writeFacts() {
    if (!game) return;
    const inWay = inWayOf(game);
    const { facts, description } = info.get(keyOf(game)) ?? {};
    $('games-go-note').textContent = inWay;
    $('games-go-note').hidden = !inWay;
    // ABOUT, in the game's pane: when it was last played and for how long
    // in all, how many saves it has, its version, genre, year and players, a
    // line each and only those there is something to say of, so a game never
    // played and with no save says neither; under them the start of its
    // description, where it has one; the rest is behind More, in the side
    // panel.
    const day = d => new Date(d).toDateString();
    const kept = Math.max(allOf(mineOf(game)).length, saves.filter(s => s.system === game.system && s.game === game.title).length);
    const lines = [
      ['Last played', !playedAt(game) ? null : day(playedAt(game)) === day(Date.now()) ? 'Today' : R.date(playedAt(game))],
      ['Time played', forOf(game)],
      ['Saves', kept ? String(kept) : null],
      ['Version', versionOf(game)?.text.replace(/^Version /, '')],
      ['Genre', facts?.genre],
      ['Year', facts?.year],
      ['Players', facts?.players],
    ].filter(([, value]) => value != null && value !== '');
    $('games-about-list').replaceChildren(...lines.map(([label, value]) => {
      const row = el('div', 'games-about__row');
      row.append(el('dt', '', label), el('dd', '', String(value)));
      return row;
    }));
    $('games-about-words').textContent = description ?? '';
    $('games-about-words').hidden = !description;
    if (infoRead && game === opened) try { localStorage.setItem(ABOUT, JSON.stringify([lines.length, Boolean(description)])); } catch { /* the next load shows About's usual shape */ }
  }
  $('games-about-more').addEventListener('click', e => { if (game) openGame(game, e.currentTarget, { about: true }); });
  // A save's row in Saves, as a controller's is in Controllers: its kind of
  // save in pixels, or `icon` where the row is no save, in the row's 32px
  // square, beside its name over rux's own note on it, where it has one,
  // over what the row says of it, `full` that under the pointer.
  function saveLine(name, note, { icon = null, own = null, trainer = null, full = note } = {}) {
    const mark = el('span', 'games-slot__mark');
    const drawn = icon ? null : cardPic(game.system);
    const plain = iconOf(icon ?? '#m-save');
    plain.setAttribute('class', 'games-slot__icon');
    mark.append(drawn ?? plain);
    const words = el('span', 'games-row__main games-save__words');
    words.append(el('span', 'games-slot__player', name));
    // A long note is cut to the row, and whole under the pointer.
    if (own) words.append(Object.assign(el('span', 'games-save__note', own), { title: own }));
    if (trainer) words.append(Object.assign(el('span', 'games-save__note', trainer), { title: trainer }));
    if (note) words.append(Object.assign(el('span', 'games-save__note', note), { title: full }));
    return [mark, words];
  }
  // What Saves says of a game's save, its name and a note, and `off` where
  // it does not open: where there is no save to choose, while one is
  // moving, and where there is nothing to say of one, as for a console not
  // set up.
  function saveNow(g) {
    const said = (name, note = '', off = false) => ({ name, note, off });
    if (stateOf(g.system) === 'away' || stateOf(g.system) === 'setting') return said('', '', true);
    if (cards.system !== g.system) return said('Reading saves…', '', true);
    if (cards.error) return said('Saves could not be read', '', true);
    if (!cards.read) return said('Saves on this Mac', 'Not kept in Supabase', true);
    const mine = mineOf(g);
    if (!mine.in && !cards.read.moves) return said(unsaid(g), '', true);
    // The list opens only where there is something to choose.
    const none = !((cards.read.moves && mine.in) || mine.out.length);
    if (!mine.in) return said('New save', mine.out.length ? `${mine.out.length} put away` : 'Starts when you play', moving || none);
    return said(saveName(mine.in, allOf(mine)), savedOf(mine.in), moving || none);
  }
  // Saves stands under every game's logo, beside Manual, greyed where it
  // does not open. The save's name and note are under the pointer and read
  // aloud. Saves closes where there is nothing in it to choose, and stays
  // open while a save it moved is moving.
  function writeSave() {
    const { name, note, off } = saveNow(game);
    const go = $('games-save-go');
    const words = [name, note].filter(Boolean).join(' · ');
    go.disabled = off;
    go.title = words ? `Saves: ${words}` : 'Saves';
    go.setAttribute('aria-label', words ? `Saves, ${words}` : 'Saves');
    if (off && !moving && view === 'games-saves') showView(null);
  }
  // A game's saves, a row each, or null while its console's are not read:
  // the save in use, `on`, then those put away, then Start a new save, or
  // why none can change while the emulator is open, then Add a save from a
  // file, then those in the bin, with the day each goes. A row is its id,
  // name and note, the note whole as `full`, an icon in place of the
  // console's kind of save, `run` where pressing it does something, `off`
  // where it cannot be pressed now, and `card` where it is a save with a
  // menu.
  function saveRows(g) {
    const { read } = cards;
    if (cards.system !== g.system || !read) return null;
    const mine = mineOf(g);
    const all = allOf(mine);
    const can = read.moves && !read.running && !moving;
    // The save in use has a menu where its console's saves move.
    const inUse = mine.in && read.moves ? { ...mine.in, in: true } : null;
    const rows = [mine.in ? { id: 'in', name: saveName(mine.in, all), note: savedLine(mine.in), on: true, card: inUse, full: savedOf(mine.in) }
      : { id: 'in', name: 'New save', note: 'Starts when you play', on: true, icon: '#m-save' }];
    for (const c of mine.out) rows.push({ id: String(c.id), name: saveName(c, all), note: savedLine(c), card: c, full: savedOf(c) });
    if (read.running) rows.push({ id: '', name: `${read.emulator} is open`, note: 'Quit it to change saves', icon: '#m-save' });
    else if (mine.in && read.moves) {
      rows.push({ id: 'new', name: 'Start a new save', note: 'The old one is kept', off: !can, icon: '#i-add',
        run: () => moveCard('Putting the save away…', `${nameOf(g)} starts a new save when you play.`, () => R.carry.takeOut(g, games)) });
    }
    if (read.moves) rows.push({ id: 'file', name: 'Add a save from a file', note: 'From this Mac', off: moving, icon: '#i-add', run: () => addFromFile(g) });
    for (const c of mine.bin) rows.push({ id: String(c.id), name: c.name, note: `In the bin · goes ${R.date(new Date(new Date(c.binned).getTime() + BIN_DAYS * 864e5).toISOString())}`, icon: '#i-trash-can', card: c });
    return rows;
  }
  // Saves' head names the game its saves are of, over `saveRows`. A save's
  // row ends in its menu, which `saveMenu` fills and a press on the row
  // opens too, so a save is changed only by Use this save in it.
  function fillSaves() {
    const g = game;
    const list = $('games-saves-list');
    $('games-saves-of').textContent = $('games-saves-of').title = nameOf(g);
    const row = ({ id, name, note, on = false, off = false, icon = null, run = null, card = null, full = note }) => {
      const li = el('li', 'games-slot');
      li.dataset.save = id;
      const box = el(run || card ? 'button' : 'span', 'games-slot__box');
      if (card) { box.type = 'button'; box.setAttribute('aria-haspopup', 'true'); }
      if (run) {
        box.type = 'button';
        box.disabled = off;
        box.addEventListener('click', run);
      }
      box.append(...saveLine(name, note, { icon, own: card?.note, trainer: card ? trainerOf(g, card) : null, full }));
      if (on) {
        const tick = iconOf('#i-checkmark');
        tick.setAttribute('class', 'games-slot__tick');
        tick.setAttribute('aria-label', 'In use');
        box.append(tick);
      }
      li.append(box);
      if (card) {
        const more = el('button', 'rux--btn rux--btn--ghost rux--btn--icon-only rux--layout--size-lg games-slot__more');
        more.type = 'button';
        more.title = `${name}, options`;
        more.setAttribute('aria-label', more.title);
        more.setAttribute('aria-haspopup', 'true');
        more.setAttribute('aria-expanded', 'false');
        more.setAttribute('aria-controls', 'games-save-menu');
        more.toggleAttribute('data-rux-end', true);
        const dots = iconOf('#i-overflow-menu--vertical');
        dots.setAttribute('class', 'rux--btn__icon');
        more.append(dots);
        for (const b of [box, more]) b.addEventListener('click', () => saveMenu(g, card, more));
        li.append(more);
      }
      return li;
    };
    list.replaceChildren(...(saveRows(g) ?? []).map(row));
  }
  // A POKÉMON SAVE'S TRAINER, as its row says it: the trainer's name, the
  // badges earned and the party, read by the Pokémon page's engine, which
  // starts only once a Pokémon game's saves are shown. Each save file is
  // read once by its fingerprint, and the rows are drawn again when it has
  // been, unless a field is open in them.
  const trainers = new Map();
  async function readTrainer(f) {
    const open = await R.pokemon.open(await R.data.fileBytes(f.sha1), f.path.split('/').pop());
    if (!open) return null;
    try {
      const t = open.trainer(), k = open.card();
      const party = open.party().filter(Boolean).map(p => (p.egg ? 'Egg' : p.nickname && p.nickname.toLowerCase() !== p.name.toLowerCase() ? p.nickname : p.name));
      const badges = k.badges == null ? null : `${k.badges} ${k.badges === 1 ? 'badge' : 'badges'}`;
      return [t.name, badges, party.join(', ')].filter(Boolean).join(' · ');
    } finally { open.close(); }
  }
  function trainerOf(g, c) {
    const f = R.pokemon?.gameName(g.title) && c.files?.find(x => R.pokemon.isSave(x.path));
    if (!f) return null;
    if (!trainers.has(f.sha1)) {
      trainers.set(f.sha1, null);
      readTrainer(f).catch(error => { console.error(error); return null; }).then(words => {
        trainers.set(f.sha1, words);
        if (!words || game !== g) return;
        if (!$('games-saves-list').querySelector('.games-save__rename')) fillSaves();
        if (face !== desk) face.saves?.();
      });
    }
    return trainers.get(f.sha1);
  }
  // A SAVE'S MENU, from the end of its row: Use this save, for one put away,
  // which puts it in for the game to play; Rename; Add a note, or Change
  // the note, a line under its name; Duplicate, which
  // copies it as a new save put away; Earlier copies, which the menu then
  // lists; Download, its files as its emulator keeps them; and Delete, asked first, which puts
  // it in the bin, where the server's nightly scan deletes it after 30
  // days; the one in use is put away first, so its game starts a new save.
  // One in the bin has Bring back alone. A move waits while
  // another runs or the emulator is open, since each reads the save as it
  // stands. `saveActs` is what the menu offers, in its order: each its
  // words and what it runs here, `off` where it waits, `ask` the words it
  // is asked with first, as Delete is, `type` where it is typed, which
  // `saveField` answers, and `list` where it is chosen from a list, which
  // `copiesOf` answers; a view of the Library draws those two itself.
  const BIN_DAYS = 30;
  function saveActs(g, c, trigger = null) {
    const name = c.binned ? c.name : saveName(c, allOf(mineOf(g)));
    const off = moving || cards.read?.running;
    if (c.binned) return [{ words: 'Bring back', off: moving, run: () => moveCard('Bringing the save back…', `${name} is back.`, () => R.carry.bin(g, c.id, false)) }];
    return [
      ...(c.in ? [] : [{ words: 'Use this save', off: off || !cards.read?.moves, run: () => moveCard('Putting the save in…', `${nameOf(g)} will play ${name}.`, () => R.carry.putIn(g, games, c.id)) }]),
      { words: 'Rename', off: moving, run: () => editSave(g, c, 'name'), type: () => saveField(g, c, 'name') },
      { words: c.note ? 'Change the note' : 'Add a note', off: moving, run: () => editSave(g, c, 'note'), type: () => saveField(g, c, 'note') },
      { words: 'Duplicate', off, run: () => moveCard('Copying the save…', `${name} is copied.`, () => R.carry.duplicate(g, games, c.id, name)) },
      { words: 'Earlier copies', off: moving, run: () => copiesMenu(g, c, name, trigger), list: () => copiesOf(g, c, name) },
      { words: 'Download', off: moving, run: () => downloadSave(g, c, name) },
      c.in
        ? { words: 'Delete', off, ask: `${nameOf(g)} starts a new save when you play. This one waits in the bin for ${BIN_DAYS} days, then goes for good.`,
          run: () => moveCard('Deleting the save…', `${name} is in the bin. ${nameOf(g)} starts a new save when you play.`, () => R.carry.binInUse(g, games)) }
        : { words: 'Delete', off: moving, ask: `It waits in the bin for ${BIN_DAYS} days, then goes for good.`,
          run: () => moveCard('Deleting the save…', `${name} is in the bin.`, () => R.carry.bin(g, c.id, true)) },
    ];
  }
  function saveMenu(g, c, trigger) {
    const menu = $('games-save-menu');
    if (window.Rux.menu.isOpen(menu)) { window.Rux.menu.close(menu); return; }
    const name = c.binned ? c.name : saveName(c, allOf(mineOf(g)));
    menu.setAttribute('aria-label', name);
    // What is asked first is the one that cannot be taken back, under a line of its own.
    menu.replaceChildren(...saveActs(g, c, trigger).flatMap(({ words, run, off, ask }) => (ask
      ? [Object.assign(el('li', 'rux--menu-item-divider'), { role: 'separator' }), menuItem(menu, words, () => askDelete(name, ask, run), { off, danger: true })]
      : [menuItem(menu, words, run, { off })])));
    window.Rux.menu.open(menu, trigger);
  }
  // A game's saves as a view of the Library lists them, each save with what
  // its menu offers: its own note and, for a Pokémon game, its trainer,
  // apart from what the row says of it, and the icon that stands for a row
  // that is no save in use or put away.
  const rowsFor = g => (saveRows(g) ?? []).map(r => ({
    id: r.id, name: r.name, note: r.full ?? r.note, own: r.card?.note ?? '', trainer: (r.card && !r.card.binned && trainerOf(g, r.card)) || '', new: r.id === 'new', icon: r.icon ?? null,
    on: Boolean(r.on), off: Boolean(r.off), run: r.run ?? null, acts: r.card ? saveActs(g, r.card) : [],
  }));
  async function renderSave(fresh = false) {
    toFace('saves');
    const g = game;
    if (!helper || !plays(g.system)) return;
    const turn = ++reading;
    if (fresh || cards.system !== g.system || Date.now() - cards.at > 30000) {
      let read = null, error = false;
      try { read = await R.carry?.cardsFor(g.system, games) ?? null; } catch (e) { console.error(e); error = true; }
      if (turn !== reading) return;
      cards = { system: g.system, at: Date.now(), read, error };
      toFace('saves');
    }
  }
  // ADD A SAVE FROM A FILE: save files chosen from this Mac, such as one
  // from a 3DS, put in as a new save put away, where the rules that match a
  // save to its game find this game; carry.js says why one is refused.
  function addFromFile(g) {
    const pick = Object.assign(el('input'), { type: 'file', multiple: true });
    pick.addEventListener('change', async () => {
      const chosen = [...pick.files];
      if (!chosen.length) return;
      const picked = await Promise.all(chosen.map(async f => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
      moveCard('Adding the save…', `${chosen[0].name} is a new save.`, () => R.carry.addFile(g, games, picked));
    });
    pick.click();
  }
  // DOWNLOAD, from a save's menu: its one file as it is, or its files in a
  // zip named for the game and the save, each where its emulator keeps it.
  async function downloadSave(g, c, name) {
    say('Getting the save…', { ms: LONG });
    let files;
    try { files = await R.carry.download(c); } catch (error) { console.error(error); sfx.no(); sayNo(error.message); return; }
    const one = files.length === 1;
    const blob = new Blob([one ? files[0].bytes : zipOf(files)]);
    const link = Object.assign(el('a'), { href: URL.createObjectURL(blob), download: one ? files[0].path.split('/').pop() : `${nameOf(g)} - ${name}.zip`.replace(/\s*[:/\\]\s*/g, ' - ') });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    say(`${name} is in your Downloads.`);
  }
  // A zip of `{ path, saved, bytes }`, each stored as it is, as every Mac
  // opens one, dated when it was saved, in the zip's own count of time.
  const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crcOf = bytes => { let c = 0xffffffff; for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zipOf(files) {
    const parts = [], central = [];
    let at = 0;
    const head = (size, fill) => { const b = new Uint8Array(size); fill(new DataView(b.buffer)); return b; };
    for (const f of files) {
      const name = new TextEncoder().encode(f.path), crc = crcOf(f.bytes), n = f.bytes.length;
      const d = new Date(f.saved ?? Date.now());
      const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
      const day = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
      // Bit 11 says the names are UTF-8.
      const fields = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 6, time, true); v.setUint16(o + 8, day, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, n, true); v.setUint32(o + 18, n, true); v.setUint16(o + 22, name.length, true); };
      parts.push(head(30, v => { v.setUint32(0, 0x04034b50, true); fields(v, 4); }), name, f.bytes);
      central.push(head(46, v => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); fields(v, 6); v.setUint32(42, at, true); }), name);
      at += 30 + name.length + n;
    }
    const size = central.reduce((s, b) => s + b.length, 0);
    const end = head(22, v => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true); });
    return new Blob([...parts, ...central, end]);
  }
  // EARLIER COPIES, from a save's menu: the menu again, each copy Supabase
  // keeps of the save from before, by when it was saved, to the minute.
  // Choosing one brings it back as a new save put away, named for the save
  // and that moment, so nothing is written over.
  // `copiesOf` is the list, each copy its words and what choosing it runs,
  // or null where it could not be read, which is said.
  async function copiesOf(g, c, name) {
    let list;
    try { list = await R.carry.copies(g, c); } catch (error) { console.error(error); sayNo('Its earlier copies could not be read. Try again.'); return null; }
    return list.map(k => ({ words: minute(k.saved), off: moving, run: () => moveCard('Bringing the copy back…',
      `${name} as it was on ${minute(k.saved)} is a new save.`, () => R.carry.fromCopy(g, k.files, name, `from ${minute(k.saved)}`)) }));
  }
  async function copiesMenu(g, c, name, trigger) {
    const menu = $('games-save-menu');
    const list = await copiesOf(g, c, name);
    if (!list || !trigger.isConnected) return;
    menu.setAttribute('aria-label', `Earlier copies of ${name}`);
    menu.replaceChildren(...(list.length ? list.map(k => menuItem(menu, k.words, k.run, { off: k.off }))
      : [menuItem(menu, 'No earlier copies', () => {}, { off: true })]));
    window.Rux.menu.open(menu, trigger);
  }
  // Rename, or a note, from a save's menu. `saveField` is what is typed:
  // its label, what stands in it now, how long it may be, the words in it
  // while it is empty, and `keep`, which keeps what was typed and answers
  // whether anything came of it. A name is never empty and no two saves
  // share one; a note emptied is taken off.
  function saveField(g, c, what) {
    const all = allOf(mineOf(g));
    const named = saveName(c, all);
    const was = what === 'name' ? named : c.note ?? '';
    const keep = text => {
      const typed = text.trim();
      if (what === 'note' && typed !== was) {
        moveCard('Keeping the note…', typed ? 'Note kept.' : 'Note taken off.', () => R.carry.note(g, c.id, typed || null, named));
      } else if (typed && typed !== was) {
        if ([...all, ...mineOf(g).bin].some(o => o.id !== c.id && saveName(o, all) === typed)) { sayNo('Another save has that name.'); return true; }
        moveCard('Naming the save…', `Named ${typed}.`, () => R.carry.rename(g, c.id, typed));
      } else return false;
      return true;
    };
    return { label: what === 'name' ? 'Name of this save' : 'Note on this save', was, max: what === 'name' ? 60 : 200, hint: what === 'note' ? 'A note on this save' : '', keep };
  }
  // Here it is a field in the save's place, Return keeping what was typed
  // and Escape or leaving it putting the save back.
  function editSave(g, c, what) {
    const typing = saveField(g, c, what);
    const field = el('input', 'rux--text-input rux--layout--size-lg games-save__rename');
    field.type = 'text';
    field.maxLength = typing.max;
    field.value = typing.was;
    if (typing.hint) field.placeholder = typing.hint;
    field.setAttribute('aria-label', typing.label);
    const place = $('games-saves-list').querySelector(`[data-save="${c.in ? 'in' : c.id}"]`);
    if (!place) return;
    const shown = [...place.children];
    for (const child of shown) child.hidden = true;
    place.append(field);
    let over = false;
    const end = keep => {
      if (over) return;
      over = true;
      const typed = field.value;
      field.remove();
      for (const child of shown) child.hidden = false;
      if (!(keep && typing.keep(typed))) place.querySelector('.games-slot__more')?.focus({ preventScroll: true });
    };
    field.addEventListener('keydown', e => { if (e.key === 'Enter') end(true); else if (e.key === 'Escape') { e.stopPropagation(); end(false); } });
    field.addEventListener('blur', () => end(false));
    field.focus();
    field.select();
  }
  // PATCHES. The chosen game's widescreen and frame-rate patches, as its
  // emulator on this Mac lists them, read by patches.js when the game is
  // chosen, for the game's menu: each one there ticked while on, and kept
  // for the account when changed.
  let patched = { key: null, read: null };
  let patching = 0;
  async function patchesOf(g) {
    if (!helper || !R.patches || !isHere(g)) return null;
    if (patched.key === keyOf(g)) return patched.read;
    const turn = ++patching;
    const read = await R.patches.read(g).catch(error => { console.error(error); return null; });
    if (turn === patching) patched = { key: keyOf(g), read };
    return read;
  }
  function renderPatches() { patchesOf(game); }
  async function setPatch(g, r, name, on) {
    const next = { ...r.chosen, [name]: on };
    try {
      await R.patches.keep(g, next);
      r.chosen = next;
      say(`${on ? 'On' : 'Off'} at the next Play: ${r.patches.find(p => p.name === name)?.words ?? name}.`);
    } catch (error) { console.error(error); sayNo('That did not save. Try again.'); }
  }
  // A move on a card: said as it goes, Play held until it is done.
  async function moveCard(doing, done, run) {
    moving = true;
    renderChosen();
    say(doing, { ms: LONG });
    try { await run(); sfx.done(); say(done); } catch (error) { console.error(error); sfx.no(); sayNo(error.message); }
    moving = false;
    cards.at = 0;
    renderChosen();
  }

  // THE CONTROLLER TILE: each controller this Mac sees through Chrome's
  // Gamepad API, by the name rux gave it or its maker's name, the player it
  // plays as, and whether the chosen console's emulator has that player set
  // for it, read through pads.js; or none, with how to make one show, because Chrome shows one to
  // a page only once a button on it is pressed. A controller's row opens its
  // map: each physical button and what it does on that console.
  let padInfo = null;
  const padInfoNow = () => (padInfo ??= (R.data?.controllers() ?? Promise.resolve([]))
    .then(rows => new Map(rows.map(r => [r.id, { name: r.name, details: r.details ?? {} }]))).catch(() => new Map())
    .then(info => { R.padButtons?.(new Map([...info].filter(([, r]) => r.details.buttons).map(([id, r]) => [id, r.details.buttons]))); return info; }));
  // The connected controllers as Chrome has them, and as matched to Rux Emu
  // Helper's report, asked again when one connects or goes.
  const padsNow = () => [...(navigator.getGamepads?.() ?? [])].filter(Boolean).map(R.pads.of);
  let padReport = null;
  // Each is known by its row's id, its model's or its own, and keeps its
  // model's as `model`.
  const padsKnown = async () => {
    const pads = padsNow();
    if (!pads.length) return [];
    const [found, info] = await Promise.all([padReport ??= (R.helper?.controllers?.() ?? Promise.resolve(null)).catch(() => null), padInfoNow()]);
    const rows = [...info].map(([id, row]) => ({ id, ...row }));
    return R.pads.identify(pads, found).map(p => ({ ...p, model: p.id, id: p.id && R.pads.rowKey(p, rows) }));
  };
  // The chosen console's emulator, read once for each controller family and
  // kept until the console, a controller or the window's focus changes, and
  // read again for a family it was not read for, as when a controller of
  // another kind connects while it is being read.
  let padReading = null;
  const readPads = (system, pads) => {
    const families = [...new Set(pads.map(p => p.family))].sort();
    if (padReading?.system !== system || padReading.families !== families.join()) {
      padReading = { system, families: families.join(), read: Promise.all(families.map(async family => [family, await R.pads.read(system, R.helper, family)])).then(Object.fromEntries) };
    }
    return padReading.read;
  };
  // The players the connected controllers get, [{ c, row, player }], as
  // Play hands them out: pads.js's `handOut` over them in the helper's
  // order and the order the account keeps.
  const padOrder = (pads, info, most) => R.pads.handOut([...pads].sort((a, b) => a.place - b.place),
    [...info].map(([id, row]) => ({ id, ...row })), most);
  // A controller's place in the order, First to Fourth, kept in its row as
  // `details.player`: one that held the place it takes is given its old one.
  const PLACES = ['First', 'Second', 'Third', 'Fourth'];
  async function swapPlaces(id, before, at) {
    for (const [other, row] of await padInfoNow()) {
      if (other !== id && row.details.player === at) {
        await R.data.setController(other, row.name, { ...row.details, player: before });
        row.details.player = before;
      }
    }
  }
  // THE CONTROLLERS the account keeps, on or off, and any on that it does
  // not keep yet, in the order of their places: each with its name, its
  // place and the player it plays as now in words, `now` the controller
  // where it is on, `open` what opens its Buttons window, and `others` the
  // controllers it could be the same as.
  async function padRows() {
    const [info, pads] = await Promise.all([padInfoNow(), padsKnown()]);
    const system = R.pads.modeOf(game?.system ?? chosen, game);
    const playing = new Map(padOrder(pads, info, SLOTS).map(({ c, player }) => [c.id, { c, player }]));
    const rows = [...info].map(([id, row]) => ({ id, name: row.name, details: row.details }));
    for (const p of pads) if (!info.has(p.id) && !rows.some(r => r.id === p.id)) rows.push({ id: p.id, name: p.name, details: {} });
    rows.sort((a, b) => (a.details.player ?? 9) - (b.details.player ?? 9) || a.name.localeCompare(b.name));
    for (const r of rows) {
      const now = playing.get(r.id) ?? (pads.some(p => p.id === r.id) ? { c: pads.find(p => p.id === r.id) } : null);
      const place = PLACES[(r.details.player ?? 0) - 1];
      const same = rows.find(o => o.id === r.details.sameAs);
      Object.assign(r, { now,
        open: now && helper && system ? async () => {
          const reads = await readPads(system, pads);
          openPadMap(now.c, system, reads[now.c.family], now.c.place);
        } : null,
        said: same ? `Same as ${same.name}` : [place, !now ? 'Off' : now.player ? `On as player ${now.player}` : 'On', now && batteryOf(now.c)].filter(Boolean).join(' · '),
        others: rows.filter(o => o.id !== r.id && !o.details.sameAs && o.id.split('@')[0] !== r.id.split('@')[0]) });
    }
    return rows;
  }
  // A CONTROLLER'S OPTIONS, the owner's, one list for its menu and for a
  // view's panel, in groups: Buttons, where it is on, Set up, where it is
  // on, and Rename; its place in the order, First to Fourth, the one it has
  // on; and Same as another, which joins a controller that gives another
  // model over a cable than over Bluetooth to its other row, or Its own
  // controller where it is joined.
  function padActs(r) {
    const keep = async (name, details, words) => {
      try { await R.data.setController(r.id, name, details); } catch (error) { sayNo(error.message); return; }
      padInfo = null;
      padReading = null;
      say(words);
      renderPad();
    };
    return [
      ...(r.open ? [{ group: 'top', id: 'buttons', words: 'Buttons', run: r.open }] : []),
      ...(r.now ? [{ group: 'top', id: 'setup', words: 'Set up', run: () => learnPad(r, r.now.c) }] : []),
      { group: 'top', id: 'rename', words: 'Rename', run: () => renamePad(r, keep), type: () => padField(r, keep) },
      ...PLACES.map((name, i) => ({ group: 'place', id: `place-${i + 1}`, words: name, on: r.details.player === i + 1, run: async () => {
        try { await swapPlaces(r.id, r.details.player, i + 1); } catch (error) { sayNo(error.message); return; }
        await keep(r.name, { ...r.details, player: i + 1 }, `The ${r.name} is ${name.toLowerCase()} in the order.`);
      } })),
      ...(r.details.sameAs ? [{ group: 'same', id: 'own', words: 'Its own controller', run: () => { const { sameAs, ...rest } = r.details; return keep(r.name, rest, `The ${r.name} is its own controller.`); } }]
        : r.others.map(o => ({ group: 'same', id: `same-${o.id}`, words: `Same as ${o.name}`, run: () => keep(r.name, { ...r.details, sameAs: o.id }, `The ${r.name} plays as the ${o.name}.`) }))),
    ];
  }
  // THE CONTROLLERS VIEW, in the game's pane as Saves is: every controller
  // in the order of their places, each with its name, its place and the
  // player it plays as now. One that is on opens its Buttons window; the
  // owner's menu on each is its options, a line between their groups.
  async function fillPads() {
    const list = $('games-pads-list');
    const rows = await padRows();
    if (view !== 'games-pads') return;
    list.replaceChildren(...rows.map(r => {
      const li = el('li', 'games-slot');
      li.dataset.pad = r.id;
      const box = el(r.open ? 'button' : 'span', 'games-slot__box');
      if (r.open) { box.type = 'button'; box.addEventListener('click', r.open); }
      const mark = el('span', 'games-slot__mark');
      const icon = iconOf('#i-game--console');
      icon.setAttribute('class', 'games-slot__icon');
      mark.append(icon);
      const words = el('span', 'games-row__main games-save__words');
      words.append(el('span', 'games-slot__player', r.name), el('span', 'games-save__note', r.said));
      box.append(mark, words);
      li.append(box);
      if (owner) {
        const more = el('button', 'rux--btn rux--btn--ghost rux--btn--icon-only rux--layout--size-lg games-slot__more');
        more.type = 'button';
        more.title = `${r.name}, options`;
        more.setAttribute('aria-label', more.title);
        more.setAttribute('aria-haspopup', 'true');
        more.setAttribute('aria-expanded', 'false');
        more.setAttribute('aria-controls', 'games-pad-menu');
        more.toggleAttribute('data-rux-end', true);
        const dots = iconOf('#i-overflow-menu--vertical');
        dots.setAttribute('class', 'rux--btn__icon');
        more.append(dots);
        more.addEventListener('click', () => padMenu(r, more));
        li.append(more);
      }
      return li;
    }));
    if (!rows.length) list.replaceChildren(el('li', 'games-slot games-pads__none', 'No controller yet. Turn one on and press a button.'));
  }
  function padMenu(r, trigger) {
    const menu = $('games-pad-menu');
    if (window.Rux.menu.isOpen(menu)) { window.Rux.menu.close(menu); return; }
    menu.setAttribute('aria-label', r.name);
    const acts = padActs(r);
    menu.replaceChildren(...acts.flatMap((a, at) => {
      const item = menuItem(menu, a.words, a.run, { checked: a.on ?? null });
      return at && acts[at - 1].group !== a.group ? [Object.assign(el('li', 'rux--menu-item-divider'), { role: 'separator' }), item] : [item];
    }));
    window.Rux.menu.open(menu, trigger);
  }
  // SET UP asks for each of Chrome's standard buttons in turn, by where it is
  // on the controller, and keeps the button Chrome numbers for each in the
  // controller's row as `details.buttons`, so Games reads a controller Chrome
  // does not lay out as standard and knows one with a button that does not
  // answer. Games' own moves wait while it listens, and a button pressed for
  // one place is not taken for another. A press is taken as the button is
  // let go, since any button held a second says the controller has none
  // there, as It has none does, so a controller alone passes one it lacks.
  // Once every one is asked the moves come back with the focus on Done, so
  // A keeps what was learnt and B drops it.
  const HELD = 1000;
  const ASKS = [['south', 'the bottom face button'], ['east', 'the right face button'], ['west', 'the left face button'], ['north', 'the top face button'],
    ['l', 'the left bumper'], ['r', 'the right bumper'], ['zl', 'the left trigger'], ['zr', 'the right trigger'],
    ['minus', 'Select, the small left button'], ['plus', 'Start, the small right button'], ['l3', 'the left stick, pressed in'], ['r3', 'the right stick, pressed in'],
    ['up', 'up on the d-pad'], ['down', 'down on the d-pad'], ['left', 'left on the d-pad'], ['right', 'right on the d-pad']];
  // Where the controller's model is one another model gives Chrome too, as
  // an 8BitDo Ultimate 2 in Switch mode gives a Pro Controller's, Set up
  // first asks which one is held; one that is not what the model's row says
  // gets a row of its own by its serial, which the rest of Set up fills.
  function whichPad(r, c) {
    const alike = Object.entries(R.pads.MODELS).filter(([, m]) => m.looksLike === c.model);
    const serial = c.found?.serial;
    if (!alike.length || !serial || r.id.includes('@')) return Promise.resolve(r);
    const ask = $('games-learn-ask'), count = $('games-learn-count'), pick = $('games-learn-pick');
    $('games-learn-label').textContent = r.name;
    ask.textContent = 'Which controller is this?';
    count.textContent = 'Controllers of these kinds look the same to Chrome.';
    $('games-learn-skip').hidden = true;
    $('games-learn-done').disabled = true;
    return new Promise(done => {
      const choice = (name, model) => {
        const b = el('button', 'rux--btn rux--btn--tertiary rux--layout--size-lg games-learn__choice', name);
        b.type = 'button';
        b.addEventListener('click', async () => {
          pick.replaceChildren();
          if ((r.details.model ?? null) === model) { done(r); return; }
          const own = { id: `${c.model}@${serial}`, name, details: model ? { model } : {} };
          try { await R.data.setController(own.id, own.name, own.details); } catch (error) { sayNo(error.message); done(null); return; }
          padInfo = null;
          done(own);
        });
        return b;
      };
      pick.replaceChildren(...alike.map(([key, m]) => choice(m.name, key)), choice(c.found.name ?? c.name, null));
      window.Rux.modal.open('games-learn-modal');
      setTimeout(() => land(pick.querySelector('button')), 60);
    });
  }
  async function learnPad(asked, c) {
    $('games-learn-pick').replaceChildren();
    const r = await whichPad(asked, c);
    if (!r) return;
    const learnt = {};
    let step = 0, frame = 0;
    const ask = $('games-learn-ask'), count = $('games-learn-count'), skip = $('games-learn-skip'), done = $('games-learn-done');
    const modal = $('games-learn-modal');
    $('games-learn-label').textContent = r.name;
    const buttons = () => (navigator.getGamepads?.()[c.index]?.buttons ?? []).map(b => b.pressed);
    // The moves come back once every button is let go, so the last press
    // does not also press Done.
    const rest = () => {
      if (buttons().some(Boolean)) { frame = requestAnimationFrame(rest); return; }
      setTimeout(() => { R.pauseMoves(false, 'learn'); if (modal.classList.contains('is-visible')) land(done.disabled ? modal.querySelector('[data-rux-close]') : done); }, 200);
    };
    const show = () => {
      if (step < ASKS.length) {
        ask.textContent = `Press ${ASKS[step][1]}.`;
        count.textContent = `${step + 1} of ${ASKS.length}. No such button? Hold any button for a second.`;
        skip.hidden = false;
        done.disabled = true;
        return;
      }
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(rest);
      const none = ASKS.filter(([at]) => learnt[at] == null).map(([, words]) => words);
      // A controller kept with no button would move nothing here again.
      const any = none.length < ASKS.length;
      ask.textContent = !any ? 'No button answered.' : none.length ? `Learnt. ${none.length === 1 ? 'One did' : 'These did'} not answer: ${list(none)}.` : 'Learnt every button.';
      count.textContent = any ? 'Done keeps them for every controller of this model.' : 'Nothing is kept. Close this and choose Set up to try again.';
      skip.hidden = true;
      done.disabled = !any;
    };
    const next = at => { learnt[ASKS[step][0]] = at; step += 1; show(); };
    // When each button went down, and the ones that say nothing more until
    // let go: those down as Set up began, and one held to pass a place.
    const since = new Map();
    let spent = null;
    const listen = now => {
      const down = buttons();
      spent ??= new Set(down.flatMap((on, i) => (on ? [i] : [])));
      down.forEach((on, i) => {
        if (step >= ASKS.length) return;
        if (!on) {
          if (since.has(i) && !Object.values(learnt).includes(i)) next(i);
          since.delete(i);
          spent.delete(i);
        } else if (!spent.has(i)) {
          if (!since.has(i)) since.set(i, now);
          else if (now - since.get(i) >= HELD) { spent.add(i); since.delete(i); next(null); }
        }
      });
      if (step < ASKS.length) frame = requestAnimationFrame(listen);
    };
    skip.onclick = () => next(null);
    done.onclick = async () => {
      try { await R.data.setController(r.id, r.name, { ...r.details, buttons: learnt }); } catch (error) { sayNo(error.message); return; }
      window.Rux.modal.close('games-learn-modal');
      padInfo = null;
      say(`The ${r.name} is set up.`);
      renderPad();
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      R.pauseMoves(false, 'learn');
      modal.removeEventListener('rux:modal-closed', stop);
    };
    modal.addEventListener('rux:modal-closed', stop);
    R.pauseMoves(true, 'learn');
    show();
    $('games-learn-label').textContent = r.name;
    if (!modal.classList.contains('is-visible')) window.Rux.modal.open('games-learn-modal');
    frame = requestAnimationFrame(listen);
  }
  // Rename: `padField` is what is typed, as `saveField` is for a save, its
  // `keep` answering with the name being kept, or false where nothing
  // changed, and `renamePad` a field for it in the controller's row here,
  // Return keeping what was typed and Escape or leaving it putting the row
  // back.
  const padField = (r, keep) => ({ label: 'Name of this controller', was: r.name, max: 60, hint: '', keep: text => {
    const typed = text.trim();
    return typed && typed !== r.name ? keep(typed, r.details, `Named ${typed}.`) : false;
  } });
  function renamePad(r, keep) {
    const place = $('games-pads-list').querySelector(`[data-pad="${CSS.escape(r.id)}"]`);
    if (!place) return;
    const typing = padField(r, keep);
    const field = el('input', 'rux--text-input rux--layout--size-lg games-save__rename');
    Object.assign(field, { type: 'text', maxLength: typing.max, value: typing.was });
    field.setAttribute('aria-label', typing.label);
    const shown = [...place.children];
    for (const child of shown) child.hidden = true;
    place.append(field);
    let over = false;
    const end = kept => {
      if (over) return;
      over = true;
      const typed = field.value;
      field.remove();
      for (const child of shown) child.hidden = false;
      if (!(kept && typing.keep(typed))) place.querySelector('.games-slot__more')?.focus({ preventScroll: true });
    };
    field.addEventListener('keydown', e => { if (e.key === 'Enter') end(true); else if (e.key === 'Escape') { e.stopPropagation(); end(false); } });
    field.addEventListener('blur', () => end(false));
    field.focus();
    field.select();
  }
  // A wireless controller's battery as the helper reads it, in words.
  const batteryOf = pad => (pad?.found?.battery == null ? '' : `Battery ${pad.found.battery}%${pad.found.charging ? ', charging' : ''}`);
  // A player's status as Carbon's icon indicator, apart from the strip's,
  // which are links to Status.
  function padIndicator(kind, text) {
    const line = el('span', 'rux--icon-indicator');
    const ICONS = { ok: ['#i-checkmark--filled', 'rux--icon-indicator--succeeded'], warn: ['#i-warning--alt--filled', 'rux--icon-indicator--caution-minor'],
      info: ['#i-information--filled', 'rux--icon-indicator--informative'], off: ['#i-circle-dash', 'rux--icon-indicator--not-started'] };
    const icon = iconOf(ICONS[kind][0]);
    icon.setAttribute('class', ICONS[kind][1]);
    line.append(icon, text);
    return line;
  }
  // What the chosen console's emulator has for a controller handed
  // `player`, at its place among the connected controllers, and what to
  // say: [kind, words, the emulator's player]. In an emulator that counts
  // controllers by place, it is that player, since Play puts them in that
  // order; in one that names the controller, the player bound to it,
  // `player` where that one is.
  function padState(read, pad, consoleName, place, player) {
    if (!read) return null;
    if (player > read.most) return ['info', `${consoleName} has ${read.most === 1 ? 'one player' : `${read.most} players`}`, null];
    const one = R.pads.byPlace(read.emulator, [pad.found ?? {}]) ? read.players.find(x => x.player === player) ?? null
      : R.pads.playerOf(read, pad, place, player);
    const problem = read.problem ?? one?.problem;
    if (problem) return ['warn', problem, one];
    if (one && Object.keys(one.map).length) return ['ok', `Player ${player} · Set up for ${consoleName}`, one];
    return ['warn', `Not set up for ${consoleName}`, null];
  }
  // A box's one word: Ready, where the emulator has the controller set up as
  // the box's player, else Needs a fix, and why for the strip at Play. An emulator that counts
  // controllers by place is Ready when that player's buttons are set, since
  // the order is made at Play.
  function padStatus(h, player, read, consoleName) {
    const ready = { kind: 'ok', words: 'Ready', fix: false };
    const needs = why => ({ kind: 'warn', words: 'Needs a fix', why, fix: true });
    const [kind, words, one] = h.state ?? ['warn', `Not set up for ${consoleName}`, null];
    if (read.problem) return needs(read.problem.replace(/\.$/, ''));
    if (R.pads.byPlace(read.emulator, [h.pad.found ?? {}])) {
      return read.players.some(x => x.player === player && Object.keys(x.map).length) ? ready : needs(`not set up as player ${player}`);
    }
    if (kind === 'ok' && one.player === player) return ready;
    if (kind === 'ok') return needs(`${read.emulator} has it as player ${one.player}`);
    return needs(kind === 'info' ? `not set up for ${consoleName}` : words.replace(/\.$/, '').replace(/^Not/, 'not'));
  }
  // Four players, as many as any console here has, and four places in the
  // order the account keeps.
  const SLOTS = 4;
  // A console's controller types, from emulators.json, the first its own.
  const typesOf = system => emulators?.systems?.[system]?.controllers ?? [];
  // A console's name as the boxes and the map say it, or the name of the
  // controller type a game is played with, such as Game Boy Advance.
  const padConsoleName = mode => {
    const base = mode.split('-')[0];
    return mode === base ? R.systemName(mode) : typesOf(base).find(t => t.id === mode)?.name ?? R.systemName(base);
  };
  // The four boxes for a console, or a game's mode of it, each the player
  // a connected controller is handed, a controller past the console's
  // players left out: each null or { pad, state, name, read, status }.
  const padsNew = new Set();
  async function padBoxes(system) {
    const pads = await padsKnown();
    const consoleName = padConsoleName(system);
    const [info, reads] = await Promise.all([padInfoNow(), readPads(system, pads.length ? pads : [{ family: 'xbox' }])]);
    // A controller seen for the first time is kept at once, by its model,
    // with Games' own layouts, and its seat says New until the page reloads.
    for (const pad of pads) {
      if (!owner || !pad.id || info.has(pad.id) || padsNew.has(pad.id)) continue;
      padsNew.add(pad.id);
      try { await R.data.setController(pad.id, pad.name, {}); info.set(pad.id, { name: pad.name, details: {} }); } catch (error) { console.error(error); }
    }
    const most = Object.values(reads)[0]?.most ?? SLOTS;
    const held = Array(SLOTS).fill(null);
    for (const { c: pad, player } of padOrder(pads, info, most)) {
      const read = reads[pad.family];
      const h = { pad, read, name: info.get(pad.id)?.name ?? pad.name, state: padState(read, pad, consoleName, pad.place, player) };
      h.status = padStatus(h, player, read, consoleName);
      held[player - 1] = h;
    }
    return { held, most, consoleName };
  }
  // THE CONTROLLER TYPE, Carbon's inline dropdown in a controller's Buttons
  // window, where the chosen game's console has more than one: its options
  // the console's types, the chosen one the type kept with the game, else
  // the console's own controller. Choosing one keeps it with the game, its
  // own controller as none, and opens the window again on that type, the
  // boxes read again for it.
  function renderPadType(mode) {
    const base = mode.split('-')[0];
    const types = game ? typesOf(base) : [];
    $('games-pad-type').hidden = !owner || types.length < 2;
    if (!owner || types.length < 2) return;
    const chosenType = types.find(t => t.id === mode) ?? types[0];
    $('games-pad-type-pick').querySelector('.rux--list-box__label').textContent = chosenType.name;
    $('games-pad-types').replaceChildren(...types.map(t => {
      const li = el('li', `rux--list-box__menu-item${t === chosenType ? ' rux--list-box__menu-item--active' : ''}`);
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(t === chosenType));
      li.dataset.type = t.id;
      li.append(el('div', 'rux--list-box__menu-item__option', t.name));
      return li;
    }));
  }
  let padMapOn = null;
  $('games-pad-type-box').addEventListener('rux:listbox-selected', async e => {
    const id = e.detail.option?.dataset.type;
    const g = game;
    if (!id || !g) return;
    const controller = id === g.system ? null : id;
    if ((g.notes?.controller ?? null) !== controller && !await keepNotes(g, { controller })) return;
    padReading = null;
    renderPad();
    if (!padMapOn) return;
    const mode = R.pads.modeOf(g.system, g);
    const reads = await readPads(mode, await padsKnown());
    await openPadMap(padMapOn.pad, mode, reads[padMapOn.pad.family], padMapOn.place);
  });
  // Each redraw is numbered, and one overtaken by a later, as when consoles
  // are chosen quickly, draws nothing.
  let padTurn = 0;
  async function renderPad() {
    // The panel needs the helper, which reads each emulator's controllers.
    if (!helper) { padNow = null; toFace('players'); return; }
    const turn = ++padTurn;
    const system = R.pads.modeOf(game?.system ?? chosen, game);
    if (!system) return;
    const { held, most } = await padBoxes(system);
    if (turn !== padTurn) return;
    if (view === 'games-pads') fillPads();
    padNow = { system, places: held.slice(0, most), consoleName: padConsoleName(system) };
    toFace('players');
  }
  // Fix it: each [player, box] set up now in the console's emulator, and the
  // tile read again. Says what stopped it; true when every one was set up.
  async function fixPads(system, fixes) {
    try {
      for (const [player, h] of fixes) {
        if (!h.pad.found) throw new Error(`Rux Emu Helper does not see the ${h.name}. Press a button on it, then try again.`);
        const out = await R.pads.fix(system, R.helper, player, { family: h.pad.family, ...h.pad.found });
        if (out.open) { say(`${out.emulator} is open. Choose the ${h.name} for player ${player} there.`, { ms: LONG }); return false; }
      }
    } catch (error) { sayNo(error.message); return false; }
    padReading = null;
    renderPad();
    say(fixes.length > 1 ? 'Fixed.' : `The ${fixes[0][1].name} is ready as player ${fixes[0][0]}.`);
    return true;
  }
  // THE CONTROLLERS, at the foot of the game's pane while one is on: each,
  // its drawing lit by each press, by its player and Ready, Fix or New. It
  // opens the controller's map, where Set up fixes it. renderPad
  // hands over the boxes it reads, so the emulators are read once for both.
  let padNow = null, playersTurn = 0;
  // Each drawing in brand/controllers/, fetched once.
  const drawings = new Map();
  const drawing = name => {
    if (!drawings.has(name)) drawings.set(name, fetch(`brand/controllers/${name}.svg`).then(r => (r.ok ? r.text() : '')).catch(() => ''));
    return drawings.get(name);
  };
  // The controller in hand: its own drawing, else the plain one of its family.
  async function handArt(h, map, system) {
    const art = el('span', 'games-device__art');
    const model = R.pads.modelOf(h.pad, (await padInfoNow()).get(h.pad.id)?.details);
    const name = R.pads.MODELS[model]?.drawing;
    art.innerHTML = (name && await drawing(name)) || R.pads.draw(h.pad.family, map, model, system);
    return art;
  }
  const mapOf = h => (h.state?.[0] === 'ok' ? h.state[2].map : {});
  // Each player with a controller on, for the chosen game's console: the
  // box `h`, its status in one word, Fix, New or Ready, and the kind of it,
  // the whole of it as `said`, and its battery in words where the helper
  // reads one, `low` under a fifth and not charging.
  const playersNow = () => (padNow?.places ?? []).map((h, i) => {
    if (!h) return null;
    const fresh = padsNew.has(h.pad.id) && !h.status.fix;
    const battery = batteryOf(h.pad);
    return { player: i + 1, h, name: h.name, kind: fresh ? 'info' : h.status.kind, words: h.status.fix ? 'Fix' : fresh ? 'New' : h.status.words,
      said: [h.name, h.status.words, h.status.why].filter(Boolean).join(': ') + (battery ? `. ${battery}` : ''),
      battery, low: h.pad.found?.battery < 20 && !h.pad.found.charging };
  }).filter(Boolean);
  async function renderPlayers() {
    const box = $('games-players');
    const turn = ++playersTurn;
    if (!padNow) { box.hidden = true; return; }
    const { system } = padNow;
    const all = playersNow();
    const known = await padInfoNow();
    const rows = [];
    for (const { player, h, kind, words, said, battery, low } of all) {
      const li = el('li', 'games-device games-player');
      li.dataset.pad = String(h.pad.index);
      li.dataset.player = String(player);
      li.dataset.model = R.pads.modelOf(h.pad, known.get(h.pad.id)?.details) ?? '';
      // Its status is Ready, Fix or New, with a battery under a fifth, not
      // charging.
      const open = el('button', 'games-device__row');
      open.type = 'button';
      open.title = said;
      open.addEventListener('click', () => openPadMap(h.pad, system, h.read, h.pad.place));
      open.setAttribute('aria-label', `Player ${player}, ${said}`);
      const name = el('span', 'games-device__name');
      name.append(el('span', 'games-player__long', `Player ${player}`), el('span', 'games-player__short', `P${player}`));
      const status = padIndicator(kind, '');
      status.append(el('span', 'games-player__status', words));
      const state = el('span', 'games-device__state');
      state.append(status, el('span', 'games-player__said'));
      if (low) {
        const flat = iconOf('#i-battery--low');
        flat.setAttribute('class', 'games-player__battery');
        flat.removeAttribute('aria-hidden');
        flat.setAttribute('role', 'img');
        flat.setAttribute('aria-label', battery);
        state.append(flat);
      }
      const who = el('span', 'games-device__who');
      who.append(name, state);
      const hand = await handArt(h, mapOf(h), system);
      hand.classList.add('games-player__hand');
      open.append(hand, who);
      li.append(open);
      rows.push(li);
    }
    if (turn !== playersTurn) return;
    box.hidden = !rows.length;
    $('games-players-list').replaceChildren(...rows);
    // The plain drawing of a controller in hand is its map: the card shows
    // its body alone, cropped to it, without the labels.
    for (const svg of $('games-players-list').querySelectorAll('.games-player__hand > .games-padmap')) {
      const b = svg.getBBox();
      if (b.width) svg.setAttribute('viewBox', `${b.x - 4} ${b.y - 4} ${b.width + 8} ${b.height + 8}`);
    }
    playersWas.clear();
    watchPlayers();
  }
  // Each press lights the card of the controller it came from, read once a
  // frame while the panel shows and a controller is connected.
  let playersFrame = 0;
  const playersWas = new Map(), saysUntil = new WeakMap();
  const DIRECTIONS = ['up', 'down', 'left', 'right'];
  function watchPlayers() {
    if (playersFrame) return;
    const look = () => {
      const pads = navigator.getGamepads?.() ?? [];
      if ($('games-players').hidden || ![...pads].some(Boolean)) { playersFrame = 0; return; }
      for (const li of $('games-players-list').querySelectorAll('.games-player[data-pad]')) lightPlayer(li, pads[Number(li.dataset.pad)]);
      playersFrame = requestAnimationFrame(look);
    };
    playersFrame = requestAnimationFrame(look);
  }
  function lightPlayer(li, gp) {
    const { system, places } = padNow;
    const h = places[Number(li.dataset.player) - 1];
    if (!h) return;
    const { down, sticks } = R.pads.held(gp);
    const key = `${down.join()}|${sticks.ls.concat(sticks.rs).map(v => v.toFixed(2)).join()}`;
    const was = playersWas.get(li);
    if (was?.key === key) return;
    const before = was?.down ?? [];
    playersWas.set(li, { key, down });
    const map = mapOf(h);
    // The controller in hand: each control as pressed, a stick moved as far
    // as it is pushed.
    const hand = li.querySelector('.games-player__hand');
    if (hand) {
      for (const n of hand.querySelectorAll('[data-control]')) {
        const c = n.dataset.control;
        if (c === 'ls' || c === 'rs') {
          const [x, y] = sticks[c], reach = Number(n.dataset.reach) || 0;
          n.style.transform = reach ? `translate(${(x * reach).toFixed(1)}px, ${(y * reach).toFixed(1)}px)` : '';
          if (!reach) n.classList.toggle('is-down', down.includes(c));
          continue;
        }
        n.classList.toggle('is-down', c === 'dpad' ? down.some(d => DIRECTIONS.includes(d)) : down.includes(c));
      }
    }
    // What the press is on the console, for a moment in its badge's place.
    const model = R.pads.MODELS[li.dataset.model];
    const named = { ...R.pads.PRINTED[h.pad.family], ...(model?.printed ?? {}), up: 'D-pad up', down: 'D-pad down', left: 'D-pad left', right: 'D-pad right', ls: 'left stick', rs: 'right stick' };
    const fresh = down.find(c => !before.includes(c));
    if (!fresh) return;
    const now = R.pads.lit(system, map, fresh);
    li.querySelector('.games-player__said').textContent = `${named[fresh] ?? fresh} → ${now.length ? now.join(' and ') : 'nothing'}`;
    li.classList.add('games-player--says');
    clearTimeout(saysUntil.get(li));
    saysUntil.set(li, setTimeout(() => li.classList.remove('games-player--says'), 1500));
  }
  window.addEventListener('gamepadconnected', watchPlayers);
  for (const type of ['gamepadconnected', 'gamepaddisconnected']) window.addEventListener(type, () => { padReading = null; padReport = null; renderPad(); });
  // Buttons are changed in the emulator, so they are read again on coming back.
  window.addEventListener('focus', () => { padReading = null; renderPad(); });
  // A controller's map in its modal: its front, and for a model with back
  // buttons its back, each learnt by pressing it; and its name and model to
  // change, kept with the account.
  // The last Set up's files as they were, for Undo while the map is open.
  let padUndo = null;
  document.getElementById('games-padmap-modal')?.addEventListener('rux:modal-closed', () => { padUndo = null; });
  async function openPadMap(pad, system, read, place) {
    const consoleName = padConsoleName(system);
    const known = (await padInfoNow()).get(pad.id);
    const mine = { name: known?.name ?? pad.name, details: { ...(known?.details ?? {}) } };
    // The player it is handed now, past the console's own players too.
    const playerNow = async () => padOrder(await padsKnown(), await padInfoNow()).find(x => x.c.index === pad.index)?.player ?? 1;
    let player = await playerNow();
    const state = padState(read, pad, consoleName, place, player);
    const one = state[2];
    const map = state[0] === 'ok' ? one.map : {};
    const select = $('games-padmap-model');
    select.replaceChildren(el('option', null, 'Standard'), ...Object.entries(R.pads.MODELS)
      .filter(([, m]) => m.family === pad.family).map(([key, m]) => Object.assign(el('option', null, m.name), { value: key })));
    select.firstChild.value = '';
    select.value = mine.details.model ?? '';
    // A controller's name, model, back buttons and place in the order are the
    // owner's, so a member sees them and changes none.
    $('games-padmap-more').closest('li').hidden = !owner;
    const said = () => [state[0] === 'ok' ? `Player ${player}${one.player === player ? `, as set in ${read.emulator}` : `. ${read.emulator} has it as player ${one.player}`}.` : `${state[1].replace(/\.?$/, '.')}${read.problem || one?.problem ? '' : ` Its buttons are set in ${read.emulator}.`}`,
      one?.motion ? 'Tilt is on.' : ''].filter(Boolean).join(' ');
    // The controller's row kept with the account, the owner's alone: a
    // member's Set up changes this Mac's emulator and keeps nothing.
    const save = async () => {
      if (!pad.id || !R.data || !owner) return false;
      try { await R.data.setController(pad.id, mine.name, mine.details); } catch (error) { say(error.message, { bad: true }); return false; }
      padInfo = null;
      renderPad();
      return true;
    };
    const draw = () => {
      const model = R.pads.MODELS[mine.details.model];
      $('games-padmap-label').textContent = mine.name;
      $('games-padmap-art').innerHTML = R.pads.draw(pad.family, map, mine.details.model, system);
      $('games-padmap-back').hidden = !model?.back;
      if (!model?.back) return;
      $('games-padmap-back-art').innerHTML = R.pads.drawBack(mine.details.model, mine.details.copies, map);
      $('games-padmap-learn').replaceChildren(...Object.entries(owner ? model.back : {}).map(([key, printed]) => {
        const li = el('li', 'games-padmap-learn__row');
        const learn = el('button', 'rux--btn rux--btn--ghost rux--btn--sm', 'Learn');
        learn.type = 'button';
        learn.setAttribute('aria-label', `Learn ${printed}`);
        learn.addEventListener('click', () => learnBack(key, printed));
        const clear = el('button', 'rux--btn rux--btn--ghost rux--btn--sm', 'Copies nothing');
        clear.setAttribute('aria-label', `${printed} copies nothing`);
        clear.type = 'button';
        clear.addEventListener('click', async () => { mine.details.copies = { ...mine.details.copies, [key]: null }; if (await save()) draw(); });
        li.append(el('span', 'games-padmap-learn__name', printed), learn, clear);
        return li;
      }));
    };
    // A back button copies another, so the first new press after Learn is
    // the button it copies. Moves wait meanwhile, so that press does not also
    // choose or close something, and until every button is let go.
    const learnBack = (key, printed) => {
      const note = $('games-padmap-learn-note');
      const pressed = () => [...(navigator.getGamepads?.()[pad.index]?.buttons ?? [])].map(b => b.pressed);
      const before = pressed();
      const until = performance.now() + 10000;
      R.pauseMoves(true);
      note.textContent = `Press ${printed} on the controller.`;
      const done = async control => {
        const release = () => (pressed().some(Boolean) ? requestAnimationFrame(release) : setTimeout(() => R.pauseMoves(false), 200));
        release();
        // A back button set to copy nothing sends nothing at all.
        if (!control) { note.textContent = `Nothing came from ${printed}, so it copies nothing yet. To set it on the controller, hold ${printed}, press the button it should copy, then press Star. Then Learn it again.`; return; }
        mine.details.copies = { ...mine.details.copies, [key]: control };
        const named = { ...R.pads.PRINTED[pad.family], ...(R.pads.MODELS[mine.details.model]?.printed ?? {}) };
        note.textContent = (await save()) ? `${printed} copies ${named[control] ?? control}.` : '';
        draw();
      };
      const watch = () => {
        const now = pressed();
        const i = now.findIndex((on, n) => on && !before[n]);
        if (i >= 0) return done(R.pads.CHROME[i] ?? null);
        if (performance.now() > until) return done(null);
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    };
    // The controller's place in the order, kept with the account for every
    // console: choosing one keeps it, and the controllers that are on take
    // players from 1 in that order. Set up then writes Games' layout into the
    // emulator's own file for the player it is handed, through the helper,
    // with Undo while the map is open; Gopher64, which only it can bind, is
    // opened at its settings instead.
    const orderPick = $('games-padmap-order');
    const most = read.most ?? 1;
    orderPick.replaceChildren(...PLACES.map((name, i) => Object.assign(el('option', null, name), { value: String(i + 1) })));
    orderPick.value = String(mine.details.player ?? player);
    orderPick.disabled = !owner;
    const setupNote = $('games-padmap-setup-note');
    // A controller that kept the chosen place swaps to this one's old one.
    orderPick.onchange = async () => {
      const at = Number(orderPick.value);
      try { await swapPlaces(pad.id, mine.details.player, at); } catch (error) { say(error.message, { bad: true }); return; }
      mine.details.player = at;
      if (!(await save())) return;
      player = await playerNow();
      setupNote.textContent = `${PLACES[at - 1]} in the order, so player ${player} now.${player > most ? ` ${consoleName} has ${most === 1 ? 'one player' : `${most} players`}.`
        : one?.player === player ? '' : ` Set up writes its buttons for player ${player} in ${read.emulator}.`}`;
    };
    const goButton = $('games-padmap-go'), undoButton = $('games-padmap-undo');
    undoButton.hidden = !padUndo;
    const reopen = async message => {
      padReading = null;
      const reads = await readPads(system, await padsKnown());
      await openPadMap(pad, system, reads[pad.family], place);
      $('games-padmap-setup-note').textContent = message;
      renderPad();
    };
    // A layout written for a player: the controller as the helper reports
    // it, the emulator's files changed, the layout kept with the account
    // for this controller, so every Mac's Play writes it, and Undo kept for
    // both.
    const writeLayout = async (player, layout, done) => {
      const report = await R.helper.controllers();
      if (!report) throw new Error('Update Rux Emu Helper to version 37 or later to set up a controller here.');
      const found = R.pads.identify(padsNow(), report).find(p => p.index === pad.index)?.found;
      if (!found) throw new Error('Rux Emu Helper does not see this controller. Press a button on it, then try again.');
      const out = await R.pads.setUp(system, R.helper, player, { family: pad.family, ...found }, layout);
      if (out.problem) throw new Error(out.problem);
      if (out.open) {
        await R.helper.open(out.emulator);
        setupNote.textContent = `${out.emulator} is open. Choose this controller for player ${player} there.`;
        return;
      }
      const undo = [];
      for (const [rel, [before, after]] of Object.entries(out.files)) {
        await R.helper.putSetting(out.emulator, rel, new TextEncoder().encode(after));
        undo.push([rel, before]);
      }
      const layouts = mine.details.layouts;
      if (R.pads.LAYOUTS[system]) {
        mine.details.layouts = { ...layouts, [R.pads.keptAs(system)]: layout ?? R.pads.LAYOUTS[system] };
        await save();
      }
      padUndo = { emulator: out.emulator, files: undo, layouts };
      await reopen(done(out.emulator));
    };
    goButton.onclick = async () => {
      goButton.disabled = true;
      setupNote.textContent = 'Setting up…';
      try { await writeLayout(player, undefined, emulator => `Set up as player ${player} in ${emulator}.`); }
      catch (error) { setupNote.textContent = error.message; }
      finally { goButton.disabled = false; }
    };
    // Change a button: the console's button chosen, then the next press is
    // the controller's button for it; the button that had that press takes
    // the chosen one's old place, so no two share one. It starts from the
    // player's layout as its emulator has it, so earlier changes stay.
    const layoutNow = R.pads.LAYOUTS[system];
    const buttonPick = $('games-padmap-button'), changeButton = $('games-padmap-change');
    $('games-padmap-change-row').hidden = !layoutNow || !one;
    if (layoutNow && one) {
      const current = { ...layoutNow };
      for (const [control, does] of Object.entries(one.map)) if (does in layoutNow) current[does] = control;
      const named = { ...R.pads.PRINTED[pad.family], ...(R.pads.MODELS[mine.details.model]?.printed ?? {}) };
      buttonPick.replaceChildren(...Object.keys(layoutNow).map(k => Object.assign(el('option', null, `${consoleName} ${k} · now ${named[current[k]] ?? current[k]}`), { value: k })));
      changeButton.onclick = () => {
        const key = buttonPick.value;
        const pressed = () => [...(navigator.getGamepads?.()[pad.index]?.buttons ?? [])].map(b => b.pressed);
        const before = pressed();
        const until = performance.now() + 10000;
        R.pauseMoves(true);
        changeButton.disabled = true;
        setupNote.textContent = `Press the controller's button for ${consoleName} ${key}.`;
        const finish = async control => {
          const release = () => (pressed().some(Boolean) ? requestAnimationFrame(release) : setTimeout(() => R.pauseMoves(false), 200));
          release();
          try {
            if (!control) throw new Error('No press came. Try again.');
            if (!R.pads.usable(read.emulator, control)) throw new Error(`${read.emulator} cannot use ${named[control] ?? control} as a button.`);
            const layout = { ...current };
            const holder = Object.keys(layout).find(k => layout[k] === control);
            if (holder && holder !== key) layout[holder] = layout[key];
            layout[key] = control;
            await writeLayout(player, layout, emulator => `${consoleName} ${key} is now ${named[control] ?? control}${holder && holder !== key ? `, and ${holder} moved to ${named[layout[holder]] ?? layout[holder]}` : ''}, in ${emulator}.`);
          } catch (error) { setupNote.textContent = error.message; }
          finally { changeButton.disabled = false; }
        };
        const watch = () => {
          const i = pressed().findIndex((on, n) => on && !before[n]);
          if (i >= 0) return finish(R.pads.CHROME[i] ?? null);
          if (performance.now() > until) return finish(null);
          requestAnimationFrame(watch);
        };
        requestAnimationFrame(watch);
      };
    }
    // Undo puts back each file as it was, and the layout the account kept;
    // a file Set up made new stays.
    undoButton.onclick = async () => {
      if (!padUndo) return;
      try {
        for (const [rel, before] of padUndo.files) if (before) await R.helper.putSetting(padUndo.emulator, rel, before);
      } catch (error) { setupNote.textContent = error.message; return; }
      mine.details.layouts = padUndo.layouts;
      if (!mine.details.layouts) delete mine.details.layouts;
      await save();
      const { emulator } = padUndo;
      padUndo = null;
      await reopen(`Put back as it was in ${emulator}.`);
    };
    $('games-padmap-h').textContent = `${consoleName} buttons`;
    padMapOn = { pad, place };
    renderPadType(system);
    $('games-padmap-note').textContent = said();
    $('games-padmap-hold').textContent = `Hold ${glyph('b')} to close.`;
    $('games-padmap-learn-note').textContent = '';
    $('games-padmap-input').value = mine.name;
    select.onchange = () => { mine.details.model = select.value || undefined; draw(); };
    $('games-padmap-name').onsubmit = async e => {
      e.preventDefault();
      const value = $('games-padmap-input').value.trim();
      if (!value) return;
      mine.name = value;
      mine.details.model = select.value || undefined;
      if (await save()) draw();
    };
    draw();
    window.Rux.modal.open('games-padmap-modal');
    showOriginal(pad, system, map, consoleName, mine.details.model);
  }
  // The console's own controller in the map: its photo, and while the map
  // is open, each press on the controller lights the button it is on that
  // console and says so. Read once a frame; a later map stops an earlier.
  let originalTurn = 0;
  function showOriginal(pad, system, map, consoleName, model) {
    const turn = ++originalTurn;
    const drawn = R.pads.drawOriginal(system);
    const art = $('games-original-art'), said = $('games-original-said');
    $('games-original').hidden = !drawn;
    if (!drawn) return;
    art.innerHTML = drawn;
    said.textContent = Object.keys(map).length ? 'Press a button on your controller.' : `This controller is not set up for ${consoleName}, so a press does nothing there yet.`;
    const named = { ...R.pads.PRINTED[pad.family], ...(R.pads.MODELS[model]?.printed ?? {}),
      up: 'D-pad', down: 'D-pad', left: 'D-pad', right: 'D-pad', ls: 'left stick', rs: 'right stick' };
    const STICK = { l3: 'Left stick', r3: 'Right stick' };
    const tell = control => {
      const at = ['up', 'down', 'left', 'right'].includes(control) ? 'dpad' : control;
      const does = String(map[at] ?? '').split(' · ').filter(Boolean).map(d => (d === 'Press' ? `${STICK[control] ?? 'Stick'} press` : d));
      said.textContent = does.length ? `Your ${named[control] ?? control} is the ${consoleName}'s ${does.join(' and ')}.` : `Your ${named[control] ?? control} does nothing on the ${consoleName}.`;
    };
    const modal = $('games-padmap-modal');
    let was = [];
    const watch = () => {
      if (turn !== originalTurn || !modal.classList.contains('is-visible')) return;
      const held = R.pads.held(navigator.getGamepads?.()[pad.index]).down;
      if (held.join() !== was.join()) {
        const on = new Set(held.flatMap(c => R.pads.lit(system, map, c)));
        for (const n of art.querySelectorAll('[data-does]')) {
          const lit = on.has(n.dataset.does);
          n.classList.toggle('is-lit', lit);
          if (n.classList.contains('rux--tag')) { n.classList.toggle('rux--tag--blue', lit); n.classList.toggle('rux--tag--gray', !lit); }
        }
        const fresh = held.find(c => !was.includes(c));
        if (fresh) tell(fresh);
        was = held;
      }
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  }

  // What a Mac at a desk is told of its helper: '' where one answers that
  // is new enough, and on anything that is no such Mac; `noticeBox` is the
  // notice itself, with its move.
  const noticeNow = () => (!R.helper.onMac ? '' : !helper ? 'absent' : R.helper.tooOld(helper.version) ? `stale ${helper.version}` : '');
  const noticeBox = () => (helper ? R.helper.stale(helper.version) : R.helper.absent(look));
  function render() {
    const mac = Boolean(helper);
    for (const id of ['games-strip', 'games-about']) $(id).hidden = !mac;
    $('games-tv-go').hidden = false;
    $('games-library').classList.toggle('games-library--mac', mac);
    // A Mac at a desk with no helper answering, or one too old for this
    // page, is told so over the library, with the move that brings one.
    const absent = $('games-absent');
    const why = noticeNow();
    absent.hidden = !why;
    if (absent.dataset.why !== why) {
      absent.dataset.why = why;
      absent.replaceChildren(...!why ? [] : [noticeBox()]);
    }
    if (mac) renderStrip();
    keepShown();
    renderConsoles();
    renderGames();
    renderChosen();
    if (face !== desk) face.stood?.();
  }

  // What the helper says of this Mac, read again; while a game arrives it is
  // read every second, so its veil lifts.
  let again = 0;
  async function takeMac(mac) {
    helper = mac.helper;
    // The emulators' versions are read again when the consoles it plays change.
    const playing = JSON.stringify(helper && [helper.version, [...helper.systems ?? []].sort()]);
    if (playing !== appsFor) { appsFor = playing; readApps(); }
    keeps = Boolean(helper?.library) && mac.library != null && !R.helper.tooOld(helper.version);
    stands = R.helper.standings(mac.library, mac.downloads);
    free = keeps ? (await R.helper.space().catch(() => null))?.free ?? null : null;
    clearTimeout(again);
    if (games.some(g => stands(g).state === 'arriving')) again = setTimeout(look, 1000);
  }
  const readMac = async () => takeMac(await R.thisMac.read());
  // What the page draws from this Mac: where each game stands, and apart
  // from that how far each arriving one has come and the room free.
  // The helper's answer is compared by what it says, since it lists its
  // fields in a different order each time it is asked.
  const told = () => JSON.stringify([helper && [helper.version, helper.library, [...helper.systems ?? []].sort()], games.map(g => stands(g).state)]);
  const coming = () => JSON.stringify([free, games.map(g => stands(g).done ?? 0)]);
  const panelOpen = () => !$('games-panel').hidden;
  async function look() {
    const before = told(), came = coming();
    const arriving = games.filter(g => stands(g).state === 'arriving');
    await readMac();
    // The library may be read a moment before its last file lands, so a game
    // neither arriving nor here now is read once more.
    if (arriving.some(g => stands(g).state === 'away')) await readMac();
    if (arriving.some(g => stands(g).state === 'held')) sfx.done();
    // A download's progress alone changes only what shows it.
    if (told() !== before) toFace('stood');
    else if (coming() !== came && helper) toFace('coming');
    // A game wanted for play starts once it is here, and is let go if it stopped.
    for (const key of [...wanted]) {
      const g = games.find(x => keyOf(x) === key);
      const state = g ? stands(g).state : 'away';
      if (state === 'arriving') continue;
      wanted.delete(key);
      if (state === 'held') play(g);
    }
  }

  // THE MOVES ----------------------------------------------------------------
  // The strip says what a move is doing or did in place of this Mac's facts,
  // with a question's answers beside it, each [label, run]; it settles back to
  // the facts by itself. A move refused or failed says so with Carbon's
  // failed indicator, and a question with its caution.
  let saidFor = 0;
  // How long a move with no known end is said: until something else is.
  const LONG = 600000;
  // The page's words for `ms`, or until answered where `ms` is null; with
  // answers they wear a warning, unless `plain`.
  let saying = { text: '', bad: false, answers: [], plain: false };
  function say(text = '', { ms = 4000, bad = false, answers = [], plain = false } = {}) {
    clearTimeout(saidFor);
    saying = { text, bad, answers, plain };
    toFace('saying');
    holding = answers.length > 0 || ms === LONG;
    if (text && ms != null) saidFor = setTimeout(say, ms);
    else if (untold) { const told = untold; untold = null; say(told); }
  }
  // The Library's face of the page's words: the strip.
  function drawSaying() {
    const { text, bad, answers, plain } = saying;
    const words = $('games-said');
    if (text && (bad || (answers.length && !plain))) {
      const svg = iconOf(bad ? '#i-error--filled' : '#i-warning--alt-inverted--filled');
      svg.setAttribute('class', bad ? 'rux--icon-indicator--failed' : 'rux--icon-indicator--caution-major');
      words.className = 'rux--icon-indicator games-strip__words';
      words.replaceChildren(svg, el('span', 'games-strip__words', text));
    } else {
      words.className = 'rux--type-body-compact-01 games-strip__words';
      words.textContent = text;
    }
    $('games-strip').classList.toggle('games-strip--said', Boolean(text));
    $('games-said-answers').replaceChildren(...answers.map(([label, run]) => {
      const b = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm', label);
      b.type = 'button';
      b.addEventListener('click', () => { say(); run?.(); });
      return b;
    }));
    // A question shows the game's pane, where its answers are.
    const was = paneShown();
    asking = Boolean(text) && answers.length > 0;
    if (paneShown() !== was) showPane(); else writeFacts();
  }
  // What a game's saves say as they are carried, which may come long after
  // Play: it waits for a question's answer, or a long move's end, rather than
  // taking its place.
  let holding = false;
  let untold = null;
  const mutter = text => { if (holding) untold = text; else say(text); };
  const sayNo = text => say(text, { ms: 6000, bad: true });
  async function download(g, thenPlay = false) {
    if (stands(g).state !== 'held') {
      try { await R.helper.download(g); }
      catch (error) { sayNo(error.message); return; }
    }
    if (thenPlay) wanted.add(keyOf(g));
    sfx.drop();
    await look();
    render();
  }
  // A DOWNLOAD STOPPED takes what has come of the game off this Mac, so it
  // asks first, the answer that keeps it first.
  function askStop(g) {
    say(`Stop downloading ${nameOf(g)}? What has come is removed from this Mac.`, { ms: null, answers: [['Keep downloading'], ['Stop', async () => {
      if (stands(g).state !== 'arriving') return;
      try { await R.helper.remove(g); } catch (error) { sayNo(error.message); return; }
      wanted.delete(keyOf(g));
      say(`Stopped downloading ${nameOf(g)}.`);
      await look();
      render();
    }]] });
  }
  // A console set up, one setup a console, which every Download waiting on it shares.
  const setups = new Map();
  function getConsole(system) {
    if (plays(system)) return Promise.resolve();
    if (!setups.has(system)) setups.set(system, setUp(system).finally(() => setups.delete(system)));
    return setups.get(system);
  }
  // A game whose console is not set up sets it up first, waiting under a veil.
  async function getGame(g, thenPlay = false) {
    if (!plays(g.system)) {
      waiting.add(keyOf(g));
      render();
      try { await getConsole(g.system); } finally { waiting.delete(keyOf(g)); }
    }
    if (plays(g.system)) await download(g, thenPlay); else render();
  }
  // PLAY, the one way a game starts. With no controller on, or a connected
  // one that needs a fix, it stops first, and its checklist offers Try again
  // or Fix it, and Play anyway. An emulator
  // that counts controllers by place has every controller after player 1's
  // turned off before the game opens and on again once it has, so they
  // connect in player order. Saves that cannot be brought stop it, and the
  // PLAY LIFTS THE GAME'S COVER INTO ITS PANE, once, as Play is first
  // pressed: a copy of the cover goes from its place in the wall to the
  // middle of the chosen game's picture and fades as it arrives, a large move
  // on Carbon's expressive standard curve over slow-01, 400ms. Nothing
  // moves where motion is reduced, the cover is not in the wall or the
  // game's pane is hidden.
  function rise(g) {
    const from = coverOf(g)?.querySelector('.games-cover-art');
    if (!from || calm()) return;
    const a = from.getBoundingClientRect(), b = $('games-chosen').getBoundingClientRect();
    if (!b.width) return;
    const copy = from.cloneNode(true);
    copy.classList.add('games-rise');
    Object.assign(copy.style, { left: `${a.left}px`, top: `${a.top}px`, inlineSize: `${a.width}px`, blockSize: `${a.height}px` });
    document.body.append(copy);
    const by = Math.min(b.width / a.width, b.height / a.height);
    copy.animate([{ transform: 'none', opacity: 1 },
      { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - a.height / 2}px) scale(${by})`, opacity: 0 }],
    { duration: 400, easing: 'cubic-bezier(0.4, 0.14, 0.3, 1)' }).finished.then(() => copy.remove(), () => copy.remove());
  }
  // checklist asks: Try again, or Play anyway on this Mac's own saves. `how`
  // holds what rux already chose: { anyway, padsAnyway, orderAnyway }.
  async function play(g, how = {}) {
    if (starting) return;
    // A game played from the chosen playlist stays in it.
    if (g !== game) { if (playlist && listOf(playlist).includes(g)) pick(g); else choose(g.system, g); }
    if (!Object.keys(how).length) rise(g);
    starting = keyOf(g);
    startLaunch(g, how);
    const at = launch;
    try {
      // An emulator finds its controllers only as the game opens, so one
      // turned on after Play is never seen: with none on, Play waits for one.
      if (!how.padsAnyway && (await R.helper?.controllers?.().catch(() => null))?.length === 0) {
        sfx.no();
        startAsk('No controller is on. Turn one on, then press Try again.', [
          ['Play anyway', () => play(g, { ...how, padsAnyway: true })],
          ['Try again', () => play(g, how)]]);
        return;
      }
      if (!how.padsAnyway) {
        const mode = R.pads.modeOf(g.system, g);
        const needs = (await padBoxes(mode)).held.map((h, i) => [i + 1, h]).filter(([, h]) => h?.status.fix);
        if (needs.length) {
          const [player, h] = needs[0];
          sfx.no();
          startAsk(`${needs.length > 1 ? `${needs.length} controllers need` : `The ${h.name} needs`} a fix for ${R.systemName(g.system)}: ${needs.length > 1 ? 'see the players' : `player ${player}, ${h.status.why}`}.`, [
            ['Play anyway', () => play(g, { ...how, padsAnyway: true })],
            ['Fix it', async () => { endLaunch(); if (await fixPads(mode, needs)) play(g, how); }]]);
          return;
        }
      }
      let late = how.orderAnyway ? [] : await lateControllers(g.system);
      if (late.length) {
        const names = late.map(c => `the ${c.name}`).join(' and ');
        const them = late.length > 1 ? 'them' : 'it';
        const told = { skipped: false };
        startAsk(`Turn off ${names}. The game opens once ${late.length > 1 ? 'they are' : 'it is'} off; then turn ${them} on again${late.length > 1 ? ', in that order' : ''}.`,
          [['Play anyway', () => { told.skipped = true; }]]);
        const off = await until(async () => told.skipped || at.closed || !(await connectedKeys()).some(k => late.some(c => c.key === k)), 180000);
        if (at.closed) return;
        // It stays until answered, so it is still there after a few minutes away.
        if (!off) {
          sfx.no();
          startFail(`Play stopped: ${names} stayed on.`, [['Close'], ['Try again', () => play(g, how)]]);
          return;
        }
        if (told.skipped) late = [];
        startStep('controllers');
      }
      if (stateOf(g.system) === 'on') sfx.insert();
      await R.thisMac.play(g, mutter, { anyway: how.anyway, step: startStep });
      const again = late.length ? `Turn ${late.map(c => `the ${c.name}`).join(', then ')} on again now.` : '';
      startDone(again, again ? 8000 : 1500);
      sfx.start();
      sayPlaying({ emulator: emulatorOf(g.system), system: g.system, file: R.helper.fileOf(g) }, again ? ` ${again}` : '', again ? 20000 : null);
      watchPlay(g);
    } catch (error) {
      sfx.no();
      // An emulator slower than the wait is still found if it opens.
      if (error.notOpened) watchPlay(g);
      startFail(error.message || 'The game did not start.', error.notBrought
        ? [['Play anyway', () => play(g, { ...how, anyway: true })], ['Try again', () => play(g, how)]]
        : [['Close'], ['Try again', () => play(g, how)]]);
    } finally {
      starting = null;
      cards.at = 0;
      renderChosen();
    }
  }
  // WHILE A GAME PLAYS, its controllers play it and move nothing here, and
  // the strip names it with Stop whenever nothing else is said. The helper
  // is asked every three seconds, and it is let go once the emulator has
  // quit or, after Play, never showed. A game already playing when the page
  // opens is found the same way; a helper too old to say what plays is
  // asked only whether Play's emulator runs.
  let playingNow = null;
  let watching = false;
  let playSaid = '';
  // The name of the game playing, or null where Play did not open it.
  const gamePlaying = now => (now?.system ? games.find(x => x.system === now.system && R.helper.fileOf(x) === now.file) ?? null : null);
  const playName = now => {
    const g = gamePlaying(now);
    return g ? nameOf(g) : null;
  };
  // While a game plays, the strip says how a controller quits it: the
  // helper's quit, Start held and Select pressed, named as the controller on
  // prints them.
  function quitWords() {
    const pad = padsNow()[0];
    if (!pad) return '';
    const printed = R.pads.PRINTED[pad.family] ?? R.pads.PRINTED.xbox;
    return ` To quit, hold ${printed.plus} and press ${printed.minus}.`;
  }
  function sayPlaying(now, extra = '', ms = null) {
    const name = playName(now);
    playSaid = `${name ? `Playing ${name}` : `${now.emulator} is open`}.${extra || quitWords()}`;
    say(playSaid, { ms, plain: true, answers: [['Stop', () => stopPlaying(now.emulator)]] });
  }
  async function stopPlaying(emulator) {
    playSaid = 'Stopping…';
    say(playSaid, { ms: LONG });
    try { await R.helper.quit(emulator); } catch (error) { sayNo(error.message); }
  }
  // A watch already running takes over a Play pressed meanwhile, which it
  // waits up to twenty seconds for, so no game goes unwatched.
  let played = null;
  let held = false;
  const hold = on => { if (on !== held) { R.pauseMoves(on, 'game'); held = on; } };
  // TIME PLAYED, counted here while the helper says a game is playing: the
  // time between one answer and the next is added, but for a gap of over
  // two minutes, which is the Mac asleep or the page stopped. It is
  // written to the game's notes every five minutes and when the game
  // stops, by the owner alone, as when it was last played is.
  let clock = null;
  function keepCount() {
    if (!clock || !owner || clock.added < 1) return;
    const seconds = Math.round(clock.base + clock.added);
    clock.g.notes = { ...clock.g.notes, system: clock.g.system, title: clock.g.title, seconds_played: seconds };
    clock.written = Date.now();
    R.data.setPlayedFor(clock.g, seconds).catch(error => console.error(error));
    if (clock.g === game) renderChosen();
  }
  function tally(now) {
    const g = gamePlaying(now);
    const at = Date.now();
    if (clock && clock.g === g) {
      if (at - clock.last < 120000) clock.added += (at - clock.last) / 1000;
      clock.last = at;
      if (at - clock.written > 300000) keepCount();
      return;
    }
    keepCount();
    clock = g ? { g, base: secondsOf(g), added: 0, last: at, written: at } : null;
  }
  // The watch asks every three seconds, and at once when the page is back
  // in front, as it is when the game quits, so its controller moves the
  // page again without a wait.
  let askNow = null;
  const waitPlay = () => new Promise(done => {
    const timer = setTimeout(done, 3000);
    askNow = () => { clearTimeout(timer); done(); };
  });
  window.addEventListener('focus', () => askNow?.());
  async function watchPlay(g = null) {
    if (g) { played = { g, at: Date.now() }; hold(true); toFace('playing'); }
    if (watching || !R.helper) return;
    watching = true;
    let misses = 0;
    for (let first = true; ; first = false) {
      if (played || !first) await waitPlay();
      // An answer that does not come says nothing, so the next one is asked
      // for; ten in a row, and the helper is gone.
      let now = await R.helper.playing().catch(() => undefined);
      if (now === undefined) { if (++misses >= 10) break; continue; }
      misses = 0;
      const last = played?.g ?? (playingNow?.system ? { system: playingNow.system, file: playingNow.file } : null);
      if (now === null && last) {
        const emulator = emulatorOf(last.system);
        now = (await R.helper.carry(emulator).catch(() => null))?.running
          ? { emulator, system: last.system, file: last.file ?? R.helper.fileOf(last) } : {};
      }
      if (now?.emulator) {
        tally(now);
        playingNow = now;
        played = null;
        hold(true);
        toFace('playing');
        if (!saying.text) sayPlaying(now);
      } else if (!played || Date.now() - played.at > 20000) break;
    }
    tally(null);
    hold(false);
    if (playSaid && saying.text === playSaid) say();
    playSaid = '';
    playingNow = null;
    played = null;
    watching = false;
    toFace('playing');
  }
  // The game that plays, or that Play has just opened: its name, or its
  // emulator's where Play did not open it, the game itself where it is one
  // of these, how a controller quits it, and Stop.
  function playingOf() {
    const now = playingNow ?? (played ? { emulator: emulatorOf(played.g.system), system: played.g.system, file: R.helper.fileOf(played.g) } : null);
    return now && { name: playName(now) ?? `${now.emulator} is open`, game: gamePlaying(now), quit: quitWords().trim(), stop: () => stopPlaying(now.emulator) };
  }
  // The controllers to turn off before a game opens in an emulator that
  // counts them by place: with two or more connected, every one after
  // player 1, up to the console's own players, as { key, name } in player
  // order. None where the emulator names them.
  async function lateControllers(system) {
    const emulator = emulatorOf(system);
    if (!R.helper?.controllers) return [];
    const report = await R.helper.controllers().catch(() => null);
    if (!report || report.length < 2 || !R.pads.byPlace(emulator, report)) return [];
    const info = await padInfoNow();
    const most = R.pads._readers[emulator]?.players ?? 1;
    const keyOfPad = c => `${c.vendor}:${c.product}`;
    return padOrder(report.map(c => ({ ...c, place: c.sdl3Index ?? 0 })), info, most).slice(1)
      .map(({ c }) => ({ key: keyOfPad(c), name: info.get(keyOfPad(c))?.name ?? c.name }));
  }
  const connectedKeys = async () => ((await R.helper.controllers().catch(() => null)) ?? []).map(c => `${c.vendor}:${c.product}`);
  // Waits, asking again every second and a half, until `done` says so or
  // `ms` pass; whether it did.
  async function until(done, ms) {
    const end = Date.now() + ms;
    while (!(await done())) {
      if (Date.now() > end) return false;
      await new Promise(r => setTimeout(r, 1500));
    }
    return true;
  }
  // A console that will not have it now shakes its head and buzzes, and the strip says why.
  function refuse(system, text) {
    sfx.no();
    sayNo(text);
    const kit = kitOf(system);
    if (!kit) return;
    kit.classList.remove('games-kit--shakes');
    void kit.offsetWidth;
    kit.classList.add('games-kit--shakes');
    later(500, () => kit.classList.remove('games-kit--shakes'));
  }
  // REMOVING AN EMULATOR, asked for in its Settings window: its saves and
  // settings are kept in Supabase and checked, then the helper moves it to
  // the Trash, every console it plays saying so meanwhile. Where keeping
  // fails nothing is removed. The strip says how it went, and the window
  // why it did not, or the strip once that is closed.
  async function remove(emulator) {
    const going = playedBy(emulator);
    for (const sys of going) keeping.add(sys);
    render();
    try {
      await R.carry.remove(emulator);
      sfx.unplug();
      say(`${emulator} is off this Mac. Your saves stay.`);
    } catch (error) {
      if (shownEmulator !== emulator) sayNo(error.message);
      throw error;
    } finally {
      for (const sys of going) keeping.delete(sys);
      await readMac();
      render();
    }
  }
  // SETTING UP installs its emulator from Supabase, then makes it ready with
  // the settings this Mac kept, as Status does, every console it plays
  // blinking meanwhile.
  async function setUp(system) {
    const emulator = emulatorOf(system);
    if (plays(system)) return;
    const coming = playedBy(emulator);
    for (const sys of coming) settingUp.add(sys);
    sfx.plug();
    render();
    say(`Setting up ${emulator}…`, { ms: LONG });
    let failed = null;
    try {
      const installer = R.installerOf(await R.data.files('emulators/'), emulator);
      if (!installer) throw new Error(`Supabase holds no installer for ${emulator}.`);
      await R.carry.setUp(emulator, installer, R.keptVersion(installer),
        part => say(part === 'install' ? `Installing ${emulator}…` : `Making ${emulator} ready…`, { ms: LONG }));
    } catch (error) { console.error(error); failed = error; }
    for (const sys of coming) settingUp.delete(sys);
    await readMac();
    render();
    if (shownEmulator === emulator) fillWindow();
    if (failed) { sayNo(failed.message); return; }
    sfx.done();
    say(`The ${list(coming.map(R.systemName))} ${coming.length > 1 ? 'are' : 'is'} ready.`);
  }

  // THE DRAG, with the mouse, where the helper answers. A cover let go on its
  // own console, among the consoles or on the chosen one's logo, plays, and
  // one let go on another cover of its playlist takes its place; a press
  // that does not move is the cover's own click.
  // `dropOf` is the one answer to what letting a held game go will do, on
  // the console `system` or on `to`, another game of the wall: the word
  // shown and the move, or why not, or null where nothing would happen. So
  // the word never disagrees with the drop. `intent` is that answer for
  // what is under the pointer here, with the part that lights.
  function dropOf(g, { system, to }) {
    // On another game of a playlist of the account's own, in its own order
    // and showing all of it, the game takes that one's place.
    const p = ownOf(playlist);
    if (to) return p && sortNow() === 'order' && showing === 'all' && to !== g ? { word: 'Move here', run: () => moveIn(p, g, to) } : null;
    const no = (word, says) => ({ word, no: true, says });
    if (system !== g.system) return no(`Does not fit the ${R.systemName(system)}`, `${nameOf(g)} does not fit the ${R.systemName(system)}.`);
    const state = stateOf(system);
    if (state === 'setting') return no('Still setting up', 'Hang on, still setting up.');
    if (state === 'keeping') return no('Being removed', 'It is being removed.');
    const s = stands(g);
    if (s.state === 'arriving') return no('Still downloading', 'Not all here yet.');
    if (s.state === 'held' && state === 'on') return { word: 'Play', run: () => play(g) };
    if (!keeps) return no('Update the helper to download', 'Update the helper to download.');
    return { word: state === 'on' ? 'Download and play' : 'Set up, download and play', run: () => getGame(g, true) };
  }
  function intent(g, under) {
    const place = under?.closest('#games-games .games-cover');
    const to = place && games.find(x => keyOf(x) === place.dataset.game);
    const move = to ? dropOf(g, { to }) : null;
    if (move) return { ...move, kit: place };
    const kit = under?.closest('[data-console]');
    const it = kit && dropOf(g, { system: kit.dataset.console });
    return it ? { ...it, kit } : null;
  }
  let drag = null;
  const word = el('div', 'games-word');
  word.hidden = true;
  document.body.append(word);
  function unlight() { for (const n of document.querySelectorAll('.games-lit, .games-no')) n.classList.remove('games-lit', 'games-no'); }
  const underOf = e => document.elementFromPoint(e.clientX, e.clientY);
  // A cover's picture is not dragged away as a file.
  document.addEventListener('dragstart', e => { if (e.target.closest?.('.games-cover')) e.preventDefault(); });
  document.addEventListener('pointerdown', e => {
    const src = e.target.closest?.('#games-games .games-cover');
    if (!src || e.button > 0 || e.pointerType !== 'mouse' || !helper) return;
    const g = games.find(x => keyOf(x) === src.dataset.game);
    if (g) drag = { g, src, x: e.clientX, y: e.clientY, id: e.pointerId, on: false };
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.on = true;
      sfx.pick();
      const r = drag.src.getBoundingClientRect();
      Object.assign(drag, { dx: drag.x - r.left, dy: drag.y - r.top, home: r });
      // What is picked up is held as a copy under the pointer, half its size,
      // so the console it is held over still shows.
      const ghost = el('div', 'games-ghost');
      ghost.style.transformOrigin = `${drag.dx}px ${drag.dy}px`;
      const copy = drag.src.cloneNode(true);
      Object.assign(copy.style, { position: 'static', transform: 'none', inlineSize: `${r.width}px`, blockSize: `${r.height}px` });
      ghost.append(copy);
      document.body.append(ghost);
      drag.ghost = ghost;
      drag.src.classList.add('games-held');
    }
    drag.ghost.style.transform = `translate(${e.clientX - drag.dx}px, ${e.clientY - drag.dy}px) rotate(-3deg) scale(.5)`;
    const it = intent(drag.g, underOf(e));
    unlight();
    word.hidden = !it;
    if (!it) return;
    word.textContent = it.word;
    word.classList.toggle('games-word--no', Boolean(it.no));
    word.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - word.offsetWidth - 8)}px, ${e.clientY + 20}px)`;
    it.kit.classList.add(it.no ? 'games-no' : 'games-lit');
  });
  // The hold over: the word and the lights gone.
  function letGo() {
    const d = drag;
    drag = null;
    word.hidden = true;
    unlight();
    return d;
  }
  // A drag that ended on its own cover would press it; that one click is swallowed.
  let dragged = false;
  document.addEventListener('click', e => { if (dragged) { dragged = false; e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = letGo();
    if (!d.on) return;
    dragged = true;
    setTimeout(() => { dragged = false; });
    const it = intent(d.g, underOf(e));
    const done = () => {
      d.ghost.remove();
      d.src.classList.remove('games-held');
      if (it?.run) it.run(); else if (it) refuse(it.kit.dataset.console, it.says);
    };
    // A move that happens fades where it was dropped; any other flies back
    // to where it came from. Both are Carbon's productive motion.
    if (it?.run) { d.ghost.classList.add('games-ghost--gone'); setTimeout(done, 110); return; }
    d.ghost.classList.add('games-ghost--back');
    d.ghost.style.transform = `translate(${d.home.left}px, ${d.home.top}px)`;
    setTimeout(done, 240);
  });
  document.addEventListener('pointercancel', () => {
    if (!drag) return;
    const d = letGo();
    d.ghost?.remove();
    d.src.classList.remove('games-held');
  });

  // THE SIDE PANEL, and what it was opened from, to come back to.
  let opener = null;
  const openGame = (g, from, { about = false } = {}) => {
    opener = from;
    R.gamePanel.open(g, { saves, onSaved: render, about, info: info.get(keyOf(g)), played: playedOf(g).replace(/^Played (.)/, (_, c) => c.toUpperCase()), version: versionOf(g)?.text, top: about ? [] : [cover(g, 'games-panel-art')],
      mac: { focus: true, onChanged: readMac, play: helper ? () => { closeGame(); play(g); } : null } });
  };
  // The panel's own close and Escape, heard first, so the page shows what the
  // panel changed, such as a download or a favourite.
  function closeGame() {
    R.gamePanel.close();
    render();
    const back = opener?.dataset.game ? $('games-games').querySelector(`.games-cover[data-game="${CSS.escape(opener.dataset.game)}"]`) : opener;
    back?.focus();
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && panelOpen()) { e.stopImmediatePropagation(); closeGame(); } }, true);
  $('games-panel-close').addEventListener('click', e => { e.stopImmediatePropagation(); closeGame(); }, true);

  // A CONTROLLER MOVES THE FOCUS in three areas, the keyboard's arrows
  // too: the consoles and playlists, the wall with its head, and the
  // game's pane. A move goes to the nearest place that way in the
  // same area; past an area's edge left or right it goes to the next area's
  // own place: the chosen console or playlist, the chosen game's cover, and
  // where the focus last was in the game's pane, else Play. The focus ring
  // always shows, as Chrome shows it for the keyboard.
  const AREAS = [
    { name: 'picker', places: '#games-picker button', own: () => $('games-picker').querySelector('button[aria-pressed="true"]') },
    { name: 'wall', places: '#games-wall button', own: () => coverOf(game) ?? $('games-games').querySelector('.games-cover') },
    { name: 'pane', places: '#games-game button', own: area => (last.pane && shown(last.pane) ? last.pane : shown($('games-chosen-go')) ? $('games-chosen-go') : placesIn(area)[0]) },
  ];
  const last = {};
  const shown = n => n.isConnected && n.getClientRects().length > 0 && !n.disabled && !n.closest('[hidden], [inert]');
  const placesIn = area => [...document.querySelectorAll(area.places)].filter(shown);
  const areaOf = n => (n instanceof Element ? AREAS.find(a => n.matches(a.places)) : undefined);
  document.addEventListener('focusin', e => { const a = areaOf(e.target); if (a) last[a.name] = e.target; });
  // The focus put somewhere, its ring showing and the place scrolled into view.
  // Chrome ignores a focus on the place that already has it, so that one is
  // let go first, for its ring to show.
  function land(n) {
    if (!n) return null;
    if (document.activeElement === n && !n.matches(':focus-visible')) n.blur();
    n.focus({ focusVisible: true, preventScroll: true });
    n.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return n;
  }
  // The next area past an edge, or null where there is none that way.
  function across(area, move) {
    const panes = AREAS.filter(a => placesIn(a).length);
    if (move === 'up' || move === 'down') return null;
    const i = panes.indexOf(area) + (move === 'left' ? -1 : 1);
    return panes[i] ?? null;
  }
  // A bumper goes to the area on its side, round from the game's pane to
  // the consoles and back, landing on that area's own place.
  function jump(area, way) {
    const live = AREAS.filter(a => placesIn(a).length);
    const next = live[(live.indexOf(area) + way + live.length) % live.length];
    if (next) land(next.own(next) ?? placesIn(next)[0]);
  }
  // A trigger chooses the console before or after the chosen one, round the
  // ends, from a playlist the first or last, and the focus stays on the wall.
  function nextConsole(way) {
    const all = [...$('games-picker').querySelectorAll('.games-picker__console')];
    if (!all.length) return;
    const at = all.findIndex(b => b.getAttribute('aria-pressed') === 'true');
    const next = at < 0 ? all[way > 0 ? 0 : all.length - 1] : all[(at + way + all.length) % all.length];
    next.click();
    requestAnimationFrame(() => land(AREAS[1].own()));
  }
  function focusFrom(at, move) {
    const area = areaOf(at);
    if (!area) return land(AREAS[1].own());
    const near = nearest(at, move, placesIn(area));
    if (near) return land(near);
    const next = across(area, move);
    return next ? land(next.own(next) ?? placesIn(next)[0]) : null;
  }
  // The nearest of `places` from `at` in the way of `move`: left and right
  // keep to its row.
  function nearest(at, move, places) {
    const middle = n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const [x, y] = middle(at);
    const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[move];
    let best = null, least = Infinity;
    for (const n of places) {
      const [nx, ny] = middle(n);
      const along = (nx - x) * dx + (ny - y) * dy;
      const side = Math.abs((nx - x) * dy) + Math.abs((ny - y) * dx);
      if (n === at || along < 8 || (dx && side > 40)) continue;
      const far = along + 2 * side;
      if (far < least) { least = far; best = n; }
    }
    return best;
  }
  // What is open over the page and takes the moves: a menu, which Carbon's
  // own keys move through; a modal; the side panel; or a window over the
  // Library while the focus is in it. Null for the page.
  function layer() {
    const menu = document.querySelector('.rux--menu.rux--menu--open');
    if (menu) return { menu };
    const box = document.querySelector('.rux--modal.is-visible [role="dialog"]') ?? (panelOpen() ? $('games-panel') : null)
      ?? document.activeElement?.closest('.games-window');
    return box ? { box } : null;
  }
  const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
  const press = n => { if (n?.matches('button, a[href], input[type="checkbox"], input[type="radio"], [role^="menuitem"]')) n.click(); };
  // A presses what has the focus, and on the chosen game's cover plays it;
  // a bumper goes to the next area and a trigger to the next console; X
  // opens the chosen game's Saves and Y the Controllers, each closing its
  // own again; the left stick pressed in goes to Show and Select makes the
  // game a favourite or not; the right stick pressed in opens Find;
  // B goes back, closing what is open, a view to what opened it, or else
  // to the chosen game's cover;
  // Start plays the chosen game. In a menu the moves are its own keys; in a
  // window or the side panel they go between its places, and stay there
  // until B. The first move only shows where the focus is. While a
  // controller's map is open its presses light the console's own controller
  // instead, so they move and close nothing.
  // A view a button opens: Saves where the chosen game has a save to
  // choose, the Controllers where one is on. The button closes its view
  // too, and the focus shows where it went.
  const viewOpens = id => (id === 'games-saves' ? !$('games-save-go').disabled : Boolean(padNow));
  function toView(id) {
    if (view !== id && !viewOpens(id)) return;
    showView(view === id ? null : id);
    const at = document.activeElement;
    if (at && at !== document.body) land(at);
  }
  R.onPad(move => {
    // A press while a map is open only lights its place, so the button that
    // goes back closes the map once it is held.
    const mapped = $('games-padmap-modal')?.classList.contains('is-visible');
    if (move === 'hold-b') { if (mapped) window.Rux.modal.close('games-padmap-modal'); return; }
    if (!helper || !game || mapped) return;
    const at = document.activeElement;
    const over = layer();
    if (!over && face.move) { face.move(move); return; }
    if (move === 'r3') { if (!over) openFind(); return; }
    if (over?.menu) {
      const key = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', b: 'Escape' }[move];
      if (move === 'a') press(at);
      else if (key) (over.menu.contains(at) ? at : over.menu).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      return;
    }
    // What B closed gives the focus back, its ring showing.
    if (move === 'b' && over) {
      over.box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      requestAnimationFrame(() => { const back = document.activeElement; if (back && back !== document.body) land(back); });
      return;
    }
    if (over) {
      const places = [...over.box.querySelectorAll(FOCUSABLE)].filter(shown);
      if (!over.box.contains(at) || at === over.box) { land(places[0]); return; }
      if (!at.matches(':focus-visible')) { land(at); return; }
      if (move === 'a') press(at);
      else if (['up', 'down', 'left', 'right'].includes(move)) land(nearest(at, move, places));
      return;
    }
    if (move === 'start') { if (!$('games-chosen-go').disabled) $('games-chosen-go').click(); return; }
    if (move === 'lb' || move === 'rb') { jump(areaOf(at) ?? AREAS[1], move === 'rb' ? 1 : -1); return; }
    if (move === 'lt' || move === 'rt') { nextConsole(move === 'rt' ? 1 : -1); return; }
    if (move === 'l3') { land($('games-shows').querySelector('.rux--tag--selectable-selected') ?? $('games-shows').querySelector('button')); return; }
    if (move === 'x' || move === 'y') { toView(move === 'x' ? 'games-saves' : 'games-pads'); return; }
    if (move === 'select') { if (shown($('games-chosen-fav'))) $('games-chosen-fav').click(); return; }
    if (!areaOf(at) || !at.matches(':focus-visible')) { land(areaOf(at) ? at : AREAS[1].own()); return; }
    if (move === 'b') { if (view) { showView(null); land(viewFrom && viewFrom !== document.body && shown(viewFrom) ? viewFrom : $('games-save-go')); } else land(AREAS[1].own()); return; }
    if (move === 'a') {
      if (at.dataset.game && at.dataset.game === keyOf(game)) { if (!$('games-chosen-go').disabled) $('games-chosen-go').click(); }
      else at.click();
      return;
    }
    focusFrom(at, move);
  });
  // FIND is the header's Search opened from a controller, with a keyboard of
  // A to Z and 0 to 9 under its field: each key types into it, so Search
  // lists what matches and A on a game chooses it; B closes it.
  const KEYS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];
  function openFind() {
    const modal = $('games-search-modal');
    let keys = modal.querySelector('.games-keys');
    if (!keys) {
      const input = $('games-search-input');
      const type = t => {
        input.value = t === null ? input.value.slice(0, -1) : input.value + t;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const key = (words, t, kind = '') => {
        const b = el('button', `games-key${kind ? ` games-key--${kind}` : ''}`, words);
        b.type = 'button';
        b.addEventListener('click', () => type(t));
        return b;
      };
      keys = el('div', 'games-keys');
      keys.setAttribute('role', 'group');
      keys.setAttribute('aria-label', 'Keyboard');
      keys.append(...KEYS.map(k => key(k, k.toLowerCase())), key('Space', ' ', 'space'), key('Delete', null, 'delete'));
      modal.querySelector('.rux--search').after(keys);
      modal.addEventListener('rux:modal-closed', () => modal.classList.remove('games-find'));
    }
    modal.classList.add('games-find');
    window.Rux.modal.open('games-search-modal', $('games-search-open'));
    setTimeout(() => land(keys.querySelector('.games-key')), 60);
  }
  // THE HINTS say what a controller's buttons do where the focus is, each
  // button drawn as the controller prints it, a stick pressed in as LS or
  // RS, or a PlayStation's L3 or R3: while one is on and was the last thing used, until
  // the pointer moves. X and Y are said only where they open something.
  let padUsed = false;
  // The buttons that are no face button, by the name pads.js prints each under.
  const ELSE = { lb: 'l', rb: 'r', lt: 'zl', rt: 'zr', select: 'minus', start: 'plus' };
  const glyph = move => {
    const pad = [...(navigator.getGamepads?.() ?? [])].find(Boolean);
    const { family } = R.pads.of(pad);
    const nintendo = family === 'nintendo';
    if (move === 'l3') return family === 'ps' ? 'L3' : 'LS';
    if (move === 'r3') return family === 'ps' ? 'R3' : 'RS';
    if (move in ELSE) return R.pads.PRINTED[family][ELSE[move]];
    const at = { a: nintendo ? 'east' : 'south', b: nintendo ? 'south' : 'east', x: nintendo ? 'north' : 'west', y: nintendo ? 'west' : 'north' }[move];
    return R.pads.PRINTED[family][at];
  };
  function renderHints() {
    const bar = $('games-hints');
    const on = face === desk && padUsed && helper && game && [...(navigator.getGamepads?.() ?? [])].some(Boolean);
    bar.hidden = !on;
    if (!on) return;
    const at = document.activeElement;
    const over = layer();
    const go = $('games-chosen-go');
    const onChosen = at?.dataset?.game && at.dataset.game === keyOf(game);
    const hints = over ? [['a', 'Select'], ['b', 'Close']]
      : [['a', onChosen ? (go.disabled ? 'Choose' : go.textContent.trim().replace(/\s+\d.*$/, '')) : at?.dataset?.game ? 'Choose' : 'Select'], ['b', 'Back'],
        ...(viewOpens('games-saves') ? [['x', 'Saves']] : []), ...(viewOpens('games-pads') ? [['y', 'Controllers']] : []), ['l3', 'Show and sort']];
    bar.replaceChildren(...hints.map(([move, words]) => {
      const hint = el('span', 'games-hint');
      hint.append(el('span', 'games-hint__key', glyph(move)), el('span', 'games-hint__words', words));
      return hint;
    }));
  }
  R.onPad(() => { padUsed = true; requestAnimationFrame(renderHints); });
  document.addEventListener('focusin', () => { if (padUsed) renderHints(); });
  document.addEventListener('pointermove', () => { if (padUsed) { padUsed = false; renderHints(); } });
  for (const type of ['gamepadconnected', 'gamepaddisconnected']) window.addEventListener(type, renderHints);
  // THE RIGHT STICK scrolls what the focus is in: an open menu, window or
  // side panel, else the area's own scroll, the wall's from
  // nowhere. The focus stays where it is.
  const scrolls = n => { const y = getComputedStyle(n).overflowY; return (y === 'auto' || y === 'scroll') && n.scrollHeight > n.clientHeight; };
  function scrollerOf() {
    const at = document.activeElement;
    const over = layer();
    const inside = over?.menu ?? over?.box;
    const from = inside ? (inside.contains(at) ? at : inside) : areaOf(at) ? at : null;
    for (let n = from; n && n !== document.body; n = n.parentElement) {
      if (scrolls(n)) return n;
      if (n === inside) break;
    }
    if (inside) return [...inside.querySelectorAll('*')].find(scrolls) ?? null;
    return document.querySelector('.games-games__scroll');
  }
  R.onScroll(by => {
    if (!helper || $('games-padmap-modal')?.classList.contains('is-visible') || (face !== desk && !layer())) return;
    scrollerOf()?.scrollBy({ top: by, behavior: 'instant' });
  });
  // THE KEYBOARD moves as a controller does wherever the focus is in one of
  // the four areas, and Enter on the chosen game's cover is its next move,
  // Play or Download.
  document.addEventListener('keydown', e => {
    const move = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
    const at = e.target;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || layer() || !areaOf(at)) return;
    if (move) { e.preventDefault(); focusFrom(at, move); return; }
    if (e.key === 'Enter' && helper && game && at.dataset.game === keyOf(game) && !$('games-chosen-go').disabled) { e.preventDefault(); $('games-chosen-go').click(); }
  });

  async function load() {
    let rows, notes, mac, files;
    try {
      [rows, notes, saves, mac, emulators, driveRow, files, owner] = await Promise.all([R.data.games(), R.data.notes(), R.data.saves(),
        R.thisMac.read(), R.emulators(), R.data.lastScan(), R.data.files('emulators/'), R.data.owner(), R.versions()]);
      newestHelper = R.installerOf(files, 'Rux Emu Helper')?.name.match(/-(\d+)-macOS/)?.[1] ?? null;
    } catch (error) {
      console.error(error);
      loaded(false);
      R.notice('Games could not read the collection. Try again.');
      R.tv.failed('Games could not read the collection.');
      return;
    }
    // A game's status is what its panel shows of it.
    games = R.withNotes(rows, notes).map(g => ({ ...g, status: R.statusOf(g) }))
      .sort((a, b) => a.title.localeCompare(b.title));
    await takeMac(mac);
    loaded(games.length > 0);
    $('games-empty').hidden = games.length > 0;
    if (!games.length) { R.tv.close(); return; }
    Promise.all([R.data.playlists(), R.data.playlistArt()]).then(([read, art]) => { own = read; ownArt = art; }, error => console.error(error))
      .then(() => { listsRead = true; renderLists(); });
    R.data.info().then(rows => { info = new Map(rows.map(r => [keyOf(r), r])); infoRead = true; if (sortNow() === 'year') renderGames(); toFace('chosen'); }, error => console.error(error))
      .then(() => $('games-library').classList.remove('games-library--reading'));
    // The game ?game= names, taken off the address; else the first game of
    // the top console, at its wall's top left, so the page opens in the same
    // place every time.
    const url = new URL(location.href);
    const key = url.searchParams.get('game');
    const asked = key ? games.find(g => keyOf(g) === key) : null;
    const details = url.searchParams.has('details');
    if (key) {
      for (const name of ['game', 'details']) url.searchParams.delete(name);
      url.hash = '';
      history.replaceState(null, '', url);
    }
    game = asked ?? firstOf(consoles()[0]);
    chosen = game.system;
    opened = game;
    try { localStorage.setItem(OPENS, R.BOX[chosen]); localStorage.setItem(FOOT, helper ? 1 : 0); } catch { /* the skeleton keeps the usual shape */ }
    render();
    showChosen();
    // Games opens in the one layout, a link to a game's details with its panel over it.
    R.tv.open();
    if (helper) { watchPlay(); askServer(); readFull(); }
    if (asked && details) openGame(asked, null);
  }

  // A GAME SEARCH FOUND IS CHOSEN IN PLACE, by its key, as its link chooses
  // it when the page is read: its console's wall with the game on it, and
  // without the helper its panel. False before the games are read, and for
  // a game they lack, so Search follows the link. Once Search's window has
  // closed, the three panes have the focus on the game's cover.
  R.found = key => {
    const g = games.find(x => keyOf(x) === key);
    if (!g) return false;
    choose(g.system, g);
    if (face !== desk) face.found?.();
    else $('games-search-modal').addEventListener('rux:modal-closed', () => { if (helper) coverOf(g)?.focus({ preventScroll: true }); else openGame(g, coverOf(g)); }, { once: true });
    return true;
  };

  // The helper may be started or quit, an emulator installed or a download
  // ended, while the page is away: it is read again when the page is back, and
  // so are the saves a game just played may have changed.
  window.addEventListener('focus', () => { if (!games.length) return; cards.at = 0; look().then(() => { if (helper && !panelOpen()) renderSave(); }); });
  // The nightly scan may have saved while the page was away, so when it
  // last did is read again too, and the strip redrawn.
  window.addEventListener('focus', async () => {
    askServer();
    const row = await R.data.lastScan().catch(() => driveRow);
    if (row?.scanned_at === driveRow?.scanned_at) return;
    driveRow = row;
    if (helper) renderStrip();
  });
  // WHAT THE LIBRARY HANDS A VIEW OF IT, which draws another face of the
  // same page and calls nothing else: whether the owner is signed in; the
  // consoles with games, each with its name and how its emulator stands;
  // the playlists, each with its name, `listPicture` one's picture and
  // `list` the one chosen, or null while a console is; the chosen console
  // and game, and choosing a console, a playlist or a game; the wall's
  // games under Show and in Sort's order; the Shows, the chosen one `on`,
  // and choosing one; the orders Sort offers, alike; how the chosen
  // console's emulator stands, with Set up and its settings; the game Play
  // next goes to, in a playlist; a game's options, each with what it
  // does, and whether a menu, a window or a panel is open over the page;
  // the controllers the account keeps, each with its options;
  // Favorite
  // on or off for a game; each player with a controller on; and what Saves
  // says of a game, with how many saves it has, whether one is moving and
  // its console's kind of save as a picture, `saveRows` being its saves as
  // a view lists them. For drawing a
  // game: how it stands on this Mac, its one next move as words and what
  // does it, what is known about it, and whether the theme is dark, for its
  // logo. `said` is the page's words now; `key` a controller's button as
  // the one in use prints it; `pixels` marks a picture or clip to be drawn
  // with square pixels where the pane would; `clipWait` is how long a game
  // is chosen before its clip plays; `loud` whether Sound is on and `sound`
  // one of the page's sounds made, by its name; `helper` whether
  // Rux Emu Helper answers. `front` puts the view's face in front, or the
  // Library back.
  // For Download: whether a game waits on its console's setup, what stands
  // in its way, `stop`, which asks before a download stops, `answer`, which
  // gives the page's words their answer by its place, and `rest`, what is
  // wrong while nothing else is said. For Play: `launch`, its checklist as
  // it stands, each step with how it stands and its words, the words that
  // stopped it and its answers' labels; `answerPlay` an answer by its place;
  // `endPlay`, which lets Play's state go; and `playing`, the game that plays.
  R.library = {
    owner: () => owner,
    helper: () => Boolean(helper),
    notice: noticeNow,
    noticeBox,
    loud: () => loud,
    sound: name => sfx[name]?.(),
    dark: darkNow,
    front: inFront,
    stands: g => stands(g),
    next: g => nextOf(g),
    about: g => ({ facts: info.get(keyOf(g))?.facts ?? null, words: info.get(keyOf(g))?.description ?? '', played: playedOf(g) }),
    said: () => saying,
    answer: i => { const run = saying.answers[i]?.[1]; say(); run?.(); },
    rest: () => (serverAway() ? 'The home server is not answering. Downloads wait until it does.' : ''),
    waits: g => waiting.has(keyOf(g)),
    note: inWayOf,
    stop: askStop,
    launch: () => launch && { state: launch.state, name: launch.name, note: launch.note, answers: launch.answers.map(([label]) => label),
      steps: STEPS().map((step, i) => { const how = standing(i, launch); return { how, words: stepWords(step, how, launch) }; }) },
    answerPlay: i => { const run = launch?.answers[i]?.[1]; if (run) run(); else endLaunch(); },
    endPlay: endLaunch,
    playing: playingOf,
    key: glyph,
    // Search, with its keyboard under the field, for a controller.
    find: openFind,
    // The letters and numbers a keyboard on screen holds, in their order.
    letters: KEYS,
    pixels: pixelsWhenSmall,
    clipWait: CLIP_WAIT,
    consoles: () => consoles().map(id => ({ id, name: R.systemName(id), state: stateOf(id) })),
    lists: () => own.map(p => ({ id: p.id, name: p.name, words: p.words ?? '' })),
    // A playlist's options, by its id; none for one that is gone.
    listOptions: id => (ownOf(id) ? listActs(ownOf(id)) : []),
    listNew,
    list: () => playlist,
    listPicture: id => listPicture(ownOf(id)),
    chosen: () => chosen,
    game: () => game,
    choose,
    chooseList,
    pick,
    games: () => underShow(walled()),
    shows: () => showsNow().map(([id, words, , none]) => ({ id, words, none, on: id === showing })),
    show: setShow,
    // Every controller as the Controllers view lists it, with how it stands
    // for the chosen game's console where it plays, and its options: Buttons
    // and, where it needs a fix, Fix it, for anyone, the rest the owner's.
    // `padsFor` is that console's name.
    pads: async () => (await padRows()).map(r => {
      const p = playersNow().find(x => x.h.pad.id === r.id);
      const fix = p?.h.status.fix ? [{ group: 'top', id: 'fix', words: 'Fix it', run: () => fixPads(padNow.system, [[p.player, p.h]]) }] : [];
      const acts = padActs(r).filter(a => owner || a.id === 'buttons');
      return { id: r.id, name: r.name, on: Boolean(r.now), said: r.said, kind: p?.kind ?? null, status: p ? (p.h.status.fix ? 'Needs a fix' : p.words) : null, why: p?.h.status.fix ? p.h.status.why : null,
        acts: [...acts.filter(a => a.id === 'buttons'), ...fix, ...acts.filter(a => a.id !== 'buttons')] };
    }),
    padsFor: () => padNow?.consoleName ?? '',
    // Controllers is a view's own button, and what is set for every game is for where games play.
    options: g => optionsOf(g, { manual: true }).then(rows => rows.filter(o => o.id !== 'pads' && (helper || o.group !== 'every'))),
    over: () => Boolean(layer()),
    sorts: () => sortsNow().map(([id, words]) => ({ id, words, on: id === sortNow() })),
    sort: id => { if (id !== sortNow()) { sorting = id; showAgain(); } },
    emulator: emulatorNow,
    setUp: () => getConsole(chosen),
    settings: openSettings,
    upNext: () => (ownOf(playlist) && helper ? upNext() ?? null : null),
    favourite: g => mark(g, 'favourite'),
    // What letting a held game go does, on a console or on another game of
    // the wall: its word, whether it is refused, and the move, which says
    // why where it is.
    drop: (g, where) => { const it = dropOf(g, where); return it && { word: it.word, no: Boolean(it.no), run: it.run ?? (() => { sfx.no(); sayNo(it.says); }) }; },
    players: playersNow,
    saves: g => ({ ...saveNow(g), count: allOf(mineOf(g)).length, moving, pic: cardSrc(g.system) }),
    saveRows: rowsFor,
  };
  load();
})();
