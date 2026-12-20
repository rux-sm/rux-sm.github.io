/* ==========================================================================
   Rux Scheduler — THE CREW TIP, who is on a bar whose drivers row is cut
   --------------------------------------------------------------------------
   A mouse resting on a drivers row that shortens or cuts a name, or counts
   the seats past its second as "+1", opens a tile under it: every seat's marks as the bar draws them, the full name, and the
   role with where the seat stands. A row that shows everyone whole opens
   nothing. The words are each seat's `data-name` and `data-said`, which
   bar.js and road-bar.js write.

   It is for reading only and takes no pointer, so a seat under it is still
   pressed for its list and right-clicked for its menu, and it stays shut
   while a seat's list is open. A touch opens nothing: the trip's own sheet
   lists its drivers.
   ========================================================================== */
(() => {
  'use strict';
  const WAIT_MS = 500;
  const AREA = '.scheduler-bar__drivers > .scheduler-bar__crew';
  let tip = null, row = null, timer = 0;

  const short = e => e.scrollWidth > e.clientWidth + 1;
  const seatsOf = r => [...r.querySelectorAll(':scope > .scheduler-bar__crew > .scheduler-crew[data-name]')];
  // A row cuts a name, or counts the seats past its second, "+1", in their place.
  const cut = r => [...r.querySelectorAll(AREA)].some(box =>
    short(box) || box.querySelector(':scope > .scheduler-bar__more') || [...box.querySelectorAll('.scheduler-crew__name')].some(short));

  function close() {
    clearTimeout(timer);
    tip?.remove();
    tip = row = null;
  }

  function open() {
    const listed = row?.querySelector('[data-menu-opener][aria-expanded="true"]');
    const seats = row?.isConnected && !listed && cut(row) ? seatsOf(row) : [];
    if (!seats.length) return;
    tip = document.createElement('div');
    tip.className = 'scheduler-crew-tip';
    tip.popover = 'manual';
    tip.setAttribute('role', 'tooltip');
    for (const seat of seats) {
      const line = document.createElement('div');
      line.className = 'scheduler-crew-tip__seat';
      const mark = seat.querySelector(':scope > .scheduler-crew__mark')?.cloneNode(true) ?? document.createElement('span');
      const words = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'scheduler-crew-tip__name';
      name.textContent = seat.dataset.name;
      const said = document.createElement('div');
      said.className = 'scheduler-crew-tip__said';
      said.textContent = seat.dataset.said;
      words.append(name, said);
      line.append(mark, words);
      // The state the seat shows, its answer or its duty, ends the line.
      const state = seat.querySelector(':scope > .scheduler-crew__state:not([hidden])');
      if (state) line.appendChild(state.cloneNode(true));
      tip.appendChild(line);
    }
    document.body.appendChild(tip);
    tip.showPopover();
    // Under the row, or over it where the window ends first, and inside its sides.
    const at = row.getBoundingClientRect(), size = tip.getBoundingClientRect();
    const below = at.bottom + 4 + size.height <= innerHeight - 8;
    tip.style.top = `${below ? at.bottom + 4 : Math.max(8, at.top - 4 - size.height)}px`;
    tip.style.left = `${Math.max(8, Math.min(at.left, innerWidth - size.width - 8))}px`;
  }

  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    const next = e.target.closest?.(AREA)?.parentElement ?? null;
    if (next === row) return;
    close();
    if (!next) return;
    row = next;
    timer = setTimeout(open, WAIT_MS);
  });
  document.addEventListener('pointerout', e => { if (!e.relatedTarget) close(); });
  for (const type of ['pointerdown', 'contextmenu', 'keydown', 'scroll', 'wheel']) {
    document.addEventListener(type, close, { capture: true, passive: true });
  }
})();
