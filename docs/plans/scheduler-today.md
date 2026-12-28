---
type: plan
---

# Plan: Today, the Scheduler's dashboard

## Goal

One page that says what the office has to do and what is about to go wrong,
in the order it bites, each line opening the place where it is put right. It
shows only what the scheduler already works out, so it never disagrees with
the board, the Trips page or the connector's `needs_attention`.

## Decisions

- **The page is Today, `scheduler/today.html`, started from
  `design/templates/dashboard-page.html`,** because a page is what the
  office goes to, as §7 of `scheduler/docs/screen-inventory.md` places a list
  or a feed.
- **It reads and never writes.** Every line is worked out by the module that
  owns its rule: `scheduler/to-do.js` through `scheduler/to-do-rows.js`'s
  read, `scheduler/follow-up.js`, `scheduler/close-out.js`,
  `scheduler/departures.js`, `scheduler/document-status.js`, and the
  `to_dos` rows the to do list draws, so a rule fixed once is fixed
  everywhere.
- **No rule lives only on Today.** A judgment no module makes yet goes into
  the module that owns it and shows on that module's own page as well,
  because a fact with two homes drifts.
- **Five sections, in the order the work bites:**
  1. **Leaving next,** the page's focal point: the days Trip prep preps
     for, each leg ready or not, then what breaks within a week: Short of
     buses, Clash, Driver declined, Tell the driver, No times, Missing and
     Leaving soon.
  2. **To do list:** the open rows by due day, overdue first, as the to do list
     orders them.
  3. **Waiting on customers:** the follow-ups, the due ones first, each
     named by what it waits on: confirmation, PO or deposit, or itinerary.
  4. **Back and still open:** the trips `close-out.js` says are back and
     still lack an invoice, or a PO or a payment.
  5. **Paperwork:** a driver's licence or medical card that has ended, ends
     within the Drivers page's 30 days, or is not on file, and a bus whose
     maintenance is overdue, as the board's engine icon says it. A customer's
     insurance certificate is not asked for, because no rule yet says who
     needs one.
- **A section is its count and its first few rows, then All N into the page
  that owns the list,** Trips with `?show=`, Drivers or Documents, so Today
  sums up and is never a second list.
- **No map, activity feed, calendar or welcome,** because the Live map,
  History and the board already are those, and no figure that changes
  nobody's next step, such as trips this month.
- **The layout follows IBM's layout tips:** Leaving next wide on the left as
  the one focal block, the other sections narrower at its right, room
  between them and one row shape repeated; one column at phone width.
- **It reads when it opens and again when its tab is shown,** with no
  realtime channel, because it is read rather than worked in.

- **A Mac opens on the board, with Today first in the side nav,** because
  the office works on the board all day; a phone opens on Today, as
  `docs/plans/scheduler-phone-layout.md` decides.
- **A row on Today opens the list it came from:** on a Mac the board with
  that pane open, by `./?pane=`, and on a phone the To do page at that list,
  because a count that leaves the finding to the reader is half an answer.
  The board opened any other way still opens with its panes shut.
- **A confirmed trip's missing itinerary or PO waits for the chase window,**
  as an unconfirmed trip's confirmation does, because a trip months away
  that lacks only its itinerary would bury the customers who hold a trip up.
- **Today shows the buses free on each day of the next three weeks on a
  Mac, and today's alone on a phone,** counted by
  `scheduler/availability.js`, so a quote request is answered at a glance.

## Questions

None open.

## Tasks

- [ ] Hold a confirmed trip's missing itinerary or PO in `follow-up.js`
  until the chase window, with
  `scheduler/tools/check-to-do.mjs`'s sample trips and §3 of
  `scheduler/docs/booking.md` in the same commit.
- [ ] Move the licence and medical card rule, `expiry` in
  `scheduler/driver-record.js`, into a module the Drivers page and Today both
  load, its words unchanged.
- [ ] Add a metric row that reflows, four across at lg, two at md and one at
  sm, to `design/templates/dashboard-page.html` with invented content, from
  `elements-grid--subgrid` in `design/data/carbon-react-dom.json`.
- [ ] Build `scheduler/today.html` and `scheduler/today.js` from that
  template: the five sections, each read through the modules above.
- [ ] Give the board `?pane=`, which opens it with that pane open, and
  correct the to do list and Trip prep row of §2 of the screen inventory.
- [ ] Add the free buses, three weeks of days on a Mac and today's count on
  a phone, read once by `availability.js`'s `readEach`.
- [ ] Add Today to the side nav of every Scheduler page, first.
- [ ] Add Today's row to `scheduler/docs/screen-inventory.md` and its
  paragraph to `scheduler/README.md`.
- [ ] Open Today on :8641 in Chrome in every theme and at phone width, and
  check each section's count against the board, the Trips page's Show
  choices and `needs_attention`.
