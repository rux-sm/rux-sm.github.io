// The Settings page's QuickBooks tile: which QuickBooks company is connected,
// when it must be allowed again, Connect and Disconnect, and the company's
// item for each kind of quote line and custom fields for the PO number and
// booking contact, all
// through the `quickbooks` Edge Function, which alone holds Intuit's keys.
// Connect leaves for Intuit and comes back with ?quickbooks= and what came of
// it, which is said once and taken off the address.
//
// THE CHOICES SAVE WITH THE PAGE. quote.js keeps the `quickbooks-invoice-v1`
// row with the Office tab's others, and calls `draw` when it draws the tab,
// on load, after Save and on Discard, and `read` when it saves. Each draw
// asks the function again, which fills in what the row leaves open, so the
// page shows what an invoice would use.
(() => {
  'use strict';

  const box = document.getElementById('scheduler-settings-quickbooks');
  if (!box) return;

  const report = (kind, text) => window.SchedulerToast?.report(kind, text);

  const CAME_BACK = {
    connected: ['success', 'QuickBooks is connected.'],
    declined: ['error', 'QuickBooks was not allowed, so nothing was connected.'],
    expired: ['error', 'That connection took too long or did not start here. Press Connect QuickBooks again.'],
    failed: ['error', "QuickBooks didn't connect. Try again in a moment."],
  };

  const PROBLEMS = {
    'allow-again': 'needs allowing again: press Connect QuickBooks and pick this company.',
    unavailable: "couldn't be reached just now.",
  };

  const para = (text, cls = 'rux--type-body-compact-01') => {
    const p = document.createElement('p');
    p.className = cls;
    p.textContent = text;
    return p;
  };

  const button = (label, kind, icon, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `rux--btn ${kind} rux--btn--sm rux--layout--size-sm`;
    b.textContent = label;
    b.insertAdjacentHTML('beforeend',
      `<svg class="rux--btn__icon" width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><use href="${icon}"/></svg>`);
    b.addEventListener('click', onClick);
    return b;
  };

  let client = null;
  // The company the choices are for: the real one when both are connected.
  let realm = null;
  // Whether quote.js has asked for the choices, and the choices drawn, by key.
  let wanted = false;
  let drawn = null;
  const choicesBox = document.createElement('div');
  choicesBox.className = 'rux--stack-vertical rux--stack-scale-5';

  const selectField = (id, label, options, value) => {
    const item = document.createElement('div');
    item.className = 'rux--form-item';
    const field = document.createElement('div');
    field.className = 'rux--select';
    const wrap = document.createElement('div');
    wrap.className = 'rux--select-input__wrapper';
    const select = Object.assign(document.createElement('select'), { id, className: 'rux--select-input' });
    select.append(...options.map(([v, text]) => Object.assign(document.createElement('option'), { value: v, textContent: text })));
    select.value = value;
    wrap.append(select);
    wrap.insertAdjacentHTML('beforeend', '<svg class="rux--select__arrow" width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><use href="#i-chevron--down"/></svg>');
    field.append(Object.assign(document.createElement('label'), { className: 'rux--label', htmlFor: id, textContent: label }), wrap);
    item.append(field);
    return { item, select };
  };

  // The company's items, PO field and booking-contact field as dropdowns.
  async function drawChoices() {
    if (!client || !realm || !wanted) return;
    drawn = null;
    choicesBox.replaceChildren(para('Reading the QuickBooks items\u2026', 'rux--form__helper-text'));
    const got = await ask({ action: 'options', realm });
    if (got.error) {
      choicesBox.replaceChildren(para("The QuickBooks items couldn't be read, so the ones saved are kept. Reload the page to try again.", 'rux--form__helper-text'));
      return;
    }
    const { choices, items, fields, chosen } = got.data;
    const itemOptions = [['', 'None chosen'], ...items.map(i => [i.id, i.name])];
    const selects = {};
    const rows = choices.map(c => {
      const f = selectField(`scheduler-settings-qb-item-${c.key}`, `${c.label} lines`, itemOptions, chosen.items[c.key] ?? '');
      selects[c.key] = f.select;
      return f.item;
    });
    const po = selectField('scheduler-settings-qb-po', 'PO number field',
      [['', 'None'], ...fields.map(f => [f.id, f.name])], chosen.po_field ?? '');
    const contact = selectField('scheduler-settings-qb-contact', 'Booking contact field',
      [['', 'None'], ...fields.map(f => [f.id, f.name])], chosen.contact_field ?? '');
    const refreshFieldOptions = () => {
      const fill = (select, exclude, selected) => {
        const available = fields.filter(f => f.id !== exclude);
        select.replaceChildren(...[['', 'None'], ...available.map(f => [f.id, f.name])]
          .map(([value, label]) => Object.assign(document.createElement('option'), { value, textContent: label })));
        select.value = available.some(f => f.id === selected) ? selected : '';
      };
      fill(po.select, contact.select.value, po.select.value);
      fill(contact.select, po.select.value, contact.select.value);
    };
    po.select.addEventListener('change', refreshFieldOptions);
    contact.select.addEventListener('change', refreshFieldOptions);
    refreshFieldOptions();
    drawn = { realm: got.data.realm, selects, po: po.select, contact: contact.select };
    const note = fields.length ? null
      : para('No custom field for the PO was found, so the PO number is left off. A field from QuickBooks\u2019 Custom fields list shows here once one of the company\u2019s latest invoices has a value in it.', 'rux--form__helper-text');
    choicesBox.replaceChildren(...rows, po.item, contact.item, ...(note ? [note] : []),
      para('Choose a separate printable QuickBooks custom field for the booking contact. It shows the contact name, phone and email on separate lines. Newer custom fields appear here after they carry a value on a recent invoice.', 'rux--form__helper-text'),
      para('An item left as None chosen holds back the invoice of a trip with that kind of line.', 'rux--form__helper-text'));
  }

  // For quote.js: draw the choices, and read them as the row to save, or null.
  window.SchedulerQuickBooksSettings = {
    draw() { wanted = true; drawChoices(); },
    read() {
      if (!drawn) return null;
      // None chosen saves as '', which holds those lines back; a kind never saved is found by its name.
      const items = Object.fromEntries(Object.entries(drawn.selects).map(([k, sel]) => [k, sel.value]));
      // With no field to pick, the PO is left open, to take the first one turned on later.
      const poField = drawn.po.options.length > 1 ? drawn.po.value : null;
      const contactField = drawn.contact.value || '';
      return { realm: drawn.realm, items, po_field: poField, contact_field: contactField };
    },
  };

  const day = text => new Date(text).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  // The function's answer, or its error word: no-key, not-staff, unavailable.
  async function ask(body) {
    let r;
    try { r = await client.functions.invoke('quickbooks', { body }); } catch { return { error: 'unavailable' }; }
    if (!r.error) return { data: r.data };
    const said = await r.error.context?.json?.().catch(() => null);
    return { error: said?.error || 'unavailable' };
  }

  function show(answer) {
    if (answer.error === 'no-key') {
      box.replaceChildren(para("The Intuit app's keys aren't set in Supabase yet, so QuickBooks can't be connected.", 'rux--form__helper-text'));
      return;
    }
    if (answer.error) {
      box.replaceChildren(para("QuickBooks couldn't be checked. Reload the page to try again.", 'rux--form__helper-text'));
      return;
    }
    const { practice_keys: practiceKeys, practice_sync: practiceSync, connections } = answer.data;
    const usable = connections.filter(c => !c.problem);
    realm = (usable.find(c => !c.practice) ?? usable[0])?.realm ?? null;
    const rows = connections.map(c => {
      const row = document.createElement('div');
      row.className = 'rux--stack-vertical rux--stack-scale-3';
      const name = `${c.company || `Company ${c.realm}`}${c.practice ? ' (practice)' : ''}`;
      row.append(para(c.problem ? `${name} ${PROBLEMS[c.problem] || PROBLEMS.unavailable}`
        : `${name} is connected. Allow it again by ${day(c.allow_by)}.`));
      const actions = document.createElement('div');
      actions.append(button('Disconnect', 'rux--btn--ghost', '#i-close', async event => {
        event.currentTarget.disabled = true;
        const got = await ask({ action: 'disconnect', realm: c.realm });
        if (got.error) report('error', "QuickBooks didn't disconnect. Try again in a moment.");
        else report('success', `${name} is disconnected.`);
        load();
      }));
      row.append(actions);
      return row;
    });
    const help = practiceKeys
      ? practiceSync
        ? "The Intuit app has its practice keys. Sandbox invoices and payments are saved on trips for testing; these keys cannot reach live books."
        : "The Intuit app has its practice keys, which reach only Intuit's practice companies, so nothing here writes a trip."
      : 'Connect sends you to Intuit to allow the office’s QuickBooks company, then back here.';
    const connect = document.createElement('div');
    connect.append(button('Connect QuickBooks', 'rux--btn--tertiary', '#i-arrow--right', async event => {
      event.currentTarget.disabled = true;
      const got = await ask({ action: 'connect' });
      if (got.data?.url) { window.location.assign(got.data.url); return; }
      event.currentTarget.disabled = false;
      report('error', "QuickBooks couldn't be reached. Try again in a moment.");
    }));
    drawn = null;
    choicesBox.replaceChildren();
    box.replaceChildren(...(rows.length ? rows : [para('No QuickBooks company is connected.')]),
      ...(realm ? [choicesBox] : []), para(help, 'rux--form__helper-text'), connect);
    drawChoices();
  }

  async function load() {
    box.replaceChildren(para('Checking QuickBooks…', 'rux--form__helper-text'));
    show(await ask({ action: 'status' }));
  }

  // Back from Intuit: say what came of it, open the Office tab, and clear the address.
  const result = new URLSearchParams(window.location.search).get('quickbooks');
  if (result) {
    const said = CAME_BACK[result] || CAME_BACK.failed;
    report(said[0], said[1]);
    document.getElementById('scheduler-settings-tab-office')?.click();
    const url = new URL(window.location.href);
    url.searchParams.delete('quickbooks');
    window.history.replaceState(null, '', url);
  }

  (async () => {
    const account = window.Rux?.account;
    if (!account?.staffProfile) return;
    let staff = null;
    try { staff = await account.staffProfile(); } catch { /* said below */ }
    if (!staff) {
      box.replaceChildren(para('Only staff can connect QuickBooks.', 'rux--form__helper-text'));
      return;
    }
    client = account.client;
    load();
  })();
})();
