---
type: plan
---

# Plan: Each bus's own times when reading Samsara

## Goal

Get from Samsara, the nightly run and the customer's tracking link read each
bus across its own route's times. Buses on one leg that leave hours apart
each get their own miles, drivers, yard times and stop arrivals, and miles
that do not add up are never filled in without saying so.

## Decisions

- **The cause is one window for the whole leg.** `legWindow` in
  `scheduler/samsara-miles/handler.ts` takes the first pickup and the last
  return among all the leg's routes, so every bus is read across a mix of
  them. `pickupOf` and `legStops` mix the routes' stops the same way, so a
  bus can be saved as reaching another bus's stop.
- **A bus is read on its own route.** `stopsOfLeg` takes a route, as
  `scheduler/week.js` has it, and the window, the pickup and the stops are
  worked out for each bus from the route its row names. A bus row with no
  route, and a trip read without its legs, keep the leg's.
- **The same rule covers the bus's other trips,** since where one trip's
  reading stops depends on when the bus's next one starts.
- **Miles are checked before they are filled.** A bus's Samsara trips on a
  leg, with and without a driver logged in, are added up and compared with
  its odometer. A leg fails when the two differ by more than 5 percent and
  more than 10 miles, or when one of Samsara's trips crosses either end of
  the window, which means a drive was cut.
- **A leg that fails fills no miles.** Driver pay on the Billing tab already
  says how far the drivers' total is from the bus's odometer, but fills the
  miles anyway; there the bus says `Check miles` with both figures, and Actual miles stays as it was when the
  failing bus could be the farthest.
- **The tracking link keeps one share for each bus on a leg,** as it does
  now, and only its start and end become the bus's own.
- **Nothing in the database changes shape.**

## Questions

- When the miles do not add up, should the boxes stay empty with the warning,
  or be filled with the warning? Empty is recommended, because a filled box
  gets saved.

## Tasks

- [ ] `scheduler/samsara-miles/handler.ts`: the window, pickup and stops for
  each bus's route, on this trip and its other trips. In
  `scheduler/tools/check-samsara-miles.mjs`, a leg of three buses leaving at
  4:16, 4:16 and 7:24 gives each its whole day's miles, its own yard times
  and only its own stops.
- [ ] `scheduler/samsara-share/`: rebuild `miles.ts`, and give each bus its
  own start and end, with a case in its check.
- [ ] The miles check in the same handler and its warning on the Billing
  tab, with a case for a drive cut at the window's start.
- [ ] `scheduler/docs/database-inventory.md`: a bus runs from its own
  route's yard-out to yard-back, and what makes a leg fail the check.
- [ ] Put `samsara-miles` and `samsara-share` live, on rux's yes.
- [ ] Ask the live function about trip 100803 without saving, and match its
  answer to Samsara's own trip lists: 476, 484 and 483 out, 478, 489 and 485
  back.
- [ ] Correct 100803's saved yard times and stop arrivals, which hold other
  buses' stops on 470 and 897 and miss yard times on 470, 897 and 898, on
  rux's yes to the list. This comes before trip 101179 on January 21, the
  next with buses on routes of their own.
