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

  const main = document.querySelector('main');
  if (main) main.after(bar);
  else document.body.appendChild(bar);
})();
