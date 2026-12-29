/* The team chat: one room for the office staff and, beside it, each person's
   own thread with Rux, as two tabs of a header panel on every Scheduler page.

   A message is its text, whether it is urgent, the people it names and the
   records it links to, in one `chat_messages` row; the database stamps who
   sent it, when, and any edit, and a deleted message's row is removed.
   `chat_reads` holds the newest
   message each person has seen and when, so the dot on the header action
   and the faces under the messages are right on every computer. Both tables
   arrive live on the `scheduler-team-chat` channel. A row is the room's
   unless `private_to` names a person, whose thread it then is: the database
   shows it to nobody else, and `chat_reads` keeps that thread's own mark,
   `private_read_id`.

   An urgent message opens the panel on the screen of each person it names,
   or of everyone when it names no one, and leaves the focus where it was.
   Any other new message is a dot on the action and, while no other toast is
   up, a toast; a message that names the person turns the dot urgent.

   RUX, the assistant, answers where it is asked. Someone with a Claude key,
   their own or the company's, has the Rux tab: every message sent there is
   a question to Rux, `to_rux`, in their own thread, with a bar of the key's
   credit left in the head. In the Team tab, @Rux makes the message a
   question the whole room reads. The `scheduler-chat` Edge Function answers
   either as Rux's message, and the database puts the answer where its
   question is. Rux changes nothing by itself: its buttons open a filled-in
   change for the person's Save, add a task, or copy a reply. */
(() => {
  'use strict';

  const account = window.Rux?.account;
  const client = account?.client;
  const header = document.querySelector('.rux--header');
  const globalEl = header?.querySelector('.rux--header__global');
  if (!client?.from || !globalEl) return;

  const PAGE = 100;
  const MAX = 2000;
  const SOUND_KEY = 'scheduler.chat.sound';
  const NOTIFY_KEY = 'scheduler.chat.notify';
  const TAB_KEY = 'scheduler.chat.tab';
  const coarse = window.matchMedia('(pointer: coarse)');

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const svgUse = (href, size = '16') => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', size); svg.setAttribute('height', size);
    svg.setAttribute('viewBox', '0 0 32 32'); svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', href);
    svg.appendChild(use);
    return svg;
  };
  const iconButton = (icon, label, cls = '') => {
    const b = el('button', `rux--btn rux--btn--ghost rux--btn--icon-only rux--layout--size-sm ${cls}`.trim());
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label;
    b.appendChild(svgUse(icon));
    return b;
  };
  const stored = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const store = (key, value) => { try { localStorage.setItem(key, value); } catch { /* the choice lasts the visit */ } };

  /* WHAT A LINK IS. Each kind's icon, the page it opens, and how its label
     is read from the record as it is now. A Missive thread has no record
     here, so it keeps the label it was sent with. */
  // The office's word for a vehicle, and a vehicle named in full; a page without vehicles.js says its type or "Vehicle".
  const vehicleWord = () => window.SchedulerVehicles?.word(1, { capital: true }) ?? 'Vehicle';
  const vehicleName = r => window.SchedulerVehicles?.name(r) ?? `${String(r.type || '').trim() || 'Vehicle'} ${r.number ?? ''}`.trim();
  const KINDS = {
    trip: { icon: '#i-calendar', name: 'Trip' },
    customer: { icon: '#i-building', name: 'Customer', page: 'customers.html' },
    contact: { icon: '#i-user--avatar', name: 'Contact', page: 'contacts.html' },
    driver: { icon: '#i-user', name: 'Driver', page: 'drivers.html' },
    bus: { icon: '#i-bus', get name() { return vehicleWord(); }, page: 'fleet.html' },
    location: { icon: '#i-location', name: 'Location', page: 'locations.html' },
    missive: { icon: '#i-email', name: 'Email thread' },
  };
  const DAY = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  const tripLabel = t => [t.trip_ref, t.destination || 'Trip'].filter(Boolean).join(' ')
    + (t.start_date ? `, ${DAY.format(new Date(`${t.start_date}T12:00`))}` : '');
  const READS = {
    trip: { table: 'trips', cols: 'id,trip_ref,destination,customer,start_date,cancelled_at', label: tripLabel },
    customer: { table: 'customers', cols: 'id,name', label: r => r.name || 'Customer' },
    contact: { table: 'contacts', cols: 'id,name,phone', label: r => r.name || 'Contact' },
    driver: { table: 'drivers', cols: 'id,name,phone,texting_url', label: r => r.name || 'Driver' },
    bus: { table: 'buses', cols: 'id,number,type', label: vehicleName },
    location: { table: 'locations', cols: 'id,name', label: r => r.name || 'Location' },
  };
  const missiveUrl = id => `https://mail.missiveapp.com/#inbox/conversations/${encodeURIComponent(id)}`;
  const hrefOf = (link, record) => {
    if (link.kind === 'missive') return missiveUrl(link.id);
    if (link.kind === 'trip') {
      const date = record?.start_date ?? link.date;
      return `./?trip=${encodeURIComponent(link.id)}${date ? `&date=${encodeURIComponent(date)}` : ''}`;
    }
    return `${KINDS[link.kind].page}?id=${encodeURIComponent(link.id)}`;
  };

  // Records read for links, by `kind:id`: the row, or null when it is gone.
  const records = new Map();
  async function readRecords(links) {
    const wanted = new Map();
    for (const l of links) {
      if (!READS[l.kind] || records.has(`${l.kind}:${l.id}`)) continue;
      if (!wanted.has(l.kind)) wanted.set(l.kind, new Set());
      wanted.get(l.kind).add(l.id);
    }
    // A driver's Text link opens in the office's Google account, which driver-text.js reads.
    const texting = wanted.has('driver') ? window.SchedulerDriverText.init(client) : null;
    await Promise.all([texting, ...[...wanted].map(async ([kind, ids]) => {
      const spec = READS[kind];
      const { data, error } = await client.from(spec.table).select(spec.cols).in('id', [...ids]);
      if (error) return;
      for (const id of ids) records.set(`${kind}:${id}`, null);
      for (const row of data ?? []) records.set(`${kind}:${row.id}`, row);
    })]);
  }

  /* THE STATE. `messages` by id, the room's and this person's thread's alike;
     `reads`, each person's newest read in the room, and `readAt`, when they
     read it; `threadRead`, this person's newest read in their thread; how far
     back each tab has been read; the people a message can name; and what the
     box holds while it is written. */
  let me = null;
  let owner = false;
  const people = new Map();
  const messages = new Map();
  const reads = new Map();
  const readAt = new Map();
  let threadRead = 0;
  const pages = { team: { oldest: Infinity, more: true }, rux: { oldest: Infinity, more: true } };
  // The tab in view. The Rux tab is there only for someone with a key.
  let tab = 'team';
  const tabOf = msg => (msg.private_to ? 'rux' : 'team');
  let channel = null;
  let draft = { links: [], mentions: new Map(), editing: null };
  let sending = false;
  // Rux: its profile, drawn like a person's; the key that pays for this
  // person's questions, null without one; whether the room's next message is
  // to Rux; the questions it is answering.
  let rux = null;
  let ruxKey = null;
  let toRux = false;
  const ruxWaiting = new Set();

  /* THE ACTION AND THE PANEL. The action sits before the Account action and
     is claimed by the shell like any header action, opening the panel that
     its aria-controls names. */
  const action = el('button', 'rux--header__action rux--btn rux--layout--size-lg rux--btn--ghost rux--btn--icon-only scheduler-team-action');
  action.type = 'button';
  action.setAttribute('aria-label', 'Team chat');
  action.setAttribute('aria-expanded', 'false');
  action.setAttribute('aria-controls', 'scheduler-team');
  action.title = 'Team chat';
  action.appendChild(svgUse('#i-chat', '20'));
  const dot = el('span', 'scheduler-team-action__dot');
  dot.hidden = true;
  action.appendChild(dot);
  /* It takes its place at once, unseen until the account is known to be a
     staff member's, so nothing beside it in the header moves when it
     arrives, the Activity line among them; anyone else's is taken out. */
  action.dataset.pending = '';
  globalEl.insertBefore(action, globalEl.querySelector('[aria-controls="rux-account-panel"]'));

  const panel = el('section', 'rux--header-panel scheduler-team');
  panel.id = 'scheduler-team';
  panel.setAttribute('aria-label', 'Team chat');

  /* The head is the first row of what scrolls, Design's `frame-sticky`, so
     the messages pass under it: once they have, it takes its translucent
     surface and its shadow falls on them. It is a bar and, under it for
     someone with the Rux tab, the two tabs. */
  const head = el('div', 'scheduler-team__head frame-sticky frame-translucent');
  const bar = el('div', 'scheduler-team__bar');
  const title = el('h2', 'scheduler-team__title', 'Team chat');
  /* The title leads the head and, after it, people.js's stack of faces: who
     else has the Scheduler open. */
  const lead = el('div', 'scheduler-team__lead');
  lead.append(title);
  if (window.SchedulerPeople?.el) lead.append(window.SchedulerPeople.el);
  /* In the Rux tab, Carbon's small progress bar of the credit left on the
     key that pays. */
  const credit = el('div', 'rux--progress-bar rux--progress-bar--small scheduler-team__credit');
  const creditTrack = el('div', 'rux--progress-bar__track');
  creditTrack.setAttribute('role', 'progressbar');
  creditTrack.setAttribute('aria-valuemin', '0');
  creditTrack.setAttribute('aria-valuemax', '100');
  const creditFill = el('div', 'rux--progress-bar__bar');
  creditTrack.appendChild(creditFill);
  credit.appendChild(creditTrack);
  credit.hidden = true;
  const soundBtn = iconButton('#i-volume--up', 'Sound for urgent messages');
  const notifyBtn = iconButton('#i-notification', 'Notifications');
  const closeBtn = iconButton('#i-close', 'Close team chat');
  bar.append(lead, credit, soundBtn, notifyBtn, closeBtn);
  /* The tabs are a window's tab strip, `scheduler-record-switch`, built as
     Design's contained tabs; each carries a dot while it holds something
     unread. */
  const tabsEl = el('div', 'scheduler-record-switch scheduler-team__tabs');
  tabsEl.id = 'scheduler-team-tabs';
  tabsEl.hidden = true;
  const tabList = el('div', 'rux--tab--list');
  tabList.setAttribute('role', 'tablist');
  tabList.setAttribute('aria-label', 'Chat');
  const tabButtons = {};
  const tabDots = {};
  for (const [which, label] of [['team', 'Team'], ['rux', 'Rux']]) {
    const b = el('button', 'rux--tabs__nav-item rux--tabs__nav-link');
    b.type = 'button';
    b.id = `scheduler-team-tab-${which}`;
    b.setAttribute('role', 'tab');
    b.dataset.tab = which;
    const wrap = el('div', 'rux--tabs__nav-item-label-wrapper');
    const tabDot = el('span', 'scheduler-team__tab-dot');
    tabDot.hidden = true;
    wrap.append(el('span', 'rux--tabs__nav-item-label', label), tabDot);
    b.appendChild(wrap);
    tabList.appendChild(b);
    tabButtons[which] = b;
    tabDots[which] = tabDot;
  }
  const strip = el('div', 'rux--tabs rux--tabs--contained rux--layout--size-sm');
  strip.appendChild(tabList);
  tabsEl.appendChild(strip);
  head.append(bar, tabsEl);

  const list = el('ol', 'scheduler-team__list');
  list.setAttribute('role', 'log');
  list.setAttribute('aria-label', 'Messages');
  const earlier = el('button', 'rux--btn rux--btn--ghost rux--layout--size-sm scheduler-team__earlier', 'Show earlier');
  earlier.type = 'button';
  earlier.hidden = true;
  const scroller = el('div', 'scheduler-team__scroll');
  const EMPTY = {
    team: 'No messages yet. Type @ to name someone, and # to link a trip, a driver, a vehicle or a customer.',
    rux: 'Ask Rux about a trip, a driver, a vehicle or a customer. Only you see what is asked here.',
  };
  const empty = el('p', 'scheduler-team__empty', EMPTY.team);
  empty.hidden = true;
  scroller.append(head, earlier, empty, list);

  const compose = el('form', 'scheduler-team__compose');
  compose.noValidate = true;
  const editingBar = el('div', 'scheduler-team__editing');
  const editingText = el('span', null, 'Editing your message');
  const editingCancel = el('button', 'rux--btn rux--btn--ghost rux--layout--size-sm', 'Cancel');
  editingCancel.type = 'button';
  editingBar.append(editingText, editingCancel);
  editingBar.hidden = true;
  const askingBar = el('div', 'scheduler-team__editing');
  const askingCancel = el('button', 'rux--btn rux--btn--ghost rux--layout--size-sm', 'Cancel');
  askingCancel.type = 'button';
  askingBar.append(el('span', null, 'To Rux, who answers here for everyone'), askingCancel);
  askingBar.hidden = true;
  const chips = el('div', 'scheduler-team__chips');
  chips.hidden = true;
  /* Design's list box menu, a layer up, so each theme dresses it as its
     dropdowns' lists: Carbon's shadow and no line, Rux 100's outline,
     the floating themes' corners. */
  const picker = el('ul', 'rux--list-box__menu rux--layer-two scheduler-team__pick');
  picker.id = 'scheduler-team-pick';
  picker.setAttribute('role', 'listbox');
  picker.setAttribute('aria-label', 'Suggestions');
  picker.hidden = true;
  const boxWrap = el('div', 'rux--text-area__wrapper scheduler-team__box-wrap');
  const box = el('textarea', 'rux--text-area scheduler-team__box');
  box.rows = 1;
  box.maxLength = MAX;
  box.placeholder = 'Message the team';
  box.title = 'Type @ to name someone, # to link a trip, driver, vehicle or customer';
  box.setAttribute('aria-label', 'Message');
  box.setAttribute('aria-controls', picker.id);
  /* Urgent and Send sit inside the box, at its foot and its end, as Carbon's
     chat input carries its send: on one line they are centred in it, and as
     the text grows they stay on its last line. Urgent is a switch that turns
     the box's edge the urgent colour; Send waits for something to send. */
  const fieldTools = el('div', 'scheduler-team__field-tools');
  const urgent = iconButton('#i-caution', 'Urgent', 'scheduler-team__urgent');
  urgent.setAttribute('aria-pressed', 'false');
  let urgentOn = false;
  const setUrgent = on => {
    urgentOn = on;
    urgent.setAttribute('aria-pressed', String(on));
    urgent.title = on ? 'Urgent: on' : 'Urgent';
    boxWrap.toggleAttribute('data-urgent', on);
  };
  urgent.addEventListener('click', () => { setUrgent(!urgentOn); box.focus(); });
  const send = iconButton('#i-send', 'Send', 'scheduler-team__send');
  send.type = 'submit';
  const drawSend = () => { send.disabled = sending || !box.value.trim(); };
  fieldTools.append(urgent, send);
  boxWrap.append(box, fieldTools);
  drawSend();
  compose.append(editingBar, askingBar, chips, picker, boxWrap);

  panel.append(scroller, compose);

  const isOpen = () => panel.classList.contains('rux--header-panel--expanded');
  // A shut panel's controls leave the tab order, as the shell does for its own; of the two tabs only the one in view is in it.
  const tabStops = open => {
    for (const n of panel.querySelectorAll('a, button, input, textarea')) {
      n.tabIndex = open && (n.getAttribute('role') !== 'tab' || n.dataset.tab === tab) ? 0 : -1;
    }
  };

  /* SOUND AND NOTIFICATIONS. The sound is two short notes drawn by the
     browser, so there is no file to load; a browser plays nothing until the
     page has been pressed once, so the player starts on the first press. */
  let audio = null;
  document.addEventListener('pointerdown', () => {
    try { audio ??= new AudioContext(); audio.resume?.(); } catch { /* no sound on this browser */ }
  }, { capture: true });
  const soundOn = () => stored(SOUND_KEY) !== '0';
  function chime() {
    if (!soundOn() || !audio) return;
    try {
      const t = audio.currentTime;
      for (const [freq, at] of [[880, 0], [1175, 0.15]]) {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t + at);
        gain.gain.exponentialRampToValueAtTime(0.18, t + at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.3);
        osc.connect(gain).connect(audio.destination);
        osc.start(t + at);
        osc.stop(t + at + 0.35);
      }
    } catch { /* a sound is a courtesy */ }
  }
  const canNotify = 'Notification' in window;
  const notifyOn = () => canNotify && Notification.permission === 'granted' && stored(NOTIFY_KEY) === '1';
  function drawSwitches() {
    const sound = soundOn();
    soundBtn.setAttribute('aria-pressed', String(sound));
    soundBtn.querySelector('use').setAttribute('href', sound ? '#i-volume--up' : '#i-volume--mute');
    soundBtn.title = sound ? 'Sound for urgent messages is on' : 'Sound for urgent messages is off';
    notifyBtn.hidden = !canNotify;
    const on = notifyOn();
    notifyBtn.setAttribute('aria-pressed', String(on));
    notifyBtn.querySelector('use').setAttribute('href', on ? '#i-notification--new' : '#i-notification');
    notifyBtn.title = on ? 'Notifications are on' : 'Notifications are off';
  }
  soundBtn.addEventListener('click', () => {
    store(SOUND_KEY, soundOn() ? '0' : '1');
    drawSwitches();
    if (soundOn()) chime();
  });
  notifyBtn.addEventListener('click', async () => {
    if (notifyOn()) { store(NOTIFY_KEY, '0'); drawSwitches(); return; }
    const answer = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (answer === 'granted') store(NOTIFY_KEY, '1');
    else window.SchedulerToast?.toast('info', 'Notifications are blocked', "Allow them for this site in the browser's settings.");
    drawSwitches();
  });
  function notify(msg) {
    if (!notifyOn() || !document.hidden) return;
    try {
      const n = new Notification(`${msg.urgent ? 'Urgent: ' : ''}${nameOf(msg.author_id)}`, {
        body: msg.body.slice(0, 160), tag: `scheduler-team-${msg.id}`,
      });
      n.onclick = () => { window.focus(); openPanel(true); n.close(); };
    } catch { /* a notification is a courtesy */ }
  }

  /* PEOPLE. A name is read from `chat_people()`, so a renamed person shows
     their new name; someone no longer on the staff is Former staff. */
  const nameOf = id => (rux && id === rux.id ? 'Rux' : people.get(id)?.name ?? 'Former staff');
  const forMe = msg => msg.mentions?.includes(me.id);
  const urgentForMe = msg => msg.urgent && (!msg.mentions?.length || forMe(msg));

  /* DRAWING. Newest at the foot. A day starts with its date, and a message
     from the same person within five minutes of their last one leaves out
     the face and the name. */
  const TIME = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const DATE = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const dayKey = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  function dayName(d) {
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    if (dayKey(d) === dayKey(today)) return 'Today';
    if (dayKey(d) === dayKey(yesterday)) return 'Yesterday';
    return DATE.format(d);
  }
  const sorted = () => [...messages.values()].sort((a, b) => a.id - b.id);
  // The messages of one tab, the one in view unless another is named.
  const rowsOf = (which = tab) => sorted().filter(m => tabOf(m) === which);

  // The text, with each name the message holds marked where it is written.
  function bodyOf(msg) {
    const body = el('div', 'scheduler-team-msg__body');
    const names = (msg.mentions ?? []).map(id => people.get(id)?.name).filter(Boolean)
      .sort((a, b) => b.length - a.length);
    if (!names.length) { body.textContent = msg.body; return body; }
    const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = msg.body.split(new RegExp(`(@(?:${names.map(escape).join('|')}))`, 'g'));
    for (const part of parts) {
      if (part.startsWith('@') && names.includes(part.slice(1))) body.appendChild(el('span', 'scheduler-team-msg__name', part));
      else if (part) body.appendChild(document.createTextNode(part));
    }
    return body;
  }

  /* A link as its kind's icon and its label from the record now, opening the
     record's page; a record deleted since keeps the label it was sent with,
     marked removed. A driver's link offers Call and Text beside it. */
  function linkOf(link, removable) {
    const record = READS[link.kind] ? records.get(`${link.kind}:${link.id}`) : undefined;
    const gone = READS[link.kind] && record === null;
    const label = record ? READS[link.kind].label(record) : link.label;
    const wrap = el('span', 'scheduler-team-link');
    const tag = el(gone || removable ? 'span' : 'a', 'scheduler-team-link__open');
    if (!gone && !removable) {
      tag.href = hrefOf(link, record);
      if (link.kind === 'missive') { tag.target = '_blank'; tag.rel = 'noopener'; }
    }
    tag.title = `${KINDS[link.kind].name}: ${label}${gone ? ' (removed)' : ''}`;
    tag.append(svgUse(KINDS[link.kind].icon), el('span', 'scheduler-team-link__label', label));
    if (gone) { wrap.dataset.gone = ''; tag.appendChild(el('span', 'scheduler-team-link__gone', 'removed')); }
    if (record?.cancelled_at) tag.appendChild(el('span', 'scheduler-team-link__gone', 'cancelled'));
    wrap.appendChild(tag);
    if (!removable && link.kind === 'driver' && record) {
      if (record.phone) {
        const call = el('a', 'scheduler-team-link__extra');
        call.href = `tel:${record.phone.replace(/[^\d+]/g, '')}`;
        call.setAttribute('aria-label', `Call ${label}`);
        call.title = `Call ${label}, ${record.phone}`;
        call.appendChild(svgUse('#i-phone'));
        wrap.appendChild(call);
      }
      const to = window.SchedulerDriverText.chat(record.texting_url);
      if (to) {
        const text = el('a', 'scheduler-team-link__extra');
        text.href = to.link();
        text.target = '_blank';
        text.rel = 'noopener';
        text.setAttribute('aria-label', `Text ${label}`);
        text.title = `Text ${label}`;
        text.appendChild(svgUse('#i-chat'));
        wrap.appendChild(text);
      }
    }
    if (removable) {
      const x = el('button', 'scheduler-team-link__extra');
      x.type = 'button';
      x.setAttribute('aria-label', `Take off ${label}`);
      x.title = 'Take off';
      x.appendChild(svgUse('#i-close'));
      x.addEventListener('click', () => {
        draft.links = draft.links.filter(l => l !== link);
        drawChips();
        box.focus();
      });
      wrap.appendChild(x);
    }
    return wrap;
  }

  /* WHO HAS SEEN IT. Each person but this one sits under the newest message
     shown that they have read, unless it is their own, which says as much. */
  function readSpots(all) {
    const spots = new Map();
    for (const id of people.keys()) {
      if (id === me.id) continue;
      const at = all.findLast(m => m.id <= (reads.get(id) ?? 0));
      if (!at || at.author_id === id) continue;
      if (!spots.has(at.id)) spots.set(at.id, []);
      spots.get(at.id).push(id);
    }
    return spots;
  }
  function seenBy(id) {
    const at = readAt.get(id) && new Date(readAt.get(id));
    if (!at) return `Seen by ${nameOf(id)}`;
    const day = dayKey(at) === dayKey(new Date()) ? '' : ` on ${DAY.format(at)}`;
    return `Seen by ${nameOf(id)}${day} at ${TIME.format(at)}`;
  }

  // Of those an urgent message is for -- those it names, or everyone but its sender -- how many have seen it.
  function countOf(msg) {
    const who = (msg.mentions?.length ? msg.mentions : [...people.keys()])
      .filter(id => id !== msg.author_id && people.has(id));
    if (!who.length) return null;
    const seen = who.filter(id => (reads.get(id) ?? 0) >= msg.id);
    const unseen = who.filter(id => !seen.includes(id));
    const line = el('span', 'scheduler-team-msg__read', `Seen by ${seen.length} of ${who.length}`);
    line.title = [seen.length && `Seen: ${seen.map(nameOf).join(', ')}`, unseen.length && `Not yet: ${unseen.map(nameOf).join(', ')}`]
      .filter(Boolean).join('\n');
    return line;
  }

  /* The faces of those who stopped reading at this message, at its end, three
     and then a count, each saying who and when; an urgent message's count of
     who has seen it stands before them. */
  const FACES = 3;
  function seenOf(msg, ids = []) {
    const count = msg.urgent ? countOf(msg) : null;
    if (!count && !ids.length) return null;
    const row = el('div', 'scheduler-team-msg__seen');
    if (count) row.appendChild(count);
    const shown = ids.slice(0, FACES);
    for (const id of shown) {
      const face = el('span', 'rux--user-avatar rux--user-avatar--sm scheduler-team-msg__seen-face');
      face.setAttribute('aria-hidden', 'true');
      face.title = seenBy(id);
      account.drawAvatar(face, people.get(id), 'sm');
      row.appendChild(face);
    }
    if (ids.length > shown.length) {
      const more = el('span', 'scheduler-team-msg__seen-more', `+${ids.length - shown.length}`);
      more.setAttribute('aria-hidden', 'true');
      more.title = ids.slice(shown.length).map(seenBy).join('\n');
      row.appendChild(more);
    }
    if (ids.length) row.appendChild(el('span', 'rux--visually-hidden', `Seen by ${ids.map(nameOf).join(', ')}`));
    return row;
  }

  /* DELETING ASKS FIRST, as an update on a trip's card does: the bin puts
     Delete this message? with Cancel and Delete under the text, in place of
     the message's tools, until one of them or Escape is pressed. */
  let asking = null;
  let removing = false;
  function askOf(msg) {
    const ask = el('div', 'scheduler-team-msg__ask');
    const small = (cls, text) => {
      const b = el('button', `rux--btn ${cls} rux--btn--sm rux--layout--size-sm`, text);
      b.type = 'button';
      return b;
    };
    const cancel = small('rux--btn--secondary', 'Cancel');
    const yes = small('rux--btn--danger', 'Delete');
    yes.disabled = removing;
    const stop = () => { asking = null; draw(); box.focus(); };
    cancel.addEventListener('click', stop);
    yes.addEventListener('click', () => removeMessage(msg));
    ask.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); stop(); } });
    ask.append(el('span', 'scheduler-team-msg__ask-words', 'Delete this message?'), cancel, yes);
    return ask;
  }
  function askDelete(msg) {
    asking = msg.id;
    draw();
    list.querySelector(`[data-id="${msg.id}"] .scheduler-team-msg__ask .rux--btn--secondary`)?.focus();
  }

  /* RUX'S BUTTONS. Open goes to a filled-in change, new trip or time off on
     this site for the person's own Save or Done; Add to to do list adds the row
     Rux wrote; a reply is shown with Copy, for the person to send. */
  const TASK_FIELDS = ['kind', 'who', 'body', 'detail', 'due_on', 'trip_id'];
  const TASK_KINDS = new Set(['quote', 'itinerary', 'po', 'change', 'respond', 'form', 'invoice']);
  // A link Rux gives into the Scheduler, kept on this site, the preview included.
  function hereOf(href) {
    let url;
    try { url = new URL(href); } catch { return null; }
    if (!SITE_HOSTS.has(url.host) && url.host !== location.host) return null;
    const page = url.pathname.match(/\/scheduler\/([\w-]*\.html)?$/);
    return page ? `./${page[1] ?? ''}${url.search}` : null;
  }
  const smallButton = (text, cls = 'rux--btn--tertiary') => {
    const b = el('button', `rux--btn ${cls} rux--btn--sm rux--layout--size-sm`, text);
    b.type = 'button';
    return b;
  };
  async function addTask(task, pressed) {
    const row = {};
    for (const k of TASK_FIELDS) if (typeof task[k] === 'string' && task[k].trim()) row[k] = task[k].trim();
    if (row.kind && !TASK_KINDS.has(row.kind)) delete row.kind;
    if (row.due_on && !/^\d{4}-\d{2}-\d{2}$/.test(row.due_on)) delete row.due_on;
    if (!row.body) return;
    pressed.disabled = true;
    // A button pressed before, here or on another page, finds its open task.
    let open = client.from('to_dos').select('id').is('closed_at', null).eq('body', row.body).limit(1);
    open = row.trip_id ? open.eq('trip_id', row.trip_id) : open.is('trip_id', null);
    const { data: already } = await open;
    if (already?.length) {
      pressed.textContent = 'Added';
      window.SchedulerToast?.toast('info', 'Already on the to do list', row.body);
      return;
    }
    const { error } = await client.from('to_dos').insert(row);
    if (error) {
      pressed.disabled = false;
      window.SchedulerToast?.toast('error', 'The task was not added', error.message);
      return;
    }
    pressed.textContent = 'Added';
    window.SchedulerToast?.toast('success', 'Added to the to do list', row.body);
  }
  function actionsOf(msg) {
    const part = el('div', 'scheduler-team-msg__actions');
    for (const a of msg.actions) {
      if (a.type === 'open') {
        const href = hereOf(a.href);
        if (!href) continue;
        const link = el('a', 'rux--btn rux--btn--tertiary rux--btn--sm rux--layout--size-sm', a.label);
        link.href = href;
        part.appendChild(link);
      } else if (a.type === 'task' && a.task?.body) {
        const b = smallButton(a.label);
        b.title = a.task.body;
        b.addEventListener('click', () => addTask(a.task, b));
        part.appendChild(b);
      } else if (a.type === 'copy' && a.text) {
        const reply = el('div', 'scheduler-team-msg__reply');
        reply.appendChild(el('p', 'scheduler-team-msg__reply-text', a.text));
        const b = smallButton(a.label);
        b.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(a.text);
            window.SchedulerToast?.toast('success', 'Copied', 'The reply is ready to paste.');
          } catch {
            window.SchedulerToast?.toast('error', 'Not copied', 'Select the reply and copy it instead.');
          }
        });
        reply.appendChild(b);
        part.appendChild(reply);
      }
    }
    return part;
  }

  function messageOf(msg, prev, seenHere) {
    const item = el('li', 'scheduler-team-msg');
    item.dataset.id = msg.id;
    const mine = msg.author_id === me.id;
    const when = new Date(msg.created_at);
    const follows = prev && prev.author_id === msg.author_id
      && dayKey(new Date(prev.created_at)) === dayKey(when)
      && when - new Date(prev.created_at) < 5 * 60 * 1000 && !msg.urgent && !msg.edited_at;
    if (follows) item.dataset.follows = '';
    if (msg.urgent) item.dataset.urgent = '';
    if (mine) item.dataset.mine = '';
    if (forMe(msg)) item.dataset.named = '';

    const face = el('span', 'rux--user-avatar rux--user-avatar--md scheduler-team-msg__face');
    face.setAttribute('aria-hidden', 'true');
    const person = people.get(msg.author_id) ?? (rux && msg.author_id === rux.id ? rux : null);
    if (person === rux) item.dataset.rux = '';
    account.drawAvatar(face, person ?? { id: msg.author_id ?? 'former', name: 'Former staff' }, 'md');
    const main = el('div', 'scheduler-team-msg__main');
    const meta = el('div', 'scheduler-team-msg__meta');
    meta.appendChild(el('span', 'scheduler-team-msg__who', nameOf(msg.author_id)));
    const time = el('time', 'scheduler-team-msg__time', TIME.format(when));
    time.dateTime = msg.created_at;
    time.title = when.toLocaleString();
    meta.appendChild(time);
    if (msg.edited_at) meta.appendChild(el('span', 'scheduler-team-msg__edited', 'Edited'));
    if (msg.urgent) meta.appendChild(el('span', 'scheduler-team-msg__urgent', 'Urgent'));
    if (msg.to_rux && !msg.private_to) meta.appendChild(el('span', 'scheduler-team-msg__to-rux', 'To Rux'));
    main.append(meta, bodyOf(msg));
    if (msg.links?.length) {
      const links = el('div', 'scheduler-team-msg__links');
      for (const link of msg.links) links.appendChild(linkOf(link, false));
      main.appendChild(links);
    }
    if (msg.actions?.length) main.appendChild(actionsOf(msg));
    if (ruxWaiting.has(msg.id)) main.appendChild(el('p', 'scheduler-team-msg__waiting', 'Rux is answering…'));
    const seen = seenOf(msg, seenHere);
    if (seen) main.appendChild(seen);
    if (asking === msg.id) main.appendChild(askOf(msg));
    item.append(face, main);

    // The sender, an owner in the room, and a person anywhere in their own thread may delete.
    if ((mine || owner || msg.private_to) && asking !== msg.id) {
      const tools = el('div', 'scheduler-team-msg__tools');
      if (mine) {
        const edit = iconButton('#i-edit', 'Edit message');
        edit.addEventListener('click', () => startEdit(msg));
        tools.appendChild(edit);
      }
      const del = iconButton('#i-trash-can', 'Delete message');
      del.addEventListener('click', () => askDelete(msg));
      tools.appendChild(del);
      item.appendChild(tools);
    }
    return item;
  }

  function draw() {
    const atFoot = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 40;
    const all = rowsOf();
    const spots = tab === 'team' ? readSpots(all) : new Map();
    const frag = document.createDocumentFragment();
    let prev = null;
    let day = '';
    for (const msg of all) {
      const d = new Date(msg.created_at);
      if (dayKey(d) !== day) {
        day = dayKey(d);
        frag.appendChild(el('li', 'scheduler-team-day', dayName(d)));
        prev = null;
      }
      frag.appendChild(messageOf(msg, prev, spots.get(msg.id)));
      prev = msg;
    }
    list.replaceChildren(frag);
    empty.textContent = EMPTY[tab];
    empty.hidden = all.length > 0;
    earlier.hidden = !pages[tab].more;
    if (!isOpen()) tabStops(false);
    if (atFoot) scroller.scrollTop = scroller.scrollHeight;
  }

  /* THE DOT. Messages from someone else past this person's newest read, in
     the room or in their thread, urgent in colour when one of them is urgent
     for this person or names them; each tab has a dot for its own. */
  const readTo = which => (which === 'team' ? reads.get(me.id) ?? 0 : threadRead);
  const unreadIn = which => rowsOf(which).filter(m => m.id > readTo(which) && m.author_id !== me.id);
  function drawDot() {
    const unread = { team: unreadIn('team'), rux: unreadIn('rux') };
    const count = unread.team.length + unread.rux.length;
    dot.hidden = !count;
    dot.dataset.tone = unread.team.some(m => urgentForMe(m) || forMe(m)) ? 'urgent' : '';
    action.setAttribute('aria-label', count ? `Team chat, ${count} unread` : 'Team chat');
    for (const which of ['team', 'rux']) {
      tabDots[which].hidden = !unread[which].length;
      tabButtons[which].setAttribute('aria-label', unread[which].length
        ? `${which === 'team' ? 'Team' : 'Rux'}, ${unread[which].length} unread` : which === 'team' ? 'Team' : 'Rux');
    }
  }

  /* SEEN. Every message of the tab in view is marked read while the panel is
     open on a page in view and the person is at this screen: at once when
     they opened the panel, changed tab or sent, and otherwise at their next
     press, key, wheel or pointer move, so a message that opened the panel by
     itself, or came while it stood open, is not counted read at an empty
     desk. The room and the thread each keep their own mark. */
  const marking = { team: null, rux: null };
  let waiting = false;
  function markRead() {
    waiting = false;
    if (!isOpen() || document.hidden) return;
    const which = tab;
    const newest = Math.max(0, ...rowsOf(which).map(m => m.id));
    if (newest <= readTo(which)) return;
    if (which === 'team') reads.set(me.id, newest); else threadRead = newest;
    drawDot();
    clearTimeout(marking[which]);
    marking[which] = setTimeout(() => {
      client.rpc('chat_mark_read', { upto: newest, thread: which === 'rux' }).then(({ error }) => {
        if (error) console.info('scheduler: the chat could not mark messages read --', error.message);
      });
    }, 300);
  }
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel']) {
    document.addEventListener(type, () => { if (waiting) markRead(); }, { capture: true, passive: true });
  }

  /* READING. Each tab's newest page on opening, each earlier page on asking,
     and the newest pages again after the page wakes, which also picks up
     edits made while it slept and lets go of what was deleted. The room's
     rows are those private to no one; the thread's are the rest the database
     shows this person, which are their own. */
  async function readPage(which, before = null) {
    const page = pages[which];
    let query = client.from('chat_messages').select('*').order('id', { ascending: false }).limit(PAGE);
    query = which === 'team' ? query.is('private_to', null) : query.not('private_to', 'is', null);
    if (before) query = query.lt('id', before);
    const { data, error } = await query;
    if (error) throw error;
    // Whether there is more is known from the first page and each earlier one, not a page read on waking.
    if (before || !Number.isFinite(page.oldest)) page.more = data.length === PAGE;
    if (!before) {
      const here = new Set(data.map(m => m.id));
      const floor = data.length === PAGE ? data[data.length - 1].id : -Infinity;
      for (const m of rowsOf(which)) if (m.id >= floor && !here.has(m.id)) forget(m.id);
    }
    for (const msg of data) messages.set(msg.id, msg);
    if (data.length) page.oldest = Math.min(page.oldest, data[data.length - 1].id);
    await readRecords(data.flatMap(m => m.links ?? []));
    return data;
  }
  const readPages = async () => (await Promise.all([readPage('team'), readPage('rux')])).flat();
  // A read mark only moves forward, as `chat_mark_read` keeps it.
  function noteRead(r) {
    if (r.profile_id === me.id) threadRead = Math.max(threadRead, Number(r.private_read_id ?? 0));
    if (Number(r.last_read_id) < (reads.get(r.profile_id) ?? 0)) return;
    reads.set(r.profile_id, Number(r.last_read_id));
    if (r.read_at) readAt.set(r.profile_id, r.read_at);
  }
  async function readReads() {
    const { data } = await client.from('chat_reads').select('profile_id,last_read_id,private_read_id,read_at');
    for (const r of data ?? []) noteRead(r);
  }
  earlier.addEventListener('click', async () => {
    const top = scroller.scrollHeight - scroller.scrollTop;
    earlier.disabled = true;
    try { await readPage(tab, pages[tab].oldest); } catch { /* the button stays to try again */ }
    earlier.disabled = false;
    draw();
    scroller.scrollTop = scroller.scrollHeight - top;
  });

  // A message deleted, here or elsewhere: gone from its tab, and from the box if it was being edited.
  function forget(id) {
    messages.delete(id);
    if (asking === id) asking = null;
    if (draft.editing === id) resetDraft();
  }

  /* LIVE. A new message from someone else is announced; an edit, a delete or
     anyone's read mark redraws. A delete carries only the message's id. A
     channel that died while the Mac slept is thrown out and opened again, and
     the room read again. */
  function listen() {
    channel = client.channel('scheduler-team-chat')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, async ({ eventType, new: msg, old }) => {
        if (eventType === 'DELETE') {
          if (!messages.has(old?.id)) return;
          forget(old.id);
          draw();
          drawDot();
          return;
        }
        if (!msg?.id) return;
        const isNew = eventType === 'INSERT' && !messages.has(msg.id);
        messages.set(msg.id, msg);
        if (msg.reply_to && ruxWaiting.delete(msg.reply_to)) readRux();
        await readRecords(msg.links ?? []);
        draw();
        if (isNew && msg.author_id !== me.id) arrive(msg);
        drawDot();
        waiting = true;
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_reads' }, ({ new: r }) => {
        if (!r?.profile_id) return;
        noteRead(r);
        draw();
        drawDot();
      })
      .subscribe(status => {
        if (status === 'CHANNEL_ERROR') console.info('scheduler: the team chat is not live -- its tables are not on realtime for staff.');
      });
  }
  async function wake() {
    if (!channel) return;
    if (channel.state !== 'joined' && channel.state !== 'joining') {
      client.removeChannel(channel);
      listen();
    }
    try {
      const before = Math.max(0, ...messages.keys());
      const fresh = await readPages();
      await readReads();
      draw();
      for (const msg of fresh) if (msg.id > before && msg.author_id !== me.id && before) arrive(msg);
      drawDot();
      waiting = true;
    } catch { /* the next wake tries again */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { wake(); } });
  window.addEventListener('online', wake);

  /* A message from someone else, as it reaches this page. An urgent one
     opens the panel on the Team tab; Rux's answer in this person's thread is
     a toast that says so. */
  function arrive(msg) {
    if (urgentForMe(msg)) {
      setTab('team');
      if (!isOpen()) openPanel(false);
      chime();
      notify(msg);
      return;
    }
    if (forMe(msg)) notify(msg);
    if (isOpen() && !document.hidden) return;
    const toastEl = document.getElementById('scheduler-toast');
    if (toastEl && !toastEl.hidden) return;
    const firstLine = msg.body.split('\n')[0];
    window.SchedulerToast?.toast('info', msg.private_to ? 'Rux answered' : `${nameOf(msg.author_id)} in Team chat`,
      firstLine.length > 90 ? `${firstLine.slice(0, 89)}…` : firstLine);
  }

  /* THE TABS. The Rux tab is offered to someone with a key; the tab last in
     view is the one the panel opens on, kept in this browser. Changing tab
     lets go of an edit, since its message is not in the other one. */
  const ruxTab = () => !!rux && !!ruxKey;
  function setTab(which) {
    const to = which === 'rux' && ruxTab() ? 'rux' : 'team';
    tabsEl.hidden = !ruxTab();
    for (const [name, b] of Object.entries(tabButtons)) {
      b.classList.toggle('rux--tabs__nav-item--selected', name === to);
      b.setAttribute('aria-selected', String(name === to));
    }
    const moved = to !== tab;
    tab = to;
    if (moved && draft.editing) resetDraft();
    if (moved) { asking = null; setToRux(false); closePicker(); }
    if (tab === 'rux') setUrgent(false);
    urgent.hidden = tab === 'rux';
    box.placeholder = tab === 'rux' || toRux ? 'Ask Rux' : 'Message the team';
    box.title = tab === 'rux' ? 'Type # to link a trip, driver, vehicle or customer'
      : 'Type @ to name someone, # to link a trip, driver, vehicle or customer';
    drawRux();
    tabStops(isOpen());
    if (!moved) return;
    draw();
    scroller.scrollTop = scroller.scrollHeight;
  }
  // A press on a tab, or an arrow key through Design's tabs.js, which selects it.
  function pickTab(which) {
    if (which === tab) return;
    store(TAB_KEY, which);
    setTab(which);
    markRead();
  }
  tabList.addEventListener('click', e => { const b = e.target.closest('[role="tab"]'); if (b) pickTab(b.dataset.tab); });
  tabList.addEventListener('rux:tab-selected', e => pickTab(e.detail.tab.dataset.tab));

  /* OPENING. A press on the action opens it through the shell and puts the
     cursor in the box; an urgent message opens it and leaves the focus where
     it was, so nothing being typed is lost. */
  let focusOnOpen = true;
  function openPanel(focus) {
    focusOnOpen = focus;
    if (isOpen()) { if (focus) box.focus(); return; }
    window.Rux?.uiShell?.openPanel(action);
  }
  panel.addEventListener('rux:header-panel-opened', () => {
    tabStops(true);
    draw();
    scroller.scrollTop = scroller.scrollHeight;
    // A press opened it, so the person is here; a message that opened it waits for them.
    if (focusOnOpen) { box.focus({ preventScroll: true }); markRead(); } else waiting = true;
    focusOnOpen = true;
  });
  panel.addEventListener('rux:header-panel-closed', () => {
    tabStops(false);
    closePicker();
  });
  closeBtn.addEventListener('click', () => {
    if (isOpen()) action.click();
    action.focus();
  });

  /* WRITING. The box grows with what is typed, up to a third of the panel.
     Enter sends and Shift-Enter starts a line; on a touch screen Enter starts
     a line and Send sends. */
  function fit() {
    box.style.blockSize = 'auto';
    const edges = box.offsetHeight - box.clientHeight;
    box.style.blockSize = `${Math.min(box.scrollHeight + edges, Math.max(80, panel.clientHeight / 3))}px`;
    drawSend();
  }
  function drawChips() {
    chips.replaceChildren(...draft.links.map(l => linkOf(l, true)));
    chips.hidden = !draft.links.length;
    if (isOpen()) tabStops(true);
  }
  function resetDraft() {
    draft = { links: [], mentions: new Map(), editing: null };
    box.value = '';
    setUrgent(false);
    setToRux(false);
    editingBar.hidden = true;
    drawChips();
    fit();
  }
  function startEdit(msg) {
    draft = { links: [...(msg.links ?? [])], mentions: new Map(), editing: msg.id };
    for (const id of msg.mentions ?? []) if (people.has(id)) draft.mentions.set(people.get(id).name, id);
    box.value = msg.body;
    setUrgent(msg.urgent);
    editingBar.hidden = false;
    drawChips();
    fit();
    box.focus();
  }
  editingCancel.addEventListener('click', () => { resetDraft(); box.focus(); });

  /* TO RUX. In the Team tab, @Rux picked from the list makes the message one
     to Rux, which the room reads; so does @Rux typed out. In the Rux tab
     every new message is. An edit stays what it was. */
  function setToRux(on) {
    toRux = on && !!ruxKey && !draft.editing && tab === 'team';
    askingBar.hidden = !toRux;
    box.placeholder = tab === 'rux' || toRux ? 'Ask Rux' : 'Message the team';
  }
  askingCancel.addEventListener('click', () => { setToRux(false); box.focus(); });
  const asksRux = body => !!ruxKey && !draft.editing && (tab === 'rux' || toRux || /(^|\s)@rux\b/i.test(body));

  // Asks Rux to answer a message, and says so when it cannot.
  const RUX_REFUSED = {
    'no-key': 'Link a Claude key in Settings, on the Office tab.',
    'not-staff': 'Only staff can ask Rux.',
    answered: 'Rux has already answered it.',
  };
  async function askRux(id) {
    ruxWaiting.add(id);
    draw();
    let r;
    try { r = await client.functions.invoke('scheduler-chat', { body: { message: id } }); } catch { r = { error: {} }; }
    const said = r.error ? await r.error.context?.json?.().catch(() => null) : null;
    const answer = r.data?.answer ?? said?.answer;
    if (answer && !messages.has(answer)) {
      const { data } = await client.from('chat_messages').select('*').eq('id', answer).maybeSingle();
      if (data) { messages.set(data.id, data); await readRecords(data.links ?? []); }
    }
    ruxWaiting.delete(id);
    if (!answer) window.SchedulerToast?.toast('error', 'Rux could not answer', RUX_REFUSED[said?.error] ?? 'Try again in a minute.');
    draw();
    drawDot();
    waiting = true;
    readRux();
  }

  /* The key that pays and its credit, read from the function that holds the
     keys; no key, no Rux tab. Once it is known the panel takes the tab it was
     last on. */
  async function readRux() {
    let r;
    try { r = await client.functions.invoke('trip-file-reader', { body: { action: 'status' } }); } catch { return; }
    if (r.error) return;
    const had = ruxTab();
    ruxKey = r.data?.own ?? r.data?.company ?? null;
    if (ruxTab() !== had) setTab(ruxTab() && !isOpen() ? stored(TAB_KEY) : tab); else drawRux();
  }
  const MONEY = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  function drawRux() {
    const c = ruxKey?.credit;
    credit.hidden = tab !== 'rux' || !c || !(c.amount > 0);
    if (!credit.hidden) {
      const share = Math.min(Math.max(c.left / c.amount, 0), 1);
      creditFill.style.transform = `scaleX(${share})`;
      creditTrack.setAttribute('aria-valuenow', String(Math.round(share * 100)));
      const words = `About ${MONEY.format(Math.max(c.left, 0))} of ${MONEY.format(c.amount)} in Claude credit left`;
      creditTrack.setAttribute('aria-label', words);
      credit.title = words;
    }
    if (!ruxKey && toRux) setToRux(false);
  }

  // A name stays on the message only while its @name is still in the text.
  const mentionsIn = body => [...new Set([...draft.mentions]
    .filter(([name]) => body.includes(`@${name}`)).map(([, id]) => id))];

  compose.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    const body = box.value.trim();
    if (!body) { box.focus(); return; }
    const row = { body, urgent: urgentOn, mentions: mentionsIn(body), links: draft.links };
    const forRux = asksRux(body);
    // The database makes a row of this person's thread one to Rux; an edit stays where it is.
    if (tab === 'rux' && !draft.editing) row.private_to = me.id;
    else if (forRux) row.to_rux = true;
    sending = true;
    drawSend();
    const write = draft.editing
      ? client.from('chat_messages').update(row).eq('id', draft.editing).select().single()
      : client.from('chat_messages').insert(row).select().single();
    const { data, error } = await write;
    sending = false;
    drawSend();
    if (error) {
      window.SchedulerToast?.toast('error', 'Message not sent', error.message);
      return;
    }
    messages.set(data.id, data);
    resetDraft();
    draw();
    scroller.scrollTop = scroller.scrollHeight;
    markRead();
    box.focus();
    if (forRux) await askRux(data.id);
  });

  async function removeMessage(msg) {
    if (removing) return;
    removing = true;
    draw();
    // A row the database would not let this person delete comes back as no row, not an error.
    const { data, error } = await client.from('chat_messages').delete().eq('id', msg.id).select('id');
    removing = false;
    if (error || !data?.length) {
      window.SchedulerToast?.toast('error', 'Message not deleted', error?.message ?? 'Only its sender or an owner can delete it.');
      draw();
      return;
    }
    forget(msg.id);
    draw();
    drawDot();
  }

  /* THE PICKER. `@` and a few letters lists the staff; `#` and two letters
     or more lists trips, drivers, buses, customers, contacts and locations.
     Picking a name writes it into the text; picking a record takes the typed
     word out and adds the record as a link above the box. */
  let pick = { mark: null, start: 0, items: [], active: 0, ask: 0 };
  function closePicker() {
    picker.hidden = true;
    picker.replaceChildren();
    pick.items = [];
  }
  function drawPicker() {
    picker.replaceChildren();
    if (!pick.items.length) { closePicker(); return; }
    pick.items.forEach((item, i) => {
      const opt = el('li', 'scheduler-team__option');
      opt.id = `scheduler-team-opt-${i}`;
      opt.setAttribute('role', 'option');
      opt.setAttribute('aria-selected', String(i === pick.active));
      opt.appendChild(svgUse(item.icon));
      const words = el('span', 'scheduler-team__option-words');
      words.appendChild(el('span', 'scheduler-team__option-label', item.label));
      if (item.detail) words.appendChild(el('span', 'scheduler-team__option-detail', item.detail));
      opt.appendChild(words);
      opt.addEventListener('pointerdown', e => { e.preventDefault(); choose(i); });
      picker.appendChild(opt);
    });
    picker.hidden = false;
  }
  // `#` words go into a filter as plain text, with the filter's own marks taken out.
  const clean = q => q.replace(/[,()%*\\:"']/g, ' ').trim();
  async function search(q) {
    const like = `%${clean(q)}%`;
    if (clean(q).length < 2) return [];
    const near = d => Math.abs(new Date(`${d}T12:00`) - Date.now());
    const [trips, drivers, buses, customers, contacts, locations] = await Promise.all([
      client.from('trips').select(READS.trip.cols)
        .or(`destination.ilike.${like},customer.ilike.${like},trip_ref.ilike.${clean(q)}%`).limit(30),
      client.from('drivers').select(READS.driver.cols).ilike('name', like).limit(4),
      client.from('buses').select(READS.bus.cols).ilike('number', `${clean(q)}%`).limit(3),
      client.from('customers').select(READS.customer.cols).ilike('name', like).limit(4),
      client.from('contacts').select(READS.contact.cols).ilike('name', like).limit(3),
      client.from('locations').select(READS.location.cols).ilike('name', like).limit(3),
    ]);
    const out = [];
    const add = (kind, rows, detail) => {
      for (const r of rows ?? []) {
        records.set(`${kind}:${r.id}`, r);
        out.push({ kind, id: String(r.id), label: READS[kind].label(r), detail: detail?.(r), icon: KINDS[kind].icon,
          link: { kind, id: String(r.id), label: READS[kind].label(r).slice(0, 200), ...(r.start_date ? { date: r.start_date } : {}) } });
      }
    };
    add('trip', (trips.data ?? []).filter(t => !t.cancelled_at)
      .sort((a, b) => near(a.start_date) - near(b.start_date)).slice(0, 6), t => t.customer);
    add('driver', drivers.data, () => 'Driver');
    add('bus', buses.data, () => vehicleWord());
    add('customer', customers.data, () => 'Customer');
    add('contact', contacts.data, () => 'Contact');
    add('location', locations.data, () => 'Location');
    return out;
  }
  async function onType() {
    fit();
    const before = box.value.slice(0, box.selectionStart);
    const m = before.match(/(^|\s)([@#])([^\s@#]{0,30})$/);
    if (!m) { closePicker(); return; }
    const [, , mark, word] = m;
    pick.mark = mark;
    pick.start = before.length - word.length - 1;
    pick.active = 0;
    // The thread has one reader, so nobody is named in it.
    if (mark === '@' && tab === 'rux') { closePicker(); return; }
    if (mark === '@') {
      const w = word.toLowerCase();
      pick.items = [...people.values()]
        .filter(p => p.id !== me.id && p.name && p.name.toLowerCase().split(/\s+/).some(part => part.startsWith(w)))
        .slice(0, 6)
        .map(p => ({ icon: '#i-user', label: p.name, person: p }));
      if (rux && ruxKey && !draft.editing && 'rux'.startsWith(w)) pick.items.unshift({ icon: '#i-chat', label: 'Rux', detail: 'Ask Rux', rux: true });
      drawPicker();
      return;
    }
    const ask = ++pick.ask;
    const items = await search(word).catch(() => []);
    if (ask !== pick.ask) return;
    pick.items = items;
    drawPicker();
  }
  function choose(i) {
    const item = pick.items[i];
    if (!item) return;
    const end = box.selectionStart;
    if (item.rux) {
      box.setRangeText('', pick.start, end, 'end');
      setToRux(true);
    } else if (item.person) {
      const text = `@${item.person.name} `;
      box.setRangeText(text, pick.start, end, 'end');
      draft.mentions.set(item.person.name, item.person.id);
    } else {
      box.setRangeText('', pick.start, end, 'end');
      addLink(item.link);
    }
    closePicker();
    fit();
    box.focus();
  }
  function addLink(link) {
    if (draft.links.length >= 20) return;
    if (draft.links.some(l => l.kind === link.kind && l.id === link.id)) return;
    draft.links.push(link);
    drawChips();
  }

  box.addEventListener('input', onType);
  box.addEventListener('click', onType);
  box.addEventListener('blur', () => setTimeout(closePicker, 150));
  box.addEventListener('keydown', e => {
    if (!picker.hidden && pick.items.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        pick.active = (pick.active + (e.key === 'ArrowDown' ? 1 : -1) + pick.items.length) % pick.items.length;
        drawPicker();
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choose(pick.active); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePicker(); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey && !coarse.matches && !e.isComposing) {
      e.preventDefault();
      compose.requestSubmit();
    }
  });

  /* PASTING AN ADDRESS. A Scheduler link to a trip or a record, or a Missive
     thread, becomes a link above the box rather than text. A link at the
     site's old GitHub address is read too, since messages already sent
     carry it. */
  const SITE_HOSTS = new Set(['ruxio.net', 'rux-sm.github.io']);
  const RECORD_PAGES = Object.fromEntries(Object.entries(KINDS).filter(([, k]) => k.page).map(([kind, k]) => [k.page, kind]));
  function linkFromUrl(text) {
    const missive = text.match(/^https:\/\/mail\.missiveapp\.com\/#[\w-]+\/conversations\/([\w-]{8,64})/i);
    if (missive) return { kind: 'missive', id: missive[1], label: 'Email thread' };
    let url;
    try { url = new URL(text); } catch { return null; }
    if (url.host !== location.host && !SITE_HOSTS.has(url.host)) return null;
    const page = url.pathname.match(/\/scheduler\/([\w-]*\.html)?$/);
    if (!page) return null;
    const file = page[1] || 'index.html';
    if (file === 'index.html' && url.searchParams.get('trip')) {
      return { kind: 'trip', id: url.searchParams.get('trip'), date: url.searchParams.get('date') };
    }
    const kind = RECORD_PAGES[file];
    return kind && url.searchParams.get('id') ? { kind, id: url.searchParams.get('id') } : null;
  }
  box.addEventListener('paste', async e => {
    const text = e.clipboardData?.getData('text')?.trim();
    if (!text || /\s/.test(text)) return;
    const link = linkFromUrl(text);
    if (!link) return;
    e.preventDefault();
    if (READS[link.kind]) {
      await readRecords([link]);
      const record = records.get(`${link.kind}:${link.id}`);
      if (!record) { window.SchedulerToast?.toast('info', 'Nothing found at that link', 'It may have been deleted.'); return; }
      link.label = READS[link.kind].label(record).slice(0, 200);
      if (link.kind === 'trip') { if (record.start_date) link.date = record.start_date; else delete link.date; }
    }
    if (!link.date) delete link.date;
    addLink(link);
  });

  /* SEND TO CHAT. A page hands over one record or several, each
     `{ kind, id, record }`, where `record` is the row it already holds, or a
     Missive thread as `{ kind: 'missive', url }`; the chat opens with them as
     links above the box. A record not handed over is read; one that cannot be
     found is left out. */
  async function share(given) {
    if (!me) return;
    const asked = [given].flat();
    await readRecords(asked.filter(l => READS[l?.kind] && l.id && !l.record).map(l => ({ kind: l.kind, id: String(l.id) })));
    for (const link of asked) {
      if (link?.kind === 'missive') {
        const thread = link.url && linkFromUrl(link.url.trim());
        if (thread?.kind === 'missive') addLink(thread);
        continue;
      }
      if (!READS[link?.kind] || !link.id) continue;
      const id = String(link.id);
      if (link.record) records.set(`${link.kind}:${id}`, link.record);
      const record = records.get(`${link.kind}:${id}`);
      if (!record) continue;
      const clean = { kind: link.kind, id, label: READS[link.kind].label(record).slice(0, 200) };
      if (link.kind === 'trip' && record.start_date) clean.date = record.start_date;
      addLink(clean);
    }
    setTab('team');
    openPanel(true);
  }

  /* STARTING. Only a staff account has the chat; anyone else's header is
     left as it was. */
  (async () => {
    const who = await Promise.resolve(account.person?.()).catch(() => null);
    if (!who?.staff) { action.remove(); return; }
    me = who;
    delete action.dataset.pending;
    const accountPanel = document.getElementById('rux-account-panel');
    (accountPanel ?? globalEl).after(panel);
    tabStops(false);
    drawSwitches();
    window.SchedulerTeamChat = { share, open: () => openPanel(true) };
    document.dispatchEvent(new CustomEvent('scheduler:team-chat-ready'));
    try {
      const [{ data: staff }, { data: isOwner }] = await Promise.all([
        client.rpc('chat_people'), client.rpc('is_owner'),
      ]);
      for (const p of staff ?? []) people.set(p.id, { id: p.id, name: p.display_name, photoPath: p.photo_path, colour: p.avatar_color });
      owner = !!isOwner;
      const { data: ruxId } = await client.rpc('ruxbot_profile_id');
      if (ruxId) {
        const { data: r } = await client.from('profiles').select('id,photo_path,avatar_color').eq('id', ruxId).maybeSingle();
        if (r) rux = { id: r.id, name: 'Rux', photoPath: r.photo_path, colour: r.avatar_color };
      }
      await Promise.all([readPages(), readReads()]);
    } catch (error) {
      console.info('scheduler: the team chat could not be read --', error?.message ?? error);
      return;
    }
    setTab('team');
    draw();
    drawDot();
    listen();
    readRux();
  })();
})();
