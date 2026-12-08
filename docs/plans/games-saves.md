---
type: plan
---

# Plan: The save manager

## Goal

Saves, in the Library's game pane, does everything a player does with a
game's saves: keep a copy, name it, switch to it, take it back to an earlier
point, bring one in from a file and send one out, and throw one away.

## Decisions

- Each save's row gets a menu: Rename, Duplicate, Earlier copies, Download
  and Delete. The ⋮ menu's Rename this save moves there, so every save is
  renamed the same way.
- Duplicate copies a save as a new save named "<name> copy", and the save in
  use stays in use; the bytes are not sent again, since Supabase keeps a file
  once by its fingerprint.
- A save's save states stay with it, as now, so a state never loads into the
  wrong save.
- Delete takes a save that is not in use, asked first, to a bin where it
  waits 30 days and can be brought back; after that it goes for good, with
  the bytes no other save uses.
- A Pokémon save's row says its trainer, badges and party, read by the
  Pokémon page's engine.
- A save can hold a note, a line under its name that is edited in place.
- The bin and the note are two columns on `emu_cards`, shown to rux as SQL
  and applied on a yes before the work that needs them.
- Earlier copies lists the copies Supabase already keeps of a save, the five
  newest of each file, with when each was saved; bringing one back makes it a
  new save, so nothing is written over.
- Add from a file puts a save file from this Mac, such as one from a 3DS, in
  as a new save, checked by the rules that match a save to its game.
- Download gives the save's files as they are on the console's emulator.
- Each row says when the save was last played, to the minute, beside its
  save states, so two saves of one day can be told apart.
- `carry.js` gains each move, and `library.js` draws them; the Saves page
  (`saves.html`) is unchanged.

## Questions

- What empties the bin after 30 days: the server's nightly scan, or the page
  when it opens?

## Tasks

- [ ] A menu on each save's row, with Rename moved into it.
- [ ] Duplicate.
- [ ] The `emu_cards` columns for the bin and the note, applied on a yes.
- [ ] Delete to the bin, bringing a save back from it, and emptying it.
- [ ] A save's note.
- [ ] A Pokémon save's trainer, badges and party on its row.
- [ ] Earlier copies, and bringing one back as a new save.
- [ ] Add from a file, and Download.
- [ ] The time each save was last played on its row.
- [ ] Each move tried in Chrome on :8641 on a copy of a real save, the
      Mac's files checked after each, and `games/README.md` updated.
