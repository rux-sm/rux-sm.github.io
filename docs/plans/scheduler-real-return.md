---
type: plan
---

# Plan: A bus's real return ends its trip

## Goal

When a bus is really home, its trip is over on the board, also where nobody
typed a return time. The bar goes grey, the driver's `Logged out` clears, and
the bar, the tiles, the Live map and close-out all say the same.

The board reads 12 hours of a bus's path at most, so a return older than that
ends the trip by the stored departure, and its time is not known until a run
saves it.

## Decisions

- **One rule for back, in `scheduler/road.js`,** read by the bar, the bus and
  driver tiles, the Live map and `scheduler/close-out.js`. A bus is back from
  its leg by the first of these that holds:
  1. it has a return stored on its `trip_assignments` row;
  2. it is seen home, as below;
  3. its planned return has passed and it is not seen out;
  4. with no planned return, the late-return hour after its last day.
- **Seen home** is a bus that left the yard on this leg, more than two miles
  off or with a stored departure, is now within a quarter mile of it, and
  either:
  - has reached the last stop before the yard that has a map point: home at
    once; or
  - has its driver finished since it came into the yard, whatever stops were
    missed: nobody is logged into the bus, and either its post-trip
    inspection is filed or its driver went off duty; or
  - has been in the yard 60 minutes, for a driver who never logs out.
- **A yard visit on the way does not end a trip.** A shorter stop with stops
  still to make and a driver still logged in is a visit. A bus that goes more than two miles off again
  inside its leg reopens the trip; a run for fuel or a wash does not. Where
  its next trip begins, the leg is over.
- **The time is when it came into the yard,** not when the rule was met.
- **A trip is back when every bus on it is.** Each bar follows its own bus,
  and close-out waits for the last one.
- **`samsara-miles` saves it,** in `actual_yard_return_at`, by a second run
  every 15 minutes over only the legs that have left and have no return, or
  returned within the last day. It works with no board open. The board shows
  a return within a minute from the path it already reads. The run takes a
  saved return back when the bus goes out again on the same leg.
- **The plan is never written.** Lateness stays measured against it.
- **On the bar,** the real time stands where `--:--` or `Back not set` was,
  behind the `i-location` pin the bus tile wears, its title
  `Back at the yard Tue 6:34a, from Samsara`. A leg with a planned return
  keeps it on the bar, and the route tip shows both.
- **Availability stays by the day.** The return day stays taken; the days
  after it are free when a bus comes home early.
- **A person can say it too, with `Mark as back`.** It is on the trip's card
  while the trip is under way and its bus is in the yard, or is our own bus
  Samsara cannot say about. It opens with the time filled in, the time the bus
  came into the yard or else now, which can be changed before saving. It
  saves the real return, never the planned one, and the card can undo it.
  The word is back, not complete, since a trip is closed only once billed.
- **The bar asks `Is 897 back?`** in place of `--:--`, and opens the same
  button's window. It asks where the bus is in the yard and the rule above has
  not ended the trip yet, and, for our own bus with no tracker or not heard
  from on a leg with no planned return, from noon on its last day. A tapped
  time's pin is a person. A partner's bus is not asked about.

## Questions

- May `samsara-miles` run every 15 minutes to save returns? It needs its
  deploy and one new schedule in the database.
- May `Mark as back` add a column, `trip_assignments.yard_return_by`,
  so a tapped time is never taken for Samsara's?
- Should a bus home early be free on the days after its return?

## Tasks

- [ ] Have `scheduler/maintenance-status/` read back by the same rule, with its
  check and its deploy on rux's yes.
- [ ] Save returns every 15 minutes from `samsara-miles`, with its checks, its
  deploy and its schedule each on rux's yes.
- [ ] Free the days after an early return in `scheduler/availability.js`.
- [ ] Add `Mark as back` to the trip's card and `Is 897 back?` to the bar, with
  the column on rux's yes, and add both to
  `scheduler/docs/feature-map.md`.
