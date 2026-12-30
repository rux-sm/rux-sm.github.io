/* ==========================================================================
   Rux Scheduler — BAR, a trip's bar as the board draws it
   --------------------------------------------------------------------------
   One assignment's bar: the trip's colour, its rows, its crew, the alert that
   counts its problems at the end of the destination row and Updates, with
   its newest update's age, at the end of the times row. data.js draws the board's bars with it and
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
                              where an empty seat stops being due;
     roadOf(trip, key, id)    what the road says of the leg's bus while it is
                              out, `{ passed, hours, out }`: the relief
                              handover stops it has passed, Short on hours'
                              words and whether it is seen out, or null.
   It hands back `{ bar, facts }`, `facts` being `{ needs, misfits,
   overSeated, emptySeats, driverAlerts, hours, tells }`, which the
   trip's card reads.

   `alertsOf(trip, facts)` is every alert the trip's card lists, worst first,
   which the bar counts, `closeAlert(report)` what a trip that is back still asks
   before the trip ran, and `cancelledTag()` a cancelled trip's mark.
   `tagsEl({ kind, number, legs, split })` is the leg's tag after the
   destination's name, and `chatTag(latest, alert)` the bar's one mark,
   Updates' bubble with the newest update's age, solid for an alert.
   `crewEl(c, stage, clash)` is one crew member as the drivers row draws
   them, `clash` the clashes.js entries in their way, `partnerEl(assign, partner, stage)` the partner covering a bus in
   their place, `crewGlyph(c, stage)` the glyph before their name and
   `roleWord(role)` the seat's role over it, which the phone's trip screen
   marks its seats with too, `partnerMark(assign,
   stage)` a partner's state after its name, `stageOf(trip, leg)` where
   the trip has got to for those glyphs, `hasLeft(leg)` whether
   the leg's bus has left the yard, `glyphEl(glyph)` a glyph drawn, and
   `crewText(c)`, `crewName(c)` and `seatName(c)` the same in words. `hhmm(t, short)`,
   `clockEl(short)`, `setAt(at)`, `dayWords(day)` and `updateStamp(u)` are
   times as the bar and its card say them, and `tripDone(leg, now)` how much
   of a leg's time has gone.

   Every value from the database is written with textContent.
   ========================================================================== */
(() => {
  'use strict';

  const {
    REQUIREMENTS, requirementLabel, requirementIcon, shortfall, needsFor, wrongType, seatsOf, overSeats,
    activeRolesOf, crewOf, isCovered, isSelfDrive, tripContact, dayOfContact, DRIVER_STATUSES,
  } = window.SchedulerLegFacts;
  const { hueFor } = window.SchedulerWeek;
  const { waitsOf, updatesOf, asks: asksFollowUp, WORDS: WAIT_WORDS, TIMES_DAYS } = window.SchedulerFollowUp;
  // The office's word for a vehicle, `n` of them, read when it is said.
  const vehicleWord = (n = 1, { capital = false } = {}) => window.SchedulerVehicles?.word(n, { capital })
    ?? `${capital ? 'V' : 'v'}ehicle${Number(n) === 1 ? '' : 's'}`;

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
  // An instant's day in the office, "2026-12-22".
  const officeDayOf = at => formatOf('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
  const legSpan = leg => [clockAt(iso(addDays(parseDay(leg.from), -daysOut(leg))), leg.depart),
    clockAt(iso(addDays(parseDay(leg.to), daysBack(leg))), leg.back)];
  const tripDone = (leg, now = Date.now()) => {
    const [out, back] = legSpan(leg);
    return !(back > out) ? (now >= back ? 100 : 0)
      : Math.round(Math.min(1, Math.max(0, (now - out) / (back - out))) * 1000) / 10;
  };
  /* THE LEG'S TAG, Carbon's small tag right after the destination's name,
     since it says which part of the trip the bar is: how the leg runs, its
     arrow, the way the bus goes, on a one-way trip and each leg of a split,
     and which leg it is, as `2 of 3`, on a trip of more than one leg that is
     not a split, whose arrow already says it. It names itself in its tooltip
     and its label, and opens nothing. A trip's other buses have no tag:
     selecting one of them rings the rest. */
  const KINDS = {
    'one way': { icon: '#i-arrow--right', word: 'One way' },
    'drop-off': { icon: '#i-download', word: 'Drop-off' },
    pickup: { icon: '#i-upload', word: 'Pickup' },
  };
  const tagEl = (cls, icon, words, said) => {
    const tag = el('span', `rux--tag rux--tag--sm rux--layout--size-sm scheduler-bar__tag ${cls}`);
    tag.title = said;
    tag.setAttribute('role', 'img');
    tag.setAttribute('aria-label', said);
    if (icon) tag.append(svgUse(icon, '16', '0 0 16 16'));
    if (words) tag.append(el('span', 'scheduler-bar__tag-word', words));
    return tag;
  };
  const tagsEl = ({ kind, number, legs, split }) => {
    const { icon, word } = kind ? KINDS[kind] : { icon: null, word: null };
    const which = legs > 1 && !split ? `${number} of ${legs}` : null;
    if (!icon && !which) return null;
    const box = el('span', 'scheduler-bar__tags');
    box.append(tagEl('scheduler-bar__kind', icon, which, [which && `Leg ${which}`, word].filter(Boolean).join(' · ')));
    return box;
  };
  /* A cancelled trip's mark beside its Updates mark: a tag as small, the glyph the Cancel trip item wears in
     the error alert's red, since the row's head already says it in words.
     It opens nothing. */
  const cancelledTag = () => {
    const m = el('span', 'rux--tag rux--tag--sm rux--layout--size-sm scheduler-bar__tag scheduler-bar__cancelled');
    m.title = 'Cancelled';
    m.append(svgUse('#i-misuse--outline', '16', '0 0 32 32'));
    return m;
  };
  /* A TRIP THAT IS BACK keeps only the alert it had before it ran and has
     not put right: nothing paid and no PO, a warning on its Updates mark. A
     balance after a deposit, which raised nothing before the trip, and a
     missing invoice raise nothing, so a back bar with no billing tag is one
     not yet invoiced. */
  const closeAlert = report => {
    const money = (report?.asks ?? []).filter(a => a === 'covered');
    if (!money.length) return null;
    const { WORDS } = window.SchedulerCloseOut;
    return { tone: 'warning', name: 'Close-out', words: money.map(a => WORDS[a]).join(' · '), count: money.length };
  };
  /* Its billing in a tag last at the same row's end: Paid once paid in full,
     else Invoiced once invoiced, else none. A PO closes a trip out, as
     close-out.js says, but is no payment, so it alone wears no tag. */
  const billedTag = (trip, report) => {
    if (!report) return null;
    const state = report.paid ? 'paid' : window.SchedulerBilling.invoicedOf(trip) ? 'invoiced' : null;
    if (!state) return null;
    const tag = el('span', 'rux--tag rux--tag--sm rux--layout--size-sm scheduler-bar__billed');
    tag.dataset.billed = state;
    tag.append(el('span', 'rux--tag__label', state === 'paid' ? 'Paid' : 'Invoiced'));
    return tag;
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
  /* THE BAR'S ONE MARK, at the destination row's end on every bar, so a
     problem is read with the trip's name, where the bus and driver tiles put
     theirs: Updates' bubble, plain, with no lines, and the newest update's
     age beside it, `latest` the newest update or null. A trip with
     something wrong has the bubble solid in the alert's colour with its mark,
     `alert` its `{ tone, name, words, count }`: red and the error's slash
     for a mistake, yellow and the warning's "!" for any other alert, however
     far off the trip is, or for a trip back with nothing paid and no PO. The mark keeps its tone on
     `data-tone`. A press opens the trip's tip, what is wrong first and then
     its updates, on a cancelled trip too. It has no hover label: its
     accessible name says both. */
  const CHAT_ALERT = { error: { href: '#r-chat--error', badge: 'red' }, warning: { href: '#r-chat--warning', badge: 'yellow' } };
  function chatTag(latest, alert = null) {
    const chat = el('button', 'rux--tag rux--tag--sm rux--layout--size-sm scheduler-bar__tag scheduler-bar__chat scheduler-bar__chat--tag');
    chat.type = 'button';
    chat.dataset.cardOpener = '';
    chat.setAttribute('aria-expanded', 'false');
    if (alert) chat.dataset.tone = alert.tone;
    chat.setAttribute('aria-label', [
      alert ? `${alert.name ?? 'Alerts'}: ${alert.words}` : null,
      `Updates: ${latest ? `${updateStamp(latest)}. ${latest.body}` : 'No updates yet'}`,
    ].filter(Boolean).join('. '));
    chat.append(alert ? glyphEl({ ...CHAT_ALERT[alert.tone], box: '0 0 32 32' }) : svgUse('#r-chat--plain', '16', '0 0 32 32'));
    if (latest) chat.append(el('span', 'scheduler-bar__tag-word', ageWords(latest.created_at)));
    return chat;
  }
  /* WHAT COMES FIRST AMONG A TRIP'S ALERTS, after its mistakes: what can make the trip go wrong -- a bus
     that does not fit, more passengers than seats, a seat with no driver
     inside fourteen days of departure, a driver who said no, must be told of
     a change or is short on hours, a partner not confirmed, and a bus out
     on a trip that is still unconfirmed, whose bar's green has taken the
     place of the red that said so. The paperwork the office works through on
     every trip -- the trip contact, a confirmation, itinerary, PO, deposit,
     payment or balance waited on, a hotel or an HOS form -- follows it, a
     missing itinerary or trip contact ahead of the rest once the trip leaves
     within the office's `missing-alert-v1` days. A partial PO comes first
     too: the trip reads as confirmed and paid for while part of its price
     has nothing behind it. */
  const PROBLEM_SPOTS = new Set(['seats', 'driver', 'uncovered', 'hours']);
  const MISSING = new Set(['itinerary', 'contact']);
  const MISSING_DAYS = 14;
  let missingDays = MISSING_DAYS;
  const setMissingDays = value => {
    const days = Number(value?.days);
    missingDays = value?.days != null && Number.isInteger(days) && days >= 0 ? days : MISSING_DAYS;
  };
  const rankOf = a => (a.row === 'scheduler-card__error' ? 0 : PROBLEM_SPOTS.has(a.spot) ? 1 : a.due ? 2 : 3);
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
  /* A short time as the bar draws it, compact: the figures, with a whole
     hour's :00 left off, then the a or p in a span app.css sets smaller and
     dimmer, so the figures are what reads: "7:30a". */
  const clockEl = short => {
    const f = document.createDocumentFragment();
    // A time `hhmm` could not read comes back as typed, with nothing to split.
    if (/[ap]$/.test(short)) f.append(short.slice(0, -1), el('span', 'scheduler-bar__ampm', short.slice(-1)));
    else f.append(short);
    return f;
  };

  const crewName = c => (c.who ? (c.who.short_name || c.who.name) : 'Unknown driver');
  // The name under a seat's role: who is in it, or that it is still to fill.
  const isRelief = c => c.role === 'relief-start' || c.role === 'relief-end';
  // An empty relief seat on a trip under way is done with, so it says so; any other empty seat asks to be filled, a relief's by a relief.
  const seatName = (c, stage = null) => (c.needed ? (isRelief(c) ? (stage ? 'No relief' : 'Assign relief') : 'Assign driver') : crewName(c));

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

  /* THE CREW LINE, one meaning to a place, on one line as the bar's other
     lines are. Every seat is where it stands, one icon, then its name: until
     the bus leaves the driver's answer in a circle, a ring in the name's ink
     not sent, dots waited on, a check yes or an X no; while it is out
     road-bar.js's duty from Samsara in a square; once it is back the check in
     outline. A relief's name is in the bar's amber, and the swap arrows, in the bar's
     ink, stand between them and the driver they hand over with, in the order they
     drive; a co-driver is joined by "&". A seat to fill is a bare plus
     before its name, which reads Assign driver, or Assign relief on a
     relief's seat, both placeholders, and an empty relief seat on a trip
     under way reads No relief. The alert's dot
     says how urgent an empty seat is; the seat's role is in its name and
     the crew tip. */
  const EMPTY_SEAT = { href: '#i-add', box: '0 0 32 32', badge: 'outline' };
  // A seat's role in a word, one for either end of a relief, as the phone's trip screen labels it.
  const ROLE_WORDS = { driver: 'Driver', 'co-driver': 'Co-driver', 'relief-start': 'Relief', 'relief-end': 'Relief', partner: 'Partner' };
  const roleWord = role => ROLE_WORDS[role] ?? 'Driver';
  const STAGES = { out: { words: 'On the trip' }, back: { words: 'Trip finished' } };
  // Where a trip's leg has got to: `back` once the trip or this bus of it, `assign`, is, `out` once its bus has left, else null.
  const stageOf = (trip, leg, assign = null) => {
    if (trip.cancelled_at || window.SchedulerBilling.placeholder(trip)) return null;
    if (window.SchedulerCloseOut.isBack(trip) || window.SchedulerCloseOut.returnOf(assign)) return 'back';
    return hasLeft(leg) ? 'out' : null;
  };
  /* A seat's glyph before its name, the plus of one still to fill, or null
     where it has none: a filled seat, whose answer is an icon of its own, and
     a relief's once the bus has left. `crewEl` draws it, and the phone's trip
     screen its seats. */
  function crewGlyph(c, stage) {
    return !c.needed || (stage && isRelief(c)) ? null : EMPTY_SEAT;
  }
  const glyphEl = g => {
    const svg = svgUse(g.href, '16', g.box);
    if (g.badge) svg.dataset.badge = g.badge;
    return svg;
  };
  /* A seat's state, an icon after the name in its badge's colour, its full
     words its tooltip and its name. road-bar.js draws Samsara's duty with
     it. */
  function stateMark(glyph, word) {
    const mark = el('span', 'scheduler-crew__state');
    mark.setAttribute('role', 'img');
    mark.setAttribute('aria-label', word);
    mark.title = word;
    mark.appendChild(glyphEl({ ...glyph, box: '0 0 32 32' }));
    return mark;
  }
  // A filled seat's state once its trip is back, which road-bar.js shows too once the bus reaches its yard.
  const DONE = { href: '#i-checkmark--outline', badge: 'outline' };
  const doneMark = () => stateMark(DONE, 'Complete');
  /* A seat's state as bar.js draws it, or null: the driver's answer until
     the bus leaves, the outline check once the trip is back, none while it
     is out, which road-bar.js fills, and none for an empty seat. */
  function answerMark(c, stage) {
    if (c.needed) return null;
    if (stage === 'back') return doneMark();
    const mark = stage ? null : c.status?.mark;
    return mark ? stateMark(mark, c.status.label) : null;
  }
  // The sign of a driver with something in their way, the alert's own, where their answer stands.
  const CLASH = { href: '#i-error--filled', badge: 'red' };
  /* A SEAT, its answer's mark and who is in it, read and never pressed: a
     press on it is a press on the bar, and the bar's menu holds what can be
     done with it. The mark says who and how they answered. Until the bus
     leaves, a driver with something in their way wears the red alert in the
     answer's place and what it is after their name, "Marco · Time off", the
     first where there are several; the mark's tooltip and the crew tip say
     every one, and the answer. */
  function crewEl(c, stage, clash = []) {
    const blocked = !c.needed && !stage && clash.length > 0;
    const staged = !c.needed && stage;
    const item = el('span', ['scheduler-crew', isRelief(c) && 'scheduler-crew--relief',
      c.status?.value === 'declined' && !stage && 'scheduler-crew--declined'].filter(Boolean).join(' '));
    const said = c.needed ? null
      : staged ? [c.label, c.who ? (c.who.name || c.who.short_name) : 'Unknown driver', STAGES[stage].words].join(' · ') : crewText(c);
    const glyph = crewGlyph(c, stage);
    if (glyph) {
      // The mark takes the name's ink; an answer's colour comes from its badge alone.
      const mark = el('span', c.needed ? 'scheduler-crew__mark scheduler-crew__mark--empty scheduler-placeholder' : 'scheduler-crew__mark');
      if (said) {
        mark.setAttribute('role', 'img');
        mark.setAttribute('aria-label', said);
      }
      mark.appendChild(glyphEl(glyph));
      item.appendChild(mark);
    }
    const name = el('span', c.needed ? 'scheduler-crew__name scheduler-placeholder' : 'scheduler-crew__name',
      seatName(c, stage));
    if (blocked) name.appendChild(el('span', 'scheduler-crew__why', clash[0].short));
    item.appendChild(name);
    const stands = blocked ? [...clash.map(k => k.what), c.status.label].join(' · ') : null;
    const state = blocked ? stateMark(CLASH, stands) : answerMark(c, stage);
    if (state) item.appendChild(state);
    // What crew-tip.js says of the seat where the row cuts it.
    item.dataset.name = c.needed ? name.textContent : c.who ? (c.who.name || c.who.short_name) : 'Unknown driver';
    item.dataset.said = c.needed ? `${c.label} · Seat to fill` : `${c.label} · ${staged ? STAGES[stage].words : stands ?? c.status.label}`;
    if (c.driverId != null) item.dataset.driverId = c.driverId;
    // Where a relief at start hands the bus over, the stop road-bar.js marks their part done at.
    if (c.role === 'relief-start' && c.swapStop != null) item.dataset.handoff = String(c.swapStop);
    // The seat it is.
    item.dataset.seat = c.role;
    return item;
  }

  /* A BUS A PARTNER COVERS has no seat of ours: the drivers row names the
     partner, on the partner's own row, after the answer a driver's seat
     wears: yellow dots until the partner
     confirms and the green check once it has, which stays while the bus is
     out, since there is no Samsara duty for a partner's driver, and the
     outline check once the trip is back. */
  const partnerName = partner => partner?.name || 'A partner';
  const partnerText = (assign, partner) => `Partner ${partnerName(partner)} · ${assign.partner_confirmed ? 'Confirmed' : 'Not confirmed'}`;
  // A partner's state after its name.
  function partnerMark(assign, stage) {
    if (stage === 'back') return doneMark();
    const status = DRIVER_STATUSES.find(s => s.value === (assign.partner_confirmed ? 'confirmed' : 'pending-response'));
    return stateMark(status.mark, assign.partner_confirmed ? 'Confirmed' : 'Not confirmed');
  }
  function partnerEl(assign, partner, stage) {
    const item = el('span', 'scheduler-crew');
    item.dataset.partnerId = assign.partner_id;
    item.setAttribute('aria-label', stage ? `Partner ${partnerName(partner)} · ${STAGES[stage].words}` : partnerText(assign, partner));
    item.append(el('span', 'scheduler-crew__name', partnerName(partner)), partnerMark(assign, stage));
    item.dataset.name = partnerName(partner);
    item.dataset.said = `Partner · ${stage ? STAGES[stage].words : assign.partner_confirmed ? 'Confirmed' : 'Not confirmed'}`;
    return item;
  }
  /* A drivers row with words and no seat: a trip with no bus yet, a vehicle
     the customer drives and a cancelled trip's reason, each behind its own
     icon in the name's ink. */
  function noteEl(href, words, label) {
    const item = el('span', 'scheduler-crew');
    const mark = el('span', 'scheduler-crew__mark');
    mark.appendChild(glyphEl({ href, box: '0 0 32 32' }));
    item.append(mark, el('span', 'scheduler-crew__name', words));
    return item;
  }
  /* ASSIGN VEHICLE, where the drivers go on a trip with no vehicle: a seat to
     fill's plus and words, as a button, which data.js drops the free vehicles
     from. */
  function assignVehicleEl() {
    const button = el('button', 'scheduler-bar__assign');
    button.type = 'button';
    button.dataset.assignVehicle = '';
    const mark = el('span', 'scheduler-crew__mark scheduler-crew__mark--empty scheduler-placeholder');
    mark.appendChild(glyphEl(EMPTY_SEAT));
    button.append(mark, el('span', 'scheduler-crew__name scheduler-placeholder', `Assign ${vehicleWord(1)}`));
    return button;
  }
  /* What joins the line's first two seats: the swap arrows where one is a
     relief, who hands over with the other, "&" for a co-driver, who drives
     the whole way beside them. */
  function joinEl(a, b) {
    if (!a || !b) return null;
    if (isRelief(a) || isRelief(b)) {
      const join = el('span', 'scheduler-bar__join scheduler-bar__join--swap');
      join.appendChild(svgUse('#i-arrows--horizontal', '16', '0 0 32 32'));
      join.setAttribute('role', 'img');
      join.setAttribute('aria-label', 'Hands over with');
      return join;
    }
    return el('span', 'scheduler-bar__join', '&');
  }
  const SELF_DRIVE_TEXT = 'Customer drives';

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
    // A bus out on a trip still unconfirmed is a mistake, in the words the follow-up asks for a confirmation in.
    if (facts?.outUnconfirmed) list.push({ row: 'scheduler-card__error', go: 'billing', spot: 'confirmation', words: WAIT_WORDS.confirmation });
    for (const p of facts?.apart ?? []) list.push({ row: 'scheduler-card__error', go: 'fleet', words: p.words, allow: p.driverId });
    for (const words of facts?.emptySeats ?? []) list.push({ row: 'scheduler-card__error', go: 'fleet', spot: 'driver', words });
    // A partner not yet confirmed once the leg is due is the empty seat of a bus it covers.
    for (const words of facts?.partnerUnconfirmed ?? []) list.push({ row: 'scheduler-card__error', go: 'fleet', spot: 'partner', words });
    for (const words of facts?.openSeats ?? []) list.push({ row: 'scheduler-card__asks', go: 'fleet', spot: 'seat-open', words });
    const asks = asksFollowUp(trip);
    const unpaid = nothingPaid(trip);
    for (const w of waitsOf(trip)) {
      const money = unpaid && MONEY.has(w);
      if (w === 'confirmation' && facts?.outUnconfirmed) continue;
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
    const days = window.SchedulerFollowUp.daysToGo(trip);
    if (days != null && days <= missingDays) for (const a of list) if (MISSING.has(a.spot)) a.due = true;
    if (facts?.overSeated) list.push({ row: 'scheduler-card__warn', go: 'fleet', spot: 'seats', words: `More passengers than seats: ${facts.overSeated}` });
    for (const words of facts?.driverAlerts ?? []) list.push({ row: 'scheduler-card__warn', go: 'contacts', spot: 'driver', words });
    // A crew out on the road who cannot drive the bus to its next rest, and when they can leave.
    if (facts?.hours) list.push({ row: 'scheduler-card__warn', go: 'contacts', spot: 'hours', words: `Short on hours: ${facts.hours}` });
    for (const n of facts?.needs ?? []) {
      if (n.done || n.short) continue;
      list.push({ row: 'scheduler-card__warn', go: n.id === 'hos' ? 'forms' : 'billing', spot: n.id, words: TODO_WORDS[n.id] ?? n.label });
    }
    return list.sort((a, b) => rankOf(a) - rankOf(b));
  }

  // A rolling fourteen-day departure window, independent of the week displayed.
  const staffingDue = (leg, today = new Date()) => leg.to >= iso(today) && leg.from <= iso(addDays(today, 14));
  const NOBODY_NEAR = { trips: [], off: [], oos: [] };

  /* WHAT ONE BAR KNOWS OF ITS TRIP AND ITS BUS: `facts`, which the trip's
     card reads, the alerts the bar's mark says, and their tone, an error
     where the bus does not fit or a due seat is empty, a warning for any
     other, or none. */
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
      needs.push({ id: 'hos', href: '#i-time', name: 'Hours of service',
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
    // Those in a driver's way, which their seat says for itself.
    const seatClashes = standingHere.filter(c => c.driverId != null);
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
    /* What the road says of this bus while it is out: an empty relief at
       start whose handover stop the bus has passed asks for nobody now. */
    const road = placeholder || !assign ? null : board.roadOf?.(trip, leg.key ?? leg.leg, assign.id) ?? null;
    // The bus is out and the trip was never confirmed, which the bar's green no longer says.
    const outUnconfirmed = trip.confirmed === false && !!road?.out;
    const stretchDone = c => c.role === 'relief-start' && c.swapStop != null && !!road?.passed.includes(String(c.swapStop));
    // Each seat still empty once the leg is due, named as the seat is: Driver missing, Relief end missing.
    const emptySeats = staffingDue(leg) ? crew.filter(c => c.needed && !stretchDone(c)).map(c => `${c.label} missing`) : [];
    // The same seats on a leg further off than that, a warning.
    const openSeats = !staffingDue(leg) && leg.from > iso(new Date()) ? crew.filter(c => c.needed).map(c => `${c.label} missing`) : [];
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
    const facts = { leg: leg.key, needs, misfits, seatClashes, apart, overSeated, emptySeats, openSeats, partnerUnconfirmed, outUnconfirmed, driverAlerts, hours: road?.hours ?? null, tells };

    // The list the trip's card heads Alerts, which a placeholder's and a cancelled trip's mark leaves out.
    const all = placeholder || trip.cancelled_at ? [] : alertsOf(trip, facts);
    /* A later bus wears only its own alerts, a bus that does not fit, a
       driver to tell or a partner to confirm; the trip's are on its first
       bus, and every bus's card lists them all. */
    const alerts = later ? all.filter(a => a.row === 'scheduler-card__error' || a.spot === 'driver') : all;
    return { facts, alerts, tone: !alerts.length ? null : alerts.some(a => a.row === 'scheduler-card__error') ? 'error' : 'warning' };
  }

  function draw(b, board) {
    const { trip, leg, assign, place, slot } = b;
    const { driversById, busesById, statuses } = board;
    const hue = hueFor(trip);
    const bar = el('article', `scheduler-bar scheduler-bar--${hue}`);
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
    // A trip that is back stays where it is on the board, and a bus of it back before the rest; close-out.js says when.
    const returned = trip.cancelled_at ? null : window.SchedulerCloseOut.returnOf(assign);
    if (returned || window.SchedulerCloseOut.isBack(trip)) bar.classList.add('scheduler-bar--back');
    /* A CANCELLED TRIP, on the Cancelled row, is drawn hollow, its
       destination struck out, read and not worked: a red Cancelled tag
       before its Updates mark, its reason where its drivers would be, and no
       card, menu or drag. */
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

    const { facts, alerts, tone } = factsOf(b, board);
    // A trip that is back raises no alert of its own, only what close-out still asks of its money.
    const report = cancelled ? null : window.SchedulerCloseOut.report(trip);
    const alert = tone ? { tone, words: alerts.map(a => a.words).join(' · '), count: alerts.length } : closeAlert(report);
    const billed = cancelled ? null : billedTag(trip, report);
    const destName = el('span', null, placeName(trip.destination) || 'No destination');
    const legs = window.SchedulerWeek.legsOf(trip).length;
    const chat = chatTag(updatesOf(trip)[0] ?? null, cancelled ? null : alert);

    /* THE TIMES, on the line under the destination: out and back in the short
       form, "2:10p – 12:30a", on every bar, so bars read alike and line up
       down a day. A time not set says so in its place, "No return time", and a
       leg with neither says "No times", so the line is never blank, quiet
       until the leg leaves within the to-do list's week for asking, then the
       alert's yellow until it is over. A departure the evening before the leg's
       first day is marked −1 and a return after its last +1. The tooltip
       names both with their days, which a leg running off the week needs. */
    const dep = hhmm(leg.depart, true), back = hhmm(leg.back, true);
    const blank = words => el('span', 'scheduler-bar__none', words);
    const backDay = addDays(parseDay(leg.to), daysBack(leg));
    const departDay = addDays(parseDay(leg.from), -daysOut(leg));
    const said = (t, day) => (t ? `${weekday(day)} ${t}` : 'not set');
    const times = el('span', 'scheduler-bar__at');
    /* With neither, both parts wait unseen behind the one "No times", so
       road-bar.js finds them where it puts what happened. */
    if (!dep && !back) { times.dataset.empty = ''; times.append(blank('No times')); }
    const today = new Date();
    if (!(dep && back) && !cancelled && !placeholder && !bar.classList.contains('scheduler-bar--back')
      && leg.to >= iso(today) && leg.from <= iso(addDays(today, TIMES_DAYS))) times.dataset.due = '';
    const outAt = el('span', 'scheduler-bar__when');
    outAt.append(dep ? clockEl(dep) : blank('No departure time'));
    if (daysOut(leg) && dep) {
      const mark = el('span', 'scheduler-bar__day-before', `−${daysOut(leg)}`);
      mark.title = 'Leaves the evening before';
      outAt.append(mark);
    }
    const backAt = el('span', 'scheduler-bar__when');
    backAt.append(back ? clockEl(back) : blank('No return time'));
    if (daysBack(leg) && back) {
      const mark = el('span', 'scheduler-bar__next-day', `+${daysBack(leg)}`);
      mark.title = daysBack(leg) > 1 ? `Returns ${daysBack(leg)} days later` : 'Returns the next day';
      backAt.append(mark);
    }
    /* A BUS THAT IS BACK SAYS WHEN IT REALLY WAS, in place of the plan, behind
       the pin its bus's tile wears for where Samsara has it, or a person where
       the office marked it, beside when it really left. The plan stays where
       that is not known, and is in the time's own title. */
    if (returned?.at != null) {
      const real = (when, at, day, word, plan, by = null) => {
        const on = officeDayOf(at), days = Math.round((parseDay(on) - parseDay(day)) / 864e5);
        const wrap = [clockEl(hhmm(window.SchedulerRoad.clockOf(at), true))];
        // The planned times' own marks, a return after the leg's last day or a departure before its first.
        if (when === backAt && days > 0) wrap.push(el('span', 'scheduler-bar__next-day', `+${days}`));
        else if (when === outAt && days < 0) wrap.push(el('span', 'scheduler-bar__day-before', `−${-days}`));
        else if (days) wrap.unshift(`${weekday(on)} `);
        when.replaceChildren(...wrap);
        when.title = `${word} the yard ${weekday(on)} ${hhmm(window.SchedulerRoad.clockOf(at), true)}, ${by ? 'marked by the office' : 'from Samsara'}, planned ${plan}`;
      };
      if (returned.left != null) real(outAt, returned.left, leg.from, 'Left', said(dep, departDay));
      real(backAt, returned.at, leg.to, 'Back at', said(back, backDay), returned.by);
      delete times.dataset.empty;
      times.replaceChildren();
      backAt.classList.add('scheduler-bar__real');
      backAt.prepend(returned.by ? svgUse('#i-user', '12', '0 0 16 16') : svgUse('#i-location', '12', '0 0 32 32'));
    }
    times.append(outAt, el('span', 'scheduler-bar__dash', '\u00a0\u2013\u00a0'), backAt);
    times.title = dep || back ? `Out ${said(dep, departDay)}, back ${said(back, backDay)}` : 'Times not set';
    // The yard out and back, which the route tip reads its times from.
    if (dep && back) [times.dataset.out, times.dataset.back] = legSpan(leg).map(String);
    /* THE DESTINATION ROW: the name, its tags right after it, and at the
       row's end the bar's one mark, after a cancelled trip's tag, and a
       trip that is back's billing tag last. */
    const destEnd = el('span', 'scheduler-bar__end');
    destEnd.append(...[cancelled ? cancelledTag() : null, chat, billed].filter(Boolean));
    addRow(bar, 'scheduler-bar__dest', destName, tagsEl({ kind, number: leg.number ?? 1, legs, split }), destEnd);

    // The words in a run, which spans the trip's length; see app.css's row widths.
    const runOf = (...parts) => {
      const run = el('span', 'scheduler-bar__run');
      run.append(...parts.filter(Boolean));
      return run;
    };
    /* THE CUSTOMER AND WHO BOOKED, "McAllen High School · Deborah Arney",
       the contact left out where it repeats the customer. The customer's short
       name stands for its name where it has one, the name in its tip. The route's name
       leads the line on a leg of more than one route, since it is what
       tells its groups' bars apart and the line is cut at its end. The docked sheet has the contact's phone. */
    const group = (leg.routeCount ?? 1) > 1 ? el('span', 'scheduler-bar__group', leg.routeName || `Route ${leg.routeNumber}`) : null;
    const contact = tripContact(trip, 0);
    const shortName = board.shortNameOf?.(trip) || null;
    const clientName = el('span', null, shortName || trip.customer || '');
    if (shortName) clientName.title = trip.customer || '';
    const booker = contact?.name && contact.name !== trip.customer && contact.name !== shortName ? el('span', 'scheduler-bar__booker', contact.name) : null;
    if (booker) booker.title = [contact.name, showPhone(contact.phone)].filter(Boolean).join(' · ');
    addRow(bar, 'scheduler-bar__client', runOf(group, clientName, booker));
    // THE TIMES ROW, over the drivers: when the trip runs, the whole line.
    addRow(bar, 'scheduler-bar__times', times);

    const road = bar.dataset.busId ? window.SchedulerRoad.span(leg) : null;
    if (road) [bar.dataset.roadFrom, bar.dataset.roadTo] = road;
    // The two times the time row draws, for the live card's tooltip and its way back to the yard.
    if (dep) bar.dataset.depart = dep;
    if (back) bar.dataset.back = back;
    // A leg whose route is done, whose live times row says when the bus gets to its next stop.
    if (trip.route_done_at) bar.dataset.routeDone = '';

    // The crew in role order, the partner covering the bus, or what the bar needs before it can have one.
    const stage = stageOf(trip, leg, assign);
    // A trip still to run with no vehicle asks for one ahead of its drivers, a placeholder for neither.
    const wantsVehicle = !cancelled && !placeholder && stage !== 'back' && !isCovered(assign) && assign?.bus_id == null;
    const crew = assign ? crewOf(trip, assign, driversById, statuses, { riders: true }).filter(c => !((placeholder || wantsVehicle) && c.needed)) : [];
    const partner = isCovered(assign) ? board.partnersById?.get(assign.partner_id) ?? null : null;
    const crewBox = el('span', 'scheduler-bar__crew');
    if (cancelled) crewBox.appendChild(noteEl('#i-error--outline', trip.cancellation_reason || 'No reason was written.', 'Reason'));
    else if (wantsVehicle) crewBox.appendChild(assignVehicleEl());
    /* A RELIEF STANDS ON THE DAY THEY DRIVE, a relief at start on the
       leg's first day and a relief at end on its last, counted from the
       bar's first day; the driver and co-driver stand in the head. standCrew
       puts the seats on the line for the day the head stands on. A one-day
       bar has one day, so there every seat is the head's. */
    const spread = place.span > 1;
    const dayOf = c => {
      if (!spread || !isRelief(c)) return null;
      return (c.role === 'relief-end' ? dayNumber(leg.to) - dayNumber(leg.from) : 0) - (place.cut ?? 0);
    };
    const seats = crew.map(c => ({ c, el: crewEl(c, stage, c.needed ? [] : facts.seatClashes.filter(k => String(k.driverId) === String(c.driverId))), day: dayOf(c) }));
    if (isCovered(assign)) crewBox.appendChild(partnerEl(assign, partner, stage));
    if (isSelfDrive(assign)) crewBox.appendChild(noteEl('#i-car', SELF_DRIVE_TEXT, 'Crew'));
    addRow(bar, 'scheduler-bar__drivers', crewBox);
    crewLines.set(bar, { head: crewBox, seats, day: null });
    standCrew(bar, 0);

    bar.setAttribute('aria-label', [
      trip.destination || 'No destination', trip.customer, kind,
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

  /* The part a card opener opens: the trip's tip, Updates, from its one
     mark or the phone's pill. */
  // Whether a leg's bus has left the yard: its departure, in the office's time, has passed.
  const hasLeft = (leg, now = Date.now()) => window.SchedulerWeek.departAt(leg) <= now;
  const cardSectionOf = () => 'updates';
  const opensSection = (showing, current, requested) => !showing || current !== requested;

  /* THE DRIVERS ROW, the bar's footer, as `draw` hands it over: each bar's
     head crew, its seats and the day the head
     stood on when they were last stood. */
  const crewLines = new WeakMap();
  // A day, an ISO date, as a whole number of days, so two are counted apart.
  const dayNumber = s => { const [y, m, d] = String(s).split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
  // A relief at start drives first, so the seats stand in the order they drive, filled or empty.
  const leads = c => c.role === 'relief-start';
  /* `standCrew(bar, headDay)` stands a bar's seats for the day its head
     stands on, counted from the bar's first, 0 as `draw` leaves it and
     today while road-bar.js has the bus out. The driver and co-driver, and a
     relief whose day it is, stand in the head in the order they drive. Two
     show there; past them the rest are a count, "+1", so two names read
     whole where three would each be cut, and crew-tip.js lists every seat
     under the pointer. Every other relief
     stands on their own day, after the swap arrows, one at start from the
     day's start and one at end ending on the bar's end, as they get off
     early and on late, and the line over them stays empty. A relief whose day is not drawn, on a bar cut at the
     board's end, stands nowhere on it. Nothing moves with what part of the
     bar is in view. */
  function standCrew(bar, headDay = 0) {
    const line = crewLines.get(bar);
    if (!line || line.day === headDay) return;
    line.day = headDay;
    const { head, seats } = line;
    const row = head.parentElement;
    for (const n of line.stood ?? []) n.remove();
    for (const s of seats) s.el.remove();
    // The joins, the count and the day crews this stands, taken away when it stands them again.
    const stood = line.stood = [];
    const dayOf = s => s.day ?? headDay;
    const own = seats.filter(s => dayOf(s) === headDay);
    const shown = [...own.filter(s => leads(s.c)), ...own.filter(s => !leads(s.c))];
    shown.forEach((s, i) => {
      const join = i === 1 ? joinEl(shown[0].c, s.c) : null;
      if (join) { join.hidden = shown[0].el.hidden || s.el.hidden; head.appendChild(join); stood.push(join); }
      head.appendChild(s.el);
    });
    const more = shown.length - 2;
    if (more > 0) {
      const count = el('span', 'scheduler-bar__more', `+${more}`);
      head.appendChild(count);
      stood.push(count);
    }
    const span = Number(bar.dataset.span) || 1;
    const days = [...new Set(seats.map(dayOf))].filter(d => d !== headDay && d >= 0 && d < span).sort((a, b) => a - b);
    for (const day of days) {
      const box = el('span', 'scheduler-bar__crew scheduler-bar__crew--day');
      // A relief at end gets on late, so they end on the bar's end; one at start starts on their day's start.
      if (seats.some(x => dayOf(x) === day && x.c.role === 'relief-end')) box.classList.add('scheduler-bar__crew--end');
      box.dataset.day = day;
      box.style.setProperty('--scheduler-crew-day', day);
      for (const s of seats.filter(x => dayOf(x) === day)) {
        const join = joinEl(s.c, s.c);
        join.hidden = s.el.hidden;
        box.append(join, s.el);
      }
      // In the order they drive along the line, so the crew tip lists them so.
      row.insertBefore(box, day < headDay ? head : null);
      stood.push(box);
    }
  }

  window.SchedulerBar = {
    draw, standCrew, placeName, setMissingDays, crewGlyph, isRelief, answerMark, doneMark, stateMark, roleWord, partnerMark, closeAlert, billedTag, cancelledTag, tagsEl, chatTag, CHAT_ALERT, stageOf, hasLeft, glyphEl, glyphTo, staffingDue, partnerEl, partnerText, alertsOf, cardSectionOf, opensSection, crewEl, crewText, crewName, seatName, hhmm, clockEl, setAt, dayWords, updateStamp, tripDone, officeDayOf,
  };
})();
