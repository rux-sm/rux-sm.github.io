---
type: plan
---

# Plan: The Games Library wears its theme

## Goal

The Library looks like the theme chosen for it: its buttons, fields,
checkboxes and panels are that theme's, and its own parts take the theme's
corners, surfaces and focus colour. Carbon's four themes and Rux 100 come
first. Nothing about how the page works changes.

This is the Games part of [theme-consistency.md](theme-consistency.md),
whose rule it follows: where the page and the theme disagree, the page
follows the theme.

## Decisions

- **What the page takes from a theme today is its colours alone.** The
  Library's 209 rules name no colour of their own, but none of its 20
  corners reads the theme, its buttons are its own pills in every theme,
  its 14 weights are written as 600, and the ring on what the arrows are on
  is the text colour where a theme has a focus colour.
- **A part Carbon has is built as Carbon's,** with its `rux--` classes: a
  button, a checkbox, a text field, a selectable tag and a side panel. Every
  rule a theme writes for that part then reaches Games with no copy of it
  here, such as Rux 100 writing its white button in dark ink.
- **A part Carbon lacks stays Games' own and reads the theme's tokens:** a
  cover, the screen, the band, the rail's row, a hint, the on-screen keys
  and Play's steps. A corner is one of the six `--frame-radius-*` values
  with 0px to fall back on, a surface is a `--rux-layer-*` token, what is
  chosen is `--rux-background-selected`, and what the arrows are on is
  ringed in `--rux-focus`.
- **The page keeps its own unit,** a 120th of the window's width, because
  it is read from a couch. A Carbon part on it is sized in that unit by
  `games/overrides.css`, at Carbon's specificity; a theme's corner stays the
  theme's pixels on every screen.
- **Games names no theme for any of this.** Where a theme lacks a value the
  page needs, the theme gains it in Design, for every app.
- **Show's three choices are Carbon's selectable tags,** which is what a
  filter is in Carbon; Sort and the console's settings are buttons.
- **The game's own pictures are not the theme's:** its fan art, logo,
  cover, screenshot and clip, and the fade from the fan art to the page.
- **The five themes are proved by pictures,** the page and each panel in
  each theme at a laptop's size and a TV's, beside the same picture before.
- **The other themes follow these five,** Geist dark, Ant dark and Apple's
  two, each read against its own system's page as Design's are.

## Questions

- **Do the pill buttons go in every theme?** Following the theme makes Play
  a square blue button in Carbon's four and a white one with 6px corners in
  Rux 100, and Saves, the controller's state, Show and Sort square or 6px
  beside it. Suggested: yes, since a pill kept in every theme is the page
  not following the theme.
- **Does the chosen cover's ring take the focus colour?** It is white in
  Gray 90 and 100 and blue in White, Gray 10 and Rux 100. Suggested: yes.

## Tasks

- [ ] Give every own part the theme's corner and focus colour: covers, the
      screen, the rail's rows, the band, hints, the keys and the rows of
      the three panels.
- [ ] Build the game's buttons and the band's as Carbon buttons: Play or
      Download as primary, Saves, the controller's state and options as
      secondary or ghost, and a question's answers.
- [ ] Build the wall's head from Carbon: Show as selectable tags, Sort and
      the console's settings as buttons.
- [ ] Give the rail the theme's surfaces: its fill, a row under the pointer
      and the chosen row.
- [ ] Build the three panels from Design's side panel, their ticks as
      Carbon's checkbox and their typed field as Carbon's text field.
- [ ] Give Play's steps, the playing screen and the line of words at the
      foot the theme's surfaces and type weights.
- [ ] Delete the rules the removed layout left in `games/overrides.css`,
      for `.games-show`, `.games-game__go` and `.games-shelf`.
- [ ] Read the page in Geist dark, Ant dark and Apple's two themes, and
      fix in Design what each lacks.
