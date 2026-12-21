---
type: plan
---

# Plan: customers and locations in the scheduler

## Goal

A customer is a record with a usual pickup and a bill address, a location is
a record with a map point, and each fact is typed once. Picking a contact on a
trip fills the customer, the customer fills an empty pickup and drop-off, and
the quote prints the customer's address without anyone typing it.

## Decisions

- **Three lists, each with one job.** A contact is a person, a customer is who
  pays, and a location is a place a bus goes. Two of them in one record means
  one fact typed in several places, free to drift.
- **The chain is contact → customer → location.** A contact belongs to one
  customer; a customer points to its usual pickup, a location, or says None
  for one. No address is typed on a contact or a customer except the bill
  address.
- **The word is Customer, the table `customers`.** It is the word staff and
  QuickBooks use, and it still fits a family with no school behind them.
- **A customer is a name, a usual pickup or None, and a bill address,**
  with the notes, usual needs, usual vehicle type and Part of the Customers
  page also edits. The name is spelled as QuickBooks spells it, because an
  export matches on it, and the bill address is where the invoice goes.
- **A group inside a customer is not part of its name.** "Band" or "7th grade"
  goes in the trip's notes, and rux cleans the names that carry one today.
- **One customer per contact, and a trip may name another.** The contact holds
  their usual customer; a trip records its own, so a contact booking for a
  second campus picks it on that trip. A contact in several customers at once
  is a list to keep up for a case a per-trip choice already covers.
- **A location is a name, an address and a map point,** found through the same
  address search the Route tab uses, so a pickup filled from it has its drive
  time at once. An address the search cannot place is not saved.
- **The yard stays a setting.** It is one place with its own row, and nothing
  links to it.
- **A trip keeps its own copy of every stop,** as `trip_stops` does today, so
  editing or deleting a location never changes a trip already saved.
- **A customer or location is deleted only when nothing uses it:** no contact
  or trip for a customer, no customer for a location.
- **Locations and customers are tables that carry `updated_at`,** set by the
  database, and Save compares it rather than the whole row, as `contacts` and
  `buses` cannot. Both are staff-only. `contacts.customer_id` and
  `trips.customer_id` link to a customer, and 290 contacts are linked.
- **A usual pickup is never guessed,** since a guessed link would put the
  wrong address on a quote: it is picked on the Customers page or under the
  trip editor's Customer field.
## Questions

None open.

## Tasks

- [ ] The 86 customers with no answer on their usual pickup get one the first
      time a trip names them, as the trip editor asks; delete this plan once
      none is left.
