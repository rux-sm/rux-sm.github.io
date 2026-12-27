---
type: plan
---

# Plan: Games on the TV

## Goal

Games has a screen for a controller: one game fills the window, a
controller does everything on it, and nothing needs a pointer. It is used
most days on the MacBook's own screen and some days on a TV, and reads well
on both. From it rux plays or downloads the game, manages its saves, and
sees whether the controller in hand is set up for that console.

The Library today is a desk layout of three panes with small words, menus
and windows. It already has every action the TV needs, in
`games/library.js`, `games/this-mac.js`, `games/carry.js`, `games/pads.js`
and `games/gamepad.js`; this plan gives them a second face.

## Decisions

- **The TV screen is a view of the Library page, not a page of its own.**
  Play's steps and questions, a download's progress, the controllers'
  status and a game's saves all live in `games/library.js`, so a second
  page would copy them.
- **`games/tv.js` draws it and `games/library.js` stays the one owner of
  what is chosen and what is done.** The Library hands the view its games,
  the chosen game and the actions, and the view calls nothing else.
- **The layout is Spotlight.** The chosen game's fan art fills the screen;
  the consoles stand in a row across the top; the game's facts, name,
  description and when it was last played stand at the left; a strip of
  the console's covers runs along the foot with the chosen one in the
  middle; hints for the controller stand under it.
- **The game's cover is in the strip alone,** because a second, larger one
  beside the words would say the game's name a third time.
- **Each console in the top row is its drawing from
  `games/brand/consoles/`, with its name on the chosen one only,** so all
  fifteen fit beside whatever stands before them.
- **Down opens the console's every game as a wall of covers,** because the
  strip shows about nine and nine consoles hold more than fifty. The
  arrows choose there and a bumper turns a page; A goes back to the
  Spotlight on the game chosen, and B or up from the top row goes back to
  the game it was on.
- **Three actions stand under the game, each with its button:** A is Play
  or Download with its size, X is Saves with how many, Y is the controller
  with its name and Ready or Needs a fix.
- **The other moves are the Library's:** left and right choose a game, a
  trigger a console, a bumper the next letter, Start plays,
  Select makes a favourite, B goes back, the right stick pressed in opens
  Search with its keyboard.
- **Download goes on while rux browses.** A bar fills along the game's
  cover in the strip, the words under the game count it, and A cancels.
- **Play shows its steps as the Library's checklist does,** in the same
  words, and each question it asks, such as Try again or Play anyway, is
  answered with the controller. While the game plays the screen says so
  and how to quit, and the controller moves nothing.
- **Saves is a panel at the right.** It lists the game's saves, the one in
  use marked, with Start a new save first. A on a save offers Use this
  save, Duplicate and Delete, each `games/carry.js`'s own. Rename, notes,
  earlier copies, Download and Add a save from a file stay at the desk,
  because they need typing or a file.
- **The controller's view is the console's buttons.** The console's own
  controller is drawn as the map draws it, each press lighting its button,
  beside a list of the console's buttons with the controller's own for
  each. Where the controller needs a fix it says why, as the Library's
  controller panel does, and offers Set up, which asks for each button
  in turn. Changing one button stays at the desk.
- **Game settings stay at the desk:** patches, Finished, playlists, Sound,
  Full screen and Remove from this Mac.
- **Its parts are Games' own, under `games-tv`,** every colour a `--rux-*`
  token, so it follows the theme. It fills the window with no bars, on the
  MacBook's taller screen and a TV's wider one alike, and its sizes follow
  the window, so the words are as large on a TV across the room as on the
  MacBook at arm's length.
- **The keyboard moves it too,** by the arrow keys, Return and Esc, for the
  days no controller is on.
- **It needs the helper,** as the game's pane does; a Mac without it is
  not offered the view.

A mock of the layout with made-up games is `design/m/tv-layouts.html`, an
uncommitted page on rux's Mac.

## Questions

- **How does the TV screen open and close?** Recommended: a TV button in
  the Library's head and an address to bookmark, `?tv`, with B on the game
  going back to the Library, and Games opening on this Mac in whichever of
  the two was open last. The other way is opening by itself whenever the
  window is full screen.
- **What stands before the consoles in the top row?** Recommended:
  Continue playing and Favorites, so the game played last is one press
  away. Playlists could follow them, or wait.
- **What do the game's clip and screens do?** The server keeps a clip, a
  screenshot, a title screen, a logo, fan art, a back cover, a 3D box, a
  cartridge or disc and a manual for almost every game. Recommended: the
  fan art stays the backdrop; a screen beside the game shows its
  screenshot at once and its clip after a moment, whole and sharp as the
  Library's pane draws it, with sound only where Sound is on; the logo
  stands for the name; the title screen stands behind Play's steps. The
  back cover, 3D box, cartridge and manual stay at the desk. The other way
  is the clip over the whole backdrop, which makes an old console's small
  picture soft.

## Tasks

- [ ] Hand the view what it needs from `games/library.js`: the games by
      console, the chosen game and choosing one, Play with its steps and
      questions, Download with its progress, Favorite, each controller's
      status, and a game's saves.
- [ ] Draw the view in `games/tv.js`: fan art, consoles, the game, the
      strip, the three actions and the hints, moved by a controller and
      the keyboard, in every theme, at the MacBook's window and a TV's.
- [ ] The wall of a console's every game, opened by down and left by A, B
      or up.
- [ ] Download and Play on the view: the bar on the cover, the checklist
      with its questions answered by controller, and the screen while a
      game plays.
- [ ] The Saves panel, for every console whose saves can move, and the
      list alone for one whose saves cannot.
- [ ] The controller's view: the console's buttons lit by presses, Ready
      or why it needs a fix, and Set up.
- [ ] Search on the view, with the Library's keyboard.
- [ ] Delete the mock, `design/m/tv-layouts.html`.
