//
// DOES THE BEHAVIOUR LAYER STILL DO WHAT IT CLAIMS? — paste into a rendered
// page's console, or fetch it from the server the way the other browser tools
// are run.
//
// WHY THIS EXISTS. Markup and CSS have fourteen gates, a coverage ratchet, a
// provenance requirement and a CI job. `js/` had none of it: 1,942 lines across
// twelve modules whose only verification was a person clicking and forming an
// opinion. Both real bugs found on 2026-08-28/29 were behaviour, not markup —
// a batch bar keeping focusable buttons inside an `aria-hidden` subtree, and an
// overflow menu covering the last 8px of its own trigger in nine places. Neither
// is visible to a gate that reads a file, and `check-runtime-classes` declares
// itself blind to "anything behind an interaction."
//
// THE THIRD ANSWER. This looked like a choice between adding a
// headless browser — "a real change to what the project is" — and accepting that
// behaviour regressions are caught by people. There is a third option, and it is
// the one this file takes: write the assertions as a BROWSER TOOL, like the four
// that already exist. No dependency, no runner, no framework. A person still
// triggers it, but what they get back is a pass/fail list instead of an
// impression.
//
// WHAT THAT DOES NOT BUY. It does not run in CI, and it is not a substitute for
// the headless-browser decision — it makes that decision less urgent, not moot.
// Every case here is SYNCHRONOUS: a module that lands focus in a microtask has
// its class and attribute contract checked and its focus destination left alone,
// because a tool that returns a value cannot wait. Those are named in the case
// list rather than quietly skipped.
//
// EVERY CASE RESTORES WHAT IT TOUCHED, so the tool is idempotent and can run
// beside the other browser gates without poisoning them. That matters here more
// than elsewhere: `check-runtime-classes` must see an untouched page, and this
// one deliberately touches everything.
//
// IT ASSERTS THE CONTRACT EACH MODULE STATES ABOUT ITSELF, not an idea of how
// the component ought to work. Where a module's header names a rule — "only
// `--expanded` is toggled", "the surface is a sibling, never a child" — that
// sentence is the assertion.
//
(() => {
  const cases = [];
  // `ok` IS COERCED, so only `skip()` can ever produce `null`. Several
  // assertions are written as `node && test(node)`, which yields null rather
  // than false when the node is missing — harmless while `!c.ok` sorted the
  // cases, and a silent reclassification of a real failure into a skip once
  // `null` came to mean absence. Measured 2026-09-08: with `#tabs` emptied,
  // `its panel is shown` reported SKIP where the honest answer is FAIL.
  const record = (module, name, ok, detail) =>
    cases.push({ module, name, ok: !!ok, detail: ok ? '' : detail });
  // ABSENT IS NOT BROKEN, AND BROKEN IS NOT ABSENT. `ok: null` means the page
  // does not carry the component, so there was nothing to assert; `ok: false`
  // stays what it always was, a contract the page claims and does not keep.
  // THE LINE BETWEEN THEM IS THE COMPONENT ROOT: root missing is a skip, root
  // present with a required descendant or relationship missing is a FAILURE.
  // Written down because the first draft of this change (2026-09-08) skipped
  // both, which quietly retired five contracts — a table with rows and no
  // batch bar, a tablist that cannot rove, a number input with one stepper, a
  // modal trigger naming nothing, and a shell action controlling nothing.
  const skip = (module, name, detail) =>
    cases.push({ module, name, ok: null, detail });

  const q = sel => document.querySelector(sel);
  const has = (el, c) => !!el && el.classList.contains(c);
  // SCOPE IS CHOSEN ONCE PER CASE, NEVER PER QUERY. The sink lays each
  // component out in a `<section id>`; a page built from `templates/` does not.
  // So the section is the scope where it exists and the document is the scope
  // where it does not, and every query for one case comes from that SAME root.
  // A PER-QUERY FALLBACK LETS A BROKEN SINK SECTION ESCAPE, AND IT WAS
  // MEASURED DOING SO. The sink carries ten `[role="tablist"]`, three of them
  // outside `#tabs`, and fifteen `button[role="combobox"]`, seven outside
  // `#dropdown`. Emptying `#tabs` of tablists on 2026-09-08 sent the per-query
  // version into the CONTENT SWITCHER, where it ran the tab assertions against
  // a different component and reported a failure that component never owed.
  const fixture = section => q(section) ?? document;

  // A real click. The modules bind at document level, so a synthetic
  // `dispatchEvent` on a detached path would miss the delegation entirely.
  const click = el => el.click();
  // Dispatched on the element, bubbling, because every module listens on
  // document. Not a trusted event — it cannot test what the browser does with a
  // key, only what our own handlers do with one, which is what is being checked.
  const key = (el, k) => el.dispatchEvent(
    new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

  // ── data-table: the batch bar ─────────────────────────────────────────────
  // The bug this file exists for. Closed must be aria-hidden with every button
  // out of the tab order; open must be neither. js/data-table.js moves the two
  // together because both derive from the same count.
  // THE FIRST DRAFT OF THIS CASE FAILED, AND THE TEST WAS WRONG. It clicked one
  // row twice and expected the bar to close, but sink/table.html ships its
  // SECOND row checked on purpose — `--active` is the state that table is
  // genuinely in at load, so check-coverage can see the class. One row still
  // selected keeps the bar open, correctly. A behaviour test has to drive the
  // page to a known state rather than assume one, or it measures the fixture.
  (() => {
    const root = fixture('#table');
    const rows = [...root.querySelectorAll(
      'tbody td.rux--table-column-checkbox input[type="checkbox"]')];
    const bar = root.querySelector('.rux--batch-actions');
    if (!rows.length) return skip('data-table', 'batch bar', 'no selectable table on this page');
    if (!bar) return record('data-table', 'batch bar', false,
      'a selectable table with no batch bar — js/data-table.js derives one from the same count');
    const was = rows.map(r => r.checked);
    const btns = () => [...bar.querySelectorAll('button')];
    const state = () => `aria-hidden=${bar.getAttribute('aria-hidden')} tabindex=[${btns().map(b => b.tabIndex)}]`;

    for (const r of rows) if (r.checked) click(r);          // known state: none selected
    record('data-table', 'with nothing selected the bar is hidden and out of the tab order',
      bar.getAttribute('aria-hidden') === 'true' && btns().every(b => b.tabIndex === -1)
      && !has(bar, 'rux--batch-actions--active'), state());

    click(rows[0]);
    record('data-table', 'selecting a row opens it and returns its buttons to the tab order',
      bar.getAttribute('aria-hidden') === 'false' && btns().every(b => b.tabIndex === 0)
      && has(bar, 'rux--batch-actions--active'), state());

    click(rows[0]);
    record('data-table', 'deselecting the last row closes it and takes them back out',
      bar.getAttribute('aria-hidden') === 'true' && btns().every(b => b.tabIndex === -1)
      && !has(bar, 'rux--batch-actions--active'), state());

    rows.forEach((r, i) => { if (r.checked !== was[i]) click(r); });
  })();

  // ── menu: the overflow list sits below its trigger ────────────────────────
  // The second bug. Carbon's CSS pre-positions at 32px for an `sm` trigger while
  // the trigger defaults to `md` at 40px, so without the module writing an
  // offset the list covers 8px of the button that opens it.
  (() => {
    const root = fixture('#overflow-menu');
    // `.ks-row` is sink furniture; off the sink the wrapper is the trigger's
    // own parent, which keeps the trigger and its list one pairing.
    const wrap = root.querySelector('.ks-row > div')
      ?? root.querySelector('button.rux--overflow-menu')?.parentElement;
    const trigger = wrap?.querySelector('button.rux--overflow-menu');
    const list = wrap?.querySelector('.rux--overflow-menu-options');
    if (!trigger) return skip('menu', 'overflow offset', 'no overflow menu on this page');
    if (!list) return record('menu', 'overflow offset', false,
      'an overflow trigger with no options list in its wrapper');

    click(trigger);
    const tr = trigger.getBoundingClientRect(), lr = list.getBoundingClientRect();
    const overlap = Math.round(tr.bottom - lr.top);
    record('menu', 'an open overflow list is flush below its trigger, not over it',
      overlap === 0, `overlaps by ${overlap}px`);
    record('menu', 'the trigger reports itself expanded',
      trigger.getAttribute('aria-expanded') === 'true',
      `aria-expanded=${trigger.getAttribute('aria-expanded')}`);

    click(trigger);
    record('menu', 'closing clears the offset it wrote',
      list.style.insetBlockStart === '', `left "${list.style.insetBlockStart}"`);
  })();

  // ── menu: a submenu opens beside its item and closes back to it ───────────
  // An item with aria-haspopup holds its submenu, as Carbon renders it, so the
  // arrows have to rove the parent's own items and never the submenu's.
  (() => {
    const root = fixture('#menu');
    const item = root.querySelector('.rux--menu > .rux--menu-item[aria-haspopup="true"]');
    const sub = item?.querySelector(':scope > .rux--menu');
    const menu = item?.closest('.rux--menu');
    const trigger = menu?.id ? document.querySelector(`[data-rux-open="${menu.id}"]`) : null;
    if (!item) return skip('menu', 'submenu', 'no menu item with a submenu on this page');
    if (!sub) return record('menu', 'submenu', false, 'an item with aria-haspopup and no .rux--menu inside it');
    if (!trigger) return skip('menu', 'submenu', 'the menu holding the submenu has no trigger');

    click(trigger);
    key(item, 'ArrowRight');
    const ir = item.getBoundingClientRect(), sr = sub.getBoundingClientRect();
    record('menu', 'ArrowRight opens the submenu and marks its item expanded',
      has(sub, 'rux--menu--open') && item.getAttribute('aria-expanded') === 'true',
      `open=${has(sub, 'rux--menu--open')} aria-expanded=${item.getAttribute('aria-expanded')}`);
    record('menu', 'the submenu opens beside its item, not over it',
      Math.round(sr.left) === Math.round(ir.right) || Math.round(sr.right) === Math.round(ir.left),
      `item ${Math.round(ir.left)}-${Math.round(ir.right)}, submenu ${Math.round(sr.left)}-${Math.round(sr.right)}`);

    key(sub.querySelector('[role^="menuitem"]'), 'ArrowLeft');
    record('menu', 'ArrowLeft closes the submenu and returns focus to its item',
      !has(sub, 'rux--menu--open') && item.getAttribute('aria-expanded') === 'false'
      && document.activeElement === item,
      `open=${has(sub, 'rux--menu--open')} focus on the item=${document.activeElement === item}`);

    key(item, 'ArrowDown');
    record('menu', 'the arrows rove the parent menu and never into the closed submenu',
      document.activeElement?.closest('.rux--menu') === menu,
      `focus in ${document.activeElement?.closest('.rux--menu')?.getAttribute('aria-label') ?? 'the parent menu'}`);

    click(trigger);
  })();

  // ── tabs: roving tabindex, and the panel follows ──────────────────────────
  (() => {
    const root = fixture('#tabs');
    const list = root.querySelector('[role="tablist"]');
    if (!list) return skip('tabs', 'roving tabindex', 'no tablist on this page');
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    if (tabs.length < 2) return record('tabs', 'roving tabindex', false,
      `a tablist carrying ${tabs.length} tab(s) — roving is what a tablist is for`);
    const first = tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0];
    const other = tabs.find(t => t !== first);

    click(other);
    const sel = other.getAttribute('aria-selected') === 'true'
      && first.getAttribute('aria-selected') === 'false';
    record('tabs', 'selecting a tab deselects the previous one', sel,
      `selected=[${tabs.map(t => t.getAttribute('aria-selected'))}]`);
    record('tabs', 'exactly one tab is in the tab order',
      tabs.filter(t => t.tabIndex === 0).length === 1,
      `tabindex=[${tabs.map(t => t.tabIndex)}]`);

    // A VERTICAL TABLIST ANSWERS UP AND DOWN, and until 2026-08-29 it answered
    // Left and Right instead — vertical was read off aria-orientation, which
    // neither Carbon nor this markup sets, so the axis never swapped.
    // Its own root, not a part of the horizontal one: a page with no vertical
    // tabs is not a page with a broken tablist.
    const vroot = q('.rux--tabs--vertical');
    const vlist = vroot?.querySelector('[role="tablist"]');
    if (!vroot) {
      skip('tabs', 'a vertical tablist answers the vertical arrows',
        'no vertical tablist on this page');
    } else if (!vlist) {
      record('tabs', 'a vertical tablist answers the vertical arrows', false,
        'a vertical tabs root with no tablist inside it');
    } else {
      const vt = [...vlist.querySelectorAll('[role="tab"]')];
      const at = () => vt.indexOf(document.activeElement);
      vt[0].focus();
      key(document.activeElement, 'ArrowDown');
      const down = at();
      vt[0].focus();
      key(document.activeElement, 'ArrowRight');
      const right = at();
      vt[0].focus();
      record('tabs', 'a vertical tablist answers the vertical arrows',
        down === 1 && right === 0,
        `ArrowDown -> ${down} (want 1), ArrowRight -> ${right} (want 0, it is the wrong axis)`);
    }
    const panel = document.getElementById(other.getAttribute('aria-controls'));
    record('tabs', 'its panel is shown and the others are hidden',
      panel && !panel.hidden, panel ? `hidden=${panel.hidden}` : 'no panel for aria-controls');

    click(first);
  })();

  // ── content switcher: a tablist with no panels, where selection follows focus
  (() => {
    const root = q('#content-switcher');
    const SEL = 'rux--content-switcher--selected';
    const all = root ? [...root.querySelectorAll('.rux--content-switcher[role="tablist"]')] : [];
    const enabled = sw => [...sw.querySelectorAll('.rux--content-switcher-btn')].filter(o => !o.disabled);
    const sw = all.find(s => !s.matches('.rux--content-switcher--icon-only') && enabled(s).length > 1);
    if (!sw) return skip('content-switcher', 'selecting an option deselects the previous one',
      'no content switcher with two enabled options on this page');
    const opts = enabled(sw);
    const first = opts.find(o => o.classList.contains(SEL)) || opts[0];
    const other = opts.find(o => o !== first);
    const state = () => opts.map(o => `${o.getAttribute('aria-selected')}/${o.tabIndex}${o.classList.contains(SEL) ? '/sel' : ''}`);

    let heard = 0;
    const hear = () => { heard += 1; };
    sw.addEventListener('rux:content-switcher-selected', hear);
    click(other);
    record('content-switcher', 'selecting an option deselects the previous one',
      other.classList.contains(SEL) && other.getAttribute('aria-selected') === 'true'
        && !first.classList.contains(SEL) && first.getAttribute('aria-selected') === 'false',
      `options=[${state()}]`);
    record('content-switcher', 'exactly one option is in the tab order',
      opts.filter(o => o.tabIndex === 0).length === 1 && other.tabIndex === 0,
      `options=[${state()}]`);
    click(other);
    record('content-switcher', 'the event fires when the selection changes, and only then',
      heard === 1, `heard ${heard} event(s) after two clicks on one option`);
    // A page sets the selection too, from saved state. That must neither pull
    // focus to the switcher nor tell the page about its own change.
    document.activeElement?.blur();
    window.Rux.contentSwitcher.select(sw, first, { focus: false, silent: true });
    record('content-switcher', 'a quiet select moves the selection with no event and no focus',
      first.classList.contains(SEL) && heard === 1 && !sw.contains(document.activeElement),
      `options=[${state()}], heard ${heard}, focus ${sw.contains(document.activeElement) ? 'inside' : 'outside'} the switcher`);
    sw.removeEventListener('rux:content-switcher-selected', hear);

    // THE ARROWS WRAP, which is the difference from a combobox and the same as
    // the tabs: ArrowRight on the last option lands on the first.
    const last = opts[opts.length - 1];
    click(last);
    key(last, 'ArrowRight');
    record('content-switcher', 'ArrowRight on the last option wraps to the first',
      opts[0].classList.contains(SEL) && document.activeElement === opts[0],
      `options=[${state()}], focus on option ${opts.indexOf(document.activeElement)}`);
    key(opts[0], 'ArrowLeft');
    record('content-switcher', 'ArrowLeft on the first option wraps to the last',
      last.classList.contains(SEL) && document.activeElement === last,
      `options=[${state()}], focus on option ${opts.indexOf(document.activeElement)}`);
    // Carbon's switcher does not answer Home, which its tabs do.
    key(last, 'Home');
    record('content-switcher', 'Home moves nothing', last.classList.contains(SEL), `options=[${state()}]`);
    click(first);

    // The icon-only variant: the wrapper carries the state Carbon's divider
    // rules read, so it has to move with the option.
    const W = 'rux--content-switcher-popover--selected';
    const icon = all.find(s => s.matches('.rux--content-switcher--icon-only') && enabled(s).length > 1);
    if (!icon) {
      skip('content-switcher', "an icon-only option's wrapper follows the selection", 'no icon-only switcher with two enabled options on this page');
    } else {
      const io = enabled(icon);
      const was = io.find(o => o.classList.contains(SEL)) || io[0];
      const next = io.find(o => o !== was);
      click(next);
      const wraps = io.map(o => o.closest('.rux--content-switcher-popover__wrapper'));
      record('content-switcher', "an icon-only option's wrapper follows the selection",
        wraps.every(Boolean) && wraps.filter(w => w.classList.contains(W)).length === 1
          && next.closest('.rux--content-switcher-popover__wrapper').classList.contains(W),
        `wrappers selected=[${wraps.map(w => w?.classList.contains(W))}]`);
      click(was);
    }

    // A switcher whose options are all disabled offers no tab stop.
    const dead = all.find(s => enabled(s).length === 0);
    if (!dead) skip('content-switcher', 'a disabled switcher has no tab stop', 'no fully disabled switcher on this page');
    else {
      const stops = [...dead.querySelectorAll('.rux--content-switcher-btn')].map(o => o.tabIndex);
      record('content-switcher', 'a disabled switcher has no tab stop', stops.every(t => t === -1), `tabindex=[${stops}]`);
    }
  })();

  // ── accordion: the attribute and the class move together ──────────────────
  (() => {
    const root = fixture('#accordion');
    const head = root.querySelector('.rux--accordion__heading');
    if (!head) return skip('accordion', 'toggle', 'no accordion on this page');
    const item = head.closest('.rux--accordion__item');
    const before = head.getAttribute('aria-expanded');

    click(head);
    const flipped = head.getAttribute('aria-expanded') !== before
      && has(item, 'rux--accordion__item--active') === (head.getAttribute('aria-expanded') === 'true');
    record('accordion', 'a heading toggles aria-expanded and the item class together',
      flipped, `aria-expanded ${before} -> ${head.getAttribute('aria-expanded')}, ` +
      `--active=${has(item, 'rux--accordion__item--active')}`);

    click(head);
    record('accordion', 'and toggles back', head.getAttribute('aria-expanded') === before,
      `ended at ${head.getAttribute('aria-expanded')}`);

    // aria-controls NAMES THE CONTENT, which is where Carbon points it. This
    // module pointed at the wrapper until 2026-08-29 — both resolve, but only
    // one matches the component being copied.
    const target = document.getElementById(head.getAttribute('aria-controls'));
    record('accordion', 'aria-controls names the content panel',
      !!target && target.classList.contains('rux--accordion__content'),
      `aria-controls=${head.getAttribute('aria-controls')} -> ${target ? target.className : 'nothing'}`);

    // THE DECLINE, ASSERTED. Carbon implements no arrow-key navigation here and
    // neither does this; without a case saying so, adding it later would look
    // like a fix rather than a divergence.
    const heads = [...root.querySelectorAll('.rux--accordion__heading')];
    head.focus();
    const wasFocus = document.activeElement;
    const wasExpanded = heads.map(h => h.getAttribute('aria-expanded')).join(',');
    key(head, 'ArrowDown');
    key(head, 'End');
    record('accordion', 'arrow keys are declined, as Carbon declines them',
      document.activeElement === wasFocus
      && heads.map(h => h.getAttribute('aria-expanded')).join(',') === wasExpanded,
      `focus moved: ${document.activeElement !== wasFocus}, expanded now ${heads.map(h => h.getAttribute('aria-expanded')).join(',')}`);
  })();

  // ── modal + the overlay kernel ────────────────────────────────────────────
  // Focus lands in a microtask, so this checks the class and attribute contract
  // and leaves where focus went to check-a11y.
  (() => {
    const root = fixture('#modal');
    const trigger = root.querySelector('[data-rux-open]');
    if (!trigger) return skip('modal', 'open and dismiss', 'no modal trigger on this page');
    const modal = document.getElementById(trigger.getAttribute('data-rux-open'));
    if (!modal) return record('modal', 'open and dismiss', false,
      `the trigger names #${trigger.getAttribute('data-rux-open')} and no such element exists`);

    click(trigger);
    record('modal', 'a trigger opens the surface it names',
      has(modal, 'is-visible'), `class="${modal.className}"`);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    record('modal', 'Escape dismisses it through the kernel',
      !has(modal, 'is-visible'), `still visible: ${has(modal, 'is-visible')}`);

    // WHERE THE DIALOG ROLE LIVES. Carbon puts role=presentation on the scrim
    // and the dialog on the container; ours had it the other way until
    // 2026-08-29, which made the full-viewport backdrop the dialog.
    const container = modal.querySelector('.rux--modal-container');
    record('modal', 'the container is the dialog, not the scrim',
      modal.getAttribute('role') === 'presentation'
      && container?.getAttribute('role') === 'dialog'
      && container?.getAttribute('aria-modal') === 'true',
      `root role=${modal.getAttribute('role')}, `
      + `container role=${container?.getAttribute('role')} aria-modal=${container?.getAttribute('aria-modal')}`);

    // aria-expanded described a region that expands in place. A dialog is not
    // one, and Carbon sets nothing on the trigger at all.
    click(trigger);
    const expandedWhileOpen = trigger.getAttribute('aria-expanded');
    key(document, 'Escape');
    record('modal', 'the trigger is never given aria-expanded',
      expandedWhileOpen === null && trigger.getAttribute('aria-expanded') === null,
      `while open: ${expandedWhileOpen}, after close: ${trigger.getAttribute('aria-expanded')}`);
  })();

  // ── ui-shell: the hamburger, and what does NOT dismiss the nav ───────────
  // Confirmed on components-ui-shell-header--header-w-side-nav at 900px
  // 2026-08-29: --expanded alone takes the nav 0 to 256px, the glyph becomes
  // an X, aria-label swaps to "Close menu", Escape closes it, and an outside
  // press does not.
  (() => {
    const root = fixture('#ui-shell');
    const trigger = root.querySelector('.rux--header__menu-trigger');
    const nav = root.querySelector('.rux--side-nav');
    if (!trigger) return skip('ui-shell', 'hamburger', 'no shell here');
    if (!nav) return record('ui-shell', 'hamburger', false,
      'a menu trigger with no side nav in the same shell');
    const EXP = 'rux--side-nav--expanded';
    const glyph = () => trigger.querySelector('svg use')?.getAttribute('href');

    // Drive it to a known closed state first; the sink ships this nav open.
    if (has(nav, EXP)) click(trigger);
    const closedGlyph = glyph(), closedLabel = trigger.getAttribute('aria-label');

    click(trigger);
    record('ui-shell', 'the hamburger opens the nav and becomes an X',
      has(nav, EXP) && glyph() === '#i-close'
      && trigger.getAttribute('aria-expanded') === 'true',
      `--expanded=${has(nav, EXP)}, glyph=${glyph()}, aria-expanded=${trigger.getAttribute('aria-expanded')}`);

    // THE NAME MOVES WITH THE GLYPH. Until 2026-08-29 the icon became an X
    // while aria-label still read "Open menu".
    record('ui-shell', 'and its accessible name changes with it',
      trigger.getAttribute('aria-label') !== closedLabel,
      `label stayed "${trigger.getAttribute('aria-label')}"`);

    // AN OUTSIDE PRESS MUST NOT CLOSE IT. Carbon leaves it open; a nav is part
    // of the page, not a surface over it.
    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    record('ui-shell', 'an outside press does not dismiss the nav',
      has(nav, EXP), `--expanded=${has(nav, EXP)} after a press on the body`);

    key(document, 'Escape');
    record('ui-shell', 'but Escape does',
      !has(nav, EXP) && glyph() === closedGlyph,
      `--expanded=${has(nav, EXP)}, glyph=${glyph()}`);
  })();

  // ── ui-shell: the collapsible nav, which opens over the page as a panel ──
  // js/ui-shell.js: a nav carrying `--side-nav--hidden` closes on an outside
  // press and marks its hamburger `header__action--active`, as the switcher
  // panel does. The sink's own page shell is one; the fixture above is not.
  (() => {
    const nav = q('.rux--side-nav--hidden');
    if (!nav) return skip('ui-shell', 'collapsible nav', 'no collapsible nav here');
    const trigger = nav.closest('.rux--header')?.querySelector('.rux--header__menu-toggle');
    if (!trigger) return record('ui-shell', 'collapsible nav', false,
      'a collapsible nav with no hamburger in its header');
    const EXP = 'rux--side-nav--expanded', ACTIVE = 'rux--header__action--active';
    if (has(nav, EXP)) click(trigger);

    click(trigger);
    record('ui-shell', 'the collapsible nav opens and marks its hamburger active',
      has(nav, EXP) && has(trigger, ACTIVE),
      `--expanded=${has(nav, EXP)}, active=${has(trigger, ACTIVE)}`);

    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    record('ui-shell', 'an outside press closes it, as it does the panel',
      !has(nav, EXP) && !has(trigger, ACTIVE),
      `--expanded=${has(nav, EXP)}, active=${has(trigger, ACTIVE)} after a press on the body`);
    if (has(nav, EXP)) click(trigger);
  })();

  // ── ui-shell: the switcher panel, which DOES dismiss on an outside press ─
  // Confirmed on components-ui-shell-header--header-w-actions-and-switcher
  // 2026-09-02: a press expands the panel 0 to 256px and marks the action
  // active, the links' tabindex goes -1 to 0, a second press closes it, an
  // outside press closes it, Escape closes it, focus stays where it was.
  (() => {
    // BY NAME SINCE 2026-09-02: the Account action carries aria-expanded too
    // now, and comes first, so "the first expandable action" stopped being the
    // switcher. Each action names its panel with aria-controls.
    const root = fixture('#ui-shell');
    const trigger = root.querySelector('.rux--header__action[aria-label="App switcher"]');
    if (!trigger) return skip('ui-shell', 'switcher', 'no switcher here');
    const panel = document.getElementById(trigger.getAttribute('aria-controls') || '');
    if (!panel) return record('ui-shell', 'switcher', false,
      `the action controls "${trigger.getAttribute('aria-controls')}" and no such element exists`);
    const EXP = 'rux--header-panel--expanded';
    const link = panel.querySelector('a');
    if (has(panel, EXP)) click(trigger);

    click(trigger);
    record('ui-shell', 'the switcher opens its panel and marks the action active',
      has(panel, EXP) && has(trigger, 'rux--header__action--active')
      && trigger.getAttribute('aria-expanded') === 'true' && link?.tabIndex === 0,
      `--expanded=${has(panel, EXP)}, active=${has(trigger, 'rux--header__action--active')}, tabindex=${link?.tabIndex}`);

    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    record('ui-shell', 'an outside press closes the panel, unlike the persistent nav',
      !has(panel, EXP) && link?.tabIndex === -1,
      `--expanded=${has(panel, EXP)}, tabindex=${link?.tabIndex}`);

    click(trigger);
    key(document, 'Escape');
    record('ui-shell', 'and so does Escape',
      !has(panel, EXP) && trigger.getAttribute('aria-expanded') === 'false',
      `--expanded=${has(panel, EXP)}`);

    click(trigger); click(trigger);
    record('ui-shell', 'and a second press',
      !has(panel, EXP), `--expanded=${has(panel, EXP)} after two presses`);

    // FOCUS NEVER STAYS IN A SHUT PANEL. Escape with the cursor on a link in
    // the panel left it there, out of sight, at zero width.
    if (link) {
      const before = document.activeElement;
      click(trigger); link.focus();
      key(document, 'Escape');
      record('ui-shell', 'Escape from inside the panel returns focus to its action',
        document.activeElement === trigger, `focus on ${document.activeElement?.className || document.activeElement?.tagName}`);
      before?.focus?.();
    }
  })();

  // ── ui-shell: the account panel, the header's one ────────────────────────
  // js/ui-shell.js resolves a panel through aria-controls when the action
  // names one: the Account action opens #rux-account-panel, a second press
  // closes it, and a field in it is in the tab order only while it is open.
  //
  // THIS CASE IS DOCUMENT-SCOPED, where the two above it are scoped to their
  // section. `aria-controls` names an id, and an id is the document's, so the
  // action and its panel are found the same way. The sink's ui-shell specimen
  // carries ks- ids and is not what this drives: it follows the shell that
  // owns the id, the page's own on kitchen-sink.html and a consumer's on a
  // consumer page.
  //
  // A SHELL NOT YET MOVED ONTO THE ONE PANEL keeps a switcher panel beside
  // it, and there the second half asserts what it always did: opening the
  // switcher closes the account panel, because the kernel keeps one
  // dismissible surface on the stack.
  (() => {
    const account = document.querySelector('.rux--header__action[aria-controls="rux-account-panel"]');
    const ap = document.getElementById('rux-account-panel');
    if (!account && !ap?.classList.contains('rux--header-panel')) return skip('ui-shell', 'account panel', 'no account panel here');
    if (!account || !ap) return record('ui-shell', 'account panel', false,
      `action account=${!!account}, #rux-account-panel=${!!ap}`);
    const EXP = 'rux--header-panel--expanded';
    if (has(ap, EXP)) click(account);
    const field = ap.querySelector('select, input');
    const shut = field?.tabIndex;

    click(account);
    record('ui-shell', 'the Account action opens its panel',
      has(ap, EXP) && account.getAttribute('aria-expanded') === 'true',
      `expanded=${has(ap, EXP)}, aria-expanded=${account.getAttribute('aria-expanded')}`);
    if (field) record('ui-shell', 'a field in the panel is in the tab order only while it is open',
      shut === -1 && field.tabIndex === 0, `closed=${shut}, open=${field.tabIndex}`);

    const grid = document.querySelector('.rux--header__action[aria-controls="rux-switcher-panel"]');
    const sp = document.getElementById('rux-switcher-panel');
    if (grid && sp) {
      click(grid);
      record('ui-shell', 'opening the switcher closes the account panel',
        has(sp, EXP) && !has(ap, EXP) && account.getAttribute('aria-expanded') === 'false',
        `account=${has(ap, EXP)}, switcher=${has(sp, EXP)}`);
      click(grid);
    } else {
      click(account);
      record('ui-shell', 'a second press closes it',
        !has(ap, EXP) && account.getAttribute('aria-expanded') === 'false',
        `expanded=${has(ap, EXP)}, aria-expanded=${account.getAttribute('aria-expanded')}`);
    }
  })();

  // ── profile and theme: the local profile round trip ──────────────────────
  // js/profile.js: a theme picked in the panel moves data-theme on <html> and
  // stores it, from the select the header's panel has or the radios a page
  // may still carry; a name, where the page has a field for one, stores as
  // typed. js/theme.js: apply() puts a stored theme on <html>
  // and refuses a value that does not look like a theme name, and it dresses
  // the shell's own zone — g100 under Carbon's four, the page's theme above
  // them, on that theme's layer-01. Everything touched — storage, the theme,
  // the name, the shell — is restored.
  (() => {
    const P = window.Rux?.profile, T = window.Rux?.theme;
    const panel = document.getElementById('rux-account-panel');
    if (!P || !T || !panel) return skip('profile', 'local profile', 'no account panel or modules here');
    const select = panel.querySelector('select#rux-profile-theme');
    const radio = panel.querySelector('input[name="rux-theme"][value="g90"]');
    const name = document.getElementById('rux-profile-name');
    if (!select && !radio) return record('profile', 'local profile', false,
      'inside the account panel: no theme select and no g90 radio');
    const html = document.documentElement;
    const shell = document.querySelector('.rux--header[data-theme]');
    const before = {
      theme: html.dataset.theme, stored: localStorage.getItem(T.KEY), name: name?.value,
      shell: shell?.getAttribute('data-theme'), shellBg: shell?.style.getPropertyValue('--rux-background'),
    };

    if (select) select.value = 'g90'; else radio.checked = true;
    (select ?? radio).dispatchEvent(new Event('change', { bubbles: true }));
    record('profile', 'a theme picked in the panel moves data-theme on <html> and stores it',
      html.dataset.theme === 'g90' && T.read()?.theme === 'g90',
      `data-theme=${html.dataset.theme}, stored=${T.read()?.theme}`);

    if (name) {
      name.value = 'Check';
      name.dispatchEvent(new Event('input', { bubbles: true }));
      record('profile', 'a typed name is stored',
        T.read()?.name === 'Check', `stored name=${T.read()?.name}`);
    }

    localStorage.setItem(T.KEY, JSON.stringify({ theme: 'g10' }));
    record('theme', 'apply() puts the stored theme on <html>',
      T.apply() === 'g10' && html.dataset.theme === 'g10', `data-theme=${html.dataset.theme}`);

    if (shell) {
      record('theme', "one of Carbon's four leaves the shell on g100",
        shell.getAttribute('data-theme') === 'g100' && !shell.style.getPropertyValue('--rux-background'),
        `shell data-theme=${shell.getAttribute('data-theme')}, --rux-background=${shell.style.getPropertyValue('--rux-background') || 'unset'}`);

      localStorage.setItem(T.KEY, JSON.stringify({ theme: 'ant-dark' }));
      T.apply();
      record('theme', 'a theme above those four takes the shell too, on its layer-01',
        shell.getAttribute('data-theme') === 'ant-dark'
          && shell.style.getPropertyValue('--rux-background') === 'var(--rux-layer-01)',
        `shell data-theme=${shell.getAttribute('data-theme')}, --rux-background=${shell.style.getPropertyValue('--rux-background') || 'unset'}`);

      localStorage.setItem(T.KEY, JSON.stringify({ theme: 'geist-dark' }));
      T.apply();
      record('theme', "geist-dark takes the shell on the page's own background",
        shell.getAttribute('data-theme') === 'geist-dark' && !shell.style.getPropertyValue('--rux-background'),
        `shell data-theme=${shell.getAttribute('data-theme')}, --rux-background=${shell.style.getPropertyValue('--rux-background') || 'unset'}`);
    }

    localStorage.setItem(T.KEY, JSON.stringify({ theme: 'not a theme!' }));
    html.dataset.theme = 'white';
    record('theme', 'and refuses a value that is not a theme name',
      T.apply() === null && html.dataset.theme === 'white', `data-theme=${html.dataset.theme}`);

    if (before.stored === null) localStorage.removeItem(T.KEY); else localStorage.setItem(T.KEY, before.stored);
    if (before.theme === undefined) delete html.dataset.theme; else html.dataset.theme = before.theme;
    if (shell) {
      if (before.shell == null) shell.removeAttribute('data-theme'); else shell.setAttribute('data-theme', before.shell);
      if (before.shellBg) shell.style.setProperty('--rux-background', before.shellBg);
      else shell.style.removeProperty('--rux-background');
    }
    if (name) name.value = before.name;
    window.dispatchEvent(new StorageEvent('storage', { key: T.KEY }));  // re-render the picker to the restored theme
  })();

  // ── tile: the collapsed cap is an inline value, and it round-trips ────────
  // Confirmed on components-tile--expandable 2026-08-29: Carbon's collapsed
  // tile carries style="max-height: 232px", expanding CLEARS it and adds
  // tile--is-expanded, collapsing restores it. The fold is visibility:hidden
  // and still occupies layout, which is why no class can express the height.
  (() => {
    const tile = fixture('#tile').querySelector('.rux--tile--expandable');
    if (!tile) return skip('tile', 'expand', 'no expandable tile here');
    const capped = tile.style.maxHeight;
    if (!capped) return record('tile', 'a collapsed tile carries an inline max-height',
      false, 'no inline max-height at load — the fold was never measured');
    record('tile', 'a collapsed tile carries an inline max-height', true, capped);

    click(tile);
    const openOk = has(tile, 'rux--tile--is-expanded') && tile.style.maxHeight === '';
    record('tile', 'expanding clears the cap and marks the tile expanded',
      openOk, `--is-expanded=${has(tile, 'rux--tile--is-expanded')}, maxHeight="${tile.style.maxHeight}"`);

    click(tile);
    record('tile', 'collapsing restores the same cap',
      !has(tile, 'rux--tile--is-expanded') && tile.style.maxHeight === capped,
      `maxHeight="${tile.style.maxHeight}" (was "${capped}")`);
  })();

  // ── popover: the container is what opens ──────────────────────────────────
  // Confirmed on components-popover--tab-tip 2026-08-29: clicking the trigger
  // toggles popover--open on the CONTAINER and aria-expanded on the trigger,
  // together, twice. Neither alone is the state.
  (() => {
    const container = fixture('#popover').querySelector('.rux--popover-container:not(.rux--tooltip)');
    if (!container) return skip('popover', 'toggle', 'no click popover here');
    const trigger = container.querySelector('button');
    if (!trigger) return record('popover', 'toggle', false, 'no trigger in the container');

    click(trigger);
    const opened = has(container, 'rux--popover--open')
      && trigger.getAttribute('aria-expanded') === 'true';
    record('popover', 'a click opens the container and marks the trigger expanded',
      opened, `open=${has(container, 'rux--popover--open')}, `
      + `aria-expanded=${trigger.getAttribute('aria-expanded')}`);

    key(document, 'Escape');
    record('popover', 'Escape closes it and clears aria-expanded',
      !has(container, 'rux--popover--open')
      && trigger.getAttribute('aria-expanded') === 'false',
      `open=${has(container, 'rux--popover--open')}, `
      + `aria-expanded=${trigger.getAttribute('aria-expanded')}`);
  })();

  // ── dismiss: removed, not hidden ──────────────────────────────────────────
  // js/dismiss.js states Carbon's React unmounts rather than hides, and that a
  // hidden-but-present element would keep answering querySelectorAll.
  (() => {
    const close = fixture('#notification').querySelector('.rux--inline-notification__close-button');
    if (!close) return skip('dismiss', 'removal', 'no dismissible notification here');
    const box = close.closest('.rux--inline-notification');
    const parent = box.parentNode, next = box.nextSibling;

    click(close);
    record('dismiss', 'dismissing removes the box from the DOM rather than hiding it',
      !box.isConnected, box.isConnected ? 'still connected' : '');

    if (!box.isConnected) parent.insertBefore(box, next);

    // FOCUS GOES TO THE NEXT ONE, which Carbon does too — measured on
    // components-tag--dismissible 2026-08-29, where dismissing the tag at
    // index 3 left focus on the tag that slid into index 3.
    // TWO DISMISSIBLE TAGS IS AN ARRANGEMENT THIS TEST NEEDS, not a contract
    // the tag component owes — unlike a tablist, which exists to rove. So one
    // tag skips rather than fails.
    const tags = [...fixture('#tags').querySelectorAll('.rux--tag')]
      .filter(t => t.querySelector('.rux--tag__close-icon'));
    // TWO IS ENOUGH: dismiss the first and the second is the "next". The sink
    // ships two dismissible tags because two is what the specimen needs, and a
    // test that asks for a third would be measuring the markup it demanded.
    if (tags.length < 2) {
      skip('dismiss', 'focus lands on the next dismissible',
        `only ${tags.length} dismissible tags here, need 2`);
    } else {
      const victim = tags[0];
      const wanted = tags[1].querySelector('.rux--tag__close-icon');
      const p2 = victim.parentNode, n2 = victim.nextSibling;
      click(victim.querySelector('.rux--tag__close-icon'));
      record('dismiss', 'focus lands on the next dismissible',
        document.activeElement === wanted,
        `focus on ${document.activeElement.tagName}.${(document.activeElement.className || '').split(' ')[0]}`);
      if (!victim.isConnected) p2.insertBefore(victim, n2);
    }
  })();

  // ── form-controls: the toggle ─────────────────────────────────────────────
  (() => {
    const toggle = fixture('#toggle').querySelector('.rux--toggle__button');
    if (!toggle) return skip('form-controls', 'toggle', 'no toggle on this page');
    const before = toggle.getAttribute('aria-checked');

    click(toggle);
    record('form-controls', 'the toggle flips aria-checked',
      toggle.getAttribute('aria-checked') !== before,
      `stayed ${toggle.getAttribute('aria-checked')}`);

    click(toggle);

    // THE STEPPERS STEP THE RIGHT WAY, and they are told apart by the class
    // Carbon marks them with. Until 2026-08-29 our markup carried neither
    // down-icon nor up-icon, so both sat at CSS `order: 0` and only DOM order
    // decided what a user saw — which made reading position work by accident.
    const num = fixture('#number').querySelector('.rux--number');
    const input = num?.querySelector('input[type="number"]');
    const btns = num ? [...num.querySelectorAll('.rux--number__control-btn')] : [];
    if (!num) {
      skip('form-controls', 'the steppers are marked up/down and step that way',
        'no number input on this page');
    } else if (!input || btns.length < 2) {
      record('form-controls', 'the steppers are marked up/down and step that way',
        false, `a number root with input=${!!input} and ${btns.length} control(s), need 2`);
    } else {
      const marked = btns.some(b => b.classList.contains('down-icon'))
        && btns.some(b => b.classList.contains('up-icon'));
      const start = Number(input.value);
      click(btns.find(b => b.classList.contains('up-icon')) ?? btns[1]);
      const afterUp = Number(input.value);
      click(btns.find(b => b.classList.contains('down-icon')) ?? btns[0]);
      const afterDown = Number(input.value);
      record('form-controls', 'the steppers are marked up/down and step that way',
        marked && afterUp === start + 1 && afterDown === start,
        `marked=${marked}, ${start} -> up ${afterUp} -> down ${afterDown}`);
    }
  })();

  // ── form-controls: the password field's button ────────────────────────────
  (() => {
    const button = fixture('#text-input').querySelector('.rux--text-input--password__visibility__toggle');
    const input = button?.closest('.rux--text-input__field-wrapper')?.querySelector('input');
    if (!button || !input) return skip('form-controls', 'the password button shows and hides', 'no password field on this page');
    const state = () => `${input.type}, ${button.getAttribute('aria-label')}, ${button.querySelector('use')?.getAttribute('href')}`;
    const start = state();
    click(button);
    const shown = state();
    click(button);
    record('form-controls', 'the password button shows and hides',
      shown === 'text, Hide password, #i-view--off' && state() === start && start.startsWith('password,'),
      `${start} -> ${shown} -> ${state()}`);
  })();

  // ── list-box: the dropdown its consumers are built from ───────────────────
  (() => {
    const trigger = fixture('#dropdown').querySelector('button[role="combobox"]');
    if (!trigger) return skip('list-box', 'open', 'no dropdown trigger on this page');
    const menu = trigger.closest('.rux--list-box')?.querySelector('.rux--list-box__menu');

    click(trigger);
    const open = trigger.getAttribute('aria-expanded') === 'true'
      && menu && menu.getBoundingClientRect().height > 0;
    record('list-box', 'the trigger opens a menu with height',
      open, `aria-expanded=${trigger.getAttribute('aria-expanded')}, ` +
      `height=${menu ? Math.round(menu.getBoundingClientRect().height) : 'n/a'}`);

    click(trigger);
    record('list-box', 'and closes it',
      trigger.getAttribute('aria-expanded') === 'false',
      `aria-expanded=${trigger.getAttribute('aria-expanded')}`);

    // BOTH OF THESE WERE WRONG UNTIL 2026-08-29, and both were found by driving
    // Carbon rather than by reading ours. They are here so the next edit to
    // list-box.js cannot quietly restore either.
    const cursor = () => {
      const id = trigger.getAttribute('aria-activedescendant');
      const opts = [...trigger.closest('.rux--list-box')
        .querySelectorAll('.rux--list-box__menu-item[role="option"]')];
      return opts.findIndex(o => o.id === id);
    };
    const opts = [...trigger.closest('.rux--list-box')
      .querySelectorAll('.rux--list-box__menu-item[role="option"]')];

    // SPACE IS INERT. Carbon leaves a closed dropdown closed; ours used to open
    // it, because ' ' is a length-1 key and fell through into typeahead.
    trigger.focus();
    key(trigger, ' ');
    record('list-box', 'space does not open a closed dropdown',
      trigger.getAttribute('aria-expanded') === 'false',
      `aria-expanded=${trigger.getAttribute('aria-expanded')} after Space`);

    // THE ARROWS CLAMP. Carbon stops at each end; ours used to wrap.
    key(trigger, 'ArrowDown');            // opens, cursor on the first option
    key(trigger, 'End');                  // jump to the last
    const atEnd = cursor();
    key(trigger, 'ArrowDown');            // must not wrap to the first
    record('list-box', 'ArrowDown clamps at the last option',
      cursor() === atEnd && atEnd === opts.length - 1,
      `was ${atEnd}, now ${cursor()}, of ${opts.length}`);

    key(trigger, 'Home');
    const atTop = cursor();
    key(trigger, 'ArrowUp');              // must not wrap to the last
    record('list-box', 'ArrowUp clamps at the first option',
      cursor() === atTop && atTop === 0,
      `was ${atTop}, now ${cursor()}`);
    key(trigger, 'Escape');
  })();

  // ── list-box: the combo box filters, picks and clears ─────────────────────
  // What list-box.js's COMBO BOX block confirms against Carbon, driven here with
  // synthetic input and key events on the input.
  (() => {
    const root = fixture('#combo-box').querySelector('.rux--combo-box');
    const input = root?.querySelector('.rux--list-box__field > input[role="combobox"]');
    if (!input || input.readOnly) return skip('list-box', 'combo box', 'no combo box on this page');
    const all = [...root.querySelectorAll('.rux--list-box__menu-item[role="option"]')];
    const clearBtn = root.querySelector('.rux--list-box__selection');
    const shown = () => all.filter(o => !o.hidden);
    const was = input.value;
    const type = text => {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };

    input.focus();
    const target = all[all.length - 1];
    const text = target?.textContent.trim() ?? '';
    type(text);
    record('list-box', 'typing filters a combo box to the options containing the text',
      input.getAttribute('aria-expanded') === 'true' && shown().includes(target)
      && shown().length < all.length,
      `aria-expanded=${input.getAttribute('aria-expanded')}, ${shown().length} of ${all.length} shown`);
    record('list-box', 'and puts the cursor on the first of them',
      !!shown()[0] && input.getAttribute('aria-activedescendant') === shown()[0].id,
      `aria-activedescendant=${input.getAttribute('aria-activedescendant')}`);

    key(input, 'Enter');
    record('list-box', 'Enter picks the cursor into the field, closes and shows the clear button',
      input.value === text && input.getAttribute('aria-expanded') === 'false'
      && has(target, 'rux--list-box__menu-item--active') && !!clearBtn && !clearBtn.hidden,
      `value="${input.value}", aria-expanded=${input.getAttribute('aria-expanded')}, ` +
      `clear hidden=${clearBtn?.hidden}`);

    key(input, 'Escape');
    record('list-box', 'Escape on a closed combo box clears the value and the selection',
      input.value === '' && !root.querySelector('.rux--list-box__menu-item--active')
      && shown().length === all.length && (!clearBtn || clearBtn.hidden),
      `value="${input.value}", ${shown().length} of ${all.length} shown`);

    if (input.value !== was) type(was);
    window.Rux?.listBox?.close(root);
    input.blur();
  })();

  // ── guide banner: collapse, the ends of the row, and close ──────────────
  // Paging itself is not asserted: the row scrolls smoothly, and a synchronous
  // tool reads the position before it has moved.
  (() => {
    const banner = fixture('#guidebanner').querySelector('.rux--guidebanner');
    if (!banner) return skip('guidebanner', 'collapse', 'no guide banner on this page');
    const toggle = banner.querySelector('.rux--guidebanner__toggle-button');
    if (!toggle) return record('guidebanner', 'collapse', false, 'no toggle in the banner');
    const collapsed = () => has(banner, 'rux--guidebanner__collapsible-collapsed');
    const was = collapsed(), label = toggle.textContent.trim();

    click(toggle);
    record('guidebanner', 'the toggle flips the collapsed class, aria-expanded and its label together',
      collapsed() === !was && toggle.getAttribute('aria-expanded') === String(was)
      && toggle.textContent.trim() !== label,
      `collapsed=${collapsed()}, aria-expanded=${toggle.getAttribute('aria-expanded')}, `
      + `label="${toggle.textContent.trim()}"`);
    click(toggle);
    record('guidebanner', 'a second press puts all three back',
      collapsed() === was && toggle.textContent.trim() === label,
      `collapsed=${collapsed()}, label="${toggle.textContent.trim()}"`);

    const back = banner.querySelector('.rux--guidebanner__back-button button');
    const next = banner.querySelector('.rux--guidebanner__next-button button');
    const row = banner.querySelector('.rux--guidebanner__carousel-elements');
    if (row && row.scrollWidth > row.clientWidth && row.scrollLeft === 0)
      record('guidebanner', 'at the start of a row that scrolls, Back is disabled and Next is not',
        back?.disabled === true && next?.disabled === false,
        `back.disabled=${back?.disabled}, next.disabled=${next?.disabled}`);

    const edge = banner.querySelector('.rux--guidebanner__carousel-elements-container--scrolled');
    record('guidebanner', 'the row\'s edges carry their fade inline',
      /linear-gradient/.test(edge?.style.background ?? ''), `background="${edge?.style.background}"`);

    const close = banner.querySelector('.rux--guidebanner__close-button button');
    if (close) {
      const parent = banner.parentNode, after = banner.nextSibling;
      click(close);
      record('guidebanner', 'close takes the banner out of the DOM', !banner.isConnected,
        banner.isConnected ? 'still connected' : '');
      if (!banner.isConnected) parent.insertBefore(banner, after);
    }
  })();

  // ── tag overflow: what does not fit is counted and listed ───────────────
  (() => {
    const root = fixture('#tag-overflow').querySelector('.rux--tag-overflow');
    if (!root) return skip('tag-overflow', 'fit', 'no tag overflow on this page');
    const row = root.querySelector('.rux--tag-overflow__visible-tags');
    const indicator = row?.querySelector('.rux--tag-overflow__indicator');
    if (!indicator) return record('tag-overflow', 'fit', false, 'no count in the row');
    const holders = () => [...row.children].filter(el => el !== indicator);
    const hidden = () => holders().filter(el => el.hidden);
    const listed = () => [...root.querySelectorAll('.rux--tag-overflow-popover__tag-item')]
      .map(li => li.textContent.trim());
    const count = () => root.querySelector('.rux--tag-overflow-popover__trigger')?.textContent.trim();
    const width = root.style.maxInlineSize;

    root.style.maxInlineSize = '8rem';
    window.Rux.tagOverflow.fit(root);
    const cut = hidden();
    record('tag-overflow', 'in a narrow row the count and the list both name the hidden tags',
      cut.length > 0 && count() === `+${cut.length}`
      && listed().join('|') === cut.map(el => el.textContent.trim()).join('|'),
      `hidden=${cut.length}, count="${count()}", listed=${listed().length}`);

    root.style.maxInlineSize = '200rem';
    window.Rux.tagOverflow.fit(root);
    record('tag-overflow', 'in a row with room every tag shows and the count is gone',
      hidden().length === 0 && indicator.hidden, `hidden=${hidden().length}, count hidden=${indicator.hidden}`);

    root.style.maxInlineSize = width;
    window.Rux.tagOverflow.fit(root);
  })();

  // ── notifications panel: its button, a dismissal, and the empty state ───
  (() => {
    const panel = fixture('#notifications-panel').querySelector('.rux--notifications-panel__container');
    if (!panel) return skip('notifications-panel', 'dismissal', 'no notifications panel on this page');
    const trigger = panel.id && document.querySelector(`[aria-controls="${panel.id}"]`);
    const notes = () => panel.querySelectorAll('.rux--notifications-panel__notification');
    const before = panel.innerHTML, wasHidden = panel.hidden;
    const main = panel.querySelector('.rux--notifications-panel__main-section');

    if (trigger) {
      if (panel.hidden || has(panel, 'rux--notifications-panel__exit')) click(trigger);
      click(trigger);
      record('notifications-panel', 'its button closes it: the exit class, and aria-expanded false',
        has(panel, 'rux--notifications-panel__exit') && trigger.getAttribute('aria-expanded') === 'false',
        `exit=${has(panel, 'rux--notifications-panel__exit')}, aria-expanded=${trigger.getAttribute('aria-expanded')}`);
      click(trigger);
      record('notifications-panel', 'and opens it: shown, the entrance class, and aria-expanded true',
        !panel.hidden && has(panel, 'rux--notifications-panel__entrance')
        && trigger.getAttribute('aria-expanded') === 'true',
        `hidden=${panel.hidden}, aria-expanded=${trigger.getAttribute('aria-expanded')}`);
      window.Rux.notificationsPanel.close(panel);
      panel.hidden = wasHidden;
      panel.classList.remove('rux--notifications-panel__exit');
      if (!wasHidden) panel.classList.add('rux--notifications-panel__entrance');
      trigger.setAttribute('aria-expanded', String(!wasHidden));
    }

    const had = notes().length;
    const one = panel.querySelector('.rux--notifications-panel__dismiss-single-button');
    if (had && one) {
      click(one);
      record('notifications-panel', 'dismissing one takes it out of the DOM',
        notes().length === had - 1, `${had} before, ${notes().length} after`);
    }
    const all = panel.querySelector('.rux--notifications-panel__dismiss-button');
    if (all) {
      click(all);
      const empty = main?.querySelector('.rux--empty-state');
      record('notifications-panel', 'dismissing all leaves the empty state and no bottom actions',
        notes().length === 0 && has(main, 'rux--notifications-panel__main-section-empty')
        && (!empty || !empty.hidden)
        && !panel.querySelector('.rux--notifications-panel__bottom-actions'),
        `left=${notes().length}, empty class=${has(main, 'rux--notifications-panel__main-section-empty')}`);
    }
    panel.innerHTML = before;
  })();

  // ── coachmark: the header closes the hint, the tagline follows it ───────
  (() => {
    const section = fixture('#coachmark');
    const marks = [...section.querySelectorAll('.rux--coachmark')];
    if (!marks.length) return skip('coachmark', 'hint', 'no coachmark on this page');

    for (const mark of marks) {
      const container = mark.querySelector('.rux--popover-container');
      const tagline = mark.querySelector('.rux--coachmark-tagline');
      // The floating hint's header opens with its drag handle, which is a
      // button too and closes nothing.
      const closer = mark.querySelector('.rux--coachmark--content-header button:not(.rux--coachmark--content-header--drag-icon)');
      if (!container || !closer) continue;
      const wasOpen = has(container, 'rux--popover--open');
      if (!wasOpen) window.Rux.popover.open(container);

      if (tagline) record('coachmark', 'a tagline hides while its hint is open',
        has(tagline, 'rux--coachmark-tagline--is-open'), 'the tagline has no --is-open');
      click(closer);
      record('coachmark', tagline ? 'the header\'s close shuts the hint and brings the tagline back'
        : 'the header\'s close shuts the hint',
        !has(container, 'rux--popover--open') && !(tagline && has(tagline, 'rux--coachmark-tagline--is-open')),
        `open=${has(container, 'rux--popover--open')}`);

      if (wasOpen) window.Rux.popover.open(container);
    }

    const dismiss = section.querySelector('.rux--coachmark-tagline--close-btn');
    const owner = dismiss?.closest('.rux--coachmark');
    if (owner) {
      const parent = owner.parentNode, after = owner.nextSibling;
      click(dismiss);
      record('coachmark', 'the tagline\'s close takes the coachmark out of the DOM',
        !owner.isConnected, owner.isConnected ? 'still connected' : '');
      if (!owner.isConnected) parent.insertBefore(owner, after);
    }
  })();

  // ── the kernel's stack: one open surface at a time ────────────────────────
  // js/overlay.js exists because two surfaces otherwise disagree about who owns
  // a press. Opening a second dismissible surface must close the first.
  (() => {
    const a = fixture('#dropdown').querySelector('button[role="combobox"]');
    const b = fixture('#modal').querySelector('[data-rux-open]');
    if (!a || !b) return skip('overlay', 'stack', 'need a dropdown and a modal on this page');
    const modal = document.getElementById(b.getAttribute('data-rux-open'));
    if (!modal) return record('overlay', 'stack', false,
      `the modal trigger names #${b.getAttribute('data-rux-open')} and no such element exists`);

    click(a);
    click(b);
    record('overlay', 'opening a modal dismisses the dropdown already on the stack',
      a.getAttribute('aria-expanded') === 'false',
      `dropdown still aria-expanded=${a.getAttribute('aria-expanded')}`);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    if (a.getAttribute('aria-expanded') === 'true') click(a);
  })();

  const failed = cases.filter(c => c.ok === false);
  const skipped = cases.filter(c => c.ok === null);
  const ran = cases.length - skipped.length;
  const passed = ran - failed.length;
  console.log(`\n  check-behaviour — ${passed}/${ran} passed, ${skipped.length} skipped`);
  for (const f of failed) console.log(`  FAIL  ${f.module}: ${f.name}\n        ${f.detail}`);
  for (const s of skipped) console.log(`  skip  ${s.module}: ${s.name} — ${s.detail}`);
  console.log(`\n  NOT CHECKED: anything that lands in a microtask — focus destination,`);
  console.log(`  focus restoration, and the order two surfaces close in. A synchronous`);
  console.log(`  tool cannot wait for them. check-a11y owns where focus ends up.\n`);

  // `total` still counts every case DEFINED; `ran` counts those with a
  // fixture. The honest score is passed/ran — a reading of passed/total
  // understates any page that legitimately carries only some components.
  return { passed, ran, total: cases.length, failed, skipped, cases };
})();
