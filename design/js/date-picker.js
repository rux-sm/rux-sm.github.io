/* ==========================================================================
   Design — DATE PICKER (the --next variant: single, range, simple)
   --------------------------------------------------------------------------
   Requires js/overlay.js. Load after js/popover.js.

   THIS MODULE EXISTS BECAUSE CARBON SHIPS TWO DATE PICKERS AND ONLY ONE OF
   THEM CAN BE REBUILT HERE. Measured 2026-08-31 on
   react.carbondesignsystem.com:

     CLASSIC   components-datepicker--*. The calendar is rendered by
               FLATPICKR, a third-party library. Every calendar element
               carries BOTH `flatpickr-*` and `cds--date-picker__*`, and the
               open calendar matches 4 rules via flatpickr selectors and ZERO
               via the cds ones — `cds--date-picker__calendar` is a marker
               that styles nothing there. Rebuilding it would mean shipping
               flatpickr, which §1 declines.

     --next    preview-preview-datepicker--*. ZERO flatpickr elements on the
               page. Days are real <button type=button>, the calendar is
               `role=grid`, and all 64 calendar rules key on
               `.rux--date-picker--next` plus Carbon's own classes. THIS is
               what the module drives.

   THE CAPTURES COULD NOT TELL YOU THAT, and it is the reason the reference
   was widened before this was written. `tools/extract/react-dom.js` filters
   classes to the `cds--`/`c4p--` prefix, so the committed classic capture
   shows clean Carbon markup with its flatpickr dependency invisible. The two
   `preview-preview-datepicker--*@open` entries in
   `data/carbon-react-states.json` are the reference this file was built
   against; the recipes that produce them are in the RECIPES table.

   THE SAME FILTER HIDES THE DAY STATE CLASSES. `selected`, `today`,
   `inRange`, `prevMonthDay`, `nextMonthDay`, `disabled` and `focused` are
   UNPREFIXED, so no capture records them and the CSS is the only reference
   for their names. They were read off `css/rux.css` — all seven appear as
   `.rux--date-picker--next .rux--date-picker__day.<state>` — and confirmed
   live, where a day reads `cds--date-picker__day prevMonthDay`.

   THE MARKUP IS THE API. A `.rux--date-picker--next` containing a
   `.rux--date-picker__calendar-container` is claimed on load; the module
   fills the calendar and owns it from there. The trigger is
   `.rux--date-picker__icon` inside the same root, so the markup already
   relates them and there is nothing to write, which is the rule menu.js
   settled.

   AND SINCE 2026-09-08 A PAGE MAY OWN THE TRIGGER: `data-rux-open="<id>"`
   naming the picker's root opens it from anywhere in the document. Asked for
   by Scheduler, whose week label is the control that should jump the
   calendar and sits in a toolbar far from the picker. THIS IS NOT A NEW
   CONTRACT — it is the one modal and menu already keep, and popover.js states
   the test it has to pass: an attribute appears only when trigger and surface
   are too far apart for the markup to relate them. A toolbar label and a
   calendar in the page body are exactly that. Each module claims only the
   `[data-rux-open]` whose id resolves to a surface it recognises, so the three
   do not collide.

   THE OPENER BECOMES THE ANCHOR AND THE FOCUS DESTINATION. Both matter and
   neither is decoration: the kernel treats a press on the anchor as INSIDE
   (`overlay.js:122`), so without this a click on the page's own trigger would
   read as an outside press, close the calendar, and let the same click reopen
   it. Focus returns to the opener rather than to the input, which is what
   makes the next point safe.

   THE INPUT MAY BE `hidden`, AND THAT NEEDS ONE RULE, WHICH Design NOW SHIPS.
   Scheduler asked for a picker whose value is read rather than shown,
   because a toolbar reading "Sep 7 - 13, 2026" beside a `2026-09-07` field is
   one week displayed twice. `.rux--date-picker__input[hidden]` is in
   `css/rux-overrides.css` since 2026-09-11, and every page that links that
   file gets it; a page that links only `css/rux.css` does not.

   THIS PARAGRAPH SAID "AND THAT NEEDS NO CSS — measured, not reasoned" AND
   THE MEASUREMENT WAS TAKEN ON THE ONE PAGE WHERE IT CANNOT BE MADE.
   kitchen-sink.html links `sink/harness.css`, which declares
   `[hidden] { display: none !important }` at :112 — deliberately, to stand in
   for the mount/unmount Carbon's React does — so on the sink the attribute
   hides everything and no author `display` can be seen losing to it. The
   paragraph then blamed the browser: it claimed the UA sheet declares
   `[hidden]` `!important`, offering as proof an inline `display: block` that
   computed `none`. That proof was the harness rule, not the UA rule.

   RE-MEASURED 2026-09-11 ON A PAGE THAT LINKS NO HARNESS, Chrome 152. A
   `[hidden]` div with an author `display: block` computes `block`; with an
   INLINE `display: block` it computes `block`; with no author display at all
   it computes `none`. So the UA rule is NOT important and an author
   declaration beats it — which is what the button's own hidden rule in
   `css/rux-overrides.css` has said since 2026-09-02, and this header
   contradicted it for nine days. That rule is named in words rather than
   spelled as a selector on purpose: `tools/lib/ownership.mjs` reads a class
   token out of a module's PROSE as readily as out of its code, so spelling
   the button's class here made `docs/builder-coverage.md` credit
   `date-picker` with the behaviour of every fragment holding a button.
   Caught by the regenerated table, 2026-09-11. Scheduler measured the live condition on
   its own page and reported it; that report was right.

   SO THE NOTE BELOW BEGINNING "THE `hidden` ATTRIBUTE DOES NOT WORK HERE"
   STANDS AS WRITTEN, reason included, and the "correction" above it is
   withdrawn. The detach design is unchanged and was never in question.

   A HIDDEN INPUT REQUIRES A PAGE-OWNED TRIGGER, and the module does not
   enforce it. Focus has to land somewhere on close; with no opener and no
   visible input there is nowhere, and focus falls to the body. That is the
   consumer's contract to keep. So is the accessible name: a hidden input is
   hidden from an AT too, so the trigger must carry the value the input holds.

   THE CALENDAR IS NOT PORTALED, matching the reference: it sits inside the
   root as a sibling of the containers, and `__calendar-container` is what
   positions it — `position: absolute; inset-block-start: 100%` against the
   root, which Carbon sets `position: relative`. Carbon portals only the
   classic (flatpickr) calendar.

   NOTHING IN CARBON'S CSS HIDES A CLOSED CALENDAR, and the first two attempts
   at a closed state both failed. `.rux--date-picker__calendar` is
   `display: block` unconditionally and `.open` sets only
   `margin-block-start: 0`. React needs no hiding rule because it MOUNTS the
   container only while open.

   THE `hidden` ATTRIBUTE DOES NOT WORK HERE — correct as written, see the
   withdrawal above — and that is worth stating because it works everywhere
   else in this repository.
   `sink/dropdown.html` hides its menu with `<ul ... hidden>` and that is
   correct — the UA rule `[hidden] { display: none }` is unopposed there. It
   is OPPOSED here: `.rux--date-picker--next .rux--date-picker__calendar-container`
   sets `display: block` at specificity (0,2,0), which beats a UA rule, so the
   attribute is inert and the calendar shows regardless. Measured on the
   built page — `hidden` true, computed display `block`, box 288x348.

   SO THE MODULE DETACHES IT, which is what React does rather than a
   workaround for it. On claim the container is removed from the DOM and held
   on the closure; opening re-inserts it, closing removes it again. That also
   gets the AT behaviour right for free: a closed calendar is absent from the
   accessibility tree rather than merely invisible.

   THE CONSEQUENCE IS WORTH KNOWING: this component REQUIRES its module in a
   way most of the layer does not. Without `js/date-picker.js` the markup
   renders a permanently open calendar, because Carbon ships no closed state
   for a page to copy. The fragment and the templates carry the container so
   there is something to diff and something to attach; the module owns whether
   it is in the document.

   THE INPUT SHOWS mm/dd/yyyy, Carbon's default `dateFormat` ('m/d/Y').
   Typing is loose: 9/4/26, 09/04/2026 and 2026-09-04 all read as the same
   day, and a change tidies the text to 09/04/2026. A page reads and writes
   the day as ISO through `Rux.datePicker.toISO(text)` and
   `Rux.datePicker.format(iso)`, so storage never sees the display.

   TWO DATA ATTRIBUTES ON THE ROOT, both read on every render, so a page may
   change them while the picker stands. `data-rux-first-day="1"` starts each
   week on Monday, the weekday row and the grid with it; anything else is
   Sunday, Carbon's. `data-rux-span="7"` on a single picker marks that many
   days from the picked one, its ends `selected` and the days between
   `inRange`, Carbon's own range classes, so a picker that chooses a week
   shows the week. Neither is Carbon's: its React picker takes a locale and
   has no span.

   ON A TOUCH SCREEN THE PHONE'S OWN PICKER OPENS. A shown field gets a
   date input of the browser's own lying unseen over it, so a press anywhere
   on the field opens the phone's wheel or calendar rather than a 288px grid
   of 40px days, and what it picks is written into the field as text with a
   `change`, as a press on a day here writes it. The field and its value stay
   the page's contract: a page reads the text as everywhere else. A hidden
   field keeps the calendar, since nothing on the page lies under its
   trigger. Not Carbon's: its pickers take no part of the platform's.

   NOT DONE, and deliberately: no locale, no other display format, no
   min/max, no disabled-date predicate. Carbon takes those as props on a
   React component; this layer makes the markup work, and a consumer that
   needs them owns the input's value. See the header note in
   js/form-controls.js for the same boundary.
   ========================================================================== */

/* BEHAVIOUR: verified-live · read 2026-08-31 on
   https://react.carbondesignsystem.com/iframe.html?id=preview-preview-datepicker--single-with-calendar
   and --range-with-calendar, calendar OPENED in both.
   Confirmed there, not inferred here: the calendar is role=grid with
   aria-label=Calendar and tabindex=0; days are <button type=button> with
   tabindex=-1 and an aria-label of the form "August 31, 2026"; today carries
   aria-current=date; the month nav are two <button aria-label="Previous
   month"/"Next month">; the grid is always 42 cells (6 weeks); range renders
   TWO containers, --from and --to, sharing ONE calendar.
   NOT VERIFIED LIVE: the keyboard model. No key was pressed on the running
   Carbon picker, so arrow/Home/End/PageUp behaviour here follows the ARIA
   grid pattern rather than a reading of Carbon's.
   NOT CARBON'S AT ALL, added 2026-09-08: the `data-rux-open` trigger and the
   hidden input. Carbon React has no external trigger and no input-less
   picker -- it takes an `open` prop and a controlled value, which is not a
   thing markup can express -- so this is NOT a reimplementation of anything
   observed there and is not claimed as one. It is this layer's own
   trigger/surface contract, already kept by modal.js and menu.js, extended to
   a third surface. What was measured, and where, because the first reading of
   it was taken on the sink and the sink is the page that cannot show it:
   `hidden` on `.rux--date-picker__input` computes `display: block` and a
   288x40 box in Chrome 152 on a page linking only `css/rux.css`, and
   `display: none` at 0x0 once `css/rux-overrides.css` is linked after it. */

(function () {
  'use strict';

  var ROOT = '.rux--date-picker--next';
  // THE OPEN STATE IS `open` ON THE CALENDAR, NOT `--open` ON THE ROOT.
  // The reference renders `cds--date-picker--open` on the root, but
  // @carbon/styles defines NO rule for it -- the only open-state rule is
  // `.rux--date-picker--next .rux--date-picker__calendar.open`. So the root
  // class is dropped on the §4.1.12 precedent (`cds--form`,
  // `data-table-header__content`, `dropdown__wrapper`): attested in markup,
  // styles nothing, and check-classes rejects it. Writing it cost this file
  // one UNDEFINED on its first run, which is the gate doing its job.
  // `open` is unprefixed, like every other day-state class here.
  var OPEN = 'open';
  var DAY = 'rux--date-picker__day';

  // ROOT -> ITS CONTROLLER, so the document-level [data-rux-open] listener can
  // reach a picker claim() has already wired. A Map rather than a property on
  // the element: nothing outside this module has any business calling these.
  var pickers = new Map();

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
                'August', 'September', 'October', 'November', 'December'];
  // Sunday first, matching the reference's seven weekday cells; a root's
  // `data-rux-first-day` turns them.
  var WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  var iso = function (d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
      + '-' + String(d.getDate()).padStart(2, '0');
  };
  // A day from ISO yyyy-mm-dd or loose m/d/yy[yy], or null. A two-digit year
  // is 20yy. A day the month lacks, such as 02/30, is null rather than rolled
  // into the next month.
  var parse = function (s) {
    var t = String(s == null ? '' : s).trim();
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
    var y, mo, day;
    if (m) { y = +m[1]; mo = +m[2]; day = +m[3]; }
    else {
      m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/.exec(t);
      if (!m) return null;
      mo = +m[1]; day = +m[2]; y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    }
    var d = new Date(y, mo - 1, day);
    return d.getFullYear() === y && d.getMonth() === mo - 1 && d.getDate() === day ? d : null;
  };
  // The day as the input shows it.
  var text = function (d) {
    return String(d.getMonth() + 1).padStart(2, '0') + '/'
      + String(d.getDate()).padStart(2, '0') + '/' + d.getFullYear();
  };
  // Text a person typed, tidied when it reads as a day and left as typed
  // otherwise, so a page can say what is wrong with it.
  var tidy = function (s) { var d = parse(s); return d ? text(d) : s; };
  var same = function (a, b) { return a && b && iso(a) === iso(b); };
  var label = function (d) { return MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); };

  function claim(root) {
    var container = root.querySelector('.rux--date-picker__calendar-container');
    var calendar = root.querySelector('.rux--date-picker__calendar');
    if (!container || !calendar) return;

    var isRange = root.classList.contains('rux--date-picker--range');
    var inputs = [].slice.call(root.querySelectorAll('.rux--date-picker__input'));
    var icons = [].slice.call(root.querySelectorAll('.rux--date-picker__icon'));
    if (!inputs.length) return;

    var monthEl = calendar.querySelector('.rux--date-picker__current-month');
    var daysEl = calendar.querySelector('.rux--date-picker__days');
    var weekdaysEl = calendar.querySelector('.rux--date-picker__weekdays');
    var navs = [].slice.call(calendar.querySelectorAll('.rux--date-picker__month-nav'));
    if (!daysEl || !monthEl) return;

    // The weekday row: the reference renders seven divs and the module fills
    // them rather than creating them, so a page that wants other labels can
    // write them and keep them. Labels the module wrote follow the first day.
    var ownLabels = !!weekdaysEl && !weekdaysEl.textContent.trim();
    // 1 for a Monday start, 0 for Carbon's Sunday; the span is 1 unless set.
    function firstDay() { return root.dataset.ruxFirstDay === '1' ? 1 : 0; }
    function span() { var n = parseInt(root.dataset.ruxSpan, 10); return n > 1 ? n : 1; }

    // Where the container lives while closed. Carbon's CSS has no closed
    // state (see the header), so absence from the DOM IS the closed state.
    var slot = container.parentNode;
    var next = container.nextSibling;
    var attached = true;
    function attach() { if (!attached) { slot.insertBefore(container, next); attached = true; } }
    function detach() { if (attached) { container.remove(); attached = false; } }

    var today = new Date(); today.setHours(0, 0, 0, 0);
    var view = parse(inputs[0].value) || today;
    view = new Date(view.getFullYear(), view.getMonth(), 1);
    var cursor = parse(inputs[0].value) || today;
    var open = false, release = null, active = 0, openedBy = null;

    function selection() {
      return inputs.map(function (i) { return parse(i.value); });
    }

    function render() {
      var sel = selection();
      var from = sel[0], to = isRange ? sel[1] : null;
      monthEl.textContent = MONTHS[view.getMonth()] + ' ' + view.getFullYear();
      var fd = firstDay();
      if (ownLabels) {
        [].slice.call(weekdaysEl.children).forEach(function (cell, i) {
          cell.textContent = WEEKDAYS[(i + fd) % 7] || '';
        });
      }
      // A single picker's span runs from the picked day.
      var last = !isRange && from && span() > 1
        ? new Date(from.getFullYear(), from.getMonth(), from.getDate() + span() - 1) : null;

      // 42 cells, always — six weeks, which is what the reference renders and
      // what stops the calendar changing height as months change.
      var first = new Date(view.getFullYear(), view.getMonth(), 1);
      var start = new Date(first); start.setDate(1 - (first.getDay() - fd + 7) % 7);
      daysEl.textContent = '';
      for (var n = 0; n < 42; n++) {
        var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + n);
        var b = document.createElement('button');
        b.type = 'button';
        b.className = DAY;
        b.textContent = String(d.getDate());
        b.setAttribute('aria-label', label(d));
        b.setAttribute('tabindex', '-1');
        b.dataset.ruxDate = iso(d);
        if (d.getMonth() !== view.getMonth())
          b.classList.add(d < first ? 'prevMonthDay' : 'nextMonthDay');
        if (same(d, today)) { b.classList.add('today'); b.setAttribute('aria-current', 'date'); }
        if (same(d, from) || same(d, to) || same(d, last)) b.classList.add('selected');
        else if (isRange && from && to && d > from && d < to) b.classList.add('inRange');
        else if (last && d > from && d < last) b.classList.add('inRange');
        if (same(d, cursor)) b.classList.add('focused');
        daysEl.appendChild(b);
      }
    }

    // `adopting` is true only for a calendar the MARKUP declared open, which
    // this module renders at load. See the register() call for why it matters.
    function show(which, adopting, opener) {
      active = which || 0;
      if (open) { render(); return; }
      // The element that opened it, when the page owns the trigger. Held for
      // the whole open, because both the anchor and the focus destination read
      // it, and the second one is read after the click is long gone.
      openedBy = opener || null;
      open = true;
      attach();
      container.hidden = false;
      calendar.classList.add(OPEN);
      var sel = selection();
      cursor = sel[active] || sel[0] || today;
      view = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      render();
      release = window.Rux.overlay.register({
        element: container,
        // A PRESS ON THE ANCHOR IS INSIDE (overlay.js:122). With the opener
        // left out, a click on the page's own trigger would read as an outside
        // press, close the calendar, and be handled again by the listener
        // below, which would reopen it -- a toggle that never toggles.
        anchor: openedBy || icons[active] || inputs[active],
        close: hide,
        dismissOn: { outside: true, escape: true },
        // `dismissOthers: false` WHEN ADOPTING, AND ITS ABSENCE COST EXACTLY
        // WHAT js/list-box.js SAYS IT COSTS. register() calls dismissAbove() by
        // default, so a calendar the markup declares open tore down every
        // surface already adopted at load: check-runtime-classes reported
        // `dropdown--open`, `list-box__menu-item--highlighted` and
        // `side-nav--expanded` STRIPPED, with their classes still in the file
        // and check-coverage still counting them. That is the 2026-08-28 defect
        // list-box.js documents, reintroduced by a module written after it.
        //
        // The kernel's own reasoning is the test: a surface that was DECLARED
        // open did not open because anyone chose it, so it belongs on the stack
        // -- Escape and an outside press must still reach it -- but it must not
        // dismiss what is already there. A calendar the USER opens is a choice,
        // and keeps the default.
        dismissOthers: !adopting
      }).release;
      // A calendar the markup declared open is adopted, not opened by anyone,
      // so it leaves focus where it is: taking it would pull a page that just
      // loaded to the calendar and start the keyboard there.
      if (!adopting) calendar.focus();
    }

    function hide(opts) {
      if (!open) return;
      open = false;
      calendar.classList.remove(OPEN);
      container.hidden = true;
      detach();
      if (release) { release(); release = null; }
      // THE OPENER FIRST, and it is not a preference: a page that hides the
      // input has nowhere else to put focus, and .focus() on a display:none
      // element is a silent no-op rather than an error, so getting this wrong
      // loses focus to the body without saying anything.
      if (!opts || opts.restoreFocus !== false)
        (openedBy || inputs[active] || inputs[0]).focus({ preventScroll: true });
      openedBy = null;
    }

    function pick(dateStr) {
      var d = parse(dateStr);
      if (!d) return;
      var shown = text(d);
      if (!isRange) {
        inputs[0].value = shown;
        inputs[0].dispatchEvent(new Event('change', { bubbles: true }));
        hide();
        return;
      }
      // Range: the first pick sets --from and clears --to; the second sets
      // --to, swapping if the user picked backwards.
      var from = parse(inputs[0].value);
      if (active === 0 || !from || parse(inputs[1].value)) {
        inputs[0].value = shown; inputs[1].value = '';
        active = 1; cursor = d; render();
        inputs[0].dispatchEvent(new Event('change', { bubbles: true }));
        return;
      }
      if (d < from) { inputs[1].value = inputs[0].value; inputs[0].value = shown; }
      else inputs[1].value = shown;
      inputs[0].dispatchEvent(new Event('change', { bubbles: true }));
      inputs[1].dispatchEvent(new Event('change', { bubbles: true }));
      hide();
    }

    function move(days) {
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + days);
      view = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      render();
    }
    function shiftMonth(by) {
      view = new Date(view.getFullYear(), view.getMonth() + by, 1);
      render();
    }

    icons.forEach(function (icon, i) {
      icon.addEventListener('click', function (e) {
        e.preventDefault();
        if (open && active === i) hide(); else show(i);
      });
    });

    navs.forEach(function (nav) {
      nav.addEventListener('click', function (e) {
        e.preventDefault();
        shiftMonth(/previous/i.test(nav.getAttribute('aria-label') || '') ? -1 : 1);
      });
    });

    daysEl.addEventListener('click', function (e) {
      var b = e.target.closest('.' + DAY);
      if (b && b.dataset.ruxDate) pick(b.dataset.ruxDate);
    });

    // The ARIA grid pattern. NOT read off a running Carbon picker — the header
    // says so — because no key was pressed there.
    calendar.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'ArrowLeft') { move(-1); }
      else if (k === 'ArrowRight') { move(1); }
      else if (k === 'ArrowUp') { move(-7); }
      else if (k === 'ArrowDown') { move(7); }
      else if (k === 'Home') { move(-((cursor.getDay() - firstDay() + 7) % 7)); }
      else if (k === 'End') { move(6 - (cursor.getDay() - firstDay() + 7) % 7); }
      else if (k === 'PageUp') { shiftMonth(-1); }
      else if (k === 'PageDown') { shiftMonth(1); }
      else if (k === 'Enter' || k === ' ') { pick(iso(cursor)); }
      else return;
      e.preventDefault();
    });

    // Markup may carry ISO; the input shows every day one way.
    inputs.forEach(function (input) {
      input.value = tidy(input.value);
      input.addEventListener('change', function () {
        input.value = tidy(input.value);
        if (open) render();
      });
    });

    // The phone's own picker over each shown field, on a touch screen; see the header.
    if (window.matchMedia('(pointer: coarse)').matches) inputs.forEach(function (input) {
      if (input.hidden) return;
      var phone = document.createElement('input');
      phone.type = 'date';
      phone.tabIndex = -1;
      phone.setAttribute('aria-hidden', 'true');
      phone.setAttribute('data-rux-phone-picker', '');
      // The field's day and state are read at the press, since a page may change either while the picker stands.
      var sync = function () {
        var d = parse(input.value);
        phone.value = d ? iso(d) : '';
        phone.disabled = input.disabled || input.readOnly;
      };
      sync();
      phone.addEventListener('pointerdown', sync);
      phone.addEventListener('change', function () {
        var d = parse(phone.value);
        input.value = d ? text(d) : '';
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      input.after(phone);
    });

    // A page may ship the calendar open, the way sink/date-picker.html does.
    // Adopt that state rather than fighting it — the rule tile.js follows.
    // A page may ship it open on purpose; otherwise render once so the grid is
    // built, then take it out of the document.
    if (calendar.classList.contains(OPEN)) { open = false; show(0, true); }
    else { render(); container.hidden = true; detach(); }

    pickers.set(root, {
      show: show, hide: hide, isOpen: function () { return open; }
    });
  }

  // THE PAGE-OWNED TRIGGER. Delegated at the document, the way modal.js and
  // menu.js both do it, so a trigger rendered after load still works.
  // `pickers.has(root)` is what keeps the three modules out of each other's
  // way: each claims only the ids that resolve to a surface it recognises.
  document.addEventListener('click', function (event) {
    var trigger = event.target.closest('[data-rux-open]');
    if (!trigger) return;
    var root = document.getElementById(trigger.getAttribute('data-rux-open'));
    if (!root) return;
    var picker = pickers.get(root);
    if (!picker) return;
    event.preventDefault();
    if (picker.isOpen()) picker.hide(); else picker.show(0, false, trigger);
  });

  function init(scope) {
    [].slice.call((scope || document).querySelectorAll(ROOT)).forEach(claim);
  }

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', function () { init(); });
  else init();

  window.Rux = window.Rux || {};
  window.Rux.datePicker = {
    init: init,
    // ISO yyyy-mm-dd for what an input holds, or null when it names no day.
    toISO: function (s) { var d = parse(s); return d ? iso(d) : null; },
    // An ISO day as the input shows it; anything else comes back unchanged.
    format: function (s) { var d = parse(String(s == null ? '' : s).slice(0, 10)); return d ? text(d) : (s == null ? '' : s); }
  };
})();
