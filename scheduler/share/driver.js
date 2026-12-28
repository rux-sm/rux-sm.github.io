/* ==========================================================================
   share/driver.js — A DRIVER'S SCHEDULE LINK
   --------------------------------------------------------------------------
   driver.html?s=<token>, texted as the shorter /d/?<token>, shows a driver,
   without a log-in, the trip legs dispatch sent them and the forms they have
   to sign, and lets them accept or decline each leg. The page is a few
   screens, named in the address's hash so the phone's Back button walks them:

     (none)                       home: To do, the trips to answer and the
                                  forms to sign, then Your trips, the rest;
                                  a row a leg, soonest first
     #trip/<trip>/<leg>           one leg: where and when, who to call, its
                                  itinerary, and Accept and Decline at the foot
     #documents                   the signed forms

   The rest of a trip is on the itinerary file uploaded to it. A trip
   changed since it was accepted asks again, saying what changed.

   Everything comes through token-checked functions, so the page keeps
   working once the database admits only staff:
     get_driver_schedule_share       the driver, the legs and the link's dates
     get_driver_share_trips          the trips with stops, crew and itinerary files
     get_driver_assignment_statuses  each answer
     get_driver_accepted_views       what each accepted leg showed
     confirm_ / decline_trip_assignment, record_driver_accepted_view
     get_driver_forms                the forms to sign, and the signed ones
   A leg is named by its id, as trip-shape.js reads the trips, and the
   functions take it so; a link's older rows name it by its old word too. A
   leg on the link that is no longer the driver's, or whose trip is gone, is
   left off: there is nothing for them to do with it.

   WHAT THE DRIVER ACCEPTED IS KEPT. Accept sends, with the answer, the leg's
   view of the driver's own job (`jobView`). A later load compares that with
   the leg now: a difference lists before and after and asks again. Edits
   that are not the driver's job, like price or colour, are not in the view,
   so they ask nothing. A leg accepted before views were kept asks again, with
   no list, when the trip was saved after the answer, since there is no view to compare.

   THE PAGE SPEAKS THE DRIVER'S LANGUAGE. Every word it writes is in
   driver-words.js, in English and Spanish; the link's first read returns the
   driver's language from their profile, and a driver can switch the page on
   their phone, which remembers it. What a leg keeps when a driver accepts
   stays in English whatever the page shows, so a change of language asks
   nothing again.

   Two pages load this. The public page takes the token from its address.
   The office's, the Page tab of a driver's record, on drivers.html and on
   the board, has the staff frame `.scheduler-leg-staff` round the screens and draws them through
   `SchedulerDriverPage` below, with Accept and Decline disabled, because
   staff answer from the trip; driver-send.js makes the driver's link.
   ========================================================================== */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const staffPage = !!document.querySelector('.scheduler-leg-staff');
  const client = window.Rux?.account?.client;
  const phone = value => window.SchedulerPhone?.format(value) ?? String(value ?? '');

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  // An icon from the page's sprite, named whole with its hash so the sprite
  // tool finds it: icon('#i-phone').
  const icon = (id, size = 16) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', id);
    svg.appendChild(use);
    return svg;
  };
  /* The rules for a driver's job, shared with the office: driver-job.js.
     The page hands in what only it holds: the office's names for the trip's
     needs, the answers, the kept views and its words. */
  const Job = window.SchedulerDriverJob;
  const { clean, dateOnly, rangeText, timeText, todayIso, roleKey, placeText, jobView, keyOf } = Job;
  let requirementNames = new Map();
  const legOf = (ref, trip, driverId) => Job.legOf(ref, trip, driverId, requirementNames);
  // What changed is said in the page's language, which the driver can switch.
  const stateOf = l => Job.stateOf(l, { statuses, views }, Job.sayIn(lang));

  // -- the language ---------------------------------------------------------------
  /* The page starts in the language the driver chose on this phone, else the
     phone's own until the link says the profile's. The staff page shows the
     profile's alone, so the office sees what the driver sees. */
  const WORDS = window.SchedulerDriverWords;
  const LANG_KEY = 'scheduler-driver-language';
  const chosen = (() => {
    if (staffPage) return null;
    try { const v = localStorage.getItem(LANG_KEY); return v === 'en' || v === 'es' ? v : null; } catch { return null; }
  })();
  let lang = chosen ?? (/^es\b/i.test(navigator.language || '') ? 'es' : 'en');
  let w = WORDS[lang];
  // The words driver.html carries, written again in the page's language.
  function setLanguage(next) {
    lang = next === 'es' ? 'es' : 'en';
    w = WORDS[lang];
    // The staff page is the office's, in English, around the driver's screens.
    const scope = staffPage ? [$('scheduler-driver-screen')] : [document.documentElement];
    for (const n of scope) if (n) n.lang = lang;
    if (!staffPage) document.title = `${w.pageTitle} — Scheduler`;
    const put = (id, text) => { const n = $(id); if (n) n.textContent = text; };
    put('scheduler-share-retry', w.tryAgain);
    put('scheduler-leg-decline-h', w.declineTitle);
    put('scheduler-leg-decline-text', w.declineText);
    put('scheduler-leg-decline-cancel', w.goBack);
    put('scheduler-leg-decline-confirm', w.declineConfirm);
    $('scheduler-leg-decline-close')?.setAttribute('aria-label', w.declineKeep);
    if (!staffPage) {
      const skip = document.querySelector('.rux--skip-to-content');
      if (skip) skip.textContent = w.skip;
    }
  }
  setLanguage(lang);

  // -- the page's notice ------------------------------------------------------
  const NOTICE = {
    info: ['rux--inline-notification rux--inline-notification--info', '#i-information--filled'],
    error: ['rux--inline-notification rux--inline-notification--error', '#i-error--filled'],
    warning: ['rux--inline-notification rux--inline-notification--warning', '#i-warning--alt--filled'],
  };
  let retry = null;
  const say = (kind, title, text, again) => {
    const wrap = $('scheduler-share-notice');
    if (!kind) { wrap.hidden = true; return; }
    $('scheduler-share-notice-box').className = NOTICE[kind][0];
    $('scheduler-share-notice-icon').setAttribute('href', NOTICE[kind][1]);
    $('scheduler-share-notice-title').textContent = title;
    $('scheduler-share-notice-text').textContent = text || '';
    retry = again || null;
    $('scheduler-share-retry').hidden = !again;
    wrap.hidden = false;
  };
  $('scheduler-share-retry')?.addEventListener('click', () => retry?.());

  const announce = text => {
    const live = $('scheduler-leg-announcer');
    live.textContent = '';
    requestAnimationFrame(() => { live.textContent = text; });
  };

  // "Today" while a leg is under way and "Tomorrow" the day before, in the
  // office's time, so the day a driver checks for reads first.
  const soonText = (from, to) => {
    const today = todayIso();
    const start = String(from || '').slice(0, 10), end = String(to || from || '').slice(0, 10);
    if (!start) return '';
    if (start <= today && today <= end) return w.today;
    const d = dateOnly(today); d.setUTCDate(d.getUTCDate() + 1);
    return start === d.toISOString().slice(0, 10) ? w.tomorrow : '';
  };
  // How many days a leg runs, counted from its first to its last.
  const daysOf = l => {
    const a = dateOnly(String(l.start || '').slice(0, 10)), b = dateOnly(String(l.end || l.start || '').slice(0, 10));
    return a && b ? Math.max(1, Math.round((b - a) / 864e5) + 1) : 1;
  };
  const locale = () => WORDS.LOCALE[lang];
  // A day in the office's own words: "Sun", "8", "November 2026".
  const dayPart = (iso, part) => {
    const d = dateOnly(String(iso || '').slice(0, 10));
    return d ? d.toLocaleDateString(locale(), { timeZone: 'UTC', ...part }) : '';
  };

  // A file opens through its document page, which asks for a link signed for
  // ten minutes each time it is opened, since the bucket is closed. Absolute,
  // so it opens in its own tab as the file itself did.
  const fileUrl = id => (id ? `${location.origin}/scheduler/share/document.html?id=${encodeURIComponent(id)}` : '');

  // -- the answer ---------------------------------------------------------------
  let token = '';
  let statuses = new Map();
  let views = new Map();

  async function answer(l, action) {
    const { data, error } = await client.rpc(action === 'accept' ? 'confirm_trip_assignment' : 'decline_trip_assignment',
      { p_token: token, p_trip_id: l.trip.id, p_leg: l.leg });
    if (error || !data) throw error || new Error('No answer');
    const key = keyOf(l.trip.id, l.leg, data.role || l.role);
    statuses.set(key, { status: action === 'accept' ? 'confirmed' : 'declined', confirmedAt: data.confirmedAt || data.acceptedAt || null });
    if (action === 'accept') {
      const view = jobView(l);
      // Kept for the next load; a database without the column keeps nothing.
      const kept = await client.rpc('record_driver_accepted_view', { p_token: token, p_trip_id: l.trip.id, p_leg: l.leg, p_view: view });
      if (!kept.error) views.set(key, view);
    } else {
      views.delete(key);
    }
  }

  // -- decline, confirmed first -------------------------------------------------
  const declineModal = $('scheduler-leg-decline-modal');
  let declineResolve = null;
  const confirmDecline = trigger => new Promise(resolve => {
    declineResolve = resolve;
    window.Rux?.modal?.open(declineModal, trigger);
  });
  $('scheduler-leg-decline-confirm')?.addEventListener('click', () => {
    const done = declineResolve; declineResolve = null;
    window.Rux?.modal?.close(declineModal);
    done?.(true);
  });
  // Escape, Cancel or the close button: the modal says it closed.
  declineModal?.addEventListener('rux:modal-closed', () => { const done = declineResolve; declineResolve = null; done?.(false); });

  // -- the screens' address -------------------------------------------------------
  /* A screen is named in the hash, and a leg by its trip and leg ids. The
     staff page keeps its own address clean, so it holds the hash in memory
     and draws from that. */
  const legHash = l => `trip/${encodeURIComponent(l.trip.id)}/${encodeURIComponent(l.leg)}`;
  let staffHash = '';
  const currentHash = () => (staffPage ? staffHash : location.hash.replace(/^#/, ''));
  function go(hash) {
    if (staffPage) { staffHash = hash; draw(true); return; }
    if (currentHash() === hash) { draw(true); return; }
    location.hash = hash;
  }
  if (!staffPage) window.addEventListener('hashchange', () => draw(true));
  // A screen's link: an address on the driver's page, a step in memory on the staff page.
  function linkTo(a, hash) {
    a.href = `#${hash}`;
    if (staffPage) a.addEventListener('click', e => { e.preventDefault(); go(hash); });
    return a;
  }
  function route() {
    const parts = currentHash().split('/').map(p => { try { return decodeURIComponent(p); } catch { return p; } });
    if (parts[0] === 'documents' && forms.some(f => !f.waiting)) return { screen: 'documents' };
    if (parts[0] === 'trip' && parts[1]) {
      const item = items?.find(i => !i.error && String(i.trip.id) === parts[1] && String(i.leg) === parts[2]);
      if (item) return { screen: 'trip', item };
    }
    // A leg no longer on the link, and the address of the list a link once
    // had beside its home, land on home.
    return { screen: 'home' };
  }

  // -- the parts every screen is made of -------------------------------------------
  // Whole class names, so the check can find each one in this file.
  const TAG = {
    green: 'rux--tag rux--tag--green rux--layout--size-md',
    red: 'rux--tag rux--tag--red rux--layout--size-md',
    warm: 'rux--tag rux--tag--warm-gray rux--layout--size-md',
  };
  const tag = (text, color, iconId) => {
    const t = el('span', TAG[color]);
    if (iconId) { const i = icon(iconId); i.setAttribute('class', 'rux--tag__custom-icon'); t.appendChild(i); }
    t.appendChild(el('span', 'rux--tag__label', text));
    return t;
  };
  /* A leg's one tag. A leg that waits for its first answer has none: it
     stands under To do on home and over Accept and Decline on its own
     screen, which both say it. */
  const STATUS_TAG = {
    changed: () => tag(w.changedTag, 'warm', '#i-warning--alt--filled'),
    accepted: () => tag(w.accepted, 'green', '#i-checkmark--filled'),
    declined: () => tag(w.declined, 'red', '#i-close--filled'),
    cancelled: () => tag(w.cancelled, 'red', '#i-close--filled'),
  };
  const statusOf = l => (l.cancelled ? 'cancelled' : stateOf(l).status);
  // The tag in its row, for the statuses a screen has not said another way.
  const tagsFor = (l, ...said) => {
    const status = statusOf(l);
    if (!said.includes(status)) return null;
    const tags = el('span', 'scheduler-driver-tags');
    tags.appendChild(STATUS_TAG[status]());
    return tags;
  };
  // Whether the customer has yet to confirm the trip, read with it each load.
  const unconfirmed = l => !l.cancelled && l.trip?.confirmed === false;

  /* A screen's head: a way back where there is one, the heading, which takes
     focus when the screen changes so a screen reader starts there, and a
     line under it, its `facts` parted by a dot and each kept whole where the
     line wraps. */
  function head(title, facts, back) {
    const wrap = el('div', 'rux--stack-vertical rux--stack-scale-3');
    if (back) {
      const a = linkTo(el('a', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm scheduler-driver-back', back.label), back.hash);
      const i = icon('#i-arrow--left'); i.setAttribute('class', 'rux--btn__icon'); a.prepend(i);
      wrap.appendChild(el('div')).appendChild(a);
    }
    const h = el('h1', 'rux--type-productive-heading-04', title);
    h.tabIndex = -1;
    h.id = 'scheduler-driver-heading';
    wrap.appendChild(h);
    if (facts.length) {
      const line = el('p', 'rux--type-body-01 scheduler-driver-muted');
      line.append(...facts.flatMap((fact, i) => [...(i ? [' · '] : []), el('span', 'scheduler-driver-fact', fact)]));
      wrap.appendChild(line);
    }
    return wrap;
  }

  /* A ROW THAT OPENS SOMETHING: Carbon's clickable tile, an icon or a day at
     the left, the words, then a chevron at the right. Tags given as `under`
     stand below the words, so a leg's place and time keep the row's whole
     width on a phone. A screen's row opens in place; a
     paper's opens on its own page. A row with nothing
     to open yet, `disabled`, is a plain tile with the same parts and no
     chevron, as a signed form's row is. */
  function row({ hash, href, newTab, lead, title, line, under, disabled }) {
    const a = disabled ? el('div', 'rux--tile scheduler-driver-row') : el('a', 'rux--tile rux--tile--clickable scheduler-driver-row');
    if (hash) linkTo(a, hash);
    else if (href) a.href = href;
    if (newTab || (staffPage && href)) { a.target = '_blank'; a.rel = 'noopener'; }
    if (lead) a.appendChild(lead);
    const words = el('span', 'scheduler-driver-row__words');
    words.appendChild(el('span', 'rux--type-heading-compact-02', title));
    if (line) words.appendChild(el('span', 'rux--type-body-compact-01 scheduler-driver-muted', line));
    if (under) words.appendChild(under);
    a.appendChild(words);
    if (!disabled) a.appendChild(icon(newTab ? '#i-launch' : '#i-chevron--right', 16));
    return a;
  }
  const rowIcon = id => { const s = el('span', 'scheduler-driver-row__icon'); s.appendChild(icon(id, 16)); return s; };
  const rows = (...children) => { const list = el('div', 'scheduler-driver-rows'); list.append(...children.filter(Boolean)); return list; };
  const section = (title, ...children) => {
    const s = el('section', 'rux--stack-vertical rux--stack-scale-3');
    s.appendChild(el('h2', 'rux--type-heading-compact-02', title));
    s.append(...children.filter(Boolean));
    return s;
  };

  /* A PERSON ON ONE ROW: the name and a second line, then Call and Text at
     the right, each an icon with its word under it. In words beside the icon,
     as Carbon's buttons put them, the pair took the room a name needs on a
     phone; this keeps the words and fits. The same for the day-of contact
     and the crew, so a call looks one way on every one. */
  const callButton = (word, href, iconId, label) => {
    const a = el('a', 'scheduler-call-button');
    a.href = href;
    a.setAttribute('aria-label', label);
    if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
    a.append(icon(iconId, 16), el('span', null, word));
    return a;
  };
  const person = (label, name, detail, tel, textTel = tel) => {
    const box = el('div', 'rux--tile scheduler-driver-person');
    const lines = el('div', 'scheduler-driver-person__lines');
    if (label) lines.appendChild(el('p', 'rux--type-label-01 scheduler-driver-muted', label));
    lines.appendChild(el('p', 'rux--type-heading-compact-02', name));
    if (detail) lines.appendChild(el('p', 'rux--type-body-compact-01 scheduler-driver-muted', detail));
    box.appendChild(lines);
    if (tel) {
      const digits = v => v.replace(/[^\d+]/g, '');
      const actions = el('div', 'scheduler-driver-person__actions');
      actions.append(callButton(w.call, `tel:${digits(tel)}`, '#i-phone', w.callName(name)),
        callButton(w.text, `sms:${digits(textTel)}`, '#i-chat', w.textName(name)));
      box.appendChild(actions);
    }
    return box;
  };

  // A leg's day, a small weekday over a large date over its month, at a row's left.
  function dayBlock(iso) {
    const b = el('span', 'scheduler-driver-day');
    b.append(el('span', 'rux--type-label-01', dayPart(iso, { weekday: 'short' })),
      el('span', 'rux--type-productive-heading-03', dayPart(iso, { day: 'numeric' })),
      el('span', 'rux--type-label-01 scheduler-driver-muted', dayPart(iso, { month: 'short' })));
    return b;
  }
  const whereOf = l => (l.cancelled ? l.destination || w.destination : l.destinationWord ? w[l.destinationWord] : l.destination);
  /* A leg's row says what a driver checks a trip for: Today or Tomorrow,
     when to be there, and how many days where it is more than one. */
  const rowLine = l => [
    soonText(l.start, l.end),
    l.relief?.at ? w.handoffAt(timeText(l.relief.at)) : l.time ? (l.timeEst ? w.about(timeText(l.time)) : timeText(l.time)) : null,
    daysOf(l) > 1 ? w.days(daysOf(l)) : null,
  ].filter(Boolean).join(' · ');

  // -- home: the driver's trips ---------------------------------------------------
  /* What waits for the driver comes first: To do holds the trips to answer,
     then the forms to sign, each opening where it is done. The rest of their
     trips follow, soonest first, an accepted one with no tag because it is
     the usual one. The office is not here to call: its text is what brought
     the driver the link. */
  const formTitle = form => (lang === 'es' ? form.titleEs : form.title);
  function homeScreen() {
    const screen = el('div', 'rux--stack-vertical rux--stack-scale-6');
    const legs = items.filter(i => !i.error);
    screen.appendChild(head(w.hello(driverName), legs.length ? [] : [w.noTrips]));
    if (!legs.length) screen.appendChild(el('p', 'rux--type-body-01 scheduler-driver-muted', w.noTripsText));

    const legRow = l => row({ hash: legHash(l), lead: dayBlock(l.start), title: whereOf(l),
      line: l.cancelled ? '' : rowLine(l), under: tagsFor(l, 'changed', 'declined', 'cancelled') });
    const waits = l => ['pending', 'changed'].includes(statusOf(l));
    const toAnswer = legs.filter(waits), others = legs.filter(l => !waits(l));
    const toSign = forms.filter(f => f.waiting);
    if (toAnswer.length || toSign.length) {
      screen.appendChild(section(w.toDo, rows(...toAnswer.map(legRow), ...toSign.map(form => row({
        // From the site's root, since the staff page draws this from its own folder.
        href: `/scheduler/share/sign.html?${new URLSearchParams({ s: token, form: form.id })}`,
        lead: rowIcon('#i-edit'), title: formTitle(form), line: w.signForm })))));
    }
    if (others.length) screen.appendChild(section(w.yourTrips, rows(...others.map(legRow))));
    if (forms.some(f => !f.waiting)) {
      screen.appendChild(rows(row({ hash: 'documents', lead: rowIcon('#i-document'), title: w.signedForms })));
    }

    /* THE SWITCH, at the foot, written in the language it switches to, so a
       driver finds it whichever the page is in. The phone remembers it. The
       staff page shows the profile's language alone. */
    if (!staffPage) {
      const other = el('button', 'rux--btn rux--btn--ghost rux--btn--md rux--layout--size-md scheduler-driver-language', w.switchTo);
      other.type = 'button';
      other.lang = lang === 'es' ? 'en' : 'es';
      other.addEventListener('click', () => {
        const next = lang === 'es' ? 'en' : 'es';
        try { localStorage.setItem(LANG_KEY, next); } catch { /* the page still switches */ }
        setLanguage(next);
        draw();
      });
      screen.appendChild(el('div')).appendChild(other);
    }
    return screen;
  }

  // -- one trip --------------------------------------------------------------------
  function tripScreen(l) {
    const screen = el('div', 'rux--stack-vertical rux--stack-scale-6 scheduler-driver-trip');
    // The role only where it is not the usual one.
    const top = head(whereOf(l), [soonText(l.start, l.end), rangeText(l.start, l.end, true, locale()), ...(l.cancelled ? [] : [l.bus ? w.bus(l.bus) : w.busNotSet,
      (l.role || 'driver') !== 'driver' ? w.role[roleKey(l.role)] : null])].filter(Boolean),
      { label: w.myTrips, hash: '' });
    // A changed trip's notice says so, with what changed, so it has no tag.
    const tags = tagsFor(l, 'accepted', 'declined', 'cancelled');
    if (tags) top.appendChild(tags);
    screen.appendChild(top);

    /* A cancelled trip stays until its day passes, so a driver who had it
       knows it is off, and a declined one so they know their answer was
       taken. Neither is theirs to drive, so there is no one to call and
       nowhere to be. */
    const over = { cancelled: w.cancelledText, declined: w.declinedText }[statusOf(l)];
    if (over) { screen.appendChild(el('p', 'rux--type-body-01', over)); return screen; }

    // In a sentence and not a tag, which read as the driver's own answer not taken.
    if (unconfirmed(l)) top.appendChild(el('p', 'rux--type-body-compact-01 scheduler-driver-muted', w.notConfirmedText));

    const state = stateOf(l);
    if (state.status === 'changed') screen.appendChild(changedNotice(state));

    // Where to be, and when, first: it is what the driver comes back for.
    const where = placeText(l.place);
    const when = l.relief
      /* A relief driver works to the handoff, not the bus's spot time, so the
         screen gives the one and never the other. With no time set, relief
         drivers agree it between themselves. */
      ? (l.relief.at ? w.handoffAt(timeText(l.relief.at)) : l.relief.from ? w.agreeHandoff(l.relief.from) : w.handoffComing)
      : l.time ? w.spotAt(l.timeEst ? w.about(timeText(l.time)) : timeText(l.time)) : '';
    if (when || where) {
      const plan = el('div', 'rux--tile scheduler-driver-person');
      const lines = el('div', 'scheduler-driver-person__lines');
      if (when) lines.appendChild(el('p', 'rux--type-productive-heading-03', when));
      // Each place a relief swaps, with its bus and time.
      for (const s of l.relief?.swaps ?? []) lines.appendChild(el('p', 'rux--type-body-compact-01', w.swapLine(s.swap, s.bus, s.place, s.at ? timeText(s.at) : '')));
      if (l.relief?.instructions) lines.appendChild(el('p', 'rux--type-body-compact-01', l.relief.instructions));
      // The bus's pickup, which is not where a relief driver takes over, so
      // their screen says whose it is.
      if (where) {
        if (l.relief) lines.appendChild(el('address', 'rux--type-body-compact-01 scheduler-driver-muted', w.tripPickup(where)));
        else {
          if (l.place.name) lines.appendChild(el('p', 'rux--type-body-compact-01', l.place.name));
          if (l.place.address && l.place.address !== l.place.name) {
            lines.appendChild(el('address', 'rux--type-body-compact-01 scheduler-driver-muted', l.place.address));
          } else if (!l.place.name) {
            lines.appendChild(el('address', 'rux--type-body-compact-01 scheduler-driver-muted', where));
          }
        }
      }
      plan.appendChild(lines);
      if (where) {
        const actions = el('div', 'scheduler-driver-person__actions');
        actions.appendChild(callButton(w.map, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(where)}`, '#i-location', w.directionsTo(where)));
        plan.appendChild(actions);
      }
      screen.appendChild(plan);
    }

    /* WHO TO CALL: the main trip contact and everyone riding this driver's
       bus are visible together. Other trip contacts and buses stay behind
       More contacts, where the label and count make the hidden list clear. */
    const people = [
      ...l.contacts.map((c, i) => ({
        primary: i === 0,
        element: person(i ? w.backup : w.contact, c.name || w.noName, c.phone ? phone(c.phone) : '', c.phone),
      })),
      ...l.crew.flatMap(bus => bus.people.map(p => ({
        primary: bus.mine,
        element: person(
          [w.crewRole[p.role], bus.mine ? '' : (bus.bus ? w.bus(bus.bus) : w.busNotSet)].filter(Boolean).join(' · '),
          p.name || w.crewMember, p.phone ? phone(p.phone) : '', p.phone),
      }))),
    ];
    if (people.length) {
      const calls = el('div', 'rux--stack-vertical rux--stack-scale-3');
      const hidden = people.filter(p => !p.primary);
      hidden.forEach(p => { p.element.hidden = true; });
      calls.appendChild(rows(...people.map(p => p.element)));
      if (hidden.length) {
        const more = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm', w.moreContacts(hidden.length));
        more.type = 'button';
        more.setAttribute('aria-expanded', 'false');
        more.addEventListener('click', () => {
          const open = more.getAttribute('aria-expanded') !== 'true';
          more.setAttribute('aria-expanded', String(open));
          hidden.forEach(p => { p.element.hidden = !open; });
          more.textContent = open ? w.showLess : w.moreContacts(hidden.length);
        });
        calls.appendChild(el('div')).appendChild(more);
      }
      screen.appendChild(calls);
    }

    /* THE ITINERARY FILE uploaded to the trip, or Not sent yet where there is
       none. The stops are on it. */
    const files = l.itineraries.map(d => [d, fileUrl(d.id)]).filter(([, url]) => url);
    screen.appendChild(rows(
      ...(files.length
        ? files.map(([d, url]) => row({ href: url, newTab: true, lead: rowIcon('#i-document'), title: w.itinerary, line: d.updated ? w.updated : '' }))
        : [row({ disabled: true, lead: rowIcon('#i-document'), title: w.itinerary, line: w.noItinerary })]),
    ));

    const response = responseOf(l, state);
    if (response) screen.appendChild(response);
    return screen;
  }

  function changedNotice(state) {
    const box = el('div', 'rux--inline-notification rux--inline-notification--warning scheduler-driver-changed');
    box.setAttribute('role', 'status');
    const details = el('div', 'rux--inline-notification__details');
    const i = icon('#i-warning--alt--filled', 16); i.setAttribute('class', 'rux--inline-notification__icon');
    const text = el('div', 'rux--inline-notification__text-wrapper');
    text.appendChild(el('div', 'rux--inline-notification__title', w.changedTitle));
    const sub = el('div', 'rux--inline-notification__subtitle');
    if (state.lines.length) {
      const ul = el('ul', 'scheduler-driver-changes');
      for (const line of state.lines) ul.appendChild(el('li', null, line));
      sub.appendChild(ul);
    } else {
      sub.textContent = w.changedCheck;
    }
    text.appendChild(sub);
    details.append(i, text);
    box.appendChild(details);
    return box;
  }

  /* ACCEPT AND DECLINE, at the foot of the screen while the leg waits for an
     answer: Accept the one that stands out, Decline beside it and asked again
     before it is sent. */
  function responseOf(l, state) {
    if (state.status === 'accepted') return null;
    const wrap = el('div', 'scheduler-driver-answer');
    const buttons = el('div', 'scheduler-driver-answer__buttons');
    const decline = el('button', 'rux--btn rux--btn--secondary rux--layout--size-lg', w.decline);
    const accept = el('button', 'rux--btn rux--btn--primary rux--layout--size-lg', w.accept);
    decline.type = accept.type = 'button';
    const error = el('p', 'rux--form-requirement scheduler-driver-answer__error');
    error.setAttribute('role', 'alert');
    error.hidden = true;
    if (staffPage) {
      decline.disabled = accept.disabled = true;
      buttons.title = 'Drivers answer here. Set a driver status from the trip.';
    }
    const act = async (button, action) => {
      if (action === 'decline' && !(await confirmDecline(button))) return;
      error.hidden = true;
      decline.disabled = accept.disabled = true;
      button.textContent = action === 'accept' ? w.accepting : w.declining;
      try {
        /* ACCEPT TAKES WHAT IS THERE NOW: the trips are read again first, and
           a leg that changed since the screen was drawn is drawn again to be
           read, not accepted. */
        if (action === 'accept') {
          const shownView = JSON.stringify(jobView(l));
          await load();
          const now = items?.find(i => !i.error && !i.cancelled && i.trip.id === l.trip.id && i.leg === l.leg && i.role === l.role);
          if (!now || JSON.stringify(jobView(now)) !== shownView) { say('warning', w.changedJustNow, ''); return; }
          await answer(now, action);
        } else {
          await answer(l, action);
        }
        draw();
        announce(action === 'accept' ? w.acceptedSaid : w.declinedSaid);
      } catch {
        decline.disabled = accept.disabled = false;
        decline.textContent = w.decline;
        accept.textContent = w.accept;
        error.textContent = action === 'accept' ? w.couldNotAccept : w.couldNotDecline;
        error.hidden = false;
      }
    };
    decline.addEventListener('click', () => act(decline, 'decline'));
    accept.addEventListener('click', () => act(accept, 'accept'));
    buttons.append(decline, accept);
    wrap.append(buttons, error);
    return wrap;
  }

  // -- the signed forms ----------------------------------------------------------------
  /* The forms the driver has signed, each with its day and how long it is
     good for. One to sign is on home, under To do. */
  function documentsScreen() {
    const screen = el('div', 'rux--stack-vertical rux--stack-scale-6');
    screen.appendChild(head(w.signedForms, [], { label: w.myTrips, hash: '' }));
    const day = v => new Date(String(v).length === 10 ? `${v}T12:00:00` : v)
      .toLocaleDateString(locale(), { month: 'short', day: 'numeric', year: 'numeric' });
    screen.appendChild(rows(...forms.filter(form => !form.waiting).map(form => row({
      disabled: true, lead: rowIcon('#i-checkmark--outline'), title: formTitle(form),
      line: [form.signedAt && day(form.signedAt), form.signedAt && form.endsOn && w.forms.goodUntil(day(form.endsOn))].filter(Boolean).join(' · ') }))));
    return screen;
  }

  // -- loading ------------------------------------------------------------------
  const screenEl = $('scheduler-driver-screen');
  const clear = () => { screenEl.replaceChildren(); };

  async function load() {
    say(null);
    const share = await client.rpc('get_driver_schedule_share', { p_token: token });
    if (share.error) { clear(); say('error', w.cannotLoad, w.checkConnection, load); return; }
    if (!share.data) {
      clear();
      say('error', w.inactive, staffPage ? 'Make a new link for this driver above.' : w.inactiveText, load);
      return;
    }
    const s = share.data;
    // The profile's language, unless the driver chose another on this phone.
    if (!chosen) setLanguage(s.driver.language);
    const [trips, answers, kept, waiting] = await Promise.all([
      client.rpc('get_driver_share_trips', { p_token: token }),
      client.rpc('get_driver_assignment_statuses', { p_token: token }),
      client.rpc('get_driver_accepted_views', { p_token: token }),
      client.rpc('get_driver_forms', { p_token: token }),
    ]);
    // A form that will not load leaves the trips to show.
    forms = waiting.error ? [] : waiting.data || [];
    if (trips.error || !trips.data) { clear(); say('error', w.cannotLoad, w.checkConnection, load); return; }
    requirementNames = new Map((Array.isArray(trips.data.requirements) ? trips.data.requirements : []).map(r => [r.id, r.label]));
    /* Each answer and kept view under its leg's id, which a screen names its
       leg by, and its old word, for a trip read without its legs. */
    const byLeg = (rows, value) => new Map(rows.flatMap(x => [
      ...(x.legId ? [[keyOf(x.tripId, x.legId, x.role), value(x)]] : []), [keyOf(x.tripId, x.leg, x.role), value(x)]]));
    statuses = byLeg(answers.data || [], a => a);
    // A database without kept views answers with an error; nothing is kept.
    views = byLeg(kept.error ? [] : kept.data || [], v => v.view);

    const today = todayIso();
    items = (s.assignmentRefs || []).map(ref => {
      const trip = (trips.data.trips || []).find(t => String(t.id) === String(ref.tripId));
      if (!trip) return null;
      if (trip.cancelled_at) return cancelledOf(ref, trip);
      const l = legOf(ref, trip, s.driver.id);
      return l.error ? null : l;
    }).filter(Boolean).filter(i => String(i.end || i.start || '').slice(0, 10) >= today)
      .sort((a, b) => String(a.start || '').localeCompare(String(b.start || '')));
    driverName = s.driver.shortName || s.driver.name;
    loadedAt = Date.now();
    draw();
  }
  let loadedAt = 0;

  /* A cancelled leg's days and destination, as its row shows them: the
     leg's own, by its id, on a trip read with its legs. */
  function cancelledOf(ref, trip) {
    const Shape = window.SchedulerTripShape;
    const shaped = Array.isArray(trip.trip_legs)
      ? Shape.legOf(trip, ref.legId) ?? Shape.legOfWord(trip, ref.leg) : null;
    const leg = shaped?.id ?? ref.leg ?? 'outbound';
    const inbound = !!shaped && Shape.isPickup(trip, shaped.id);
    return {
      cancelled: true, trip, leg,
      start: shaped ? shaped.start : inbound ? trip.return_start_date : trip.start_date,
      end: shaped ? shaped.end : inbound ? (trip.return_end_date || trip.return_start_date) : (trip.end_date || trip.start_date),
      destination: clean(trip.destination),
    };
  }

  /* The screen the address names, drawn again in the other language when the
     driver switches. A move to another screen starts at its top, with its
     heading focused; a redraw of the same screen keeps the driver's place. */
  let items = null;
  let forms = [];
  let driverName = '';
  function draw(moved = false) {
    if (!items) return;
    const r = route();
    const screen = r.screen === 'trip' ? tripScreen(r.item)
      : r.screen === 'documents' ? documentsScreen()
        : homeScreen();
    screenEl.replaceChildren(screen);
    say(null);
    if (moved) {
      if (!staffPage) window.scrollTo(0, 0);
      $('scheduler-driver-heading')?.focus({ preventScroll: true });
    }
  }

  /* The staff page draws a driver's page through this: driver-send.js
     reads the driver's link and hands over the token.
     A new driver starts at their home. */
  window.SchedulerDriverPage = {
    show: t => {
      if (t !== token) staffHash = '';
      token = t;
      return load().catch(() => say('error', w.wentWrong, w.checkConnection, load));
    },
    clear: () => { items = null; clear(); say(null); },
    say,
  };

  // -- start ------------------------------------------------------------------------
  if (!client) {
    say('info', 'This preview has no connection', 'Open http://localhost:8641/, the cloud preview, to load a schedule.');
    return;
  }
  const run = f => f().catch(() => say('error', w.wentWrong, w.checkConnection, () => run(f)));
  if (!staffPage) {
    token = (new URLSearchParams(location.search).get('s') ?? '').trim().toLowerCase();
    if (!token) { say('error', w.noToken, w.noTokenText); return; }
    run(load);
    // Coming back to the page reads the trips again, so an open phone never shows yesterday's trip.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - loadedAt > 30e3) run(load);
    });
  }
})();
