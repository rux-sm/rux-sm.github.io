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
  its hover, 600 an edge, 700 the edge of what is selected, 800 a bright mark,
  900 words and icons, 1000 the palest words.
- **Steps 400 to 700 are a colour's vivid fill, hover, edge and selected,** so
  its `--vivid-*` and its Geist range go when its own comes in. Blood, Forest and Mana are in.
- **A token is named for its colour,** `--blood-400`, since `--rux-red-30` is
  Carbon's and Rux 100 is the theme.
- **A step is as light in every colour,** measured by the white words it holds,
  but for the 800 and 900, which are lighter in Forest and Mana so they stand
  apart, and in Gold because a dark yellow is brown.
- **The jumps between steps are uneven on purpose,** measured as how much the
  contrast with white falls: 16% to a hover, 300 to 400 and 500 to 600 more,
  since a new job must look new, and 89% to the selected edge, so it is found
  at a glance.
- **Status icons have names of their own,** which read a step of a range.
- **The theme changes one colour at a time,** and every app is looked at after
  each.
- **Teal, purple and pink come last,** because little uses them.

The draft of Gold, each an `oklch()` colour:

| 100 | 200 | 300 | 400 | 500 |
| :--- | :--- | :--- | :--- | :--- |
| 24.3% 0.046 78 | 28.2% 0.057 79 | 32.4% 0.069 80 | 39.6% 0.095 80 | 43.1% 0.103 80 |

| 600 | 700 | 800 | 900 | 1000 |
| :--- | :--- | :--- | :--- | :--- |
| 47.5% 0.114 80 | 62.8% 0.15 80 | 73.3% 0.168 84 | 81.4% 0.182 88 | 95.7% 0.05 94 |

## Questions

- Does Gold's trip bar stay brown, or take a bright fill with dark words?

## Tasks

- [ ] Swap Gold in as the others were: the range declared in Rux 100's block in
      `design/css/rux-theme.css`, its name in `tools/check.mjs`, and every
      amber moved by its job, a solid fill under white words to the 400 and an
      edge to the 600.
- [ ] Choose the status icon colours, each 3 to 1 or better on all four trip
      bars, at rest and pointed at, and with no P3 screen.
- [ ] Decide the edges of the bus and driver cards, to match trips with none.
- [ ] Decide what teal, purple, pink and the greys become.
- [ ] Remove every Geist colour from Rux 100 that nothing reads.
