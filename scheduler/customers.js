/* ==========================================================================
   customers.js — THE CUSTOMERS PAGE
   --------------------------------------------------------------------------
   customers.html lists every customer by name, what it is part of, bill
   address and QuickBooks name, each district followed by its schools, and
   Export saves the list shown as a CSV file. customers.html?id=<customer
   id> opens one in the record panel beside the list and customers.html?new
   a new one. They read and write `customers`.

   A customer is who pays: a name, spelled as QuickBooks spells it, a bill
   address, and a usual pickup picked from the saved locations, or None for
   a broker or a district whose trips pick up somewhere new each time. Save
   asks for both answers, as the trip editor does for a customer that lacks
   them. Contacts link to a customer from their own page, and a customer a
   contact, a trip or a document names is never deleted.

   A customer also holds what stays true from trip to trip: its notes, the
   needs and the bus type a new trip for it starts with, and the kinds of
   driver form it asks for on its trips, kept in `customer_required_kinds`.
   Its Trips tab lists its trips under what they come to, and its Documents
   tab the documents issued to it, which the Documents page uploads and edits.

   A customer may be part of another, as a school is of its district. Its
   Documents tab then lists that customer's documents under its own, since a
   certificate written to a district covers its schools.

   A duplicate is merged into the customer it should have been, by the
   database's `merge_customers`, and a name typed close to a saved one says
   so under the Name field, by customer-names.js.
   ========================================================================== */
(() => {
  'use strict';

  const { $, el, svgUse } = window.SchedulerPair;
  const showPhone = window.SchedulerPhone.format;
  const pair = window.SchedulerPair.page({ list: 'customers', one: 'customer' });
  const { say, result } = pair;

  // The customer the panel holds, null for a new one.
  let customerId = null;

  const COLUMNS = 'id,name,short_name,qb_name,usual_location_id,no_usual_pickup,part_of_id,bill_to,notes,usual_reqs,usual_vehicle_type,updated_at';
  const Facts = window.SchedulerLegFacts;
  const Vehicles = window.SchedulerVehicles;
  const usd = n => Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const folded = v => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

  let client = null;

  // ── reading ─────────────────────────────────────────────────────────────
  const readCustomers = async () => {
    const { data, error } = await client.from('customers').select(COLUMNS).order('name');
    if (error) throw error;
    return data || [];
  };
  const readLocations = async () => {
    const { data, error } = await client.from('locations').select('id,name,address').order('name');
    if (error) throw error;
    return data || [];
  };
  // Each customer's contacts, by customer id.
  const readContacts = async () => {
    const { data, error } = await client.from('contacts').select('id,name,title,phone,email,customer_id')
      .not('customer_id', 'is', null).order('name');
    if (error) throw error;
    const map = new Map();
    for (const c of data || []) {
      if (!map.has(c.customer_id)) map.set(c.customer_id, []);
      map.get(c.customer_id).push(c);
    }
    return map;
  };

  /* ══ The list ═══════════════════════════════════════════════════════════
     Name, what it is part of, bill address and QuickBooks name, what an
     invoice needs, so a gap in either of the last two shows at a glance; a
     QuickBooks name is marked green, yellow when QuickBooks' customer list
     does not hold it, and red when there is none. A district's row opens onto
     its schools, which follow it, A to Z, a step in. */
  let customers = [];
  let places = new Map();   // location id → location
  let people = new Map();   // customer id → contacts
  const opened = new Set(); // the districts opened, kept while the list is not narrowed

  // QuickBooks' customers, by name folded, from the Customer Contact List the
  // QuickBooks page keeps; null when none is kept, and then a QuickBooks name
  // is taken as QuickBooks' own.
  let quickBooks = null;
  let byId = new Map();     // customer id → customer, for Part of
  let shownRows = [];       // the customers the list shows, in its order, for Export

  const pickupOf = c => places.get(c.usual_location_id) || null;
  const partOf = c => (c.part_of_id && c.part_of_id !== c.id ? byId.get(c.part_of_id) || null : null);
  /* Whether an invoice can go to it under its QuickBooks name: none typed,
     one QuickBooks' list does not hold, or one it does. */
  const qbState = c => (!c.qb_name ? 'none' : quickBooks && !quickBooks.has(folded(c.qb_name)) ? 'missing' : 'linked');
  const peopleOf = c => people.get(c.id) || [];
  const byName = (a, b) => folded(a.name).localeCompare(folded(b.name));
  // Where the invoice goes, on one line: the bill-to, else the usual pickup's
  // address, which is what a quote prints when there is no bill-to.
  const billOf = c => String(c.bill_to || '').split('\n').map(s => s.trim()).filter(Boolean).join(', ')
    || pickupOf(c)?.address || '';
  // The Show choices: everyone, or those an invoice cannot yet go to.
  const SHOW = {
    all: () => true,
    qb: c => qbState(c) !== 'linked',
    bill: c => !billOf(c),
  };
  const EMPTY = { all: 'No customers yet.', qb: 'Every customer is in QuickBooks.', bill: 'Every customer has a bill address.' };
  // Read from the Show choice, so the list agrees with the menu it sits under.
  let filter = $('scheduler-customers-filter')?.value || 'all';

  const digits = v => String(v ?? '').replace(/\D/g, '');
  // A search finds a customer by its names, its addresses or any of its
  // contacts, a phone by its digits however it is typed.
  const matches = (c, q) => {
    if (!q) return true;
    const p = pickupOf(c);
    const words = [c.name, c.short_name, c.qb_name, c.bill_to, p?.name, p?.address,
      ...peopleOf(c).flatMap(x => [x.name, x.title, x.email])].filter(Boolean).join(' ').toLowerCase();
    if (words.includes(q.toLowerCase())) return true;
    const d = digits(q);
    return d.length >= 3 && peopleOf(c).some(x => digits(x.phone).includes(d));
  };
  // Narrowed by a search or a Show choice, every district shown stands open.
  const narrowed = () => !!view.query || filter !== 'all';

  function row(c, schools, district) {
    const tr = el('tr', schools.length ? 'scheduler-pair-row rux--parent-row' : 'scheduler-pair-row');
    tr.dataset.id = c.id;
    if (district) tr.dataset.district = district;

    const expand = el('td', 'rux--table-expand');
    const who = el('td');
    const cell = el('div', district ? 'scheduler-pair-cell scheduler-customers-school' : 'scheduler-pair-cell');
    const lines = el('div', 'scheduler-pair-cell__lines');
    const link = el('a', 'scheduler-pair-cell__name', c.name);
    link.href = `customers.html?id=${encodeURIComponent(c.id)}`;
    lines.appendChild(link);
    if (schools.length) {
      lines.appendChild(el('span', 'scheduler-pair-cell__detail', `${schools.length} school${schools.length === 1 ? '' : 's'}`));
    }
    cell.appendChild(lines);
    who.appendChild(cell);

    const part = el('td', null, partOf(c)?.name || '');

    const bill = el('td');
    const address = billOf(c);
    if (address) bill.textContent = address;
    else {
      const missing = el('span', 'scheduler-customers-mark scheduler-customers-mark--missing');
      missing.append(svgUse('#i-caution', '16', '0 0 32 32'), el('span', null, 'No bill address'));
      bill.appendChild(missing);
    }

    // Green, a name QuickBooks holds; yellow, one its list does not; red, none.
    const qb = el('td');
    const state = qbState(c);
    const mark = el('span', `scheduler-customers-mark scheduler-customers-mark--${state === 'linked' ? 'linked' : state === 'missing' ? 'missing' : 'none'}`);
    const words = el('span', 'scheduler-pair-cell__lines');
    if (state === 'none') words.appendChild(el('span', null, 'No QuickBooks name'));
    else words.appendChild(el('span', null, c.qb_name));
    if (state === 'missing') words.appendChild(el('span', 'scheduler-pair-cell__detail', "Not in QuickBooks' customer list"));
    mark.append(svgUse(state === 'linked' ? '#i-checkmark--filled' : state === 'missing' ? '#i-caution' : '#i-error--filled', '16', '0 0 32 32'), words);
    qb.appendChild(mark);

    tr.append(expand, who, part, bill, qb);
    return tr;
  }

  function drawList() {
    const { query } = view;
    const keep = SHOW[filter] || SHOW.all;
    const counts = Object.fromEntries(Object.entries(SHOW).map(([k, f]) => [k, customers.filter(f).length]));
    for (const option of $('scheduler-customers-filter')?.options ?? []) {
      option.textContent = `${option.dataset.label} (${counts[option.value]})`;
    }

    // A school stands under its district. A customer whose district is not
    // in the list stands alone.
    const ids = new Set(customers.map(c => c.id));
    const schoolsOf = new Map();
    const districts = [];
    for (const c of [...customers].sort(byName)) {
      if (c.part_of_id && c.part_of_id !== c.id && ids.has(c.part_of_id)) {
        if (!schoolsOf.has(c.part_of_id)) schoolsOf.set(c.part_of_id, []);
        schoolsOf.get(c.part_of_id).push(c);
      } else {
        districts.push(c);
      }
    }
    // A district stays when it or a school of its is kept; a search that
    // names the district keeps every school of its the Show choice keeps.
    const groups = [];
    for (const d of districts) {
      const own = keep(d) && matches(d, query);
      const schools = (schoolsOf.get(d.id) || []).filter(s => keep(s) && (matches(s, query) || matches(d, query)));
      if (own || schools.length) groups.push({ d, own, schools });
    }
    const shown = groups.reduce((n, g) => n + (g.own ? 1 : 0) + g.schools.length, 0);
    view.count(shown, counts[filter]);

    shownRows = groups.flatMap(({ d, own, schools }) => [...(own ? [d] : []), ...schools]);

    const body = $('scheduler-customers-rows');
    body.replaceChildren();
    if (!groups.length) {
      const tr = el('tr');
      const td = el('td', null, query ? `No customers match “${query}”.` : EMPTY[filter]);
      td.colSpan = 5;
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }
    const open = narrowed();
    for (const { d, schools } of groups) {
      const tr = row(d, schools);
      body.appendChild(tr);
      for (const s of schools) body.appendChild(row(s, [], d.id));
      if (!schools.length) continue;
      // Design's table owns the chevron; it says each change, and the
      // listener below shows or hides the district's schools on it.
      const button = el('button', 'rux--table-expand__button');
      button.type = 'button';
      button.setAttribute('aria-label', `${d.name}'s schools`);
      button.appendChild(svgUse('#i-chevron--right', '16', '0 0 32 32', 'rux--table-expand__svg'));
      tr.cells[0].appendChild(button);
      window.Rux.dataTable.expand(button, open || opened.has(d.id));
    }
  }

  // A district opened or closed shows or hides its schools, and the list
  // keeps it so while nothing narrows it.
  $('scheduler-customers-rows')?.addEventListener('rux:table-expanded', e => {
    const { row: tr, open } = e.detail;
    for (const school of e.currentTarget.querySelectorAll(`tr[data-district="${tr.dataset.id}"]`)) school.hidden = !open;
    if (narrowed()) return;
    if (open) opened.add(tr.dataset.id); else opened.delete(tr.dataset.id);
  });

  // Search and a row's click, which opens its customer.
  const view = pair.table({ draw: drawList });

  /* Export: the customers shown, after search and Show, a district's schools
     after it whether open or not, as a CSV file Excel opens. The byte-order
     mark keeps an ñ an ñ there. */
  const csvCell = v => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  $('scheduler-customers-export')?.addEventListener('click', () => {
    const QB = { linked: 'Yes', missing: "Not in QuickBooks' list", none: 'No QuickBooks name' };
    const lines = [['Name', 'Part of', 'Bill address', 'QuickBooks name', 'In QuickBooks'],
      ...shownRows.map(c => [c.name, partOf(c)?.name || '', billOf(c), c.qb_name || '', QB[qbState(c)]])];
    const text = '﻿' + lines.map(r => r.map(v => csvCell(String(v ?? ''))).join(',')).join('\r\n') + '\r\n';
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = `customers_${new Date().toLocaleDateString('en-CA')}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 0);
  });

  // The Show choice picks which customers the table holds.
  $('scheduler-customers-filter')?.addEventListener('change', e => {
    filter = e.target.value;
    drawList();
  });

  async function readAllLists() {
    const [rows, locs, ppl] = await Promise.all([
      readCustomers(),
      readLocations().catch(() => []),
      readContacts().catch(() => new Map()),
      // The office's needs and vehicle types, for a customer's usual ones. A
      // refused read keeps the lists the pages start with.
      client.from('settings').select('key,value').in('key', ['requirements-v1', Vehicles.KEY, Vehicles.WORD_KEY, 'quickbooks-customers-v1']).then(r => {
        const byKey = new Map((r.data || []).map(row => [row.key, row.value]));
        Facts.setRequirementList(byKey.get('requirements-v1'));
        Vehicles.set(byKey.get(Vehicles.KEY));
        Vehicles.setWord(byKey.get(Vehicles.WORD_KEY));
        const names = byKey.get('quickbooks-customers-v1')?.names;
        quickBooks = Array.isArray(names) && names.length ? new Set(names.map(folded)) : null;
      }, () => {}),
    ]);
    customers = rows;
    byId = new Map(rows.map(c => [c.id, c]));
    places = new Map(locs.map(l => [l.id, l]));
    people = ppl;
  }

  async function loadList() {
    await readAllLists();
    $('scheduler-customers-table').hidden = false;
    drawList();
  }

  /* ══ One customer ═══════════════════════════════════════════════════════ */
  const form = $('scheduler-customer-form');
  const nameField = $('scheduler-cu-name');
  const billField = $('scheduler-cu-bill');
  const qbNameField = $('scheduler-cu-qbname');
  const shortField = $('scheduler-cu-short');
  const notesField = $('scheduler-cu-notes');
  const vehicleField = $('scheduler-cu-vehicle');
  const noPickupBox = $('scheduler-cu-nopickup');

  let loaded = null;
  // A new record's id, made as the panel opens on it, so a Save sent again
  // cannot insert it twice.
  let newId = crypto.randomUUID();
  let contactsBehind = false; // a rename its contacts' organization text or its trips' customer missed
  let pickupId = null;      // the usual pickup picked
  let pickupText = '';      // the pickup field's text
  let partOfId = null;      // the customer this one is part of
  let partOfText = '';      // the Part of field's text
  let baseline = '';

  const readForm = () => ({
    name: nameField.value.trim() || null,
    qb_name: qbNameField.value.trim() || null,
    short_name: shortField.value.trim() || null,
    usual_location_id: noPickupBox.checked ? null : pickupId,
    no_usual_pickup: noPickupBox.checked,
    part_of_id: partOfId,
    bill_to: billField.value.trim() || null,
    notes: notesField.value.trim() || null,
    usual_reqs: Object.fromEntries([...needs].sort().map(id => [id, true])),
    usual_vehicle_type: vehicleField.value || null,
  });
  const snapshot = () => JSON.stringify([readForm(), pickupId ? '' : pickupText, partOfId ? '' : partOfText, [...wanted].sort()]);
  const dirty = () => baseline !== '' && snapshot() !== baseline;

  /* The driver forms this customer asks for: one checkbox for each kind kept
     once for each driver. `required` is what the database holds and `wanted`
     what is ticked, which Save makes the database match. */
  let formKinds = [];         // the kinds kept once for each driver
  let required = new Set();   // kind ids, as saved
  let wanted = new Set();     // kind ids, as ticked
  let papers = [];            // the documents issued to this customer
  let wholePapers = [];       // the current documents of the customer it is part of
  async function readPapers(id, wholeId) {
    const of = whose => client.from('company_documents')
      .select('id,kind_id,holder,ends_on,parts,note,file_name,replaced_at,created_at')
      .eq('customer_id', whose).order('created_at', { ascending: false });
    const [kinds, asks, docs, whole] = await Promise.all([
      client.from('document_kinds').select('id,name,per_driver').order('name'),
      id ? client.from('customer_required_kinds').select('kind_id').eq('customer_id', id) : { data: [] },
      id ? of(id) : { data: [] },
      wholeId ? of(wholeId).is('replaced_at', null) : { data: [] },
    ]);
    const error = kinds.error || asks.error || docs.error || whole.error;
    if (error) throw error;
    const names = new Map((kinds.data || []).map(k => [k.id, k.name]));
    const named = rows => (rows || []).map(d => ({ ...d, kind: names.get(d.kind_id) || 'Document' }));
    formKinds = (kinds.data || []).filter(k => k.per_driver);
    required = new Set((asks.data || []).map(r => r.kind_id));
    wanted = new Set(required);
    papers = named(docs.data);
    wholePapers = named(whole.data);
  }
  // One checkbox of a group, which keeps `set` as it is ticked.
  function tick(id, text, set, key) {
    const item = el('div', 'rux--form-item rux--checkbox-wrapper');
    const box = el('input', 'rux--checkbox');
    box.type = 'checkbox';
    box.id = id;
    box.checked = set.has(key);
    box.addEventListener('change', () => { if (box.checked) set.add(key); else set.delete(key); });
    const label = el('label', 'rux--checkbox-label');
    label.setAttribute('for', box.id);
    label.appendChild(el('div', 'rux--checkbox-label-text', text));
    item.append(box, label);
    return item;
  }
  // A group's checkboxes, after its legend.
  const fill = (group, items) => group.replaceChildren(group.querySelector('legend'), ...items);
  function drawForms() {
    const group = $('scheduler-cu-forms-group');
    group.hidden = !formKinds.length;
    $('scheduler-cu-forms-help').hidden = !formKinds.length;
    fill(group, formKinds.map(k => tick(`scheduler-cu-form-${k.id}`, k.name, wanted, k.id)));
  }

  /* The needs a new trip for this customer starts with: the office's own
     vehicle needs, the ones a trip's Assign tab asks of each vehicle, and any
     the customer already holds that the office has since taken off its list.
     Then the vehicle type, from the office's types, Any when none is picked. */
  let needs = new Set();
  function drawNeeds(vehicle) {
    const offered = Facts.editableNeeds().filter(n => Facts.isVehicleNeed(n.id));
    const extra = [...needs].filter(id => !offered.some(n => n.id === id))
      .map(id => ({ id, label: Facts.requirementLabel(id) }));
    fill($('scheduler-cu-needs'), [...offered, ...extra]
      .map(n => tick(`scheduler-cu-need-${n.id}`, n.label, needs, n.id)));
    // The types on offer, and one the customer holds that the office has since hidden or lost.
    vehicleField.replaceChildren(...[{ name: '', text: 'Any' }, ...Vehicles.choices(vehicle)].map(t => {
      const option = el('option', 'rux--select-option', t.text);
      option.value = t.name;
      return option;
    }));
    vehicleField.value = vehicle || '';
  }
  // Makes the database's rows match the ticks: the new ones in, the others out.
  async function saveForms(id) {
    const add = [...wanted].filter(k => !required.has(k));
    const drop = [...required].filter(k => !wanted.has(k));
    if (add.length) {
      const { error } = await client.from('customer_required_kinds')
        .upsert(add.map(kind_id => ({ customer_id: id, kind_id })), { onConflict: 'customer_id,kind_id', ignoreDuplicates: true });
      if (error) throw error;
    }
    if (drop.length) {
      const { error } = await client.from('customer_required_kinds').delete().eq('customer_id', id).in('kind_id', drop);
      if (error) throw error;
    }
    required = new Set(wanted);
  }

  /* The usual pickup: Carbon's combo box over every saved location, the name
     over the address. Design's list-box.js filters the options as the field
     is typed in and says which was picked, or none. */
  function drawPickup() {
    const slot = $('scheduler-cu-pickup-slot');
    const lab = el('label', 'rux--label', 'Usual pickup');
    lab.setAttribute('for', 'scheduler-cu-pickup');
    const root = el('div', 'rux--combo-box rux--list-box');
    const box = el('div', 'rux--list-box__field');
    const current = places.get(pickupId);
    const input = el('input', current ? 'rux--text-input' : 'rux--text-input rux--text-input--empty');
    input.type = 'text';
    input.id = 'scheduler-cu-pickup';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-haspopup', 'listbox');
    input.setAttribute('aria-expanded', 'false');
    input.autocomplete = 'scheduler-place-field';
    input.placeholder = 'Search saved locations';
    input.value = current?.name ?? '';
    // None answers the usual pickup, so the field waits while it is ticked.
    input.disabled = noPickupBox.checked;
    box.appendChild(input);
    const menu = el('ul', 'rux--list-box__menu');
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;
    for (const p of [...places.values()].sort((a, b) => folded(a.name).localeCompare(folded(b.name)))) {
      const on = p.id === pickupId;
      const option = el('li', on
        ? 'rux--list-box__menu-item rux--list-box__menu-item--active scheduler-contact-option'
        : 'rux--list-box__menu-item scheduler-contact-option');
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(on));
      option.dataset.locationId = p.id;
      option.dataset.ruxText = p.name;
      const body = el('div', 'rux--list-box__menu-item__option scheduler-contact-option__body');
      body.append(el('span', 'scheduler-contact-option__name', p.name),
        el('span', 'scheduler-contact-option__detail', p.address));
      option.appendChild(body);
      menu.appendChild(option);
    }
    root.append(box, menu);
    const req = el('div', 'rux--form-requirement');
    req.id = 'scheduler-cu-pickup-error';
    const wrap = el('div', 'rux--list-box__wrapper');
    wrap.append(lab, root, req);
    // Typing drops the pick; choosing an option sets the field without an
    // input event, then says which it was.
    input.addEventListener('input', () => {
      pickupId = null;
      pickupText = input.value.trim();
    });
    root.addEventListener('rux:listbox-selected', e => {
      pickupId = e.detail?.option?.dataset.locationId ?? null;
      pickupText = input.value.trim();
      showPickupError('');
    });
    // Design's list-box.js listens on the document, so a field built now works.
    slot.replaceChildren(wrap);
  }
  noPickupBox?.addEventListener('change', () => {
    if (noPickupBox.checked) { pickupId = null; pickupText = ''; }
    drawPickup();
    showPickupError('');
  });

  /* Carbon's combo box over `offered` customers, `current` picked, built
     into `slot`. Design's list-box.js filters and picks, as it does the
     pickup; `pick(id, text)` hears each pick, and with no id each edit that
     drops one. */
  function customerCombo({ slot, id, label, offered, current, pick }) {
    const lab = el('label', 'rux--label', label);
    lab.setAttribute('for', id);
    const root = el('div', 'rux--combo-box rux--list-box');
    const box = el('div', 'rux--list-box__field');
    const now = customers.find(c => c.id === current);
    const input = el('input', now ? 'rux--text-input' : 'rux--text-input rux--text-input--empty');
    input.type = 'text';
    input.id = id;
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-haspopup', 'listbox');
    input.setAttribute('aria-expanded', 'false');
    input.autocomplete = 'scheduler-customer-field';
    input.placeholder = 'Search customers';
    input.value = now?.name ?? '';
    box.appendChild(input);
    const menu = el('ul', 'rux--list-box__menu');
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;
    for (const c of offered) {
      const on = c.id === current;
      const option = el('li', on
        ? 'rux--list-box__menu-item rux--list-box__menu-item--active'
        : 'rux--list-box__menu-item');
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(on));
      option.dataset.customerId = c.id;
      option.dataset.ruxText = c.name;
      option.appendChild(el('div', 'rux--list-box__menu-item__option', c.name));
      menu.appendChild(option);
    }
    root.append(box, menu);
    const req = el('div', 'rux--form-requirement');
    req.id = `${id}-error`;
    const wrap = el('div', 'rux--list-box__wrapper');
    wrap.append(lab, root, req);
    input.addEventListener('input', () => pick(null, input.value.trim()));
    root.addEventListener('rux:listbox-selected', e => pick(e.detail?.option?.dataset.customerId ?? null, input.value.trim()));
    $(slot).replaceChildren(wrap);
  }

  /* The customer this one is part of, from the other customers less any
     that is part of this one, so two never point at each other. */
  function drawPartOf() {
    customerCombo({
      slot: 'scheduler-cu-part-slot', id: 'scheduler-cu-part', label: 'Part of', current: partOfId,
      offered: customers.filter(c => c.id !== loaded?.id && !(loaded && c.part_of_id === loaded.id)).sort(byName),
      pick: (id, text) => {
        partOfId = id;
        partOfText = text;
        if (id) showPartOfError('');
      },
    });
  }

  /* A saved customer whose name is close to this one's, said under the Name
     field with a link to it, since a near name saved new is how one school
     becomes two customers. A customer is never near itself. */
  function drawNear() {
    const note = $('scheduler-cu-name-near');
    const hit = window.SchedulerCustomerNames.near(nameField.value, customers.filter(c => c.id !== loaded?.id));
    note.hidden = !hit;
    if (!hit) { note.replaceChildren(); return; }
    const link = el('a', 'rux--link rux--link--sm', `Open ${hit.name}`);
    link.href = `customers.html?id=${encodeURIComponent(hit.id)}`;
    note.replaceChildren(`${hit.name} is already a customer. `, link);
  }
  nameField?.addEventListener('input', drawNear);

  function fillForm(c) {
    nameField.value = c.name ?? '';
    qbNameField.value = c.qb_name ?? '';
    shortField.value = c.short_name ?? '';
    pickupId = c.usual_location_id ?? null;
    pickupText = places.get(pickupId)?.name ?? '';
    noPickupBox.checked = !!c.no_usual_pickup;
    partOfId = c.part_of_id ?? null;
    partOfText = customers.find(x => x.id === partOfId)?.name ?? '';
    billField.value = c.bill_to ?? '';
    notesField.value = c.notes ?? '';
    needs = new Set(Object.keys(c.usual_reqs || {}).filter(id => c.usual_reqs[id] === true));
    wanted = new Set(required);
    drawPickup();
    drawPartOf();
    drawNeeds(c.usual_vehicle_type ?? '');
    drawForms();
    showNameError('');
    drawNear();
  }

  function drawTitle() {
    $('scheduler-customer-h').textContent = loaded?.name || 'New customer';
    document.title = `${loaded?.name || 'New customer'} — Scheduler`;
    pair.historyLink(loaded?.id);
    // A customer not yet saved has no contacts, so no Contacts tab and no Delete.
    $('scheduler-customer-tabs').hidden = !loaded;
    drawMerge();
    drawDelete();
  }

  // ── validation ──
  const showNameError = message => pair.textError(nameField, 'scheduler-cu-name-error', message);
  const showPickupError = message => pair.comboError($('scheduler-cu-pickup'), 'scheduler-cu-pickup-error', message);
  const showBillError = message => pair.areaError(billField, 'scheduler-cu-bill-error', message);
  const showPartOfError = message => pair.comboError($('scheduler-cu-part'), 'scheduler-cu-part-error', message);
  function validate() {
    showNameError('');
    showPickupError('');
    showBillError('');
    showPartOfError('');
    let first = null;
    const name = nameField.value.trim();
    if (!name) { showNameError('Enter a name.'); first ??= nameField; }
    // QuickBooks matches a customer on its name, so two may not share one.
    else if (customers.some(c => c.id !== loaded?.id && folded(c.name) === folded(name))) {
      showNameError('Another customer already has this name.');
      first ??= nameField;
    }
    // Every customer has its usual pickup answered, a place or None, and a bill address.
    if (!noPickupBox.checked && !pickupId) {
      showPickupError(pickupText ? 'Pick a location from the list.' : 'Pick the usual pickup, or tick None.');
      first ??= $('scheduler-cu-pickup');
    }
    if (!billField.value.trim()) {
      showBillError('Enter where the invoice goes.');
      first ??= billField;
    }
    if (!partOfId && partOfText) {
      showPartOfError('Pick a customer from the list, or clear the field.');
      first ??= $('scheduler-cu-part');
    }
    first?.focus();
    return !first;
  }

  // ── contacts, read only ──
  function drawContacts() {
    const list = $('scheduler-customer-contacts');
    list.replaceChildren();
    const mine = loaded ? peopleOf(loaded) : [];
    if (!mine.length) {
      const li = el('li', 'rux--contained-list-item');
      li.appendChild(el('div', 'rux--contained-list-item__content scheduler-pair-note', 'No contacts yet.'));
      list.appendChild(li);
      return;
    }
    for (const c of mine) {
      const li = el('li', 'rux--contained-list-item rux--contained-list-item--clickable');
      const a = el('a', 'rux--contained-list-item__content scheduler-pair-trip');
      a.href = `contacts.html?id=${encodeURIComponent(c.id)}`;
      const lines = el('span', 'scheduler-pair-item');
      lines.appendChild(el('span', 'scheduler-pair-item__main', c.name || 'Unnamed contact'));
      lines.appendChild(el('span', 'scheduler-pair-item__detail',
        [c.title, showPhone(c.phone), c.email].filter(Boolean).join(' · ') || 'No phone or email'));
      a.appendChild(lines);
      li.appendChild(a);
      list.appendChild(li);
    }
  }

  /* ── trips, read only ──
     Every trip linked to this customer, the coming ones soonest first and
     then the past ones newest first, fifty at a time. The three figures add
     up the trips that are not cancelled, each read by billing.js as its own
     Billing tab reads it. */
  const TRIP_COLUMNS = ['id', 'trip_ref', 'destination', 'start_date', 'cancelled_at', 'confirmed',
    'quoted_price', 'deposit_amount', 'date_paid', 'balance_paid', 'contract_status', 'po_received', 'po_ref', 'po_amount',
    'trip_payments(amount,date)', 'trip_pos(amount)'].join(',');
  const TRIPS_STEP = 50;
  let trips = null;         // null until read, or when the read failed
  let tripsShown = TRIPS_STEP;
  async function readTrips(id) {
    trips = null;
    tripsShown = TRIPS_STEP;
    drawTrips();
    const { data, error } = await client.from('trips').select(TRIP_COLUMNS).eq('customer_id', id)
      .order('start_date', { ascending: false }).limit(2000);
    trips = error ? null : data || [];
    drawTrips(!!error);
  }
  function drawTrips(failed = false) {
    const list = $('scheduler-customer-trips');
    const figures = $('scheduler-customer-figures');
    const more = $('scheduler-customer-trips-more');
    list.replaceChildren();
    figures.replaceChildren();
    more.hidden = true;
    const only = text => {
      const li = el('li', 'rux--contained-list-item');
      li.appendChild(el('div', 'rux--contained-list-item__content scheduler-pair-note', text));
      list.appendChild(li);
    };
    if (!trips) return only(failed ? "The trips didn't load. Reload the page to try again." : 'Reading the trips…');
    const today = new Date().toLocaleDateString('en-CA');
    const money = new Map(trips.map(t => [t.id, window.SchedulerBilling.of(t)]));
    const live = trips.filter(t => !t.cancelled_at);
    const sum = pick => live.reduce((n, t) => n + pick(money.get(t.id)), 0);
    for (const [label, amount] of [['Quoted', sum(m => m.price)], ['Paid', sum(m => m.paid)], ['Balance', sum(m => m.remaining)]]) {
      const cell = el('div');
      cell.append(el('dt', null, label), el('dd', null, usd(amount)));
      figures.appendChild(cell);
    }
    if (!trips.length) return only('No trips yet.');
    const coming = trips.filter(t => String(t.start_date) >= today).reverse();
    const past = trips.filter(t => String(t.start_date) < today);
    const ordered = [...coming, ...past];
    for (const t of ordered.slice(0, tripsShown)) {
      const m = money.get(t.id);
      const li = el('li', 'rux--contained-list-item rux--contained-list-item--clickable');
      const a = el('a', 'rux--contained-list-item__content scheduler-pair-trip');
      a.href = `./?trip=${encodeURIComponent(t.id)}&date=${encodeURIComponent(t.start_date || '')}`;
      const owes = t.cancelled_at ? 'Cancelled'
        : m.price <= 0 ? 'No price'
        : m.remaining > 0 ? `${usd(m.price)}, ${usd(m.remaining)} owing` : `${usd(m.price)}, paid`;
      const lines = el('span', 'scheduler-pair-item');
      lines.appendChild(el('span', 'scheduler-pair-item__main', t.destination || 'Trip'));
      lines.appendChild(el('span', 'scheduler-pair-item__detail', [
        t.start_date ? day(t.start_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : null,
        t.trip_ref ? `#${t.trip_ref}` : null, owes].filter(Boolean).join(' · ')));
      a.appendChild(lines);
      li.appendChild(a);
      list.appendChild(li);
    }
    more.hidden = ordered.length <= tripsShown;
  }
  $('scheduler-customer-trips-more')?.addEventListener('click', () => { tripsShown += TRIPS_STEP; drawTrips(); });

  // ── documents, read only ──
  const day = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  // One customer's current documents as rows of a list, each opening its file,
  // each saying whether it is in force as the Documents page does.
  function listDocuments(list, rows, owner) {
    list.replaceChildren();
    if (!rows.length) {
      const li = el('li', 'rux--contained-list-item');
      li.appendChild(el('div', 'rux--contained-list-item__content scheduler-pair-note', 'No documents yet.'));
      list.appendChild(li);
      return;
    }
    for (const d of rows) {
      const li = el('li', 'rux--contained-list-item rux--contained-list-item--clickable');
      const a = el('a', 'rux--contained-list-item__content scheduler-pair-trip');
      a.href = `documents.html?open=${encodeURIComponent(d.id)}`;
      a.target = '_blank';
      a.rel = 'noopener';
      const status = window.SchedulerDocumentStatus.of(d).text;
      const lines = el('span', 'scheduler-pair-item');
      lines.appendChild(el('span', 'scheduler-pair-item__main', d.kind));
      // The holder named on it, where that is not the customer's own name.
      const holder = folded(d.holder) === folded(owner?.name) ? null : d.holder;
      lines.appendChild(el('span', 'scheduler-pair-item__detail', [holder, status, d.note].filter(Boolean).join(' · ')));
      a.appendChild(lines);
      li.appendChild(a);
      list.appendChild(li);
    }
  }

  /* The customer's own current documents, the Documents page showing the old
     ones, then those of the customer it is part of, under that one's name. */
  function drawDocuments() {
    const here = loaded ? encodeURIComponent(loaded.id) : '';
    $('scheduler-customer-documents-upload').href = `documents.html?new&customer=${here}`;
    $('scheduler-customer-documents-all').href = `documents.html?customer=${here}`;
    listDocuments($('scheduler-customer-documents'), papers.filter(d => !d.replaced_at), loaded);
    const whole = customers.find(c => c.id === loaded?.part_of_id) || null;
    $('scheduler-customer-whole-documents-section').hidden = !whole;
    if (!whole) return;
    $('scheduler-customer-whole-documents-h').textContent = `Documents issued to ${whole.name}`;
    listDocuments($('scheduler-customer-whole-documents'), wholePapers, whole);
    const link = $('scheduler-customer-whole-link');
    link.textContent = `Open ${whole.name}`;
    link.href = `customers.html?id=${encodeURIComponent(whole.id)}`;
  }

  // ── delete ──
  let tripCount = null;     // trips naming this customer, once read
  async function readTripCount() {
    tripCount = null;
    drawDelete();
    const { count, error } = await client.from('trips').select('id', { count: 'exact', head: true })
      .eq('customer_id', loaded.id);
    tripCount = error ? -1 : count ?? 0;
    drawDelete();
  }
  function drawDelete() {
    const section = $('scheduler-customer-delete-section');
    section.hidden = !loaded;
    if (!loaded) return;
    // A customer another is part of stays, as one a contact or a document names does.
    const parts = customers.filter(c => c.part_of_id === loaded.id).length;
    const n = peopleOf(loaded).length + papers.length + parts;
    const blocked = n > 0 || tripCount !== 0;
    $('scheduler-customer-delete').disabled = blocked;
    $('scheduler-customer-delete-text').textContent = tripCount === null
      ? 'Checking the trips…'
      : tripCount < 0
        ? "The trips didn't load, so this customer can't be deleted now."
        : n > 0 || tripCount > 0
          ? "A contact, a trip, a document or another customer names this customer, so it can't be deleted."
          : 'No contact, trip, document or other customer names this customer.';
    drawMergeText();
  }
  // The Delete button opens its modal from markup, `data-rux-open`.
  $('scheduler-customer-delete-confirm')?.addEventListener('click', async () => {
    const button = $('scheduler-customer-delete-confirm');
    button.disabled = true;
    try {
      // Asked again at the moment of deleting, since a contact or a trip may
      // have named this customer since the page loaded.
      const [who, what] = await Promise.all([
        client.from('contacts').select('id').eq('customer_id', loaded.id).limit(1),
        client.from('trips').select('id').eq('customer_id', loaded.id).limit(1),
      ]);
      if (who.error || what.error) throw who.error || what.error;
      window.Rux?.modal?.close?.('scheduler-customer-delete-modal');
      if (who.data?.length || what.data?.length) {
        people = await readContacts();
        await readTripCount();
        drawContacts();
        result('error', 'A contact or a trip names this customer now, so it stays.');
        return;
      }
      const gone = await client.from('customers').delete().eq('id', loaded.id);
      if (gone.error) throw gone.error;
      panel.leave('customers.html');
    } catch {
      window.Rux?.modal?.close?.('scheduler-customer-delete-modal');
      result('error', "The customer wasn't deleted. Try again.");
    } finally {
      button.disabled = false;
    }
  });

  /* ── merge ──
     This customer folded into the one picked, by `merge_customers`, which
     moves its trips, contacts, documents, driver forms and schools there in
     one go, fills what that one has empty, and deletes this one. The modal
     says what moves before it is asked. */
  let mergeInto = null;     // the customer picked to merge into
  function drawMerge() {
    $('scheduler-customer-merge-section').hidden = !loaded;
    mergeInto = null;
    if (loaded) {
      customerCombo({
        slot: 'scheduler-cu-merge-slot', id: 'scheduler-cu-merge', label: 'Merge into', current: null,
        offered: customers.filter(c => c.id !== loaded.id).sort(byName),
        pick: id => { mergeInto = id; drawMergeText(); },
      });
    }
    drawMergeText();
  }
  function drawMergeText() {
    const into = loaded && customers.find(c => c.id === mergeInto);
    $('scheduler-customer-merge').disabled = !into;
    if (!into) return;
    const count = (n, word) => (n > 0 ? `${n} ${word}${n === 1 ? '' : 's'}` : null);
    const moving = [
      tripCount === null || tripCount < 0 ? 'trips' : count(tripCount, 'trip'),
      count(peopleOf(loaded).length, 'contact'),
      count(papers.length, 'document'),
      count(customers.filter(c => c.part_of_id === loaded.id && c.id !== into.id).length, 'school'),
    ].filter(Boolean);
    const list = moving.length < 2 ? moving.join('') : `${moving.slice(0, -1).join(', ')} and ${moving.at(-1)}`;
    const verb = moving.length === 1 && moving[0].startsWith('1 ') ? 'moves' : 'move';
    $('scheduler-customer-merge-modal-h').textContent = `Merge into ${into.name}?`;
    $('scheduler-customer-merge-text').textContent = [
      moving.length ? `${loaded.name}'s ${list} ${verb} to ${into.name}.` : `Nothing names ${loaded.name}.`,
      `${into.name} takes any detail of it that it has empty, and ${loaded.name} is deleted. This cannot be undone.`,
    ].join(' ');
  }
  // The Merge button opens its modal from markup, `data-rux-open`.
  $('scheduler-customer-merge-confirm')?.addEventListener('click', async () => {
    const close = () => window.Rux?.modal?.close?.('scheduler-customer-merge-modal');
    const into = loaded && customers.find(c => c.id === mergeInto);
    if (!into) return;
    // An unsaved edit would go with the customer it edits.
    if (dirty()) {
      close();
      result('error', 'Save or undo the changes to this customer first, then merge.');
      return;
    }
    const button = $('scheduler-customer-merge-confirm');
    const from = loaded.name;
    button.disabled = true;
    try {
      const { error } = await client.rpc('merge_customers', { p_from: loaded.id, p_into: into.id });
      if (error) throw error;
    } catch {
      close();
      result('error', `${from} wasn't merged. Try again.`);
      return;
    } finally {
      button.disabled = false;
    }
    close();
    // The list and the panel are read again, the panel now holding the customer kept.
    try {
      await readAllLists();
      drawList();
      panel.open(into.id);
      result('success', `${from} was merged into ${into.name}.`);
    } catch {
      result('error', `${from} was merged into ${into.name}, but the page didn't read it back. Reload the page to see it.`);
    }
  });

  // ── load, save ──
  // Fills the panel with a customer, null for a new one.
  async function loadCustomer(target) {
    result(null);
    customerId = target;
    currentId = target;
    newId = crypto.randomUUID();
    contactsBehind = false;
    // Every customer is read with the list: a name is checked against them all.
    if (!customers.length) await readAllLists();
    if (!customerId) {
      loaded = null;
      await readPapers(null);
      fillForm({});
    } else {
      loaded = customers.find(c => String(c.id) === customerId) || null;
      if (!loaded) return false;
      await readPapers(loaded.id, loaded.part_of_id);
      fillForm(loaded);
    }
    drawTitle();
    drawContacts();
    drawDocuments();
    baseline = snapshot();
    if (loaded) { readTripCount(); readTrips(loaded.id); }
    return true;
  }

  async function save(force = false) {
    if (!validate()) return false;
    const row = readForm();
    const saveBtn = $('scheduler-customer-save');
    saveBtn.disabled = true;
    let wrote = false;
    try {
      let id = loaded?.id;
      if (id && !force) {
        const now = await client.from('customers').select('updated_at').eq('id', id).maybeSingle();
        if (now.error) throw now.error;
        if (!now.data || now.data.updated_at !== loaded.updated_at) {
          panel.conflict();
          return false;
        }
      }
      const renamed = !!loaded && (loaded.name !== row.name || contactsBehind);
      // The write hands back the row as saved, so `loaded` holds its real
      // updated_at even when the read-back below fails, and a second Save
      // updates this row rather than finding a conflict or saving it twice.
      loaded = await window.SchedulerPair.saveRecord(client, 'customers',
        { id: id ?? newId, creating: !id, row, columns: COLUMNS });
      id = loaded.id;
      // Before the save counts as written, so a failure here says to try
      // again, and the next Save, an update by then, sends the ticks again.
      await saveForms(id);
      wrote = true;
      // A contact keeps its organization's name as text, and a trip carries
      // its customer's name as text beside the link, so its contacts and its
      // trips take the new spelling with it. An update that fails is tried
      // again on the next Save, which would otherwise see no rename.
      if (renamed) {
        const moved = await client.from('contacts').update({ client: row.name }).eq('customer_id', id);
        const trips = await client.from('trips').update({ customer: row.name }).eq('customer_id', id);
        contactsBehind = !!moved.error || !!trips.error;
      }
      panel.saved(id);
      customerId = id;
      currentId = id;
      await reload(id);
      drawList();
      // A Save that was leaving the page stays, so the missed contacts are said.
      if (contactsBehind) {
        result('error', "The customer saved, but its contacts or its trips still show the old name. Save again to update them.");
        return false;
      }
      result('success', 'Saved.');
      return true;
    } catch {
      if (wrote) {
        // What the form holds is what was saved, so leaving asks nothing.
        baseline = snapshot();
        drawTitle();
        readTripCount();
        result('error', "The customer saved, but the page didn't read it back. Reload the page to see it.");
        return true;
      }
      result('error', "The customer wasn't saved. Try again.");
      return false;
    } finally {
      saveBtn.disabled = false;
    }
  }

  let currentId = null;
  async function reload(id = currentId) {
    const { data, error } = await client.from('customers').select(COLUMNS).eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Customer not found');
    loaded = data;
    customers = [...customers.filter(c => c.id !== id), data];
    await readPapers(id, loaded.part_of_id);
    fillForm(loaded);
    drawTitle();
    drawContacts();
    drawDocuments();
    baseline = snapshot();
    readTripCount();
    readTrips(id);
  }

  form?.addEventListener('submit', e => {
    e.preventDefault();
    save();
  });

  // The record panel: which customer it holds, leaving it with unsaved
  // changes, and a conflict found by Save.
  const panel = pair.records({ load: loadCustomer, dirty, save, reload });

  /* ══ Start ══════════════════════════════════════════════════════════════ */
  pair.start(async signedIn => {
    client = signedIn;
    await loadList();
    await panel.begin();
  });
})();
