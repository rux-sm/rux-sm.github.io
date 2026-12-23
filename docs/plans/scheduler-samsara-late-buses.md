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

- **The tracking link stays open three hours past the planned yard-back,** or
  until the bus's next trip leaves, so it never follows a bus to another
  customer.

## Questions

None.

## Tasks

- [ ] Put `samsara-miles` and `samsara-share` live, on rux's yes.
- [ ] Run it over November 20 to December 22 without saving, match five
  returns to Samsara's own trip lists, and list the blank returns it found
  for rux's yes.
