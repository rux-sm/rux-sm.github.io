/* ==========================================================================
   gamepad.js — a game controller as moves
   --------------------------------------------------------------------------
   Chrome's Gamepad API read once a frame while a controller is connected,
   and told as moves: up, down, left and right from the d-pad or the left
   stick, `start` from Start or +, `select` from View, Select or −, `l3` and `r3` from the left and right sticks pressed in, `lb`
   and `rb` from the bumpers, `lt` and `rt` from the triggers, and `a`, `b`,
   `x` and `y` from the face buttons as they are labelled: on a
   Nintendo layout, a Pro Controller or a controller in its mode, A is the
   right button and B the bottom one, X the top and Y the left; on any
   other, A is the bottom one and Y the top.
   Chrome names a controller by its maker's number, Nintendo's 057e. A held
   direction repeats after 400ms, then every 120ms; a button counts once per
   press, and not at all where its press began while no frame was read, as
   while a game covers the page, so the buttons held to quit a game move
   nothing as the page comes back. B held a second is told once more, as
   `hold-b`. The right stick is told as pixels to scroll, each frame it
   leans.
   Moves are told only while the page has focus, and not while
   `R.pauseMoves(true, why)` holds them for any reason. `R.onPad(fn)` hears
   the moves and `R.onScroll(fn)` the scrolling. A controller Set up has
   learned is read by the buttons it learned, `R.padButtons(map)` giving
   each model's, by its maker's and product's numbers, as the position each
   of Chrome's standard buttons is, null for one that does not answer.
   ========================================================================== */
(() => {
  'use strict';

  const listeners = new Set();
  const scrollers = new Set();
  const held = {};
  let frame = 0;
  let before = 0;

  function read(now) {
    const pad = [...(navigator.getGamepads?.() ?? [])].find(Boolean);
    if (!pad) { frame = 0; before = 0; return; }
    // The right stick scrolls, faster the further it leans: past a fifth of
    // its way, up to 1600px a second at its edge, on a curve so a small lean
    // reads closely.
    const lean = pad.axes[3] ?? 0;
    const since = before ? Math.min(now - before, 50) : 0;
    // Chrome reads no frame while the page is covered or hidden.
    const away = before && now - before > AWAY;
    before = now;
    if (Math.abs(lean) > 0.2 && since) {
      const far = (Math.abs(lean) - 0.2) / 0.8;
      scroll(Math.sign(lean) * far * far * 1.6 * since);
    }
    // Chrome's standard order, by position, as pads.js names it.
    const kept = learned.get(modelOf(pad));
    const button = i => {
      const at = kept && STANDARD[i] in kept ? kept[STANDARD[i]] : i;
      return at != null && Boolean(pad.buttons[at]?.pressed);
    };
    const axis = i => pad.axes[i] ?? 0;
    const state = {
      up: button(12) || axis(1) < -0.5, down: button(13) || axis(1) > 0.5,
      left: button(14) || axis(0) < -0.5, right: button(15) || axis(0) > 0.5,
      a: button(nintendo(pad) ? 1 : 0), b: button(nintendo(pad) ? 0 : 1), start: button(9),
      x: button(nintendo(pad) ? 3 : 2), y: button(nintendo(pad) ? 2 : 3), select: button(8), l3: button(10), r3: button(11),
      lb: button(4), rb: button(5), lt: button(6), rt: button(7),
    };
    for (const [move, on] of Object.entries(state)) {
      if (!on) { delete held[move]; continue; }
      const repeats = ['up', 'down', 'left', 'right'].includes(move);
      if (!held[move]) { held[move] = now + 400; if (!away) tell(move); }
      else if (repeats && now >= held[move]) { held[move] = now + 120; tell(move); }
      // B held a second is a move of its own, said once.
      else if (move === 'b' && now >= held.b + 600) { held.b = Infinity; tell('hold-b'); }
    }
    frame = requestAnimationFrame(read);
  }
  // The longest two frames stand apart, in ms, while the page is in view.
  const AWAY = 500;
  const nintendo = pad => /vendor: ?057e/i.test(pad.id);
  const STANDARD = ['south', 'east', 'west', 'north', 'l', 'r', 'zl', 'zr', 'minus', 'plus', 'l3', 'r3', 'up', 'down', 'left', 'right', 'home', 'capture'];
  const modelOf = pad => {
    const m = pad.id.match(/Vendor:\s*([0-9a-f]{4})\s*Product:\s*([0-9a-f]{4})/i) ?? pad.id.match(/^([0-9a-f]{4})-([0-9a-f]{4})-/i);
    return m ? `${m[1]}:${m[2]}`.toLowerCase() : '';
  };
  let learned = new Map();
  // Moves wait while a page learns which button a press is, so that press
  // does not also choose or close something, and while a game that Games started
  // is open, so its controllers play the game and move nothing here. Each
  // holder says why, and moves come back when none holds them.
  const holds = new Set();
  const tell = move => { if (!holds.size && document.hasFocus()) for (const fn of listeners) fn(move); };
  const scroll = by => { if (!holds.size && document.hasFocus()) for (const fn of scrollers) fn(by); };
  const listen = () => { if (!frame) frame = requestAnimationFrame(read); };
  window.addEventListener('gamepadconnected', listen);
  listen();

  window.Emu = Object.assign(window.Emu || {}, { onPad: fn => { listeners.add(fn); listen(); }, onScroll: fn => { scrollers.add(fn); listen(); }, pauseMoves: (on, why = 'press') => { if (on) holds.add(why); else holds.delete(why); }, padButtons: map => { learned = map; } });
})();
