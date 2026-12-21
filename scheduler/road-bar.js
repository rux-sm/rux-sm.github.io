/* ==========================================================================
   Rux Scheduler — ROAD BAR, a bar while its bus is out on its trip
   --------------------------------------------------------------------------
   While a bus is out on its trip, its bar is drawn as any bar is, with its
   words on today until the bus is back at the yard, and
   a green In progress tag at its destination row's end, whose dot breathes,
   so a trip out is told from one waiting at a glance, and the bar green.
   "12m late" follows the times in yellow while the bus is late to the
   spot. Each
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
   from the bar's first day, and `said`, live-trip.js's
   `{ warnings, phase, riding }` for it. data.js draws the board's out bars with it, and components.html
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
  const resting = d => ['sleeper', 'off'].includes(d?.duty);
  const restElapsed = (d, at = Date.now()) => {
    const since = resting(d) && d.rest_since ? Date.parse(d.rest_since) : NaN;
    return Number.isFinite(since) && since <= at ? at - since : null;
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
     name: Samsara's letters in dark ink on a square, told from an answer's
     circle by its shape, its full word in its tooltip, in the status
     colours the answers wear. The bar is green while the bus is out, so
     working is orange, not green, the sleeper berth blue, as the status
     purple is too dark on it, and resting grey. A driver logged into the bus has the bus's
     word for them, and one not logged in, as at a rest stop, their own
     duty, as the Drivers list has it. Yard move and personal conveyance
     take the colour of the duty they count as; a grey ? is a driver Samsara
     gives no duty for, as when their app is not logged in, and a red one a
     driver Samsara does not have, their name matching none of its drivers. */
  const STATES = {
    driving: { href: '#r-duty--driving', badge: 'orange' },
    on: { href: '#r-duty--on', badge: 'orange' },
    yard: { href: '#r-duty--yard', badge: 'orange' },
    sleeper: { href: '#r-duty--sleeper', badge: 'blue' },
    off: { href: '#r-duty--off', badge: 'gray' },
    personal: { href: '#r-duty--personal', badge: 'gray' },
    unknown: { href: '#r-duty--none', badge: 'gray' },
    none: { href: '#r-duty--none', badge: 'red', word: 'Not in Samsara' },
  };
  const stateOf = d => (!d ? 'none' : d.wheel ? 'driving' : STATES[d.duty] && d.duty !== 'none' ? d.duty : 'unknown');
  const stateWord = key => STATES[key].word ?? DUTY[key].word;
  function stateEl(key) {
    const mark = window.SchedulerBar.stateMark(STATES[key], stateWord(key));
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
  function crewOn(item, bus, d, elsewhere, riding = null, home = false) {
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
    const state = home ? window.SchedulerBar.doneMark() : stateEl(stateOf(d));
    if (home) state.dataset.duty = 'done';
    item.appendChild(state);
    if (item.dataset.wasSaid == null) {
      item.dataset.wasSaid = item.dataset.said ?? '';
      if (item.hasAttribute('aria-label')) item.dataset.wasLabel = item.getAttribute('aria-label');
    }
    const words = [where, state.title].filter(Boolean);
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
  // The tag a trip out wears at its destination row's end.
  /* A TRIP IN PROGRESS IS GREEN, whatever its own colour, from the moment its
     In progress tag shows to the moment it goes; its own colour waits in
     `data-hue-held` and comes back then. */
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

  function progressEl() {
    const tag = el('span', 'rux--tag rux--tag--sm rux--layout--size-sm scheduler-bar__progress');
    tag.append(el('span', 'scheduler-bar__progress-dot'), el('span', 'rux--tag__label', 'In progress'));
    return tag;
  }

  /* How late the bus is to the spot, after the times on a board's bar and
     after the destination on a phone's, which has no room on its times
     line; app.css shows the one the board has room for. */
  function lateTo(bar, late) {
    for (const n of bar.querySelectorAll(':scope > .scheduler-bar__row > .scheduler-bar__late')) n.remove();
    if (!late) return;
    const words = `${late}m late`;
    bar.querySelector(':scope > .scheduler-bar__times > .scheduler-bar__at')?.after(el('span', 'scheduler-bar__late', words));
    bar.querySelector(':scope > .scheduler-bar__dest > :first-child')?.after(el('span', 'scheduler-bar__late', words));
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
    /* A bus that has reached its yard return is back, though Samsara may
       count it out a while longer as it parks: its bar is drawn as one back. */
    // The stops `next` reads the bus on, whose indexes `where` counts.
    const stops = bus ? next?.stops ?? [] : [];
    const home = !!stops.length && next?.where?.reached === stops.length - 1;
    const out = !!bus && !home;
    /* Where the bus is on its leg is known once the board has its path, and
       only then do the words move to today and the colour follow the bus,
       so a bar changes once, never there and back as the answers come. */
    const known = !!stops.length;
    // The day the rows stand on, counted from the bar's first: today while out.
    if (out && known && live.day > 0) bar.style.setProperty('--scheduler-today', live.day);
    else bar.style.removeProperty('--scheduler-today');
    if (!bus || known) backTo(bar, out, home);
    /* `data-progress` is how late the bus is to the spot while the trip is in
       progress, `0` on time, and absent while it is not. */
    const progress = out && known ? String(lateOf(next)) : '';
    if ((bar.dataset.progress ?? '') !== progress) {
      bar.querySelector(':scope > .scheduler-bar__dest .scheduler-bar__progress')?.remove();
      if (progress) bar.querySelector(':scope > .scheduler-bar__dest > .scheduler-bar__end')?.appendChild(progressEl());
      liveHue(bar, !!progress);
      lateTo(bar, Number(progress) || 0);
      if (progress) bar.dataset.progress = progress; else delete bar.dataset.progress;
    }
    const crewBox = bar.querySelector(':scope > .scheduler-bar__drivers > .scheduler-bar__crew');
    const crew = crewBox ? [...crewBox.querySelectorAll(':scope > .scheduler-crew')] : [];
    /* What the board knows of the bus, `data-road`, which data.js reads for
       the phone's half sheet, which it redraws when this changes. */
    const own = id => bus?.drivers.find(d => d.driver_id && d.driver_id === id) ?? live.driverOf?.(id) ?? null;
    /* A relief at start drives from the yard to the stop they hand the bus
       over at, so once the bus reaches it their part is done, the outline
       check as every seat's is once the bus is home. */
    const reached = known ? next?.where?.reached ?? -1 : -1;
    const handedOff = item => {
      const at = item.dataset.handoff ? stops.findIndex(s => s.key === item.dataset.handoff) : -1;
      return at >= 0 && at <= reached;
    };
    const key = bus ? JSON.stringify([bus.engine, bus.engine_at && ago(bus.engine_at), bus.mph, bus.heading, bus.place,
      bus.fault, bus.faults, bus.seen && ago(bus.seen), bus.drivers,
      crew.map(item => { const d = own(item.dataset.driverId); return d && [d.duty, d.wheel]; }),
      next?.stop?.key, next?.at, next?.arrival, next?.late, said.warnings.map(w => w.detail), said.phase, said.riding,
      overBy(bar, Date.now()), bus.drivers.some(resting) ? Math.floor(Date.now() / 60e3) : null, home, crew.map(handedOff)]) : '';
    if ((bar.dataset.road ?? '') === key) return;
    if (key) bar.dataset.road = key; else delete bar.dataset.road;
    bar.classList.toggle('scheduler-bar--road', !!bus);
    const away = said?.warnings.find(w => w.kind === 'wrongBus') ?? null;
    // A bus back at the yard has finished its trip, and every seat says so, as bar.js's do once the clock says it.
    for (const item of crew) {
      const id = item.dataset.driverId;
      crewOn(item, out ? bus : null, own(id), away && away.driver === id ? away : null,
        said?.riding?.find(r => r.driver === id) ?? null, home || handedOff(item));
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

  window.SchedulerRoadBar = { draw, STATES, stateEl, AWAY, RIDING, HOUR, LOW, DUTY, REST, DRIVE, restElapsed, restMeter, VEHICLE_STATES, vehicleState, IDLE_MS, hours, mark, ago, short, words, restWords, restProgress };
})();
