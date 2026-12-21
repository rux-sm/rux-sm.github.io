---
type: plan
---

# Plan: The board tells what is happening from what is planned

## Goal

At a glance, the day board says what has actually happened, not only what
was planned. It shows whether each bus has left the yard, whether each
driver is logged in and ready, where each bus is (in the yard or in a
town), whether a trip is running late, and whether the crew can get the bus
home. It says plainly what each mark measures. Nearly all of this is
already read from Samsara once a minute and kept in the trip's rows. Today
the board leaves most of it out, or puts it only in a tip that opens on a
press.

Each gap below is in one of two groups:

- **(a)** The data exists, and the board just doesn't show it.
- **(b)** The data could come from something the office already has.

| Gap seen on the board | What is there now | Group |
| :--- | :--- | :--- |
| A green bar means the clock is inside the leg's planned yard-out to yard-back. It turns green whatever the bus is doing, so a bus still parked in the yard looks out | `scheduler/road.js` `isOut`; the live path; `trip_assignments.actual_yard_depart_at`, which says 763 left at 6:46a Sun against 7:38a planned | a |
| Where a bus is shows only in the number's tip. It is dropped once the GPS is 15 minutes old, so a parked bus (218, 898) has no place at all | `samsara-now` keeps `lat`/`lng` however old and the town only while fresh; the yard's point is in `yard-location-v1` | a |
| Nothing says before departure whether the driver has logged in or done the pre-trip. `Logged out` shows only once the trip is under way | `samsara-now` gives each bus's logged-in drivers and the day's inspections with who signed them | a |
| `Over hours` on 763's driver's tile, while their card shows 9:17 drive, 13:50 shift and 28:12 cycle left and their bar shows a plain orange D | `over_ms` (23 min) with no rule named | a, and b for which rule |
| A bar under way shows the planned times. On Monday, `7:38a – --:--` gives Sunday's planned yard-out with no day mark | the actual depart is stored; the return has no time, so the board's window runs on to 4a after the last day | a |
| Whether the crew can bring the bus back. 897's driver has 1:04 of driving left, has rested 1h33m of 8h, and faces an 8½-hour drive home with no return time set | `rest_since`, the clocks and the route's drive times | a |
| Late shows only for arrival at the pickup. Leaving the yard late, a late return and a trip with no times say nothing | `road.js` `lateBy`, the path, `arrivals` | a |
| `No relief` and a red `Relief start missing` on trips whose relief stretch ended Sunday 10:30p. Who actually drove that stretch is never shown | relief marks on the stops; `samsara-miles` reads who drove each bus | a |
| The marks' meanings are unexplained, and **What the colours mean** describes an older board: F and D dials, a green, blue or grey pill and purple duty icons | `scheduler/index.html` `#scheduler-lights-modal` | a |
| A driver resting reads `OFF` in white, which looks like off the trip, and when they can drive again is only in their card | `rest_since`, the clocks | a |
| Whether the driver opened their trip link, and when the group boarded and how many | accept and decline only, on `share/driver.html` | b |

What each mark measures today, for the legend:

- `Off 12h`, `Idle 6m` and `Off 28m` show how long the engine has been in
  that state since it last changed. They say nothing about the driver's
  duty or the trip. Idle turns amber past 30 minutes, and a speed turns amber
  over 75 mph.
- The fuel bar is the tank in quarters, with one block lit while any fuel
  is left. It is grey, orange at 25% or less, and red at 10% or less. The
  pump takes the same colour.
- A dot on a bus is its worst alert:
  - red for an engine stop lamp, an unsafe inspection or papers expired;
  - amber for a warning lamp (897's ABS wheel sensor, 898's NOx sensor),
    low DEF, or papers ending within 45 days.
- A dot on a driver is their worst mark:
  - red for over or out of hours, the wrong hours rules, being in another
    bus, or a licence or medical card expired;
  - amber for a card ending within 45 days, a changed leg they haven't
    been told about, an unsent leg, or their app not connected while on a
    trip.
- An outline person is a driver who is part-time, contract or seasonal. A
  solid one is full-time.
- `1d` beside the comment icon is the age of the newest update. Its red dot
  is the trip's worst alert.
- `ON`, `OFF` and `D` are the driver's Samsara duty status. `OFF` in white
  means off duty and resting, not off the trip.
- `No relief` is an empty relief seat on a trip under way.

## Decisions

- **Green means the bus is seen out.** A bar turns green once the bus has
  left the yard, as it is seen happening, and stays green until it is back
  at the yard.
  - Left the yard means it went more than a quarter mile from
    `yard-location-v1` inside the leg's window. This is the reach
    `samsara-miles` keeps, worked out in `scheduler/road.js` from the path
    the board already fetches, or from `actual_yard_depart_at` where that
    is stored.
  - A leg that starts away from the yard (a hotel, or a pickup before the
    yard) is out once its engine runs inside the window.
  - Before the bus leaves, the bar keeps its own colour.
  - Because one rule decides out, the bar, the bus tile, the driver tile
    and the Live map always agree.
- **Only a bus Samsara reports ever turns live.** A partner's bus, and a
  vehicle with no tracker, keep their own colour for the whole trip, with
  no duty or readiness marks on their seats. These are the partners and the
  types the office seldom runs, which DOT's hours rules don't reach. Partners
  get no link of their own, and the office doesn't follow fuel card use.
- **A bus that should be out and isn't says so.** Once the planned
  yard-out has passed by more than `LATE_MIN` and the bus is still at the
  yard, the bar's times line adds `· Not out 12m` in the late words'
  yellow. The bus tile wears the amber dot.
  - The lateness rule in `scheduler/docs/board-layout.md` grows from
    "late to the spot" to also cover leaving late and getting back late
    against a set return.
- **Times under way are what happened.** While the bus is out, the times
  line shows the actual departure in place of the planned one, with its
  day before it when that was not today (`Sun 6:46a`). The planned time
  moves to the route tip.
  - A leg with no yard-back time shows `Back not set` in place of `--:--`.
    This is the trip's amber alert once the bus is out, since lateness and
    the board's window can't be measured without it.
- **The bus tile is the bar's four lines, and the second is where the bus
  is.** The tile already stands as tall as the bar beside it. Its rows
  become the bar's four 18px lines, each in the type of the bar's line
  beside it:
  1. the number and its alert, 14px semibold as the destination;
  2. the place, 12px regular as the customer line, behind Design's
     `i-location` pin in grey, in the 16px icon column the bus's drawing
     and the fuel pump stand in, so the town starts where the number does
     and never reads as a driver's name: `Yard` in the helper grey within
     a quarter mile of the yard, and otherwise the town named as a bar
     names its destination, bar.js's `placeName`, the home state dropped
     and any other kept (`Dallas`, `Marksville, LA`), cut short where it
     is too long, whole in its title and the number's tip;
  3. the state, 12px regular as the times, its unit or span dimmed as a
     time's a or p is: `Off 12h`, `76 mph`;
  4. the fuel.
  - The card is the driver tile's 128px in place of 88px, and the column
    144px in place of 104px, so a town's name fits and the bus and driver
    tiles are one width.
  - Every bus Samsara reports shows its place, parked or moving, since
    yard or away is the question the column answers. A bus with no tracker
    keeps its inspection on line 3 and has no place.
  - `samsara-now` keeps the town of an engine-off bus however old its
    reading, as it already keeps the point, with `seen` saying when.
  - The yard test is `road.js`'s, beside the reach it shares with
    `samsara-miles`.
  - The wide tile in `docs/plans/scheduler-four-line-board.md` takes the
    same place on its line 2.
- **A seat says from 30 minutes before the yard-out whether its driver is
  ready.** At that point, `READY_MS` before the planned yard-out, the seat's
  answer mark gives way to the duty square it wears on the road: the
  driver's letters once they are logged into this bus, and the `?` while
  they are not.
  - While they are not, the driver tile says `Logged out`, which is the
    existing amber mark, now earned in this half hour as well as on the
    trip.
  - The crew tip says `Pre-trip 5:12a` once Samsara has the driver's
    inspection of this bus for the day, or `No pre-trip yet`.
- **A resting driver reads as resting, with when they can drive.** While a
  driver's current rest (off duty, sleeper or personal conveyance since
  `rest_since`) is under 8 hours, three changes apply:
  - Their square takes the rest blue that `SB` wears.
  - Their tile's second line says `Rest to 3:11p`, the time their 8 hours
    end, in place of `Off duty`.
  - The crew tip keeps `Rested 1h33m of 8h`.
  Once the 8 hours are done, the square goes back to `OFF` in white, and
  the tile says `Rested`. The bar's line 4 gains no words, since two seats
  and their names fill it.
- **Over hours names its rule.** `samsara-now` reads the type of the
  violation that is running, as well as its length, from Samsara's hours
  API with the same key.
  - The driver's card says which rule and how long, for example
    `Over the 15-hour shift by 23m`.
  - The seat's square on the bar turns red while it runs. Today only the
    rail shows it.
- **Can the crew get the bus home.** On a bus that is out, the live card
  compares the drive left to the yard (the route's drive times) with the
  drivers' hours and rest. When nobody can make it, it
  says when the crew can leave (`rest_since` plus 8 hours, for example
  `Can leave 3:11p`). The trip's amber alert says the same.
- **Past stretches stop asking.** Once the bus has passed a relief's
  handover stop, an empty relief seat stops being an alert and leaves the
  bar. Who drove a passed stretch stays the trip editor's Samsara lookup,
  which lists who drove the leg by miles; the board does not name them.
- **The legend is rewritten for the board as it is.** **What the colours
  mean** describes these marks and their words in one window, drawn from the
  same tables that draw the marks: `DUTY` and `STATES` in `road-bar.js`,
  `FUEL` and the tones in `bus-head.js`, and the driver marks in
  `driver-head.js`. That way the legend can't drift from the marks again.
- **No database change.** Everything is worked out on the page from what
  `samsara-now` and the trip's rows already give. `actual_yard_depart_at`
  and `actual_yard_return_at` stay filled by Get from Samsara.
- **Every mark is Design's.** New words take the line's own type and the
  status colours the board already wears. A glyph the board lacks is added
  to Design with invented content first.

## Questions

- **Driver page.** Should the driver page record when a driver first
  opens a leg, and add a Group boarded button with a headcount? This group
  is (b) and only worth building if dispatch would act on it.

## Tasks

- [ ] Watch a real departure on :8641 in Chrome: a bar staying its colour
  with `Not out` at the yard, turning green as the bus leaves with its
  actual yard-out, and the seats' squares from 30 minutes before.
