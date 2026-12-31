---
type: reference
---

# The board's tiles: their sizes

The bus tile, the trip bar and the driver tile on the Mac's board stand on
one grid of 20px lines. Every measure here is taken in Chrome on the board
and is what `scheduler/app.css` draws; what each part says is in
`scheduler/docs/screen-inventory.md`.

## Alerts

One rule for every alert on the board, after Carbon's status indicator
pattern and the alarm practice of control rooms, where colour means
something needs doing:

- **Two levels, both round,** Carbon's notification pair, `ALERT_ICON`
  in `scheduler/leg-facts.js`: its error circle, slashed, in red means it
  cannot go; its warning circle, with its "!", in amber means it still needs doing.
  Information is not an alert. A trip's are one list, Alerts, however far
  off it is, paperwork among them: what is red, what can make the trip go
  wrong, then the paperwork, a missing itinerary or trip contact ahead of the
  rest within the days Settings sets, 14 unless changed.
- **One per thing,** its worst, shown once; a bus tile on the Mac's board
  has one for its papers and one for the bus itself, and a driver tile one
  for their papers, rules and trips and one where what they are doing is wrong.
- **Spelled out where there is a line for it:** a few words, on a driver
  tile's second line in the alert's colour, after its sign, where the alert is
  what they are doing now. A paper's is its sign and the days it has left.
- **An icon in the alert's colour only where the words need opening,** and
  the words are the tooltip's, the tip's and the card's. A trip bar's
  Updates turns solid, red with the slash or yellow with the "!" of that
  pair, Design's `chat--error` and `chat--warning`. On a green trip the red one
  is the bar's ink with a red slash in every theme but Rux 100. A tile has a sign for each
  kind of alert, the icon's `--tint` twin in outline, red or yellow, as a
  fuel pump is, orange or red: on a bus tile a document for its papers and
  an engine for the bus itself, and on a driver tile a
  page with a cross for a medical card, an ID card for a licence, a clock for their hours, a coach
  for the bus they are not in and send for a trip to send or tell of. On a
  green card, where a line in the colour does not read, each has a black
  outline and is filled with its colour.

## The grid

| Part | Size |
| :--- | :--- |
| A line | 20px, `--scheduler-row-h`, a 16px icon and 4px, so stacked icons stand as far apart as each does from its words and a mark's 20px press stays on its own line |
| A name | 14px semibold, Carbon's heading-compact-01 with its 0.16px tracking, in the primary text, or on a coloured bar its strongest ink: a bus number, a destination, a driver's name |
| Other words | 12px or 14px on the 20px line |
| An icon | 16px, 4px from its words on every row |
| A row's parts | 8px apart: two drivers, a name and the times or the mark that ends its line |
| A mark's pill | Carbon's small tag, its row's 20px and square in a square theme; in a round one 24px with the theme's tag radius, 6px from the bar's top and its end, reaching past its row without making it taller; its press takes the same height and 4px past either side |
| A bar | 12px clear of the next bar on every side, 6px from each edge of its day and its row |
| A row | no line under it: the bars and tiles are the rows, 12px apart, and 8px from the day band and their surface's edges, `--scheduler-surface-inset`. In Rux 100 the tile is the raised card a panel's tiles are, with no line round it as no trip at rest has one, 144px wide, whatever the sizes below say of a tile. From 672px up it stands 12px from the day band and its panel's edges, its words 20px in, so the rail is 170px with its panel's two lines, 478px with its week out; an open card keeps the pointer's grey, with no ring |
| A surface | one for each vehicle type with a row open, then the partners' and No bus's, 16px apart with the page between, each the week's own surface with no line round it; in Rux 100, whose week is one panel, they meet with no gap at one line, the line beside the buses in its colour, 12px from the cards over and under it from 672px up. One with no row open takes no room |
| The board | 16px of page round it, and between it and the drivers; in Rux 100 from 672px up the week, its toolbar with it, and the drivers are two rounded panels with no line round them, a lighter grey than the page and with the theme's resting shadow, while a record page's panel meets the window's edges with one line beside its list |
| A day | 240px, `--scheduler-strip-day`, where a destination and both times fit one line |
| A bus row | a lane for each stacked trip, the bar and 6px above and below it; 108px for one, 216px for two |
| A driver row | the tile and 6px above and below it: 76px round the 64px tile with the rail's week shut, 44px round the 32px tile with it open |
| Insets | 8px inside a card on the board: a bar, a bus tile or a driver tile |

## The day band

40px, Carbon's md, the toolbar's height where a theme makes that no taller, above
the week and outside what scrolls, so a pull at the board's top
or foot bounces the rows and the band holds still. Over it in the toolbar,
Fleet starts over the tiles' words, 16px in, as Drivers does on the rail, and the
date's button stands flush on the bus column's edge, its glyph over the trips' words, or 8px past it in
a theme whose buttons stand apart; a phone has no Fleet. Where the buttons
stand edge to edge a 1px divider, the line beside the buses in its colour,
parts Fleet from the date, and space alone parts the date's buttons from the board's.
The band's corner stands over the bus column and its days follow the strip sideways, tied to the week's
scroll by a scroll timeline. It holds the days near the view, three weeks
either side, drawn again as the view nears where they end. Today is a
24px pill round its weekday and number, centred in the band's height;
Rux 100 marks the date alone instead. The driver list's band
stands above its list the same way, its today a 24px circle round the letter,
20px in Rux 100, as tall as the pill round the board's date there. Sort, in
its corner, is in the letters' type, and every word in it stands level with
the board's day names.

**In Rux 100 from 672px up each panel is a title row over a row of column
labels,** the labels on a grey one step over the panel's and one under its cards',
glass once rows pass under it, with no line at its edges. Both
title rows are 56px, as a window's head is, 32px buttons 12px in from every side, so the two panels'
rows are level. The week's is the toolbar, its first button on the bus tiles'
edge, its buttons 8px apart and plain, with a fill under the pointer alone; the drivers' is
Drivers, 12px in on the tiles' edge, as Fleet and Name are under the title rows, and the chevron at its end. The label
rows are the 40px bands: Fleet, with a filtered fleet's count, `2 match`, in
label-01 beside it, then the days, each name over its trips' words; and Name,
then the day letters with the week out, Fleet and Name in the days' grey. The orders and Show
equipment are submenus of the toolbar's ⋮. The line beside the buses runs from
the label row's foot to the panel's.

A scroll stops where the hand leaves it, between rows and days. Once the
board has stood still for a second it glides to the nearest of each: the
bus, or driver in the list, under the band as the first stands, and the day at the bus column's edge. At a list's foot the last
card stands as far from the foot instead. A press, a key or the wheel in that
second starts it again. While a menu or a list is open the rows neither fit
nor glide, since any scroll closes it; once it shuts they fit, and the glide
waits its second again. A phone's strip is out of sight and never glides.

## The trip bar, on four lines

96px tall, 8px inside it on every side: four 20px lines, the crew the
last, with no rule or label, each seat filling the band from its line to
the bar's foot. A bar
that spans days is a one-day bar's width in its colour under its words, its
head, on its first day, or on today while its bus is out, and its palette's
next darker step either side, its tail, so the head lines up with the
one-day bars above and below it. Once its first day has scrolled past the
buses its words stay at the days' left edge until its last. Rux 100's bars have no tail. A trip that is back has a head and
tail of Carbon's greys instead, or in Rux 100 the bus tile's one
grey and line, as `screen-inventory.md` says. LATENESS is
words after the times, in yellow semibold, after the destination on a
phone's bar: `· 12m late` while the bus is more than 10 minutes late to the
spot, and `· Not out 12m` while it is still at the yard more than 10
minutes past its yard-out, which its bus's tip says too;
nothing else on the bar is ever yellow for being late. GREEN IS SEEN OUT:
once Samsara has seen the bus leave the yard, more than a quarter mile
from it inside the leg's span, road.js's `seenOut`, the bar is green,
whatever its own colour, its head the road green its bus's card
wears with its words, the theme's status green, or in Rux 100 the
steps its other trips take, forest 400, one tone from end to end, its words in those trips' inks, the card green by the same rule in any week the
board shows, today's bar drawn or not, an empty seat and its lateness in that card's dark
ink, or in Rux 100 their own colours, so a trip out is told from one waiting at a glance, with `In progress` after its destination for a screen reader alone;
a bus still in the yard keeps the bar's own colour whatever the clock
says, and a partner's never turns green. A vehicle of the office's with no
tracker, one Samsara has no vehicle for once it has answered, as a van with
no gateway, is green by its plan, from its yard-out to its yard-back or
until a person marks it back, its times the plan's and its tile saying `No GPS`.
It stays green while the bus is out, past its planned return too; it turns grey as
soon as the bus is home, road.js's `homeOf`: back in the yard with its last
stop made, or with nobody logged in and its post-trip filed or its driver
off duty, or after an hour there. A shorter visit to the yard with stops
still to make leaves it its own colour, and a bus that goes more than two
miles out again before its next trip is out again. While it is green
its times are what happened: the yard-out it was seen leaving at, its
day before it when that was not today, `Sun 6:46a`, and `No return time` in
semibold in place of a yard-back the trip lacks. Once the board has the
bus's path, a minute after the page loads, what comes next stands in the
yard-out's place, `To San Antonio ~2:40p · back 6:00p`, the stop it goes to
and when it gets there, or `At San Antonio · back 6:00p` while it stands at
one. The stop is said by the town its address names, its name where it
names none, with its name in the title. A bus parked away from a stop, its
engine off or idling with every driver resting, says no arrival:
`Leaves 8:30a · to San Antonio` while it waits within 25 miles of its last
stop for its planned departure, else `Stopped · to San Antonio`. The stop's words give way first, in an ellipsis, and where a day is
too narrow even so the yard-back leaves, whole, so a time is never cut.
Once home, a leg
says when its bus really left and was back in place of its plan, a pin before the
return for Samsara or a person where the office marked it, or keeps
its planned return, or `No return time`, where that time is not known. While the bus may be back and
nothing says so, `Is 897 back?` stands there, a button that opens Mark as back.
The bar is always these four lines, read as where, for whom, when and who
drives, so the times stand over the crew, its two marks in one column at
the first day's end.

| Line | Holds |
| :--- | :--- |
| 1 | The destination, then 8px after it the leg's tag, a 16px glyph and its words with no fill: the leg's kind and which leg it is; the name gives way to it. At the end of the first day the bar's one mark, Updates: the plain chat bubble, `chat--plain`, with the newest update's age after it, the glyph alone with none, the bubble solid for a problem, red with a slash for a mistake and yellow with a "!" for the rest, or, on a trip that is back, yellow while nothing is paid and no PO is in; a cancelled trip's red tag before it, and last a trip back's billing tag, Paid or Invoiced, or none before it is invoiced. Both are marks, below |
| 2 | The route's name first, on a leg of more than one route, then the customer, by its short name where it has one and its name in the tip, and who booked, `McAllen High School · Deborah Arney`, at 85% of the bar's ink, or in Rux 100 in the times' white, Geist's gray alpha 1000, cut once at the line's end; who booked is left out where it repeats the customer |
| 3 | The times, out and back, `5:56a – 7:19p`, Carbon's label-01, 12px regular, the a or p dimmed; a time not set is said in its place, dimmed, `4:25a – No return time` or `No departure time – 6:00p`, and `No times` alone on a leg with neither; from a week before the leg leaves until it is over those words are semibold at full ink, in the late words' yellow in the themes whose bars are tints it reads on, White, Gray 10, Apple dark and Rux 100; a departure the evening before is marked −1 and a return after the last day +1, on the time's own line 4px after it, in the time's ink. The times are in the bar's own ink, and near white on Rux 100. They take the whole line |
| 4 | The drivers, across the whole line: two seats, and past them the rest as a count, `+1`, on the names' line, every seat named in the crew tip. On a bar of more than one day a relief stands only on the day they drive, a relief at start on the first day and a relief at end on the last: the swap arrows then their seat, at most a day wide, a relief at end ending on the bar's end padding as they get on late, and a relief at start standing on their own day starting on its start padding as they get off early, with line 3 over it left empty. A relief with no swap stop marked yet, an open seat too, stands by their number, relief 1 on the first day and relief 2 on the last. A relief whose day is the one the head stands on, the first or today while the bus is out, stands in the head beside the driver; a relief at start stays on the first day when the head moves to today. Nothing moves with what part of the bar is in view; a one-day bar stands every relief in the head, counted in the `+1`. Each seat is where it stands, then any mark, then its name in the bar's 12px, with no label, in the order they drive, a relief at start first, filled or empty; a relief's name is in the bar's ink, dotted under, and the swap arrows in the bar's own ink, gray on Rux 100, join the first two seats where one is a relief, "&" where the second is a co-driver, with 8px on either side of them, a seat to fill's plus standing 4px nearer, since it draws 4px in from its box; the seat's role is in its name for a screen reader and in the crew tip; a trip with no bus, the customer driving or a cancelled trip's reason stand as their icon and words. Where the seat stands is one 16px icon at the start of the line, so they stand level, its full words its tooltip, in the status colours, its shape saying when: a circle before the trip, a square during it. Until 30 minutes before yard-out it is the driver's answer: a ring in the name's ink assigned and not sent, yellow dots waited on, a green check accepted, a red X declined. A driver with something in their way, by `clashes.js`'s standing rule, wears the red alert circle there instead and what it is after their name, `Marco · Time off`, or Double-booked, Inactive, Medical expired or Kept apart, in the alert's red in those same themes and the bar's ink in the rest, the words cut before the name is where the line is short; every reason and the answer are in its tooltip and the crew tip. From then until the bus is seen out it says whether the driver is ready: their duty once Samsara has them logged into this bus, else the ?, and the crew tip says `Pre-trip 5:12a` or `No pre-trip yet`. While the trip runs it is what Samsara has the driver doing, from the bus when they are logged into it and else their own duty, as at a rest stop, Samsara's letters on a square. Every square is 16px and solid, its letters in the dark ink an alert's symbol wears, but on Rux 100, where its fill says whether the duty works: solid white for one that does, and for one that does not, SB and a rest among them, a white line round white letters. A duty that works is orange: D driving, ON on duty and YM in a yard move, which counts as on duty. One that does not is the light text's white, `--rux-text-on-color`: OFF off duty, PC in personal conveyance, which counts as off, and a ? not logged in, Samsara giving no duty. SB is blue in the sleeper berth, and a red ?, inside a white line on Rux 100, is not in Samsara, the driver's name matching none of its drivers. A square takes a tone of its own where the driver's state says more than their duty: red while they are over hours with none left, and the sleeper's blue while they have rested less than eight hours, the crew tip saying when the eight hours end. Once the trip is back, or its bus at its yard, it is the check in outline in the name's ink, and a relief at start's is too once the bus reaches the stop they hand it over at; an empty relief seat leaves the bar then, with its join. A seat empty or still to assign is a bare plus before its name, which reads Assign driver, or Assign relief on a relief's seat, both in the bar's full ink, and an empty relief seat on a trip under way reads No relief with no plus; a trip with no bus has Assign vehicle there instead, the same plus with its words underlined as a button's, before any driver named; a driver logged into another bus is Carbon's yellow warning circle before the name, and one riding another of the trip's buses its circle with an arrow in gray; any other name starts where the mark would stand. A partner covering the bus is named on the partner's own row, with a driver's answer before its name: yellow dots until it confirms, the green check once it has, kept while the bus is out since there is no Samsara duty for it, and the outline check once the trip is back |

A mark, what opens a tip, is a 20px pill in a square theme and a 24px one in a round theme, its glyph 4px in.
With a count or an age it is at least as wide as the glyph and three
figures, so the alert's and Updates' glyphs and words line up one over the
other; a glyph alone is as wide as its glyph. It has no fill at rest; the
mark under the pointer is a pill in the bar's own hover while the bar stays
at rest, so it moves the way the bar's hover would, and one on keyboard
focus, with its tip open or under a press is a pill of the bar's strong ink
at Design's translucent hover strength, 24%, so only one pill shows at a time.
Its fill is square, and the last mark at
a row's end runs to the edge of the day it stands in with the bar's 8px
inside it, so its fill reaches the edge and its words end on the bar's
padding; its words have 3.5ch, room for "20h", and a glyph alone keeps that
room, so the alert's, the close-out's and Updates' glyphs stay one over the
other. On a phone it is a pill as wide as what it says.

Line 4 is read, not pressed: a press on a driver is a press on the bar, and
the bar's menu has a line for each. The crew stands over the bar's 8px, so
the names stand 8px from the bar's foot as the destination stands 8px from
its top. Each seat is its words' width, the last showing seat taking the
rest up to the count, and a name too long for the row is cut.

## The bus tile, on four lines

The column is 145px: the tile, 8px either side of it, and one still line, 1px
in the day band's grey, or its rules' where a theme rules the band. The rows
draw it, from the top to the foot of each surface they stand on, so none
crosses the day band or the gaps between surfaces. The first day's bars stand 12px past the line. What scrolls out of
the days is cut at the line on the left and at the panel's edge on the right, so a trip that runs on past the view reaches it.
In the column each bus is a tile as a trip is a bar: a card of the second layer
the bar's size and place, 128px wide, `--scheduler-tile-w`, as tall as the bar
and level with it, 12px clear of the next bus's tile, as a bar is of the next bar,
with the bar's corners. A bus seen out on a trip is a card in the status
green, as its bar is green, its number and
readings in the dark ink the Paid tag wears on that green. In Rux 100 it is
the trip's green, forest 400, in its 600 edge, its number in white and its
readings in the times' white, its signs, a low tank and a warning in the
gold a grey card's are in; a driver's green card is the same.
Its parts stand at the start, 8px in from the card's sides, 112px wide, in
rows, sized below, from the bar's first line to its last, measured from
the top, so a row of stacked trips keeps it on the
first trip's lines. Hover, an open tip and keyboard focus mark the card
alone, as a bar's mark the bar, in Layer 02's hover and selected, or the
Apple themes' accent hover and active, or Rux 100's Layer 03 ones, where
Layer 02's hover is too near its card to see; the column around it keeps
its surface. An open tip also rings the card in the selected bar's ring,
and focus is Carbon's two-tone ring, which reads on the green too. The
number is the first line and the readings stand up from the foot, the
fuel, the state over it and the place over that, so a bus at home leaves
the second line empty and the gap is in the same place on every tile.
Every line starts with a 16px icon. Off a trip, the fuel shows once Samsara has read it and its place is
empty until then. Every bus keeps every reading in its place; one at rest
off a trip, its engine off, quiets what asks nothing of the office: the
percent of a tank that is not low and the engine's figure take the dim ink,
the quietest step that reads at 4.5 to 1, and the pump
and the engine's sign stand at 70% of theirs. A low tank and a
place away from the yard keep their ink there. Nothing on a green card is
dimmed.

| Row | Holds | Height |
| :--- | :--- | :--- |
| Number | The bus's 16px drawing, plain, 4px before the number, 14px semibold, a longer one cut short, and on a vehicle of a later type than the first, a van among them, its type's drawing. The number is the Fleet page's, which may be a word. At the line's end a sign for each kind of the bus's own alerts, 16px and 4px apart: Carbon's document for its papers, the insurance, registration and inspection, then an engine for the bus itself, the engine's lamp, an unsafe inspection, a low DEF, maintenance Samsara counts overdue and out of service. Each is Design's `--tint` twin, its outline red while a mark of its kind is red and else yellow, its inside empty, and stands only while its kind has a mark; on a green card the outline is black and the inside filled with the colour. Their words are the tip's. A bar not out past its yard-out is the trip's to say and a speed or a long idle the driver's, so neither is a sign | 20px, the bar's line 1 |
| Place | Carbon's location pin at 16px, then 4px on where the bus is, in label-01 as the bar's customer line, the pin in the dim ink: nothing, pin and all, within a quarter mile of the yard, else its town in the primary ink as a bar names its destination, the home state dropped and any other kept, `Dallas` or `Marksville, LA`, a county shortened to `Co.`, `Atascosa Co.`, cut short where it is still too long, whole in the tile's tip; parked or moving, on a trip or off it, or `Unknown` where Samsara gives no place or a running bus's position is old, so a lost bus never looks like one in the yard; on a vehicle with no tracker, on a trip or off it, the no-signal sign and `No GPS` in the place's stead, so its green reads as its plan's | 20px, the bar's line 2 |
| State | On every bus Samsara answers for: its sign, a 16px drawing that starts the line on every tile, so the engines read down the column by shape, then 4px on its short words in label-01 as the bar's times. Carbon's dial before the speed, `62 mph`, its pause bars before how long the bus has idled, `Idle 12m`, its power mark before how long the engine has been off, `Off 5h`, or its crossed-out antenna before how long the bus has gone unheard, `No signal 25m`, the state alone where Samsara gives no time and the sign alone until it first answers. Both are the reading's ink, green while moving off a trip, and past its limit, a speed over 75 or an idle past 30 minutes, the head's yellow, or on a green card the card's ink | 20px, the bar's line 3 |
| Fuel | Carbon's gas station at 16px, then 4px on the percent in label-01, grey with the pump in the dim ink, orange when low, 25% and under, and red when critical, 10% and under, the pump's outline with it. On a green card the percent takes the card's ink, and a low or critical tank's pump is black and filled with its colour. The pump is an outline at every level, since the percent says how much. Nothing stands under the line, so the tile is its four lines, each on the bar's. At the line's end what the bus has, 4px apart: its sleeper, which sets its seats, in the status purple and its wheelchair lift in the info blue, each in the card's ink on a green card, where every other icon off one but the bus's own drawing and an alert takes the head's dim ink, the quiet ink at the bar's quiet step, as the trip's tags draw them; the rest it holds and its seats are the tip's. None with neither, and until Show equipment is on | 20px, the bar's line 4 |

The state stands on the card over the fuel's line, with no box. While the
engine runs, idle or moving, its figure and sign are the primary ink, a
moving speed green off a trip. A low DEF, an engine lamp and maintenance overdue are the
engine sign's, and speeding or idling too long the state's own yellow,
every one in full in the tip.

56px is the least that holds a number, 8px and its alert.

## The partner, No bus and Cancelled tiles

A partner's row has the bus tile's card, No bus a dashed outline with no fill, the empty place Add vehicle is drawn as in the editor, and Cancelled one hollow in its trips' line, their parts at the same start.

A partner's:

| Row | Holds | Height |
| :--- | :--- | :--- |
| Name | The partner's short name from its page, or without one its initials, "Valley Coach Lines" VCL, four letters at most, the full name their title, in the bus number's heading-compact-01 on one line | Every row above the foot |
| Foot | Carbon's collaborate mark at 16px, where a bus tile has its kit | The tile's last row, on the card's inset |

A view of one row shows the name alone.

No bus's name is on the first line, after a coach in outline at 16px, in
the same type. Under it, in label-01, are the buses its trips still want in the
days of the board's label, "2 to assign", in amber, then the placeholders,
"1 placeholder", in the quiet ink, each on a line of its own and only while
there are any.

Cancelled's card runs its row's whole height. Its name is on the first line,
after the 16px glyph its trips' tag wears, with a 24px × at the line's end, its
16px glyph 8px from the card's side, and on the second how many are in the days
of the board's label, in label-01, or Loading… until they are read, while the
row holds a placeholder card on every day.

## The driver tile

The rail is 144px, and in it each driver is a tile as
a bus is: a card of the second layer with the bar's corners, 128px wide,
8px clear of the rail's sides, its band and its foot, as a bus's tile is of
the board's. With the rail's week shut the tile is two
lines and a bar, as a bus tile stacks its number over its state: its row is
76px and the card 64px, from 6px to 70px of the row, holding the name's 20px
line over the status's and the 4px bar 4px under them, 8px inside it on every
side, 112px wide, so a name is level with the bus number of a card that starts
level with its own. A card with no bar keeps its room, so no tile moves as a
driver starts or stops.
With the week open it is one line level with its days: the row
44px, the card Carbon's sm, 32px, from 6px to 38px, and its 20px line 6px
inside it. Two cards stand 12px apart; a scroll at rest leaves the top card under the band as the first stands. A
theme that draws a line round each pane draws it inside the rail's 144px,
so there the card and its line are 2px narrower, except in Rux 100, whose
column is wider by its lines. Where the Mac always shows
its scrollbars, as with a plain mouse, the rail is wider by the bar's own
width, week shut or open, so the tiles keep theirs and nothing scrolls
sideways. The Apple themes, whose
Layer 02 is their Layer 01, fill the bus and driver tiles with the layer's
accent.

The tile says what the driver is doing now, in whatever week the board shows,
as a bus's does: out on a trip in green, about to leave, resting or on time off.

| Part | Holds |
| :--- | :--- |
| Card | Green while their bus is seen out on their trip, as the bus's tile and bar are, every word on it in the green's ink; else the plain card, whose words say what they are on |
| Name | 14px semibold, the first line as far as the sign or the time: the whole line on a tile with no sign there. On one line it runs to the sign or the time, the first of them 8px after it |
| Alert | The worst of what is wrong with their papers, their hours rules and a trip to send or tell of: its sign, 16px, in its colour, on a green card filled with it in a black outline, at the first line's end, where a bus's signs stand, 8px after the name. A licence or medical card has the days it has left 4px after its sign, `34d`, or since it expired, `−3d`, the soonest of the two, in Carbon's 12px label type; every other is its sign alone, its words the card's. Week open: one sign and no days, the worse of this and the status's |
| Time | The driving time left in Carbon's 12px label type, "3h", at the second line's end, or week open the one line's, on the job or when low, yellow when low, or on a green card its ink; none while they rest, beside a red alert, or week shut beside when a trip leaves, whose words need the line |
| Status | Week shut: the second line, in Carbon's 12px label type, at its regular weight, under the name, what they are doing and nothing else, after its sign where it has one, under the person and 4px before the words: where that is what is wrong, its alert's sign and words in its colour, "In vehicle 133", on a green card in its ink, else the duty, "Driving", "Time off to Thu" or "Logged out", the last on a trip under way until the bus is back; from 30 minutes before a trip's yard-out until its bus is seen out, "Leaves 10:13a" in blue with no sign, as information, yellow with the bus sign in its last 10 minutes while they are logged into no bus, or "Not out 12m" in yellow once it is more than ten minutes late out, over all but a red one of these; a driver resting, on a trip or off one, a moon and "Ready at 3:11p", when their eight hours end, and on a trip "Rested" once they have; off the job only while they rest or it warns, and else no line. Week open: its sign alone, where no worse alert has the place |
| Bar | Week shut: under the status, 4px tall, from the person to the line's end, its ends round in a round theme. Week open: the card's bottom edge, 2px from side to side and cut by its corners. Over a 30% track of itself: filling over the eight hours while they rest, and else the time left's share of ten hours, wherever the time shows and beside when a trip leaves. In the secondary ink, yellow when the time is low, or on a green card its ink, softened into the green on the edge; in Rux 100 the ink whole on green 200 |

## The driver's week

With its week out the rail is 452px, 478px in Rux 100: the tiles' column,
narrower by a card's side with each tile on its far edge so a tile stands
12px from its first day's bar as two bars do, seven 44px days,
`--scheduler-rail-day`, 6px more before the first and the rest of a card's
side after the last. A trip, time off or a
selected trip's open slot is a bar as a trip is on the board: as tall as
the driver tile and level with it, 6px clear of the row's top and foot, and 6px in
from the ends of its days, so a one-day bar is always a 32px square, two
bars on neighbouring days stand 12px apart, as on the board, and a bar on
the last day stands a card's side from the panel's edge, 8px or in Rux 100 12px. A bar that runs on into the next day
runs to that edge. One that came in from the week before, or runs on past its
last day, keeps that space at the week's edge and has a solid triangle there
pointing the way it goes on, unless it carries its rest's hours.

It opens where the board keeps the bus column and two 240px days beside it,
`--scheduler-week-beside`: from a window 1137px wide, or 1187px in Rux 100,
whose cards and margins are wider. A window narrowed past that folds it, and
its chevron is greyed until there is room again.

## Each view

A view with fewer bar lines keeps the card the bar's size and drops the
tile's parts from the foot up. The driver rows stay the same in every view.

| Lines | Bar | Bus row | Bus tile |
| :--- | :--- | :--- | :--- |
| 4 | 96px | 108px | The bar's four lines: number, place, state and fuel |
| 3 | 76px | 88px | Number and state |
| 2 | 56px | 68px | Number, the state at 14px; an inspection's date alone |

Every bar has 8px inside it on every side.

## A small tablet's board

Where the board is narrower than 873px, `--scheduler-week-min`, the bus
column and three 240px days, and is not a phone's, it is the Mac's board
with its days fitted: three across, 195px each in a 768px window, or two
where three would be under 172px, `--scheduler-day-min`, the least a
one-day bar with two drivers can be read at, which is a window under 701px.
The Drivers rail is not on it, and a panel opens in front of the week.

## The phone's board

A phone is a window under 42rem, or a touch screen under 31rem tall, a phone
held sideways. It shows the week as By bus or By day, `week-views.js`'s, the screen's width
and from the header to the bar of places, with no page round it and no line, corner or scrollbar of its own, in place of
the strip, which stands empty out of sight under them, seven days to the
pane, to say which days are in view. A trip pressed is drawn on it, all its
buses and legs, for the trip's screen and its actions to read.

| Part | Size |
| :--- | :--- |
| By bus and By day | two ghost icon toggles in the toolbar, 48px each, the one shown with Carbon's selected fill |
| By day: the week row | seven days sharing the width, 44px tall, the weekday's letter in label-01 over the date in heading-compact-01 |
| By day: a day's head | 14px semibold, its trips and free buses at its end, held at the top while its day scrolls |
| By day: a trip | 56px at least: a 4px band in the trip's colour, green while its bus is out and the road green on today, where it goes in heading-compact-01 over who and which bus in body-compact-01, its time at its end |
| By bus: a day's column | what seven share of the width less the bus's column, to the whole pixel, 46px at 375 and 50px at 402, a line before each in every row, and today's a layer up from the page, `--rux-layer-01`, down the rows; the run of days scrolls under the bus's column and rests on a day |
| By bus: the bus's column | what seven days leave it, 48px to 54px, 53px at 375, its number 8px in over its type in 10px on a 13px line, each cut at the column's edge, and a line at that edge that holds as the days scroll; a vehicle with no number of its own, or one that only says its type again, has its type's drawing where the number would be |
| By bus: a row | 44px a lane, a row of stacked trips a lane each; a partner's row, the trips with no bus and the cancelled ones only while one has a trip in the two weeks the days on screen fall in |
| By bus: a bar | its days wide and 44px tall to a press, its colour 2px in from the row's rules and 1px from the days beside it; where it goes in label-01 semibold, 12px on a 16px line, over its driver in label-01, long words losing their end at the bar's and never their start, both 16px on 20px in the pixel theme, whose type has one size; while its bus is out, today's column alone in the road green with those words on it, and the theme's own green on its other days |
| By bus: the days' head | 56px between a line under the toolbar and one over the rows, held at the top: the weekday's letter in label-01 over the date in heading-compact-01 |
