---
type: plan
---

# Plan: A game's saves and version in Games

## Goal

Three pieces of what the Library says of the chosen game are left:

- **Whether its saves are carried,** with when the game was last played.
- **The hard drive** in place of save data, for consoles that save to their
  own memory.
- **The 3DS's version,** once its updates can be read.

The code is `games/library.js`, `games/library-view.js`,
`games/game-panel.js`, `games/app.css` and the scan in `games/scan.js`.

## Decisions

- **The Library says of a game when it was last played, whether its saves
  are carried, and its version,** the saves as `Saves carried` or `Saves on
  this Mac`. The page says when it was last played, under the game's
  description, and the side panel says the version.
- **A console that saves to its own memory shows a hard drive instead of
  save data,** beside each save in the Saves panel: Wii U and Switch now,
  PS3 if Emu gains it. rux draws the hard drive at 32x32, and the
  console-art session brings it in, as with his console drawings.
- **The version's names are in `games/versions.json`,** one line a game,
  each version number the scan reads by the name the game gives it; a
  number the list lacks shows as the file says it, such as `v786432`.
- **The newest version waits on the home server's scan,** which reads
  `games/scan.js` from the published site when it starts and keeps it as
  `match.newest`; until it does, the line says the version alone.

## Questions

- **Where do the saves' words and the version stand on the page?** The
  chosen game has one line for when it was last played, under its
  description, and its version stands only in the side panel, from About
  this copy in its options. Suggested: both join that line, such as
  `Played Dec 20 · Saves carried · Version 1.2`, and the side panel keeps
  the version.
- **Should the Problems page stop calling an older printing a problem?** It
  says `Newer: …` today for a disc or cartridge game with a later revision,
  which goes against never warning. Suggested: yes, for those consoles only.
- **How is a 3DS game's update read?** A `.3ds` file holds no update, and
  Azahar installs updates into its own memory; until then a 3DS game shows
  its printing, as a cartridge does.
- **Where does the Classic Controller's picture come from?** The other
  types reuse ScreenScraper's pictures, named in `games/emulators.json`; the
  Classic Controller has only the photo in `games/brand/originals/`, on white,
  so its box shows the plain gamepad. Suggested: rux draws it, or the photo
  is cut out.

## Tasks

- [ ] Say on the chosen game's page whether its saves are carried.
- [ ] rux draws the hard drive, 32x32, for consoles that save to their own
      memory; the console-art session reviews it and brings it into
      `games/brand/saves/hard-drive.png`, and the Saves panel shows it for
      those consoles.
- [ ] Show the 3DS's version as an update console's, once its update can
      be read.
