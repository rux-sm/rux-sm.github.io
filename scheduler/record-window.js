/* ==========================================================================
   Rux Scheduler — A DRIVER'S, A VEHICLE'S OR A CUSTOMER'S RECORD, IN A WINDOW OVER THE BOARD
   --------------------------------------------------------------------------
   The board opens a driver, a vehicle or a customer without leaving it: the
   Drivers page's own record, driver-record.js's, the Fleet page's,
   bus-record.js's, or the Customers page's, customer-record.js's, in a window
   as the trip editor's is, in the middle of the page or beside the trip that is
   open, and in front of a narrow board. A driver's, a vehicle's and a
   customer's are open together, and another of the same takes its own window.

   ONE RECORD, ONE MARKUP. A record's markup and dialogs are its own page's
   alone. The first of its kind opened reads that page, brings those parts and
   the icons they name into the board, and runs the record's scripts, so the
   board carries none of it until then. Where they cannot be read, or the page
   was published after this board and so is not its version, the record's own
   page opens instead.

   WHAT OPENS ONE: `SchedulerRecordWindow.open(name, id, tab)`, `name` driver,
   bus or customer and `tab` as driver-record.js names them, from the board's
   menus; and any link to a record on its page, a card's, the trip editor's or
   the chat's, pressed plainly.
   It answers false on a phone's board, which has no windows, and the link is
   followed.

   A LINK IN ONE KEEPS THE BOARD: a trip's opens on the board, and any other
   opens in a tab of its own.

   Needs data.js, pair.js, away.js and windows.js, loaded first.
   ========================================================================== */
(() => {
  'use strict';

  const panels = window.SchedulerPanels;
  if (!panels) return;

  // Each record: its page, what that page runs for it that the board does not, and what the window is called.
  const RECORDS = {
    driver: { page: 'drivers.html', record: () => window.SchedulerDriverRecord, label: () => 'the driver',
      scripts: ['document-status.js', 'driver-record.js', 'driver-forms.js', 'driver-send.js'] },
    bus: { page: 'fleet.html', record: () => window.SchedulerBusRecord, label: () => `the ${window.SchedulerVehicles.word(1)}`,
      scripts: ['inspection-items.js', 'bus-record.js'] },
    customer: { page: 'customers.html', record: () => window.SchedulerCustomerRecord, label: () => 'the customer',
      scripts: ['document-status.js', 'customer-record.js'] },
  };

  // Each script a record brought, by its address, so two that share one both wait for it.
  const brought = new Map();
  const run = src => {
    if (!brought.has(src)) brought.set(src, load(src));
    return brought.get(src);
  };
  const load = src => new Promise((done, failed) => {
    if (document.querySelector(`script[src="${src}"]`)) { done(); return; }
    const script = document.createElement('script');
    script.src = src;
    script.addEventListener('load', () => done());
    script.addEventListener('error', () => { script.remove(); brought.delete(src); failed(new Error(`${src} did not load.`)); });
    document.body.append(script);
  });

  const plain = e => e.button === 0 && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

  function recordWindow(name, { page: PAGE, scripts, record, label }) {
    const host = document.getElementById(`scheduler-${name}-column`);
    const address = (id, tab) => `${PAGE}?id=${encodeURIComponent(id)}${tab ? `#${tab}` : ''}`;

    async function bring() {
      if (!host.firstElementChild) {
        const answer = await fetch(PAGE, { cache: 'no-cache' });
        if (!answer.ok) throw new Error(`${PAGE} answered ${answer.status}.`);
        const page = new DOMParser().parseFromString(await answer.text(), 'text/html');
        // Published, a script's address carries a stamp of what it holds, tools/stamp-files.mjs's.
        const from = root => [...root.querySelectorAll('script[src]')].map(script => script.getAttribute('src'));
        const file = src => src.split('?')[0];
        const ours = [...from(document), ...scripts];
        if (from(page).some(src => ours.some(own => own !== src && file(own) === file(src)))) throw new Error(`${PAGE} was published after this board.`);
        const lacks = node => !document.getElementById(node.id);
        document.querySelector('symbol')?.parentNode.append(...[...page.querySelectorAll('symbol')].filter(lacks));
        document.body.append(...[...page.querySelectorAll('.rux--modal')].filter(lacks));
        host.append(...page.getElementById(host.id).childNodes);
        window.Rux?.datePicker?.init?.(host);
        for (const input of host.querySelectorAll('input[type="tel"]')) window.SchedulerPhone.dress(input);
      }
      for (const src of scripts) await run(src);
      record().connect(window.Rux.account.client);
      window.SchedulerWindows.floatingWindow(host, '.rux--side-panel__header', label(), panels.recordPlace);
    }

    let ready = null;
    let opener = null;
    async function show(id, tab, from) {
      try {
        await (ready ??= bring());
      } catch {
        ready = null;
        location.href = address(id, tab);
        return;
      }
      if (host.hidden) {
        if (!(await panels.room(name, panels.listOf(from)))) return;
        opener = from;
      }
      record().open(id, tab);
    }

    // Shown or closed, the board is laid out again and focus goes in, or back to what opened it.
    document.addEventListener(`scheduler:${name}-shown`, e => {
      panels.place();
      if (e.detail.open) {
        document.getElementById(`scheduler-${name}-close`).focus();
        return;
      }
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      opener = null;
    });

    document.addEventListener('click', e => {
      const a = plain(e) && e.target.closest?.('a[href]');
      if (!a) return;
      const to = new URL(a.href, location.href);
      if (to.origin !== location.origin || to.pathname !== new URL(PAGE, location.href).pathname || !to.searchParams.has('id')) return;
      if (open(name, to.searchParams.get('id'), to.hash.slice(1) || null, a)) e.preventDefault();
    });
    host.addEventListener('click', e => {
      const a = plain(e) && e.target.closest('a[href]');
      if (!a || a.target || a.id === `scheduler-${name}-cancel`) return;
      if (!document.dispatchEvent(new CustomEvent('scheduler:open-trip', { detail: { href: a.href, opener: a }, cancelable: true }))) {
        e.preventDefault();
        return;
      }
      a.target = '_blank';
      a.rel = 'noopener';
    });
    return show;
  }

  const shows = Object.fromEntries(Object.entries(RECORDS).map(([name, how]) => [name, recordWindow(name, how)]));
  function open(name, id, tab = null, from = document.activeElement) {
    if (panels.phone.matches) return false;
    void shows[name](id, tab, from);
    return true;
  }

  window.SchedulerRecordWindow = { open };
})();
