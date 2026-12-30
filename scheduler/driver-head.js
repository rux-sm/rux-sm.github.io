/* ==========================================================================
   Rux Scheduler — DRIVER HEAD, what the roster says of each driver
   --------------------------------------------------------------------------
   A driver's name cell in the rail is their tile, a card as a bus's is in
   the bus column and a trip's bar is on the board, which app.css draws
   under the parts this draws inside the cell data.js makes:
   - A person before the name, at 16px in the name's ink: solid for a
     full-time driver, outline for part-time, contract and seasonal.
   - The name at 14px semibold. A driver whose bus is seen out on their trip
     has the green card their bus's tile and bar have; every other one has
     the plain card, and the words say what they are on.
   - When their trip leaves, "Leaves 10:13a", from live-trip.js's READY_MS
     before its yard-out until their bus is seen out, in the blue of
     information with no sign; in yellow with the bus sign from its
     BEFORE_MS before, while Samsara has them in no bus; and "Not out 12m"
     in yellow once the bus is late out, as its bar says. It stands for their
     duty and for an amber alert of it; a red one stands over it.
   - Their status, what Samsara says of them now and nothing else, as a bus
     tile says its state: their duty, as "Driving" or "Off duty", and at the
     line's end the driving time left, the least of the drive, shift and
     cycle clocks, as "3h" or "45m", amber under RoadBar's LOW. Where what
     they are doing is what is wrong, that alert's few words stand for the
     duty after its sign, in its colour: on a trip, "Logged out", their app
     not connected, amber, or "In vehicle 133", a bus not theirs, red; "Over
     hours" or "Out of hours", red. A red alert shows no time, since then
     they cannot drive. A driver resting less than eight hours, on a trip or
     off one, has a moon and "Ready at 2:53p", when the eight hours end, in
     place of the time left, which is what they could drive if the rest broke
     now. A driver on no trip and on time off today has "Time off to Thu",
     the whole tile dimmed, and one Samsara has not logged in "Logged out".
     Off the job it is drawn only when they rest or it warns, its alert, time
     off or the time left low, so a rested driver's tile is their name alone.
     app.css sets it as a second line under the name in the rail with its
     week shut, and with the week open, where the tile is one line level with
     its days, keeps the time alone, since the days show time off.
   - A bar under the words, along the card's foot with the week open, one for
     the rest and the drive: filling
     over the eight hours while they rest, and
     else, where the time left shows, how much of ten driving hours it is.
   - The driver's most urgent mark, an alert that is no status, at the name's
     line's end: its kind's sign, SIGNS, in yellow for an amber mark and red
     for a red one, as a bus tile's signs are, and after a paper's the days
     it has left, "34d", or since it expired, "−3d". Its words are the
     card's. With the week open the tile draws one sign and no days, the
     worse of this and the status's:
       rules   Samsara keeping them to hours rules that are not a
               passenger carrier's, red
       papers  the licence or medical card running out within WARN_DAYS,
               amber, or run out, red, as the Drivers page warns
       tell    a leg within 30 days that changed for them since they said
               yes, amber
       unsent  a leg leaving within two days they sit on and have not
               been sent, amber
   The clocks in full, their rest and every mark's reason are the button's
   label and the card's.
   A press anywhere on the tile opens the driver's card, a Carbon toggletip
   that data.js fills from trip-tips.js's `driverCard`, as a press anywhere
   on a bus's tile opens its tip.

   `draw(cell, driver, live, alerts, trip, off, waiting)` draws it, its parts once
   and their words as they change: `driver` is the driver's row,
   `live` their entry in samsara-now's `drivers` or null, `alerts` their
   list from to-do.js's `driverAlerts`, `trip` data.js's `tripNow`,
   null with no trip of theirs under way or due out, their bus home from
   it included, or `{ away, unlogged,
   out, leaves, late }`, and `off` their `driver_time_off` row that covers
   today, or null. `waiting` is true until Samsara first answers: whether
   their bus is out is not known yet, so the card is plain and says nothing of the trip. It
   draws again only when what it shows has changed. `stateOf(live, trip)`,
   `marksOf(driver, alerts, live, today)`, `offWords(off, today)` and
   `offShort(off, today)` are what it shows, for tools/check-bar.mjs.
   Needs leg-facts.js and road-bar.js loaded first.
   ========================================================================== */
(() => {
  'use strict';
  // Every alert's icon, the shared pair.
  const { ALERT_ICON } = window.SchedulerLegFacts;

  const RoadBar = window.SchedulerRoadBar;
  const { LOW, DRIVE, REST, HOUR, hours } = RoadBar;

  // A paper this close to running out warns, as the Drivers page warns.
  const WARN_DAYS = 45;
  const DAY = 864e5;
  /* The alerts what Samsara says now earns a driver, which are their status;
     each one's `short` is its few words there, another bus's its own. */
  const NOW_MARKS = {
    unlogged: { kind: 'unlogged', tone: 'warning', icon: ALERT_ICON.warning, short: 'Logged out' },
    away: { kind: 'away', tone: 'error', icon: ALERT_ICON.error },
    over: { kind: 'over', tone: 'error', icon: ALERT_ICON.error, short: 'Over hours' },
    out: { kind: 'out', tone: 'error', icon: ALERT_ICON.error, short: 'Out of hours' },
  };

  /* EACH KIND OF MARK'S SIGN, a --tint icon of Design's, whose
     inside app.css fills on a green card: an ID card for the licence, a page
     with a cross for the medical card, a clock
     for the hours, a coach for the bus they are in, not in or late out in, and send for a
     trip to send or tell of. */
  const SIGNS = {
    licence: '#r-identification--tint', medical: '#r-document--medical--tint',
    rules: '#r-time--tint', over: '#r-time--tint', out: '#r-time--tint',
    unlogged: '#r-coach--side--tint', away: '#r-coach--side--tint',
    tell: '#r-send--tint', unsent: '#r-send--tint',
    leaves: '#r-coach--side--tint',
  };
  // A resting driver's sign, where no mark takes its place.
  const REST_SIGN = '#i-asleep';

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const svgUse = (href, size, box) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [k, v] of Object.entries({ width: size, height: size, viewBox: box, fill: 'currentColor', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', href);
    svg.appendChild(use);
    return svg;
  };

  /* What Samsara says now: `{ tone, words, left, bare, free, mark }`,
     its tone, quiet, normal, warning or error; the words for the tile's
     label; the driving time left in ms, or null with no clock; `bare` when
     its mark says it and there is no time to show; whether they are free,
     on no trip with all ten hours; and the mark it earns, or null. `trip` is data.js's `tripNow`, null on no
     trip under way or `{ away }`, the bus Samsara has them in when it is
     not theirs; `true` stands for a trip with no bus to say. In order:
     - on a trip with their app not connected, amber;
     - on a trip in another bus, red;
     - over their hours, red, while that limit has no time left;
     - under a minute left, out of hours, red, unless they rest for more;
     - else the driving time left, amber when low. */
  /* The violation running now, named by the limit it breaks:
     "Over the shift's driving limit by 0:23", or null with none. */
  const overWords = live => (live?.over_ms > 0
    ? `Over ${live.over_rule === 'cycle' ? "the cycle's limit" : live.over_rule === 'drive' ? "the shift's driving limit" : 'hours'} by ${hours(live.over_ms)}` : null);

  function stateOf(live, trip = null) {
    const quiet = { tone: 'quiet', left: null, bare: false, free: false, mark: null };
    if (!live) return { ...quiet, words: 'No hours-of-service clock from Samsara' };
    const away = trip?.away ?? null;
    if (!live.duty) {
      return trip ? { ...quiet, tone: 'warning', bare: true, words: 'Not logged in to Samsara', mark: NOW_MARKS.unlogged }
        : { ...quiet, words: 'Not logged in to Samsara' };
    }
    const words = RoadBar.words(live);
    if (away) {
      const vehicle = window.SchedulerVehicles?.word(1) ?? 'vehicle';
      return { ...quiet, tone: 'error', bare: true, words: `Logged into ${away}, not their ${vehicle}. ${words}`, mark: { ...NOW_MARKS.away, short: `In ${vehicle} ${away}` } };
    }
    if (trip?.unlogged) return { ...quiet, tone: 'warning', bare: true, words: `Not logged into their ${window.SchedulerVehicles?.word(1) ?? 'vehicle'} yet. ${words}`, mark: NOW_MARKS.unlogged };
    if (live.over_ms > 0) return { ...quiet, tone: 'error', bare: true, words: `${overWords(live)}. ${words}`, mark: NOW_MARKS.over };
    const left = live.left_ms;
    if (left == null) return { ...quiet, words };
    if (!trip && left >= DRIVE) return { ...quiet, words, left, free: true };
    if (left < 60e3 && RoadBar.readyAt(live) == null) return { ...quiet, tone: 'error', bare: true, words: `Out of hours. ${words}`, mark: NOW_MARKS.out };
    return { ...quiet, tone: left < LOW ? 'warning' : 'normal', words, left };
  }

  /* THEIR TRIP ABOUT TO LEAVE, as a mark, or null: `Leaves 10:13a`, `info`,
     which is no alert and has no sign, and amber once it leaves within
     live-trip.js's BEFORE_MS, when its warnings start too, and they are in no
     bus; or `Not out 12m`, amber, once their bus is late out. None once a bus
     of theirs is out. */
  function leavingOf(trip, state, now = Date.now()) {
    if (!trip || trip.out) return null;
    if (trip.late > 0) return { kind: 'leaves', tone: 'warning', short: RoadBar.notOutWords(trip.late) };
    if (trip.leaves == null) return null;
    const Live = window.SchedulerLiveTrip;
    const absent = state.mark?.kind === 'unlogged' && trip.leaves - now <= Live.BEFORE_MS;
    return { kind: 'leaves', tone: absent ? 'warning' : 'info', short: `Leaves ${Live.clock(trip.leaves)}` };
  }

  const dayOf = v => {
    const s = String(v ?? '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  // Each paper's field, its name in a sentence and its sign in SIGNS.
  const PAPERS = [['license_exp', 'Licence', 'licence'], ['med_card_expiry', 'Medical card', 'medical']];

  /* The driver's marks, the most urgent first: `{ kind, tone, icon, words,
     days, sign }`, tone `error` or `warning`, and on a paper's `days`, its
     days left, below none once it has expired, which is `papers` in `error`,
     and `sign`, which of the two it is.
     `live` is their entry in samsara-now's
     `drivers`, for the hours rules Samsara keeps them to, and `today` a
     Date at the office's midnight. */
  function marksOf(driver, alerts = [], live = null, today = new Date(new Date().setHours(0, 0, 0, 0))) {
    const marks = [];
    const papers = [];
    /* Rules that are not a passenger carrier's make every clock Samsara
       gives for them wrong; the fix is the driver's settings in Samsara. */
    const rules = live?.rules ?? [];
    if (rules.length && !rules.every(r => /passenger/i.test(r))) {
      marks.push({ kind: 'rules', tone: 'error', icon: ALERT_ICON.error, words: `Samsara keeps them to ${rules.join('; ')}, not a passenger carrier's hours rules` });
    }
    for (const [field, word, sign] of PAPERS) {
      const when = dayOf(driver?.[field]);
      if (!when) continue;
      const n = Math.round((when - today) / DAY);
      if (n > WARN_DAYS) continue;
      // The Drivers page's words.
      const words = n < 0 ? `${word} expired ${plural(-n, 'day')} ago`
        : n === 0 ? `${word} expires today` : `${word} expires in ${plural(n, 'day')}`;
      papers.push({ kind: 'papers', tone: n < 0 ? 'error' : 'warning', icon: ALERT_ICON[n < 0 ? 'error' : 'warning'], words, days: n, sign });
    }
    // The paper that runs out first is the one the tile counts.
    marks.push(...papers.sort((a, b) => a.days - b.days));
    const of = kind => alerts.filter(a => a.kind === kind);
    const legs = list => list.map(a => [a.trip?.destination || a.trip?.trip_ref || 'A trip', a.legName].filter(Boolean).join(', ')).join('; ');
    const tell = of('tell');
    if (tell.length) marks.push({ kind: 'tell', tone: 'warning', icon: ALERT_ICON.warning, words: `Tell of a change: ${legs(tell)}` });
    const unsent = of('unsent');
    if (unsent.length) marks.push({ kind: 'unsent', tone: 'warning', icon: ALERT_ICON.warning, words: `Not sent: ${legs(unsent)}` });
    return marks.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'error' ? -1 : 1));
  }

  // A paper's days left on the tile, `34d`, or since it expired, `−3d`.
  const daysText = n => `${n < 0 ? '−' : ''}${Math.abs(n)}d`;
  // The time left: whole hours, rounded down, or minutes under one.
  const leftText = ms => (ms >= HOUR ? `${Math.floor(ms / HOUR)}h` : `${Math.floor(ms / 60e3)}m`);
  /* A duty in the fewest words the rail's 112px holds beside the time,
     a yard move counted on duty and personal conveyance off duty, as the
     hours rules count them. */
  const DUTY_WORD = { driving: 'Driving', on: 'On duty', yard: 'On duty', sleeper: 'Sleeper', off: 'Off duty', personal: 'Off duty' };

  /* Time off under way, in words, for the tile's label and the card: until
     when, and why where a reason was given, as "Time off through Thu, Nov
     12 · Personal", or "Time off today" on its last day. */
  function offWords(off, today = new Date(new Date().setHours(0, 0, 0, 0))) {
    const end = dayOf(off.end_date || off.start_date);
    const until = !end || end <= today ? 'Time off today'
      : `Time off through ${end.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}`;
    const why = off.reason ? window.SchedulerAway?.reasonText(off.reason) ?? off.reason : null;
    return [until, why].filter(Boolean).join(' · ');
  }
  /* The same in the tile's few words: "Time off today", "Time off to Thu"
     within the week, else "Time off to Dec 28". */
  function offShort(off, today = new Date(new Date().setHours(0, 0, 0, 0))) {
    const end = dayOf(off.end_date || off.start_date);
    if (!end || end <= today) return 'Time off today';
    return `Time off to ${end.toLocaleDateString(undefined, end - today < 7 * DAY ? { weekday: 'short' } : { month: 'short', day: 'numeric' })}`;
  }

  // Each employment type's word on the tile's hover.
  const EMPLOYMENT = { 'full-time': 'Full-time', 'part-time': 'Part-time', contract: 'Contract', seasonal: 'Seasonal' };

  /* THE TILE'S PARTS, made once, so a live answer changes them in place and
     a card open from the tile stays open: the person; the name; the empty
     button of the card's toggletip, with the structure from
     `carbon-ibm-products-dom.json` that js/popover.js opens, its content
     data.js's, filled as it opens; the mark's sign; the sign that leads the
     status, its alert's or the moon; and the status, its
     words and its time apart so app.css can keep the time alone; and the
     bar of their rest or their hours. The
     whole tile is that button's to press, as the whole bus tile is its
     number's: app.css spreads its press over the tile, so the name, the
     words and the mark are in it and the button's label says them all. */
  function build(cell) {
    const kind = el('span', 'scheduler-avail__kind');
    kind.setAttribute('aria-hidden', 'true');
    const name = el('span', 'scheduler-avail__who');
    const sign = el('span', 'scheduler-avail__sign');
    sign.setAttribute('aria-hidden', 'true');
    sign.hidden = true;
    const lead = el('span', 'scheduler-avail__lead');
    lead.setAttribute('aria-hidden', 'true');
    lead.hidden = true;
    const status = el('span', 'scheduler-avail__status');
    status.setAttribute('aria-hidden', 'true');
    status.hidden = true;
    status.append(el('span', 'scheduler-avail__duty'), el('span', 'scheduler-avail__left'));
    const card = el('span', 'rux--popover-container rux--popover--caret rux--popover--high-contrast rux--popover--drop-shadow rux--popover--right-start rux--toggletip scheduler-avail__card');
    const line = el('button', 'rux--toggletip-button scheduler-avail__line');
    line.type = 'button';
    line.setAttribute('aria-expanded', 'false');
    const pop = el('span', 'rux--popover');
    pop.append(el('span', 'rux--popover-content'), el('span', 'rux--popover-caret'));
    card.append(line, pop);
    const meter = el('span', 'scheduler-avail__meter');
    meter.setAttribute('aria-hidden', 'true');
    meter.hidden = true;
    cell.replaceChildren(kind, name, sign, lead, status, meter, card);
  }

  function draw(cell, driver, live, alerts = [], trip = null, off = null, waiting = false) {
    const marks = marksOf(driver, alerts, live);
    /* A driver with an expired paper cannot drive, so is never marked free
       and shows no time left, the paper's red mark saying why, unless
       Samsara has a mark of its own for now. */
    const expired = marks.find(m => m.kind === 'papers' && m.tone === 'error');
    const now = stateOf(live, trip);
    const state = expired && !now.mark ? { ...now, tone: 'error', bare: true, free: false } : now;
    const name = driver.short_name || driver.name || 'Driver';
    const away = off ? offWords(off) : null;
    /* A resting driver's duty is when they can drive: `Ready at 3:11p`, when
       their eight hours of rest end, and `Rested` once they have. One who
       cannot be sent, a paper expired or on time off, has no ready time. */
    const onJob = !waiting && (!!trip || ['driving', 'on', 'yard'].includes(live?.duty));
    const rest = RoadBar.restElapsed(live);
    const ready = expired || (away && !trip) ? null : RoadBar.readyAt(live);
    const restWord = ready != null ? `Ready at ${window.SchedulerLiveTrip.clock(ready)}` : rest >= REST ? 'Rested' : null;
    const duty = live?.duty ? restWord ?? DUTY_WORD[live.wheel ? 'driving' : live.duty] ?? 'On duty' : null;
    const low = state.tone === 'warning' && state.left != null && !state.bare;
    /* TWO ALERTS, EACH IN ITS PLACE: the worst of their papers, rules and
       trips to tell or send ends the name's line, and what is wrong with what
       they are doing now is the status. Their trip about to leave stands over
       a status that is not red. */
    const [alert] = marks;
    const leaving = waiting ? null : leavingOf(trip, state);
    const shown = leaving && state.mark?.tone !== 'error' ? leaving : state.mark;
    /* The time left shows on the job, or off it when low, never on a red
       mark, nor while they rest, when the ready time says when they can go. */
    const time = (onJob || low) && ready == null && alert?.tone !== 'error' && shown?.tone !== 'error' && !state.bare && state.left != null && !(away && !trip);
    // The bar's share: of the eight hours rested, or of the ten to drive.
    const share = ready != null ? rest / REST : time ? Math.min(1, state.left / DRIVE) : null;
    const filled = share == null ? null : `${Math.round(share * 100)}%`;
    const key = JSON.stringify([name, driver.name, driver.priority, driver.employment_type, driver.language, state.tone, state.left, state.bare, state.free, state.mark?.kind, state.mark?.short, !!trip, !!trip?.out, leaving?.short, leaving?.tone, waiting, away, duty, filled, !!live, marks.map(m => [m.kind, m.tone, m.words])]);
    if (cell.dataset.head === key) return;
    cell.dataset.head = key;
    if (!cell.querySelector(':scope > .scheduler-avail__who')) build(cell);
    const full = driver.name || name;
    const who = cell.querySelector('.scheduler-avail__who');
    who.textContent = name;
    // A driver with no type saved is full-time, as the Drivers page's form has them.
    const full_time = !driver.employment_type || driver.employment_type === 'full-time';
    cell.querySelector('.scheduler-avail__kind').replaceChildren(full_time ? svgUse('#i-user--filled', '16', '0 0 32 32') : svgUse('#i-user', '16', '0 0 16 16'));
    /* The alert's sign, with a paper's days, and the status's own, its
       alert's or the moon. `data-second` marks the lesser where both are
       drawn, which app.css leaves out on one line; the status stands on a
       tie. */
    const sign = cell.querySelector('.scheduler-avail__sign');
    const lead = cell.querySelector('.scheduler-avail__lead');
    const leads = shown ? (shown.tone === 'info' ? null : SIGNS[shown.kind]) : ready != null ? REST_SIGN : null;
    for (const [box, drawing, tone] of [[sign, alert && SIGNS[alert.sign ?? alert.kind], alert?.tone], [lead, leads, shown?.tone]]) {
      box.hidden = !drawing;
      box.replaceChildren(...(drawing ? [svgUse(drawing, '16', '0 0 32 32')] : []));
      box.dataset.tone = tone ?? 'quiet';
    }
    if (alert?.days != null) sign.append(el('span', 'scheduler-avail__until', daysText(alert.days)));
    const rank = tone => ['quiet', 'warning', 'error'].indexOf(tone);
    const both = !!alert && !!leads;
    const leadFirst = rank(lead.dataset.tone) >= rank(sign.dataset.tone);
    sign.toggleAttribute('data-second', both && leadFirst);
    lead.toggleAttribute('data-second', both && !leadFirst);
    /* The status, what they are doing: its alert's few words or when their
       trip leaves; time off
       on no trip; else their duty; else Logged out; nothing before Samsara
       answers, or for a driver it does not know. The time left is apart,
       at the line's end, and a red alert in either place has none,
       since then they cannot drive. The card is green while their bus is
       seen out on their trip. On the job is a trip of theirs under way or
       due out, or Samsara having them driving or on duty; until Samsara
       first answers no one is, since a bus that is out would be said to be
       about to leave. Off the job the tile is the
       name and any alert alone, unless they rest or the status warns: its
       alert, time off, or the time left running low. */
    cell.toggleAttribute('data-on-trip', !!trip?.out);
    // Time off on no trip dims the tile, since the driver cannot be sent.
    cell.toggleAttribute('data-away', !!away && !trip);
    const status = cell.querySelector('.scheduler-avail__status');
    const speaks = onJob || shown || away || low || ready != null;
    const words = !speaks ? null : shown?.short ?? (away && !trip ? offShort(off) : duty ?? (live ? 'Logged out' : null));
    status.hidden = !words;
    const [said, left] = status.children;
    said.textContent = words ?? '';
    said.dataset.tone = shown?.tone ?? 'quiet';
    left.hidden = !time;
    left.textContent = time ? leftText(state.left) : '';
    status.dataset.duty = shown ? (shown === leaving ? 'leaves' : 'alert') : away && !trip ? 'away' : duty ? (live.wheel ? 'driving' : live.duty) : 'none';
    left.dataset.tone = time ? state.tone : 'quiet';
    const meter = cell.querySelector('.scheduler-avail__meter');
    meter.hidden = !filled;
    meter.dataset.tone = time ? state.tone : 'quiet';
    if (filled) meter.style.setProperty('--scheduler-filled', filled);
    cell.toggleAttribute('data-cannot', !!expired);
    const line = cell.querySelector('.scheduler-avail__line');
    line.setAttribute('aria-label', [`${full}'s card`, leaving?.short ?? (trip ? 'On a trip' : null), away, state.words, ready != null ? restWord : null, ...marks.map(m => m.words)].filter(Boolean).join('. '));
    /* The tile's hover words are the driver's own, on one line as the bus
       tile's are the bus's: the full name, their priority, their employment,
       which the person's fill shows, and their language. What the clock and the marks say is the card's. */
    cell.title = [full, driver.priority == null ? 'No priority' : `Priority ${driver.priority}`,
      EMPLOYMENT[driver.employment_type] ?? null,
      driver.language ? ({ en: 'English', es: 'Spanish' })[driver.language] ?? driver.language : null].filter(Boolean).join(' · ');
  }

  window.SchedulerDriverHead = { draw, stateOf, overWords, marksOf, offWords, offShort, WARN_DAYS };
})();
