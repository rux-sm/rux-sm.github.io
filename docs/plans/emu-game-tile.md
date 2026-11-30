---
type: plan
---

# Plan: Emu's game and controller tiles

## Goal

The chosen game's tile in Emu's Library says more and moves a little, with
no new buttons on it, and the controllers tile shows what is being played
with:

- **Save** becomes a tile like the console picker: the save's name and its
  kind of save in pixels, opening the same raised, connected list.
- **Manual** opens the game's ScreenScraper manual, a PDF, full screen, from
  the game's menu.
- **Clip** plays the game's gameplay video, muted, behind the tile after a
  few seconds on a game, in place of the fan art.
- **Version** joins the facts: on a console that downloads updates, whether
  the copy is the newest; on a disc or cartridge console, which printing it
  is, never a warning.
- **The controllers tile** shows only the controllers connected, each with
  a picture of the controller the game is played with, such as the 3DS
  itself or the Wii Remote: one fills the tile, two or more stack.
- **The Buttons window** a row opens is smaller and fits in one view.

The code is `emu/library.js` (the tile, `pickOf`, `popRow`, `fillSave`,
`padSlot`, `openPadMap`), `emu/index.html`, `emu/app.css`, `emu/app.js`
(`backdrop`, `media`), `emu/pads.js` (`showOriginal`), and the scan in
`emu/scan.js`, `emu/scan-save.js` and `emu/tools/scan-roms.mjs`. Which
controller type a game is played with is `docs/plans/emu-controller-types.md`.

## Decisions

- **The save tile is Design's inline dropdown, as the console picker is,**
  so the shut field and its open list are one raised surface and the two
  tiles look alike; `pickOf` and the `emu-pick` and `emu-pop` parts go.
- **A save is called by rux's name for it, else Save 1, Save 2, Save 3,** in
  the order the saves were first made, with when it was saved beside it.
  The list holds every save, the one in use ticked, then Start a new save.
- **Each save shows its console's kind of save in pixels,** from
  `emu/brand/saves/`: cartridge-save, memory-card or save-data, by the
  console's `saveWord` in `emu/emulators.json`.
- **A console that saves to its own memory shows a hard drive instead of
  save data:** Wii U and Switch now, PS3 if Emu gains it. rux draws the hard
  drive at 32x32, and the console-art session brings it in, as with his
  console drawings.
- **Manual is an item in the game's menu, shown only where the scan kept
  one,** and opens the PDF filling the window, closed by Escape or Close.
- **The clip waits on a game, then fades in over the fan art, muted and
  looping,** and stops the moment another game is chosen or the window is
  hidden. The fade is Carbon's productive entrance, `fast-02` (110ms), and
  under reduced motion the clip never plays: the fan art stays.
- **The clip is fetched only when it is about to play,** so passing over
  games downloads nothing.
- **The version line is grey when the copy is the newest and the warning
  colour when it is not,** written `Version 1.5.0 · newest` or
  `Version 1.0 · 1.5.0 is out`.
- **Only Wii U, Switch and 3DS show it as an update,** the consoles that
  download updates; PS3 joins if Emu gains it, since Emu has no PS3 now.
- **The Wii U's newest version comes from `lists/wiiu-titles.txt`,** which
  the scan already reads for the Problems page; the hand-kept list covers
  only the consoles that list does not.
- **Disc and cartridge consoles show the revision as a plain fact,** such
  as `v1.40`, with `· your pick` where rux has marked that printing as his,
  and never a warning, because a later printing can cut content, as GTA
  Vice City's did.
- **The controllers tile has one box a connected controller, and at least
  one:** with none, one box says No controller and Press a button to join;
  one fills the tile, its picture over its name; two or more stack, each a
  full-width row, its picture beside its name, so a long name fits; three
  or four make four rows, a free one saying Press a button to join.
- **The tile never shows more boxes than the console has players,** so a
  3DS shows one and an NES at most two; a controller past them is left out,
  and the words saying how many players a console has go.
- **With one or two controllers, a box's picture reaches its 16px padding,**
  top and bottom: one's picture over its name fills the box down to the
  name, and each of two rows' pictures is the row's height less 32px; the
  four rows keep a small picture.
- **A box's picture is the controller type the chosen game is played
  with,** its console's own from `emu/brand/screenscraper/controller/`,
  else the type's own picture, with the player's number on its corner; an
  empty box keeps the plain gamepad icon.
- **The Buttons window is Carbon's medium modal, not its large one,** with
  the photo scaled down and the back buttons in a fold of their own beside
  Name and model, so the window fits without scrolling.

## Questions

- **Where do the pictures of the other controller types come from?**
  ScreenScraper has one controller a console. The Game Boy Advance can be
  its console picture, the Wii Remote sideways the Wii's, and the Wii's
  GameCube controller the GameCube's; the Classic Controller has only the
  photo in `emu/brand/originals/`, on white. Suggested: rux draws it, or the
  photo is cut out.
- **How is the Buttons window laid out?** Option 1 stacks the photo, Set up
  and the diagram, and scrolls a little on a short window; option 2 puts
  the photo beside Set up and fits.

- **Where is a save renamed?** A row of Design's dropdown list cannot
  hold its own button, as today's Rename pencil is. Suggested: Rename this
  save in the game's menu, for the save in use.
- **How long on a game before the clip plays?** The options page shows 2, 4
  and 8 seconds. 4 is the suggestion: long enough to pass over games, short
  enough to see it.
- **Does the clip play with sound when Sound is on in the console's menu?**
  Suggested: no, always muted, since it starts on its own.
- **Where does the hand-kept newest-version list live?** Suggested:
  `emu/versions.json`, one line a game, `"switch/<title>": "1.3.0"`, edited
  by hand and committed. The other way is a column in `emu_notes`, typed in
  the game's menu.
- **Is a version shown as the console names it or as the file's number?**
  A Wii U file says `v208` and a Switch file `v196608`, where the game's
  screen says 1.5.0. Suggested: the hand-kept list gives each number its
  name, and a number the list lacks shows as `v208`.
- **How is "your pick" stored?** Suggested: a `pick` mark in `emu_notes`
  beside Favourite and Finished, ticked from the game's menu as Your pick,
  meaning the copy on the server is the printing rux wants. The other way
  is a line in the game's note, which nothing else reads.
- **Should the Problems page stop calling an older printing a problem?** It
  says `Newer: …` today for a disc or cartridge game with a later revision,
  which goes against never warning. Suggested: yes, for those consoles only.
- **How is a 3DS game's update read?** A `.3ds` file holds no update, and
  Azahar installs updates into its own memory. This needs looking at before
  the 3DS shows a version.

## Tasks

- [ ] rux picks from the options page: the save tile, the manual, the
      version line, the clip's wait and the Buttons
      window, and answers the questions above.
- [ ] rux draws the hard drive, 32x32, for consoles that save to their own
      memory; the console-art session reviews it and brings it into
      `emu/brand/saves/hard-drive.png`.
- [ ] Turn the save picker into the save tile, in `emu/library.js`,
      `emu/index.html` and `emu/app.css`, and prove a put-in, a new save and
      a rename in Chrome.
- [ ] Add Manual to the game's menu and its full-window view.
- [ ] Play the clip behind the tile after the wait, with reduced motion and
      a hidden window checked.
- [ ] Have the scan keep each game's installed version and revision with
      the game, and add the newest-version list.
- [ ] Show the version line in the facts, and Your pick in the game's menu.
- [ ] Lay the controllers tile out by how many are connected, each box with
      its controller type's picture, and check none, one, two and four on
      the 3DS and a Wii game.
- [ ] Make the Buttons window the medium modal, its photo smaller and its
      back buttons folded, and check it with the 8BitDo on the 3DS.
