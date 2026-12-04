---
type: plan
---

# Plan: Polish the Games Library

## Goal

The Library's corners, type, banner and bar follow the chosen theme, with
no rule for one theme kept inside an app, and the game's pane holds
everything about the chosen game: its saves, its notes and its facts.

## Decisions

- **Spotify guides where things stand, not how each one looks.** The three
  panes and the bar at the window's foot stay.
- **Corners come from the theme.** Design gives every theme two corner
  sizes as tokens: a surface's, for a pane or a window, and an item's, for
  a tile, a row, a cover or a picture standing on a surface. Games reads
  them and its own `--games-tile-radius` goes. A button keeps the corner
  its theme already gives it.
- **Rux 100 gets its corners in Design,** where it has none and so shows
  Carbon's square controls inside rounded panes.
- **Scheduler keeps `--scheduler-surface-radius`.** Moving it to the tokens
  is not part of this plan.
- **The chosen console and the chosen playlist are a fill with the theme's
  item corner, in every theme,** with no line at the left.
- **The bar's inset is the Library's gap,** as a rule for every theme, so
  what stands in the bar lines up with the panes' edges whatever the gap.
- **The console's tone runs down behind the row of Show and Sort and fades
  into the pane,** as the chosen game's picture does and as Spotify's
  header colour does, so the banner has no hard foot.
- **Type sizes are Carbon's tokens and their order is Spotify's:** one
  largest name in a pane, its labels under that, its facts smallest. The
  game's name stands a step over `Controllers` and `About`, where the
  three are one size.
- **Saves stand in the game's pane, a row each:** its picture, its name and
  when it was saved, the one in use marked. Saves in the bar is an icon
  button like the ones beside it, and it shows the pane at its saves.
- **The game's notes stand in the pane under its saves.** Who writes them
  is `emu-accounts.md`'s to say.
- **The pane's order is the picture, the name, Saves, Notes, About.**

## Questions

- **Is a gray 100 pane on a black page, 8px from the next, Rux 100's look
  in every app?** Games sets it for itself, re-mapping 28 of Design's layer
  and field tokens under Rux 100, and Scheduler keeps some 70 Rux 100 lines
  of its own. Suggested: yes, so the surfaces move into Design's Rux 100
  and Games' block goes; Scheduler's lines are read one by one in a plan of
  their own.
- **Which corners does Rux 100 take?** Suggested: Geist's 6px for an item
  and a button, and 8px for a pane, as its panes are in Games.
- **Do the controllers leave the game's pane for the bar?** They belong to
  the Mac and the console more than to the game. Suggested: an icon in the
  bar with how many are on, opening their rows over it, as Spotify's
  devices button does; this also answers the controller strip's place in
  `emu-game-tile.md`.
- **May any profile write a comment on a game?** Suggested: not in this
  plan; the pane shows the notes there are, and comments get a plan of
  their own with their table.

## Tasks

- [ ] Add the surface and item corner tokens to Design for every theme, and
      Rux 100's button and field corners.
- [ ] Have Games' panes, tiles, rows, covers and pictures read the tokens.
- [ ] Draw the chosen console and playlist as a fill with no line.
- [ ] Make the bar's inset the Library's gap.
- [ ] Fade the console's tone into the pane behind the row over the covers.
- [ ] Picture the row that stays once the banner has scrolled away, on the
      pane's fill and on the console's tone, and build the one rux picks.
- [ ] Picture two orders of Carbon's type for the game's pane, and build
      the one rux picks.
- [ ] Picture the dark consoles three ways, a lighter outline, a tile
      behind every drawing, and a name under every drawing, and build the
      one rux picks.
- [ ] Put the saves in the game's pane and make Saves in the bar an icon
      button.
- [ ] Show the game's notes in the pane under its saves.
- [ ] Move Rux 100's surfaces as the first question is answered.
- [ ] Place the controllers as the third question is answered.
