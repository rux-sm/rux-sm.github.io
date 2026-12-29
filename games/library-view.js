/* ==========================================================================
   library-view.js — the Library's page, one layout on every window
   --------------------------------------------------------------------------
   One page for a controller and a pointer alike. The chosen game fills
   the page over its fan art: its facts, its logo, its description, when it
   was last played and its actions at the left, and at the right a screen
   with a moment in play and then its clip. Under the game is the wall, the
   chosen console's or playlist's games as one row of covers under its logo or name
   and how many there are. A rail at the left lists the playlists and then
   the consoles, a picture, a name and how many games each; a narrow window
   puts it away behind a button over the game. The page scrolls: past the
   game, a band at its top stands for it, its cover, its name and the same actions, so
   Play is never off the screen. One line at the foot is the page's place
   for words and, beside it, what the buttons do while a controller or the
   keyboard is in use.

   A on a game this Mac lacks downloads it, a bar filling along its cover,
   and on one that is coming asks before it stops. Play shows its steps
   over the game's title screen, with what it asks answered by left, right
   and A, and while the game plays the screen says so and how to quit.

   It draws only what `R.library` hands it and changes nothing itself: the
   Library chooses, plays and downloads, and tells this view what changed.
   Where no helper answers, as on a phone, an iPad or a Mac whose helper is
   not running, the game has only its options, and a Mac is told so over
   the game's buttons with the move that starts one. It stands under the
   site's header while the pointer or the keyboard is in use, and fills the
   window, over the header, while a controller is.

   The arrows choose a cover, and the page scrolls so it shows: to its top
   for a cover in the first row, else past the game. Up from the first row
   goes to the wall's head, Show, Sort and the console's settings. Left
   from a row's first cover, or from the head's first part, goes to the
   rail, where up and down move over the playlists and consoles and A
   chooses one; right or B goes back to the covers. A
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
  const root = $('main-content');
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keyOf = g => `${g.system}/${g.title}`;
  // The Library's hand, once the view is open, and whether it is.
  let L = null;
  let on = false;
  // Where the arrows are: on the wall's covers, in the wall's head, on the
  // part `headAt` names, or in the rail, on the place `railAt` counts to;
  // and whether the page is scrolled past the game, so the band stands for it.
  let zone = 'wall';
  let railAt = 0;
  let headAt = null;
  let banded = false;
  const page = $('games-view-page');

  // The site's header stands still while a controller is in use, when the
  // view is over it.
  const heads = () => { document.querySelector('.rux--header').inert = byPad; };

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
  const cap = move => el('span', 'games-view__key', byPad && padOn() ? L.key(move) : TYPED[move]);
  function used(what) {
    if ((what === 'pad') === byPad && (what === 'pointer') === pointing) return;
    byPad = what === 'pad';
    pointing = what === 'pointer';
    root.classList.toggle('games-view--pad', byPad);
    root.classList.toggle('games-view--point', pointing);
    heads();
    scrolled();
    said.acts = '';
    drawActs();
    drawPlay();
    drawHints();
    drawWall();
  }

  // THE RAIL, the playlists and then the consoles, each under its own
  // word: a playlist its picture and a console its drawing, with its name
  // and how many games it has; a console this Mac is not set up for is
  // faded. It is drawn again only where its places or how they stand have
  // changed, and scrolled so the one the arrows are on, else the chosen
  // one, shows.
  const said = { places: '', wall: '', name: '', head: '', acts: '', play: '', answers: '', asked: '' };
  const places = () => [...L.lists().map(p => ({ ...p, list: true })), ...(L.listNew().length ? [{ id: '', name: 'New playlist', make: true }] : []), ...L.consoles()];
  const isNow = p => (p.list ? p.id === L.list() : !L.list() && p.id === L.chosen());
  function drawPlaces() {
    const all = places();
    const key = JSON.stringify(all);
    const row = $('games-view-places');
    if (key !== said.places) {
      said.places = key;
      const head = words => { const li = el('li', 'games-view__places-h', words); li.setAttribute('role', 'presentation'); return li; };
      row.replaceChildren(...all.flatMap((p, i) => {
        const li = el('li');
        const away = p.state === 'away';
        const b = el('button', `games-view__place${away ? ' games-view__place--away' : ''}`);
        b.type = 'button';
        b.tabIndex = -1;
        b.title = p.name;
        b.setAttribute('aria-label', `${p.name}${away ? ', not set up' : ''}${p.count == null ? '' : `, ${p.count} ${p.count === 1 ? 'game' : 'games'}`}`);
        const pic = el('span', 'games-view__place-pic');
        if (p.list) pic.append(L.listPicture(p.id));
        else if (p.make) { const mark = el('span', 'games-list__icon'); mark.append(iconOf('#i-add', '')); pic.append(mark); }
        else {
          b.dataset.console = p.id;
          const art = el('img', 'games-view__place-art');
          Object.assign(art, { src: `brand/consoles/${p.id}.png`, alt: '', decoding: 'async' });
          art.addEventListener('error', () => art.remove());
          pic.append(art);
        }
        b.append(pic, el('span', 'games-view__place-name', p.name), ...(p.count == null ? [] : [el('span', 'games-view__place-count', String(p.count))]));
        b.addEventListener('click', () => { back(); toPlace(p, true); });
        li.append(b);
        // The playlists stand first under their own word, then the consoles under theirs.
        const mine = Boolean(p.list || p.make), before = i ? Boolean(all[i - 1].list || all[i - 1].make) : null;
        return mine === before ? [li] : [head(mine ? 'Playlists' : 'Consoles'), li];
      }));
    }
    root.classList.toggle('games-view--off-wall', zone !== 'wall');
    root.classList.toggle('games-view--rail', zone === 'rail');
    let shows = null, now = null;
    [...row.querySelectorAll('.games-view__place')].forEach((b, i) => {
      const at = zone === 'rail' && i === railAt;
      b.setAttribute('aria-pressed', String(isNow(all[i])));
      b.classList.toggle('is-at', at);
      if (isNow(all[i])) now = all[i];
      if (at || (!shows && zone !== 'rail' && isNow(all[i]))) shows = b.parentElement;
    });
    // In a narrow window the rail is put away, and a button over the game
    // names the place chosen and opens it.
    const open = $('games-view-now');
    open.hidden = !now;
    if (now) {
      const pic = el('span', 'games-view__place-pic');
      if (now.list) pic.append(L.listPicture(now.id));
      else { const art = el('img', 'games-view__place-art'); Object.assign(art, { src: `brand/consoles/${now.id}.png`, alt: '' }); art.addEventListener('error', () => art.remove()); pic.append(art); }
      open.replaceChildren(pic, el('span', 'games-view__place-name', now.name), iconOf('#i-chevron--down', 'games-view__now-mark'));
      open.setAttribute('aria-expanded', String(zone === 'rail'));
    }
    if (!shows) return;
    const from = shows.offsetTop, to = from + shows.offsetHeight;
    if (from < row.scrollTop) row.scrollTop = from - shows.offsetHeight;
    else if (to > row.scrollTop + row.clientHeight) row.scrollTop = to + shows.offsetHeight - row.clientHeight;
  }

  // THE COVERS. A download's bar fills along its cover's foot.
  const fillOf = s => `${s.total ? Math.round(s.done / s.total * 100) : 0}%`;
  // How far each download has come, on its covers in place.
  function drawComing() {
    const all = new Map(games().map(g => [keyOf(g), g]));
    for (const b of root.querySelectorAll('.games-view__cover')) {
      const fill = b.querySelector('.games-view__bar-fill');
      const g = all.get(b.dataset.game);
      if (fill && g) fill.style.inlineSize = fillOf(L.stands(g));
    }
  }
  function coverItem(g) {
    const li = el('li');
    const b = el('button', 'games-view__cover');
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
      const fill = el('span', 'games-view__bar-fill');
      fill.style.inlineSize = fillOf(s);
      const bar = el('span', 'games-view__bar');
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
  // THE WALL'S NAME: a console's logo, from brand/wordmarks/, with its name
  // read aloud, and a playlist's name in words, as a console's is where its
  // logo cannot be read. While a logo is on its way its place is empty.
  const logos = new Map();
  function logoOf(id) {
    if (!logos.has(id)) {
      logos.set(id, null);
      fetch(`brand/wordmarks/${id}.svg`).then(r => (r.ok ? r.text() : Promise.reject(new Error(`${id}'s logo: ${r.status}`)))).then(text => {
        const svg = document.importNode(new DOMParser().parseFromString(text, 'image/svg+xml').documentElement, true);
        if (svg.localName !== 'svg') throw new Error(`${id}'s logo is no SVG`);
        svg.setAttribute('class', 'games-view__mark');
        svg.setAttribute('aria-hidden', 'true');
        logos.set(id, svg);
      }).catch(error => { console.error(error); logos.set(id, false); }).then(() => { if (on) drawWall(); });
    }
    return logos.get(id);
  }
  function drawName(id, name) {
    const logo = id ? logoOf(id) : false;
    const key = `${id} ${name} ${logo === null ? 'coming' : Boolean(logo)}`;
    if (key === said.name) return;
    said.name = key;
    $('games-view-head').classList.toggle('games-view__head--logo', logo !== false);
    $('games-view-head-name').replaceChildren(...(logo === false ? [name] : [...(logo ? [logo] : []), el('span', 'rux--visually-hidden', name)]));
  }
  // THE WALL, the chosen console's or playlist's games under Show, as rows
  // of covers under the game, each as wide as its own box, with what they
  // are and how many over them. It is built again only where its games
  // have changed.
  function drawWall() {
    const g = L.game();
    const all = games();
    const grid = $('games-view-grid');
    const key = all.map(x => `${keyOf(x)} ${L.stands(x).state} ${L.waits(x)} ${Boolean(x.notes?.favourite)}`).join('\n');
    if (key !== said.wall) {
      said.wall = key;
      grid.replaceChildren(...all.map(coverItem));
    }
    for (const b of grid.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.game === keyOf(g)));
    const show = L.shows().find(s => s.on);
    const list = L.lists().find(p => p.id === L.list());
    drawName(list ? null : L.chosen(), list ? list.name : L.consoles().find(c => c.id === L.chosen())?.name ?? '');
    $('games-view-head-words').textContent = list?.words ?? '';
    $('games-view-head-words').hidden = !list?.words;
    $('games-view-count').textContent = [show.id !== 'all' ? show.words : '', all.length ? `${all.length} game${all.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
    const none = $('games-view-none');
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
    $('games-view-tools').replaceChildren(...(busy ? [el('span', 'games-view__tools-said', busy)] : []), ...parts.map(p => {
      const b = el('button', `games-view__tool${p.icon ? ' games-view__tool--icon' : ''}${p.id === at ? ' is-at' : ''}`);
      b.type = 'button';
      b.tabIndex = -1;
      b.disabled = Boolean(p.off);
      if (p.on !== undefined) b.setAttribute('aria-pressed', String(p.on));
      if (p.label) { b.title = p.label; b.setAttribute('aria-label', p.label); }
      b.append(p.icon ? iconOf(p.icon, 'games-view__tool-icon') : el('span', '', p.words));
      // A pointer's press leaves the page where it stands.
      b.addEventListener('click', () => p.run(true));
      return b;
    }));
  }
  // In the wall's head: left and right move over its parts, A presses the
  // one the arrows are on, left from its first part goes to the rail, and
  // down or B back to the covers.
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
    if (move === 'left' && !at) toRail();
    else if (move === 'left' || move === 'right') turn(at, parts.length, move, to => { headAt = parts[to].id; drawHead(); });
    else if (move === 'a') { if (parts[at].off) L.sound('no'); else parts[at].run(false); }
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
  // The chosen game's cover in the row, and whether it is past the row's first.
  const coverAt = () => $('games-view-grid').querySelector('[aria-pressed="true"]')?.parentElement ?? null;
  const low = () => { const at = coverAt(); return Boolean(at) && at !== at.parentElement.firstElementChild; };
  // How far the page scrolls before the wall's head meets the band.
  const past = () => $('games-view-hero').offsetHeight - $('games-view-band').offsetHeight;
  // THE ROW SCROLLED SO THE CHOSEN COVER SHOWS, only as far as the cover
  // needs, with the row's own side room kept beside it; and the page back
  // at its top, where the game stands whole, in a window too short to hold
  // the game and the row at once. The browser times those scrolls, which
  // Carbon has no curve for.
  function follow(jump = false) {
    const behavior = jump || calm() ? 'auto' : 'smooth';
    if (page.scrollTop >= 1) page.scrollTo({ top: 0, behavior });
    const row = $('games-view-grid');
    const at = coverAt();
    if (!at) { row.scrollTo({ left: 0, behavior: 'auto' }); return; }
    const r = at.getBoundingClientRect();
    const side = parseFloat(getComputedStyle(row).paddingInlineStart) || 0;
    const left = r.left - row.getBoundingClientRect().left + row.scrollLeft;
    const to = at === row.firstElementChild ? 0 : left - side < row.scrollLeft ? left - side
      : left + r.width + side > row.scrollLeft + row.clientWidth ? left + r.width + side - row.clientWidth : row.scrollLeft;
    if (Math.abs(to - row.scrollLeft) < 1) return;
    row.scrollTo({ left: to, behavior });
  }
  // A wheel turned up or down over the row moves it along, where the page
  // itself has nowhere to scroll; a wheel or a pad moved sideways is the
  // row's own scroll already.
  $('games-view-grid').addEventListener('wheel', e => {
    if (!on || e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || page.scrollHeight > page.clientHeight + 1) return;
    e.preventDefault();
    e.currentTarget.scrollBy({ left: e.deltaY * (e.deltaMode === 1 ? 40 : 1), behavior: 'instant' });
  }, { passive: false });
  // Past the game's own actions the band is in, and the clip waits.
  function scrolled() {
    if (!on) return;
    const now = page.scrollTop > past() - $('games-view-band').offsetHeight;
    if (now === banded) return;
    banded = now;
    root.classList.toggle('games-view--band', banded);
    $('games-view-band').inert = !banded;
    if (banded) stopClip(); else if (shown && !stage && !panel && !opts && !ctl) waitClip(shown);
  }
  page.addEventListener('scroll', scrolled, { passive: true });
  // An arrow on the wall: the cover before or after in its row; up goes to
  // the wall's head, and left from the row's first cover to the rail. In a
  // wall of more rows than one, up and down go to the cover nearest above
  // or below.
  function toRail() {
    L.sound('pick');
    zone = 'rail';
    railAt = Math.max(0, places().findIndex(isNow));
    drawPlaces();
    drawHead();
    drawHints();
  }
  function onWall(move) {
    const all = games();
    const items = [...$('games-view-grid').children];
    const at = all.indexOf(L.game());
    if (at < 0) { if (move === 'up') toHead(); else if (move === 'left') toRail(); else if (all.length) pick(all[0]); return; }
    if (move === 'left' && items[at].offsetLeft === items[0].offsetLeft) { toRail(); return; }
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
  // In the rail: up and down move over its places, A chooses the one the
  // arrows are on, and right or B goes back to the covers.
  function onRail(move) {
    const all = places();
    if (move === 'up' || move === 'down') turn(railAt, all.length, move, to => { railAt = to; drawPlaces(); });
    else if (move === 'a' && all[railAt].make) toPlace(all[railAt]);
    else if (move === 'a') { zone = 'wall'; toPlace(all[railAt]); drawPlaces(); drawHead(); drawHints(); }
    else if (move === 'right' || move === 'b') toWall();
  }
  $('games-view-now').addEventListener('click', toRail);
  $('games-view-places-shade').addEventListener('click', toWall);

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
    img.className = `${cls} games-view__waiting`;
    img.addEventListener('load', () => {
      if (shown !== g) { img.remove(); return; }
      img.classList.remove('games-view__waiting');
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
    const screen = $('games-view-screen');
    screen.classList.remove('games-view__screen--clip');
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
      const video = L.pixels(el('video', 'games-view__shot'), g.system);
      Object.assign(video, { loop: true, playsInline: true, muted: !L.loud(), src: url });
      video.addEventListener('playing', () => $('games-view-screen').classList.add('games-view__screen--clip'), { once: true });
      $('games-view-screen').append(video);
      // Chrome plays a clip with sound only once the page has been pressed.
      video.play().catch(() => { video.muted = true; return video.play(); }).catch(() => { /* a clip Chrome will not play leaves the screenshot */ });
    }, L.clipWait);
  }
  function drawLogo() {
    const g = L.game();
    const place = $('games-view-name');
    const words = () => { if (shown === g) place.replaceChildren(el('span', 'games-view__title', nameOf(g))); };
    const logo = R.logo(g, words, L.dark());
    logo.className = 'games-view__logo';
    logo.addEventListener('load', () => {
      if (shown !== g) return;
      place.replaceChildren(logo);
      // The band's is the same picture, in place of the name in words.
      $('games-view-band-name').replaceChildren(Object.assign(logo.cloneNode(), { className: 'games-view__band-logo', alt: nameOf(g) }));
    }, { once: true });
  }
  function drawGame() {
    const g = L.game();
    const { facts, words, note, played } = L.about(g);
    $('games-view-facts').textContent = [facts?.genre, facts?.year, R.playersOf(facts)].filter(Boolean).join(' · ');
    $('games-view-words').textContent = words;
    $('games-view-notes').textContent = note;
    $('games-view-notes').hidden = !note;
    $('games-view-played').textContent = played;
    $('games-view-band-facts').textContent = $('games-view-facts').textContent;
    if (shown === g) return;
    shown = g;
    // The name keeps its height while it is empty, as the sheet says.
    $('games-view-name').style.setProperty('--games-view-name-was', `${$('games-view-name').offsetHeight}px`);
    $('games-view-name').replaceChildren();
    $('games-view-band-name').replaceChildren(el('span', 'games-view__band-title', nameOf(g)));
    $('games-view-band-cover').replaceChildren(R.cover(g, 'games-cover-art'));
    drawLogo();
    const back = $('games-view-back');
    wait(back, L.pixels(R.backdrop(g, () => { if (shown === g) settle(back); }), g.system), g, 'games-view__art');
    stopClip();
    const screen = $('games-view-screen');
    wait(screen, L.pixels(R.screen(g, () => { if (shown === g) settle(screen); }), g.system), g, 'games-view__shot');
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
      $('games-view-notice').replaceChildren(...(why ? [L.noticeBox()] : []));
      $('games-view-notice').hidden = !why;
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
      // Carbon's buttons: the game's next move its primary, what opens a
      // panel its secondary, and Options its ghost with an icon alone.
      const b = el('button', `games-view__act rux--btn ${kind === 'main' ? 'games-view__act--main rux--btn--primary' : kind === 'more' ? 'rux--btn--ghost rux--btn--icon-only' : 'rux--btn--secondary'}`);
      b.type = 'button';
      b.tabIndex = -1;
      b.disabled = off;
      b.append(cap(move));
      // Options is its icon, named for what it opens.
      if (kind === 'more') { b.setAttribute('aria-label', label); b.title = label; b.append(iconOf('#i-overflow-menu--vertical', 'rux--btn__icon')); }
      else {
        if (kind && kind !== 'main') b.append(el('span', `games-view__dot games-view__dot--${kind}`));
        b.append(el('span', 'games-view__act-words', label));
      }
      b.addEventListener('click', () => { back(); go(move); });
      return b;
    }), el('span', 'games-view__act-note', note)];
    $('games-view-acts').replaceChildren(...made());
    $('games-view-band-acts').replaceChildren(...made());
  }

  // THE LINE FOR WORDS, the page's own: what a move is doing, what it did
  // or why it failed, with its answers to press, and while nothing is said,
  // what is wrong at rest, each a link to Status with the whole of it under
  // the pointer. A question is answered with left, right and A,
  // its first answer chosen, which B gives too. While a game opens or
  // plays, the words that say so are the screen's own.
  const asked = () => { const s = L.said(); return Boolean(s.text) && s.answers.length > 0 && !s.plain; };
  let askAt = 0;
  function drawSaid() {
    const { text, bad, answers, plain } = L.said();
    const hush = Boolean(stage) && plain && answers.length > 0;
    const rest = hush || text ? [] : L.rest();
    if (!asked()) said.asked = '';
    else if (said.asked !== text) { said.asked = text; askAt = 0; }
    const box = $('games-view-said');
    box.classList.toggle('games-view__said--bad', Boolean(text) && bad);
    box.replaceChildren(...(!text || hush ? [] : [el('span', 'games-view__said-words', text), ...answers.map(([label], i) => {
      const b = el('button', 'games-view__answer rux--btn rux--btn--secondary', label);
      b.type = 'button';
      b.tabIndex = -1;
      if (asked()) b.setAttribute('aria-pressed', String(i === askAt));
      b.addEventListener('click', () => L.answer(i));
      return b;
    })]), ...rest.map(fact => {
      const a = Object.assign(el('a', `games-view__rest${fact.bad ? ' games-view__rest--bad' : ''}`, fact.words), { href: 'status.html', tabIndex: -1 });
      if (fact.whole) a.title = fact.whole;
      return a;
    }));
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
  const markOf = how => (how === 'going' ? el('span', 'games-view__step-mark games-view__step-mark--going') : iconOf(STEP_MARK[how], `games-view__step-mark games-view__step-mark--${how}`));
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
    $('games-view-play').hidden = !stage;
    if (!stage) {
      if (!was) return;
      playFor = null;
      said.play = said.answers = '';
      $('games-view-play-back').replaceChildren();
      drawSaid();
      drawHints();
      if (shown) waitClip(shown);
      return;
    }
    if (!was) stopClip();
    const g = at ? L.game() : now.game;
    if (g !== playFor) {
      playFor = g;
      const back = $('games-view-play-back');
      back.replaceChildren();
      if (g) {
        const img = L.pixels(R.titleScreen(g), g.system);
        img.classList.add('games-view__play-art');
        back.append(img);
      }
    }
    const answers = at ? at.answers : ['Stop'];
    const key = JSON.stringify([at, now && [now.name, now.quit], byPad && padOn()]);
    if (key !== said.play) {
      said.play = key;
      if (JSON.stringify(answers) !== said.answers) { said.answers = JSON.stringify(answers); answerAt = answers.length - 1; }
      $('games-view-play-label').textContent = !at || at.state === 'done' ? 'Playing' : at.state === 'failed' ? 'Did not start' : 'Starting';
      $('games-view-play-name').textContent = at ? at.name : now.name;
      $('games-view-steps').replaceChildren(...(at ? at.steps : []).map(({ how, words }) => {
        const li = el('li', `games-view__step games-view__step--${how}`);
        li.append(markOf(how), el('span', '', words));
        return li;
      }));
      $('games-view-play-note').textContent = at ? at.note : now.quit;
      $('games-view-play-answers').replaceChildren(...answers.map((label, i) => {
        const b = el('button', 'games-view__answer rux--btn rux--btn--secondary');
        b.type = 'button';
        b.tabIndex = -1;
        // Stop is the keyboard's and the pointer's: a controller plays the game.
        if (!at && !(byPad && padOn())) b.append(cap('a'));
        b.append(el('span', '', label));
        b.addEventListener('click', () => { if (at) L.answerPlay(i); else now.stop(); });
        return b;
      }));
    }
    if (at) [...$('games-view-play-answers').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === answerAt)));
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
    const box = el('div', `games-view__row-ask${kind ? ` games-view__row-ask--${kind}` : ''}`);
    const field = el('input', 'rux--text-input rux--layout--size-lg games-view__row-field');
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
    const keys = el('div', 'games-view__letters');
    keys.setAttribute('aria-hidden', 'true');
    board().forEach((row, r) => keys.append(...row.map((k, i) => el('span',
      `games-view__letter${k.w > 1 ? ` games-view__letter--${k.w}` : ''}${r === edit.at[0] && i === edit.at[1] ? ' is-at' : ''}${k.id === 'shift' && edit.caps ? ' is-on' : ''}`,
      k.words ?? (edit.caps ? k.id : k.id.toLowerCase())))));
    const answers = el('div', 'games-view__row-answers games-view__row-answers--typed');
    answers.append(...[['Keep', 'keep'], ['Cancel', 'b']].map(([label, move]) => {
      const b = el('button', 'games-view__answer rux--btn rux--btn--secondary', label);
      Object.assign(b, { type: 'button', tabIndex: -1 });
      b.addEventListener('click', () => { used('pointer'); tell(move); });
      return b;
    }));
    box.append(el('p', 'games-view__row-asks', typing.label), field, keys, answers);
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
    const field = list.querySelector('.games-view__row-field');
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
    $('games-view-saves').hidden = !panel;
    const typed = $('games-view-saves-list').contains(document.activeElement);
    if (!panel) { tendField($('games-view-saves-list'), null, typed); return; }
    $('games-view-saves-of').textContent = nameOf(g);
    const { rows, at } = savesAt();
    const press = change => () => { used('pointer'); Object.assign(panel, change); onSaves('a'); };
    $('games-view-saves-list').replaceChildren(...rows.map(r => {
      const li = el('li', `games-view__row${r === at ? ' is-at' : ''}`);
      const box = el(pressable(r) ? 'button' : 'div', 'games-view__row-go');
      if (pressable(r)) {
        Object.assign(box, { type: 'button', tabIndex: -1 });
        box.addEventListener('click', press({ at: r.id, act: -1, ask: false, edit: null, copies: null }));
      }
      const mark = r.icon ? iconOf(r.icon, 'games-view__row-mark') : saves.pic ? Object.assign(el('img', 'games-view__row-mark'), { src: saves.pic, alt: '', decoding: 'async' }) : el('span', 'games-view__row-mark');
      const name = el('span', 'games-view__row-name', r.name);
      if (r.on) name.append(el('span', 'games-view__row-tag', 'In use'));
      const words = el('span', 'games-view__row-words');
      words.append(name, ...[r.own, r.trainer, r.note].filter(Boolean).map(line => el('span', 'games-view__row-note', line)));
      box.append(mark, words);
      li.append(box);
      if (r !== at || panel.act < 0) return li;
      const act = r.acts[panel.act];
      if (panel.edit) { li.append(typeBox(act.type(), panel.edit, onSaves)); return li; }
      if (panel.copies) {
        const { rows: copies, at: on } = panel.copies;
        if (!copies?.length) { li.append(el('p', 'games-view__row-none', copies ? 'No earlier copies' : 'Reading its earlier copies…')); return li; }
        const list = el('ol', 'games-view__row-acts');
        list.setAttribute('aria-label', `Earlier copies of ${r.name}`);
        list.append(...copies.map((k, i) => {
          const b = el('button', `games-view__row-act${i === on ? ' is-at' : ''}`, k.words);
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
        const ask = el('div', 'games-view__row-ask');
        ask.setAttribute('role', 'alert');
        const answers = el('div', 'games-view__row-answers');
        answers.append(...['Keep it', 'Delete'].map((label, i) => {
          const b = el('button', 'games-view__answer rux--btn rux--btn--secondary', label);
          Object.assign(b, { type: 'button', tabIndex: -1 });
          b.setAttribute('aria-pressed', String(panel.yes === Boolean(i)));
          b.addEventListener('click', press({ yes: Boolean(i) }));
          return b;
        }));
        ask.append(el('p', 'games-view__row-asks', `Delete ${r.name}? ${act.ask}`), answers);
        li.append(ask);
        return li;
      }
      const list = el('ol', 'games-view__row-acts');
      list.append(...r.acts.map((a, i) => {
        const b = el('button', `games-view__row-act${a === act ? ' is-at' : ''}${a.ask ? ' games-view__row-act--danger' : ''}`, a.words);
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
    $('games-view-saves-list').querySelector('.is-at')?.scrollIntoView({ block: 'nearest' });
    tendField($('games-view-saves-list'), panel.edit, typed);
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
  for (const id of ['games-view-saves-shade', 'games-view-saves-close']) $(id).addEventListener('click', () => { if (panel) closeSaves(); });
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
    $('games-view-pads').hidden = !ctl;
    const typedIn = $('games-view-pads-list').contains(document.activeElement);
    if (!ctl) { tendField($('games-view-pads-list'), null, typedIn); return; }
    $('games-view-pads-of').textContent = L.padsFor();
    const at = controllerAt();
    const press = change => () => { used('pointer'); Object.assign(ctl, change); onControllers('a'); };
    const rows = ctl.rows.map(r => {
      const li = el('li', `games-view__row${r === at ? ' is-at' : ''}`);
      const box = el(r.acts.length ? 'button' : 'div', 'games-view__row-go');
      if (r.acts.length) {
        Object.assign(box, { type: 'button', tabIndex: -1 });
        box.addEventListener('click', press({ at: r.id, act: null, edit: null }));
      }
      const words = el('span', 'games-view__row-words');
      words.append(el('span', 'games-view__row-name', r.name), el('span', 'games-view__row-note', r.said));
      if (r.status) {
        const state = el('span', 'games-view__row-note games-view__row-state');
        state.append(el('span', `games-view__dot games-view__dot--${r.kind}`), [r.status, r.why].filter(Boolean).join(': '));
        words.append(state);
      }
      box.append(iconOf('#i-game--console', 'games-view__row-mark'), words);
      li.append(box);
      if (r !== at || !ctl.act) return li;
      if (ctl.edit) { li.append(typeBox(r.acts.find(a => a.id === ctl.act).type(), ctl.edit, onControllers)); return li; }
      const list = el('ol', 'games-view__row-acts');
      list.append(...r.acts.map((a, i) => {
        const b = el('button', `games-view__row-act${a.id === ctl.act ? ' is-at' : ''}`, a.words);
        Object.assign(b, { type: 'button', tabIndex: -1 });
        if (a.on !== undefined) { b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(a.on)); }
        if (a.on) b.append(iconOf('#i-checkmark', 'games-view__row-tick'));
        b.addEventListener('click', press({ act: a.id }));
        const item = el('li', i && r.acts[i - 1].group !== a.group ? 'games-view__row-gap' : '');
        item.append(b);
        return item;
      }));
      li.append(list);
      return li;
    });
    $('games-view-pads-list').replaceChildren(...(rows.length || !ctl.read ? rows : [el('li', 'games-view__row-none', 'No controller yet. Turn one on and press a button.')]));
    $('games-view-pads-list').querySelector('.games-view__row-act.is-at, .is-at')?.scrollIntoView({ block: 'nearest' });
    tendField($('games-view-pads-list'), ctl.edit, typedIn);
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
  for (const id of ['games-view-pads-shade', 'games-view-pads-close']) $(id).addEventListener('click', () => { if (ctl) closeControllers(); });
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
  // the rail, opens it on one row, a name being typed, and it closes as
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
    $('games-view-options').hidden = !opts;
    const typedIn = $('games-view-options-list').contains(document.activeElement);
    if (!opts) { tendField($('games-view-options-list'), null, typedIn); return; }
    $('games-view-options-label').textContent = opts.make ? 'Playlists' : 'Options';
    $('games-view-options-of').textContent = opts.make ? 'New playlist' : opts.list ? L.lists().find(p => p.id === opts.list)?.name ?? '' : nameOf(L.game());
    const at = optionAt();
    const press = change => () => { used('pointer'); Object.assign(opts, change); onOptions('a'); };
    $('games-view-options-list').replaceChildren(...opts.rows.map((o, i) => {
      const li = el('li', `games-view__opt${o === at ? ' is-at' : ''}${o.danger ? ' games-view__opt--danger' : ''}${i && opts.rows[i - 1].group !== o.group ? ' games-view__opt--first' : ''}`);
      const b = el('button', 'games-view__opt-go');
      Object.assign(b, { type: 'button', tabIndex: -1 });
      if (o.off) b.setAttribute('aria-disabled', 'true');
      if (o.on !== undefined) { b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', String(o.on)); }
      const tick = el('span', `games-view__opt-tick${o.on === undefined ? '' : ` games-view__opt-tick--box${o.on ? ' games-view__opt-tick--on' : ''}`}`);
      if (o.on) tick.append(iconOf('#i-checkmark', 'games-view__opt-check'));
      const words = el('span', 'games-view__opt-words');
      words.append(el('span', 'games-view__opt-name', o.words), ...(o.note ? [el('span', 'games-view__opt-note', o.note)] : []));
      b.append(tick, words);
      b.addEventListener('click', press({ at: o.id, ask: false, edit: null }));
      li.append(b);
      if (o === at && opts.edit) { li.append(typeBox(o.type(), opts.edit, onOptions, 'opt')); return li; }
      if (o !== at || !opts.ask) return li;
      const ask = el('div', 'games-view__opt-ask');
      ask.setAttribute('role', 'alert');
      const answers = el('div', 'games-view__opt-answers');
      answers.append(...['Keep it', o.yes].map((label, yes) => {
        const answer = el('button', 'games-view__answer rux--btn rux--btn--secondary', label);
        Object.assign(answer, { type: 'button', tabIndex: -1 });
        answer.setAttribute('aria-pressed', String(opts.yes === Boolean(yes)));
        answer.addEventListener('click', press({ yes: Boolean(yes) }));
        return answer;
      }));
      ask.append(el('p', 'games-view__opt-note', o.ask), answers);
      li.append(ask);
      return li;
    }));
    $('games-view-options-list').querySelector('.is-at')?.scrollIntoView({ block: 'nearest' });
    tendField($('games-view-options-list'), opts.edit, typedIn);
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
  for (const id of ['games-view-options-shade', 'games-view-options-close']) $(id).addEventListener('click', () => { if (opts) closeOptions(); });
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
        // now; a playlist made has the arrows, where they are in the rail.
        const kept = typing.keep(text);
        if (kept) Promise.resolve(kept).then(() => { if (!on) return; if (L.lists().length > had && zone === 'rail') { railAt = L.lists().length - 1; drawPlaces(); } drawWall(); drawGame(); if (opts) readOptions(); });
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
  // themselves, so it has no hints.
  function drawHints() {
    if (pointing) { $('games-view-hints').replaceChildren(); return; }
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
        : zone !== 'wall' ? [[['a'], 'Choose'], [['b'], 'Back']] : [...both, ...(low() ? [[['b'], 'First']] : [])];
    $('games-view-hints').replaceChildren(...hints.map(([moves, words]) => {
      const hint = el('span', 'games-view__hint');
      const one = moves.length === 1;
      hint.append(...moves.map((move, i) => {
        const b = el('button', 'games-view__hint-go');
        b.type = 'button';
        b.tabIndex = -1;
        b.append(cap(move));
        if (one) b.append(el('span', 'games-view__hint-words', words));
        else b.setAttribute('aria-label', `${words} ${i ? 'after' : 'before'}`);
        b.addEventListener('click', () => go(move));
        return b;
      }));
      if (!one) hint.append(el('span', 'games-view__hint-words', words));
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
    if (atTop) { page.scrollTo({ top: 0, behavior: 'auto' }); $('games-view-grid').scrollTo({ left: 0, behavior: 'auto' }); } else follow(true);
    drawGame();
    drawActs();
    drawHints();
  }
  // Whether the wall stands A to Z, so a bumper can go by the letter.
  const lettered = () => L.sorts().some(o => o.on && o.id === 'name');
  // The first game of the letter after, or before: of the chosen game's own
  // letter where it is not that letter's first. In another order a bumper
  // goes as many covers on, or back, as the row shows at once.
  function letter(after) {
    const all = games();
    const of = x => x.title.charAt(0).toUpperCase();
    const at = all.indexOf(L.game());
    if (at < 0) return;
    if (!lettered()) {
      const row = $('games-view-grid');
      const each = row.children.length > 1 ? row.children[1].offsetLeft - row.children[0].offsetLeft : row.clientWidth;
      const across = Math.max(1, Math.floor(row.clientWidth / Math.max(1, each)));
      const far = Math.max(0, Math.min(all.length - 1, at + (after ? across : -across)));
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
    else if (zone === 'rail') onRail(move);
    else if (zone === 'head') onHead(move);
    else if (['left', 'right', 'up', 'down'].includes(move)) onWall(move);
    else if (move === 'start') openOptions();
    else if (move === 'a') {
      const [, run] = L.next(g);
      if (run) run(); else if (L.stands(g).state === 'arriving') L.stop(g);
    } else if (move === 'b') {
      // From a cover along the row, back to its first game.
      if (low()) { L.sound('drop'); pick(games()[0], { quiet: true }); }
    } else if (move === 'lt' || move === 'rt') {
      const all = L.consoles();
      toPlace(all[(all.findIndex(c => c.id === L.chosen()) + (move === 'rt' ? 1 : -1) + all.length) % all.length]);
    } else if (move === 'lb' || move === 'rb') letter(move === 'rb');
    else if (move === 'l3') show();
    else if (move === 'select') { if (L.owner()) favourite(); }
    else if (move === 'x') { if (L.helper()) openSaves(); }
    else if (move === 'y') { if (L.helper()) openControllers(); }
  }
  // THE DRAG, with the mouse. A cover let go on its own console in the
  // rail plays, or downloads and then plays, and one let go on another cover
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
    const cover = under?.closest('#games-view-grid .games-view__cover');
    const to = cover && games().find(x => keyOf(x) === cover.dataset.game);
    const swap = to ? L.drop(g, { to }) : null;
    if (swap) return { ...swap, lit: cover };
    const place = under?.closest('#games-view-places [data-console]');
    const it = place && L.drop(g, { system: place.dataset.console });
    return it ? { ...it, lit: place } : null;
  }
  // A cover's picture is not dragged away as a file.
  root.addEventListener('dragstart', e => { if (e.target.closest?.('.games-view__cover')) e.preventDefault(); });
  root.addEventListener('pointerdown', e => {
    const src = e.target.closest?.('#games-view-grid .games-view__cover');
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
      // size, so the console it is held over, small in the rail, still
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
  // The held cover put back with no move, as where the pointer is lost.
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
  // The right stick scrolls the page while nothing is open over it, and
  // the row where the page has nowhere to scroll.
  R.onScroll(by => {
    if (!on || stage || panel || opts || ctl) return;
    if (page.scrollHeight > page.clientHeight + 1) page.scrollBy({ top: by, behavior: 'instant' });
    else $('games-view-grid').scrollBy({ left: by, behavior: 'instant' });
  });
  for (const type of ['gamepadconnected', 'gamepaddisconnected']) window.addEventListener(type, () => { if (on) { said.acts = ''; drawActs(); drawPlay(); drawHints(); } });
  document.addEventListener('visibilitychange', () => { if (!on) return; stopClip(); if (!document.hidden && shown) waitClip(shown); });

  // THE FACE the Library tells.
  const face = {
    // A helper that stops answering takes what needs it away.
    stood: () => {
      if (!L.helper()) { if (panel) closeSaves(); if (ctl) closeControllers(); }
      drawPlaces();
      drawWall();
      drawGame();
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
    saves: () => { drawGame(); drawActs(); drawSaves(); if (panel) drawHints(); },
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

  // THE GAMES ARE READ, and the view draws them.
  function open() {
    L = R.library;
    on = true;
    byPad = padOn();
    pointing = !byPad;
    heads();
    L.front(face);
    root.classList.toggle('games-view--pad', byPad);
    root.classList.toggle('games-view--point', pointing);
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
  // THERE ARE NO GAMES TO DRAW: the page's line for words says why in the
  // page's middle, in place of its loading shapes, as a failure where `bad`,
  // and with Try again where reading them failed.
  function none(text, { bad = false, again = false } = {}) {
    for (const shape of root.querySelectorAll('.games-view__skel-line, .games-view__skel-name')) shape.remove();
    root.classList.add('games-view--none');
    const retry = el('button', 'games-view__answer rux--btn rux--btn--secondary', 'Try again');
    retry.type = 'button';
    retry.addEventListener('click', () => location.reload());
    $('games-view-said').replaceChildren(el('span', 'games-view__said-words', text), ...(again ? [retry] : []));
    $('games-view-said').classList.toggle('games-view__said--bad', bad);
    if (again) retry.focus();
  }

  R.view = { open, none, failed: text => none(text, { bad: true, again: true }) };
})();
