/* ==========================================================================
   Design — UI SHELL
   --------------------------------------------------------------------------
   Requires js/overlay.js. The side nav registers with the kernel; the
   submenus do not — they are inline disclosure, like accordion.

   TWO SHELLS, AND `__menu-toggle__hidden` IS WHAT PICKS ONE. This paragraph
   used to say the hamburger is a responsive control and that "a template
   showing the button at desktop invents a state IBM's design does not have".
   Corrected 2026-09-08: the class is applied by MARKUP -- `css/rux.css` never
   adds it, it only acts on it under `@media (min-width: 66rem)` -- so it is
   the consumer's declaration of which shell a page is, not something Carbon
   does on its own.

     persistent   The toggle carries `__hidden`, so it is hidden above 66rem
                  where `--side-nav--ux` is already 16rem. The nav is always
                  open at desktop. Every page in `templates/` ships this, and
                  it is what §3.2 of docs/composing-pages.md indents the
                  content 18rem for.

     collapsible  The toggle carries no `__hidden` and the nav carries
                  `--side-nav--hidden`. The button is present at every width
                  and opens the nav over the page. `--side-nav--hidden` (0) is
                  declared after `--ux`'s 16rem and `--expanded` (16rem) after
                  `--hidden`, so that cascade order does no work at all below
                  66rem -- where `--ux` is already 0 -- and exists for this.

   MEASURED 2026-09-08 at 1440, above the breakpoint, transitions off, on a
   consumer using the second shell: `ux+hidden` is 0, adding `--expanded` gives
   256 with `aria-expanded` true and the label at "Close menu", removing it
   gives 0 again. So `--expanded` DOES change the nav above the breakpoint --
   the old claim that it "changes nothing above it" is true only of a nav
   without `--hidden`.

   WHAT THE SECOND SHELL COSTS A CONSUMER, so nobody has to rediscover it:
   Carbon's `__menu-toggle:not(.__hidden) ~ __header__name` tightens the app
   name to 8px of inline start, at every width, with no media query. That rule
   can only ever fire in this shell -- a page that writes `__hidden` carries it
   below 66rem too, where the button IS on screen, so the selector misses the
   one case a responsive-only reading would need it for. `check-spacing`
   therefore reports 8px against a capture taken from the first shell. It is
   correct, and there is no capture of the second to compare it against.

   THE HAMBURGER TOGGLES ONE CLASS CARBON ALREADY HAS, and that part stands.
   The sink harness set `style.inlineSize = '0'` by hand; a behaviour layer for
   a CSS design system should never be writing widths, and it does not need to.

   ESCAPE CLOSES EITHER NAV; AN OUTSIDE PRESS CLOSES ONLY THE COLLAPSIBLE ONE.
   The persistent nav is part of the page rather than a surface floating over
   it, so dismissing it because someone clicked the content they navigated to
   would fight the user, and `dismissOn: { outside: false }` says so; what
   dismisses it by pointer is its own scrim, `side-nav__overlay`, which only
   covers the viewport under the mobile media query. The collapsible nav opens
   over the page at every width, as a header panel does, so it is treated as
   one: an outside press closes it, the hamburger takes the panel trigger's
   `header__action--active`, and css/rux-overrides.css draws it on the panel's
   layer.

   THE SUBMENU CHEVRON IS NOT OURS TO TURN. `.rux--side-nav__submenu[aria-
   expanded=true] .rux--side-nav__submenu-chevron > svg` rotates it in CSS, off
   the same attribute the button already needs for screen readers. Setting
   aria-expanded is the whole of the behaviour; the arrow follows.
   ========================================================================== */

/* BEHAVIOUR: verified-live · driven 2026-08-29 on
   https://react.carbondesignsystem.com/iframe.html?id=components-ui-shell-header--header-w-side-nav
   at a 900px viewport -- below the 66rem breakpoint, where the hamburger exists -- reading
   the class list, the button's attributes and the nav's measured width at each step.

   This label used to say the LAYOUT half was verified and this module's behaviour was not,
   because the docs site's own toggle uses a gatsby-theme-carbon class and is no evidence
   about the component. The component's own story is, and it confirms every mechanism here.

   CONFIRMED: `side-nav--expanded` on the nav is the entire toggle -- the nav measured 0
   closed and 256px open with no inline width anywhere, which is what "a behaviour layer
   should never be writing widths" was betting on. The trigger's aria-expanded tracks it.
   The scrim takes `side-nav__overlay-active`. The hamburger glyph really does become an X:
   the path changed from the four-bar menu to the close glyph, so the claim this file cites
   from IBM's accessibility page is now also observed.

   THE TWO DISTINCTIVE DECISIONS BOTH HELD. Escape closes the nav -- 256px back to 0,
   aria-expanded false. An outside press does NOT: clicking page content well clear of the
   panel left it open at 256px. That story's nav is the persistent one, and
   `dismissOn: { outside: false }` is kept for it; the collapsible nav is Rux's.

   ONE DEFECT: THE NAME DID NOT MOVE WITH THE GLYPH. Carbon swaps aria-label from
   "Open menu" to "Close menu" on open. This module swapped the icon to an X and left the
   label reading "Open menu", so a sighted user saw close while a screen-reader user was
   told open -- the same shape of fault as the modal trigger's aria-expanded, an attribute
   describing the state that has just ended. Fixed, with the same "only the known pair"
   guard the glyph swap uses.

   NOT VERIFIED: the submenu chevron rotation, which is CSS off aria-expanded and was not
   driven; and the header nav's own menus.

   THE HEADER PANEL (the app switcher) · verified-live 2026-09-02 on
   https://react.carbondesignsystem.com/iframe.html?id=components-ui-shell-header--header-w-actions-and-switcher
   reading classes, attributes and the panel's measured width at each step.

   CONFIRMED: a press on the switcher action puts `header-panel--expanded` on the panel
   (0 to 256px), `header__action--active` on the button and aria-expanded=true; the
   links inside go from tabindex -1 to 0, so a collapsed panel is invisible to Tab.
   A second press closes it. An OUTSIDE press closes it, and so does Escape on the
   document — the opposite of the persistent side nav on the first count, which is why
   the panel takes the kernel's defaults and that nav declines them. Focus does NOT move into
   the panel on open: document.activeElement stayed on the body.

   FOCUS LEAVES A PANEL WITH IT: one that closes with focus inside gives it back to
   its action, the job of Carbon's HeaderPanel `onHeaderPanelFocus`, which the story
   does not exercise; nothing else here manages focus beyond the tabindex swap.
   ========================================================================== */
(() => {
  'use strict';
  const overlay = window.Rux?.overlay;
  if (!overlay) return; // js/overlay.js must load first

  const EXPANDED = 'rux--side-nav--expanded';
  const FLOATS = 'rux--side-nav--hidden';
  const live = new Map();   // nav -> { registration, trigger }

  const scrimFor = nav => nav.closest('.rux--header, body')
    ?.querySelector('.rux--side-nav__overlay') ?? null;

  // THE HAMBURGER BECOMES AN X, which IBM specifies for this control and no
  // stylesheet can do: the glyph is a <use> target, not a background image.
  // UI-shell-left-panel/accessibility.mdx — "The hamburger button's icon
  // becomes an X, and must be activated to close the left panel."
  //
  // ONLY DESIGN'S OWN PAIRS ARE SWAPPED, one for each icon family its sprite
  // ships: Carbon's `#i-` and Material's `#m-`, so a page drawing its chrome
  // from either gets the X. A trigger pointing at anything else is a product's
  // own icon and is left alone; swapping it would be this module deciding what
  // a page's chrome looks like, which is not its job. Each name is written
  // whole, so tools/lib/icon-scan.mjs puts both halves of a pair in the sprite
  // of every page that loads this module.
  const GLYPHS = [
    { closed: '#i-menu', open: '#i-close' },
    { closed: '#m-menu', open: '#m-close' },
  ];
  function setTriggerGlyph(trigger, open) {
    const use = trigger?.querySelector('svg use');
    if (!use) return;
    const attr = use.hasAttribute('href') ? 'href' : 'xlink:href';
    const now = use.getAttribute(attr);
    const pair = GLYPHS.find(g => now === g.closed || now === g.open);
    if (!pair) return;
    use.setAttribute(attr, open ? pair.open : pair.closed);
  }

  // THE NAME HAS TO MOVE WITH THE GLYPH, and it did not until 2026-08-29.
  // Carbon swaps aria-label "Open menu" to "Close menu" when the nav opens --
  // measured on components-ui-shell-header--header-w-side-nav. Ours swapped the
  // icon to an X and left the label saying "Open menu", so a sighted user saw
  // close and a screen-reader user was told open. The same shape of fault as
  // the modal trigger's aria-expanded: an attribute describing the old state.
  //
  // ONLY THE KNOWN PAIR IS SWAPPED, exactly as the glyph is. A trigger labelled
  // anything else is a product's own wording -- most likely translated -- and
  // overwriting it with English would be worse than leaving it. That also means
  // a localised shell gets no swap and must set `data-rux-label-open`.
  const LABEL = { closed: 'Open menu', open: 'Close menu' };
  function setTriggerLabel(trigger, open) {
    if (!trigger) return;
    const pair = {
      closed: trigger.getAttribute('data-rux-label-closed') ?? LABEL.closed,
      open: trigger.getAttribute('data-rux-label-open') ?? LABEL.open,
    };
    const now = trigger.getAttribute('aria-label');
    if (now !== pair.closed && now !== pair.open) return;
    trigger.setAttribute('aria-label', open ? pair.open : pair.closed);
  }

  /* `adopt` MARKS THE INIT PASS, and it changes exactly one thing: whether
     registering this nav dismisses what is already on the overlay stack.

     A nav shipped `--expanded` did not open because anyone chose it, so it must
     not tear down surfaces the markup also declared open. Without this the shell
     adopted the sink's open nav, register() ran its default dismissAbove(), and
     both of dropdown.html's expanded dropdowns closed before the page had
     settled — at rest, with nothing pressed. The classes stayed in the static
     markup, so check-coverage kept counting a state no reader could see.

     A hamburger PRESS is the opposite case and keeps the default: choosing to
     open the navigation should close a menu you left open. The kernel's own
     comment draws this line for hover tooltips, which appear because a pointer
     crossed them rather than because anyone chose them. */
  function setNav(nav, open, trigger, adopt = false) {
    if (!nav) return;
    // ONLY `--expanded` IS TOGGLED, and that is the whole mechanism. Carbon's
    // cascade already says everything: `--ux` is 16rem, a max-width:65.98rem
    // rule takes it to 0, and `--expanded` is declared AFTER that rule with
    // the same specificity, so it wins below the breakpoint and is redundant
    // above it. Closed on a small screen is the absence of a class, not the
    // presence of one.
    //
    // ADDING `--hidden` HERE WAS THE BUG. It is declared before `--expanded`
    // but applies at every width, so a nav closed below the breakpoint and
    // then widened stayed 0 on a desktop whose hamburger is display:none —
    // no navigation, and nothing on the page able to bring it back. Carbon
    // uses `--hidden` for a nav that is not shown at all, which is a
    // different thing from one the reader just collapsed.
    nav.classList.toggle(EXPANDED, open);
    // A shut nav is out of sight, so focus left in it would be lost with it.
    if (!open && trigger && nav.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    const floats = nav.classList.contains(FLOATS);   // the collapsible shell, see the header
    if (floats) trigger?.classList.toggle('rux--header__action--active', open);
    trigger?.setAttribute('aria-expanded', String(open));
    setTriggerGlyph(trigger, open);
    setTriggerLabel(trigger, open);
    scrimFor(nav)?.classList.toggle('rux--side-nav__overlay-active', open);

    // A NAV WITH NO TRIGGER IS NOT DISMISSIBLE, because nothing could reopen it.
    // Carbon ships two shells: the rail inside the header has a hamburger, and
    // Escape closing it is a kindness. A `--expanded` nav standing beside the
    // header has no hamburger in any capture, so registering it meant one
    // Escape emptied the navigation for good — 16rem to `--hidden`, the content
    // sliding under it, and no control on the page able to undo it. Dismissal
    // is only offered where a way back exists.
    const state = live.get(nav);
    if (open && !state && trigger) {
      live.set(nav, {
        registration: overlay.register({
          element: nav,
          anchor: trigger,
          dismissOn: { outside: floats },   // see the header
          dismissOthers: !adopt,
          close: opts => setNav(nav, false, opts?.trigger ?? trigger),
        }),
        trigger,
      });
    } else if (!open && state) {
      state.registration?.release();
      live.delete(nav);
    }
    nav.dispatchEvent(new CustomEvent(open ? 'rux:side-nav-opened' : 'rux:side-nav-closed',
      { bubbles: true }));
  }

  /* THE HEADER PANEL. Claimed by its trigger: a header action that carries
     aria-expanded and is not the hamburger. The panel is the header's
     `.rux--header-panel`, a sibling of `__global` in every capture; an action
     may name its own with aria-controls when a header carries two.

     Carbon's story closes it on an outside press and on Escape, so it takes the
     kernel's defaults. A panel SHIPPED `--expanded` (the sink's specimen) is
     left as it is and never registered: nothing chose to open it, and closing
     a static specimen on the first press anywhere would make the sink's own
     readings depend on where the pointer went. Its button still closes it. */
  const EXPANDED_PANEL = 'rux--header-panel--expanded';
  const STOPS = 'a, button, select, input, textarea';
  const panels = new Map();   // panel -> registration
  const panelFor = trigger => {
    const id = trigger.getAttribute('aria-controls');
    const own = id && document.getElementById(id);
    return own ?? trigger.closest('.rux--header')?.querySelector('.rux--header-panel') ?? null;
  };
  // THE PANEL'S BUTTON SHOWS AN X WHILE ITS PANEL IS OPEN, as the hamburger
  // does: UI-shell-right-panel/accessibility.mdx gives the switcher button
  // "an X icon on activation". Its own contents, a glyph or the picture the
  // Account action carries, are set aside rather than rewritten, so whatever
  // an app drew there comes back unchanged when the panel shuts. The X is the
  // family the button already draws from, Material's for a `#m-` glyph and
  // Carbon's for anything else, at the size of the glyph it covers.
  function setPanelGlyph(trigger, open) {
    const x = trigger.querySelector(':scope > [data-rux-close]');
    if (!open) {
      x?.remove();
      for (const el of trigger.querySelectorAll(':scope > [data-rux-held]')) {
        el.style.removeProperty('display');
        el.removeAttribute('data-rux-held');
      }
      return;
    }
    if (x) return;
    const glyph = trigger.querySelector(':scope > svg');
    const ref = glyph?.querySelector('use')?.getAttribute('href') ?? '';
    for (const el of trigger.children) {
      el.dataset.ruxHeld = '';
      el.style.display = 'none';
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const size = glyph?.getAttribute('width') ?? '20';
    svg.setAttribute('width', size);
    svg.setAttribute('height', glyph?.getAttribute('height') ?? size);
    svg.setAttribute('viewBox', glyph?.getAttribute('viewBox') ?? '0 0 32 32');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    svg.dataset.ruxClose = '';
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', ref.startsWith('#m-') ? '#m-close' : '#i-close');
    svg.append(use);
    trigger.append(svg);
  }

  function setPanel(panel, open, trigger) {
    panel.classList.toggle(EXPANDED_PANEL, open);
    trigger.classList.toggle('rux--header__action--active', open);
    setPanelGlyph(trigger, open);
    trigger.setAttribute('aria-expanded', String(open));
    // A shut panel is out of sight, so focus left in it, by Escape say, would
    // be lost with it: it goes back to the action that opened the panel.
    if (!open && panel.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    // Carbon's own tabindex swap: a collapsed panel's links are not in the tab
    // order, and nor is a field this system puts in one.
    for (const a of panel.querySelectorAll(STOPS)) a.tabIndex = open ? 0 : -1;
    const reg = panels.get(panel);
    if (open && !reg) {
      panels.set(panel, overlay.register({
        element: panel,
        anchor: trigger,
        close: () => setPanel(panel, false, trigger),
      }));
    } else if (!open && reg) {
      reg.release();
      panels.delete(panel);
    }
    panel.dispatchEvent(new CustomEvent(open ? 'rux:header-panel-opened' : 'rux:header-panel-closed',
      { bubbles: true }));
  }

  function setSubmenu(button, open) {
    const item = button.closest('.rux--side-nav__item');
    const menu = item?.querySelector(':scope > .rux--side-nav__menu');
    button.setAttribute('aria-expanded', String(open));
    if (menu) {
      menu.hidden = !open;
      button.setAttribute('aria-controls', overlay.autoId(menu, 'rux-side-nav-menu'));
    }
  }

  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;

    const burger = event.target.closest('.rux--header__menu-toggle');
    if (burger) {
      const nav = burger.closest('.rux--header')?.querySelector('.rux--side-nav');
      if (nav) {
        event.preventDefault();
        setNav(nav, !nav.classList.contains(EXPANDED), burger);
      }
      return;
    }

    const action = event.target.closest('.rux--header__action[aria-expanded]:not(.rux--header__menu-toggle)');
    if (action) {
      const panel = panelFor(action);
      if (panel) {
        event.preventDefault();
        setPanel(panel, !panel.classList.contains(EXPANDED_PANEL), action);
      }
      return;
    }

    // The scrim: the pointer half of dismissal, and only ever visible on the
    // viewports where the nav actually overlays the page.
    const scrim = event.target.closest('.rux--side-nav__overlay');
    if (scrim) {
      const nav = scrim.parentElement?.querySelector('.rux--side-nav');
      if (nav) setNav(nav, false, live.get(nav)?.trigger);
      return;
    }

    const submenu = event.target.closest('.rux--side-nav__submenu');
    if (submenu) {
      event.preventDefault();
      setSubmenu(submenu, submenu.getAttribute('aria-expanded') !== 'true');
    }
  });

  /* Adopt the markup: a nav shipped `--expanded` is open, and each submenu's
     panel is hidden or shown to match the attribute the button already carries. */
  /* THE PERSISTENT SHELL IS DECLARED ON THE ROOT, `data-nav="open"`, for
     css/rux-overrides.css, which frames a page whose nav stands open beside
     the content. Read from `body` with `:has()` it cost every change on the
     page a full style pass, 30ms on the scheduler's board. The shell is the
     markup's declaration, so it is read once, here. A nav that is also
     `--rail`, Carbon's 3rem strip of icons, declares `data-nav="rail"`, so
     the frame clears 3rem and draws no line through the header. */
  const openNav = [...document.querySelectorAll('.rux--side-nav--ux')].find(nav => !nav.classList.contains(FLOATS)
    && (nav.parentElement === document.body || (nav.parentElement?.classList.contains('rux--header') && nav.parentElement.parentElement === document.body)));
  if (openNav) document.documentElement.setAttribute('data-nav', openNav.classList.contains('rux--side-nav--rail') ? 'rail' : 'open');
  for (const nav of document.querySelectorAll('.rux--side-nav')) {
    const burger = nav.closest('.rux--header')?.querySelector('.rux--header__menu-toggle');
    if (nav.classList.contains(EXPANDED)) setNav(nav, true, burger, true);
  }
  for (const button of document.querySelectorAll('.rux--side-nav__submenu'))
    setSubmenu(button, button.getAttribute('aria-expanded') === 'true');
  // A collapsed panel's links leave the tab order on load, as Carbon renders them.
  for (const panel of document.querySelectorAll('.rux--header-panel'))
    if (!panel.classList.contains(EXPANDED_PANEL))
      for (const a of panel.querySelectorAll(STOPS)) a.tabIndex = -1;

  window.Rux.uiShell = {
    openNav: (nav, trigger) => setNav(nav, true, trigger),
    closeNav: nav => setNav(nav, false, live.get(nav)?.trigger),
    toggleSubmenu: button => setSubmenu(button, button.getAttribute('aria-expanded') !== 'true'),
    openPanel: trigger => { const p = panelFor(trigger); if (p) setPanel(p, true, trigger); },
    closePanel: trigger => { const p = panelFor(trigger); if (p) setPanel(p, false, trigger); },
  };
})();
