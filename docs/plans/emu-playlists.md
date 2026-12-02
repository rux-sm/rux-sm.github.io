---
type: plan
---

# Plan: Emu's Library in three panes, and playlists

## Goal

The Library is three panes: at the left what to play from, the consoles
and then playlists; in the middle the chosen game over the covers; at the
right the chosen game's console, its controllers and its settings. The
consoles' pane with the four playlists Emu makes and the account's own,
the console's pane, the covers and the row over them, Show and Sort,
stand. An own playlist is made, renamed and deleted, and a game is put in
one from its menu. What is left is a playlist's words, picture, order and
moves. Play, download, saves and the helper work as they
do.

The code is `emu/index.html`, `emu/library.js`, `emu/app.css`,
`emu/overrides.css` and `emu/data.js`; playlists are kept in
`emu_playlists` and `emu_playlist_games`.

## Decisions

The left pane:

- **The left pane answers "which games?"** A console and a playlist are
  each a set of games, so both are chosen there and the middle shows the
  set.

Playlists:

- **A playlist has a line of words,** set from its menu and shown over
  its covers.
- **Its picture is one game's,** the first game's until rux picks
  another from that game's menu.
- **Chosen, its moves stand over the covers:** Play next, the first game
  not finished, and Surprise me, one at random.
- **Games are put in order by dragging on the wall.**

The covers:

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
  game's fan art enough?

## Tasks

- [ ] A cover under the pointer.
- [ ] A playlist's line of words and its chosen picture.
- [ ] The scan moves a renamed game's place in a playlist, as it moves
  its notes.
- [ ] Order by dragging, Play next and Surprise me.
- [ ] Play's cover growing into the tile.
