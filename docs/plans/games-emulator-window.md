---
type: plan
---

# Plan: An emulator's settings in a window over the Library

## Goal

Settings in the emulator's card opens that emulator in a window that floats
over the Library, as the trip editor floats over the scheduler's board. The
Library stays where it was and stays in use behind it. The Emulators page
still lists every emulator.

## Decisions

- **The window is Design's `frame-window`,** from `design/css/rux-frame.css`
  with `design/js/frame-window.js`, because the trip editor already floats
  in it and Design says it is for a form worked in beside what it is about.
- **It is not modal.** Nothing is dimmed, and the Library scrolls, takes
  clicks and plays a game while it is open.
- **It opens in the middle of the page every time,** 24rem wide and 40rem
  tall, or as tall as leaves 32px clear above and below, as the trip editor
  does. Moved or sized, it stays so until it is closed.
- **One emulator is open at a time,** so Settings on another console changes
  the window's emulator.
- **Its head is the emulator's name, Ready or Not set up, and Close,** and
  under it Carbon's tabs, as the trip editor's head stands over its tab
  strip.
- **It holds what the emulator's profile on the Emulators page holds,** a tab
  for each part: Settings, its switches and its copies to put back; Version,
  each Mac's with Install and Remove; Files, what it needs and what it
  writes; and About, why it is the one chosen and what is worth knowing.
- **The profile is built once, by one script both pages load,** which the
  Emulators page folds into its list and the window puts into tabs, so a
  part is never written twice.
- **A change saves as it does on the Emulators page,** each switch as it is
  turned, so the window has no foot and no Save.
- **The Emulators page stays, with its link in the side menu,** because it is
  where every emulator is seen side by side, and `emulators.html#` with an
  emulator's name still opens that one.
- **A Library under 56rem and a phone open the Emulators page, as now,**
  because a window there would cover everything.
- **Remove stays in the card's menu,** and is in the window's Version tab
  too, where the page has it.

## Questions

- **How do the card's buttons stand?** Four were drawn: the outlined button
  as now; a ghost button with its word; a gear and the menu as icons in the
  tile's head, as every other pane's head holds its buttons; or the same
  icons in the card beside Ready. The two with icons alone make both tiles
  52px shorter and leave the PlayStation 2's card like every other.
- **Where does Console saves go if the buttons are icons?** It can be a third
  icon beside the gear, or a row in the card's menu over Remove.
- **Are four tabs right, or is it one column to scroll?** The trip editor has
  tabs; the profile's parts are short enough for either.

## Tasks

- [ ] Move the profile's parts out of `games/emulators.js` into a script the
      Library loads too, the Emulators page showing what it does now.
- [ ] Add the window to `games/index.html`: Design's `frame-window`, its
      head, its tabs and Close, filled for the chosen console's emulator.
- [ ] Point Settings at the window where the Library is 56rem or wider, and
      at the Emulators page under that.
- [ ] Draw the card's buttons as chosen, with Console saves where chosen.
- [ ] Hold the two tiles' place while the page loads at their new height.
- [ ] Bring `games/README.md` and `games/docs/feature-map.md` up to date.
