---
type: plan
---

# Plan: Every console's controller drawn face on

## Goal

The controller panel, at the foot of the Library's consoles, shows each
console's own controller drawn face on, centred and with no backdrop, a
press filling the very button it is there. The NES has its drawing; the
other fourteen consoles in `games/pads.js`'s `ORIGINALS` still show their
photo, on its white backdrop, with a spot that lights.

## Decisions

- **A console's drawing is drawn as rux's own controllers are,** an SVG in
  `games/brand/controllers/` named for the console, with no colour of its
  own, `games/app.css` painting its `games-gamepad` parts with `--rux-*`
  tokens.
- **Each button is named by `data-does`,** as `pads.js`'s `lit` names it
  on that console, such as `A`, `Select` or `C-up`; the D-pad is a group
  named `D-pad` whose four arms are named by `data-control`, `up` to
  `right`, so the direction held fills.
- **A console joins `pads.js`'s `DRAWN` with its drawing,** and the
  section shows the drawing from then on.
- **Each is drawn to scale from a face-on reference,** as the Ultimate 2 was
  traced; a maker's or a shop's photo is only measured, never published.
- **The controller's map keeps the photos until every console is drawn,**
  then draws from the drawings too, and `games/brand/originals/` goes.

## Questions

None open.

## Tasks

- [ ] Check the NES pad against a face-on reference and correct its proportions.
- [ ] Draw the SNES, N64, GameCube, Wii, Wii U and Switch controllers.
- [ ] Draw the PlayStation, PlayStation 2 and Xbox controllers.
- [ ] Draw the Game Boy, Game Boy Advance, DS and 3DS faces.
- [ ] Draw the controller's map's console from the drawings, and remove
      `games/brand/originals/` and `ORIGINALS`' photos.
