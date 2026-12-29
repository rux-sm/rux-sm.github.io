/* ==========================================================================
   library.js — the Library, what Games' front page holds and does
   --------------------------------------------------------------------------
   The Library reads the collection and this Mac, keeps what is chosen, and
   plays, downloads, removes and saves. It draws none of the page:
   library-view.js does, from what `R.library` hands it, and is told what
   has changed. What opens over the page is here: an emulator's settings
   and a game's manual, each in a window, the side panel on a game,
   game-panel.js, and the modals that set a controller up.

   One console and one game are chosen, always, and everything follows them;
   while a playlist is chosen the wall is its games and the console is the
   chosen game's. The page opens on the first game of the top console, and
   a console chosen chooses the game last chosen on it, else its first.
   Nothing about what is chosen is kept.

   Which consoles are set up, and which games this Mac holds, are read from
   Rux Emu Helper. Without it, such as on a phone, a game has only its
   options, and nothing is played, downloaded or saved.

   The page has one line for words. At rest it says only what is wrong; while
   a move runs it names it, and after one it says what it did. Each move
   makes a small sound, made here with no sound files, which Sound, in a
   game's options, turns off, remembered in this browser.

   A game's saves are its cards, from carry.js: the one in use, those put
   away and Start a new save where the console's cards can move. The
   controllers are those connected, as Chrome's Gamepad API has them, and
   where their buttons are set, from pads.js.

   Play is the one way a game starts, through this-mac.js's steps. A
   controller's moves go to the view, and to what is open over it.

   ?game=<system>/<title>, from Search, chooses that game; with &details,
   from Problems, its panel opens.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const $ = id => document.getElementById(id);
  const { el, nameOf, cover } = R;
  if (!R?.data) { R?.view.none('Games needs a log-in to read the collection.', { bad: true }); return; }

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
  // THE PAGE'S FACE is its view, library-view.js, which draws all of it and
  // hands its face over as it opens. A move tells it what has changed:
  // `stood` once how the games stand on this Mac has, `coming` once only
  // how far a download has come has, `launch` once Play's state has,
  // `saying` once the page's words have, `players` once the controllers
  // that are on or their status have, `saves` once what is known of the
  // chosen game's saves has, `chosen` once what is known of the chosen game
  // has, `lists` once the playlists have, `found` once Search has chosen a
  // game, and `playing` once whether a game plays has. Its `move` takes the
  // controller's moves where no menu or window is open.
  let face = null;
  const toFace = (what, ...more) => face?.[what]?.(...more);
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
  // A day as a line says it, the year only where it is not this one.
  const dayOf = iso => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
  };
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
  // Whether they have been read.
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

  // Sound, ticked in a game's options while the page's own sounds are on,
  // kept in this browser.
  function setLoud(on) {
    loud = on;
    try { localStorage.setItem(KEPT, loud ? 'on' : 'off'); } catch { /* it lasts until the page closes */ }
    sfx.pick();
  }
  // FULL SCREEN OR A WINDOW, kept with the account, which Play hands the
  // helper each time: Full screen, ticked in a game's options, is full screen,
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

  // An icon by its whole name, `#m-…`, so the sprite's scan finds it.
  const iconOf = href => {
    const svg = useOf(svgOf('', '0 0 32 32'), href.slice(1));
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('fill', 'currentColor');
    return svg;
  };
  // AT REST the page's line for words says only what is wrong, each a
  // link to Status with the whole of it under the pointer: "Update the
  // helper" where Supabase holds a newer one, a failure where a current
  // helper keeps no library, how much room this Mac has free once it is
  // under LOW, "Needs sync" once the server's nightly scan is more than
  // STALE days old, one missed night's grace, and that the home server is
  // not answering where it answers at neither its home address nor its
  // public name, asked as the page opens, comes back into view, and every
  // two minutes. A helper too old for the page is said over the game's
  // buttons, by `noticeNow`.
  const LOW = 10e9;
  const STALE = 2;
  // What the helper last said of the home server, { home, public }, each
  // true, false or null where it has no such address; null where unasked or
  // from a helper too old to say.
  let server = null;
  const serverAway = () => Boolean(server) && (server.home ?? server.public) != null && !server.home && !server.public;
  async function askServer() {
    if (!helper || !R.helper.server) return;
    server = await R.helper.server().catch(() => null);
    toFace('saying');
  }
  setInterval(() => { if (document.visibilityState === 'visible') askServer(); }, 120000);
  function atRest() {
    if (!helper) return [];
    const old = R.helper.tooOld(helper.version);
    const behind = !old && newestHelper != null && Number(helper.version) < Number(newestHelper);
    const days = driveRow?.scanned_at ? (Date.now() - new Date(driveRow.scanned_at)) / 864e5 : null;
    return [
      behind ? ['Update the helper', `Rux Emu Helper ${helper.version}, ${newestHelper} is out`] : null,
      !helper.library && !behind && !old ? ['No library on this Mac', '', true] : null,
      free != null && free < LOW ? [`${R.size(free)} free`, ''] : null,
      days == null || days > STALE ? ['Needs sync', days == null ? 'The server has never scanned' : `The server's scan is late: last scanned ${R.when(driveRow.scanned_at)}`] : null,
      serverAway() ? ['The home server is not answering. Downloads wait until it does.', 'It answers neither at home nor from outside'] : null,
    ].filter(Boolean).map(([words, whole, bad = false]) => ({ words, whole, bad }));
  }
  // How light a colour is, by WCAG's measure, which tells a dark theme from
  // a light one.
  const lightOf = ([r, g, b]) => [r, g, b].map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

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
    try { p = (await R.emulatorProfile.read()).parts(emulator, async () => { await readMac(); await readApps(); refresh(); await fillWindow(); }, remove); } catch (error) {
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
    windowRead += 1;
    shownEmulator = null;
    settingsWindow.hidden = true;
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

  // A console is always chosen, the first where none is yet.
  function keepShown() {
    if (consoles().includes(chosen)) return;
    chosen = consoles()[0];
    game = firstOf(chosen);
  }

  // SHOW, one each way to show the wall's games, the one in use `showing`.
  // Every one can be chosen, so they are the same on every console, and one
  // that shows no games says in the wall's place how one gets there.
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
    showFits();
  }
  const upNext = () => { const all = listOf(playlist); return all.find(g => !g.notes?.finished) ?? all[0]; };
  // THE PLAYLISTS' SAVES: each is kept in Supabase first, and what the
  // Library holds changed only once it is; one that fails is said.
  const saved = async (run, after) => {
    try { await run(); } catch (error) { console.error(error); sayNo('That did not save. Try again.'); return; }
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
    if (!words && own.some(p => p.name === typed)) { sayNo('A playlist has that name already.'); return true; }
    return save(typed);
  } });
  const listField = (p, what) => (what === 'name' ? listTyped(p.name, typed => renameList(p, typed))
    : listTyped(p.words ?? '', words => wordList(p, words), { label: 'Playlist words', max: 200, words: true }));
  const newList = name => saved(async () => { own.push(await R.data.addPlaylist(name, own.length)); }, tellLists);
  const renameList = (p, name) => saved(() => R.data.setPlaylist(p.id, { name }), () => { p.name = name; showFits(); });
  const wordList = (p, words) => saved(() => R.data.setPlaylist(p.id, { words: words || null }), () => { p.words = words || null; showFits(); });
  // A playlist's picture is the game's it was given, while that game is in
  // it, else its first game's.
  const pictureOf = p => gamesIn(p).find(g => g.system === p.art_system && g.title === p.art_title) ?? gamesIn(p)[0];
  const pictureList = (p, g) => saved(() => R.data.setPlaylist(p.id, { art_system: g.system, art_title: g.title }),
    () => { Object.assign(p, { art_system: g.system, art_title: g.title }); tellLists(); });
  const dropList = p => saved(async () => { if (ownArt.has(p.id)) await R.data.dropPlaylistArt(p.id); await R.data.dropPlaylist(p.id); },
    () => { own = own.filter(o => o !== p); ownArt.delete(p.id); if (playlist === p.id) choose(chosen); else showFits(); });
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
      } catch (error) { console.error(error); sayNo('That picture could not be read. Try another.'); return; }
      let sha1;
      saved(async () => { sha1 = await R.data.putPlaylistArt(p.id, bytes); }, () => { ownArt.set(p.id, sha1); tellLists(); });
    });
    pick.click();
  }
  const dropArt = p => saved(() => R.data.dropPlaylistArt(p.id), () => { ownArt.delete(p.id); tellLists(); });
  // A PLAYLIST'S OPTIONS, a list for the view's panel, in groups: Rename
  // and its line of words, each typed, which `type` answers; its picture,
  // uploaded from this Mac and, where it has one, removed; and Delete,
  // which is asked first. The playlist shown, once deleted, gives way to
  // its game's console.
  const listActs = p => [
    { group: 'words', id: 'rename', words: 'Rename', type: () => listField(p, 'name') },
    { group: 'words', id: 'words', words: p.words ? 'Change its words' : 'Add a line of words', type: () => listField(p, 'words') },
    { group: 'picture', id: 'picture', words: ownArt.has(p.id) ? 'Change the picture' : 'Upload a picture', run: () => uploadArt(p) },
    ...(ownArt.has(p.id) ? [{ group: 'picture', id: 'no-picture', words: 'Remove the picture', run: () => dropArt(p) }] : []),
    { group: 'delete', id: 'delete', words: 'Delete', danger: true, ask: 'Its games stay in the library.', yes: 'Delete', run: () => dropList(p) },
  ];
  // A game put in a playlist, at its end, or taken out of it.
  function inList(p, g) {
    const at = p.games.findIndex(r => r.system === g.system && r.title === g.title);
    const position = Math.max(-1, ...p.games.map(r => r.position)) + 1;
    return saved(() => (at >= 0 ? R.data.dropFromPlaylist(p.id, g) : R.data.addToPlaylist(p.id, g, position)), () => {
      if (at >= 0) p.games.splice(at, 1); else p.games.push({ playlist: p.id, system: g.system, title: g.title, position });
      showFits();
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
    // The view is told, since its wall stands in the same order.
    const drawn = () => { showFits(); toFace('stood'); };
    drawn();
    R.data.orderPlaylist(p.games).catch(error => {
      console.error(error);
      p.games = before;
      before.forEach((r, i) => { r.position = i; });
      drawn();
      sayNo('That did not save. Try again.');
    });
  }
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
  // A new playlist's one option, its name, once the playlists are read,
  // typed in the view by `type`.
  const listNew = () => (listsRead ? [{ group: 'words', id: 'name', words: 'Name', type: () => listTyped('', newList) }] : []);
  // The view is told once what it draws of the playlists has changed: one
  // added or gone, a name, a picture, or how many games one has.
  let listsSaid = '';
  function tellLists() {
    if (!listsRead) return;
    const said = JSON.stringify([Boolean(helper), own.map(p => [p.id, p.name, ownArt.get(p.id) ?? (pictureOf(p) && keyOf(pictureOf(p))), gamesIn(p).length])]);
    if (said === listsSaid) return;
    listsSaid = said;
    toFace('lists');
  }
  // SHOW FITS THE WALL: another console or playlist shows all of its games
  // again, and Installed gives way to All where no helper answers.
  let lastShown = null;
  function showFits() {
    tellLists();
    const at = playlist ? `list ${playlist}` : chosen;
    if (lastShown !== at) showing = 'all';
    if (showing === 'here' && !helper) showing = 'all';
    lastShown = at;
  }

  // How far a game arriving has come, as the words on its button.
  const comingOf = s => (s.total ? `Downloading ${Math.round(s.done / s.total * 100)}%` : 'Downloading…');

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
    showFits();
    readChosen();
  }
  // A playlist chosen chooses its first game, and the chosen console is
  // that game's.
  function chooseList(id) {
    if (id === playlist) return;
    playlist = id;
    game = walled()[0] ?? game;
    chosen = game.system;
    showFits();
    readChosen();
  }
  // A game picked in a playlist brings its console with it.
  function pick(g) {
    game = g;
    lastOn.set(g.system, keyOf(g));
    chosen = g.system;
    readChosen();
  }

  // When the chosen game was last played and for how long, as its line says it.
  const playedOf = g => {
    if (!playedAt(g)) return 'Not played yet';
    const day = d => new Date(d).toDateString();
    const when = day(playedAt(g)) === day(Date.now()) ? 'Played today' : `Played ${dayOf(playedAt(g))}`;
    return [when, forOf(g)].filter(Boolean).join(' · ');
  };
  // Whether the theme is a dark one, whose words are lighter than its fill:
  // on one a logo's black is drawn white.
  const darkNow = () => {
    const probe = el('span');
    document.body.append(probe);
    const colourOf = value => { probe.style.color = value; return (getComputedStyle(probe).color.match(/[\d.]+/g) ?? [0, 0, 0]).slice(0, 3).map(Number); };
    const dark = lightOf(colourOf('var(--rux-text-primary)')) > lightOf(colourOf('var(--rux-layer-01)'));
    probe.remove();
    return dark;
  };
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
      if (PIXEL_ART.has(system) && !media.hasAttribute('data-drawn')) { media.classList.add('games-view__pixels'); return; }
      media.classList.toggle('games-view__pixels', scaleOf(media) > 1);
    };
    media.addEventListener(media.localName === 'video' ? 'loadedmetadata' : 'load', check);
    return media;
  }
  // Each game's facts and description by its key, as the scan looked them
  // up, read once after the page shows.
  let info = new Map();
  // WHAT IS READ OF THE CHOSEN GAME where the helper answers, its saves, its
  // patches and its console's controllers, is read as it is chosen, and the
  // view told.
  function readChosen() {
    if (!helper || !game) return;
    readSaves();
    patchesOf(game);
    readPad();
    toFace('chosen');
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

  // How long a game is chosen before its gameplay clip plays.
  const CLIP_WAIT = 4000;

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
  // PLAY'S STEPS, this-mac.js's, which the view lists while Play starts a
  // game: each done, under way or to come, the one Play asks at or stopped
  // at saying so, with why and the answers. `launch` is the game starting:
  // its key, name and emulator, the step at, how that step stands ('going',
  // 'ask', 'failed' or 'done'), the words that stopped it and the answers.
  const STEPS = () => R.thisMac.STEPS;
  // How a step stands against the step Play is at.
  const standing = (i, at) => (i < at.at ? 'done' : i > at.at ? 'wait' : at.state);
  // A step's words as it stands; one to come is said as it will be done.
  function stepWords(step, how, at) {
    if (step.id === 'saves' && at.anyway && how !== 'wait') return "Using this Mac's saves";
    return how === 'done' ? step.done(at.emulator) : how === 'going' ? `${step.going(at.emulator)}…` : step.going(at.emulator);
  }
  // Play begins: the checklist from its first step.
  function startLaunch(g, how) {
    clearTimeout(launchEnds);
    launch = { key: keyOf(g), name: nameOf(g), emulator: emulatorOf(g.system) ?? 'the emulator', at: 0, state: 'going',
      note: '', answers: [], anyway: Boolean(how.anyway) };
    toFace('launch');
  }
  // The step Play is at, by its id, under way.
  function startStep(id) {
    const at = STEPS().findIndex(x => x.id === id);
    if (!launch || at < 0) return;
    Object.assign(launch, { at, state: 'going', note: '', answers: [] });
    toFace('launch');
  }
  // Play waits on rux: the step under way asks, with the answers.
  function startAsk(note, answers) {
    if (!launch) return;
    Object.assign(launch, { state: 'ask', note, answers });
    toFace('launch');
  }
  // Play stopped at its step, saying why, with the answers or Close.
  function startFail(note, answers = []) {
    if (!launch) return;
    Object.assign(launch, { state: 'failed', note, answers: answers.length ? answers : [['Close']] });
    toFace('launch');
  }
  // The game runs: every step ticked, and Play's state let go after `ms`.
  function startDone(note = '', ms = 1500) {
    if (!launch) return;
    Object.assign(launch, { at: STEPS().length - 1, state: 'done', note, answers: [] });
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
  // rux's note on a game, typed in its options: kept as it is typed, and
  // taken off where nothing is.
  const noteField = g => ({ label: 'Your note', was: g.notes?.note ?? '', max: 300, hint: '', keep: text => {
    const typed = text.trim();
    if (typed === (g.notes?.note ?? '')) return false;
    return keepNotes(g, { note: typed || null }).then(kept => { if (kept) say(typed ? 'Note kept.' : 'Note taken off.'); });
  } });
  async function mark(g, key) {
    if (!await keepNotes(g, { [key]: !g.notes?.[key] })) return;
    if (g === game) readChosen();
  }

  // A GAME'S OPTIONS, a list for the view's panel, in groups: its patches,
  // each on or off, its note beside it; Favorite and Finished, the owner's,
  // About this copy, which opens the panel on what the scan read of the
  // game, and Manual, off where the scan kept none; the account's
  // playlists, each on while the game is in it, and in a playlist of the
  // account's own whether the game is its picture; where the helper
  // answers, what is for every game played, Sound, on while the page's own
  // sounds are, and Full screen, the owner's, on while games open full
  // screen; and, where any of the game is here, Remove from this Mac, with
  // the words it is asked with first. `opens` marks one that opens
  // something of its own.
  async function optionsOf(g) {
    const r = await patchesOf(g);
    const has = await R.keeps(g, 'manual').catch(() => false);
    const n = g.notes ?? {};
    const s = stands(g);
    const list = ownOf(playlist);
    return [
      ...(owner ? r?.patches ?? [] : []).map(p => ({ group: 'patches', id: `patch-${p.name}`, words: p.words, note: p.note, on: Boolean(r.chosen[p.name]), run: () => setPatch(g, r, p.name, !r.chosen[p.name]) })),
      ...(owner ? [{ group: 'marks', id: 'favourite', words: 'Favorite', on: Boolean(n.favourite), run: () => mark(g, 'favourite') },
        { group: 'marks', id: 'finished', words: 'Finished', on: Boolean(n.finished), run: () => mark(g, 'finished') },
        { group: 'marks', id: 'note', words: n.note ? 'Change the note' : 'Add a note', type: () => noteField(g) }] : []),
      { group: 'marks', id: 'about', words: 'About this copy', opens: true, run: () => openGame(g, { about: true }) },
      { group: 'marks', id: 'manual', words: 'Manual', note: has ? null : 'No manual for this game', off: !has, opens: true, run: () => openManual(g) },
      ...own.map(p => ({ group: 'lists', id: `list-${p.id}`, words: `In ${p.name}`, on: p.games.some(row => row.system === g.system && row.title === g.title), run: () => inList(p, g) })),
      ...(list && listOf(playlist).includes(g) ? [{ group: 'lists', id: 'picture', words: `Picture of ${list.name}`, on: pictureOf(list) === g, run: () => pictureList(list, g) }] : []),
      ...(helper ? [{ group: 'every', id: 'sound', words: 'Sound', on: loud, run: () => setLoud(!loud) }] : []),
      ...(helper && owner ? [{ group: 'every', id: 'full', words: 'Full screen', on: full, run: () => setFull(!full) }] : []),
      ...(keeps && s.state !== 'arriving' && (s.state === 'held' || s.done)
        ? [{ group: 'remove', id: 'remove', words: 'Remove from this Mac', off: moving, danger: true, ask: 'It can be downloaded again, and its saves are kept.', yes: 'Remove', run: () => removeGame(g) }] : []),
    ];
  }
  // MANUAL, from a game's options: its manual in a window over the
  // Library, headed by the game's name, a page at a time, in Chrome's own
  // PDF viewer without its toolbar, which a button beside the close opens in
  // a tab of its own with it. The window is as tall as it has room for and
  // as wide as a page that tall, about 7 wide by 10 tall under its 3rem
  // head, with room for the scroll bar; never under 22rem, where a game's
  // name would be cut. It keeps its game when another is chosen, and
  // Manual puts that one in it. Its address is let go when it closes or
  // takes another. The keys are the viewer's once a page of it is pressed,
  // so Escape closes the window only from its head.
  const manualWindow = $('games-manual-window');
  const showManual = floating(manualWindow, {
    head: $('games-manual-head'), label: 'the manual', close: () => closeManual(),
    size: (room, rem) => ({ w: Math.max(22 * rem, (room - 3 * rem) * 0.7 + 1.5 * rem), h: room }),
  });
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
    manualWindow.hidden = true;
    dropManual();
  }
  $('games-manual-tab').addEventListener('click', () => {
    const url = $('games-manual-pdf').src.split('#')[0];
    if (url) window.open(url, '_blank', 'noopener');
  });
  $('games-manual-close').addEventListener('click', closeManual);
  async function removeGame(g) {
    try { await R.helper.remove(g); } catch (error) { sayNo(error.message); return; }
    say(`${nameOf(g)} is off this Mac. Its saves are kept.`);
    await look();
    refresh();
  }

  // SAVES. A save is called by rux's name for it, else Save and the first
  // number none of the game's other saves has. The chosen console's cards
  // are read from carry.js and kept half a minute, so going from game to
  // game asks once.
  let cards = { system: null, at: 0, read: null, error: false };
  let reading = 0;
  const states = n => (n ? `${n} save ${n === 1 ? 'state' : 'states'}` : '');
  // When a save was last played, to the minute, so two saves of one day
  // are told apart; the year only where it is not this one. The date and
  // the time each hold together, so a narrow row breaks the line only after
  // the date's comma.
  const whole = text => text.replace(/\s/g, '\u00a0');
  const minute = iso => `${whole(dayOf(iso))}, ${whole(new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }))}`;
  const savedOf = c => [c.saved ? `Played\u00a0${minute(c.saved)}` : null, states(c.states)].filter(Boolean).join(' · ');
  // The same, short enough for one line of a save's row.
  const savedLine = c => [c.saved ? minute(c.saved) : null, c.states ? `${c.states} ${c.states === 1 ? 'state' : 'states'}` : null].filter(Boolean).join(' · ');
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
  const mineOf = g => (cards.system === g.system ? cards.read?.games.get(g.title) : null) ?? { in: null, out: [], bin: [] };
  const allOf = mine => [mine.in, ...mine.out].filter(Boolean);
  // Whether a game's saves are carried, as its line says it: of a game with
  // a save only, once its console's saves are read. Carried is kept in
  // Supabase; a console whose saves are not carried keeps them on this Mac.
  const carriedOf = g => {
    if (!helper || cards.system !== g.system || cards.error) return '';
    const mine = mineOf(g);
    const has = mine.in || mine.out.length || saves.some(s => s.system === g.system && s.game === g.title);
    return !has ? '' : cards.read ? 'Saves carried' : 'Saves on this Mac';
  };
  // Where a console's cards cannot move, its files may not say which game
  // each is, so one not found is never called new: it is what the scan knows
  // of the game's save, or kept in its emulator.
  const unsaid = g => {
    const last = saves.filter(s => s.system === g.system && s.game === g.title).map(s => s.saved_at ?? '').sort().at(-1);
    return last ? `Saved ${R.date(last)}` : `Save kept in ${emulatorOf(g.system)}`;
  };
  // What stands between a game and its next move: its console to set up, or why its download stopped.
  const inWayOf = g => (stateOf(g.system) === 'away' && !isHere(g) ? `Download sets up the ${R.systemName(g.system)} too`
    : stands(g).state === 'failed' ? stands(g).error : '');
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
  // A game's saves, a row each, or null while its console's are not read:
  // the save in use, `on`, then those put away, then Start a new save, or
  // why none can change while the emulator is open, then Add a save from a
  // file, then those in the bin, with the day each goes. A row is its id,
  // name and note, the note whole as `full`, an icon in place of the
  // console's kind of save, `run` where pressing it does something, `off`
  // where it cannot be pressed now, and `card` where it is a save with
  // options.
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
  // A POKÉMON SAVE'S TRAINER, as its row says it: the trainer's name, the
  // badges earned and the party, read by the Pokémon page's engine, which
  // starts only once a Pokémon game's saves are shown. Each save file is
  // read once by its fingerprint, and the view told when it has been.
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
        toFace('saves');
      });
    }
    return trainers.get(f.sha1);
  }
  // A SAVE'S OPTIONS: Use this save, for one put away, which puts it in
  // for the game to play; Rename; Add a note, or Change the note, a line
  // under its name; Duplicate, which copies it as a new save put away;
  // Earlier copies, which are then listed; Download, its files as its
  // emulator keeps them; and Delete, asked first, which puts it in the bin,
  // where the server's nightly scan deletes it after 30 days; the one in
  // use is put away first, so its game starts a new save. One in the bin
  // has Bring back alone. A move waits while another runs or the emulator
  // is open, since each reads the save as it stands. `saveActs` is what is
  // offered, in its order: each its words and what it runs, `off` where it
  // waits, `ask` the words it is asked with first, as Delete is, `type`
  // where it is typed, which `saveField` answers, and `list` where it is
  // chosen from a list, which `copiesOf` answers.
  const BIN_DAYS = 30;
  function saveActs(g, c) {
    const name = c.binned ? c.name : saveName(c, allOf(mineOf(g)));
    const off = moving || cards.read?.running;
    if (c.binned) return [{ words: 'Bring back', off: moving, run: () => moveCard('Bringing the save back…', `${name} is back.`, () => R.carry.bin(g, c.id, false)) }];
    return [
      ...(c.in ? [] : [{ words: 'Use this save', off: off || !cards.read?.moves, run: () => moveCard('Putting the save in…', `${nameOf(g)} will play ${name}.`, () => R.carry.putIn(g, games, c.id)) }]),
      { words: 'Rename', off: moving, type: () => saveField(g, c, 'name') },
      { words: c.note ? 'Change the note' : 'Add a note', off: moving, type: () => saveField(g, c, 'note') },
      { words: 'Duplicate', off, run: () => moveCard('Copying the save…', `${name} is copied.`, () => R.carry.duplicate(g, games, c.id, name)) },
      { words: 'Earlier copies', off: moving, list: () => copiesOf(g, c, name) },
      { words: 'Download', off: moving, run: () => downloadSave(g, c, name) },
      c.in
        ? { words: 'Delete', off, ask: `${nameOf(g)} starts a new save when you play. This one waits in the bin for ${BIN_DAYS} days, then goes for good.`,
          run: () => moveCard('Deleting the save…', `${name} is in the bin. ${nameOf(g)} starts a new save when you play.`, () => R.carry.binInUse(g, games)) }
        : { words: 'Delete', off: moving, ask: `It waits in the bin for ${BIN_DAYS} days, then goes for good.`,
          run: () => moveCard('Deleting the save…', `${name} is in the bin.`, () => R.carry.bin(g, c.id, true)) },
    ];
  }
  // A game's saves as the view lists them, each save with its options: its
  // own note and, for a Pokémon game, its trainer,
  // apart from what the row says of it, and the icon that stands for a row
  // that is no save in use or put away.
  const rowsFor = g => (saveRows(g) ?? []).map(r => ({
    id: r.id, name: r.name, note: r.full ?? r.note, own: r.card?.note ?? '', trainer: (r.card && !r.card.binned && trainerOf(g, r.card)) || '', new: r.id === 'new', icon: r.icon ?? null,
    on: Boolean(r.on), off: Boolean(r.off), run: r.run ?? null, acts: r.card ? saveActs(g, r.card) : [],
  }));
  // What is known of the chosen game's saves, read again where it is stale.
  async function readSaves(fresh = false) {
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
  // DOWNLOAD, from a save's options: its one file as it is, or its files in a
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
  // EARLIER COPIES, from a save's options: each copy Supabase keeps of the
  // save from before, by when it was saved, to the minute.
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
  // Rename, or a note, from a save's options. `saveField` is what is typed:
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
  // PATCHES. The chosen game's widescreen and frame-rate patches, as its
  // emulator on this Mac lists them, read by patches.js when the game is
  // chosen, for the game's options: each one there ticked while on, and
  // kept for the account when changed.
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
    readChosen();
    say(doing, { ms: LONG });
    try { await run(); sfx.done(); say(done); } catch (error) { console.error(error); sfx.no(); sayNo(error.message); }
    moving = false;
    cards.at = 0;
    readChosen();
  }

  // THE CONTROLLERS this Mac sees through Chrome's Gamepad API, each by the
  // name rux gave it or its maker's name, the player it plays as, and
  // whether the chosen console's emulator has that player set for it, read
  // through pads.js. Chrome shows one to a page only once a button on it is
  // pressed. A controller's Buttons window is its map: each physical button
  // and what it does on that console.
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
  // A CONTROLLER'S OPTIONS, the owner's, a list for the view's panel, in
  // groups: Buttons, where it is on, Set up, where it is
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
      readPad();
    };
    return [
      ...(r.open ? [{ group: 'top', id: 'buttons', words: 'Buttons', run: r.open }] : []),
      ...(r.now ? [{ group: 'top', id: 'setup', words: 'Set up', run: () => learnPad(r, r.now.c) }] : []),
      { group: 'top', id: 'rename', words: 'Rename', type: () => padField(r, keep) },
      ...PLACES.map((name, i) => ({ group: 'place', id: `place-${i + 1}`, words: name, on: r.details.player === i + 1, run: async () => {
        try { await swapPlaces(r.id, r.details.player, i + 1); } catch (error) { sayNo(error.message); return; }
        await keep(r.name, { ...r.details, player: i + 1 }, `The ${r.name} is ${name.toLowerCase()} in the order.`);
      } })),
      ...(r.details.sameAs ? [{ group: 'same', id: 'own', words: 'Its own controller', run: () => { const { sameAs, ...rest } = r.details; return keep(r.name, rest, `The ${r.name} is its own controller.`); } }]
        : r.others.map(o => ({ group: 'same', id: `same-${o.id}`, words: `Same as ${o.name}`, run: () => keep(r.name, { ...r.details, sameAs: o.id }, `The ${r.name} plays as the ${o.name}.`) }))),
    ];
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
      readPad();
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
  // changed.
  const padField = (r, keep) => ({ label: 'Name of this controller', was: r.name, max: 60, hint: '', keep: text => {
    const typed = text.trim();
    return typed && typed !== r.name ? keep(typed, r.details, `Named ${typed}.`) : false;
  } });
  // A wireless controller's battery as the helper reads it, in words.
  const batteryOf = pad => (pad?.found?.battery == null ? '' : `Battery ${pad.found.battery}%${pad.found.charging ? ', charging' : ''}`);
  // A status as Carbon's icon indicator.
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
  // the box's player, else Needs a fix, and why for the page's words at Play. An emulator that counts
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
    readPad();
    if (!padMapOn) return;
    const mode = R.pads.modeOf(g.system, g);
    const reads = await readPads(mode, await padsKnown());
    await openPadMap(padMapOn.pad, mode, reads[padMapOn.pad.family], padMapOn.place);
  });
  // Each read is numbered, and one overtaken by a later, as when consoles
  // are chosen quickly, draws nothing.
  let padTurn = 0;
  async function readPad() {
    // The panel needs the helper, which reads each emulator's controllers.
    if (!helper) { padNow = null; toFace('players'); return; }
    const turn = ++padTurn;
    const system = R.pads.modeOf(game?.system ?? chosen, game);
    if (!system) return;
    const { held, most } = await padBoxes(system);
    if (turn !== padTurn) return;
    padNow = { system, places: held.slice(0, most), consoleName: padConsoleName(system) };
    toFace('players');
  }
  // Fix it: each [player, box] set up now in the console's emulator, and the
  // controllers read again. Says what stopped it; true when every one was set up.
  async function fixPads(system, fixes) {
    try {
      for (const [player, h] of fixes) {
        if (!h.pad.found) throw new Error(`Rux Emu Helper does not see the ${h.name}. Press a button on it, then try again.`);
        const out = await R.pads.fix(system, R.helper, player, { family: h.pad.family, ...h.pad.found });
        if (out.open) { say(`${out.emulator} is open. Choose the ${h.name} for player ${player} there.`, { ms: LONG }); return false; }
      }
    } catch (error) { sayNo(error.message); return false; }
    padReading = null;
    readPad();
    say(fixes.length > 1 ? 'Fixed.' : `The ${fixes[0][1].name} is ready as player ${fixes[0][0]}.`);
    return true;
  }
  // The chosen game's console as the emulators have it, read by `readPad`:
  // the console, its name, and the box of each player with a controller on.
  let padNow = null;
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
  for (const type of ['gamepadconnected', 'gamepaddisconnected']) window.addEventListener(type, () => { padReading = null; padReport = null; readPad(); });
  // Buttons are changed in the emulator, so they are read again on coming back.
  window.addEventListener('focus', () => { padReading = null; readPad(); });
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
      readPad();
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
      readPad();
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
  // WHAT THE LIBRARY KEEPS IS PUT RIGHT, the chosen console, Show and what
  // is read of the chosen game, and the view told the games stand anew.
  function refresh() {
    keepShown();
    showFits();
    readChosen();
    toFace('stood');
  }

  // What the helper says of this Mac, read again; while a game arrives it is
  // read every second, so its cover's bar fills.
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
  // The page's line for words says what a move is doing or did in place of this Mac's facts,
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
    refresh();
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
      refresh();
    }]] });
  }
  // A console set up, one setup a console, which every Download waiting on it shares.
  const setups = new Map();
  function getConsole(system) {
    if (plays(system)) return Promise.resolve();
    if (!setups.has(system)) setups.set(system, setUp(system).finally(() => setups.delete(system)));
    return setups.get(system);
  }
  // A game whose console is not set up sets it up first, and waits meanwhile.
  async function getGame(g, thenPlay = false) {
    if (!plays(g.system)) {
      waiting.add(keyOf(g));
      refresh();
      try { await getConsole(g.system); } finally { waiting.delete(keyOf(g)); }
    }
    if (plays(g.system)) await download(g, thenPlay); else refresh();
  }
  // checklist asks: Try again, or Play anyway on this Mac's own saves. `how`
  // holds what rux already chose: { anyway, padsAnyway, orderAnyway }.
  async function play(g, how = {}) {
    if (starting) return;
    // A game played from the chosen playlist stays in it.
    if (g !== game) { if (playlist && listOf(playlist).includes(g)) pick(g); else choose(g.system, g); }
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
      readChosen();
    }
  }
  // WHILE A GAME PLAYS, its controllers play it and move nothing here, and
  // the page names it with Stop whenever nothing else is said. The helper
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
  // While a game plays, the page says how a controller quits it: the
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
    if (clock.g === game) readChosen();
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
  // REMOVING AN EMULATOR, asked for in its Settings window: its saves and
  // settings are kept in Supabase and checked, then the helper moves it to
  // the Trash, every console it plays saying so meanwhile. Where keeping
  // fails nothing is removed. The page's words say how it went, and the
  // window why it did not, or the page once that is closed.
  async function remove(emulator) {
    const going = playedBy(emulator);
    for (const sys of going) keeping.add(sys);
    refresh();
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
      refresh();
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
    refresh();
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
    refresh();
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
  // the word never disagrees with the drop.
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

  // THE SIDE PANEL, on what the scan read of a game.
  const openGame = (g, { about = false } = {}) => {
    R.gamePanel.open(g, { saves, onSaved: refresh, about, info: info.get(keyOf(g)), played: playedOf(g).replace(/^Played (.)/, (_, c) => c.toUpperCase()), version: versionOf(g)?.text, top: about ? [] : [cover(g, 'games-panel-art')],
      mac: { focus: true, onChanged: readMac, play: helper ? () => { closeGame(); play(g); } : null } });
  };
  // The panel's own close and Escape, heard first, so the page shows what the
  // panel changed, such as a download or a favourite.
  function closeGame() {
    R.gamePanel.close();
    refresh();
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && panelOpen()) { e.stopImmediatePropagation(); closeGame(); } }, true);
  $('games-panel-close').addEventListener('click', e => { e.stopImmediatePropagation(); closeGame(); }, true);

  // A CONTROLLER'S MOVES go to the view, and to what is open over it, where
  // a move goes to the nearest place that way and the focus ring always
  // shows, as Chrome shows it for the keyboard.
  const shown = n => n.isConnected && n.getClientRects().length > 0 && !n.disabled && !n.closest('[hidden], [inert]');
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
  R.onPad(move => {
    // A press while a map is open only lights its place, so the button that
    // goes back closes the map once it is held.
    const mapped = $('games-padmap-modal')?.classList.contains('is-visible');
    if (move === 'hold-b') { if (mapped) window.Rux.modal.close('games-padmap-modal'); return; }
    if (!helper || !game || mapped) return;
    const at = document.activeElement;
    const over = layer();
    if (!over) { toFace('move', move); return; }
    if (over.menu) {
      const key = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', b: 'Escape' }[move];
      if (move === 'a') press(at);
      else if (key) (over.menu.contains(at) ? at : over.menu).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      return;
    }
    // What B closed gives the focus back, its ring showing.
    if (move === 'b') {
      over.box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      requestAnimationFrame(() => { const back = document.activeElement; if (back && back !== document.body) land(back); });
      return;
    }
    const places = [...over.box.querySelectorAll(FOCUSABLE)].filter(shown);
    if (!over.box.contains(at) || at === over.box) { land(places[0]); return; }
    if (!at.matches(':focus-visible')) { land(at); return; }
    if (move === 'a') press(at);
    else if (['up', 'down', 'left', 'right'].includes(move)) land(nearest(at, move, places));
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
  // A CONTROLLER'S BUTTON as the one in use prints it, a stick pressed in
  // as LS or RS, or a PlayStation's L3 or R3.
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
  // THE RIGHT STICK scrolls what is open over the view, a menu, window or
  // side panel, from where the focus is in it. The focus stays where it is.
  const scrolls = n => { const y = getComputedStyle(n).overflowY; return (y === 'auto' || y === 'scroll') && n.scrollHeight > n.clientHeight; };
  function scrollerOf(inside) {
    const at = document.activeElement;
    for (let n = inside.contains(at) ? at : inside; n && n !== document.body; n = n.parentElement) {
      if (scrolls(n)) return n;
      if (n === inside) break;
    }
    return [...inside.querySelectorAll('*')].find(scrolls) ?? null;
  }
  R.onScroll(by => {
    const over = layer();
    if (!helper || !over || $('games-padmap-modal')?.classList.contains('is-visible')) return;
    scrollerOf(over.menu ?? over.box)?.scrollBy({ top: by, behavior: 'instant' });
  });

  async function load() {
    let rows, notes, mac, files;
    try {
      [rows, notes, saves, mac, emulators, driveRow, files, owner] = await Promise.all([R.data.games(), R.data.notes(), R.data.saves(),
        R.thisMac.read(), R.emulators(), R.data.lastScan(), R.data.files('emulators/'), R.data.owner(), R.versions()]);
      newestHelper = R.installerOf(files, 'Rux Emu Helper')?.name.match(/-(\d+)-macOS/)?.[1] ?? null;
    } catch (error) {
      console.error(error);
      R.view.failed('Games could not read the collection.');
      return;
    }
    // A game's status is what its panel shows of it.
    games = R.withNotes(rows, notes).map(g => ({ ...g, status: R.statusOf(g) }))
      .sort((a, b) => a.title.localeCompare(b.title));
    await takeMac(mac);
    if (!games.length) { R.view.none('No scan yet. The server scans every night.'); return; }
    Promise.all([R.data.playlists(), R.data.playlistArt()]).then(([read, art]) => { own = read; ownArt = art; }, error => console.error(error))
      .then(() => { listsRead = true; tellLists(); });
    R.data.info().then(rows => { info = new Map(rows.map(r => [keyOf(r), r])); toFace(sortNow() === 'year' ? 'stood' : 'chosen'); }, error => console.error(error));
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
    refresh();
    // A link to a game's details opens with its panel over the page.
    R.view.open();
    if (helper) { watchPlay(); askServer(); readFull(); }
    if (asked && details) openGame(asked);
  }

  // A GAME SEARCH FOUND IS CHOSEN IN PLACE, by its key, as its link chooses
  // it when the page is read: its console's wall with the game on it. False
  // before the games are read, and for a game they lack, so Search follows
  // the link.
  R.found = key => {
    const g = games.find(x => keyOf(x) === key);
    if (!g) return false;
    choose(g.system, g);
    toFace('found');
    return true;
  };

  // The helper may be started or quit, an emulator installed or a download
  // ended, while the page is away: it is read again when the page is back, and
  // so are the saves a game just played may have changed.
  window.addEventListener('focus', () => { if (!games.length) return; cards.at = 0; look().then(() => { if (helper && !panelOpen()) readSaves(); }); });
  // The nightly scan may have saved while the page was away, so when it
  // last did is read again too, and the view told.
  window.addEventListener('focus', async () => {
    askServer();
    const row = await R.data.lastScan().catch(() => driveRow);
    if (row?.scanned_at === driveRow?.scanned_at) return;
    driveRow = row;
    toFace('saying');
  });
  // WHAT THE LIBRARY HANDS ITS VIEW, which draws the page and calls nothing
  // else: whether the owner is signed in; the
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
  // the view lists them. For drawing a
  // game: how it stands on this Mac, its one next move as words and what
  // does it, what is known about it, and whether the theme is dark, for its
  // logo. `said` is the page's words now; `key` a controller's button as
  // the one in use prints it; `pixels` marks a picture or clip to be drawn
  // with square pixels where it is made larger; `clipWait` is how long a game
  // is chosen before its clip plays; `loud` whether Sound is on and `sound`
  // one of the page's sounds made, by its name; `helper` whether
  // Rux Emu Helper answers. `front` is handed the view's face, which the
  // Library tells what has changed.
  // For Download: whether a game waits on its console's setup, what stands
  // in its way, `stop`, which asks before a download stops, `answer`, which
  // gives the page's words their answer by its place, and `rest`, what is
  // wrong on this Mac while nothing else is said. For Play: `launch`, its steps as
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
    front: f => { face = f; },
    stands: g => stands(g),
    next: g => nextOf(g),
    about: g => ({ facts: info.get(keyOf(g))?.facts ?? null, words: info.get(keyOf(g))?.description ?? '', note: g.notes?.note ?? '',
      played: [playedOf(g), carriedOf(g), versionOf(g)?.text].filter(Boolean).join(' · ') }),
    said: () => saying,
    answer: i => { const run = saying.answers[i]?.[1]; say(); run?.(); },
    rest: atRest,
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
    consoles: () => consoles().map(id => ({ id, name: R.systemName(id), state: stateOf(id), count: games.filter(g => g.system === id).length })),
    lists: () => own.map(p => ({ id: p.id, name: p.name, words: p.words ?? '', count: gamesIn(p).length })),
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
    // Every controller as the Controllers panel lists it, with how it stands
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
    options: optionsOf,
    over: () => Boolean(layer()),
    sorts: () => sortsNow().map(([id, words]) => ({ id, words, on: id === sortNow() })),
    sort: id => { sorting = id; },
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
