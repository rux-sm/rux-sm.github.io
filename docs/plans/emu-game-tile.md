---
type: plan
---

# Plan: Emu's game and controller tiles

## Goal

The chosen game's tile and the controllers tile in Emu's Library are
built: the save as Design's dropdown, Manual in the game's menu, the clip
after four seconds, the version line, and a box for each controller playing
with its controller's picture, Your pick, and the smaller Buttons window.
What is left:

- **The hard drive** in place of save data, for consoles that save to their
  own memory.
- **The 3DS's version,** once its updates can be read.
- **Two tiles, not three:** the controllers join the console's tile, so
  the game's tile is wider.

The code is `emu/library.js`, `emu/index.html`, `emu/app.css` and the scan
in `emu/scan.js`.

## Decisions

- **A console that saves to its own memory shows a hard drive instead of
  save data:** Wii U and Switch now, PS3 if Emu gains it. rux draws the hard
  drive at 32x32, and the console-art session brings it in, as with his
  console drawings.
- **The version line's names are in `emu/versions.json`,** one line a game,
  each version number the scan reads by the name the game gives it; a
  number the list lacks shows as the file says it, such as `v786432`.
- **The newest version waits on the home server's scan,** which reads
  `emu/scan.js` from the published site when it starts and keeps it as
  `match.newest`; until it does, the line says the version alone.

- **The console's tile is the picker across its top, and under it the
  console's drawing and the controllers side by side, half each,** as rux
  sketched: one controller fills its half, two stack. The drawing's box
  keeps the console's Settings in its corner.
- **There are two layouts, chosen by the window's width:** where there is
  room, the console's tile with the game's tile beside it; where there is
  not, the game's tile under it, as on a phone. The games stand under both.

## Questions

- **What do three or four controllers do in their half?** Four rows of 48px
  make the tile, and so the row, taller. Suggested: they stay 48px rows and
  the row grows only then, since a smaller row would cut the names.

- **Should the Problems page stop calling an older printing a problem?** It
  says `Newer: …` today for a disc or cartridge game with a later revision,
  which goes against never warning. Suggested: yes, for those consoles only.
- **How is a 3DS game's update read?** A `.3ds` file holds no update, and
  Azahar installs updates into its own memory; until then a 3DS game shows
  its printing, as a cartridge does.
- **Where does the Classic Controller's picture come from?** The other
  types reuse ScreenScraper's pictures, named in `emu/emulators.json`; the
  Classic Controller has only the photo in `emu/brand/originals/`, on white,
  so its box shows the plain gamepad. Suggested: rux draws it, or the photo
  is cut out.

## Tasks

- [ ] rux draws the hard drive, 32x32, for consoles that save to their own
      memory; the console-art session reviews it and brings it into
      `emu/brand/saves/hard-drive.png`, and Save shows it for those consoles.
- [ ] Move the controllers into the console's tile beside its drawing, the
      game's tile beside it or under it by width, and check one, two and
      four controllers in both layouts.
- [ ] Show the 3DS's version line as an update console's, once its update
      can be read.
