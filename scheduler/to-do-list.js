/* ==========================================================================
   to-do-list.js — THE TO DO LIST, AND THE PANES OF THE BOARD'S THREE LISTS
   --------------------------------------------------------------------------
   The board has three lists, each opening its own pane, a window over the board,
   from its row of the toolbar's ⋮ and from its shortcut on the bar where
   that is ticked. This shows and hides the
   panes, says on each row and button how many are due, with a dot on the ⋮
   for a list with no button on the bar, and fills the to do list. Trip prep is departures-panel.js's and Waiting is waiting-list.js's.
   A pane stays until its shortcut, its close or Escape in it shuts it, and all
   three can be open. On a narrow board, where one panel is
   open at a time, the board also closes it for room, and brings it back as
   it was once a panel opened from it shuts.

   The to do list is what people ask of the office, the `to_dos` rows, each
   a task. A Claude session adds a row through the connector, made by Rux,
   and a person adds one here with the toolbar's Add, where every row is
   done, edited and deleted.

   A toolbar heads the list and stays at its top, glass once the rows pass
   under it, as Trip prep's does: whose rows are listed, Everyone's, Mine or
   Not taken, in a menu at its start, and Add at its end, which opens an
   empty form at the top of the list, owned by me while Mine is listed.

   A row is an item of Design's accordion, one to a row of the list, that
   opens, as a leg is on Trip prep. Every row has a number the database
   gives it when it is added and it keeps, so a person can say "task 112".
   Closed, a row is two lines, each ended in an ellipsis where it runs long,
   so every closed row stands the same height: its kind in Design's tag, in
   the kind's colour, its due day, in the error colour once the day is past,
   and the face of its owner, the one working on it; then its words. A
   press opens it to its words in full, then who it is about, its trip as a
   link, its detail as a list, a fact to an item, its number, and one row of
   buttons: Done, I'm on it, which makes the row mine, or Let it go on a row
   already mine, Email, Start trip on a website request with no trip yet,
   and a menu of Edit and Delete. Who added a row is said in its form, under
   the fields, and not on the row. One row is open at a time.

   The rows stand in one list in due order, overdue first, then today, this
   week, later and no date, under no headings, since each row says its day.
   Only open rows are listed: Done closes a row and Delete closes it with
   the reason Deleted, removing nothing, and either says so in a toast whose
   Undo opens it again. Everyone on the staff sees every row. The count on
   the to do list is its overdue and today rows; the counts on Trip prep
   and Waiting are the ones departures-panel.js and waiting-list.js give.

   A change to a row arrives on the `scheduler-to-do` channel and redraws.

   On a phone's To do page, `to-do.html`, the list stands on the page: no
   toolbar button opens it, and the other two lists are the page's own to
   show. Each reading says `scheduler:to-do-changed`, which the count of what
   is due follows.

   Needs to-do-rows.js for a row's trip, to-do-due.js for which are due,
   departures-panel.js for Trip prep,
   waiting-list.js for Waiting,
   /account.js for the client, and Design's accordion.js and menu.js, which
   open a row and its menu.
   ========================================================================== */
(() => {
  'use strict';

  const account = window.Rux?.account;
  const client = account?.client;
  const Rows = window.SchedulerToDoRows;
  const panel = document.getElementById('scheduler-to-do-panel');
  /* The three lists, each in a pane of its own: the pane, its name to the
     board's room, the shortcut on the bar and the row in the ⋮ that open it,
     and its name and what its count is of. */
  const LISTS = {
    tasks: { pane: panel, room: 'to-do', button: document.getElementById('scheduler-tasks-toggle'), row: document.getElementById('scheduler-menu-tasks'), name: 'To do list', due: 'due' },
    prep: { pane: document.getElementById('scheduler-prep-panel'), room: 'prep', button: document.getElementById('scheduler-prep-toggle'), row: document.getElementById('scheduler-menu-prep'), name: 'Trip prep', due: 'not ready' },
    waiting: { pane: document.getElementById('scheduler-waiting-panel'), room: 'waiting', button: document.getElementById('scheduler-waiting-toggle'), row: document.getElementById('scheduler-menu-waiting'), name: 'Waiting', due: 'free' },
  };
  // The lists another file draws, which this only shows and hides.
  const drawer = name => (name === 'prep' ? window.SchedulerDeparturesPanel : name === 'waiting' ? window.SchedulerWaitingList : null);
  if (!client || !panel) return;

  // A form's fields stand a layer over its tile: Design's third in a pane, and on the To do page, whose tiles are the first, its second.
  const FIELDS = panel.classList.contains('scheduler-to-do--page') ? 'rux--layer-two' : 'rux--layer-three';
  const GROUPS = ['Overdue', 'Today', 'This week', 'Later', 'No date'];
  const NEW = 'new';
  /* Whose rows the toolbar can list: its words on the button and in the
     menu, and the line where it lists none. */
  const WHOSE = {
    all: ['Everyone', 'Nothing to do.'],
    mine: ['Mine', 'Nothing of yours to do.'],
    free: ['Not taken', 'Every task is taken.'],
  };
  const listed = row => whose === 'all' || (whose === 'mine' ? !!me?.id && row.owner_id === me.id : !row.owner_id);
  const MENU_ID = 'scheduler-to-do-menu';
  /* The kinds of work a row can be, each one's words and colour on its tag,
     so the list is scanned by colour. A new quote is gold, as what waits for
     an answer is on a trip. Green is no kind's, since it means
     paid, ready or done on every other page; a PO is blue, as it is on a
     trip's billing; and the two paper kinds, Form and Invoice, take the two
     greys. A row with no kind reads To do, and a kind not listed here reads
     as its own word, both in the outline tag. The connector's `TO_DO_KINDS`
     repeats the names. */
  const KINDS = new Map([
    ['quote', ['New quote', 'frame-tag--gold']],
    ['itinerary', ['Itinerary', 'rux--tag--purple']],
    ['po', ['PO', 'rux--tag--blue']],
    ['change', ['Change', 'rux--tag--magenta']],
    ['respond', ['Respond', 'rux--tag--teal']],
    ['form', ['Form', 'rux--tag--warm-gray']],
    ['invoice', ['Invoice', 'rux--tag--gray']],
  ]);
  const kindOf = row => KINDS.get(row.kind)?.[0]
    ?? (row.kind ? row.kind.charAt(0).toUpperCase() + row.kind.slice(1).replaceAll('-', ' ') : 'To do');
  const toneOf = row => KINDS.get(row.kind)?.[1] ?? 'rux--tag--outline';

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
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parseISO = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const dayFrom = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  // The Sunday that ends this week, as the board's weeks run Monday to Sunday.
  const weekEnd = () => { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); return iso(d); };
  const shortDay = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
  const monthDay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  const monthDayYear = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  /* A due day in the fewest words: "Today", "Yesterday" and "Tomorrow", the
     weekday for the rest of this week, else "Oct 30", with the year where it
     is not this one. */
  const dueWords = day => {
    if (day === iso(new Date())) return 'Today';
    if (day === dayFrom(-1)) return 'Yesterday';
    if (day === dayFrom(1)) return 'Tomorrow';
    const d = parseISO(day);
    if (day > iso(new Date()) && day <= weekEnd()) return weekday.format(d);
    return (d.getFullYear() === new Date().getFullYear() ? monthDay : monthDayYear).format(d);
  };
  // A row's words start with a capital, as a sentence does, whoever wrote them.
  const sentence = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const unwrap = r => { if (r.error) throw new Error(r.error.message); return r.data ?? []; };
  // A row about one leg names it, so the board opens that leg's bar.
  const tripHref = (trip, day, leg) => `./?trip=${encodeURIComponent(trip.id)}&date=${encodeURIComponent(day || trip.start_date || '')}${leg ? `&leg=${leg}` : ''}`;
  /* A link to a trip is offered to the board, which opens the trip where it
     is, beside the list. `opener` is the link pressed, for the focus to come
     back to. It answers whether it was taken. */
  const boardTook = (href, opener) => !document.dispatchEvent(new CustomEvent('scheduler:open-trip', { detail: { href, opener }, cancelable: true }));
  /* The dot between the parts of a line, tied to the word before it, so a line
     that wraps breaks after the dot and never starts with one. */
  const DOT = '\u00A0· ';
  const tripWords = trip => [trip.destination, trip.customer].filter(Boolean).join(DOT) || trip.trip_ref || 'Trip';

  // -- what is known --------------------------------------------------------
  let me = null;            // my staff row, as /account.js gives it
  let staff = new Map();    // profile id -> profile, Rux among them
  let stored = [];          // `to_dos`: every open row
  let editingId = null;     // the row whose form is open, or NEW for a row being added
  let whose = 'all';        // whose rows the toolbar lists: 'all', 'mine' or 'free', nobody's
  let openId = null;        // the row that is open, one at a time
  const shown = { tasks: false, prep: false, waiting: false };   // which panes are open
  let failure = '';
  // A row's trip, and the trips its Trip choice offers, as to-do-rows.js read them.
  const tripOf = id => Rows?.trips().get(id) ?? null;

  // -- reading --------------------------------------------------------------
  async function readStored() {
    stored = await client.from('to_dos').select('*').is('closed_at', null).order('created_at').then(unwrap);
  }

  async function readStaff() {
    const rows = await client.from('profiles').select('id,user_id,display_name,photo_path,avatar_color').then(unwrap);
    staff = new Map(rows.map(p => [p.id, p]));
  }

  /* One read at a time, and the newest asked for wins: a second ask while one
     is under way runs once more when it ends. */
  let reading = null;
  let again = false;
  async function loadStored() {
    if (reading) { again = true; return reading; }
    reading = (async () => {
      try { await readStored(); failure = ''; } catch (e) { failure = `The list did not load. ${e?.message || e}`; }
      draw();
      document.dispatchEvent(new CustomEvent('scheduler:to-do-changed'));
    })();
    await reading;
    reading = null;
    if (again) { again = false; return loadStored(); }
  }

  // -- writing --------------------------------------------------------------
  async function write(run) {
    try {
      const { error } = await run();
      if (error) throw new Error(error.message);
      failure = '';
    } catch (e) {
      failure = `That was not saved. ${e?.message || e}`;
    }
    await loadStored();
  }
  const change = (row, fields) => write(() => client.from('to_dos').update(fields).eq('id', row.id));
  // A row a person adds; the database stamps who added it and gives it its number.
  const add = fields => write(() => client.from('to_dos').insert(fields));
  /* Done and Delete each close the row, which leaves the list, and say so in
     a toast whose Undo opens it again, as Carbon's and Geist's toasts take
     back what a press just did; a row closed so is not listed, so the toast
     is the one way back from a press. */
  async function close(row, fields, said) {
    await write(() => client.from('to_dos').update({ closed_at: new Date().toISOString(), ...fields }).eq('id', row.id));
    if (failure) return;
    const toast = window.SchedulerToast;
    toast?.toast('success', `Task${row.number != null ? ` #${row.number}` : ''} ${said}`, sentence(row.body), {
      label: 'Undo',
      onClick: () => { toast.toast(null); write(() => client.from('to_dos').update({ closed_at: null }).eq('id', row.id)); },
    });
  }
  const tick = row => close(row, {}, 'done');
  /* Delete closes the row with the reason Deleted and removes nothing:
     History keeps what it asked where it had a trip, and an inbox review
     still finds the thread's row, so it does not add the same one again. */
  const remove = row => close(row, { closed_reason: 'Deleted' }, 'deleted');

  /* START TRIP turns a website request into a draft, as Claude's are: the
     request's facts fill the editor, and only the person's Save makes the
     trip, which then takes the request and this row. The board opens a
     draft named in its address. */
  const PO_WORDS = { yes: 'Yes', no: 'No', unsure: 'Not sure yet' };
  function draftOf(r) {
    const round = r.trip_type === 'round';
    const name = `${r.first_name} ${r.last_name}`;
    const fields = {
      destination: r.destination,
      customer: r.organization || name,
      trip_type: round ? 'round_trip' : 'one_way',
      start_date: r.leave_on,
      end_date: round ? r.return_on : r.leave_on,
      passengers: String(r.passengers),
      pickup_address: r.pickup,
      booking_contact_name: name,
      booking_contact_phone: r.phone,
      booking_contact_email: r.email,
    };
    if (r.leave_at) fields.departure_time = r.leave_at.slice(0, 5);
    if (round && r.return_at) fields.return_time = r.return_at.slice(0, 5);
    if (r.wheelchair_lift) fields.req_ada = true;
    // A round trip's destination is a stop on the way; a one-way trip's is where it ends.
    if (round) fields.stops = [{ name: r.destination }];
    else fields.dropoff_address = r.destination;
    const notes = [`Website request ${r.number}${r.lang === 'es' ? ', sent in Spanish' : ''}.`,
      `Purchase order: ${PO_WORDS[r.purchase_order] ?? r.purchase_order}.`, r.details].filter(Boolean).join(' ');
    return { fields, notes, quote_request_id: r.id };
  }
  async function startTrip(row, pressed) {
    pressed.disabled = true;
    try {
      const request = await client.from('quote_requests').select('*').eq('id', row.quote_request_id).single().then(unwrap);
      const draft = await client.from('trip_drafts').insert(draftOf(request)).select('id').single().then(unwrap);
      location.href = `./?draft=${draft.id}`;
    } catch (e) {
      failure = `The trip could not be started. ${e?.message || e}`;
      draw();
    }
  }

  // -- the list, as data ----------------------------------------------------
  const groupOf = (row, today, sunday) => (!row.due_on ? 'No date' : row.due_on < today ? 'Overdue'
    : row.due_on === today ? 'Today' : row.due_on <= sunday ? 'This week' : 'Later');

  /* The open stored rows by group. Within Today the rows with no trip come
     first, then a trip at a time by the day it leaves, so the rows about one
     trip sit together. */
  function grouped() {
    const today = iso(new Date());
    const sunday = weekEnd();
    const out = new Map(GROUPS.map(g => [g, []]));
    for (const row of stored) {
      out.get(groupOf(row, today, sunday)).push(row);
    }
    const tripDay = id => tripOf(id)?.start_date || '9';
    const place = row => (row.trip_id ? `1 ${tripDay(row.trip_id)} ${row.trip_id}` : '0');
    for (const g of GROUPS) {
      out.get(g).sort(g === 'Today' ? (a, b) => place(a).localeCompare(place(b))
        : (a, b) => String(a.due_on || '').localeCompare(String(b.due_on || '')));
    }
    return out;
  }

  // -- drawing --------------------------------------------------------------
  /* A stored row's kind: its words in its kind's colour. It is a div, since
     Carbon draws the outline tag only on one. */
  const kindTag = row => {
    const t = el('div', `rux--tag ${toneOf(row)} rux--tag--sm rux--layout--size-sm scheduler-to-do__tag`);
    t.appendChild(el('span', 'rux--tag__label', kindOf(row)));
    return t;
  };
  /* Whose a stored row is, then who added it and when, with the person a
     session added it for. A row the website made has no maker, and says
     Website where the person would be. */
  const madeBy = row => {
    const owner = staff.get(row.owner_id)?.display_name;
    const maker = row.source === 'website' ? 'Website' : staff.get(row.created_by)?.display_name;
    const sessionOf = staff.get(row.session_of)?.display_name;
    return [owner && owner !== maker ? `For ${owner}` : null,
      maker ? `Added by ${maker}${sessionOf ? ` for ${sessionOf}` : ''}` : null,
      row.created_at ? shortDay.format(new Date(row.created_at)) : null].filter(Boolean).join(DOT);
  };

  /* A row of the list around a one-item accordion, as a leg's is on
     Trip prep: the item's heading fills the row, so the whole closed row is
     the press. */
  const rowOf = item => {
    const items = el('ul', 'rux--accordion rux--accordion--end');
    items.appendChild(item);
    const row = el('li', 'scheduler-to-do__row');
    row.appendChild(items);
    return row;
  };

  /* A stored row, as a row of the list around an item of Design's
     accordion, whose script opens and shuts it. The heading is the closed
     row and the whole of it is the press, with no arrow.
     The panel under it holds what a closed row has no room for: who it is
     about, its trip and its detail, then the buttons. What a
     row has none of, a trip or a thread, is left out rather than shown
     disabled. */
  function storedRow(row) {
    const open = row.id === openId;
    const li = el('li', `rux--accordion__item scheduler-to-do__item${open ? ' rux--accordion__item--active' : ''}`);
    li.dataset.id = row.id;
    const trip = row.trip_id ? tripOf(row.trip_id) : null;
    const lines = String(row.detail || '').split('\n').map(s => s.trim()).filter(Boolean);

    const heading = el('button', 'rux--accordion__heading');
    heading.type = 'button';
    heading.setAttribute('aria-expanded', String(open));
    const title = el('div', 'rux--accordion__title');
    // The first line is its kind, its due day, with Due said for a reader,
    // and its number, with Task said, so a person can name it aloud without
    // opening it; the second its words.
    const context = el('div', 'scheduler-to-do__context');
    context.appendChild(kindTag(row));
    const dueWord = row.due_on ? dueWords(row.due_on) : '';
    if (dueWord) {
      const due = el('span', `scheduler-to-do__when${row.due_on < iso(new Date()) ? ' scheduler-to-do__when--late' : ''}`);
      due.append(el('span', 'rux--visually-hidden', 'Due '), dueWord);
      context.appendChild(due);
    }
    if (row.number != null) {
      const number = el('span', 'scheduler-to-do__number');
      number.append(el('span', 'rux--visually-hidden', 'Task '), `#${row.number}`);
      context.appendChild(number);
    }
    // The one working on it, by face at the line's end, so a row nobody has taken shows none.
    const owner = staff.get(row.owner_id);
    if (owner) {
      const face = el('span', 'rux--user-avatar rux--user-avatar--sm scheduler-to-do__face');
      account.drawAvatar?.(face, { id: owner.id, name: owner.display_name, photoPath: owner.photo_path, colour: owner.avatar_color }, 'sm');
      face.title = `${owner.display_name || 'Someone'} is on it`;
      face.setAttribute('role', 'img');
      face.setAttribute('aria-label', face.title);
      context.appendChild(face);
    }
    const what = el('div', 'scheduler-to-do__what', sentence(row.body));
    title.append(context, what);
    // The whole tile is the press that opens it, as a leg's is on Trip prep, with no arrow.
    heading.append(title);

    const wrapper = el('div', 'rux--accordion__wrapper');
    const more = el('div', 'rux--accordion__content scheduler-to-do__more');
    more.id = `scheduler-to-do-more-${row.id}`;
    heading.setAttribute('aria-controls', more.id);
    // Who it is about comes first, the label over what the panel holds.
    if (row.who) more.appendChild(el('div', 'scheduler-to-do__who', row.who));
    /* Then its trip, a link the pane offers to the board to open in place,
       so it stands in the same place however long the detail under it. */
    if (trip) {
      const link = el('a', 'scheduler-to-do__trip');
      link.href = tripHref(trip);
      const words = el('span', 'scheduler-to-do__trip-words', trip.destination || trip.trip_ref || 'Trip');
      if (trip.customer) words.appendChild(el('span', 'scheduler-to-do__trip-customer', `${DOT}${trip.customer}`));
      link.append(svgUse('#i-bus'), words, svgUse('#i-arrow--right'));
      more.appendChild(link);
    }
    // Then its detail, a fact to an item of Design's list.
    if (lines.length) {
      const notes = el('ul', 'rux--list--unordered');
      for (const line of lines) notes.appendChild(el('li', 'rux--list__item', line));
      more.appendChild(notes);
    }

    // Done is the row's one primary action, as Geist's solid button is.
    const act = button('rux--btn--primary', 'Done');
    act.addEventListener('click', () => { act.disabled = true; openId = null; tick(row); });
    const bar = el('div', 'scheduler-to-do__buttons');
    bar.appendChild(act);
    /* I'm on it makes the row mine, taking it from whoever had it, and on a
       row already mine Let it go gives it back to anyone. */
    if (me?.id) {
      const mine = row.owner_id === me.id;
      const take = button('rux--btn--ghost', mine ? 'Let it go' : 'I’m on it');
      take.addEventListener('click', () => { take.disabled = true; change(row, { owner_id: mine ? null : me.id }); });
      bar.appendChild(take);
    }
    if (row.thread_url) {
      const email = button('rux--btn--ghost', 'Email');
      email.addEventListener('click', () => window.open(row.thread_url, '_blank', 'noopener'));
      bar.appendChild(email);
    }
    // A website request with no trip yet starts one where its trip would show.
    if (!row.trip_id && row.quote_request_id) {
      const start = button('rux--btn--ghost', 'Start trip');
      start.addEventListener('click', () => startTrip(row, start));
      bar.appendChild(start);
    }
    // Edit and Delete are the menu's.
    const menuButton = el('button', 'rux--btn rux--btn--ghost rux--btn--icon-only rux--btn--sm rux--layout--size-sm rux--menu-button__trigger scheduler-to-do__end');
    menuButton.type = 'button';
    menuButton.setAttribute('aria-label', 'More');
    menuButton.setAttribute('aria-haspopup', 'menu');
    menuButton.setAttribute('data-rux-open', MENU_ID);
    menuButton.appendChild(svgUse('#i-overflow-menu--vertical'));
    bar.appendChild(menuButton);
    more.appendChild(bar);
    wrapper.appendChild(more);
    li.append(heading, wrapper);
    return rowOf(li);
  }

  // The list of rows, each ruled off.
  const rowList = () => {
    const ul = el('ul', 'scheduler-to-do__rows');
    ul.setAttribute('role', 'list');
    return ul;
  };

  let fieldSeq = 0;
  // One labelled field of the edit form, as Design's text input, text area and select are built.
  function field(labelText, control, select) {
    const id = `scheduler-to-do-f-${++fieldSeq}`;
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
    if (select) {
      const wrap = el('div', 'rux--select rux--layout--size-sm');
      const inner = el('div', 'rux--select-input__wrapper');
      const arrow = svgUse('#i-chevron--down');
      arrow.classList.add('rux--select__arrow');
      inner.append(control, arrow);
      wrap.append(label, inner);
      const item = el('div', 'rux--form-item');
      item.appendChild(wrap);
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
  const option = (value, text, picked) => {
    const o = el('option', 'rux--select-option', text);
    o.value = value;
    o.selected = !!picked;
    return o;
  };
  // A small button of one of Design's kinds, named in full so the check can read it.
  const button = (kind, text) => {
    const b = el('button', `rux--btn ${kind} rux--btn--sm rux--layout--size-sm`, text);
    b.type = 'button';
    return b;
  };

  /* A row's form, in the row, or a row being added's, at the top of the
     list, with no Delete and no line of who added it. The list is the pane's
     own surface, and the fields are Design's third layer, as every panel's
     fields are. */
  function editForm(row) {
    const adding = !row.id;
    const li = el('li', 'scheduler-to-do__row scheduler-to-do__row--editing');
    const form = el('form', `scheduler-to-do__form ${FIELDS} rux--stack-vertical rux--stack-scale-4`);
    const kind = el('select', 'rux--select-input');
    kind.append(option('', 'To do', !row.kind),
      ...[...KINDS].map(([name, [text]]) => option(name, text, name === row.kind)),
      ...(row.kind && !KINDS.has(row.kind) ? [option(row.kind, kindOf(row), true)] : []));
    const who = el('input', 'rux--text-input rux--layout--size-sm');
    who.type = 'text';
    who.value = row.who || '';
    who.maxLength = 120;
    const words = el('input', 'rux--text-input rux--layout--size-sm');
    words.type = 'text';
    words.value = row.body || '';
    words.required = true;
    const detail = el('textarea', 'rux--text-area');
    detail.rows = 3;
    detail.value = row.detail || '';
    detail.maxLength = 1000;
    const due = el('input', 'rux--text-input rux--layout--size-sm');
    due.type = 'date';
    due.value = row.due_on || '';
    const owner = el('select', 'rux--select-input');
    owner.append(option('', 'Anyone', !row.owner_id),
      ...[...staff.values()].filter(p => p.user_id).sort((a, b) => String(a.display_name).localeCompare(String(b.display_name)))
        .map(p => option(p.id, p.id === me?.id ? `${p.display_name} (me)` : p.display_name, p.id === row.owner_id)));
    // The email thread it is about, a link its row's Email opens: a Missive conversation's, or any mail's.
    const thread = el('input', 'rux--text-input rux--layout--size-sm');
    thread.type = 'url';
    thread.value = row.thread_url || '';
    thread.maxLength = 500;
    thread.placeholder = 'https://mail.missiveapp.com/…';
    const trip = el('select', 'rux--select-input');
    const today = iso(new Date());
    const choices = [...(Rows?.trips().values() ?? [])].filter(t => t.id === row.trip_id
      || ((window.SchedulerTripShape.daysOf(t)?.last ?? '') >= today && !window.SchedulerBilling.placeholder(t)));
    trip.append(option('', 'No trip', !row.trip_id),
      ...choices.map(t => option(t.id, `${t.start_date ? shortDay.format(parseISO(t.start_date)) : 'No date'} · ${tripWords(t)}`, t.id === row.trip_id)));

    const bar = el('div', 'scheduler-to-do__buttons');
    const del = button('rux--btn--danger--ghost', 'Delete');
    const cancel = button('rux--btn--ghost', 'Cancel');
    cancel.classList.add('scheduler-to-do__end');
    const save = button('rux--btn--primary', 'Save');
    save.type = 'submit';
    if (!adding) bar.append(del);
    bar.append(cancel, save);
    // Who added the row, and when: the closed row does not say.
    const added = adding ? '' : madeBy(row);
    form.append(field('Kind', kind, true), field('Who', who), field('To do', words), field('Detail', detail),
      field('Due', due), field('Owner', owner, true), field('Trip', trip, true), field('Email thread', thread),
      added ? el('p', 'scheduler-to-do__meta', added) : '', bar);

    const shutForm = () => { editingId = null; draw(); };
    cancel.addEventListener('click', shutForm);
    del.addEventListener('click', () => { editingId = null; openId = null; remove(row); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const body = words.value.trim();
      if (!body) { words.focus(); return; }
      editingId = null;
      // An empty part is stored as none, which the table asks for; the detail keeps its lines and drops its blank ones.
      const fields = {
        kind: kind.value || null, who: who.value.trim() || null, body,
        detail: detail.value.split('\n').map(s => s.trim()).filter(Boolean).join('\n') || null,
        due_on: due.value || null, owner_id: owner.value || null, trip_id: trip.value || null,
        thread_url: thread.value.trim() || null,
      };
      if (adding) add(fields); else change(row, fields);
    });
    form.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); shutForm(); } });
    li.appendChild(form);
    return li;
  }

  /* The frame, built once: the toolbar, a line for what went wrong, and the
     list under them, on the pane's own surface, so a row's hover and the
     open row's fill are the pane's. Each part brings its own inset, so the
     first row stands 16px under the toolbar, as Waiting's does under its head. */
  const body = el('div', 'scheduler-to-do__body');
  const error = el('p', 'scheduler-to-do__error');
  error.setAttribute('role', 'alert');
  const list = el('div', 'scheduler-to-do__list');

  /* THE TOOLBAR, the list's first row, Trip prep's band, which stays at its
     top as the rows pass under it and turns to the band's glass once they
     do, Design's `frame-sticky`: whose rows are listed, a worded ghost
     button and Design's small menu of radio items, as Trip prep's day is,
     and Add, a worded ghost button, at its end. */
  const tools = el('div', 'scheduler-pane-tools frame-sticky frame-translucent');
  const whoseButton = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm scheduler-pane-tools__fixed');
  whoseButton.type = 'button';
  whoseButton.setAttribute('aria-haspopup', 'true');
  whoseButton.setAttribute('aria-expanded', 'false');
  const whoseShown = el('span');
  const whoseIcon = svgUse('#i-chevron--down');
  whoseIcon.classList.add('rux--btn__icon');
  whoseButton.append(el('span', 'rux--visually-hidden', 'Whose tasks: '), whoseShown, whoseIcon);
  const whoseMenu = document.getElementById('scheduler-to-do-whose-menu');
  const addButton = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm scheduler-pane-tools__fixed');
  addButton.type = 'button';
  const addIcon = svgUse('#i-add');
  addIcon.classList.add('rux--btn__icon');
  addButton.append(el('span', null, 'Add'), addIcon);
  addButton.setAttribute('aria-label', 'Add a task');
  tools.append(whoseButton, addButton);
  body.append(tools, error, list);
  panel.appendChild(body);

  // The toolbar drawn to whose rows are listed, its menu ticked by them.
  function drawTools() {
    whoseShown.textContent = WHOSE[whose][0];
    whoseMenu?.replaceChildren(...Object.entries(WHOSE).map(([value, [words]]) => {
      const li = el('li', 'rux--menu-item');
      li.setAttribute('role', 'menuitemradio');
      li.setAttribute('aria-checked', String(value === whose));
      li.tabIndex = -1;
      li.dataset.whose = value;
      const slot = el('div', 'rux--menu-item__selection-icon');
      if (value === whose) slot.appendChild(svgUse('#i-checkmark'));
      li.append(slot, el('div', 'rux--menu-item__label', words));
      return li;
    }));
  }
  drawTools();
  // A second press shuts the menu, as Trip prep's day's does.
  whoseButton.addEventListener('click', () => {
    if (!whoseMenu) return;
    if (window.Rux?.menu?.isOpen?.(whoseMenu)) { window.Rux.menu.close(whoseMenu); return; }
    drawTools();
    const r = whoseButton.getBoundingClientRect();
    // The board places its own menus; on the To do page Design's anchors it to the button.
    if (window.SchedulerMenus) window.SchedulerMenus.popAt(whoseMenu, { clientX: r.left, clientY: r.bottom }, whoseButton, { matchWidth: true });
    else { whoseMenu.hidden = false; window.Rux?.menu?.open?.(whoseMenu, whoseButton); }
    whoseButton.setAttribute('aria-expanded', 'true');
  });
  whoseMenu?.addEventListener('rux:menu-closed', () => {
    whoseMenu.hidden = true;
    whoseButton.setAttribute('aria-expanded', 'false');
  });
  whoseMenu?.addEventListener('click', e => {
    const pick = e.target.closest('[data-whose]')?.dataset.whose;
    if (!pick) return;
    window.Rux?.menu?.close?.(whoseMenu);
    whose = pick;
    drawTools();
    draw();
  });
  // Add opens the empty form at the top of the list, scrolled to it.
  addButton.addEventListener('click', () => {
    editingId = NEW;
    openId = null;
    draw();
    body.scrollTop = 0;
    list.querySelector('.scheduler-to-do__form input[required]')?.focus();
  });

  /* The open row's menu, one for the whole list: Design's menu, which its
     script opens from the row's More button and shuts on a pick. It sits in
     the body, since the pane moves and would carry a fixed menu with it, and
     opens over the pane, a Layer 01 surface, so it takes Carbon's 02 set, a
     layer above it, as the board's menus do. */
  const menu = el('ul', 'rux--menu rux--menu--sm rux--layer-two');
  menu.id = MENU_ID;
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'More');
  menu.tabIndex = -1;
  const menuItem = (text, danger, run) => {
    const li = el('li', danger ? 'rux--menu-item rux--menu-item--danger' : 'rux--menu-item');
    li.setAttribute('role', 'menuitem');
    li.tabIndex = -1;
    li.appendChild(el('div', 'rux--menu-item__label', text));
    li.addEventListener('click', () => { const row = stored.find(r => r.id === openId); if (row) run(row); });
    return li;
  };
  menu.append(
    menuItem('Edit', false, row => { editingId = row.id; draw(); panel.querySelector('.scheduler-to-do__form input[required]')?.focus(); }),
    menuItem('Delete', true, row => { openId = null; remove(row); }));
  document.body.appendChild(menu);

  /* Whether any are due, on each list's shortcut: Design's plain badge dot,
     and how many the button's name and tooltip say, as its row does at its
     end. The to do list counts the rows to-do-due.js says are due, and
     Waiting the customers whose vehicles are now free. */
  const counts = { tasks: 0, prep: 0, waiting: 0 };
  function mark(button, on, said) {
    button.querySelector('.rux--badge-indicator')?.remove();
    if (on) button.appendChild(el('div', 'rux--badge-indicator'));
    button.setAttribute('aria-label', said);
    button.title = said;
  }
  const saidOf = list => { const { name, due } = LISTS[list]; return counts[list] ? `${name}, ${counts[list]} ${due}` : name; };
  function drawCount(list, n) {
    const { button, row, due } = LISTS[list];
    counts[list] = n;
    if (button) mark(button, n, saidOf(list));
    if (row) {
      row.querySelector('.rux--menu-item__shortcut')?.remove();
      if (n) row.appendChild(el('div', 'rux--menu-item__shortcut', `${n} ${due}`));
    }
    drawMoreDot();
  }
  /* The ⋮ carries the dot of a list whose shortcut is off the bar, so work
     that is due shows whatever the bar holds. A phone's ⋮ has no row for a
     list, and its More has the dot. */
  function drawMoreDot() {
    const more = document.getElementById('scheduler-view-trigger');
    if (!more) return;
    const off = window.SchedulerPanels?.phone.matches ? []
      : Object.keys(LISTS).filter(list => counts[list] && LISTS[list].button?.hidden);
    mark(more, off.length, off.length ? `More: ${off.map(saidOf).join('; ')}` : 'More');
  }
  const drawPrepCount = () => drawCount('prep', window.SchedulerDeparturesPanel?.summary().due ?? 0);
  const drawWaitingCount = () => drawCount('waiting', window.SchedulerWaitingList?.free() ?? 0);

  /* The list: one list of the rows the toolbar lists, a row being added
     first, then the groups in their order with no heading between, since
     each row says its day. */
  function listParts() {
    const rows = grouped();
    const open = GROUPS.flatMap(g => rows.get(g)).filter(listed);
    const ul = rowList();
    if (editingId === NEW) ul.appendChild(editForm({ owner_id: whose === 'mine' ? me?.id ?? null : null }));
    for (const row of open) ul.appendChild(row.id === editingId ? editForm(row) : storedRow(row));
    return ul.childElementCount ? [ul] : [el('p', 'scheduler-to-do__none', WHOSE[whose][1])];
  }

  function draw() {
    drawCount('tasks', stored.filter(window.SchedulerToDoDue.task).length);
    error.textContent = failure;
    error.hidden = !failure;
    // A redraw somebody else's change caused would empty a form being typed in, so it waits for the form to shut.
    if (editingId && document.activeElement?.closest?.('.scheduler-to-do__form')) return;
    list.replaceChildren(...listParts());
  }

  // -- behaviour ------------------------------------------------------------
  /* One row open at a time: Design's accordion leaves every opened item
     open, so opening one shuts the rest, and the open row is remembered, as
     a redraw builds the list again. */
  list.addEventListener('rux:accordion-opened', e => {
    openId = e.target.dataset?.id || null;
    for (const item of list.querySelectorAll('.scheduler-to-do__item.rux--accordion__item--active')) {
      if (item !== e.target) window.Rux.accordion?.close(item);
    }
  });
  list.addEventListener('rux:accordion-closed', e => {
    if (e.target.dataset?.id === openId) openId = null;
  });
  // A link to a trip, a task's, a Trip prep row's or line's, by a plain press.
  for (const { pane } of Object.values(LISTS)) pane?.addEventListener('click', e => {
    const a = e.target.closest?.('a[href*="?trip="]');
    if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (boardTook(a.href, a)) e.preventDefault();
  });

  document.addEventListener('scheduler:departures-summary', drawPrepCount);
  document.addEventListener('scheduler:to-do-changed', drawWaitingCount);
  document.addEventListener('scheduler:shortcuts', drawMoreDot);
  // A task's trip is read by to-do-rows.js, so its words come with that reading.
  document.addEventListener('scheduler:to-do-rows', () => draw());

  /* Each list is its own pane, open or shut, and a list's button reads as
     pressed, as every toggle in the toolbar does, while its pane is open. Opening asks the board
     for room first, which on a narrow board closes the panel open there;
     opening reads the list again, since a tab left open all morning is
     hours behind, and shutting the to do list shuts its form. A pane the board closed
     for room comes back `returning`, its room already found, as it was left:
     the to do list on the row that was open and Trip prep on its leg, each scrolled
     where it stood. Opened from its button, a pane starts with every row
     shut. The board, told by `scheduler:to-do-pane`, lays the panes out.
     Nothing keeps whether one was open, so the board always opens on the
     week alone. */
  let tasksTop = 0;
  async function setPane(name, on, { returning = false } = {}) {
    const list = LISTS[name];
    if (!list?.pane || shown[name] === on) return;
    if (on && !returning && !(await (window.SchedulerPanels?.room?.(list.room) ?? true))) return;
    if (shown[name] === on) return;
    if (!on && name === 'tasks') tasksTop = body.scrollTop;
    shown[name] = on;
    list.pane.hidden = !on;
    window.SchedulerPanels?.press(list.button, on);
    if (name === 'tasks') {
      editingId = null;
      if (on && !returning) openId = null;
      if (on) { loadStored(); Rows?.load(); }
      draw();
      if (on && returning) body.scrollTop = tasksTop;
    } else {
      const list = drawer(name);
      if (on) list?.open({ resume: returning }); else list?.close();
    }
    document.dispatchEvent(new CustomEvent('scheduler:to-do-pane'));
  }
  // Shuts a pane and hands the focus back to its shortcut, or to the ⋮ that holds its row where the bar shows none.
  function shut(name) {
    if (!shown[name]) return;
    setPane(name, false);
    const { button } = LISTS[name];
    (button && !button.hidden ? button : document.getElementById('scheduler-view-trigger'))?.focus();
  }
  for (const [name, { button, row }] of Object.entries(LISTS)) {
    // Trip prep and Waiting are lists only where their files loaded to draw them.
    if (name !== 'tasks' && !drawer(name)) continue;
    // A button shows and hides its pane; the ⋮'s row only opens it, the pane's own × shutting it.
    button?.addEventListener('click', () => setPane(name, !shown[name]));
    row?.addEventListener('click', () => setPane(name, true));
  }
  document.getElementById('scheduler-to-do-close')?.addEventListener('click', () => shut('tasks'));
  document.getElementById('scheduler-prep-close')?.addEventListener('click', () => shut('prep'));
  document.getElementById('scheduler-waiting-close')?.addEventListener('click', () => shut('waiting'));

  let channel = null;
  function listen() {
    channel = client.channel('scheduler-to-do');
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'to_dos' }, () => loadStored());
    channel.subscribe();
  }
  // Coming back to the tab reads again and reopens a channel the sleep took.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !me) return;
    if (channel && channel.state !== 'joined' && channel.state !== 'joining') { client.removeChannel(channel); listen(); }
    loadStored();
  });

  (async () => {
    me = await account.person().catch(() => null);
    // The lists are the staff's; any other account's pane stays empty.
    if (!me?.staff) return;
    await readStaff().catch(() => {});
    await loadStored();
    drawPrepCount();
    drawWaitingCount();
    listen();
  })();

  /* The way the board shuts a pane, `tasks`, `prep` or `waiting`: with the
     focus handed back, or without, where it closes one for room; how it
     brings one it closed for room back; and how a toast's Show opens one. */
  window.SchedulerToDoList = {
    shut, close: name => setPane(name, false), reopen: name => setPane(name, true, { returning: true }), open: name => setPane(name, true),
  };
})();
