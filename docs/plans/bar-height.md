---
type: plan
---

# Plan: One home for the top bar's height, and Gray 110's 64px bar

## Goal

Gray 110's top bar is 64px with its contents centred, so on the page's
black its buttons stand 16px from the window's top and 16px from the panes
below, as the bar at the foot holds its game 16px from the panes and 16px
from the window's foot. Every app reads the bar's height and the space
under it from Design, so a theme changes them once and nothing under the
bar is placed by a copy.

## Decisions

- **Design owns the bar's height as `--frame-header`,** declared by the
  theme that changes it: Carbon's 3rem where none does, Geist dark's
  `calc(4rem + 1px)`, Gray 110's 4rem. Design's rules that place things
  under the bar, the content, the side nav and its overlay, the header's
  panels and a side panel, read it, in place of Geist's four copies.
- **Design owns the space between the bar and a pane under it as
  `--frame-header-gap`:** 16px in every theme, 0 in Gray 110, whose bar
  holds that 16px inside it.
- **Apps read the two and keep no copy:** `--games-header` and
  `--scheduler-header-height` go, and every Scheduler, Games and Pixels rule
  that writes 3rem for the bar's height or 16px for the space under it reads
  the token instead.
- **Only Gray 110 moves.** Every other theme lays out to the pixel as now,
  proven by snapshots of every app's boxes in all 13 themes before and after.

## Questions

- In Gray 110's 64px bar, do the buttons stay Carbon's 48px squares, their
  hover square 8px clear of the bar's top and foot, or take Geist's 32px
  buttons inset 16px? The plan assumes Carbon's squares, as Gray 110 is
  Carbon's.

## Tasks

- [ ] Add `--frame-header` and `--frame-header-gap` to Design, with Geist
  dark's and Gray 110's values, and point Design's rules under the bar at
  them.
- [ ] Centre Gray 110's bar contents in 64px; its open menu and account
  panel start at the bar's foot.
- [ ] Point Games' Library, floating game pane and Pokémon page at the two
  tokens, and drop `--games-header`.
- [ ] Point the Scheduler's board, panels brought in front, scrim, records
  page, live page, chat panel and quote total at the two tokens, and drop
  `--scheduler-header-height`.
- [ ] Find and convert any other app's rule that assumes the 48px bar.
- [ ] Snapshot every app's boxes in all 13 themes before and after; only
  Gray 110 may differ. Check Gray 110 in Chrome on every app.
