---
type: plan
---

# Plan: reading insurance certificates and driver papers

## Goal

An insurance certificate, medical card or licence copy added on the
Documents page, whose upload form a driver's Documents tab also opens, is
read by Claude as it is picked, and its upload form fills in, marked to
check: the end date of each part of a certificate and who it is made out
to, a medical card's end date,
and a licence's end date, number, state, class and endorsements. The office
checks the form and saves, and the driver's profile follows from the saved
paper. It uses the Claude key linked in Settings, as a trip's files do, and
someone with no key sees the form as it is now.

What reading a trip's files does is in §13 of
`scheduler/docs/database-inventory.md`.

## Decisions

- **The same function reads them.** `trip-file-reader` already holds the
  keys, the staff check and the fallback model, so it takes a new action,
  `read-paper`, rather than a second function holding the same keys.
- **The file is read before it is saved.** A paper on the Documents page is
  picked first and saved with its form, so the page sends the picked PDF to
  the function, at most the 32 MB a trip file may be, and nothing is stored
  to read it.
- **Three kinds are read, each in its own answer shape.** Insurance
  certificate answers who it is made out to and each part's end date by the
  kind's parts, General liability, Auto, Umbrella and Workers' comp; Medical
  card answers the driver's name and its end date; Licence copy answers the
  driver's name, its end date, number, state, CDL class and endorsements.
  Any other kind is not read, and its form has no Read.
- **The profile's dates follow the paper, as they do today.** Saving a
  medical card or licence copy already sets `med_card_expiry` and
  `license_exp` through `company_documents_driver_dates`, so a read end date
  reaches the profile with no new code.
- **A licence also fills the profile's licence facts.** Its number, state,
  class and endorsements show in the form under the driver, marked to check,
  and saving the paper writes them to the driver too. One the office clears
  is left as the profile has it.
- **A name that is not the driver's is said, never fixed.** Where the name
  on a medical card or licence is not the driver it is filed under, or a
  certificate's holder is not the one typed, a note above the form says both,
  and the office decides.
- **Several files dropped at once are each read,** and each fills its own
  row as it comes back.
- **Nothing saves by itself.** Reading fills the form; Save writes it, as
  today.

## Questions

None open.

## Tasks

### The function

- [ ] Add `read-paper` to `trip-file-reader`: the picked PDF and its kind
      in, the kind's answer shape out, with the same errors as `read` and
      the same key order, the caller's own and then the company's.
- [ ] Add the three shapes and their cases to
      `scheduler/tools/check-trip-file-reader.mjs`, with invented papers.
- [ ] Deploy it on rux's yes.

### The forms

- [ ] Read a picked certificate, medical card or licence copy in the
      Documents page's upload form, for someone with a key, filling the end
      dates and holder marked to check, and say why in a toast when a
      reading fails.
- [ ] Show a licence's number, state, class and endorsements in its form,
      marked to check, and write them to the driver with the paper's Save.
- [ ] Put the name note above the form.

### Docs and check

- [ ] Write `read-paper` into §13 of `scheduler/docs/database-inventory.md`,
      and the reading into the Documents and Drivers rows of
      `scheduler/docs/screen-inventory.md`.
- [ ] Check in Chrome on :8641 on three real certificates, medical cards
      and licence copies already on file: read each, compare it with the
      paper, and close the form, saving nothing.
