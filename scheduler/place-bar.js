/* ==========================================================================
   place-bar.js — A PHONE'S PLACES
   --------------------------------------------------------------------------
   Every page of the Scheduler carries the bar of places at its foot,
   Design's `frame-places`: Trips, Map, Drivers and More. It is drawn here,
   its one home, after the page's <main>, and app.css shows it below md
   alone, where it stands in for the side nav. A page in the bar is marked
   as the page; every other page is reached from More, so More is marked
   there. The root says the bar is drawn, `data-scheduler-places`, and which
   place the page is, for app.css to keep the page's foot clear of it.

   MORE WEARS A DOT WHILE ANYTHING IS DUE in the office's three lists, whose
   page, To do, is More's first row, and that row says how many. to-do-due.js
   counts it, by the lists' own rules, and the pages that show no list do not
   carry those rules, so on a phone, where the bar shows, this fetches the
   ones a page lacks once the page has loaded. It counts again when a list
   on the page is read, `scheduler:to-do-changed` or `scheduler:to-do-rows`,
   and when a person comes back to the page, and says each count as
   `scheduler:to-do-due`.

   A page framed in the board's panel, as Forms and the Quote calculator are
   beside the week, is not a place to go from, so it draws no bar.
   ========================================================================== */
(() => {
  'use strict';

  if (window.self !== window.top) return;

  const SVG = 'http://www.w3.org/2000/svg';
  // A place: its address, its page's file, its word and its icon, named whole so the sprite carries it.
  const PLACES = [
    { href: './', file: 'index.html', name: 'trips', word: 'Trips', icon: '#i-calendar' },
    { href: 'live.html', file: 'live.html', name: 'map', word: 'Map', icon: '#r-route' },
    { href: 'drivers.html', file: 'drivers.html', name: 'drivers', word: 'Drivers', icon: '#i-user--multiple' },
    { href: 'more.html', file: 'more.html', name: 'more', word: 'More', icon: '#i-overflow-menu--horizontal' },
  ];

  // What to-do-due.js counts by, each file's export and the file, in the order they load.
  const RULES = [
    ['SchedulerRequirements', 'requirements.js'], ['SchedulerLegFacts', 'leg-facts.js'], ['SchedulerBilling', 'billing.js'],
    ['SchedulerFollowUp', 'follow-up.js'], ['SchedulerChecklist', 'checklist.js'], ['SchedulerTripShape', 'trip-shape.js'],
    ['SchedulerPastMidnight', 'past-midnight.js'], ['SchedulerWeek', 'week.js'], ['SchedulerClashes', 'clashes.js'],
    ['SchedulerToDo', 'to-do.js'], ['SchedulerVehicles', 'vehicles.js'], ['SchedulerAvailability', 'availability.js'],
    ['SchedulerWaiting', 'waiting.js'], ['SchedulerToDoDue', 'to-do-due.js'],
  ];

  const file = location.pathname.split('/').pop() || 'index.html';
  const own = PLACES.find(place => place.file === file);

  const bar = document.createElement('nav');
  bar.className = 'frame-places scheduler-places';
  bar.setAttribute('aria-label', 'Places');
  for (const place of PLACES) {
    const link = document.createElement('a');
    link.className = 'frame-place';
    link.href = place.href;
    if (place === own) link.setAttribute('aria-current', 'page');
    else if (!own && place.file === 'more.html') link.setAttribute('aria-current', 'true');
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('width', '24');
    svg.setAttribute('height', '24');
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(SVG, 'use');
    use.setAttribute('href', place.icon);
    svg.appendChild(use);
    link.append(svg, place.word);
    bar.appendChild(link);
  }

  document.documentElement.dataset.schedulerPlaces = own?.name ?? '';
  // The page's foot grows by the bar, app.css's, which the board's height is fitted to.
  window.Rux?.schedule?.fit();

  const main = document.querySelector('main');
  if (main) main.after(bar);
  else document.body.appendChild(bar);

  // -- what is due ----------------------------------------------------------
  const narrow = window.matchMedia('(max-width: 41.98rem)');
  const more = bar.lastElementChild;
  let staff = null;     // whether a staff member is logged in, asked once
  let rules = null;     // the rules' loading, asked once

  const loadRules = () => Promise.all(RULES.filter(([name]) => !window[name]).map(([, src]) => new Promise((done, failed) => {
    // Not async, so they run in the order asked for, each after what it reads.
    document.head.appendChild(Object.assign(document.createElement('script'), { src, async: false, onload: done, onerror: failed }));
  })));

  function draw({ total }) {
    more.querySelectorAll('.rux--badge-indicator, .rux--visually-hidden').forEach(n => n.remove());
    if (total) {
      const dot = document.createElement('div');
      dot.className = 'rux--badge-indicator';
      const said = document.createElement('span');
      said.className = 'rux--visually-hidden';
      said.textContent = `, ${total} due`;
      more.append(said, dot);
    }
    const row = document.getElementById('scheduler-more-due');
    if (row) {
      row.textContent = total ? `${total} due` : '';
      row.hidden = !total;
    }
  }

  async function count() {
    const account = window.Rux?.account;
    if (!narrow.matches || !account?.client) return;
    staff ??= account.person().then(me => !!me?.staff, () => false);
    if (!await staff) return;
    try {
      await (rules ??= loadRules());
      const due = await window.SchedulerToDoDue.read(account.client);
      draw(due);
      document.dispatchEvent(new CustomEvent('scheduler:to-do-due', { detail: due }));
    } catch { /* the bar keeps the last count it had, and the next reading asks again */ }
  }
  // A burst of readings, as a page with the lists makes when it opens, counts once.
  let timer = null;
  const soon = () => { clearTimeout(timer); timer = setTimeout(count, 400); };
  narrow.addEventListener('change', soon);
  document.addEventListener('scheduler:to-do-changed', soon);
  document.addEventListener('scheduler:to-do-rows', soon);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') soon(); });
  soon();
})();
