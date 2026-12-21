---
type: plan
---

# Plan: compare a read itinerary with the route

## Goal

An itinerary is read only when the office asks, by Upload and read in the
type dialog or Read on the file's menu. The read then compares the
itinerary with the leg's route and lists each difference on its own row: a
time that differs, a stop only the itinerary has, a stop only the route
has. The office ticks the rows it wants and presses Apply, and only those
changes are laid in, marked to check, for Save to write. A saved stop that
is not ticked keeps its place, its wait status and its measured drive.

## Decisions

- **A new trip's file waiting for its first Save gets Read on its row's
  menu,** read from this computer as a request is.
- **Read compares instead of replacing.** The editor's question "Replace
  this leg's N stops with the draft's M?" goes from this path. A draft from
  the connector, `draft_trip_change` with `stops`, keeps that question,
  because there the stops were written on purpose.
- **The comparison is worked out in the browser from the reader's stops,**
  so the reader's prompt and answer stay as they are and one read costs one
  call. A stop is the same stop when it is the same saved location, or the
  same address, or the same name on the same day. The pickup and the
  drop-off are matched by their role, not their name, so "Campus" is the
  pickup.
- **Each row says both values and starts in the state a person would pick:**
  a changed time ticked, a stop only the itinerary has unticked, a stop
  only the route has unticked (ticked removes it), a stop the itinerary
  gives no place for unticked and marked as needing a place picked. Rows
  that agree are listed once as "N stops match" and need no tick.
- **The rows are a Carbon data table with selection,** from Design, in a
  modal over the editor, with Apply and Cancel at its foot. Anything it
  needs that Design lacks is added to Design with invented content first.
- **Apply lays the ticked rows in as a draft's fields are,** each marked to
  check on the Route tab, with the notice at the top listing what was left
  out. Only Save writes, so Reset still takes it all back.
- **A stop's day and time are one row,** such as "St Mary's: Tue 9:00 AM
  on the route, Mon 4:00 PM in the itinerary", because a day moves with its
  time and one tick takes both.

## Questions

- None open.

## Tasks

- [ ] Add Read to the menu of a new trip's waiting paper, reading the local
      file once, with the toast and errors Read already uses.
- [ ] Build the comparison from the reader's stops against the leg's route:
      matching by saved location, address, then name and day, pickup and
      drop-off by role, each row with both values.
- [ ] Add what the comparison modal needs to Design, if its data table with
      selection lacks it, with invented content.
- [ ] Draw the comparison modal on Read and lay in the ticked rows on Apply,
      each marked to check, through the same path a draft's `stop_changes`
      and stops take.
- [ ] Update `scheduler/docs/screen-inventory.md` (the Files and Route
      tabs), and in `.claude/skills/trips/SKILL.md` replace the traps about
      an itinerary replacing the stops with one line on Read and Apply.
- [ ] Check in Chrome on :8641 with an invented itinerary: Read on a saved
      trip with a changed time, an extra stop and a stop with no place,
      Apply, Save, and `get_trip` read back.
