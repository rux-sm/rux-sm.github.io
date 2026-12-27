---
type: plan
---

# Plan: One folder for new games

## Goal

rux drags any game into one folder on the home server, `new`, and it is in
the Library the next morning: its console worked out, converted where its
emulator needs it, named by the list and filed. A game that cannot be filed
stays in `new`, and Problems says why in one line. Adding a game by hand
today is `games/docs/emulator-setup.md`, and the server is
`games/docs/home-server.md`.

## Decisions

### What rux does

- **`new` sits at the top of the `games` share, beside `roms`,** and takes a
  file, a folder or a ZIP or 7z, because that is how a game arrives.
- **Putting a game straight into `roms/<system>/` still works,** and is the
  way in for a game rux wants there whatever the tool says of it.
- **It runs at 3 a.m. and each time the app starts,** so Restart in TrueNAS
  is still how a game gets in at once.

### What the server does

- **A new tool, `games/tools/file-new.mjs`, touches only what is in `new`.**
  No game already in the Library is moved or renamed, so no save, note or
  playlist can lose its game. Tidying the older games is
  `docs/plans/emu-just-works.md`.
- **The console is read from the file, not its name:** the ending where only
  one console uses it, and the disc's own header for an ISO, BIN or RVZ,
  which several share.
- **Each game is checked against its list before it is filed,** by
  fingerprint, else by the ID inside it, as the scan does. Xbox gains
  Redump's list, which libretro publishes as it does the others.
- **A game not on its list waits in `new`,** such as a fan translation or a
  changed copy, because a bad download looks just the same; a trusted one
  goes into `roms` by hand.
- **Switch and Wii U games are filed under the name they came with,** since
  they have no such list. A Switch update or add-on goes to `updates_dlc`.
- **PlayStation and PlayStation 2 discs become CHDs, as the organize tool
  makes them,** from code the two tools share, in `games/tools/convert.mjs`.
- **An Xbox disc becomes a game-only image, `.xiso.iso`,** because xemu
  never starts a full disc. The tool makes it itself: the same files and
  folder tables with the unused space left out, and the disc check in each
  `.xbe` switched off as extract-xiso does, since a game that has it starts
  and then stops.
- **Any other game is filed as it is.** An ISO of a GameCube or Wii game
  plays, only larger than the RVZ the others are.

### What keeps the games safe

- **Nothing is deleted or written over.** A converted original, and a ZIP
  once opened, moves to `to-delete/<system>/`, tied to its new file so
  Problems knows whose it is.
- **A new file is made in `new`, checked, then moved into `roms`,** so the
  Library never sees half a game.
- **A file still being copied is left for the next run,** known by a change
  in the last two minutes on the server's own clock, since a copy keeps its
  old date. The tool waits up to half an hour for it first.
- **The tool only adds to `roms`, each file whole,** so the scan may read
  meanwhile, and it asks for another scan when it has filed anything. The
  two keep what they know of each file in files of their own.
- **It runs in a container of its own with the games folder writable and no
  key to Supabase,** so the scan keeps its read-only view and this one can
  reach nothing else.

### What stays behind says why

- **Problems gains a kind, Waiting in new,** one row a file: not a game it
  knows, a bad or changed copy, already in the Library, a disc missing its
  other files, or a ZIP it cannot open.
- **The tool leaves its reasons in `scan-cache`, and the scan saves them,**
  in one new column of `emu_scan`.
- **An Xbox full disc put straight into `roms` is named too,** under the
  Convert kind Problems already has.

## Questions

None.

## Tasks

- [ ] Put Redump's Xbox list in the share's `lists` folder and make `new`.
- [ ] Walk rux through adding the container in TrueNAS, as
      `games/docs/filing-games.md` says, with the run that changes nothing,
      read its log together, then turn it on.
- [ ] Prove it on the server with one real game of each kind: a cartridge, a
      PlayStation disc, a full Xbox disc and a ZIP, each started in its
      emulator.
