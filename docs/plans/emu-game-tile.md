---
type: plan
---

# Plan: Emu's game and controller tiles

## Goal

The chosen game's tile and the controllers tile in Emu's Library are
built: the game's logo in place of its name, the save as Design's dropdown, Game settings and Manual in the tile's foot, the clip
after four seconds, the version line, and a box for each controller playing
with its controller's picture, Your pick, the smaller Buttons window, and
the controllers in the console's pane. What is left:

- **Whether its saves are carried,** on the line over the foot, beside
  when the game was last played.
- **A strip of what a controller's buttons do,** while one is connected,
  in the controller's own labels.
- **The hard drive** in place of save data, for consoles that save to their
  own memory.
- **The 3DS's version,** once its updates can be read.

The code is `games/library.js`, `games/index.html`, `games/app.css`,
`games/gamepad.js` and the scan in `games/scan.js`.

## Decisions

- **The line over the foot says last played, the saves and the version,**
  such as `Played today · Saves carried · Rev 1` or `Saves on this Mac`,
  between them the game's genre, players and year.
- **No play time:** Emu keeps only when a game was last played, and the
  time played could be counted only while the Library stays open, so it
  would be wrong whenever the page is closed during a game.
- **The strip lists only what a controller does in the Library:** move, A
  to choose or play, B to go back, as `games/gamepad.js` and the Library's
  `onPad` have it; each button by the label printed on the controller in
  hand, A and B on a Nintendo or Xbox pad and ✕ and ○ on a PlayStation
  one, from `games/pads.js`'s printed names.
- **A console that saves to its own memory shows a hard drive instead of
  save data:** Wii U and Switch now, PS3 if Emu gains it. rux draws the hard
  drive at 32x32, and the console-art session brings it in, as with his
  console drawings.
- **The version line's names are in `games/versions.json`,** one line a game,
  each version number the scan reads by the name the game gives it; a
  number the list lacks shows as the file says it, such as `v786432`.
- **The newest version waits on the home server's scan,** which reads
  `games/scan.js` from the published site when it starts and keeps it as
  `match.newest`; until it does, the line says the version alone.

## Questions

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
  types reuse ScreenScraper's pictures, named in `games/emulators.json`; the
  Classic Controller has only the photo in `games/brand/originals/`, on white,
  so its box shows the plain gamepad. Suggested: rux draws it, or the photo
  is cut out.

## Tasks

- [ ] rux picks where the controller strip stands, and says go.
- [ ] Say on the line over the foot whether the game's saves are carried.
- [ ] Add the controller strip, in the connected controller's labels.
- [ ] rux draws the hard drive, 32x32, for consoles that save to their own
      memory; the console-art session reviews it and brings it into
      `games/brand/saves/hard-drive.png`, and Save shows it for those consoles.
- [ ] Show the 3DS's version line as an update console's, once its update
      can be read.
