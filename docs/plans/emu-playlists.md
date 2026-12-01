---
type: plan
---

# Plan: Emu's Library in three panes, and playlists

## Goal

The Library is three panes: at the left what to play from, the consoles
and then playlists; in the middle the chosen game over the covers; at the
right the chosen game's console, its controllers and its settings. The
consoles' pane, the console's pane and the covers stand. What is left is
the row over the covers and the playlists, so opening Emu is pleasant
before a game is chosen. Play, download, saves and the helper work as they
do.

The code is `emu/index.html`, `emu/library.js`, `emu/app.css`,
`emu/overrides.css` and `emu/data.js`; playlists add two tables.

## Decisions

The left pane:

- **The left pane answers "which games?"** A console and a playlist are
  each a set of games, so both are chosen there and the middle shows the
  set.
- **Playlists are a list under the consoles,** each a small picture, its
  name and its count, with New at the list's head.
- **Emu makes four and they stand first:** Recently played, Favourites,
  On this Mac and Not played lately, from what it already keeps, each
  with an icon in place of a picture. They cannot be edited.

Playlists:

- **A playlist is a name, a line of words, a picture and games in rux's
  order,** from any console, kept with the account.
- **Its picture is one game's fan art,** the first game's until rux picks
  another.
- **Chosen, its name, count and moves stand over the covers:** Play next,
  the first game not finished, Surprise me, one at random, and Edit.
- **Its covers each stand on an equal square,** so boxes of every
  console's shape line up.
- **A game joins from its own menu, Add to playlist,** beside Favourite
  and Finished, and leaves from the same menu inside the playlist; games
  are put in order by dragging on the wall.
- **The right pane follows the chosen game,** so a PlayStation game
  chosen in a playlist shows the PlayStation and its controllers.

The row over the covers:

- **Show is buttons where there is room and its dropdown where there is
  not:** All, On this Mac, Favourites, Not finished; then the count, and
  Sort by name, last played or year.
- **A cover under the pointer lifts and shows its name;** the chosen one
  keeps its frame.

The chosen game:

- **Its line of facts is 14px in the text colour,** and its fan art is
  fainter behind the logo.
- **Play grows the chosen cover into the game's tile once,** by Carbon's
  motion, and nothing else moves on its own.

## Questions

- **Should Emu keep how long each game is played?** It keeps only when a
  game was last opened. Time played and a count need the helper to say
  when a game closed.
- **Does a playlist need a picture of rux's own,** uploaded, or is a
  game's fan art enough?

## Tasks

- [ ] The chosen game's line of facts and fainter art.
- [ ] Show as buttons, the count and Sort over the covers.
- [ ] A cover under the pointer.
- [ ] The four playlists Emu makes, in the left pane and the middle.
- [ ] The two playlist tables and their access, as SQL for rux's yes.
- [ ] New playlist, Edit, and Add to playlist in a game's menu.
- [ ] Order by dragging, Play next and Surprise me.
- [ ] Play's cover growing into the tile.
