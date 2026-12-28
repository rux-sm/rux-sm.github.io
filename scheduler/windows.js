/* ==========================================================================
   Rux Scheduler — THE WINDOWS OVER A PAGE
   --------------------------------------------------------------------------
   Design's `frame-window` as the board and the Drivers and Fleet pages use
   it: when a window takes its own place, when it keeps the one a person gave
   it, and the middle of the page, where the trip editor and a record open.

   `floatingWindow(el, headClass, label, at, { sized, reset })` makes `el` one,
   dragged by the head it holds, and returns { el, float, sync, fit }:
     float(on)  whether it is a window now, or the page's own panel
     sync()     asked whenever the page is laid out or `el` is shown or hidden
     fit()      what it holds asks for another width
   A window opens where `at` says, over every other; moved or sized, it stays
   so until it is closed, and one not moved keeps its place as the page changes
   under it. `sized` hears the width a person gives it, and `reset` that it
   goes back to its own place.

   `overList(name, label, panel)` makes a record's column a window over its own
   list, `name` the record's as pair.js has it and `panel` what `records`
   returned.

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

  // How far a window stands from the header and the page's foot, at least.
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
  /* The middle of the page under the header, 32px clear of the header and the
     window's foot at least, as Carbon's modal stands. */
  function windowMiddle() {
    const top = document.querySelector('.rux--header')?.getBoundingClientRect().bottom ?? 0;
    const w = panelWidth('--scheduler-window-w');
    const h = Math.min(panelWidth('--scheduler-window-h'), window.innerHeight - top - 2 * WINDOW_CLEAR);
    return { x: (document.documentElement.clientWidth - w) / 2, y: top + (window.innerHeight - top - h) / 2, w, h };
  }
  /* A record stands over its list as it stands over the board, in the middle
     of the page, takes the focus as it opens and gives it back, and Escape in
     it closes it. A phone keeps it over the whole page. */
  function overList(name, label, panel) {
    const column = document.getElementById(`scheduler-${name}-column`);
    const phone = matchMedia('(max-width: 41.98rem)');
    const win = floatingWindow(column, '.rux--side-panel__header', `the ${label}`, windowMiddle);
    const float = () => win?.float(!phone.matches);
    float();
    phone.addEventListener('change', float);
    let opener = null;
    document.addEventListener(`scheduler:${name}-shown`, e => {
      win?.sync();
      if (phone.matches) return;
      if (!e.detail.open) { opener?.focus({ preventScroll: true }); opener = null; return; }
      if (column.contains(document.activeElement)) return;
      opener = document.activeElement;
      document.getElementById(`scheduler-${name}-close`).focus({ preventScroll: true });
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.defaultPrevented || phone.matches || !column.contains(document.activeElement)
        || document.querySelector('.rux--modal.is-visible')) return;
      e.preventDefault();
      panel.open(undefined);
    });
  }
  window.addEventListener('resize', () => { for (const w of floatingWindows) w.sync(); });

  window.SchedulerWindows = { remPx, toPx, panelWidth, WINDOW_CLEAR, floatingWindow, floatingWindows, windowMiddle, overList };
})();
