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
- **Steps 400 to 700 are the vivid fill, hover, edge and selected** the theme
  has, so `--vivid-*` goes when the ranges come in.
- **A token is named for its colour,** `--blood-400`, since `--rux-red-30` is
  Carbon's and Rux 100 is the theme.
- **A step is as light in every colour,** measured by the white words it holds,
  but for Gold's 800 and 900, which are lighter because a dark yellow is brown.
- **The jumps between steps are uneven on purpose,** measured as how much the
  contrast with white falls: 16% to a hover, 300 to 400 and 500 to 600 more,
  since a new job must look new, and 89% to the selected edge, so it is found
  at a glance.
- **Status icons have names of their own,** which read a step of a range.
- **The theme changes one colour at a time,** and every app is looked at after
  each.
- **Teal, purple and pink come last,** because little uses them.

The draft, each an `oklch()` colour:

| Step | Blood | Forest | Gold | Mana |
| :--- | :--- | :--- | :--- | :--- |
| 100 | 25.2% 0.089 25 | 23.4% 0.071 150 | 24.3% 0.046 78 | 24.8% 0.115 263 |
| 200 | 29.4% 0.112 26 | 27.1% 0.087 150 | 28.2% 0.057 79 | 28.9% 0.14 263 |
| 300 | 33.9% 0.138 27 | 31.1% 0.107 150 | 32.4% 0.069 80 | 33.4% 0.17 263 |
| 400 | 41.7% 0.192 27 | 37.7% 0.146 150 | 39.6% 0.095 80 | 41.1% 0.225 263 |
| 500 | 45.3% 0.208 27 | 41.1% 0.159 150 | 43.1% 0.103 80 | 44.7% 0.243 263 |
| 600 | 49.9% 0.229 27 | 45.3% 0.175 150 | 47.5% 0.114 80 | 49.2% 0.268 263 |
| 700 | 65.8% 0.288 27 | 59.9% 0.23 150 | 62.8% 0.15 80 | 63.2% 0.212 263 |
| 800 | 69.1% 0.244 25 | 63.6% 0.237 150 | 73.3% 0.168 84 | 66.6% 0.186 260 |
| 900 | 73.1% 0.201 23 | 68.1% 0.249 150 | 81.4% 0.182 88 | 70.9% 0.157 257 |
| 1000 | 96% 0.02 18 | 95.2% 0.05 152 | 95.7% 0.05 94 | 95.8% 0.017 255 |

## Questions

- Are the four ranges right as drawn beside Geist's?
- Does Gold's trip bar stay brown, or take a bright fill with dark words?

## Tasks

- [ ] Settle the four ranges from the comparison.
- [ ] Declare them in Rux 100's block in `design/css/rux-theme.css`, and have
      `tools/check.mjs` and the Rux 100 colours page know the new names, the
      page showing each one's token, codes and jump, and the rule.
- [ ] Swap Blood in for Geist's red and the vivid red, in Design and the
      Scheduler, matching by job where the two numbers mean different things.
- [ ] Swap Forest, then Gold, then Mana, the same way.
- [ ] Choose the status icon colours, each 3 to 1 or better on all four trip
      bars, at rest and pointed at, and with no P3 screen.
- [ ] Decide the edges of the bus and driver cards, to match trips with none.
- [ ] Decide what teal, purple, pink and the greys become.
- [ ] Remove every Geist colour from Rux 100 that nothing reads.
