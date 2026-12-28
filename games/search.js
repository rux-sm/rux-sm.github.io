/* ==========================================================================
   search.js — Search, in every page's header
   --------------------------------------------------------------------------
   The one search finds any game in the collection by its title, from
   every page's header, in Design's modal that each page carries as #games-search-modal. A game picked is chosen in the Library:
   in place on the Library's own page, through `R.found`, which library.js
   gives, and from any other page by its link, /games/?game=<system>/<title>,
   which library.js reads. The games are
   read the first time the window opens. ⌘K or Ctrl+K opens it too.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const $ = id => document.getElementById(id);
  const { el } = R;
  const open = $('games-search-open');
  if (!R?.data) { open.hidden = true; return; }

  const MOST = 50;
  const input = $('games-search-input');
  let games = null;
  let reading = false;

  // The Library is the folder this script is in, which a page in a folder under it is not.
  const library = new URL('.', document.currentScript.src).pathname;
  const hrefOf = g => `${library}?game=${encodeURIComponent(`${g.system}/${g.title}`)}`;

  // Nothing is drawn until the games are read, so a search typed meanwhile is not said to find none.
  async function read() {
    if (games || reading) return;
    reading = true;
    try { games = (await R.data.games()).sort((a, b) => a.title.localeCompare(b.title)); }
    catch (error) {
      console.error(error);
      reading = false;
      $('games-search-note').textContent = 'Games could not read the collection. Try again.';
      $('games-search-note').hidden = false;
      return;
    }
    render();
  }

  function render() {
    if (!games) return;
    const q = input.value.trim().toLowerCase();
    const list = $('games-search-list');
    const note = $('games-search-note');
    list.replaceChildren();
    if (!q) { list.hidden = true; note.hidden = true; return; }
    const found = games.filter(g => g.title.toLowerCase().includes(q) || R.nameOf(g).toLowerCase().includes(q));
    for (const g of found.slice(0, MOST)) {
      const li = el('li', 'rux--contained-list-item rux--contained-list-item--clickable');
      const a = el('a', 'rux--contained-list-item__content games-row');
      a.href = hrefOf(g);
      a.dataset.found = `${g.system}/${g.title}`;
      const main = el('span', 'games-row__main');
      main.append(el('span', '', R.nameOf(g)), el('span', 'games-row__sub', [R.systemName(g.system), g.region].filter(Boolean).join(' · ')));
      a.append(main);
      li.append(a);
      list.append(li);
    }
    list.hidden = !found.length;
    note.hidden = false;
    note.textContent = !found.length ? 'No games match.'
      : found.length > MOST ? `The first ${MOST} of ${found.length} games. Type more to narrow them.`
      : `${found.length} ${found.length === 1 ? 'game' : 'games'}`;
  }

  input.addEventListener('input', render);
  // Enter goes to the first game found.
  input.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const first = $('games-search-list').querySelector('a');
    if (first) { e.preventDefault(); first.click(); }
  });
  // A game picked on the Library's own page is chosen there in place, and
  // the window closes. Its link is followed where no page takes it, as on
  // any other page or before the Library has read its games, and for a
  // press that asks the browser for a new tab or window.
  $('games-search-list').addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!R.found?.(a.dataset.found)) return;
    e.preventDefault();
    window.Rux.modal.close('games-search-modal');
    // The next search starts empty, as it does on a page just read.
    input.value = '';
    render();
  });
  $('games-search-modal').addEventListener('rux:modal-opened', () => { read(); input.select(); });
  document.addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); window.Rux.modal.open('games-search-modal', open); }
  });
})();
