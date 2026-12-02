---
type: plan
---

# Plan: Emu's Library in three panes, and playlists

## Goal

The Library is three panes: at the left what to play from, the consoles
and then playlists; in the middle the chosen game over the covers; at the
right the chosen game's console, its controllers and its settings. The
consoles' pane with the four playlists Emu makes, the console's pane, the
covers and the row over them, Show and Sort, stand. What is left is rux's
own playlists. Play, download, saves and the helper work as they
do.

The code is `emu/index.html`, `emu/library.js`, `emu/app.css`,
`emu/overrides.css` and `emu/data.js`; playlists are kept in
`emu_playlists` and `emu_playlist_games`.

## Decisions

The left pane:

- **The left pane answers "which games?"** A console and a playlist are
  each a set of games, so both are chosen there and the middle shows the
  set.
- **rux's playlists stand under the four Emu makes,** each a small
  picture, its name and its count, with New beside the list's label.

Playlists:

- **A playlist is a name, a line of words, a picture and games in rux's
  order,** from any console, kept with the account.
- **Its picture is one game's fan art,** the first game's until rux picks
  another.
- **Chosen, its name, count and moves stand over the covers:** Play next,
  the first game not finished, Surprise me, one at random, and Edit.
- **A game joins from its own menu, Add to playlist,** beside Favourite
  and Finished, and leaves from the same menu inside the playlist; games
  are put in order by dragging on the wall.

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
- [ ] New playlist, Edit, and Add to playlist in a game's menu.
- [ ] The scan moves a renamed game's place in a playlist, as it moves
  its notes.
- [ ] Order by dragging, Play next and Surprise me.
- [ ] Play's cover growing into the tile.
