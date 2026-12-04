---
type: plan
---

# Plan: Every theme said once, in Design

## Goal

A theme is its tokens in Design and nothing else: every component reads
them by the same rule in every theme, no app re-sets one, and no theme
re-sets one for a single part.

## Decisions

- **Updating a theme is a Design task of its own.** Work on an app's page
  does not change a theme's tokens; where the page and the theme disagree,
  the page follows the theme.
- **An app sets no Design token.** What an app needs that a theme lacks is
  asked of the theme here, for every app.
- **A theme's tokens are in `design/css/rux-theme.css`,** and
  `design/css/rux-overrides.css` holds component rules alone.
- **The Scheduler's own theme rules are read last,** part by part, because
  the board is its own component and most of them colour it.

## Questions

- **Is each theme a whole look or colours alone?** Geist dark, Apple and
  Rux dark restyle 74 to 82 kinds of part and round 38 to 47 of them. Ant
  dark restyles 46, with no rule for a table or a toggle. Rux 100 restyles
  28 and Pixel dark 30. Spotify dark restyles 3 and is Carbon's shape in
  its colours. Suggested: say which each is in `design/docs/choices.md`,
  and finish Ant dark as a whole look or cut it back to colours.
- **Do the two corner settings stay?** `--frame-radius-surface` and
  `--frame-radius-item` are said for Ant dark, Geist dark and Apple in the
  component file, and only Games reads them. Suggested: keep them, move
  them to the theme file with the tokens, and say them for every theme.
- **Is Rux 100's pane a gray 100 card on a black page in every app?**
  Games says so for itself. Suggested: decide it here with Rux 100's
  corners, since both are the theme's.

## Tasks

- [ ] Take Games' Rux 100 block out of `games/theme.css`: 28 Design tokens
      re-set at the theme's root, its 8px gap and its 8px pane corner, each
      moved into the theme or dropped as the third question is answered.
- [ ] Take the one Design token Pixels re-sets out of `pixels/app.css`.
- [ ] Move the tokens set at a theme's root in the component file into the
      theme file: 48 for Geist dark, 42 for Apple, 189 for Pixel dark.
- [ ] Replace each token a theme re-sets on one part with a token of the
      theme's: 10 in Rux 100, on its menus, lists, calendar and joined
      buttons, 10 in Rux dark, 3 each in Geist dark, Apple and Ant dark, 1
      in Pixel dark.
- [ ] Replace the fixed colours in theme rules with tokens: 18 in Pixel
      dark, 4 in Rux dark, and the account picture's 12, one set that six
      dark themes share.
- [ ] Set the 20 AI colour tokens that Geist dark, Ant dark, Spotify dark,
      Apple dark and Pixel dark leave to the white theme's values, and
      Apple light's 6 chat button tokens.
- [ ] Say each theme's corners once, as tokens, where 105 lines write a
      size each.
- [ ] Read the Scheduler's 284 rules that name a theme: 12 Design tokens
      re-set at a theme's root, 42 on its own parts and 39 with no theme
      named.
- [ ] Add a check that fails an app's stylesheet setting a `--rux-` token.
