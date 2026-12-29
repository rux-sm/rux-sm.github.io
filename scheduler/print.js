/* THE FORMS THIS APP FILLS IN. One page renders every one of them, named by
   `?form=`; with no form named it is the hub, a row per form.

   A FORM IS A REGISTRY ENTRY, and FORMS below is the one source for the hub,
   the ?form= values and, later, the board's menu -- the way SHORTCUT_ACTIONS
   in data.js already feeds both the shortcut bar and the right-click menu.
   An entry says what it binds to, what a print marks, and how it draws:

     id       the ?form= value, and the class prefix its markup uses
     name     what the hub and the viewer's head call it
     columns  the trip columns this form alone reads, beyond the shared list
     binds    'assignment' | 'assignment+seat' | 'trip' | 'trip+leg' | 'week' | null
     marks    the tick a print offers: { table, column, by }, or left out
     page     the paper it is printed on: size, width, height, ink margin,
              and `exact` where the form must not run past one sheet of it
     fileName (subject) -> the name Save as PDF offers, or left out
     copies   the subjects this one binding covers, which the toolbar's list
              and Print all start from and grow past
     typed    { fields, always }: what can be typed into, and whether a filled
              copy can be too or only a blank one
     reads    (client, copies) -> what the copies print beyond their bus, read
              before they are drawn, or left out
     render   (subject) -> an element, or a list of them, one per sheet
     office   { sheets, form, layout }: the Office copy button, which prints
              this form's first `sheets` with another form's layout, or left out

   A FORM COMPUTES NOTHING. Every number arrives worked out: a quote's from
   quote.js, which holds the office spreadsheet's formulas, and a leg's miles
   and hours from the Route tab. A second implementation of the same
   arithmetic is a second answer waiting to disagree with the screen. The
   one sum on a form is the quote's, over lines typed on the sheet itself,
   which no screen holds.

   AND IT PRINTS WITH NO BACKGROUND FILLS. Chrome leaves Background graphics
   off and nobody ticks it, so every division on paper is a rule or a border.
   print.css says the same thing from its side. */
(() => {
  'use strict';

  // Carbon's select draws its own arrow from the page's sprite.
  const arrow = () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'rux--select__arrow');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#i-chevron--down');
    svg.appendChild(use);
    return svg;
  };

  // A phone number as the forms print it, from phone.js.
  const showPhone = window.SchedulerPhone.format;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  /* mm/dd/yyyy, split rather than passed to `new Date()`, which reads a bare
     date as UTC midnight and prints the day before west of Greenwich. Same
     rule as data.js's `mdy`. */
  // An ISO date moved by whole days.
  const dayShift = (d, n) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || ''));
    if (!m) return d;
    const t = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n));
    return t.toISOString().slice(0, 10);
  };
  const mdy = d => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '').trim());
    return m ? `${m[2]}/${m[3]}/${m[1]}` : (d || '');
  };

  /* THE ITINERARY'S DATES, in words, because a sheet read down a column of
     days reads "Wednesday, Aug 26" faster than a row of numbers. The year is
     printed once, in the head, and each end names its own month so neither
     is read against the other: "Wed, Aug 26 – Sat, Aug 29, 2026", or both
     years when the trip runs into the next. */
  const partsOf = d => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '').trim());
    if (!m) return null;
    const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return {
      year: m[1],
      month: date.toLocaleDateString('en-US', { month: 'short' }),
      weekday: date.toLocaleDateString('en-US', { weekday: 'short' }),
      day: Number(m[3]),
    };
  };
  const dateWords = (from, to) => {
    const a = partsOf(from);
    const b = to && to !== from ? partsOf(to) : null;
    if (!a) return mdy(from);
    const day = p => `${p.weekday}, ${p.month} ${p.day}`;
    if (!b) return `${day(a)}, ${a.year}`;
    if (a.year !== b.year) return `${day(a)}, ${a.year} – ${day(b)}, ${b.year}`;
    return `${day(a)} – ${day(b)}, ${a.year}`;
  };

  const weekdayOf = d => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '').trim());
    if (!m) return '';
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
      .toLocaleDateString('en-US', { weekday: 'long' });
  };

  // "9:15 AM". A form is read at arm's length in a bus, so it takes the long
  // form where the board takes "9:15a".
  const clock = t => {
    if (!t) return '';
    const [h, m] = String(t).split(':');
    const hr = Number(h);
    if (!Number.isFinite(hr) || m === undefined) return String(t).slice(0, 5);
    return `${hr % 12 || 12}:${m} ${hr < 12 ? 'AM' : 'PM'}`;
  };

  /* A drive as `trip_stops` keeps it, "H:MM", in words: "4 h 03 min", "4 h",
     or "31 min". Every part is named, so no drive reads as a time of day. */
  const driveWords = t => {
    const m = /^(\d+):([0-5]\d)$/.exec(String(t || '').trim());
    if (!m) return '';
    const hours = Number(m[1]);
    const mins = Number(m[2]);
    if (!hours && !mins) return '';
    return hours ? (mins ? `${hours} h ${String(mins).padStart(2, '0')} min` : `${hours} h`) : `${mins} min`;
  };

  // Whole miles, as the Route tab gives them.
  const milesWords = v => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? `${Math.round(n)} mi` : '';
  };

  /* The company's own line, at the head of every form. It is here rather than
     read from Settings because there is no Settings page yet to hold the yard. */
  const COMPANY = {
    // The name a sheet's running head opens with on every page after its first.
    name: 'Escamilla Tour Buses',
    address: '2801 Zinnia Avenue, McAllen, TX 78504',
    phones: '(956) 994-1169 / Fax 994-9491 / Cell (956) 648-9691',
    // The office's main line, which the quote's letterhead and foot name.
    phone: '(956) 994-1169',
    // The cell, with its area code, which a caller from outside the valley needs.
    cell: '(956) 648-9691',
    // Where the card authorization goes back, which is never by email.
    fax: '(956) 994-9491',
    // The quote's letterhead carries it, and its signature line asks for the
    // signed copy back at it. The driver's forms have no use for it.
    email: 'e-escamilla@sbcglobal.net',
  };

  /* A TRIP'S LEGS, AS THE FORMS READ THEM. A form reads its trip with its
     legs, routes and day-of contacts, as trip-shape.js reads them, and names
     a leg by its id. A link or an older page may name it by its old word,
     which finds it too, and a blank form's trip has no legs and is read by
     the word, with the old columns. What a print marks and the quote's lines
     are still kept by the word. */
  const SHAPE = window.SchedulerTripShape;
  const {
    legOfKey: legRow, namesRoute, routeOfKey, wordOfKey: wordOf, isReturnKey: isReturn,
    busesOfKey: legBuses, onLegKey: onLeg, onRouteKey: onRoute, stopsOfKey: stopsOf,
  } = SHAPE;
  /* A ROUTE'S PAPERS. On a leg of more than one route, a copy is named by
     its route's id, which `legRow` finds the leg of, so the leg's days and
     contacts are the route's too; its stops, vehicles and itinerary are the
     route's own, the leg's itinerary standing in where it has none. */
  // A route's name on a leg of more than one, `Route 2` where it has none; null otherwise.
  const routeName = (trip, key) => {
    const l = legRow(trip, key);
    if (!l || l.routes.length < 2 || !namesRoute(trip, key)) return null;
    const at = l.routes.findIndex(r => r.id === key);
    return l.routes[at].name || `Route ${at + 1}`;
  };
  // The leg's key: its id, or the word on a trip with no legs.
  const legKey = (trip, leg) => legRow(trip, leg)?.id ?? wordOf(trip, leg);
  // The key of the leg a vehicle is on: its route's leg, or its old word.
  const legOfVehicle = (trip, a) => (SHAPE && Array.isArray(trip?.trip_legs) && SHAPE.legOfRoute(trip, a?.route_id)?.id)
    || legKey(trip, a?.leg || 'outbound');
  // The days a leg runs.
  const legStart = (trip, leg) => (legRow(trip, leg) ? legRow(trip, leg).start
    : isReturn(trip, leg) ? (trip.return_start_date || trip.end_date) : trip.start_date);
  const legEnd = (trip, leg) => (legRow(trip, leg) ? legRow(trip, leg).end
    : isReturn(trip, leg) ? (trip.return_end_date || trip.end_date) : trip.end_date);
  // What a vehicle's papers print for: its route where its leg has more than one, and its leg otherwise.
  const placeOfVehicle = (trip, a) => {
    const leg = legOfVehicle(trip, a);
    return (legRow(trip, leg)?.routes.length ?? 0) > 1 && namesRoute(trip, a?.route_id) ? a.route_id : leg;
  };
  /* The leg's papers, as trip-shape.js hands them: its day-of contacts, and
     the itinerary of the route a key names, or of the leg's first route. */
  const legContacts = (trip, leg) => SHAPE.contactsFor(trip, legRow(trip, leg)?.id);
  const legItinerary = (trip, leg) => SHAPE.itineraryFor(trip, leg);

  /* The contacts the envelope carries are the leg's day-of contacts: the
     first as Contact and the second as Backup, the room a 6 by 9 envelope
     has. The booking contact is the office's and is used only where the leg
     has no day-of contact, because this sheet travels with the driver. The
     booking contact carries its email, which a day-of contact has none of:
     the trip keeps a name and a phone for someone called on the day. */
  function contactsOf(trip, leg) {
    const day = legContacts(trip, leg).slice(0, 2)
      .map(c => ({ name: c.name, phone: showPhone(c.phone) }));
    return day.length ? day : [{
      name: trip.booking_contact_name || trip.contacts?.name || '',
      phone: showPhone(trip.booking_contact_phone || trip.contacts?.phone),
      email: trip.booking_contact_email || '',
    }];
  }

  // An address as a form carries it, the country dropped and the state a
  // postal code: quote-text.js's rule, the one a customer's bill-to takes.
  const shortAddress = text => window.SchedulerQuoteText.address(text);

  /* ── The envelope ─────────────────────────────────────────────────────── */

  const ROLE_NAMES = {
    'driver': 'Driver',
    'co-driver': 'Co-driver',
    'relief': 'Relief driver',
    'relief-start': 'Relief driver',
    'relief-end': 'Relief driver',
  };
  const roleName = role => ROLE_NAMES[role] || 'Driver';
  const isRelief = role => role === 'relief' || role === 'relief-start' || role === 'relief-end';
  /* A numbered relief's swaps, off before on, where the Route tab marks
     them, each "5:50 AM at Raymondville": leg-facts.js reads the marks on a
     page that loads it, and a page that does not says none. */
  const swapsOf = (trip, seat) => (window.SchedulerLegFacts?.reliefSwapsOf(trip, seat.id) ?? [])
    .map(s => [clock(s.at), s.place && `at ${s.place}`].filter(Boolean).join(' '));

  // Carbon's own order for a bus's seats, which is the order the board's
  // drivers row and the Assign tab's tiles already use.
  const SEAT_ORDER = ['driver', 'co-driver', 'relief'];
  const seatsOf = assignment => [...(assignment.trip_drivers || [])]
    .filter(seat => seat.driver_id && nameOf(seat))
    .sort((a, b) => SEAT_ORDER.indexOf(a.role || 'driver') - SEAT_ORDER.indexOf(b.role || 'driver'));

  /* The short name first, the way the board's bars and the Assign tab name a
     driver: it is the name the office says out loud, and it holds one line in
     a cell an envelope has only so much of. The full name is what the record
     is under, so it stands in for a driver the office never gave a short one. */
  const nameOf = seat => String(
    seat?.drivers?.short_name || seat?.drivers?.name || seat?.name || '',
  ).trim();

  /* What the trip needs, from `trip_reqs` where it is set and the older
     booleans where it is not.

     THE FIVE BELOW ARE ONLY THE ONES THIS FORM SPELLS OUT. The list is the
     office's to edit and already holds more than five, so a ticked id this
     table does not know still prints, named from `requirementNames` and by
     its raw id if that could not be read -- the same fallback the board's
     history takes. Dropping it would take a requirement off the envelope
     without saying so.

     One way sits second because it changes how the driver runs the day, and
     a fuel card prints a rule for its number, because the office writes that
     in by hand. */
  /* The table is `requirements.js`, which the board loads too, so a
     requirement is one drawing and one name on a bar and on paper alike. */
  const NEEDS = window.SchedulerRequirements || {};
  const NEED_ICONS = window.SchedulerRequirementIcons || {};
  const NEED_ORDER = ['pax56', 'oneWay', 'sleeper', 'adaLift', 'fuelCard', 'hotel'];

  /* The requirements the office keeps, id to label, read once a form opens.
     Empty until then, and empty if the read failed. */
  let requirementNames = new Map();
  // And the Material name the list gives each, id to name.
  let requirementIconNames = new Map();

  function needsOf(trip) {
    const reqs = trip.trip_reqs;
    const on = new Set(reqs && typeof reqs === 'object' ? Object.entries(reqs).filter(([, v]) => v).map(([k]) => k) : []);
    if (trip.trip_type && trip.trip_type !== 'round_trip') on.add('oneWay');
    const named = NEED_ORDER.filter(id => on.has(id));
    const rest = [...on].filter(id => !NEEDS[id]);
    return [...named, ...rest].map(id => ({
      id,
      // The office's own list names it first, as it does on the board: what
      // Settings calls a requirement is what it is called.
      label: requirementNames.get(id) || NEEDS[id]?.label || id,
      icon: NEEDS[id]?.icon || NEED_ICONS[requirementIconNames.get(id)] || null,
    }));
  }

  /* The office's own requirement list. A form asks for
     it once it is on screen; a read that fails leaves the five above naming
     themselves and everything else naming its id. */
  const REQUIREMENTS_KEY = 'requirements-v1';
  async function readRequirementNames(client) {
    const { data } = await client
      .from('settings').select('value').eq('key', REQUIREMENTS_KEY).maybeSingle();
    useRequirements(data?.value);
  }
  /* The office's `route-times-v1`, the pre-trip and post-trip minutes the
     Route tab adds to on duty, which the Detailed itinerary's figures add the
     same way, and its `late-return-v1`, the hour before which a bus back at
     the yard came back the night before, which the printed week and the
     itinerary's days follow as the board does. A read that fails leaves the
     minutes at nothing and the hour at its default, as the Route tab does
     before its settings answer. A shared form's page loads no week.js, and
     draws neither a week nor a route's figures. */
  let routeTimes = { pre: 0, post: 0, late: window.SchedulerWeek?.lateReturn() };
  async function readRouteTimes(client) {
    const { data } = await client
      .from('settings').select('key,value').in('key', ['route-times-v1', 'late-return-v1']);
    const value = key => (data || []).find(row => row.key === key)?.value;
    const minutes = v => (Number.isFinite(Number(v)) && v !== null && v !== '' && Number(v) >= 0 ? Math.round(Number(v)) : 0);
    window.SchedulerWeek?.setLateReturn(value('late-return-v1'));
    routeTimes = { pre: minutes(value('route-times-v1')?.pre_trip_minutes), post: minutes(value('route-times-v1')?.post_trip_minutes),
      late: window.SchedulerWeek?.lateReturn() };
  }
  /* THE QUOTE RATES THE DETAILED PRICE READS: the miles under which a
     rental is priced at the local day rate, not by the mile, which quote.js's
     `rule` answers as the calculator does, its default while none is saved;
     and the rates, mileage rates and Calendar a typed price's calculator
     figure is worked out from, as Billing works it out. Unread, no rental is
     called local and no calculator figure is printed. */
  let quoteRules = { localUnder: null, named: null, mileage: [], calendar: {} };
  async function readQuoteRules(client) {
    const [named, mileage, calendar] = await Promise.all([
      client.from('quote_rates').select('key,value'),
      client.from('quote_mileage_rates').select('id,rate,is_default'),
      client.from('settings').select('value').eq('key', 'rate-calendar-v1').maybeSingle(),
    ]);
    if (named.error || !window.Rux?.quote) return;
    const r = Object.fromEntries((named.data || []).map(row => [row.key, Number(row.value)]));
    quoteRules = {
      localUnder: window.Rux.quote.rule(r, 'trip_local_under'),
      named: r,
      mileage: (mileage.data || []).map(m => ({ ...m, rate: Number(m.rate) })),
      calendar: calendar.data?.value?.months ?? {},
    };
  }
  // The rate a rental saved with none starts from, as Billing's: the Calendar's for the trip's first month, or the default.
  const startingRate = trip => {
    const id = trip.start_date ? quoteRules.calendar[Number(trip.start_date.slice(5, 7))] : null;
    return ((id ? quoteRules.mileage.find(m => m.id === id) : null) ?? quoteRules.mileage.find(m => m.is_default))?.rate ?? null;
  };
  // The list itself, however it was read: the driver's page has it from the
  // link's own function, since a driver cannot read `settings`.
  function useRequirements(value) {
    if (!Array.isArray(value)) return;
    const rows = value.filter(r => r && typeof r.id === 'string');
    requirementNames = new Map(rows.filter(r => r.label).map(r => [r.id, String(r.label)]));
    requirementIconNames = new Map(rows.filter(r => r.icon).map(r => [r.id, String(r.icon)]));
  }

  // The leg's pickup, where the Route tab keeps the address and the spot time.
  const pickupOf = (trip, leg) => (trip.trip_stops || [])
    .find(s => onRoute(trip, leg, s) && s.type === 'pickup') || null;

  const cell = (label, value, blank) => {
    const node = el('div');
    node.appendChild(el('span', 'scheduler-envelope__label', label));
    node.appendChild(blank
      ? el('span', 'scheduler-envelope__blank')
      : el('span', 'scheduler-envelope__value', value || ''));
    return node;
  };

  const row = (...cells) => {
    const node = el('div', 'scheduler-envelope__row');
    node.dataset.cells = String(cells.length);
    for (const c of cells) node.appendChild(c);
    return node;
  };

  function envelopeHead(trip, leg) {
    const head = el('header', 'scheduler-envelope__head');
    const start = legStart(trip, leg);
    // The day, not a section, so it is no heading.
    head.appendChild(el('p', 'scheduler-envelope__day', weekdayOf(start)));
    const logo = el('img', 'scheduler-envelope__logo');
    logo.src = '/scheduler/brand/logo.svg';
    logo.alt = '';
    head.appendChild(logo);
    head.appendChild(el('p', 'scheduler-envelope__line', COMPANY.address));
    head.appendChild(el('p', 'scheduler-envelope__line', COMPANY.phones));
    return head;
  }

  /* A vehicle named in full, "Coach 218", and the office's word for one,
     as vehicles.js says them. The driver's share page loads no vehicles.js,
     so there a vehicle is its type and number, and the word is vehicle. */
  function vehicleName(vehicle) {
    if (window.SchedulerVehicles) return window.SchedulerVehicles.name(vehicle);
    const type = String(vehicle?.type || '').trim();
    const number = String(vehicle?.number ?? '').trim();
    if (number && number.toLowerCase() !== type.toLowerCase()) return `${type || 'Vehicle'} ${number}`;
    return type || 'Vehicle';
  }
  const vehicleWord = (n = 1) => window.SchedulerVehicles?.word(n) ?? (Number(n) === 1 ? 'vehicle' : 'vehicles');

  // The vehicle's number, blank where the number is only its type's name.
  function unitNumber(bus) {
    const number = String(bus?.number ?? '').trim();
    return number.toLowerCase() === String(bus?.type || '').trim().toLowerCase() ? '' : number;
  }

  /* The vehicle, then the seat this copy is for beside the trip's own driver. A
     relief's copy shows each swap, its time and place, where a driver's
     shows the bus's spot time. */
  function envelopeSchedule(trip, assignment, leg, seat) {
    const frag = document.createDocumentFragment();
    const seats = seatsOf(assignment);
    const driver = seats.find(s => (s.role || 'driver') === 'driver');
    /* A co-driver who moves between the leg's buses has one envelope, on
       their own bus, naming each bus they also ride; a bus they ride names
       them as its co-driver. */
    const others = trip?.trip_assignments || [];
    const rider = others.flatMap(a => a.trip_drivers || [])
      .find(d => d.role === 'co-driver' && (d.also_on || []).map(String).includes(String(assignment?.id))) ?? null;
    const relief = seats.find(s => isRelief(s.role)) || seats.find(s => s.role === 'co-driver') || rider;
    const also = (seat?.role === 'co-driver' ? seat.also_on || [] : [])
      .map(id => unitNumber(others.find(a => String(a.id) === String(id))?.buses)).filter(Boolean);

    const mine = seat && (seat.role || 'driver') !== 'driver'
      ? { label: roleName(seat.role), name: nameOf(seat) }
      : { label: 'Driver', name: nameOf(driver) };
    const other = seat && (seat.role || 'driver') !== 'driver'
      ? { label: 'Driver', name: nameOf(driver) }
      : { label: roleName(relief?.role || 'co-driver'), name: nameOf(relief) };

    frag.appendChild(row(
      // The vehicle's type over its number, Coach over 218, and the office's word where it has no type.
      cell(vehicleName({ type: assignment.buses?.type }), [unitNumber(assignment.buses), ...also].filter(Boolean).join(' · ')),
      cell(mine.label, mine.name),
      cell(other.label, other.name),
    ));

    const stop = pickupOf(trip, leg);
    const relieving = seat && isRelief(seat.role);
    const start = legStart(trip, leg);
    const end = legEnd(trip, leg);
    const multiDay = start && end && start !== end;

    frag.appendChild(row(
      cell('Trip date', mdy(start)),
      ...(multiDay ? [cell('Return', mdy(end))] : []),
      relieving
        ? cell('Swap', swapsOf(trip, seat).join(' · '))
        : cell('Spot time', clock(stop?.spot || trip.spot_time || trip.departure_time)),
    ));

    frag.appendChild(row(pickupCell(stop)));
    return frag;
  }

  /* THE PICKUP BY NAME, THEN WHERE IT IS: the place's name the driver looks
     for on arrival, a school or a hotel, over its street address on a line of
     its own. A place with no name of its own, an address typed as its name,
     prints the address alone. */
  function pickupCell(stop) {
    const node = cell('Pickup', shortAddress(stop?.address));
    const name = String(stop?.name || '').trim();
    const value = node.lastChild;
    if (name && !value.textContent.toLowerCase().includes(name.toLowerCase())) {
      value.prepend(name, el('br'));
    }
    return node;
  }

  /* The lines the driver fills in after the trip: what the ELD and the card
     did, and what the trip cost. Always blank. */
  const TALLY = [
    { label: 'ELD verified', choices: ['DRV', 'OFC'] },
    { label: 'Hotel', money: true },
    { label: 'ELD backup used', choices: ['Yes', 'No'] },
    { label: 'Diesel/blue DEF', money: true },
    /* Which card, written in. A number here is the yes, so the pair of boxes
       that used to ask it went: a card written down and a card ticked for are
       the same fact asked twice. It is named as the requirement below it is
       named, because one object gets one name on a page. The line under it
       does not repeat that name: what else would have been received. On the
       first driver's copy of a trip with a card it is typed here, and kept on
       the bus's row of the trip. */
    { label: 'Fuel card', fill: true, card: true },
    { label: 'Repairs', money: true },
    { label: 'Received by', fill: true },
    { label: 'Miscellaneous', money: true },
    { label: 'Total trip miles', fill: true },
    { label: 'Total', money: true },
  ];

  /* THE BUS'S FUEL CARD RIDES IN ONE ENVELOPE, the first driver's, and stays
     with the bus through a relief. So that copy alone carries the card: its
     requirement, and its number on the tally's line. A co-driver's or a
     relief's copy says nothing about a card. A blank envelope, with nobody on
     it, keeps both for the pen. */
  const hasCard = trip => needsOf(trip).some(n => n.id === 'fuelCard');
  const carriesCard = (trip, seat) => !!seat && (seat.role || 'driver') === 'driver' && hasCard(trip);

  // Each card line on the sheet and the way to save it now, for a print that starts mid-pause.
  const cardLines = new WeakMap();
  // The card's number, written on the bus's row of the trip. Says how it went, and whether it did.
  async function saveCard(assignment, text) {
    const number = String(text ?? '').trim() || null;
    if (!assignment?.id || number === (assignment.fuel_card_number ?? null)) return true;
    const client = window.Rux?.account?.client;
    if (!client) { flash('Not connected, so the fuel card was not saved.', true); return false; }
    const { error } = await client.from('trip_assignments').update({ fuel_card_number: number }).eq('id', assignment.id);
    if (error) { flash(`The fuel card did not save. ${error.message}`, true); return false; }
    assignment.fuel_card_number = number;
    flash(number ? `Fuel card ${number} saved.` : 'Fuel card cleared.');
    return true;
  }

  function envelopeTally(trip, assignment, seat) {
    const grid = el('div', 'scheduler-envelope__tally');
    for (const line of TALLY) {
      const node = el('div', 'scheduler-envelope__tally-line');
      node.appendChild(el('span', 'scheduler-envelope__tally-label', line.label));
      // Whatever a line answers with is pushed to the end of it, so the boxes
      // and the dollar signs stand in columns down the block rather than
      // following labels of every length.
      const fill = el('span', 'scheduler-envelope__tally-fill');
      if (line.card && assignment?.id && carriesCard(trip, seat)) {
        fill.classList.add('scheduler-envelope__card');
        fill.dataset.name = 'Fuel card number';
        fill.textContent = assignment.fuel_card_number || '';
        /* Typed on the sheet and kept as it is typed: a pause saves it, and so
           does leaving the line, so a number typed and printed straight away
           is on the bus before the dialog opens. */
        let pause = null;
        const keep = () => { clearTimeout(pause); return saveCard(assignment, fill.textContent); };
        cardLines.set(fill, keep);
        fill.addEventListener('input', () => { clearTimeout(pause); pause = setTimeout(keep, 700); });
        fill.addEventListener('blur', () => void keep());
        fill.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); fill.blur(); } });
      }
      node.appendChild(fill);
      if (line.choices) {
        for (const choice of line.choices) {
          const opt = el('span', 'scheduler-envelope__choice');
          opt.appendChild(el('span', 'scheduler-envelope__box'));
          opt.appendChild(document.createTextNode(choice));
          node.appendChild(opt);
        }
      } else if (line.money) {
        node.appendChild(el('span', 'scheduler-envelope__tally-label', '$'));
        node.appendChild(el('span', 'scheduler-envelope__tally-money'));
      }
      grid.appendChild(node);
    }
    return grid;
  }

  /* WHAT THE TRIP NEEDS, in the box at the foot of the envelope -- the space
     the office used to write these into by hand. What dispatch knows is
     printed there now, and the room under it is for whatever is added on the
     day. Each one is a label, not a tick box: the ELD and card lines above are
     real boxes for the driver's pen, and an empty square beside "56
     passengers" would read there as "not needed".

     The one note written to this driver goes in the same box, under them and
     set apart by weight: it is the only other thing said in prose to the
     person holding the envelope. */
  function envelopeNeeds(trip, seat) {
    const box = el('div', 'scheduler-envelope__reqs');
    /* A part-time driver's copy adds the hours-of-service record they sign,
       which the board asks for on their bus. It is theirs alone, so the other
       seats' copies leave it off. */
    const needs = [...needsOf(trip).filter(n => n.id !== 'fuelCard' || !seat || carriesCard(trip, seat)),
      ...(seat?.drivers?.employment_type === 'part-time'
      ? [{ id: 'hos', label: 'Hours of service', icon: '#i-time' }] : [])];
    // The label names what is under it. A requirement is something the driver
    // must do, and calling it a note demotes it; but an empty box headed
    // "requirements" reads as a form that ran out, and the hand that writes
    // in it is writing a note. A driver holds one envelope, never both.
    box.appendChild(el('span', 'scheduler-envelope__label',
      needs.length ? 'Requirements' : 'Notes'));

    if (needs.length) {
      const list = el('div', 'scheduler-envelope__needs');
      for (const need of needs) {
        const item = el('div', 'scheduler-envelope__need');
        item.appendChild(needMark(need));
        item.appendChild(el('span', null, need.label));
        list.appendChild(item);
      }
      box.appendChild(list);
    }

    const instruction = String(seat?.instructions || '').trim();
    if (instruction) box.appendChild(el('p', 'scheduler-envelope__note', instruction));
    return box;
  }

  // The drawing, or the initial in its place, so every requirement in the list
  // starts at the same point whether Carbon has a glyph for it or not.
  function needMark(need) {
    if (!need.icon) {
      return el('span', 'scheduler-envelope__need-letter', String(need.label).trim().charAt(0));
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'scheduler-envelope__need-icon');
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', need.icon);
    svg.appendChild(use);
    return svg;
  }

  // The multi-stop layout's log, in place of the destination line. It is a
  // shape, not a customer, so it is named for what it does.
  function envelopeLog() {
    const table = el('table', 'scheduler-envelope__log');
    const head = el('thead');
    const headRow = el('tr');
    for (const label of ['Location', 'Time in', 'Time out', 'Odometer']) {
      headRow.appendChild(el('th', null, label));
    }
    head.appendChild(headRow);
    table.appendChild(head);
    const body = el('tbody');
    for (let r = 0; r < 8; r++) {
      const bodyRow = el('tr');
      for (let c = 0; c < 4; c++) bodyRow.appendChild(el('td'));
      body.appendChild(bodyRow);
    }
    table.appendChild(body);
    return table;
  }

  /* One copy. `layout` is 'standard' or 'multi-stop', chosen in the toolbar
     rather than guessed from the trip: which form the office uses is an
     arrangement with the customer, not something the data says. */
  function envelope(subject, layout) {
    const { trip, assignment, leg, seat } = subject;
    const card = el('article', 'scheduler-form scheduler-envelope');
    card.dataset.layout = layout === 'multi-stop' ? 'multi-stop' : 'standard';
    card.appendChild(envelopeHead(trip, leg));

    /* THE FIELDS ARE ONE BORDERED TABLE, as the form in use is drawn. A box
       tells a driver where to write; a rule under a whole row does not, and an
       empty field between two rules reads as nothing rather than as a space
       for an answer. */
    const [contact, backup] = contactsOf(trip, leg);
    const table = el('div', 'scheduler-envelope__table');
    const contactRows = () => {
      table.appendChild(row(cell('Contact', contact.name), cell('Phone', contact.phone)));
      if (backup) table.appendChild(row(cell('Backup', backup.name), cell('Phone', backup.phone)));
    };
    table.appendChild(envelopeSchedule(trip, assignment, leg, seat));

    if (card.dataset.layout === 'multi-stop') {
      contactRows();
      card.appendChild(table);
      card.appendChild(envelopeLog());
      card.appendChild(envelopeNeeds(trip, seat));
      card.appendChild(envelopeTally(trip, assignment, seat));
      return card;
    }

    table.appendChild(row(cell('Destination', trip.destination || '')));
    contactRows();
    // Last in the table, because it is the one row filled in after the trip.
    table.appendChild(row(
      cell('Starting odometer', '', true),
      cell('Ending odometer', '', true),
    ));
    card.appendChild(table);
    card.appendChild(envelopeTally(trip, assignment, seat));
    card.appendChild(envelopeNeeds(trip, seat));
    return card;
  }

  /* ── The hours-of-service record ──────────────────────────────────────────
     What a driver who is new to the company, or drives for it now and then,
     signs before a trip: the hours on duty on each of the seven days before
     it, and when the last shift ended. It prints the driver's full name, as
     the record is under it, the seven dates in order, the oldest first and
     the day before the leg starts last, and the leg's first day beside the
     signature, the day it is signed. Each day the driver was on duty for the
     company carries its hours; the rest, the total, the time released and the
     signature are the driver's to write, since the last shift may have been
     for someone else.

     IT TAKES THE TOP HALF OF A LETTER SHEET and leaves the rest white, which
     is the half the office kept when it printed the form two to a page. */

  const HOS_DAYS = 7;

  /* THE HOURS THE COMPANY KNOWS: each driver's days on duty from their
     Samsara log, `driver_duty_days`, which the nightly run keeps, read for
     the copies on the sheet before they are drawn. A day with none stays
     blank, not 0, since a driver who works now and then also writes the hours
     worked for anyone else, and so do the total and the time released. Keyed
     by driver, then day. */
  const dutyDays = new Map();
  async function readDutyDays(client, copies) {
    const asked = copies.filter(c => c.seat?.driver_id && legStart(c.trip, c.leg));
    if (!asked.length) return;
    const starts = asked.map(c => legStart(c.trip, c.leg)).sort();
    const { data, error } = await client.from('driver_duty_days')
      .select('driver_id,day,on_duty_minutes')
      .in('driver_id', [...new Set(asked.map(c => c.seat.driver_id))])
      .gte('day', dayShift(starts[0], -HOS_DAYS)).lt('day', starts.at(-1));
    // A form that cannot read them prints its lines blank, as it did before there were any.
    if (error) return;
    for (const row of data || []) {
      if (!dutyDays.has(row.driver_id)) dutyDays.set(row.driver_id, new Map());
      dutyDays.get(row.driver_id).set(row.day, row);
    }
  }
  // Minutes on duty as the form's line reads them: 8 h 30 min.
  const dutyWords = minutes => {
    const h = Math.floor(minutes / 60), m = minutes % 60;
    return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ') || '0 min';
  };

  // A line to write on, holding what the form already knows, if anything.
  const hosFill = (name, value) => {
    const node = el('span', 'scheduler-hos__fill', value || '');
    node.dataset.name = name;
    return node;
  };

  // A label and its line, on one row.
  const hosField = (label, name, value, cls) => {
    const node = el('p', `scheduler-hos__field${cls ? ` ${cls}` : ''}`);
    node.append(el('span', 'scheduler-hos__label', label), hosFill(name, value));
    return node;
  };

  function hoursOfService(subject) {
    const { trip, leg, seat } = subject;
    const start = legStart(trip, leg);
    const card = el('article', 'scheduler-form scheduler-hos');
    const half = el('div', 'scheduler-hos__half');
    card.appendChild(half);

    const head = el('header', 'scheduler-hos__head');
    const logo = el('img', 'scheduler-hos__logo');
    logo.src = '/scheduler/brand/logo.svg';
    logo.alt = 'Escamilla Tour Buses';
    const words = el('div', 'scheduler-hos__head-words');
    words.append(
      el('h2', 'scheduler-hos__title', 'Hours-of-service record for first time or intermittent drivers'),
      el('p', 'scheduler-hos__line', `${COMPANY.address} · Ph. ${COMPANY.phones}`),
    );
    head.append(logo, words);
    half.appendChild(head);

    const driver = String(seat?.drivers?.name || nameOf(seat)).trim();
    half.appendChild(hosField('Driver name:', 'Driver name', driver, 'scheduler-hos__driver'));

    const box = el('div', 'scheduler-hos__box');
    const body = el('div', 'scheduler-hos__body');

    const told = el('div', 'scheduler-hos__instructions');
    told.appendChild(el('p', 'scheduler-hos__instructions-title', 'Instructions: Fill out and sign this form to show:'));
    const list = el('ul', 'scheduler-hos__instructions-list');
    list.append(
      el('li', null, 'Total hours on duty (including driving) for each of the last 7 days.'),
      el('li', null, 'The time your last shift ended before starting work today.'),
    );
    told.appendChild(list);

    const table = el('table', 'scheduler-hos__days');
    const headRow = el('tr');
    for (const name of ['Day', 'Date', 'Time on duty']) headRow.appendChild(el('th', null, name));
    table.appendChild(el('thead')).appendChild(headRow);
    const rows = el('tbody');
    const known = dutyDays.get(seat?.driver_id) ?? new Map();
    for (let day = 1; day <= HOS_DAYS; day++) {
      const tr = el('tr');
      const th = el('th', null, String(day));
      th.scope = 'row';
      const on = start ? dayShift(start, day - HOS_DAYS - 1) : null;
      const worked = on ? known.get(on) : null;
      const date = el('td');
      date.appendChild(hosFill(`Date, day ${day}`, on ? mdy(on) : ''));
      const hours = el('td');
      hours.appendChild(hosFill(`Time on duty, day ${day}`, worked ? dutyWords(worked.on_duty_minutes) : ''));
      tr.append(th, date, hours);
      rows.appendChild(tr);
    }
    table.appendChild(rows);
    body.append(told, table);
    box.appendChild(body);

    const totals = el('div', 'scheduler-hos__totals');
    totals.append(
      hosField('Add the total time on duty for the last 7 days:', 'Total time on duty, last 7 days', ''),
      hosField('Time released from duty on the last workday:', 'Time released from duty', ''),
    );
    box.appendChild(totals);

    box.appendChild(el('p', 'scheduler-hos__certify',
      'I hereby certify that the information contained herein is true to the best of my knowledge and belief.'));

    // The driver's, written when they sign, on the day the leg starts.
    const sign = el('div', 'scheduler-hos__sign');
    sign.append(
      hosField('Signature:', 'Signature', ''),
      hosField('Date & time:', 'Date and time', start ? mdy(start) : ''),
    );
    box.appendChild(sign);
    half.appendChild(box);
    return card;
  }

  /* One copy per filled seat, told apart as the envelope's are: the bus, the
     leg where it is the way back, the seat and the driver's full name. The
     board's panel heads the copy on screen by the driver's short name alone,
     the board's, so the pick fits its toolbar at the panel's standard width
     beside the layout and Print; its list of copies keeps the rest. */
  const seatDriverName = subject => String(subject.seat?.drivers?.name || nameOf(subject.seat)).trim() || null;
  const seatCopyName = subject => [
    subject.assignment?.buses?.number != null ? String(subject.assignment.buses.number) : null,
    isReturn(subject.trip, subject.leg) ? 'Return' : null,
    roleName(subject.seat?.role),
    seatDriverName(subject),
  ].filter(Boolean).join(' · ');
  const seatCopyHead = subject => nameOf(subject.seat) || seatCopyName(subject);

  /* ── The driver itinerary ─────────────────────────────────────────────────
     The office's clean copy of the plan for the day: where the bus goes, when,
     and what happens there, on the company's own head and in one shape
     whoever the customer is. The customer's own itinerary is a different
     thing -- it arrives as a PDF, a text message or a photograph and is filed
     against the trip unchanged. This is what the driver carries.

     EVERY FIELD CAN BE TYPED INTO, on a filled copy as on a blank one. The
     envelope prints what dispatch knows and dispatch is right; this prints
     what the customer sent, which is the thing being tidied, so autofill is a
     head start rather than a lock. What is typed is on the page and nowhere
     else: it prints, and it is gone when the page closes. A line worth
     keeping belongs upstream, in the stop's own `label` or the seat's
     instructions, both of which already print.

     AND IT WORKS NOTHING OUT. Miles and drive are columns on the stop. It
     carries no tight-leg warnings and no duty-hours-by-day footer, which
     need arithmetic this app does not do. */

  const LEGS = ['outbound', 'return'];
  const legName = (trip, leg) => (isReturn(trip, leg) ? 'Return' : 'Outbound');
  /* The sheet's name in its head, a Trip sheet for the drivers and a
     Worksheet for the Detailed layout, the office's proof of the miles and
     hours the price stands on, saying whose sheet it is where a trip prints
     more than one on a day or a split: a split of two legs names its
     Drop-off and Pickup, as the Files tab names the two, and a leg of more
     than one route names the route, as the list of copies does, so "Route 2
     trip sheet" or "Pickup Route 2 worksheet", the route's name as the
     office typed it. Any other leg's sheet is told apart by its date. */
  const sheetName = (trip, leg, detailed = false) => {
    const row = legRow(trip, leg);
    const split = !!row && SHAPE.isSplit(trip) && SHAPE.legsOf(trip).length === 2
      ? (SHAPE.isPickup(trip, row.id) ? 'Pickup' : 'Drop-off') : null;
    const route = routeName(trip, leg);
    const word = detailed ? 'worksheet' : 'trip sheet';
    return [split, route, split || route ? word : word[0].toUpperCase() + word.slice(1)].filter(Boolean).join(' ');
  };

  /* A leg by its days, "Mon, Nov 2" or "Fri, Nov 20 – Sun, Nov 22", which is
     how the list of copies tells legs apart: a trip of many legs has many
     outbound ones. A blank form's leg has no day and keeps its word. */
  const legDays = (trip, leg) => {
    const from = legStart(trip, leg);
    const to = legEnd(trip, leg);
    const a = partsOf(from);
    if (!a) return legName(trip, leg);
    const b = to && to !== from ? partsOf(to) : null;
    const day = p => `${p.weekday}, ${p.month} ${p.day}`;
    return b ? `${day(a)} – ${day(b)}` : day(a);
  };

  // The legs a trip has, by their keys, which is the list of copies.
  const legsOf = SHAPE.keysWithStops;

  /* The itinerary's copies: each leg, and on a leg of more than one route
     each route with stops, by its id, so every group's drivers have their
     own sheet. */
  const copiesOf = trip => legsOf(trip).flatMap(leg => {
    const routes = legRow(trip, leg)?.routes ?? [];
    if (routes.length < 2) return [leg];
    const own = routes.filter(r => (trip.trip_stops || []).some(s => s.route_id === r.id)).map(r => r.id);
    return own.length ? own : [leg];
  });
  // A copy's name in the list of copies: its leg's days, and its route's name on a leg of more than one.
  const copyDays = (trip, key) => [legDays(trip, key), routeName(trip, key)].filter(Boolean).join(', ');

  /* A STOP'S TIMES, labelled by what the driver needs from that row rather
     than by the column they are kept in.

     `depart_prev` is the departure from the stop BEFORE, kept on the row it
     leads to, so a stop's own departure is the next row's -- which is why
     every row here is drawn with the one after it in hand. A sleeper is the
     exception the Route tab's model makes: there the pair is the rest itself,
     `depart_prev` when it starts and `arrive` when it ends, and the bus rolls
     at the following row's `depart_prev`.

     There is no report time. Nothing on `trip_stops` holds it, and a form
     does not compute. */
  /* `day` is the row's own date. A departure on another day, the morning after
     a night at a hotel or the end of a stay of nights, carries its weekday; a
     stop left the moment it is reached, a drop-off, prints its arrival alone. */
  /* Each time's fourth part says whether it is the office's estimate, kept
     beside the time on the row that holds it. */
  function itineraryTimes(stop, next, day) {
    const leaveDay = next?.depart_prev_date || null;
    const after = next?.depart_prev || null;
    const afterDay = after && leaveDay && day && leaveDay !== day ? leaveDay : null;
    const afterEst = !!next?.depart_prev_estimated;
    if (stop.type === 'sleeper') return [['Rest', stop.depart_prev], ['Up', stop.arrive], ['Dep', after, afterDay, afterEst]];
    if (stop.type === 'pickup') return [['Spot', stop.spot, null, !!stop.spot_estimated], ['Dep', after, afterDay, afterEst]];
    const same = stop.arrive && after && String(stop.arrive).slice(0, 5) === String(after).slice(0, 5) && !afterDay;
    const arr = ['Arr', stop.arrive, null, !!stop.arrive_estimated];
    return same ? [arr] : [arr, ['Dep', after, afterDay, afterEst]];
  }

  const ITINERARY_TITLE = {
    pickup: 'Pickup',
    stop: 'Stop',
    sleeper: 'Rest',
  };

  /* A `day` row is the itinerary's own day divider, and its `label` is the
     day: an ISO date where an older import had one, free text where the
     customer wrote "Day 1". Its `name` is a marker and never printed. */
  const dayName = label => {
    const day = weekdayOf(label);
    const at = partsOf(label);
    return day ? `${day}, ${at.month} ${at.day}` : String(label || '').trim();
  };

  /* An estimated time reads "about 9:30 PM" on the driver's sheet, which the
     driver plans the day around, and "~9:30 PM est." on the office's Detailed one. */
  const timeCell = (lines, detailed = false) => {
    const td = el('td', 'scheduler-driver-itinerary__time scheduler-driver-itinerary__typed');
    for (const [label, time, day, est] of lines) {
      if (!time) continue;
      const at = el('span', 'scheduler-driver-itinerary__at');
      at.appendChild(el('span', 'scheduler-driver-itinerary__at-label', label));
      at.appendChild(document.createTextNode(!est ? clock(time) : detailed ? `~${clock(time)} est.` : `about ${clock(time)}`));
      if (day) at.appendChild(el('span', 'scheduler-driver-itinerary__at-day', weekdayOf(day).slice(0, 3)));
      td.appendChild(at);
    }
    return td;
  };

  const textCell = (cls, text) =>
    el('td', `scheduler-driver-itinerary__${cls} scheduler-driver-itinerary__typed`, text || '');

  /* THE LEG INTO THIS STOP, under its name: the miles and the drive the Route
     tab worked out and wrote on the row, headed Drive so they read as the way
     here rather than a fact about the place. The pickup's is the drive from
     the yard, and says so, since on a split trip's pickup leg it is the
     longest of the day. */
  function locationCell(stop, wait = null) {
    const td = textCell('loc', stop.name || ITINERARY_TITLE[stop.type] || '');
    const words = [milesWords(stop.miles), driveWords(stop.drive)].filter(Boolean).join(' · ');
    const head = stop.type === 'pickup' ? 'Drive from yard' : stop.type === 'return' ? 'Drive to yard' : 'Drive';
    if (words) td.appendChild(el('span', 'scheduler-driver-itinerary__leg', `${head} ${words}`));
    if (wait) td.appendChild(el('span', 'scheduler-driver-itinerary__leg scheduler-driver-itinerary__wait', wait));
    return td;
  }

  /* The street on one line and the city, state and ZIP on the next, so no
     ZIP is left alone on a line and every row's address has one shape. An
     address of two parts or fewer has no street and stays on one line. */
  function addressLines(text) {
    const parts = shortAddress(text).split(', ').filter(Boolean);
    if (parts.length < 3) return parts.join(', ');
    return `${parts.slice(0, -2).join(', ')}\n${parts.slice(-2).join(', ')}`;
  }

  /* One line of the table: when, where and the address. `late` names the day
     of a time past midnight on a one-day leg, by the time's label. */
  function itineraryRow(stop, next, day = null, wait = null, late = null, detailed = false) {
    const tr = el('tr');
    tr.appendChild(timeCell(itineraryTimes(stop, next, day)
      .map(([label, time, on, est]) => [label, time, on || late?.get(label) || null, est]), detailed));
    tr.appendChild(locationCell(stop, wait));
    tr.appendChild(textCell('addr', addressLines(stop.address)));
    return tr;
  }

  /* THE YARD, AT EITHER END OF A DETAILED SHEET: when the bus leaves it and
     when it is back, with the drive home under the name, which the sheet the
     driver gets leaves off. The yard is named from the leg's `return` row,
     where the Route tab keeps it. A time on another day than the row's
     carries that day, as a stop's departure does. */
  function yardRow(label, time, onDay, day, back) {
    const tr = el('tr', 'scheduler-driver-itinerary__yard');
    tr.appendChild(timeCell([[label, time, onDay && day && onDay !== day ? onDay : null]]));
    const place = { type: label === 'Dep' ? 'yard' : 'return', name: back?.name || 'Yard',
      miles: label === 'Dep' ? null : back?.miles, drive: label === 'Dep' ? null : back?.drive };
    tr.appendChild(locationCell(place));
    tr.appendChild(textCell('addr', addressLines(back?.address || COMPANY.address)));
    return tr;
  }

  // A wait as the Route tab counts it: how long, and whether it is on duty.
  const DWELL_WORDS = { on: 'On duty', off: 'Off duty', sleeper: 'Sleeper berth' };
  const waitWords = (minutes, dwell) => (minutes
    ? `Waits ${window.SchedulerRouteFigures.hm(minutes)} · ${DWELL_WORDS[dwell] || DWELL_WORDS.on}` : null);

  /* THE LEG'S FIGURES, from route-figures.js, the Route tab's own sum: when
     the bus leaves the yard, is spotted and is back, which the yard and
     pickup rows carry, then each day's Miles, Drive, On duty and Less rest
     on that day's heading, the leg's own on a leg of one day. No total of
     the days is printed: hours are a day's, and the miles a trip is priced
     on are in its price. Nothing on the sheet is added up here. */
  function dayRow(fig, day, headed) {
    /* A day after the last with a row is that row's: the bus came back the
       night before, and the morning's rows are the last day's drive home. It
       carries the figures only when the last day had no heading of its own
       to carry them. A leg of one day has one set of figures, its total. */
    const last = fig?.days ? fig.dates.at(-1) : null;
    const at = !last ? -1 : day > last ? (headed.has(last) ? -1 : fig.dates.length - 1) : fig.dates.indexOf(day);
    return !fig ? null : !fig.days ? fig.total : at >= 0 ? fig.each[at] : null;
  }
  /* WHO DRIVES WHAT THAT DAY, once a relief drives any of it: a line a
     person under the day's figures, the driver first, `Driver · 565 mi ·
     10 h 28 drive · 11 h 40 on duty`, then `Relief 1 · 46 mi · 1 h 10 drive
     · 2 h 35 on duty`, as route-figures.js shares the day out by the Route
     tab's marks, with less rest where it differs, as the day's own line
     says it. On a route of more than one vehicle each line names its
     vehicle first. */
  function crewWords(c, vehicleOf, many) {
    const hm = window.SchedulerRouteFigures.hm;
    return (c?.crews ?? []).flatMap(({ vehicle, crew }) => crew.map(p => [
      many ? vehicleOf(vehicle) : null,
      p.relief == null ? 'Driver' : `Relief ${p.relief}`,
      p.miles ? `${Math.round(p.miles)} mi` : null,
      p.drive != null ? `${hm(p.drive)} drive` : null,
      p.span ? `${hm(p.span)} on duty` : null,
      p.span && p.rest ? `${hm(p.span - p.rest)} less rest` : null,
    ].filter(Boolean).join(' · ')));
  }
  function dayWords(c) {
    if (!c) return '';
    const [miles, drive, onDuty, lessRest] = c;
    return [
      c.miles ? `${miles} mi` : null,
      drive !== '—' ? `${drive} drive` : null,
      c.status ? `on duty ${c.status.toLowerCase()}` : onDuty !== '—' ? `${onDuty} on duty` : null,
      !c.status && lessRest !== '—' && lessRest !== onDuty ? `${lessRest} less rest` : null,
    ].filter(Boolean).join(' · ');
  }

  /* THE LEG'S PRICE, the Billing tab's quote lines as they were saved: the
     bus rental with the miles, mileage rate and dead miles it was priced on,
     then each line added to it, a second driver, a relief driver, the hotel,
     a discount, and the total. A drop-off and pickup prints the leg's lines
     and the lines of the whole trip, with the trip's total under its own.
     Nothing is priced here: a typed price only says what the calculator
     makes it, where the two differ, as Billing does. A rental priced on
     other miles than the route has now says so, since the price moves with
     the itinerary. Dead miles taken off as a discount are that line's to
     say, so the rental above it says nothing of them.

     A LINE IS NAMED AND FIGURED AS THE QUOTE PRINTS IT, the item the Billing
     tab saved and the amount in the quote's two places, so the sheet filed
     behind the quote reads Coach Rental and -560.00 where the quote does: a
     rental by what it rents, as `saved-quote.js` names it, and any other
     line by the item the Billing tab saved; a line saved with no item takes
     its kind's name. The totals stand under
     the lines in the quote's box, this sheet's on the grey. */
  const LINE_NAMES = { rental: 'Vehicle rental', second_driver: 'Second driver', relief: 'Relief driver',
    discount: 'Discount', hotel: 'Hotel', card_fee: 'Card fee', other: 'Other' };
  const isDeadDiscount = l => l.kind === 'discount' && /dead miles/i.test(l.description || '');
  const usd = n => `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US',
    { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  const miles = n => `${Math.round(n).toLocaleString('en-US')} mi`;
  /* What a line is priced on, fact by fact between dots, each fact held to
     one line by no-break spaces, so a fold falls after a dot and never
     between a figure and its unit. */
  const facts = parts => parts.filter(Boolean).map(part => part.replace(/ /g, '\u00A0')).join(' · ');

  function detailedPrice(subject, fig, model) {
    const { trip, leg } = subject;
    const split = trip.trip_type === 'dropoff_pickup';
    const saved = (trip.trip_quote_lines || []).slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const lines = split ? saved.filter(l => !l.leg || l.leg === wordOf(trip, leg)) : saved;
    const quoted = num(trip.quoted_price);
    if (!lines.length && !quoted) return null;

    const t = el('table', 'scheduler-driver-itinerary__table scheduler-driver-itinerary__price');
    t.appendChild(el('caption', 'rux--visually-hidden', 'Price'));
    const cols = el('colgroup');
    for (let i = 0; i < 3; i += 1) cols.appendChild(el('col'));
    t.appendChild(cols);
    const head = el('thead');
    const hr = el('tr');
    for (const label of ['Price', 'Priced on', 'Amount']) {
      const th = el('th', null, label);
      th.scope = 'col';
      hr.appendChild(th);
    }
    head.appendChild(hr);
    const body = el('tbody');
    // A cell of a line over a quieter one, as a stop's name sits over its drive.
    const twoLines = (top, under) => {
      const td = el('td', null, top || '');
      if (under) td.appendChild(el('span', 'scheduler-driver-itinerary__leg', under));
      return td;
    };
    const priceRow = (name, note, basis, count, amount) => {
      const tr = el('tr');
      tr.append(twoLines(name, note), twoLines(basis, count), el('td', null, amount));
      body.appendChild(tr);
    };

    const routeMiles = num(fig?.total?.miles);
    const oneLeg = !split || legsOf(trip).length === 1;
    /* The days a rental is priced on, the leg's on a drop-off and pickup and
       the trip's otherwise, as the calculator counts them: a long trip's
       extra days are part of its price beside the miles. */
    const from = legRow(trip, leg) ? legStart(trip, leg) : split && leg === 'return' ? trip.return_start_date : trip.start_date;
    const to = (legRow(trip, leg) ? legEnd(trip, leg) : split && leg === 'return' ? trip.return_end_date : trip.end_date) || from;
    const dayCount = from && to ? Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1) : null;
    const deadDiscounted = lines.some(isDeadDiscount);
    /* What the calculator makes a typed line, on what Billing would price it
       from: the leg's miles a day, its days, and for a rental its rate and
       its dead miles, the route's unless other dead miles were typed. A line
       of the whole trip on a drop-off and pickup is priced on no one leg. */
    const QL = window.SchedulerQuoteLines;
    const whole = Math.round(fig?.legMiles > 0 ? fig.legMiles : (!split && num(trip.est_miles)) || 0);
    const perDay = QL ? QL.milesADay(fig?.dayMiles, whole, dayCount) : null;
    const routeDead = Math.round(((num(model?.out?.[1]) ?? 0) + (num(model?.home?.[1]) ?? 0)) * 100) / 100;
    // A rental the customer drives has no calculator figure, since no rate prices it.
    const crewHere = (trip.crew || []).filter(a => onLeg(trip, leg, a));
    const selfDrive = crewHere.length > 0 && crewHere.every(a => a.self_drive === true);
    const pricedHere = l => l.kind === 'relief' || (split ? l.leg === wordOf(trip, leg) : wordOf(trip, leg) === 'outbound');
    const calculated = l => {
      // A typed card fee beside the fee on the other lines printed.
      if (l.kind === 'card_fee') {
        const base = lines.reduce((n, o) => (o.kind === 'card_fee' ? n : n + (num(o.amount) ?? (num(o.cost) ?? 0) * (num(o.quantity) ?? 1))), 0);
        return QL && l.cost_typed ? QL.calculated('card_fee', { base: Math.round(base * 100) / 100 }) : null;
      }
      if (!QL?.priced(l.kind) || !l.cost_typed || !pricedHere(l)) return null;
      const saved = num(l.dead_miles) ?? 0;
      const dead = saved > 0 ? (Math.round(saved) !== Math.round(routeDead) ? saved : routeDead) : 0;
      return QL.calculated(l.kind, { perDay, days: dayCount, dead, rate: num(l.rate) ?? startingRate(trip), selfDrive }, quoteRules.named);
    };
    for (const l of lines) {
      const qty = num(l.quantity);
      const cost = num(l.cost);
      const amount = num(l.amount) ?? (cost === null ? null : (qty ?? 1) * cost);
      const kind = LINE_NAMES[l.kind] ? l.kind : 'other';
      const name = isDeadDiscount(l) ? 'Dead miles discount'
        : kind === 'rental' ? SAVED()?.lines(trip).find(q => q.id != null && q.id === l.id)?.item || LINE_NAMES.rental
          : l.item || LINE_NAMES[kind];
      const note = split && !l.leg ? 'Whole trip' : kind === 'other' ? l.description || '' : '';
      let basis = '';
      if (kind === 'rental') {
        /* A typed price saved before its line kept miles names the miles the
           calculator prices it on, the ones its figure beside it is worked out from. */
        const m = num(l.miles) ?? (l.cost_typed && pricedHere(l) && whole > 0 ? whole : null);
        const rate = num(l.rate);
        const dead = num(l.dead_miles) ?? 0;
        // A typed price came from neither rate, so it names neither.
        const local = m !== null && quoteRules.localUnder !== null && m < quoteRules.localUnder;
        basis = facts([
          m === null ? null : miles(m),
          m === null || dayCount === null ? null : `${dayCount} ${dayCount === 1 ? 'day' : 'days'}`,
          l.cost_typed ? null : local ? 'local day rate'
            : rate === null ? null : `at $${rate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mi`,
          m === null || (deadDiscounted && !dead) ? null : dead > 0 ? `${miles(dead)} dead` : 'no dead miles',
          l.cost_typed ? 'price typed' : null,
          m !== null && routeMiles !== null && oneLeg && Math.round(m) !== Math.round(routeMiles)
            ? `route now ${miles(routeMiles)}` : null,
        ]) || 'Price typed';
      }
      const unit = kind === 'rental' ? vehicleWord(qty)
        : kind === 'second_driver' || kind === 'relief' ? (qty === 1 ? 'driver' : 'drivers') : null;
      const calc = calculated(l);
      const count = facts([cost === null ? 'No cost yet'
        : qty !== null && (qty !== 1 || unit) ? `${qty}${unit ? ` ${unit}` : ''} × ${usd(cost)}` : null,
      calc !== null && calc !== cost ? `calculator ${usd(calc)}` : null]) || null;
      // A line priced on nothing the sheet can name, a discount or a hotel at
      // one price, says what the quote's Description says of it.
      const said = kind === 'rental' || kind === 'other' || isDeadDiscount(l) ? '' : l.description || '';
      priceRow(name, note, basis || count || said, basis ? count : null, amount === null ? '—' : money(amount) || '0.00');
    }
    if (!lines.length) priceRow('Quoted price', 'No quote lines', '', null, money(quoted));

    // The total of the lines printed; on a split leg, the trip's too.
    const sum = lines.reduce((n, l) => n + (num(l.amount) ?? (num(l.cost) ?? 0) * (num(l.quantity) ?? 1)), 0);
    const total = lines.length ? Math.round(sum * 100) / 100 : quoted;
    t.append(head, body);
    const sums = el('div', 'scheduler-customer-quote__sums');
    const sumRow = (label, amount, own) => {
      const row = el('p', `scheduler-customer-quote__sum${own ? ' scheduler-customer-quote__sum--total' : ''}`);
      row.append(el('span', null, label), el('span', own ? 'scheduler-customer-quote__total-value' : null, usd(amount)));
      sums.appendChild(row);
    };
    // The lines' own total stands last, under the amounts it adds up.
    if (split && quoted !== null && quoted !== total) sumRow('Trip total', quoted, false);
    sumRow(split ? `${legName(trip, leg)} total` : 'Total', total, true);
    const under = el('div', 'scheduler-customer-quote__under');
    under.appendChild(sums);
    // The lines and their total are one block, which a fold never parts.
    const priced = el('div', 'scheduler-driver-itinerary__priced');
    priced.append(t, under);
    return priced;
  }

  /* A row with nothing in it, for the Add a row button and for a blank form.
     It has no type either, so the Location column stays empty rather than
     naming what the row would have been. */
  const blankRow = () => itineraryRow({}, null);

  /* THE APP BAR ON PAPER, the driver's sheet's head: the logo's one-line
     wordmark and the form's name past a rule on the left, the days the trip
     runs on the right, at the screen header's height and type. Under it,
     across the full width so a long one keeps to one line, where the group
     is going. Both trip lines can be typed over like any other line of the
     form. No address or phones: the sheet goes to the company's own driver,
     who has both. */
  function itineraryHead(subject) {
    const { trip, leg } = subject;
    const start = legStart(trip, leg);
    const end = legEnd(trip, leg);
    const typed = (cls, name, value) => {
      const node = el('span', `scheduler-driver-itinerary__${cls} scheduler-driver-itinerary__typed`, value || '');
      node.dataset.name = name;
      return node;
    };
    const head = el('header', 'scheduler-driver-itinerary__head');
    const brand = el('div', 'scheduler-driver-itinerary__brand');
    // The logo drawing with its TOUR BUSES line cut off, as the header shows it.
    const mark = el('span', 'scheduler-driver-itinerary__mark');
    const logo = el('img', 'scheduler-driver-itinerary__logo');
    logo.src = '/scheduler/brand/logo.svg';
    logo.alt = 'Escamilla Tour Buses';
    mark.appendChild(logo);
    brand.appendChild(mark);
    brand.appendChild(el('h2', 'scheduler-driver-itinerary__name', sheetName(trip, leg)));
    // The trip's number, under the label the quote and the office's sheet give it.
    if (trip.trip_ref) brand.appendChild(el('span', 'scheduler-driver-itinerary__ref', `${QUOTE_REF} ${trip.trip_ref}`));
    head.appendChild(brand);
    head.appendChild(typed('dates', 'Date', start ? dateWords(start, end) : ''));

    const where = el('div', 'scheduler-driver-itinerary__where');
    where.appendChild(destinationWords(typed('destination', 'Destination', ''), trip));
    const frag = document.createDocumentFragment();
    frag.append(head, where);
    return frag;
  }

  /* A note the office wrote in brackets after the place, "(Fiesta Texas)",
     is printed smaller, so the place is what the eye lands on. */
  function destinationWords(node, trip) {
    const text = String(trip.destination || '').trim();
    const note = /^(.*?\S)\s*(\(.*\))$/.exec(text);
    if (note) {
      node.append(`${note[1]} `);
      node.appendChild(el('span', 'scheduler-driver-itinerary__note', note[2]));
    } else node.textContent = text;
    return node;
  }


  const headField = (label, value) => {
    const node = el('div', 'scheduler-driver-itinerary__field');
    node.appendChild(el('dt', 'scheduler-driver-itinerary__label', label));
    node.appendChild(el('dd',
      'scheduler-driver-itinerary__value scheduler-driver-itinerary__typed', value || ''));
    return node;
  };

  // A partner's coach and its driver, as a covered bus's sheet names them.
  const partnerWords = covered => [covered.partner?.name, covered.partner_vehicle,
    covered.partner_driver ? [covered.partner_driver.name, covered.partner_driver.phone].filter(Boolean).join(', ') : null]
    .filter(Boolean).join(' · ');

  /* WHO: the client and who to call on the day. No crew, no bus and no leg,
     because the envelope this sheet goes in names all three, and naming them
     twice is one fact with two homes. A bus a partner covers has no envelope
     of ours, so its sheet, which goes to the partner, leads with the
     partner, its coach and its driver. */
  function itineraryMeta(subject) {
    const { trip, leg } = subject;
    const [contact, backup] = contactsOf(trip, leg);
    const meta = el('dl', 'scheduler-driver-itinerary__meta');
    const covered = subject.assignment?.partner_id ? subject.assignment : null;
    if (covered) meta.appendChild(headField('Partner', partnerWords(covered)));
    meta.appendChild(headField('Client', trip.customer || ''));
    meta.appendChild(headField('Contact',
      [contact.name, contact.phone].filter(Boolean).join(' · ')));
    if (backup) meta.appendChild(headField('Backup', [backup.name, backup.phone].filter(Boolean).join(' · ')));
    return meta;
  }

  /* THE DETAILED SHEET IS SET AS THE QUOTE IS, by the quote's own parts,
     because the office prints the two together as the Office copy and files
     them together: the quote's head, with the sheet's name over the trip's
     quote number, where the group is going and the leg's days, so a sheet
     out of the binder alone still names its quote; and the quote's two
     boxes, the client under its bill-to as the quote names it and who to
     call on the day. The days are the quote line's own words: the whole
     trip's where this leg is the trip, back past midnight and all, and the
     leg's on a trip of more than one. A bus a partner covers leads with the
     partner, in a box across both. */
  function detailedHead(subject) {
    const { trip, leg } = subject;
    return quoteHead(sheetName(trip, leg, true).toUpperCase(), {
      lines: QUOTE_LETTERHEAD,
      refs: [
        [QUOTE_REF, trip.trip_ref || ''],
        ['Destination', trip.destination || ''],
        ['Trip date', detailedDays(trip, leg)],
      ],
    });
  }

  // The days the Detailed sheet names: the whole trip's where this leg is the trip, else the leg's.
  function detailedDays(trip, leg) {
    const start = legStart(trip, leg);
    const end = legEnd(trip, leg);
    const whole = trip.trip_type !== 'dropoff_pickup' && legsOf(trip).length < 2;
    return whole ? SAVED().dates(trip) : start ? window.SchedulerQuoteText.dates(start, end || start) : '';
  }

  function detailedParties(subject) {
    const { trip, leg } = subject;
    const [contact, backup] = contactsOf(trip, leg);
    const covered = subject.assignment?.partner_id ? subject.assignment : null;
    const parties = el('div', 'scheduler-customer-quote__parties');
    if (covered) {
      const partner = quoteBox('Partner', [partnerWords(covered)]);
      partner.classList.add('scheduler-driver-itinerary__partner');
      parties.appendChild(partner);
    }
    parties.appendChild(quoteBox('Client', billToLines(trip)));
    parties.appendChild(quoteBox('Contact', [contact.name, contact.phone, contact.email,
      backup ? `Backup: ${[backup.name, backup.phone].filter(Boolean).join(' · ')}` : '']));
    return parties;
  }

  const COLUMNS = ['Time', 'Location', 'Address'];

  /* Everything on this form can be typed into, so one class marks it and the
     registry entry hands this list to `letThemType`. */
  const ITINERARY_FIELDS = ['.scheduler-driver-itinerary__typed'];

  /* A FILLED FORM HOLDS ITS STOPS AND NOTHING MORE, and a row is added on
     screen when one is wanted. A BLANK ONE IS RULED TO THE FOOT OF THE SHEET,
     because a blank form is handed over and written on by hand; `ruleToFoot`
     adds its rows once the sheet is drawn and can be measured. */
  function itinerary(subject, layout) {
    const { trip, leg } = subject;
    /* THE DETAILED LAYOUT IS THE OFFICE'S: the Simple sheet's stops with the
       yard at both ends, each wait and what it counts as, and the leg's
       figures and price, set as the quote is. It is drawn only for a trip,
       since every figure comes from its route. */
    const detailed = layout === 'detailed' && !!trip?.id;
    const model = detailed
      ? window.SchedulerRouteFigures.fromStops(trip, legKey(trip, leg), trip.trip_stops, routeTimes, routeOfKey(trip, leg)?.id ?? null) : null;
    const fig = model ? window.SchedulerRouteFigures.legFigures(model) : null;
    // A vehicle of the route by its id, named where the route has more than one.
    const vehicleOf = id => {
      const a = (trip?.trip_assignments || []).find(x => String(x.id) === String(id));
      return a?.buses ? vehicleName(a.buses) : null;
    };
    const manyVehicles = (model?.vehicles?.length ?? 0) > 1;
    const waitFor = stop => {
      const entry = model?.list.find(e => e.row === stop);
      return entry ? waitWords(window.SchedulerRouteFigures.waitOf(model, entry), entry.dwell) : null;
    };
    /* THE SIMPLE SHEET NAMES ONE WAIT, the rest the driver takes in the
       sleeper, since it is the plan the day's hours stand on. How long is the
       row's own Arr and Dep. */
    const restFor = stop => (stop.dwell_status === 'sleeper' ? 'Rest in sleeper' : null);
    const card = el('article', 'scheduler-form scheduler-driver-itinerary');
    if (trip?.id) {
      const start = legStart(trip, leg);
      nameSheet(card, sheetName(trip, leg, detailed), trip,
        detailed ? detailedDays(trip, leg) : start ? dateWords(start, legEnd(trip, leg)) : '');
    }
    if (detailed) {
      card.dataset.layout = 'detailed';
      card.append(detailedHead(subject), detailedParties(subject));
    } else {
      card.append(itineraryHead(subject), itineraryMeta(subject));
    }

    /* The run of stops alone: a day row is the old format, never a stop. The
       yard is not printed at either end: the sheet runs from the pickup's
       spot to the drop-off, the part of the day the group sees, and the yard
       row is read only for when the last stop is left. */
    const stops = stopsOf(trip, leg).filter(s => s.type !== 'day');
    /* A leg of more than one day is broken into days by the stops' own
       dates, as the Route tab's Stops list is. A date outside the leg, from a
       trip whose dates moved after its stops were saved, names no day: the
       row stays under the day before it. */
    const legFrom = legRow(trip, leg) ? legStart(trip, leg)
      : leg === 'return' ? trip.return_start_date || trip.start_date : trip.start_date;
    const legTo = legRow(trip, leg) ? legEnd(trip, leg) || legFrom
      : leg === 'return' ? trip.return_end_date || trip.return_start_date || trip.end_date || legFrom : trip.end_date || legFrom;
    const inLeg = d => !!d && (!legFrom || d >= dayShift(legFrom, -1)) && (!legTo || d <= dayShift(legTo, 1));
    const dateOf = s => [s.type === 'pickup' ? s.spot_date : s.arrive_date, s.depart_prev_date].find(inLeg) || null;
    const dates = stops.map(s => (s.type === 'return' ? null : dateOf(s)));
    const manyDays = new Set(dates.filter(Boolean)).size > 1;
    /* A TIME PAST MIDNIGHT KEEPS ITS DAY'S DATE ON ITS ROW, so the sheet
       counts the day as the Route tab does: down the times in order, one
       earlier than the one before it is the next day's. On a one-day leg
       that is every time, counted from the group leaving the pickup, the
       leg's day; on a longer leg, the times of the stops dated its last day,
       counted from the first, so a group let off at 1:31 AM after a 9:00 PM
       departure that day is let off the next morning. A time on another day
       carries its weekday, so 1:00 AM is never read as the morning before. */
    const lateDays = (() => {
      const day = manyDays ? legTo : legFrom;
      if (!day) return null;
      const PAST = window.SchedulerPastMidnight;
      const lines = stops.map((stop, i) => (!manyDays || dates[i] === legTo
        ? itineraryTimes(stop, stops[i + 1] || null, null) : []));
      const days = PAST.daysPast(lines.flat().map(([, time]) => time));
      let k = 0, start = null;
      const seen = lines.map((times, i) => times.map(([label, time]) => {
        const n = days[k++];
        if (PAST.minutesOf(time) == null) return [label, null];
        if (manyDays ? start == null : stops[i].type === 'pickup' && label === 'Dep') start = n;
        return [label, n];
      }));
      return seen.map(lines => new Map(lines.filter(([, n]) => n != null && n !== (start ?? 0))
        .map(([label, n]) => [label, dayShift(day, n - (start ?? 0))])));
    })();

    /* A TABLE TO A DAY, its name in the table's head, because the printer
       repeats a head at the top of every sheet the table runs onto: a day cut
       by the fold is named again over the rest of it. The column names head
       only the first table, as they are read once. */
    let body = null;
    const headed = new Set();  // the days named so far
    const table = day => {
      const t = el('table', 'scheduler-driver-itinerary__table');
      t.appendChild(el('caption', 'rux--visually-hidden', day ? dayName(day) : 'Stops'));
      const cols = el('colgroup');
      for (let i = 0; i < COLUMNS.length; i += 1) cols.appendChild(el('col'));
      t.appendChild(cols);
      const head = el('thead');
      if (!card.querySelector('.scheduler-driver-itinerary__table')) {
        const row = el('tr');
        for (const label of COLUMNS) {
          const th = el('th', null, label);
          th.scope = 'col';
          row.appendChild(th);
        }
        head.appendChild(row);
      }
      if (day) {
        const row = el('tr', 'scheduler-driver-itinerary__day');
        const th = el('th');
        th.scope = 'colgroup';
        th.colSpan = COLUMNS.length;
        const name = el('span', 'scheduler-driver-itinerary__typed', dayName(day));
        name.dataset.name = 'Day';
        th.appendChild(name);
        /* On the Detailed layout the day's own figures share its line, and
           each person's share of them, once a relief drives, stands under. */
        const c = detailed ? dayRow(fig, day, headed) : null;
        const figures = dayWords(c);
        headed.add(day);
        if (figures) th.appendChild(el('span', 'scheduler-driver-itinerary__day-figures', figures));
        for (const line of crewWords(c, vehicleOf, manyVehicles)) th.appendChild(el('span', 'scheduler-driver-itinerary__day-crew', line));
        row.appendChild(th);
        head.appendChild(row);
      }
      if (head.rows.length) t.appendChild(head);
      body = el('tbody');
      t.appendChild(body);
      card.appendChild(t);
    };
    /* THE DETAILED SHEET HEADS A LEG OF ONE DAY WITH ITS DAY TOO, so every
       leg reads the same way, a day's name over its stops with that day's
       miles and hours beside it. The driver's sheet names a one-day leg's
       day in its head and keeps no row for it. */
    const oneDay = detailed && !manyDays ? legFrom || null : null;
    let shown = null;
    let yardOut = detailed;
    stops.forEach((stop, i) => {
      if (stop.type === 'return') return;
      if (manyDays && dates[i] && dates[i] !== shown) {
        shown = dates[i];
        table(shown);
      } else if (!body) table(oneDay);
      if (yardOut) {
        yardOut = false;
        const pickup = model.rows.pickup;
        body.appendChild(yardRow('Dep', model.times.depart, pickup?.depart_prev_date, dates[i] ?? shown, model.rows.back));
      }
      body.appendChild(itineraryRow(stop, stops[i + 1] || null, dates[i] ?? shown, detailed ? waitFor(stop) : restFor(stop), lateDays?.[i], detailed));
    });
    if (!body) table(oneDay);
    if (detailed && model.rows.back) {
      const back = model.rows.back;
      // A return past midnight keeps its day's date on the row, or none; the figures know the day.
      body.appendChild(yardRow('Arr', model.times.back, fig.backOn || back.arrive_date, shown ?? model.from, back));
    }
    if (!card.querySelector('.scheduler-driver-itinerary__table tbody > tr')) body.appendChild(blankRow());

    /* Screen only, and inside the sheet because that is where the row it adds
       goes. print.css takes it off the paper. */
    const add = el('button', 'rux--btn rux--btn--ghost rux--layout--size-sm scheduler-driver-itinerary__add', 'Add a row');
    add.type = 'button';
    add.addEventListener('click', () => {
      const row = blankRow();
      body.appendChild(row);
      letThemType(row, ITINERARY_FIELDS);
      row.querySelector('[contenteditable]')?.focus();
    });
    card.appendChild(add);
    /* THE PRICE AFTER THE STOPS, kept whole: a fold through it would leave
       the total on another sheet from its lines. */
    if (detailed) {
      const price = detailedPrice(subject, fig, model);
      if (price) {
        const summary = el('div', 'scheduler-driver-itinerary__summary');
        summary.appendChild(price);
        card.appendChild(summary);
      }
    }
    return card;
  }

  /* Blank rows down to the foot of the sheet's first page: rows are added
     while the form still fits the paper's height, and the one that does not
     is taken off again. */
  function ruleToFoot(card) {
    const body = card.querySelector('.scheduler-driver-itinerary__table tbody');
    const page = parseFloat(getComputedStyle(card).minBlockSize);
    if (!body || !(page > 0)) return;
    const used = () => card.querySelector('.scheduler-driver-itinerary__add').getBoundingClientRect().top
      - card.getBoundingClientRect().top;
    const zoom = parseFloat(getComputedStyle(card).zoom) || 1;
    const room = page * zoom - parseFloat(getComputedStyle(card).paddingBlockEnd) * zoom;
    for (let i = 0; i < 60 && used() < room; i += 1) body.appendChild(blankRow());
    if (used() > room && body.rows.length > 1) body.lastElementChild.remove();
  }

  /* ── The customer quote ───────────────────────────────────────────────
     The document the office sends today, printed from the trip instead of
     retyped into QuickBooks: the same letterhead, the same line items, the
     same terms and signature line, and behind them the Terms and Conditions
     Agreement Form the customer signs with it. A customer who has had one of
     these before should not be able to tell this one apart, except that its
     vehicle line and its quantity are read from one bus count and cannot
     disagree.

     IT IS TWO SHEETS, the quote and the agreement, so `quote` returns both and
     the page stacks them as it stacks Print all's envelopes: a gap between
     them on screen and a new page on paper.

     THE ESTIMATE NUMBER IS THE TRIP'S. The database gives every trip a
     six-digit number on its first save, and the office types the same number
     into the QuickBooks estimate, whose invoice later takes its own five-digit
     one. The box stays typeable like every other.

     AND THE WORDING IS NOT ITS OWN. The first line item's description is
     `quote-text.js`, which the Billing tab's Copy for QuickBooks reads too. */

  /* THE LETTERHEAD THE CARD AUTHORIZATION CARRIES, with the fax the form
     goes back by. */
  const LETTERHEAD = [
    '2801 Zinnia Ave. McAllen, TX 78504',
    `Ph. (956) 994-1169 / Ph./Fax 994-9491 / Cell ${COMPANY.cell}`,
    `E-mail: ${COMPANY.email}`,
  ];

  /* THE QUOTE'S LETTERHEAD, three lines under the logo on both sheets: the
     address, the phones and the email, each short enough to stay whole
     beside the agreement's long name. */
  const QUOTE_LETTERHEAD = [
    '2801 Zinnia Ave., McAllen, TX 78504',
    `${COMPANY.phone} · Cell ${COMPANY.cell}`,
    COMPANY.email,
  ];

  // The share of the price a booking puts down, which the terms name and the
  // quote's totals work out in dollars.
  const DEPOSIT_SHARE = 0.2;
  const DEPOSIT_WORDS = `${Math.round(DEPOSIT_SHARE * 100)}%`;
  /* What the trip's six-digit number is called on the quote, its agreement
     and the itinerary filed behind them: the sheet is a QUOTE, so the number
     is its quote number on all three, and a page out of the binder alone is
     matched to the others by one label. */
  const QUOTE_REF = 'Quote #';

  /* WHAT THE WORDING TURNS ON, the one fact of a trip both sheets read:
     whether the quote carries a Hotel line, which the Billing tab holds only
     when the office books the drivers' room itself. A blank quote carries
     none. A term or a policy that turns on it is a function of these facts,
     and `worded` gives either kind its words. */
  const quoteFacts = (trip, blank) => ({
    hotelQuoted: !blank && SAVED().lines(trip).some(l => l.kind === 'hotel'),
  });
  const worded = (text, facts) => (typeof text === 'function' ? text(facts) : text);

  /* THE TERMS, WRITTEN HERE. rux says they change rarely, so a change to them
     is a commit rather than a settings row nobody would open twice a decade.
     Each is one numbered term; the agreement on the second sheet spells each
     out in full. The drivers' room is the customer's to provide unless the
     quote charges for it, and then the term says the office provides it, so
     the sheet never asks for a room it also bills. The last says what every
     coach has, because a school district needs it in writing on the quote. */
  const QUOTE_TERMS = [
    'Quotes are based on the itinerary provided. Prices are subject to change if the itinerary is updated.',
    'A fuel surcharge may be added if fuel prices rise between the quote date and the trip date.',
    `A signed quote and a ${DEPOSIT_WORDS} deposit are required to reserve vehicles. School districts may provide a purchase order instead of the deposit.`,
    ({ hotelQuoted }) => (hotelQuoted
      ? 'Escamilla Tour Buses provides the driver’s hotel room, as quoted above. The customer is not responsible for it.'
      : 'On overnight trips, the customer provides the driver’s hotel room, with two separate beds for two drivers (no sofa beds).'),
    'Cancellation fees: 20% within a month of departure, 50% within 48 hours, and 100% within 24 hours.',
    'Customers pay parking fees and tolls where they apply. Damage caused by passengers is added to the invoice.',
    'Escamilla Tour Buses may stop or delay service when acts of God, accidents, bad weather or other conditions beyond its control make it unsafe to operate.',
    'Escamilla Tour Buses is not responsible for lost, stolen or damaged personal items during the service.',
    'All vehicles are equipped with three-point seat belts.',
  ];

  /* THE AGREEMENT'S POLICIES, as the office's Word form words them, but for
     the cancellation fee, which charges in full within 24 hours of departure
     as the quote's terms do, because that is the rule the office keeps, and
     the deposit, which is the share the quote's terms and totals name. A
     paragraph is [heading, text]: a heading is underlined and bold and runs
     into its text, a paragraph with none is the text alone, and `warn` sets
     the one the form prints in red. The payment policy's is worked out as
     the sheet is drawn, because the card fee it names is billing.js's, which
     the driver's share page, loading this file too, does not load, and the
     lodging policy's because it follows the quote's Hotel line as the
     quote's own term does. */
  const AGREEMENT_POLICIES = [
    { heading: 'Pricing Policy:', text: 'Quotes are based on the itinerary provided at the time. Prices are subject to change if itinerary is updated. Any changes to the itinerary resulting in additional mileage or affecting driver hours will result in price changes. A Fuel surcharge may be added to your final invoice at our discretion if fuel prices fluctuate between the quote date and trip date. The amount will be calculated based on the gallons of fuel used on the trip and the fuel price difference.' },
    { heading: 'Trip Booking and Cancellation Policy:', text: `Escamilla Tour Buses will only reserve vehicles once signed Quote, Terms and Conditions form, and ${DEPOSIT_WORDS} deposit (or Purchase order for School Districts) are received. If these documents have not been submitted in a timely manner, we cannot guarantee vehicle availability.` },
    { text: 'Cancellations one month prior to departure will incur a 20% cancellation fee. Cancellations 48 hours prior to departure will incur a 50% cancellation fee. Cancellations within 24 hours of departure, on the day of or during the trip will incur a 100% cancellation fee. All cancellations must be sent by email.' },
    { heading: 'Payment Policy:', text: () => `Invoices need to be paid in full at least a week prior to departure (Exception: School districts with issued Purchase Order). Payments or Purchase Orders must be mailed, hand delivered or emailed to the Escamilla Tour Buses office. Payments or other paperwork must NOT be handed to the driver. A credit card payment carries a ${window.SchedulerBilling.cardFeeWords} processing fee. If payment will be split between multiple parties, Escamilla Tour Buses must be notified when reaching out for the initial quote to ensure all parties are billed correctly. School Booster clubs must also pay their part prior to departure.` },
    { heading: 'Driver Lodging Policy:', text: ({ hotelQuoted }) => (hotelQuoted
      ? 'Escamilla Tour Buses provides the hotel accommodations for its drivers on this trip, as shown on the quote. The customer is not responsible for the drivers’ hotel room. Drivers sleep in their own room separate from passengers.'
      : 'Customers are responsible for providing reasonable hotel accommodations for drivers on overnight trips. Drivers must sleep in their own room separate from passengers. When there are two drivers, at minimum a single hotel room with two separate beds must be provided (Sofa beds are not acceptable).') },
    { heading: 'NOTE:', warn: true, text: 'As per FMCSA regulations, our drivers can drive up to 10 hours and stay on duty for a total of 15hrs, which includes both driving and non-driving duties. Once either the 15 hours on duty or 10 hour driving limits are reached, the driver must have 8 consecutive hours of rest. For your safety, please do not interrupt the driver’s rest period via constant phone calls, etc. The driver cannot move the vehicle during the rest period.' },
    { heading: 'Passenger Behavior Policy:', text: 'Passengers must always stay seated in the vehicle when in motion. Minors cannot board the vehicle without a supervising adult present. Passengers should avoid making excessive noise in the vehicle or distractions for the drivers. Microphone usage should be limited to trip coordinators or supervising adults. Foul language or inappropriate topics may result in microphone privileges being taken away.' },
    { text: 'Alcohol and drug usage is forbidden in our vehicles. Drivers can refuse passengers from boarding if they are under the influence of drugs or alcohol.' },
    { text: 'The driver’s sleeping area must always be respected and is only to be used by our drivers. If there is a driver present in the sleeper, please do not disturb their rest. This is critical for your group’s safety!' },
    { text: 'Damages to the vehicle interior caused by the chartering party will be billed separately. Examples: seat burns, stains, and rips, damaged monitors and electric plugs, and other equipment.' },
    { heading: 'Vehicle Cleanliness Policy:', text: 'Please help keep our vehicles clean! We may assess a $250 fee for excessive amounts of trash left behind in the vehicle. To reduce the chances of spills, please only bring bottled drinks with caps on board. Avoid bringing sticky, gummy candies on board, as they are very difficult to clean.' },
    { text: 'The restroom in the back of the vehicle is only to be used for emergencies. We strongly recommend avoiding #2 and keeping all restroom usage to a minimum to prevent unpleasant odors. Restroom breaks should be planned into your itinerary.' },
    { heading: 'Other Company Policies:', text: 'Escamilla Tour Buses is not responsible for any lost, stolen or damaged items during provided service. Please double check that no personal belongings are left behind at the end of your trip.' },
    { text: 'Our vehicles are equipped with power outlets, three-point seat belts, DVD player, microphone & Wi-Fi as a courtesy to our passengers. However, we cannot guarantee these functions will always be operational.' },
    { text: 'Escamilla Tour Buses reserves the right to stop or delay service if any Act of God, accidents, bad weather, or other conditions beyond our control make it inadvisable or unsafe to operate the vehicles. While we strive for all trips to go smoothly and on time, sometimes unexpected delays can occur.' },
    { text: 'All our vehicles are equipped with modern emissions reduction equipment, as mandated by federal regulations. This can cause unplanned 1 hour trip delays, as occasional stationary exhaust filter regenerations are necessary to keep the vehicles operational. We have no control over these systems; the pollution control computers decide when a regen must take place.' },
  ];

  // Today, as the sheet's Date box writes it, 09/22/26. Built from the local
  // parts and not from an ISO string, which is a day behind west of Greenwich.
  const today = () => {
    const now = new Date();
    const two = n => String(n).padStart(2, '0');
    return `${two(now.getMonth() + 1)}/${two(now.getDate())}/${now.getFullYear()}`;
  };
  // Today as the quote names it, Nov 19, 2026, as its trip's days are named.
  const todayWords = (days = 0) => {
    const day = new Date();
    day.setDate(day.getDate() + days);
    return day.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  // How long a quote's price holds, counted from the day it is written.
  const QUOTE_VALID_DAYS = 30;

  /* THE DAYS A TRIP'S QUOTE HOLDS: the office's 30, or up to the day before
     the trip leaves where that is sooner, because a price does not hold past
     the trip it is for, and never fewer than none, so a quote written on the
     eve or the day of its trip holds through today. A blank quote names no
     trip and holds the 30. */
  const validDays = trip => {
    if (!trip.start_date) return QUOTE_VALID_DAYS;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const left = Math.round((dayOf(trip.start_date) - today) / 86400000);
    return Math.min(QUOTE_VALID_DAYS, Math.max(0, left - 1));
  };

  // Money as a quote prints it, cents and all, and negative for a deduction:
  // the office's own sheet carries two places in every column.
  const money = value => {
    const n = Number(value);
    return Number.isFinite(n) && n !== 0
      ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : '';
  };

  // What was typed into a money or quantity cell, as a number: "$1,400.00",
  // "-250" and "(250.00)" all read, and anything else is no number.
  const typedNumber = text => {
    const raw = String(text || '').trim();
    if (!raw) return NaN;
    const negative = /^\(.*\)$/.test(raw);
    const n = Number(raw.replace(/[$,\s()]/g, ''));
    return negative ? -n : n;
  };

  /* THE LINES THE QUOTE PRINTS AND THEIR WORDS are `saved-quote.js`'s,
     which the QuickBooks export writes on the invoice too. Read when a sheet
     is drawn, because the driver's share page loads this file without it
     and draws no quote. */
  const SAVED = () => window.SchedulerSavedQuote;
  const quoteDescription = trip => SAVED().description(trip);
  const legDescription = (trip, leg) => SAVED().legDescription(trip, leg);
  const lastDay = trip => SAVED().lastDay(trip);
  const quoteLines = trip => SAVED().lines(trip).map(l => ({
    item: l.item, desc: l.desc, qty: l.qty == null ? '' : String(l.qty),
    cost: l.cost == null ? '' : money(l.cost), total: l.total == null ? '' : money(l.total),
    line: l,
  }));

  /* A BOX, WHICH IS A LABEL OVER WHAT IT HOLDS: a grey band over its lines,
     read down the leading edge. print.css names the fill and what carries it
     onto paper. */
  function quoteBox(label, lines) {
    const box = el('div', 'scheduler-customer-quote__box');
    box.appendChild(el('p', 'scheduler-customer-quote__label', label));
    const body = el('div', 'scheduler-customer-quote__value scheduler-customer-quote__typed');
    for (const line of lines.filter(Boolean)) body.appendChild(el('span', null, line));
    box.appendChild(body);
    return box;
  }

  /* WHAT A SHEET IS, FOR THE PAGES AFTER THE PRINT'S FIRST: the company,
     the sheet's name, its quote number and whose trip it is on the left, the
     trip's days on the right, printed in the page's top margin so a page
     parted from its stack still says whose it is. `numberPages` writes it
     there; a blank form names no trip, so its drawing does not call this. */
  function nameSheet(card, name, trip, days) {
    card.dataset.runningHead = [COMPANY.name, name, trip.trip_ref ? `${QUOTE_REF} ${trip.trip_ref}` : '',
      trip.customer || trip.booking_contact_name || ''].filter(Boolean).join(' · ');
    if (days) card.dataset.runningDays = days;
    return card;
  }

  /* THE HEAD OF BOTH SHEETS, as the office's invoice sets it: the logo over
     the letterhead on the leading edge, and the sheet's name on the trailing
     one, over its references, each a label and a typed value. Both sheets
     carry the same head, so a page sent back alone still says whose it is. */
  function quoteHead(title, { lines = [], refs = [] } = {}) {
    const head = el('header', 'scheduler-customer-quote__head');
    const brand = el('div', 'scheduler-customer-quote__brand');
    const logo = el('img', 'scheduler-customer-quote__logo');
    logo.src = '/scheduler/brand/logo.svg';
    logo.alt = 'Escamilla Tour Buses';
    brand.appendChild(logo);
    for (const line of lines) brand.appendChild(el('p', 'scheduler-customer-quote__line', line));
    const named = el('div', 'scheduler-customer-quote__named');
    named.appendChild(el('h2', 'scheduler-customer-quote__title', title));
    if (refs.length) {
      const list = el('dl', 'scheduler-customer-quote__refs');
      for (const [label, value] of refs) {
        list.append(el('dt', null, label), el('dd', 'scheduler-customer-quote__typed', value));
      }
      named.appendChild(list);
    }
    head.append(brand, named);
    return head;
  }

  // Said on a figure that is not typed, for whoever tries to.
  const HELD = 'Priced on the trip’s Billing tab';

  // A cell of a line item's row. The numbers read to the trailing edge, as
  // money on a bill does; the description is a block of lines, and one of
  // several lines says so, because its first is set as a heading over the
  // rest and a sentence that only wraps is not. A `held` cell is not typed
  // into.
  const quoteCell = (cls, text, held = false) => {
    const td = el('td', `scheduler-customer-quote__${cls}${held ? '' : ' scheduler-customer-quote__typed'}`);
    if (held) td.title = HELD;
    const lines = String(text || '').split('\n');
    if (cls === 'desc' && lines.length > 1) td.classList.add('scheduler-customer-quote__desc--lines');
    for (const [i, line] of lines.entries()) {
      if (i) td.appendChild(el('br'));
      td.appendChild(document.createTextNode(line));
    }
    return td;
  };

  // The invoice's own column names, so a quote and its invoice read alike.
  const QUOTE_COLUMNS = ['Item', 'Description', 'Qty', 'Rate', 'Amount'];

  const QUOTE_FIELDS = ['.scheduler-customer-quote__typed'];

  // One line item: Item, Description, Qty, Rate and Amount, in that order,
  // the three figures held on a quote drawn from a trip.
  function lineRow(item, desc, qty, cost, total, held = false) {
    const row = el('tr', 'scheduler-customer-quote__line-item');
    row.appendChild(quoteCell('item', item));
    row.appendChild(quoteCell('desc', desc));
    row.appendChild(quoteCell('num', qty, held));
    row.appendChild(quoteCell('num', cost, held));
    row.appendChild(quoteCell('num', total, held));
    return row;
  }

  /* THE TOTAL IS THE SUM OF THE LINES THE SHEET PRINTS, from the first draw,
     so the paper always adds up: a trip whose saved lines and quoted price
     have parted prints the lines' sum, and the Billing tab is where that is
     said and put right. The lines come from the trip (`quoteLines`), each
     Total as it was saved, so a price that will not divide evenly still
     totals to what was quoted.

     THE FIGURES OF A QUOTE DRAWN FROM A TRIP ARE NOT TYPED. Its Qty, Rate
     and Amount cells and its Total are the trip's, so the trip holds
     what the customer signs: a price agreed on the phone or a discount is a
     line on the Billing tab, and the sheet is drawn again. A line added on
     the sheet is words alone, a reference number or a requirement. On a
     blank quote every cell is typed: a Qty or Rate makes its line's Amount
     their product, and the Total follows the lines. */
  const lineSum = totals => {
    const typed = totals.map(typedNumber).filter(Number.isFinite);
    return typed.length ? `$${money(typed.reduce((a, b) => a + b, 0)) || '0.00'}` : '';
  };
  function addUp(card) {
    const rows = [...card.querySelectorAll('.scheduler-customer-quote__line-item')];
    const total = card.querySelector('.scheduler-customer-quote__total-value');
    if (total && document.activeElement !== total) total.textContent = lineSum(rows.map(row => row.cells[4].textContent));
    showSums(card);
  }

  /* The deposit a booking puts down, worked out from the Total. */
  function showSums(card) {
    const n = typedNumber(card.querySelector('.scheduler-customer-quote__total-value')?.textContent);
    const deposit = card.querySelector('.scheduler-customer-quote__deposit');
    if (deposit) deposit.textContent = Number.isFinite(n) && n > 0 ? `$${money(n * DEPOSIT_SHARE)}` : '';
  }

  function onLineTyped(event) {
    const cell = event.target.closest('td');
    const row = cell?.closest('.scheduler-customer-quote__line-item');
    if (!row) return;
    const at = cell.cellIndex;
    if (at === 2 || at === 3) {
      const qty = typedNumber(row.cells[2].textContent);
      const cost = typedNumber(row.cells[3].textContent);
      if (Number.isFinite(qty) && Number.isFinite(cost)) row.cells[4].textContent = money(qty * cost);
    }
    addUp(row.closest('.scheduler-customer-quote'));
  }

  /* A CELL'S WORDS AS TYPED, a line to each break, read from its nodes
     because the cell is not set to keep line ends. */
  function cellWords(cell) {
    let text = '';
    const walk = node => {
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) text += child.textContent;
        else if (child.nodeName === 'BR') text += '\n';
        else { if (child.nodeName === 'DIV' && text && !text.endsWith('\n')) text += '\n'; walk(child); }
      }
    };
    walk(cell);
    return text.split('\n').map(line => line.trim()).join('\n').trim();
  }

  /* THE DESCRIPTION TYPED ON A QUOTE DRAWN FROM A TRIP IS THE TRIP'S, saved
     to its line as the fuel card is to its bus: a pause saves it, and so
     does leaving the cell, so the Billing tab, Copy for QuickBooks, the
     invoice and the next print say what this sheet said. A rental's words
     kept as the trip's wording are saved blank, so they go on following the
     trip. A trip priced as one number has its rentals written as lines
     first, all at once, at the shares the sheet printed. */
  const placing = new WeakMap();   // trip → the write that gives its drawn lines ids
  async function placeLines(trip, lines) {
    if (!placing.has(trip)) {
      placing.set(trip, (async () => {
        const client = window.Rux?.account?.client;
        if (!client) return false;
        const rows = lines.map(l => ({ trip_id: trip.id, ...l.row }));
        const { data, error } = await client.from('trip_quote_lines').insert(rows).select('*');
        if (error) { flash(`The quote lines did not save. ${error.message}`, true); return false; }
        for (const l of lines) l.id = data.find(d => d.position === l.row.position)?.id ?? null;
        // The sheet drawn again reads the lines it wrote.
        trip.trip_quote_lines = data;
        return lines.every(l => l.id);
      })());
    }
    const placed = await placing.get(trip);
    if (!placed) placing.delete(trip);
    return placed;
  }
  async function saveWords(trip, lines, line, text) {
    const words = !text || text === (line.own || '').trim() ? null : text;
    if (words === line.saved) return true;
    const client = window.Rux?.account?.client;
    if (!client) { flash('Not connected, so the description was not saved.', true); return false; }
    if (!line.id && !(await placeLines(trip, lines))) return false;
    const { error } = await client.from('trip_quote_lines').update({ description: words }).eq('id', line.id);
    if (error) { flash(`The description did not save. ${error.message}`, true); return false; }
    line.saved = words;
    const row = (trip.trip_quote_lines || []).find(r => r.id === line.id);
    if (row) row.description = words;
    flash(words ? 'Description saved to the trip.' : 'Description follows the trip again.');
    return true;
  }
  function keepWords(trip, lines, line, cell) {
    if (!trip.id || !line) return;
    let pause = null;
    const keep = () => { clearTimeout(pause); return saveWords(trip, lines, line, cellWords(cell)); };
    cell.addEventListener('input', () => { clearTimeout(pause); pause = setTimeout(keep, 700); });
    cell.addEventListener('blur', () => void keep());
  }

  function quoteTable(trip, blank) {
    const table = el('table', 'scheduler-customer-quote__table');
    const head = el('thead');
    const headRow = el('tr');
    for (const label of QUOTE_COLUMNS) headRow.appendChild(el('th', null, label));
    head.appendChild(headRow);
    table.appendChild(head);

    const body = el('tbody');
    const held = !blank;
    const lines = blank ? [] : quoteLines(trip);
    if (blank) body.appendChild(lineRow('', '', '', '', ''));
    for (const l of lines) {
      const row = lineRow(l.item, l.desc, l.qty, l.cost, l.total, held);
      keepWords(trip, lines.map(x => x.line), l.line, row.cells[1]);
      body.appendChild(row);
    }
    /* THE HAND'S DEPTH UNDER THE LINES, which is paper and not a line: the
       items box keeps room under its items, so a line added on the sheet
       takes the room's space rather than pushing the terms down. It is the
       last row, so an added line goes above it. */
    const room = el('tr', 'scheduler-customer-quote__room');
    for (let i = 0; i < QUOTE_COLUMNS.length; i += 1) room.appendChild(el('td'));
    body.appendChild(room);
    table.appendChild(body);
    table.addEventListener('input', onLineTyped);
    /* A price typed as "1900" is set as "1,900.00" once the cell is left, so
       a typed line reads like a computed one. */
    table.addEventListener('focusout', event => {
      const cell = event.target.closest?.('td');
      if (!cell?.closest('.scheduler-customer-quote__line-item') || (cell.cellIndex !== 3 && cell.cellIndex !== 4)) return;
      const n = typedNumber(cell.textContent);
      if (Number.isFinite(n) && n !== 0) cell.textContent = money(n);
    });
    return table;
  }

  /* UNDER THE ITEMS, the deposit and the Total side by side on the trailing
     edge, the Total last, under the amounts it adds up, so the two take one
     row of the sheet and leave the other to the items; and on screen the
     button that adds a line, which print.css takes off the paper. The Total
     is the lines' sum, held on a quote drawn from a trip and typed on a
     blank one, and the deposit follows it. */
  function quoteSums(table, lines, blank) {
    const under = el('div', 'scheduler-customer-quote__under');
    const add = el('button', 'rux--btn rux--btn--ghost rux--layout--size-sm scheduler-customer-quote__add', 'Add a line');
    add.type = 'button';
    add.addEventListener('click', () => {
      const body = table.tBodies[0];
      const row = lineRow('', '', '', '', '', !blank);
      body.insertBefore(row, body.querySelector('.scheduler-customer-quote__room'));
      letThemType(row, QUOTE_FIELDS);
      row.cells[0].focus();
    });
    const sums = el('div', 'scheduler-customer-quote__sums');
    const total = el('p', 'scheduler-customer-quote__sum scheduler-customer-quote__sum--total');
    const value = el('span', `scheduler-customer-quote__total-value${blank ? ' scheduler-customer-quote__typed' : ''}`,
      lineSum(lines.map(l => l.total)));
    if (!blank) value.title = HELD;
    total.append(el('span', null, 'Quote total'), value);
    const deposit = el('p', 'scheduler-customer-quote__sum');
    deposit.append(el('span', null, `Deposit (${DEPOSIT_WORDS})`), el('span', 'scheduler-customer-quote__deposit'));
    sums.append(deposit, total);
    sums.addEventListener('input', () => showSums(sums.closest('.scheduler-customer-quote')));
    under.append(add, sums);
    return under;
  }

  /* THE BILL-TO, from the trip's customer: its name over the address
     `saved-quote.js` reads for it. A trip with no customer linked has only
     the name it was typed with, and the office writes the lines under it. */
  function billToLines(trip) {
    const customer = trip.customers;
    if (!customer) return [trip.customer || ''];
    return [customer.name, ...SAVED().billTo(customer)];
  }

  /* THE FIRST SHEET, THE QUOTE. The field stays open, because a quote is
     corrected before it is sent. */
  function quoteSheet(trip, blank) {
    const card = el('article', 'scheduler-form scheduler-customer-quote');
    if (!blank) nameSheet(card, 'Quote', trip, SAVED().dates(trip));
    /* The head names the sheet over its quote number and date, the date
       today's, because a quote is dated the day it is written, and typed into
       like every other field for one sent a day later. The price is said
       once, under the items. */
    card.appendChild(quoteHead('QUOTE', {
      lines: QUOTE_LETTERHEAD,
      refs: [
        [QUOTE_REF, blank ? '' : trip.trip_ref || ''],
        ['Date', todayWords()],
        ['Valid until', todayWords(validDays(trip))],
      ],
    }));

    // Who it is for and who to answer, side by side, each three lines.
    const parties = el('div', 'scheduler-customer-quote__parties');
    parties.appendChild(quoteBox('Prepared for', blank ? [''] : billToLines(trip)));
    parties.appendChild(quoteBox('Contact', blank ? [''] : [
      trip.booking_contact_name || '', showPhone(trip.booking_contact_phone), trip.booking_contact_email || '',
    ]));
    card.appendChild(parties);

    const table = quoteTable(trip, blank);
    card.appendChild(table);
    card.appendChild(quoteSums(table, blank ? [] : quoteLines(trip), blank));

    /* The terms, numbered in two columns, kept whole: where the items leave
       no room for them on this sheet they go over to the next together. */
    const fine = el('section', 'scheduler-customer-quote__fine');
    fine.appendChild(el('p', 'scheduler-customer-quote__heading', 'Terms'));
    const terms = el('ol', 'scheduler-customer-quote__terms');
    const facts = quoteFacts(trip, blank);
    for (const text of QUOTE_TERMS) terms.appendChild(el('li', 'scheduler-customer-quote__term', worded(text, facts)));
    fine.appendChild(terms);
    card.appendChild(fine);

    card.appendChild(acceptSection());
    showSums(card);
    return card;
  }

  /* WHO ACCEPTS IT, the same on both sheets: rules to print a name on, sign
     and date, under one heading, and beside the heading the way back, so a
     sheet signed alone still says where it goes. */
  function acceptSection() {
    const accept = el('section', 'scheduler-customer-quote__accept');
    const head = el('div', 'scheduler-customer-quote__accept-head');
    head.appendChild(el('p', 'scheduler-customer-quote__heading', 'Accepted by'));
    head.appendChild(el('p', 'scheduler-customer-quote__how',
      `Sign both pages and email them to ${COMPANY.email} · Questions? Call ${COMPANY.phone}`));
    accept.appendChild(head);
    const marks = el('div', 'scheduler-customer-quote__marks');
    for (const label of ['Printed name', 'Signature', 'Date']) marks.appendChild(el('p', 'scheduler-customer-quote__mark', label));
    accept.appendChild(marks);
    return accept;
  }

  /* THE SECOND SHEET, THE AGREEMENT the customer signs with the quote: the
     quote number, the trip's destination and its dates under its name, as
     the quote sets its references, so a signed copy sent back alone still
     names its quote and trip; the policies,
     and the quote's lines to sign and date. */
  function agreementSheet(trip, blank) {
    const card = el('article', 'scheduler-form scheduler-customer-quote');
    if (!blank) nameSheet(card, 'Terms and conditions', trip, SAVED().dates(trip));
    // The days as the quote's line says them, so the two sheets say them alike.
    card.appendChild(quoteHead('TERMS AND CONDITIONS', {
      lines: QUOTE_LETTERHEAD,
      refs: [
        [QUOTE_REF, blank ? '' : trip.trip_ref || ''],
        ['Destination', blank ? '' : trip.destination || ''],
        ['Trip date', blank ? '' : SAVED().dates(trip)],
      ],
    }));

    card.appendChild(el('p', 'scheduler-customer-quote__agreement-intro',
      'I acknowledge that by signing this form I confirm that I have read and agree with the following Escamilla Tour Buses Policies:'));

    const policies = el('div', 'scheduler-customer-quote__policies');
    const facts = quoteFacts(trip, blank);
    for (const { heading, text, warn } of AGREEMENT_POLICIES) {
      const p = el('p', `scheduler-customer-quote__policy${warn ? ' scheduler-customer-quote__policy--warn' : ''}`);
      if (heading) {
        p.appendChild(el('strong', 'scheduler-customer-quote__policy-heading', heading));
        p.appendChild(document.createTextNode(' '));
      }
      p.appendChild(document.createTextNode(worded(text, facts)));
      policies.appendChild(p);
    }
    card.appendChild(policies);

    card.appendChild(acceptSection());
    return card;
  }

  function quote(subject) {
    const trip = subject.trip || {};
    const blank = !trip.id;
    return [quoteSheet(trip, blank), agreementSheet(trip, blank)];
  }

  /* THE INVOICE, the quote's matching customer sheet with the live invoice
     and payments read from QuickBooks. No field is made editable: QuickBooks
     remains the only place its number, lines or balance can change. */
  async function readQuickBooksInvoice(client, copies) {
    for (const copy of copies) {
      const trip = copy.trip;
      const { data, error } = await client.functions.invoke('quickbooks', {
        body: { action: 'refresh', trip: trip.id },
      });
      if (error) throw error;
      if (data?.invoiceStatus === 'deleted') throw new Error('This QuickBooks invoice was deleted. Create a replacement from the trip’s Billing tab before printing it.');
      if (data?.invoiceStatus === 'voided' || data?.invoice?.status === 'voided') throw new Error('This QuickBooks invoice was voided. Create a replacement from the trip’s Billing tab before printing it.');
      if (!data?.invoice) throw new Error('Create the QuickBooks invoice from the trip’s Billing tab before printing it.');
      trip.quickbooks_invoice = { ...data.invoice, payments: data.payments || [] };
    }
  }

  function invoiceForm(subject) {
    const trip = subject.trip || {};
    const inv = trip.quickbooks_invoice;
    if (!inv) return el('article', 'scheduler-form scheduler-customer-quote',
      'The QuickBooks invoice could not be loaded. Reopen this form to try again.');
    const card = nameSheet(el('article', 'scheduler-form scheduler-customer-quote scheduler-customer-invoice'),
      `Invoice${inv.number ? ` ${inv.number}` : ''}`, trip, SAVED().dates(trip));
    card.appendChild(quoteHead('INVOICE', { lines: QUOTE_LETTERHEAD, refs: [
      ['Invoice #', inv.number || ''], ['Date', inv.date ? mdy(inv.date) : ''], ['P.O. #', inv.po || trip.po_ref || ''],
    ] }));
    const parties = el('div', 'scheduler-customer-quote__parties');
    parties.appendChild(quoteBox('Prepared for', billToLines(trip)));
    parties.appendChild(quoteBox('Contact', [trip.booking_contact_name || '', showPhone(trip.booking_contact_phone), trip.booking_contact_email || '']));
    card.appendChild(parties);

    const table = el('table', 'scheduler-customer-quote__table');
    const head = el('thead');
    const hr = el('tr');
    for (const label of QUOTE_COLUMNS) hr.appendChild(el('th', null, label));
    head.appendChild(hr);
    const body = el('tbody');
    for (const line of inv.lines || []) {
      body.appendChild(lineRow(line.item || '', line.description || '',
        line.quantity == null ? '' : String(line.quantity), money(line.rate), money(line.amount)));
    }
    table.append(head, body);
    card.appendChild(table);

    const payments = el('table', 'scheduler-customer-quote__table scheduler-customer-invoice__payments');
    const paymentHead = el('thead');
    const paymentRow = el('tr');
    for (const label of ['Date', 'Payment details', 'Payment']) paymentRow.appendChild(el('th', null, label));
    paymentHead.appendChild(paymentRow);
    const paymentBody = el('tbody');
    const invoiceMoney = value => `$${Number(value ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    let paid = 0;
    for (const p of inv.payments || []) {
      paid += Number(p.amount) || 0;
      const row = el('tr');
      row.appendChild(el('td', null, p.date ? mdy(p.date) : ''));
      row.appendChild(el('td', null, [p.method, p.ref].filter(Boolean).join(' · ')));
      row.appendChild(el('td', 'scheduler-customer-quote__num', invoiceMoney(p.amount)));
      paymentBody.appendChild(row);
    }
    const totals = [
      ['Total', inv.amount],
      ['Payments', paid],
      ['Balance', inv.balance],
    ];
    for (const [label, amount] of totals) {
      const row = el('tr', 'scheduler-customer-invoice__total');
      row.append(el('td', null, ''), el('th', null, label), el('td', 'scheduler-customer-quote__num', invoiceMoney(amount)));
      paymentBody.appendChild(row);
    }
    payments.append(paymentHead, paymentBody);
    card.appendChild(payments);
    const footer = el('p', 'scheduler-customer-invoice__note',
      'Please make checks payable to Escamilla Tour Buses and include the invoice number or trip date on your check.');
    card.appendChild(footer);
    return card;
  }

  /* ── THE CARD AUTHORIZATION ───────────────────────────────────────────────
     The page a customer signs to let the office charge their card through
     CardPointe: the trip and the charge filled from the trip, then the
     cardholder, the card and the signature for the customer's pen, and a box
     the office fills once the charge is through. One Letter sheet.

     THE CARD IS NEVER TYPED HERE. The cardholder's name, address and
     contact can be typed in before it is sent, from a call; the card number,
     its expiry and its code are written on paper by the cardholder alone,
     so no card number passes through this page or the browser's memory. */

  const CCA = 'scheduler-card-authorization';
  const CCA_FIELDS = [`.${CCA}__typed`];

  /* A FIELD IS A LABEL OVER A RULE, Carbon's text input as paper takes it:
     the label in the helper size, the answer on the line, `span` the columns
     of twelve it covers. A field the customer's pen fills is not typed. */
  function ccaField(label, value, span, typed = true) {
    const field = el('div', `${CCA}__field`);
    field.style.gridColumn = `span ${span}`;
    field.appendChild(el('p', `${CCA}__label`, label));
    field.appendChild(el('p', `${CCA}__value${typed ? ` ${CCA}__typed` : ''}`, value || ''));
    return field;
  }

  // A section's heading, numbered in the interactive blue the way Carbon
  // numbers the steps of a form.
  function ccaSection(n, title, ...parts) {
    const section = el('section', `${CCA}__section`);
    const head = el('h3', `${CCA}__heading`);
    head.append(el('span', `${CCA}__number`, n), document.createTextNode(title));
    section.append(head, ...parts);
    return section;
  }

  const ccaGrid = (...fields) => {
    const grid = el('div', `${CCA}__grid`);
    grid.append(...fields);
    return grid;
  };

  /* A BOX TO TICK, which a click ticks on screen before the sheet is sent and
     which prints as drawn; a blank one is ticked by hand. */
  function ccaChecks(label, names, ticked) {
    const field = el('div', `${CCA}__field`);
    field.style.gridColumn = 'span 12';
    field.appendChild(el('p', `${CCA}__label`, label));
    const row = el('div', `${CCA}__checks`);
    for (const name of names) {
      const box = el('span', `${CCA}__check`);
      box.setAttribute('role', 'checkbox');
      box.tabIndex = 0;
      const tick = on => box.setAttribute('aria-checked', String(on));
      tick(name === ticked);
      box.addEventListener('click', () => tick(box.getAttribute('aria-checked') !== 'true'));
      box.addEventListener('keydown', event => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        box.click();
      });
      box.append(el('span', `${CCA}__box`), document.createTextNode(name));
      row.appendChild(box);
    }
    field.appendChild(row);
    return field;
  }

  /* THE CHARGE, worked out by billing.js: what the trip is quoted, what is
     paid, and what is charged now with the card fee on it. What is charged
     now starts as the balance due and is typed over for a deposit; the fee
     and the total follow it, by the same `cardCharge` every time. */
  function ccaAmount(trip, blank) {
    const BILLING = window.SchedulerBilling;
    const money$ = n => (Number.isFinite(n) ? usd(n) : '');
    const owed = blank ? null : BILLING.of(trip);
    // A trip paid up has nothing to charge, and its figures stay empty to be typed.
    const now = owed && owed.remaining > 0 ? BILLING.cardCharge(owed.remaining) : null;

    const box = el('div', `${CCA}__amount`);
    box.appendChild(el('p', `${CCA}__label`, 'Amount to charge (USD)'));
    const big = el('p', `${CCA}__big`, now ? money$(now.total) : '');
    box.appendChild(big);

    const table = el('table', `${CCA}__sums`);
    const line = (label, value, cls) => {
      const tr = el('tr', cls ? `${CCA}__${cls}` : null);
      const cell = el('td', `${CCA}__sum`, value);
      tr.append(el('td', null, label), cell);
      table.appendChild(tr);
      return cell;
    };
    line('Quote total', owed && owed.price > 0 ? money$(owed.price) : '');
    if (owed?.paid > 0) line('Paid', money$(-owed.paid));
    const charged = line('Charged now', now ? money$(now.amount) : '');
    charged.classList.add(`${CCA}__typed`);
    charged.dataset.name = 'Charged now';
    const fee = line(`Card fee (${BILLING.cardFeeWords})`, now ? money$(now.fee) : '');
    const total = line('Total', now ? money$(now.total) : '', 'total');
    charged.addEventListener('input', () => {
      const n = typedNumber(charged.textContent);
      const typed = Number.isFinite(n) && n > 0 ? BILLING.cardCharge(n) : null;
      fee.textContent = typed ? money$(typed.fee) : '';
      total.textContent = big.textContent = typed ? money$(typed.total) : '';
    });
    charged.addEventListener('focusout', () => {
      const n = typedNumber(charged.textContent);
      if (Number.isFinite(n) && n > 0) charged.textContent = money$(BILLING.cardCharge(n).amount);
    });
    box.appendChild(table);
    return { box, ticked: now ? (owed.paid > 0 ? 'Balance due' : 'Payment in full') : null };
  }

  // The trip in the quote's own words, one line a rental, its lines parted
  // by dots, so the customer signs for the journey their quote named.
  function ccaTrip(trip) {
    const words = trip.trip_type === 'dropoff_pickup'
      ? legsOf(trip).map(leg => legDescription(trip, leg))
      : [quoteDescription(trip)];
    return words.map(w => String(w || '').split(/\s*\n\s*/).filter(Boolean).join(' · ')).join('\n');
  }

  function cardAuthorization(subject) {
    const trip = subject.trip || {};
    const blank = !trip.id;
    const card = el('article', `scheduler-form ${CCA}`);

    const head = el('header', `${CCA}__head`);
    const logo = el('img', `${CCA}__logo`);
    logo.src = '/scheduler/brand/logo.svg';
    logo.alt = 'Escamilla Tour Buses';
    const company = el('div', `${CCA}__company`);
    company.appendChild(el('p', `${CCA}__company-name`, 'Escamilla Tour Buses, LLC'));
    for (const text of LETTERHEAD) company.appendChild(el('p', null, text));
    head.append(logo, company);
    card.appendChild(head);

    const titled = el('div', `${CCA}__title-row`);
    titled.appendChild(el('h2', `${CCA}__title`, 'Credit card authorization'));
    const ref = el('dl', `${CCA}__ref`);
    for (const [label, value] of [['Estimate no.', blank ? '' : trip.trip_ref || ''], ['Date', today()]]) {
      ref.append(el('dt', null, label), el('dd', `${CCA}__typed`, value));
    }
    titled.appendChild(ref);
    card.appendChild(titled);
    card.appendChild(el('p', `${CCA}__intro`,
      'Fill in every section, sign, and return this form by fax or in person; please do not email card numbers. '
      + 'We charge the card through CardPointe and destroy this form once the charge is processed.'));

    const billTo = blank ? [''] : billToLines(trip);
    const { box, ticked } = ccaAmount(trip, blank);
    const charge = el('div', `${CCA}__charge`);
    charge.append(ccaGrid(
      ccaField('Customer', billTo[0], 5),
      ccaField('Address', billTo.slice(1).join(', '), 7),
      ccaField('Contact', blank ? '' : trip.booking_contact_name, 3),
      ccaField('Phone', blank ? '' : showPhone(trip.booking_contact_phone), 3),
      ccaField('Email', blank ? '' : trip.booking_contact_email, 6),
      ccaField('Trip', blank ? '' : ccaTrip(trip), 12),
      ccaChecks('This payment is', ['Deposit', 'Balance due', 'Payment in full', 'Other'], ticked),
    ), box);
    card.appendChild(ccaSection('01', 'Trip and charge', charge));

    card.appendChild(ccaSection('02', 'Cardholder', ccaGrid(
      ccaField('Name on card', '', 5),
      ccaField('Email (for the receipt)', '', 4),
      ccaField('Phone', '', 3),
      ccaField('Billing address', '', 6),
      ccaField('City', '', 3),
      ccaField('State', '', 1),
      ccaField('ZIP code', '', 2),
    )));

    // Sixteen boxes in fours, for the pen; an American Express leaves one.
    const number = ccaField('Card number', '', 8, false);
    const digits = el('div', `${CCA}__digits`);
    for (let g = 0; g < 4; g += 1) {
      const group = el('span', `${CCA}__digit-group`);
      for (let d = 0; d < 4; d += 1) group.appendChild(el('span', `${CCA}__digit`));
      digits.appendChild(group);
    }
    number.lastChild.replaceWith(digits);
    card.appendChild(ccaSection('03', 'Card', ccaGrid(
      number,
      ccaField('Expires MM / YY', '', 2, false),
      ccaField('Security code', '', 2, false),
    )));

    const sign = ccaGrid(
      ccaField('Cardholder signature', '', 6, false),
      ccaField('Printed name', '', 4, false),
      ccaField('Date', '', 2, false),
    );
    sign.classList.add(`${CCA}__sign`);
    card.appendChild(ccaSection('04', 'Authorization',
      el('p', `${CCA}__statement`,
        'I, the cardholder named above, authorize Escamilla Tour Buses, LLC to charge the card above for the amount shown, '
        + `which includes a ${window.SchedulerBilling.cardFeeWords} credit card fee, for the charter trip described on this form. `
        + 'I confirm I am authorized to use this card, and I agree not to dispute this charge with my card issuer '
        + 'as long as the service is provided as agreed.'),
      sign));

    const office = el('div', `${CCA}__office`);
    office.appendChild(el('h3', `${CCA}__office-title`, 'Office use only'));
    office.appendChild(ccaGrid(
      ccaField('Processed by', '', 3, false),
      ccaField('Date', '', 2, false),
      ccaField('Amount charged', '', 2, false),
      ccaField('CardPointe auth code', '', 3, false),
      ccaField('Form destroyed on', '', 2, false),
    ));
    card.appendChild(office);
    card.appendChild(el('p', `${CCA}__foot`, `Fax ${COMPANY.fax} · ${COMPANY.address}`));
    return card;
  }

  /* THE FILE A SAVED QUOTE IS NAMED, which is the title Chrome's Save as PDF
     offers: the trip's first day and `qt`, 2026-12-05-qt, which is how the
     office already names the ones QuickBooks makes. A blank one has no day
     and keeps the page's own title. */
  /* ── THE WEEK SCHEDULE ────────────────────────────────────────────────────
     The office's billing report of a week, in its own format and layout: Legal
     landscape, five buses a sheet, a row per bus and a column per day, and a
     card per trip leg on each bus across the days it covers. Only the look is
     this app's. Where a trip sits, its lane and its colour come from week.js,
     which the board places with too, so the sheet and the board cannot
     disagree. */
  const WEEK = window.SchedulerWeek;
  const BUSES_PER_SHEET = 5;
  const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  // The crew in the order a card lists them. After the trip the one thing a
  // role still says is whether a relief driver took over, so only a relief
  // driver carries a mark, the board's handover arrows. A numbered relief is
  // on the bus their row sits on, paid once.
  const CREW_ORDER = ['driver', 'co-driver', 'relief'];
  const RELIEF_ICON = '#i-arrows--horizontal';

  const dayOf = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const plusDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // "September 21-27, 2026", or across a month or a year as the office writes it.
  function weekTitle(first) {
    const last = plusDays(first, 6);
    const a = MONTHS[first.getMonth()], b = MONTHS[last.getMonth()];
    if (first.getFullYear() !== last.getFullYear()) {
      return `${a} ${first.getDate()}, ${first.getFullYear()}-${b} ${last.getDate()}, ${last.getFullYear()}`;
    }
    return a === b
      ? `${a} ${first.getDate()}-${last.getDate()}, ${last.getFullYear()}`
      : `${a} ${first.getDate()}-${b} ${last.getDate()}, ${last.getFullYear()}`;
  }

  /* A value a detail line prints. A status word is left out of a field
     that should hold a number or a reference, so "pending" and the office's
     other holding words print as an empty line to write on. */
  const HOLDING_WORDS = ['draft', 'hold', 'working on approval', 'check in mail'];
  function detailText(value) {
    if (value === undefined || value === null) return '';
    const text = String(value).trim();
    const words = text.toLowerCase().replace(/\s+/g, ' ');
    return !text || words.includes('pending') || HOLDING_WORDS.includes(words) ? '' : text;
  }
  const weekMoney = n => (Number(n) ? `$${Number(n).toLocaleString('en-US')}` : '');
  const milesText = n => (n == null || n === '' ? '' : String(Number(n) % 1 === 0 ? Number(n) : Number(n).toFixed(1)));
  // The first of several, and how many more, as "4471 +1".
  const firstAndMore = (first, count) => {
    const extra = Math.max(0, (Number(count) || 0) - 1);
    if (!first) return extra > 0 ? `${extra + 1} on file` : '';
    return extra > 0 ? `${first} +${extra}` : String(first);
  };
  // "10:40a", the board's short form, so three times and their labels share
  // one day's width.
  const weekClock = t => {
    const [h, m] = String(t || '').split(':');
    const hr = Number(h);
    if (!t || !Number.isFinite(hr) || m === undefined) return '--:--';
    return `${hr % 12 || 12}:${m}${hr < 12 ? 'a' : 'p'}`;
  };
  // What a card line with nothing to print holds, so it keeps its height: a
  // plain space collapses, and the line would vanish.
  const BLANK = '\u00a0';
  // A driver's pay under the "$" its line prints: "250", or nothing to write on.
  const payText = n => (Number(n) ? Number(n).toLocaleString('en-US') : '');

  // The trip's miles: what the Route tab worked out, or its stops added up.
  function milesOf(trip) {
    if (trip.est_miles != null) return trip.est_miles;
    const sum = (trip.trip_stops || []).filter(s => s.type !== 'day' && s.type !== 'sleeper')
      .reduce((n, s) => n + (parseFloat(s.miles) || 0), 0);
    return sum > 0 ? sum : null;
  }

  // An assignment's crew in role order, each in a role that is on.
  function crewOnBus(assignment) {
    const saved = Array.isArray(assignment.active_roles)
      ? assignment.active_roles.map(r => String(r).split(':')[0]) : null;
    return (assignment.trip_drivers || [])
      .filter(d => d.drivers && (!saved || d.role === 'relief' || saved.includes(d.role || 'driver')))
      .sort((a, b) => CREW_ORDER.indexOf(a.role || 'driver') - CREW_ORDER.indexOf(b.role || 'driver'));
  }

  function weekIcon(href, cls) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', cls);
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', href);
    svg.appendChild(use);
    return svg;
  }

  // A ruled line of labelled fields, one to four across, each label printed
  // whether or not it has a value, so every card rules the same lines.
  function detailLine(fields) {
    const line = el('div', 'scheduler-weekform__detail');
    line.dataset.fields = String(fields.length);
    for (const [label, value] of fields) {
      const field = el('span', 'scheduler-weekform__field');
      field.append(el('span', 'scheduler-weekform__label', label),
        el('span', 'scheduler-weekform__value', detailText(value)));
      line.appendChild(field);
    }
    return line;
  }

  /* The stripe at a leg's end: 45° bands 4px along the edge and 4px apart,
     drawn as shapes, because a pattern prints soft. More than a row's height
     of them; the strip cuts the rest. The end leans one way and the start the
     other, as on the board. */
  function weekStripe(side) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '8');
    svg.setAttribute('height', '400');
    svg.setAttribute('viewBox', '0 0 8 400');
    const d = [];
    for (let y = -16; y < 416; y += 8) {
      d.push(side === 'end'
        ? `M0 ${y}V${y + 4}L8 ${y - 4}V${y - 8}Z`
        : `M0 ${y}V${y + 4}L8 ${y + 12}V${y + 8}Z`);
    }
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d.join(''));
    svg.appendChild(path);
    const strip = el('span', `scheduler-weekform__stripe scheduler-weekform__stripe--${side}`);
    strip.setAttribute('aria-hidden', 'true');
    strip.appendChild(svg);
    return strip;
  }

  function weekCard(bar) {
    const { trip, assignment, place, lane, of } = bar;
    const hue = WEEK.hueFor(trip);
    const card = el('div', `scheduler-weekform__trip scheduler-weekform__trip--${hue}`);
    card.style.gridColumn = `${place.start + 1} / span ${place.span}`;
    card.style.gridRow = String(lane + 1);
    // Its lines keep to the first day's width, however many
    // days the colour runs across.
    card.style.setProperty('--scheduler-week-span', String(place.span));
    card.dataset.trip = trip.destination || 'Trip';
    // An edge where the trip runs on past the week is marked as the board
    // marks it, with a column of squares: real boxes, because a pattern prints
    // soft. More than a row's height of them; the edge cuts the rest.
    for (const [on, side] of [[place.fromPrev, 'start'], [place.toNext, 'end']]) {
      if (!on) continue;
      const edge = el('span', `scheduler-weekform__edge scheduler-weekform__edge--${side}`);
      edge.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 32; i++) edge.appendChild(el('i'));
      card.appendChild(edge);
    }
    // A leg that leaves the group or fetches it is striped at one end, as the
    // board stripes it. The strip lies inside a continuing edge's squares.
    const split = SHAPE.isSplit(trip);
    const pickup = split && SHAPE.isPickup(trip, bar.leg.key);
    const oneWay = !split && SHAPE.legOf(trip, bar.leg.key)?.kind === 'one_way';
    const stripe = oneWay || (split && !pickup) ? 'end' : pickup ? 'start' : null;
    if (stripe) {
      card.classList.add(`scheduler-weekform__trip--stripe-${stripe}`);
      const inside = stripe === 'start' ? place.fromPrev : place.toNext;
      card.style.setProperty('--scheduler-week-stripe-inset', inside ? '3px' : '0px');
      card.appendChild(weekStripe(stripe));
    }
    // A trip that began last week is only its continuation here, as on the
    // board: repeating its lines on Monday reads as the trip starting again.
    if (place.fromPrev) {
      card.classList.add('scheduler-weekform__trip--continued');
      return card;
    }

    /* WHAT THE DATABASE KNOWS, on the trip's colour: where, for whom, the
       three times and the crew. */
    const facts = el('div', 'scheduler-weekform__facts');
    const top = el('div', 'scheduler-weekform__trip-top');
    top.appendChild(el('span', 'scheduler-weekform__destination', trip.destination || 'Trip'));
    if (of) top.appendChild(el('span', 'scheduler-weekform__of', of));
    const billing = window.SchedulerBilling?.of(trip);
    if (billing && (billing.rung === 'paid_full' || billing.rung === 'overpaid')) {
      const paid = el('span', 'scheduler-weekform__paid', billing.rung === 'overpaid' ? 'OVERPAID' : 'PAID');
      const on = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(billing.datePaid || ''));
      if (on) paid.appendChild(el('span', 'scheduler-weekform__paid-date', ` ${Number(on[2])}/${Number(on[3])}`));
      top.appendChild(paid);
    }
    facts.appendChild(top);

    facts.appendChild(el('div', 'scheduler-weekform__line', trip.customer || BLANK));
    // The booking contact, or else the trip's first day-of contact.
    const first = Array.isArray(trip.trip_contacts) ? SHAPE.allContacts(trip)[0] : null;
    const who = trip.booking_contact_name || trip.booking_contact_phone
      ? [trip.booking_contact_name, trip.booking_contact_phone]
      : first ? [first.name, first.phone] : [trip.trip_contact_1_name, trip.trip_contact_1_phone];
    facts.appendChild(el('div', 'scheduler-weekform__line scheduler-weekform__contact',
      [who[0], who[1] ? showPhone(who[1]) : ''].filter(Boolean).join(' ') || BLANK));

    const times = el('div', 'scheduler-weekform__times');
    for (const [label, t] of [['Out', bar.leg.depart], ['Spot', bar.leg.spot], ['Back', bar.leg.back]]) {
      const time = el('span', 'scheduler-weekform__time');
      time.append(el('span', 'scheduler-weekform__label', label), el('span', 'scheduler-weekform__value', weekClock(t)));
      times.appendChild(time);
    }
    facts.appendChild(times);

    // A column per driver, ruled apart, with the pay line's "$" under each
    // name. Only a relief driver is marked, with the board's handover arrows.
    const crew = crewOnBus(assignment);
    const columns = String(Math.max(1, crew.length));
    const crewLine = el('div', 'scheduler-weekform__crew');
    crewLine.dataset.fields = columns;
    // A partner's bus names its driver, its partner's own, where ours name theirs.
    if (assignment.partner_id && assignment.partner_driver) {
      crewLine.appendChild(el('span', 'scheduler-weekform__driver', assignment.partner_driver.name));
    }
    for (const d of crew) {
      const person = el('span', 'scheduler-weekform__driver');
      if (String(d.role).startsWith('relief')) {
        const mark = weekIcon(RELIEF_ICON, 'scheduler-weekform__role');
        mark.setAttribute('aria-label', 'Relief');
        person.appendChild(mark);
      }
      person.appendChild(el('span', null, d.drivers.short_name || d.drivers.name || ''));
      crewLine.appendChild(person);
    }
    // A vehicle the customer drives says so, where a seat left empty is a line for the pen.
    if (!crewLine.children.length) crewLine.appendChild(el('span', 'scheduler-weekform__driver', assignment.self_drive ? 'Customer drives' : BLANK));
    facts.appendChild(crewLine);
    card.appendChild(facts);

    /* THE LINES WRITTEN IN BY HAND, on white, where the database has nothing
       yet. They share whatever height the card has left, each ruled at its
       foot to write on; print.css sizes them from how many there are. */
    const write = el('div', 'scheduler-weekform__write');
    const lines = el('div', 'scheduler-weekform__lines');
    const po = firstAndMore(trip.po_ref, (trip.trip_pos || []).length);
    const pay = detailLine(crew.length ? crew.map(d => ['$', payText(d.pay)]) : [['$', '']]);
    pay.classList.add('scheduler-weekform__pay');
    lines.appendChild(pay);
    lines.appendChild(detailLine([['Mi:', milesText(milesOf(trip))], ['Act:', milesText(trip.actual_miles)]]));
    lines.appendChild(detailLine([['Qt:', weekMoney(trip.quoted_price)],
      ['Inv:', firstAndMore(trip.invoice_number, (trip.trip_invoices || []).length)]]));
    // The PO has a line of its own, the one field long enough to need it.
    lines.appendChild(detailLine([['PO:', po]]));
    const payments = [...(trip.trip_payments || [])]
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .filter(p => p.ref || Number(p.amount))
      .map(p => [p.method, p.ref, weekMoney(p.amount)].filter(Boolean).join(' '));
    lines.appendChild(detailLine([['Pmt:', payments.join(' · ')]]));
    lines.style.setProperty('--scheduler-week-lines', String(lines.children.length));
    write.appendChild(lines);
    card.appendChild(write);
    return card;
  }

  /* Every leg of every trip on a bus this week, with the days it covers, as
     the board places them: one card per bus the leg is on, a bus a partner
     covers under its partner, `partner:<id>`. */
  const partnerKey = a => `partner:${a.partner_id}`;
  function barsOfWeek(trips, first) {
    const last = plusDays(first, 6);
    const byBus = new Map();
    // Each bus on its route's days and times, as the board draws it, numbered on its leg.
    for (const trip of trips) {
      const nth = new Map();
      for (const leg of WEEK.rangesOf(trip)) {
        const place = WEEK.clip(leg.from, leg.to, first, last);
        for (const assignment of leg.vehicles.filter(a => a.bus_id || a.partner_id)) {
          const i = nth.get(leg.key) ?? 0;
          nth.set(leg.key, i + 1);
          if (!place) continue;
          const key = assignment.bus_id ?? partnerKey(assignment);
          if (!byBus.has(key)) byBus.set(key, []);
          byBus.get(key).push({
            trip, leg, assignment, place: { ...place },
            of: leg.count > 1 ? `${i + 1}/${leg.count}` : '',
          });
        }
      }
    }
    return byBus;
  }

  /* A row's head: the bus number or partner's name, or a later type's
     drawing in the number's place, named for a reader as "Van 001". */
  function weekHead(bus) {
    const head = el('div', 'scheduler-weekform__bus', bus && !bus.icon ? bus.head : '');
    if (bus?.icon) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      for (const [k, v] of [['width', '16'], ['height', '16'], ['viewBox', '0 0 32 32'], ['fill', 'currentColor'], ['role', 'img'],
        ['aria-label', `${window.SchedulerVehicles.title(bus.type)} ${bus.head}`]]) svg.setAttribute(k, v);
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', bus.icon);
      svg.appendChild(use);
      head.appendChild(svg);
    }
    return head;
  }

  function weekSchedule(subject) {
    const first = dayOf(subject.week);
    const byBus = barsOfWeek(subject.trips || [], first);
    /* Every active bus, and an inactive one only in a week it has a trip, in
       the board's order, vehicles.js's, grouped by type; then a row for each
       partner covering a bus that week, headed with its name, as the board
       has one below the fleet. A vehicle of each type after the first, a
       van among them, wears its type's drawing in its number's place, as on
       the board, so it never reads as one more coach. */
    const Vehicles = window.SchedulerVehicles;
    const partners = new Map();
    for (const [key, bars] of byBus) if (String(key).startsWith('partner:')) partners.set(key, bars[0].assignment.partner?.name || 'Partner');
    const fleet = Vehicles.order((subject.buses || []).filter(b => b.status === 'active' || byBus.has(b.id)));
    const firstType = fleet.length ? Vehicles.key(fleet[0]) : null;
    const buses = [
      ...fleet.map(b => ({ key: b.id, head: String(b.number ?? ''), type: b.type,
        icon: Vehicles.key(b) === firstType ? null : Vehicles.iconOf(b.type) })),
      ...[...partners].sort((a, b) => a[1].localeCompare(b[1])).map(([key, name]) => ({ key, head: name, partner: true })),
    ];
    const pages = Math.max(1, Math.ceil(buses.length / BUSES_PER_SHEET));
    const title = weekTitle(first);
    const today = new Date();
    const printedOn = `${MONTHS[today.getMonth()].slice(0, 3)} ${today.getDate()}, ${today.getFullYear()}`;
    const sheets = [];
    for (let p = 0; p < pages; p++) {
      const card = el('article', 'scheduler-form scheduler-weekform');
      const head = el('header', 'scheduler-weekform__head');
      const logo = el('img', 'scheduler-weekform__logo');
      logo.src = 'brand/logo.svg';
      logo.alt = 'Escamilla Tour Buses';
      // The day it was printed, so a sheet on the wall says how current it is.
      const stamp = el('div', 'scheduler-weekform__stamp');
      stamp.append(el('p', 'scheduler-weekform__printed', `Printed ${printedOn}`),
        el('p', 'scheduler-weekform__title', pages > 1 ? `${title} — Page ${p + 1} of ${pages}` : title));
      head.append(logo, stamp);
      card.appendChild(head);

      const grid = el('div', 'scheduler-weekform__grid');
      grid.style.setProperty('--scheduler-week-rows', String(BUSES_PER_SHEET));
      const days = el('div', 'scheduler-weekform__days');
      days.appendChild(el('div', 'scheduler-weekform__corner'));
      for (let d = 0; d < 7; d++) {
        const date = plusDays(first, d);
        const day = el('div', 'scheduler-weekform__day');
        day.append(el('span', null, WEEKDAYS[date.getDay()]), el('span', null, String(date.getDate())));
        days.appendChild(day);
      }
      grid.appendChild(days);

      // The last sheet keeps its empty rows, so every sheet is ruled the same.
      for (let r = 0; r < BUSES_PER_SHEET; r++) {
        const bus = buses[p * BUSES_PER_SHEET + r];
        const row = el('div', 'scheduler-weekform__row');
        row.appendChild(weekHead(bus));
        for (let d = 0; d < 7; d++) {
          // Placed by hand: the lanes already hold these columns in the same
          // row, and a cell left to find its own place is pushed past them.
          const cell = el('div', 'scheduler-weekform__cell');
          cell.style.gridColumn = String(d + 2);
          row.appendChild(cell);
        }
        const lanes = el('div', 'scheduler-weekform__lanes');
        const bars = bus ? byBus.get(bus.key) || [] : [];
        // One lane stretches its cards to the row's height; two or more stack.
        const laneCount = bars.length ? WEEK.assignLanes(bars) : 0;
        lanes.dataset.lanes = String(laneCount);
        for (const bar of bars) lanes.appendChild(weekCard(bar));
        // A day line a trip runs across in every lane is left undrawn, so the
        // trip's colour runs on unbroken.
        for (let d = 0; d < 6 && laneCount; d++) {
          const across = new Set(bars.filter(b => b.place.start <= d && b.place.start + b.place.span - 1 > d).map(b => b.lane));
          if (across.size === laneCount) row.children[d + 1].dataset.inside = '';
        }
        row.appendChild(lanes);
        grid.appendChild(row);
      }
      card.appendChild(grid);
      sheets.push(card);
    }
    return sheets;
  }

  /* WHAT DID NOT FIT. A crowded row is not squeezed and clipped;
     this names the trips instead, above the sheet and off the paper, so a
     crowded day is seen before it is printed rather than after. */
  function weekOverflow(card) {
    const cut = [];
    for (const lanes of card.querySelectorAll('.scheduler-weekform__lanes')) {
      const bottom = lanes.getBoundingClientRect().bottom + 1;
      for (const trip of lanes.querySelectorAll('.scheduler-weekform__trip')) {
        if (trip.getBoundingClientRect().bottom > bottom) cut.push(trip.dataset.trip);
      }
    }
    return cut;
  }

  function showWeekCut(sheetEl) {
    sheetEl.querySelector(':scope > .scheduler-weekform__cut')?.remove();
    const cut = [...sheetEl.querySelectorAll(':scope > .scheduler-weekform')].flatMap(weekOverflow);
    if (!cut.length) return;
    const box = el('div', 'rux--inline-notification rux--inline-notification--warning scheduler-weekform__cut');
    const inner = el('div', 'rux--inline-notification__details');
    const text = el('div', 'rux--inline-notification__text-wrapper');
    text.append(el('p', 'rux--inline-notification__title', 'Some trips do not fit their row.'),
      el('p', 'rux--inline-notification__subtitle', `They will be cut off on paper: ${[...new Set(cut)].join(', ')}.`));
    inner.appendChild(text);
    box.appendChild(inner);
    sheetEl.prepend(box);
  }

  /* ── THE BINDER: ITS COVER, ITS SPINE AND ITS MONTH DIVIDERS ──────────────
     The office files its confirmed trips in one ring binder a year. This
     draws the sheet that slides into the binder's front pocket, the strip
     that slides into its spine, and a divider for each month with that
     month's confirmed trips listed on it. The year heads all three, because
     the year is what tells one binder from the next on a shelf.

     THE YEAR IS PICKED, as the week schedule's week is: this one, the one
     the office is filing into today, and the next. The dividers read the
     year's trips; the cover and the spine read nothing, and their words can
     be typed over before they are printed. */
  // What the binder holds, on its cover and down its spine.
  const BINDER_WORD = 'Confirmed trips';
  // How a trip is filed in it, which a second person filing into it needs.
  const BINDER_FILED = 'Filed by month behind its divider, earliest trip at the front';
  /* THE MONTH A BINDER'S YEAR STARTS IN, 0 for January. A binder kept by the
     school year, August to July, is 7, and every year drawn then names both
     of its years, as 2026–27. */
  const BINDER_START = 0;
  /* The ring sizes a spine is cut for, in inches. The strip is as wide as the
     ring, which is narrower than the pocket on every binder, so it always
     slides in. */
  const SPINE_SIZES = ['1', '1.5', '2', '3', '4'];
  /* WHAT A DIVIDER'S TABLE HOLDS, in inches, measured off print.css: the
     height its rows share under the month's band and the table's head, the
     width the customer and the destination each wrap in, and a row's height
     as its padding, its rule and its lines. A trip whose names wrap takes the
     room of its lines, so a month goes on to another sheet where its rows
     stop fitting rather than at a count. */
  const DIVIDER = { rows: 7.2, customer: 2.5, destination: 2.55, pad: 0.16, row: 0.09, line: 1 / 6 };
  /* The lines a name takes in its column, measured on one line in the
     table's type by a ruler off the page, and counted a little short of the
     column's width so a word that wraps is counted. */
  let dividerRuler = null;
  function dividerLines(words, inches) {
    if (!dividerRuler) {
      dividerRuler = el('span', 'scheduler-binder__ruler');
      dividerRuler.setAttribute('aria-hidden', 'true');
      document.body.appendChild(dividerRuler);
    }
    dividerRuler.textContent = words || '';
    return Math.max(1, Math.ceil(dividerRuler.getBoundingClientRect().width / ((inches - DIVIDER.pad) * 96 * 0.92)));
  }
  const dividerRow = trip => DIVIDER.row + DIVIDER.line
    * Math.max(dividerLines(trip.customer, DIVIDER.customer), dividerLines(trip.destination, DIVIDER.destination));

  // A binder's year, which spans two where the year does not start in January.
  const binderYearName = year => (BINDER_START ? `${year}–${String(year + 1).slice(-2)}` : String(year));
  // The twelve months a binder's year holds, in filing order, each with its own year.
  const binderMonths = year => Array.from({ length: 12 }, (_, i) => ({
    month: (BINDER_START + i) % 12,
    year: year + Math.floor((BINDER_START + i) / 12),
  }));
  const isoMonth = ({ year, month }) => `${year}-${String(month + 1).padStart(2, '0')}-01`;

  // The binder the office is filing into today, and the next one.
  function binderYears() {
    const today = new Date();
    const year = today.getFullYear() - (today.getMonth() < BINDER_START ? 1 : 0);
    return [{ year }, { year: year + 1 }];
  }

  /* THE YEAR'S CONFIRMED TRIPS, a cancelled one left off, by the day each
     leaves. One request a year, so neither runs into the server's row limit. A
     year that will not answer says so on its dividers. */
  async function readBinderTrips(client, copies) {
    await Promise.all(copies.map(async copy => {
      const months = binderMonths(copy.year);
      const end = binderMonths(copy.year + 1)[0];
      const { data, error } = await client.from('trips')
        .select('id,trip_ref,start_date,customer,destination')
        .eq('confirmed', true).is('cancelled_at', null)
        .gte('start_date', isoMonth(months[0])).lt('start_date', isoMonth(end))
        .order('start_date').order('trip_ref');
      copy.trips = error ? null : data || [];
    }));
  }

  /* WHAT IS TYPED ON ONE SHEET IS TYPED ON THE REST. The word is on the cover
     and down the spine in every size, so a field is known by what it says
     and for which year rather than by where it is drawn: typing into one
     writes the others, and a size drawn afterwards starts from what was
     typed. */
  const binderWords = new Map();
  const binderFields = new Map();

  function binderField(tag, cls, key, words, name) {
    const field = el(tag, `${cls} scheduler-binder__typed`, binderWords.get(key) ?? words);
    field.dataset.binderKey = key;
    field.dataset.name = name;
    if (!binderFields.has(key)) binderFields.set(key, new Set());
    binderFields.get(key).add(field);
    return field;
  }

  function onBinderTyped(event) {
    const field = event.target.closest?.('[data-binder-key]');
    if (!field) return;
    /* Chrome leaves a line break in a field typed empty, and print.css shows
       a field's name only in one that holds nothing. */
    if (!field.textContent.trim()) field.replaceChildren();
    const key = field.dataset.binderKey;
    binderWords.set(key, field.textContent);
    for (const other of binderFields.get(key) || []) {
      if (other !== field) other.textContent = field.textContent;
    }
  }

  // A sheet of the binder, which says when its year names two.
  function binderSheet(kind) {
    const card = el('article', `scheduler-form scheduler-binder scheduler-binder--${kind}`);
    if (BINDER_START) card.classList.add('scheduler-binder--span');
    return card;
  }

  function binderLogo() {
    const logo = el('img', 'scheduler-binder__logo');
    logo.src = '/scheduler/brand/logo.svg';
    logo.alt = 'Escamilla Tour Buses';
    return logo;
  }

  // A block of the binder's colour: the year's on a spine, the word's on a cover, the month's on a divider.
  const binderFill = cls => el('div', `${cls} scheduler-binder__fill`);

  // THE COVER, a whole sheet: the logo, the year, the word in its block, and how the binder is filed.
  function binderCover({ year }) {
    const card = binderSheet('cover');
    const block = binderFill('scheduler-binder__block');
    block.appendChild(binderField('span', 'scheduler-binder__word', `word:${year}`, BINDER_WORD, 'Label'));
    card.append(
      binderLogo(),
      el('p', 'scheduler-binder__year', binderYearName(year)),
      block,
      el('div', 'scheduler-binder__rule'),
      binderField('p', 'scheduler-binder__filed', `filed:${year}`, BINDER_FILED, 'How it is filed'),
    );
    card.addEventListener('input', onBinderTyped);
    return card;
  }

  /* THE SPINE, a strip the full height of the sheet, centred on it, so only
     its long sides are cut. The year is upright at the top, where it lines up
     along a shelf; the word runs down the spine, so it reads the right way up
     when the binder lies flat on its back cover. */
  function binderSpine({ year }, size) {
    const card = binderSheet('spine');
    card.style.setProperty('--scheduler-binder-spine', `${size}in`);
    card.appendChild(el('p', 'scheduler-binder__cut',
      `Spine for a ${size} in binder. Print at 100% and cut along the dashed lines.`));
    const strip = el('section', 'scheduler-binder__strip');
    const block = binderFill('scheduler-binder__block');
    block.appendChild(el('span', 'scheduler-binder__year', binderYearName(year)));
    const down = el('div', 'scheduler-binder__down');
    down.appendChild(binderField('span', 'scheduler-binder__word', `word:${year}`, BINDER_WORD, 'Label'));
    strip.append(block, down, binderLogo(), binderFill('scheduler-binder__bar'));
    card.appendChild(strip);
    card.addEventListener('input', onBinderTyped);
    return card;
  }

  /* A MONTH'S DIVIDER: the month in the binder's band, large, then its
     confirmed trips in the order they leave, one line each. A month with no
     trips still has its sheet, so every month has its place in the binder,
     and a month of more than one sheet's trips goes on to another, its band
     saying it continues. */
  function binderDivider({ month, year }, trips, part, parts) {
    const card = binderSheet('divider');
    const band = binderFill('scheduler-binder__band');
    band.append(
      el('span', 'scheduler-binder__month', MONTHS[month]),
      el('span', 'scheduler-binder__of', part ? `${year}, continued` : String(year)),
    );
    card.appendChild(band);
    if (trips == null) {
      card.appendChild(el('p', 'scheduler-binder__none', "The trips can't be read right now. Reload the page."));
      return card;
    }
    if (!trips.length) {
      card.appendChild(el('p', 'scheduler-binder__none', 'No confirmed trips'));
      return card;
    }
    const count = parts.reduce((n, p) => n + p.length, 0);
    card.appendChild(el('p', 'scheduler-binder__count',
      `${count} confirmed ${count === 1 ? 'trip' : 'trips'}${parts.length > 1 ? `, sheet ${part + 1} of ${parts.length}` : ''}`));
    const table = el('table', 'scheduler-binder__trips');
    const head = el('tr');
    for (const name of ['Trip', 'Date', 'Customer', 'Destination']) head.appendChild(el('th', null, name));
    table.appendChild(el('thead')).appendChild(head);
    const body = table.appendChild(el('tbody'));
    for (const trip of trips) {
      const p = partsOf(trip.start_date);
      const row = el('tr');
      row.append(
        el('td', null, trip.trip_ref || ''),
        el('td', null, p ? `${p.weekday}, ${p.month} ${p.day}` : ''),
        el('td', null, trip.customer || ''),
        el('td', null, trip.destination || ''),
      );
      body.appendChild(row);
    }
    card.appendChild(table);
    return card;
  }

  function binderDividers({ year, trips }) {
    return binderMonths(year).flatMap(m => {
      const own = trips?.filter(t => String(t.start_date).startsWith(isoMonth(m).slice(0, 7)));
      if (!own?.length) return [binderDivider(m, own ?? null, 0, [])];
      const parts = [[]];
      let room = DIVIDER.rows;
      for (const trip of own) {
        const height = dividerRow(trip);
        if (height > room && parts.at(-1).length) { parts.push([]); room = DIVIDER.rows; }
        parts.at(-1).push(trip);
        room -= height;
      }
      return parts.map((rows, i) => binderDivider(m, rows, i, parts));
    });
  }

  // The cover is one sheet, the dividers twelve or more, the spine one strip on its sheet.
  function binder(subject, layout) {
    if (layout === 'dividers') return binderDividers(subject);
    const size = SPINE_SIZES.find(s => layout === `spine-${s}`);
    return size ? binderSpine(subject, size) : binderCover(subject);
  }

  /* THE NAME SAVE AS PDF OFFERS, from file-names.js, so a printed form is
     named as an uploaded file is. A form printed once per driver names the
     driver last, and the return leg's copy says so; the driver itinerary is
     printed once per leg and names it. */
  const { CODES, forTrip, forDay } = window.SchedulerFileNames;
  const driverCopy = subject => [nameOf(subject.seat), isReturn(subject.trip, subject.leg) ? 'return' : '']
    .filter(Boolean).join(' ');
  const envelopeFileName = subject => (subject.trip ? forTrip(subject.trip, CODES.envelope, driverCopy(subject)) : null);
  const hosFileName = subject => (subject.trip ? forTrip(subject.trip, CODES['hours-of-service'], driverCopy(subject)) : null);
  // The Detailed layout is the office's copy, so its file says so.
  const itineraryFileName = (subject, layout) => (subject.trip
    ? forTrip(subject.trip, CODES['driver-itinerary'],
      `${wordOf(subject.trip, subject.leg)}${routeName(subject.trip, subject.leg) ? `-route-${(legRow(subject.trip, subject.leg)?.routes.findIndex(r => r.id === subject.leg) ?? 0) + 1}` : ''}`
      + `${layout === 'detailed' ? '-detailed' : ''}`) : null);
  const quoteFileName = subject => (subject.trip ? forTrip(subject.trip, CODES.quote) : null);
  const cardFileName = subject => (subject.trip ? forTrip(subject.trip, CODES['card-authorization']) : null);
  const weekFileName = subject => (subject.week ? forDay(subject.week, CODES['week-schedule']) : null);

  /* ── The registry ─────────────────────────────────────────────────────── */

  const FORMS = [
    {
      id: 'driver-itinerary',
      name: 'Trip sheet',
      group: 'Drivers',
      /* A TRIP SHEET, NOT AN ITINERARY: an itinerary is the file the
         customer sends, on the Files tab, and this is the sheet the office
         draws from the Route tab's stops, miles and hours. It stands first of
         the drivers' forms because the office prints it right after the
         quote. */
      short: 'Trip sheet',
      icon: '#r-route',
      /* IT BINDS THE TRIP AND THE LEG, NOT THE BUS. The envelope binds a seat
         because it is personal, one name and one seat; the plan for the day is
         the same for every driver and every bus on the leg, and `trip_stops`
         are keyed by trip and leg with no bus among them. */
      binds: 'trip+leg',
      blank: true,
      /* One sheet for the leg, handed to each of its drivers, so its mark is
         every seat's on the leg at once. It is the driver's sheet that is
         marked, so the Detailed layout, the office's, offers no tick. Nor
         does a leg whose customer sent an itinerary: that file is the sheet
         its drivers are handed, and the board's document panel keeps its
         tick. */
      marks: { table: 'trip_drivers', column: 'itinerary_printed', by: 'crew', layout: 'simple', what: 'itinerary',
        unless: (trip, leg) => !!trip && !!legItinerary(trip, leg) },
      /* SIMPLE IS THE DRIVER'S SHEET AND DETAILED THE OFFICE'S, which adds the
         yard at both ends, each wait and the leg's miles and hours from the
         Route tab. Detailed needs a trip's route, so a blank form is Simple.
         Detailed opens first, since the office opens the form from the
         trip; a driver's way in, Trip prep or the driver's line, asks for
         Simple by name. Detailed is the Worksheet, as the bar menu and the
         sheet's own head call it, with a row of its own on a trip's list,
         first, as it stands first in that menu. */
      layouts: [
        { id: 'simple', name: 'Simple' },
        { id: 'detailed', name: 'Detailed', trip: true, first: true,
          as: { name: 'Worksheet', short: 'Worksheet', icon: '#i-printer', group: 'Pricing' } },
      ],
      // The Detailed layout's price: the Billing tab's lines as saved, and
      // the estimated miles a typed price's calculator figure falls back on
      // where the route has none. The trip's files say whether the customer
      // sent the leg an itinerary, and its customer is the Detailed layout's
      // bill-to, as the quote's. Its vehicles are the ones a relief's marks
      // name, whose drives each day's figures share out.
      columns: [
        'quoted_price', 'est_miles', 'booking_contact_email',
        'trip_quote_lines(position,kind,leg,item,description,quantity,cost,amount,cost_typed,miles,dead_miles,rate)',
        'trip_assignments(id,leg,route_id,partner_id,self_drive,buses:bus_id(number,type))',
        'trip_documents(label,leg,leg_id,route_id,created_at)',
        'customers:customer_id(name,bill_to,usual:usual_location_id(address))',
      ],
      /* LETTER, AND NOT `exact`. The envelope must come out on one envelope;
         this runs onto as many sheets as the stops need, and the height is
         the paper's rather than a limit -- a short itinerary still draws a
         whole page of it, because that is what comes out of the printer. It
         is punched and takes the quote's margin, since the office files the
         two together. */
      page: { name: 'Letter', size: 'Letter', width: '8.5in', height: '11in', margin: '0.75in' },
      copies: subject => copiesOf(subject.trip).map(leg => ({
        ...subject,
        leg,
        // The bus came from the assignment the form was opened on, and an
        // assignment is one leg's: the other leg's copy names none, and its
        // line is blank for the pen.
        assignment: subject.assignment && onLeg(subject.trip, leg, subject.assignment) ? subject.assignment : null,
      })),
      copyName: subject => copyDays(subject.trip, subject.leg),
      // The Detailed layout's head and boxes are the quote's, typed as the quote's are.
      typed: { always: true, fields: [...ITINERARY_FIELDS, ...QUOTE_FIELDS] },
      render: itinerary,
      fileName: itineraryFileName,
      drawn: (card, blank) => { if (blank) ruleToFoot(card); },
    },
    {
      id: 'envelope',
      name: 'Driver trip envelope',
      group: 'Drivers',
      short: 'Envelope',
      icon: '#i-email',
      binds: 'assignment+seat',
      /* It can also be opened on nothing: a blank envelope to fill in by hand
         or type into, which is what the Forms page is for when no trip sent
         you there. */
      blank: true,
      marks: { table: 'trip_drivers', column: 'envelope_printed', by: 'seat', what: 'envelope' },
      /* A particular stock rather than whatever is in the tray: 6 by 9
         inches is the envelope itself, and the name is the one the office
         printer offers it as, which the bar shows beside the count. The ink
         margin is the form's own, because the stock's own margins are zero
         and a laser printer still cannot reach its edges. */
      page: { name: 'Trip Envelope, 6 × 9 in', size: '6in 9in', width: '6in', height: '9in', margin: '0.3in', exact: true },
      layouts: [
        { id: 'standard', name: 'Standard' },
        { id: 'multi-stop', name: 'Multi-stop' },
      ],
      // Print all covers the bus's whole crew, one sheet each.
      copies: subject => seatsOf(subject.assignment)
        .map(seat => ({ ...subject, seat })),
      copyName: seatCopyName,
      copyHead: seatCopyHead,
      /* What dispatch fills in can be typed over, filled or blank, as the
         itinerary and the quote can, for a change the trip does not hold yet.
         The day-of block is left alone, because the driver's pen fills it
         after the trip. */
      typed: {
        always: true,
        fields: [
          '.scheduler-envelope__value',
          '.scheduler-envelope__blank',
          '.scheduler-envelope__day',
          '.scheduler-envelope__reqs',
          '.scheduler-envelope__card',
        ],
      },
      render: envelope,
      fileName: envelopeFileName,
    },
    {
      id: 'hours-of-service',
      name: 'Hours-of-service record',
      group: 'Drivers',
      short: 'Hours of service',
      icon: '#i-time',
      /* ONE PER DRIVER, AS THE ENVELOPE IS: it is signed by one person, and the
         dates it prints count back from the day that driver's leg starts. */
      binds: 'assignment+seat',
      blank: true,
      /* The seat's own mark, as the envelope's is, and only a part-time
         driver's counts: nobody else signs one. */
      marks: { table: 'trip_drivers', column: 'hos_form_printed', by: 'seat', what: 'HOS form',
        only: seat => seat.drivers?.employment_type === 'part-time' },
      /* LETTER, HELD TO ONE SHEET, with the form in its top half and the rest
         left white. */
      page: { name: 'Letter', size: 'Letter', width: '8.5in', height: '11in', margin: '0.375in', exact: true },
      copies: subject => seatsOf(subject.assignment)
        .map(seat => ({ ...subject, seat })),
      copyName: seatCopyName,
      copyHead: seatCopyHead,
      /* A blank one can be typed into; a filled one prints what the trip
         knows and the driver's pen does the rest, which leaves Print all
         free to stack every driver's copy on the trip. */
      typed: { fields: ['.scheduler-hos__fill'] },
      // Each driver's days on duty, which fill the hours the company knows.
      reads: readDutyDays,
      render: hoursOfService,
      fileName: hosFileName,
    },
    {
      id: 'customer-quote',
      name: 'Customer quote',
      group: 'Customers',
      short: 'Quote',
      icon: '#i-request-quote',
      /* IT BINDS THE TRIP AND NOT A LEG. A quote is one price for the whole
         journey, where the itinerary is one sheet per leg and the envelope one
         per seat -- a round trip is quoted once. */
      binds: 'trip',
      blank: true,
      // What the shared list does not already carry: the price, its lines and
      // each leg's buses, the office's own contact for the customer, the needs
      // and vehicle types the Item and the seats follow, and the customer the
      // bill-to is drawn from.
      columns: [
        'quoted_price', 'bus_count', 'return_bus_count', 'pickup_address', 'booking_contact_email',
        'trip_quote_lines(id,position,kind,leg,item,description,quantity,cost,amount)',
        'vehicle_type', 'trip_assignments(route_id,leg,needs,vehicle_type,self_drive,buses:bus_id(type,capacity))', 'trip_reqs',
        'customers:customer_id(name,bill_to,usual:usual_location_id(address))',
      ],
      // NO TICK. `envelope_printed` and `itinerary_printed` are dispatch's
      // record that a driver has their paperwork; a quote is sent, and whether
      // it was is the Billing tab's business, not a form's.
      /* IT IS PUNCHED. The office files a quote in a ring binder, and a
         three-hole punch reaches about 0.66in into a Letter sheet, so the ink
         starts 0.75in in, 54 whole points. Every edge keeps that margin, so
         the sheet is centred and its back clears the holes as its face does. */
      page: { name: 'Letter', size: 'Letter', width: '8.5in', height: '11in', margin: '0.75in' },
      copies: subject => [subject],
      /* EVERY FIELD BUT THE FIGURES, ON A FILLED ONE TOO. The office corrects
         a quote before it sends it -- a contact the trip has not caught up
         with, the two times it writes TBD and settles after -- and this sheet
         leaves the app for a customer, so the last word on it is the one
         typed here. Its prices are the trip's, held by `quoteTable`. */
      typed: { always: true, fields: QUOTE_FIELDS },
      fileName: quoteFileName,
      render: quote,
      /* THE OFFICE COPY: the quote's first sheet, as typed, and each leg's
         Detailed route, in one print. It is the paper the office files when a
         quote goes out; the customer's copy is the whole quote, saved as a PDF. */
      office: { sheets: 1, form: 'driver-itinerary', layout: 'detailed' },
    },
    {
      id: 'customer-invoice',
      name: 'Customer invoice',
      group: 'Customers',
      short: 'Invoice',
      icon: '#i-document',
      binds: 'trip',
      /* It is drawn from QuickBooks, so a trip with no live invoice there has
         none to open, and one typed in by hand is named, since the bar menu
         shows its number. */
      lacks: trip => {
        const rows = trip.trip_invoices || [];
        if (rows.some(i => i.qb_id && (i.qb_status == null || i.qb_status === 'active'))) return null;
        const typed = rows.find(i => !i.qb_id)?.number ?? (rows.length ? null : trip.invoice_number);
        return typed ? `${typed} was entered by hand. It is on the Billing tab.` : 'No QuickBooks invoice yet.';
      },
      columns: [
        'booking_contact_name', 'booking_contact_phone', 'booking_contact_email', 'po_ref',
        'trip_invoices(id,number,qb_id)', 'trip_payments(amount,date,method,ref)',
        'customers:customer_id(name,bill_to,usual:usual_location_id(address))',
      ],
      page: { name: 'Letter', size: 'Letter', width: '8.5in', height: '11in', margin: '0.75in' },
      copies: subject => [subject],
      reads: readQuickBooksInvoice,
      fileName: subject => (subject.trip ? forTrip(subject.trip, CODES.invoice) : null),
      render: invoiceForm,
    },
    {
      id: 'card-authorization',
      name: 'Credit card authorization',
      group: 'Customers',
      short: 'Card authorization',
      icon: '#r-credit-card',
      // One for the whole trip, as the quote is: it charges the trip's price.
      binds: 'trip',
      blank: true,
      // The bill-to and the contact, the quote lines' words, and the money
      // billing.js reads to say what is owed.
      columns: [
        'quoted_price', 'bus_count', 'return_bus_count', 'pickup_address', 'booking_contact_email',
        'vehicle_type', 'trip_assignments(route_id,leg,needs,vehicle_type,self_drive,buses:bus_id(type,capacity))', 'trip_reqs',
        'customers:customer_id(name,bill_to,usual:usual_location_id(address))',
        'confirmed', 'contract_status', 'deposit_amount', 'balance_paid', 'date_paid',
        'po_ref', 'po_received', 'po_amount',
        'trip_payments(amount,date)', 'trip_pos(amount)',
      ],
      page: { name: 'Letter', size: 'Letter', width: '8.5in', height: '11in', margin: '0.375in', exact: true },
      copies: subject => [subject],
      // What the office fills before it is sent can be typed, filled or
      // blank; the card and the signature are the customer's pen.
      typed: { always: true, fields: CCA_FIELDS },
      fileName: cardFileName,
      render: cardAuthorization,
    },
    {
      id: 'week-schedule',
      name: 'Week schedule',
      group: 'Schedule',
      short: 'Week schedule',
      icon: '#i-calendar',
      binds: 'week',
      // The margin is 18 CSS pixels, so the grid starts on a whole pixel.
      page: { name: 'Legal, landscape', size: '14in 8.5in', width: '14in', height: '8.5in', margin: '0.1875in', exact: true },
      // The weeks around the one asked for, which the list steps through;
      // one week is printed at a time, never the list.
      copies: subject => [subject],
      copyName: subject => weekTitle(dayOf(subject.week)),
      oneAtATime: true,
      fileName: weekFileName,
      render: weekSchedule,
      afterDraw: showWeekCut,
    },
    {
      id: 'binder',
      name: 'Binder cover, spine and dividers',
      group: 'Office',
      short: 'Binder',
      icon: '#i-folder',
      /* IT BINDS NO TRIP. Every other form is drawn from a trip, a bus or a
         week; this one is drawn from a year, so it opens from the Forms page
         alone and a trip's list leaves it off. */
      binds: null,
      /* LETTER, ONE SHEET TO A CARD: a cover is the sheet, a strip is cut from
         one, and a divider is one, punched, keeping its own margin. */
      page: { name: 'Letter', size: 'Letter', width: '8.5in', height: '11in', margin: '0.375in', exact: true },
      /* THE COVER, THE DIVIDERS, OR THE SPINE IN ONE RING SIZE. A binder that
         fills up is swapped for a wider one, and only its spine is printed
         again. */
      layouts: [
        { id: 'cover', name: 'Cover' },
        { id: 'dividers', name: 'Month dividers' },
        ...SPINE_SIZES.map(size => ({ id: `spine-${size}`, name: `Spine, ${size} in` })),
      ],
      // A copy is a year, this binder's and the next.
      copies: binderYears,
      copyName: subject => binderYearName(subject.year),
      reads: readBinderTrips,
      // The word and how it is filed, on the cover and the spine.
      typed: { always: true, fields: ['.scheduler-binder__typed'] },
      render: binder,
    },
  ];

  /* ── The page ─────────────────────────────────────────────────────────────
     With no ?form= it lists the forms. With one, it reads that form's subject
     by id and draws it.

     IT READS WHAT IT NEEDS, not the board's TRIP_COLUMNS. The board reads a
     week of trips for the grid, the panel and every tab; a form reads one
     subject and the handful of columns it prints. One list serving both would
     grow to the union of the two.

     IT BINDS THE ASSIGNMENT, not the trip: a bar on the board is one bus on
     one leg, and a round trip's legs carry different dates, a different bus
     and a different crew. Reading trip_assignments by id answers all of it in
     one request. */

  /* One bus on one leg with its seats, named once: Print all reads the trip's
     other buses with this same list, and a column left out of one copy of it
     is a seat the form drops without saying so. */
  const BUS_SEATS_QUERY = [
    'id', 'leg', 'route_id', 'position', 'bus_id', 'fuel_card_number',
    'buses:bus_id(number,type)', 'partner_id', 'partner:partner_id(name)',
    'trip_drivers(id,driver_id,role,relief_number,also_on,instructions,envelope_printed,itinerary_printed,hos_form_printed,drivers:driver_id(name,short_name,employment_type))',
  ].join(',');

  /* Outbound before return, then along the trip: the order the hub lists a
     trip's buses in, and the order Print all stacks their envelopes. */
  const byLegThenPosition = (a, b) => (a.leg === b.leg
    ? (a.position ?? 0) - (b.position ?? 0)
    : a.leg === 'return' ? 1 : -1);

  /* The bus, its seats and its trip, with the trip's tick for this form where
     the form keeps one on the leg. */
  const assignmentQuery = form => BUS_SEATS_QUERY + ',' + [
    'trips:trip_id(' + [
      'id', 'trip_ref', 'customer', 'destination', 'trip_type',
      'start_date', 'end_date', 'return_start_date', 'return_end_date',
      'departure_time', 'spot_time',
      'trip_reqs',
      'booking_contact_name', 'booking_contact_phone',
      'trip_contact_1_name', 'trip_contact_1_phone',
      'trip_contact_2_name', 'trip_contact_2_phone',
      'trip_contact_3_name', 'trip_contact_3_phone',
      'trip_contact_4_name', 'trip_contact_4_phone',
      'trip_contact_5_name', 'trip_contact_5_phone',
      'trip_contact_1_leg', 'trip_contact_2_leg', 'trip_contact_3_leg', 'trip_contact_4_leg', 'trip_contact_5_leg',
      'trip_legs(id,leg,kind,start_date,end_date,bus_count,created_at,trip_routes(id,position,name))',
      'trip_contacts(id,position,leg_id,contact_id,name,phone)',
      'trip_stops(id,leg,route_id,position,type,name,address,spot,arrive,relief_swaps)',
      /* The trip's buses, for a co-driver who moves between them, the ones
         they ride and who rides this one, and for a relief's swaps. */
      'trip_assignments(id,leg,route_id,partner_id,self_drive,buses:bus_id(number,type),trip_drivers(id,role,relief_number,also_on,drivers:driver_id(name,short_name)))',
      ...(form.marks?.by === 'leg' ? LEGS.map(leg => `${form.marks.column}_${leg}`) : []),
    ].join(',') + ')',
  ].join(',');

  const params = new URLSearchParams(location.search);
  const formOf = id => FORMS.find(f => f.id === id) || null;

  /* Framed in the board's viewer, or standing on its own. The sheet is the
     same either way; only the shell around it differs, so the page says which
     it is once and the stylesheet answers. */
  const framed = window.self !== window.top;
  if (!framed) {
    document.documentElement.setAttribute('data-rux-standalone', '');
    document.getElementById('scheduler-print-shell').hidden = false;
  }

  /* THE TOOLBAR IS THE PANEL'S, WHERE THERE IS A PANEL. A stored file carries
     its buttons in the document panel's own row, so a form carries its buttons
     there too and every document in that panel reads the same way. The page
     hands the panel the controls it built and the panel holds them; its own
     bar then has nothing to show and stays hidden. Opened in a tab there is no
     panel, and the page's bar is the only toolbar there is.
     The frame carries the host of the panel it is in, since the board has a
     panel for the forms and one for the calculator; `window.parent` is this
     origin either way, and the guard is for a frame that is not the board's. */
  const host = (() => {
    if (!framed) return null;
    try { return window.frameElement?.schedulerHost ?? window.parent.Rux?.viewer ?? null; } catch { return null; }
  })();

  /* A new page in the frame takes the last one's controls out of the panel.
     The panel clears them when it opens a document, but a row on the hub
     moves the frame on its own, and a form that cannot be drawn has none. */
  host?.setFormControls([]);
  host?.setFormNote('');
  /* The tab the panel's print falls back to opens where this frame is now,
     not where the panel first pointed it: a row on the hub moves the frame. */
  host?.setFormLink?.(location.href);

  const bar = document.getElementById('scheduler-print-bar');
  const title = document.getElementById('scheduler-print-title');
  const controls = document.getElementById('scheduler-print-controls');
  const sheet = document.getElementById('scheduler-print-sheet');
  const note = document.getElementById('scheduler-print-note');
  const hub = document.getElementById('scheduler-print-hub');
  const count = document.getElementById('scheduler-print-count');
  const crumbs = document.getElementById('scheduler-print-crumbs');
  const crumbUp = document.getElementById('scheduler-print-crumb-up');
  const crumbHere = document.getElementById('scheduler-print-crumb-here');

  /* THE WAY BACK TO THE LIST, and only where this page stands alone: framed in
     the panel the panel's own head is the way back. Forms keeps the trip, so
     it returns to that trip's forms rather than to the bare list. */
  /* The page is named after the form it shows. The trail's way up names the
     trip's list when it goes there, so it is told apart from the side nav's
     Forms, which is every form on no trip. */
  function setCrumbs(form, trip) {
    document.title = `${form ? form.name : 'Forms'} — Scheduler`;
    if (!form) return void (crumbs.hidden = true);
    crumbUp.href = trip?.id
      ? `print.html?trip=${encodeURIComponent(trip.id)}`
      : 'print.html';
    crumbUp.textContent = trip?.id && trip.destination ? `Forms — ${trip.destination}` : 'Forms';
    crumbHere.textContent = form.name;
    crumbs.hidden = Boolean(host);
  }

  const NOTE_KIND = {
    info: 'rux--inline-notification rux--inline-notification--info',
    warning: 'rux--inline-notification rux--inline-notification--warning',
    error: 'rux--inline-notification rux--inline-notification--error',
  };

  const say = (kind, heading, body) => {
    const box = el('div', NOTE_KIND[kind] || NOTE_KIND.info);
    const inner = el('div', 'rux--inline-notification__details');
    const text = el('div', 'rux--inline-notification__text-wrapper');
    text.appendChild(el('p', 'rux--inline-notification__title', heading));
    if (body) text.appendChild(el('p', 'rux--inline-notification__subtitle', body));
    inner.appendChild(text);
    box.appendChild(inner);
    sheet.replaceChildren(box);
  };

  /* The paper. A form that names one is asking, not deciding: the paper chosen
     in the print dialog stands where the two disagree, and nothing in CSS or
     JavaScript can read which one that is. So a form names a size only when it
     is printed on one particular stock; leaving it out is `size: auto`, which
     is the browser's own default and means "whatever paper this is", and the
     form then lays out to that sheet's width and flows onto as many of them as
     it needs.

     The @page margin is always zero, because the margin goes in the box model
     instead: a print driver does not reliably honour an @page margin. A form
     that names a paper names that ink margin with it, and the width the sheet
     draws at on screen, so the page shows the shape that comes out of the
     printer. A form that names no paper keeps the page's own defaults. */
  function setPaper(form) {
    let style = document.getElementById('scheduler-print-page');
    if (!style) {
      style = el('style');
      style.id = 'scheduler-print-page';
      document.head.appendChild(style);
    }
    const paper = form?.page;
    /* WHERE THE MARGIN GOES, and it is not the same answer for both forms. A
       block's padding is at its start and its end, so on a form that runs onto
       a second sheet the middle pages have none at all and the ink goes to the
       edge of the paper. An @page margin is the only one that repeats, so a
       form that flows names it there and keeps no padding of its own on paper;
       print.css says the same thing from its side.

       A form held to one sheet keeps the margin in the box model, because it
       has no middle pages to lose and because a print driver does not
       reliably honour an @page margin -- which is what the envelope's own
       stock, 6 by 9 with zero margins of its own, was measured against.

       AN @page MARGIN IS A WHOLE NUMBER OF POINTS. Chrome sends a printer its
       printable box in whole points and drops the fraction, while the form is
       laid out to the exact width: a 0.4in margin is 28.8pt, and the box
       ended 1.2pt short of the form and cut every rule down its right side.
       0.375in is 27pt, and 36 CSS pixels, so nothing is rounded. */
    const pageMargin = paper && !paper.exact && paper.margin ? paper.margin : '0';
    style.textContent = `@page { ${paper?.size ? `size: ${paper.size}; ` : ''}margin: ${pageMargin}; }`;

    /* AND WHETHER IT IS ONE SHEET OR MANY. The envelope has to come out on one
       envelope, so print.css holds it to that height; the itinerary runs onto
       as many as its stops need. Both are fitted the same way on screen -- a
       page at a time. */
    sheet.dataset.sheet = paper?.exact ? 'exact' : 'flows';

    const root = document.documentElement.style;
    for (const [prop, value] of [
      ['--scheduler-paper-width', paper?.width],
      ['--scheduler-paper-height', paper?.height],
      ['--scheduler-paper-margin', paper?.margin],
    ]) {
      if (value) root.setProperty(prop, value);
      else root.removeProperty(prop);
    }
    // The panel sizes itself to the form, or to the list.
    host?.setViewerPage?.(form?.id ?? null);
  }

  /* THE SHEET AT THE SIZE THE ROOM ALLOWS. A form keeps the paper's own width
     on screen, so what wraps here is what wraps on paper; where the room is
     narrower than the sheet -- the 30rem viewer beside the board, a phone --
     the whole sheet is taken down together rather than reflowed. The factor is
     a number, and CSS cannot divide one length by another, so it is measured
     here and written onto the page for the stylesheet to use.

     IT WATCHES THE ROOM, NOT THE SHEET. The sheet's own width is what this
     rule sets, and an observer on it would stop hearing once the rule bound. */
  function fitPaper() {
    const page = getComputedStyle(document.documentElement);
    const paperOf = side => {
      const value = page.getPropertyValue(`--scheduler-paper-${side}`).trim();
      const inches = value.endsWith('in') ? parseFloat(value) : NaN;
      // 96 CSS pixels to the inch, which is what an inch means in CSS.
      return Number.isFinite(inches) && inches ? inches * 96 : NaN;
    };
    const wide = paperOf('width');
    const tall = paperOf('height');
    const root = document.documentElement.style;
    // A form on no named paper is fluid and wants no scaling.
    if (!Number.isFinite(wide)) return root.removeProperty('--scheduler-fit');

    const style = getComputedStyle(sheet);
    const room = sheet.clientWidth
      - parseFloat(style.paddingInlineStart) - parseFloat(style.paddingInlineEnd);
    /* A PAGE AT A TIME, WHERE THE PAGE IS THE ROOM. Standing alone the room is
       what the window leaves under the title row, and the form takes the
       smaller of the two fits, so one page of its paper is on screen entire --
       a sheet you can see all of beats one that runs off the bottom. A form
       longer than a page is still scrolled for the rest of it, as a print
       dialog scrolls; what is fitted is the page, not the whole form. The
       sheet's own padding is off the room already, which is what keeps a gap
       under the paper at every size.

       Framed in the panel only the width is fitted: the panel scrolls, and a
       short one would take the envelope down to nothing.

       THE HEIGHT FIT STOPS AT SEVEN TENTHS. Below that a form's smallest
       type is under 8px on screen, so a short window keeps the sheet there
       and the desk scrolls. The width still takes it lower, because a phone
       has no room to scroll a sheet sideways. */
    const standing = sheet.clientHeight
      - parseFloat(style.paddingBlockStart) - parseFloat(style.paddingBlockEnd);
    const height = framed || !Number.isFinite(tall) || !(standing > 0)
      ? Infinity : Math.max(0.7, standing / tall);
    const fit = Math.min(1, room / wide, height);
    if (fit > 0) root.setProperty('--scheduler-fit', String(Math.round(fit * 1000) / 1000));
  }

  if (typeof ResizeObserver === 'function') new ResizeObserver(fitPaper).observe(sheet);

  /* `every` is the list the toolbar offers and `chosen` indexes it: every
     envelope on the trip, which starts as this bus's and grows when the rest
     of the trip answers. `copies` stays this bus's, as the fallback for a trip
     that will not answer. */
  let current = null; // { form, subject, copies, every, chosen, layout, office }
  // The stack a print laid on the sheet, 'all' or 'office', taken back after it.
  let stacked = null;

  // A length written onto the root in inches, as the CSS pixels it means.
  const paperPx = name => {
    const value = getComputedStyle(document.documentElement)
      .getPropertyValue(name).trim();
    const inches = value.endsWith('in') ? parseFloat(value) : NaN;
    // 96 CSS pixels to the inch, which is what an inch means in CSS.
    return Number.isFinite(inches) ? inches * 96 : NaN;
  };

  /* WHERE THE PAPER RUNS OUT. A form that flows onto more than one sheet says
     where each one ends, because otherwise the only place anyone finds out is
     the print dialog, and a stop cut in half is found after it is printed.

     It walks the rows the way the printer does: a page holds what fits between
     its margins, `break-inside: avoid` keeps a row whole, two rows a fold may
     not part go together, and a row that will not fit starts the next page.
     The line is drawn at that row's own top, which is where the page really
     begins rather than where the measure ran out.

     The marks are laid over the form and take no room in it, so the rows below
     a break stay where the measure put them. The preview is one running sheet
     with the folds marked on it, not a stack of separate ones: the 0.8in of
     margin a real fold puts between two rows is not drawn. They are a guide --
     a printer's own unprintable margin can still take a row, and the screen
     lays a table out a pixel or so shorter than the printer -- and they are
     drawn on screen only. */
  function showPageBreaks(card) {
    // A form held to one sheet is one sheet, and has no fold to draw.
    if (sheet.dataset.sheet !== 'flows') return 1;
    const page = paperPx('--scheduler-paper-height');
    const margin = paperPx('--scheduler-paper-margin');
    const usable = page - margin * 2;
    if (!Number.isFinite(usable) || usable <= 0) return 1;
    const breaks = breakTops(card, usable);
    for (const [i, top] of breaks.entries()) {
      const mark = el('div', 'scheduler-driver-itinerary__break');
      mark.style.insetBlockStart = `${top}px`;
      mark.appendChild(el('span', 'scheduler-driver-itinerary__break-label', `Page ${i + 2}`));
      card.appendChild(mark);
    }
    return breaks.length + 1;
  }

  /* Where each sheet after the first begins, measured from the card's own top
     in CSS pixels. It reads the card in whichever document holds it, so the
     PDF can measure its print-styled copy the same way the preview measures
     the sheet on screen. */
  function breakTops(card, usable) {
    const { getComputedStyle } = card.ownerDocument.defaultView;
    /* WHAT A PRINTER MOVES WHOLE. A table or block print.css keeps together
       (`break-inside: avoid`, which it sets on screen too so this reads it) is
       itself; a table that may break is its rows; a block holding kept parts
       breaks between them, so it is its children; anything else is itself.
       Counting only rows missed the quote's signature under its table, and
       counting the terms as one block missed the folds between them. */
    const whole = e => getComputedStyle(e).breakInside === 'avoid';
    const holdsKept = e => [...e.children].some(c => whole(c) || c.matches('table') || holdsKept(c));
    // From the sheet's own top, through every positioned box between.
    const topIn = e => {
      let top = 0;
      for (let n = e; n && n !== card; n = n.offsetParent) top += n.offsetTop;
      return top;
    };
    const unit = e => ({ top: topIn(e), height: e.offsetHeight, again: 0 });
    /* A TABLE IS ITS ROWS, and its head goes with the first of them: the
       printer keeps a head with a row under it, and prints it again at the
       top of every sheet the table runs onto, so a row that starts a sheet
       has the head's height above it there. Two rows a fold may not part,
       one asking to stay with the next or the next with it, are one. */
    const rowsOf = t => {
      const parts = [...t.tBodies].flatMap(g => (whole(g) ? [g] : [...g.rows]));
      const rows = [];
      for (const [i, part] of parts.entries()) {
        const before = parts[i - 1];
        const kept = before && before.parentNode === part.parentNode
          && (getComputedStyle(before).breakAfter === 'avoid' || getComputedStyle(part).breakBefore === 'avoid');
        const last = rows[rows.length - 1];
        if (kept && last) last.height = topIn(part) + part.offsetHeight - last.top;
        else rows.push(unit(part));
      }
      const head = t.tHead?.offsetHeight || 0;
      if (!rows.length) return [unit(t)];
      if (head) {
        rows[0].height += rows[0].top - topIn(t.tHead);
        rows[0].top = topIn(t.tHead);
        for (const row of rows.slice(1)) row.again = head;
      }
      return rows;
    };
    const pieces = e => {
      if (whole(e)) return [unit(e)];
      if (e.matches('table')) return rowsOf(e);
      return holdsKept(e) ? [...e.children].flatMap(pieces) : [unit(e)];
    };
    const units = [...card.children]
      // A button is the screen's, and print.css takes it off the paper.
      .filter(e => e.offsetHeight && !e.matches('button, .scheduler-driver-itinerary__break'))
      .flatMap(pieces);
    const start = parseFloat(getComputedStyle(card).paddingBlockStart) || 0;

    // Measured first and marked after, because a mark laid over the form does
    // not move a row but reading one row at a time while inserting would.
    const breaks = [];
    let ends = usable;
    for (const { top: at, height, again } of units) {
      const top = at - start;
      if (top + height <= ends) continue;
      breaks.push(top + start);
      ends = top - again + usable;
    }
    return breaks;
  }

  /* EVERY PAGE AFTER THE PRINT'S FIRST SAYS WHAT ITS SHEET IS. Each sheet of
     a form that flows is printed on a page named for its place in the print,
     and `numberPages` gives each name its sheet's running head, so the
     Office copy's route says it is the route and the quote's terms say they
     are the quote's. The print's first page goes without, by `:first`,
     because it opens on the sheet's own head. A sheet's own first page in a
     stack carries the line too: CSS tells only the print's first page from
     the rest, and a fold chosen here to tell them apart would fall a row
     from where the printer folds wherever the measure above is a pixel out.

     A NAMED PAGE ONCE USED HOLDS TO THE END OF THE PRINT. Any change of name
     is a fold, and the empty boxes after the sheets -- a closed dialog, what
     a browser extension adds to the page -- were folded onto a blank last
     page, so the page's root takes the last sheet's name. */
  const pageName = index => `scheduler-sheet-${index + 1}`;
  function namePages(cards) {
    const named = sheet.dataset.sheet === 'flows' && cards.some(card => card.dataset.runningHead);
    for (const [i, card] of cards.entries()) card.style.page = named ? pageName(i) : '';
    document.documentElement.style.page = named ? pageName(cards.length - 1) : '';
    return named ? cards : [];
  }

  /* THE COUNT AND THE FOLDS, measured off the sheet as it stands. The rows
     have to be on screen to be measured, and the marks take no room in the
     form, so nothing moves under them once they are laid. What it counted is
     what the band says, with the paper beside it by the name the print dialog
     gives it, so what to load and what to pick are read where Print is
     pressed. A stack laid for a print is counted the same way, so each of
     its sheets is named for its running head. */
  function countSheets() {
    const cards = [...sheet.querySelectorAll(':scope > .scheduler-form')];
    if (!current || !cards.length) return;
    for (const mark of sheet.querySelectorAll('.scheduler-driver-itinerary__break')) mark.remove();
    /* MEASURED AT FULL SIZE. `zoom` lays the sheet out at the size it is
       shown, and every line rounded at that size came to a page ten pixels
       short of the paper's at seven tenths, so a row the printer moved over
       was counted on the page before. The sheet is measured unzoomed and
       shown again at its fit in the same frame, so nothing is seen to move. */
    const root = document.documentElement.style;
    const fit = root.getPropertyValue('--scheduler-fit');
    root.setProperty('--scheduler-fit', '1');
    const sheets = cards.reduce((n, card) => n + showPageBreaks(card), 0);
    if (fit) root.setProperty('--scheduler-fit', fit);
    else root.removeProperty('--scheduler-fit');
    count.textContent = [sheets === 1 ? '1 page' : `${sheets} pages`, current.form.page?.name]
      .filter(Boolean).join(' · ');
    numberPages(sheets, namePages(cards));
  }

  /* PAGE 1 OF 2 at the foot of every sheet of a form that runs to more than
     one, so a stack that is dropped goes back in order, and each named
     sheet's running head at the top of every page after the print's first.
     Both are printed in the margin, which is the page's and not the form's,
     so they move nothing on the sheet; a form of one sheet has nothing to
     number, and one held to its stock has no margin to print in. How they
     look, and the folio's words, are Design's, in rux-frame.css; what a head
     says is the sheet's, from `nameSheet`. */
  function numberPages(sheets, named) {
    let style = document.getElementById('scheduler-print-folio');
    if (!style) {
      style = el('style');
      style.id = 'scheduler-print-folio';
      document.head.appendChild(style);
    }
    const quoted = text => `"${String(text).replace(/[\\"]/g, '\\$&')}"`;
    const heads = named.flatMap((card, i) => (card.dataset.runningHead
      ? [`@page ${pageName(i)} { @top-left { content: ${quoted(card.dataset.runningHead)}; }`
        + `${card.dataset.runningDays ? ` @top-right { content: ${quoted(card.dataset.runningDays)}; }` : ''} }`]
      : []));
    style.textContent = [
      sheets > 1 && sheet.dataset.sheet === 'flows' ? '@page { @bottom-right { content: var(--frame-folio); } }' : '',
      ...heads,
      // A named page outranks a bare :first, so the print's first is named too.
      heads.length ? `@page ${pageName(0)}:first { @top-left { content: none; } @top-right { content: none; } }` : '',
    ].filter(Boolean).join('\n');
  }

  /* Counted again after anything typed or added, because a line added or a
     field typed past its width moves everything under it. After the form's
     own handler, which is what adds the line. */
  for (const type of ['input', 'click']) {
    sheet.addEventListener(type, () => setTimeout(countSheets));
  }

  /* WHAT IS TYPED SURVIVES A CHANGE OF LAYOUT OR COPY. Each copy and layout
     keeps the sheets it was drawn as, typing and added rows included, for as
     long as the page is open, and switching back puts those same sheets back.
     Nothing is stored, so a reload starts clean. */
  const drawnSheets = new Map();

  const draw = () => {
    if (!current) return;
    // By what the copy is rather than where it sits, because the list grows
    // when the trip's other buses answer.
    const copy = current.every[current.chosen];
    const key = [copy?.assignment?.id, copy?.seat?.id, copy?.leg, copy?.week, copy?.year, current.layout].join('|');
    const kept = drawnSheets.get(key);
    if (kept) {
      sheet.replaceChildren(...kept);
      countSheets();
      fitPaper();
      current.form.afterDraw?.(sheet);
      return;
    }
    // A form draws one sheet or, like the quote and its agreement, several.
    const cards = [current.form.render(current.every[current.chosen], current.layout)].flat();
    /* THE PAPER CARRIES THE PAPER'S THEME, and only the paper: every --rux-*
       token on the form resolves to ink on it, while the desk it lies on and
       the bar above it follow the theme the person keeps. It says g10 and not
       white because white is Carbon's default rather than a theme it writes a
       rule for -- `data-theme="white"` matches nothing, so a sheet asking for
       it kept the dark theme around it and the ink came out white on the
       paper. g10 is the lightest theme Carbon does write, and its ink is the
       same #161616. */
    for (const card of cards) {
      card.setAttribute('data-theme', 'g10');
      // A form opened on nothing says so, for the rules that have to show where
      // the writing goes when there is none of it anywhere.
      if (current.blank) card.dataset.blank = '';
      if (current.blank || current.form.typed?.always) letThemType(card, current.form.typed?.fields);
    }
    sheet.replaceChildren(...cards);
    drawnSheets.set(key, cards);
    for (const card of cards) current.form.drawn?.(card, current.blank);
    countSheets();
    current.form.afterDraw?.(sheet);
    /* Fitted here, with the sheet holding what it will hold. The observer
       hears the room change and not the drawing, and the first drawing lands
       after the room is already its final size. */
    fitPaper();
  };

  /* WHAT CAN BE TYPED INTO. The form's own entry says which of its fields
     take a pen and whether a filled copy takes one too, because the two forms
     answer that differently: the envelope prints what dispatch knows and only
     a blank one is typed into, where the itinerary is tidying what the
     customer sent and every line of it is open.

     What is typed is on the page and nowhere else. It prints, it is kept
     while the page is open, and it is gone when the page is closed, which is
     what a spare form in a drawer does too.

     EVERY FIELD IS NAMED FOR ITS LABEL, so a field heard rather than seen is
     not a blank: the label beside it, or in a table its column and row. */
  function fieldName(field) {
    if (field.dataset.name) return field.dataset.name;
    const before = field.previousElementSibling;
    if (before && (before.tagName === 'DT' || /__(trip-|total-)?label\b/.test(before.className))) {
      return before.textContent.trim();
    }
    const td = field.closest('td');
    // The column names head the first of a form's tables, and name the rest.
    const names = td && ([...(td.closest('table').tHead?.rows || [])].find(r => r.cells.length > 1)
      || td.closest('.scheduler-form')?.querySelector('thead tr:has(th + th)'));
    const th = names?.cells[td.cellIndex];
    if (th && td.colSpan === 1) {
      const tr = td.parentElement;
      return `${th.textContent.trim()}, row ${[...tr.parentElement.rows].indexOf(tr) + 1}`;
    }
    if (field.matches('[class*="__day"], [class*="__day"] td, [class*="__day"] th')) return 'Day';
    return field.querySelector(':scope > [class$="__label"]')?.textContent.trim() || null;
  }

  function letThemType(root, selectors) {
    const fields = (selectors || []).flatMap(sel => [...root.querySelectorAll(sel)]);
    for (const field of fields) {
      // Chrome takes plaintext-only, which keeps pasted markup out of a form
      // that is about to be printed; everything else falls back to true.
      field.contentEditable = 'plaintext-only';
      if (field.contentEditable !== 'plaintext-only') field.contentEditable = 'true';
      field.spellcheck = false;
      field.dataset.typed = '';
      field.setAttribute('role', 'textbox');
      const name = fieldName(field);
      if (name) field.setAttribute('aria-label', name);
    }
  }

  // Print all lays every envelope on the trip on the sheet, prints, and puts
  // the one copy back once the dialog closes. print.css starts each on a new
  // page, and each is exactly one envelope tall.
  const drawAll = () => {
    if (!current) return;
    sheet.replaceChildren(...current.every.flatMap(c => [current.form.render(c, current.layout)].flat()));
  };

  /* The Office copy lays this form's first sheets as they stand, typing and
     all, then the other form's copies in its layout, as freshly drawn as a
     form opened on its own. The sheets moved here are the ones `draw` keeps,
     so putting the form back after the dialog puts back what was typed. */
  const drawOffice = () => {
    const { form, office } = current;
    const own = [...sheet.querySelectorAll(':scope > .scheduler-form')].slice(0, form.office.sheets);
    const added = office.copies.flatMap(c => [office.form.render(c, form.office.layout)].flat());
    for (const card of added) card.setAttribute('data-theme', 'g10');
    sheet.replaceChildren(...own, ...added);
    for (const card of added) office.form.drawn?.(card, false);
  };

  /* THE TITLE A SAVED COPY IS OFFERED UNDER. Chrome's Save as PDF names the
     file after the page's title, so a form that says what its file is called
     holds the title to that for the length of the dialog. Printed from the
     board's panel, Chrome names it after the board's title instead, so the
     board's is held too. */
  const titled = [document];
  if (framed) {
    try { titled.push(window.parent.document); } catch { /* not the board's frame */ }
  }
  let titlesBefore = null;
  /* THE PAGE TAKES THE PAPER'S THEME WHILE IT PRINTS, as the sheets wear it
     always, because the running lines in the page's margin take their ink
     from the page and not from a sheet: in a dark theme they printed pale. */
  let themeBefore;
  window.addEventListener('beforeprint', () => {
    themeBefore = document.documentElement.dataset.theme ?? null;
    document.documentElement.dataset.theme = 'g10';
    for (const line of sheet.querySelectorAll('.scheduler-envelope__card')) void cardLines.get(line)?.();
    const file = current?.form.fileName?.(current.every[current.chosen], current.layout);
    if (!file) return;
    const name = window.SchedulerFileNames.bare(file);
    titlesBefore = titled.map(doc => doc.title);
    for (const doc of titled) doc.title = name;
  });

  window.addEventListener('afterprint', () => {
    if (themeBefore === null) delete document.documentElement.dataset.theme;
    else if (themeBefore !== undefined) document.documentElement.dataset.theme = themeBefore;
    themeBefore = undefined;
    if (titlesBefore != null) {
      titled.forEach((doc, i) => { doc.title = titlesBefore[i]; });
      titlesBefore = null;
    }
    if (stacked) {
      stacked = null;
      draw();
    }
  });

  /* What a press on the form did. On the office's pages it is a toast: the
     board's, where the form is in the board's document panel, and the Forms
     page's own. A shared link's page loads no toast, so there it is a line in
     the toolbar, which `say` would not do: `say` replaces what the sheet is
     holding, which is right for "this form cannot be drawn" and wrong for
     anything said while a form is on it. */
  let noteTimer = null;
  function flash(text, bad) {
    const report = host ? host.report : window.SchedulerToast?.report;
    if (report) {
      if (text) report(bad ? 'error' : 'success', text);
      return;
    }
    note.textContent = text;
    note.toggleAttribute('data-bad', Boolean(bad));
    clearTimeout(noteTimer);
    if (text) noteTimer = setTimeout(() => flash(''), 6000);
  }

  /* WHICH ROWS A TICK IS WRITTEN ON. A mark `by: 'seat'` is this copy's own
     row in `trip_drivers`; a mark `by: 'crew'` is every filled seat on the
     copy's leg, for a sheet the whole leg shares. Either way the rows are ones
     the page already read, so the tick it draws is what the database says.

     A copy with no row to write on -- a blank form, a leg with nobody in a
     seat -- has no tick, and is not asked about. Nor is a copy the form's
     `unless` rules out, whose tick is kept somewhere else. */
  function markOf(form, copy, layout) {
    const marks = form?.marks;
    if (!marks || !copy || (marks.layout && layout !== marks.layout) || marks.unless?.(copy.trip, copy.leg)) return null;
    const rows = marks.by === 'crew'
      ? (copy.trip?.crew || []).filter(a => onLeg(copy.trip, copy.leg, a)).flatMap(a => seatsOf(a))
      : copy.seat?.id ? [copy.seat] : [];
    if (!rows.length) return null;
    return { table: marks.table, rows, column: marks.column, what: marks.what || 'form' };
  }
  const isMarked = mark => mark.rows.every(row => row[mark.column]);

  /* The tick, written on each row. It shows at once and goes back to what the
     rows said if the write fails, rather than showing a driver as handed
     something the database never heard about. `sync` is how a box that shows
     the tick follows the rows, where there is one. */
  async function markPrinted(mark, want, sync = () => {}) {
    const { table, rows, column } = mark;
    const was = rows.map(row => Boolean(row[column]));
    rows.forEach(row => { row[column] = want; });
    sync();
    const fail = why => { rows.forEach((row, i) => { row[column] = was[i]; }); sync(); flash(why, true); };
    const client = window.Rux?.account?.client;
    if (!client) return fail('Not connected, so the tick was not saved.');
    const { error } = await client.from(table).update({ [column]: want }).in('id', rows.map(row => row.id));
    if (error) return fail(`The tick did not save. ${error.message}`);
    // Framed in the board, its Trip prep ticks the line at once and reads that trip alone.
    try {
      if (window.parent !== window) {
        window.parent.document.dispatchEvent(new window.parent.CustomEvent('scheduler:step-marked',
          { detail: { table, column, seats: rows.map(row => row.id), done: want } }));
      }
    } catch { /* a page of another origin framed this one */ }
    flash(want ? 'Marked printed.' : 'No longer marked printed.');
  }

  /* BEFORE A PRINT, THE PAGE ASKS, by name, where the copy has a mark: Print
     Maria's envelope, over a quiet line of the trip it is for, San Antonio ·
     Sat, Dec 12 · Coach 470, with Print only and Print and mark printed. The
     print starts only on one of the two, the close button and Escape print
     nothing, and Print and mark printed
     writes the tick, with the time and whose it was, as the print starts; a
     dialog cancelled after that is put right on the copy's mark in
     Trip prep. Rows already marked are not asked about again, and a copy
     with nothing to mark prints at once. The question is the one place a
     form is marked, so no bar carries a box for it.

     FRAMED IN THE BOARD, THE BOARD ASKS IT, in the dialog it asks about a
     customer's itinerary in, so a print is asked about one way whatever is
     printed. Standing alone, the page asks in its own. */
  const markModal = document.getElementById('scheduler-print-mark-modal');
  const markHeading = document.getElementById('scheduler-print-mark-h');
  const markCardRow = document.getElementById('scheduler-print-mark-card-row');
  const markCard = document.getElementById('scheduler-print-mark-card');
  const markAbout = document.getElementById('scheduler-print-mark-about');
  let asking = null;
  /* The question's quiet line: the trip's place, the leg's first day and the
     copies' vehicles by name, each left out where it is not known. */
  function aboutOf(copies) {
    const [copy] = copies;
    const place = String(copy?.trip?.destination || '').replace(/,?\s+TX\s*$/i, '');
    let day = copy?.trip?.start_date;
    try { day = window.SchedulerWeek?.legByKey(copy.trip, copy.leg)?.starts || day; } catch { /* the trip's first day */ }
    const [y, m, d] = String(day || '').split('-').map(Number);
    const when = y ? new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : '';
    const vehicles = [...new Map(copies.map(c => c?.assignment?.buses).filter(b => b?.number != null)
      .map(b => [String(b.number), b])).values()];
    const named = vehicles.map(vehicleName).join(' and ');
    return [place, when, named].filter(Boolean).join(' \u00B7 ');
  }
  const namesOf = rows => {
    const names = rows.map(row => nameOf(row)).filter(Boolean);
    return names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  };
  // What the print asks about: the rows not yet marked, the question, and the envelope whose fuel card it takes.
  function markToAsk(all) {
    if (!current) return null;
    const { form, every, chosen, layout } = current;
    const rows = new Map();
    let first = null;
    for (const copy of all ? every : [every[chosen]]) {
      const mark = markOf(form, copy, layout);
      if (!mark) continue;
      first ??= mark;
      for (const row of mark.rows) if (!row[mark.column]) rows.set(row.id, row);
    }
    if (!rows.size) return null;
    const mark = { ...first, rows: [...rows.values()] };
    const who = namesOf(mark.rows);
    const question = mark.rows.length === 1 && who ? `Print ${who}'s ${mark.what}` : `Print the ${mark.what} for ${who || 'this trip'}`;
    /* The first driver's envelope carries the card, so where its number is
       not typed yet the same question takes it, for an office that writes the
       number on the printed sheet. Left empty, nothing is saved for it. */
    const copy = all ? null : every[chosen];
    const card = copy && form.id === 'envelope' && copy.assignment?.id && carriesCard(copy.trip, copy.seat)
      && !copy.assignment.fuel_card_number ? copy.assignment : null;
    return { mark, question, card, about: aboutOf(all ? every : [every[chosen]]) };
  }
  // The answer: null for the close button or Escape, else whether to mark and the card typed.
  function askBeforePrint({ question, card, about }) {
    const field = card ? { label: 'Fuel card number', placeholder: 'The card in this envelope' } : null;
    if (host?.askPrint) return host.askPrint(question, field, about);
    if (!markModal || !window.Rux?.modal?.open) return Promise.resolve(window.confirm(`${question}?`) ? { mark: false, value: '' } : null);
    return new Promise(resolve => {
      asking?.(null);
      asking = resolve;
      markHeading.textContent = question;
      if (markAbout) markAbout.textContent = about;
      if (markCardRow) markCardRow.hidden = !card;
      if (markCard) markCard.value = '';
      window.Rux.modal.open(markModal);
    });
  }
  for (const [id, mark] of [['scheduler-print-mark-print', false], ['scheduler-print-mark-yes', true]]) {
    document.getElementById(id)?.addEventListener('click', () => {
      const done = asking;
      asking = null;
      window.Rux?.modal?.close?.(markModal);
      done?.({ mark, value: String(markCard?.value ?? '').trim() });
    });
  }
  markModal?.addEventListener('rux:modal-closed', () => { const done = asking; asking = null; done?.(null); });

  /* A PRINT: the question first where the copy has a mark, then `lay`, which
     lays out what prints, as Print all lays out every copy, then the dialog.
     A card typed is saved whichever print was chosen, and the tick on Print
     and mark printed. Answers whether it printed. */
  async function printSheet(all = false, lay = null) {
    const asked = markToAsk(all);
    if (asked) {
      const answer = await askBeforePrint(asked);
      if (!answer) return false;
      const number = asked.card ? String(answer.value ?? '').trim() : '';
      if (number && await saveCard(asked.card, number)) {
        const line = sheet.querySelector('.scheduler-envelope__card');
        if (line) line.textContent = number;
      }
      if (answer.mark) void markPrinted(asked.mark, true);
    }
    lay?.();
    requestAnimationFrame(() => window.print());
    return true;
  }
  // The board's panel prints a form through this, so the form asks first.
  if (host) window.SchedulerPrintSheet = () => printSheet(false);

  /* WHAT GOES IN THE ROW. Standing alone the page's bar holds the layout, the
     copy, Print and Print all. In the board's panel, 30rem wide, the panel
     holds Print, so the row is the layout and the copy. */
  /* A CELL OF THE BAND. Carbon ships no text toolbar -- the pattern is a page
     of guidance and a drawing, and the only toolbar classes it compiles are
     the table's -- so the cells that make one are this app's own, under its
     own prefix and in Carbon's own tokens. What a cell is: the band's full
     height, a rule down its leading edge, and nothing else until the pointer
     is over it. IBM's reference divides its whole bar this way and it is the
     whole of why that bar reads as one thing rather than a row of controls.

     A CHOICE IS A CELL WITH A SELECT IN IT. A Carbon select paints a field and
     an underline, which is a control placed in a band rather than a part of
     one; stripping those off it would be a local rule on a Carbon class, which
     this repository does not do. The element is a bare `select` the cell
     styles instead. */
  /* A CHOICE IS A CELL THAT OPENS DESIGN'S MENU, the one every other list in
     the app opens, so its choices are drawn as theirs are in every theme,
     where a select's list was the computer's own. The menu is the cell's
     sibling, and the two go together wherever the controls are put, the
     page's own row or the board's panel; design/js/menu.js opens it from the
     cell's `data-rux-open` and closes it when a choice is pressed. The choice
     is made once it has closed, since making it draws the row again.
     In the panel both are made in the board's document, not this frame's:
     menu.js reads a press through `instanceof Element`, which a node this
     frame made fails in the board's window even once the panel adopts it. */
  /* The cell may show the choice by a shorter name than its row in the menu,
     as a seat's is its driver alone, so the row stays one line in the
     envelope's narrow panel; the whole name is its label. */
  function pickCell(label, names, chosen, choose, face = names[chosen]) {
    const doc = host ? window.frameElement?.ownerDocument ?? window.parent.document : document;
    const make = (tag, cls, text) => {
      const n = doc.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    };
    const id = `scheduler-print-${label.toLowerCase()}`;
    /* The menu opens over the bar the cell stands in, a Layer 01 surface, so
       it takes Carbon's 02 set, a layer above it, as the board's menus do. */
    const menu = make('ul', 'rux--menu rux--menu--sm rux--menu--with-selectable-items rux--layer-two scheduler-print__menu');
    menu.id = id;
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', label);
    menu.tabIndex = -1;
    menu.append(...names.map((text, i) => {
      const row = make('li', 'rux--menu-item');
      row.setAttribute('role', 'menuitemradio');
      row.setAttribute('aria-checked', String(i === chosen));
      row.tabIndex = -1;
      row.dataset.pick = String(i);
      const check = make('div', 'rux--menu-item__selection-icon');
      if (i === chosen) check.appendChild(sprite('#i-checkmark', '', doc));
      row.append(check, make('div', 'rux--menu-item__label', text));
      return row;
    }));
    const cell = make('button', 'scheduler-print__cell scheduler-print__pick');
    cell.type = 'button';
    cell.dataset.ruxOpen = id;
    cell.setAttribute('aria-haspopup', 'menu');
    cell.setAttribute('aria-expanded', 'false');
    cell.setAttribute('aria-label', `${label}: ${names[chosen] ?? ''}`);
    cell.title = names[chosen] ?? '';
    // The choice in a span of its own, so a name longer than the cell ends in an ellipsis.
    cell.append(make('span', 'scheduler-print__value', face ?? ''), sprite('#i-chevron--down', 'scheduler-print__cell-arrow', doc));

    let picked = null;
    menu.addEventListener('click', e => {
      const row = e.target.closest('[data-pick]');
      if (row) picked = Number(row.dataset.pick);
    });
    // Hung flush under the cell, the two are one surface, as Design's js/menu.js joins them.
    menu.addEventListener('rux:menu-closed', () => {
      if (picked == null || picked === chosen) return;
      choose(picked);
      doc.querySelector(`[data-rux-open="${id}"]`)?.focus();
    });
    return [menu, cell];
  }

  // One of the sprite's drawings, at the size a cell wants it.
  function sprite(href, cls, doc = document) {
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', cls);
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    const use = doc.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', href);
    svg.appendChild(use);
    return svg;
  }

  function buildControls() {
    const { layout } = current;
    const form = formAs(current.form, layout);
    title.textContent = form.name;
    setCrumbs(form, current.subject.trip);
    // Every envelope this trip has; it is this bus's until the trip's other
    // buses answer, and one of them is on the sheet.
    const every = current.every;
    const nodes = [];

    const chooseLayout = id => { current.layout = id; buildControls(); draw(); };

    /* WHICH LAYOUT, AND IT IS ONE PICK CELL IN BOTH PLACES, the page's row
       and the panel's, so one choice looks like one thing wherever the form is
       opened. Carbon's content switcher has a radius and an outline of its
       own -- almost nothing else square in the system has either -- so it read
       as a different family beside a row of square controls. The copy beside
       it is a pick cell too; this row makes its choices one way. */
    const layouts = layoutsOf(form, current.blank);
    if (layouts.length > 1) {
      nodes.push(...pickCell(
        'Layout',
        layouts.map(option => option.name),
        layouts.findIndex(option => option.id === layout),
        i => chooseLayout(layouts[i].id),
      ));
    }

    /* EVERY ENVELOPE ON THE TRIP, not only this bus's. The button beside it
       already counts the trip, and a list that stopped at one bus meant going
       back to the board to reach the next one. It starts as this bus's and
       grows when the trip's other buses answer.

       IN THE PANEL TOO THE LIST IS THE TOOLBAR'S, beside the layout, so
       which sheet is on screen is chosen in one row wherever the form is
       opened, and the panel's head names the form by its short name, the
       hub's, which fits beside the trip's number. */
    /* THE PANEL KEEPS TO THE LAYOUT, THE COPY AND PRINT. Print all is this
       page's own, where the Forms page is open on its own; the board's panel
       is for looking and printing one copy. */
    /* A form with one copy to a subject, like the quote, names no copy, and
       the head names the form. A copy's head may be shorter than its name in
       the list, as a seat's is its driver alone, and in the panel the pick
       cell shows it. */
    const labelOf = copy => form.copyName?.(copy) ?? form.name;
    const headOf = copy => form.copyHead?.(copy) ?? labelOf(copy);
    if (host) {
      host.setViewerHead(current.blank ? `${form.name} — blank`
        : every.length > 1 ? form.short ?? form.name : headOf(every[current.chosen]));
    }
    if (every.length > 1) {
      nodes.push(...pickCell(
        'Copy',
        every.map(labelOf),
        current.chosen,
        i => { current.chosen = i; buildControls(); draw(); },
        host ? headOf(every[current.chosen]) : undefined,
      ));
    }

    /* PRINT IS A GHOST ICON, which is what a toolbar's own actions are: in
       Carbon's band the persistent ones are ghost icon buttons and a primary
       belongs to the batch bar, where filling the whole height is the point.
       Built as a primary it read as exactly that, a slab wedged into the
       corner. The panel's printer button is the same drawing, so the two bars
       now carry the same thing.

       In the panel that button is the panel's own, which has this page ask and
       print, as `printSheet` does; standing alone the page carries it. */
    const actions = [];
    if (!host) {
      const print = el('button', 'scheduler-print__cell scheduler-print__cell--action');
      print.type = 'button';
      print.title = 'Print';
      print.setAttribute('aria-label', 'Print');
      print.appendChild(sprite('#i-printer', 'scheduler-print__cell-icon'));
      print.addEventListener('click', () => void printSheet());
      actions.push(print);
    }

    /* Print all covers the same list the page's Copy offers: every envelope on
       the trip, including a bus with a single driver on a trip that has three
       more buses.

       A FORM THAT IS ALWAYS TYPED INTO DOES NOT OFFER IT. Laying the whole
       stack out draws every copy again, which takes back what was typed into
       the one on the sheet -- silently, between pressing the button and the
       dialog opening. Its copies are printed one at a time instead. */
    const stack = !host && every.length > 1 && !form.typed?.always && !form.oneAtATime;
    if (stack) {
      /* A cell like the others, flush and the band's height, labelled where
         Print beside it is a bare icon: the count is the whole of what this
         button has to say, and an icon cannot say six. */
      const all = el('button', 'scheduler-print__cell scheduler-print__cell--action scheduler-print__cell--label', `Print all ${every.length}`);
      all.type = 'button';
      all.title = 'Every copy on this trip';
      all.setAttribute('aria-label', `Print every copy on this trip, ${every.length} in all`);
      all.addEventListener('click', () => void printSheet(true, () => {
        stacked = 'all';
        drawAll();
        countSheets();
      }));
      actions.push(all);
    }

    /* OFFICE COPY, IN THE PANEL TOO, where the quote is opened from the
       board: it is the one print the office makes of every quote it sends.
       Pressed, it prints the sheet's frame, which is the panel's own Print
       framed or the page's standing alone. */
    if (current.office) {
      const office = el('button', 'scheduler-print__cell scheduler-print__cell--action scheduler-print__cell--label', 'Office copy');
      office.type = 'button';
      const other = current.office.form;
      office.title = `${form.short}, first page, and ${formAs(other, form.office.layout).short.toLowerCase()}`;
      office.addEventListener('click', () => void printSheet(false, () => {
        stacked = 'office';
        drawOffice();
        countSheets();
      }));
      actions.push(office);
    }

    /* The prints are one thing in the toolbar, so a row that has to break
       keeps them together rather than stranding Print all under its own
       Print. One of them alone needs no group. */
    if (actions.length > 1) {
      const prints = el('div', 'scheduler-print__prints');
      prints.append(...actions);
      nodes.push(prints);
    } else nodes.push(...actions);

    if (host) host.setFormControls(nodes);
    else controls.replaceChildren(...nodes);
  }

  /* WHAT A TRIP OFFERS THE HUB: its buses, and its legs. A trip is not an
     assignment, and this is the step between "the forms for this trip" and
     "the envelope for bus 12 on the way out"; a form that binds the trip and
     the leg stops one step earlier, at "the itinerary for the way out", so the
     legs are read beside the buses. */
  const TRIP_BUSES_QUERY = 'id,destination,customer_id,start_date,return_start_date,trip_stops(leg,route_id),'
    + 'trip_legs(id,leg,kind,start_date,end_date,bus_count,created_at,trip_routes(id,position,name)),'
    + 'invoice_number,trip_invoices(number,qb_id,qb_status),'
    + 'trip_assignments(id,leg,route_id,position,buses:bus_id(number),partner_id,partner:partner_id(name),'
    + 'trip_drivers(id,driver_id,role,envelope_printed,hos_form_printed,driver_forms_printed,drivers:driver_id(name,short_name,employment_type)))';

  async function tripBuses(tripId) {
    const client = window.Rux?.account?.client;
    if (!client) return { why: 'Not connected, so this trip could not be read.' };
    // The office's word for a vehicle, which a form that cannot be opened says.
    const [{ data, error }] = await Promise.all([
      client.from('trips').select(TRIP_BUSES_QUERY).eq('id', tripId).maybeSingle(),
      window.SchedulerVehicles?.read(client).catch(() => {}),
    ]);
    if (error) return { why: `The schedule did not answer. ${error.message}` };
    if (!data) return { why: 'That trip is not on the schedule any more.' };
    const buses = (data.trip_assignments || [])
      .filter(a => (a.trip_drivers || []).some(d => d.driver_id))
      .sort(byLegThenPosition);
    // The buses partners cover, whose itinerary goes to the partner.
    const covered = (data.trip_assignments || []).filter(a => a.partner_id).sort(byLegThenPosition);
    return { destination: data.destination, buses, covered, legs: legsOf(data), trip: data };
  }

  async function showHub() {
    host?.setToolbarShown?.(false);
    host?.setViewerBack?.(null);
    setPaper(null);
    setCrumbs(null);
    fitPaper();
    host?.setViewerHead('Forms');
    const trip = params.get('trip');
    title.textContent = 'Forms';
    count.textContent = '';
    bar.hidden = true;
    title.hidden = Boolean(host);
    hub.hidden = false;
    sheet.replaceChildren();

    const found = trip ? await tripBuses(trip) : null;
    // A tab of its own names the trip; the board's panel says Forms, and its trip number beside it says which trip.
    if (found?.destination) title.textContent = `Forms — ${found.destination}`;

    /* A row is the form's icon and its short name, and under the name, as
       Carbon puts helper text under a field's label, why the form cannot
       open where it cannot. */
    const face = (form, need) => {
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('class', 'scheduler-print__row-icon');
      icon.setAttribute('width', '16');
      icon.setAttribute('height', '16');
      icon.setAttribute('fill', 'currentColor');
      icon.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', form.icon);
      icon.appendChild(use);
      const words = el('div', 'scheduler-print__row-words');
      words.appendChild(el('span', 'rux--type-body-compact-01 scheduler-print__row-name', form.short));
      if (need) words.appendChild(need);
      return [icon, words];
    };

    /* HOW MUCH OF A FORM IS PRINTED, from the ticks its copies carry: a
       seat's own on every filled seat of the trip, or the leg's on each leg.
       They are the ticks Print and mark printed writes, read with the trip,
       so the list shows what is left to print without opening each form. A
       form with nothing ticked says nothing. */
    const printedOf = (form, layout) => {
      const marks = form.marks;
      if (!marks || !found?.trip || (layout && marks.layout && marks.layout !== layout)) return null;
      const ticks = marks.by === 'leg'
        ? found.legs.map(leg => found.trip[`${marks.column}_${wordOf(found.trip, leg)}`])
        : found.buses.flatMap(a => (a.trip_drivers || []).filter(d => d.driver_id && (!marks.only || marks.only(d)))
          .map(d => d[marks.column]));
      const done = ticks.filter(Boolean).length;
      if (!done) return null;
      const all = done === ticks.length;
      const says = el('p', 'scheduler-print__row-done', all ? 'Printed' : `${done} of ${ticks.length} printed`);
      if (all) says.prepend(sprite('#i-checkmark', 'scheduler-print__row-check'));
      return says;
    };

    /* THE WORKSHEET AND THE QUOTE FIRST, in the bar menu's order, then the
       customer's other forms and the drivers'. A layout with a name of its
       own is a row of its own, beside the form's. A trip's list leaves out the week schedule, which is
       the week's and not the trip's: the board's menu prints the week on
       screen, and this page opened on no trip still lists it. It leaves out
       a form that binds nothing too, which is the office's own. The forms
       stand in one list in their groups' order, with no group named, since
       each row's icon and name say what it is. */
    const GROUP_ORDER = ['Pricing', 'Customers', 'Drivers', 'Schedule', 'Office'];
    const rank = form => (GROUP_ORDER.includes(form.group) ? GROUP_ORDER.indexOf(form.group) : GROUP_ORDER.length);
    const forms = FORMS.filter(form => !(trip && (form.binds === 'week' || form.binds === null)))
      .flatMap(form => {
        const layouts = layoutsOf(form, !trip);
        return layouts.some(l => l.as) ? layouts.map(l => ({ form: formAs(form, l.id), layout: l.id })) : [{ form, layout: null }];
      })
      .sort((a, b) => rank(a.form) - rank(b.form));

    const rows = el('div', 'scheduler-print__rows');
    for (const { form, layout } of forms) {
      /* EVERY FORM IS ONE ROW, AND THE ROW IS THE LINK. From a trip it
         opens that trip's copy -- the first bus, the way out -- and the
         form's own list moves to the trip's other buses and legs. A blank
         one is the Forms page's, opened on no trip. A form that cannot open
         says what it still wants instead. */
      let href = null;
      let need = null;
      const tripHref = `print.html?form=${form.id}${layout ? `&layout=${layout}` : ''}&trip=${encodeURIComponent(trip)}&from=forms`;
      if (form.binds === null || form.binds === 'week') href = `print.html?form=${form.id}&from=forms`;
      else if (!trip) {
        if (form.blank) href = `print.html?form=${form.id}&blank=1&from=forms`;
        else need = 'Open it from a trip on the board.';
      } else if (found.why) need = found.why;
      else if (form.lacks?.(found.trip)) need = form.lacks(found.trip);
      else if (form.binds === 'trip+leg') href = `${tripHref}&leg=${encodeURIComponent(found.legs[0] || 'outbound')}`;
      else if (form.binds === 'trip') href = tripHref;
      else if (!found.buses.length) need = `No ${vehicleWord()} on this trip has a driver yet.`;
      else href = `print.html?form=${form.id}&assignment=${encodeURIComponent(found.buses[0].id)}&trip=${encodeURIComponent(trip)}&from=forms`;

      if (href) {
        const item = el('a', 'scheduler-print__row');
        item.href = href;
        item.append(...face(form));
        const printed = printedOf(form, layout);
        if (printed) item.appendChild(printed);
        rows.appendChild(item);
        continue;
      }
      const item = el('div', 'scheduler-print__row');
      item.append(...face(form, el('p', 'scheduler-print__row-need', need)));
      rows.appendChild(item);
    }

    /* A BUS A PARTNER COVERS gets its own itinerary, headed with the
       partner, its coach and its driver, to send the partner; it gets no
       envelope or hours-of-service record, which are our drivers'. */
    const itineraryForm = FORMS.find(form => form.id === 'driver-itinerary');
    for (const a of found?.covered ?? []) {
      const split = found.legs.length > 1;
      const leg = placeOfVehicle(found.trip, a);
      const item = el('a', 'scheduler-print__row');
      item.href = `print.html?form=driver-itinerary&assignment=${encodeURIComponent(a.id)}&trip=${encodeURIComponent(trip)}`
        + `&leg=${encodeURIComponent(leg)}&from=forms`;
      item.append(...face({ ...itineraryForm,
        short: `Route for ${a.partner?.name || 'a partner'}${split || routeName(found.trip, leg) ? `, ${copyDays(found.trip, leg)}` : ''}` }));
      rows.appendChild(item);
    }

    /* THE DRIVERS' OWN FORMS, where the trip's customer asks for a kind of
       driver form, such as a background check. Each is a file the Documents
       page keeps, not a form this page draws. A kind is one row, opening the
       Documents page's view of the trip's copies, where the office writes
       the trip's lines and picks whose copies go: the seated drivers, or on
       a trip with nobody seated yet, as a school asking before it books,
       every driver free on its days, as leg-facts.js's readFormCopies
       counts them. Under it, a seated driver with none on file, or one
       that has ended, says so and links to the upload. The file prints from
       the browser's own viewer, which nothing here hears, so Printed under a
       driver is ticked by hand, on the seat, where the checklist reads it. */
    const Facts = window.SchedulerLegFacts;
    const client = window.Rux?.account?.client;
    const offered = found?.trip && client && Facts?.readFormCopies
      ? await Facts.readFormCopies(client, found.trip.id).catch(() => null) : null;
    if (offered?.kinds.length) {
      const tripId = encodeURIComponent(found.trip.id);
      for (const { kindId, kind, copies } of offered.kinds) {
        if (!copies.length) {
          const item = el('div', 'scheduler-print__row');
          item.append(...face({ icon: '#i-document', short: kind },
            el('p', 'scheduler-print__row-need', 'No active driver has a current one on file.')));
          rows.appendChild(item);
          continue;
        }
        const picked = copies.filter(c => c.picked).length;
        const item = el('a', 'scheduler-print__row');
        item.href = `documents.html?trip=${tripId}&kind=${encodeURIComponent(kindId)}`;
        item.target = '_blank';
        item.rel = 'noopener';
        item.append(...face({ icon: '#i-document', short: picked
          ? `${kind}, ${picked} ${offered.seated ? 'seated' : 'available'} driver${picked === 1 ? '' : 's'}`
          : `${kind}, ${copies.length} on file` }));
        rows.appendChild(item);
      }
      const split = found.legs.length > 1;
      for (const bus of found.buses) {
        const leg = legOfVehicle(found.trip, bus);
        for (const seat of seatsOf(bus)) {
          const who = split ? `${nameOf(seat)}, ${isReturn(found.trip, leg) ? 'pickup leg' : 'drop-off leg'}` : nameOf(seat);
          const forms = Facts.driverFormsOf(found.trip, leg, seat.driver_id);
          for (const f of forms.filter(f => !f.ok)) {
            const item = el('div', 'scheduler-print__row');
            const need = el('p', 'scheduler-print__row-need');
            const upload = el('a', 'rux--link', f.form ? 'It has ended. Upload a new one' : 'None on file. Upload it');
            upload.href = `documents.html?new&kind=${encodeURIComponent(f.kindId)}&driver=${encodeURIComponent(seat.driver_id)}`;
            upload.target = '_blank';
            upload.rel = 'noopener';
            need.appendChild(upload);
            item.append(...face({ icon: '#i-document', short: `${f.kind}, ${who}` }, need));
            rows.appendChild(item);
          }
          if (!forms.length || !forms.every(f => f.ok)) continue;
          const mark = { table: 'trip_drivers', rows: [seat], column: 'driver_forms_printed', what: 'form' };
          const item = el('div', 'scheduler-print__row');
          const box = el('div', 'rux--form-item rux--checkbox-wrapper');
          const input = el('input', 'rux--checkbox');
          input.type = 'checkbox';
          input.id = `scheduler-print-forms-${seat.id}`;
          input.checked = isMarked(mark);
          const label = el('label', 'rux--checkbox-label');
          label.htmlFor = input.id;
          label.appendChild(el('div', 'rux--checkbox-label-text', `Printed for ${who}`));
          input.addEventListener('change', () => void markPrinted(mark, input.checked,
            () => { input.checked = isMarked(mark); }));
          box.append(input, label);
          item.appendChild(box);
          rows.appendChild(item);
        }
      }
    }
    hub.replaceChildren(rows);
  }

  /* Every envelope on the trip, for Print all: each bus on it, outbound then
     return, and each filled seat on each bus. rux asked for the whole trip,
     because a three-bus trip with two drivers on each is six envelopes and
     otherwise six visits to the hub.

     It is a second request, made when the form opens rather than when the
     button is pressed, so the button can say how many it covers. The trip on
     screen is already read, so this one asks only for the buses and their
     seats. A trip that will not answer falls back to the bus this page is
     bound to, which is what Print all covered before. */
  async function everyCopyOnTrip(client, tripId, form, subject, fallback) {
    const { data, error } = await client
      .from('trip_assignments').select(BUS_SEATS_QUERY).eq('trip_id', tripId);
    if (error || !data?.length) return fallback;
    const copies = [...data].sort(byLegThenPosition)
      .flatMap(a => form.copies({ ...subject, assignment: a, leg: placeOfVehicle(subject.trip, a) }));
    if (copies.length) await form.reads?.(client, copies);
    return copies.length ? copies : fallback;
  }

  // The layouts a form offers: one that needs a trip is left off a blank form.
  const layoutsOf = (form, blank) => (form.layouts || []).filter(l => !(blank && l.trip));
  // A form under the name and icon its layout has of its own, as the Detailed trip sheet is the Worksheet.
  const formAs = (form, layout) => ({ ...form, ...form.layouts?.find(l => l.id === layout)?.as });
  // The layout the address asks for, else the one the form opens on, else its first.
  const layoutWanted = (form, blank) => {
    const layouts = layoutsOf(form, blank);
    return layouts.some(l => l.id === params.get('layout'))
      ? params.get('layout') : (layouts.find(l => l.first) ?? layouts[0])?.id;
  };

  const notConnected = () => say('warning', 'Not connected.',
    'This page reads the schedule through the account script, which a local preview leaves off. The cloud preview is http://localhost:8641/.');

  // The form on the sheet, once its subject has answered.
  function show(form, subject, copies, chosen, blank, office = null) {
    drawnSheets.clear();
    current = {
      form,
      subject,
      copies,
      chosen,
      every: copies,
      blank: Boolean(blank),
      layout: layoutWanted(form, blank),
      office,
    };
    buildControls();
    draw();
    if (printOnDraw && !blank) void printDrawn();
  }

  /* THE TRIP AND ITS STOPS, for a form that binds the trip and the leg rather
     than a bus. `?trip=` is the way in, with the leg in `?leg=`; `?assignment=`
     opens it too, resolving the trip and the leg from the bus, so a way in
     that holds a bar's id needs no second address.

     The columns a tick is written to come from the form's own `marks`, so the
     registry stays the one place either is named. */
  const TRIP_COLUMNS = [
    'id', 'trip_ref', 'customer', 'destination', 'trip_type',
    'start_date', 'end_date', 'return_start_date', 'return_end_date',
    'booking_contact_name', 'booking_contact_phone',
    'trip_contact_1_name', 'trip_contact_1_phone',
    'trip_contact_2_name', 'trip_contact_2_phone',
    'trip_contact_3_name', 'trip_contact_3_phone',
    'trip_contact_4_name', 'trip_contact_4_phone',
    'trip_contact_5_name', 'trip_contact_5_phone',
    'trip_contact_1_leg', 'trip_contact_2_leg', 'trip_contact_3_leg', 'trip_contact_4_leg', 'trip_contact_5_leg',
    // The legs, their routes and the day-of contacts, as trip-shape.js reads them.
    'trip_legs(id,leg,kind,start_date,end_date,bus_count,created_at,trip_routes(id,position,name))',
    'trip_contacts(id,position,leg_id,contact_id,name,phone)',
    'trip_stops(id,position,leg,route_id,type,name,address,depart_prev,depart_prev_date,arrive,arrive_date,spot,spot_date,arrive_estimated,depart_prev_estimated,spot_estimated,miles,drive,dwell_status,lat,mapbox_id,relief_swaps)',
  ];

  const tripQuery = form => [
    ...TRIP_COLUMNS,
    ...(form.columns || []),
    ...(form.marks?.by === 'leg' ? LEGS.map(leg => `${form.marks.column}_${leg}`) : []),
    // A mark that is every seat's on a leg needs the leg's seats, with the names its question says.
    ...(form.marks?.by === 'crew'
      ? [`crew:trip_assignments(id,leg,route_id,self_drive,trip_drivers(id,driver_id,role,${form.marks.column},drivers:driver_id(name,short_name)))`] : []),
  ].join(',');

  /* THE WEEK, for the week schedule. `?week=` is its first day, as the board
     sends it; without one it is this week from Monday. The weeks either side
     are read in the same request, so the list steps between them without
     asking again. A cancelled trip is left off, as the board leaves it. */
  const WEEKS_BEFORE = 4, WEEKS_AFTER = 8;
  const WEEK_TRIP_COLUMNS = [
    'id,destination,customer,start_date,end_date,return_start_date,return_end_date',
    'bus_count,return_bus_count,trip_type,trip_bar_color,confirmed,contract_status,trip_reqs',
    'departure_time,return_time',
    'booking_contact_name,booking_contact_phone,trip_contact_1_name,trip_contact_1_phone',
    'est_miles,actual_miles,quoted_price,deposit_amount,balance_paid,date_paid',
    'po_ref,po_received,po_amount,invoice_number,invoiced,invoice_status',
    // The legs, their routes and the day-of contacts, as trip-shape.js reads them.
    'trip_legs(id,leg,kind,start_date,end_date,bus_count,created_at,trip_routes(id,position,name))',
    'trip_contacts(id,position,leg_id,contact_id,name,phone)',
    'trip_stops(leg,route_id,position,type,depart_prev,depart_prev_date,spot,spot_date,arrive,miles)',
    'trip_assignments(id,bus_id,position,leg,route_id,active_roles,self_drive,partner_id,partner:partner_id(name),partner_driver:partner_driver_id(name),trip_drivers(id,role,pay,drivers(name,short_name)))',
    'trip_payments(position,amount,method,date,ref)',
    'trip_pos(position,ref,amount)',
    'trip_invoices(position,number)',
  ].join(',');

  async function showWeekForm(form) {
    const client = window.Rux?.account?.client;
    if (!client) return notConnected();
    const asked = /^\d{4}-\d{2}-\d{2}$/.test(params.get('week') || '') ? dayOf(params.get('week')) : null;
    const today = new Date();
    const first = asked || plusDays(new Date(today.getFullYear(), today.getMonth(), today.getDate()), -((today.getDay() + 6) % 7));
    const from = plusDays(first, -7 * WEEKS_BEFORE);
    const to = plusDays(first, 7 * (WEEKS_AFTER + 1) - 1);
    const [buses, trips] = await Promise.all([
      client.from('buses').select('id,number,type,status,sort_order').order('sort_order', { ascending: true, nullsFirst: false }),
      // A trip with a leg that ends, or with no end starts, by the first day, by `ends`, an embed that returns
      // nothing, and one starting after the last day whose bus may leave the yard on it.
      client.from('trips').select(`${WEEK_TRIP_COLUMNS},ends:trip_legs!inner()`).is('cancelled_at', null)
        .lte('start_date', isoDay(plusDays(to, WEEK.AHEAD_DAYS)))
        .or(`end_date.gte.${isoDay(from)},start_date.gte.${isoDay(from)}`, { referencedTable: 'ends' }),
      readRequirementNames(client).catch(() => {}),
      // The late-return hour, which says the days each leg takes.
      readRouteTimes(client).catch(() => {}),
      // The office's vehicle types, which order the rows and name their sections.
      window.SchedulerVehicles.read(client).catch(() => {}),
    ]);
    if (buses.error || trips.error) {
      return say('error', "The week can't be read right now.", 'Check your connection, then reload the page.');
    }
    const weeks = [];
    for (let i = -WEEKS_BEFORE; i <= WEEKS_AFTER; i++) {
      weeks.push({ week: isoDay(plusDays(first, 7 * i)), buses: buses.data || [], trips: trips.data || [] });
    }
    return show(form, weeks[WEEKS_BEFORE], weeks, WEEKS_BEFORE);
  }

  async function showTripForm(form) {
    const client = window.Rux?.account?.client;
    if (!client) return notConnected();

    const assignmentId = params.get('assignment');
    const tripId = params.get('trip');
    if (!assignmentId && !tripId) {
      return say('info', `This ${form.name.toLowerCase()} needs a trip.`,
        'Open it from the Forms page, or from a trip bar on the board.');
    }

    say('info', 'Loading…', '');
    const columns = tripQuery(form);
    const { data, error } = assignmentId
      ? await client.from('trip_assignments')
        .select(`id,leg,route_id,buses:bus_id(number,type),partner_id,partner_vehicle,partner:partner_id(name),partner_driver:partner_driver_id(name,phone),trips:trip_id(${columns})`)
        .eq('id', assignmentId).maybeSingle()
      : await client.from('trips').select(columns).eq('id', tripId).maybeSingle();
    if (error) return say('error', 'The schedule did not answer.', error.message);

    const trip = assignmentId ? data?.trips : data;
    if (!trip) {
      return say('error', assignmentId
        ? `That ${vehicleWord()} is not on the schedule any more.`
        : 'That trip is not on the schedule any more.', '');
    }

    // The assignment carries its own leg, so the copy it belongs to is the one
    // that names a bus however the page was opened.
    const assignment = assignmentId ? { ...data, leg: data.leg || 'outbound' } : null;
    // The leg the address names, by its id or its old word, else the bus's.
    const named = params.get('leg');
    const asked = named && (legRow(trip, named) || LEGS.includes(named)) ? (namesRoute(trip, named) ? named : legKey(trip, named)) : null;
    const subject = {
      trip,
      assignment,
      leg: asked || (assignment ? placeOfVehicle(trip, assignment) : legKey(trip, 'outbound')),
      seat: null,
    };
    /* The Detailed layout's figures add the office's pre-trip and post-trip
       time, and its price says which rentals were priced as local; the
       Office copy's other form is read beside them. */
    const other = formOf(form.office?.form);
    const [office] = await Promise.all([
      other ? officeCopies(client, other, trip.id) : null,
      // The office's vehicle types and word, which name a vehicle and a rental.
      window.SchedulerVehicles?.read(client).catch(() => {}),
      ...([form, other].some(f => f?.layouts?.some(l => l.trip))
        ? [readRouteTimes(client).catch(() => {}), readQuoteRules(client).catch(() => {})] : []),
    ]);
    const copies = form.copies(subject);
    try {
      await form.reads?.(client, copies);
    } catch (error) {
      return say('error', 'The QuickBooks invoice was not read.', error?.message || 'Try again in a moment.');
    }
    show(form, subject, copies, Math.max(0, copies.findIndex(c => c.leg === subject.leg)), false, office);
  }

  /* THE OFFICE COPY'S OTHER FORM, read by that form's own columns, as it is
     read opened on its own, so its sheets print what they print there: every
     leg of the trip, with no bus named. A trip that will not answer leaves
     the button off rather than printing half the paper. */
  async function officeCopies(client, other, tripId) {
    const { data, error } = await client.from('trips').select(tripQuery(other)).eq('id', tripId).maybeSingle();
    if (error || !data) return null;
    const copies = other.copies({ trip: data, assignment: null, leg: legKey(data, 'outbound'), seat: null });
    return copies.length ? { form: other, copies } : null;
  }

  /* ONE BUS ON ONE LEG, for a form that binds it: a bar on the board is that,
     and a round trip's legs carry different dates, a different bus and a
     different crew. Reading `trip_assignments` by id answers all of it in one
     request. */
  async function showBusForm(form) {
    const assignmentId = params.get('assignment');
    if (!assignmentId) {
      return say('info', `This ${form.name.toLowerCase()} needs a ${vehicleWord()}.`,
        `Open it from a trip bar on the board, which is one ${vehicleWord()} on one leg.`);
    }

    const client = window.Rux?.account?.client;
    if (!client) return notConnected();

    say('info', 'Loading…', '');
    // Both at once: the names only decide what a requirement is called, and
    // waiting for them in turn would hold the form back for nothing.
    const [{ data, error }] = await Promise.all([
      client.from('trip_assignments').select(assignmentQuery(form)).eq('id', assignmentId).maybeSingle(),
      readRequirementNames(client).catch(() => {}),
      // The office's vehicle types and word, which name the vehicle on the form.
      window.SchedulerVehicles?.read(client).catch(() => {}),
    ]);
    if (error) return say('error', 'The schedule did not answer.', error.message);
    if (!data?.trips) return say('error', `That ${vehicleWord()} is not on the schedule any more.`, '');

    const subject = {
      trip: data.trips,
      assignment: data,
      leg: placeOfVehicle(data.trips, data),
      seat: null,
    };
    const copies = form.copies(subject);
    // A bus a partner covers has its partner's driver, whom the office prints nothing personal for.
    if (!copies.length && data.partner_id) {
      return say('info', `${data.partner?.name || 'A partner'} covers this ${vehicleWord()}.`,
        `Its driver is the partner's own, so the office prints no ${form.name.toLowerCase()} for it. Its Route, headed with the partner, is on the trip's Forms.`);
    }
    if (!copies.length) {
      return say('info', `This ${vehicleWord()} has no driver yet.`,
        `Fill a seat on the trip's Assign tab, and the ${form.name.toLowerCase()} has someone to print for.`);
    }
    // What a form reads beyond the bus, such as the drivers' hours, before it is drawn.
    await form.reads?.(client, copies);
    const wanted = params.get('driver');
    const chosen = Math.max(0, copies.findIndex(c => wanted
      ? String(c.seat?.id) === String(wanted)
      : (c.seat?.role || 'driver') === 'driver'));

    show(form, subject, copies, chosen);

    /* The trip's other buses arrive after the form is on screen, so nothing
       waits on them. The list in the toolbar grows to the whole trip when they
       land, and the envelope on the sheet keeps its place in it: the same seat
       on the same bus, further down a longer list. */
    const shown = current.every[current.chosen];
    current.every = await everyCopyOnTrip(client, data.trips.id, form, subject, copies);
    current.chosen = Math.max(0, current.every.findIndex(copy =>
      String(copy.seat?.id) === String(shown?.seat?.id)
      && String(copy.assignment?.id) === String(shown?.assignment?.id)));
    buildControls();
  }

  async function showForm(form) {
    host?.setToolbarShown?.(true);
    /* Reached from a Forms list in the panel, a trip's or the plain one, it
       goes back to that list. It loads the list by address rather than
       stepping back, because a frame's history is the whole page's, and the
       board may have moved since. */
    const fromTrip = params.get('trip');
    host?.setViewerBack?.(params.get('from') === 'forms'
      ? () => location.replace(fromTrip ? `print.html?trip=${encodeURIComponent(fromTrip)}` : 'print.html')
      : null);
    // Named from the address first, so a form that cannot be drawn still has a
    // way back; `buildControls` names it again from the trip once that has answered.
    const named = formAs(form, layoutWanted(form, !!params.get('blank')));
    title.textContent = named.name;
    setCrumbs(named, { id: params.get('trip') });
    setPaper(form);
    // The paper is named now, so the sheet can be fitted to the room it has.
    fitPaper();
    bar.hidden = Boolean(host);
    title.hidden = Boolean(host);
    hub.hidden = true;

    /* A BLANK ONE, asked for in the address. Every field is empty and every
       one of them can be typed into before it is printed; nothing is saved and
       nothing is read, so this needs no trip and no connection. It is the
       spare form in the drawer, and the reason the Forms page is worth a way
       in of its own. */
    if (params.get('blank') && form.blank) {
      // An empty assignment rather than none: a blank form is drawn by the
      // same code as a filled one, which reads the bus and its seats.
      const subject = { trip: {}, assignment: {}, leg: 'outbound', seat: null };
      return show(form, subject, [subject], 0, true);
    }

    /* A form that binds no trip is drawn from its own copies, with what they
       print read first where the form reads anything and the page is
       connected; the first copy is the one on the sheet. */
    if (form.binds === null) {
      const copies = form.copies({});
      const client = window.Rux?.account?.client;
      if (client) await form.reads?.(client, copies);
      return show(form, copies[0], copies, 0);
    }
    if (form.binds === 'week') return showWeekForm(form);
    if (form.binds === 'trip' || form.binds === 'trip+leg') return showTripForm(form);
    return showBusForm(form);
  }

  /* PRINTED ONCE DRAWN, where the address says `print=1`, as a Trip prep
     line's Print asks: once the first copy is on the sheet and its fonts and
     pictures have loaded, it asks and prints as Print does. Only the first
     drawing prints. */
  let printOnDraw = params.get('print') === '1';
  async function printDrawn() {
    printOnDraw = false;
    await document.fonts?.ready;
    await Promise.all([...sheet.querySelectorAll('img')].map(img => img.complete ? null
      : new Promise(done => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); })));
    void printSheet();
  }

  const form = formOf(params.get('form'));
  if (!form) void showHub();
  else void showForm(form);
})();
