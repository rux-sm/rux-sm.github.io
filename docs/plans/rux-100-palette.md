---
type: plan
---

# Plan: Rux 100's own palette

## Goal

Rux 100 has a palette of its own, fantasy themed, in place of the Geist
colours it was built on. Geist dark keeps Geist's.

## Decisions

- **Four main colours, Blood, Forest, Gold and Mana,** are the red, green,
  amber and blue. They are not statuses.
- **Each runs from 100 to 1000, and a step has one job in every colour:** 100 a
  quiet background, 200 and 300 a tag and its hover, 400 and 500 a trip bar and
  its hover, 600 an edge, 700 the edge of what is selected, 800 an icon on
  a trip bar, 900 words and every other icon, 1000 the palest words.
- **A token is named for its colour,** `--blood-400`, since `--rux-red-30` is
  Carbon's and Rux 100 is the theme.
- **A step is as light in every colour,** measured by the white words it holds,
  so no colour is louder than another, and it is as strong as a screen shows at
  that lightness. Gold's 800 alone is lighter, because a yellow looks duller
  than a red or green of the same lightness.
- **White words stand on every trip bar,** so Gold's is a dark gold like the
  others' dark red, green and blue, and one set of icons reads on all four.
- **The jumps between steps are uneven on purpose,** measured as how much the
  contrast with white falls: 16% to a hover, 300 to 400 and 500 to 600 more,
  since a new job must look new, and 89% to the selected edge, so it is found
  at a glance.
- **The theme changes one colour at a time,** and every app is looked at after
  each.
- **Three more, Frost, Arcane and Fae,** are the teal, purple and pink. They
  take the same steps and are for tags, avatars and small marks, never a trip
  bar, so the main four stay what the eye finds first.
- **Stone is the grey,** pure, so the seven hues stand out. It has fourteen
  steps, with halves, since surfaces need more than a colour does, and a
  tooltip reads the same range turned round. The see-through washes stay
  apart, because they show what is under them.

## Questions

None.

## Tasks

- [ ] Remove every Geist colour from Rux 100 that nothing reads.
