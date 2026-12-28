---
type: how-to
---

# Checking a page in a browser

How a session sees a change working without saving, logging in or changing
rux's settings. Where to check is `AGENTS.md`'s Previewing. A Scheduler
write is proved by `scheduler/docs/proving-a-save.md`; a Design page by
`design/docs/checking-a-page.md`. Where a feature is on screen is
`scheduler/docs/feature-map.md`.

## Before trusting a reading

- **Take one screenshot and see content in it.** A hidden Browser pane
  returns blank screenshots while `read_page` and scripts still work, so
  measurements pass while nothing was looked at. A black frame from a shown
  pane usually comes right on a second try.
- **A hidden tab stalls time.** Transitions, `requestAnimationFrame` and
  `ResizeObserver` wait or arrive late in a hidden pane or a background
  Chrome tab (a tab Claude opens is one). Turn transitions off with
  `*,*::before,*::after{transition:none!important;animation:none!important}`
  before reading colours, force layout with `document.body.offsetHeight`,
  and take timings only in a visible tab.
- **A screenshot can be older than the page.** At a large emulated size the
  pane can show a state from several clicks back; `document.elementFromPoint`
  says what is really there.
- **The console keeps old loads.** An error already fixed can still be
  listed; check in a new tab before believing it.
- **Anything that fails gets a screenshot before it is called a bug.** A
  fill painted by `::after` reads wrong in `getComputedStyle`.

## The theme and other saved settings

The saved theme is in `localStorage['rux.profile']` and follows rux's
account into every app, so a test never writes it. To see another theme
through the real load path, shadow `Storage.prototype.getItem` so the theme
key returns the profile with `theme` changed, call `Rux.theme.apply()`, and
put `getItem` back in the same step. Put the stand-in up only once the
account's picture is on the Account button: `account.js` reads the profile
when the account's row arrives, before it draws that picture, and a stand-in
up at that moment is given to the row as a pick, which the next page then
saves as the theme. Shadow `setItem` for that key as well while the stand-in
is up, because `account.js` pushes a profile it is handed to the account.
Read `document.documentElement.dataset.theme` first:
rux or another session may have switched it mid-task.

The same goes for any per-person setting a page keeps in that origin's
storage, such as the Scheduler's saved view: a stand-in page loaded in
rux's Chrome on :8641 shares that storage and can overwrite it, so stand-in
pages run in the Browser pane or the simulator, whose storage is their own.

## A Scheduler page with no log-in

The Scheduler on :8640 says it has no log-in, and on :8641 the lock sends
it to `/login/`. To see the board or the editor with invented rows, in the
Browser pane:

1. Fetch `/scheduler/index.html` with `cache: 'no-store'`.
2. Put `<base href="/scheduler/">` right after `<head>`, drop
   `<script src="/funnel.js">` and the Turnstile script, and in place of
   `/account.js` set `window.Rux.account` to a stand-in: `client.from(table)`
   returns an object whose every method returns itself and whose `then`
   gives `{ data: rows, error: null }`; `client.rpc()` and
   `client.functions.invoke()` that give `{ data: [], error: null }`;
   `staffProfile`, `person`, `getSession`, `drawAvatar`; and a
   `client.channel()` whose `on` and `subscribe` return itself.
3. `history.replaceState` to the real address, then `document.open()`,
   `document.write(html)`, `document.close()`, and set `visibility:
   visible` on `<html>` and `<body>` after the write and again once the
   board has drawn, because the lock hides them.

The stand-in's rows must look like what `scheduler/data.js` stores, or a
correct page looks broken:

- Ids are strings (`'t-1'`); a number opens nothing.
- `buses` is not empty; a trip carries its `trip_assignments`,
  `trip_payments`, `trip_pos`, `trip_invoices` and `trip_stops` arrays.
- `trip_type` is `round_trip`, `trip_reqs` is an object keyed by need id,
  `trip_stops.spot` is a time, and a seat needs a `driver_id`. Find the key
  in `data.js` before inventing a value.
- Honour every filter `data.js` calls, at least `eq`, `in`, `ilike`, `is`,
  `not`, `or`, `lte` and `gte`, or a read returns rows it should not; return
  `structuredClone` rows; let `single()` and `maybeSingle()` give the first
  row, on a read as on an insert; and push every write to `window.__writes`
  to read back.

A trip opens by pressing its bar, then the first button of the selected
trip's shortcut bar. A stand-in board redraws every time, so it cannot show
a bug in what the board caches or redraws; that is read from the code.

**For the board's layout alone,** skip the stand-in: unhide
`.scheduler-board`, write rows of `.scheduler-bar` into `#scheduler-grid`
by hand with the dataset the code reads, and selection, placement and the
right-click menu run for real, because their listeners are added before the
log-in gate.

**For one component's CSS,** open `/design/kitchen-sink.html` on :8640, add
`<link>`s to the app's `theme.css`, `overrides.css` and `app.css`, and
insert the markup in a fixed box.

**Many pages or widths at once:** an `<iframe>` on any same-origin page,
written with `document.open()`, takes the caller's address, which is how
`?id=` reaches it; its media and container queries follow its own width, so
setting its `inlineSize` sweeps widths in one script.

## A phone

rux's phone opens the apps from the home screen: the page is 402×812 CSS px
below the status bar, with a 34px home bar over its foot. `env(safe-area-*)`
is zero in a browser, so set the Scheduler's `--scheduler-safe-*` on the
root to stand in for it. Chrome's window will not go narrower than about
500px, so a phone width in Chrome is a page that frames the target in a
402×812 `<iframe>`; the Browser pane's `resize_window` gives a true phone
width, and showing the pane resets it.

Touch goes to the iOS Simulator, since the pane's clicks are mouse clicks.
iOS sends no `contextmenu` on a long-press, selects text unless
`-webkit-user-select: none` is set too, and starts Web Audio only from a
tap. The simulator's first tap after a page opens is often lost: tap twice
and read an on-screen counter.

## A drag

The browser tools' drag fires `dragstart` and `dragend` but never drops.
Dispatch `DragEvent`s sharing one `new DataTransfer()` (`dragstart` on the
source, `dragover` and `drop` on the target, `dragend`) to run the page's
own handlers, and report a hand drag as not proven. Bars on the Scheduler
board move by pointer events, which synthetic `PointerEvent`s on the bar
and the window drive.

## Print

To measure a print layout, copy the inner rules of every `@media print`
block into a plain `<style>`, force layout and read the sizes. A print rule
that undoes a screen rule must name the same selector, because specificity
beats order. The ink is only proved on a PDF: snapshot the page from Chrome,
print it with headless Chrome over its debugging port (`Page.printToPDF`,
`preferCSSPageSize`, `printBackground: false`), and read the pixels. Chrome
prints every border of about a point as one CSS pixel, and a box off a
whole pixel prints a pixel long or short.

## Clipboard and downloads

To read what a Copy button makes, redefine `navigator.clipboard` with
`Object.defineProperty` so `writeText` keeps its text, then press the
button. Chrome lets a script download once per tab; for more, inject a
button that downloads and press it with a real click.
