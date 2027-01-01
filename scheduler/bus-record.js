/* ==========================================================================
   bus-record.js — ONE VEHICLE'S RECORD
   --------------------------------------------------------------------------
   The panel that holds one vehicle, a unit: its Details, Trips and
   Maintenance, on the Fleet page beside its list and on the board, where
   record-window.js opens it. fleet.html holds its markup, which the board
   borrows, so there is one of it. It reads and writes `buses`, which keeps
   its name, `bus_out_of_service`, `bus_inspections` and
   `bus_maintenance_records`. pair.js keeps which vehicle it holds, asks before
   unsaved changes are lost and says when somebody else has changed it.

   A Save renumbers the whole fleet by vehicles.js's order whenever it no
   longer matches `buses.sort_order`, the column the board draws its rows by.
   A vehicle is never deleted, only set Inactive, so past trips keep its
   number. Out of service is worked out from the dates, never stored:
   `buses.status` holds only active and inactive.

   WHAT IT SAYS, as events on the document:
     scheduler:bus-saved   `{ id, buses, out }`: the fleet as Save read it
                           back and this vehicle's days out, for the list or
                           the board behind it
     scheduler:bus-shown   whether it is open, when it opens, changes vehicle
                           or closes

   `window.SchedulerBusRecord` is the record, `open(id)`, and what the Fleet
   list draws a vehicle by. Its `dirty` counts an inspection or a repair being
   filled in, so closing one half filled asks as an unsaved field does.
   `connect(client)` comes first, once staff are logged in and vehicles.js has
   the office's types and word.
   ========================================================================== */
(() => {
  'use strict';

  const { $, el, svgUse } = window.SchedulerPair;
  const pair = window.SchedulerPair.page({ list: 'buses', one: 'bus' });
  const { result } = pair;

  // The Fleet page, whose address says which vehicle is open; the board has no list of them.
  const addressed = !!$('scheduler-buses-rows');
  const tell = (name, detail) => document.dispatchEvent(new CustomEvent(`scheduler:bus-${name}`, { detail }));

  // The bus the panel holds, null for a new one.
  let busId = null;

  // An expiry this close shows as a warning, as the Drivers page warns.
  const WARN_DAYS = 45;
  const HEX = /^#[0-9a-fA-F]{6}$/;

  const BUS_COLUMNS = [
    'id', 'number', 'capacity', 'type', 'ada_lift', 'sleeper', 'equipment', 'status',
    'make', 'model', 'year', 'vin', 'color', 'mileage',
    'last_service', 'next_service', 'insurance_exp', 'registration_exp', 'inspection_exp',
    'sort_order', 'notes', 'bus_ref',
  ].join(',');

  let client = null;

  // ── dates, all local ────────────────────────────────────────────────────
  const DAY = 864e5;
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const parseISO = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  // A date field's day as ISO, or null; the picker shows mm/dd/yyyy.
  const fieldDay = v => window.Rux?.datePicker?.toISO?.(v)
    ?? (ISO.test(String(v ?? '').trim()) ? String(v).trim() : null);
  const shownDay = v => window.Rux?.datePicker?.format?.(v ?? '') ?? (v || '');
  const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  // Rounded, because a span across a daylight-saving change is 23 or 25 hours.
  const daysUntil = s => Math.round((parseISO(s) - today()) / DAY);
  const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const shortFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  const longDate = s => dateFormat.format(parseISO(s));
  const rangeText = (a, b) => {
    if (!b || a === b) return dateFormat.format(parseISO(a));
    const x = parseISO(a), y = parseISO(b);
    return x.getFullYear() === y.getFullYear()
      ? `${shortFormat.format(x)} – ${dateFormat.format(y)}`
      : `${dateFormat.format(x)} – ${dateFormat.format(y)}`;
  };
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const day = v => (ISO.test(String(v ?? '').slice(0, 10)) ? String(v).slice(0, 10) : null);

  // Each status icon written out whole, so the class sweep can read it.
  const INDICATOR = {
    expired: { cls: 'rux--icon-indicator--failed', icon: '#i-error--filled' },
    soon: { cls: 'rux--icon-indicator--caution-minor', icon: '#i-warning--alt--filled' },
    none: { cls: 'rux--icon-indicator--unknown', icon: '#i-unknown--filled' },
  };
  function indicator(c) {
    if (c.kind === 'ok') return el('span', null, c.text);
    const box = el('div', 'rux--icon-indicator');
    box.append(svgUse(INDICATOR[c.kind].icon, '16', '0 0 32 32', INDICATOR[c.kind].cls), c.text);
    return box;
  }

  const Vehicles = window.SchedulerVehicles;
  // The office's word for a vehicle, `n` of them: vehicle or unit, as Settings → Fleet chose.
  const noun = (n = 1, opts) => Vehicles.word(n, opts);
  const Noun = (n = 1) => Vehicles.word(n, { capital: true });
  /* The page's own words for a vehicle, each element marked
     data-scheduler-worded in fleet.html, said in the office's word: a
     "vehicle" or "unit" in its text or its labels becomes the word, singular
     or plural and capital or not as written. */
  const WORDED_ATTRS = ['aria-label', 'title', 'data-scheduler-invalid-text'];
  const worded = text => text.replace(/\b(vehicle|unit)(s?)\b/gi, (said, w, plural) => {
    const word = noun(plural ? 2 : 1);
    return said[0] === said[0].toUpperCase() ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  });
  function sayWord() {
    for (const node of document.querySelectorAll('[data-scheduler-worded]')) {
      for (const t of node.childNodes) if (t.nodeType === Node.TEXT_NODE) t.textContent = worded(t.textContent);
      for (const a of WORDED_ATTRS) if (node.hasAttribute(a)) node.setAttribute(a, worded(node.getAttribute(a)));
    }
  }
  const isActive = b => b.status !== 'inactive';
  // Both ends of a window count, so one day out is a window of that day twice.
  const outOn = (windows, when) => (windows || []).some(w => w.start_date <= when && w.end_date >= when);
  const overlaps = (windows, from, to) => (windows || []).some(w => w.start_date <= (to || from) && w.end_date >= from);
  /* Three states from two stored ones. A bus out of service today still takes
     trips, so the state says where it is, not whether it can be used. */
  function state(b, windows) {
    if (!isActive(b)) return 'inactive';
    return outOn(windows, iso(today())) ? 'out' : 'active';
  }
  // Active is the usual one and is never drawn as a tag, so it has no colour.
  const STATE = {
    active: { label: 'Active' },
    out: { label: 'Out of service', colour: 'rux--tag--magenta' },
    inactive: { label: 'Inactive', colour: 'rux--tag--gray' },
  };

  // The writes that put the fleet in its order, vehicles.js's.
  const { renumbering } = Vehicles;
  // The whole fleet, read with the record: a number is refused twice over, and Save renumbers the order.
  let buses = [];

  /* EQUIPMENT is the office's requirements list, its vehicle entries. Sleeper
     and ADA lift keep their own columns, which the print pages
     read, and 56 passengers is the unit's seats, so `buses.equipment` holds
     every other entry by its id, `{ id: true }`. An entry the office has since
     switched off stays on a unit that has it, drawn and saved as it was. */
  const LegFacts = window.SchedulerLegFacts;
  const heldBy = b => LegFacts.needIds(b?.equipment).filter(id => !LegFacts.OWN_COLUMNS.has(id));
  /* The entries a unit's form offers: the vehicle needs the office offers,
     Restroom among them until it has a list of its own, and any it holds. */
  const offered = b => {
    const on = LegFacts.editableNeeds().filter(r => LegFacts.isVehicleNeed(r.id) && !LegFacts.OWN_COLUMNS.has(r.id));
    const kept = heldBy(b).filter(id => !on.some(r => r.id === id)).map(id => ({ id, label: LegFacts.requirementLabel(id) }));
    return [...on, ...kept];
  };

  /* ══ The form ═══════════════════════════════════════════════════════════ */
  const form = $('scheduler-bus-form');
  const field = id => $(`scheduler-b-${id}`);
  const text = id => field(id).value.trim() || null;
  const dateOf = id => fieldDay(field(id).value);
  const digits = id => {
    const v = text(id);
    if (!v) return null;
    const n = Number(v.replace(/[^0-9]/g, ''));
    return Number.isFinite(n) && v.replace(/[^0-9]/g, '') !== '' ? n : null;
  };

  let loaded = null;        // the bus row as the page read it
  let loadedOut = [];       // its out-of-service rows, as the database holds them
  let out = [];             // the rows on the page, saved with the form
  // A new bus's id, made as the panel opens on it, so a Save sent again
  // cannot insert it twice.
  let newId = crypto.randomUUID();
  let baseline = '';        // the form as loaded, to tell whether it changed

  /* A switch per equipment entry after Sleeper and ADA lift, in the office's
     order. What the form does not draw, an entry since deleted from the list,
     is kept as the unit held it. */
  const equipmentBox = $('scheduler-b-equipment');
  const equipmentId = id => `scheduler-b-eq-${id}`;
  let equipmentDrawn = [];
  function drawEquipment(b) {
    equipmentBox?.querySelectorAll('[data-equipment]').forEach(n => n.remove());
    equipmentDrawn = offered(b).map(r => r.id);
    for (const r of offered(b)) {
      const wrap = el('div', 'rux--form-item rux--checkbox-wrapper');
      wrap.dataset.equipment = r.id;
      const input = el('input', 'rux--checkbox');
      input.type = 'checkbox';
      input.id = equipmentId(r.id);
      input.checked = heldBy(b).includes(r.id);
      const label = el('label', 'rux--checkbox-label');
      label.htmlFor = input.id;
      label.appendChild(el('div', 'rux--checkbox-label-text', r.label));
      wrap.append(input, label);
      equipmentBox?.appendChild(wrap);
    }
  }
  function readEquipment() {
    const held = Object.fromEntries(heldBy(loaded).filter(id => !equipmentDrawn.includes(id)).map(id => [id, true]));
    for (const id of equipmentDrawn) if ($(equipmentId(id))?.checked) held[id] = true;
    return held;
  }

  /* The columns Save writes, read off the form. A blank field saves as null.
     `sort_order` is not among them: it is the fleet's order, renumbered by
     Save over every bus, never typed. */
  function readForm() {
    return {
      number: text('number'),
      capacity: digits('capacity'),
      type: field('type').value || null,
      year: digits('year'),
      make: text('make'),
      model: text('model'),
      vin: text('vin')?.toUpperCase() ?? null,
      color: text('color')?.toLowerCase() ?? null,
      ada_lift: field('ada').checked,
      sleeper: field('sleeper').checked,
      equipment: readEquipment(),
      status: document.querySelector('input[name="scheduler-b-status"]:checked')?.value || 'active',
      mileage: digits('mileage'),
      last_service: dateOf('last-service'),
      next_service: dateOf('next-service'),
      insurance_exp: dateOf('insurance'),
      registration_exp: dateOf('registration'),
      inspection_exp: dateOf('inspection'),
      notes: field('notes').value.trim() || null,
    };
  }
  const WRITTEN = Object.keys({
    number: 0, capacity: 0, type: 0, year: 0, make: 0, model: 0, vin: 0, color: 0,
    ada_lift: 0, sleeper: 0, equipment: 0, status: 0, mileage: 0, last_service: 0, next_service: 0,
    insurance_exp: 0, registration_exp: 0, inspection_exp: 0, notes: 0,
  });

  // A row reduced to what Save writes, so a read-back compares like with like.
  const comparable = row => JSON.stringify(WRITTEN.map(k => {
    const v = row?.[k];
    if (v === undefined || v === '') return null;
    if (k.endsWith('_exp') || k.endsWith('_service')) return day(v);
    if (k === 'ada_lift' || k === 'sleeper') return !!v;
    if (k === 'equipment') return heldBy(row).sort();
    return v;
  }));
  const outRow = r => [r.start_date, r.end_date, r.reason || null];
  const outKey = list => JSON.stringify(list.map(outRow));
  /* The days out in one order whatever order they were read or written in,
     so the conflict check compares what is held, not how it was listed. */
  const outHeld = list => JSON.stringify(list.map(outRow).sort((a, b) =>
    JSON.stringify(a).localeCompare(JSON.stringify(b))));
  const snapshot = () => comparable(readForm()) + outKey(out);
  const dirty = () => baseline !== '' && snapshot() !== baseline;

  function fillForm(b) {
    const set = (id, v) => { field(id).value = v ?? ''; };
    set('number', b.number);
    set('capacity', b.capacity == null ? '' : String(b.capacity));
    fillTypes(b.type);
    set('type', b.type || Vehicles.defaultType() || '');
    set('year', b.year == null ? '' : String(b.year));
    set('make', b.make);
    set('model', b.model);
    set('vin', b.vin);
    set('color', b.color);
    field('ada').checked = !!b.ada_lift;
    field('sleeper').checked = !!b.sleeper;
    drawEquipment(b);
    $(`scheduler-b-status-${b.status === 'inactive' ? 'inactive' : 'active'}`).checked = true;
    set('mileage', b.mileage == null ? '' : String(b.mileage));
    set('last-service', shownDay(day(b.last_service) || ''));
    set('next-service', shownDay(day(b.next_service) || ''));
    set('insurance', shownDay(day(b.insurance_exp) || ''));
    set('registration', shownDay(day(b.registration_exp) || ''));
    set('inspection', shownDay(day(b.inspection_exp) || ''));
    set('notes', b.notes);
    drawColour();
    drawExpiry();
    clearErrors();
  }

  function drawTitle() {
    const name = loaded?.number ? Vehicles.label(loaded) : null;
    $('scheduler-bus-h').textContent = name || `New ${noun(1)}`;
    if (addressed) document.title = `${name || `New ${noun(1)}`} — Scheduler`;
    const tag = $('scheduler-bus-status-tag');
    const where = loaded ? state(loaded, out) : 'active';
    tag.hidden = where === 'active';
    if (where !== 'active') {
      tag.className = `rux--tag ${STATE[where].colour}`;
      tag.querySelector('.rux--tag__label').textContent = STATE[where].label;
    }
    // A bus not yet saved has no trips, so no Trips tab.
    $('scheduler-bus-tabs').hidden = !loaded;
  }

  /* The swatch and the hex field are one control, so each follows the other.
     A colour that is not six hex digits leaves the swatch at Carbon's own
     gray and says so under the field. */
  const swatch = $('scheduler-b-colour-pick');
  function drawColour() {
    const v = String(field('color').value || '').trim();
    if (HEX.test(v)) swatch.value = v.toLowerCase();
  }
  swatch?.addEventListener('input', () => {
    field('color').value = swatch.value;
    changed();
  });

  /* A warning under a date that has passed or is close, with the list's red
     or yellow status icon. Carbon shows the requirement only beside a wrapper
     in its warn state. */
  function drawExpiry() {
    for (const help of document.querySelectorAll('.scheduler-bus-expiry')) {
      const input = $(help.dataset.expiryFor);
      const wrap = input.closest('.rux--date-picker-input__wrapper');
      const v = fieldDay(input.value);
      const n = v ? daysUntil(v) : Infinity;
      const on = n <= WARN_DAYS;
      wrap.classList.toggle('rux--date-picker-input__wrapper--warn', on);
      if (on) input.setAttribute('aria-describedby', help.id); else input.removeAttribute('aria-describedby');
      help.hidden = !on;
      help.replaceChildren();
      if (!on) continue;
      const booking = help.dataset.expiryFor === 'scheduler-b-next-service';
      help.appendChild(indicator({
        kind: n < 0 ? 'expired' : 'soon',
        text: n < 0
          ? (booking ? `Overdue by ${plural(-n, 'day')}` : `Expired ${plural(-n, 'day')} ago`)
          : n === 0
            ? (booking ? 'Due today' : 'Expires today')
            : (booking ? `Due in ${plural(n, 'day')}` : `Expires in ${plural(n, 'day')}`),
      }));
    }
  }

  // ── validation ──
  const ERRORS = ['number', 'year', 'color'];
  function clearErrors() {
    for (const id of ERRORS) showError(id, '');
  }
  const showError = (id, message) => pair.textError(field(id), `scheduler-b-${id}-error`, message);
  function validate() {
    clearErrors();
    let first = null;
    if (!text('number')) { showError('number', `Enter a ${noun(1)} number.`); first ??= field('number'); }
    // A bus number is what the board's row is called, so two buses may not
    // share one.
    else if (buses.some(b => b.id !== loaded?.id && String(b.number).toLowerCase() === text('number').toLowerCase())) {
      showError('number', `Another ${noun(1)} already has this number.`);
      first ??= field('number');
    }
    const year = text('year');
    if (year && !/^(19|20)\d{2}$/.test(year)) {
      showError('year', 'Use a four-digit year, such as 2024.');
      first ??= field('year');
    }
    const colour = text('color');
    if (colour && !HEX.test(colour)) {
      showError('color', 'Use six hex digits, such as #8d8d8d.');
      first ??= field('color');
    }
    first?.focus();
    return !first;
  }

  // ── out of service ──
  function drawOut() {
    const list = $('scheduler-bus-oos');
    list.replaceChildren();
    if (!out.length) {
      const li = el('li', 'rux--contained-list-item');
      li.appendChild(el('div', 'rux--contained-list-item__content scheduler-pair-note', 'In service every day.'));
      list.appendChild(li);
      return;
    }
    const now = iso(today());
    out.forEach((r, i) => {
      const li = el('li', 'rux--contained-list-item rux--contained-list-item--with-action');
      const body = el('div', 'rux--contained-list-item__content scheduler-pair-item');
      body.appendChild(el('span', 'scheduler-pair-item__main', rangeText(r.start_date, r.end_date)));
      const now_out = r.start_date <= now && r.end_date >= now;
      body.appendChild(el('span', 'scheduler-pair-item__detail',
        [now_out ? 'Out now' : null, r.reason].filter(Boolean).join(' · ') || 'No reason given'));
      const actions = el('div', 'rux--contained-list-item__action');
      const edit = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm', 'Edit');
      edit.type = 'button';
      edit.setAttribute('aria-label', `Edit days out ${rangeText(r.start_date, r.end_date)}`);
      edit.addEventListener('click', () => openOut(i, edit));
      const remove = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm', 'Remove');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Remove days out ${rangeText(r.start_date, r.end_date)}`);
      remove.addEventListener('click', () => {
        out.splice(i, 1);
        drawOut();
        drawTitle();
        drawTrips();
        changed();
        $('scheduler-bus-oos-add').focus();
      });
      actions.append(edit, remove);
      li.append(body, actions);
      list.appendChild(li);
    });
  }

  /* A range is added or edited in away.js's dialog; Done keeps it on the
     page, in date order, and Save writes it. */
  function openOut(index, trigger) {
    window.SchedulerAway.open('bus', {
      row: index === null ? null : out[index], trigger,
      done: row => {
        if (index === null) out.push(row);
        else out[index] = { ...out[index], ...row };
        out.sort((a, b) => a.start_date.localeCompare(b.start_date));
        drawOut();
        drawTitle();
        drawTrips();
        changed();
      },
    });
  }
  $('scheduler-bus-oos-add')?.addEventListener('click', e => openOut(null, e.currentTarget));

  // ── trips, read only ──
  /* The bus's upcoming legs, each the leg its route is on, read through
     trip-shape.js. On a trip of more than one leg the first is Outbound and
     every one after it Return. */
  const SHAPE = window.SchedulerTripShape;
  let trips = [];        // the bus's upcoming legs, as read
  let tripsFailed = false;
  async function loadTrips() {
    const { data, error } = await client.from('trip_assignments')
      .select('route_id,trips(id,trip_ref,destination,customer,cancelled_at,'
        + 'trip_legs(id,leg,start_date,end_date,created_at,trip_routes(id,position)))')
      .eq('bus_id', loaded.id);
    const now = iso(today());
    tripsFailed = !!error;
    trips = error ? [] : (data || []).map(a => {
      const t = a.trips;
      if (!t || t.cancelled_at) return null;
      const leg = SHAPE.legOfRoute(t, a.route_id);
      const from = day(leg?.start), to = day(leg?.end) || from;
      if (!from || to < now) return null;
      const way = SHAPE.legsOf(t).length > 1 ? (leg.number === 1 ? 'Outbound' : 'Return') : null;
      return { t, from, to, way };
    }).filter(Boolean).sort((a, b) => a.from.localeCompare(b.from));
    drawTrips();
  }
  /* Drawn from what was read, because a range added on the page changes which
     trips warn and nothing about which trips there are. */
  // Setting the bus Inactive marks every upcoming trip before Save.
  for (const radio of document.querySelectorAll('input[name="scheduler-b-status"]')) radio.addEventListener('change', () => drawTrips());

  function drawTrips() {
    const list = $('scheduler-bus-trips');
    list.replaceChildren();
    const inactive = document.querySelector('input[name="scheduler-b-status"]:checked')?.value === 'inactive';
    const error = tripsFailed;
    const legs = trips;

    if (error || !legs.length) {
      const li = el('li', 'rux--contained-list-item');
      li.appendChild(el('div', 'rux--contained-list-item__content scheduler-pair-note',
        error ? "The trips didn't load." : 'No upcoming trips.'));
      list.appendChild(li);
      return;
    }
    for (const l of legs) {
      const li = el('li', 'rux--contained-list-item rux--contained-list-item--clickable');
      const a = el('a', 'rux--contained-list-item__content scheduler-pair-trip');
      a.href = `./?trip=${encodeURIComponent(l.t.id)}&date=${l.from}`;
      // Carbon lays a clickable item's content out itself, so the two lines
      // stack in a box of their own.
      const lines = el('span', 'scheduler-pair-item');
      lines.appendChild(el('span', 'scheduler-pair-item__main', `${rangeText(l.from, l.to)} · ${l.t.destination || 'No destination'}`));
      const detail = [
        l.t.customer,
        l.way,
        // What the page would leave the trip without, before Save: the bus
        // booked out while it runs, or set Inactive.
        overlaps(out, l.from, l.to) ? `${Noun(1)} is out of service then` : null,
        inactive ? `${Noun(1)} is set Inactive` : null,
      ].filter(Boolean).join(' · ');
      lines.appendChild(el('span', 'scheduler-pair-item__detail', detail));
      a.appendChild(lines);
      li.appendChild(a);
      list.appendChild(li);
    }
  }

  // ── maintenance, read only ──
  /* The bus's inspections and repairs, newest first, with the odometer and
     open defects they add up to. Written by the inspection and repair forms. */
  const KIND = {
    monthly: 'Monthly inspection', exit: 'Exit inspection', annual: 'Annual inspection',
    oil: 'Oil change', tires: 'Tires', battery: 'Battery', repair: 'Repair', defect: 'Defect', other: 'Other',
  };
  let maint = [];        // { id (records only), date, kind, text, odometer, open, at }, newest first
  let maintFailed = false;
  let maintFor = null;   // the unit whose records `maint` holds
  async function loadMaintenance() {
    const id = loaded.id;
    const [insp, recs] = await Promise.all([
      client.from('bus_inspections').select('id,kind,inspected_on,odometer,results,created_at').eq('bus_id', loaded.id),
      client.from('bus_maintenance_records').select('id,kind,performed_on,summary,odometer,closed_on,created_at').eq('bus_id', loaded.id),
    ]);
    maintFailed = !!(insp.error || recs.error);
    maint = maintFailed ? [] : [
      ...(insp.data || []).map(r => {
        const flagged = Object.values(r.results || {}).filter(v => v !== 'ok').length;
        return { date: day(r.inspected_on), kind: r.kind, text: flagged ? `${flagged} item${flagged === 1 ? '' : 's'} flagged` : 'All items OK',
          odometer: r.odometer, open: false, at: r.created_at };
      }),
      ...(recs.data || []).map(r => ({ id: r.id, date: day(r.performed_on), kind: r.kind, text: r.summary,
        odometer: r.odometer, open: r.kind === 'defect' && !r.closed_on, at: r.created_at })),
    ].sort((a, b) => b.date.localeCompare(a.date) || String(b.at).localeCompare(String(a.at)));
    maintFor = id;
    drawMaintenance();
  }

  /* What Samsara schedules for the unit, overdue first, from samsara-now's
     `due`: null while it is asked, false when Samsara cannot say. Asked once
     as the profile opens, apart from the records, so they never wait on it. */
  let due = null;
  async function loadDue() {
    const id = loaded?.id;
    due = null;
    let found = false;
    try {
      const r = await client.functions.invoke('samsara-now', { body: {} });
      found = r.data?.buses?.find(b => b.bus_id === id)?.due ?? false;
    } catch { /* Samsara cannot say */ }
    if (loaded?.id !== id) return;
    due = found;
    // The records draw it with them when they come later.
    if (maintFor === id) drawMaintenance();
  }

  // A defect is closed by dating it; the record stays in the history.

  async function closeDefect(m, button) {
    button.disabled = true;
    result(null);
    const { error } = await client.from('bus_maintenance_records')
      .update({ closed_on: iso(today()), updated_at: new Date().toISOString() }).eq('id', m.id);
    if (error) {
      button.disabled = false;
      result('error', "The defect wasn't closed. Try again.");
      return;
    }
    await loadMaintenance();
    result('success', 'Defect closed.');
  }

  function noteItem(list, text) {
    const li = el('li', 'rux--contained-list-item');
    li.appendChild(el('div', 'rux--contained-list-item__content scheduler-pair-note', text));
    list.appendChild(li);
  }
  function drawMaintenance() {
    const glance = $('scheduler-bus-maint-glance'), history = $('scheduler-bus-maint-history');
    glance.replaceChildren();
    history.replaceChildren();
    if (maintFailed) { noteItem(glance, "The maintenance records didn't load."); return; }
    const miles = n => `${Number(n).toLocaleString('en-US')} mi`;
    const seen = maint.find(m => m.odometer != null);
    const lastCheck = maint.find(m => /inspection$/.test(KIND[m.kind] || ''));
    const open = maint.filter(m => m.open).length;
    /* Each item Samsara schedules, its words and when it was last done; one
       row saying so while Samsara is asked or cannot say. */
    const dueRows = due === null ? [['Maintenance due', 'Asking Samsara…']]
      : due === false ? [['Maintenance due', "Samsara didn't answer"]]
      : !due.length ? [['Maintenance due', 'Nothing scheduled in Samsara']]
      : due.map(d => [d.title, [d.words, d.last_at ? `last done ${shownDay(iso(new Date(d.last_at)))}` : null].filter(Boolean).join(', ')]);
    for (const [label, value] of [
      ...dueRows,
      ['Odometer', seen ? `${miles(seen.odometer)} on ${shownDay(seen.date)}` : 'None recorded'],
      ['Last inspection', lastCheck ? `${KIND[lastCheck.kind]}, ${shownDay(lastCheck.date)}` : 'None recorded'],
      ['Open defects', String(open)],
    ]) {
      const li = el('li', 'rux--contained-list-item');
      const lines = el('span', 'scheduler-pair-item');
      lines.appendChild(el('span', 'scheduler-pair-item__main', label));
      lines.appendChild(el('span', 'scheduler-pair-item__detail', value));
      const box = el('div', 'rux--contained-list-item__content');
      box.appendChild(lines);
      li.appendChild(box);
      glance.appendChild(li);
    }
    if (!maint.length) { noteItem(history, 'No inspections or repairs recorded.'); return; }
    for (const m of maint) {
      const li = el('li', `rux--contained-list-item${m.open ? ' rux--contained-list-item--with-action' : ''}`);
      const lines = el('span', 'scheduler-pair-item');
      lines.appendChild(el('span', 'scheduler-pair-item__main', `${shownDay(m.date)} · ${KIND[m.kind] || m.kind}${m.open ? ' · Open' : ''}`));
      lines.appendChild(el('span', 'scheduler-pair-item__detail',
        [m.text, m.odometer != null ? miles(m.odometer) : null].filter(Boolean).join(' · ')));
      const box = el('div', 'rux--contained-list-item__content');
      box.appendChild(lines);
      li.appendChild(box);
      if (m.open) {
        const actions = el('div', 'rux--contained-list-item__action');
        const close = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm', 'Close');
        close.type = 'button';
        close.setAttribute('aria-label', `Close defect ${m.text}`);
        close.addEventListener('click', () => closeDefect(m, close));
        actions.appendChild(close);
        li.appendChild(actions);
      }
      history.appendChild(li);
    }
  }

  // ── monthly inspection form ──
  /* Add inspection swaps the history for the form. Saving writes one
     `bus_inspections` row, and a `defect` record for each item not marked OK,
     so an item to watch or fix stays on the unit's list until it is closed. */
  const INSPECTION = window.SchedulerInspection;
  const iForm = $('scheduler-inspection-form');
  const rForm = $('scheduler-repair-form');
  const iField = id => $(`scheduler-i-${id}`);
  const iError = (id, message) => pair.textError(iField(id), `scheduler-i-${id}-error`, message);
  const RESULT_ORDER = ['ok', 'watch', 'now'];
  const RESULT_LABEL = { ok: 'OK', watch: 'Watch', now: 'Now' };

  /* What a form held as it opened, to tell whether anything was filled in: its
     fields and each item's result, by place. */
  const heldBefore = new Map();
  const holding = f => [...f.querySelectorAll('input, select, textarea, [data-result][aria-selected="true"]')]
    .map(n => n.dataset.result ?? n.value);
  const filled = f => !f.hidden && JSON.stringify(holding(f)) !== JSON.stringify(heldBefore.get(f));

  function textInput(id, label, { numeric = true, narrow = false } = {}) {
    const item = el('div', 'rux--form-item');
    const lab = el('div', 'rux--text-input__label-wrapper');
    const l = el('label', 'rux--label', label);
    l.htmlFor = id;
    lab.appendChild(l);
    const outer = el('div', 'rux--text-input__field-outer-wrapper');
    const wrap = el('div', 'rux--text-input__field-wrapper');
    const input = el('input', 'rux--text-input');
    input.id = id;
    input.type = 'text';
    input.autocomplete = 'off';
    if (numeric) input.inputMode = 'numeric';
    wrap.appendChild(input);
    outer.appendChild(wrap);
    item.append(lab, outer);
    return item;
  }

  function switcher(label) {
    const box = el('div', 'rux--content-switcher rux--content-switcher--sm rux--layout--size-sm');
    box.setAttribute('role', 'tablist');
    box.setAttribute('aria-label', label);
    RESULT_ORDER.forEach((key, i) => {
      const b = el('button', `rux--content-switcher-btn${i === 0 ? ' rux--content-switcher--selected' : ''}`);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.dataset.result = key;
      b.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      b.tabIndex = i === 0 ? 0 : -1;
      b.appendChild(el('span', 'rux--content-switcher__label', RESULT_LABEL[key]));
      box.appendChild(b);
    });
    return box;
  }

  // The tire fields and the items are drawn once, from inspection-items.js.
  (() => {
    const tires = $('scheduler-i-tires');
    for (const [pos, name] of INSPECTION.TIRES) {
      const group = el('fieldset', 'rux--form-item');
      group.appendChild(el('legend', 'rux--label', name));
      const pair2 = el('div', 'scheduler-tire-pair');
      pair2.append(textInput(`scheduler-i-psi-${pos}`, 'PSI'), textInput(`scheduler-i-tread-${pos}`, 'Tread'));
      group.appendChild(pair2);
      tires.appendChild(group);
    }
    for (const [id, sections] of [['scheduler-i-items', INSPECTION.SECTIONS], ['scheduler-i-exit', INSPECTION.EXIT_SECTIONS]]) {
      const items = $(id);
      for (const section of sections) {
        const fs = el('fieldset', 'scheduler-pair-group');
        fs.appendChild(el('legend', 'rux--type-heading-compact-02', section.name));
        for (const item of section.items) {
          const row = el('div', 'scheduler-check-row');
          row.dataset.item = item.id;
          row.append(el('span', 'rux--type-body-compact-01', item.label), switcher(item.label));
          fs.appendChild(row);
        }
        items.appendChild(fs);
      }
    }
  })();

  // The monthly form shows the tires and its items; the exit inspection its three.
  function drawKind() {
    const exit = iField('kind').value === 'exit';
    $('scheduler-i-tires-group').hidden = exit;
    $('scheduler-i-items').hidden = exit;
    $('scheduler-i-exit').hidden = !exit;
    $('scheduler-i-legend').textContent = exit ? 'Emergency exit inspection' : 'Monthly inspection';
    iField('odometer').closest('.rux--form-item').querySelector('label').textContent =
      `${exit ? 'Odometer, miles (optional)' : 'Odometer, miles'}${fromSamsara ? ', from Samsara' : ''}`;
    iError('odometer', '');
  }
  iField('kind').addEventListener('change', drawKind);

  /* The odometer Samsara reads from the unit's engine, filled in when the form
     opens and left alone when the unit reports none or the reading is slow. */
  let fromSamsara = false;
  async function prefillOdometer() {
    try {
      const r = await client.functions.invoke('samsara-now', { body: {} });
      const bus = r.data?.buses?.find(b => b.bus_id === loaded?.id);
      if (iForm.hidden || bus?.odometer == null || iField('odometer').value) return;
      const typed = filled(iForm);
      iField('odometer').value = Number(bus.odometer).toLocaleString('en-US');
      if (!typed) heldBefore.set(iForm, holding(iForm));
      fromSamsara = true;
      drawKind();
    } catch { /* the reading is typed, as it was */ }
  }

  function openInspection(on) {
    $('scheduler-maint-view').hidden = on || !rForm.hidden;
    iForm.hidden = !on;
    if (!on) return;
    iForm.reset();
    fromSamsara = false;
    drawKind();
    for (const b of iForm.querySelectorAll('.rux--content-switcher-btn')) {
      const ok = b.dataset.result === 'ok';
      b.classList.toggle('rux--content-switcher--selected', ok);
      b.setAttribute('aria-selected', String(ok));
      b.tabIndex = ok ? 0 : -1;
    }
    iField('date').value = shownDay(iso(today()));
    for (const id of ['odometer', 'inspector']) iError(id, '');
    // The newest odometer on record is the floor a reading should clear.
    const seen = maint.find(m => m.odometer != null);
    iField('odometer').placeholder = seen ? `Last recorded ${Number(seen.odometer).toLocaleString('en-US')}` : '';
    heldBefore.set(iForm, holding(iForm));
    iField('odometer').focus();
    prefillOdometer();
  }
  $('scheduler-inspection-add').addEventListener('click', () => openInspection(true));
  $('scheduler-inspection-cancel').addEventListener('click', () => openInspection(false));

  // Answers whether the inspection was written whole.
  async function saveInspection() {
    const date = fieldDay(iField('date').value);
    const odometer = iField('odometer').value.replace(/[,\s]/g, '');
    const inspector = iField('inspector').value.trim();
    iError('odometer', '');
    iError('inspector', '');
    let first = null;
    const exit = iField('kind').value === 'exit';
    if (!(exit && !odometer) && !/^\d{1,7}$/.test(odometer)) { iError('odometer', 'Enter the odometer reading in whole miles.'); first ??= iField('odometer'); }
    if (!inspector) { iError('inspector', `Enter who inspected the ${noun(1)}.`); first ??= iField('inspector'); }
    if (!date) first ??= iField('date');
    if (first) { first.focus(); return false; }

    const results = {};
    const sections = exit ? INSPECTION.EXIT_SECTIONS : INSPECTION.SECTIONS;
    for (const row of (exit ? $('scheduler-i-exit') : $('scheduler-i-items')).querySelectorAll('.scheduler-check-row')) {
      results[row.dataset.item] = row.querySelector('[aria-selected="true"]')?.dataset.result || 'ok';
    }
    const tires = {};
    for (const [pos] of exit ? [] : INSPECTION.TIRES) {
      const psi = iField(`psi-${pos}`).value.replace(/\D/g, '');
      const tread = iField(`tread-${pos}`).value.replace(/\D/g, '');
      if (psi || tread) tires[pos] = { ...(psi ? { psi: Number(psi) } : {}), ...(tread ? { tread: Number(tread) } : {}) };
    }
    const save = $('scheduler-inspection-save');
    save.disabled = true;
    result(null);
    try {
      const { data, error } = await client.from('bus_inspections').insert({
        bus_id: loaded.id, kind: exit ? 'exit' : 'monthly', inspected_on: date, inspector, odometer: odometer ? Number(odometer) : null,
        results, tires, comments: iField('comments').value.trim() || null,
      }).select('id').single();
      if (error) throw error;
      const flagged = sections.flatMap(s => s.items).filter(i => results[i.id] !== 'ok');
      if (flagged.length) {
        const defects = await client.from('bus_maintenance_records').insert(flagged.map(i => ({
          bus_id: loaded.id, inspection_id: data.id, kind: 'defect', performed_on: date, odometer: odometer ? Number(odometer) : null,
          summary: `${i.label}: ${INSPECTION.RESULTS[results[i.id]].toLowerCase()}`,
          details: { item: i.id, result: results[i.id] },
        })));
        if (defects.error) {
          result('error', "The inspection saved, but its defects didn't. Add them as repairs, or ask for help.");
          openInspection(false);
          loadMaintenance();
          return false;
        }
      }
      openInspection(false);
      await loadMaintenance();
      result('success', flagged.length ? `Inspection saved with ${flagged.length} open defect${flagged.length === 1 ? '' : 's'}.` : 'Inspection saved.');
      return true;
    } catch {
      result('error', "The inspection wasn't saved. Try again.");
      return false;
    } finally {
      save.disabled = false;
    }
  }
  iForm.addEventListener('submit', e => { e.preventDefault(); saveInspection(); });

  // ── repair form ──
  const rField = id => $(`scheduler-r-${id}`);
  const rError = (id, message) => pair.textError(rField(id), `scheduler-r-${id}-error`, message);

  function openRepair(on) {
    $('scheduler-maint-view').hidden = on || !iForm.hidden;
    rForm.hidden = !on;
    if (!on) return;
    rForm.reset();
    rField('date').value = shownDay(iso(today()));
    for (const id of ['odometer', 'summary', 'cost']) rError(id, '');
    heldBefore.set(rForm, holding(rForm));
    rField('summary').focus();
  }
  $('scheduler-repair-add').addEventListener('click', () => openRepair(true));
  $('scheduler-repair-cancel').addEventListener('click', () => openRepair(false));

  // Answers whether the repair was written.
  async function saveRepair() {
    const date = fieldDay(rField('date').value);
    const odometer = rField('odometer').value.replace(/[,\s]/g, '');
    const summary = rField('summary').value.trim();
    const cost = rField('cost').value.replace(/[$,\s]/g, '');
    for (const id of ['odometer', 'summary', 'cost']) rError(id, '');
    let first = null;
    if (!summary) { rError('summary', 'Enter what was done.'); first ??= rField('summary'); }
    if (odometer && !/^\d{1,7}$/.test(odometer)) { rError('odometer', 'Use whole miles, or leave it empty.'); first ??= rField('odometer'); }
    if (cost && !/^\d{1,8}(\.\d{1,2})?$/.test(cost)) { rError('cost', 'Use dollars and cents, such as 125.50.'); first ??= rField('cost'); }
    if (!date) first ??= rField('date');
    if (first) { first.focus(); return false; }
    const save = $('scheduler-repair-save');
    save.disabled = true;
    result(null);
    try {
      const { error } = await client.from('bus_maintenance_records').insert({
        bus_id: loaded.id, kind: rField('kind').value, performed_on: date, summary,
        odometer: odometer ? Number(odometer) : null, vendor: rField('vendor').value.trim() || null,
        cost: cost ? Number(cost) : null,
      });
      if (error) throw error;
      openRepair(false);
      await loadMaintenance();
      result('success', 'Repair saved.');
      return true;
    } catch {
      result('error', "The repair wasn't saved. Try again.");
      return false;
    } finally {
      save.disabled = false;
    }
  }
  rForm.addEventListener('submit', e => { e.preventDefault(); saveRepair(); });

  // ── load, change, save ──
  // Fills the panel with a bus, null for a new one, its inspection and
  // repair forms closed.
  async function loadBus(target) {
    result(null);
    busId = target;
    currentId = target;
    newId = crypto.randomUUID();
    openInspection(false);
    openRepair(false);
    // The whole fleet, a new bus's too, to renumber the order and to refuse a number twice over.
    const rows = await client.from('buses').select(BUS_COLUMNS);
    if (rows.error) throw rows.error;
    buses = rows.data || [];

    if (!busId) {
      loaded = null;
      loadedOut = [];
    } else {
      loaded = buses.find(b => b.id === busId) || null;
      if (!loaded) return false;
      const mine = await client.from('bus_out_of_service')
        .select('id,start_date,end_date,reason').eq('bus_id', busId).order('start_date');
      if (mine.error) throw mine.error;
      loadedOut = (mine.data || []).map(r => ({ ...r, start_date: day(r.start_date), end_date: day(r.end_date) }));
    }
    fill();
    if (loaded) { loadTrips(); loadMaintenance(); loadDue(); }
    return true;
  }

  // The panel as the vehicle was last saved, or as a new one starts.
  function fill() {
    out = loadedOut.map(r => ({ ...r }));
    fillForm(loaded ?? { status: 'active', type: Vehicles.defaultType(), capacity: Vehicles.seatsOf(Vehicles.defaultType()) });
    drawOut();
    drawTitle();
    baseline = snapshot();
  }
  function reset() {
    fill();
    drawTrips();
  }

  function changed() {
    drawColour();
    drawExpiry();
    panel.foot();
  }
  form?.addEventListener('input', changed);
  form?.addEventListener('change', changed);

  /* Writes the bus, then its days out if they changed, then the fleet's
     order. Each write that lands is kept as the page's saved state, so a
     Save that stops partway says what did not save, and the next Save sends
     only that, with no false conflict and no second copy of anything. */
  async function save(force = false) {
    if (!validate()) return false;
    const row = readForm();
    panel.saving(true);
    let part = null;     // what was being written or read when it stopped, null for the vehicle itself
    try {
      let id = loaded?.id ?? newId;
      if (loaded && !force) {
        const [now, windows] = await Promise.all([
          client.from('buses').select(BUS_COLUMNS).eq('id', id).maybeSingle(),
          client.from('bus_out_of_service').select('start_date,end_date,reason').eq('bus_id', id),
        ]);
        if (now.error || windows.error) throw now.error || windows.error;
        const theirs = (windows.data || []).map(r => ({ ...r, start_date: day(r.start_date), end_date: day(r.end_date) }));
        if (!now.data || comparable(now.data) !== comparable(loaded) || outHeld(theirs) !== outHeld(loadedOut)) {
          panel.conflict();
          return false;
        }
      }
      const saved = await window.SchedulerPair.saveRecord(client, 'buses',
        { id, creating: !loaded, row, columns: BUS_COLUMNS });
      if (!loaded) { panel.saved(id); busId = id; }
      loaded = saved;
      currentId = id;
      buses = [...buses.filter(b => b.id !== id), saved];

      part = 'its days out';
      await window.SchedulerPair.syncRows(client, 'bus_out_of_service', {
        have: loadedOut, want: out, key: r => JSON.stringify(outRow(r)),
        rowOf: r => ({ bus_id: id, start_date: r.start_date, end_date: r.end_date, reason: r.reason || null }),
        landed: rows => { loadedOut = rows; },
      });

      // Each number that lands is kept, so a retry writes only the rest.
      part = "the fleet's order";
      for (const r of renumbering(buses)) {
        const { error } = await client.from('buses').update({ sort_order: r.sort_order }).eq('id', r.id);
        if (error) throw error;
        const bus = buses.find(b => b.id === r.id);
        if (bus) bus.sort_order = r.sort_order;
        if (r.id === id) loaded = { ...loaded, sort_order: r.sort_order };
      }

      part = 'the read-back';
      await reload(id);
      tell('saved', { id, buses, out });
      result('success', 'Saved.');
      return true;
    } catch {
      if (part === 'the read-back') {
        // Everything was written; only the read-back failed.
        baseline = snapshot();
        result('error', `The ${noun(1)} saved, but the page didn't read it back. Reload the page to see it.`);
        return true;
      }
      if (part == null) result('error', `The ${noun(1)} wasn't saved. Try again.`);
      else result('error', `The ${noun(1)} saved, but ${part} didn't. Save again to finish.`);
      return false;
    } finally {
      panel.saving(false);
    }
  }

  let currentId = null;
  async function reload(id = currentId) {
    const [rows, mine] = await Promise.all([
      client.from('buses').select(BUS_COLUMNS),
      client.from('bus_out_of_service').select('id,start_date,end_date,reason').eq('bus_id', id).order('start_date'),
    ]);
    if (rows.error || mine.error) throw rows.error || mine.error;
    buses = rows.data || [];
    const row = buses.find(b => b.id === id);
    if (!row) throw new Error(`${Noun(1)} not found`);
    loaded = row;
    loadedOut = (mine.data || []).map(r => ({ ...r, start_date: day(r.start_date), end_date: day(r.end_date) }));
    fill();
    loadTrips();
    loadMaintenance();
    loadDue();
  }

  form?.addEventListener('submit', e => {
    e.preventDefault();
    save();
  });

  // Leaving with unsaved changes, and a conflict found by Save.
  const unsaved = () => dirty() || filled(iForm) || filled(rForm);
  const showTab = name => window.Rux?.tabs?.select?.($('scheduler-bus-tabs').querySelector('[role="tablist"]'), $(`scheduler-bus-tab-${name}`));
  /* The Save of the question asked before leaving: the inspection or the repair
     half filled, then the vehicle where it changed, each on its own tab, where
     a field it needs is marked. Save anyway, `force`, is the vehicle's alone. */
  async function saveAll(force) {
    if (force) return save(true);
    if (filled(iForm) || filled(rForm)) {
      showTab('maintenance');
      if (!(await (iForm.hidden ? saveRepair() : saveInspection()))) return false;
    }
    if (!dirty()) return true;
    showTab('details');
    return save();
  }
  // The foot is the vehicle's own: an inspection and a repair have a Save of theirs.
  const panel = pair.records({ load: loadBus, dirty: unsaved, edited: dirty, save: saveAll, reset, reload, addressed, shown: on => tell('shown', { open: on }) });

  /* The Type select lists the types the office offers, and the unit's own
     type too where the list has hidden or lost it, so opening a unit never
     changes it. */
  function fillTypes(own) {
    field('type').replaceChildren(...Vehicles.choices(own).map(c => {
      const option = el('option', 'rux--select-option', c.text);
      option.value = c.name;
      return option;
    }));
  }
  // A type picked for a unit with no capacity yet fills in the type's seats.
  field('type')?.addEventListener('change', () => {
    const seats = Vehicles.seatsOf(field('type').value);
    if (seats != null && !field('capacity').value.trim()) {
      field('capacity').value = String(seats);
      field('capacity').dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  // The vehicle it already holds is only shown again.
  function open(id) {
    if (panel.isOpen() && loaded && String(loaded.id) === String(id)) { tell('shown', { open: true }); return; }
    panel.open(id);
  }

  window.SchedulerBusRecord = { pair, panel, open, dirty: unsaved, connect: signedIn => { client = signedIn; sayWord(); },
    BUS_COLUMNS, WARN_DAYS, STATE, state, noun, heldBy, indicator, day, daysUntil, longDate, plural };
})();
