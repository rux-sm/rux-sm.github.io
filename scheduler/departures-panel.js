/* ==========================================================================
   departures-panel.js — DEPARTURES, WHAT THE TRIPS STILL NEED
   --------------------------------------------------------------------------
   The board's Departures list, in the pane to-do-list.js shows and hides: the
   legs leaving on the days to prep for, and what each still needs.

   A day to prep for holds every leg leaving on it. That is tomorrow, and on a
   Friday the weekend and Monday with it, since nobody is in to prep until
   Monday. Each leg is a row of the list that opens: an item of Design's
   accordion. Closed, as every leg is when the list opens until one is
   pressed, it is three
   lines: its spot time and the trip's number, with how many lines it has
   left or Ready in a tag at the line's end; its place; then its customer
   and the booking contact.
   Open, one at a time, it holds the leg's page as departures.js
   gives it: the trip's lines, then a block for each bus with its crew. A trip
   whose own lines are all done folds them into one line, Trip ready, which a
   press unfolds.

   A toolbar heads the list and stays at its top, glass once the tiles pass
   under it: the day listed, the days to prep for or one day of the week
   ahead, and Not ready, the legs with something left, or All. The legs
   stand under their days' headings; with nothing leaving, or nothing left
   to prep, a line says so where the legs would be. What a trip leaving
   past the week ahead still needs is on its card and the Trips page.

   Every line of a leg is one line: a mark, a short name, then the word or
   two departures.js gives it, with the day it was done, or when it was done
   and whose face did it, or the word for doing it, which is a link to the place it is
   done, all of them on the board: that driver's form, or the itinerary the
   customer sent, in the document panel beside the week, the trip's Contact
   list, or its Billing tab. A form's or an itinerary's Print opens it in the
   panel and asks to print it as soon as it shows, with Print only and
   Print and mark printed, as every print with a mark does. A step is marked where it is done. One done some
   other way, as the driver details read out to a customer with no email are
   or a hotel booked by phone is, is marked by hand here: a step's mark is a
   button, which asks in the line and writes on a yes, and the mark of a step
   done asks the other way, so one marked by mistake is put back. A screen
   with no pointer to hover has the words Mark done beside the mark. A need
   the trip can go without, the itinerary, the trip contact or the PO,
   deposit or payment before it leaves, has its warning for a button, which
   asks Not needed? the same way, with the words Not needed where no pointer
   hovers; the board writes it on the trip, so the bar, the to do list and
   the follow-ups stop asking too, and its tick puts it back.

   The list opens on the days' trips as the button's count last read them
   and reads them again behind, and reads them again when the day changes
   and when a step, a seat or a trip changes, on the `scheduler-departures`
   channel. A read draws again only the legs it changed. A step marked here
   takes its tick at once and reads its trip alone, and the change it sends
   back on the channel is not read again. The count on the Departures button
   is the legs not ready on the days to prep for, said in
   `scheduler:departures-summary`.

   Needs billing.js, follow-up.js, checklist.js, requirements.js,
   leg-facts.js and departures.js loaded first, and /account.js.
   ========================================================================== */
(() => {
  'use strict';

  const account = window.Rux?.account;
  const client = account?.client;
  const Departures = window.SchedulerDepartures;
  const Facts = window.SchedulerLegFacts;
  // The office's word for a vehicle, `n` of them, read when it is said.
  const vehicleWord = (n = 1, { capital = false } = {}) => window.SchedulerVehicles?.word(n, { capital })
    ?? `${capital ? 'V' : 'v'}ehicle${Number(n) === 1 ? '' : 's'}`;
  const panel = document.getElementById('scheduler-prep-panel');
  if (!client || !Departures || !Facts || !panel) return;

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
  const dayFrom = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return iso(d); };
  const longWeekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' });
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
  // "7:08a", the board's short clock, from a time of day or a moment.
  const clock = (h, m) => `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'a' : 'p'}`;
  // When a step was done: "Wed 8:15a", or "Today 8:15a".
  const whenWords = at => {
    const d = new Date(at);
    if (Number.isNaN(d.getTime())) return '';
    return `${iso(d) === iso(new Date()) ? 'Today' : weekday.format(d)} ${clock(d.getHours(), d.getMinutes())}`;
  };
  // The day alone, after a line's word: "today", "Wed" within the week, else "9/28".
  const shortDay = at => {
    const d = new Date(at);
    if (Number.isNaN(d.getTime())) return '';
    const ago = Math.round((parseISO(iso(new Date())) - parseISO(iso(d))) / 86_400_000);
    return ago === 0 ? 'today' : ago > 0 && ago < 7 ? weekday.format(d) : `${d.getMonth() + 1}/${d.getDate()}`;
  };
  // The day a leg's spot time falls on, in a word: Today, Tomorrow, or else the weekday.
  const dayWord = day => (day === dayFrom(0) ? 'Today' : day === dayFrom(1) ? 'Tomorrow' : longWeekday.format(parseISO(day)));
  const unwrap = r => { if (r.error) throw new Error(r.error.message); return r.data ?? []; };
  // The dot between the parts of a line, tied to the word before it, so a wrapped line never starts with one.
  const DOT = '\u00A0· ';
  const placeName = dest => String(dest || '').replace(/,?\s+TX\s*$/i, '') || 'Trip';

  // -- what is known --------------------------------------------------------
  // The days to prep for today, as departures.js gives them.
  const prepDays = () => Departures.prepDays(dayFrom(0));
  const prepping = () => days.join() === prepDays().join();
  let days = prepDays();    // the days listed: the days to prep for, or the one day picked on the toolbar
  let readyToo = false;     // whether the toolbar's switch shows the ready legs too, All, or only those not ready
  let pages = [];           // the days' legs, as departures.js's pages
  let buses = new Map();    // id -> bus, with its number
  let staff = new Map();    // profile id -> profile, for a step's face
  let openKey = null;       // the open leg's key, `tripId:leg`, or none
  const unfolded = new Set(); // the legs whose finished trip lines are shown
  const steps = new Map();    // the steps drawn that can be marked by hand, by their line's id
  let asking = null;          // the step whose line asks whether to mark it done, by that id
  let failure = '';         // why the days' legs did not load
  let refusal = '';         // why the last step marked here was not, until the next mark or read
  let shown = false;
  let reading = false;        // whether the days' legs are being read, for the word an empty day says
  let ahead = { legs: 0, ready: 0, known: false };   // the count for the days to prep for

  // -- reading --------------------------------------------------------------
  // The buses, the drivers and the office's lists, and the staff, read once a page.
  let basics = null;
  const readBasics = () => (basics ??= (async () => {
    const [read, profiles] = await Promise.all([
      Facts.readBasics(client, { forms: true }),
      client.from('profiles').select('id,display_name,photo_path,avatar_color').then(unwrap),
    ]);
    buses = read.busesById;
    staff = new Map(profiles.map(p => [p.id, p]));
    return read;
  })().catch(e => { basics = null; throw e; }));

  // One day's legs as pages, soonest first.
  const readDay = async which => (await Departures.readDay(client, which, await readBasics()))
    .sort((a, b) => soonest(a).localeCompare(soonest(b)));

  // Several days' legs, one day after another.
  const readDays = async which => (await Promise.all(which.map(readDay))).flat();
  const countOf = rows => ({ legs: rows.length, ready: rows.filter(p => p.left === 0).length });

  /* When a leg's bus is spotted, or else its first time, which orders the
     day's legs: the time as "HH:MM", and the day it falls on, which is the
     leg's own where the row keeps none. A leg of several routes leaves when
     its earliest does. */
  function leavesAt(page) {
    const W = window.SchedulerWeek;
    const firstOf = stops => {
      for (const s of stops) {
        for (const key of ['spot', 'arrive', 'depart_prev']) {
          if (s[key]) return { time: String(s[key]).slice(0, 5), day: s[`${key}_date`] || page.day };
        }
      }
      return null;
    };
    const times = (W.legByKey(page.trip, page.leg)?.routes ?? [{ routeId: null }])
      .map(r => firstOf(W.stopsOfLeg(page.trip, page.leg, r.routeId).stops)).filter(Boolean);
    return times.sort((a, b) => `${a.day} ${a.time}`.localeCompare(`${b.day} ${b.time}`))[0] ?? null;
  }
  // A leg's place in its day: the day and time above, and last with neither.
  const soonest = page => { const at = leavesAt(page); return at ? `${at.day} ${at.time}` : '9'; };

  let loading = null;
  let again = false;
  async function load() {
    if (loading) { again = true; return loading; }
    loading = (async () => {
      reading = true;
      try {
        pages = await readDays(days);
        failure = '';
        refusal = '';
      } catch (e) {
        failure = `Departures did not load. ${e?.message || e}`;
      }
      reading = false;
      if (prepping()) said(countOf(pages));
      redraw();
    })();
    await loading;
    loading = null;
    if (again) { again = false; return load(); }
  }
  /* One trip read again, for a step marked here or on the board: its legs
     leaving on the days listed take the place of the ones held. A read of
     every leg under way is let finish first, since it may have started
     before the write. */
  async function loadTrip(tripId) {
    if (loading) await loading;
    let read;
    try {
      read = await Departures.readTrip(client, tripId, await readBasics());
    } catch {
      if (shown) await load(); else await count();
      return;
    }
    const fresh = (read?.pages ?? []).filter(p => days.includes(p.day));
    pages = [...pages.filter(p => String(p.trip.id) !== String(tripId)), ...fresh]
      .sort((a, b) => String(a.day).localeCompare(String(b.day)) || soonest(a).localeCompare(soonest(b)));
    if (prepping()) said(countOf(pages));
    if (shown) redraw();
  }
  /* The count for the days to prep for, for the button while the list is
     shut or on another day. While it is shut, what the count read is kept as
     the list too, so opening it draws at once. */
  async function count() {
    try {
      const read = await readDays(prepDays());
      said(countOf(read));
      if (!shown) { days = prepDays(); pages = read; }
    } catch { /* the button keeps what it last said */ }
  }
  function said(now) {
    ahead = { ...now, known: true };
    document.dispatchEvent(new CustomEvent('scheduler:departures-summary'));
  }
  /* A write made here or on the board is read again by `loadTrip`, so the
     change it sends back on the channel is let pass, once: a seat's by the
     seat's id, any other row by its trip. */
  const own = [];
  const ownChange = mark => { const o = { ...mark, until: Date.now() + 10_000 }; own.push(o); return o; };
  function isOwn(change) {
    const now = Date.now();
    for (let i = own.length - 1; i >= 0; i--) if (own[i].until < now) own.splice(i, 1);
    const row = change?.new ?? {};
    const i = own.findIndex(o => o.table === change?.table
      && (o.table === 'trip_drivers' ? String(row.id) === String(o.id) : String(row.trip_id) === String(o.trip)));
    if (i < 0) return false;
    own.splice(i, 1);
    return true;
  }
  /* The trip a change is to: its id; null for a row of a trip on none of
     the days held, which reads nothing; undefined when the change cannot
     say, as a delete of a row whose id this list never read cannot. A trip
     row and a leg are always read, since a trip that moves onto one of the
     days comes in that way. */
  const CHILD_ROWS = ['trip_documents', 'trip_contacts', 'trip_legs', 'trip_assignments'];
  function tripOf({ table, new: row = {}, old = {} }) {
    if (table === 'trips') return row.id ?? old.id;
    const trips = [...new Map(pages.map(p => [String(p.trip.id), p.trip])).values()];
    const id = row.trip_id ?? old.trip_id;
    if (id != null) return (table === 'trip_legs' || trips.some(t => String(t.id) === String(id))) ? id : null;
    const own = row.id ?? old.id;
    if (table === 'trip_drivers') {
      const seat = trips.find(t => (t.trip_assignments || []).some(a => (row.assignment_id != null
        ? a.id === row.assignment_id : (a.trip_drivers || []).some(d => d.id === own))));
      return seat ? seat.id : null;
    }
    if (own == null || !CHILD_ROWS.includes(table)) return undefined;
    return trips.find(t => (t[table] || []).some(r => r.id === own))?.id ?? null;
  }
  const owedTrips = new Set();
  let owedAll = false;
  let soon = null;
  const refresh = change => {
    if (change && isOwn(change)) return;
    const id = change && !change.full ? tripOf(change) : undefined;
    if (id === null) return;
    if (id === undefined) owedAll = true;
    else owedTrips.add(id);
    clearTimeout(soon);
    soon = setTimeout(() => {
      const ids = [...owedTrips];
      owedTrips.clear();
      if (owedAll) {
        owedAll = false;
        if (shown) load();
        if (!shown || !prepping()) count();
        return;
      }
      for (const tripId of ids) loadTrip(tripId);
      // A trip read again changes the days listed; the count is of the days to prep for.
      if (shown && !prepping()) count();
    }, 1500);
  };

  // -- the frame ------------------------------------------------------------
  const body = el('div', 'rux--stack-vertical rux--stack-scale-5 scheduler-departures');
  body.hidden = true;
  const error = el('p', 'scheduler-to-do__error');
  error.setAttribute('role', 'alert');
  const list = el('div', 'scheduler-departures__list');

  /* THE TOOLBAR, the list's first row, which stays at its top as the tiles
     pass under it and turns to the band's glass once they do, Design's
     `frame-sticky`, as the trip editor's tab bar does: the day listed, in a
     menu, and Not ready or All, in Design's small toggle. */
  const tools = el('div', 'scheduler-pane-tools frame-sticky frame-translucent');
  /* The day is a worded ghost button and its menu, as the toolbar's month
     and the roster's Sort are: Design's small menu of radio items, a tick
     by the day listed, which the board places flush under the button, so
     Design's menu script makes the two one surface. */
  const dayButton = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm scheduler-pane-tools__fixed');
  dayButton.type = 'button';
  dayButton.setAttribute('aria-haspopup', 'true');
  dayButton.setAttribute('aria-expanded', 'false');
  const dayShown = el('span');
  const dayIcon = svgUse('#i-chevron--down');
  dayIcon.classList.add('rux--btn__icon');
  dayButton.append(el('span', 'rux--visually-hidden', 'Day: '), dayShown, dayIcon);
  const dayMenu = document.getElementById('scheduler-departures-day-menu');
  // The switch is Carbon's small toggle, its label hidden and its words the legs it shows.
  const which = el('div', 'rux--toggle scheduler-pane-tools__fixed');
  const whichButton = el('button', 'rux--toggle__button');
  whichButton.type = 'button';
  whichButton.id = 'scheduler-departures-ready';
  for (const [k, v] of [['role', 'switch'], ['aria-checked', 'false'], ['aria-labelledby', 'scheduler-departures-ready-label']]) whichButton.setAttribute(k, v);
  const whichLabel = el('label', 'rux--toggle__label');
  whichLabel.htmlFor = whichButton.id;
  whichLabel.id = 'scheduler-departures-ready-label';
  const whichLook = el('div', 'rux--toggle__appearance rux--toggle__appearance--sm');
  const whichSwitch = el('div', 'rux--toggle__switch');
  const whichWords = el('span', 'rux--toggle__text', 'Not ready');
  whichWords.setAttribute('aria-hidden', 'true');
  whichWords.dataset.ruxOn = 'All';
  whichWords.dataset.ruxOff = 'Not ready';
  whichLook.append(whichSwitch, whichWords);
  whichLabel.append(el('span', 'rux--toggle__label-text rux--visually-hidden', 'Show ready legs too'), whichLook);
  which.append(whichButton, whichLabel);
  tools.append(dayButton, which);
  body.append(tools, error, list);
  panel.appendChild(body);

  /* The toolbar drawn to the days listed and the switch: its days are the
     days to prep for, then each of the week ahead from today; the days to
     prep for are one choice, named as one day is where they are one,
     Tomorrow, or else by their first and last, Sat–Mon. */
  const PREP = 'prep';
  function drawTools() {
    const prep = prepDays();
    const short = d => weekday.format(parseISO(d)).slice(0, 3);
    const picks = [...(prep.length > 1 ? [[PREP, `${short(prep[0])}\u2013${short(prep.at(-1))}`]] : []),
      ...Array.from({ length: 7 }, (_, i) => dayFrom(i)).map(d => [prep.length === 1 && d === prep[0] ? PREP : d, dayWord(d)])];
    const on = prepping() ? PREP : days[0];
    dayMenu?.replaceChildren(...picks.map(([value, words]) => {
      const li = el('li', 'rux--menu-item');
      li.setAttribute('role', 'menuitemradio');
      li.setAttribute('aria-checked', String(value === on));
      li.tabIndex = -1;
      li.dataset.day = value;
      const slot = el('div', 'rux--menu-item__selection-icon');
      if (value === on) slot.appendChild(svgUse('#i-checkmark'));
      li.append(slot, el('div', 'rux--menu-item__label', words));
      return li;
    }));
    dayShown.textContent = picks.find(([value]) => value === on)?.[1] ?? dayWord(on);
    whichButton.setAttribute('aria-checked', String(readyToo));
    whichSwitch.classList.toggle('rux--toggle__switch--checked', readyToo);
    whichWords.textContent = readyToo ? 'All' : 'Not ready';
  }
  // A second press shuts the menu, as the month's does.
  dayButton.addEventListener('click', () => {
    if (!dayMenu) return;
    if (window.Rux?.menu?.isOpen?.(dayMenu)) { window.Rux.menu.close(dayMenu); return; }
    drawTools();
    const r = dayButton.getBoundingClientRect();
    window.SchedulerMenus?.popAt(dayMenu, { clientX: r.left, clientY: r.bottom }, dayButton, { matchWidth: true });
    dayButton.setAttribute('aria-expanded', 'true');
  });
  dayMenu?.addEventListener('rux:menu-closed', () => {
    dayMenu.hidden = true;
    dayButton.setAttribute('aria-expanded', 'false');
  });
  dayMenu?.addEventListener('click', e => {
    const pick = e.target.closest('[data-day]')?.dataset.day;
    if (!pick) return;
    window.Rux?.menu?.close?.(dayMenu);
    days = pick === PREP ? prepDays() : [pick];
    openKey = null;
    asking = null;
    pages = [];
    drawTools();
    draw();
    body.scrollTop = 0;
    load();
  });
  which.addEventListener('rux:toggle', e => {
    readyToo = !!e.detail?.on;
    draw();
  });

  // -- drawing --------------------------------------------------------------
  // A step still to do is an empty circle, the done one's tick not yet in it; the warning alone says a problem.
  const MARKS = { done: '#i-checkmark--filled', todo: '#i-radio-button', warn: '#i-warning--alt--filled' };
  const SAID = { done: 'Done', todo: 'To do', warn: 'Needs attention' };
  const keyOf = page => `${page.trip.id}:${page.leg}`;
  // The link names the page's leg, so the board opens that leg's bar and no other.
  const tripHref = (page, extra = '') => `./?trip=${encodeURIComponent(page.trip.id)}&date=${encodeURIComponent(page.day || '')}&leg=${encodeURIComponent(page.leg)}${extra}`;
  const FORMS = { itinerary: { form: 'driver-itinerary', layout: 'simple' }, envelope: { form: 'envelope' }, hos: { form: 'hours-of-service' } };
  // Whether the bus's route is handed a file the customer sent, its own or its leg's.
  const hasItinerary = (page, bus) => !!window.SchedulerTripShape.itineraryFor(page.trip, bus.assign.route_id || page.leg);
  /* Where a line still to do is done, and the word for doing it: the board's
     address, asking for the trip and what to open on it. A form is asked for
     with its bus and its seat, and a step's asks to print as soon as the
     board's document panel shows it, `print=1`; a need's, the envelope a
     fuel card is typed on, only opens. The itinerary is the file the customer sent where the bus's route
     is handed one, since that is the sheet the driver is handed, and the one
     this app draws where it is handed none. No link has a handler here: to-do-list.js
     offers a pressed one to the board, which opens it in place. */
  function actionOf(line, page, bus, member) {
    const [where, form] = String(line.action || '').split(':');
    if (where === 'forms' && bus && member?.seat) {
      const what = form === 'itinerary' && hasItinerary(page, bus) ? { file: 'itinerary' } : FORMS[form];
      const asks = new URLSearchParams({ ...what, assignment: bus.assign.id, driver: member.seat.id, ...(line.mark ? { print: '1' } : {}) });
      return { words: 'Print', href: tripHref(page, `&${asks}`) };
    }
    // A driver's forms are files, opened from the trip's Forms list.
    if (where === 'trip-forms') return { words: 'Print', href: tripHref(page, '&tab=forms') };
    /* The word on the Contact list's button the line presses, which the
       link names, Driver info or a driver's Remind or Tell by their seat, so
       the board presses it and the list stays shut. A change to tell is
       Dismissed the same way, by `dismiss`, its second link. */
    if (where === 'contacts') {
      const words = line.key === 'reminder' ? 'Remind' : line.key === 'told' ? 'Tell' : 'Send';
      const press = words === 'Send' ? 'driver-info' : member?.seat?.id;
      const href = name => tripHref(page, `&open=contacts${name ? `&press=${encodeURIComponent(name)}` : ''}`);
      return { words, href: href(press), dismiss: words === 'Tell' && press ? href(`dismiss:${press}`) : null };
    }
    if (where === 'billing') return { words: 'Open', href: tripHref(page, '&tab=billing') };
    return null;
  }

  function lineRow(line, page, bus, member) {
    const row = el('li', `scheduler-departures__line scheduler-departures__line--${line.state}`);
    const mark = svgUse(MARKS[line.state], 16);
    mark.classList.add('scheduler-departures__mark');
    const label = el('span', 'scheduler-departures__what', line.label);
    label.prepend(el('span', 'rux--visually-hidden', `${SAID[line.state]}: `));
    const of = `${line.label}${member?.name ? `, ${member.name}` : ''}`;
    /* A step its seat, its trip or its leg can keep has a button for its
       mark, showing under the pointer the mark a press would give it: the
       tick on a step still to do, the empty circle on one done. Pressed, the
       line asks under its words. */
    const done = line.state === 'done';
    const waived = !!line.waived;
    const id = line.waive || (line.state !== 'warn' && line.mark && (!member || member.seat?.id)) ? `${keyOf(page)}|${member?.key ?? ''}|${line.key}` : null;
    const turn = line.waive ? (waived ? 'Mark as needed' : 'Mark as not needed') : done ? 'Mark as not done' : 'Mark as done';
    if (id) {
      steps.set(id, { line, page, member });
      const tick = el('button', 'scheduler-departures__tick');
      tick.type = 'button';
      tick.dataset.step = id;
      tick.dataset.hold = `tick:${id}`;
      tick.title = turn;
      tick.setAttribute('aria-label', `${turn}: ${of}`);
      const hint = svgUse(waived ? MARKS.warn : line.waive || line.state === 'todo' || line.state === 'warn' ? '#i-checkmark--outline' : MARKS.todo, 16);
      hint.classList.add('scheduler-departures__hint');
      tick.append(mark, hint);
      row.append(tick, label);
    } else row.append(mark, label);
    const act = line.state === 'todo' ? actionOf(line, page, bus, member) : null;
    if (act) {
      const a = el('a', 'rux--link', act.words);
      a.href = act.href;
      a.setAttribute('aria-label', `${act.words}: ${of}`);
      row.appendChild(a);
      if (act.dismiss) {
        const d = el('a', 'rux--link', 'Dismiss');
        d.href = act.dismiss;
        d.setAttribute('aria-label', `Dismiss: ${of}`);
        row.appendChild(d);
      }
      // The mark's press in words, shown where no pointer can hover over the mark.
      if (id) {
        const say = el('button', 'rux--link scheduler-departures__say', 'Mark done');
        say.type = 'button';
        say.dataset.step = id;
        say.setAttribute('aria-hidden', 'true');
        say.tabIndex = -1;
        row.appendChild(say);
      }
    } else {
      /* The line's word at its end, with the day where it was done, as
         Received Thu; a step with no word says when. Whatever the end cuts
         short, its title gives whole. */
      const when = line.state === 'done' && line.at ? whenWords(line.at) : null;
      const right = line.value ? [line.value, line.at ? shortDay(line.at) : null].filter(Boolean).join(' ') : when;
      if (right) {
        const end = el('span', 'scheduler-departures__when', right);
        end.title = [line.value, when].filter(Boolean).join(DOT);
        row.appendChild(end);
      }
      // The warning's press in words, where no pointer can hover over it.
      if (id && line.state === 'warn') {
        const say = el('button', 'rux--link scheduler-departures__say', 'Not needed');
        say.type = 'button';
        say.dataset.step = id;
        say.setAttribute('aria-hidden', 'true');
        say.tabIndex = -1;
        row.appendChild(say);
      }
      const who = line.state === 'done' ? staff.get(line.by) : null;
      if (who) {
        /* A face drawn shows initials until its photo loads, so one already
           showing this person's photo is copied, photo and all. */
        const shown = [...list.querySelectorAll('.scheduler-departures__face')]
          .find(n => n.dataset.who === String(who.id) && n.querySelector('img'));
        const f = shown ? shown.cloneNode(true) : el('span', 'rux--user-avatar rux--user-avatar--sm scheduler-departures__face');
        if (!shown) account.drawAvatar?.(f, { id: who.id, name: who.display_name, photoPath: who.photo_path, colour: who.avatar_color }, 'sm');
        f.dataset.who = String(who.id);
        f.title = who.display_name || '';
        f.setAttribute('role', 'img');
        f.setAttribute('aria-label', `by ${who.display_name || 'someone'}`);
        row.appendChild(f);
      }
    }
    if (id && id === asking) {
      row.classList.add('scheduler-departures__line--asking');
      const ask = el('span', 'scheduler-departures__ask');
      const no = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm', 'No');
      no.type = 'button';
      no.dataset.answer = 'no';
      const yes = el('button', 'rux--btn rux--btn--primary rux--btn--sm rux--layout--size-sm', 'Yes');
      yes.type = 'button';
      yes.dataset.answer = 'yes';
      yes.dataset.hold = `yes:${id}`;
      ask.append(el('span', null, line.waive ? (waived ? 'Needed after all?' : 'Not needed?') : `${turn}?`), no, yes);
      row.appendChild(ask);
    }
    return row;
  }
  const lines = (list, page, bus, member) => {
    const ul = el('ul', 'scheduler-departures__lines');
    ul.setAttribute('role', 'list');
    for (const l of list) ul.appendChild(lineRow(l, page, bus, member));
    return ul;
  };
  const tag = (words, kind) => {
    const t = el('span', `rux--tag ${kind} rux--tag--sm rux--layout--size-sm scheduler-departures__tag`);
    t.appendChild(el('span', 'rux--tag__label', words));
    return t;
  };
  const leftTag = n => (n ? tag(`${n} left`, 'rux--tag--gray') : tag('Ready', 'rux--tag--green'));

  /* The trip's own lines, under a row that opens the trip on the board.
     While one is not done they are all in view; once every one is done they
     fold into one line, Trip ready, which a press unfolds. */
  function tripBlock(page) {
    const block = el('section', 'scheduler-departures__block');
    const top = el('div', 'scheduler-departures__top');
    const all = lines(page.lines, page);
    if (page.tripLeft) top.appendChild(el('strong', null, 'Trip'));
    else {
      const open = unfolded.has(keyOf(page));
      const fold = el('button', 'scheduler-departures__fold');
      fold.type = 'button';
      fold.dataset.hold = `fold:${keyOf(page)}`;
      fold.setAttribute('aria-expanded', String(open));
      const mark = svgUse(MARKS.done, 16);
      mark.classList.add('scheduler-departures__mark');
      const arrow = svgUse('#i-chevron--down');
      arrow.classList.add('scheduler-departures__arrow');
      fold.append(mark, 'Trip ready', arrow);
      all.hidden = !open;
      top.appendChild(fold);
    }
    const trip = el('a', 'rux--link', 'Open trip');
    trip.href = tripHref(page);
    trip.setAttribute('aria-label', `Open trip: ${page.trip.destination || 'Trip'}`);
    top.appendChild(trip);
    block.append(top, all);
    return block;
  }

  function busBlock(page, bus) {
    const block = el('section', 'scheduler-departures__block');
    const top = el('div', 'scheduler-departures__top');
    const name = el('div', 'scheduler-departures__bus');
    const row = bus.bus ? buses.get(bus.bus.id) ?? bus.bus : null;
    // The vehicle's type's drawing, so a van's block never reads as a coach's.
    const icon = svgUse((row && window.SchedulerVehicles?.iconOf(row.type)) || '#i-bus', 16);
    name.append(icon, el('strong', null, row ? window.SchedulerVehicles?.label(row) ?? String(row.number ?? '') : bus.partner ? bus.partner.name : `No ${vehicleWord(1)} yet`));
    // The first driver's seat, whose envelope a missing fuel card is typed on.
    const lead = bus.crew.find(m => m.seat && (m.seat.role || 'driver') === 'driver');
    /* Each need is its check or warning and its own drawing, with no words,
       so a bus's needs sit small on its heading; the words are its name and
       hover text. A need with no drawing, a clash, keeps its words. */
    const needIcon = n => (n.id === 'type' ? window.SchedulerVehicles?.iconOf(n.label) : Facts.requirementIcon(n.id)) || null;
    for (const n of bus.needs) {
      const icon = needIcon(n);
      const t = icon ? el('span', `rux--tag ${n.met ? 'rux--tag--green' : 'rux--tag--red'} rux--tag--sm rux--layout--size-sm scheduler-departures__tag`)
        : tag(n.label, n.met ? 'rux--tag--green' : 'rux--tag--red');
      if (icon) {
        t.append(svgUse(icon));
        t.title = n.label;
      }
      t.prepend(svgUse(n.met ? '#i-checkmark' : '#i-warning--alt--filled'));
      t.setAttribute('role', 'img');
      t.setAttribute('aria-label', `${n.label}: this ${vehicleWord(1)} ${n.met ? 'has' : 'lacks'} it`);
      const act = !n.met && n.action ? actionOf({ action: n.action, key: n.id }, page, bus, lead) : null;
      if (act) {
        const a = el('a', 'scheduler-departures__need');
        a.href = act.href;
        a.setAttribute('aria-label', `${n.label}: type its number on ${lead.name}'s envelope`);
        a.appendChild(t);
        name.appendChild(a);
      } else name.appendChild(t);
    }
    top.appendChild(name);
    // A leg with one bus says what is left on its own heading.
    if (page.buses.length + page.missing > 1) top.appendChild(leftTag(bus.left));
    block.appendChild(top);
    /* A crew member's name row carries whether they confirmed the trip: the
       mark before the name, as a line's is before its words, and when they
       confirmed, or their status, at its end. The steps follow as lines. */
    for (const member of bus.crew) {
      const who = el('div', 'scheduler-departures__member');
      const [confirm, ...steps] = member.lines[0]?.key === 'confirmed' ? member.lines : [null, ...member.lines];
      const headline = el('div', `scheduler-departures__who${confirm ? ` scheduler-departures__who--${confirm.state}` : ''}`);
      if (confirm) {
        const mark = svgUse(MARKS[confirm.state], 16);
        mark.classList.add('scheduler-departures__mark');
        headline.append(mark, el('span', 'rux--visually-hidden', `${confirm.state === 'done' ? 'Confirmed' : confirm.label}: `));
      }
      headline.appendChild(el('strong', null, member.name || member.role));
      if (member.name) headline.appendChild(el('span', 'scheduler-departures__role', member.role));
      if (member.partTime) headline.appendChild(tag('Part-time', 'rux--tag--purple'));
      if (confirm) {
        const when = confirm.state === 'done' && confirm.at ? whenWords(confirm.at) : null;
        const end = el('span', 'scheduler-departures__when', confirm.state === 'done' ? when || 'Confirmed' : confirm.label);
        end.title = confirm.state === 'done' ? ['Confirmed', when].filter(Boolean).join(' ') : confirm.label;
        headline.appendChild(end);
      }
      who.append(headline, lines(steps, page, bus, member));
      block.appendChild(who);
    }
    return block;
  }

  // A vehicle the leg needs and has no row for.
  function missingBlock(page) {
    const block = el('section', 'scheduler-departures__block');
    const top = el('div', 'scheduler-departures__top');
    const name = el('div', 'scheduler-departures__bus');
    name.append(svgUse('#i-bus', 16),
      el('strong', null, page.missing === 1 ? `One more ${vehicleWord(1)} needed` : `${page.missing} more ${vehicleWord(page.missing)} needed`));
    top.append(name, tag(`${page.missing} left`, 'rux--tag--gray'));
    block.appendChild(top);
    return block;
  }

  /* A leg, as a tile of its day around an item of Design's accordion, whose
     script opens and shuts it. The heading is the closed leg, three lines.
     The first is its spot time, in a column of its own, since a day is read
     down its times, with −1 where the bus leaves the evening before, or a
     dash where its stops have no time; then its place; then what is left, a
     warning and the count, or a tick once it is ready. Under the place,
     who it is for: its customer and the trip's number, then the booking
     contact on a line of its own. Under them, along the tile's foot, how much of its
     prep is done. Open, a split trip says which leg first. A ready leg
     reads quiet, so the legs still to prep stand out. */
  function legItem(page) {
    const key = keyOf(page);
    const open = key === openKey;
    const li = el('li', `rux--accordion__item scheduler-departures__leg${page.left ? '' : ' scheduler-departures__leg--ready'}${open ? ' rux--accordion__item--active' : ''}`);
    li.dataset.key = key;
    const heading = el('button', 'rux--accordion__heading');
    heading.type = 'button';
    heading.dataset.hold = `leg:${key}`;
    heading.setAttribute('aria-expanded', String(open));
    const title = el('div', 'rux--accordion__title scheduler-departures__head');
    const at = leavesAt(page);
    const when = el('span', 'scheduler-departures__spot');
    if (at) {
      const [h, m] = at.time.split(':').map(Number);
      when.append(el('span', 'rux--visually-hidden', 'Spot '), clock(h, m));
      const early = page.day && at.day < page.day ? Math.round((parseISO(page.day) - parseISO(at.day)) / 86_400_000) : 0;
      if (early) {
        const mark = el('sup', 'scheduler-bar__day-before', `\u2212${early}`);
        mark.title = 'Leaves the evening before';
        when.appendChild(mark);
      }
    } else {
      const dash = el('span', null, '\u2014');
      dash.setAttribute('aria-hidden', 'true');
      when.append(el('span', 'rux--visually-hidden', 'No spot time'), dash);
    }
    const what = el('span', 'scheduler-to-do__what scheduler-departures__place', placeName(page.trip.destination));
    const left = el('span', 'scheduler-departures__left');
    left.append(svgUse(page.left ? Facts.ALERT_ICON.warning : MARKS.done));
    if (page.left) left.append(el('span', 'rux--visually-hidden', 'Left to prep: '), `${page.left}`);
    else left.append(el('span', 'rux--visually-hidden', 'Ready'));
    const whom = el('span', 'scheduler-departures__for', page.trip.customer || 'No customer');
    if (page.trip.trip_ref) {
      whom.append(DOT);
      whom.append(el('span', 'rux--visually-hidden', 'Trip '), `#${page.trip.trip_ref}`);
    }
    title.append(when, what, left, whom);
    // The trip's own copy first, as every page reads it: a save never renames the linked contact.
    const booker = page.trip.booking_contact_name || page.trip.contacts?.name;
    if (booker) {
      const by = el('span', 'scheduler-departures__for', booker);
      by.prepend(el('span', 'rux--visually-hidden', 'Booked by '));
      title.appendChild(by);
    }
    heading.append(title);
    const wrapper = el('div', 'rux--accordion__wrapper');
    const content = el('div', 'rux--accordion__content scheduler-departures__page');
    content.id = `scheduler-departures-leg-${key.replace(':', '-')}`;
    heading.setAttribute('aria-controls', content.id);
    if (page.legName) content.appendChild(el('div', 'scheduler-to-do__who', page.legName));
    content.append(tripBlock(page), ...page.buses.map(b => busBlock(page, b)));
    if (page.missing) content.appendChild(missingBlock(page));
    wrapper.appendChild(content);
    li.append(heading, wrapper);
    const items = el('ul', 'rux--accordion rux--accordion--end');
    items.appendChild(li);
    const row = el('li', 'scheduler-to-do__row scheduler-departures__row');
    row.dataset.leg = key;
    const done = page.total ? Math.round((page.total - page.left) / page.total * 100) : 100;
    row.style.setProperty('--scheduler-share', `${done}%`);
    row.appendChild(items);
    return row;
  }

  /* The days' legs, a group to each day: the day's name, headed as the
     trip editor's sections are, then the day's tiles. A group is
     keyed by its day, as a tile is by its leg, so a redraw patches it in
     place. */
  const legList = rows => {
    const ul = el('ul', 'scheduler-departures__days');
    ul.setAttribute('role', 'list');
    for (const day of new Set(rows.map(p => p.day))) {
      const group = el('li', 'scheduler-departures__day');
      group.dataset.leg = `day:${day}`;
      const legs = el('ul', 'scheduler-departures__legs');
      legs.setAttribute('role', 'list');
      for (const page of rows.filter(p => p.day === day)) legs.appendChild(legItem(page));
      group.append(el('h3', 'scheduler-departures__date', dayWord(day)), legs);
      ul.appendChild(group);
    }
    return ul;
  };
  const focusHeld = hold => [...list.querySelectorAll('[data-hold]')].find(n => n.dataset.hold === hold)?.focus();

  // A day with nothing leaving: a line saying so, where its legs would be.
  const none = words => el('p', 'scheduler-to-do__none', words);
  const nothing = () => {
    if (reading) return none('Loading…');
    const when = days.length > 1 ? 'this weekend or Monday' : days[0] === dayFrom(0) ? 'today' : days[0] === dayFrom(1) ? 'tomorrow' : dayWord(days[0]);
    return none(pages.some(p => days.includes(p.day)) ? `Every trip leaving ${when} is ready.` : `No trips leaving ${when}.`);
  };

  /* What each leg on screen was drawn from, by its key in list order, so a
     read that changed nothing draws nothing and one that changed a leg draws
     that leg alone. The day is in it, since a day is headed Today or Tomorrow. */
  let drawn = new Map();
  const printOf = page => `${dayFrom(0)}|${JSON.stringify(page)}`;
  /* The legs listed, the days' in order: with Not ready, the legs with
     something left, and the open leg too, so one made ready while open
     stays where it is until it is shut. */
  const listed = () => days.flatMap(d => pages.filter(p => p.day === d && (readyToo || p.left > 0 || keyOf(p) === openKey)));
  const stepLeg = id => String(id ?? '').split('|')[0];

  /* A node brought to what `to` draws, in place: what differs changes and
     the rest stays, so a tick swaps its mark and its words and the row
     around it neither flashes nor shifts. A face of the same person is kept
     as it is. Design's accordion keeps its state in a class and an
     attribute, which are the drawn ones, so an open leg stays open. */
  function morph(from, to) {
    if (from.nodeType !== to.nodeType || from.nodeName !== to.nodeName) { from.replaceWith(to); return; }
    if (from.nodeType !== Node.ELEMENT_NODE) {
      if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
      return;
    }
    if (from.classList.contains('scheduler-departures__face') && from.dataset.who && from.dataset.who === to.dataset.who) return;
    for (const { name } of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
    for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
    const want = [...to.childNodes];
    want.forEach((node, i) => {
      const have = from.childNodes[i];
      if (have) morph(have, node); else from.appendChild(node);
    });
    while (from.childNodes.length > want.length) from.lastChild.remove();
  }
  /* The list's rows brought to `fresh` by their legs: a leg still listed is
     patched where it stands and moved to its turn, a new one goes in and a
     gone one comes out. */
  function patchRows(current, fresh) {
    const old = new Map([...current.children].map(r => [r.dataset.leg, r]));
    [...fresh.children].forEach((row, i) => {
      const was = old.get(row.dataset.leg);
      if (was) { old.delete(row.dataset.leg); morph(was, row); }
      const node = was ?? row;
      if (current.children[i] !== node) current.insertBefore(node, current.children[i] ?? null);
    });
    for (const gone of old.values()) gone.remove();
  }

  function draw() {
    const wrong = failure || refusal;
    error.textContent = wrong;
    error.hidden = !wrong;
    // A control that had the focus is given it back where the list built it again.
    const held = list.contains(document.activeElement) ? document.activeElement.dataset?.hold : null;
    steps.clear();
    /* One list, the days' legs in order under their days' headings; with
       nothing leaving a line says so, and while the read fails the error
       above stands alone. A patch takes a heading's stuck mark away, so
       Design's sticky script reads every heading again after it. */
    const legs = listed();
    const fresh = legs.length ? legList(legs) : null;
    const current = list.querySelector(':scope > .scheduler-departures__days');
    if (fresh && current) patchRows(current, fresh);
    else list.replaceChildren(fresh ?? (failure ? '' : nothing()));
    drawn = new Map(legs.map(p => [keyOf(p), printOf(p)]));
    window.Rux.frameSticky?.sync();
    if (asking && !steps.has(asking)) asking = null;
    if (held) focusHeld(held);
  }

  /* One leg brought up to date in its place, as a press or a read changes
     it; the open leg stays open and a control that had the focus keeps it,
     or is given it back where it was built again. */
  function drawLeg(key) {
    const page = pages.find(p => keyOf(p) === key);
    const old = [...list.querySelectorAll('.scheduler-departures__leg')]
      .find(n => n.dataset.key === key)?.closest('.scheduler-to-do__row');
    // A leg that moved to another day is drawn in its new day's group, with the whole list.
    if (!page || !old || old.closest('.scheduler-departures__day')?.dataset.leg !== `day:${page.day}`) { draw(); return; }
    const held = old.contains(document.activeElement) ? document.activeElement.dataset?.hold : null;
    for (const id of [...steps.keys()]) if (stepLeg(id) === key) steps.delete(id);
    morph(old, legItem(page));
    drawn.set(key, printOf(page));
    if (asking && !steps.has(asking)) asking = null;
    if (held) focusHeld(held);
  }

  // After a read: the legs it changed, or the whole list where the legs or the error did.
  function redraw() {
    const legs = listed();
    const keys = [...drawn.keys()];
    const same = legs.length && !failure && !refusal && error.hidden && legs.length === keys.length
      && legs.every((p, i) => keyOf(p) === keys[i]);
    if (!same) { draw(); return; }
    for (const p of legs) if (drawn.get(keyOf(p)) !== printOf(p)) drawLeg(keyOf(p));
  }

  // -- behaviour ------------------------------------------------------------
  /* to-do-list.js opens the list when its button is pressed, on the days to
     prep for with every leg shut, and shuts it. Shut, the list keeps how it
     was left, its days, their legs and how far it was scrolled, and the board
     brings it back so, `resume`, once the panel it was closed for room for
     shuts: still drawn as it was, on the same leg, read again behind. */
  let left = null;
  function open({ resume = false } = {}) {
    shown = true;
    body.hidden = false;
    if (resume && left) {
      ({ days, pages } = left);
      body.scrollTop = left.top;
    } else {
      days = prepDays();
      openKey = null;
      unfolded.clear();
      asking = null;
      draw();
    }
    drawTools();
    left = null;
    load();
  }
  function close() {
    left = { days, pages, top: body.scrollTop };
    shown = false;
    body.hidden = true;
  }
  /* One leg open at a time, as a task's row is: Design's accordion
     leaves every opened item open, so opening one shuts the rest, and the
     open leg is remembered, as a redraw builds the list again. The leg shut
     above takes its height away, so the pressed heading is brought back
     into view once it has gone. */
  list.addEventListener('rux:accordion-opened', e => {
    const item = e.target;
    openKey = item.dataset?.key ?? null;
    for (const other of list.querySelectorAll('.rux--accordion__item--active')) {
      if (other !== item) window.Rux.accordion?.close(other);
    }
    setTimeout(() => item.querySelector('.rux--accordion__heading')?.scrollIntoView({ block: 'nearest' }), 150);
  });
  // A ready leg kept while open goes once it is shut, where only the legs not ready are listed.
  list.addEventListener('rux:accordion-closed', e => {
    if (e.target.dataset?.key !== openKey) return;
    openKey = null;
    if (!readyToo && listed().length !== drawn.size) setTimeout(draw, 150);
  });
  /* A step marked by hand, done or back to not done. Its mark asks in the
     line; Yes writes what the place the step is done writes, on the driver's
     seat or on the trip's prep row, and the database keeps when and whose it
     was. No, and Escape, write nothing. The line takes its tick, the time
     and this person's face at once, or loses them, and what is left goes
     down or up by one, as a read would draw them; the trip is then read
     again for the rest, and a refused write takes the line back. A leg's
     hotel is the board's to mark, which keeps the trip's history of it, so
     the board is asked and the change comes back on the channel, and so is
     a need the trip goes without, which is a column of the trip's. */
  // A line marked done in hand, as a read would draw it, and what is left one less.
  const markLine = (page, line, bus, me) => {
    Object.assign(line, { state: 'done', at: new Date().toISOString(), by: me?.id ?? null });
    page.left -= 1;
    if (bus) bus.left -= 1; else page.tripLeft -= 1;
  };
  // A line put back to not done in hand, and what is left one more.
  const unmarkLine = (page, line, bus) => {
    Object.assign(line, { state: 'todo', value: null, at: null, by: null });
    page.left += 1;
    if (bus) bus.left += 1; else page.tripLeft += 1;
  };
  async function markStep(id) {
    const step = steps.get(id);
    if (!step) return;
    const { line, page, member } = step;
    const key = keyOf(page);
    const done = line.state !== 'done';
    if (line.key === 'hotel') {
      asking = null;
      drawLeg(key);
      focusHeld(`leg:${key}`);
      document.dispatchEvent(new CustomEvent('scheduler:open-trip', { detail: { href: new URL(tripHref(page, `&hotel=${done ? 'booked' : 'open'}`), location.href).href }, cancelable: true }));
      return;
    }
    if (line.waive) {
      asking = null;
      drawLeg(key);
      focusHeld(`leg:${key}`);
      const asks = new URLSearchParams({ waive: line.waive, needed: line.waived ? 'yes' : 'no' });
      document.dispatchEvent(new CustomEvent('scheduler:open-trip', { detail: { href: new URL(tripHref(page, `&${asks}`), location.href).href }, cancelable: true }));
      return;
    }
    const me = await account.person().catch(() => null);
    const bus = member ? page.buses.find(b => b.crew.includes(member)) : null;
    const was = { line: { state: line.state, value: line.value, at: line.at, by: line.by }, left: page.left, tripLeft: page.tripLeft, busLeft: bus?.left };
    if (done) markLine(page, line, bus, me); else unmarkLine(page, line, bus);
    asking = null;
    // A refusal said before goes as the next step is marked.
    if (refusal) { refusal = ''; draw(); } else drawLeg(key);
    focusHeld(`leg:${key}`);
    if (prepping()) said(countOf(pages));
    const echo = ownChange(member ? { table: 'trip_drivers', id: member.seat.id } : { table: 'trip_prep', trip: page.trip.id });
    let refused = null;
    try {
      ({ error: refused } = member
        ? await client.from('trip_drivers').update({ [line.mark]: done }).eq('id', member.seat.id)
        : await client.from('trip_prep').upsert({ trip_id: page.trip.id, [line.mark]: done }, { onConflict: 'trip_id' }));
    } catch (e) { refused = e; }
    if (refused) {
      Object.assign(line, was.line);
      Object.assign(page, { left: was.left, tripLeft: was.tripLeft });
      if (bus) bus.left = was.busLeft;
      if (own.includes(echo)) own.splice(own.indexOf(echo), 1);
      refusal = `${line.label} was not ${done ? 'marked' : 'put back'}. ${refused.message || refused}`;
      if (prepping()) said(countOf(pages));
      draw();
      return;
    }
    await loadTrip(page.trip.id);
  }
  /* A STEP MARKED ON THE BOARD, by Remind, Tell or the driver details, or a
     print the board or a form asked about, is said in `scheduler:step-marked`
     as `{ trip, table, column, seats, drivers, leg, done }`. Its lines take
     their tick at once, as a step marked here does, the trip alone is read
     again, and the change the write sends back on the channel is let pass.
     `column` is the step's column, or `told` for drivers marked as told,
     whose line goes; `seats` names a crew step's seats, which find the trip
     where `trip` is not given. */
  document.addEventListener('scheduler:step-marked', async e => {
    const m = e.detail ?? {};
    const seats = (m.seats ?? []).map(String);
    const drivers = (m.drivers ?? []).map(String);
    const seated = p => p.buses.some(b => b.crew.some(c => seats.includes(String(c.seat?.id))));
    const tripId = m.trip ?? pages.find(seated)?.trip.id;
    const held = pages.filter(p => String(p.trip.id) === String(tripId));
    if (!held.length) return;
    if (m.table === 'trip_drivers') for (const id of seats) ownChange({ table: m.table, id });
    else ownChange({ table: m.table, trip: tripId });
    if (m.done !== false) {
      const me = await account.person().catch(() => null);
      for (const page of held) {
        let changed = false;
        if (m.column === 'told') {
          const onLeg = !m.leg || window.SchedulerWeek.legByKey(page.trip, m.leg)?.key === page.leg;
          for (const bus of onLeg ? page.buses : []) {
            for (const c of bus.crew.filter(x => drivers.includes(String(x.driverId)))) {
              const told = c.lines.filter(l => l.key === 'told');
              c.lines = c.lines.filter(l => l.key !== 'told');
              page.left -= told.length;
              bus.left -= told.length;
              changed ||= told.length > 0;
            }
          }
        } else if (seats.length) {
          for (const bus of page.buses) {
            for (const c of bus.crew.filter(x => seats.includes(String(x.seat?.id)))) {
              for (const l of c.lines) if (l.mark === m.column && l.state !== 'done') { markLine(page, l, bus, me); changed = true; }
            }
          }
        } else {
          for (const l of page.lines) if (l.mark === m.column && l.state !== 'done') { markLine(page, l, null, me); changed = true; }
        }
        if (changed && shown) drawLeg(keyOf(page));
      }
      if (prepping()) said(countOf(pages));
    }
    await loadTrip(tripId);
  });
  const unask = () => { const id = asking; asking = null; drawLeg(stepLeg(id)); focusHeld(`tick:${id}`); };
  list.addEventListener('click', e => {
    const tick = e.target.closest('[data-step]');
    if (tick) {
      const was = asking;
      asking = tick.dataset.step;
      for (const key of new Set([stepLeg(was), stepLeg(asking)])) if (key) drawLeg(key);
      focusHeld(`yes:${asking}`);
      return;
    }
    const answer = e.target.closest('[data-answer]');
    if (!answer || !asking) return;
    if (answer.dataset.answer !== 'yes') { unask(); return; }
    for (const b of answer.parentElement.querySelectorAll('button')) b.disabled = true;
    markStep(asking);
  });
  list.addEventListener('keydown', e => { if (e.key === 'Escape' && asking) { e.stopPropagation(); unask(); } });
  // Trip ready shows and hides the trip's lines under it.
  list.addEventListener('click', e => {
    const fold = e.target.closest('.scheduler-departures__fold');
    const key = fold?.closest('[data-key]')?.dataset.key;
    if (!key) return;
    const open = !unfolded.has(key);
    if (open) unfolded.add(key); else unfolded.delete(key);
    fold.setAttribute('aria-expanded', String(open));
    fold.closest('.scheduler-departures__block').querySelector('.scheduler-departures__lines').hidden = !open;
  });

  /* The changes come on the board's channel, which carries these tables
     too; without the board, on a channel of this list's own. */
  const TABLES = ['trip_drivers', 'trip_prep', 'trip_assignments', 'trips', 'trip_documents', 'trip_stops', 'trip_payments', 'trip_driver_statuses',
    'trip_legs', 'trip_routes', 'trip_contacts'];
  const board = window.SchedulerBoardLive;
  let channel = null;
  let listening = false;
  function listen() {
    listening = true;
    if (board) { board.listen(change => { if (change.full || TABLES.includes(change.table)) refresh(change); }); return; }
    channel = client.channel('scheduler-departures');
    for (const table of TABLES) channel.on('postgres_changes', { event: '*', schema: 'public', table }, refresh);
    channel.subscribe();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !listening) return;
    if (channel && channel.state !== 'joined' && channel.state !== 'joining') { client.removeChannel(channel); listen(); }
    refresh();
  });

  (async () => {
    const me = await account.person().catch(() => null);
    if (!me?.staff) return;
    await count();
    listen();
  })();

  /* The count, and `due` for the Departures button: the legs not ready on the days
     to prep for. */
  window.SchedulerDeparturesPanel = { open, close, summary: () => ({ ...ahead, due: ahead.known ? ahead.legs - ahead.ready : 0 }) };
})();
