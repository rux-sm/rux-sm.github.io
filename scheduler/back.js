/* ==========================================================================
   Rux Scheduler — A PAGE'S BACK, ON A PHONE
   --------------------------------------------------------------------------
   Forms and the Quote calculator are panels beside the week on a computer,
   where the panel's head and its close are the way back. Standing alone on
   a phone they have neither, so each page carries `.scheduler-back` over its
   title, which app.css shows below md alone.

   BACK GOES WHERE THE PAGE WAS OPENED FROM, as the phone's own back does,
   when that was a page of this site: anything else, a bookmark or a link
   from outside, has no page of ours behind it, and the link's own address
   is followed instead. Framed in the board's panel the Back is taken out.
   ========================================================================== */
(() => {
  'use strict';

  const back = document.querySelector('.scheduler-back');
  if (!back) return;
  if (window.self !== window.top) {
    back.remove();
    return;
  }
  back.addEventListener('click', e => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    let from = null;
    try { from = new URL(document.referrer); } catch { /* opened from nowhere */ }
    if (from?.origin !== location.origin || history.length < 2) return;
    e.preventDefault();
    history.back();
  });
})();
