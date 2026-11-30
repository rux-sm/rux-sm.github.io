---
type: how-to
---

# Drawing a console

A console's pixel drawing is a PNG in `brand/consoles/` named for its system
as `R.SYSTEMS` in `app.js` names it: `snes.png`, `gba.png`, `psx.png`, drawn
to be shown pixel for pixel in its own colours, the same in every theme.
The Library's console tile shows the chosen console's, three screen pixels
a pixel, or smaller where the tile has less room, as in the field on a
narrow window. You draw it in
Sprites, the site's pixel editor at `/sprites/`,
in Sprites' palette, `sprites/palette.json`. The drawing itself is kept in
`sprites/art/`, and Sprites writes the console's PNG from it, as
`sprites/README.md` describes under Assigning.

## The view

A console is seen from above and in front, so a console shows two faces. Its
top is drawn first and holds what is on top of the real one: the slot, the
lid, the switches. Its front is drawn under that, a tone or two darker, with
the ports and the tray. The two feet are cut from the bottom corners: one
pixel on the two rows above the last, two on the last.

Every console has an outline one pixel wide in black, grey 1: each drawn
pixel with a clear pixel or the canvas's edge beside it, above or below. It
is drawn inside the shape, so the shape keeps its size, and it shows a black
console on a dark shelf and a white one on a light shelf alike. Black
plastic is drawn in grey 4 over grey 3, so its faces show inside the
outline.

## The size

A console, home or handheld, is drawn on a canvas 32 by 32, Sprites' Emu
console preset, and fills it as far as its shape allows, standing in the
middle on the bottom row, so the consoles read as one set. A home console
is as wide as the canvas and as tall as its shape needs; a handheld lies
face up, its whole face, screen and buttons, over rows a tone darker for
the edge nearest you, and one that folds stands its top screen up behind
the half lying flat. A handheld that folds runs out of height before
width, so it is drawn 30 rows tall, from row 2 to the bottom row, and as
wide as its shape allows at that height: 28 for the 3DS and the DS Lite,
30 for the first DS, which is wider and chunkier.

## The small parts

The small parts are drawn at one size on every console, whatever its
size, so the set reads as one family:

- **A button is one pixel.** A handheld's or a controller's face buttons
  and its D-pad each make a plus, 3 by 3, two tones darker than the face
  around them so they show at the tile's size. A console's power and
  reset buttons are one pixel too.
- **A light is one pixel,** such as a power light.
- **A controller port is 3 wide by 2 tall,** so four fit across a front
  with the tray or slot above them.

Emu draws each file at its own size, so a drawing from before the 32 by 32
canvas, 36 by 24 or narrower, shows at that size until it is drawn again.

## Steps

1. Open Sprites and pick the console from the gallery under Consoles, or
   its empty tile for a new drawing at the Emu console size, 32 by 32.
2. Draw it in the Sprites palette.
3. Save it. Sprites keeps it in its library, assigned to the console.
4. Look at it in Sprites' gallery on a dark theme and a light one.
5. In Chrome on a Mac with the checkout, press Write to checkout in
   Sprites' gallery, which writes the drawing into `sprites/art/` and the
   console's PNG into `emu/brand/consoles/`, then commit both.
