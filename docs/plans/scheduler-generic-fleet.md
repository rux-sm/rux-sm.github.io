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

- [ ] Prove the branch on :8641 in Chrome with live data: the board, the
  Assign tab's Restroom shortfall, the Fleet page, Settings → Fleet, the
  quote, route and envelope printouts, and the connector's three tools.
- [ ] Deploy the edge functions whose words changed: `samsara-share`, `chat`,
  `trip-file-reader`, and the connector.
- [ ] On rux's yes once published: tie the office's four types by key in
  `vehicle-types-v1`, and add Restroom to `requirements-v1`.
- [ ] The printed quote's seats follow the vehicle's type, not Van or 52.
- [ ] The board draws each type's own drawing in its numbers' place, the
  first type's included, so a sedan office sees no coach.
