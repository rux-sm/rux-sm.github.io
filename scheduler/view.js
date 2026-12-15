/* THE SAVED VIEW, BEFORE THE PAGE DRAWS. The view menu keeps its choices in
   `scheduler.view`, which data.js reads once the page has loaded. What
   changes the board's shape is set here, in the head, so the first paint is
   the board the page will draw:
   the bar's rows, on the week the moment the parser makes it, so its
   loading skeleton stands at the saved height rather than four lines.
   data.js keeps them in step after. The rows' names, the classes that hide
   them and the compact board's set are here, their one home, and data.js
   reads them from `window.SchedulerView`. */
(() => {
  /* The rows the view turns on and off. The destination with its times and
     the drivers with the bar's marks are on every bar. */
  const ROWS = ['client', 'update'];
  // The class that hides each row, written out in full so the check can read it.
  const HIDE_ROW = {
    client: 'scheduler-week--no-client',
    update: 'scheduler-week--no-update',
  };
  /* Compact is the destination and the drivers alone, half a bar's height,
     which a phone's board draws whatever the view holds. */
  const COMPACT = { client: false, update: false };

  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem('scheduler.view') || '{}') || {};
  } catch { /* A view that cannot be read draws the default week. */ }

  /* Dresses the week in the bar's rows: each row the view turns off hidden,
     and the count of lines, which app.css lays the bars and the bus tiles
     out by: the destination's and the drivers', one for each row on, and on
     a compact board, `compact`, one more, where the times stand under the
     destination. `shown` says whether a row is on. */
  function dress(week, shown, compact) {
    for (const r of ROWS) week.classList.toggle(HIDE_ROW[r], !shown(r));
    const count = String(2 + (compact ? 1 : 0) + ROWS.filter(shown).length);
    week.style.setProperty('--scheduler-bar-rows', count);
    week.dataset.barRows = count;
  }

  /* The saved rows, or on a phone's width the compact board's, set on the
     week as soon as it is parsed, before anything is painted. */
  const phone = matchMedia('(max-width: 41.98rem)').matches;
  const early = r => (phone ? COMPACT[r] : saved[r] !== false);
  const watch = new MutationObserver(() => {
    const week = document.getElementById('scheduler-week');
    if (!week) return;
    watch.disconnect();
    dress(week, early, phone);
  });
  watch.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => watch.disconnect(), { once: true });

  window.SchedulerView = { ROWS, HIDE_ROW, COMPACT, dress };
})();
