---
type: plan
---

# Plan: which numbers take a text

## Goal

Every saved phone number says whether it is a mobile, a landline or an
internet line, so the Scheduler offers Text only where a text can arrive.
The office sees the kind under each phone field and on each contact, and
can correct it. Today a contact's Text opens a message to any number, and
a landline is found out only when nothing comes back.

## Decisions

- **A carrier lookup fills the kind in,** because the carrier's records stay
  right when a number moves to another company, and the office would leave
  most numbers unmarked by hand.
- **The office can set it by hand, and a hand setting wins,** because the
  office often knows ("the school's front desk") and a lookup cannot see
  behind a switchboard.
- **Four kinds: mobile, landline, internet and unknown.** An internet line,
  such as Google Voice or an office phone system, sometimes takes a text and
  sometimes does not, so it is shown and Text stays offered.
- **The kind belongs to the number, in one table, `phone_lines`,** keyed by
  the number's digits as `phone.js` matches them, so a contact, a trip copy
  and a driver with one number share one answer and one lookup.
- **The lookup runs in an Edge Function, `phone-line`,** because the
  provider's key cannot sit in a public page. A page asks it after a save
  that brings a number the table does not hold.
- **Text is hidden only for a landline.** Mobile, internet and unknown keep
  it, so a failed lookup never takes a way to reach someone away.
- **The field shows the kind under it as a Carbon tag,** beside the existing
  helper and error line, and the contact list shows it beside the number.
- **The saved numbers are looked up once,** in a batch the function runs on
  the owner's word, about 600 numbers.

## Questions

- Which provider: Twilio Lookup (line type, under a cent a number), or
  another rux prefers? The account is rux's to open; the session sets up
  the key as a function secret.
- Should a driver's or partner's number be looked up too, or only customers'
  people? Drivers are texted through Google Messages already.
- Is a landline's Text hidden, or shown greyed with "Landline" as its reason?

## Tasks

- [ ] Migration `phone_lines`: `digits` primary key, `kind`, `set_by`
      (lookup or office), `checked_at`; `staff_all`.
- [ ] Edge Function `phone-line`: look up digits the table lacks, write the
      kind, answer the kinds asked for; staff only.
- [ ] `phone.js`: the kind tag under a phone field, read from `phone_lines`,
      with a menu to set it by hand.
- [ ] Contacts list and the trip editor's contacts: the kind beside the number.
- [ ] Text offered by the kind in the leg's people panel and the driver
      details letter.
- [ ] The one-time lookup of every saved number.
- [ ] `scheduler/docs/database-inventory.md` and `scheduler/README.md`.
