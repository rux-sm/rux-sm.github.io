/* ==========================================================================
   Design — FRAME STICKY: the row that stays at a scroller's top
   --------------------------------------------------------------------------
   Requires nothing. The behaviour of `frame-sticky` in css/rux-frame.css, a
   part of a page's frame that Carbon lacks: Carbon has no sticky header that
   changes once something scrolls under it, so there is no Carbon behaviour
   to match.

   STUCK IS TWO THINGS AT ONCE. A row is marked `data-stuck` while it stands
   at its sticky top and what scrolls it has scrolled, so a row that starts
   lower, under a picture, is marked only once it reaches the top, and a row
   that starts at the top is marked once anything moves under it.

   EVERY ROW ON THE PAGE, WHENEVER IT COMES. Each `frame-sticky` is found as
   it is added, and every row is read again when anything on the page
   scrolls and when the window resizes, so a scroller that only starts to
   scroll once the page has loaded is never missed. A row's scroller is the
   nearest ancestor that clips up and down, as the browser's sticky takes
   it, else the page. A page that moves a scroller itself without a scroll
   event, or changes what stands above a row, calls `Rux.frameSticky.sync()`.
   ========================================================================== */

/* BEHAVIOUR: derived · rux's own, after the header of a music player's
   panes, driven by hand in Chrome on the Games Library's two sticky rows. */
(() => {
  'use strict';
  const ROW = '.frame-sticky';
  const rows = new Set();

  const scrollerOf = row => {
    for (let el = row.parentElement; el && el !== document.body; el = el.parentElement) {
      const { overflowY } = getComputedStyle(el);
      if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'hidden') return el;
    }
    return null;
  };

  function read(row) {
    const box = scrollerOf(row);
    const scrolled = box ? box.scrollTop > 0 : window.scrollY > 0;
    const top = box ? box.getBoundingClientRect().top + box.clientTop : 0;
    const at = top + (parseFloat(getComputedStyle(row).insetBlockStart) || 0);
    row.toggleAttribute('data-stuck', scrolled && row.getBoundingClientRect().top <= at + 0.5);
  }

  function sync() {
    for (const row of rows) {
      if (!row.isConnected) { rows.delete(row); continue; }
      read(row);
    }
  }

  function add(row) {
    if (rows.has(row)) return;
    rows.add(row);
    read(row);
  }

  const scan = root => {
    if (root.matches?.(ROW)) add(root);
    root.querySelectorAll?.(ROW).forEach(add);
  };
  scan(document);
  new MutationObserver(list => {
    for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) scan(n);
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('scroll', sync, { capture: true, passive: true });
  window.addEventListener('resize', sync, { passive: true });

  window.Rux = window.Rux || {};
  window.Rux.frameSticky = { sync };
})();
