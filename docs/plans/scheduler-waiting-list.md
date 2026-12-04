---
type: plan
---

# Plan: Waiting list for fully booked days

## Goal

When the office tells a customer it is fully booked, the request is kept
with its dates, so that when a bus frees up on those days the office sees at
once who asked and reaches them through their own email thread.

## Decisions

- **A table of its own, `waiting_requests` in `ruxio-scheduler`,** because a
  waiting request has a date range, buses and a route that a `to_dos` row has
  no columns for, and a row's `due_on` would mark it overdue long before the
  trip's day. Staff only, broadcast on realtime, and
  `waiting_requests_stamp` sets who made and closed a row as `to_dos_stamp`
  does.
- **A row holds:** `customer` and `contact_name`, `contact_email`,
  `contact_phone`, `thread_url` and `thread_key`, one open row per thread as
  `to_dos` keeps it; `first_day` and `last_day`; `passengers`; `bus_count`
  and `vehicle_type`, null for any; `pickup` and `destination`; `notes`;
  `third_party`, so a direct customer comes first; `source`, `created_at`,
  `created_by` and `session_of`, an agent's row made by Ruxbot as a to-do
  is; and `closed_at`, `closed_by` and `closed_reason`: Booked, Contacted
  or Not needed.
- **A waiting customer gets first call on a bus that frees up,** ahead of a
  new request for that day, direct customers before third parties, each in
  the order they asked, because they asked first and were told no.
- **The board shows it as a third pane, Waiting, beside Tasks and
  Departures,** with the same row and accordion as Tasks, ordered by first
  day, each row's dates, customer, buses and route, and Email, Start trip,
  which opens the trip editor filled from the row as a draft, and Close; a
  row is changed through the connector, because the office works from the board and the panel rule in §7 of
  `scheduler/docs/screen-inventory.md` already places a list there.
- **A bus freeing up surfaces the row by itself:** the pane works out, by the
  same count `find_availability` makes, whether each open row's days now
  have its buses spare, and such a row leads the list with a green Bus free
  tag; the Waiting button always shows, with a dot and that count while a
  row has a bus free, so a cancelled trip,
  a bus back in service or a moved quote lights it with no one remembering
  to look.
- **Cancelling a trip says so on the spot:** the cancel dialog's toast names
  how many are waiting on those days, with Show, which opens the pane.
- **The connector answers it where sessions already look:**
  `find_availability` lists the open rows whose days overlap the range asked,
  `needs_attention` lists those whose buses are now spare, and
  `add_to_waiting_list` and `close_waiting` add and close a row, given a
  thread's key changing the open row for it rather than adding a second.
- **Quote sessions add to it:** a line in the `trips` skill's `rules.md`
  says that a request answered fully booked, once rux sends that reply, gets
  a row from the thread with `add_to_waiting_list`, and that a free day
  `find_availability` shows with someone waiting is put to rux before it is
  quoted to a new request.
- **A row past its first day is not listed,** worked out from the date and
  never stored, so the list holds no day gone by and needs no nightly job.
- **Until the pane is built, each waiting customer is a Tasks row,** kind
  respond, no due day, its words starting Waiting:, so nobody is lost
  meanwhile; each moves into the table once it exists.
- **No customer's name goes in this repository,** which is public; the
  entries live only in the table.

## Questions

- None open: the SQL for the table is put to rux when it is ready.

## Tasks

- [ ] Deploy the connector with its waiting-list tools.
- [ ] Check Waiting on :8641 in Chrome: the three rows, the count against
  `find_availability`, Close and its Undo, and Start trip's draft.
- [ ] Close the interim Tasks rows #258 to #260 once Waiting is published.
