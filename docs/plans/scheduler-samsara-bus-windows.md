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

- **A bus is read on its own route,** on the trip and on its other trips, as
  `scheduler/docs/database-inventory.md` §7 says.
- **Miles that do not hold together are not filled,** because a filled box
  gets saved. The bus says Check miles, and Actual miles stays as it was when
  that bus could be the farthest.
- **The tracking link shows a bus only while that bus is out.**
- **Nothing in the database changes shape.**

## Questions

None.

## Tasks

- [ ] Put `samsara-miles` and `samsara-share` live, on rux's yes.
- [ ] Ask the live function about trip 100803 without saving, and match its
  answer to Samsara's own trip lists: 476, 484 and 483 out, 478, 489 and 485
  back.
- [ ] Correct 100803's saved yard times and stop arrivals, which hold other
  buses' stops on 470 and 897 and miss yard times on 470, 897 and 898, on
  rux's yes to the list. This comes before trip 101179 on January 21, the
  next with buses on routes of their own.
