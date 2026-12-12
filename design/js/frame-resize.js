/* ==========================================================================
   Design — FRAME RESIZE: the handle that drags a pane wider
   --------------------------------------------------------------------------
   Requires nothing. The behaviour of `frame-resize` in css/rux-frame.css, a
   part of a page's frame that Carbon lacks: Carbon has no splitter, so there
   is no Carbon behaviour to match, and this follows the window splitter of
   the ARIA Authoring Practices: a focusable separator that carries its
   value, moved by the arrow keys.

   THE PAGE OWNS THE WIDTH. This module never writes a size. It asks the page
   how wide the pane is and how far it may go, and hands back the width the
   pointer or a key asks for, held to those limits; the page sets it however
   its layout takes it, a custom property or a column. So one handle serves a
   panel beside a board and a pane of a grid alike.

   A DRAG IS ONE WRITE A FRAME. The pointer is captured by the handle, so a
   frame or a picture under it does not take the drag; the limits are read
   once, as the pointer goes down, and the width is handed over once a frame
   however fast the pointer moves, with `dragging` true so the page can do
   only what a moving edge needs and leave the rest for `end`.

   `Rux.frameResize.attach(handle, options)` takes
     width()            the pane's width now, in px
     limits()           { min, max } in px
     set(px, dragging)  the page sets the pane that wide
     end()              a drag is over, or a key has moved it
     reset()            a double-click: back to the page's own width
     label              what a screen reader calls the handle
     grows              1 where dragging toward the line's end widens the
                        pane, as for a pane at the start; -1 for one at the end
     step               px an arrow key moves it, 16 unless given; Shift
                        moves it four steps
   and returns { sync }, which writes the handle's values again after the
   page has changed the width itself.
   ========================================================================== */

/* BEHAVIOUR: derived · rux's own — Carbon has no splitter to capture. It
   follows the window splitter of the ARIA Authoring Practices, and was
   driven by hand in Chrome, with the pointer, the arrow keys and a
   double-click, on the scheduler's document panel and on Games' side panes;
   no check drives it. */
(() => {
  'use strict';
  const Rux = (window.Rux = window.Rux || {});

  function attach(handle, { width, limits, set, end = () => {}, reset = () => {}, label = 'Resize', grows = 1, step = 16 }) {
    handle.setAttribute('role', 'separator');
    handle.setAttribute('aria-orientation', 'vertical');
    handle.setAttribute('aria-label', label);
    handle.title = 'Drag to resize, double-click to reset';
    handle.tabIndex = 0;

    const held = (px, { min, max }) => Math.min(max, Math.max(min, px));
    // Toward the line's end is right, but for a page read right to left.
    const way = () => grows * (getComputedStyle(handle).direction === 'rtl' ? -1 : 1);
    function sync() {
      const { min, max } = limits();
      handle.setAttribute('aria-valuemin', String(Math.round(min)));
      handle.setAttribute('aria-valuemax', String(Math.round(max)));
      handle.setAttribute('aria-valuenow', String(Math.round(width())));
    }

    handle.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      const startX = e.clientX;
      const startW = width();
      const range = limits();
      const sign = way();
      handle.setPointerCapture(e.pointerId);
      handle.setAttribute('data-dragging', '');
      let x = startX;
      let pending = 0;
      const apply = () => {
        pending = 0;
        const w = held(startW + (x - startX) * sign, range);
        set(w, true);
        handle.setAttribute('aria-valuenow', String(Math.round(w)));
      };
      const move = ev => {
        x = ev.clientX;
        if (!pending) pending = requestAnimationFrame(apply);
      };
      const stop = () => {
        cancelAnimationFrame(pending);
        if (pending) apply();
        handle.removeAttribute('data-dragging');
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', stop);
        handle.removeEventListener('pointercancel', stop);
        sync();
        end();
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', stop);
      handle.addEventListener('pointercancel', stop);
    });
    handle.addEventListener('keydown', e => {
      const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      set(held(width() + dir * way() * (e.shiftKey ? 4 : 1) * step, limits()), false);
      sync();
      end();
    });
    // Its values are read as it takes the focus, so they are the page's as it stands.
    handle.addEventListener('focus', sync);
    handle.addEventListener('dblclick', () => { reset(); sync(); });
    return { sync };
  }

  Rux.frameResize = { attach };
})();
