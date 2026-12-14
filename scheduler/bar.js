/* ==========================================================================
   Rux Scheduler — BAR, a trip's bar as the board draws it
   --------------------------------------------------------------------------
   One assignment's bar: the trip's colour, its rows, its crew, the tag that
   counts its problems at the end of the destination row and the plain age
   beside its newest update. data.js draws the board's bars with it and
   components.html draws its samples with it, so the two cannot differ.

   `draw(b, board)` is one bar, `b` the board's `{ trip, leg, assign, place,
   slot, lane }`, and `board` what the bar reads from the board around it:
     driversById, busesById   the drivers and buses, as Maps by id;
     partnersById             the partners, with the papers each must hold;
     statuses                 the driver statuses the office keeps;
     standing(trip, key)      clashes.js's standing answer for the leg, which
                              the board works out once a draw; without it the
                              answer is read against `nearby`;
     nearby                   { trips, off, oos } the standing rule reads;
     saving(assignmentId)     true while a move to this bus is unanswered;
     itineraryOf(trip, key)   the itinerary the leg's drivers are handed;
     staffedUntil             the ISO day the office staffs to, exclusive,
                              where an empty seat stops being due.
   It hands back `{ bar, facts }`, `facts` being `{ needs, misfits,
   overSeated, emptySeats, driverAlerts, tells, problems }`, which the
   trip's card reads.

   `alertsOf(trip, facts)` is every alert the trip's card lists, which the
   bar counts. `crewEl(c, due, left)` is one crew member as the drivers row draws
   them, `partnerEl(assign, partner, done)` the partner covering a bus in
   their place, `crewGlyph(c, due, left)` the answer glyph before their name
   and `seatGlyph(c)` the role glyph after it, `seatEl(c)` that drawn, which
   the phone's half sheet marks its seats with too, `hasLeft(leg)` whether
   the leg's bus has left the yard, `glyphEl(glyph)` a glyph drawn, and
   `crewText(c)` and `crewName(c)` the same in words. `hhmm(t, short)`,
   `clockEl(short)`, `setAt(at)`, `dayWords(day)` and `updateStamp(u)` are
   times as the bar and its card say them, `tripDone(leg, now)` how much of a leg's time has
   gone, which its times' track is filled to, and `fillTracks(root)` fills
   every track under `root` again to the clock.

   Every value from the database is written with textContent.
   ========================================================================== */
(() => {
  'use strict';

  const {
    REQUIREMENTS, requirementLabel, requirementIcon, shortfall, needsFor, wrongType, seatsOf, overSeats,
    activeRolesOf, crewOf, isCovered, isSelfDrive, tripContact, dayOfContact, DRIVER_STATUSES,
  } = window.SchedulerLegFacts;
  const { tripColorOf, standardHueOf, hueFor } = window.SchedulerWeek;
  const { waitsOf, updatesOf, asks: asksFollowUp, WORDS: WAIT_WORDS } = window.SchedulerFollowUp;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  // Draws `href` in an icon's svg, in place of what it drew.
  const glyphTo = (svg, href) => {
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', href);
    svg.replaceChildren(use);
  };
  const svgUse = (href, size, box) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', size); svg.setAttribute('height', size);
    svg.setAttribute('viewBox', box); svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    glyphTo(svg, href);
    return svg;
  };
  // A phone number as it is shown, from phone.js.
  const showPhone = n => window.SchedulerPhone.format(n);
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const parseDay = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  // Each date format is made once and kept, since making one costs many times using one.
  const formats = new Map();
  const formatOf = (locale, opts) => {
    const key = `${locale}|${JSON.stringify(opts)}`;
    if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat(locale, opts));
    return formats.get(key);
  };
  // "Tue", of an ISO day or a date.
  const weekday = d => formatOf('en-US', { weekday: 'short' }).format(d instanceof Date ? d : parseDay(d));
  // The days after the last it takes a leg comes back, before the office's
  // late-return hour, as `SchedulerWeek.takes` counts them: the bar marks its
  // return +1.
  const daysBack = leg => leg.backDays ?? 0;
  // The days before its first a leg leaves the yard after the office's night
  // hour, as `SchedulerWeek.takes` counts them: the bar marks its departure −1.
  const daysOut = leg => leg.departDays ?? 0;
  // How much of a leg's time has gone, out to back on this computer's clock,
  // as a percent to one place: 0 before it leaves and 100 once it is back.
  const clockAt = (day, t) => {
    const [h, m] = String(t).split(':').map(Number);
    const d = parseDay(day);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime();
  };
  const legSpan = leg => [clockAt(iso(addDays(parseDay(leg.from), -daysOut(leg))), leg.depart),
    clockAt(iso(addDays(parseDay(leg.to), daysBack(leg))), leg.back)];
  const doneOf = (out, back, now) => (!(back > out) ? (now >= back ? 100 : 0)
    : Math.round(Math.min(1, Math.max(0, (now - out) / (back - out))) * 1000) / 10);
  const tripDone = (leg, now = Date.now()) => doneOf(...legSpan(leg), now);
  /* A TICK ON THE TRACK FOR EACH STOP, once the route is done: the spot at the
     pickup first, then each stop's arrival, placed by its time between the
     yard out and back. A time is on its saved date, or the stop before's
     with none, and on the day after where that puts it before the stop
     before, as the Route tab reads a time past midnight, since an older row
     is dated a day early. A stop with no time has none, and the return to
     the yard is the track's own end. Two closer than STOP_GAP
     pixels on the track are one tick naming both; the track is about a day
     column for each day less the two times beside it, TIMES_W. */
  const STOP_GAP = 9;
  const DAY_W = 145;
  const TIMES_W = 105;
  const stopDots = (trip, leg, out, back, days) => {
    if (!(back > out)) return [];
    // The bar's own route's stops; `leg` is that route, as week.js's rangeOf gives it.
    const { stops } = window.SchedulerWeek.stopsOfLeg(trip, leg.key, leg.routeId ?? null);
    const pickup = stops.find(s => s.type === 'pickup') ?? stops[0];
    const times = [];
    let before = out, day = leg.from;
    for (const s of stops.slice(Math.max(stops.indexOf(pickup), 0))) {
      if (s.type === 'return') continue;
      const [t, date] = s === pickup ? [s.spot, s.spot_date] : [s.arrive, s.arrive_date];
      if (!t) continue;
      let ms = clockAt(date || day, t);
      while (ms < before) ms += 864e5;
      before = ms;
      day = iso(new Date(ms));
      const at = (ms - out) / (back - out) * 100;
      if (at > 0 && at < 100) times.push({ at, ms, id: String(s.id), words: `${s === pickup ? 'Spot' : 'Arrives'} · ${s.name || s.label || s.address || 'Stop'} · ${hhmm(t)}` });
    }
    const dots = [];
    for (const t of times.sort((a, b) => a.at - b.at)) {
      const last = dots.at(-1);
      if (last && t.at - last.at < STOP_GAP / Math.max(30, days * DAY_W - TIMES_W) * 100) { last.words.push(t.words); last.ids.push(t.id); }
      else dots.push({ at: t.at, ms: t.ms, ids: [t.id], words: [t.words] });
    }
    return dots.map(d => {
      const dot = el('span', 'scheduler-bar__stop');
      dot.style.setProperty('--scheduler-at', `${Math.round(d.at * 10) / 10}%`);
      dot.dataset.at = String(d.at);
      // When it is due and which stops it stands for, which a live bar's track places and fills it by.
      dot.dataset.ms = String(d.ms);
      dot.dataset.stops = d.ids.join(' ');
      dot.title = d.words.join('\n');
      return dot;
    });
  };
  // A stop the leg has reached is in the strong ink, and one still ahead is dimmed.
  const markStops = (track, done) => {
    for (const d of track.querySelectorAll('.scheduler-bar__stop')) d.classList.toggle('scheduler-bar__stop--ahead', Number(d.dataset.at) > done);
  };
  // Every track under `root` filled again to the clock, for the board's
  // minute tick, since a bar is drawn again only when its trip changes.
  const fillTracks = (root, now = Date.now()) => {
    for (const t of root.querySelectorAll('.scheduler-bar__track[data-out]')) {
      const done = doneOf(Number(t.dataset.out), Number(t.dataset.back), now);
      t.style.setProperty('--scheduler-done', `${done}%`);
      markStops(t, done);
    }
  };

  /* THE LEG'S TAGS, at the customer row's end, Carbon's small tags, say
     how the leg runs: its arrow, the way the bus goes, on a one-way trip and
     each leg of a split; and which leg it is, as `2 of 3`, on a trip of more
     than one leg that is not a split, whose arrow already says it. They are
     the trip's, as the customer is, and leave the destination row to the
     name and what opens. Each names itself in its tooltip and its label,
     and none opens anything. Which bus of the leg a bar is, is the drivers
     row's, `orderTag`. */
  const KINDS = {
    'one way': { icon: '#m-arrow_forward', word: 'One way' },
    'drop-off': { icon: '#m-download', word: 'Drop-off' },
    pickup: { icon: '#m-upload', word: 'Pickup' },
  };
  const tagEl = (cls, icon, words, said) => {
    const tag = el('span', `rux--tag rux--tag--sm rux--layout--size-sm scheduler-bar__tag ${cls}`);
    tag.title = said;
    tag.setAttribute('role', 'img');
    tag.setAttribute('aria-label', said);
    if (icon) tag.append(svgUse(icon, '12', '0 0 12 12'));
    if (words) tag.append(el('span', 'scheduler-bar__tag-word', words));
    return tag;
  };
  const tagsEl = ({ kind, number, legs, split }) => {
    const { icon, word } = kind ? KINDS[kind] : { icon: null, word: null };
    const which = legs > 1 && !split ? `${number} of ${legs}` : null;
    const tags = [
      icon || which ? tagEl('scheduler-bar__kind', icon, which, [which && `Leg ${which}`, word].filter(Boolean).join(' · ')) : null,
    ].filter(Boolean);
    if (!tags.length) return null;
    const box = el('span', 'scheduler-bar__tags');
    box.append(...tags);
    return box;
  };
  /* WHICH BUS OF THE LEG A BAR IS, at the drivers row's end on a leg of
     more than one bus: the bus icon and `1/3`, its place in the order the
     Assign tab lists the leg's vehicles, route by route, so the first is the
     lead and reordering them there renumbers the bars. A seat still wanting
     a bus counts after the vehicles there are, by its slot. The leg's count
     is the whole, or how many vehicles it has where that is more. */
  const orderTag = (trip, leg, assign, slot) => {
    const count = leg.count || 1;
    const vehicles = window.SchedulerWeek.rangesOf(trip).filter(r => r.key === leg.key).flatMap(r => r.vehicles);
    const of = Math.max(count, vehicles.length);
    if (of < 2) return null;
    const at = assign ? vehicles.findIndex(a => a === assign || (a.id != null && a.id === assign.id)) : -1;
    const n = at >= 0 ? at + 1 : Math.min((slot ?? 0) + 1, of);
    return tagEl('scheduler-bar__order', '#m-directions_bus', `${n}/${of}`, n === 1 ? `Bus 1 of ${of}, the lead` : `Bus ${n} of ${of}`);
  };

  /* THE ALERT TAG, at the end of the destination row: a Carbon small tag
     with the status icon and how many problems the trip has, the red
     circle with an exclamation mark for an error, as a bus that does not
     fit is, and Carbon's Warning triangle for the rest, the problems'
     words in its accessible name and the Alerts tip it opens, with no hover
     label to repeat them. It stands in the same place on every bar, and a
     bar with no problem has none. A press on it opens the trip's Alerts tip,
     so it is one of the bar's card openers. It keeps the tone, words and
     count it was drawn with on `data-tone`, `data-words` and `data-count`,
     which a live warning, road-bar.js's, adds to with `alertTo` and leaves
     again once it has gone. */
  // Round marks, which sit in the pill as the triangle does not: Carbon's error circle, slashed, for red; its warning circle for amber.
  const ALERT_ICON = { error: '#i-error--filled', warning: '#i-warning--filled' };
  const alertTo = (m, tone, words, count) => {
    m.classList.remove('scheduler-bar__alert--error', 'scheduler-bar__alert--warning');
    m.classList.add(`scheduler-bar__alert--${tone}`);
    m.querySelector('use')?.setAttribute('href', ALERT_ICON[tone]);
    m.querySelector('.scheduler-bar__alert-count').textContent = String(count);
    m.setAttribute('aria-label', `Alerts: ${words}`);
  };
  const alertMark = (tone, words, count) => {
    const m = el('button', 'rux--tag rux--tag--sm rux--layout--size-sm scheduler-bar__tag scheduler-bar__alert');
    m.type = 'button';
    m.setAttribute('aria-expanded', 'false');
    m.append(svgUse(ALERT_ICON[tone ?? 'warning'], '16', '0 0 32 32'), el('span', 'scheduler-bar__alert-count'));
    m.dataset.cardOpener = '';
    if (tone) { m.dataset.tone = tone; m.dataset.words = words; m.dataset.count = String(count); }
    alertTo(m, tone ?? 'warning', words, count ?? 0);
    return m;
  };
  /* A cancelled trip's mark where a trip still to come wears its alert:
     a tag as small as an alert's, the glyph the Cancel trip item wears in
     the error alert's red, since the row's head already says it in words.
     It opens nothing. */
  const cancelledTag = () => {
    const m = el('span', 'rux--tag rux--tag--sm rux--layout--size-sm scheduler-bar__tag scheduler-bar__cancelled');
    m.title = 'Cancelled';
    m.append(svgUse('#m-dangerous', '16', '0 0 32 32'));
    return m;
  };
  /* A TRIP THAT IS BACK SAYS HOW IT CLOSED where a trip still to come wears
     its alert, which it never does, each mark in Carbon's status form: its
     money first, Paid in green once it is paid in full or Carbon's warning
     while a balance is owed that no PO covers, and a trip on a PO wears
     neither; then the button that opens its close-out, the invoice's
     number in blue once it has one, and Carbon's Incomplete, its symbol for
     a stepped process begun and not finished, while it has none and
     close-out asks for it. A trip with no invoice and nothing left to close
     wears its money alone, or nothing. */
  const closeMarks = report => {
    if (!report) return null;
    const { WORDS } = window.SchedulerCloseOut;
    const marks = [];
    if (report.paid) {
      const p = el('span', 'scheduler-bar__paid', 'Paid');
      p.title = report.paidOn ? `Paid in full ${dayWords(report.paidOn)}` : 'Paid in full';
      marks.push(p);
    } else if (report.owed > 0) {
      const w = el('span', 'scheduler-bar__owed');
      w.setAttribute('role', 'img');
      w.setAttribute('aria-label', WORDS.balance);
      w.title = WORDS.balance;
      w.append(svgUse('#i-warning--alt--filled', '16', '0 0 32 32'));
      marks.push(w);
    }
    if (report.invoice || report.asks.length) {
      const b = el('button', report.invoice ? 'scheduler-bar__close scheduler-bar__close--invoice' : 'scheduler-bar__close');
      b.type = 'button';
      b.setAttribute('aria-expanded', 'false');
      const asked = report.asks.length ? `Close-out: ${report.asks.map(a => WORDS[a]).join(' · ')}` : 'Closed out';
      b.setAttribute('aria-label', report.invoice ? `Invoice ${report.invoice}. ${asked}` : asked);
      b.dataset.cardOpener = '';
      b.append(report.invoice ? el('span', 'scheduler-bar__invoice', report.invoice) : svgUse('#i-incomplete', '16', '0 0 32 32'));
      marks.push(b);
    }
    if (!marks.length) return null;
    const box = el('span', 'scheduler-bar__marks');
    box.append(...marks);
    return box;
  };
  // A day as a mark says it, "Oct 31", from its YYYY-MM-DD.
  const dayWords = day => formatOf('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${String(day).slice(0, 10)}T00:00:00Z`));
  /* The newest update's age is neutral metadata, without a clock or pill,
     and no hover label, since Updates says when. The row's chat mark opens
     Updates, including when it has no update. It is always an age, in one
     unit, never a date: minutes, hours, then days up to a year, then years,
     so it stays two to four characters in the chat pill and grows as the
     update gets older. */
  const ageWords = at => {
    const min = (Date.now() - Date.parse(at)) / 60e3;
    if (min < 60) return `${Math.max(1, Math.floor(min))}m`;
    if (min < 1440) return `${Math.floor(min / 60)}h`;
    if (min < 525600) return `${Math.floor(min / 1440)}d`;
    return `${Math.floor(min / 525600)}y`;
  };
  const ageMark = at => el('span', 'scheduler-bar__age', at ? ageWords(at) : 'No updates');
  /* WHAT IS A PROBLEM ON THE BOARD: what can make the trip go wrong -- a bus
     that does not fit, more passengers than seats, a seat with no driver
     inside fourteen days of departure, a driver who said no, must be told of
     a change or is short on hours, and a partner not confirmed. The
     paperwork the office works through on every trip -- the trip contact, a
     confirmation, itinerary, PO, deposit, payment or balance waited on, a
     hotel or an HOS form -- is the card's to list and the to do list's to
     ask for, and marks nothing here, or most bars would carry a warning.
     A partial PO is the exception, a warning: the trip reads as confirmed
     and paid for while part of its price has nothing behind it. */
  const PROBLEM_SPOTS = new Set(['seats', 'driver', 'uncovered']);
  const isProblem = a => a.row === 'scheduler-card__error' || PROBLEM_SPOTS.has(a.spot);
  /* A confirmed trip with a price and nothing in hand: no PO, no deposit and
     no payment, as billing.js reads it, where a trip approved to run before
     it is paid has a rung of its own. A placeholder and a cancelled trip are
     owed nothing. */
  const nothingPaid = trip => {
    if (trip.confirmed === false || trip.cancelled_at || window.SchedulerBilling.placeholder(trip)) return false;
    const { price, rung } = window.SchedulerBilling.of(trip);
    return price > 0 && (rung === 'pending' || rung === 'contract_signed');
  };
  // The waits that are money: the PO, deposit or payment before the trip leaves, the balance after.
  const MONEY = new Set(['po', 'balance']);
  /* A destination as the bar shows it: the home state, ", TX" or " TX" at
     the end, is left off, since nearly every trip is in Texas and the two
     letters cut the place's own name short. Another state stays. What was
     typed is untouched everywhere else. */
  const placeName = dest => String(dest || '').replace(/,?\s+TX\s*$/i, '');
  const addRow = (bar, cls, ...parts) => {
    const r = el('div', `scheduler-bar__row ${cls}`);
    for (const p of parts) if (p != null) r.appendChild(p);
    bar.appendChild(r);
    return r;
  };
  // Twelve-hour, "7:50am", or "7:50a" with `short`. `|| 12` turns hour 0 and
  // hour 12 into 12.
  const hhmm = (t, short) => {
    if (!t) return '';
    const [h, m] = String(t).split(':');
    const hr = Number(h);
    if (!Number.isFinite(hr) || m === undefined) return String(t).slice(0, 5);
    return `${hr % 12 || 12}:${m}${hr < 12 ? 'a' : 'p'}${short ? '' : 'm'}`;
  };
  /* A short time as the bar draws it: the figures, then the a or p in a
     span app.css sets smaller and dimmer, so the figures are what reads. */
  const clockEl = short => {
    const f = document.createDocumentFragment();
    // A time `hhmm` could not read comes back as typed, with nothing to split.
    if (/[ap]$/.test(short)) f.append(short.slice(0, -1), el('span', 'scheduler-bar__ampm', short.slice(-1)));
    else f.append(short);
    return f;
  };

  const crewName = c => (c.who ? (c.who.short_name || c.who.name) : 'Unknown driver');

  // When a status was set, as "Sep 12, 3:40 PM" on this computer's clock.
  const setAt = at => {
    const d = new Date(at || '');
    return Number.isNaN(d.getTime()) ? ''
      : formatOf('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(d);
  };

  /* An update's stamp: when, who wrote it, and whether its words were
     changed. An `imported` row was copied out of the old notes, so it has a
     date and no time. */
  function updateStamp(u) {
    const at = new Date(u.created_at);
    const opts = { month: 'short', day: 'numeric' };
    if (at.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
    const when = formatOf(undefined, u.kind === 'imported' ? opts : { ...opts, hour: 'numeric', minute: '2-digit' }).format(at);
    return [when, u.actor_name || (u.kind === 'imported' ? 'From the old notes' : 'Someone'),
      u.edited_at ? 'edited' : null].filter(Boolean).join(' · ');
  }

  /* A crew member in words, for the tooltip and the bar's label: the role, the
     name, and the status with who set it and when. */
  function crewText(c) {
    if (c.needed) return `${c.label} needed`;
    const parts = [c.label, c.who ? (c.who.name || c.who.short_name) : 'Unknown driver'];
    const { value, label } = c.status;
    // Not sent names itself and stops there: nobody set it, so there is no
    // who or when to give.
    if (value === 'off') {
      parts.push(label);
    } else {
      parts.push(c.row?.source === 'driver' ? `${label} by the driver` : c.row?.source === 'samsara' ? `${label} by Samsara` : `${label}, set by dispatch`);
      const at = setAt((value === 'confirmed' && c.row?.acceptedAt)
        || (value === 'declined' && c.row?.declinedAt) || c.row?.updatedAt);
      if (at) parts.push(at);
    }
    return parts.join(' · ');
  }

  /* THE CREW LINE, one meaning to a place. Before a name is the seat's
     answer, Carbon's status icon in its indicator's colour, for every seat,
     a relief's too: the office's to send and chase. After it, a relief's
     seat says so with Carbon's swap arrow in the name's ink, its role and
     swap in its label. Once the bus has left the answers are spent, so a
     trip under way or done names its drivers alone, but one who declined;
     an empty seat inside fourteen days of departure is a person in the
     error colour whatever the trip's time, a declined driver's red, and
     turns the alert tag red, so a bus with nobody to drive it is found at a
     glance. A seated driver's answer is the button that opens their tip,
     as the alert tag opens Alerts, with no hover label, since the tip says
     it. */
  const RELIEF_ROLES = new Set(['relief-start', 'relief-end']);
  const EMPTY_SEAT = { href: '#i-user', box: '0 0 16 16', indicator: 'rux--icon-indicator--failed' };
  const RELIEF_SEAT = { href: '#i-arrows--horizontal', box: '0 0 32 32', indicator: null };
  /* A seat's answer glyph: its status icon, a person for an empty seat
     that is due, or none, for a distant empty seat and, once the bus has
     left, for a driver who did not decline. `crewEl` draws it, and the
     phone's half sheet its seats. */
  function crewGlyph(c, due, left) {
    if (c.needed) return due ? EMPTY_SEAT : null;
    if (left && c.status?.value !== 'declined') return null;
    return { href: c.status.icon, box: '0 0 32 32', indicator: c.status.indicator };
  }
  // A seat's role glyph after its name: the swap arrow for a relief, none for a driver.
  const seatGlyph = c => (RELIEF_ROLES.has(c.role) ? RELIEF_SEAT : null);
  const glyphEl = g => {
    const svg = svgUse(g.href, '16', g.box);
    if (g.indicator) svg.setAttribute('class', g.indicator);
    return svg;
  };
  // The role glyph drawn, named for a screen reader and the pointer.
  function seatEl(c) {
    const glyph = seatGlyph(c);
    if (!glyph) return null;
    const seat = el('span', 'scheduler-crew__seat');
    seat.setAttribute('role', 'img');
    seat.setAttribute('aria-label', c.label);
    seat.title = c.label;
    seat.appendChild(glyphEl(glyph));
    return seat;
  }
  function crewEl(c, due, left) {
    const tone = c.needed ? (due ? 'error' : 'off') : c.status.tone;
    const item = el('span', ['scheduler-crew', c.status?.value === 'declined' && 'scheduler-crew--declined',
      c.needed && due && 'scheduler-crew--due'].filter(Boolean).join(' '));
    const glyph = crewGlyph(c, due, left);
    if (glyph) {
      const mark = el(c.needed ? 'span' : 'button', ['scheduler-crew__mark', tone && `scheduler-crew__mark--${tone}`,
        c.needed && 'scheduler-crew__mark--empty'].filter(Boolean).join(' '));
      if (!c.needed) {
        mark.type = 'button';
        mark.dataset.cardOpener = '';
        mark.setAttribute('aria-expanded', 'false');
        mark.setAttribute('aria-label', `${crewText(c)}: details`);
        mark.title = '';
      }
      mark.appendChild(glyphEl(glyph));
      item.appendChild(mark);
    }
    item.appendChild(el('span', c.needed ? 'scheduler-crew__name scheduler-bar__none' : 'scheduler-crew__name',
      c.needed ? (RELIEF_ROLES.has(c.role) ? 'No relief' : `No ${c.label.toLowerCase()}`) : crewName(c)));
    const seat = seatEl(c);
    if (seat) item.appendChild(seat);
    if (c.driverId != null) item.dataset.driverId = c.driverId;
    // The seat it is: what a press pulls its driver out by, and where a carried one goes in.
    item.dataset.seat = c.role;
    return item;
  }

  /* A BUS A PARTNER COVERS has no seat of ours: the drivers row names the
     partner, its mark the partner's answer, confirmed or waited on, drawn as
     a driver's is, and a press on it opens the partner's tip. A done trip's
     partner is its name alone. */
  const partnerName = partner => partner?.name || 'A partner';
  const partnerStatus = assign => DRIVER_STATUSES.find(s => s.value === (assign.partner_confirmed ? 'confirmed' : 'pending-response'));
  const partnerText = (assign, partner) => `Partner ${partnerName(partner)} · ${assign.partner_confirmed ? 'Confirmed' : 'Not confirmed'}`;
  function partnerEl(assign, partner, done) {
    const item = el('span', 'scheduler-crew');
    item.dataset.partnerId = assign.partner_id;
    if (!done) {
      const status = partnerStatus(assign);
      const mark = el('button', `scheduler-crew__mark scheduler-crew__mark--${status.tone} scheduler-crew__mark--dot`);
      mark.type = 'button';
      mark.dataset.cardOpener = '';
      mark.setAttribute('aria-expanded', 'false');
      mark.setAttribute('aria-label', `${partnerText(assign, partner)}: details`);
      mark.title = '';
      mark.appendChild(glyphEl({ href: status.icon, box: '0 0 32 32', indicator: status.indicator }));
      item.appendChild(mark);
    }
    item.appendChild(el('span', 'scheduler-crew__name', partnerName(partner)));
    return item;
  }
  /* A VEHICLE THE CUSTOMER DRIVES has no seat either: the drivers row says
     so, with no mark, since there is nobody to ask. */
  const SELF_DRIVE_TEXT = 'Customer drives';
  function selfDriveEl() {
    const item = el('span', 'scheduler-crew');
    item.appendChild(el('span', 'scheduler-crew__name', SELF_DRIVE_TEXT));
    return item;
  }

  /* The warning a need still to be done shows. EVERY ALERT NAMES ITS THING
     FIRST AND ITS STATE AFTER, in one of a few words: needed, what the bus
     lacks; missing, what the trip has not got; pending, what is still to be
     done; due, money owed. */
  const TODO_WORDS = { hotel: 'Hotel booking pending', hos: 'HOS form pending' };
  /* EVERY ALERT A TRIP HAS, in the order its card lists them, from `facts`,
     what `draw` hands back for the bar: its words, the card row it is drawn
     as, where a press on it goes and the field it names. The bar counts
     these and the card draws them, so the two never disagree.

     The errors lead, each a red row: a bus that does not fit this trip, a
     mistake on the board that goes when the bus is changed, then each seat
     of the bus still with nobody in it inside fourteen days of departure,
     or a partner covering it not yet confirmed, put right on the Assign tab. Then the follow-up reminder, one for
     each thing waited on, which stays while it is true, until the missing
     thing arrives or an update is written; on a confirmed trip with nothing
     paid, the reminder for its money stays until a PO, a deposit or a
     payment is in, whatever was written, and on a partial PO the reminder
     for what it leaves uncovered stays until a PO or payment covers it.
     Then nobody named to call on the day, on a trip not marked as needing
     no one. Last, a need that is still a job, the hotel to book or the
     hours-of-service form to print; a need the bus falls short of is already
     a misfit, and one that is met is no alert. */
  function alertsOf(trip, facts) {
    /* A trip that is back asks nothing on the board: what its record still
       lacks is the editor's Billing tab's Closed list and the Trips page's. */
    if (window.SchedulerCloseOut.isBack(trip)) return [];
    const list = (facts?.misfits ?? []).map(words => ({ row: 'scheduler-card__error', go: 'fleet', words }));
    for (const p of facts?.apart ?? []) list.push({ row: 'scheduler-card__error', go: 'fleet', words: p.words, allow: p.driverId });
    for (const words of facts?.emptySeats ?? []) list.push({ row: 'scheduler-card__error', go: 'fleet', spot: 'driver', words });
    // A partner not yet confirmed once the leg is due is the empty seat of a bus it covers.
    for (const words of facts?.partnerUnconfirmed ?? []) list.push({ row: 'scheduler-card__error', go: 'fleet', spot: 'partner', words });
    const asks = asksFollowUp(trip);
    const unpaid = nothingPaid(trip);
    for (const w of waitsOf(trip)) {
      const money = unpaid && MONEY.has(w);
      if (!asks && !money && w !== 'uncovered') continue;
      list.push({ row: 'scheduler-card__asks', go: w === 'itinerary' ? 'itinerary' : 'billing', spot: w, words: WAIT_WORDS[w], unpaid: money });
    }
    // The itinerary is a need until each route is handed one, whether or not a follow-up asks for it.
    const firstLeg = window.SchedulerWeek.legsOf(trip)[0]?.key;
    if (!list.some(a => a.spot === 'itinerary') && !trip.itinerary_not_needed && !window.SchedulerTripShape.hasItinerary(trip, firstLeg))
      list.push({ row: 'scheduler-card__asks', go: 'itinerary', spot: 'itinerary', words: WAIT_WORDS.itinerary });
    if (!dayOfContact(trip, facts?.leg) && !trip.contact_not_needed) {
      list.push({ row: 'scheduler-card__warn', go: 'details', spot: 'contact', words: 'Trip contact missing' });
    }
    if (facts?.overSeated) list.push({ row: 'scheduler-card__warn', go: 'fleet', spot: 'seats', words: `More passengers than seats: ${facts.overSeated}` });
    for (const words of facts?.driverAlerts ?? []) list.push({ row: 'scheduler-card__warn', go: 'contacts', spot: 'driver', words });
    for (const n of facts?.needs ?? []) {
      if (n.done || n.short) continue;
      list.push({ row: 'scheduler-card__warn', go: n.id === 'hos' ? 'forms' : 'billing', spot: n.id, words: TODO_WORDS[n.id] ?? n.label });
    }
    return list;
  }

  function problemsOf(trip, facts) {
    return alertsOf(trip, facts).filter(isProblem);
  }

  // A rolling fourteen-day departure window, independent of the week displayed.
  const staffingDue = (leg, today = new Date()) => leg.to >= iso(today) && leg.from <= iso(addDays(today, 14));
  const NOBODY_NEAR = { trips: [], off: [], oos: [] };

  /* WHAT ONE BAR KNOWS OF ITS TRIP AND ITS BUS: `facts`, which the trip's
     card reads, the problems the bar's alert tag counts, and the tag's
     tone, an error where the bus does not fit or a due seat is empty and a
     warning otherwise, or none. */
  function factsOf(b, board) {
    const { trip, leg, assign } = b;
    const { driversById, busesById, statuses } = board;
    const placeholder = window.SchedulerBilling.placeholder(trip);
    const later = (leg.count || 1) > 1 && b.nth > 1;

    /* WHETHER THIS BUS FITS THIS TRIP, and what the trip needs. The bar draws
       no mark for a need: the needs are read on the trip's card, which the
       facts hand them to, and the bar only counts the ones still open. A bus
       that does not fit turns that count red, since it is a mistake to put
       right rather than a job still to come: the wrong type of bus, or one
       that falls short of a need. A placeholder has neither. */
    const bus = assign?.bus_id != null ? busesById.get(assign.bus_id) : null;
    const wrong = bus ? wrongType(assign.vehicle_type, bus) : null;
    /* Every need the trip carries, in the office's order, and whether this bus
       meets it. The hotel is the one a bus cannot answer for: it is booked or
       it is not, per leg, and the trip says which. */
    const needs = placeholder ? [] : needsFor(trip, assign).map(id => {
      const name = id === 'hotel' ? (REQUIREMENTS.hotel?.label || 'Hotel') : requirementLabel(id);
      if (id === 'hotel') {
        const booked = !!leg.hotelBooked;
        return { id, href: REQUIREMENTS.hotel?.icon, name, label: booked ? 'Hotel booked' : 'Hotel not booked', done: booked };
      }
      const missing = shortfall(id, bus);
      return {
        id,
        href: requirementIcon(id),
        letter: requirementIcon(id) ? null : name.trim().charAt(0).toUpperCase(),
        name,
        label: missing || name,
        done: !missing,
        short: !!missing,
      };
    });
    /* A PART-TIME DRIVER SIGNS AN HOURS-OF-SERVICE RECORD, so a bus with one
       in any seat needs it, and it is done once the Forms page marks each
       of them printed. Like the hotel, it is a job and not the bus's
       equipment, so it is never a misfit. */
    const partTimers = placeholder ? [] : (assign?.trip_drivers || []).filter(d => d.driver_id
      && activeRolesOf(assign).has(d.role || 'driver')
      && driversById.get(d.driver_id)?.employment_type === 'part-time');
    if (partTimers.length) {
      const printed = partTimers.every(d => d.hos_form_printed);
      needs.push({ id: 'hos', href: '#m-schedule', name: 'Hours of service',
        label: printed ? 'Hours of service printed' : 'Hours of service not printed', done: printed });
    }
    /* WHAT STANDS IN THE WAY of this bus and its seats, by clashes.js's
       standing rule: another trip, days out, time off, Inactive or a card
       that runs out. Each is a mistake to put right, so a misfit. */
    const standing = board.standing
      ?? ((t, l) => window.SchedulerClashes.standing(t, l, board.nearby ?? NOBODY_NEAR, { driversById, busesById, partnersById: board.partnersById }));
    const standingHere = placeholder || !assign ? []
      : standing(trip, leg.key).filter(c => String(c.assignmentId) === String(assign.id));
    const clashes = standingHere.filter(c => !c.apart).map(c => c.words);
    /* A driver kept apart from one on the trip is a mistake the office may
       allow instead, so it carries the driver for the Alerts tip's Allow. */
    const apart = standingHere.filter(c => c.apart).map(c => ({ driverId: c.driverId, words: c.words }));
    const misfits = placeholder ? [] : [wrong, ...needs.filter(n => n.short).map(n => n.label), ...clashes].filter(Boolean);
    // More passengers than the leg's buses seat, a warning on every bar of the leg.
    const overSeated = placeholder ? null : overSeats(trip.passengers, seatsOf(trip, leg.key, busesById));
    /* THE DRIVERS ON THIS BUS who said no, or whom the leg changed for since
       they said yes, as driver-job.js reads it: each a warning, which the
       Contact list puts right. */
    const tells = [];
    const crew = placeholder || !assign ? [] : crewOf(trip, assign, driversById, statuses);
    // Each seat still empty once the leg is due, named as the seat is: Driver missing, Relief end missing.
    const emptySeats = staffingDue(leg) ? crew.filter(c => c.needed).map(c => `${c.label} missing`) : [];
    const partnerUnconfirmed = !placeholder && isCovered(assign) && !assign.partner_confirmed && staffingDue(leg)
      ? [`${partnerName(board.partnersById?.get(assign.partner_id))} not confirmed`] : [];
    const driverAlerts = crew.flatMap(c => {
      if (c.needed) return [];
      const name = c.who?.short_name || c.who?.name || 'A driver';
      if (c.status?.value === 'declined') return [`${name} declined`];
      const lines = window.SchedulerDriverJob?.changesSince(trip, leg.key, c.driverId, c.row,
        { busesById, driversById, nameOf: requirementLabel }) ?? [];
      if (!lines.length) return [];
      tells.push(name);
      return [`Tell ${name}: ${lines.join('; ')}`];
    });
    // `tells` names the drivers to be told, for the bell on the bar menu's Call or text.
    const facts = { leg: leg.key, needs, misfits, apart, overSeated, emptySeats, partnerUnconfirmed, driverAlerts, tells };

    // One structured list feeds the alert tag and the card's Alerts group.
    facts.problems = placeholder || trip.cancelled_at ? [] : problemsOf(trip, facts);
    /* A later bus wears only its own problems, a bus that does not fit, a
       driver to tell or a partner to confirm; the trip's are on its first
       bus, and every bus's card lists them all. */
    const own = later ? facts.problems.filter(a => a.row === 'scheduler-card__error' || a.spot === 'driver')
      : facts.problems;
    return { facts, problems: own, tone: own.length ? (own.some(a => a.row === 'scheduler-card__error') ? 'error' : 'warning') : null };
  }

  function draw(b, board) {
    const { trip, leg, assign, place, slot } = b;
    const { driversById, busesById, statuses } = board;
    const hue = hueFor(trip);
    const bar = el('article', `scheduler-bar scheduler-bar--${hue}`);
    // The bar menu reads both to check the trip's colour and paint Standard.
    bar.dataset.tripColor = tripColorOf(trip) ?? '';
    bar.dataset.standardHue = standardHueOf(trip);
    /* The leg is read by its key, week.js's, which is its id on a trip read
       with its legs, and the bar's own route by its id. The itinerary
       shortcut and menu item open the document that route is handed. */
    const itinerary = board.itineraryOf?.(trip, leg.routeId || leg.key) ?? null;
    bar.dataset.itineraryId = itinerary?.id ?? '';
    // The bar menu's hotel item reads both: whether the trip needs a hotel, and
    // whether this leg's is booked.
    bar.dataset.needHotel = trip.trip_reqs?.hotel === true ? 'true' : '';
    bar.dataset.hotelBooked = leg.hotelBooked ? 'true' : '';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-keyshortcuts', 'Enter Space');
    bar.tabIndex = 0;
    bar.setAttribute('aria-current', 'false');
    bar.dataset.tripId = trip.id;
    // A trip that is back stays where it is on the board; close-out.js says when.
    if (window.SchedulerCloseOut.isBack(trip)) bar.classList.add('scheduler-bar--back');
    /* A CANCELLED TRIP, on the Cancelled row, is drawn as a trip that is
       back is, read and not worked: a red Cancelled tag in its alert's place,
       its reason where its drivers would be, and no card, menu or drag. */
    const cancelled = !!trip.cancelled_at;
    if (cancelled) { bar.classList.add('scheduler-bar--cancelled'); bar.dataset.cancelled = ''; }
    // The leg by its key, week.js's, and its number; `leg` is the old word it mirrors, if any.
    bar.dataset.legKey = leg.key ?? leg.leg;
    bar.dataset.legNumber = leg.number ?? 1;
    bar.dataset.leg = leg.leg ?? '';
    // The route the bus runs, whose times the bar carries; none on a trip read without its legs.
    bar.dataset.routeId = leg.routeId ?? '';
    bar.dataset.start = place.start;
    bar.dataset.span = place.span;
    // The slot is the position an empty slot's assignment row is written at.
    bar.dataset.slot = slot;
    if (assign) {
      bar.dataset.assignmentId = assign.id;
      if (board.saving?.(assign.id)) bar.classList.add('scheduler-bar--saving');
      bar.dataset.busId = assign.bus_id ?? '';
      if (isCovered(assign)) bar.dataset.partnerId = assign.partner_id;
    }
    if (place.fromPrev) bar.classList.add('scheduler-bar--from-prev');
    if (place.toNext) bar.classList.add('scheduler-bar--to-next');
    bar.style.setProperty('--scheduler-start', place.start);
    bar.style.setProperty('--scheduler-span', place.span);
    bar.style.setProperty('--scheduler-lane', b.lane);

    /* A PLACEHOLDER IS NOT A TRIP YET, as billing.js reads one. Nothing is
       due on it, so its bar is never the wrong bus and draws no empty seat and
       no missing bus; a driver someone has named still shows. */
    const placeholder = window.SchedulerBilling.placeholder(trip);

    /* A leg that leaves the group or fetches it says so in its tag, its
       arrow pointing the way the bus does: across for a one-way trip, down
       for a split's drop-off, where the group is set down, up for its pickup. */
    const SHAPE = window.SchedulerTripShape;
    const split = SHAPE.isSplit(trip);
    const kind = split ? (SHAPE.isPickup(trip, leg.key) ? 'pickup' : 'drop-off')
      : SHAPE.legOf(trip, leg.key)?.kind === 'one_way' ? 'one way' : null;

    const { facts, problems, tone } = factsOf(b, board);
    const alert = tone ? alertMark(tone, problems.map(a => a.words).join(' · '), problems.length) : null;
    // A trip that is back raises no alert, and says how it closed in the alert's place.
    const isDone = window.SchedulerCloseOut.isBack(trip) && !window.SchedulerBilling.placeholder(trip);
    const closed = cancelled ? cancelledTag() : alert ? null : closeMarks(window.SchedulerCloseOut.report(trip));
    const destName = el('span', null, placeName(trip.destination) || 'No destination');
    /* The destination row holds the destination on the left, and on the
       right the faces of whoever else has it, which
       data.js adds, Updates' chat pill while the update row is off, the
       alert, and Live while the bus is out, road-bar.js's. */
    const legs = window.SchedulerWeek.legsOf(trip).length;
    /* Updates' chat mark, which the update row leads. While the view menu
       turns that row off, the same mark stands in a pill before the alert,
       on every bar, since it is also how an update is added, its glyph
       12px as the leg's tags' are, and after it the newest update's age,
       the row's own words for it; app.css shows one of the two. */
    const latest = updatesOf(trip)[0] ?? null;
    const chatSaid = `Updates: ${latest ? `${updateStamp(latest)}. ${latest.body}` : 'No updates yet'}`;
    const chatMark = (cls, size, words) => {
      const chat = el('button', cls);
      chat.type = 'button';
      // A cancelled trip's card does not open: its editor has what it says.
      if (!cancelled) chat.dataset.cardOpener = '';
      chat.setAttribute('aria-expanded', 'false');
      chat.setAttribute('aria-label', chatSaid);
      chat.append(svgUse('#m-chat', size, '0 0 32 32'));
      if (words) chat.append(el('span', 'scheduler-bar__tag-word', words));
      return chat;
    };
    addRow(bar, 'scheduler-bar__dest', destName,
      chatMark('rux--tag rux--tag--sm rux--layout--size-sm scheduler-bar__tag scheduler-bar__chat scheduler-bar__chat--tag', '12',
        latest ? ageWords(latest.created_at) : null), alert ?? closed);
    // The words in a run, which spans the trip's length; see app.css's row widths.
    const runOf = (...parts) => {
      const run = el('span', 'scheduler-bar__run');
      run.append(...parts.filter(Boolean));
      return run;
    };
    /* The route's name follows the customer's, on a leg of more than one
       route, so its groups' bars are told apart, and the leg's tags end the
       row; the customer gives way. */
    const group = (leg.routeCount ?? 1) > 1 ? el('span', 'scheduler-bar__group', leg.routeName || `Route ${leg.routeNumber}`) : null;
    addRow(bar, 'scheduler-bar__client', runOf(el('span', null, trip.customer || ''), group), tagsEl({ kind, number: leg.number ?? 1, legs, split }));

    // The booking contact as the trip records it. The board shows the name
    // alone; the phone is kept for the docked sheet, where it dials.
    const contact = tripContact(trip, 0);
    const who = el('span', null, contact?.name || '');
    if (contact) who.title = [contact.name, showPhone(contact.phone)].filter(Boolean).join(' · ');
    addRow(bar, 'scheduler-bar__contact', who, contact?.phone ? el('span', 'scheduler-bar__phone', showPhone(contact.phone)) : null);

    // Departure and return on one line, "2:10p–12:30a", the short form on
    // every bar so bars of one width read alike and the narrowest day column
    // holds it. Every row has the same shape: a time missing is Carbon's
    // empty value, a dimmed dash, in its place. The spot time is not drawn,
    // because two times already fill the row; the editor shows it.
    const dep = hhmm(leg.depart, true), back = hhmm(leg.back, true);
    const blank = () => el('span', 'scheduler-bar__none', '\u2014');
    /* A leg that runs off the week leaves out the time on that side, and its
       track runs out to the bar's cut edge, so it reads as going on into
       the other week; the row's tooltip names both times with their days. */
    const backDay = addDays(parseDay(leg.to), daysBack(leg));
    const departDay = addDays(parseDay(leg.from), -daysOut(leg));
    const crosses = place.fromPrev || place.toNext;
    const depart = [dep ? clockEl(dep) : blank()];
    const ret = [back ? clockEl(back) : blank()];
    /* A track between them, as a live bar's times have, filled in the trip's
       ink as far as the time between them has gone: full once it is back,
       empty before it leaves, and empty while either time is missing. The
       dash and any time left out stay inside it, unseen, so the row still
       reads and copies whole. */
    const when = el('span', 'scheduler-bar__span');
    /* The times and the track between them are the trip's, so a press there
       selects it; the selected trip's Route shortcut opens the leg's route tip. */
    const timeWords = () => el('span', 'scheduler-bar__when');
    const backAt = timeWords();
    backAt.append(...ret);
    /* A departure the evening before the leg's first day, after the night
       hour, is marked −1 beside its time, as a late return is marked +1. */
    if (daysOut(leg) && dep && !place.fromPrev) {
      const mark = el('sup', 'scheduler-bar__day-before', `\u2212${daysOut(leg)}`);
      mark.title = 'Leaves the evening before';
      depart.push(mark);
    }
    {
      const timed = dep && back;
      const said = (t, day) => (t ? `${weekday(day)} ${t}` : '\u2014');
      const unseen = [place.fromPrev ? said(dep, departDay) : '', '\u2009\u2013\u2009', place.toNext ? said(back, backDay) : ''].join('');
      const track = el('span', 'scheduler-bar__track', unseen);
      if (timed) [track.dataset.out, track.dataset.back] = legSpan(leg).map(String);
      track.style.setProperty('--scheduler-done', `${timed ? tripDone(leg) : 0}%`);
      // A leg that runs off the week has its track masked to the line, which would hide them.
      if (timed && trip.route_done_at && !crosses) {
        track.append(...stopDots(trip, leg, ...legSpan(leg), Number(place.span)));
        markStops(track, tripDone(leg));
      }
      if (!place.fromPrev) {
        const out = timeWords();
        out.append(...depart);
        when.append(out);
      }
      when.append(track);
      if (!place.toNext) when.append(backAt);
      if (crosses) when.title = `${said(dep, departDay)} \u2013 ${said(back, backDay)}`;
    }
    if (daysBack(leg) && back && !place.toNext) {
      const mark = el('sup', 'scheduler-bar__next-day', `+${daysBack(leg)}`);
      mark.title = daysBack(leg) > 1 ? `Returns ${daysBack(leg)} days later` : 'Returns the next day';
      backAt.appendChild(mark);
    }
    addRow(bar, 'scheduler-bar__time', when);

    // The update and crew share a footer.
    // The update's words have no hover label: Updates, which the chat mark opens, has them whole.
    const news = el('span', null, latest?.body ?? '');
    const age = ageMark(latest?.created_at);
    const updateRow = el('div', 'scheduler-bar__row scheduler-bar__update');
    /* A chat mark leads the row, in the column the crew's marks stand in
       below it, and is the button that opens Updates, as the alert tag
       opens Alerts. The rest of the row is the trip's, so a press there
       selects it. */
    updateRow.appendChild(runOf(chatMark('scheduler-bar__lead scheduler-bar__chat', '16'), age, news));
    bar.appendChild(updateRow);
    const road = bar.dataset.busId ? window.SchedulerRoad.span(leg) : null;
    if (road) [bar.dataset.roadFrom, bar.dataset.roadTo] = road;
    // The two times the time row draws, for the live card's tooltip and its way back to the yard.
    if (dep) bar.dataset.depart = dep;
    if (back) bar.dataset.back = back;
    // A leg whose route is done, whose live times row says when the bus gets to its next stop.
    if (trip.route_done_at) bar.dataset.routeDone = '';

    // The crew in role order, the partner covering the bus, or what the bar needs before it can have one.
    const crew = assign ? crewOf(trip, assign, driversById, statuses, { riders: true }).filter(c => !(placeholder && c.needed)) : [];
    const partner = isCovered(assign) ? board.partnersById?.get(assign.partner_id) ?? null : null;
    const crewBox = el('span', 'scheduler-bar__crew', cancelled ? (trip.cancellation_reason || 'No reason was written.')
      : assign || placeholder ? null : 'Needs a bus');
    /* A leg is due from today to the end of the stretch the office staffs:
       it has not finished, and it starts before that stretch ends. */
    const due = staffingDue(leg);
    // Once the bus has left its yard the answers are spent, as on a trip that is back.
    const left = isDone || hasLeft(leg);
    crewBox.append(...crew.map(c => crewEl(c, due, left)));
    if (isCovered(assign)) crewBox.appendChild(partnerEl(assign, partner, left));
    if (isSelfDrive(assign)) crewBox.appendChild(selfDriveEl());
    // Who drives this bar, for the driver grid to pick out.
    bar.dataset.drivers = crew.filter(c => c.driverId != null).map(c => c.driverId).join(' ');
    // An empty seat, which app.css outlines while a driver is carried.
    if (crew.some(c => c.needed)) bar.dataset.wantsCrew = 'true';
    const busTag = cancelled ? null : orderTag(trip, leg, assign, slot);
    addRow(bar, 'scheduler-bar__drivers', crewBox, busTag);

    bar.setAttribute('aria-label', [
      trip.destination || 'No destination', trip.customer, kind, busTag?.getAttribute('aria-label') ?? null,
      place.fromPrev ? 'continues from the previous week' : null,
      place.toNext ? 'continues into the next week' : null,
      cancelled ? `cancelled: ${trip.cancellation_reason || 'no reason was written'}` : null,
      trip.confirmed === false ? 'unconfirmed' : null,
      ...crew.map(crewText),
      isCovered(assign) ? partnerText(assign, partner) : null,
      isSelfDrive(assign) ? SELF_DRIVE_TEXT.toLowerCase() : null,
      ...facts.misfits,
      ...facts.apart.map(p => p.words),
      asksFollowUp(trip) ? 'needs a follow-up' : null,
    ].filter(Boolean).join(', '));
    return { bar, facts };
  }

  /* The part a card opener opens: Alerts, the partner's tip for a bus a
     partner covers, a driver's tip, named by the
     driver and the seat so each driver's icon opens their own, the seat
     `wheel` for a driver at the wheel the bar does not name, or Updates. A
     live bar's mark with no driver Samsara knows opens its live card. */
  // Whether a leg's bus has left the yard: its departure, in the office's time, has passed.
  const hasLeft = (leg, now = Date.now()) => window.SchedulerWeek.departAt(leg) <= now;
  const cardSectionOf = opener => {
    if (opener.matches('.scheduler-bar__alert')) return 'needs';
    if (opener.matches('.scheduler-bar__close')) return 'close';
    if (!opener.closest('.scheduler-bar__drivers')) return 'updates';
    const crew = opener.closest('.scheduler-crew');
    if (crew?.dataset.partnerId) return 'partner';
    const id = crew?.dataset.driverId;
    return opener.matches('.scheduler-crew > .scheduler-crew__mark') && id ? `driver:${id}:${crew.dataset.seat}` : 'road';
  };
  const opensSection = (showing, current, requested) => !showing || current !== requested;

  window.SchedulerBar = {
    draw, crewGlyph, seatGlyph, seatEl, hasLeft, glyphEl, glyphTo, alertMark, alertTo, staffingDue, partnerEl, partnerText, alertsOf, problemsOf, cardSectionOf, opensSection, crewEl, crewText, crewName, hhmm, clockEl, setAt, dayWords, updateStamp, tripDone, fillTracks,
  };
})();
