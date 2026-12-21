---
type: plan
---

# Plan: A four-line board, with a wide bus tile

## Goal

The Mac's board says more in words on the bus column. The trip bar is
already four lines on a 240px day, as `scheduler/docs/board-layout.md`
says; the bus column becomes a wide tile that says what a bus is doing in
words, on the same four lines as the bars beside it. A bus parked at the
yard is its number and `Yard`.

## Decisions

- **Only the Mac's full board changes.** The compact board and the phone's
  board keep their own layouts.
- **The bus card is 216px wide in a 232px column,** in place of the
  128px card in 144px that `scheduler-live-or-planned.md` gives it.
- **The tile's lines are the bar's lines,** 8px in from the top and 16px in
  from each side, so the bus number stands level with the destinations
  beside it:
  1. The number, and at the line's end a Carbon tag: the speed in green
     while the bus moves, and its state in grey, such as "Off 6h", while it
     is out on a trip or its engine runs. Idling too long is the tag in
     amber.
  2. Where the bus is, after its 16px location pin: `Yard` or the town,
     its state only outside Texas, for every bus Samsara reports, as
     `scheduler-live-or-planned.md` decides it.
  3. The drivers, after their 16px icon, while it is out.
  4. The bus's alert in the rule's full form, the icon then a few words,
     such as "Engine lamp".
- **A parked bus at the yard is its number and `Yard`,** with its alert
  under it when it has one.
- **Low or critical fuel is an alert** with its percent, such as
  "Fuel 25%", in place of the gauge; low DEF already is one. The readings
  in full stay in the number's toggletip.
- **The alert rule in `scheduler/docs/board-layout.md` changes with it:**
  the bus tile moves to the full form, the trip bar keeps the short form at
  line 1's end.

## Questions

- Is a parked bus's number at the top of its card, level with the
  destinations, or centred in it? Level with the destinations by default,
  as the tile's lines are the bar's.

## Tasks

- [ ] Widen the bus column on the full board in `scheduler/app.css`, with
  `--scheduler-tile-head` and the card's `::before`, and drop the head's
  rules for one, five and six lines, which no view draws now.
- [ ] Draw the wide tile in `scheduler/bus-head.js`: the number and its
  tag, the place, the drivers while out, the alert in full, on the bar's
  lines. The narrow column keeps the four lines `scheduler-live-or-planned.md`
  gives it.
- [ ] Read the drivers on a bus's current trip into the head, from the
  trip its bar is drawn from, so the tile and the bar name the same people.
- [ ] Turn low and critical fuel into a bus alert with its percent, and
  take the gauge off the wide tile.
- [ ] Give the loading skeleton the wide tile's lines in
  `scheduler/index.html`.
- [ ] Update `scheduler/tools/check-bar.mjs` for the tile's lines.
- [ ] Update the bus tile's measures in `scheduler/docs/board-layout.md`
  and `scheduler/docs/screen-inventory.md`.
- [ ] Check it on :8641 in Chrome in a dark and a light theme, on a
  narrow window, and with each row switch off.
