---
type: plan
---

# Plan: Now on the board

## Goal

The board says what is happening now without a new colour: one line at
now, each live trip's own track lit up to it, and a lighter card for every
driver and bus on the job, so the office sees at a glance who and what is
out while the board stays calm.

## Decisions

- **A trip's colour says what it is and never changes while it is out:**
  red not confirmed, blue confirmed, gray finished. Now is said by light
  and position, so no colour means two things.
- **The live band goes.** A live bar keeps a planned bar's layout, its
  times in their own row; the track between them is filled in the bar's
  ink as far as the trip has gone, with the bus standing where the fill
  ends, and the rest of the track in its usual ink.
- **A late trip's fill, bus and back time are amber,** as the band is
  today, so lateness keeps its colour.
- **Now is one 1px line down the week** in the primary text at half
  strength, behind the bars' words, with its time in a tag of the primary
  text on the day band, drawn only in a week that holds now.
- **Today's day name loses its fill:** it is in the primary text and the
  other days in a quieter one, because the now line already marks today.
- **Every driver and bus keeps its card,** so each bus row has its anchor.
  On the job, the card is a lighter gray with its words in full white,
  `#525252` on the dark board, from each theme's own layer steps; on a light
  theme the step goes darker with its words in the primary text.
- **On the job spans what it does today:** a driver for the whole of any
  trip they are on, as `scheduler/driver-head.js` decides it, and a bus
  from leaving the yard to coming back, as `scheduler/data.js` does.
- **The View menu's Confirmed trips in gray goes,** with `grayConfirmed`
  in `scheduler/data.js` and its menu item in `scheduler/index.html`,
  because gray means finished.

## Questions

- **Does the bus stand on the now line, or at its share of the trip?**
  The track runs from out to back while the board runs in days, so the
  two places differ; the stops' ticks stand at their share today.
- **How does a live trip show No signal** once the band's darker step is
  gone: a dashed fill past the last place seen, or the bus dimmed?
- **What do the phone and compact boards show?** Their times stand in
  today's column, a day wide, and the phone board has no room for the
  now line's tag.

## Tasks

- [ ] Remove the band: keep a live bar's times in their row, fill the
      track to now with the bus on it, amber when late, in
      `scheduler/road-bar.js`, `scheduler/app.css` and the band tokens in
      `scheduler/theme.css`.
- [ ] Give the driver and bus tiles on the job the lighter card in every
      theme, in place of their green.
- [ ] Draw the now line and its time on the day band, and take the fill
      off today's day name, the rux-dark and rux-100 rules included.
- [ ] Remove Confirmed trips in gray.
- [ ] Update `scheduler/docs/board-layout.md` and
      `scheduler/docs/feature-map.md`, and check every theme in Chrome on
      :8641.
