/* ==========================================================================
   Games: the loading covers' shape, read before the first paint.

   library.js keeps, in this browser, the box shape of the console the page
   last opened on. The page's script tag for this file stands right under
   the covers' list, so the skeleton covers stand in that shape from the
   first paint and never change shape as the rest of the scripts arrive.
   ========================================================================== */
(() => {
  'use strict';
  let box = 0;
  try { box = Number(localStorage.getItem('emu-box')); } catch { /* a browser that keeps nothing shows the covers' usual shape */ }
  if (!(box > 0)) return;
  const list = document.getElementById('games-games');
  list.style.setProperty('--games-box', box);
  list.classList.toggle('games-games__list--wide', box > 1.2);
})();
