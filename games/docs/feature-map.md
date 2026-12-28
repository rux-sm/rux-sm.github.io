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
on a phone or iPad, the Library is the consoles, the wall and the side
panel; the strip, the game's pane, the emulator's Settings, the game menu, drag,
gamepad and sound are gone. *Owner* is an account flag
(`app_metadata.owner`); Problems, Favorite, Finished, patches and the
emulators' choices are the owner's. Files are in `games/`.

## Pages

The ☰ side nav holds the pages in this order; the header holds Search
games (⌘K) on every page. A game it finds is chosen in the Library: in
place on the Library's own page, on its console's wall, and by its link
from any other page.

| Nav label | Page | Reads | Files |
| :--- | :--- | :--- | :--- |
| Library | `index.html` | `?game=<system>/<title>`, `&details` | `library.js`, `game-panel.js`, `tv.js` |
| Pokémon | `pokemon/index.html` | — | `pokemon/app.js`, `pokemon/data.js` |
| Collection | `collection.html` | `#on-this-mac` | `collection.js` |
| Problems | `problems.html` | the owner's; hidden from the nav for anyone else | `problems.js` |
| Status | `status.html` | — | `status.js`, `helper.js` |
| Saves | `saves.html` | `?save=<system>/<name>` | `saves.js` |
| Emulators | `emulators.html` | `#<emulator>` | `emulators.js` |

## The Library

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Consoles, Handhelds | the left pane; a faded one is not set up | — | `library.js` |
| Library panel | under 56rem, the tile over the games naming the chosen console or playlist; the consoles and playlists open from the left | — | `library.js`, `index.html` |
| Playlists, New playlist | the left pane | adding a game is the game menu's | `library.js` |
| Show: All, Installed, Favorites | the wall's head; one with no games says how one gets there | Installed needs the helper | `library.js` |
| Sort | the wall's head: A to Z, Last played, Most played, Year, Playlist order | — | `library.js` |
| Library in one layout | Games opens in it; from the three panes, the button before Sort in the wall's head. It stands under the site's header while the pointer or the keyboard is in use, and fills the window, over the header, while a controller is. One page: the playlists, New playlist and the consoles in a row across the top; under it the chosen game over its fan art, with its facts, logo and description, its screenshot and then its clip, Play or Download, Saves and the controller's status; and under the game the wall, the chosen console's or playlist's games in rows of covers, in Sort's order, under its head: its name, how many, and at its end Play next in a playlist, Set up where the console is not set up, Show's three, Sort, which says the order and turns to the next when pressed, the emulator's settings, which open its window, and over a playlist its ⋮, which opens the playlist's options in the panel at the right: Rename and its line of words, each typed as a save's name is, its picture, chosen in this Mac's file window, Remove the picture where it has one, and Delete, which asks first with Keep it chosen; a playlist's line of words stands under its name. The page scrolls, by the wheel or the right stick, and past the game a band under the top row stands for it, with its cover, its logo, its facts and the same three actions. The arrows choose a cover and the page scrolls so it shows; a press on a cover chooses it where the page stands and two play or download it, and a cover held by the mouse and let go on its own console in the top row plays, or downloads and then plays, and on another cover of its playlist takes its place, a word under the pointer saying which or why not. Up from the first row goes to the wall's head, where left and right move over its parts and A presses one, and up again to the top row, where left and right move over the playlists and consoles and A chooses one, and on New playlist opens a panel at the right where its name is typed as a save's is, kept by Return or Start and dropped by Esc or B; down goes back a row and B to the covers. A trigger chooses the console before or after, a bumper the next letter, or three rows on where the wall is not A to Z, the left stick pressed in turns Show, Select makes a favorite, A plays or downloads, a bar filling along the cover, and on a game that is coming asks before it stops; Play shows its steps over the game's title screen, its questions answered by left, right and A, and while the game plays the screen says so, how to quit, and Stop; once it quits the controller moves the screen again at once, the buttons held to quit it counting as no press; a move makes the Library's click, and one that goes back its thud, where Sound is on; X opens the game's saves in a panel at the right, the one in use marked and Start a new save first, then Add a save from a file, which opens this Mac's file window, and the saves in the bin with the day each goes: up and down choose, A on a save offers Use this save, Rename and its note, each a field under the save where Return keeps what was typed and Esc puts it back, and where a controller has keys under the field, A to Z, 0 to 9, Shift, Space, Delete and Keep, A typing the one the stick is on, X taking a letter off, Y a space, Start keeping it and B putting it back, Duplicate, Earlier copies, a list by when each was saved where A brings one back as a new save, Download and Delete, which asks first with Keep it chosen, A on one in the bin offers Bring back, and B or X closes it; Start, the ⋮ button beside the three actions or a right-click on a cover opens the game's options in a panel at the right, a row each with a box ticked while it is on: its patches, Favorite, Finished, About this copy, which opens the side panel, Manual, greyed where the game has none, each of the account's playlists, Sound, Full screen and Remove from this Mac, which asks first with Keep it chosen; up and down choose, A presses, and B or Start closes it; Y, or the controller's status, opens the controllers in a panel at the right, under the game's console: every controller kept, on or off, with its place, the player it plays as, its battery, and Ready, New, or Needs a fix and why; up and down choose, A on one offers Buttons, which opens its map, Fix it where it needs one, Set up, which asks for each button in turn in its window, a press taken as the button is let go and any button held a second passing one the controller lacks, A on Done keeping what it learnt and B dropping it, Rename, typed as a save's name is, First to Fourth, the place it has ticked, and Same as another or Its own controller, and B or Y closes it; the right stick pressed in opens Search with its keys under the field, as large as the layout, and a game found there is chosen as the page is read again; and B goes to the wall's top from a lower row and from there to the three panes, which hold what this layout lacks yet; a link to a game's details opens the three panes. The keyboard: arrows, Return, Esc, Q and E, [ and ], S, F, X, Y, M. A controller or the keyboard brings the hints at the foot and a key on each button, each hint pressed as its button is; the pointer takes them away, gives each panel a Close at its corner, and leaves Old layout at the foot, which goes to the three panes | Play, Download, Saves and the controllers need the helper, and a Mac without one is told so over the game's buttons, with Start; a window under 56rem has no screen beside the game, and one under 42rem three covers across; Favorite is the owner's | `tv.js`, `library.js`, `gamepad.js`; `helper/main.swift` puts the browser in front again |
| Set up, and the emulator's Settings | the wall's head: Settings, the gear at its end, not over a playlist; Set up beside Show for a console not set up, or Setting up… or Removing… in its place | the helper | `library.js`, `this-mac.js` |
| Emulator's Settings window | the gear in the wall's head; tabs Settings, Version (Install, Remove), Files (Console saves, the console's memory cards, backups, files it needs, Every file it writes) and About; drag its head, size its corner; under 56rem the gear opens the Emulators page | the helper | `library.js`, `emulator-profile.js` |
| The playlist's ⋮ | Rename, words, picture, Delete | a playlist chosen | `library.js` |
| Play next | the wall's head | a playlist and the helper | `library.js` |
| A cover | press to choose it, or open the side panel without a helper; right-click for the game menu | the menu needs the helper | `library.js` |
| Drag a cover | onto its console to play or download, or within a playlist to order it | the helper; a mouse | `library.js` |
| The game's pane | right: Favorite and Game settings ⋮ over the art and clip, the logo, Play, Saves and Manual, About, More; the game's name in words once the pane has scrolled, or where the game has no logo | the helper | `library.js` |
| The strip | the foot of the right pane, under the game's pane or Saves: Update the helper, Needs sync, Home server not answering | the helper | `library.js`, `helper.js` |
| Play, Download <size> | the game's pane, under the game's logo, with what stands in its way under it; also Set up, Update the helper, Resume download, Try again, or what it is doing, such as Starting… | the helper; a sign-in to download | `library.js`, `helper.js`, `this-mac.js` |
| Controller panel | the foot of the game's pane, only while a controller is on: up to four in one row, each its drawing, lit by each press, then Player 1 over Ready, Fix or New, which gives way for a moment to what a press is on the console, and a battery under 20% its icon; a controller opens its map | the helper; a pad button pressed; setup needs helper 37 | `library.js`, `pads.js`, `gamepad.js`, `brand/controllers/` |
| The Controllers view | the game's pane, from Game settings ⋮ → Controllers or a controller's Y: every controller kept, on or off, its place and the player it plays as; one on opens its map, which the button that goes back closes once it is held; its ⋮ Buttons, Set up, Rename, First to Fourth, and Same as another or Its own controller; Set up asks which controller it is where two models look alike, then for each button in turn, any button held a second passing one it lacks | the helper to open a map; the owner for the ⋮ | `library.js` |
| Saves | the game's pane, the first icon beside Play: Start a new save, Add a save from a file; a save's row or ⋮: Use this save, Rename, Add a note, Duplicate, Earlier copies, Download, Delete | the helper; a console whose saves can move | `library.js`, `saves-rules.js` |
| Manual | the game's pane, the second icon beside Play; a window over the Library: drag its head, size its corner, Open in a new tab | a game with a manual | `library.js` |
| Game settings ⋮ | the game's pane, beside Favorite: patches, Favorite, Finished, About this copy, In a playlist, Controllers, Sound, Full screen, Remove from this Mac | patches, Favorite, Finished and Full screen are the owner's | `library.js`, `patches.js` |
| Game's pane over the wall | choosing a game opens it, its ✕ closes it | a window under 65.25rem wide, where the pane does not show beside the wall | `library.js` |
| Side panel | a cover without a helper, More, About this copy, or `?game=&details` | Your notes are the owner's | `game-panel.js` |
| Starting checklist | after Play: controllers, saves, setup, opening | the helper | `library.js`, `this-mac.js` |

A controller, while the helper runs, and the arrow keys move the focus,
its ring always showing, through three areas: the consoles, the wall
with its row, and the game's pane. Past an area's edge the
focus goes to the chosen console, the chosen game's cover, or the pane's
last place, else Play. A presses,
Enter too, and on the chosen game's cover plays it; B closes what is open or
goes back to that cover; Start plays. A bumper jumps to the area on its
side and a trigger chooses the console before or after. The right stick
scrolls what the focus is in, faster the further it leans. X opens the
chosen game's Saves and Y the Controllers, each closing its own again; the
left stick pressed in goes to Show, and Select toggles Favorite. While a
controller is in use, hints over the wall's foot show what A, B, X, Y and
the left stick do there, drawn as that controller prints them. A console comes back to the game last chosen
on it. The right stick pressed in opens Search with a keyboard of A to Z
and 0 to 9 under its field. In a menu, a window or the side panel
the moves stay inside it until B.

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

In the browser: `emu-sound`, `emu-game-pane` and the skeleton's
`emu-box`, `emu-lists`, `emu-about` and `emu-foot`. In the account, so on every Mac:
Full screen, each emulator's choices and each game's patches. A test never
changes these, and never presses Play, Download, Remove or Save: each one
acts on this Mac or on the collection.
