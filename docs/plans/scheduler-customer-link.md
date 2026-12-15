---
type: plan
---

# Plan: a trip and a contact name their customer only by its link

## Goal

A trip and a contact hold their customer as `customer_id` alone, and every
page, print and tool shows the customer's own name through it, so a rename
or a merge on the Customers page changes every trip and contact at once and
no copy can drift.

## Decisions

- **`trips.customer` and `contacts.client` go.** Each is a second copy of the
  customer's name beside `customer_id`, which a rename has to rewrite and
  which drifted on 7 trips before the customer cleanup.
- **Every trip that names a customer is linked first.** 413 trips, 117 of
  them still to run, name a customer only as text, across 184 spellings, of
  which 14 match a customer's name exactly; UTRGV alone is 41. They are
  matched as the customer cleanup was, by the standard name, the booking
  contact's customer and email domain and the trip's pickup, into a review
  sheet rux answers before anything is written.
- **A name no customer fits becomes a customer,** named by the customer
  naming standard in rux's CLAUDE.md, with its Part of, so no trip is left
  with words and no link.
- **A group inside a customer goes in the trip's notes,** as
  [scheduler-customers-and-locations.md](scheduler-customers-and-locations.md)
  decided, so "UTRGV Mens Basketball" links to the university and keeps
  Mens Basketball in its notes.
- **A trip may have no customer,** as 30 have none now: a placeholder held
  for a date before anyone books it.
- **Every reader shows the linked customer's name:** the board and its bars,
  the trip editor, prints and quotes, file names, history, the to-do and
  waiting lists, the QuickBooks page, the connector and the chat and
  trip-file-reader functions. A query that lists trips selects
  `customers(name)` beside them, and search over a customer searches its
  name through the link.
- **The editor's Customer field writes only `customer_id`.** Picking a saved
  customer links it, and Keep new adds the customer on Save, as it does now,
  then links it.
- **The connector's `draft_trip` takes a customer name and answers with the
  customer it found or the new one it will add,** so a quote session never
  leaves a trip unlinked.
- **History keeps the words it wrote.** A history line or a filed PDF
  recorded the name as it was that day, and stays so.
- **A column is dropped in a later session than the push that stops its
  use,** once the office's tabs are reloaded, as
  [scheduler-old-columns.md](scheduler-old-columns.md) does, because an old
  tab's save fails on a column that is gone.

## Questions

- The trip's booking contact name, phone and email are copies of the
  contact too. Should they also become the link alone? Recommended: yes, in
  [scheduler-trip-shapes.md](scheduler-trip-shapes.md), which already moves
  the day-of contacts to a list, so this plan stays the customer's.
- Should past trips be linked as well as coming ones? Recommended: yes, all
  413, because a customer's Trips tab, its totals and QuickBooks' matching
  read the link.

## Tasks

- [ ] Build the review sheet: each unlinked spelling, its trips and dates,
      the customer it matches and why, sure or likely, the group words for
      notes, and the new customers to add.
- [ ] On rux's yes, add the new customers, link the 413 trips and move the
      group words to their notes, in one transaction, and check none is left
      with words and no link.
- [ ] Move every reader to the linked name, pages, prints, the connector and
      the three functions, and their checks, with the feature maps.
- [ ] Make the editor, the Contacts page, the connector and the functions
      write only `customer_id`.
- [ ] In a later session, drop `trips.customer` and `contacts.client` on
      rux's yes, and correct `scheduler/docs/database-inventory.md`.
