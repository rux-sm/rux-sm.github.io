---
type: plan
---

# Plan: Emu's game and controller tiles

## Goal

The chosen game's tile and the controllers tile in Emu's Library are
built: the save as Design's dropdown, Manual in the game's menu, the clip
after four seconds, the version line, and a box for each controller playing
with its controller's picture. What is left:

- **Your pick:** a disc or cartridge game's printing marked as the one rux
  wants, shown as `v1.40 · your pick`.
- **The hard drive** in place of save data, for consoles that save to their
  own memory.
- **The Buttons window** a controller's box opens, smaller and in one view.
- **The 3DS's version,** once its updates can be read.

The code is `emu/library.js`, `emu/index.html`, `emu/app.css`,
`emu/overrides.css`, `emu/pads.js` (`showOriginal`), and the scan in
`emu/scan.js`.

## Decisions

- **Your pick is a `pick` mark in `emu_notes`,** beside Favourite and
  Finished, ticked from the game's menu as Your pick, meaning the copy on
  the server is the printing rux wants; it needs one new column.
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
- **The Buttons window is Carbon's medium modal, not its large one,** with
  the photo scaled down and the back buttons in a fold of their own beside
  Name and model, so the window fits without scrolling.

## Questions

- **How is the Buttons window laid out?** Option 1 stacks the photo, Set up
  and the diagram, and scrolls a little on a short window; option 2 puts
  the photo beside Set up and fits.
- **May the `pick` column be added to `emu_notes`?** It is one boolean,
  false for every game until rux ticks one.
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
      `emu/brand/saves/hard-drive.png`.
- [ ] Add the `pick` column on rux's yes, Your pick in the game's menu, and
      `· your pick` on the version line.
- [ ] Make the Buttons window the medium modal, its photo smaller and its
      back buttons folded, and check it with the 8BitDo on the 3DS.
- [ ] Rename the two saves Supabase still calls Card 1 to Save 1, on rux's
      yes, since new saves are named Save.
