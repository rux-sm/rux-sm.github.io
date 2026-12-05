---
type: plan
---

# Plan: One way to write a phone number in the Scheduler

## Goal

Every phone number is saved in the one form the app shows, however it
was typed. That includes the trip editor, the record pages, the website's
quote form and the connector. A copy, an export or a text
reads the same as the page. A phone field takes only a phone number, so a
new one is never saved in a form nobody can call.

Of the 1,572 numbers saved before the rule:

- 1,544 are ten US digits, written many ways: `956-994-1169`,
  `(956)994-1169`, `956-994-1169 ext 1234`;
- 5 are Mexican, written `+52 1 899 123 4567`;
- 23 are not a number anyone can call: 7 are words such as
  `DO NOT BOOK`, 6 have only seven digits, 6 have eleven digits, 2 have
  six, and 2 are an email address.

## Decisions

- **A US number is saved as `(956) 994-1169`,** with an extension as
  `(956) 994-1169 ext. 1234`; a number that starts with + and a country
  code, as the Mexican ones do, is saved as typed. `scheduler/phone.js` is
  the rule, and its header says the rest.
- **A page saves no number the rule cannot read,** and the website's quote
  form keeps its own check, ten to fifteen digits, with the request saved
  tidied by the same rule.
- **The connector never refuses a number,** because nobody is there to fix
  it: one it cannot read is saved as given.
- **The saved rows are rewritten once,** by a named migration shown to rux
  and applied on his yes, with the triggers paused so no trip, contact or
  driver is stamped changed. A row it cannot read is left alone, for the
  Contacts page's Phone to fix.

## Questions

None.

## Tasks

- [ ] Rewrite the saved numbers on rux's yes: about 1,380 of them, in
  `contacts`, `drivers`, `trip_contacts`, `trips` and `waiting_requests`.
