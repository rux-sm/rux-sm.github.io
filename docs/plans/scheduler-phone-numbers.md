---
type: plan
---

# Plan: One way to write a phone number in the Scheduler

## Goal

Every phone number is saved in the one form the app shows, however it
was typed. That includes the trip editor, the record pages, the website's
quote form, the driver forms and the connector. A copy, an export or a text
reads the same as the page. A phone field takes only a phone number, so a
new one is never saved in a form nobody can call.

Today `scheduler/phone.js` tidies only what is shown, and saves a number
as typed. Of 1,572 saved numbers:

- 1,544 are ten US digits, written many ways: `956-994-1169`,
  `(956)994-1169`, `956-994-1169 ext 1234`;
- 5 are Mexican, written `+52 1 899 123 4567`;
- 23 are not a number anyone can call: 7 are words such as
  `DO NOT BOOK`, 6 have only seven digits, 6 have eleven digits, 2 have
  six, and 2 are an email address.

## Decisions

- **A US number is saved as `(956) 994-1169`,** the form the app already
  shows and the letterhead uses. A leading 1 or +1 is dropped.
- **An extension is kept, as `(956) 994-1169 ext. 1234`,** whether it was
  typed as `x1234`, `ext 1234` or `ext. 1234`.
- **A number that starts with + and a country code is saved as typed,**
  which covers the Mexican numbers.
- **A phone field refuses anything else.** On a page in the app, a field
  that is not ten digits, or + and a country code, shows Carbon's invalid
  state, "Enter a 10-digit number, or + and the country code", and the
  page does not save until it is fixed or emptied. The website's quote
  form does the same.
- **The connector and the Edge Functions never refuse a number,** because
  nobody is there to fix it: what they cannot read is saved as typed and
  shows in the Contacts filter.
- **One function decides the form, in `scheduler/phone.js`,** used by
  every page, and the same rule runs in the quote request, driver form and
  connector Edge Functions, each with a test.
- **Matching still compares digits alone,** so nothing that finds a person
  by phone changes.
- **The saved rows are rewritten once,** by a named migration shown to rux
  and applied on his yes. A row it cannot read is left alone.
- **Contacts has a filter, "Phone to fix",** listing every saved number
  the rule cannot read, wherever it is saved, so the office fixes each by
  hand. A word such as `DO NOT BOOK` moves to the record's notes.

## Questions

None.

## Tasks

- [ ] Add the saved form and the check to `scheduler/phone.js`, with
  extensions, and a node test of every shape the database holds today.
- [ ] Tidy each phone field as it is left, and refuse a bad one on Save: in
  the trip editor's contacts, and on the Contacts, Customers, Drivers and
  Partners pages, including a partner's drivers and a driver's emergency
  contact.
- [ ] Refuse a bad number on the website's quote form, in the
  `escamillatourbuses` repository.
- [ ] Use the same rule in the quote request, driver form and connector
  Edge Functions, each with its test, and deploy them.
- [ ] Write the migration that rewrites every phone column it can read, run
  it first as a count of what would change, and apply it on rux's yes.
- [ ] Add the "Phone to fix" filter to Contacts.
- [ ] Rewrite the header of `scheduler/phone.js`, and the phone lines in
  `scheduler/docs/database-inventory.md`, to say numbers are saved
  tidied.
