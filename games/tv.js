/* ==========================================================================
   tv.js — the Library in one layout, the face Games opens in
   --------------------------------------------------------------------------
   One page for a controller and a pointer alike. The playlists and the
   consoles stand in a row across the top. Under it the chosen game fills
   the page over its fan art: its facts, its logo, its description, when it
   was last played and its actions at the left, and at the right a screen
   with a moment in play and then its clip. Under the game is the wall, the
   chosen console's or playlist's games as rows of covers under its name
   and how many there are. The page scrolls: past the game, a band under
   the top row stands for it, its cover, its name and the same actions, so
   Play is never off the screen. One line at the foot is the page's place
   for words and, under it, what the buttons do while a controller or the
   keyboard is in use.

   A on a game this Mac lacks downloads it, a bar filling along its cover,
   and on one that is coming asks before it stops. Play shows its steps
   over the game's title screen, with what it asks answered by left, right
   and A, and while the game plays the screen says so and how to quit.

   It draws only what `R.library` hands it and changes nothing itself: the
   Library chooses, plays and downloads, and tells this face what changed.
   Games opens in it on every window. Where no helper answers, as on a
   phone, an iPad or a Mac whose helper is not running, the game has only
   its options, and a Mac is told so over the game's buttons with the move
   that starts one. B on the wall's first row goes to the three panes, and
   the button over their wall comes back. It stands under the site's header while the
   pointer or the keyboard is in use, and fills the window, over the
   header, while a controller is.

   The arrows choose a cover, and the page scrolls so it shows: to its top
   for a cover in the first row, else past the game. Up from the first row
   goes to the wall's head, Show, Sort and the console's settings, and up
   again to the top row, where left and right move over the playlists and
   consoles and A chooses one; down goes back a row and B to the covers. A
   trigger chooses the console before or after, a bumper the first game of
   the letter before or after, or three rows on where the wall is not A to
   Z, and A is the game's next move; the left stick pressed in turns Show,
   Select makes a favourite, X opens the game's saves in a panel at the
   right and Start its options in another, as a right-click on its cover
   does, Y opens the controllers in a third, the right stick scrolls and,
   pressed in, opens Search with the Library's keys under its field, and
   B on a lower row goes to the wall's top. The keyboard has the same
   moves: the arrow keys, Return, Esc, Q and E, [ and ], S, F, X, Y and M.
   Every part can be pressed: one press on a cover chooses it and two play
   it, and a cover held by the mouse is let go on its console to play it or
   on another cover of its playlist to take its place. A controller or the
   keyboard brings the hints and a key on each button, and the pointer
   takes them away and hides while a controller is in use. A move
   makes one of the Library's small sounds where Sound is on: its click
   where it chose something, its thud where it went back.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const $ = id => document.getElementById(id);
  const { el, nameOf } = R;
  const root = $('games-tv');
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keyOf = g => `${g.system}/${g.title}`;
  // The Library's hand, once the view is open, and whether it is.
  let L = null;
  let on = false;
  // Where the arrows are: on the wall's covers, in the wall's head, on the
  // part `headAt` names, or in the top row, on the place `topAt` counts to;
  // and whether the page is scrolled past the game, so the band stands for it.
  let zone = 'wall';
  let topAt = 0;
  let headAt = null;
  let banded = false;
  const page = $('games-tv-page');

  // The three panes stand still behind the view, so the focus stays in it,
  // and the site's header too while a controller is in use, when the view
  // is over it.
  function stand(shown) {
    root.hidden = !shown;
    $('main-content').inert = shown;
    document.querySelector('.rux--header').inert = shown && byPad;
  }

  // The wall's games, under Show and in Sort's order.
  const games = () => L.games();

  // THE KEYS. A controller's button is drawn as the controller in use
  // prints it, and as the keyboard's key for the same move while the
  // keyboard was used last or no controller is on.
  const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'a', ' ': 'a', Escape: 'b',
    q: 'lt', e: 'rt', '[': 'lb', ']': 'rb', f: 'select', x: 'x', y: 'y', s: 'l3', m: 'start' };
  const TYPED = { a: 'Return', b: 'Esc', x: 'X', y: 'Y', lt: 'Q', rt: 'E', lb: '[', rb: ']', l3: 'S', select: 'F', start: 'M' };
  // WHAT WAS USED LAST: a controller, the keyboard or the pointer. A
  // controller fills the window; a controller or the keyboard brings the
  // hints and a key on each button, and the pointer, which presses the
  // parts themselves, takes them away.
  let byPad = false;
  let pointing = true;
  const padOn = () => [...(navigator.getGamepads?.() ?? [])].some(Boolean);
  const cap = move => el('span', 'games-tv__key', byPad && padOn() ? L.key(move) : TYPED[move]);
  function used(what) {
    if ((what === 'pad') === byPad && (what === 'pointer') === pointing) return;
    byPad = what === 'pad';
    pointing = what === 'pointer';
    root.classList.toggle('games-tv--pad', byPad);
    root.classList.toggle('games-tv--point', pointing);
    stand(true);
    scrolled();
    said.acts = '';
    drawActs();
    drawPlay();
    drawHints();
    drawWall();
  }

  // THE TOP ROW, the playlists and then the consoles: a playlist its
  // picture and a console its drawing, each with its name while it is
  // chosen, under the pointer or under the arrows; a console this Mac is
  // not set up for is faded. It is drawn again only where its places or how
  // they stand have changed, and scrolled sideways so the one the arrows
  // are on, else the chosen one, shows.
  const said = { places: '', wall: '', head: '', acts: '', play: '', answers: '', asked: '' };
  const places = () => [...L.lists().map(p => ({ ...p, list: true })), ...(L.listNew().length ? [{ id: '', name: 'New playlist', make: true }] : []), ...L.consoles()];
  const isNow = p => (p.list ? p.id === L.list() : !L.list() && p.id === L.chosen());
  function drawPlaces() {
    const all = places();
    const key = JSON.stringify(all);
    const row = $('games-tv-places');
    if (key !== said.places) {
      said.places = key;
      row.replaceChildren(...all.map((p, i) => {
        // New playlist, after the last playlist, stands apart from the first console.
        const li = el('li', p.make ? 'games-tv__place-last' : '');
        const away = p.state === 'away';
        const b = el('button', `games-tv__place${away ? ' games-tv__place--away' : ''}`);
        b.type = 'button';
        b.tabIndex = -1;
        b.setAttribute('aria-label', `${p.name}${away ? ', not set up' : ''}`);
        if (p.list) b.append(L.listPicture(p.id));
        else if (p.make) { const mark = el('span', 'games-list__icon'); mark.append(iconOf('#i-add', '')); b.append(mark); }
        else {
          b.dataset.console = p.id;
          const art = el('img', 'games-tv__place-art');
          Object.assign(art, { src: `brand/consoles/${p.id}.png`, alt: '', decoding: 'async' });
          art.addEventListener('error', () => { art.remove(); b.classList.add('games-tv__place--word'); });
          b.append(art);
        }
        b.append(el('span', 'games-tv__place-name', p.name));
        b.addEventListener('click', () => { back(); toPlace(p, true); });
        li.append(b);
        return li;
      }));
    }
    root.classList.toggle('games-tv--top', zone !== 'wall');
    let shows = null;
    [...row.children].forEach((li, i) => {
      const at = zone === 'top' && i === topAt;
      li.firstChild.setAttribute('aria-pressed', String(isNow(all[i])));
      li.firstChild.classList.toggle('is-at', at);
      if (at || (!shows && zone !== 'top' && isNow(all[i]))) shows = li;
    });
    if (!shows) return;
    const from = shows.offsetLeft, to = from + shows.offsetWidth;
    if (from < row.scrollLeft) row.scrollLeft = from - shows.offsetWidth;
    else if (to > row.scrollLeft + row.clientWidth) row.scrollLeft = to + shows.offsetWidth - row.clientWidth;
  }

  // THE COVERS. A download's bar fills along its cover's foot.
  const fillOf = s => `${s.total ? Math.round(s.done / s.total * 100) : 0}%`;
  // How far each download has come, on its covers in place.
  function drawComing() {
    const all = new Map(games().map(g => [keyOf(g), g]));
    for (const b of root.querySelectorAll('.games-tv__cover')) {
      const fill = b.querySelector('.games-tv__bar-fill');
      const g = all.get(b.dataset.game);
      if (fill && g) fill.style.inlineSize = fillOf(L.stands(g));
    }
  }
  function coverItem(g) {
    const li = el('li');
    const b = el('button', 'games-tv__cover');
    b.type = 'button';
    b.tabIndex = -1;
    b.dataset.game = keyOf(g);
    // Where a game is, is known only where the helper answers.
    const here = ['held', 'arriving'].includes(L.stands(g).state);
    const marks = [g.notes?.favourite && 'favorite', g.notes?.finished && 'finished'].filter(Boolean);
    b.setAttribute('aria-label', [L.helper() ? `${nameOf(g)}, ${here ? 'on this Mac' : 'on the server'}` : nameOf(g), ...marks].join(', '));
    const art = R.cover(g, 'games-cover-art');
    // A bar along its foot fills as it downloads, empty while its console is set up first.
    const s = L.stands(g);
    if (s.state === 'arriving' || L.waits(g)) {
      const fill = el('span', 'games-tv__bar-fill');
      fill.style.inlineSize = fillOf(s);
      const bar = el('span', 'games-tv__bar');
      bar.append(fill);
      art.append(bar);
    }
    b.append(art);
    // A pointer's press chooses a cover where the page stands, and two play
    // it or download it, as its first button does.
    b.addEventListener('click', () => { back(); if (g !== L.game()) pick(g, { still: true }); });
    b.addEventListener('dblclick', () => { if (stage || panel || opts || ctl || asked()) return; back(); if (g !== L.game()) pick(g, { still: true }); L.next(g)[1]?.(); });
    // A right-click chooses the game and opens its options.
    b.addEventListener('contextmenu', e => { e.preventDefault(); if (stage || panel || opts || ctl) return; back(); if (g !== L.game()) pick(g, { still: true }); openOptions(); });
    li.append(b);
    return li;
  }
  // THE WALL, the chosen console's or playlist's games under Show, as rows
  // of covers under the game, each as wide as its own box, with what they
  // are and how many over them. It is built again only where its games
  // have changed.
  function drawWall() {
    const g = L.game();
    const all = games();
    const grid = $('games-tv-grid');
    const key = all.map(x => `${keyOf(x)} ${L.stands(x).state} ${L.waits(x)} ${Boolean(x.notes?.favourite)}`).join('\n');
    if (key !== said.wall) {
      said.wall = key;
      grid.replaceChildren(...all.map(coverItem));
    }
    for (const b of grid.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.game === keyOf(g)));
    const show = L.shows().find(s => s.on);
    const list = L.lists().find(p => p.id === L.list());
    $('games-tv-head-name').textContent = list ? list.name : L.consoles().find(c => c.id === L.chosen())?.name ?? '';
    $('games-tv-head-words').textContent = list?.words ?? '';
    $('games-tv-head-words').hidden = !list?.words;
    $('games-tv-count').textContent = [show.id !== 'all' ? show.words : '', all.length ? `${all.length} game${all.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
    const none = $('games-tv-none');
    // No favourites: the Library's words name its star, so the view names its own button.
    none.textContent = all.length ? '' : show.id !== 'favourite' ? show.none
      : `No favorites yet.${!L.owner() ? '' : pointing ? " Favorite in a game's options makes it one." : ` Press ${byPad && padOn() ? L.key('select') : TYPED.select} on a game to make it one.`}`;
    none.hidden = all.length > 0;
    drawHead();
  }
  // THE WALL'S HEAD, at its end: in a playlist Play next, which goes to its
  // first game not finished and plays it where it can; what the console's
  // emulator is busy with, and Set up where the console is not set up;
  // Show's three, the chosen one filled; Sort, which says the order the
  // wall stands in and turns to the next it offers; the emulator's
  // settings, which open its window; and, over a playlist, its options,
  // which open in the panel the game's do. Each is pressed by the pointer,
  // and by A where the arrows are on it.
  function headParts() {
    const e = L.emulator();
    const next = L.upNext();
    const sort = L.sorts().find(o => o.on);
    const list = L.lists().find(p => p.id === L.list());
    return { busy: e.busy ?? '', parts: [
      ...(next ? [{ id: 'next', words: 'Play next', run: () => playNext(next) }] : []),
      ...(e.away ? [{ id: 'setup', words: 'Set up', label: e.setUp, run: () => { L.sound('pick'); L.setUp(); } }] : []),
      ...L.shows().map(o => ({ id: `show-${o.id}`, words: o.words, on: o.on, run: still => toShow(o.id, still) })),
      { id: 'sort', words: `Sort: ${sort.words}`, run: still => sortOn(still) },
      ...(e.name ? [{ id: 'settings', icon: '#m-settings', label: e.settings, off: Boolean(e.busy), run: () => { L.sound('pick'); L.settings(); } }] : []),
      ...(list ? [{ id: 'more', icon: '#i-overflow-menu--vertical', label: `${list.name}, options`, run: () => openOptions(list.id) }] : []),
    ] };
  }
  function drawHead() {
    const { busy, parts } = headParts();
    const at = zone === 'head' ? (parts.find(p => p.id === headAt) ?? parts[0]).id : null;
    const key = JSON.stringify([busy, parts, at]);
    if (key === said.head) return;
    said.head = key;
    $('games-tv-tools').replaceChildren(...(busy ? [el('span', 'games-tv__tools-said', busy)] : []), ...parts.map(p => {
      const b = el('button', `games-tv__tool${p.icon ? ' games-tv__tool--icon' : ''}${p.id === at ? ' is-at' : ''}`);
      b.type = 'button';
      b.tabIndex = -1;
      b.disabled = Boolean(p.off);
      if (p.on !== undefined) b.setAttribute('aria-pressed', String(p.on));
      if (p.label) { b.title = p.label; b.setAttribute('aria-label', p.label); }
      b.append(p.icon ? iconOf(p.icon, 'games-tv__tool-icon') : el('span', '', p.words));
      // A pointer's press leaves the page where it stands.
      b.addEventListener('click', () => p.run(true));
      return b;
    }));
  }
  // In the wall's head: left and right move over its parts, A presses the
  // one the arrows are on, up goes to the top row, and down or B back to
  // the covers.
  function toHead(quiet = false) {
    if (!quiet) L.sound('pick');
    zone = 'head';
    headAt = headParts().parts.find(p => p.on)?.id ?? null;
    drawPlaces();
    drawHead();
    drawHints();
  }
  function toWall() {
    L.sound('drop');
    zone = 'wall';
    drawPlaces();
    drawHead();
    follow();
    drawHints();
  }
  function onHead(move) {
    const { parts } = headParts();
    const at = Math.max(0, parts.findIndex(p => p.id === headAt));
    if (move === 'left' || move === 'right') turn(at, parts.length, move, to => { headAt = parts[to].id; drawHead(); });
    else if (move === 'a') { if (parts[at].off) L.sound('no'); else parts[at].run(false); }
    else if (move === 'up') toTop();
    else if (move === 'down' || move === 'b') toWall();
  }
  // A pointer's press on a cover, a place or an action puts the arrows back on the covers.
  function back() {
    if (zone === 'wall') return;
    zone = 'wall';
    drawPlaces();
    drawHead();
  }
  // Play next: the game chosen, and played where its move is Play.
  function playNext(g) {
    back();
    pick(g);
    const [words, run] = L.next(g);
    if (words === 'Play') run?.();
  }
  // The chosen game's cover on the wall, and whether it is under the first row.
  const coverAt = () => $('games-tv-grid').querySelector('[aria-pressed="true"]')?.parentElement ?? null;
  const low = () => { const at = coverAt(); return Boolean(at) && at.offsetTop > at.parentElement.firstElementChild.offsetTop; };
  // How far the page scrolls before the wall's head meets the band.
  const past = () => $('games-tv-hero').offsetHeight - $('games-tv-places').offsetHeight - $('games-tv-band').offsetHeight;
  // THE PAGE SCROLLED SO THE CHOSEN COVER SHOWS: to its top for a cover in
  // the first row, where the game stands whole, else past the game, so the
  // band stands for it, and from there only as far as the cover needs. The
  // browser times that scroll, which Carbon has no curve for.
  function follow(jump = false) {
    const at = coverAt();
    let to = 0;
    if (at && low()) {
      const r = at.getBoundingClientRect();
      const top = r.top - page.getBoundingClientRect().top + page.scrollTop;
      const gap = r.height * 0.12;
      const head = $('games-tv-places').offsetHeight + $('games-tv-band').offsetHeight;
      const least = Math.max(past(), top + r.height + gap + $('games-tv-foot').offsetHeight - page.clientHeight);
      to = Math.min(Math.max(page.scrollTop, least), top - head - gap);
    }
    if (Math.abs(to - page.scrollTop) < 1) return;
    page.scrollTo({ top: to, behavior: jump || calm() ? 'auto' : 'smooth' });
  }
  // Past the game's own actions the band is in, and the clip waits.
  function scrolled() {
    if (!on) return;
    root.classList.toggle('games-tv--scrolled', page.scrollTop > 1);
    const now = page.scrollTop > past() - $('games-tv-band').offsetHeight;
    if (now === banded) return;
    banded = now;
    root.classList.toggle('games-tv--band', banded);
    $('games-tv-band').inert = !banded;
    if (banded) stopClip(); else if (shown && !stage && !panel && !opts && !ctl) waitClip(shown);
  }
  page.addEventListener('scroll', scrolled, { passive: true });
  // An arrow on the wall: the cover before or after, or the one nearest
  // above or below; up from the first row goes to the wall's head, and up
  // from there to the top row.
  function toTop() {
    L.sound('pick');
    zone = 'top';
    topAt = Math.max(0, places().findIndex(isNow));
    drawPlaces();
    drawHead();
    drawHints();
  }
  function onWall(move) {
    const all = games();
    const items = [...$('games-tv-grid').children];
    const at = all.indexOf(L.game());
    if (at < 0) { if (move === 'up') toHead(); else if (all.length) pick(all[0]); return; }
    if (move === 'left' || move === 'right') { const to = all[at + (move === 'right' ? 1 : -1)]; if (to) pick(to); return; }
    const tops = [...new Set(items.map(li => li.offsetTop))].sort((a, b) => a - b);
    const row = tops.indexOf(items[at].offsetTop) + (move === 'down' ? 1 : -1);
    if (row < 0) { toHead(); return; }
    if (row >= tops.length) return;
    const middle = li => li.offsetLeft + li.offsetWidth / 2;
    let to = -1;
    items.forEach((li, i) => { if (li.offsetTop === tops[row] && (to < 0 || Math.abs(middle(li) - middle(items[at])) < Math.abs(middle(items[to]) - middle(items[at])))) to = i; });
    pick(all[to]);
  }
  // In the top row: left and right move over its places, A chooses the one
  // the arrows are on, down goes to the wall's head and B back to the covers.
  function onTop(move) {
    const all = places();
    if (move === 'left' || move === 'right') turn(topAt, all.length, move, to => { topAt = to; drawPlaces(); });
    else if (move === 'a' && all[topAt].make) toPlace(all[topAt]);
    else if (move === 'a') { zone = 'wall'; toPlace(all[topAt]); drawPlaces(); drawHead(); drawHints(); }
    else if (move === 'down') toHead(true);
    else if (move === 'b') toWall();
  }

  // A PICTURE TAKES ITS PLACE ONCE IT HAS LOADED, over the one before it,
  // which goes when the new one is in: on Carbon's moderate-02 productive
  // entrance, or at once where motion is reduced. With no picture the
  // place is emptied.
  function settle(place, next = null) {
    const old = [...place.children].filter(n => n !== next);
    if (!next || calm()) { for (const n of old) n.remove(); return; }
    next.animate({ opacity: [0, 1] }, { duration: 240, easing: 'cubic-bezier(0, 0, 0.38, 0.9)' }).finished
      .then(() => { for (const n of old) n.remove(); }, () => { for (const n of old) n.remove(); });
  }
  // A picture waits in its place, unseen, so it is measured there when it loads.
  function wait(place, img, g, cls) {
    img.className = `${cls} games-tv__waiting`;
    img.addEventListener('load', () => {
      if (shown !== g) { img.remove(); return; }
      img.classList.remove('games-tv__waiting');
      settle(place, img);
    }, { once: true });
    place.append(img);
  }

  // THE GAME: its fan art behind it; its logo, or its name in words where
  // it has none, its place empty until one is known; and in its screen a
  // moment in play, then, once the game has been chosen a while and while
  // the page is not scrolled past it, its clip, with sound where Sound is
  // on and Chrome lets it play so. The band has its cover, its logo, its
  // name in words until then, and its facts.
  let shown = null;
  let clipTimer = 0;
  function stopClip() {
    clearTimeout(clipTimer);
    const screen = $('games-tv-screen');
    screen.classList.remove('games-tv__screen--clip');
    const video = screen.querySelector('video');
    if (!video) return;
    video.pause();
    URL.revokeObjectURL(video.src);
    video.remove();
  }
  function waitClip(g) {
    if (calm() || document.hidden || banded) return;
    clipTimer = setTimeout(async () => {
      const url = await R.clip(g).catch(error => { console.error(error); return null; });
      if (!url) return;
      if (shown !== g || !on) { URL.revokeObjectURL(url); return; }
      const video = L.pixels(el('video', 'games-tv__shot'), g.system);
      Object.assign(video, { loop: true, playsInline: true, muted: !L.loud(), src: url });
      video.addEventListener('playing', () => $('games-tv-screen').classList.add('games-tv__screen--clip'), { once: true });
      $('games-tv-screen').append(video);
      // Chrome plays a clip with sound only once the page has been pressed.
      video.play().catch(() => { video.muted = true; return video.play(); }).catch(() => { /* a clip Chrome will not play leaves the screenshot */ });
    }, L.clipWait);
  }
  function drawLogo() {
    const g = L.game();
    const place = $('games-tv-name');
    const words = () => { if (shown === g) place.replaceChildren(el('span', 'games-tv__title', nameOf(g))); };
    const logo = R.logo(g, words, L.dark());
    logo.className = 'games-tv__logo';
    logo.addEventListener('load', () => {
      if (shown !== g) return;
      place.replaceChildren(logo);
      // The band's is the same picture, in place of the name in words.
      $('games-tv-band-name').replaceChildren(Object.assign(logo.cloneNode(), { className: 'games-tv__band-logo', alt: nameOf(g) }));
    }, { once: true });
  }
  function drawGame() {
    const g = L.game();
    const { facts, words, played } = L.about(g);
    $('games-tv-facts').textContent = [facts?.genre, facts?.year, R.playersOf(facts)].filter(Boolean).join(' · ');
    $('games-tv-words').textContent = words;
    $('games-tv-played').textContent = played;
    $('games-tv-band-facts').textContent = $('games-tv-facts').textContent;
    if (shown === g) return;
    shown = g;
    $('games-tv-name').replaceChildren();
    $('games-tv-band-name').replaceChildren(el('span', 'games-tv__band-title', nameOf(g)));
    $('games-tv-band-cover').replaceChildren(R.cover(g, 'games-cover-art'));
    drawLogo();
    const back = $('games-tv-back');
    wait(back, L.pixels(R.backdrop(g, () => { if (shown === g) settle(back); }), g.system), g, 'games-tv__art');
    stopClip();
    const screen = $('games-tv-screen');
    wait(screen, L.pixels(R.screen(g, () => { if (shown === g) settle(screen); }), g.system), g, 'games-tv__shot');
    waitClip(g);
  }
  // A logo's black is drawn white on a dark theme, so it is drawn again when the theme changes.
  new MutationObserver(() => { if (on) drawLogo(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // THE THREE ACTIONS, under the game and in the band alike, each with its
  // button: the game's next move, Play or
  // Download with its size; Saves with how many, greyed where there is none
  // to choose; and the controllers, Ready or Needs a fix, greyed where none
  // is on. They are drawn again only where one has changed, so a press is
  // never lost to a download's count. Where no helper answers the game has
  // only its options, and over them a Mac at a desk is told why, with the
  // move that brings a helper.
  let noticed = null;
  function drawActs() {
    const g = L.game();
    const mac = L.helper();
    const why = L.notice();
    if (why !== noticed) {
      noticed = why;
      $('games-tv-notice').replaceChildren(...(why ? [L.noticeBox()] : []));
      $('games-tv-notice').hidden = !why;
    }
    const [words, run] = L.next(g);
    const saves = mac ? L.saves(g) : null;
    const players = mac ? L.players() : [];
    const pads = !players.length ? ['off', 'No controller'] : players.some(p => p.words === 'Fix') ? ['warn', 'Needs a fix'] : ['ok', 'Ready'];
    // A on a game that is coming stops it, after asking.
    const coming = L.stands(g).state === 'arriving';
    const note = L.note(g);
    const all = [...(mac ? [['a', words, !run && !coming, 'main'], ['x', saves.count ? `Saves · ${saves.count}` : 'Saves', saves.off, ''], ['y', pads[1], false, pads[0]]] : []), ['start', 'Options', false, 'more']];
    const key = JSON.stringify([all, note, byPad && padOn() && L.key('a')]);
    if (key === said.acts) return;
    said.acts = key;
    const made = () => [...all.map(([move, label, off, kind]) => {
      const b = el('button', `games-tv__act${kind === 'main' ? ' games-tv__act--main' : ''}`);
      b.type = 'button';
      b.tabIndex = -1;
      b.disabled = off;
      b.append(cap(move));
      // Options is its icon, named for what it opens.
      if (kind === 'more') { b.setAttribute('aria-label', label); b.title = label; b.append(iconOf('#i-overflow-menu--vertical', 'games-tv__act-icon')); }
      else {
        if (kind && kind !== 'main') b.append(el('span', `games-tv__dot games-tv__dot--${kind}`));
        b.append(el('span', 'games-tv__act-words', label));
      }
      b.addEventListener('click', () => { back(); go(move); });
      return b;
    }), el('span', 'games-tv__act-note', note)];
    $('games-tv-acts').replaceChildren(...made());
    $('games-tv-band-acts').replaceChildren(...made());
  }

  // THE LINE FOR WORDS, the page's own: what a move is doing, what it did
  // or why it failed, with its answers to press, and while nothing is said,
  // what is wrong at rest. A question is answered with left, right and A,
  // its first answer chosen, which B gives too. While a game opens or
  // plays, the words that say so are the screen's own.
  const asked = () => { const s = L.said(); return Boolean(s.text) && s.answers.length > 0 && !s.plain; };
  let askAt = 0;
  function drawSaid() {
    const { text, bad, answers, plain } = L.said();
    const hush = Boolean(stage) && plain && answers.length > 0;
    const words = hush ? '' : text || L.rest();
    if (!asked()) said.asked = '';
    else if (said.asked !== text) { said.asked = text; askAt = 0; }
    const box = $('games-tv-said');
    box.classList.toggle('games-tv__said--bad', Boolean(text) && bad);
    box.replaceChildren(...(!words ? [] : [el('span', 'games-tv__said-words', words), ...(hush ? [] : answers).map(([label], i) => {
      const b = el('button', 'games-tv__answer', label);
      b.type = 'button';
      b.tabIndex = -1;
      if (asked()) b.setAttribute('aria-pressed', String(i === askAt));
      b.addEventListener('click', () => L.answer(i));
      return b;
    })]));
  }
  // One of a row or a list chosen with an arrow, by its place, with a
  // click where there was one to go to.
  function turn(at, n, move, set) {
    const to = Math.max(0, Math.min(n - 1, at + (move === 'right' || move === 'down' ? 1 : -1)));
    if (to === at) return;
    L.sound('pick');
    set(to);
  }
  function onAsked(move) {
    const n = L.said().answers.length;
    if (move === 'left' || move === 'right') turn(askAt, n, move, to => { askAt = to; drawSaid(); });
    else if (move === 'a') L.answer(askAt);
    else if (move === 'b') { L.sound('drop'); L.answer(0); }
  }

  // PLAY AND THE GAME PLAYING, over the view and under its line for words:
  // the game's title screen behind, and over it Play's checklist in the
  // Library's words, a step a row, with why Play asks or stopped in the
  // view's largest words and its answers; then, while the game plays, its
  // name, how a controller quits it, and Stop for the keyboard or the
  // pointer. An answer is chosen with left and right, the last one first,
  // and pressed with A; B closes once Play has asked or stopped.
  const STEP_MARK = { done: '#i-checkmark--filled', failed: '#i-error--filled', ask: '#i-warning--alt-inverted--filled', wait: '#i-circle-dash' };
  const SVG = 'http://www.w3.org/2000/svg';
  // One of the page's icons, by its id.
  function iconOf(href, cls) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', cls);
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(SVG, 'use');
    use.setAttribute('href', href);
    svg.append(use);
    return svg;
  }
  // A step under way turns, as Carbon's small loading does.
  const markOf = how => (how === 'going' ? el('span', 'games-tv__step-mark games-tv__step-mark--going') : iconOf(STEP_MARK[how], `games-tv__step-mark games-tv__step-mark--${how}`));
  // What is over the view: Play's checklist, `at`, or the game playing, `now`.
  let stage = null;
  // How Play stands once it waits on an answer, when B closes it.
  const STOPPED = new Set(['ask', 'failed']);
  let playFor = null;
  let answerAt = 0;
  function drawPlay() {
    const at = L.launch();
    const now = at ? null : L.playing();
    const was = stage;
    stage = at || now ? { at, now } : null;
    $('games-tv-play').hidden = !stage;
    if (!stage) {
      if (!was) return;
      playFor = null;
      said.play = said.answers = '';
      $('games-tv-play-back').replaceChildren();
      drawSaid();
      drawHints();
      if (shown) waitClip(shown);
      return;
    }
    if (!was) stopClip();
    const g = at ? L.game() : now.game;
    if (g !== playFor) {
      playFor = g;
      const back = $('games-tv-play-back');
      back.replaceChildren();
      if (g) {
        const img = L.pixels(R.titleScreen(g), g.system);
        img.classList.add('games-tv__play-art');
        back.append(img);
      }
    }
    const answers = at ? at.answers : ['Stop'];
    const key = JSON.stringify([at, now && [now.name, now.quit], byPad && padOn()]);
    if (key !== said.play) {
      said.play = key;
      if (JSON.stringify(answers) !== said.answers) { said.answers = JSON.stringify(answers); answerAt = answers.length - 1; }
      $('games-tv-play-label').textContent = !at || at.state === 'done' ? 'Playing' : at.state === 'failed' ? 'Did not start' : 'Starting';
      $('games-tv-play-name').textContent = at ? at.name : now.name;
      $('games-tv-steps').replaceChildren(...(at ? at.steps : []).map(({ how, words }) => {
        const li = el('li', `games-tv__step games-tv__step--${how}`);
        li.append(markOf(how), el('span', '', words));
        return li;
      }));
      $('games-tv-play-note').textContent = at ? at.note : now.quit;
      $('games-tv-play-answers').replaceChildren(...answers.map((label, i) => {
        const b = el('button', 'games-tv__answer games-tv__answer--play');
        b.type = 'button';
        b.tabIndex = -1;
        // Stop is the keyboard's and the pointer's: a controller plays the game.
        if (!at && !(byPad && padOn())) b.append(cap('a'));
        b.append(el('span', '', label));
        b.addEventListener('click', () => { if (at) L.answerPlay(i); else now.stop(); });
        return b;
      }));
    }
    if (at) [...$('games-tv-play-answers').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === answerAt)));
    drawSaid();
    drawHints();
  }
  function onStage(move) {
    const at = L.launch();
    if (!at) { if (move === 'a') L.playing()?.stop(); return; }
    const n = at.answers.length;
    if (n && (move === 'left' || move === 'right')) turn(answerAt, n, move, to => { answerAt = to; drawPlay(); });
    else if (n && move === 'a') L.answerPlay(answerAt);
    else if (move === 'b' && STOPPED.has(at.state)) { L.sound('drop'); L.endPlay(); }
  }

  // A NAME TYPED in a panel's row: a field with what stands in it, all of
  // it chosen until a letter is typed, which takes its place. The Mac's
  // keyboard types in the field, Return keeping it and Esc putting it back,
  // with Keep and Cancel for the pointer. A controller has keys under the
  // field, the Library's letters and numbers and then Shift, Space, Delete
  // and Keep: the stick moves over them and A types the one it is on, X
  // takes a letter off, Y is a space, Start keeps and B puts it back. A
  // first letter is a capital and Shift turns the next one; the press that
  // brings the keys only shows them. `edit` is what is typed, whether all
  // of it is chosen, whether the next letter is a capital, and the key it
  // is on, by its row and its place there.
  const ACROSS = 9;
  const LAST = [['shift', 'Shift', 2], ['space', 'Space', 3], ['delete', 'Delete', 2], ['keep', 'Keep', 2]];
  let rowsOfKeys = null;
  function board() {
    rowsOfKeys ??= [...Array.from({ length: Math.ceil(L.letters.length / ACROSS) }, (_, r) => L.letters.slice(r * ACROSS, (r + 1) * ACROSS).map((id, c) => ({ id, c, w: 1 }))),
      LAST.reduce((row, [id, words, w]) => [...row, { id, words, w, c: row.reduce((n, k) => n + k.w, 0) }], [])];
    return rowsOfKeys;
  }
  const typingOf = was => ({ typed: was, whole: true, caps: true, at: [0, 0] });
  function typeBox(typing, edit, tell, kind = '') {
    const box = el('div', `games-tv__row-ask${kind ? ` games-tv__row-ask--${kind}` : ''}`);
    const field = el('input', 'rux--text-input rux--layout--size-lg games-tv__row-field');
    Object.assign(field, { type: 'text', maxLength: typing.max, value: edit.typed, placeholder: typing.hint });
    field.setAttribute('aria-label', typing.label);
    field.addEventListener('input', () => Object.assign(edit, { typed: field.value, whole: false, caps: !field.value }));
    field.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      used('keys');
      tell(e.key === 'Enter' ? 'keep' : 'b');
    });
    const keys = el('div', 'games-tv__letters');
    keys.setAttribute('aria-hidden', 'true');
    board().forEach((row, r) => keys.append(...row.map((k, i) => el('span',
      `games-tv__letter${k.w > 1 ? ` games-tv__letter--${k.w}` : ''}${r === edit.at[0] && i === edit.at[1] ? ' is-at' : ''}${k.id === 'shift' && edit.caps ? ' is-on' : ''}`,
      k.words ?? (edit.caps ? k.id : k.id.toLowerCase())))));
    const answers = el('div', 'games-tv__row-answers games-tv__row-answers--typed');
    answers.append(...[['Keep', 'keep'], ['Cancel', 'b']].map(([label, move]) => {
      const b = el('button', 'games-tv__answer', label);
      Object.assign(b, { type: 'button', tabIndex: -1 });
      b.addEventListener('click', () => { used('pointer'); tell(move); });
      return b;
    }));
    box.append(el('p', 'games-tv__row-asks', typing.label), field, keys, answers);
    return box;
  }
  // What a move does to what is typed: `keep` and `b` end it, and are a
  // field's own Return and Esc too; any other is a controller's, over the keys.
  function typeMove(typing, edit, move) {
    if (move === 'keep' || move === 'b') return move;
    if (move === 'start') return 'keep';
    const rows = board();
    const [r, i] = edit.at;
    const key = rows[r][i];
    const put = text => Object.assign(edit, { typed: text, whole: false });
    const type = letter => {
      const stands = edit.whole ? '' : edit.typed;
      if (stands.length >= typing.max) { L.sound('no'); return; }
      L.sound('pick');
      put(stands + letter);
      edit.caps = false;
    };
    const takeOff = () => { L.sound('drop'); put(edit.whole ? '' : edit.typed.slice(0, -1)); edit.caps = !edit.typed; };
    if (move === 'x') takeOff();
    else if (move === 'y') type(' ');
    else if (move === 'left' || move === 'right') turn(i, rows[r].length, move, to => { edit.at = [r, to]; });
    else if (move === 'up' || move === 'down') {
      const row = rows[r + (move === 'down' ? 1 : -1)];
      if (!row) return null;
      // The key over or under the middle of this one.
      const middle = key.c + (key.w - 1) / 2;
      L.sound('pick');
      edit.at = [rows.indexOf(row), row.findIndex(k => middle >= k.c && middle < k.c + k.w)];
    } else if (move === 'a') {
      if (key.id === 'keep') return 'keep';
      if (key.id === 'shift') { L.sound('pick'); edit.caps = !edit.caps; }
      else if (key.id === 'delete') takeOff();
      else type(key.id === 'space' ? ' ' : edit.caps ? key.id : key.id.toLowerCase());
    }
    return null;
  }
  // The field is typed in at once and from its end, and all of it stands
  // chosen until a letter is typed. One that goes while it is typed in, or
  // whose panel closes, gives the keys back to the view.
  function tendField(list, edit, typedIn) {
    const field = list.querySelector('.games-tv__row-field');
    if (!field || !edit) { if (typedIn) root.focus({ preventScroll: true }); return; }
    field.focus({ preventScroll: true });
    if (edit.whole) field.select(); else field.setSelectionRange(field.value.length, field.value.length);
    field.closest('li').scrollIntoView({ block: 'nearest' });
  }

  // SAVES, a panel at the right, over the view and under Play's screen:
  // the game's saves as the Library lists them, Start a new save first and
  // the one in use marked, each over its own note, a Pokémon game's trainer
  // and when it was last played, then Add a save from a file, which opens
  // this Mac's own window for one, and the saves in the bin, each with the
  // day it goes. Up and down choose a row. A on a row that is one move
  // makes it, and on a save opens what its menu offers: Use this save;
  // Rename and its note, each a name typed under the save; Duplicate; Earlier
  // copies, a list by when each was saved, where A brings one back as a
  // new save; Download; and Delete, which is asked first with Keep it
  // chosen. One in the bin has Bring back. B goes back a step and then
  // closes, as X does. It opens on the save in use, so a second press
  // starts nothing, and closes itself where the Library's Saves would,
  // once nothing in it can be chosen.
  // `panel` is the row it is on, by its id and its place; the option it is
  // on in that row's list, or -1; whether Delete is asked and chosen;
  // `edit`, what is typed while a field is open; and `copies`, the earlier
  // copies once read and the one it is on, while their list is open.
  let panel = null;
  const pressable = r => Boolean(r.run) || r.acts.length > 0;
  function savesAt() {
    const all = L.saveRows(L.game());
    const rows = [...all.filter(r => r.new), ...all.filter(r => !r.new)];
    const can = rows.filter(pressable);
    const at = can.find(r => r.id === panel.at) ?? (panel.at === null ? can.find(r => !r.new) : null) ?? can[Math.min(panel.place, can.length - 1)] ?? null;
    Object.assign(panel, { at: at?.id ?? null, place: Math.max(0, can.indexOf(at)) });
    return { rows, can, at };
  }
  function drawSaves() {
    const g = L.game();
    const saves = panel && L.saves(g);
    if (panel && saves.off && !saves.moving) {
      panel = null;
      drawHints();
      if (shown) waitClip(shown);
    }
    $('games-tv-saves').hidden = !panel;
    const typed = $('games-tv-saves-list').contains(document.activeElement);
    if (!panel) { tendField($('games-tv-saves-list'), null, typed); return; }
    $('games-tv-saves-of').textContent = nameOf(g);
    const { rows, at } = savesAt();
    const press = change => () => { used('pointer'); Object.assign(panel, change); onSaves('a'); };
    $('games-tv-saves-list').replaceChildren(...rows.map(r => {
      const li = el('li', `games-tv__row${r === at ? ' is-at' : ''}`);
      const box = el(pressable(r) ? 'button' : 'div', 'games-tv__row-go');
      if (pressable(r)) {
        Object.assign(box, { type: 'button', tabIndex: -1 });
        box.addEventListener('click', press({ at: r.id, act: -1, ask: false, edit: null, copies: null }));
      }
      const mark = r.icon ? iconOf(r.icon, 'games-tv__row-mark') : saves.pic ? Object.assign(el('img', 'games-tv__row-mark'), { src: saves.pic, alt: '', decoding: 'async' }) : el('span', 'games-tv__row-mark');
      const name = el('span', 'games-tv__row-name', r.name);
      if (r.on) name.append(el('span', 'games-tv__row-tag', 'In use'));
      const words = el('span', 'games-tv__row-words');
      words.append(name, ...[r.own, r.trainer, r.note].filter(Boolean).map(line => el('span', 'games-tv__row-note', line)));
      box.append(mark, words);
      li.append(box);
      if (r !== at || panel.act < 0) return li;
      const act = r.acts[panel.act];
      if (panel.edit) { li.append(typeBox(act.type(), panel.edit, onSaves)); return li; }
      if (panel.copies) {
        const { rows: copies, at: on } = panel.copies;
        if (!copies?.length) { li.append(el('p', 'games-tv__row-none', copies ? 'No earlier copies' : 'Reading its earlier copies…')); return li; }
        const list = el('ol', 'games-tv__row-acts');
        list.setAttribute('aria-label', `Earlier copies of ${r.name}`);
        list.append(...copies.map((k, i) => {
          const b = el('button', `games-tv__row-act${i === on ? ' is-at' : ''}`, k.words);
          Object.assign(b, { type: 'button', tabIndex: -1 });
          if (k.off) b.setAttribute('aria-disabled', 'true');
          b.addEventListener('click', press({ copies: { rows: copies, at: i } }));
          const item = el('li');
          item.append(b);
          return item;
        }));
        li.append(list);
        return li;
      }
      if (panel.ask) {
        const ask = el('div', 'games-tv__row-ask');
        ask.setAttribute('role', 'alert');
        const answers = el('div', 'games-tv__row-answers');
        answers.append(...['Keep it', 'Delete'].map((label, i) => {
          const b = el('button', 'games-tv__answer', label);
          Object.assign(b, { type: 'button', tabIndex: -1 });
          b.setAttribute('aria-pressed', String(panel.yes === Boolean(i)));
          b.addEventListener('click', press({ yes: Boolean(i) }));
          return b;
        }));
        ask.append(el('p', 'games-tv__row-asks', `Delete ${r.name}? ${act.ask}`), answers);
        li.append(ask);
        return li;
      }
      const list = el('ol', 'games-tv__row-acts');
      list.append(...r.acts.map((a, i) => {
        const b = el('button', `games-tv__row-act${a === act ? ' is-at' : ''}${a.ask ? ' games-tv__row-act--danger' : ''}`, a.words);
        Object.assign(b, { type: 'button', tabIndex: -1 });
        if (a.off) b.setAttribute('aria-disabled', 'true');
        b.addEventListener('click', press({ act: i }));
        const item = el('li');
        item.append(b);
        return item;
      }));
      li.append(list);
      return li;
    }));
    $('games-tv-saves-list').querySelector('.is-at')?.scrollIntoView({ block: 'nearest' });
    tendField($('games-tv-saves-list'), panel.edit, typed);
  }
  function openSaves() {
    if (L.saves(L.game()).off) return;
    L.sound('pick');
    panel = { at: null, place: 0, act: -1, ask: false, yes: false, edit: null, copies: null };
    stopClip();
    drawSaves();
    drawHints();
  }
  function closeSaves() {
    L.sound('drop');
    panel = null;
    drawSaves();
    drawHints();
    if (shown) waitClip(shown);
  }
  for (const id of ['games-tv-saves-shade', 'games-tv-saves-close']) $(id).addEventListener('click', () => { if (panel) closeSaves(); });
  function onSaves(move) {
    const { can, at } = savesAt();
    const again = change => { Object.assign(panel, change); drawSaves(); drawHints(); };
    if (panel.edit) {
      const typing = at.acts[panel.act].type();
      const did = typeMove(typing, panel.edit, move);
      if (did === 'keep') {
        const text = panel.edit.typed;
        again({ edit: null });
        // What was kept is told at the save's row; nothing changed leaves its options open.
        if (typing.keep(text)) again({ act: -1 });
      } else if (did === 'b') { L.sound('drop'); again({ edit: null }); }
      else again({});
    } else if (move === 'x') closeSaves();
    else if (panel.copies) {
      const { rows } = panel.copies;
      if ((move === 'up' || move === 'down') && rows?.length) turn(panel.copies.at, rows.length, move, to => again({ copies: { rows, at: to } }));
      else if (move === 'a' && rows?.length) {
        const copy = rows[panel.copies.at];
        if (copy.off) L.sound('no'); else { again({ act: -1, copies: null }); copy.run(); }
      } else if (move === 'b') { L.sound('drop'); again({ copies: null }); }
    } else if (panel.ask) {
      if (move === 'left' || move === 'right') turn(Number(panel.yes), 2, move, to => again({ yes: Boolean(to) }));
      else if (move === 'a' && panel.yes) { const act = at.acts[panel.act]; again({ act: -1, ask: false, yes: false }); act.run(); }
      else if (move === 'a' || move === 'b') { L.sound('drop'); again({ ask: false, yes: false }); }
    } else if (panel.act >= 0) {
      const act = at.acts[panel.act];
      if (move === 'up' || move === 'down') turn(panel.act, at.acts.length, move, to => again({ act: to }));
      else if (move === 'a' && act.off) L.sound('no');
      else if (move === 'a' && act.ask) { L.sound('pick'); again({ ask: true, yes: false }); }
      else if (move === 'a' && act.type) { L.sound('pick'); again({ edit: typingOf(act.type().was) }); }
      else if (move === 'a' && act.list) {
        L.sound('pick');
        const fetched = { rows: null, at: 0 };
        again({ copies: fetched });
        // Where they could not be read the Library says so, and the options stand again.
        act.list().then(rows => { if (panel?.copies !== fetched) return; if (rows) { fetched.rows = rows; again({}); } else again({ copies: null }); });
      } else if (move === 'a') { again({ act: -1 }); act.run(); }
      else if (move === 'b') { L.sound('drop'); again({ act: -1 }); }
    } else if (move === 'up' || move === 'down') turn(can.indexOf(at), can.length, move, to => again({ at: can[to].id }));
    else if (move === 'a' && at?.run) { if (at.off) L.sound('no'); else at.run(); }
    else if (move === 'a' && at) { L.sound('pick'); again({ act: 0 }); }
    else if (move === 'b') closeSaves();
  }

  // THE CONTROLLERS, a panel at the right as Saves is, headed by the
  // chosen game's console: every controller the account keeps, on or off,
  // each over its place in the order, the player it plays as and its
  // battery, and one that plays over how it stands for that console, Ready,
  // New, or Needs a fix and why. Up and down choose a row, and A opens its
  // options: Buttons, which opens the controller's map over the page, where
  // a press only lights its place and B held closes it; Fix it where it
  // needs one; and the owner's, Rename, a name typed under the controller,
  // its place, First to Fourth, the one it has ticked, and Same as another
  // or Its own controller, a space between the three. B goes back a step
  // and then closes, as Y does. `ctl` is its rows, the row it is on, by
  // its id and its place, the option it is on in that row, by its id, or
  // null, and what is typed for its name.
  let ctl = null;
  let handing = 0;
  async function readControllers() {
    const turn = ++handing;
    const rows = await L.pads().catch(error => { console.error(error); return []; });
    if (turn !== handing || !ctl) return;
    Object.assign(ctl, { rows, read: true });
    drawControllers();
    drawHints();
  }
  function controllerAt() {
    const at = ctl.rows.find(r => r.id === ctl.at) ?? ctl.rows[Math.min(ctl.place, ctl.rows.length - 1)] ?? null;
    Object.assign(ctl, { at: at?.id ?? null, place: Math.max(0, ctl.rows.indexOf(at)) });
    if (!at?.acts.some(a => a.id === ctl.act)) Object.assign(ctl, { act: null, edit: null });
    return at;
  }
  function drawControllers() {
    $('games-tv-pads').hidden = !ctl;
    const typedIn = $('games-tv-pads-list').contains(document.activeElement);
    if (!ctl) { tendField($('games-tv-pads-list'), null, typedIn); return; }
    $('games-tv-pads-of').textContent = L.padsFor();
    const at = controllerAt();
    const press = change => () => { used('pointer'); Object.assign(ctl, change); onControllers('a'); };
    const rows = ctl.rows.map(r => {
      const li = el('li', `games-tv__row${r === at ? ' is-at' : ''}`);
      const box = el(r.acts.length ? 'button' : 'div', 'games-tv__row-go');
      if (r.acts.length) {
        Object.assign(box, { type: 'button', tabIndex: -1 });
        box.addEventListener('click', press({ at: r.id, act: null, edit: null }));
      }
      const words = el('span', 'games-tv__row-words');
      words.append(el('span', 'games-tv__row-name', r.name), el('span', 'games-tv__row-note', r.said));
      if (r.status) {
        const state = el('span', 'games-tv__row-note games-tv__row-state');
        state.append(el('span', `games-tv__dot games-tv__dot--${r.kind}`), [r.status, r.why].filter(Boolean).join(': '));
        words.append(state);
      }
      box.append(iconOf('#i-game--console', 'games-tv__row-mark'), words);
      li.append(box);
      if (r !== at || !ctl.act) return li;
      if (ctl.edit) { li.append(typeBox(r.acts.find(a => a.id === ctl.act).type(), ctl.edit, onControllers)); return li; }
      const list = el('ol', 'games-tv__row-acts');
      list.append(...r.acts.map((a, i) => {
        const b = el('button', `games-tv__row-act${a.id === ctl.act ? ' is-at' : ''}`, a.words);
        Object.assign(b, { type: 'button', tabIndex: -1 });
        if (a.on !== undefined) { b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(a.on)); }
        if (a.on) b.append(iconOf('#i-checkmark', 'games-tv__row-tick'));
        b.addEventListener('click', press({ act: a.id }));
        const item = el('li', i && r.acts[i - 1].group !== a.group ? 'games-tv__row-gap' : '');
        item.append(b);
        return item;
      }));
      li.append(list);
      return li;
    });
    $('games-tv-pads-list').replaceChildren(...(rows.length || !ctl.read ? rows : [el('li', 'games-tv__row-none', 'No controller yet. Turn one on and press a button.')]));
    $('games-tv-pads-list').querySelector('.games-tv__row-act.is-at, .is-at')?.scrollIntoView({ block: 'nearest' });
    tendField($('games-tv-pads-list'), ctl.edit, typedIn);
  }
  function openControllers() {
    L.sound('pick');
    ctl = { rows: [], read: false, at: null, place: 0, act: null, edit: null };
    stopClip();
    drawControllers();
    drawHints();
    readControllers();
  }
  function closeControllers() {
    L.sound('drop');
    ctl = null;
    handing += 1;
    drawControllers();
    drawHints();
    if (shown) waitClip(shown);
  }
  for (const id of ['games-tv-pads-shade', 'games-tv-pads-close']) $(id).addEventListener('click', () => { if (ctl) closeControllers(); });
  function onControllers(move) {
    const at = controllerAt();
    const again = change => { Object.assign(ctl, change); drawControllers(); drawHints(); };
    if (ctl.edit) {
      const typing = at.acts.find(a => a.id === ctl.act).type();
      const did = typeMove(typing, ctl.edit, move);
      if (did === 'keep') {
        const text = ctl.edit.typed;
        again({ edit: null });
        // The name kept closes its options, and the list is read again with it.
        const kept = typing.keep(text);
        if (kept) { again({ act: null }); Promise.resolve(kept).then(() => { if (ctl) readControllers(); }); }
      } else if (did === 'b') { L.sound('drop'); again({ edit: null }); }
      else again({});
    } else if (move === 'y') closeControllers();
    else if (ctl.act) {
      const act = at.acts.findIndex(a => a.id === ctl.act);
      if (move === 'up' || move === 'down') turn(act, at.acts.length, move, to => again({ act: at.acts[to].id }));
      else if (move === 'a' && at.acts[act].type) { L.sound('pick'); again({ edit: typingOf(at.acts[act].type().was) }); }
      else if (move === 'a') { L.sound('pick'); Promise.resolve(at.acts[act].run()).then(() => { if (ctl) readControllers(); }); }
      else if (move === 'b') { L.sound('drop'); again({ act: null }); }
    } else if (move === 'up' || move === 'down') turn(ctl.place, ctl.rows.length, move, to => again({ at: ctl.rows[to].id }));
    else if (move === 'a' && at?.acts.length) { L.sound('pick'); again({ act: at.acts[0].id }); }
    else if (move === 'a') L.sound('no');
    else if (move === 'b') closeControllers();
  }

  // OPTIONS, a panel at the right as Saves is, the chosen game's or, from
  // the wall's head, the chosen playlist's. The game's are what the
  // Library's Game settings holds for it; the playlist's are Rename and its
  // line of words, each a name typed under its row, its picture, from this
  // Mac's own window for one, and Delete. A row each, a gap between its
  // groups, a box ticked on each that is on or off. Up and down choose a
  // row and A presses it: one that is on or off turns and the panel stays,
  // one that opens something of its own closes the panel for it, and
  // Remove from this Mac and Delete are asked first, with Keep it chosen.
  // B goes back a step and then closes, as Start does. New playlist, in
  // the top row, opens it on one row, a name being typed, and it closes as
  // the name is kept or dropped. `opts` is the playlist it is of, or null
  // for the game, whether it makes a playlist, its rows, the row it is on,
  // by its id and its place, whether its question is asked and chosen, and
  // what is typed.
  let opts = null;
  let reading = 0;
  async function readOptions() {
    const turn = ++reading;
    const rows = await Promise.resolve(opts.make ? L.listNew() : opts.list ? L.listOptions(opts.list) : L.options(L.game())).catch(error => { console.error(error); return []; });
    if (turn !== reading || !opts) return;
    opts.rows = rows;
    drawOptions();
    drawHints();
  }
  function optionAt() {
    const at = opts.rows.find(o => o.id === opts.at) ?? opts.rows[Math.min(opts.place, opts.rows.length - 1)] ?? null;
    Object.assign(opts, { at: at?.id ?? null, place: Math.max(0, opts.rows.indexOf(at)) });
    if (!at?.type) opts.edit = null;
    return at;
  }
  function drawOptions() {
    $('games-tv-options').hidden = !opts;
    const typedIn = $('games-tv-options-list').contains(document.activeElement);
    if (!opts) { tendField($('games-tv-options-list'), null, typedIn); return; }
    $('games-tv-options-label').textContent = opts.make ? 'Playlists' : 'Options';
    $('games-tv-options-of').textContent = opts.make ? 'New playlist' : opts.list ? L.lists().find(p => p.id === opts.list)?.name ?? '' : nameOf(L.game());
    const at = optionAt();
    const press = change => () => { used('pointer'); Object.assign(opts, change); onOptions('a'); };
    $('games-tv-options-list').replaceChildren(...opts.rows.map((o, i) => {
      const li = el('li', `games-tv__opt${o === at ? ' is-at' : ''}${o.danger ? ' games-tv__opt--danger' : ''}${i && opts.rows[i - 1].group !== o.group ? ' games-tv__opt--first' : ''}`);
      const b = el('button', 'games-tv__opt-go');
      Object.assign(b, { type: 'button', tabIndex: -1 });
      if (o.off) b.setAttribute('aria-disabled', 'true');
      if (o.on !== undefined) { b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', String(o.on)); }
      const tick = el('span', `games-tv__opt-tick${o.on === undefined ? '' : ` games-tv__opt-tick--box${o.on ? ' games-tv__opt-tick--on' : ''}`}`);
      if (o.on) tick.append(iconOf('#i-checkmark', 'games-tv__opt-check'));
      const words = el('span', 'games-tv__opt-words');
      words.append(el('span', 'games-tv__opt-name', o.words), ...(o.note ? [el('span', 'games-tv__opt-note', o.note)] : []));
      b.append(tick, words);
      b.addEventListener('click', press({ at: o.id, ask: false, edit: null }));
      li.append(b);
      if (o === at && opts.edit) { li.append(typeBox(o.type(), opts.edit, onOptions, 'opt')); return li; }
      if (o !== at || !opts.ask) return li;
      const ask = el('div', 'games-tv__opt-ask');
      ask.setAttribute('role', 'alert');
      const answers = el('div', 'games-tv__opt-answers');
      answers.append(...['Keep it', o.yes].map((label, yes) => {
        const answer = el('button', 'games-tv__answer', label);
        Object.assign(answer, { type: 'button', tabIndex: -1 });
        answer.setAttribute('aria-pressed', String(opts.yes === Boolean(yes)));
        answer.addEventListener('click', press({ yes: Boolean(yes) }));
        return answer;
      }));
      ask.append(el('p', 'games-tv__opt-note', o.ask), answers);
      li.append(ask);
      return li;
    }));
    $('games-tv-options-list').querySelector('.is-at')?.scrollIntoView({ block: 'nearest' });
    tendField($('games-tv-options-list'), opts.edit, typedIn);
  }
  function openOptions(list = null, make = false) {
    L.sound('pick');
    opts = { list, make, rows: make ? L.listNew() : [], at: null, place: 0, ask: false, yes: false, edit: make ? typingOf('') : null };
    stopClip();
    drawOptions();
    drawHints();
    readOptions();
  }
  function closeOptions(quiet = false) {
    if (!quiet) L.sound('drop');
    opts = null;
    reading += 1;
    drawOptions();
    drawHints();
    if (shown) waitClip(shown);
  }
  for (const id of ['games-tv-options-shade', 'games-tv-options-close']) $(id).addEventListener('click', () => { if (opts) closeOptions(); });
  // A row pressed: what it does, and then the page as it stands, the panel's rows read again while it is open.
  async function runOption(o) {
    if (o.opens || o.ask) closeOptions(true);
    L.sound('pick');
    await o.run();
    if (!on) return;
    if (opts) await readOptions();
    drawWall();
    drawGame();
    drawActs();
    drawHints();
  }
  function onOptions(move) {
    const at = optionAt();
    const again = change => { Object.assign(opts, change); drawOptions(); drawHints(); };
    if (opts.edit) {
      const typing = at.type();
      const did = typeMove(typing, opts.edit, move);
      if (did === 'keep') {
        const text = opts.edit.typed, had = opts.make ? L.lists().length : Infinity;
        if (opts.make) closeOptions(true); else again({ edit: null });
        // What was kept shows over the wall, and its row says what it offers
        // now; a playlist made has the arrows, where they are in the top row.
        const kept = typing.keep(text);
        if (kept) Promise.resolve(kept).then(() => { if (!on) return; if (L.lists().length > had && zone === 'top') { topAt = L.lists().length - 1; drawPlaces(); } drawWall(); if (opts) readOptions(); });
      } else if (did === 'b' && opts.make) closeOptions();
      else if (did === 'b') { L.sound('drop'); again({ edit: null }); }
      else again({});
    } else if (move === 'start') closeOptions();
    else if (opts.ask) {
      if (move === 'left' || move === 'right') turn(Number(opts.yes), 2, move, to => again({ yes: Boolean(to) }));
      else if (move === 'a' && opts.yes) runOption(at);
      else if (move === 'a' || move === 'b') { L.sound('drop'); again({ ask: false, yes: false }); }
    } else if (move === 'up' || move === 'down') turn(opts.place, opts.rows.length, move, to => again({ at: opts.rows[to].id }));
    else if (move === 'a' && at?.off) L.sound('no');
    else if (move === 'a' && at?.ask) { L.sound('pick'); again({ ask: true, yes: false }); }
    else if (move === 'a' && at?.type) { L.sound('pick'); again({ edit: typingOf(at.type().was) }); }
    else if (move === 'a' && at) runOption(at);
    else if (move === 'b') closeOptions();
  }

  // THE HINTS, what the other buttons do here, each one pressed as its
  // button is; Favorite is the owner's. The pointer presses the parts
  // themselves, so its one hint is the move no part has, the way to the
  // three panes.
  function drawHints() {
    if (pointing) {
      const b = el('button', 'games-tv__hint-go');
      b.type = 'button';
      b.tabIndex = -1;
      b.append(el('span', 'games-tv__hint-words', 'Old layout'));
      b.addEventListener('click', close);
      const hint = el('span', 'games-tv__hint');
      hint.append(b);
      $('games-tv-hints').replaceChildren(...(stage || panel || opts || ctl || asked() ? [] : [hint]));
      return;
    }
    const g = L.game();
    const both = [[['lt', 'rt'], 'Console'], [['lb', 'rb'], lettered() ? 'Letter' : 'Page'], [['l3'], `Show: ${L.shows().find(s => s.on).words}`],
      ...(L.owner() ? [[['select'], g.notes?.favourite ? 'Not a favorite' : 'Favorite']] : []), [['start'], 'Options'], ...(byPad ? [[['r3'], 'Search']] : [])];
    const at = stage && L.launch();
    const save = !stage && panel ? savesAt().at : null;
    const hand = !stage && ctl ? controllerAt() : null;
    const typed = byPad ? [[['a'], 'Type'], [['x'], 'Delete'], [['y'], 'Space'], [['start'], 'Keep'], [['b'], 'Back']] : [[['a'], 'Keep'], [['b'], 'Back']];
    const hints = !stage && ctl ? (ctl.edit ? typed : ctl.act ? [[['a'], 'Choose'], [['b'], 'Back']] : [...(hand?.acts.length ? [[['a'], 'Options']] : []), [['b'], 'Close']])
      : !stage && opts ? (opts.edit ? typed : opts.ask ? [[['a'], 'Choose'], [['b'], 'Keep it']] : [...(opts.rows.length ? [[['a'], 'Choose']] : []), [['b'], 'Close']])
      : !stage && panel ? (panel.edit ? typed : panel.copies ? [...(panel.copies.rows?.length ? [[['a'], 'Bring back']] : []), [['b'], 'Back']]
      : panel.ask ? [[['a'], 'Choose'], [['b'], 'Keep it']] : panel.act >= 0 ? [[['a'], 'Choose'], [['b'], 'Back']]
      : [...(save ? [[['a'], save.run ? save.name : 'Options']] : []), [['b'], 'Close']])
      : stage ? (at ? [...(at.answers.length ? [[['a'], 'Choose']] : []), ...(STOPPED.has(at.state) ? [[['b'], 'Close']] : [])] : byPad && padOn() ? [] : [[['a'], 'Stop']])
      : asked() ? [[['a'], 'Choose'], [['b'], L.said().answers[0][0]]]
        : zone !== 'wall' ? [[['a'], 'Choose'], [['b'], 'Back']] : [...both, [['b'], low() ? 'Top' : 'Old layout']];
    $('games-tv-hints').replaceChildren(...hints.map(([moves, words]) => {
      const hint = el('span', 'games-tv__hint');
      const one = moves.length === 1;
      hint.append(...moves.map((move, i) => {
        const b = el('button', 'games-tv__hint-go');
        b.type = 'button';
        b.tabIndex = -1;
        b.append(cap(move));
        if (one) b.append(el('span', 'games-tv__hint-words', words));
        else b.setAttribute('aria-label', `${words} ${i ? 'after' : 'before'}`);
        b.addEventListener('click', () => go(move));
        return b;
      }));
      if (!one) hint.append(el('span', 'games-tv__hint-words', words));
      return hint;
    }));
  }

  // THE MOVES. A game chosen by an arrow is scrolled to; one chosen by the
  // pointer leaves the page where it stands, and one gone back to makes no
  // click.
  function pick(g, { still = false, quiet = false } = {}) {
    if (!quiet && g !== L.game()) L.sound('pick');
    L.pick(g);
    drawWall();
    if (!still) follow();
    drawGame();
    drawActs();
    drawHints();
  }
  // A playlist or a console chosen: the pointer's opens at the page's top,
  // and an arrow's or a trigger's on the game it was last on.
  function toPlace(p, atTop = false) {
    if (p.make) { openOptions(null, true); return; }
    if (isNow(p)) { drawPlaces(); drawHints(); return; }
    L.sound('pick');
    if (p.list) L.chooseList(p.id); else L.choose(p.id);
    drawPlaces();
    drawWall();
    if (atTop) page.scrollTo({ top: 0, behavior: 'auto' }); else follow(true);
    drawGame();
    drawActs();
    drawHints();
  }
  // Whether the wall stands A to Z, so a bumper can go by the letter.
  const lettered = () => L.sorts().some(o => o.on && o.id === 'name');
  // The first game of the letter after, or before: of the chosen game's own
  // letter where it is not that letter's first. In another order a bumper
  // goes three rows of covers on, or back.
  function letter(after) {
    const all = games();
    const of = x => x.title.charAt(0).toUpperCase();
    const at = all.indexOf(L.game());
    if (at < 0) return;
    if (!lettered()) {
      const items = [...$('games-tv-grid').children];
      const across = items.filter(li => li.offsetTop === items[0].offsetTop).length;
      const far = Math.max(0, Math.min(all.length - 1, at + (after ? 3 : -3) * across));
      if (far !== at) pick(all[far]);
      return;
    }
    let to = at;
    if (after) { while (to < all.length - 1 && of(all[to]) === of(all[at])) to += 1; if (of(all[to]) === of(all[at])) return; }
    else {
      while (to > 0 && of(all[to - 1]) === of(all[at])) to -= 1;
      if (to === at && at > 0) { to = at - 1; while (to > 0 && of(all[to - 1]) === of(all[at - 1])) to -= 1; }
    }
    if (to !== at) pick(all[to]);
  }
  // Show turned to one of its three, and where the chosen game is not in
  // it, its first game chosen; the left stick turns it to the next. The
  // page follows the chosen cover but for a pointer's press, or while the
  // arrows are in the wall's head.
  function toShow(id, still = false) {
    L.sound('pick');
    L.show(id);
    const now = games();
    if (now.length && !now.includes(L.game())) L.pick(now[0]);
    drawWall();
    if (zone === 'wall' && !still) follow(true);
    drawGame();
    drawActs();
    drawHints();
  }
  const show = () => { const all = L.shows(); toShow(all[(all.findIndex(o => o.on) + 1) % all.length].id); };
  // Sort turned to the next order it offers.
  function sortOn(still = false) {
    const all = L.sorts();
    L.sound('pick');
    L.sort(all[(all.findIndex(o => o.on) + 1) % all.length].id);
    drawWall();
    if (zone === 'wall' && !still) follow(true);
    drawHints();
  }
  async function favourite() {
    L.sound('pick');
    await L.favourite(L.game());
    if (!on) return;
    drawWall();
    drawHints();
  }
  function go(move) {
    if (!on) return;
    // Search opens over the page itself, where nothing else is open.
    if (move === 'r3') { if (!stage && !opts && !ctl && !panel && !asked()) L.find(); return; }
    const g = L.game();
    if (stage) onStage(move);
    else if (opts) onOptions(move);
    else if (ctl) onControllers(move);
    else if (panel) onSaves(move);
    else if (asked()) onAsked(move);
    else if (zone === 'top') onTop(move);
    else if (zone === 'head') onHead(move);
    else if (['left', 'right', 'up', 'down'].includes(move)) onWall(move);
    else if (move === 'start') openOptions();
    else if (move === 'a') {
      const [, run] = L.next(g);
      if (run) run(); else if (L.stands(g).state === 'arriving') L.stop(g);
    } else if (move === 'b') {
      L.sound('drop');
      // From a lower row, back to the wall's top and its first game; from there, to the three panes.
      if (low()) pick(games()[0], { quiet: true }); else close();
    } else if (move === 'lt' || move === 'rt') {
      const all = L.consoles();
      toPlace(all[(all.findIndex(c => c.id === L.chosen()) + (move === 'rt' ? 1 : -1) + all.length) % all.length]);
    } else if (move === 'lb' || move === 'rb') letter(move === 'rb');
    else if (move === 'l3') show();
    else if (move === 'select') { if (L.owner()) favourite(); }
    else if (move === 'x') { if (L.helper()) openSaves(); }
    else if (move === 'y') { if (L.helper()) openControllers(); }
  }
  // THE DRAG, with the mouse. A cover let go on its own console in the top
  // row plays, or downloads and then plays, and one let go on another cover
  // of its playlist takes its place; the Library answers what letting go
  // will do, so the word under the pointer never disagrees with the drop.
  // A press that does not move is the cover's own click.
  let held = null;
  const word = el('div', 'games-word');
  word.hidden = true;
  root.append(word);
  function unlight() { for (const n of root.querySelectorAll('.games-lit, .games-no')) n.classList.remove('games-lit', 'games-no'); }
  // What letting go here will do, with the part that lights.
  function dropAt(g, e) {
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const cover = under?.closest('#games-tv-grid .games-tv__cover');
    const to = cover && games().find(x => keyOf(x) === cover.dataset.game);
    const swap = to ? L.drop(g, { to }) : null;
    if (swap) return { ...swap, lit: cover };
    const place = under?.closest('#games-tv-places [data-console]');
    const it = place && L.drop(g, { system: place.dataset.console });
    return it ? { ...it, lit: place } : null;
  }
  // A cover's picture is not dragged away as a file.
  root.addEventListener('dragstart', e => { if (e.target.closest?.('.games-tv__cover')) e.preventDefault(); });
  root.addEventListener('pointerdown', e => {
    const src = e.target.closest?.('#games-tv-grid .games-tv__cover');
    if (!on || !src || e.button > 0 || e.pointerType !== 'mouse' || stage || panel || opts || ctl) return;
    const g = games().find(x => keyOf(x) === src.dataset.game);
    if (g) held = { g, src, x: e.clientX, y: e.clientY, id: e.pointerId, on: false };
  });
  document.addEventListener('pointermove', e => {
    if (!held || e.pointerId !== held.id) return;
    if (!held.on) {
      if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 6) return;
      held.on = true;
      L.sound('pick');
      const r = held.src.getBoundingClientRect();
      Object.assign(held, { dx: held.x - r.left, dy: held.y - r.top, home: r });
      // What is picked up is held as a copy under the pointer, a third its
      // size, so the console it is held over, small in the top row, still
      // shows around it.
      const ghost = el('div', 'games-ghost');
      ghost.style.transformOrigin = `${held.dx}px ${held.dy}px`;
      const copy = held.src.cloneNode(true);
      Object.assign(copy.style, { position: 'static', transform: 'none', inlineSize: `${r.width}px`, blockSize: `${r.height}px` });
      ghost.append(copy);
      root.append(ghost);
      held.ghost = ghost;
      held.src.classList.add('games-held');
    }
    held.ghost.style.transform = `translate(${e.clientX - held.dx}px, ${e.clientY - held.dy}px) rotate(-3deg) scale(.35)`;
    const it = dropAt(held.g, e);
    unlight();
    word.hidden = !it;
    if (!it) return;
    word.textContent = it.word;
    word.classList.toggle('games-word--no', it.no);
    word.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - word.offsetWidth - 8)}px, ${e.clientY + 20}px)`;
    it.lit.classList.add(it.no ? 'games-no' : 'games-lit');
  });
  // The hold over: the word and the lights gone.
  function letGo() {
    const d = held;
    held = null;
    word.hidden = true;
    unlight();
    return d;
  }
  // The held cover put back with no move, as where the pointer is lost or the view closes.
  function unhold() {
    if (!held) return;
    const d = letGo();
    d.ghost?.remove();
    d.src.classList.remove('games-held');
  }
  // A drag that ended on its own cover would press it; that one click is swallowed.
  let dragged = false;
  root.addEventListener('click', e => { if (dragged) { dragged = false; e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('pointerup', e => {
    if (!held || e.pointerId !== held.id) return;
    const d = letGo();
    if (!d.on) return;
    dragged = true;
    setTimeout(() => { dragged = false; });
    const it = on ? dropAt(d.g, e) : null;
    const done = () => {
      d.ghost.remove();
      d.src.classList.remove('games-held');
      if (!it || !on) return;
      // A game let go on its console is the chosen one, as one played is.
      if (!it.no && it.lit.dataset.console && d.g !== L.game()) pick(d.g, { still: true, quiet: true });
      it.run();
    };
    // A move that happens fades where it was dropped; any other flies back
    // to where it came from. Both are Carbon's productive motion.
    if (it && !it.no) { d.ghost.classList.add('games-ghost--gone'); setTimeout(done, 110); return; }
    d.ghost.classList.add('games-ghost--back');
    d.ghost.style.transform = `translate(${d.home.left}px, ${d.home.top}px)`;
    setTimeout(done, 240);
  });
  document.addEventListener('pointercancel', unhold);

  // The keyboard moves it while nothing is open over it; a window's or a
  // menu's keys are its own. It listens first, on the window, so the key
  // that closes a window is seen while that window is still open.
  window.addEventListener('keydown', e => {
    if (!on || e.altKey || e.ctrlKey || e.metaKey || L.over()) return;
    // A key pressed in the site's header or one of its menus is that part's
    // own, and so is one typed in a field of the view.
    if (e.target !== document.body && !root.contains(e.target)) return;
    if (e.target.matches?.('input, textarea')) return;
    const move = KEYS[e.key];
    if (!move) return;
    e.preventDefault();
    used('keys');
    go(move);
  }, true);
  // The pointer is in use once it is pressed or has moved: where it rests
  // while the page scrolls under it, the browser sends a move from the
  // same spot, which is not one.
  let pointerAt = '';
  root.addEventListener('pointerdown', () => used('pointer'));
  root.addEventListener('pointermove', e => {
    const at = `${e.screenX} ${e.screenY}`;
    const moved = pointerAt && at !== pointerAt;
    pointerAt = at;
    if (moved) used('pointer');
  });
  window.addEventListener('resize', () => { if (on) { follow(true); scrolled(); } });
  // A window that closes with nowhere to give the focus back, as Search's
  // button is away while a controller is in use, gives it to the view.
  document.addEventListener('rux:modal-closed', e => {
    const at = document.activeElement;
    if (on && (at === document.body || e.target.contains(at))) root.focus({ preventScroll: true });
  });
  // The right stick scrolls the page while nothing is open over it.
  R.onScroll(by => { if (on && !stage && !panel && !opts && !ctl) page.scrollBy({ top: by, behavior: 'instant' }); });
  for (const type of ['gamepadconnected', 'gamepaddisconnected']) window.addEventListener(type, () => { if (on) { said.acts = ''; drawActs(); drawPlay(); drawHints(); } });
  document.addEventListener('visibilitychange', () => { if (!on) return; stopClip(); if (!document.hidden && shown) waitClip(shown); });

  // THE FACE the Library tells.
  const face = {
    // A helper that stops answering takes what needs it away.
    stood: () => {
      if (!L.helper()) { if (panel) closeSaves(); if (ctl) closeControllers(); }
      drawPlaces();
      drawWall();
      drawActs();
      drawHints();
    },
    // A playlist's picture is drawn again with its row, and its name with
    // the wall; one that is gone closes its options.
    lists: () => {
      said.places = '';
      drawPlaces();
      drawWall();
      if (opts?.list) { if (L.lists().some(p => p.id === opts.list)) readOptions(); else closeOptions(true); }
    },
    coming: () => { drawComing(); drawActs(); },
    saying: () => { drawSaid(); drawHints(); },
    players: () => { drawActs(); if (ctl) readControllers(); },
    saves: () => { drawActs(); drawSaves(); if (panel) drawHints(); },
    // What is known of the games may move them, where the wall stands by year.
    chosen: () => { drawWall(); drawGame(); drawActs(); },
    launch: () => { drawPlay(); drawActs(); },
    playing: () => drawPlay(),
    // A game Search found, chosen in the Library: its wall, the arrows on
    // its cover, and no panel open over it.
    found: () => {
      if (panel) closeSaves();
      if (ctl) closeControllers();
      if (opts) closeOptions(true);
      zone = 'wall';
      drawPlaces();
      drawWall();
      follow(true);
      drawGame();
      drawActs();
      drawHints();
    },
    // The press that brings a field its keys only shows them.
    move: move => { const woke = !byPad && Boolean(panel?.edit ?? ctl?.edit ?? opts?.edit); used('pad'); if (!woke) go(move); },
  };

  // OPENING AND CLOSING.
  function open() {
    L = R.library;
    on = true;
    byPad = padOn();
    pointing = !byPad;
    stand(true);
    L.front(face);
    Object.assign(said, { places: '', wall: '', head: '', acts: '', play: '', answers: '', asked: '' });
    shown = null;
    zone = 'wall';
    root.classList.toggle('games-tv--pad', byPad);
    root.classList.toggle('games-tv--point', pointing);
    drawPlaces();
    drawWall();
    drawGame();
    drawActs();
    drawPlay();
    drawSaid();
    drawHints();
    follow(true);
    scrolled();
    root.focus({ preventScroll: true });
  }
  function close() {
    const was = on;
    on = false;
    stand(false);
    unhold();
    if (!was) return;
    zone = 'wall';
    banded = false;
    root.classList.remove('games-tv--top', 'games-tv--band', 'games-tv--scrolled');
    page.scrollTop = 0;
    stage = null;
    playFor = null;
    panel = null;
    opts = null;
    ctl = null;
    $('games-tv-pads').hidden = true;
    $('games-tv-saves').hidden = true;
    $('games-tv-options').hidden = true;
    $('games-tv-play').hidden = true;
    $('games-tv-play-back').replaceChildren();
    stopClip();
    shown = null;
    $('games-tv-back').replaceChildren();
    $('games-tv-screen').replaceChildren();
    $('games-tv-band-cover').replaceChildren();
    L.front(null);
  }
  // The games could not be read: the view's shape says so, with Try again.
  function failed(text) {
    if (root.hidden) return;
    const again = el('button', 'games-tv__answer', 'Try again');
    again.type = 'button';
    again.addEventListener('click', () => location.reload());
    $('games-tv-said').replaceChildren(el('span', 'games-tv__said-words', text), again);
    $('games-tv-said').classList.add('games-tv__said--bad');
    again.focus();
  }
  $('games-tv-go').addEventListener('click', open);
  // At the page's start the view's shape stands until the Library has read the games.
  stand(true);

  R.tv = { open, close, failed };
})();
