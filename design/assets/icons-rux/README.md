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

A drawing with a status badge is three paths: the figure in the ink it is
given, the badge in `--rux-icon-badge`, or that same ink where it is unset,
and the badge's symbol in `--rux-icon-inner`, or the page's background
colour where it is unset. A figure stands
where its badged twins draw it in every state, so it does not move when a
badge comes or goes: the person from 2 to 22, the building from 4 to 20, and
the badge a disc of 9 round 23, 21, cut from the figure by a ring of 11. A
status disc with no figure is two: `--rux-icon-inner` or the background
colour, then the disc in `--rux-icon-badge` with its symbol cut out of it.
A duty nobody knows, `duty--none`, cuts Carbon's help question mark out of
its disc, so it never reads as off duty's pause.

`npm run icons` picks up whatever is here. Nothing checks a drawing against a
publisher, because there is none — these are ours.
