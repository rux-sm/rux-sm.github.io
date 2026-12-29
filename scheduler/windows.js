/* ==========================================================================
   Rux Scheduler — THE WINDOWS OVER THE BOARD
   --------------------------------------------------------------------------
   Design's `frame-window` as the board uses it: when a window takes its own
   place, when it keeps the one a person gave it, and the middle of the page,
   where the trip editor and a record open.

   `floatingWindow(el, headClass, label, at, { sized, reset })` makes `el` one,
   dragged by the head it holds, and returns { el, float, sync, fit }:
     float(on)  whether it is a window now, or the page's own panel
     sync()     asked whenever the page is laid out or `el` is shown or hidden
     fit()      what it holds asks for another width
   Any number are open at once, and only the person closes one. A window opens
   over every other where `at` says, a place or several in the order they are
   wanted: the first where its head hides no other window's, and with none free,
   down from the first by a head at a time, so every head shows to be taken hold
   of. Moved or sized, it stays so until it is closed, and one not moved keeps
   its place as the page changes under it, unless `at` has it move over another
   window's head, when it takes the first place free again. `sized` hears the width a person
   gives it, and `reset` that it goes back to its own place.

   Needs Design's frame-window.js, loaded first.
   ========================================================================== */
(() => {
  'use strict';

  const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const toPx = raw => {
    const n = parseFloat(raw);
    if (!Number.isFinite(n)) return 0;
    return String(raw).trim().endsWith('rem') ? n * remPx() : n;
  };
  // A panel's width, from the token app.css gives it.
  const panelWidth = name => toPx(getComputedStyle(document.documentElement).getPropertyValue(name).trim());

  // How far a tall window stands from the header and the page's foot.
  const WINDOW_CLEAR = 32;
  const floatingWindows = [];
  function floatingWindow(el, headClass, label, at, { sized = null, reset = null } = {}) {
    const head = el?.querySelector(headClass);
    const win = head && window.Rux?.frameWindow?.attach(el, {
      head,
      label,
      min: { w: 20 * remPx(), h: 20 * remPx() },
      moved: to => {
        put = to;
        if (to.w !== wide) { wide = to.w; sized?.(wide); }
      },
      reset: () => { reset?.(); place(); },
    });
    if (!win) return null;
    // Where the person left it, or none while it stands in its own place.
    let put = null;
    let wide = 0;
    let shown = false;
    // The place last drawn, by its corner.
    let drawn = '';
    // Which of its places it took as it opened, counted on past the last by those a head further down.
    let turn = 0;
    const own = () => {
      const places = [at()].flat();
      if (turn < places.length) return places[turn];
      const down = (turn - places.length + 1) * head.offsetHeight;
      return { ...places[0], y: places[0].y + down, h: places[0].h - down };
    };
    // Where it is drawn, with its head's height, or none while it is shut.
    const stands = () => (shown ? { ...win.held(put ?? own()), head: head.offsetHeight } : null);
    // Whether its head would stand over half of another window's.
    const hidesHead = () => {
      const mine = win.held(own());
      return floatingWindows.some(other => {
        const its = other !== made && other.stands();
        if (!its || Math.abs(mine.y - its.y) >= its.head) return false;
        return Math.min(mine.x + mine.w, its.x + its.w) - Math.max(mine.x, its.x) > its.w / 2;
      });
    };
    const corner = to => { const { x, y } = win.held(to); return `${x},${y}`; };
    const draw = to => { wide = win.held(to).w; drawn = corner(to); win.place(to); };
    const place = () => {
      put = null;
      turn = 0;
      // Each window can be in the way of two places at most, so the count ends it.
      while (turn < 2 * floatingWindows.length && hidesHead()) turn += 1;
      draw(own());
    };
    // One just opened goes to its own place, over the rest.
    const sync = () => {
      const on = !el.hidden && el.classList.contains('frame-window');
      if (on && !shown) { place(); win.raise(); }
      else if (on && !put) { if (corner(own()) !== drawn && hidesHead()) place(); else draw(own()); }
      shown = on;
    };
    const fit = () => {
      if (shown && put) draw(put = { ...put, w: own().w });
      else sync();
    };
    const float = on => { el.classList.toggle('frame-window', on); sync(); };
    const made = { el, float, sync, fit, stands };
    floatingWindows.push(made);
    return made;
  }
  /* As tall as leaves 32px clear under the header and above the page's foot:
     an editor, a record and a page to read are each longer than the screen. */
  function windowTall() {
    const top = document.querySelector('.rux--header')?.getBoundingClientRect().bottom ?? 0;
    return { y: top + WINDOW_CLEAR, h: window.innerHeight - top - 2 * WINDOW_CLEAR };
  }
  // The middle of the page, where an editor opens.
  function windowMiddle() {
    const w = panelWidth('--scheduler-window-w');
    return { x: (document.documentElement.clientWidth - w) / 2, w, ...windowTall() };
  }
  window.addEventListener('resize', () => { for (const w of floatingWindows) w.sync(); });

  window.SchedulerWindows = { remPx, toPx, panelWidth, floatingWindow, floatingWindows, windowTall, windowMiddle };
})();
