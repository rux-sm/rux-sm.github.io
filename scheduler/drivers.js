/* ==========================================================================
   drivers.js — THE DRIVERS PAGE
   --------------------------------------------------------------------------
   drivers.html lists every driver. drivers.html?id=<driver id> opens one in
   driver-record.js's record and drivers.html?new a new one, in a window over
   the list, as the board opens it, and over the whole page on a phone.

   The list sorts itself rather than through js/data-table.js, because the
   Licence and Medical card columns sort by the date each describes, not its
   text. Each cell opens the paper on file, or links to its upload when there
   is none.

   drivers.html?form=<form id> is a form's own view, driver-forms.js's whole,
   so this page reads nothing for it.
   ========================================================================== */
(() => {
  'use strict';

  const { $, el, reachCell } = window.SchedulerPair;
  const showPhone = window.SchedulerPhone.format;
  const record = window.SchedulerDriverRecord;
  const { pair, panel, EMPLOYMENT, expiry, indicator, uploadLink, paintAvatar } = record;

  // A form's own view, which driver-forms.js draws, shows the list's column
  // only for its notice, and has no record.
  const formView = !panel;

  let client = null;

  const EMPLOYMENT_ORDER = ['full-time', 'part-time', 'contract', 'seasonal'];

  /* ══ The list ═══════════════════════════════════════════════════════════ */
  let drivers = [];
  // The two dated papers, in column order: the driver column each one's
  // kind sets, which `kinds` maps to that kind's id.
  const PAPERS = ['license_exp', 'med_card_expiry'];
  let kinds = new Map();
  // A driver's id to their current paper of each kind, by the column it sets.
  let filed = new Map();
  // Read from the Show choice, so the list agrees with the menu it sits under.
  let filter = $('scheduler-drivers-filter')?.value || 'active';

  const matches = (d, q) => {
    if (!q) return true;
    const digits = q.replace(/\D/g, '');
    const text = [d.name, d.short_name, d.license_number, d.driver_ref].filter(Boolean).join(' ').toLowerCase();
    if (text.includes(q.toLowerCase())) return true;
    return digits.length >= 3 && String(d.phone || '').replace(/\D/g, '').includes(digits);
  };

  const byPriority = (a, b) => (a.priority ?? 9) - (b.priority ?? 9);
  const byEmployment = (a, b) =>
    EMPLOYMENT_ORDER.indexOf(a.employment_type) - EMPLOYMENT_ORDER.indexOf(b.employment_type);
  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''));

  // The order used while no column is sorted: priority, the order the office
  // calls drivers in, then employment, then name.
  const standing = (a, b) => byPriority(a, b) || byEmployment(a, b) || byName(a, b);

  const SORTS = {
    name: byName,
    employment: (a, b) => byEmployment(a, b) || byPriority(a, b) || byName(a, b),
    license: (a, b) => expiry(a.license_exp).rank - expiry(b.license_exp).rank,
    medical: (a, b) => expiry(a.med_card_expiry).rank - expiry(b.med_card_expiry).rank,
  };

  /* A licence or medical card cell: the date or its warning, a link that
     opens the paper on file; with no paper, an Upload link under it. */
  function paperCell(d, column) {
    const td = el('td');
    const paper = filed.get(d.id)?.[column];
    const status = expiry(d[column]);
    if (paper) {
      if (status.kind === 'none') status.text = 'No end date';
      td.appendChild(indicator(status, `documents.html?open=${encodeURIComponent(paper.id)}`));
      return td;
    }
    const lines = el('div', 'scheduler-pair-cell__lines');
    lines.appendChild(indicator(status));
    const detail = el('span', 'scheduler-pair-cell__detail', status.kind === 'none' ? '' : 'No copy · ');
    const up = el('a', 'rux--link rux--link--sm', 'Upload');
    up.href = uploadLink(d.id, kinds.get(column));
    detail.appendChild(up);
    lines.appendChild(detail);
    td.appendChild(lines);
    return td;
  }

  function drawList() {
    const { query, sortKey, sortDir } = view;
    const isActive = d => d.status === 'active';
    const counts = { active: 0, inactive: 0, all: drivers.length };
    for (const d of drivers) counts[isActive(d) ? 'active' : 'inactive']++;
    for (const option of $('scheduler-drivers-filter')?.options ?? []) {
      option.textContent = `${option.dataset.label} (${counts[option.value]})`;
    }

    // The view's own rows, which is what a search narrows and what the band
    // counts against.
    const pool = drivers.filter(d => filter === 'all' || (filter === 'active') === isActive(d));
    const shown = pool
      .filter(d => matches(d, query))
      .sort((a, b) => {
        if (sortDir === 'none') return standing(a, b);
        const r = SORTS[sortKey](a, b) || standing(a, b);
        return sortDir === 'descending' ? -r : r;
      });

    /* What the search came to, in the band beside it. Only a search narrows
       the list to something a count can explain — a filter already carries its
       own count in the Show choice — so the band says nothing without one, and
       the New button does not move. */
    view.count(shown.length, pool.length);

    const body = $('scheduler-drivers-rows');
    body.replaceChildren();
    if (!shown.length) {
      const tr = el('tr');
      const td = el('td', null, query ? `No drivers match “${query}”.` : 'No drivers here.');
      td.colSpan = 6;
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }
    for (const d of shown) {
      const tr = el('tr', 'scheduler-pair-row');
      tr.dataset.id = d.id;

      const who = el('td');
      const cell = el('div', 'scheduler-pair-cell');
      const avatar = el('div', 'rux--user-avatar rux--user-avatar--order-2-gray rux--user-avatar--sm');
      avatar.setAttribute('aria-hidden', 'true');
      paintAvatar(avatar, d.name, d.photo_path, 'sm');
      const names = el('div', 'scheduler-pair-cell__lines');
      const link = el('a', 'scheduler-pair-cell__name', d.name || 'Unnamed driver');
      link.href = `drivers.html?id=${encodeURIComponent(d.id)}`;
      names.appendChild(link);
      if (d.short_name && d.short_name !== d.name) names.appendChild(el('span', 'scheduler-pair-cell__detail', d.short_name));
      cell.append(avatar, names);
      who.appendChild(cell);

      const phone = el('td', null, showPhone(d.phone) || '—');
      const job = el('td', null, [EMPLOYMENT[d.employment_type], d.priority ? `Priority ${d.priority}` : null]
        .filter(Boolean).join(' · ') || '—');
      tr.append(who, phone, job, ...PAPERS.map(column => paperCell(d, column)), reachCell(d.name || 'this driver', d.phone));
      body.appendChild(tr);
    }
  }

  // Search, sort and a row's click, which opens its driver.
  const view = pair.table({ sortKey: null, sortDir: 'none', draw: drawList });

  // The Show choice picks which drivers the table holds.
  $('scheduler-drivers-filter')?.addEventListener('change', e => {
    filter = e.target.value;
    drawList();
  });

  async function loadList() {
    const [rows, kindRows, docs] = await Promise.all([
      client.from('drivers')
        .select('id,name,short_name,phone,license_number,license_exp,med_card_expiry,cdl_class,employment_type,priority,status,photo_path,driver_ref'),
      client.from('document_kinds').select('id,sets_driver_date').not('sets_driver_date', 'is', null),
      client.from('company_documents').select('id,kind_id,driver_id')
        .not('driver_id', 'is', null).is('replaced_at', null),
    ]);
    const error = rows.error || kindRows.error || docs.error;
    if (error) throw error;
    drivers = rows.data || [];
    kinds = new Map((kindRows.data || []).map(k => [k.sets_driver_date, k.id]));
    const columnOf = new Map((kindRows.data || []).map(k => [k.id, k.sets_driver_date]));
    filed = new Map();
    for (const doc of docs.data || []) {
      const column = columnOf.get(doc.kind_id);
      if (!column) continue;
      const mine = filed.get(doc.driver_id) || {};
      mine[column] = doc;
      filed.set(doc.driver_id, mine);
    }
    $('scheduler-drivers-table').hidden = false;
    drawList();
  }

  // The list's row shows what was saved.
  document.addEventListener('scheduler:driver-saved', e => {
    drivers = [...drivers.filter(d => d.id !== e.detail.id), e.detail];
    drawList();
  });

  // The record stands in a window over the list, windows.js's.
  if (panel) window.SchedulerWindows.overList('driver', 'driver', panel);

  /* ══ Start ══════════════════════════════════════════════════════════════ */
  pair.start(async signedIn => {
    client = signedIn;
    record.connect(signedIn);
    if (formView) return;
    await loadList();
    await panel.begin();
  });
})();
