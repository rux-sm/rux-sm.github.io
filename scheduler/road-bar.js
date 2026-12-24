/* ==========================================================================
   Rux Scheduler — ROAD BAR, a bar while its bus is out on its trip
   --------------------------------------------------------------------------
   While a bus is seen out on its trip, road.js's seenOut, its bar is drawn
   as any bar is, with its words on today until the bus is back at the
   yard, and the bar green, so a trip out is told from one waiting at a
   glance; a screen reader hears In progress after its destination. Its
   times are what happened: the yard-out it was seen leaving at, with its
   day before it when that was not today, and `Back not set` where the trip
   has no yard-back.
   "12m late" follows the times in yellow while the bus is late to the
   spot, and "Not out 12m" while it is still at the yard past its yard-out.
   Each
   driver's seat says after the name what Samsara has them doing, its
   letters in dark ink on a square, D, ON, SB, OFF, YM or PC, the driver's own
   duty where they are not logged into the bus, or a red ? where Samsara
   has no duty for them, and the outline check once the bus is back at its
   yard. A driver Samsara has in another bus wears a yellow ! before
   the name, and a co-driver in another of the buses they ride an arrow.
   Their hours and their rest are their tile's in the driver rail, and the
   live card says it in full.

   `draw(bar, bus, live)` draws it on a bar bar.js drew, or takes it off
   with no `bus`. `bus` is one bus of samsara-now's answer, and `live` what
   the board worked out around it: `stops`, road.js's stops of the leg,
   `next`, its reading of where the bus is on them, `day`, today counted
   from the bar's first day, `said`, live-trip.js's
   `{ warnings, phase, riding }` for it, `seen`, whether the bus is seen
   out, `home`, whether it is home from the leg, by close-out.js's
   `returnOf`, and `departed`, when it was seen leaving the yard, or null. data.js draws the board's out bars with it, and components.html
   its samples.

   `HOUR`, `DUTY`, `IDLE_MS`, `hours(ms)`, `mark(duty, left)`,
   `ago(at)`, `short(name)`, `words(driver)`, `restWords(driver)` and
   `restProgress(driver)` are the duty marks, clocks and words the live card
   draws as the bar does. `STATES` and `stateEl(key)` are every square a
   seat wears while the bus is out, and `AWAY` and `RIDING` its two marks, which
   components.html lays side by side.
   ========================================================================== */
(() => {
  'use strict';

  const Road = window.SchedulerRoad;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const svgUse = (href, size, box) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', size); svg.setAttribute('height', size);
    svg.setAttribute('viewBox', box); svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', href);
    svg.appendChild(use);
    return svg;
  };

  const HOUR = 3600e3;
  const { LOW_LEFT: LOW } = Road;
  /* EACH DUTY'S MARK, the one table a trip bar's crew draws from: bare shapes, a play triangle on duty and
     pause bars off it, since a disc beside an hours ring reads as a second
     ring. */
  const DUTY = {
    driving: { icon: '#i-BPMN-link--fill', box: '0 0 32 32', word: 'Driving', tone: 'success' },
    on: { icon: '#i-play--filled--alt', box: '0 0 32 32', word: 'On duty', tone: 'success' },
    sleeper: { icon: '#i-asleep--filled', box: '0 0 32 32', word: 'Sleeper', tone: 'rest' },
    off: { icon: '#i-pause--filled', box: '0 0 32 32', word: 'Off duty', tone: 'neutral' },
    yard: { icon: '#i-BPMN-link--fill', box: '0 0 32 32', word: 'Yard move', tone: 'warning' },
    personal: { icon: '#i-BPMN-link--fill', box: '0 0 32 32', word: 'Personal conveyance', tone: 'rest' },
    unknown: { icon: '#i-unknown--filled', box: '0 0 32 32', word: 'Not logged in', tone: 'neutral' },
  };
  // Continuous rest is compared with an eight-hour reference, independently of HOS availability.
  const REST = 8 * HOUR;
  const resting = d => window.SchedulerLiveTrip.resting(d);
  const restElapsed = (d, at = Date.now()) => {
    const since = resting(d) && d.rest_since ? Date.parse(d.rest_since) : NaN;
    return Number.isFinite(since) && since <= at ? at - since : null;
  };
  /* When a resting driver has their driving hours back, the end of their
     eight hours, as a time in ms; null for one not resting or already
     rested, and for one with none of the cycle's hours left, which eight
     hours do not give back. */
  const readyAt = (d, at = Date.now()) => {
    const ms = restElapsed(d, at);
    return ms == null || ms >= REST || (d.cycle_ms != null && d.cycle_ms < 60e3) ? null : at - ms + REST;
  };
  /* HOW FAR A RESTING DRIVER IS TOWARD THE EIGHT HOURS: the continuous rest,
     or, for one in the sleeper whom samsara-now finds part way through a
     split, the earlier sleeper period and this one together where they come
     to more, as `{ ms, earlier, now }`. A split's second period counts only
     once it reaches two hours, `SPLIT_MIN`, so until then the rest is shown
     as it stands. */
  const SPLIT_MIN = 2 * HOUR;
  const restProgress = (d, at = Date.now()) => {
    const ms = restElapsed(d, at);
    const since = d?.duty === 'sleeper' && d.berth_since ? Date.parse(d.berth_since) : NaN;
    const now = Number.isFinite(since) && since <= at ? at - since : null;
    if (now != null && now >= SPLIT_MIN && d.split_ms > 0 && d.split_ms + now > (ms ?? 0)) return { ms: d.split_ms + now, earlier: d.split_ms, now };
    return { ms, earlier: null, now: null };
  };
  const share = (ms, total) => Math.round(Math.min(1, Math.max(0, ms / total)) * 1000) / 10;
  // A passenger carrier's driver may drive ten hours, so a full ring is ten.
  const DRIVE = 10 * HOUR;
  // Idling this long is worth a look; a normal wait at a pickup is shorter.
  const IDLE_MS = 30 * 60e3;
  const hours = ms => `${Math.floor(ms / HOUR)}:${String(Math.floor((ms % HOUR) / 60e3)).padStart(2, '0')}`;
  // Rest elapsed comes from the duty logs; remaining availability comes from Samsara's clocks.
  const spell = ms => {
    const min = Math.floor(ms / 60e3);
    return min < 60 ? `${min}m` : `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;
  };
  const restWords = d => {
    const { ms, earlier, now } = restProgress(d);
    return ms == null ? null : earlier != null ? `Split rest ${spell(earlier)} + ${spell(now)}` : `Rested ${spell(ms)}`;
  };
  // A rest's tooltip: what it is made of, against the eight hours.
  const restTitle = ({ ms, earlier, now }) => (earlier == null
    ? `${hours(ms)} continuous rest / 8:00 reference`
    : `${hours(earlier)} earlier in the sleeper + ${hours(now)} now, ${hours(ms)} of a split rest / 8:00 reference`);
  const words = d => [DUTY[d.duty]?.word ?? 'Status unknown', restWords(d),
    d.left_ms != null ? `${hours(d.left_ms)} driving left` : null, d.wheel ? 'at the wheel' : null].filter(Boolean).join(' · ');
  const short = name => {
    const parts = String(name).trim().split(/\s+/);
    return parts.length > 1 ? `${parts[0]} ${parts.at(-1)[0]}.` : parts[0];
  };
  /* A duty's mark, as the live card draws a driver's; given the hours left,
     ringed by them, the ring's share set as a custom property app.css
     draws. */
  const mark = (duty, left, press = false) => {
    const m = el(press ? 'button' : 'span', `scheduler-crew__duty scheduler-crew__duty--${duty}`);
    const status = DUTY[duty] ?? DUTY.unknown;
    m.dataset.tone = status.tone;
    if (press) m.type = 'button'; else m.setAttribute('role', 'img');
    m.setAttribute('aria-label', status.word);
    m.appendChild(svgUse(status.icon, '16', status.box ?? '0 0 16 16'));
    if (left != null) {
      m.classList.add('scheduler-crew__duty--ring');
      if (left < LOW) m.classList.add('scheduler-crew__duty--low');
      m.style.setProperty('--scheduler-left', `${Math.round(Math.min(1, left / DRIVE) * 100)}%`);
    }
    return m;
  };
  // How long since an instant, "12m", "3h" or "2d".
  const ago = at => {
    const min = Math.max(0, Math.floor((Date.now() - Date.parse(at)) / 60e3));
    return min < 60 ? `${min}m` : min < 48 * 60 ? `${Math.floor(min / 60)}h` : `${Math.floor(min / 1440)}d`;
  };
  /* WHAT SAMSARA HAS A DRIVER DOING while the bus is out, after their
     name: Samsara's letters on a square, told from an answer's circle by
     its shape, its full word in its tooltip. A duty whose hours clock runs
     is solid, its letters in dark ink, in the status colours the answers
     wear: driving, on duty and yard move, which counts as on duty, orange,
     not green, as the bar is green while the bus is out, and the sleeper
     berth blue, as the status purple is too dark on it. One that uses no
     hours, off duty and personal conveyance, which counts as off, is the
     light text's white, as is the ? of a driver Samsara gives no duty for,
     as when their app is not logged in; a red ? is a driver Samsara does not
     have, their name matching none of its drivers. A driver logged into the bus has the bus's word for them,
     and one not logged in, as at a rest stop, their own duty, as the
     Drivers list has it. */
  const STATES = {
    driving: { href: '#r-duty--driving', badge: 'orange' },
    on: { href: '#r-duty--on', badge: 'orange' },
    yard: { href: '#r-duty--yard', badge: 'orange' },
    sleeper: { href: '#r-duty--sleeper', badge: 'blue' },
    off: { href: '#r-duty--off', badge: 'light' },
    personal: { href: '#r-duty--personal', badge: 'light' },
    unknown: { href: '#r-duty--none', badge: 'light' },
    none: { href: '#r-duty--none', badge: 'red', word: 'Not in Samsara' },
  };
  const stateOf = d => (!d ? 'none' : d.wheel ? 'driving' : STATES[d.duty] && d.duty !== 'none' ? d.duty : 'unknown');
  const stateWord = key => STATES[key].word ?? DUTY[key].word;
  function stateEl(key, tone = null) {
    const mark = window.SchedulerBar.stateMark(tone ? { ...STATES[key], badge: tone.badge } : STATES[key], tone?.word ?? stateWord(key));
    mark.dataset.duty = key;
    return mark;
  }
  /* A driver Samsara has in another bus, Carbon's yellow warning circle, and
     one in another of the buses they ride, its circle with an arrow in status
     gray, before the name where a seat's mark stands. */
  const AWAY = { href: '#i-warning--filled', badge: 'yellow' };
  const RIDING = { href: '#i-next--filled', badge: 'gray' };
  /* A seat's mark as `seat` draws it, or with none as bar.js drew it: the
     mark it had is kept on it meanwhile, and one it had not is taken away. */
  function markTo(item, seat) {
    let m = item.querySelector(':scope > .scheduler-crew__mark');
    const was = m?.dataset.was ? JSON.parse(m.dataset.was) : null;
    if (!seat) {
      if (!was) return;
      if (was.added) { m.remove(); return; }
      const svg = m.querySelector('svg');
      window.SchedulerBar.glyphTo(svg, was.href);
      delete svg.dataset.badge;
      if (was.badge) svg.dataset.badge = was.badge;
      m.setAttribute('aria-label', was.label);
      delete m.dataset.was;
      return;
    }
    if (!m) {
      m = el('span', 'scheduler-crew__mark');
      m.setAttribute('role', 'img');
      m.appendChild(svgUse(seat.href, '16', '0 0 32 32'));
      m.dataset.was = JSON.stringify({ added: true });
      item.insertBefore(m, item.querySelector(':scope > .scheduler-crew__name'));
    } else if (!was) {
      const svg = m.querySelector('svg');
      m.dataset.was = JSON.stringify({ href: svg.querySelector('use').getAttribute('href'), badge: svg.dataset.badge ?? null,
        label: m.getAttribute('aria-label') ?? '' });
    }
    const svg = m.querySelector('svg');
    window.SchedulerBar.glyphTo(svg, seat.href);
    delete svg.dataset.badge;
    if (seat.badge) svg.dataset.badge = seat.badge;
    m.setAttribute('aria-label', seat.word);
  }
  /* A seat with someone in it, while the bus is out, says after the name
     what Samsara has them doing, a red ? while it has them signed out, and
     the outline check once the bus is `home` at its yard, in the place of
     bar.js's answer, which waits hidden till the bus is not; a driver
     in the wrong bus wears the yellow ! before the name, and one in another
     of the buses they ride the arrow. Its words, for the crew tip and a seat
     button's name, say both, and go back to bar.js's once the bus is in. */
  /* A driver's pre-trip inspection of the bus today, as a seat's words say
     it: `Pre-trip 5:12a`, or `No pre-trip yet`. */
  const OFFICE_TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' });
  function preTripOf(bus, id, now = Date.now()) {
    const today = OFFICE_TODAY.format(now);
    const done = (bus?.inspections ?? []).find(i => i.kind === 'pre' && i.driver_id === id && OFFICE_TODAY.format(Date.parse(i.at)) === today);
    return done ? `Pre-trip ${window.SchedulerLiveTrip.clock(Date.parse(done.at))}` : 'No pre-trip yet';
  }
  /* A SEAT'S SQUARE TAKES A TONE OF ITS OWN where the driver's state says
     more than their duty: red while Samsara counts them over hours, and the
     rest blue SB wears while they have rested less than eight hours, with
     when the eight hours end. */
  function dutyOf(d, key, at = Date.now()) {
    if (d?.over_ms > 0) return { badge: 'red', word: `${stateWord(key)}, over hours by ${hours(d.over_ms)}` };
    const rest = restElapsed(d, at);
    if (rest != null && rest < REST) {
      return { badge: 'blue', word: `${stateWord(key)}, resting to ${window.SchedulerLiveTrip.clock(Date.parse(d.rest_since) + REST)}` };
    }
    return null;
  }

  // A seat taken off the bar, or put back, with the join beside it.
  function seatGone(item, gone) {
    item.hidden = gone;
    const join = [item.previousElementSibling, item.nextElementSibling].find(n => n?.classList.contains('scheduler-bar__join'));
    if (join) join.hidden = gone;
  }

  function crewOn(item, bus, d, elsewhere, riding = null, home = false, readyWords = null) {
    const on = (!!bus || home) && !!item.dataset.driverId;
    item.querySelector(':scope > .scheduler-crew__state[data-duty]')?.remove();
    const answer = item.querySelector(':scope > .scheduler-crew__state');
    if (answer) answer.hidden = on;
    if (!on) {
      markTo(item, null);
      if (item.dataset.wasSaid != null) {
        item.dataset.said = item.dataset.wasSaid;
        delete item.dataset.wasSaid;
        if (item.dataset.wasLabel) item.setAttribute('aria-label', item.dataset.wasLabel);
        delete item.dataset.wasLabel;
      }
      return;
    }
    const where = home ? null : elsewhere ? `In ${elsewhere.bus}` : riding ? `In ${riding.bus}` : null;
    markTo(item, home ? null : elsewhere ? { ...AWAY, word: where } : riding ? { ...RIDING, word: where } : null);
    const state = home ? window.SchedulerBar.doneMark() : stateEl(stateOf(d), dutyOf(d, stateOf(d)));
    if (home) state.dataset.duty = 'done';
    item.appendChild(state);
    if (item.dataset.wasSaid == null) {
      item.dataset.wasSaid = item.dataset.said ?? '';
      if (item.hasAttribute('aria-label')) item.dataset.wasLabel = item.getAttribute('aria-label');
    }
    const words = [where, state.title, readyWords].filter(Boolean);
    item.dataset.said = [item.dataset.wasSaid, ...words].join(' · ');
    if (item.dataset.wasLabel) item.setAttribute('aria-label', [item.dataset.wasLabel, ...words].join(' · '));
  }

  // A full rest meter is a completed reference period, not a reset of every HOS clock.
  function restMeter(d, at = Date.now()) {
    const rest = restProgress(d, at);
    const { ms } = rest;
    const meter = el('span', `scheduler-crew__rest${ms == null ? ' scheduler-crew__rest--unknown' : ''}`);
    meter.setAttribute('role', ms == null ? 'img' : 'meter');
    meter.setAttribute('aria-label', ms == null ? 'Rest duration unknown' : rest.earlier == null ? 'Continuous rest progress' : 'Split rest progress');
    if (ms != null) {
      meter.setAttribute('aria-valuemin', '0');
      meter.setAttribute('aria-valuemax', '8');
      meter.setAttribute('aria-valuenow', String(Math.min(8, ms / HOUR)));
      meter.setAttribute('aria-valuetext', `${restTitle(rest)}; check HOS clocks for availability`);
    }
    meter.style.setProperty('--scheduler-rest', `${ms == null ? 0 : share(ms, REST)}%`);
    // Where a split's earlier period ends, for app.css's 1px gap between the two.
    if (rest.earlier != null) {
      meter.dataset.split = '';
      meter.style.setProperty('--scheduler-rest-split', `${share(rest.earlier, REST)}%`);
    }
    meter.title = ms == null ? 'Rest duration unknown' : restTitle(rest);
    return meter;
  }

  /* How late the bus is to the spot, in minutes, or 0: the one lateness the
     office acts on, while the spot is the stop the bus is heading for. */
  const lateOf = next => (!next.at && next.late > 0 && next.stop?.type === 'pickup' ? next.late : 0);
  /* A TRIP IN PROGRESS IS GREEN, whatever its own colour, while the bus is
     out on it; its own colour waits in `data-hue-held` and comes back then. */
  const HUES = ['blue', 'red', 'teal', 'green', 'purple', 'amber'].map(h => `scheduler-bar--${h}`);
  function liveHue(bar, on) {
    const held = bar.dataset.hueHeld;
    if (on && held == null) {
      const own = HUES.find(c => bar.classList.contains(c)) ?? '';
      bar.dataset.hueHeld = own;
      if (own) bar.classList.remove(own);
      bar.classList.add('scheduler-bar--green');
    } else if (!on && held != null) {
      bar.classList.remove('scheduler-bar--green');
      if (held) bar.classList.add(held);
      delete bar.dataset.hueHeld;
    }
  }

  // What a screen reader hears after a trip out's destination, as its green is not read.
  const progressEl = planned => el('span', 'rux--visually-hidden scheduler-bar__progress', planned ? 'In progress by its plan' : 'In progress');

  /* How late the bus is, after the times: `12m late` to the spot, or `Not
     out 12m` for a bus still at the yard past its yard-out. */
  function lateTo(bar, words) {
    const had = bar.querySelector(':scope > .scheduler-bar__times > .scheduler-bar__late');
    if ((had?.textContent ?? '') === words) return;
    had?.remove();
    if (!words) return;
    bar.querySelector(':scope > .scheduler-bar__times > .scheduler-bar__at')?.after(el('span', 'scheduler-bar__late', words));
  }
  // When the leg is due out of the yard, as an instant.
  const plannedOut = bar => Number(bar.dataset.roadFrom) + Road.MARGIN;
  // Whole minutes a bus still at the yard is past its yard-out, once that is more than LATE_MIN, or 0.
  const notOutBy = (bar, now) => {
    const min = bar.dataset.roadFrom ? Math.floor((now - plannedOut(bar)) / 60e3) : 0;
    return min > Road.LATE_MIN ? min : 0;
  };

  /* THE TIMES WHILE THE BUS IS OUT ARE WHAT HAPPENED: the yard-out it was
     seen leaving at, `departed`, in place of the planned one, with its day
     before it when that was not today, `Sun 6:46a`, and `Back not set` in
     place of a yard-back the trip does not have. `asks`, `Is 897 back?`, stands
     there instead as a button, out or not, where road.js's asksBack says to
     ask, which data.js opens Mark as back from. bar.js's own times wait
     hidden beside them and come back when neither holds.

     ONCE THE BUS'S STOPS ARE KNOWN THE TIMES SAY WHAT COMES NEXT, `phase`,
     live-trip.js's words for where the bus is on its leg, in place of the
     yard-out, which is over: `To San Antonio ~2:40p · back 6:00p`, or
     `At San Antonio · back 6:00p` while it stands at a stop, the stop by
     its town and its name in the title. A parked bus says `Leaves 8:30a ·
     to San Antonio` or `Stopped · to San Antonio`, with no arrival. The dot and
     `back` are written inside the yard-back's own part, so the two leave
     together where a day is too narrow for both, after the stop's name has
     given way in an ellipsis, as app.css has it. When it left the yard is
     in its title too. */
  const OFFICE_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' });
  const OFFICE_WEEKDAY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short' });
  const dotEl = words => { const dot = el('span', 'scheduler-bar__dash', words); dot.dataset.live = ''; return dot; };
  function timesTo(bar, out, departed, asks, phase = null, now = Date.now()) {
    const at = bar.querySelector(':scope > .scheduler-bar__times > .scheduler-bar__at');
    if (!at) return;
    const next = out && phase?.title ? `${phase.title}|${phase.place}|${phase.detail}` : '';
    const key = out || asks ? `${departed ?? ''}:${bar.dataset.back ? '' : asks ?? 'unset'}:${OFFICE_DAY.format(now)}:${next}` : '';
    if ((at.dataset.live ?? '') === key) return;
    for (const n of at.querySelectorAll('[data-live]')) n.remove();
    const [outAt, backAt] = at.querySelectorAll(':scope > .scheduler-bar__when');
    const dash = at.querySelector(':scope > .scheduler-bar__dash');
    for (const n of [outAt, backAt, dash]) if (n) n.hidden = false;
    if (key) at.dataset.live = key; else delete at.dataset.live;
    at.toggleAttribute('data-next', !!next);
    if (!key) return;
    const left = departed != null ? `Left the yard ${OFFICE_WEEKDAY.format(departed)} ${window.SchedulerLiveTrip.clock(departed)}` : '';
    if (next && outAt) {
      const what = el('span', 'scheduler-bar__when scheduler-bar__next');
      what.dataset.live = '';
      what.append(el('span', 'scheduler-bar__next-name', phase.title));
      if (phase.detail) {
        const eta = el('span', 'scheduler-bar__next-eta', '\u00a0');
        eta.append(window.SchedulerBar.clockEl(phase.detail));
        what.append(eta);
      }
      what.title = [left, `${phase.place}${phase.detail ? `, about ${phase.detail.replace(/^~/, '')}` : ''}`].filter(Boolean).join('. ');
      outAt.hidden = true;
      at.insertBefore(what, outAt);
      // The dash between two times gives way to a dot, and a yard-back to come says it is one.
      if (dash) dash.hidden = true;
      if (bar.dataset.back && backAt) backAt.prepend(dotEl('\u00a0\u00b7\u00a0back\u00a0'));
    } else if (departed != null && outAt) {
      const when = el('span', 'scheduler-bar__when');
      when.dataset.live = '';
      if (OFFICE_DAY.format(departed) !== OFFICE_DAY.format(now)) when.append(`${OFFICE_WEEKDAY.format(departed)} `);
      when.append(window.SchedulerBar.clockEl(window.SchedulerLiveTrip.clock(departed)));
      when.title = left;
      outAt.hidden = true;
      at.insertBefore(when, outAt);
    }
    if (!bar.dataset.back && backAt) {
      const unset = el(asks ? 'button' : 'span', `scheduler-bar__when scheduler-bar__${asks ? 'ask' : 'unset'}`, asks ?? 'Back not set');
      if (asks) { unset.type = 'button'; unset.dataset.backAsk = ''; }
      unset.dataset.live = '';
      backAt.hidden = true;
      // After what comes next it keeps its dot with it, as a yard-back does.
      const part = next ? el('span', 'scheduler-bar__when') : unset;
      if (next) { part.dataset.live = ''; part.append(dotEl('\u00a0\u00b7\u00a0'), unset); }
      backAt.after(part);
    }
  }
  /* A trip is back on the clock, close-out.js's, but its bar is back when its
     bus is: it keeps its colour while Samsara has the bus out, past the
     planned return too, and gives it up once the bus reaches its yard
     return, before the planned return too. */
  function backTo(bar, out, home) {
    if (home) bar.classList.add('scheduler-bar--back');
    else if (out && bar.classList.contains('scheduler-bar--back')) {
      bar.classList.remove('scheduler-bar--back');
      bar.dataset.backHeld = '';
    } else if (!out && bar.dataset.backHeld != null) {
      bar.classList.add('scheduler-bar--back');
      delete bar.dataset.backHeld;
    }
  }

  function draw(bar, bus, live = {}) {
    /* A bar back on the clock whose bus's path has not come yet, as in the
       moment after the page loads, may be at the yard or still out: it stays
       as bar.js drew it, its seats too, until the path says which. */
    if (bus && !live.next && live.stops?.length && bar.classList.contains('scheduler-bar--back') && bar.dataset.backHeld == null) bus = null;
    const next = bus ? live.next ?? null : null;
    const said = bus ? live.said ?? { warnings: [], phase: null } : null;
    // The stops `next` reads the bus on, whose indexes `where` counts.
    const stops = bus ? next?.stops ?? [] : [];
    const home = !!bus && !!live.home;
    const out = !!bus && !home;
    /* GREEN IS SEEN OUT, road.js's seenOut as data.js reads it: a bus
       watched on its leg but still at the yard keeps the bar's own colour. */
    const seen = out && !!live.seen;
    /* A VEHICLE WITH NO TRACKER IS GREEN BY ITS PLAN, `live.planned`, from
       its yard-out to its yard-back; its times stay the plan's, which is all
       that is known, and its tile says No GPS. */
    const planned = !bus && !!live.planned;
    const going = seen || planned;
    /* Where the bus is on its leg is known once the board has its path, and
       only then do the words move to today and a bar on the clock come
       back, so a bar changes once, never there and back as the answers come. */
    const known = !!stops.length;
    // The day the rows stand on, counted from the bar's first: today while out.
    if (going && live.day > 0) bar.style.setProperty('--scheduler-today', live.day);
    else bar.style.removeProperty('--scheduler-today');
    // The seats stand for that day: a relief whose day it is in the head beside the driver.
    window.SchedulerBar.standCrew(bar, going && live.day > 0 ? live.day : 0);
    if (!bus || known) backTo(bar, out, home);
    /* `data-progress` is how late the bus is to the spot while the trip is in
       progress, `0` on time, and absent while it is not. */
    const progress = seen ? String(known ? lateOf(next) : 0) : planned ? '0' : '';
    if ((bar.dataset.progress ?? '') !== progress) {
      bar.querySelector(':scope > .scheduler-bar__dest .scheduler-bar__progress')?.remove();
      if (progress) bar.querySelector(':scope > .scheduler-bar__dest > :first-child')?.after(progressEl(planned));
      liveHue(bar, !!progress);
      if (progress) bar.dataset.progress = progress; else delete bar.dataset.progress;
    }
    const now = Date.now();
    // Not out is for a bus never seen leaving, not one back at the yard early.
    const notOut = out && !seen && live.departed == null ? notOutBy(bar, now) : 0;
    // `data-not-out`, the minutes, which data.js marks the bus's tile with.
    if (notOut) bar.dataset.notOut = String(notOut); else delete bar.dataset.notOut;
    const span = min => (min < 60 ? `${min}m` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}m`);
    lateTo(bar, Number(progress) ? `${progress}m late` : notOut ? `Not out ${span(notOut)}` : '');
    timesTo(bar, seen, seen ? live.departed ?? null : null, live.asks ?? null, seen && known ? said.phase : null, now);
    // Every seat, the head's and each relief's standing on their own day.
    const crew = [...bar.querySelectorAll(':scope > .scheduler-bar__drivers > .scheduler-bar__crew > .scheduler-crew')];
    /* What the board knows of the bus, `data-road`, which data.js reads for
       the phone's trip screen, which it redraws when this changes. */
    const own = id => bus?.drivers.find(d => d.driver_id && d.driver_id === id) ?? live.driverOf?.(id) ?? null;
    /* A relief at start drives from the yard to the stop they hand the bus
       over at, so once the bus reaches it their part is done, the outline
       check as every seat's is once the bus is home. */
    const reached = known ? next?.where?.reached ?? -1 : -1;
    const handedOff = item => {
      const at = item.dataset.handoff ? stops.findIndex(s => s.key === item.dataset.handoff) : -1;
      return at >= 0 && at <= reached;
    };
    /* WHAT THE TRIP'S ALERT TAKES FROM THE ROAD, which data.js hands bar.js:
       `data-handed-off`, the handover stops the bus has passed, once its
       path says where it is, so an empty relief seat whose stretch is done
       asks for nobody; and `data-hours`, Short on hours' words while the
       crew cannot drive the bus to its next rest. */
    if (out && known) bar.dataset.handedOff = crew.filter(handedOff).map(item => item.dataset.handoff).join(' ');
    else delete bar.dataset.handedOff;
    const short = out ? said.warnings.find(w => w.kind === 'shortOnHours') ?? null : null;
    if (short) bar.dataset.hours = short.detail; else delete bar.dataset.hours;
    const key = bus ? JSON.stringify([bus.engine, bus.engine_at && ago(bus.engine_at), bus.mph, bus.heading, bus.place,
      bus.fault, bus.faults, bus.seen && ago(bus.seen), bus.drivers,
      crew.map(item => { const d = own(item.dataset.driverId); return d && [d.duty, d.wheel, d.over_ms > 0, d.rest_since]; }),
      seen, (bus.inspections ?? []).map(i => [i.kind, i.at, i.driver_id]),
      next?.stop?.key, next?.at, next?.arrival, next?.late, said.warnings.map(w => w.detail), said.phase, said.riding,
      overBy(bar, Date.now()), bus.drivers.some(resting) ? Math.floor(Date.now() / 60e3) : null, home, crew.map(handedOff)]) : '';
    if ((bar.dataset.road ?? '') === key) return;
    if (key) bar.dataset.road = key; else delete bar.dataset.road;
    bar.classList.toggle('scheduler-bar--road', !!bus);
    const away = said?.warnings.find(w => w.kind === 'wrongBus') ?? null;
    // A bus back at the yard has finished its trip, and every seat says so, as bar.js's do once the clock says it.
    /* BEFORE THE BUS IS SEEN OUT, from READY_MS before its yard-out, a
       seat says whether its driver is ready: their duty once Samsara has
       them logged into this bus, else the ?, and in its words their
       pre-trip inspection of it today. */
    const ready = out && !seen;
    for (const item of crew) {
      const id = item.dataset.driverId;
      // An empty relief seat whose handover stop the bus has passed asks for nobody now, and leaves the bar.
      if (!id && item.dataset.handoff != null) seatGone(item, out && handedOff(item));
      const inBus = bus?.drivers.find(d => d.driver_id && d.driver_id === id) ?? null;
      const d = ready ? inBus ?? (own(id) ? { ...own(id), duty: 'unknown', wheel: false } : null) : own(id);
      crewOn(item, out ? bus : null, d, away && away.driver === id ? away : null,
        said?.riding?.find(r => r.driver === id) ?? null, home || handedOff(item), ready ? preTripOf(bus, id) : null);
    }
  }

  const VEHICLE_STATES = {
    moving: { word: 'Moving' },
    idle: { word: 'Idling' },
    on: { word: 'Engine on' },
    off: { word: 'Engine off' },
    unknown: { word: 'Unknown' },
  };
  // Movement is the fresh GPS speed, independent of engine and driver duty.
  const vehicleState = bus => bus.mph > 0 ? 'moving' : bus.engine === 'idle' ? 'idle'
    : bus.engine === 'on' ? 'on' : bus.engine === 'off' ? 'off' : 'unknown';

  // When the leg is due back at the yard, as an instant.
  const plannedBack = bar => Number(bar.dataset.roadTo) - Road.MARGIN;
  // Whole minutes past the planned return, or 0.
  const overBy = (bar, now) => (bar.dataset.roadTo ? Math.max(0, Math.floor((now - plannedBack(bar)) / 60e3)) : 0);

  window.SchedulerRoadBar = { draw, STATES, stateEl, AWAY, RIDING, HOUR, LOW, DUTY, REST, DRIVE, resting, restElapsed, readyAt, restMeter, VEHICLE_STATES, vehicleState, IDLE_MS, hours, mark, ago, short, words, restWords, restProgress };
})();
