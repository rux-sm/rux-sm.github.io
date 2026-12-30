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

A driver's duty while the bus is out, `duty--*`, is a solid square that fills
its box, so its letters have 4 clear of a line drawn round it, in any colour
with Samsara's letters for it on top in another, so
the square takes `--rux-icon-badge` and the letters the inner ink. It is told
at a glance from an answer's circle: D driving, ON on duty, SB sleeper berth,
OFF off duty, YM yard move and PC personal conveyance, with a question mark
in the letters' weight for a duty nobody knows. Every square is drawn with
square corners, and the Scheduler's `app.css` rounds them to the theme. The
letters are built from strokes 2 wide on whole units and centred, every letter
16 high from 8 to 24 and no word wider than 20, so OFF's three are narrower
than ON's two.

`chat--plain` is Carbon's `chat` bubble with no lines inside. `chat--error`
and `chat--warning` are it solid, with the slash and the "!" of Carbon's error
and warning circles in another colour, so the bubble takes `--rux-icon-badge`,
the alert's colour, and the mark the inner ink.

`meter--plain` is a dial for a small size: a ring, a solid hub and a needle
tilted to the upper right, so it is not taken for Carbon's `power`.

`engine` is the engine a dashboard's lamp draws, from the side: a block with
its corners cut, walls 2 thick, a cap on its stem above and a stub at each
end, every edge on an even unit.

**A `--dot` drawing is its icon with something wrong:** the icon's top right
corner cut away by a circle 12 across centred at 26,6, and a dot 8 across in
that corner, drawn in another colour so it takes the inner ink, which a page
sets to the alert's colour: red for a problem, yellow for a warning.
`coach--side--filled--dot` and every vehicle type's are cut from
their icons. `shuttle--filled` is drawn in Figma, Carbon's shuttle solid below
its windows to match the coach, at the coach's height, 6 to 28; `user--filled--dot` and `user--dot` are drawn in Figma, the person
moved left so the dot clears the head with no cut.

**A `--tint` drawing is an outline icon whose inside can take a colour:** the
icon whole, then its inside as a second shape in another colour, so the page
sets the inner ink to the alert's colour and leaves it empty with none set.
The inside meets the outline edge to edge and never lies over it. `engine--tint`
is the engine's block and `coach--side--tint` the coach's body and windows; the
document's, gas station's, send's and time's are Carbon's own drawings with
their lines left clear. `document--medical--tint` is that document with a solid
cross on its page in place of the lines, and `identification--tint` is
Carbon's identification card with its person solid, at the left, and its lines
beside them, since a ring for the head closes up at 16px.

`npm run icons` picks up whatever is here. Nothing checks a drawing against a
publisher, because there is none — these are ours.
