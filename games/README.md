# Emu

The game collection on rux's home server: every game, which version it
is, and what needs fixing — one app on [design](../design/), served at
**ruxio.net/games/**.

The repository root's `AGENTS.md` is the policy, and the
`emu-` plans in `docs/plans/` are what is still to build.

## What it is

`index.html` is the Library, one layout on every window, drawn by `library-view.js` from what `library.js` hands it: the account's playlists and the consoles in a rail, a panel at the left, and beside it the games' panel: the chosen game over its fan art, with Play or Download, Saves, the controller's status and its options; and under it the chosen console's or playlist's games as one row of covers that scrolls sideways, the ones the server keeps in Supabase. It stands under the site's header for the pointer and the keyboard, and fills the window for a controller, which moves all of it; `docs/feature-map.md` says where each part is, what it needs and which button reaches it. The page opens on the top console's first game, or on the game a link names, and a console chosen again comes back to the game last chosen on it while the page is open.
A playlist holds games of any console, each cover in its own console's box shape; it has a name, a line of words, and a picture, its first game's until a game's options give it that game's or its own options upload one from this Mac, kept in the collection under the playlist's id. A game says when it was last played and for how long in all, which the page counts while the helper says the game is playing and keeps in the game's notes. Its saves are cards: Start a new save puts the one in away and an old one goes back in, on every console but the Switch and Xbox, and the copy that did not play where two Macs both changed a save is one of them; a save says when it was last played, to the minute, its note, and a Pokémon game's trainer, badges and party, and one deleted waits in a bin for 30 days, the one in use put away first so the game starts a new save.
A controller keeps its place in an order with the account, the same on every console and Mac, First to Fourth, and the controllers that are on play as players 1, 2, 3 in that order with no gaps, a controller with no place after the rest; each keeps its buttons for each console, whichever player it is, set in its map and written before each Play. One new to the account is kept at once, saying New; Set up first asks which controller it is where another model looks the same to Chrome, as an 8BitDo in Switch mode looks like a Pro Controller, giving it a row of its own by its serial, then asks for each button in turn and keeps which button Chrome numbers for each, so Games reads every controller of that model by them; a wireless controller's battery is read by the helper. Buttons opens a controller's map: a photo of the console's own controller, whose buttons light as the controller's are pressed, over the controller's own buttons and what each does; on the GameCube and Wii it also holds the game's Controller type, such as Game Boy Advance for Four Swords or the Classic Controller, kept with its notes, which Play sets up in Dolphin's file for that game.
Play stops where no controller is on, with Try again or Play anyway, since an emulator finds its controllers only as the game opens, and on one that needs a fix, with Fix it or Play anyway, and for the NES, SNES and PS2 with two controllers on, and the PS1 when one has no serial, asks for every controller after player 1's to be turned off before the game opens and on again once it has. Every game opens full screen or in a window as the account keeps it, Play setting the emulator's own setting or start option to match. While a game plays the page names it with Stop, found again when the page opens, and the controllers move nothing in Games; removing a console stops its game first. Without Rux Emu Helper, as on the phone, a game has only its options;
a Mac at a desk is told over them that the helper is not running, with Start, then a line to copy into Terminal that installs it, or the setting to change where Chrome keeps the page from it, and one running a helper older than the site needs is told so there, with the same line, or that Supabase holds none new enough yet. `collection.html` is the
same games as a table, with a filter per system and per status; on a Mac it marks
each game this Mac holds, and On this Mac lists only those, each with Remove, over
how much room is free. A game's status is its worst problem, as Problems lists them,
or Good. A game opens in a side panel, `game-panel.js`: what this Mac can do with
it, `this-mac.js`, which is Play, Download to this Mac with its progress and Remove
from this Mac; then its saves, rux's notes, and in a fold its region, version and format, each file's header and
fingerprints and a Switch game's add-ons. Search, `search.js`,
finds any game by title and chooses it on the Library, ⌘K too; it sits in each page's
header with the pages' menu.

`problems.html` lists every game that needs a look, under one heading per
kind, worst first: a missing disc or track, a copy not on the list, a bad
header, an encrypted 3DS copy, a game to convert or rename, the newest
revision or update when the server holds an older one, a converted game's
original still in the server's to-delete folder, a BIOS file an emulator
needs, and a save whose game is not on the server. It says when that folder is
safe to empty: when every game converted from what is in it is marked as playing.

`saves.html` shows where the copies stand, the server's last scan and its daily copy of Supabase; then every save by system, on the
server, on a Mac or carried through Supabase, each with its kind, dates and how to restore it, and rux's note on a server's or a Mac's.

`pokemon/` is the Pokémon page, a section in its own folder under GPL 3: the carried saves of the main Pokémon games and the account's banks, a box of each beside the open save's trainer, and the chosen Pokémon with a warning where the games would not accept it. Pokémon are dragged between them, alone or chosen together, swapped, duplicated into the bank or released from it; boxes and banks are named, added and swapped whole; Find looks through every save and bank by name or move. Trade swaps a Pokémon with another save, or trades one from the bank into the save, each evolving as the games evolve it, once a trade between those games is proved. Edit, in the right pane, changes a save's Pokémon, which the pane also copies as a Showdown set or keeps as a file; a save box's options open its bag, trainer and Pokédex, and put in an event gift, a Showdown set or a Pokémon file. Save writes the save, its old copy kept as a card, then the bank. PKHeX's engine in `pokemon/engine/` reads and writes the saves, built by `tools/build-pokemon.mjs`; `pokemon/data.js` is the bank in Supabase.

`status.html` says what is done and what is left, and saves this Mac each time it
opens: its report and any save it keeps itself. For the collection: each BIOS a
system with games needs and each emulator's installer, which Supabase holds,
whether its project has a newer one out, and saves on the server still in a
folder from before each emulator had its own. For this Mac live from the
helper, and each other as it was last saved, folded shut below it until
opened: each emulator saving into its own folder, and each retired app in `emulators.json` still there or still holding
files. Installing an app is what says a Mac plays with it, so one not
installed is grey, and red only when its old folder still holds saves. An
emulator whose systems have no games is not needed yet.

`emulators.html` shows one profile per emulator from `emulators.json`, each a fold Status links
to: the version Supabase holds and each Mac's, with Install on this Mac or Install in its place, and Remove from this Mac; each file
it needs; every kind of file it writes with the setting that moves it; its choices by kind, Graphics, Screen and Gameplay, the settings the account keeps and every
Mac takes before Play, such as Gopher64's resolution; the settings to have, with backups to put back and a preferred set; and what is worth knowing. The Library's window shows the same in lines of one shape, without the technical lists. `docs/emulator-setup.md`
is how each is set up on a Mac, `docs/home-server.md` how the home server sends a game, and
`docs/drawing-consoles.md` how a console is drawn in pixels, in `brand/consoles/`, which the Library's consoles show. `docs/controller-settings.md` is where each emulator keeps its controller's buttons, which the controller map reads. `brand/controllers/`
holds each system's controller, named as its console is; no page shows it. A system's logo
goes in a `logos` folder beside it, which holds none yet. `brand/saves/` holds each kind of save, named for the word a console calls its save, which Save's field and list show beside each save. Sprites writes all four folders from its library, with Write to checkout. `brand/originals/` holds a photo of each console's own controller from Wikimedia Commons, which `pads.js` credits and marks each button on.
`brand/marks.svg` holds each console's wordmark in one colour, which the Library shows over its games. `brand/wordmarks/` holds a console's wordmark in its own colours, its black lettering drawn in the text colour, the NES's and SNES's by their main word alone, the Game Boy Color's and Advance's on one line with COLOR and ADVANCE grown into the 3DS logo's width, and where a drawing in solid white needs other lines, as the N64's cube does, both drawings, each marked by `data-mark`; the Library shows them in the text colour, over the console's games and small in the row under them, each file's box fitting its drawing, with a fifth of its height as room over and under the logos that are letters alone, so every logo stands one height, the height at which the longest is 40rem wide; every console has one.
`brand/buttons/` holds each console's own buttons by name, such as `brand/buttons/nes/a.png`, which the controller map shows beside what each control does, and `brand/screenscraper/` each console's photo and its controller's; `tools/fetch-consoles.mjs` writes both from ScreenScraper, run by hand.

## The scan

    CACHE=/cache SUPABASE_KEY=<secret key> node games/tools/scan-roms.mjs /games --save

`tools/scan-roms.mjs` is the home server's nightly scan, as `docs/home-server.md`
runs it. It runs `scan.js`, which reads every game in the server's roms folder
and the BIOS in its bios folder, and saves the scan to Supabase: every game and
save, leaving rux's notes, moving the notes of a game the organize tool renamed and its place in every playlist,
removing what is no longer there, and each BIOS, key, firmware and installer Supabase lacks.
It deletes the saves 30 days in the Library's bin, with their files and the bytes no other file has. It keeps each game's pictures, covers, screenshots, logo, fan art, manual and clip,
rux's own from the games folder's folder of that name or fetched once from ScreenScraper, else
libretro, and puts them in Supabase. Each game `emu_info` lacks it looks up the same way for its
year, genre, developer, publisher, players and description. It
keeps its fingerprints, the scan and the fetched pictures in its cache folder and
never writes beside the games. Each save is matched to its game the way its
emulator names it, by file name, title ID, disc ID or serial, as
`emulators.json` says for each system. The first scan fingerprints every file;
the next reads only files that are new or changed. Key files among the BIOS are
listed by name and never read.

When the games folder holds a lists folder, every game is matched against the
No-Intro and Redump lists as libretro publishes them, every Switch game
against titledb's versions list, and every Wii U game against WiiUBrew's title
database, its raw page saved there as wiiu-titles.txt,
`https://wiiubrew.org/w/index.php?title=Title_database&action=raw`; `scan.js`
says how. A CHD is matched by the
tracks inside it, which the organize tool keeps when it makes the CHD, or
chdman extracts once.

    CACHE=<the scan's cache> node games/tools/organize-roms.mjs <games folder>          what it would do
    CACHE=<the scan's cache> node games/tools/organize-roms.mjs <games folder> --yes    do it

`tools/file-new.mjs`, called the same way, files what is in the server's `new` folder
each night, and Problems says why any waits. `tools/organize-roms.mjs` does the same for
games already in the roms folder, keeping each rename in the scan's cache. Both make
PlayStation discs CHDs and Xbox full discs game-only images with `tools/convert.mjs`, add
a playlist to a game on several discs, give each file its list name, touch only games on
the list, and move originals to the to-delete folder instead of deleting them. Each runs
in a container of its own on the server, as `docs/filing-games.md` says.

    node games/tools/build-helper.mjs <the server's games folder, over its share>

`tools/build-helper.mjs` builds Rux Emu Helper from `helper/main.swift` and zips it into
the server's emulators folder, where the nightly scan puts it in Supabase for Status to
offer. A commit that raises `let version` in `helper/main.swift` runs it by itself, from
`.githooks/post-commit`, onto the share `git config emu.share` names, and says so when the
share is not connected. The menu bar helper answers only the Rux Emu site, on `127.0.0.1:47647`, with the
calls `helper/main.swift` lists: Play, from this Mac's library only; this Mac as it stands
with the saves it keeps itself; an emulator installed from Supabase with a receipt of its
version, and its settings read and written; and the library, `~/Emulation/roms/`, a game
downloaded into it from the home server or removed. The app carries its own
`emulators.json`, so a change to it reaches the Macs only with a new version.

A new Mac gets the helper from the Library or Status, signed in: Start, then Copy install line, pasted into Terminal. So does a Mac whose helper is older than `NEEDS` in `helper.js`, the oldest that takes links from the collection, since it cannot update itself. The line fetches the helper's zip from Supabase by a link good for ten minutes, checks it, puts it in Applications and opens it.
macOS holds back an app a browser downloaded until it is allowed in System Settings, Privacy & Security, and not one Terminal fetched, because the helper's certificate is a free one Apple does not vouch for.

## How it works

`emu_games`, `emu_saves` and `emu_scan` hold the last scan saved, `emu_scan` also when the server's copy last finished, `emu_macs` how each Mac
stood, `emu_notes` rux's marks and notes, with when each game was last played, how often and for how long, `emu_cards` each save's name as a card, its note and when it went to the bin, `emu_playlists` and `emu_playlist_games` each account's playlists and their games, `emu_controllers` the names rux gives controllers, `emu_info` each game's facts and description as the scan looked them up, and the `emu-backups` bucket each account's gathered Mac saves, under its id, `<account>/macs/<Mac>/<date>/`, beside the owner's old backup zips.
`emu_files` lists each copy of each file the `emu-collection` bucket holds, its bytes there
under its SHA-1 and its newest copy in the view `emu_files_now`: the BIOS, keys, firmware
and installers every Mac is given, each game's cover, and the last five copies of each Mac's settings for an
emulator and of its preferred set. Only the owner reads them, and `docs/database-access.md`
is the rule. Nothing from the collection is ever written here, because this repository is
public.

| | |
| :--- | :--- |
| `data.js` | the reads and writes |
| `emulators.json` | each system's emulator, why, how it names a save, what it needs, how it opens a game and its controller types, each with its picture; and each emulator's profile: where it keeps saves on a Mac, every other file it writes by class, the settings to have and its notes; the scan and the helper read it too |
| `versions.json` | each Wii U and Switch game's version numbers by the names the game gives them, one line a game, kept by hand for the Library's version line and the update Problems names |
| `helper/main.swift` | Rux Emu Helper, the menu bar app the site asks to play a game, read this Mac, install an emulator, read and write its settings, and download a game to this Mac or remove it |
| `scan.js` | the scan, for the server's nightly run |
| `saves-rules.js` | which game a save belongs to, for the scan and the Saves page alike |
| `app.js` | the systems, each one's preferred format, what each emulator needs, a game's problems and status, sizes and dates |
| `game-panel.js`, `this-mac.js`, `carry.js`, `helper.js`, `gamepad.js` | one game in the side panel; its Play, Download and Remove on this Mac; its emulator's saves carried between this Mac and Supabase around Play; asking Rux Emu Helper to play, download and read this Mac; a controller as moves |
| `library.js`, `collection.js`, `problems.js`, `saves.js`, `status.js`, `emulators.js` | each page's own behaviour; `library-view.js` draws the Library from what `library.js` hands it, for a controller, the keyboard and a pointer; `emulator-profile.js` is one emulator's profile, for the Emulators page and the Library's Settings window |
| `patches.js`, `patches.json` | a game's widescreen and frame-rate patches as its emulator lists them, the ones shown and recommended, written before Play |
| `search.js` | Search, in every page's header |
| `app.css` | the Library's layout and covers, the Pokémon page's panes, the controller map, and the other pages' filters, rows and side panel, under `games-` |
| `overrides.css` | the side panel hidden when closed and full width on a phone; a search result as a row, not a link |

The local preview on :8640 has no log-in and reads nothing; use the cloud
preview on :8641 or the published site.

## Check

    npm run check        from the repository root
