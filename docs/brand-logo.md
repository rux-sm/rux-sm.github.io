---
type: how-to
---

# Draw the logo

The logo is one shape that fits a square. It shows in a browser tab at 16
pixels, in the header at 24, and on a phone's home screen at 180.

## The board

The logo is drawn in Linearity Curve on the iPad. Open
`docs/brand-logo-template.svg` there. It is an artboard 24 wide and 24 tall,
and one unit is one square. The board is the logo's whole footprint: the shape
may touch its edges, and each page adds the space around it.

The template has four layers. `board` is a white square at the bottom. `logo`
is empty, and the drawing goes in it. `guides` shows the squares. `shapes`
shows the centre, the corner-to-corner lines and two circles, and can be
hidden. Lock every layer but `logo` so a tap cannot move them.

## The lines

| Line | Falls every | An edge on it is |
| :--- | :--- | :--- |
| thick | 3 squares | sharp at every size |
| thin | 1 square | sharp in the header, soft in a browser tab |

| Place | Size | A thick square | A thin square |
| :--- | :--- | :--- | :--- |
| browser tab | 16 pixels | 2 pixels | two thirds of a pixel |
| header | 24 pixels | 3 pixels | 1 pixel |

In Curve, open Artboard & Grid, turn on Show Grid, choose the Perpendicular
grid and turn on snapping to the grid. Set Spacing to 3 to stay on the thick
lines, or to 1 to use every square.

## The rules

1. **Straight edges sit on thick lines where they can.** That keeps the
   outline sharp in a browser tab, the smallest place the logo shows.
2. **No part or gap thinner than 3 squares.** Three squares are 2 pixels in a
   browser tab, and anything thinner fades there.
3. **One solid colour.** The header paints the logo light on a dark bar and
   dark on a light one, so the drawing carries no colour of its own.
4. **Fill the board.** The shape reaches the board's edge on its longer side,
   so it reads as large as the square it sits in.

## Save it

1. Delete the `board`, `guides` and `shapes` layers, so only the drawing is
   left.
2. Tap Export, choose SVG and the artboard, and save the file to iCloud Drive.
3. Open `design/logo-preview.html` on the site, Logo preview in Design's menu,
   and choose the file. It shows the drawing in a browser tab, in the header
   and as a phone icon, light and dark, and says when an edge draws soft.

The site's logo is `logo.svg`, `logo-dark.svg` and `favicon.svg` in `brand/`,
`design/brand/` and `notes/brand/`, and those drawings carry one square of
empty space inside the file. A drawing from this board carries none, so the
header's image size and spacing change with it. `tools/build-app-icons.mjs`
reads a favicon made of whole-square rectangles only, so a logo with a curve
or a slant changes that tool too.
