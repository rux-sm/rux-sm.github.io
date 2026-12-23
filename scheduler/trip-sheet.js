/* ==========================================================================
   Rux Scheduler — THE TRIP'S SCREEN, the selected trip on a phone
   --------------------------------------------------------------------------
   A tapped trip opens whole, pushed over the board under the header: Back,
   the trip's number and its ⋮; then its status, where it goes, its
   customer and its days and passengers; four large buttons, Call, Text,
   Itinerary and Track; and its parts, Crew, Now, Route, People, Money,
   Files and Updates. Crew's vehicle and each of its drivers, and People's customer,
   open that one's own screen, screens.js's; Crew's Change opens the vehicle
   and driver lists, and Route's, People's and Money's Edit open the editor
   at that tab, so the editor stays the one form for a trip. data.js draws the selected trip's with it and
   places it, and components.html draws its samples with it, so the two
   cannot differ.

   `draw(trip, bar, board)` hands back the screen's parts in order. `board`
   is what trip-tips.js reads, and two more:
     action(id)  one of the bar menu's actions, `{ id, label, label_for,
                 short, icon, icon_for, blocked(bar) }`, which a press on its
                 button runs;
     files(trip) the trip's files, newest first, `{ id, name, when }`.

   A press data.js answers carries `data-screen`, back or menu, an Edit
   `data-screen-edit` with the editor's tab, and a file `data-screen-file`
   with its id; one screens.js answers carries `data-screen-open`. Every value from the database is written with textContent.
   ========================================================================== */
(() => {
  'use strict';

  const Tips = window.SchedulerTripTips;
  const Bar = window.SchedulerBar;
  const { alertsOf, hhmm, updateStamp } = Bar;
  const { crewOf, tripContact, dayContactsOf, ALERT_ICON } = window.SchedulerLegFacts;
  const { hueFor, legByKey } = window.SchedulerWeek;
  const { updatesOf, due: dueFollowUp, daysToGo } = window.SchedulerFollowUp;
  const { updateFace, ageShort, cardTitle, postTripOf, postTripRows, markSave, WARN_GO } = Tips;
  const { format: showPhone, dial } = window.SchedulerPhone;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const svgUse = (href, size, box, cls) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    if (cls) svg.setAttribute('class', cls);
    svg.setAttribute('width', size); svg.setAttribute('height', size);
    svg.setAttribute('viewBox', box); svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', href);
    svg.appendChild(use);
    return svg;
  };
  // A day as the board keeps it, YYYY-MM-DD, and back, at its local midnight.
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parseISO = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const daysBetween = (a, b) => Math.round((b - a) / 864e5);
  // The office's word for a vehicle, `n` of them, read when it is said.
  const vehicleWord = (n = 1, { capital = false } = {}) => window.SchedulerVehicles?.word(n, { capital })
    ?? `${capital ? 'V' : 'v'}ehicle${Number(n) === 1 ? '' : 's'}`;
  // A vehicle by its number, as the board's heads write it; vehicles.js.
  const vehicleName = bus => window.SchedulerVehicles?.label(bus) ?? (String(bus?.number ?? '').trim() || vehicleWord(1, { capital: true }));
  const usd = n => Number(n).toLocaleString(undefined, { style: 'currency', currency: 'USD' });
  const DAY = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

  // A press of one of the bar menu's actions, drawn as a large button.
  function sheetAction(id, bar, board) {
    const action = board.action(id);
    const why = action.blocked(bar);
    const label = why ?? (action.label_for ? action.label_for(bar) : action.label);
    const btn = el('button', 'scheduler-bar-shortcut');
    btn.type = 'button';
    btn.dataset.shortcut = action.id;
    if (why) btn.setAttribute('aria-disabled', 'true');
    btn.setAttribute('aria-label', label);
    btn.append(svgUse(action.icon_for ? action.icon_for(bar) : action.icon, '20', '0 0 32 32'),
      el('span', 'scheduler-bar-shortcut__label', action.short));
    return btn;
  }
  // A large button that is a link, Call, Text or Track, or shown disabled with why not.
  function sheetLink(words, icon, href, label) {
    const a = el(href ? 'a' : 'span', 'scheduler-bar-shortcut');
    if (href) a.href = href;
    else a.setAttribute('aria-disabled', 'true');
    a.setAttribute('aria-label', label);
    a.append(svgUse(icon, '20', '0 0 32 32'), el('span', 'scheduler-bar-shortcut__label', words));
    return a;
  }
  // The bar's route's times, out and back, the days named where they are not one.
  function sheetTimes(trip, bar) {
    const leg = legByKey(trip, bar.dataset.legKey || bar.dataset.leg, bar.dataset.routeId || null);
    const dep = bar.dataset.depart, back = bar.dataset.back;
    if (!leg || (!dep && !back)) return dep || back || '';
    const many = leg.from !== leg.to;
    const day = d => (many ? `${parseISO(d).toLocaleDateString(undefined, { weekday: 'short' })} ` : '');
    return [dep && `${day(leg.from)}${dep}`, back && `${day(leg.to)}${back}${leg.backDays ? ` +${leg.backDays}` : ''}`].filter(Boolean).join(' – ');
  }
  /* WHAT IS HAPPENING NOW, a dot and a line: out on the road, on time or
     how many minutes late to its pickup, and the worst of what Samsara
     warns; otherwise when it leaves, that it is on the road by the clock,
     or that it is back. Its alerts are listed under it, said there once. */
  function sheetNow(trip, bar, board) {
    const words = [];
    let tone = 'quiet';
    const road = bar.dataset.road ? board.road(bar) : null;
    if (road) {
      const { next } = road;
      const warn = road.said.warnings[0];
      words.push(next?.late ? `On the road · ${next.late} min late` : 'On the road · on time');
      if (warn) words.push(warn.title);
      tone = warn?.tone === 'error' ? 'error' : next?.late || warn ? 'warning' : 'success';
    } else {
      const leg = legByKey(trip, bar.dataset.legKey || bar.dataset.leg, bar.dataset.routeId || null);
      const now = Date.now();
      const out = leg ? window.SchedulerWeek.departAt(leg) : null, back = leg ? window.SchedulerWeek.backAt(leg) : null;
      if (out == null) words.push('No times yet');
      else if (now < out) {
        const min = Math.round((out - now) / 60e3);
        const day = daysBetween(parseISO(iso(new Date())), parseISO(iso(new Date(out))));
        words.push(day === 0 ? (min < 60 ? `Leaves in ${min} min` : `Leaves in ${Math.round(min / 60)}h`)
          : day === 1 ? 'Leaves tomorrow' : `Leaves in ${day} days`);
      } else if (now < back) words.push('On the road');
      else words.push(iso(new Date(back)) === iso(new Date()) ? 'Back at the yard' : 'Back');
    }
    const line = el('div', `scheduler-sheet__now scheduler-sheet__now--${tone}`);
    line.append(el('span', 'scheduler-sheet__pip'), el('span', null, words.join(' · ')));
    return line;
  }
  // The bar's vehicle, and the partner covering it, if one does.
  const assignOf = (trip, bar) => (trip.trip_assignments || []).find(a => String(a.id) === bar.dataset.assignmentId);
  const partnerOf = (assign, board) => (assign?.partner_id != null ? board.partnersById?.get(assign.partner_id) ?? { name: 'A partner' } : null);
  // The bar's leg's stage, which a seat's mark and name are drawn by.
  const stageOf = (trip, bar) => Bar.stageOf(trip,
    legByKey(trip, bar.dataset.legKey || bar.dataset.leg, bar.dataset.routeId || null) ?? { from: trip.start_date, to: trip.end_date }, assignOf(trip, bar));
  /* A seat: its role over the driver's name with the bar's own mark before
     it and state after it where it has them, as the bar's drivers row draws
     them. */
  function sheetSeat(c, stage) {
    const seat = el('span', 'scheduler-sheet__seat');
    const glyph = Bar.crewGlyph(c, stage);
    const state = Bar.answerMark(c, stage);
    seat.append(el('span', 'scheduler-crew__role', Bar.roleWord(c.role)), ...(glyph ? [Bar.glyphEl(glyph)] : []), el('span', null, Bar.seatName(c, stage)), ...(state ? [state] : []));
    return seat;
  }
  // A person and the number that dials them.
  function sheetPerson(c) {
    const who = el('span', 'scheduler-sheet__person');
    who.append(el('span', null, c.name));
    if (c.phone) {
      const call = el('a', 'scheduler-sheet__phone', showPhone(c.phone));
      call.href = `tel:${dial(c.phone)}`;
      who.append(call);
    }
    return who;
  }
  /* A part of the screen: its title, an Edit where the editor changes it,
     and what it holds; a part with no name is titled by what it holds, as
     Updates is by the card's own title, with its count and Add. */
  function sheetPart(name, edit, ...children) {
    const part = el('section', 'scheduler-sheet__part');
    if (!name) { part.append(...children.filter(Boolean)); return part; }
    const head = el('div', 'scheduler-sheet__part-head');
    head.appendChild(el('h3', 'scheduler-sheet__part-title', name));
    if (edit) {
      const btn = el('button', 'rux--btn rux--btn--ghost rux--layout--size-md scheduler-sheet__part-edit', 'Edit');
      btn.type = 'button';
      btn.dataset.screenEdit = edit;
      btn.setAttribute('aria-label', `Edit ${name.toLowerCase()}`);
      head.appendChild(btn);
    }
    part.append(head, ...children.filter(Boolean));
    return part;
  }
  // Facts, a name beside what it is, ruled as Carbon's structured list is.
  function sheetFacts(rows) {
    const facts = el('dl', 'scheduler-sheet__facts');
    for (const [name, ...values] of rows) {
      if (!values.length || values.every(v => v == null || v === '')) continue;
      const dd = el('dd');
      dd.append(...values.filter(v => v != null && v !== ''));
      facts.append(el('dt', null, name), dd);
    }
    return facts.childElementCount ? facts : null;
  }
  // The customer's people on the bar's leg, each once, the booking contact first.
  function sheetPeople(trip, bar) {
    const legKey = bar.dataset.legKey || bar.dataset.leg || 'outbound';
    return [tripContact(trip, 0), ...dayContactsOf(trip, legKey)].filter(c => c?.name)
      .filter((c, i, all) => all.findIndex(o => o.name === c.name && dial(o.phone || '') === dial(c.phone || '')) === i);
  }
  /* THE HEAD: where the trip goes at the heading size, its customer, its
     days and passengers, the bar's times out and back, and its status in Carbon's tags, as the Trips list
     colours them, with On the road while a vehicle of it is out. */
  function sheetHead(trip, bar) {
    const head = el('div', 'scheduler-sheet__head');
    const days = window.SchedulerTripShape.daysOf(trip);
    const when = !days ? 'No date' : days.first === days.last ? DAY.format(parseISO(days.first))
      : `${DAY.format(parseISO(days.first))} – ${DAY.format(parseISO(days.last))}`;
    const pax = Number(trip.passengers) > 0 ? `${trip.passengers} passengers` : null;
    const money = window.SchedulerBilling.of(trip);
    const tags = [
      trip.confirmed ? ['Confirmed', 'rux--tag--blue'] : ['Quote', 'rux--tag--red'],
      bar.dataset.road ? ['On the road', 'rux--tag--green'] : null,
      trip.invoiced ? ['Invoiced', 'rux--tag--teal'] : null,
      money.price > 0 && money.remaining === 0 && money.paid > 0 ? ['Paid', 'rux--tag--green'] : null,
    ].filter(Boolean);
    const row = el('div', 'scheduler-sheet__tags');
    for (const [label, colour] of tags) {
      const tag = el('span', `rux--tag rux--layout--size-sm ${colour}`);
      tag.appendChild(el('span', 'rux--tag__label', label));
      row.appendChild(tag);
    }
    // Its status leads, over where it goes.
    head.append(row, el('h2', 'scheduler-sheet__dest', trip.destination || 'No destination'),
      ...(trip.customer ? [el('p', 'scheduler-sheet__customer', trip.customer)] : []),
      el('p', 'scheduler-sheet__meta', [when, pax].filter(Boolean).join(' · ')),
      ...(sheetTimes(trip, bar) ? [el('p', 'scheduler-sheet__meta', sheetTimes(trip, bar))] : []));
    return head;
  }
  /* THE FOUR LARGE BUTTONS: Call and Text the customer's person for the
     day, else the booking contact; Itinerary, which opens it or uploads
     one; and Track, the Live map on the vehicle while it is out. */
  function sheetActs(trip, bar, board) {
    const acts = el('div', 'scheduler-sheet__acts');
    const who = sheetPeople(trip, bar).find(c => c.phone && dial(c.phone));
    const number = who ? dial(who.phone) : '';
    const out = bar.dataset.road && bar.dataset.busId;
    acts.append(
      sheetLink('Call', '#i-phone', number ? `tel:${number}` : null, number ? `Call ${who.name}` : 'No number to call'),
      sheetLink('Text', '#i-chat', number ? `sms:${number}` : null, number ? `Text ${who.name}` : 'No number to text'),
      sheetAction('itinerary', bar, board),
      sheetLink('Track', '#i-location', out ? `live.html?show=${encodeURIComponent(bar.dataset.busId)}` : null,
        out ? 'Track on the Live map' : 'Not on the road'));
    return acts;
  }
  /* A row that opens a bus's, a driver's or a customer's screen, screens.js's. */
  function sheetOpens(kind, id, words, label) {
    const btn = el('button', 'scheduler-sheet__row scheduler-sheet__row--press');
    btn.type = 'button';
    btn.dataset.screenOpen = `${kind}:${id}`;
    btn.setAttribute('aria-label', label);
    btn.append(words, svgUse('#i-chevron--right', '16', '0 0 16 16'));
    return btn;
  }
  // Change, at a Crew row's end: the bar menu's action that opens the vehicle or driver list.
  function sheetChange(id, bar, board) {
    const action = board.action(id);
    const why = action.blocked(bar);
    const btn = el('button', 'rux--btn rux--btn--ghost rux--layout--size-lg scheduler-sheet__change', 'Change');
    btn.type = 'button';
    btn.dataset.shortcut = action.id;
    btn.setAttribute('aria-label', why ?? (action.label_for ? action.label_for(bar) : action.label));
    if (why) btn.setAttribute('aria-disabled', 'true');
    return btn;
  }
  /* CREW: the bar's vehicle and its seats, each a press that opens the
     vehicle's or the driver's screen, with Change at the row's end, which
     opens its list, as a phone cannot drag a bar; a vehicle a partner covers
     is the partner's, its coach and its driver as the partner gave them, the
     driver dialling, changed only on the Assign tab. */
  function sheetCrewPart(trip, bar, board) {
    const bus = bar.dataset.busId ? board.busesById.get(bar.dataset.busId) : null;
    const assign = assignOf(trip, bar);
    const partner = partnerOf(assign, board);
    const stage = stageOf(trip, bar);
    if (partner) {
      // The partner covering it, with its answer's mark.
      const covers = el('span', 'scheduler-sheet__seat');
      covers.append(el('span', 'scheduler-crew__role', Bar.roleWord('partner')), el('span', null, partner.name), Bar.partnerMark(assign, stage));
      const driver = window.SchedulerLegFacts.partnerDriverOf(assign, partner);
      return sheetFacts([
        ['Partner', covers],
        [vehicleWord(1, { capital: true }), assign.partner_vehicle],
        ['Driver', driver ? sheetPerson({ name: driver.name, phone: driver.phone }) : null],
        ['Call', partner.phone ? sheetPerson({ name: partner.name, phone: partner.phone }) : null],
      ]);
    }
    const busWords = el('span', null, bus ? [vehicleName(bus), bus.capacity ? `${bus.capacity} seats` : null].filter(Boolean).join(' · ') : `No ${vehicleWord(1)}`);
    const line = (...children) => { const row = el('div', 'scheduler-sheet__crew-row'); row.append(...children); return row; };
    // Each seat with a driver opens that driver; an empty seat is words alone.
    const seats = (assign ? crewOf(trip, assign, board.driversById, board.statuses, { riders: true }) : []).map(c => (c.driverId != null
      ? sheetOpens('driver', c.driverId, sheetSeat(c, stage), `${Bar.roleWord(c.role)}: ${Bar.seatName(c, stage)}`) : sheetSeat(c, stage)));
    if (!seats.length) seats.push(el('span', null, window.SchedulerLegFacts.isSelfDrive(assign) ? 'Customer drives' : 'No driver seat'));
    const who = el('div', 'scheduler-sheet__seats');
    who.append(...seats);
    return sheetFacts([
      [vehicleWord(1, { capital: true }), line(bus ? sheetOpens('bus', bus.id, busWords, `${vehicleWord(1, { capital: true })}: ${busWords.textContent}`) : busWords, sheetChange('move', bar, board))],
      ['Driver', line(who, sheetChange('driver', bar, board))],
    ]);
  }
  // MONEY: the price, what is paid and what is left, the PO and the invoice.
  function sheetMoney(trip) {
    const money = window.SchedulerBilling.of(trip);
    return sheetFacts([
      ['Price', money.price > 0 ? usd(money.price) : 'Not priced'],
      ['Paid', money.paid > 0 ? usd(money.paid) : null],
      ['Left to pay', money.price > 0 && money.paid > 0 && money.remaining > 0 ? usd(money.remaining) : null],
      ['PO', money.poReceived ? [trip.po_ref, money.poAmount > 0 ? usd(money.poAmount) : null].filter(Boolean).join(' · ') || 'Received' : null],
      ['Invoice', trip.invoice_number ? `#${trip.invoice_number}` : null],
    ]);
  }
  // FILES, newest first, each a press that opens it in the document panel.
  function sheetFiles(trip, board) {
    const files = board.files?.(trip) ?? [];
    if (!files.length) return el('p', 'scheduler-sheet__none', 'No files');
    const list = el('ul', 'scheduler-sheet__files');
    for (const f of files) {
      const btn = el('button', 'scheduler-sheet__row scheduler-sheet__row--press scheduler-sheet__file');
      btn.type = 'button';
      btn.dataset.screenFile = f.id;
      const words = el('span', 'scheduler-sheet__file-words');
      words.append(el('span', null, f.name), ...(f.when ? [el('span', 'scheduler-sheet__when', f.when)] : []));
      btn.append(words, svgUse('#i-chevron--right', '16', '0 0 16 16'));
      const li = el('li');
      li.appendChild(btn);
      list.appendChild(li);
    }
    return list;
  }
  function drawScreen(trip, bar, board) {
    const top = el('div', 'scheduler-sheet__bar');
    const back = el('button', 'scheduler-sheet__back');
    back.type = 'button';
    back.dataset.screen = 'back';
    back.append(svgUse('#i-chevron--left', '20', '0 0 16 16'), 'Back');
    const more = el('button', 'rux--btn rux--btn--ghost rux--btn--icon-only rux--layout--size-md scheduler-sheet__more');
    more.type = 'button';
    more.dataset.screen = 'menu';
    more.setAttribute('aria-label', 'Trip actions');
    more.setAttribute('aria-haspopup', 'true');
    more.setAttribute('aria-expanded', 'false');
    more.appendChild(svgUse('#i-overflow-menu--vertical', '16', '0 0 32 32', 'rux--btn__icon'));
    top.append(back, el('span', 'scheduler-sheet__title', trip.trip_ref ? `Trip ${trip.trip_ref}` : 'Trip'), more);

    const body = el('div', 'scheduler-sheet__body');
    const needs = sheetCard(trip, bar, board, { updates: false });
    const people = sheetPeople(trip, bar);
    const { stops } = window.SchedulerWeek.stopsOfLeg(trip, bar.dataset.legKey || bar.dataset.leg || 'outbound', bar.dataset.routeId || null);
    const pickup = stops.find(st => st.type === 'pickup') ?? stops[0];
    body.append(
      el('div', `scheduler-sheet__band scheduler-bar--${hueFor(trip)}`),
      sheetHead(trip, bar),
      sheetActs(trip, bar, board),
      sheetPart('Crew', null, sheetCrewPart(trip, bar, board)),
      sheetPart('Now', null, sheetNow(trip, bar, board),
        ...(bar.dataset.road ? [Tips.live(trip, bar, board)] : []),
        ...(needs.childElementCount ? [needs] : [])),
      sheetPart('Route', 'route', Tips.route(trip, bar, board, Infinity)),
      sheetPart('People', 'details', sheetFacts([
        ['Customer', trip.customer && trip.customer_id != null
          ? sheetOpens('customer', trip.customer_id, el('span', null, trip.customer), `Customer: ${trip.customer}`) : trip.customer],
        ['Pickup', pickup ? [pickup.spot ? hhmm(pickup.spot, true) : null, (pickup.name || pickup.address || '').trim()].filter(Boolean).join(' · ') : null],
        [people.length > 1 ? 'Contacts' : 'Contact', ...people.map(sheetPerson)],
      ])),
      sheetPart('Money', 'billing', sheetMoney(trip)),
      sheetPart('Files', null, sheetFiles(trip, board)),
      sheetPart(null, null, sheetCard(trip, bar, board, { needs: false })));
    return [top, body];
  }

  /* A part's own button, at its title's end: the updates' Add. A word in
     the link colour, with the whole action as its accessible name. */
  function cardAction(action, words, label) {
    /* Carbon's small ghost button, its word alone: on a card this small the
       word says the whole action, and an icon beside it is a second colour. */
    const btn = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm scheduler-card__action');
    btn.type = 'button';
    btn.dataset.cardAction = action;
    btn.setAttribute('aria-label', label);
    btn.append(words);
    return btn;
  }

  /* THE SCREEN'S CARD: the trip's needs, under Now, or its updates, under
     Updates. The floating board draws each as a tip instead, trip-tips.js's
     `card`. */
  function sheetCard(trip, bar, board, { needs: withNeeds = true, updates: withUpdates = true } = {}) {
    const card = el('div', 'scheduler-card');
    card.dataset.tripId = trip.id;
    const row = (cls, tag = 'div') => el(tag, `scheduler-card__row ${cls}`);
    const goes = (band, go, words) => {
      band.dataset.go = go;
      band.tabIndex = 0;
      band.setAttribute('role', 'button');
      band.setAttribute('aria-label', `${words}: open ${WARN_GO[go]}`);
      return band;
    };
    /* EVERY ALERT IS A LINE OF ITS OWN, a bell then its two or three words,
       so the list reads down the same way whatever kind each one is: the red
       bell with its mark for a bus that does not fit, the plain bell in the
       warning band for the rest. The words say which. None has a dismiss. A
       due trip also says when it leaves, once, at its first reminder's end. */
    /* THE NEEDS: what the trip still needs, under a title of its own with
       the count its bar carries, in the bar's colour, so the disc on the bar
       and the list it counts read as one thing, and the list in a box of its
       own under it, apart from the updates. */
    const facts = board.facts(bar);
    const problems = facts?.problems ?? [];
    const other = alertsOf(trip, facts).filter(a => !problems.some(p => p.words === a.words && p.go === a.go));
    const alerts = [...problems, ...other];
    const part = cls => row(cls);
    /* One plain list under one heading: the bar's count heads Alerts, and the
       broader needs follow in the same list, each its own icon: a mistake on
       the board is the red slashed circle, and an alert or a need further
       off the warning circle. A trip with needs only is headed Other needs. Each row
       says where a press on it goes. */
    const needsLists = new Map();
    if (alerts.length && withNeeds) {
      const list = el('div', 'scheduler-card__needs-list');
      const needs = part('scheduler-card__needs');
      const [name, count] = problems.length ? ['Alerts', problems.length] : ['Other needs', other.length];
      needs.append(cardTitle(name, count), list);
      card.appendChild(needs);
      for (const item of alerts) needsLists.set(item, list);
    }
    let reminded = false;
    for (const a of withNeeds ? alerts : []) {
      const band = goes(row(a.row), a.go, a.words);
      if (a.spot) band.dataset.spot = a.spot;
      const need = other.includes(a);
      if (need) band.classList.add('scheduler-card__row--need');
      band.append(svgUse(a.row === 'scheduler-card__error' ? ALERT_ICON.error : ALERT_ICON.warning, '16', '0 0 32 32'),
        el('strong', null, a.words));
      if (a.row === 'scheduler-card__asks' && !reminded) {
        reminded = true;
        if (dueFollowUp(trip)) {
          const days = daysToGo(trip);
          band.appendChild(el('span', 'scheduler-card__asks-when',
            days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`));
        }
      }
      if (WARN_GO[a.go]) band.appendChild(el('span', 'scheduler-card__go', WARN_GO[a.go]));
      needsLists.get(a).appendChild(band);
    }
    /* THE UPDATES: Updates with their count, "Updates · 5", and Add, over
       the updates, newest first. Two show, each cut to one line, and the
       whole section is one press that opens every update in full and a
       second press closes; Add is its own button. Two updates that fit their
       lines have nothing more to show, which fitUpdates works out once they
       are drawn. With none, No updates and Add. */
    if (!withUpdates) return card;
    const all = updatesOf(trip);
    const { opened, editing, quick } = board.editor(trip);
    const open = all.length > 0 && opened;
    const shown = open ? all : all.slice(0, 2);
    const updates = part('scheduler-card__updates');
    updates.dataset.count = String(all.length);
    updates.dataset.shown = String(shown.length);
    updates.toggleAttribute('data-open', open);
    /* While the quick update's box is open, Add reads Save: it adds what is
       typed, as Enter does, and with nothing typed closes the box. */
    const add = quick != null ? cardAction('save', 'Save', 'Save the update') : cardAction('update', 'Add', 'Add an update');
    if (quick != null) markSave(add, !!quick.trim());
    /* An update is its author's 16px avatar, its words, and on its first
       line's end how long ago, always as a number, so every update's age
       stands in one column. The name is the avatar's tooltip and accessible
       name, and the full date the age's tooltip. */
    const canEdit = open;
    const editItem = u => {
      const item = el('li', 'scheduler-card__update scheduler-card__update--editing');
      item.dataset.updateId = u.id;
      item.dataset.editing = '';
      const face = updateFace(u, 'sm', board.staff);
      face.classList.add('scheduler-card__face');
      const edit = el('div', 'scheduler-card__edit');
      edit.dataset.updateEdit = '';
      const actions = el('div', 'scheduler-card__edit-actions');
      const small = (cls, text, act) => {
        const b = el('button', `rux--btn ${cls} rux--btn--sm rux--layout--size-sm`, text);
        b.type = 'button';
        b.dataset.editAct = act;
        return b;
      };
      if (editing.mode === 'delete') {
        edit.appendChild(el('span', 'scheduler-card__words', u.body));
        actions.append(el('span', 'scheduler-card__edit-ask', 'Delete this update?'),
          small('rux--btn--secondary', 'Cancel', 'cancel'), small('rux--btn--danger', 'Delete', 'delete'));
      } else {
        const box = el('textarea', 'rux--text-area');
        box.rows = 2;
        box.value = editing.draft ?? u.body;
        box.setAttribute('aria-label', 'Update');
        const wrap = el('div', 'rux--text-area__wrapper');
        wrap.appendChild(box);
        edit.appendChild(wrap);
        const keep = small('rux--btn--primary', 'Save', 'save');
        keep.disabled = !box.value.trim() || box.value.trim() === u.body;
        actions.append(small('rux--btn--danger--ghost', 'Delete', 'ask-delete'), small('rux--btn--secondary', 'Cancel', 'cancel'), keep);
      }
      edit.appendChild(actions);
      item.append(face, edit);
      return item;
    };
    const updateItem = u => {
      if (canEdit && editing?.id === u.id) return editItem(u);
      const item = el('li', 'scheduler-card__update');
      const face = updateFace(u, 'sm', board.staff);
      face.classList.add('scheduler-card__face');
      const when = el('span', 'scheduler-card__when', ageShort(u.created_at));
      when.title = updateStamp(u);
      /* An update is a press that opens it in its own row: a button laid over
         the whole row, so a pointer can press anywhere on it and Tab reaches
         it. */
      item.dataset.updateId = u.id;
      const open = el('button', 'scheduler-card__open');
      open.type = 'button';
      open.dataset.updateOpen = '';
      open.setAttribute('aria-label', `Edit update: ${u.body}`);
      open.title = `${updateStamp(u)}`;
      item.append(open, face, el('span', 'scheduler-card__words', u.body), when);
      return item;
    };
    /* With any updates, the title's words are the section's toggle, a real
       button with an arrow, so a keyboard and a screen reader reach what a
       press anywhere on the section does. */
    const title = cardTitle(all.length ? 'Updates' : 'No updates', all.length, add);
    if (all.length) {
      const toggle = el('button', 'scheduler-card__toggle');
      toggle.type = 'button';
      toggle.setAttribute('aria-expanded', String(open));
      const heading = title.firstChild;
      heading.replaceWith(toggle);
      toggle.append(heading, svgUse('#i-chevron--down', '16', '0 0 16 16'));
    }
    updates.appendChild(title);
    /* A quick update is typed into the card itself, in a box that Add opens
       under the title: Save or Enter adds it to the trip at once, as the
       Updates window's Add update does, and Escape clears it, or with nothing
       typed closes the box. It stays open, with what is typed, across a redraw. */
    if (quick != null) {
      const box = el('div', 'rux--text-input__field-wrapper rux--layout--size-sm scheduler-card__quick');
      box.dataset.quick = '';
      const quickInput = el('input', 'rux--text-input');
      quickInput.type = 'text';
      quickInput.placeholder = 'Add an update…';
      quickInput.setAttribute('aria-label', 'Add an update');
      quickInput.dataset.tripId = trip.id;
      quickInput.value = quick;
      box.appendChild(quickInput);
      updates.appendChild(box);
    }
    // A trip that is back opens on what it came to, each thing still to close a press as a need's row is.
    const post = postTripOf(trip);
    if (post) {
      updates.append(...postTripRows(post, 'scheduler-card', a => {
        const band = goes(row('scheduler-card__close scheduler-card__row--need'), a.go, a.words);
        band.dataset.spot = a.id;
        band.append(svgUse('#i-incomplete', '16', '0 0 32 32'), el('strong', null, a.words), el('span', 'scheduler-card__go', WARN_GO[a.go]));
        return band;
      }));
    }
    if (all.length) {
      const list = el('ol', 'scheduler-card__update-list');
      list.setAttribute('aria-label', 'Updates, newest first');
      list.append(...shown.map(updateItem));
      updates.appendChild(list);
    }
    card.appendChild(updates);
    return card;
  }

  window.SchedulerTripSheet = { draw: drawScreen };
})();
