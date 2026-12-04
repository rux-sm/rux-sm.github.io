---
type: plan
---

# Plan: Every theme said once, in Design

## Goal

A theme is its tokens in Design and nothing else: every component reads
them by the same rule in every theme, and no app re-sets one.

## Decisions

- **Updating a theme is a Design task of its own.** Work on an app's page
  does not change a theme's tokens; where the page and the theme disagree,
  the page follows the theme.
- **Carbon's four themes are the base, and every other theme changes the
  same tokens.** A theme gains no token of its own and no app re-sets one.
- **Gray 100 is the base of every dark theme,** and White of Apple light,
  so a token a dark theme leaves unsaid is Carbon's dark value.
- **Anything about a theme is the theme's,** its corners, control heights
  and type with its colours, said in `design/css/rux-theme.css`.
- **An app sets no Design token.** What an app needs that a theme lacks is
  asked of the theme here, for every app.
- **A theme's tokens are in `design/css/rux-theme.css`,** and
  `design/css/rux-overrides.css` holds component rules alone; Design's
  token check fails a token set on a theme alone anywhere else.
- **A token placed on one part stays,** such as a menu's layer, a control's
  height or a tile's padding, because Carbon places its own tokens on a
  part the same way and the theme's values do not move.
- **A fixed colour stays where no token names what it is:** Pixel dark's
  black outline and lips, a shadow's black, and the account picture's
  twelve colours.
- **The Scheduler's own theme rules are read last,** part by part, because
  the board is its own component and most of them colour it.

## Questions

- **Is Ant dark finished or cut back?** It restyles 46 kinds of part, with
  no rule for a table or a toggle, where Geist dark, Apple and Rux dark
  restyle 74 to 82. Suggested: finish it as a whole look.

## Tasks

- [ ] Drop the values each dark theme copies from Gray 100, its base, so
      a theme says only what it changes: the tags, notifications, statuses
      and AI colours its comments call Carbon's dark set.
- [ ] Say each theme's corners once, as tokens in the theme file, for every
      theme, where 105 lines write a size each and `--frame-radius-surface`
      and `--frame-radius-item` sit in the component file; and its control
      height, which three rules set on the theme and two parts together.
- [ ] Read the Scheduler's 284 rules that name a theme: 12 Design tokens
      re-set at a theme's root, 42 on its own parts and 39 with no theme
      named.
- [ ] Add a check that fails an app's stylesheet setting a `--rux-` token.
