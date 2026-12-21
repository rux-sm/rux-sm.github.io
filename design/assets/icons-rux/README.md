# Icons drawn here

Every `<name>.svg` in this folder becomes `r-<name>` in the sprite, and the
name must be a row in `tools/lib/icon-map.mjs` — the sheet is what says which
idea a drawing is of, so an app can be moved between families without deciding
78 times.

Draw on a **32 by 32** grid with `viewBox="0 0 32 32"`, ink only (`fill`, no
`stroke`): the sprite rewrites the wrapper and a page sizes the symbol itself.
A Figma export needs no editing, whatever colour it was drawn in, because
`npm run icons` turns each solid fill into `--rux-icon-badge`, falling back to
the ink. The first filled shape is the body, and a later shape in another
colour on top of it takes `--rux-icon-inner`, the dark ink inside a solid
status icon, cut out where none is set. Carbon fills 81 to 89 per cent of its box on a
wide glyph, which is the room to aim for. Every straight edge stands on an
even unit, so it falls on a whole pixel at 16px, the size the Scheduler draws
them; a badge's symbol is centred on a pixel's centre for the same reason.

A seat's mark is Carbon's own solid status glyph, with its symbol in the
dark inner ink, as an alert's is, and is the same for every seat, whose label
says its role; this folder draws only the marks Carbon lacks.

A partner company's mark is the building alone, from 8 to 24 and 2 to 30,
solid, `company--filled`.

A driver's duty while the bus is out, `duty--*`, is a solid square from 2 to
30 drawn in any colour with Samsara's letters for it on top in another, so
the square takes `--rux-icon-badge` and the letters the inner ink. It is told
at a glance from an answer's circle: D driving, ON on duty, SB sleeper berth,
OFF off duty, YM yard move and PC personal conveyance, with a question mark
in the letters' weight for a duty nobody knows. Every square has square
corners. D, ON, OFF and YM are drawn in Figma, letters built from strokes 2
wide on whole units and centred, ON and YM 14 high from 9 to 23, D and OFF 16
high from 8 to 24. The others are IBM Plex Sans Bold, every code 12 high from 10 to 22
and centred.

`npm run icons` picks up whatever is here. Nothing checks a drawing against a
publisher, because there is none — these are ours.
