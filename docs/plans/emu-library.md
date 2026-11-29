---
type: plan
---

# Plan: Emu's Library

## Goal

The Library, Emu's front page, is three tiles: the chosen console's games
as a wall of covers under its logo, which opens the list of
consoles, and over the wall the chosen game, its screenshot and facts, its
save and Play, with the controller beside it. The wall's title row holds the strip and Sound.
It opens on the game last played. Choose a console and its games fill the
wall, press a game and it stands over the wall, press Play. A game this Mac lacks stands in the same wall,
faded, so there is no separate store. It is `emu/index.html`, drawn by
`emu/library.js`; the rest of Emu is unchanged.

## Decisions

The page:

- **Every Emu page stands in the scheduler's frame,** Design's wide frame at
  82rem, with the pages' menu and Search in the shell, so nothing in the shell
  moves from page to page.
- **The tiles fill the frame,** 16px apart, as tall as the window leaves and never under
  28rem, so the page does not scroll; only the wall does.
- **The wall's title row is the wordmark and its count, the strip right
  after them, then Sound,** an icon button, and stays put while the wall
  scrolls. Every console with games is in the list, and every game in the
  wall.
- **The wall's title is the chosen console's logo,** fitted in one box 48px
  tall and 150px wide in a 64px row, so a stacked logo and a wide one stand
  at the same weight, or its name, with how many games it has and how many
  are installed. Its dropdown is one width, 18rem, and opens its list at
  that width as one raised surface, as the scheduler's month list does.
- **The strip is in the title row,** saying only what
  is wrong at rest, and what a move is doing or did.
- **There is no TV and no room to arrange,** because the games are what is
  looked through.
- **The consoles are pixel art at one CSS pixel to an art pixel,** never
  stretched, and Carbon lays out everything else.
- **Motion follows Carbon's curves,** and every move makes its small sound.
- **A controller moves over the covers and the wall's title,** A to choose and
  then to play, A on the title to open the list of consoles and move in it, B
  to close what is open.
- **Every move works without dragging,** and a game dropped on its console's
  drawing in the title plays, as an extra; the word under the pointer says
  what letting go will do.

The consoles:

- **The chosen console's logo is the wall's title, a button opening the list
  of consoles,** in the collection's order, each its drawing and its name, down over the wall, because the whole list on screen took a
  tile for one choice. Under 53rem the tiles are rows.
- **There is no taking out and no putting away,** because playing a game
  never needed it.
- **One console is chosen, always,** on Carbon's selected layer in the list.
  The wall, the chosen game and Search all follow that one choice, so they never
  disagree.
- **A console not set up is faded,** as a game not on
  this Mac is, so away looks the same everywhere. Its games still fill the
  wall, and Download on one sets its console up first.
- **A console's menu is a right click on it,** in the list or on the title,
  which chooses it: Set up, or Remove. So no control is drawn on a console.
- **Removing asks first and names every console that goes,** such as "Remove
  Mesen 2? The NES and SNES go too. Your saves are kept.", since one emulator
  plays several. Its saves and settings are kept in Supabase and checked
  before the helper moves it to the Trash.
- **Setting up is the helper's install,** made ready with the settings this Mac
  kept. The console's power light blinks while it is set up or removed, and is
  lit while it is set up.
- **Which consoles are set up is read live from the helper,** never stored.

The wall:

- **The wall is the chosen console's games,** as covers all in that console's box
  shape with no name under them, six across for wide covers and eight for tall: those on
  this Mac first, favourites leading, then the server's, faded, each A to Z.
- **There is no switch to this Mac's games alone,** since they come first in
  full colour and Collection lists only them.
- **The chosen game is raised off the wall,** a little larger over a deep
  shadow, with no ring.
- **A cover with no art shows its name,** and one arriving sits under a veil
  that lifts as it comes.

The chosen game, its own tile over the wall:

- **It is the game's name, the facts libretro has and when it was last
  played, over Save and the one next move, in the tile's first 60%, with a
  screenshot of the game behind them at the tile's height against its end,
  fading into the tile towards the words, as a store page shows a game,** so
  what will play and with what shows before Play is pressed, and changing
  nothing keeps Play one press. The screenshot is libretro's, a moment in
  play, else the title screen, else none, so the box shows only in the
  wall; it is faded where this Mac lacks the game.
- **Favourite and Finished are icons beside the name,** each saved as it
  changes; Played is the date Play keeps. rux's note is written in the
  phone's panel.
- **Remove from this Mac shows only where any of the game is here.**
- **The button is the one next move:** Play; Download with its size; how far a
  download has come; or why not, such as setting up.
- **The page opens on the game last played that this Mac holds,** from
  `emu_notes.played_at`, its console chosen; with none, the first console set
  up and its first game. Choosing a console shows its last played game, else
  its first.
- **Nothing about the page is kept,** since the last game played says what to
  open on.
- **Play is one thing, wherever it is pressed:** the jingle plays, the strip
  names it and the saves are carried. The panel's Play is the same one.
- **What is wrong is said beside Play before it is pressed,** such as "Two saves found", and never stops Play.
- **Save opens a short list down over the wall,** and takes the place of the
  Saves drawer.

Save:

- **It says which card will play, its date and its save states,** from
  `R.carry.cardsFor`, or "New save" where the game has none.
- **Its list is the game's cards, each with its name to change, then Start a
  new save,** wherever each game's save is its own, a file or a folder named
  by the game, as on every console but the Switch and the Xbox: Ryujinx finds
  a save only through its own index and xemu keeps every save in one disk
  image, so `emu/emulators.json` marks both `cards: false`. There it lists
  them with no moves, and one it cannot match to the game is what the scan
  knows of it, never called new. A 3DS game's card holds its extra data too,
  and a console's own files, such as the Wii Menu's, never move.
- **A console's own saves, which name no game, are in the Saves page,** which
  the list links to.
- **A card is one game's save and its save states, swapped as one,** so a game
  never plays files from two cards. Only one is in at a time; the others keep
  their names in `emu_cards` and their files under `cards/`.
- **Starting a new save takes the card in out,** and no card is ever deleted by
  a move. A card taken out is marked so in Supabase, its path's newest copy
  holding no bytes, so it is not carried back up from another Mac.
- **Where one memory card file holds many games' saves,** it belongs to its
  console, and states stay with the game; Dolphin keeps each GameCube save as
  its own file, so a GameCube game's card is its own.
- **Taking a card out leaves no empty folder,** as a console deleting a save
  leaves none, since Azahar takes an empty save folder for a broken save.
- **Cards move only while the emulator is closed,** and the list says so while
  it is open.
- **A save is called what its console calls it,** a word each system has in
  `emu/emulators.json`.

The controller, its own tile beside the chosen game, 16rem wide, and under it
in a window under 66rem:

- **It lists each controller Chrome's Gamepad API sees,** as connected, or says
  No controller and to press a button on one, because Chrome shows one only
  once a button on it is pressed.
- **Each controller is named as rux named it, else as Chrome names it,** since
  an 8BitDo in Switch mode shows as Nintendo's Pro Controller; the names are
  `emu_controllers`, by maker and product, with each controller's details,
  changed in the controller's map.
- **A controller can be drawn as its own model,** chosen in its map, so every
  button it has shows: the 8BitDo Ultimate 2 Bluetooth by its manual, with
  Home, Square, the stick presses, and Star and Profile marked as the
  controller's own.
- **Its back buttons are learnt by pressing them,** since on the Mac they only
  copy another button, set on the controller itself; Learn listens for the
  next press, with the page's own controller moves held meanwhile.
- **Each controller says which player it is, "Player 2 · Set up for SNES",**
  the player its emulator binds to its maker and product, else to its place
  among the connected controllers; a console with one player says so.
- **It says "Set up for" or "Not set up for" the chosen console,** from that
  console's emulator's own settings, which `emu/pads.js` reads through the
  helper and `emu/docs/controller-settings.md` lists: set up where one of its
  players is bound to this controller.
- **A controller's row opens its map, a Carbon modal,** because the map does
  not fit the tile: the controller drawn by its family, Nintendo, Xbox or
  PlayStation, each physical button labelled as printed, and what it does on
  the chosen console beside it; a button the console leaves unused is dashed,
  and it says when the emulator has tilt on.
- **The map puts its actions first:** Set up and Change button over the
  drawings, the back buttons under them, and the name and model folded away.
- **A controller is set up from its map,** Emu's layout written into the
  emulator's own file for the chosen player, as
  `emu/docs/controller-settings.md` describes.
- **Button layouts travel with the account** as
  `docs/plans/emu-emulator-profiles.md` carries them.

The side panel:

- **About this copy opens the panel on a Mac:** the game's problems, its saves,
  a converted game's mark that its originals can go, and its region, format,
  list name and fingerprints in one fold, open.
- **On the phone a game opens the whole panel:** its saves, rux's marks and
  note, and that fold, shut.

- **Without the helper, as on the phone, the page is the wall alone, its
  title still opening the consoles, with no strip, switch, Sound or chosen game,** with no Save, controller, Play or Download, and a game pressed opens
  its panel.

## Questions

None.

## Tasks

- [ ] Offer a game's other card in Save's list as a card, in place of the copy
      `carry.js` sets aside in this browser.
