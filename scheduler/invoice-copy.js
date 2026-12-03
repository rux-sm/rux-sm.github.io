/* ==========================================================================
   invoice-copy.js — A TRIP'S INVOICE, TYPED INTO QUICKBOOKS BY HAND
   --------------------------------------------------------------------------
   The office types each invoice into QuickBooks Desktop. The Billing tab's
   Copy for invoice opens this window on the saved trip: each field of the
   office's invoice template the trip fills, in the template's order, with
   Design's copy button beside it, so an invoice is pasted field by field.

   The fields are `quickbooks-iif.js`'s, so a pasted invoice and an imported
   one fill QuickBooks alike, from the lines the customer's printed quote
   names. QuickBooks dates and numbers the invoice itself, and the customer
   it is picked for fills the template's own Contact, Phone and Email.
   ========================================================================== */
(() => {
  'use strict';

  const IIF = window.SchedulerQuickBooksIif;
  const MODAL = 'scheduler-invoice-modal';

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  // A figure as QuickBooks takes it typed: no comma, two places.
  const figure = n => (Math.round(n * 100) / 100).toFixed(2);
  const usd = n => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

  // Design's copy button in its tooltip, copying `value`; `js/copy-button.js` owns the click.
  function copyButton(label, value) {
    const tip = el('span', 'rux--tooltip rux--icon-tooltip rux--popover-container rux--popover--left '
      + 'rux--popover--caret rux--popover--high-contrast');
    const trigger = el('div', 'rux--tooltip-trigger__wrapper');
    const btn = el('button', 'rux--copy-btn rux--copy rux--btn rux--btn--ghost rux--btn--icon-only rux--layout--size-sm');
    btn.type = 'button';
    btn.dataset.ruxCopy = value;
    btn.setAttribute('aria-label', `Copy ${label}`);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#m-content_copy');
    svg.appendChild(use);
    btn.appendChild(svg);
    trigger.appendChild(btn);
    const pop = el('span', 'rux--popover');
    pop.append(el('span', 'rux--popover-content rux--tooltip-content', 'Copy'), el('span', 'rux--popover-caret'));
    tip.append(trigger, pop);
    return tip;
  }

  /* One field's row: its name as the template titles it, its value a line
     each as it pastes, and its copy button. A field the trip leaves empty
     says so and has no button; `note` is a line under the value. */
  function row(name, value, note) {
    const lines = (Array.isArray(value) ? value : [value]).map(v => String(v ?? '').trim()).filter(Boolean);
    const r = el('div', 'rux--structured-list-row');
    r.setAttribute('role', 'row');
    const cell = cls => {
      const c = el('div', `rux--structured-list-td${cls ? ` ${cls}` : ''}`);
      c.setAttribute('role', 'cell');
      return c;
    };
    const label = cell('rux--structured-list-content--nowrap');
    label.textContent = name;
    const shown = cell();
    shown.append(...lines.map(l => el('div', null, l)));
    if (!lines.length) shown.append(el('div', 'rux--form__helper-text', 'Nothing on the trip'));
    if (note) shown.append(el('div', 'rux--form__helper-text', note));
    const copy = cell();
    if (lines.length) copy.append(copyButton(name.toLowerCase(), lines.join('\n')));
    r.append(label, shown, copy);
    return r;
  }

  // One group of rows under its heading, a structured list of its own.
  function group(heading, rows) {
    const list = el('div', 'rux--structured-list rux--structured-list--condensed');
    list.setAttribute('role', 'table');
    list.setAttribute('aria-label', heading);
    const head = el('div', 'rux--structured-list-thead');
    head.setAttribute('role', 'rowgroup');
    const hr = el('div', 'rux--structured-list-row rux--structured-list-row--header-row');
    hr.setAttribute('role', 'row');
    for (const text of [heading, '', '']) {
      const th = el('span', 'rux--structured-list-th', text);
      th.setAttribute('role', 'columnheader');
      hr.append(th);
    }
    head.append(hr);
    const body = el('div', 'rux--structured-list-tbody');
    body.setAttribute('role', 'rowgroup');
    body.append(...rows);
    list.append(head, body);
    return list;
  }

  /* The window's groups for one trip: the invoice's top, each quote line,
     and the memo with the total to check QuickBooks' against. A customer
     with no QuickBooks name is pasted by its own, which QuickBooks may not
     hold, so the row says so. */
  function draw(trip) {
    const f = IIF.fields(trip);
    const total = f.lines.every(l => l.total != null) ? f.lines.reduce((s, l) => s + l.total, 0) : null;
    const groups = [group('Invoice', [
      row('Customer:Job', f.qbName || f.customer,
        f.qbName ? null : 'No QuickBooks name on the customer: pick the one QuickBooks lists'),
      row('Prepared for', f.billTo),
      row('P.O. #', f.po),
      row('Contact', f.contact),
      row('Bus #', f.buses),
    ])];
    f.lines.forEach((l, i) => groups.push(group(`Line ${i + 1}`, [
      row('Item', l.item || l.words, l.item ? null : 'QuickBooks has no item for this kind of line'),
      row('Description', String(l.desc ?? '').split(/\r?\n/)),
      row('Qty', String(l.qty)),
      row('Rate', l.rate == null ? '' : figure(l.rate)),
    ])));
    const end = [row('Memo', f.memo)];
    if (total != null) end.push(row('Total', usd(total)));
    groups.push(group('Check', end));
    return groups;
  }

  /* Opens the window on trip `id`, read with `db`. The rows wait for the
     read, and a read that fails closes the window and says so. */
  async function open(db, id) {
    const body = document.getElementById('scheduler-invoice-fields');
    const label = document.getElementById('scheduler-invoice-trip');
    body.replaceChildren(el('p', 'rux--form__helper-text', 'Reading the trip…'));
    label.textContent = '';
    window.Rux?.modal?.open?.(MODAL);
    try {
      const trip = await IIF.readOne(db, id);
      label.textContent = `Trip ${trip.trip_ref}`;
      body.replaceChildren(...draw(trip));
    } catch (e) {
      window.Rux?.modal?.close?.(MODAL);
      window.SchedulerToast.toast('error', 'The trip was not read.', e.message);
    }
  }

  window.SchedulerInvoiceCopy = { open };
})();
