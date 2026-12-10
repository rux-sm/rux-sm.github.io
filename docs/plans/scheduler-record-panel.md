---
type: plan
---

# The record panel

## Goal

Every record list, Customers, Contacts, Drivers, Partners, Locations and
Fleet, works as the board does: the list fills the page under the header and
scrolls inside its own box, and a record opens in a panel on the right, the
trip editor's panel, while the list stays beside it. One record is looked at
or changed without leaving the list, and the six pages cannot drift apart
because `pair.js` builds the layout for all of them.

## Decisions

- **One layout, in `pair.js` and the shared rules.** The six pages keep
  their own fields and tabs; the frame around them, the list's box, the
  panel, opening, closing and switching, is written once, as the page pair is
  today.
- **The panel is the trip editor's panel.** A `rux--side-panel--md`,
  `--scheduler-editor-w` wide, 22rem for every record, with the title in its
  head, the tabs and fields scrolling in its body and Cancel and Save in its
  actions. It stands as a column by the rule that already makes every side
  panel static from md up, and comes in by Carbon's own side-panel entrance;
  its fields' rows are one column, as on a phone.
- **The list fills the width and scrolls in its own box.** The toolbar and
  the column heads stay in view as the rows scroll, as the board's do. The
  centred 12 columns give way on these six pages, because the list shares
  the width with the panel; the lists of work, History, Documents,
  QuickBooks and Trips, keep the frame's width.
- **The panel narrows the list rather than covering it,** and closing it
  gives the width back. From md down the panel takes the whole screen, as
  the trip editor does on a phone.
- **The open record's row is marked** as selected, so the list says which
  record the panel holds.
- **The address says what is open.** Opening a record writes `?id=` and New
  writes `?new` with `history.pushState`, so a link from a trip, a contact or
  the chat opens the list with that record's panel, and Back closes it.
- **Unsaved changes ask first,** before the panel closes or switches to
  another record, with the page pair's own question.
- **A save redraws its row in place,** and a new record's row appears in the
  list, without the list being read again.
- **Motion is the trip panel's,** Carbon's curves and durations, and none
  under reduced motion.

## Questions


## Tasks

- [ ] Contacts, Partners and Locations: the record's markup moved into the
      panel, `pair.records` in place of `pair.guard`.
- [ ] Drivers, with its one-form view and its send list, the same.
- [ ] Fleet, with its dialogs' button sets, the same.
- [ ] `pair.guard`'s `editing` only where a page has no panel, Documents,
      once the five are moved.
- [ ] `scheduler/docs/screen-inventory.md`, `scheduler/README.md` and each
      page's header, as each moves.
