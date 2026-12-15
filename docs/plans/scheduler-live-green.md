---
type: plan
---

# Plan: Green means on the job

## Goal

One colour on the board says "this is happening now": a bright green with
dark words on every driver tile, bus tile and trip bar while its trip is
under way, so the office sees at a glance who and what is out.

## Decisions

- **A driver tile is green for the whole of any trip they are on,** sleeper
  and off duty included, because the driver is on the job and paid. This is
  how `scheduler/driver-head.js` already decides it; only the colour changes.
- **A bus tile is green from leaving the yard to coming back,** moving,
  idling or off, as `data.js` already decides it; only the colour changes.
- **A trip bar's colour follows its life:** red not confirmed, blue
  confirmed, green under way, gray finished. Under way is the same span as
  the bus tile's, so the bus and its bar turn together.
- **Green under way beats every colour,** a hand-picked teal, purple or
  Placeholder amber and an unconfirmed red alike; the trip goes back to
  its colour rules only to turn gray.
- **The bright green is the live band's green today,** `--scheduler-band`
  and its dark words, in every theme, so the band and the tiles already agree.
- **Green leaves the trip colour menu,** `TRIP_COLORS` in
  `scheduler/week.js`, so a green bar never means a hand-picked colour. The
  four trips saved green, one not cancelled, are cleared to standard by one
  `update` shown to rux first.
- **The View menu's Confirmed trips in gray goes,** with `grayConfirmed` in
  `scheduler/data.js` and its menu item in `scheduler/index.html`, because
  gray now means finished.

## Questions

- **Bright or dark green bar?** A trip over several days becomes a large
  bright block. A comparison page with a busy week in both settles it.
- **What does the live band become on a green bar?** Its green fill would
  vanish there: a darker strip, or the progress line and times alone. Late
  keeps its amber.
- **An unconfirmed trip that goes out shows no warning today.** The red
  colour is the only sign, so once the bar turns green nothing says it is
  unconfirmed. Should an unconfirmed trip carry a warning mark, on the road
  or always?
- **When does a bar turn gray:** when the bus is back in the yard, or at
  the trip's last scheduled time? A partner's trip has no bus of ours, so
  it needs the scheduled times either way.

## Tasks

- [ ] Build the comparison page, screenshot it, and rux picks.
- [ ] Turn the driver and bus tiles to the bright green in every theme.
- [ ] Add the under way and finished states to the trip bar's colour rule
      in `scheduler/week.js`, with the live band's new look.
- [ ] Remove green from the trip colours and clear the saved green trips.
- [ ] Remove Confirmed trips in gray.
- [ ] Update `scheduler/docs/feature-map.md` and check every theme in
      Chrome on :8641.
