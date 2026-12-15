---
type: plan
---

# Plan: A wide bus tile, and a trip's worst problem in words

## Goal

The bus column on the Mac's board becomes a wide tile that says what a bus
is doing in words: its number and its speed or state on the first line,
where it is on the second and who is driving it on the third, as the
office's sketch and mock B have it. A bus parked at the yard stays its
number alone. A trip bar that cannot go spells out why on the bar, so
nobody has to open it to find out.

## Decisions

- **Only the Mac's full board gets the wide tile.** The compact board and
  the phone's board keep the narrow bus column they have.
- **The card is 216px wide in a 232px column,** in place of 72px in 88px,
  which takes about one day's width off the week. `--scheduler-week-min`
  grows with it, so a narrow window turns compact sooner.
- **Its parts are centred in the card,** 16px in from each side as a Carbon
  tile is, 4px between lines, 8px between an icon and its words.
- **Line 1 is the number, and at its end a Carbon tag:** the speed in a
  green tag while the bus moves, and its state, such as "Idle 12m" or
  "Off 5h", in a grey tag while it is out on a trip or its engine runs.
  A parked bus has no tag.
- **Line 2 is the town, line 3 the drivers,** each after its 16px icon,
  only while the bus is out on a trip. Parked at the yard they say nothing
  new, so they are left out.
- **The bus tile spells out its alert,** since the wide card has a line for
  it: the alert rule's full form, the icon then a few words, on the line
  after the others. The number's line no longer carries the icon.
- **Low or critical fuel is an alert** with its percent, such as
  "Fuel 25%", in place of the gauge; low DEF already is one. The readings
  in full stay in the number's toggletip.
- **A shorter board drops lines from the bottom:** the drivers first, then
  the town. With room for only the number's line, the alert goes back to
  the icon alone at that line's end.
- **A trip bar that cannot go spells out its worst problem on line 5,** in
  place of the newest update: the red icon, then a few words, such as
  "No driver" or "Clashes with Dallas". Line 1's icon goes, as the rule
  keeps one per thing. The update stays in the Updates tip. A board with
  line 5 switched off keeps the icon on line 1.
- **No coloured outline round the bar,** since a red outline on a red trip
  would not show.
- **Each problem gets short words that fit a one-day bar,** as each driver
  alert got its short words; the full words stay in the Alerts tip.

## Questions

- Does a warning, amber, also take line 5, or only a problem that stops a
  trip going? Only red is the default, so line 5 keeps its update on most
  trips.
- Does a bus out on a trip keep its fuel gauge, or show fuel only when it
  is low? The gauge goes in the decisions above, to keep the tile quiet.
- Should a driver's short rest between two trips, under `REST_HOURS` in
  `scheduler/clashes.js`, become an amber alert on the later trip, as
  MotorCoachX's "Tight turnaround" is? The board shows the rest's hours now
  but raises no alert.

## Tasks

- [ ] Widen the bus column on the full board in `scheduler/app.css`, with
  `--scheduler-tile-head` and the card's `::before`, and check that the week
  still scrolls, snaps and turns compact at the new width.
- [ ] Draw the wide tile in `scheduler/bus-head.js`: the number and its
  tag, the town and the drivers while out, the alert in full, centred, and
  the lines that drop as the board's rows shrink. The narrow column keeps
  its present drawing.
- [ ] Read the drivers on a bus's current trip into the head, from the
  trip the bar for that bus is drawn from, so the tile and the bar name
  the same people.
- [ ] Turn low and critical fuel into a bus alert with its percent, and
  take the gauge off the wide tile.
- [ ] Give the loading skeleton the wide tile's lines in
  `scheduler/index.html`.
- [ ] Give every red alert in `alertsOf` in `scheduler/bar.js` short words,
  and draw the worst on line 5 in the alert rule's full form, with line
  1's icon gone.
- [ ] Update `scheduler/tools/check-bar.mjs` for the tile's lines and the
  bar's line 5.
- [ ] Update the alert rule, the bar's lines and the bus tile's measures in
  `scheduler/docs/board-layout.md`, and `scheduler/docs/screen-inventory.md`
  and `scheduler/docs/feature-map.md`.
- [ ] Check it on :8641 in Chrome at each row count, in a dark and a light
  theme, and on a narrow window.
