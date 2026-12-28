/* Home's own behaviour: what the header's search narrows, and the number
   keys. The search itself, its button and Command K are Design's,
   /design/js/frame-search.js.
   /switcher.js fills the list after this file runs, so every reading of the
   tiles is taken when it is needed and none is kept. */
(() => {
  const list = document.getElementById('app-list');
  const search = document.getElementById('app-search-input');
  const none = document.getElementById('app-none');
  if (!list || !search) return;

  const tiles = () => [...list.querySelectorAll(':scope > li')];
  const link = li => li.querySelector('a');
  // A tile's name is its one span that is read aloud; the icon and the key
  // beside it are not part of what a search matches.
  const name = li => li.querySelector('span:not([aria-hidden])')?.textContent ?? '';

  // THE SEARCH NARROWS THE TILES to the names that hold what is typed,
  // whatever its case. A tile keeps its number while others are hidden, so a
  // key always opens the same app.
  const narrow = () => {
    const typed = search.value.trim().toLowerCase();
    let shown = 0;
    for (const li of tiles()) {
      li.hidden = !!typed && !name(li).toLowerCase().includes(typed);
      if (!li.hidden) shown++;
    }
    if (none) none.hidden = !typed || shown > 0;
  };
  search.addEventListener('input', narrow);

  // Enter in the search opens the first tile still shown.
  search.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    const first = tiles().find(li => !li.hidden);
    if (first) { event.preventDefault(); link(first).click(); }
  });

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return;
    // A NUMBER KEY OPENS ITS TILE, 1 to 9, unless the keyboard is typing
    // somewhere, a panel or dialog is open over the page, or the tile is
    // hidden by the search.
    if (event.metaKey || event.ctrlKey || !/^[1-9]$/.test(event.key)) return;
    const at = event.target;
    if (at instanceof Element && at.closest('input, textarea, select, [contenteditable], .rux--header-panel, .rux--modal')) return;
    if (document.querySelector('.rux--header-panel--expanded, .rux--modal.is-visible')) return;
    const li = tiles()[Number(event.key) - 1];
    if (li && !li.hidden) { event.preventDefault(); link(li).click(); }
  });
})();
