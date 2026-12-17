---
type: plan
---

# Plan: a fleet any small transport office can run

## Goal

An office of sedans and vans sets up its fleet in the Scheduler and never
reads the word "bus", while the company's coaches work exactly as before, and
a vehicle can have a restroom that a trip can ask for.

## Decisions

- **Standard types are built in,** in `scheduler/vehicles.js`, with the
  office's `vehicle-types-v1` laid over them by key; a new vehicle offers
  every one the office has not hidden, since an office picks from them all.
- **The office's four types are tied to standard ones** by key, Coach to
  Motorcoach, Minibus to Minibus, Van to Passenger van, Car to Sedan, keeping
  their names, so no vehicle, trip or customer changes.
- **What a vehicle is called is one setting,** vehicle or unit, and one
  vehicle is named by its type and number, "Coach 218".
- **The database keeps its bus names,** because nobody reads them and a
  rename cannot land with the push that reads it.
- **The stored line item stays `Bus Rental`,** because matching, saved quotes
  and the QuickBooks item hold to its text; the quote prints the line's type.
- **Restroom is equipment like Wi-Fi,** in `buses.equipment` and a trip's
  needs, and draws its initial until rux draws it.
- **A type without rux's drawing wears Carbon's nearest,** its initial where
  Carbon has none.

## Questions

None open.

## Tasks

- [ ] Settings → Fleet: the word, and the types with their names, drawings,
  seats, order and Shown; the Fleet page's Vehicle types dialog goes there.
- [ ] Restroom on the vehicle profile and as a trip's need, through
  `leg-facts.js`'s shortfall, availability and every equipment list.
- [ ] Every page, form and message says the office's word or the vehicle's
  name, Spanish included.
- [ ] The connector's `list_buses`, `find_availability` and `get_trip` answer
  each vehicle's type and equipment and say "vehicle".
- [ ] The scheduler's docs and the trips skill's `rules.md` follow.
- [ ] On rux's yes once published: tie the office's four types by key in
  `vehicle-types-v1`, and add Restroom to `requirements-v1`.
