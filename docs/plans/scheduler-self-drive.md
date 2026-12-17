---
type: plan
---

# Plan: a vehicle the customer drives

## Goal

The office can rent a vehicle, mostly the van, to a customer who drives it
themselves. On the trip, that vehicle has a bus of ours and no driver seat,
so nothing in the Scheduler asks for a driver for it: the board, the
checklist and to-dos, Departures, the driver reminders, the hours rule,
availability, Forms and the connector all read it as complete.

## Decisions

- **Self-drive is the vehicle's own setting,** Runs it's "Our vehicle, customer
  drives", saved as `trip_assignments.self_drive`, applied as the migration
  `trip_assignments_self_drive`; `screen-inventory.md` and
  `database-inventory.md` say what it does.
- **A self-drive rental's price is typed on each trip,** because no rate
  the office keeps fits it; `quote-calculator.md` says how its line reads.

## Questions

1. **Does the customer's driver need to be recorded,** such as their name,
   licence and insurance, on the trip's Files, and checked before the van
   leaves? If yes, the checklist asks for it instead of a driver.

## Tasks

- [ ] Deploy the `connector` and `quickbooks` Edge Functions on rux's yes,
      so `get_trip`, the drafts' `self_drive` and the invoice's Item reach
      them.
- [ ] Once published, mark a real van trip self-drive and Save on
      ruxio.net, and see the board, checklist and Departures ask for no
      driver.
