/* ==========================================================================
   Rux Scheduler — WEEK VIEWS, a phone's week as its trips and as its buses
   --------------------------------------------------------------------------
   On a phone the week is drawn two ways, which the content switcher over it
   picks. Trips is the week as a list of its days, each day's head saying
   how many trips are on it and how many buses are free, and under it a row
   a trip. Buses is the whole week on one screen: a column a day under a
   head that carries the day's free buses, a row a bus, and a trip a bar in
   its colour across its days, with no words on one day.

   `trips(model)` and `buses(model)` each hand back the view's element, drawn
   from the model data.js builds out of the board's own layout, so the two
   and the Mac's board cannot differ about which bus has which trip on
   which day:
     days   seven of { day, today, free, trips, mark }: `day` its ISO date,
            `free` the active buses with no trip and no day out on it,
            `trips` the trips on it and `mark` the worst alert of them,
            'warning', 'error' or null;
     rows   Buses' rows, each { kind, id, name, words, lanes, bars, off,
            empty, open }: `kind` is 'bus', 'partner', 'open' or
            'cancelled'; `bars` are { key, start, span, lane, fromPrev,
            toNext, hue, label, tone, words, marked }, days counted from the
            week's first; `off` the days out, { start, span, words };
            `empty` the days a new trip can start on; and `open`, on the
            row of trips with no bus, how many there are on each day;
     list   Trips' rows, a list a day of { key, hue, where, who, when,
            tone, tag, words, marked };
     busy   true while the week's trips are not read yet.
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

  // An alert's dot, drawn on a bar or at a trip's end, with its word for a screen reader in the parent's name.
  const dot = tone => {
    const mark = el('span', 'scheduler-wk__dot');
    mark.dataset.tone = tone;
    mark.setAttribute('aria-hidden', 'true');
    return mark;
  };

  // -- Trips ----------------------------------------------------------------
  function tripRow(t) {
    const row = el('button', `scheduler-wk__trip scheduler-bar--${t.hue}`);
    row.type = 'button';
    row.dataset.wkKey = t.key;
    if (t.marked) row.dataset.marked = '';
    const words = el('span', 'scheduler-wk__trip-words');
    const where = el('span', 'scheduler-wk__where', t.where);
    words.append(where, el('span', 'scheduler-wk__who', t.who));
    const end = el('span', 'scheduler-wk__trip-end');
    if (t.tone) end.appendChild(dot(t.tone));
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
  // A row's place across the days: the day's column, the head's being the first.
  const across = (node, start, span) => { node.style.gridColumn = `${start + 2} / span ${span}`; };
  function barEl(b) {
    const bar = el('button', `scheduler-wk__bar scheduler-bar--${b.hue}`);
    bar.type = 'button';
    bar.dataset.wkKey = b.key;
    across(bar, b.start, b.span);
    bar.style.gridRow = String(b.lane + 1);
    if (b.fromPrev) bar.dataset.fromPrev = '';
    if (b.toNext) bar.dataset.toNext = '';
    if (b.marked) bar.dataset.marked = '';
    if (b.label && b.span > 1) bar.appendChild(el('span', 'scheduler-wk__label', b.label));
    if (b.tone) bar.appendChild(dot(b.tone));
    bar.setAttribute('aria-label', b.words);
    return bar;
  }
  function rowEl(r, model) {
    const row = el('div', 'scheduler-wk__row');
    row.dataset.kind = r.kind;
    row.style.setProperty('--scheduler-wk-lanes', String(Math.max(1, r.lanes)));
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', r.words);
    if (r.kind === 'bus') {
      const head = el('button', 'scheduler-wk__head', r.name);
      head.type = 'button';
      head.dataset.screenOpen = `bus:${r.id}`;
      head.setAttribute('aria-label', r.words);
      row.appendChild(head);
    } else row.appendChild(el('span', 'scheduler-wk__head'));
    for (const w of r.off) {
      const off = el('span', 'scheduler-wk__off');
      across(off, w.start, w.span);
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
      across(cell, i, 1);
      cell.setAttribute('aria-label', `New trip on ${r.name}, ${LONG.format(parseISO(day.day))}`);
      row.appendChild(cell);
    }
    (r.open ?? []).forEach((n, i) => {
      if (!n) return;
      const cell = el('button', 'scheduler-wk__count', String(n));
      cell.type = 'button';
      cell.dataset.wkDay = model.days[i].day;
      across(cell, i, 1);
      cell.setAttribute('aria-label', `${count(n, 'trip')} with no ${vehicleWord(1)} on ${LONG.format(parseISO(model.days[i].day))}`);
      row.appendChild(cell);
    });
    for (const b of r.bars) row.appendChild(barEl(b));
    return row;
  }
  function buses(model) {
    const box = el('div', 'scheduler-wk__buses');
    if (model.busy) box.setAttribute('aria-busy', 'true');
    const top = el('div', 'scheduler-wk__top');
    top.appendChild(el('span', 'scheduler-wk__free-word', 'Free'));
    for (const d of model.days) {
      const date = parseISO(d.day);
      const col = el('span', 'scheduler-wk__col');
      if (d.today) col.dataset.today = '';
      col.append(el('span', 'scheduler-wk__dow', LETTER.format(date)), el('span', 'scheduler-wk__num', String(date.getDate())),
        el('span', 'scheduler-wk__free', model.busy ? '' : String(d.free)));
      col.setAttribute('role', 'img');
      col.setAttribute('aria-label', `${LONG.format(date)}${model.busy ? '' : `: ${count(d.free, `${vehicleWord(1)} free`, `${vehicleWord(2)} free`)}`}`);
      top.appendChild(col);
    }
    box.appendChild(top);
    for (const r of model.rows) {
      // A row that is not a bus of the fleet says what it is on a line over it, the head having no room for its name.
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
