---
type: plan
---

# Plan: a new trip from a pasted quote request

## Goal

Someone at the office pastes a customer's email or text asking for a quote,
or drops in a screenshot or PDF of one, and a new trip opens in the editor
filled in to check: the customer, the booking contact, the days, the pickup,
the places the bus goes, the times and the headcount. It uses the Claude key
linked in Settings, as reading a trip's files does, so anyone at the office
can do it without a Claude account. Someone with no key sees no change.

What reading a trip's files does is in §13 of
`scheduler/docs/database-inventory.md`.

## Decisions

- **It starts from the new trip panel.** For someone with a key, an empty
  new trip has From a request at its top, which opens a dialog with a box to
  paste into and a place to drop a file. New trip stays one press, and the
  dialog is where the request goes in.
- **The same function reads it.** `trip-file-reader` takes a new action,
  `read-request`, with the pasted words, the file, or both, so the keys and
  the staff check stay in one place.
- **It answers a draft's fields.** The answer is the same fields a website
  request's Start trip makes in `scheduler/to-do-list.js`: customer, trip
  type, days, pickup, destination or drop-off, stops, leaving and return
  times, headcount, the booking contact's name, phone and email, and a
  wheelchair lift. The editor lays them in with `applyDraft`, marked to
  check, as it lays a website request, so nothing new is laid by hand.
- **A customer is matched as a draft's is.** The editor already finds a
  saved customer by name or offers a new one, and says which.
- **The notice says what to ask the customer.** What the request leaves
  open, such as no return time or no headcount, is said above the form, so
  the office knows what to ask before quoting.
- **It never sets a price.** The office quotes; the request's own budget or
  price, if it gives one, goes in the notice.
- **Nothing is stored to read it,** and nothing saves by itself. The words
  and file go to the function and back, and Save makes the trip, as today.

## Questions

None open.

## Tasks

### The function

- [ ] Add `read-request` to `trip-file-reader`: words up to 20,000
      characters, a PDF or photo as `read-paper` takes, or both, answered
      as draft fields, each kept to what `scheduler/draft-fields.js` allows,
      with notes.
- [ ] Add its cases to `scheduler/tools/check-trip-file-reader.mjs`, with
      invented requests.
- [ ] Deploy it on rux's yes.

### The editor

- [ ] Add From a request to an empty new trip for someone with a key, its
      dialog taking pasted words and a dropped file, and lay the answer with
      `applyDraft` and `draftNotice`, saying why in a toast when a reading
      fails.

### Docs and check

- [ ] Write `read-request` into §13 of
      `scheduler/docs/database-inventory.md`, and From a request into the
      trip editor's row of `scheduler/docs/screen-inventory.md`.
- [ ] Check in Chrome on :8641 with three real requests from the team
      inbox, an email, a text and a website-style form: read each into a
      new trip, compare it with the request, and close it, saving nothing.
