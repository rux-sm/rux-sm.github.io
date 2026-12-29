/* ==========================================================================
   customers.js — THE CUSTOMERS PAGE
   --------------------------------------------------------------------------
   customers.html lists every customer by name, what it is part of, bill
   address and QuickBooks name, each district followed by its schools, and
   Export saves the list shown as a CSV file. customers.html?id=<customer
   id> opens one in customer-record.js's record and customers.html?new a new
   one, in a panel beside the list. The board opens the same record in a
   window.
   ========================================================================== */
(() => {
  'use strict';

  const { $, el, svgUse } = window.SchedulerPair;
  const record = window.SchedulerCustomerRecord;
  const { pair, panel, peopleOf, byName, folded } = record;
  const Vehicles = window.SchedulerVehicles;

  let client = null;

  /* ══ The list ═══════════════════════════════════════════════════════════
     Name, what it is part of, bill address and QuickBooks name, what an
     invoice needs, so a gap in either of the last two shows at a glance; a
     QuickBooks name is marked green, yellow when QuickBooks' customer list
     does not hold it, and red when there is none. A district's row opens onto
     its schools, which follow it, A to Z, a step in. */
  const opened = new Set(); // the districts opened, kept while the list is not narrowed

  // QuickBooks' customers, by name folded, from the Customer Contact List the
  // QuickBooks page keeps; null when none is kept, and then a QuickBooks name
  // is taken as QuickBooks' own.
  let quickBooks = null;
  let byId = new Map();     // customer id → customer, for Part of
  let shownRows = [];       // the customers the list shows, in its order, for Export

  const pickupOf = c => record.places.get(c.usual_location_id) || null;
  const partOf = c => (c.part_of_id && c.part_of_id !== c.id ? byId.get(c.part_of_id) || null : null);
  /* Whether an invoice can go to it under its QuickBooks name: none typed,
     one QuickBooks' list does not hold, or one it does. */
  const qbState = c => (!c.qb_name ? 'none' : quickBooks && !quickBooks.has(folded(c.qb_name)) ? 'missing' : 'linked');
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
    byId = new Map(record.customers.map(c => [c.id, c]));
    const keep = SHOW[filter] || SHOW.all;
    const counts = Object.fromEntries(Object.entries(SHOW).map(([k, f]) => [k, record.customers.filter(f).length]));
    for (const option of $('scheduler-customers-filter')?.options ?? []) {
      option.textContent = `${option.dataset.label} (${counts[option.value]})`;
    }

    // A school stands under its district. A customer whose district is not
    // in the list stands alone.
    const ids = new Set(record.customers.map(c => c.id));
    const schoolsOf = new Map();
    const districts = [];
    for (const c of [...record.customers].sort(byName)) {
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

  async function loadList() {
    await Promise.all([
      record.readLists(),
      // The office's needs and vehicle types, for a customer's usual ones. A
      // refused read keeps the lists the pages start with.
      client.from('settings').select('key,value').in('key', ['requirements-v1', Vehicles.KEY, Vehicles.WORD_KEY, 'quickbooks-customers-v1']).then(r => {
        const byKey = new Map((r.data || []).map(row => [row.key, row.value]));
        window.SchedulerLegFacts.setRequirementList(byKey.get('requirements-v1'));
        Vehicles.set(byKey.get(Vehicles.KEY));
        Vehicles.setWord(byKey.get(Vehicles.WORD_KEY));
        const names = byKey.get('quickbooks-customers-v1')?.names;
        quickBooks = Array.isArray(names) && names.length ? new Set(names.map(folded)) : null;
      }, () => {}),
    ]);
    $('scheduler-customers-table').hidden = false;
    drawList();
  }

  // The list shows what was saved, and loses one merged away.
  document.addEventListener('scheduler:customer-saved', drawList);

  /* ══ Start ══════════════════════════════════════════════════════════════ */
  pair.start(async signedIn => {
    client = signedIn;
    record.connect(signedIn);
    await loadList();
    await panel.begin();
  });
})();
