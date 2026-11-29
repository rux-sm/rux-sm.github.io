---
type: plan
---

# Plan: Cards on the consoles whose saves are folders

## Goal

Start a new save, and put an old one back in, on the 3DS, Wii U, Wii and
GameCube, as Save's list already does on the consoles whose save files
name their game. Today `R.carry.cardsFor` in `emu/carry.js` lets a card
move only where `emu/saves-rules.js`'s `SAYS_ORPHANS` holds the system's
way of naming a save, so these four list their saves with no moves.

## Decisions

- **A card moves where every file of a game's save is in that game's own
  folder or file, named by the game's ID, and the console's own files never
  move with it.** That is true of four consoles, as the saves Supabase
  holds show:
  - 3DS: the game's `title/00040000/<title ID>/data/` folder, and its
    `extdata/00000000/<ID>/` folder where that ID is the middle of the
    game's title ID, as `00030800`'s is `00000308`; an extra-data folder
    under `nand/` is the system's.
  - Wii U: the game's `usr/save/00050000/<title ID>/` folder; `usr/save/system/`
    is the console's account and play log.
  - Wii: the game's `title/00010000/<game code in hex>/` folder;
    `title/00000001/` is the Wii Menu's.
  - GameCube: each `.gci` file in the memory card folder whose name holds
    the game's code, such as `01-GZLE-gczelda.gci`, a game's card being all
    of its files.
- **The Switch and the Xbox keep no cards.** Ryujinx finds a save only
  through its own index in `bis/system/save/`, which a move would have to
  rewrite, and xemu keeps every save inside one hard disk image; Save's list
  goes on saying their saves are kept in the emulator.
- **Each console's rule lives in `emu/saves-rules.js`,** beside the rules
  that match a save to its game, so the Save list, the Saves page and the
  carry read one answer to which files are a game's.
- **The rest stays as cards are now:** the emulator closed while a card
  moves, a card taken out kept under `cards/<its id>/` in Supabase, never
  deleted, and marked taken out so no other Mac carries it back.

## Questions

None.

## Tasks

- [ ] Write each console's rule in `emu/saves-rules.js` and let
      `cardsFor` move cards wherever a rule says which files are a game's,
      with cases in `emu/tools/carry.test.mjs` for each console, the
      console's own files left in place.
- [ ] Take a card out and put it back in Chrome on one game of each of the
      four, checking the emulator opens the right save each time.
