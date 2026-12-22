/* ==========================================================================
   to-do-page.js — THE TO DO PAGE, A PHONE'S THREE LISTS OF THE OFFICE'S WORK
   --------------------------------------------------------------------------
   to-do.html is the first row of a phone's More, where the board's panes
   have no room: the to do list, which to-do-list.js draws and works as it
   does in the board's pane, Waiting, which waiting-list.js does, and the
   trips to follow up, drawn here. One stands at a time, picked by a switcher
   whose words carry how many of that list are due, as to-do-due.js counts
   them and place-bar.js says, so the three add up to the count More's row
   says. `?list=waiting` and `?list=follow-ups` open the page on a list, and
   the pick is kept in the address, so coming back from a trip finds it.

   THE FOLLOW-UPS are every trip follow-up.js says asks for one, the ones due
   first, then the longest quiet, as the Trips page's Needs follow-up stands.
   A row is the lists' tile, the whole of it a link to its trip: the day it
   leaves, in the error colour when it is due, and how long it has been quiet,
   then where it goes and who for, then what it waits on. Nothing here marks
   one done, because it asks while it is true.

   Needs to-do-rows.js, which reads the trips and the office's wait,
   follow-up.js, to-do-list.js, waiting-list.js and place-bar.js, and
   Design's content-switcher.js.
   ========================================================================== */
(() => {
  'use strict';

  const FollowUp = window.SchedulerFollowUp;
  const Rows = window.SchedulerToDoRows;
  const switcher = document.getElementById('scheduler-to-do-lists');
  const list = document.getElementById('scheduler-follow-ups');
  if (!switcher || !list) return;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const parseISO = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const day = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const dayYear = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  // "Leaves Thu, Jan 7", or "Left" for a trip that has, the year said where it is not this one.
  const leaves = trip => {
    if (!trip.start_date) return 'No date';
    const d = parseISO(trip.start_date);
    return `${FollowUp.daysToGo(trip) < 0 ? 'Left' : 'Leaves'} ${(d.getFullYear() === new Date().getFullYear() ? day : dayYear).format(d)}`;
  };

  // -- the follow-ups ---------------------------------------------------------
  function rowOf(trip) {
    const link = el('a', 'scheduler-to-do__link');
    link.href = `./?trip=${encodeURIComponent(trip.id)}&date=${encodeURIComponent(trip.start_date || '')}`;
    const context = el('div', 'scheduler-to-do__context');
    const due = FollowUp.due(trip);
    context.appendChild(el('span', `scheduler-to-do__when${due ? ' scheduler-to-do__when--late' : ''}`, leaves(trip)));
    const since = FollowUp.quietSince(trip);
    const ago = since ? FollowUp.agoShort(since) : null;
    if (ago) context.appendChild(el('span', 'scheduler-to-do__number', ago === 'today' ? 'Told today' : `Quiet ${ago}`));
    link.append(context,
      el('div', 'scheduler-to-do__what', [trip.destination, trip.customer].filter(Boolean).join(' · ') || trip.trip_ref || 'Trip'),
      el('div', 'scheduler-to-do__asks', FollowUp.waitsOf(trip).map(w => FollowUp.WORDS[w]).join(' · ')));
    const row = el('li', 'scheduler-to-do__row');
    row.appendChild(link);
    return row;
  }

  function drawFollowUps() {
    const failure = Rows.failure();
    const asks = [...Rows.trips().values()].filter(FollowUp.asks)
      .sort((a, b) => Number(FollowUp.due(b)) - Number(FollowUp.due(a)) || FollowUp.quietFirst(a, b));
    if (!asks.length) {
      list.replaceChildren(el('p', 'scheduler-to-do__none', failure || 'No trip waits on a customer.'));
      return;
    }
    const ul = el('ul', 'scheduler-to-do__rows');
    ul.setAttribute('role', 'list');
    ul.append(...asks.map(rowOf));
    list.replaceChildren(...(failure ? [el('p', 'scheduler-to-do__error', failure)] : []), ul);
  }

  // The first reading fills the page; a later one is a trip that changed, which may have freed a bus.
  let read = false;
  document.addEventListener('scheduler:to-do-rows', () => {
    drawFollowUps();
    if (read) window.SchedulerWaitingList?.reload();
    read = true;
  });

  // -- the three lists --------------------------------------------------------
  const options = [...switcher.querySelectorAll('[data-list]')];
  function show(name) {
    for (const o of options) document.getElementById(o.getAttribute('aria-controls')).hidden = o.dataset.list !== name;
  }
  const asked = options.find(o => o.dataset.list === new URLSearchParams(location.search).get('list'));
  // The page is written with its first list showing, so only an address naming another changes it.
  if (asked) {
    window.Rux?.contentSwitcher?.select(switcher, asked, { focus: false, silent: true });
    show(asked.dataset.list);
  }
  switcher.addEventListener('rux:content-switcher-selected', () => {
    const name = switcher.querySelector('[aria-selected="true"]').dataset.list;
    show(name);
    history.replaceState(history.state, '', name === options[0].dataset.list ? location.pathname : `${location.pathname}?list=${name}`);
    window.scrollTo(0, 0);
  });

  document.addEventListener('scheduler:to-do-due', e => {
    for (const o of options) {
      const n = e.detail[o.dataset.due];
      o.querySelector('.scheduler-to-do__due').textContent = n ? ` ${n}` : '';
      o.setAttribute('aria-label', n ? `${o.dataset.name}, ${n} due` : o.dataset.name);
    }
  });
})();
