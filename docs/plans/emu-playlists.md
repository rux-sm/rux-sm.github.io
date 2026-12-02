---
type: plan
---

# Plan: Emu's Library in three panes, and playlists

## Goal

The Library's three panes, its playlists, Emu's and the account's own,
and the row over the covers stand. What is left is how a cover answers
the pointer and Play. Play, download, saves and the helper work as they
do.

The code is `emu/library.js` and `emu/app.css`.

## Decisions

- **A cover under the pointer lifts and shows its name;** the chosen one
  keeps its frame.
- **Play grows the chosen cover into the game's tile once,** by Carbon's
  motion, and nothing else moves on its own.
- **Sort is kept for the visit,** and starts again as those on this Mac
  first when the page opens.

## Questions

- **Should Emu keep how long each game is played?** It keeps only when a
  game was last opened. Time played and a count need the helper to say
  when a game closed.
- **Does a playlist need a picture of rux's own,** uploaded, or is a
  game's picture enough?

## Tasks

- [ ] A cover under the pointer.
- [ ] Play's cover growing into the tile.
