/* ==========================================================================
   Rux Scheduler — WEEK VIEWS, a phone's week as its trips and as its buses
   --------------------------------------------------------------------------
   On a phone the week is drawn two ways, which the content switcher over it
   picks, Buses under the name By bus and Trips under By day. Trips is the week as a list of its days, each day's head saying
   how many trips are on it and how many buses are free, and under it a row
   a trip. Buses is a week on screen out of the board's whole run of days,
   which a finger scrolls sideways: a column a day under its weekday and
   date, today's shaded down the rows, a row a bus, its number over its type, and a trip a bar in its colour across
   its days, saying where it goes over who drives it. Only the days near the ones on screen are drawn, the model's.

   `trips(model)` and `buses(model)` each hand back the view's element, drawn
   from the model data.js builds out of the board's own layout, so the two
   and the Mac's board cannot differ about which bus has which trip on
   which day:
     from   how many days the model's first is from the run's first, and
     total  how many days the run has, both Buses';
     days   the model's days, a week for Trips, each { day, today, free,
            trips, held }: `day` its ISO date, `free` the active buses
            with no trip and no day out on it, `trips` the trips on it and
            `held` whether its trips are read;
     rows   Buses' rows, each { kind, id, name, number, type, icon, words, lanes, bars, off,
            empty, open }: `kind` is 'bus', 'partner', 'open' or
            'cancelled'; `number` and `type` are a bus's, vehicles.js's `parts`, and `icon` its type's drawing; `bars` are { key, start, span, lane, hue, label,
            crew, words, marked, out }, days counted from the model's first,
            `label` where it goes, `crew` its
            driver, with a count of the rest, and `out` the day of its own it
            stands on while its bus is out, else null; `off` the days out, { start, span, words };
            `empty` the days a new trip can start on; and `open`, on the
            row of trips with no bus, how many there are on each day;
     list   Trips' rows, a list a day of { key, hue, where, who, when,
            tag, words, marked, out }, `out` today's while a bus is out on it;
     busy   true while the trips of the days on screen are not read yet.
   `buses(model, box)` draws into the box it made before, where it is
   handed one, so the scroll it stands in keeps its place.
   `loading()` is the week before its first read.

   What is pressed is told by an attribute, which data.js acts on:
   `data-wk-key` a trip's bar, `data-wk-new` an empty day, with its
   `data-day` and `data-bus`, `data-wk-day` a day to list, and
   `data-screen-open`, screens.js's, a bus.

   Nothing here reads the page or the database, and every value is written
   with textContent.
   ========================================================================== */
(() => {
  'use strict';

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const parseISO = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const LETTER = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });
  const SHORT = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
  const LONG = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const vehicleWord = n => window.SchedulerVehicles?.word(n) ?? (n === 1 ? 'vehicle' : 'vehicles');

  // -- Trips ----------------------------------------------------------------
  function tripRow(t) {
    const row = el('button', `scheduler-wk__trip scheduler-bar--${t.hue}`);
    row.toggleAttribute('data-out', !!t.out);
    row.type = 'button';
    row.dataset.wkKey = t.key;
    if (t.marked) row.dataset.marked = '';
    const words = el('span', 'scheduler-wk__trip-words');
    const where = el('span', 'scheduler-wk__where', t.where);
    words.append(where, el('span', 'scheduler-wk__who', t.who));
    const end = el('span', 'scheduler-wk__trip-end');
    if (t.tag) end.appendChild(el('span', 'rux--tag rux--tag--sm rux--layout--size-sm rux--tag--gray', t.tag));
    else if (t.when) end.appendChild(el('span', 'scheduler-wk__when', t.when));
    row.append(el('span', 'scheduler-wk__pip'), words, end);
    row.setAttribute('aria-label', t.words);
    return row;
  }
  function trips(model) {
    const box = el('div', 'scheduler-wk__days');
    if (model.busy) box.setAttribute('aria-busy', 'true');
    model.days.forEach((d, i) => {
      const date = parseISO(d.day);
      const section = el('section', 'scheduler-wk__day');
      section.dataset.day = d.day;
      const head = el('h3', 'scheduler-wk__day-head');
      const name = el('span', 'scheduler-wk__day-name', `${SHORT.format(date)} ${date.getDate()}`);
      if (d.today) { name.dataset.today = ''; name.append(' · Today'); }
      head.append(name, el('span', 'scheduler-wk__day-sum', model.busy ? 'Loading…'
        : `${d.trips ? count(d.trips, 'trip') : 'No trips'} · ${d.free} free`));
      head.setAttribute('aria-label', `${LONG.format(date)}: ${model.busy ? 'loading' : `${count(d.trips, 'trip')}, ${count(d.free, `${vehicleWord(1)} free`, `${vehicleWord(2)} free`)}`}`);
      section.appendChild(head);
      if (model.list[i].length) {
        const list = el('ul', 'scheduler-wk__list');
        for (const t of model.list[i]) { const li = el('li'); li.appendChild(tripRow(t)); list.appendChild(li); }
        section.appendChild(list);
      }
      box.appendChild(section);
    });
    return box;
  }

  // -- Buses ----------------------------------------------------------------
  // A row's place across the run's days: the day's column, the head's being the first.
  const across = (node, start, span) => { node.style.gridColumn = `${start + 2} / span ${span}`; };
  function barEl(b, from) {
    const bar = el('button', `scheduler-wk__bar scheduler-bar--${b.hue}`);
    bar.type = 'button';
    bar.dataset.wkKey = b.key;
    across(bar, from + b.start, b.span);
    bar.style.gridRow = String(b.lane + 1);
    if (b.marked) bar.dataset.marked = '';
    const words = el('span', 'scheduler-wk__words');
    // Out, its words stand on today alone, as the Mac's do, so they are one day's.
    if (b.out != null) { bar.dataset.out = ''; bar.style.setProperty('--scheduler-wk-out', b.out); }
    if (b.label) words.appendChild(el('span', 'scheduler-wk__label', b.label));
    if (b.crew) words.appendChild(el('span', 'scheduler-wk__crew', b.crew));
    bar.appendChild(words);
    bar.setAttribute('aria-label', b.words);
    return bar;
  }
  function drawing(href) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    const use = document.createElementNS(NS, 'use');
    for (const [k, v] of Object.entries({ width: '16', height: '16', viewBox: '0 0 32 32', fill: 'currentColor', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
    use.setAttribute('href', href);
    svg.appendChild(use);
    return svg;
  }
  function rowEl(r, model) {
    const row = el('div', 'scheduler-wk__row');
    row.dataset.kind = r.kind;
    row.style.setProperty('--scheduler-wk-lanes', String(Math.max(1, r.lanes)));
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', r.words);
    if (r.kind === 'bus') {
      // Its number over its type, or its type's drawing over it where it has no number of its own.
      const head = el('button', 'scheduler-wk__head');
      if (r.number) head.appendChild(el('span', 'scheduler-wk__number', r.number));
      else if (r.icon) head.appendChild(drawing(r.icon));
      if (r.type) head.appendChild(el('span', 'scheduler-wk__type', r.type));
      head.type = 'button';
      head.dataset.screenOpen = `bus:${r.id}`;
      head.setAttribute('aria-label', r.words);
      row.appendChild(head);
    } else row.appendChild(el('span', 'scheduler-wk__head'));
    for (const w of r.off) {
      const off = el('span', 'scheduler-wk__off');
      across(off, model.from + w.start, w.span);
      off.setAttribute('role', 'img');
      off.setAttribute('aria-label', w.words);
      row.appendChild(off);
    }
    for (const i of r.empty) {
      const day = model.days[i];
      const cell = el('button', 'scheduler-wk__cell');
      cell.type = 'button';
      cell.dataset.wkNew = '';
      cell.dataset.day = day.day;
      if (r.kind === 'bus') cell.dataset.bus = String(r.id);
      across(cell, model.from + i, 1);
      cell.setAttribute('aria-label', `New trip on ${r.name}, ${LONG.format(parseISO(day.day))}`);
      row.appendChild(cell);
    }
    (r.open ?? []).forEach((n, i) => {
      if (!n) return;
      const cell = el('button', 'scheduler-wk__count', String(n));
      cell.type = 'button';
      cell.dataset.wkDay = model.days[i].day;
      across(cell, model.from + i, 1);
      cell.setAttribute('aria-label', `${count(n, 'trip')} with no ${vehicleWord(1)} on ${LONG.format(parseISO(model.days[i].day))}`);
      row.appendChild(cell);
    });
    for (const b of r.bars) row.appendChild(barEl(b, model.from));
    return row;
  }
  /* The run's days, one element each behind the rows and as tall as them
     all, which is where a scroll across comes to rest. */
  function daysEl(total) {
    const days = el('div', 'scheduler-wk__rests');
    days.setAttribute('aria-hidden', 'true');
    days.dataset.total = String(total);
    for (let i = 0; i < total; i++) days.appendChild(el('span', 'scheduler-wk__day-at'));
    return days;
  }
  function buses(model, into = null) {
    const kept = into?.classList.contains('scheduler-wk__buses') && into.firstElementChild?.dataset.total === String(model.total);
    const box = kept ? into : el('div', 'scheduler-wk__buses');
    if (!kept) {
      box.style.setProperty('--scheduler-wk-days', String(model.total));
      box.append(daysEl(model.total), el('div', 'scheduler-wk__top'));
    }
    if (model.busy) box.setAttribute('aria-busy', 'true');
    else box.removeAttribute('aria-busy');
    const top = box.children[1];
    // The corner over the bus column, which the days pass under.
    const corner = el('span', 'scheduler-wk__corner');
    const cols = model.days.map((d, i) => {
      const date = parseISO(d.day);
      const col = el('span', 'scheduler-wk__col');
      if (d.today) col.dataset.today = '';
      across(col, model.from + i, 1);
      col.append(el('span', 'scheduler-wk__dow', LETTER.format(date)), el('span', 'scheduler-wk__num', String(date.getDate())));
      col.setAttribute('role', 'img');
      col.setAttribute('aria-label', LONG.format(date));
      return col;
    });
    top.replaceChildren(corner, ...cols);
    // Today's place in the run, which app.css shades down the rows, or none where it is not drawn.
    const today = model.days.findIndex(d => d.today);
    if (today < 0) box.style.removeProperty('--scheduler-wk-today');
    else box.style.setProperty('--scheduler-wk-today', String(model.from + today));
    box.toggleAttribute('data-today', today >= 0);
    while (top.nextSibling) top.nextSibling.remove();
    for (const r of model.rows) {
      // A row that is no bus of the fleet's has its name on a line over it.
      if (r.kind !== 'bus') box.appendChild(el('p', 'scheduler-wk__group', r.name));
      box.appendChild(rowEl(r, model));
    }
    return box;
  }

  // The week before its first read: lines of Carbon's skeleton text.
  function loading() {
    const box = el('div', 'scheduler-wk__loading');
    box.setAttribute('aria-busy', 'true');
    for (let i = 0; i < 6; i++) box.appendChild(el('p', 'rux--skeleton__text'));
    return box;
  }

  window.SchedulerWeekViews = { trips, buses, loading };
})();
