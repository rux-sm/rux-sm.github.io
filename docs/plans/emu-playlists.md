---
type: plan
---

# Plan: Emu's Library in three panes, and playlists

## Goal

The Library's three panes, its playlists, Emu's and the account's own,
and the row over the covers stand. What is left is how a cover answers
the pointer and Play, and the scan keeping a renamed game in its
playlists. Play, download, saves and the helper work as they do.

The code is `emu/library.js`, `emu/app.css` and `emu/scan-save.js`;
playlists are kept in `emu_playlists` and `emu_playlist_games`.

## Decisions

- **A cover under the pointer lifts and shows its name;** the chosen one
  keeps its frame.
- **Play grows the chosen cover into the game's tile once,** by Carbon's
  motion, and nothing else moves on its own.
- **Sort is kept for the visit,** and starts again as those on this Mac
  first when the page opens.
- **The scan moves a renamed game's rows in `emu_playlist_games`,** as it
  moves the game's notes, with the server's secret key.

## Questions

- **Should Emu keep how long each game is played?** It keeps only when a
  game was last opened. Time played and a count need the helper to say
  when a game closed.
- **Does a playlist need a picture of rux's own,** uploaded, or is a
  game's picture enough?

## Tasks

- [ ] A cover under the pointer.
- [ ] The scan moves a renamed game's place in a playlist, as it moves
  its notes.
- [ ] Play's cover growing into the tile.
