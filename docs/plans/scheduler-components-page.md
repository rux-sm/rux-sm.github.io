---
type: plan
---

# Plan: The scheduler's components page

## Goal

`scheduler/components.html` is one short page rux reads top to bottom to
see every mark and state of the board's parts, drawn by the board's own
code from invented trips, so it cannot drift from the board. It stays the
page `tools/check-drawn.mjs` reads and `components-data.js` stays the
samples `tools/check-bar.mjs` checks.

## Decisions

- **Every mark at once leads the page and is its index.** Icons and pills
  goes: all but one of its samples are copies of samples further down.
- **A sample is a row, not a board of its own:** its name and one line of
  note beside one bar, drawn at the board's own day width, so a bar is cut
  only where the board would cut it. A sample of a vehicle and a partner
  keeps its rows, each headed as the board heads it, wide enough for a
  partner's name.
- **A note is one sentence and a section's intro is one sentence.** The
  rule behind a state is in the scheduler's docs, not on this page.
- **A state that changes nothing drawn on the bar is not a sample:** one
  that differs from another only in a tooltip goes, and the update editor's
  adding, changing and deleting are one tip.
- **The sections, in order:** Every mark at once, The trip bar, The crew,
  Alerts, Selected and moved, Out on the road, The trip's tips, The vehicle
  tile, Vehicle drawings.
- **The checks follow the page in the same change:** `check-bar.mjs` finds
  samples by section and name, and `check-drawn.mjs` waits for the page to
  say it is drawn rather than for a count of bars.

## Questions

1. The page draws every state the checks test, so `check-drawn.mjs` can read
   its contrast and spacing. Keep every state on the page in the shorter
   form, or show only the states rux looks at and let the checks draw the
   rest without the page?
2. This plan used to add more of the board's parts to the page: the to do
   list's rows, Trip prep, the yard card, a bus's row head and tip, and the
   editor's route stops, quote lines and billing tiles. Add them after the
   page is short, or drop them?

## Tasks

- [ ] Take Icons and pills off the page; Every mark at once leads it.
- [ ] Draw each sample as a row: its name and note beside its bar at the
      board's day width, and partner rows headed in full.
- [ ] Cut every note and section intro to one sentence.
- [ ] Drop the samples that differ only in a tooltip, and fold the update
      editor's three tips into one.
- [ ] Change `check-bar.mjs`'s sample names and `check-drawn.mjs`'s wait in
      the same change, and the page's row in `scheduler/README.md` and
      `scheduler/docs/screen-inventory.md`.
