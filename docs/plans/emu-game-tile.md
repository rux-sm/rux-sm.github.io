---
type: plan
---

# Plan: Emu's game and controller tiles

## Goal

The chosen game's tile and the controllers tile in Emu's Library are
built: the save as Design's dropdown, Manual in the game's menu, the clip
after four seconds, the version line, and a box for each controller playing
with its controller's picture, Your pick, the smaller Buttons window, and
the controllers inside the console's tile. What is left:

- **The game's logo** in place of its name, as Steam, ES-DE and Pegasus
  lay a game's own logo over its fan art.
- **One quiet line by Play,** as Steam's game page has beside its Play:
  when the game was last played and whether its saves are carried.
- **A strip of what a controller's buttons do,** while one is connected,
  in the controller's own labels.
- **The hard drive** in place of save data, for consoles that save to their
  own memory.
- **The 3DS's version,** once its updates can be read.

The code is `emu/library.js`, `emu/index.html`, `emu/app.css`,
`emu/gamepad.js` and the scan in `emu/scan.js`.

## Decisions

- **The logo is the scan's `logo` folder,** ScreenScraper's wheel art,
  which the scan keeps for all 839 games and nothing shows yet; the name
  stays the tile's heading for a screen reader, and shows as text where a
  game has no logo or it does not load.
- **The line by Play says last played and the saves,** such as `Played
  today · Saves carried` or `Saves on this Mac`, and the facts line keeps
  genre and players only, so nothing is said twice.
- **No play time:** Emu keeps only when a game was last played, and the
  time played could be counted only while the Library stays open, so it
  would be wrong whenever the page is closed during a game.
- **The strip lists only what a controller does in the Library:** move, A
  to choose or play, B to go back, as `emu/gamepad.js` and the Library's
  `onPad` have it; each button by the label printed on the controller in
  hand, A and B on a Nintendo or Xbox pad and ✕ and ○ on a PlayStation
  one, from `emu/pads.js`'s printed names.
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

## Questions

- **How big is the logo?** Option A stands it in the name's row, 48px
  tall; option B gives it two rows, 96px, and the tile grows by a row.
- **Where does the line by Play stand?** Option A under Save and Play
  across the tile, which grows by a line; option B over Play, in the room
  above it, so the tile keeps its height.
- **Where does the controller strip stand?** Option A along the window's
  foot in Design's `frame-bar`, the Library a little shorter for it; option
  B at the foot of the console's tile, where the strip of words is.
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

- [ ] rux picks the logo's size, where the line by Play stands and where
      the controller strip stands, and says go.
- [ ] Show the game's logo in place of its name, the name where none loads.
- [ ] Add the line by Play, and take last played out of the facts.
- [ ] Add the controller strip, in the connected controller's labels.
- [ ] rux draws the hard drive, 32x32, for consoles that save to their own
      memory; the console-art session reviews it and brings it into
      `emu/brand/saves/hard-drive.png`, and Save shows it for those consoles.
- [ ] Show the 3DS's version line as an update console's, once its update
      can be read.
