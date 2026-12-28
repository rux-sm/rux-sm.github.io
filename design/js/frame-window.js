/* ==========================================================================
   Design — FRAME WINDOW: a window that floats over the page
   --------------------------------------------------------------------------
   Requires nothing. The behaviour of `frame-window` in css/rux-frame.css, a
   part of a page's frame that Carbon lacks: Carbon's modal sets the page
   aside and stands still, and this does neither.

   THE PAGE SAYS WHERE, THIS HOLDS IT. The page hands over a place, in px of
   the browser's window, and this draws it held to what is on screen: its top
   never goes over the page's header, and enough of its head to take hold of
   always shows. The place asked for is kept as asked, so a browser window
   made small and large again leaves it where it was.

   THE WINDOW LAST USED STANDS OVER THE OTHERS: a press in one or the focus
   coming to it raises it, as `raise` does for one the page has just opened. A
   press in a page framed inside one is told only by the focus leaving for it.
   Each keeps its place in the order, `--frame-window-z`, over the page and
   under the header, Carbon's menus and its modals.

   A DRAG IS ONE WRITE A FRAME. The pointer is captured by what it went down
   on, so a frame under it does not take the drag. A button or a link in the
   head keeps its own press. A head lifted out to the browser's top layer, as
   a popover is, has left its window and does not drag it.

   `Rux.frameWindow.attach(box, options)` takes
     head        what the pointer drags the window by, inside the box
     label       what a screen reader calls the window, "the trip editor"
     min         { w, h } in px, the least it is sized to
     moved(at)   the person has moved or sized it, to { x, y, w, h }
     reset()     a double-click on the head, or Enter on a handle: back to
                 the page's own place
     step        px an arrow key moves or sizes it, 16 unless given; Shift
                 makes it four steps
   and returns { place(at), held(at), raise() }: `place` puts it there,
   `held` answers where a place would be drawn, and `raise` stands it over
   the page's other windows.
   ========================================================================== */

/* BEHAVIOUR: derived · rux's own — Carbon has no window to capture. It was
   driven by hand in Chrome, with the pointer, the arrow keys and a
   double-click, on the scheduler's trip editor; no check drives it. */
(() => {
  'use strict';
  const Rux = (window.Rux = window.Rux || {});
  // How much of the head stays on screen past either side, in px.
  const GRIP = 120;
  // The page's windows, the one on top last.
  const order = [];
  function raiseBox(box) {
    if (order.at(-1) === box) return;
    const at = order.indexOf(box);
    if (at >= 0) order.splice(at, 1);
    order.push(box);
    order.forEach((b, i) => b.style.setProperty('--frame-window-z', String(i)));
  }

  function attach(box, { head, label = 'the window', min = { w: 320, h: 320 }, moved = () => {}, reset = () => {}, step = 16 }) {
    let asked = null;
    const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), Math.max(lo, hi));

    function held({ x, y, w, h }) {
      const top = Math.max(0, document.querySelector('.rux--header')?.getBoundingClientRect().bottom ?? 0);
      const wide = document.documentElement.clientWidth;
      const tall = window.innerHeight;
      const width = Math.round(clamp(w, Math.min(min.w, wide), wide));
      const height = Math.round(clamp(h, Math.min(min.h, tall - top), tall - top));
      return {
        x: Math.round(clamp(x, GRIP - width, wide - GRIP)),
        y: Math.round(clamp(y, top, tall - (head.offsetHeight || 40))),
        w: width,
        h: height,
      };
    }
    function draw() {
      if (!asked) return;
      const at = held(asked);
      for (const key of ['x', 'y', 'w', 'h']) box.style.setProperty(`--frame-window-${key}`, `${at[key]}px`);
    }
    function place(at) { asked = { ...at }; draw(); }
    // What the person asked for is kept as it was drawn, so nothing past an edge has to be dragged back.
    function settle(at) { asked = held(at); draw(); }

    // A drag on `el`, `change` turning the place it began at and how far the pointer went into the next.
    function drag(el, change, skip = null) {
      el.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !asked || !box.classList.contains('frame-window') || (skip && e.target.closest(skip)) || el.closest(':popover-open')) return;
        e.preventDefault();
        const from = held(asked);
        const startX = e.clientX;
        const startY = e.clientY;
        let dx = 0;
        let dy = 0;
        let pending = 0;
        let went = false;
        el.setPointerCapture(e.pointerId);
        const apply = () => { pending = 0; settle(change(from, dx, dy)); };
        const move = ev => {
          dx = ev.clientX - startX;
          dy = ev.clientY - startY;
          if (!went && Math.hypot(dx, dy) < 3) return;
          went = true;
          box.setAttribute('data-dragging', '');
          if (!pending) pending = requestAnimationFrame(apply);
        };
        const stop = () => {
          if (pending) { cancelAnimationFrame(pending); apply(); }
          box.removeAttribute('data-dragging');
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', stop);
          el.removeEventListener('pointercancel', stop);
          if (went) moved({ ...asked });
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', stop);
        el.addEventListener('pointercancel', stop);
      });
    }
    function handle(name, words, change) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `frame-window__${name}`;
      b.setAttribute('aria-label', `${words} ${label}: arrow keys, or Enter to put it back`);
      b.addEventListener('keydown', e => {
        const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!by || !asked || e.metaKey || e.ctrlKey || e.altKey) return;
        e.preventDefault();
        e.stopPropagation();
        const far = step * (e.shiftKey ? 4 : 1);
        settle(change(held(asked), by[0] * far, by[1] * far));
        moved({ ...asked });
      });
      // A pointer's click has a count; the keyboard's has none.
      b.addEventListener('click', e => { if (!e.detail) reset(); });
      box.append(b);
      return b;
    }
    const shift = (at, dx, dy) => ({ ...at, x: at.x + dx, y: at.y + dy });
    // Sized from its lower corner, which stops at the browser window's edges.
    const grow = (at, dx, dy) => ({
      ...at,
      w: clamp(at.w + dx, min.w, document.documentElement.clientWidth - at.x),
      h: clamp(at.h + dy, min.h, window.innerHeight - at.y),
    });
    const presses = 'button, a, input, select, textarea';
    head.classList.add('frame-window__head');
    handle('move', 'Move', shift);
    drag(head, shift, presses);
    drag(handle('size', 'Size', grow), grow);
    head.addEventListener('dblclick', e => {
      if (box.classList.contains('frame-window') && !e.target.closest(presses) && !head.closest(':popover-open')) reset();
    });
    window.addEventListener('resize', draw);
    const raise = () => raiseBox(box);
    raise();
    // Heard on the way down, so a control that keeps its press to itself raises it too.
    box.addEventListener('pointerdown', raise, true);
    box.addEventListener('focusin', raise);
    window.addEventListener('blur', () => setTimeout(() => {
      if (document.activeElement?.tagName === 'IFRAME' && box.contains(document.activeElement)) raise();
    }));
    return { place, held, raise };
  }

  Rux.frameWindow = { attach };
})();
