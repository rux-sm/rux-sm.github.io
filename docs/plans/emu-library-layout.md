---
type: plan
---

# Plan: The Library laid out as Spotify lays out its desktop app

## Goal

The Library keeps its three panes and the bar at the window's foot, and
each holds what Spotify's holds: the left what there is to choose from, the
middle what is being browsed, the right what is picked, the bar the one
next move. So the chosen console stands over its own games, the chosen
game has the right pane to itself, and the wall is covers from its top.
The skin stays Design's, in every theme.

The code is `games/index.html`, `games/app.css` and `games/library.js`,
and `games/README.md` changes with each task. What is left of the game's
own parts is `docs/plans/emu-game-tile.md`.

## Decisions

- **The middle is the console.** Its wordmark stands on its two tones in a
  header 128px tall at the wall's top, with no title in words, and scrolls
  away with the covers.
- **The row over the covers stays,** Show, the count and Sort, on the
  pane's own fill. Once the header has scrolled away the wordmark joins
  the row's start as a badge 40px tall, so the console is still named.
- **The right pane is the chosen game,** as it is built: its fan art, clip,
  logo and cartridge at the top, then its name with Favorite beside it
  over who made it, the controllers, About, and the strip of words at the
  foot.
- **The chosen cover is ringed in the text colour,** since nothing at the
  wall's top says which game it is.
- **A cover carries no mark for a game this Mac lacks.** Under Installed
  first one line across the wall, `Not on this Mac` and how many, parts
  the two groups; in every other order the bar's button says Download.
- **The controllers are each one playing and one free place,** not a row
  for every empty player.
- **About, in the game's pane, is a few facts a line each,** and More opens
  the side panel's About this game, so the bar has no About button.
- **The console's own moves are a menu at the row's end:** its emulator's
  settings, its own saves, and Remove. A console not set up says so in its
  header, with Set up as a button there, never in the menu.
- **Sound is a button in the bar,** kept in this browser, as Spotify keeps
  its volume there.
- **Full screen is a ticked line in the game's menu,** the owner's alone,
  since a full-screen button in the bar reads as the page's own.
- **A button in the bar hides the game's pane,** kept in this browser. A
  question that needs an answer opens the pane again, and plain status
  stands on the line under the game's name in the bar.
- **The bar's end is Saves, Sound, the pane's button and Game settings.**
  Manual is a line in Game settings.
- **The consoles stay tiles with no names under them.** The chosen one
  gains a line of the text colour at its left, as a chosen playlist has.
- **Without the helper the wall gains the console's header and nothing
  else changes:** there is no game's pane, and a game opens in its side
  panel.
- **Design gains three icons,** sound on, sound off and the pane, by its
  icon map, before the bar uses them.

## Questions

- **Where does the game's pane stand in a window too narrow for three
  panes, under 65.25rem?** Option A: hidden until its button is pressed,
  then over the wall, as Spotify does. Option B: under the consoles, where
  the console's pane stands today. Suggested: A, so the covers keep the
  room.
- **Which lines does About hold?** Suggested: Last played, Time played,
  Saves, Version, Genre and Players, six lines, with the year and the rest
  behind More.

## Tasks

- [ ] rux answers the two questions and says go.
- [ ] Ring the chosen cover, and give the chosen console's tile its line.
- [ ] Show the controllers playing and one free place.
- [ ] Part the wall with the `Not on this Mac` line under Installed first.
- [ ] Move the chosen game into the right pane and the console's wordmark
      into the wall's header and row, at every width and without the
      helper; the blurred strip behind the row goes.
- [ ] Put the console's moves in a menu at the row's end, and Set up in the
      header of a console not set up; the pane's Settings part goes.
- [ ] Add About to the game's pane with More, move Favorite beside the
      game's name, and take About out of the bar.
- [ ] Add the three icons to Design; then Sound and the pane's button in
      the bar, and Manual and Full screen in Game settings.
- [ ] Keep the hidden pane in this browser, open it for a question, and
      say plain status on the bar's line.
