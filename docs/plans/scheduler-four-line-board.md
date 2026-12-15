---
type: plan
---

# Plan: A four-line board, with a wide bus tile

## Goal

The Mac's board gets shorter rows and says more in words. Each trip bar is
four lines instead of six, on a day 240px wide, so about a third more buses
fit on a screen and a trip's name and times read whole. The bus column
becomes a wide tile that says what a bus is doing in words, on the same
four lines as the bars beside it. A bus parked at the yard stays its number
alone.

## Decisions

- **Only the Mac's full board changes.** The compact board and the phone's
  board keep their own layouts.
- **A day is 240px,** in place of 200px. With the wide bus column, seven
  days show on the screen the scheduler is used on, in place of eight. `--scheduler-strip-day` and
  `--scheduler-week-min` change with it.
- **A trip bar is four lines:**
  1. The destination, and at the line's end the times, out and back, such
     as "5:56a – 7:19a".
  2. The customer and the booking contact, "McAllen High School · Deborah
     Arney", the contact left out where it repeats the customer.
  3. The newest update.
  4. The drivers, and at the line's end the bar's marks, the alert last at
     the right edge.
- **The track between the times goes.** The times say when the trip leaves
  and gets back; how far along a trip is shows on its bus tile.
- **A live trip's times stay on line 1** in the same look: the return in
  amber when the bus is late back, or No signal and how long.
- **The marks that ended lines 1, 2 and 6 end line 4:** which bus of the
  leg it is, the leg's kind, the money tags and the alert.
- **A problem stays an icon,** at line 4's end, as the alert rule's short
  form, since the bar has no free line for words. Its words stay in the
  Alerts tip.
- **The spacing is one grid:** the destination on Carbon's 18px line, every
  other line 12px type on Carbon's 16px line, 8px inside the bar on every
  side. The bar is 82px and the row 90px, in place of 128px and 136px.
- **The row switches in the view menu become two:** the customer line and
  the update line. A saved switch for the contact or the times is dropped,
  as neither has a line of its own.
- **The bus card is 216px wide in a 232px column,** in place of 72px in
  88px.
- **The tile's lines are the bar's lines,** 8px in from the top and 16px in
  from each side, so the bus number stands level with the destinations
  beside it:
  1. The number, and at the line's end a Carbon tag: the speed in green
     while the bus moves, and its state in grey, such as "Off 6h", while it
     is out on a trip or its engine runs. Idling too long is the tag in
     amber.
  2. The town, after its 16px icon, while the bus is out on a trip.
  3. The drivers, after their 16px icon, while it is out.
  4. The bus's alert in the rule's full form, the icon then a few words,
     such as "Engine lamp".
- **A parked bus at the yard is its number alone,** with its alert under it
  when it has one, since the town and the yard say nothing new.
- **Low or critical fuel is an alert** with its percent, such as
  "Fuel 25%", in place of the gauge; low DEF already is one. The readings
  in full stay in the number's toggletip.
- **The alert rule in `scheduler/docs/board-layout.md` changes with it:**
  the bus tile moves to the full form, the trip bar keeps the short form at
  line 4's end.

## Questions

- Do the money tags, Paid and the PO number, stay on the bar at line 4's
  end, or move to the trip's card alone? They stay by default.
- Is a parked bus's number at the top of its card, level with the
  destinations, or centred in it? Level with the destinations by default,
  as the tile's lines are the bar's.

## Tasks

- [ ] Change the day to 240px and the bar to four lines on the full board
  in `scheduler/app.css` and `scheduler/bar.js`: the times at line 1's
  end, the customer and contact on line 2, the marks at line 4's end, and
  the 16px line grid. Check that the week still scrolls, snaps and turns
  compact at the new widths.
- [ ] Move a live trip's times row to line 1's end in
  `scheduler/road-bar.js`, keeping late and No signal.
- [ ] Reduce the view menu's row switches to the customer and update lines
  in `scheduler/view.js`, dropping the old saved keys for the contact and
  the times.
- [ ] Widen the bus column on the full board in `scheduler/app.css`, with
  `--scheduler-tile-head` and the card's `::before`.
- [ ] Draw the wide tile in `scheduler/bus-head.js`: the number and its
  tag, the town and drivers while out, the alert in full, on the bar's
  lines. The narrow column keeps its present drawing.
- [ ] Read the drivers on a bus's current trip into the head, from the
  trip its bar is drawn from, so the tile and the bar name the same people.
- [ ] Turn low and critical fuel into a bus alert with its percent, and
  take the gauge off the wide tile.
- [ ] Give the loading skeletons the new bar and tile lines in
  `scheduler/index.html`.
- [ ] Update `scheduler/tools/check-bar.mjs` for the bar's four lines and
  the tile's lines.
- [ ] Update the alert rule, the bar's lines, the bus tile's measures and
  the day's width in `scheduler/docs/board-layout.md`, and
  `scheduler/docs/screen-inventory.md` and `scheduler/docs/feature-map.md`.
- [ ] Check it on :8641 in Chrome in a dark and a light theme, on a
  narrow window, and with each row switch off.
