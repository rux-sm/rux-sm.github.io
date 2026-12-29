---
type: how-to
---

# Drawing a console

A console's pixel drawing is a PNG in `brand/consoles/` named for its system
as `R.SYSTEMS` in `app.js` names it: `snes.png`, `gba.png`, `psx.png`, drawn
to be shown pixel for pixel in its own colours, the same in every theme.
The Library shows it among its consoles, its whole canvas 32px wide and
32px tall in every window, and 48px for a controller on a TV, on the
pane's own colour. You draw it in
Sprites, the site's pixel editor at `/paint/`,
in Sprites' palette, `paint/palette.json`. The drawing itself is kept in
`paint/art/`, and Sprites writes the console's PNG from it, as
`paint/README.md` describes under Assigning.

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
console preset, centred both ways, so consoles line up in the Library's
list. A home console is 32 wide and 28 tall, rows 2 to 29. One whose shape
is another is as wide as 32 or as tall as 28, whichever it meets first,
and is drawn smaller the other way rather than stretched: the GameCube
is 28 by 28 and the Switch 32 by 19.
Every console is seen from the same angle: its front true to the real
console's proportions, and its top squeezed to about four fifths of its
real depth, as the NES and the N64 are drawn.

A handheld lies face up, its whole face, screen and buttons, over rows a
tone darker for the edge nearest you, and one that folds stands its top
screen up behind the half lying flat. The 3DS and the DS Lite are 28
by 28, the Game Boy and the Game Boy Color 18 by 28, and the Game Boy
Advance 32 by 16.

## The small parts

A port, a slot or a light is drawn at the console's own scale and true to
its shape, never smaller than one pixel: the NES's ports are 4 by 2, wide
slots, and the N64's 3 by 3, round.

A handheld's or a controller's buttons have no room for that, so each is
one pixel. Its face buttons and its D-pad each make a plus, 3 by 3, two
tones darker than the face around them so they show at a small size.

## Steps

1. Open Sprites and pick the console from the gallery under Consoles, or
   its empty tile for a new drawing at the Emu console size, 32 by 32.
2. Draw it in the Sprites palette.
3. Save it. Sprites keeps it in its library, assigned to the console.
4. Look at it in Sprites' gallery on a dark theme and a light one.
5. In Chrome on a Mac with the checkout, press Write to checkout in
   Sprites' gallery, which writes the drawing into `paint/art/` and the
   console's PNG into `games/brand/consoles/`, then commit both.
