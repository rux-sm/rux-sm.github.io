---
type: plan
---

# Plan: Read a late bus until it is back

## Goal

A bus that comes back hours late, or on a trip with no planned return, still
gets its real return time and all of its miles, in Get from Samsara and in
the nightly run. A bus still out says so and gets no part of its miles.

## Decisions

- **The cause is a reading that stops on the plan.** `milesFor` in
  `scheduler/samsara-miles/handler.ts` reads each bus to two hours past its
  planned yard-back, or past 4 AM where none is planned, so a later return
  and the last drive are lost.
- **A bus not in the yard when that reading ends is read on** until it comes
  within the yard's quarter mile, and its miles, drivers and stops run to
  then. A bus already in the yard is read as now, so an ordinary trip asks
  Samsara for nothing more.
- **It is read on for 36 hours at most,** and never past now or the start of
  the bus's next leg, on this trip or another. A bus still not back at that
  limit keeps the reading that ends there, and Check miles says when a drive
  was cut.
- **Only a route that ends at the yard is read on,** since a bus that stays
  away between legs is not late.
- **A bus not back before the limit is `not-finished`,** which the Billing
  tab says as not back yet, with no miles filled.
- **The nightly run looks again.** It reads the day before and that day only,
  so a bus back after 4:30 AM is never read again. It also takes the trips of
  the three days before that whose bus has no return, and saves only what is
  blank on those.
- **A return the office marked stays,** as it does now.
- **A yard departure is found for a pickup near the yard.** `yardTimes` waits
  for the bus to go two miles off before the pickup, which it never does for
  one closer than that, so reaching the pickup counts as having left.

## Questions

- The customer's tracking link closes an hour after the planned yard-back,
  so a group on a late bus loses the map. Should it stay open longer? Three
  hours is recommended: it covers most late buses, and a bus with its group
  gone is not shown all night.

## Tasks

- [ ] `scheduler/samsara-miles/handler.ts`: read on until the bus is back,
  with the odometer asked after its points so both end at one time. Cases in
  `scheduler/tools/check-samsara-miles.mjs`: back four minutes past the two
  hours, back five hours late, no planned return, still out, a next leg that
  starts first, and a route that ends away from the yard.
- [ ] `yardTimes` in the same file, with a case for a pickup under two miles
  from the yard.
- [ ] The nightly run's second look, in the handler and its `index.ts`, with
  a case for a bus back after the run and one for a time already saved.
- [ ] `scheduler/samsara-share/`: rebuild `miles.ts`, and the longer showing
  if the answer above is yes.
- [ ] `scheduler/docs/database-inventory.md` §7: how far a bus is read, and
  the second look.
- [ ] Put `samsara-miles` and `samsara-share` live, on rux's yes.
- [ ] Run it over November 20 to December 22 without saving, match five
  returns to Samsara's own trip lists, and list the blank returns it found
  for rux's yes.
