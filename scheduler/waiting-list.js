/* ==========================================================================
   waiting-list.js — WAITING, THE BOARD'S LIST OF CUSTOMERS TOLD IT WAS FULL
   --------------------------------------------------------------------------
   Fills the Waiting pane, which to-do-list.js shows and hides beside Tasks
   and Departures. Its rows are `waiting_requests`, which a Claude session
   adds through the connector once a fully booked reply has gone out; waiting.js
   reads them and says, by availability.js's count, which now have their
   buses free, and in what order they get first call.

   A row is an item of Design's accordion, as a task is, drawn with Tasks'
   own row parts. Closed, it is two lines: a tag, Bus free in green on a row
   whose days have its buses free and Full in grey on the rest, its days and
   its buses; then who, the customer and the person. Open, it holds the
   person's email and phone, the route, the passengers, its notes as a list
   and who added it, then Email, Start trip, which opens the trip editor
   filled in from the row as a draft, Edit, which opens its form in the
   row, and Close, a menu of why: Booked, Contacted, Not needed or, for a
   row added by mistake, Deleted in red, which removes nothing. Close says
   so in a toast whose Undo opens it again. One row is open at a time.

   The count on Waiting is its rows with a bus free, a dot on the button. A
   change to a row arrives on the `scheduler-waiting` channel, and a change to
   a trip, a bus or its days out on the board's own, so a cancelled trip
   lights a row at once.

   Needs availability.js and waiting.js, /account.js for the client, and
   Design's accordion.js and menu.js.
   ========================================================================== */
(() => {
  'use strict';

  const account = window.Rux?.account;
  const client = account?.client;
  const Waiting = window.SchedulerWaiting;
  const panel = document.getElementById('scheduler-waiting-panel');
  if (!client || !panel || !Waiting) return;

  const MENU_ID = 'scheduler-waiting-menu';

  // -- small things ---------------------------------------------------------
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const svgUse = (href, size = 16) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [k, v] of [['width', size], ['height', size], ['viewBox', '0 0 32 32'], ['fill', 'currentColor'], ['aria-hidden', 'true']]) svg.setAttribute(k, v);
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', href);
    svg.appendChild(use);
    return svg;
  };
  const button = (kind, text) => {
    const b = el('button', `rux--btn ${kind} rux--btn--sm rux--layout--size-sm`, text);
    b.type = 'button';
    return b;
  };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parseISO = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const monthDay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  const monthDayYear = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const shortDay = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const DOT = ' · ';
  // A day, with its year where it is not this one.
  const dayWords = day => {
    const d = parseISO(day);
    return (d.getFullYear() === new Date().getFullYear() ? monthDay : monthDayYear).format(d);
  };
  // A row's days, "Mar 25, 2027" or "May 17 to May 22, 2027", the year said once.
  const daysWords = row => {
    if (row.first_day === row.last_day) return dayWords(row.first_day);
    const a = parseISO(row.first_day), b = parseISO(row.last_day);
    const sameYear = a.getFullYear() === b.getFullYear();
    return `${(sameYear ? monthDay : monthDayYear).format(a)} to ${dayWords(row.last_day)}`;
  };
  const busWords = row => {
    const type = row.vehicle_type && row.vehicle_type !== window.SchedulerAvailability?.BUS ? row.vehicle_type.toLowerCase() : 'bus';
    return `${row.bus_count} ${type}${row.bus_count === 1 ? '' : (type.endsWith('s') ? 'es' : 's')}`;
  };

  // -- what is known --------------------------------------------------------
  let rows = [];
  let staff = new Map();
  let openId = null;
  let editingId = null;     // the row whose form is open
  let shown = false;
  let failure = '';
  let known = false;

  async function readStaff() {
    const { data } = await client.from('profiles').select('id,display_name');
    staff = new Map((data ?? []).map(p => [p.id, p]));
  }

  /* One read at a time, and the newest asked for wins: a second ask while
     one is under way runs once more when it ends. */
  let reading = null;
  let again = false;
  async function load() {
    if (reading) { again = true; return reading; }
    reading = (async () => {
      try { rows = await Waiting.read(client, iso(new Date())); failure = ''; known = true; }
      catch (e) { failure = `The list did not load. ${e?.message || e}`; }
      draw();
    })();
    await reading;
    reading = null;
    if (again) { again = false; return load(); }
  }

  // -- writing --------------------------------------------------------------
  async function closeRow(row, reason) {
    const { error } = await client.from('waiting_requests')
      .update({ closed_at: new Date().toISOString(), closed_reason: reason }).eq('id', row.id);
    if (error) { failure = `That was not saved. ${error.message}`; draw(); return; }
    openId = null;
    await load();
    const toast = window.SchedulerToast;
    toast?.toast('success', `${Waiting.REASONS[reason]}: ${row.customer || row.contact_name}`, daysWords(row), {
      label: 'Undo',
      onClick: async () => {
        toast.toast(null);
        const { error: undo } = await client.from('waiting_requests').update({ closed_at: null, closed_reason: null }).eq('id', row.id);
        if (undo) failure = `That was not saved. ${undo.message}`;
        load();
      },
    });
  }

  /* START TRIP turns the row into a draft, as Claude's are: its facts fill
     the editor, and only the person's Save makes the trip. The row stays
     until it is closed as Booked. */
  function draftOf(row) {
    const fields = {
      customer: row.customer || row.contact_name,
      start_date: row.first_day,
      end_date: row.last_day,
      bus_count: row.bus_count,
      booking_contact_name: row.contact_name,
    };
    if (row.destination) fields.destination = row.destination;
    if (row.passengers) fields.passengers = String(row.passengers);
    if (row.pickup) fields.pickup_address = row.pickup;
    if (row.vehicle_type) fields.vehicle_type = row.vehicle_type;
    if (row.contact_email) fields.booking_contact_email = row.contact_email;
    if (row.contact_phone) fields.booking_contact_phone = row.contact_phone;
    if (row.thread_url) fields.booking_contact_missive_url = row.thread_url;
    const notes = ['From the waiting list; close its row as Booked once this is saved.', row.notes].filter(Boolean).join(' ');
    return { fields, notes };
  }
  async function startTrip(row, pressed) {
    pressed.disabled = true;
    const { data, error } = await client.from('trip_drafts').insert(draftOf(row)).select('id').single();
    if (error) { failure = `The trip could not be started. ${error.message}`; pressed.disabled = false; draw(); return; }
    location.href = `./?draft=${data.id}`;
  }

  // -- drawing --------------------------------------------------------------
  const tag = row => {
    const t = el('div', `rux--tag ${row.bus_free ? 'rux--tag--green' : 'rux--tag--gray'} rux--tag--sm rux--layout--size-sm scheduler-to-do__tag`);
    t.appendChild(el('span', 'rux--tag__label', row.bus_free ? 'Bus free' : 'Full'));
    return t;
  };
  const madeBy = row => {
    const maker = staff.get(row.created_by)?.display_name;
    const sessionOf = staff.get(row.session_of)?.display_name;
    return [maker ? `Added by ${maker}${sessionOf ? ` for ${sessionOf}` : ''}` : null,
      row.created_at ? shortDay.format(new Date(row.created_at)) : null].filter(Boolean).join(DOT);
  };

  function rowOf(row) {
    const open = row.id === openId;
    const li = el('li', `rux--accordion__item scheduler-to-do__item${open ? ' rux--accordion__item--active' : ''}`);
    li.dataset.id = row.id;

    const heading = el('button', 'rux--accordion__heading');
    heading.type = 'button';
    heading.setAttribute('aria-expanded', String(open));
    const title = el('div', 'rux--accordion__title');
    const context = el('div', 'scheduler-to-do__context');
    context.append(tag(row), el('span', 'scheduler-to-do__when', `${daysWords(row)}${DOT}${busWords(row)}`));
    const who = [row.customer, row.contact_name].filter((v, i, all) => v && all.indexOf(v) === i).join(DOT);
    title.append(context, el('div', 'scheduler-to-do__what', who));
    const arrow = svgUse('#m-keyboard_arrow_right');
    arrow.classList.add('rux--accordion__arrow');
    heading.append(arrow, title);

    const wrapper = el('div', 'rux--accordion__wrapper');
    const more = el('div', 'rux--accordion__content scheduler-to-do__more');
    more.id = `scheduler-waiting-more-${row.id}`;
    heading.setAttribute('aria-controls', more.id);
    const reach = [row.contact_email, row.contact_phone].filter(Boolean).join(DOT);
    if (reach) more.appendChild(el('div', 'scheduler-to-do__who', reach));
    // Its facts, then its notes, a fact to an item of Design's list.
    const facts = [
      [row.pickup, row.destination].filter(Boolean).join(' to '),
      row.passengers ? `${row.passengers} passengers` : '',
      row.third_party ? 'Third party: a direct customer comes first' : '',
      row.bus_free ? `${row.spare} free on these days` : '',
      ...String(row.notes || '').split('\n').map(s => s.trim()),
    ].filter(Boolean);
    if (facts.length) {
      const list = el('ul', 'rux--list--unordered');
      for (const line of facts) list.appendChild(el('li', 'rux--list__item', line));
      more.appendChild(list);
    }
    const added = madeBy(row);
    if (added) more.appendChild(el('p', 'scheduler-to-do__meta', added));

    /* Email is the row's one primary action, the reply being the next step;
       with no thread, Start trip is. */
    const bar = el('div', 'scheduler-to-do__buttons');
    if (row.thread_url) {
      const email = button('rux--btn--primary', 'Email');
      email.addEventListener('click', () => window.open(row.thread_url, '_blank', 'noopener'));
      bar.appendChild(email);
    }
    const start = button(row.thread_url ? 'rux--btn--ghost' : 'rux--btn--primary', 'Start trip');
    start.addEventListener('click', () => startTrip(row, start));
    bar.appendChild(start);
    const edit = button('rux--btn--ghost', 'Edit');
    edit.addEventListener('click', () => {
      editingId = row.id;
      draw();
      list.querySelector('.scheduler-to-do__form input')?.focus();
    });
    bar.appendChild(edit);
    const closeButton = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm rux--menu-button__trigger scheduler-to-do__end', 'Close');
    closeButton.type = 'button';
    closeButton.setAttribute('aria-haspopup', 'menu');
    closeButton.setAttribute('data-rux-open', MENU_ID);
    bar.appendChild(closeButton);
    more.appendChild(bar);
    wrapper.appendChild(more);
    li.append(heading, wrapper);

    const items = el('ul', 'rux--accordion rux--accordion--end');
    items.appendChild(li);
    const outer = el('li', 'scheduler-to-do__row');
    outer.appendChild(items);
    return outer;
  }

  /* A row's form, in the row, as a task's is: Design's fields on its third
     layer. An empty field is stored as none; the days and the person are
     needed. */
  let fieldSeq = 0;
  function field(labelText, control) {
    const id = `scheduler-waiting-f-${++fieldSeq}`;
    control.id = id;
    const label = el('label', 'rux--label', labelText);
    label.htmlFor = id;
    if (control.tagName === 'TEXTAREA') {
      const labelWrap = el('div', 'rux--text-area__label-wrapper');
      labelWrap.appendChild(label);
      const wrap = el('div', 'rux--text-area__wrapper');
      wrap.appendChild(control);
      const item = el('div', 'rux--form-item');
      item.append(labelWrap, wrap);
      return item;
    }
    if (control.type === 'checkbox') {
      control.className = 'rux--checkbox';
      const item = el('div', 'rux--form-item rux--checkbox-wrapper');
      label.className = 'rux--checkbox-label';
      label.replaceChildren(el('div', 'rux--checkbox-label-text', labelText));
      item.append(control, label);
      return item;
    }
    const item = el('div', 'rux--form-item rux--text-input-wrapper');
    const labelWrap = el('div', 'rux--text-input__label-wrapper');
    labelWrap.appendChild(label);
    const outer = el('div', 'rux--text-input__field-outer-wrapper');
    const inner = el('div', 'rux--text-input__field-wrapper');
    inner.appendChild(control);
    outer.appendChild(inner);
    item.append(labelWrap, outer);
    return item;
  }
  const input = (type, value, max) => {
    const i = el('input', type === 'checkbox' ? '' : 'rux--text-input rux--layout--size-sm');
    i.type = type;
    if (type === 'checkbox') i.checked = !!value;
    else i.value = value ?? '';
    if (max) { if (type === 'number') i.max = String(max); else i.maxLength = max; }
    if (type === 'number') i.min = '1';
    if (type === 'tel') window.SchedulerPhone.dress(i);
    return i;
  };

  function editForm(row) {
    const li = el('li', 'scheduler-to-do__row scheduler-to-do__row--editing');
    const form = el('form', 'scheduler-to-do__form rux--layer-three rux--stack-vertical rux--stack-scale-4');
    const f = {
      customer: input('text', row.customer, 120), contact_name: input('text', row.contact_name, 120),
      contact_email: input('email', row.contact_email, 200), contact_phone: input('tel', row.contact_phone, 40),
      first_day: input('date', row.first_day), last_day: input('date', row.last_day),
      bus_count: input('number', row.bus_count, 20), passengers: input('number', row.passengers, 1000),
      pickup: input('text', row.pickup, 200), destination: input('text', row.destination, 200),
      third_party: input('checkbox', row.third_party),
    };
    f.contact_name.required = f.first_day.required = f.last_day.required = f.bus_count.required = true;
    const notes = el('textarea', 'rux--text-area');
    notes.rows = 4;
    notes.maxLength = 1000;
    notes.value = row.notes || '';
    const bar = el('div', 'scheduler-to-do__buttons');
    const cancel = button('rux--btn--ghost', 'Cancel');
    cancel.classList.add('scheduler-to-do__end');
    const save = button('rux--btn--primary', 'Save');
    save.type = 'submit';
    bar.append(cancel, save);
    form.append(field('Customer', f.customer), field('Person', f.contact_name), field('Email', f.contact_email),
      field('Phone', f.contact_phone), field('First day', f.first_day), field('Last day', f.last_day),
      field('Buses', f.bus_count), field('Passengers', f.passengers), field('From', f.pickup), field('To', f.destination),
      field('Third party, after direct customers', f.third_party), field('Notes', notes), bar);

    const shut = () => { editingId = null; draw(); };
    cancel.addEventListener('click', shut);
    form.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      // The phone is tidied, or marked if it cannot be read, by phone.js.
      if (window.SchedulerPhone.refuse(form)) return;
      if (f.last_day.value < f.first_day.value) { f.last_day.setCustomValidity('The last day is before the first.'); f.last_day.reportValidity(); return; }
      const text = i => i.value.trim() || null;
      const fields = {
        customer: text(f.customer), contact_name: f.contact_name.value.trim(), contact_email: text(f.contact_email),
        contact_phone: text(f.contact_phone), first_day: f.first_day.value, last_day: f.last_day.value,
        bus_count: Number(f.bus_count.value), passengers: f.passengers.value ? Number(f.passengers.value) : null,
        pickup: text(f.pickup), destination: text(f.destination), third_party: f.third_party.checked,
        notes: notes.value.split('\n').map(x => x.trim()).filter(Boolean).join('\n') || null,
      };
      save.disabled = true;
      const { error } = await client.from('waiting_requests').update(fields).eq('id', row.id);
      if (error) { failure = `That was not saved. ${error.message}`; save.disabled = false; draw(); return; }
      editingId = null;
      failure = '';
      await load();
    });
    f.last_day.addEventListener('input', () => f.last_day.setCustomValidity(''));
    li.appendChild(form);
    return li;
  }

  const body = el('div', 'rux--stack-vertical rux--stack-scale-5 scheduler-to-do__body');
  const error = el('p', 'scheduler-to-do__error');
  error.setAttribute('role', 'alert');
  const list = el('div', 'scheduler-to-do__list');
  body.append(error, list);
  panel.appendChild(body);

  // Close's menu, one for the whole list, in the body as Tasks' is.
  const menu = el('ul', 'rux--menu rux--menu--sm rux--layer-two');
  menu.id = MENU_ID;
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'Close as');
  menu.tabIndex = -1;
  for (const [reason, words] of Object.entries(Waiting.REASONS)) {
    const li = el('li', reason === 'deleted' ? 'rux--menu-item rux--menu-item--danger' : 'rux--menu-item');
    li.setAttribute('role', 'menuitem');
    li.tabIndex = -1;
    li.appendChild(el('div', 'rux--menu-item__label', reason === 'deleted' ? 'Delete' : words));
    li.addEventListener('click', () => { const row = rows.find(r => r.id === openId); if (row) closeRow(row, reason); });
    menu.appendChild(li);
  }
  document.body.appendChild(menu);

  function draw() {
    error.textContent = failure;
    error.hidden = !failure;
    // A redraw somebody else's change caused would empty a form being typed in, so it waits for the form to shut.
    if (editingId && document.activeElement?.closest?.('.scheduler-to-do__form') && list.contains(document.activeElement)) {
      document.dispatchEvent(new CustomEvent('scheduler:waiting-summary'));
      return;
    }
    if (!rows.length) list.replaceChildren(el('p', 'scheduler-to-do__none', known ? 'Nobody is waiting.' : 'Loading…'));
    else {
      const ul = el('ul', 'scheduler-to-do__rows');
      ul.setAttribute('role', 'list');
      for (const row of rows) ul.appendChild(row.id === editingId ? editForm(row) : rowOf(row));
      list.replaceChildren(ul);
    }
    document.dispatchEvent(new CustomEvent('scheduler:waiting-summary'));
  }

  // -- behaviour ------------------------------------------------------------
  list.addEventListener('rux:accordion-opened', e => {
    openId = e.target.dataset?.id || null;
    for (const item of list.querySelectorAll('.scheduler-to-do__item.rux--accordion__item--active')) {
      if (item !== e.target) window.Rux.accordion?.close(item);
    }
  });
  list.addEventListener('rux:accordion-closed', e => { if (e.target.dataset?.id === openId) openId = null; });

  // Opening reads again, since a tab left open all morning is hours behind; a pane closed for room comes back as it was.
  function open({ resume = false } = {}) {
    shown = true;
    if (!resume) openId = null;
    editingId = null;
    load();
  }
  function close() { shown = false; }

  let channel = null;
  function listen() {
    channel = client.channel('scheduler-waiting');
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'waiting_requests' }, () => load());
    channel.subscribe();
  }
  /* A trip saved, moved or cancelled, or a bus back in service, may free a
     bus on a waited-for day: the board's channel carries those tables, and a
     burst of changes from one save reads once, after it settles. */
  const COUNTED = ['trips', 'trip_legs', 'trip_routes', 'trip_stops', 'trip_assignments', 'buses', 'bus_out_of_service', 'settings'];
  let soon = null;
  window.SchedulerBoardLive?.listen(change => {
    if (!known || !(change.full || COUNTED.includes(change.table))) return;
    clearTimeout(soon);
    soon = setTimeout(load, 1500);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !known) return;
    if (channel && channel.state !== 'joined' && channel.state !== 'joining') { client.removeChannel(channel); listen(); }
    load();
  });

  (async () => {
    const me = await account.person().catch(() => null);
    if (!me?.staff) return;
    await readStaff().catch(() => {});
    await load();
    listen();
  })();

  /* How many have a bus free, for the button's dot; which rows wait on a
     range of days, for the cancel dialog's toast; and how to show the pane
     and shut it. */
  window.SchedulerWaitingList = {
    open, close,
    summary: () => ({ known, due: rows.filter(r => r.bus_free).length, shown }),
    on: (from, to) => Waiting.on(rows, from, to),
    reload: load,
  };
})();
