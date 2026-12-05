---
type: plan
---

# Plan: One way to write a phone number in the Scheduler

## Goal

Every phone number is saved in the one form the app shows, however it
was typed. That includes the trip editor, the record pages, the website's
quote form, the driver forms and the connector. A copy, an export or a text
reads the same as the page. A number the app cannot read for certain is
never changed, and the office can find those numbers and fix them by hand.

Today `scheduler/phone.js` tidies only what is shown, and saves a number
as typed. Of about 1,550 saved numbers:

- about 1,300 are `956-994-1169`;
- about 170 are `(956) 994-1169`;
- about 10 are ten bare digits;
- about 45 the app cannot read: an extension, seven digits, a Mexican
  number, a word, or an email in the phone field.

## Decisions

- **A US number is saved as `(956) 994-1169`,** the form the app already
  shows and the letterhead uses. A leading 1 or +1 is dropped.
- **An extension is kept, as `(956) 994-1169 ext. 1234`,** whether it was
  typed as `x1234`, `ext 1234` or `ext. 1234`.
- **A number it cannot read is saved as typed.** That means another
  country's number, seven digits, words, or anything that is not a number.
  A number is never saved wrong to look tidy.
- **One function decides the form, in `scheduler/phone.js`.**
  - The browser runs it as a field is left and again on Save.
  - The Edge Functions that save a number run the same rule, each with a
    test: the quote request, the driver form and the connector's trip draft.
- **Matching still compares digits alone,** so nothing that finds a person
  by phone changes.
- **The saved rows are rewritten once,** by a named migration shown to rux
  and applied on his yes. A row it cannot read is left alone.
- **The numbers it cannot read are listed for the office,** so each one
  can be fixed by hand.

## Questions

1. **Which US form?** `(956) 994-1169`, as the app shows today, or
   `956-994-1169`, as most numbers were typed?
2. **Mexican numbers:** keep them as typed, or write them one way too, such
   as `+52 899 123 4567`?
3. **Where should the list of unreadable numbers live?** As a filter on
   Contacts, or a one-time list handed to rux?

## Tasks

- [ ] Add the saved form to `scheduler/phone.js`, with extensions, and a
  node test of every shape the database holds today.
- [ ] Tidy each phone field as it is left and on Save: in the trip editor's
  contacts, and on the Contacts, Customers, Drivers and Partners pages,
  including a partner's drivers and a driver's emergency contact.
- [ ] Use the same rule in the quote request, driver form and connector
  Edge Functions, each with its test, and deploy them.
- [ ] Write the migration that rewrites every phone column it can read, run
  it first as a count of what would change, and apply it on rux's yes.
- [ ] List the numbers left unreadable, in the place question 3 picks.
- [ ] Rewrite the header of `scheduler/phone.js`, and the phone lines in
  `scheduler/docs/database-inventory.md`, to say numbers are saved
  tidied.
