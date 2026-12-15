---
type: plan
---

# Plan: Relief driver on the route

## Goal

A relief driver is set where the trip is laid out, on the Route tab. Each
relief is numbered, Relief 1, Relief 2, and is one person: one driver
picked once, one status, one text, one pay and one charge, whether they
work one end of the trip or both. The office marks the stop where each
relief gets off a bus or gets on one, and on which bus. The Route tab then
shows the drives each relief does, and their swap times and places follow
the stops when the route changes. Nobody types a swap time or chooses
between relief at start and relief at end, because the marked stop says
which one it is.

## Decisions

- **A relief works an end, never the middle.** Getting off is relief at
  start, from the yard to the stop; getting on is relief at end, from the
  stop back to the yard, as `seatRange` in `clashes.js` already reads it. So
  one stop is the whole fact for each end.
- **Marked in the stop's window.**
  - The **Edit stop** window gets a **Relief driver** select under The wait
    counts as: None, Relief 1 gets off here, Relief 1 gets on here, and the
    same for Relief 2 once Relief 1 is used. The pickup's and drop-off's
    windows get it too, for a relief who only brings the bus to the pickup
    or takes it from the drop-off.
  - On a route that more than one vehicle of ours runs, a **Vehicle** select
    follows, `Vehicle 1 · 101`; on a route of one, the vehicle is that one.
    A partner's vehicle and one the customer drives are not offered, nor a
    vehicle not saved yet, since a mark names its vehicle by id.
  - A stop holds one relief's mark from the window, which None takes off.
  - The drive lines stay as they are, since pressing one adds a stop.
- **People read Relief 1 and Relief 2, never start and end.** The tiles, the
  bar's tooltip, the driver's page, texts and print name the person's seat,
  and which end they work reads as off or on at a stop. `relief-start` and
  `relief-end` stay only as the code's words for the end a bus's part is at.
- **One get-off and one get-on per relief.** Marking Relief 1 gets off at a
  second stop moves the mark, and the notice says from where. Two reliefs
  may swap at one stop, each on their own bus.
- **The Route tab shows each relief's part.** Each drive line the relief
  drives ends with Carbon's swap arrow and `Relief 1` in the info colour,
  `scheduler-route-relief`. The marked stop has a blue Design tag under its
  times, `Relief 1 off 5:50 AM` or `Relief 1 on 7:20 PM`, naming the bus
  where the route has more than one.
- **The swap time is the marked stop's arrival.** The relief at start gets
  off when the bus gets there, and the relief at end is waiting when it
  gets there. A stop with no arrival leaves the relief with no swap time,
  which warns as a missing time does today.
- **The relief is one seat on the Assign tab.** Under the leg's vehicles,
  each relief is a tile of its own with one driver picker and status:
  `Relief 1 · off 101 at Raymondville 5:50 AM · on 102 at Raymondville
  7:20 PM`, and its Note. A relief with no mark yet warns
  `No stop on the Route tab`. Each vehicle's window loses Relief at start,
  Relief at end and Swap time from Also on board.
- **The board and every reader see the relief per bus.** Bus 101's bar shows
  Relief 1 with the swap arrow at its start and bus 102's at its end, as the
  relief-start and relief-end roles in `leg-facts.js` draw them now, worked
  out from the marks instead of from `active_roles`. The pickers and
  roster read each end's part by `seatRange`, the driver's page lists one
  job with both swaps, `Handoff at Raymondville, 5:50 AM`, and print, the
  trip sheet, Departures and the trips connector follow.
- **Billing counts reliefs, not ends.** The Billing tab's relief line and the
  quote calculator's Relief drivers count the leg's numbered reliefs, so a
  relief who works both ends is one charge and one pay, and two people are
  two.
- **Reliefs are numbered per leg.** Each leg has its own vehicles and leaves
  and returns to the yard, and is told and confirmed on its own, so one
  person working a drop-off leg and its later pickup leg is a relief on
  each, two jobs and two charges.
- **Stored as one seat row and the marks on the stops.**
  - The person is a `trip_drivers` row with role `relief` and a new
    `relief_number`, keeping its driver, pay, note, steps and status as
    every seat does. Every row needs a vehicle, so it hangs on the vehicle
    of its first mark, which Save moves when that mark changes; the marks
    are the one record of which buses the relief works.
  - The marks are a new `trip_stops.relief_swaps` jsonb, a list of
    `{ relief, swap: 'off' | 'on', vehicle }` with the vehicle's
    `trip_assignments` id. They sit on the stop row because Save writes a
    moved stop's content into the row that held its place, so a mark kept
    anywhere else by stop id would follow the wrong stop.
  - `relief-start` and `relief-end` leave `active_roles`, and
    `trip_drivers.report_time`, the typed swap time, goes: it was never
    used, so nothing is carried over.
- **A trip's reliefs on the old seats are moved once.** The migration turns
  each future relief-start or relief-end seat into a numbered relief with
  no marks, so the Assign tab names it and warns until its stop is marked.

## Questions

None open.

## Tasks

- [ ] Write the second migration, applied right after the push: the old
      relief seats (one future, 44 past) become numbered reliefs, their
      statuses follow, `relief-start` and `relief-end` leave `active_roles`
      and every check and function, and `get_driver_share_trips` returns
      each relief row's id and number, the stops' marks and arrivals, and
      the trip's vehicles, which `driver-job.js` reads the swaps from.
- [ ] Give the pickup's and drop-off's windows the Relief driver select.
- [ ] Let `draft_trip` and `draft-fields.js` mark a relief, and deploy the
      connector with the push.
- [ ] Check it in Chrome on :8641 on copies of the Marksville trip: Relief 1
      off at Raymondville on Day 1 and on at Raymondville on Day 3; then two
      buses with Relief 1 off 101 and on 102; see the drive lines, the
      tiles, the bars, one charge, the pickers and the driver's page, and
      say what only a real save proves.
- [ ] Drop `trip_drivers.report_time` once nothing reads it, as its own
      migration for rux's yes.
