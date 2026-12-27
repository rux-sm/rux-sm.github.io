---
type: how-to
---

# Setting up the emulators on a Mac

Each system has one standalone emulator, the most accurate for it, which
keeps its saves as plain files, with Emu's Library in place of a front end
such as RetroArch. Each one's reason, what it needs and what is worth
knowing about it are on the Emulators page, from `games/emulators.json`. Emu
sets each emulator's folders, BIOS and settings itself and carries its saves
through Supabase, so a Mac needs only the steps below. `<share>` is the home
server's `games` share, such as `/Volumes/games`.

## Setting up a new Mac

1. Sign in at ruxio.net/games, open Status, download Rux Emu Helper,
   unzip it, drag it into Applications and open it. Its game controller
   appears in the menu bar, and it starts at each log-in.
2. Allow it once: macOS asks to open it, Chrome asks whether the site may
   reach this Mac.
3. Give it Full Disk Access, which Gopher64's sandboxed folder needs: System
   Settings, Privacy & Security, Full Disk Access, **+**, Rux Emu Helper from
   Applications, turned on.
4. On Status, press **Set up this Mac**. It installs each emulator whose
   systems have games, then starts each from its settings with its BIOS,
   keys, firmware and saves. A Mac starts from the preferred settings, or
   from its own where it kept some before.
5. PCSX2's Mac build is for Intel: let macOS install Rosetta when it asks.
6. Download a game from the Library and press Play.

Set up this Mac shows while an emulator is missing, older than the
installer Supabase holds, or never opened on the Mac.

The helper is signed with the free Rux Emu Helper certificate, so a newer
build keeps every permission given, and Update on Status puts a newer one in
place. `games/tools/build-helper.mjs` builds it only on a Mac whose keychain
holds that certificate; to build on another, export it from Keychain Access
as a `.p12` file and import it there.

## Adding games, BIOS and installers

1. Drag a game into `<share>/new/`: a file, a folder, or a ZIP or 7z, with
   every disc of a set together. The server files it that night, converted
   and named, as `games/docs/filing-games.md` says. A game that is on no list
   and still wanted, such as a fan translation, goes into
   `<share>/roms/<system>/` by hand. A BIOS, key or firmware
   file goes into `<share>/bios/<system>/`. Keep one copy of a game, the USA
   release at its latest revision; Problems lists any other as an extra
   copy, which no tool removes.
2. For each emulator's newest installer, run the kit from a Mac with the
   share connected, `node games/tools/build-kit.mjs <share>`, read what it
   would get, then run it again with `--yes`. It downloads from each
   emulator's own releases, at the address `mac` gives in
   `games/emulators.json`, into `<share>/emulators/` in place of the older
   one. Cemu's build is put there by hand, from its own site, with its
   version in its name, as `Cemu-b487cb7-macOS.zip`.
3. The server's nightly scan, which `games/docs/home-server.md` sets up, puts
   them in Supabase by the next morning, with each new game's cover.
4. The next morning, open Problems for a game left waiting in `new`, or
   anything the scan found wrong with one, and Rux's Server for its cover.
5. For a game that shows its title in place of a cover, put a picture at
   `<share>/art/<system>/<title>.png`, or `.jpg` or `.webp`, named as the
   Collection names the game; the next scan takes it. A picture put there
   for a game that has a cover takes that cover's place. Every other
   picture goes the same way in its own folder, as `games/scan-save.js` lists
   them, such as `<share>/shot/<system>/` or `<share>/fanart/<system>/`, a
   manual as `.pdf` and a clip as `.mp4`.

Each Mac takes a new BIOS or installer on its next Play or Set up this Mac.

## Steps an emulator still needs

- **Ryujinx's firmware** goes in as Ryujinx installed it: on one Mac, Tools,
  Install Firmware from the zip in `<share>/bios/switch/`, then copy that
  Mac's `~/Library/Application Support/Ryujinx/bis/system/Contents/registered`
  to `<share>/bios/switch/Contents/`; the nightly scan takes it. Its keys go in
  `<share>/bios/switch/` as `prod.keys` and `title.keys`.
- **A Wii U game** plays as one `.wua` file holding the game, its update and
  its add-on: make it in Cemu's Tools, Title Manager, with all three there.

## Playing

Holding **+** and pressing **−** on a controller quits the emulator in
front, the same in every one, as ⌘Q would. Saves are carried to Supabase when
the emulator quits; the Saves page lists every save by its game.

A save on the share that the Saves page says matches no game sits in a
folder not named for a system. Move it into `<share>/saves/<system>/`, the
folder of its emulator's first system; the nightly scan takes it.

## Removing an emulator from a Mac

On the Emulators page, open the emulator and press **Remove from this
Mac**. It says first what goes and how much of it Supabase keeps no copy
of, such as caches. Remove keeps its saves and this Mac's settings in
Supabase, checks they are there, then moves the app and every folder it
keeps to the Trash. Installing it again and playing brings this Mac's
settings, its BIOS and its saves back as they were.

## Checking a Mac

With the helper running, Status shows this Mac live: what is installed,
where each emulator saves, and each retired app still there or still holding
files, and saves it each time it opens for every other Mac to see. Where an
emulator's folder is not found, correct its `macSaves` entry in
`games/emulators.json`, raise `let version` in `games/helper/main.swift` and
commit, which builds the helper into the server's emulators folder, as
`games/README.md` says; after the nightly scan, **Update** in Status' Rux Emu Helper
row installs it.
