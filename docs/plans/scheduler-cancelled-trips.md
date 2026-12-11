---
type: plan
---

# Plan: A cancelled trip opens in the editor, read-only

## Goal

The office can open a cancelled trip and read all of it: route, billing,
contacts, files, updates and history. It can also read why the trip was
cancelled, and bring the trip back from the same place. Today every way in
(search, the Trips page's Cancelled choice, the customer page, a trip link)
opens the small Cancelled trip dialog in `scheduler/index.html`. That dialog
shows only the destination, the customer, the date and the reason, and its
one action, Bring back, writes. So the only way to read a cancelled trip is
to put it back on the board.

## Decisions

- **One way in.** `openCancelledModal` and `#scheduler-cancelled-modal` are
  removed. Search, `goToTrip`'s no-bar case, the Trips page, the customer
  page and team-chat links all open the trip editor on the cancelled trip,
  so a cancelled trip is read in the same place as any other trip.
- **The editor opens from the trip's row, not from a bar.** A cancelled trip
  has no bar and is not in `panelIndex.trips`, because `tripsIn` filters on
  `cancelled_at`. `scheduler/data.js` reads the one trip by id with
  `TRIP_COLUMNS` and the cancellation columns, then calls
  `openPanel(null, null, { ref, trip })`, which already opens a trip that
  is not on the week on screen.
- **Read-only is one state on `editing`, `editing.cancelled`, set by
  `openPanel`.** The editor's form is made `inert` while it is set. The
  tabs, the leg tags, Close and the ⋮ menu's History stay live. Save, Reset
  and the ⋮ menu's Cancel trip are hidden. Read-only is never built into
  each tab's controls one by one, because a new control would forget it.
- **Nothing writes while a cancelled trip is open.** Some code writes as the
  editor opens: the Billing tab's lines, a Done box, the route's total
  miles. It is gated on `editing.cancelled` where it writes, not where it is
  called. The check is a network log with no POST, PATCH or DELETE from
  opening the trip until closing it.
- **A red Carbon inline notification heads the editor:** "Cancelled
  Dec 10, 2026", the reason in the trip's words, or "No reason was written."
  for the 23 old trips without one, and Bring back as its action button.
  It is `rux--inline-notification--error` from `design/css/rux.css`. Its
  layout class, if it needs one, is `scheduler-cancelled-*`.
- **Bring back keeps today's write:** it clears `cancelled_at` and
  `cancellation_reason` and writes the `reinstated` history entry. It then
  opens the same trip in the editor, editable, on its week, with no buses,
  as the dialog warns today.
- **The trip's Updates show the "Cancelled: reason" update the cancel
  already writes,** so the reason can still be read after Bring back,
  without a new column.
- **The bar menu and the editor's Cancel trip stay as they are.**
- **Docs change with the code:** the Trip editor and Cancel rows of
  `scheduler/docs/screen-inventory.md`, and the cancelled-trip lines in
  `scheduler/trips.js`'s and `scheduler/data.js`'s comments.

## Questions

- Should a cancelled trip's reason be editable from the notice, for a typo
  or a reason left blank, or stay as written at Cancel?
- Should the board show a week's cancelled trips anywhere, such as a count
  in the toolbar that opens the Trips page on Cancelled for that week, or
  is search plus the Trips page enough?

## Tasks

- [ ] Read a trip by id, cancelled or not, and open the editor on it without a bar.
- [ ] Add `editing.cancelled`: inert form, hidden Save, Reset and Cancel trip, the red notice with Bring back.
- [ ] Find every write the editor makes on open or on a tab switch and gate it on `editing.cancelled`.
- [ ] Point search, `goToTrip`, `trips.js`, `customers.js` and team-chat links at the editor; remove the dialog and its code.
- [ ] Update `scheduler/docs/screen-inventory.md`.
- [ ] Check in Chrome on :8641 against #101141: every tab reads, the network log shows no writes, Close leaves the board as it was. Bring back is proven only on a trip rux chooses.
