/* THE BOARD'S BAR HEIGHT, BEFORE THE PAGE DRAWS. A bar is four lines on a
   full board: the destination, the customer, the newest update and the
   drivers. A compact board, a phone's, is three: the destination, its
   times and the drivers, the rest of what a trip says being its sheet's.
   The week is dressed in its count and class the moment the parser makes
   it, so the loading skeleton stands at the height the page will draw;
   data.js dresses it again as the board changes. The count, and the class
   that hides the customer and update rows, are here, their one home, and
   data.js and the components page read them from `window.SchedulerView`. */
(() => {
  /* Dresses the week for a full board or a compact one: the count of lines
     app.css lays the bars and the bus tiles out by, and on a compact board
     `scheduler-week--compact`, which hides the rows it has no line for. */
  function dress(week, compact) {
    const count = compact ? '3' : '4';
    week.classList.toggle('scheduler-week--compact', compact);
    week.style.setProperty('--scheduler-bar-rows', count);
    week.dataset.barRows = count;
  }

  const watch = new MutationObserver(() => {
    const week = document.getElementById('scheduler-week');
    if (!week) return;
    watch.disconnect();
    dress(week, matchMedia('(max-width: 41.98rem)').matches);
  });
  watch.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => watch.disconnect(), { once: true });

  window.SchedulerView = { dress };
})();
