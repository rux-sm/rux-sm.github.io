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

A driver's mark is two paths: the figure in the ink it is given, cut by a
ring of 9 round 23, 23, and in that cut a status mark of 7 round it in
`--rux-icon-badge`, or that same ink where it is unset. The shapes are
Carbon's shape indicator's, so colour is never the only sign: a dotted disc,
Carbon's pending, for waiting, a circle for yes, a slashed circle for no
and a triangle for something wrong. The person, a head of 7 round 16, 9 over a body from 6 to
22, and the relief's clock, a disc of 14 round 16, 16 with its hands at
twelve and half past seven, stand in the same place in every state. A
company's mark is three paths: the building from 4 to 20, a badge disc of 9
round 23, 21 in `--rux-icon-badge` cut from it by a ring of 11, and the
badge's symbol in `--rux-icon-inner`, or the page's background colour where
it is unset. A status disc with no figure is two: `--rux-icon-inner` or the
background colour, then the disc in `--rux-icon-badge` with its symbol cut out of it.
A duty nobody knows, `duty--none`, cuts Carbon's help question mark out of
its disc, so it never reads as off duty's pause.

`npm run icons` picks up whatever is here. Nothing checks a drawing against a
publisher, because there is none — these are ours.
