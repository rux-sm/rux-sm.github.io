/* ==========================================================================
   fleet.js — THE FLEET PAGE
   --------------------------------------------------------------------------
   fleet.html lists every vehicle, a unit. fleet.html?id=<bus id> opens one in
   bus-record.js's record and fleet.html?new a new one, in a window over the
   list, as the board opens it, and over the whole page on a phone. A unit's
   type is one of the office's own list, which the Vehicle types dialog edits,
   and vehicles.js names a unit everywhere.

   The list sorts itself rather than through js/data-table.js, because the
   fleet's own order is by type and model year and two columns sort by the
   date they describe, not by their text.

   THE FLEET'S ORDER IS THE TYPE, in the list's order, then the model year,
   newest first, units of one year by their number, and no year last.
   `buses.sort_order` carries it, because the board draws its rows from that
   column, and a Save of a unit or of the types renumbers it, so the board and
   this list never disagree about which row is which.
   ========================================================================== */
(() => {
  'use strict';

  const { $, el, svgUse, statusTag } = window.SchedulerPair;
  const record = window.SchedulerBusRecord;
  const { pair, panel, BUS_COLUMNS, WARN_DAYS, STATE, state, noun, heldBy, indicator, day, daysUntil, longDate, plural } = record;
  const Vehicles = window.SchedulerVehicles;
  const LegFacts = window.SchedulerLegFacts;
  // The fleet's order, one comparator for the list and the board, is vehicles.js's.
  const { numberOf, typeRank, fleetOrder } = Vehicles;

  let client = null;

  /* Whichever of the insurance, registration and inspection expires first.
     `rank` sorts the list: the soonest first, and nothing on file last. */
  const COMPLIANCE_DATES = [
    ['Insurance', 'insurance_exp'],
    ['Registration', 'registration_exp'],
    ['Inspection', 'inspection_exp'],
  ];
  function expiryState(what, when) {
    const n = daysUntil(when);
    if (n < 0) return { kind: 'expired', text: `${what} expired ${plural(-n, 'day')} ago`, rank: n };
    if (n === 0) return { kind: 'soon', text: `${what} expires today`, rank: n };
    if (n <= WARN_DAYS) return { kind: 'soon', text: `${what} expires in ${plural(n, 'day')}`, rank: n };
    return { kind: 'ok', text: longDate(when), rank: n };
  }
  /* The column is headed Compliance, so what the cell shows names the document
     itself: the tooltip spells out all three and says which one the cell is
     about, since only the soonest to expire is drawn. */
  const COMPLIANCE_NAMES = 'Insurance, registration and inspection';
  function compliance(b) {
    const dates = COMPLIANCE_DATES.map(([what, col]) => [what, day(b[col])])
      .filter(([, v]) => v)
      .sort((x, y) => x[1].localeCompare(y[1]));
    if (!dates.length) {
      return { kind: 'none', text: 'Not on file', rank: Number.MAX_SAFE_INTEGER,
               hint: `${COMPLIANCE_NAMES}: none on file.` };
    }
    const soonest = expiryState(dates[0][0], dates[0][1]);
    const rest = dates.slice(1).map(([what, when]) => `${what.toLowerCase()} ${longDate(when)}`);
    soonest.hint = `${COMPLIANCE_NAMES}. Soonest: ${dates[0][0].toLowerCase()} ${longDate(dates[0][1])}`
      + (rest.length ? `, then ${rest.join(', ')}.` : '.');
    return soonest;
  }
  /* Next service is a plan rather than a rule, so it is its own column: a
     service that is late and a registration that has expired are different
     problems, and one column could not say which. */
  function service(b) {
    const when = day(b.next_service);
    if (!when) return { kind: 'none', text: 'Not booked', rank: Number.MAX_SAFE_INTEGER };
    const n = daysUntil(when);
    if (n < 0) return { kind: 'expired', text: `Due ${plural(-n, 'day')} ago`, rank: n };
    if (n === 0) return { kind: 'soon', text: 'Due today', rank: n };
    if (n <= WARN_DAYS) return { kind: 'soon', text: `Due in ${plural(n, 'day')}`, rank: n };
    return { kind: 'ok', text: longDate(when), rank: n };
  }

  /* ══ The list ═══════════════════════════════════════════════════════════ */
  let buses = [];
  let outByBus = new Map();
  // Read from the Show choice, so the list agrees with the menu it sits under.
  let filter = $('scheduler-buses-filter')?.value || 'active';

  const matches = (b, q) => {
    if (!q) return true;
    return [b.number, b.make, b.model, b.vin, b.bus_ref, b.type]
      .filter(Boolean).join(' ').toLowerCase().includes(q.toLowerCase());
  };

  const equipmentRank = b => (b.ada_lift ? 2 : 0) + (b.sleeper ? 1 : 0) + heldBy(b).length / 100;
  const STATE_ORDER = { active: 0, out: 1, inactive: 2 };
  const SORTS = {
    bus: (a, b) => numberOf(a) - numberOf(b) || String(a.number || '').localeCompare(String(b.number || '')),
    type: (a, b) => typeRank(a) - typeRank(b),
    year: (a, b) => (a.year ?? -Infinity) - (b.year ?? -Infinity) || 0,
    model: (a, b) => modelOf(a).localeCompare(modelOf(b)),
    capacity: (a, b) => (a.capacity ?? -1) - (b.capacity ?? -1),
    equipment: (a, b) => equipmentRank(b) - equipmentRank(a),
    status: (a, b) => STATE_ORDER[state(a, outByBus.get(a.id))] - STATE_ORDER[state(b, outByBus.get(b.id))],
    service: (a, b) => service(a).rank - service(b).rank,
    compliance: (a, b) => compliance(a).rank - compliance(b).rank,
  };

  // The type's drawing beside its name, as the list of types writes it.
  function typeCell(type) {
    const known = Vehicles.typeOf(type);
    const name = known ? (known.label || known.name) : String(type || '').trim();
    if (!name) return el('span', null, '—');
    const box = el('div', 'scheduler-bus-type');
    const icon = Vehicles.iconOf(type);
    if (icon) box.appendChild(svgUse(icon, '16', '0 0 32 32'));
    box.appendChild(el('span', null, name));
    return box;
  }
  const modelOf = b => [b.make, b.model].filter(Boolean).join(' ');

  // Icons, because the words would be longer than the column. Each carries
  // its own label, so a screen reader hears what the icon means.
  function equipment(b) {
    const box = el('div', 'scheduler-bus-equipment-marks');
    const mark = (icon, label) => {
      const svg = svgUse(icon, '16', '0 0 32 32');
      svg.removeAttribute('aria-hidden');
      svg.setAttribute('role', 'img');
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = label;
      svg.prepend(title);
      box.appendChild(svg);
    };
    // An entry with no drawing shows its initial, as a trip's card does.
    for (const r of LegFacts.equipmentOf(b)) {
      if (r.icon) { mark(r.icon, r.label); continue; }
      const letter = el('span', 'scheduler-bus-equipment-letter', r.label.trim().charAt(0).toUpperCase());
      letter.title = r.label;
      letter.setAttribute('role', 'img');
      letter.setAttribute('aria-label', r.label);
      box.appendChild(letter);
    }
    if (!box.childElementCount) return el('span', null, '—');
    return box;
  }

  function drawList() {
    const { query, sortKey, sortDir } = view;
    const counts = { active: 0, out: 0, inactive: 0, all: buses.length };
    for (const b of buses) counts[state(b, outByBus.get(b.id))]++;
    for (const option of $('scheduler-buses-filter')?.options ?? []) {
      option.textContent = `${option.dataset.label} (${counts[option.value]})`;
    }

    // The view's own rows, which is what a search narrows and what the band
    // counts against.
    const pool = buses.filter(b => filter === 'all' || state(b, outByBus.get(b.id)) === filter);
    const shown = pool
      .filter(b => matches(b, query))
      .sort((a, b) => {
        if (sortDir === 'none') return fleetOrder(a, b);
        const r = SORTS[sortKey](a, b) || fleetOrder(a, b);
        return sortDir === 'descending' ? -r : r;
      });

    /* What the search came to, in the band beside it. Only a search narrows
       the list to something a count can explain — a filter already carries its
       own count in the Show choice — so the band says nothing without one, and
       the New button does not move. */
    view.count(shown.length, pool.length);

    /* Next service and Compliance show once any unit has a date in them, so a
       fleet with none on file is not two columns of Not booked and Not on
       file. They are read from every unit, so the Show choice never moves them. */
    const showService = buses.some(b => day(b.next_service));
    const showCompliance = buses.some(b => COMPLIANCE_DATES.some(([, col]) => day(b[col])));
    document.querySelector('th[data-sort="service"]').hidden = !showService;
    document.querySelector('th[data-sort="compliance"]').hidden = !showCompliance;

    const body = $('scheduler-buses-rows');
    body.replaceChildren();
    if (!shown.length) {
      const tr = el('tr');
      const td = el('td', null, query ? `No ${noun(2)} match “${query}”.` : `No ${noun(2)} here.`);
      td.colSpan = 7 + showService + showCompliance;
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }
    for (const b of shown) {
      const tr = el('tr', 'scheduler-pair-row');
      tr.dataset.id = b.id;

      // The number alone: the type has its own column. A van whose number is
      // still its type's name has none yet.
      const which = el('td');
      const number = String(b.number ?? '').trim();
      const numbered = number && number.toLowerCase() !== String(b.type || '').trim().toLowerCase();
      const link = el('a', 'scheduler-pair-cell__name', numbered ? number : 'No number');
      link.href = `fleet.html?id=${encodeURIComponent(b.id)}`;
      link.setAttribute('aria-label', b.number ? Vehicles.label(b) : `Unnumbered ${noun(1)}`);
      which.appendChild(link);
      const kind = el('td');
      kind.appendChild(typeCell(b.type));
      const year = el('td', null, b.year ? String(b.year) : '—');
      const model = el('td', null, modelOf(b) || '—');

      const seats = el('td', null, b.capacity ? String(b.capacity) : '—');
      const kit = el('td');
      kit.appendChild(equipment(b));

      const where = state(b, outByBus.get(b.id));
      // A tag marks the exception: an active unit says so to a screen
      // reader alone, so the units out or Inactive are the ones seen.
      const status = el('td');
      status.appendChild(where === 'active'
        ? el('span', 'rux--visually-hidden', STATE.active.label)
        : statusTag(STATE[where].label, STATE[where].colour));

      const due = el('td');
      due.appendChild(indicator(service(b)));
      const legal = el('td');
      const legalState = compliance(b);
      if (legalState.hint) legal.title = legalState.hint;
      legal.appendChild(indicator(legalState));

      due.hidden = !showService;
      legal.hidden = !showCompliance;
      tr.append(which, kind, year, model, seats, kit, status, due, legal);
      body.appendChild(tr);
    }
  }

  // Search, sort and a row's click, which opens its bus. The list opens in
  // the fleet's own order, which a third press of a column returns to.
  const view = pair.table({ sortKey: null, sortDir: 'none', draw: drawList,
    open: tr => `fleet.html?id=${encodeURIComponent(tr.dataset.id)}` });

  // The Show choice picks which buses the table holds.
  $('scheduler-buses-filter')?.addEventListener('change', e => {
    filter = e.target.value;
    drawList();
  });

  const indexOut = rows => {
    const map = new Map();
    for (const r of rows || []) {
      const w = { start_date: day(r.start_date), end_date: day(r.end_date), reason: r.reason || null };
      if (!w.start_date || !w.end_date) continue;
      if (!map.has(r.bus_id)) map.set(r.bus_id, []);
      map.get(r.bus_id).push(w);
    }
    return map;
  };

  async function loadList() {
    const [rows, windows] = await Promise.all([
      client.from('buses').select(BUS_COLUMNS),
      client.from('bus_out_of_service').select('bus_id,start_date,end_date,reason'),
    ]);
    if (rows.error) throw rows.error;
    buses = rows.data || [];
    // A window that would not load leaves the list readable: every bus then
    // reads by its stored status alone, which is what it is.
    outByBus = indexOut(windows.error ? [] : windows.data);
    $('scheduler-buses-table').hidden = false;
    drawList();
  }

  // A vehicle saved in its record: its days out, and the whole fleet, whose order the Save may have renumbered.
  document.addEventListener('scheduler:bus-saved', e => {
    buses = e.detail.buses;
    outByBus.set(e.detail.id, e.detail.out);
    drawList();
  });

  /* ══ Start ══════════════════════════════════════════════════════════════ */
  async function readRequirements() {
    const { data, error } = await client.from('settings').select('value').eq('key', 'requirements-v1').maybeSingle();
    if (!error) LegFacts.setRequirementList(data?.value);
  }
  pair.start(async signedIn => {
    client = signedIn;
    await Promise.all([Vehicles.read(client).catch(() => {}), readRequirements().catch(() => {})]);
    record.connect(client);
    window.SchedulerWindows.overList('bus', noun(1), panel);
    await loadList();
    await panel.begin();
  });
})();
