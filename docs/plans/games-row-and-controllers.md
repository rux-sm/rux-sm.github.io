---
type: plan
---

# Plan: The Library's row of games and its controllers

## Goal

The Library's wall can be shown as one row of covers that scrolls sideways,
and the room it frees under the row holds a Controllers section: the
emulated console's controller, big enough that a press lights the very
button it does there, and a Test button that shows the controller in hand
lighting each raw press, so rux can see the app reads every input right.
Both replace the seat's tiny picture that only flashes its border.

## Decisions

- **The row is a second way to show the wall, not a replacement.** A switch
  in the wall's head, beside Sort, picks Grid or Row.
- **The row is the same covers in the same order,** Show and Sort applying
  as on the grid, scrolling sideways with scroll snap, the chosen cover
  kept in view; left and right on a controller or the keyboard move along
  it, as `games/library.js`'s `onPad` moves through the grid now.
- **Under the row stands the Controllers section, drawing the emulated
  controller:** a panel for each connected controller, side by side, each
  the console's own controller photo from `games/pads.js`'s `ORIGINALS`,
  its player and Ready or Needs a fix.
- **A press lights the console's button it does,** through `pads.js`'s
  `lit`, so an Xbox pad's A on the NES lights the NES pad's A, exactly as
  the map modal shows it; every console in `ORIGINALS` has its photo and
  spots already. The watch that lights them is the map modal's, drawn out
  of `showOriginal` into one function both use.
- **Test, a button in the section, shows the controller in hand:** its
  drawing from `games/brand/controllers/`, each raw press filling the very
  button pressed, a pushed stick moving its cap, before any emulator's
  mapping, so a button the app does not read stays dark. One with no drawing
  yet shows the plain drawing of `pads.js`'s `draw`.
- **Each controller rux has is drawn, not photographed:** the 8BitDo
  Ultimate 2, front and back, the 8BitDo Micro and the Xbox Wireless
  Controller, each an SVG in `games/brand/controllers/` named for its model
  in `games/pads.js`'s `MODELS`, the Micro and the Xbox pad gaining a model
  there. A maker's product photo is only a reference, since the site is
  public.
- **Every control is its own shape, named by `data-control`** with the
  names `pads.js` gives them, such as `south`, `zl`, `ls` and `up`, so a
  press fills and sinks that very button; the drawing has no colour of its
  own, and `games/app.css` paints it with `--rux-*` tokens, so it follows
  every theme.
- **The foot bar keeps its seats** in both views, since they hold Turn on a
  controller and the players' lights; in Row the seat's border flash gives
  way to the tile's lit buttons.
- **The parts are Games' own, under `games-`,** every colour a `--rux-*`
  token, and the lit spot's fade follows Carbon's motion in
  `design/docs/motion.md`.

## Questions

- **Is Grid or Row remembered, and where?** Suggested: kept in the
  browser, as the panes' widths are not, so each Mac keeps its own.
- **What does the Controllers tile show with no controller on?** Suggested:
  the console's controller photo, faded, with Turn on a controller, as the
  foot bar's empty seat says it.
- **Does the tile also say what the pressed button does,** the line the map
  modal writes, such as "Your A is the NES's A"? Suggested: yes, under the
  photo; it would also settle `emu-game-tile.md`'s question of where the
  controller strip stands.
- **On a narrow window, under 65.25rem, where the panes fold away,** does
  Row stay, or does the Library fall back to Grid? Suggested: Row stays,
  the tile under it as wide as the wall.

## Tasks

- [ ] rux answers the questions and says go.
- [ ] Add the Micro's and the Xbox pad's models to `MODELS`.
- [ ] Draw the press watch out of `showOriginal` into one function, for
      the map modal and the tile.
- [ ] Add Grid and Row to the wall's head, and draw the row.
- [ ] Add the Controllers section under the row, the emulated controller
      lit by each press.
- [ ] Add Test, the controller in hand lit by each raw press.
- [ ] Move along the row with a controller and the keyboard.
- [ ] Update `games/README.md` and `games/docs/feature-map.md`.
