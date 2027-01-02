---
type: reference
---

# Feature map

Where each Games feature is on screen, how to reach it, what it needs
first and which files own it, named as the screen names it. What the
features do is `../README.md` and the other documents here; how to check a
page without saving is `../../docs/checking-in-a-browser.md`.

**Every page needs a log-in;** rux's Chrome on :8641 has one. **The
helper decides most of the Library.** Rux Emu Helper answers on
127.0.0.1:47647, only to ruxio.net and :8641, and a page asks it only on a
Mac with no touch screen (`helper.js`, `this-mac.js`). With no helper, or
on a phone or iPad, the Library keeps its layout and a game has only its
options; Play, Download, Saves, the controllers, the emulator's Settings,
drag and a controller's moves are gone. *Owner* is an account flag
(`app_metadata.owner`); Problems, Favorite, Finished, patches and the
emulators' choices are the owner's. Files are in `games/`.

## Pages

The ☰ side nav holds the pages in this order; the header holds Search
games (⌘K) on every page. A game it finds is chosen in the Library: in
place on the Library's own page, on its console's wall, and by its link
from any other page.

| Nav label | Page | Reads | Files |
| :--- | :--- | :--- | :--- |
| Library | `index.html` | `?game=<system>/<title>`, `&details` | `library.js`, `library-view.js`, `game-panel.js` |
| Pokémon | `pokemon/index.html` | — | `pokemon/app.js`, `pokemon/data.js` |
| Collection | `collection.html` | `#on-this-mac` | `collection.js` |
| Problems | `problems.html` | the owner's; hidden from the nav for anyone else | `problems.js` |
| Status | `status.html` | — | `status.js`, `helper.js` |
| Saves | `saves.html` | `?save=<system>/<name>` | `saves.js` |
| Emulators | `emulators.html` | `#<emulator>` | `emulators.js` |

## The Library

One layout on every window, `library-view.js` drawing what `library.js`
hands it. It stands under the site's header while the pointer or the
keyboard is in use, and fills the window, over the header, while a
controller is.

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Playlists, New playlist, Consoles | the rail, a panel at the left with the games in a panel beside it, each a picture, a name and how many games it has; a faded console is not set up. It keeps one size in every window and scrolls where the window is shorter than the list. A window narrower than 1280 pixels puts the rail away, and a button over the game, named for the place chosen, opens it over the page. New playlist, the plus, opens a panel at the right where its name is typed as a save's is, kept by Return or Start and dropped by Esc or B | — | `library-view.js`, `library.js` |
| The chosen game | beside the rail, over its fan art: its facts, logo and description, the owner's note on it, two lines at most and in a short window in the description's place, a line for when it was last played, whether its saves are carried and its version, its screenshot and then its clip, and its actions: Play or Download, Saves, the controller's status and ⋮. Past it where the page scrolls, in a window too short for the game and the row at once, a band at the page's top stands for it, with its cover, logo, facts and the same actions | the actions but ⋮ need the helper, as does what the line says of its saves, which it says only of a game with a save; a Mac at a desk without one is told so over them, with Start; a window under 56rem has no screen beside the game | `library-view.js`, `library.js`, `helper.js` |
| The wall | under the game: the chosen console's or playlist's games as one row of covers, in Sort's order, under its head. The row scrolls sideways, by a swipe, a wheel turned either way over it or the right stick, so the game and the row show at once; the covers are sized by the window's width, and a taller window gives its room to the game | a window too short for both scrolls the page too | `library-view.js` |
| The wall's head | the console's logo in one colour, or the playlist's name with its line of words under it, how many games, and at its end Play next, Set up, Show, Sort, the emulator's Settings and the playlist's ⋮ | — | `library-view.js`, `library.js` |
| Show: All, Installed, Favorites | the wall's head; one with no games says how one gets there | Installed needs the helper | `library.js` |
| Sort | the wall's head; it says the order and turns to the next when pressed: A to Z, Last played, Most played, Year, Playlist order | — | `library.js` |
| Play next | the wall's head | a playlist and the helper | `library.js` |
| Set up, and the emulator's Settings | the wall's head: Settings, the gear at its end, not over a playlist; Set up for a console not set up, or Setting up… or Removing… in its place | the helper | `library.js`, `this-mac.js` |
| Emulator's Settings window | the gear in the wall's head; tabs Settings, Version (Install, Remove), Files (Console saves, the console's memory cards, backups, files it needs, Every file it writes) and About; drag its head, size its corner; under 56rem the gear opens the Emulators page | the helper | `library.js`, `emulator-profile.js` |
| The playlist's ⋮ | the wall's head, over a playlist; a panel at the right: Rename and its line of words, each typed as a save's name is, its picture, chosen in this Mac's file window, Remove the picture where it has one, and Delete, which asks first with Keep it chosen | a playlist chosen | `library-view.js`, `library.js` |
| A cover | a press chooses it where the page stands, and two play or download it; a right-click opens the game's options; a bar fills along one that is downloading | play and download need the helper | `library-view.js` |
| Drag a cover | onto its own console in the rail to play, or download and then play, or onto another cover of its playlist to take its place; a word under the pointer says which or why not | the helper; a mouse | `library-view.js`, `library.js` |
| Play, Download <size> | the first of the game's actions, or A; a download asks before it stops. Play shows its steps over the game's title screen, its questions answered by left, right and A, and while the game plays the screen says so, how to quit, and Stop; once it quits the controller moves the page again at once | the helper; a sign-in to download | `library-view.js`, `library.js`, `this-mac.js`; `helper/main.swift` puts the browser in front again |
| Saves | the second action, or X; a panel at the right: the save in use marked, Start a new save, Add a save from a file, which opens this Mac's file window, and the saves in the bin with the day each goes. A on a save offers Use this save, Rename and its note, Duplicate, Earlier copies, where A brings one back as a new save, Download and Delete, which asks first with Keep it chosen; A on one in the bin offers Bring back | the helper; a console whose saves can move | `library-view.js`, `library.js`, `saves-rules.js` |
| Controllers | the third action, the controller's status, or Y; a panel at the right, under the game's console: every controller kept, on or off, with its place, the player it plays as, its battery, and Ready, New, or Needs a fix and why. A on one offers Buttons, which opens its map, Fix it where it needs one, Set up, Rename, First to Fourth, and Same as another or Its own controller | the helper; the owner for all but Buttons | `library-view.js`, `library.js`, `pads.js`, `gamepad.js` |
| A controller's Set up | Controllers → a controller → Set up; a window that asks for each button in turn, a press taken as the button is let go and any button held a second passing one the controller lacks; A on Done keeps what it learnt and B drops it | the helper; the owner | `library.js`, `pads.js` |
| The game's options ⋮ | the fourth action, Start, or a right-click on a cover; a panel at the right, a row each with a box ticked while it is on: its patches, Favorite, Finished, Add a note or Change the note, typed as a save's name is, About this copy, Manual, each of the account's playlists, Sound, Full screen and Remove from this Mac, which asks first with Keep it chosen | patches, Favorite, Finished, the note and Full screen are the owner's; Sound and Full screen need the helper, and Remove a game this Mac holds | `library-view.js`, `library.js`, `patches.js` |
| Manual | the game's options; a window over the Library: drag its head, size its corner, Open in a new tab | a game with a manual | `library.js` |
| Side panel | About this copy in the game's options, which shows the copy alone, or `?game=&details`, which shows Your notes too | Your notes are the owner's | `game-panel.js` |
| The line of words | the page's foot: what a move did, and a question's answers. At rest it says what is wrong, each a link to Status: Update the helper, No library on this Mac, how little room is free, Needs sync, the home server not answering. With no games to show it says why, with Try again where the collection could not be read | the facts at rest need the helper | `library-view.js`, `library.js` |
| Typing with a controller | under a field for a name, a note or a playlist's words: keys A to Z, 0 to 9, Shift, Space, Delete and Keep; A types the one the stick is on, X takes a letter off, Y is a space, Start keeps it and B puts it back | a controller | `library-view.js` |

A controller, while the helper runs, and the keyboard move the page. Left
and right choose a cover and the row scrolls so it shows. Up from the row
goes to the wall's head, where left and right move over its parts and
A presses one. Left from the row's first cover, or from the head's first
part, goes to the rail, where up and down move over the playlists and
consoles and A chooses one; right or B goes back to the covers, and B
from a cover along the row to its first. A trigger
chooses the console before or after; a bumper the next letter, or as many
covers on as the row shows where the wall is not A to Z. The left stick pressed in turns
Show, Select makes a favorite, and the right stick scrolls the page, or
pressed in opens Search with its keys under the field. In a panel up and
down choose, A presses, and B or the panel's own button closes it. A move
makes the Library's click, and one that goes back its thud, where Sound is
on. The keyboard's keys are the arrows, Return, Esc, Q and E, [ and ], S,
F, X, Y and M. A controller or the keyboard brings the hints at the foot
and a key on each button, each hint pressed as its button is; the pointer
takes them away and gives each panel a Close at its corner.

## The other pages

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| All games, On this Mac | Collection's switcher | a helper that keeps a library | `collection.js` |
| Filters and the table | Collection; a list under about 42rem | — | `collection.js` |
| A row's panel | Collection, Saves, Problems | — | `game-panel.js` |
| Waiting in new | Problems, at the top | a file in the server's `new` folder that could not be filed | `problems.js`, `tools/file-new.mjs` |
| Copies | Saves, at the top: Server, Server's copy, Carried saves | — | `saves.js` |
| Restore, Note, Save note | Saves → a save's panel | — | `saves.js` |
| Set up this Mac | Status | the helper, and something to set up | `status.js` |
| Rux Emu Helper: Download, Update, Copy install line | Status → The collection | — | `status.js`, `helper.js` |
| Other Macs | Status, the fold at the foot | — | `status.js` |
| Install, Remove from this Mac | Emulators → an emulator → Version; the Library's Settings window → Version | the helper | `emulator-profile.js` |
| Choices, by kind: Graphics, Screen, Gameplay | Emulators → an emulator → Settings; the Library's Settings window → Settings | the owner's to change | `emulator-profile.js`, `emulators.json` |
| Back up, Save as preferred, Use preferred, Put back | Emulators → an emulator → Settings backups; the Library's Settings window → Files | the helper | `emulator-profile.js`, `carry.js` |

## Pokémon

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Pick a save | the foot bar's save picker | a Pokémon save carried | `pokemon/app.js` |
| Save box, Field, Bank | three panes: Box before and after, Go to a box, each ⋮ | — | `pokemon/app.js` |
| Move to the other box, Put in the field, Trade with another save, Duplicate into the bank, Release from the bank, Find a Pokémon | the foot bar | a Pokémon chosen | `pokemon/app.js` |
| A Pokémon's pane | Learn a move, Edit, Copy Showdown set, Save as a file | Edit only on a save's Pokémon | `pokemon/app.js` |
| Save | the foot bar | the game's emulator quit | `pokemon/app.js`, `pokemon/data.js` |

Pokémon drag with the pointer; ⌘, Ctrl or Shift and a press choose several.

## Settings kept in the browser and the account

In the browser: `emu-sound`. In the account, so on every Mac:
Full screen, each emulator's choices and each game's patches. A test never
changes these, and never presses Play, Download, Remove or Save: each one
acts on this Mac or on the collection.
