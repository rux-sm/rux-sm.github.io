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
   A window opens where `at` says, over every other; moved or sized, it stays
   so until it is closed, and one not moved keeps its place as the page changes
   under it. `sized` hears the width a person gives it, and `reset` that it
   goes back to its own place.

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
    const draw = to => { wide = win.held(to).w; win.place(to); };
    const place = () => { put = null; draw(at()); };
    // One just opened goes to its own place, over the rest.
    const sync = () => {
      const on = !el.hidden && el.classList.contains('frame-window');
      if (on && !shown) { place(); win.raise(); } else if (on && !put) place();
      shown = on;
    };
    const fit = () => {
      if (shown && put) draw(put = { ...put, w: at().w });
      else sync();
    };
    const float = on => { el.classList.toggle('frame-window', on); sync(); };
    const made = { el, float, sync, fit };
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
