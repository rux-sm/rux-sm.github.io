---
type: reference
---

# Layout in Rux 100

Which space, corner and height goes where in Rux 100, measured on the
Scheduler and the kitchen sink. A new part is placed by these rules, and a
part that breaks one is a fault to fix, not a second rule.

The corner and shadow tokens and a pane's edge are a theme's own, said once in
`css/rux-theme.css` and described in `choices.md`. The other rounded themes'
buttons are in `button-spacing.md`. A motion is in `motion.md`.

## The steps

Every space is one of six steps, each a Carbon spacing token. No part uses a
number between them.

| Space | Token | What it parts |
| :--- | :--- | :--- |
| 4px | `--rux-spacing-02` | an icon and its word in a tile or a trip bar |
| 8px | `--rux-spacing-03` | a menu, a calendar or a list from what opened it; buttons side by side; tiles in a list; a label and its field; a tile's or a trip bar's words from its edge; an icon and its word in a button or a menu's row |
| 12px | `--rux-spacing-04` | a bar's buttons from the bar's edge; a dense pane's tiles from the pane's edge |
| 16px | `--rux-spacing-05` | the page from the window; panes from each other; cards from each other; a card's, a field's and a table cell's words from its edge; fields in a window |
| 24px | `--rux-spacing-06` | a window's title, fields and foot's buttons from its sides; fields on a page; a section from the line over it |
| 32px | `--rux-spacing-07` | the sections of a page |

A menu is the one exception, Geist's own: its rows stand 6px in from its
edge, a row's first part 8px in from the row's, and the line between two
groups runs the menu's full width, 6px clear of the rows. In Rux 100 the rows
are 2px apart, as a side nav's are. A side nav, beside a
page or behind the hamburger, and the account's panel are lists of places to
go: their rows stand 8px in from the edge and 2px apart, and the panel's line
is as far from its rows as its edge is. A card of several rows to press
spaces them the same way. A field's list has a menu's edge and
rows, and its words start 16px from the list's edge, level with the field's.

## Three densities

A surface takes one density and keeps it for everything it holds. Two
surfaces side by side may differ; one surface never mixes two.

| | Dense | Regular | Roomy |
| :--- | :--- | :--- | :--- |
| Where | the board, a rail, a list in a pane | a page: its cards, tables, settings and dialogs | a window that holds a form |
| From the surface's edge | 12px | 16px | 24px |
| Between its items | 8px | 16px | 16px |
| Between its fields | none | 24px | 16px |
| Inside an item | 8px | 16px | a field's own 16px |
| Its controls | 32px | 40px | 40px |

- **The space round a group is never smaller than the space inside it.** A
  bar stands 12px round buttons 8px apart, and the page 16px round panes whose
  tiles stand 12px in.
- **Nearer means closer.** Things that belong together take the smaller
  step, and each level out takes the next: 4, 8, 12, 16.
- **One left edge to a surface.** A dense pane's first button, its column
  label and its tiles all start 12px in. A window's title, its fields and its
  foot's buttons all start 24px in.

## Heights

| Height | What takes it |
| :--- | :--- |
| 48px | a table's row; a large menu's row, which holds more than a line |
| 40px | a field; a button that stands with fields, as in a window's foot, a list's toolbar beside its search, or an action inside a form; the row of column labels; a page's tabs; a window's tab strip, so it is level with the label row beside it; a side nav's row, beside a page or behind the hamburger, and the account panel's |
| 32px | a button in a head, a toolbar, a page's title row or the top bar; a menu's row; the theme's field in the account panel; a small action inside content, such as a section's menu |
| 24px | a tag, and a small avatar; a small tag is 18px |

**A bar's height is its control and 12px above and below, never a number of
its own.** A head is 56px, 32 and 24. A window's foot and a list's toolbar
are 64px, 40 and 24.

## Corners

Each corner is one of the theme's six tokens, read by role. A part takes its
role's token and sets no corner of its own.

| Corner | Token | What takes it |
| :--- | :--- | :--- |
| 12px | `--frame-radius-surface`, `--frame-radius-float` | a pane, a window, a side panel, a dialog; a menu, a popover, a calendar |
| 8px | `--frame-radius-card` | a tile, a card, a table, a tooltip; a window's open tab, at its top; a switch's track; a list's dashed Add row, which stands under tiles |
| 6px | `--frame-radius-control`, `--frame-radius-item` | a button, a field, a menu's row, a side nav's row, a bus's or driver's tile, a trip bar, a notification |
| 4px | `--frame-radius-small` | a checkbox, a calendar's day, a profile picture, a choice in a track |
| round | the part's own | a tag, a count, today's date, a radio button, a toggle |

**A corner inside a corner is the outer one less the space between them.** A
pane's head is 11px inside the pane's 12px and its 1px line, and a menu's
row is 6px inside the menu's 12px and its 6px edge. A part 12px or more from
a surface's corner takes its own role's corner.

## Shadows

A part that floats takes one of the theme's three tokens, by its role. The
kitchen sink's Shadows section shows them in every theme.

| Token | What takes it | Rounded themes, down and blur | Carbon's five |
| :--- | :--- | :--- | :--- |
| `--frame-shadow-low` | a notice, a tip, a label on a map | 2px, 6px | 2px, 6px |
| `--frame-shadow-lifted` | a window, a dialog, a side panel, a selected or held trip | 10px, 28px; 8px, 24px in the Apple pair | 2px, 6px |
| `--frame-shadow-menu` | a menu, a field's list, a calendar, a popover, the top bar's two panels | 4px, 12px with 16px, 48px | 2px, 6px |

**The rounded themes have three levels and Carbon's five have one.** The
rounded are Rux 100, Geist dark, Ant dark and the Apple pair; Carbon's are
White, Gray 10, 90 and 100, with Gray 110. Carbon draws one shadow, and there
a menu joins its button, so a deeper one would fall across the button.

**What opens over a part never casts a shallower shadow than it does,** so a
menu reads as over the trip or the window it opened from. Rux 100's toast, a
dark card over a dark page, takes the menu's shadow too. In Rux 100 a pane and a
card at rest wear `--frame-shadow-rest`, the low shadow under a line of light
along the top edge; in the other themes a part level with the page casts none. A bar that stays while its content scrolls under it takes
`frame-sticky`'s own shadow, which says only that something is under it.

## What a button or a field opens

A menu, a calendar, a field's list and the top bar's two panels float: each
stands 8px clear of what opened it, `--float-gap`, with every corner curved,
and the button or field keeps its own four corners while it is open.

| | |
| :--- | :--- |
| Side | below; above, at the same 8px, where there is no room below; the roomier of the two, scrolling inside itself, where neither holds it |
| Edge | its left edge level with the opener's left; its right edge level with the opener's right when the opener is at the end of its bar or pane, so it opens back toward the start |
| Width | a field's list and a single date's calendar are as wide as the field, so both edges are level; a menu is as wide as its rows |
| The window | never past the window's edge: it slides back in; a top bar's panel stands 8px under its button, its edge level with the button's |
| A menu in a menu | 8px to the right of its menu, or to the left where the right has no room |

`js/overlay.js` places them, and `css/rux-overrides.css` holds the gap for
every floating theme.

## Surfaces

Each surface but a field is a lighter grey than the one it stands on, so what
is in front reads as nearer. The values are in `design/css/rux-theme.css`.

| Token | What it is |
| :--- | :--- |
| `--stone-100` | the page and the top bar, the darkest |
| `--stone-200` | a pane, a table or a tile on the page; the head of a window with tabs |
| `--stone-300` | a dialog, an editor or a file in front of a pane; a pane's row of column labels; a tile in a pane |
| `--stone-350` | what is raised, over the resting shadow: a card, or a secondary or tertiary button in what a page or a window holds. A menu, over its own shadow. A grey tag on a card is `--stone-200`, since the tag's own grey is one step from the card's |
| `--stone-400` | a raised button on a card or in a menu, and either under the pointer; the chosen choice in a track |
| `--stone-150` | a field, the one part darker than the pane or window it is in, inside its own brighter line, `--stone-600`; a switch's track. Nothing that is only read or pressed takes it |

`rules.html` draws what each surface means. A button in a bar is a ghost, and so
is the one beside the main action in a window's foot or a page's. A button that cannot be
used is its words alone, faint; a field that cannot is the surface it stands on,
inside a faint line. A notice in its place has no line; a toast, which floats,
has a menu's.

## Lines

A pane on the page has no line round it: its own grey and its resting shadow
part it from the page. What floats, a window or a menu, has a 1px line. The
same line parts a head from what is under it, a foot from what is over it, and
one section of a window from the next. A window with tabs has no line under
its head: the head is darker, and the open tab is the window's own grey, one
page with what is under it. A pane's row of
column labels needs no line either: its grey is `--stone-300`, a step over the pane.

## Tabs and tracks

Tabs hold different sections of one thing; a track switches the same content
to another part of it, and stands under the tabs, never over them.

- **Tabs.** Each tab is a flat shape, since only content is raised, 2px from the
  next. A closed one is half way from the head's grey to the window's, which is
  the open one's. A tab fills its row, so a button in the head over it keeps 12px
  above and below. The first runs to the window's edge and its word starts on the
  window's side. Every window's tabs stand together at the start, each
  its word's width and 16px either side, and fill the row only where they would
  end just short of the other edge or past it. Opening one moves no other. 12px of the window's own
  grey stay under the row, and once the page scrolls the tabs and that
  strip are one piece of glass.
- **A track.** Carbon's content switcher, at its own three heights. Two to
  five choices, one always chosen, each one or two words in the middle of its
  part and all of one width. The chosen one is raised, `--stone-400`, in white
  semibold; the pointer lights another without changing its words. A window's
  parts of one record, which can be more than fit, scroll across.

## The top bar

The top bar is the first row of the page, Carbon's 48px tall: 32px buttons,
8px apart, 16px from the window's sides and 8px from the bar's top and foot.
A pane starts at the bar's foot with no gap of its own,
`--frame-header-gap`, and a page that keeps Carbon's 32px over its content
keeps 16px of it. The menu
button's left edge is level with the left pane's, and the account's button
with the right pane's. That button's picture is 24px, so its fill shows
round it as the others' does round an icon.

What the bar holds is a step larger than the same parts below it, so it is
not the faintest row of the page: a 20px icon in a 32px button, where every
other 32px button has 16px, the app's name at 16px, and a logo in its place
at 20px. Its icons are all white.

It is the page's own sheet with no line under it at rest; the line shows
once the page has scrolled under the bar, drawn in over the first 8px. A
page that scrolls inside a box of its own, and not as a whole, never shows
it.

## A phone and a finger

The heights above are a pointer's on a wide window. A narrow window and a
touch screen each change them, and a phone is both.

| | |
| :--- | :--- |
| Below 672px, touched or not | the top bar is Carbon's: 48px tall, on the window's edges, its buttons 48px squares; a head's or a toolbar's 32px buttons are 48px, with no 12px round them |
| On a touch screen, at any width | a field and a 40px button are 48px, so a window's foot is 72px; a small button and every row of a menu, a field's list, a side nav and the account panel are 44px |
| On a phone with no mouse | a window's sides are 16px |

The top bar goes by width alone, so on a touch tablet its buttons stay 32px.

## Placing a new part

1. **Which surface holds it?** That gives the density: its edge, its gap and
   its control size.
2. **Does it stand with fields or in a bar?** With fields it is 40px; in a
   head, a toolbar or a title row it is 32px.
3. **What is its role?** That gives the corner token.
4. **What does it belong with?** The nearest thing takes the smallest step
   that still reads, and each level out the next.
5. **Where is the surface's edge?** It starts on that edge, with everything
   else on the surface.
