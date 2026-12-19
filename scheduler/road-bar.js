/* ==========================================================================
   Rux Scheduler — ROAD BAR, a bar while its bus is out on its trip
   --------------------------------------------------------------------------
   While a bus is out on its trip, its bar is drawn as any bar is, and each
   driver's seat says what Samsara has them doing: its duty in place of
   their answer, a symbol in a status disc, or the question mark while
   Samsara has them signed out. A driver Samsara has in another bus wears
   a yellow ! cut out of their seat's shape, and a co-driver in another of
   the buses they ride the outline with an arrow. Their hours and their rest are their tile's in
   the driver rail, and the live card says it in full.

   `draw(bar, bus, live)` draws it on a bar bar.js drew, or takes it off
   with no `bus`. `bus` is one bus of samsara-now's answer, and `live` what
   the board worked out around it: `next`, road.js's reading of where the
   bus is on its leg, and `said`, live-trip.js's `{ warnings, phase, riding }`
   for it. data.js draws the board's out bars with it, and components.html
   its samples.

   `HOUR`, `DUTY`, `IDLE_MS`, `hours(ms)`, `mark(duty, left)`,
   `ago(at)`, `short(name)`, `words(driver)`, `restWords(driver)` and
   `restProgress(driver)` are the duty marks, clocks and words the live card
   draws as the bar does. `SEATS`, `AWAY` and `RIDING` are every glyph a
   seat wears while the bus is out, which components.html lays side by side.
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
    unknown: { icon: '#i-unknown--filled', box: '0 0 32 32', word: 'Unknown duty', tone: 'neutral' },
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
  /* EACH DUTY'S SEAT GLYPH, which stands in the answer's place while the bus
     is out: a yard move is work and personal conveyance is off the job. */
  const SEATS = {
    driving: { href: '#r-duty--driving', badge: 'green' },
    on: { href: '#r-duty--on', badge: null },
    yard: { href: '#r-duty--on', badge: null },
    sleeper: { href: '#r-duty--sleeper', badge: 'purple' },
    off: { href: '#r-duty--off', badge: 'gray' },
    personal: { href: '#r-duty--off', badge: 'gray' },
    none: { href: '#r-duty--none', badge: 'gray' },
  };
  const seatOf = d => SEATS[d?.wheel ? 'driving' : d?.duty] ?? SEATS.none;
  /* A driver Samsara has in another bus, Carbon's yellow warning circle, and
     one in another of the buses they ride, its circle with an arrow, each a
     square for a relief as bar.js's `seatMark` swaps it. */
  const AWAY = { href: '#i-warning--filled', badge: 'yellow' };
  const RIDING = { href: '#i-next--outline', badge: null };
  /* A seat's mark as `seat` draws it, or with none as bar.js drew it, which
     is kept on the mark meanwhile. */
  function markTo(item, seat) {
    const m = item.querySelector(':scope > .scheduler-crew__mark');
    const svg = m?.querySelector('svg');
    if (!svg) return;
    const was = m.dataset.was ? JSON.parse(m.dataset.was) : null;
    if (!seat) {
      if (!was) return;
      window.SchedulerBar.glyphTo(svg, was.href);
      delete svg.dataset.badge;
      if (was.badge) svg.dataset.badge = was.badge;
      m.setAttribute('aria-label', was.label);
      item.dataset.said = was.said;
      delete m.dataset.was;
      return;
    }
    const kept = was ?? { href: svg.querySelector('use').getAttribute('href'), badge: svg.dataset.badge ?? null,
      label: m.getAttribute('aria-label') ?? '', said: item.dataset.said ?? '' };
    if (!was) m.dataset.was = JSON.stringify(kept);
    window.SchedulerBar.glyphTo(svg, window.SchedulerBar.seatMark(seat.href, item.dataset.seat));
    delete svg.dataset.badge;
    if (seat.badge) svg.dataset.badge = seat.badge;
    m.setAttribute('aria-label', [kept.label, seat.word].join(' · '));
    item.dataset.said = [kept.said, seat.word].join(' · ');
  }
  /* A seat with someone in it wears its duty, or the question mark while
     Samsara has them signed out; a driver in the wrong bus the yellow !, and
     one in another of the buses they ride the outline with an arrow. */
  function crewOn(item, bus, d, elsewhere, riding = null) {
    markTo(item, !bus || !item.dataset.driverId ? null
      : elsewhere ? { ...AWAY, word: `In ${elsewhere.bus}` }
      : riding ? { ...RIDING, word: `In ${riding.bus}` }
      : { ...seatOf(d), word: d ? (d.wheel ? DUTY.driving : DUTY[d.duty] ?? DUTY.unknown).word : 'Not logged in' });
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

  function draw(bar, bus, live = {}) {
    const next = bus ? live.next ?? null : null;
    const said = bus ? live.said ?? { warnings: [], phase: null } : null;
    const crewBox = bar.querySelector(':scope > .scheduler-bar__drivers > .scheduler-bar__crew');
    const crew = crewBox ? [...crewBox.querySelectorAll(':scope > .scheduler-crew')] : [];
    /* What the board knows of the bus, `data-road`, which data.js reads for
       the phone's half sheet, which it redraws when this changes. */
    const key = bus ? JSON.stringify([bus.engine, bus.engine_at && ago(bus.engine_at), bus.mph, bus.heading, bus.place,
      bus.fault, bus.faults, bus.seen && ago(bus.seen), bus.drivers,
      next?.stop?.key, next?.at, next?.arrival, next?.late, said.warnings.map(w => w.detail), said.phase, said.riding,
      overBy(bar, Date.now()), bus.drivers.some(resting) ? Math.floor(Date.now() / 60e3) : null]) : '';
    if ((bar.dataset.road ?? '') === key) return;
    if (key) bar.dataset.road = key; else delete bar.dataset.road;
    bar.classList.toggle('scheduler-bar--road', !!bus);
    const away = said?.warnings.find(w => w.kind === 'wrongBus') ?? null;
    for (const item of crew) {
      const id = item.dataset.driverId;
      crewOn(item, bus, bus?.drivers.find(d => d.driver_id && d.driver_id === id) ?? null, away && away.driver === id ? away : null,
        said?.riding?.find(r => r.driver === id) ?? null);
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

  window.SchedulerRoadBar = { draw, SEATS, AWAY, RIDING, HOUR, LOW, DUTY, REST, DRIVE, restElapsed, restMeter, VEHICLE_STATES, vehicleState, IDLE_MS, hours, mark, ago, short, words, restWords, restProgress };
})();
