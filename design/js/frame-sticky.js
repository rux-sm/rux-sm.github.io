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

   A ROW ABOVE ITS SCROLLER names it: `data-frame-sticky-for="<id>"` marks a
   row that stands outside what scrolls, over the box with that id, stuck
   whenever that box has scrolled at all. The box may be a frame of this
   origin, whose page scrolls in its own window: the row is stuck once that
   page has scrolled, read again as each page loads in it, and a frame of
   another origin, whose scroll the page cannot see, never sticks it.

   WHAT A SCROLL COSTS. A row's scroller is found once, as the row is added,
   as the nearest ancestor that clips up and down, the way the browser's
   sticky takes it, else the page. A scroll then reads only the rows of the
   box that scrolled, once a frame, and writes a row only when it changes;
   a scroll of any box no row belongs to reads nothing. Rows are found
   again when the window resizes, and a page that moves a scroller without
   a scroll event, or moves a row to another scroller, calls
   `Rux.frameSticky.sync()`.

   WHY A SCRIPT. Chrome's `scroll-state(stuck)` query styles only what is
   inside the stuck row, cannot see a box beside it, and Safari and Firefox
   lack it, so one script serves every row and every browser alike.
   ========================================================================== */

/* BEHAVIOUR: derived · rux's own, after the header of a music player's
   panes, driven by hand in Chrome on the Games Library's two sticky rows. */
(() => {
  'use strict';
  const ROW = '.frame-sticky';
  const PAGE = document;
  /* Each row's box and how it reads; each box's rows. */
  const rows = new Map();
  const byBox = new Map();
  const seen = new WeakSet();
  const due = new Set();
  let frame = 0;

  const scrollerOf = row => {
    for (let el = row.parentElement; el && el !== document.body; el = el.parentElement) {
      const { overflowY } = getComputedStyle(el);
      if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'hidden') return el;
    }
    return PAGE;
  };

  function place(row) {
    const old = rows.get(row);
    if (old) byBox.get(old.box)?.delete(row);
    const id = row.dataset.frameStickyFor;
    const box = id ? document.getElementById(id) || PAGE : scrollerOf(row);
    const inset = id ? 0 : parseFloat(getComputedStyle(row).insetBlockStart) || 0;
    rows.set(row, { box, above: !!id, inset });
    if (!byBox.has(box)) byBox.set(box, new Set());
    byBox.get(box).add(row);
  }

  // How far a frame's own page has scrolled, nothing where it is another origin's.
  const frameScroll = frame => { try { return frame.contentWindow?.scrollY ?? 0; } catch { return 0; } };

  function read(row) {
    const { box, above, inset } = rows.get(row);
    const page = box === PAGE;
    const scrolled = page ? window.scrollY > 0 : box.tagName === 'IFRAME' ? frameScroll(box) > 0 : box.scrollTop > 0;
    let stuck = scrolled;
    if (stuck && !above) {
      const top = page ? 0 : box.getBoundingClientRect().top + box.clientTop;
      stuck = row.getBoundingClientRect().top <= top + inset + 0.5;
    }
    if (stuck !== row.hasAttribute('data-stuck')) row.toggleAttribute('data-stuck', stuck);
  }

  function drop(row) {
    byBox.get(rows.get(row).box)?.delete(row);
    rows.delete(row);
  }

  function readBox(box) {
    for (const row of byBox.get(box) || []) row.isConnected ? read(row) : drop(row);
  }

  function sync() {
    for (const row of [...rows.keys()]) {
      if (!row.isConnected) { drop(row); continue; }
      place(row);
      read(row);
    }
  }

  function add(row) {
    if (rows.has(row)) return;
    place(row);
    read(row);
  }

  /* A box no row was placed in, scrolling for the first time, may be one a
     row's scroller became after the row came, or one a row names that was
     replaced: those rows are placed again, once. */
  function adopt(box) {
    seen.add(box);
    for (const row of [...rows.keys()]) {
      const named = row.dataset.frameStickyFor;
      if (named ? named === box.id : box.contains(row)) place(row);
    }
    return !!byBox.get(box)?.size;
  }

  function onScroll(e) {
    const box = e.target === document || e.target === document.documentElement ? PAGE : e.target;
    if (!byBox.get(box)?.size && (seen.has(box) || !adopt(box))) return;
    due.add(box);
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      for (const b of due) readBox(b);
      due.clear();
    });
  }

  const scan = root => {
    if (root.matches?.(ROW)) add(root);
    root.querySelectorAll?.(ROW).forEach(add);
  };
  scan(document);
  new MutationObserver(list => {
    for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) scan(n);
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  /* A frame's page scrolls in its window, which no scroll here hears, and a
     new page in it, or a new frame under the same id, is a new window: each
     load places the rows named for it again and listens to its page. */
  document.addEventListener('load', e => {
    const box = e.target;
    if (box.tagName !== 'IFRAME' || !box.id) return;
    const named = [...rows.keys()].filter(row => row.dataset.frameStickyFor === box.id);
    if (!named.length) return;
    named.forEach(place);
    readBox(box);
    try {
      box.contentWindow.addEventListener('scroll', () => onScroll({ target: box }), { passive: true });
    } catch { /* another origin's page, which never sticks the row */ }
  }, true);
  window.addEventListener('resize', sync, { passive: true });

  window.Rux = window.Rux || {};
  window.Rux.frameSticky = { sync };
})();
