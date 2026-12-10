---
type: plan
---

# Plan: A simpler trip editor, tab by tab

## Goal

Every tab of the trip editor shows only what the office needs, with each
action in plain sight and one obvious next move. The tabs are taken one at a
time, Details first, each looked at in Chrome on :8641 and changed only after
rux picks from a picture.

## Decisions

- **One tab at a time, in the editor's order:** Details, Route, Billing,
  Buses, Files. Each tab's changes ship before the next tab is looked at.
- **An add button is a row under its list,** as Add line, Add vehicle and
  Add file already are, never an item in a ⋮ menu. A list's ⋮ menu keeps only
  what is seldom done.
- **A form field is never Carbon's content switcher.** It is a view toggle
  drawn in inverse colours, so a choice in a form stays a dropdown or radio.
- **A section's fields run in the order they are filled,** so Customer stays
  under the booking contact, which fills it in.
- **No change here touches what `scheduler-editor-traps.md` and
  `scheduler-trip-shapes.md` already plan,** such as Add leg and Remove leg.

## Questions

- None yet for Route.

## Tasks

- [ ] Route: walk the tab in Chrome, list what is on it, and add its
  proposals here with a picture.
- [ ] Billing: walk the tab and add its proposals here with a picture.
- [ ] Buses: walk the tab and add its proposals here with a picture.
- [ ] Files: walk the tab and add its proposals here with a picture.
