---
type: plan
---

# Plan: Estimated times on the route

## Goal

A route can be finished when the customer leaves a time out. The office
types its best estimate and marks it as one. The tile shows it apart from a
time the customer gave. The driving-hours rules count it, so the trip's
shape and the second-driver and sleeper checks still work. Route complete
can be turned on, and the line under it says how many times are estimates.
The customer's real time, once it comes, replaces the estimate and its mark.

## Decisions

- **Each stop time can be marked an estimate:** a stop's arrival and leave,
  the pickup's Spot and Departs, and the drop-off's Returns. In each stop's
  window, an Estimate checkbox sits under each time. Typing a new time clears
  the mark, because a time typed later is normally the customer's.
- **The database keeps the mark beside each time,** as yes/no columns on
  `trip_stops` with a default of no: `arrive_estimated`,
  `depart_prev_estimated` (a stop's leave is stored on the row after it, as
  `depart_prev`) and `spot_estimated`. It is applied as a named migration,
  shown to rux first, like every database change.
- **An estimate is shown as "~9:30 PM" in the tile's quiet grey,** with
  "Estimate" for hover and screen readers. Yellow stays for problems,
  because a chosen estimate is not one.
- **Estimates count everywhere a time counts:** the day's hours,
  `route-figures.js`, the second-driver and sleeper notices, the board's bar
  and the checklist. That is the point of an estimate rather than a blank.
- **Route complete turns on with estimates in the route.** The line under it
  adds "· 2 times are estimates", so nobody reads the route as fully
  confirmed. A blank time still holds it off, as now.
- **The printed sheets say it too.** The driver's Route sheet prints
  "about 9:30 PM", the Detailed sheet prints "~9:30 PM est.", and the quote
  prints "TBD", because the customer is not shown the office's guess.
- **A driver's text and phone page say "about 9:30 PM",** because the
  driver plans the day around it.
- **A trip with estimates asks on the to-do list,** as a computed row in
  `scheduler/to-do.js` beside No times, once a leg is within a week of
  leaving: "Ask for the real times", naming how many are estimates. Its
  Dismiss stores the day on the trip, in a new `trips.estimates_dismissed_at`
  column, and the row stays gone until a time is marked an estimate after
  that day, because a new guess is worth asking about again.
- **The connector reads and drafts the mark.** `get_trip` gives each stop's
  estimate marks. `draft_trip_change`'s `stop_changes` take
  `arrive_estimated` and `leave_estimated`, so Claude can propose estimates
  for the office to check.
- **One mark covers both kinds of time not given by the customer.** The
  arrival `scheduler-route-times.md` works out from the drive stays its own
  "worked out" mark, because it is measured, not guessed. An estimate is
  what the office chose.
- **`rules.md` changes from "never guess" to "estimate only when marked".**
  An estimate is made from what the itinerary does say, such as "7 PM show,
  then dinner" giving 9:30 PM, and an update says what it was based on.

## Questions

None open.

## Tasks

- [ ] Write the migration adding the three columns to `trip_stops` and
      `estimates_dismissed_at` to `trips`, show it
      to rux, and apply it on his yes.
- [ ] Read and save the marks in `scheduler/data.js`, and add the Estimate
      checkboxes to the pickup, stop and drop-off windows.
- [ ] Show an estimate as "~" in quiet grey on the Route tab's tiles, with
      the hover name.
- [ ] Let Route complete turn on with estimates, and add the count to the
      line under the switch.
- [ ] Print "about" on the driver's Route sheet, "~ est." on the Detailed
      sheet and "TBD" on the quote, in `scheduler/print.js` and
      `scheduler/trip-sheet.js`.
- [ ] Say "about" before an estimate in `scheduler/driver-text.js` and the
      driver's page.
- [ ] Add the marks to `get_trip` and `stop_changes` in
      `scheduler/connector/`, rebuild with `npm run build`, and redeploy the
      connector.
- [ ] Add the "Ask for the real times" row to `scheduler/to-do.js`, with its
      Dismiss, and list it in the file's header.
- [ ] Rewrite the TBD lines in `.claude/skills/trips/rules.md`, and the Route
      tab's rows of `scheduler/docs/screen-inventory.md` and
      `scheduler/docs/database-inventory.md`.
- [ ] Check on :8641 in rux's Chrome, with the page's writes recorded, on an
      invented trip: mark an estimate, see the tile, the hours and Route
      complete, print each sheet, and type a real time over it.
