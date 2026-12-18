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
`--rux-icon-badge`, or that same ink where it is unset. Each status has its
own shape, so colour is never the only sign: a plain disc in the ink for
assigned and not yet sent, a disc with a clock cut out of it for waiting, a disc with a check cut out for yes, a slashed ring for no
and, for a driver in another bus, Carbon's warning triangle with its "!" cut
out, from 16 to 30 and standing on 30, the person cut 2 units clear of its
side instead of by the ring. A mark's strokes are 2 units, one pixel
at 16px, with 2 units of disc left round them; the disc is centred on a
pixel's centre so the clock's upright hand stands on whole pixels. The
person is Carbon's user moved 4 units left, a head of 7 round 12, 9 over a
body from 2 to 22 with shoulders of 7, filled or in outline 2 thick. A seat
still to be assigned is the outline person or clock cut by the same ring of
9, with a plus 2 thick and 10 long on 23, 23 in the mark's place; back at
the yard, the outline alone; riding in another of the trip's buses, the
filled person alone. The person and the relief's clock, a disc of 14 round 16,
16 with its hands at twelve and half past seven, stand in the same place in
every state, the triangle's cut aside. A
company's mark is three paths: the building from 4 to 20, a badge disc of 9
round 23, 21 in `--rux-icon-badge` cut from it by a ring of 11, and the
badge's symbol in `--rux-icon-inner`, or the page's background colour where
it is unset. A status disc with no figure is two: `--rux-icon-inner` or the
background colour, then the disc in `--rux-icon-badge` with its symbol cut out of it.
A duty nobody knows, `duty--none`, cuts Carbon's help question mark out of
its disc, so it never reads as off duty's pause.

`npm run icons` picks up whatever is here. Nothing checks a drawing against a
publisher, because there is none — these are ours.
