# Icons drawn here

Every `<name>.svg` in this folder becomes `r-<name>` in the sprite, and the
name must be a row in `tools/lib/icon-map.mjs` — the sheet is what says which
idea a drawing is of, so an app can be moved between families without deciding
78 times.

Draw on a **32 by 32** grid with `viewBox="0 0 32 32"`, ink only (`fill`, no
`stroke`), and no `width` or `height`: the sprite rewrites the wrapper and a
page sizes the symbol itself. Carbon fills 81 to 89 per cent of its box on a
wide glyph, which is the room to aim for. Every straight edge stands on an
even unit, so it falls on a whole pixel at 16px, the size the Scheduler draws
them; a badge's symbol is centred on a pixel's centre for the same reason.

A driver seat's mark is a status shape with no figure: a circle for a
driver of the whole trip, which is Carbon's own glyph, and a square
for a relief, drawn here as its twin. The square stands from 4 to 28 with
sharp corners, and carries the circle's mark unchanged, copied from
Carbon's 32-unit drawing, or its 16-unit one doubled where the sprite takes
that. It is in outline until the driver is asked and filled from then on,
and the colour and the cut-out mark say the answer: an outline 2 thick with
a plus for a seat to fill (`add--alt`), the plain outline once assigned
(`radio-button`), the outline with an arrow for one riding another of the
trip's buses (`next--outline`) and with a check once back
(`checkmark--outline`), all in the ink they are given; filled in
`--rux-icon-badge`, or that same ink where it is unset, with three dots
cut out for asked (`pending--filled`), a check for yes
(`checkmark--filled`), an X for no (`misuse`) and a ! for a driver in
another bus (`warning--filled`), one path with its mark cut out so the
surface shows through.

A company's mark is three paths: the building from 4 to 20, a badge disc of 9
round 23, 21 in `--rux-icon-badge` cut from it by a ring of 11, and the
badge's symbol in `--rux-icon-inner`, or the page's background colour where
it is unset. A status disc with no figure is two: `--rux-icon-inner` or the
background colour, then the disc in `--rux-icon-badge` with its symbol cut out of it.
A duty nobody knows, `duty--none`, cuts Carbon's help question mark out of
its disc, so it never reads as off duty's pause.

`npm run icons` picks up whatever is here. Nothing checks a drawing against a
publisher, because there is none — these are ours.
