/* ==========================================================================
   trips.js — THE TRIPS PAGE
   --------------------------------------------------------------------------
   trips.html lists every trip, cancelled ones included. The trips are read
   once and searched, sorted, filtered and paged here, in the browser. A row
   opens its trip on the schedule, where a trip is edited; a cancelled one
   opens there in the editor, to be read, with its reason and Bring back.
   Needs follow-up lists the trips waiting on the customer that have gone
   quiet longer than the office's wait, longest first, by follow-up.js's
   rules; the Follow-ups button sets the wait.
   ========================================================================== */
(() => {
  'use strict';

  const { $, el, statusTag } = window.SchedulerPair;
  const FollowUp = window.SchedulerFollowUp;
  const pair = window.SchedulerPair.page({ list: 'trips', one: 'trip' });

  const PAGE_SIZE = 50;
  const COLUMNS = [
    'id', 'trip_ref', 'customer', 'destination', 'trip_type', 'booking_contact_name',
    'start_date', 'quoted_price', 'po_ref', 'invoice_number',
    // The legs, which say the trip's days and the buses each takes, as trip-shape.js reads them.
    'trip_legs(id,leg,kind,start_date,end_date,bus_count,created_at,trip_routes(id,position,name))',
    'confirmed', 'invoiced', 'balance_paid', 'cancelled_at', 'cancellation_reason',
    'trip_assignments(leg,route_id,bus_id,active_roles,self_drive,buses:bus_id(number),trip_drivers(driver_id,role,relief_number,pay))',
    // What close-out.js reads: when the trip is back, and what its record lacks.
    'departure_time', 'return_time', 'actual_miles', 'invoice_status',
    'trip_stops(leg,route_id,type,position,depart_prev,depart_prev_date,arrive,arrive_date,spot,spot_date)',
    // What the follow-up rules read: the money, the itinerary and the updates.
    'created_at', 'trip_bar_color', 'quote_sent_price', 'quote_sent_on', 'itinerary_not_needed', 'pay_terms', 'contract_status', 'po_received', 'po_amount',
    'deposit_amount', 'date_paid', 'trip_payments(amount,date)', 'trip_pos(amount)', 'trip_documents(label)',
    'trip_updates(created_at,kind)',
  ].join(',');

  // ── dates, all local ────────────────────────────────────────────────────
  const parseISO = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = iso(new Date());
  const full = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const usd = n => Number(n).toLocaleString(undefined, { style: 'currency', currency: 'USD' });

  // The latest day any leg ends, or null for a trip with no dates.
  const lastDay = t => window.SchedulerTripShape.daysOf(t)?.last ?? null;
  /* "Sep 24 – 26, 2026", from the trip's first day to the last any leg
     ends, the month and year said once where they are shared. */
  const dates = t => {
    const days = window.SchedulerTripShape.daysOf(t);
    if (!days) return 'No date';
    if (days.last === days.first) return full.format(parseISO(days.first));
    return full.formatRange(parseISO(days.first), parseISO(days.last));
  };

  /* One status per trip, the furthest it has gone: cancelled, then paid,
     invoiced, confirmed, and otherwise a quote. */
  const STATUS = [
    { key: 'cancelled', label: 'Cancelled', colour: 'rux--tag--red', is: t => !!t.cancelled_at },
    { key: 'paid', label: 'Paid', colour: 'rux--tag--green', is: t => !!t.balance_paid },
    { key: 'invoiced', label: 'Invoiced', colour: 'rux--tag--teal', is: t => !!t.invoiced },
    { key: 'confirmed', label: 'Confirmed', colour: 'rux--tag--blue', is: t => !!t.confirmed },
    { key: 'quote', label: 'Quote', colour: 'rux--tag--gray', is: () => true },
  ];
  const statusOf = t => STATUS.find(s => s.is(t));

  // The vehicles by number where they are assigned, otherwise how many, in the office's word.
  function buses(t) {
    const numbers = [...new Set((t.trip_assignments || [])
      .map(a => a.buses?.number).filter(n => n != null).map(String))];
    if (numbers.length) return numbers.join(', ');
    const n = Math.max(0, ...window.SchedulerTripShape.legsOf(t).map(l => l.busCount || 0)) || 1;
    return `${n} ${window.SchedulerVehicles.word(n)}`;
  }

  const matches = (t, q) => !q || [t.trip_ref, t.customer, t.destination, t.booking_contact_name,
    t.po_ref, t.invoice_number].filter(Boolean).join(' ').toLowerCase().includes(q.toLowerCase());

  /* The other kinds of gap to-do.js finds, as to-do-rows.js read them:
     a trip is shown when it has a row of that kind. */
  const asked = (kind, t) => (window.SchedulerToDoRows?.rows() ?? []).some(r => r.kind === kind && r.trip.id === t.id);
  const WHICH = {
    upcoming: t => !t.cancelled_at && (lastDay(t) || '9999') >= today,
    followup: t => FollowUp.asks(t),
    short: t => asked('short', t),
    times: t => asked('times', t),
    clash: t => asked('clash', t),
    declined: t => asked('declined', t),
    tell: t => asked('tell', t),
    missing: t => asked('missing', t),
    leaving: t => asked('leaving', t),
    past: t => !t.cancelled_at && (lastDay(t) || '9999') < today,
    close: t => window.SchedulerCloseOut.asks(t).length > 0,
    cancelled: t => !!t.cancelled_at,
    all: () => true,
  };

  const byDate = (a, b) => String(a.start_date || '').localeCompare(String(b.start_date || ''));
  const SORTS = {
    dates: byDate,
    trip: (a, b) => String(a.customer || '').localeCompare(String(b.customer || '')),
    price: (a, b) => (Number(a.quoted_price) || 0) - (Number(b.quoted_price) || 0),
    status: (a, b) => STATUS.indexOf(statusOf(a)) - STATUS.indexOf(statusOf(b)),
  };
  // With no column sorted, upcoming trips run soonest first, the follow-ups
  // longest quiet first, and every other view newest first, so the trip most
  // likely wanted is at the top.
  const quietFirst = (a, b) => Date.parse(FollowUp.quietSince(a) || 0) - Date.parse(FollowUp.quietSince(b) || 0);
  const standing = () => (filter === 'upcoming' ? byDate : filter === 'followup' ? quietFirst : (a, b) => byDate(b, a));

  let trips = [];
  let filter = $('scheduler-trips-filter')?.value || 'upcoming';
  // An address can open this page on one choice, as `?show=`.
  const shown = new URLSearchParams(location.search).get('show');
  if (shown && WHICH[shown] && $('scheduler-trips-filter')) {
    filter = shown;
    $('scheduler-trips-filter').value = shown;
  }
  let pageAt = 0;

  // Where a row goes: the trip on its week of the schedule.
  const hrefOf = t => `./?trip=${encodeURIComponent(t.id)}&date=${t.start_date || today}`;

  function drawList() {
    const { query, sortKey, sortDir } = view;
    for (const option of $('scheduler-trips-filter')?.options ?? []) {
      option.textContent = `${option.dataset.label} (${trips.filter(WHICH[option.value]).length})`;
    }
    const pool = trips.filter(WHICH[filter]);
    const shown = pool.filter(t => matches(t, query)).sort((a, b) => {
      if (sortDir === 'none') return standing()(a, b);
      const r = SORTS[sortKey](a, b) || standing()(a, b);
      return sortDir === 'descending' ? -r : r;
    });
    view.count(shown.length, pool.length);

    const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
    pageAt = Math.min(pageAt, pages - 1);
    const from = pageAt * PAGE_SIZE;
    drawPages(pages, from, Math.min(from + PAGE_SIZE, shown.length), shown.length);

    const body = $('scheduler-trips-rows');
    body.replaceChildren();
    if (!shown.length) {
      const tr = el('tr');
      const td = el('td', null, query ? `No trips match “${query}”.` : 'No trips here.');
      td.colSpan = 6;
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }
    for (const t of shown.slice(from, from + PAGE_SIZE)) {
      const tr = el('tr', 'scheduler-pair-row');
      tr.dataset.id = t.id;
      tr.dataset.href = hrefOf(t);

      const when = el('td', 'scheduler-trips-when', dates(t));

      const trip = el('td');
      const lines = el('div', 'scheduler-pair-cell__lines');
      const link = el('a', 'scheduler-pair-cell__name', t.customer || t.destination || 'No customer');
      link.href = hrefOf(t);
      lines.appendChild(link);
      if (t.trip_ref) lines.appendChild(el('span', 'scheduler-pair-cell__detail', t.trip_ref));
      trip.appendChild(lines);

      const dest = el('td', null, t.destination || '—');
      const bus = el('td', null, buses(t));
      const price = el('td', null, t.quoted_price == null ? '—' : usd(t.quoted_price));

      const status = statusOf(t);
      const state = el('td');
      const tagLines = el('div', 'scheduler-pair-cell__lines');
      tagLines.appendChild(statusTag(status.label, status.colour));
      // The reason is written out, since a tooltip never shows on a phone.
      if (t.cancelled_at && t.cancellation_reason) {
        tagLines.appendChild(el('span', 'scheduler-pair-cell__detail', t.cancellation_reason));
      }
      // A trip that asks for a follow-up says what it waits on and how long.
      if (FollowUp.asks(t)) {
        const since = FollowUp.quietSince(t);
        tagLines.appendChild(el('span', 'scheduler-pair-cell__detail scheduler-trips-follow',
          [...FollowUp.waitsOf(t).map(w => FollowUp.WORDS[w]), since ? FollowUp.agoShort(since) : null].filter(Boolean).join(' · ')));
      }
      state.appendChild(tagLines);

      tr.append(when, trip, dest, bus, price, state);
      body.appendChild(tr);
    }
  }

  // Carbon's pagination: the range, the page select and the two arrows.
  function drawPages(pages, from, to, total) {
    $('scheduler-trips-range').textContent = total
      ? `${from + 1}–${to} of ${total} ${total === 1 ? 'trip' : 'trips'}` : '0 trips';
    const select = $('scheduler-trips-page');
    select.replaceChildren(...Array.from({ length: pages }, (_, i) => {
      const option = el('option', 'rux--select-option', String(i + 1));
      option.value = String(i);
      return option;
    }));
    select.value = String(pageAt);
    $('scheduler-trips-of').textContent = `of ${pages} ${pages === 1 ? 'page' : 'pages'}`;
    for (const [id, off] of [['scheduler-trips-prev', pageAt === 0], ['scheduler-trips-next', pageAt >= pages - 1]]) {
      const button = $(id);
      button.disabled = off;
      button.classList.toggle('rux--btn--disabled', off);
    }
  }

  // Search, sort and a row's click, which opens its trip on the schedule.
  const view = pair.table({ sortKey: 'dates', sortDir: 'none', draw: () => { pageAt = 0; drawList(); },
    open: tr => tr.dataset.href });

  $('scheduler-trips-filter')?.addEventListener('change', e => {
    filter = e.target.value;
    pageAt = 0;
    drawList();
  });
  // to-do-rows.js reads its trips after this page draws, so a view that shows
  // one of its kinds is drawn again when they arrive.
  document.addEventListener('scheduler:to-do-rows', () => {
    if (['short', 'times', 'clash', 'declined', 'tell', 'missing', 'leaving'].includes(filter)) drawList();
  });
  $('scheduler-trips-page')?.addEventListener('change', e => { pageAt = Number(e.target.value) || 0; drawList(); });
  $('scheduler-trips-prev')?.addEventListener('click', () => { pageAt -= 1; drawList(); });
  $('scheduler-trips-next')?.addEventListener('click', () => { pageAt += 1; drawList(); });

  /* ── Follow-ups ── The office's wait and chase window, one settings row
     the board reads too. Saving redraws the list, whose Needs follow-up
     count follows them at once. A saved figure no option offers is added. */
  let db = null;
  const waitSelect = $('scheduler-follow-wait');
  const chaseSelect = $('scheduler-follow-chase');
  const choose = (select, n, words) => {
    if (![...select.options].some(o => Number(o.value) === n)) select.appendChild(el('option', null, words)).value = String(n);
    select.value = String(n);
  };
  $('scheduler-follow-open')?.addEventListener('click', () => {
    const { waitDays, chaseDays } = FollowUp.setting;
    choose(waitSelect, waitDays, `${waitDays} days`);
    choose(chaseSelect, chaseDays, `${chaseDays} days before`);
    $('scheduler-follow-error').textContent = '';
    window.Rux?.modal?.open?.('scheduler-follow-modal');
  });
  $('scheduler-follow-save')?.addEventListener('click', async () => {
    const save = $('scheduler-follow-save');
    save.disabled = true;
    try {
      await FollowUp.save(db, { waitDays: Number(waitSelect.value), chaseDays: Number(chaseSelect.value) });
      window.Rux?.modal?.close?.('scheduler-follow-modal');
      drawList();
      pair.result('success', 'Follow-ups saved.');
    } catch (e) {
      $('scheduler-follow-error').textContent = `The follow-ups did not save. ${e.message}`;
    } finally {
      save.disabled = false;
    }
  });

  // Every trip, a thousand rows a read, which is the most one read returns.
  async function loadList(client) {
    db = client;
    // The rules the follow-ups follow, and the office's word for a vehicle, read before the list is drawn.
    const [{ data: flow }] = await Promise.all([
      client.from('settings').select('value').eq('key', 'billing-workflow-v1').maybeSingle(),
      FollowUp.read(client),
      window.SchedulerVehicles.read(client),
    ]);
    window.SchedulerBilling.setWorkflow(flow?.value);
    const all = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await client.from('trips').select(COLUMNS)
        .order('start_date', { ascending: false }).range(from, from + 999);
      if (error) throw error;
      all.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    trips = all;
    $('scheduler-trips-table').hidden = false;
    drawList();
  }

  pair.start(loadList);
})();
