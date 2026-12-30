---
type: reference
---

# Choices a project makes

What can be picked when a page is started, and where each option comes from.
**Every option here is attested**: a template or a sink fragment renders it,
diffed against a Carbon capture. Nothing is offered that the gates would refuse.

Two layers offer them:

| Layer | Offers |
|---|---|
| **Builder** `builder.html` | a template, its answers, marked blocks from `sink/` and `templates/`, a live preview, and the HTML to take away. A new app starts from its download. |
| **Skill** `design-page` | composition: which shell parts, which fields, which buttons, which blocks; then the gates |

## Page shape — pick one

Each is a complete page with the shell. Start from the one nearest the job;
the second column is the suggestion.

| Template | Use it when |
|---|---|
| `app-shell` | nav and header, nothing else yet |
| `dashboard-page` | a few numbers and a table, read more than edited |
| `table-page` | a list of records: sort, select, page |
| `form-page` | create or edit one record |
| `detail-page` | read one record, with actions |
| `document-page` | read one document top to bottom, in order |
| `search-results-page` | a query, facets that narrow it, and what came back |
| `settings-page` | grouped controls that save |
| `wizard-page` | one step of a multi-step flow |
| `schedule-page` | dates and times |
| `empty-state` | nothing to show yet |
| `error-state` | something failed |
| `game-hub` | a game's front page: picture tiles to pick from |
| `game-play` | a game being played: the board, its keys and the finish |
| `game-player` | who is playing a game, and what they can set |

The three game pages are copied together. Each is one column a phone wide,
centred on every screen. Below 66rem one bar of places along its foot is the
way round, and a game being played has none; from 66rem every page takes the
header instead, the places as its links, as every other app has.

## UI shell — one, with parts

Carbon ships one shell and Design carries one attested build of it: a dark
header with the product name, header nav links, one global action with its
right-hand header panel (**the account panel**) and a left side nav,
expanded, fixed. One thing is a choice and five are not:

- **Header nav links**: present or absent.
- The global action: one ships, the account, which is the person's picture
  once someone is logged in. Notifications and help are not beside it: an
  icon-only button with no handler is an affordance that lies. Add one in a
  product when it does something, in Carbon's prescribed order.
- Side nav: the expanded, fixed variant is captured, and no
  collapsed-by-default; ask before offering one. The rail, `--ux` with
  `--rail`, is that nav 3rem wide from 66rem, for a page that needs the
  width; `composing-pages.md` 3.3 says how the frame clears it.
- The account panel: every app has the same one, written once in
  `tools/lib/shell.mjs` and spliced into each template by
  `tools/inline-account.mjs`. It holds who is logged in, Profile, the theme
  and Log out, and under them the apps that account can open, left out
  where there is only the app the page is. The theme is saved in the browser
  under one key every app on the origin shares, so a choice made in one app
  is the choice in all. `js/theme.js` applies it before first paint,
  `js/profile.js` keeps it.
- The shell's theme: the header is `g100` by Carbon's own guidance under
  Carbon's four. A theme above those four is the page's own, so the shell
  takes it too, on that theme's `layer-01`, or on the page's own background
  for the themes `js/theme.js` names flat. Gray 110's bar is its page's
  black, with a line under it and Carbon's 16px between it and a pane, and
  its panels fit what they hold with Carbon's border, as Carbon's four have.
  Its bar is black glass, which Carbon has not: what scrolls under it blurs
  as it passes, and its line is #262626, a step softer than Carbon's.
- The mark: it is the brand, not a choice.

## Theme — ten, all offered, one the default

`white`, `g10`, `g90`, `g100` from Carbon, and the six blocks in
`css/rux-theme.css`: `g110`, `geist-dark`, `ant-dark`, `apple-light`,
`apple-dark` and `rux-100`, each the
same theme in every app. Every page offers all ten, and any theme saved
in the Theme Creator, in its account panel and a visitor's choice wins; what a project chooses is
the DEFAULT, on `<html>`. Suggestion: `white` or `g10` for a page read at
length, `g10` when cards should stand off the page, `g90` or `g100` for a
dark tool.

Gray 110 is Gray 100's layers one step down on a black page, its selected
and hover layers too, so a sorted column or a selected row is one quiet step
over its layer, as in Gray 100, and not the bright block Gray 100's own values
make on it, and a hover stays under selected. Unlike Carbon, it rings a tertiary button, a content switcher and a
selectable tag in its strong grey, not white, since a white ring on black
reads as an empty field; the switcher's selected option keeps its white fill.

## Page width — narrow or wide

The shell stands on the window's edges and the content in a frame. The
header's bar spans the window, with its menu button and name at the left and
its actions at the right; the side nav stands at the left edge and the
header's panels open at the right one. They are there on every page and in
every theme, as Carbon's UI shell has them, so what a person reaches for never
moves from one app to the next. Geist dark's bar, and Rux 100's from 672px
up, keep 16px around their 32px buttons. CSS draws all of it, so the first
paint is the final layout. A narrow page's content is 76.25rem (1220px) centred in the
window, as Geist's pages are, or the window where it is narrower: a reading
width, right for prose and forms, and the default on every template. Beside a
nav that stands open its text stands in the middle of the room beside the
nav. A page whose outer grid carries Carbon's own
`--full-width` modifier declares `data-frame="wide"` on `<html>` to be wide:
its content is that grid at 99rem
(1584px), Carbon's `max` breakpoint, centred in the window, or the window
less a 16px margin either side where it is narrower. It keeps that width
whatever opens in it, so a panel takes its width from the work beside it and
no edge of the page moves. It is the choice for a page that is worked in
rather than read, such as a board or a wide table, and the scheduler's board
takes it. A wide page that should fill the window declares
`data-frame="wide fill"`, a frame that is the window itself. No theme
draws the frame's edges. Attested by `elements-grid--full-width` and `sink/grid.html`.
Suggestion: narrow unless the page's main thing is wider than a paragraph.
Wide is one attribute on `<html>`, beside the grid's own modifier.

## Corners — the theme's

A theme's corners are six values it says once in `css/rux-theme.css`, which
Design's rules and an app's own parts read, each with a fallback of `0px`, so
a theme that says none is square. An app's own parts read them by role:
`--frame-radius-surface` for a box that stands on the page, such as a pane or
a board; `--frame-radius-item` for one that stands on a surface, such as a
tile, a row, a cover or a picture; `--frame-radius-card` for a card;
`--frame-radius-control` for a button or a field; and `--frame-radius-small`
for a mark or a swatch. An app sets no corner of its own for a
theme. A pane's edge is the theme's too: `--frame-edge-surface`, read with
`0 solid transparent` to fall back on, so an app sets no line of its own for
a theme either.

A shadow is one of three, by what the part stands over:
`--frame-shadow-low` for a notice, a tip or a label on a map;
`--frame-shadow-lifted` for a window, a dialog, a side panel and what is
selected or held; and `--frame-shadow-menu` for what opens over those. Every
theme has all three, though in Carbon's own they are one shadow, so they need
no fallback, and an app types no shadow of its own. Rux 100 has a fourth for a
part at rest, which `docs/layout.md` describes.

## Fields — regular or fluid

Ten controls exist in both styles: text input, text area, select, number
input, search, date picker, time picker, and the list-box three — dropdown,
combo box and multi-select. Fluid packs the label inside the field's box so
a dense form aligns; regular keeps the label above and is what every other
control matches. Suggestion: regular unless the whole form is fluid, since
Carbon does not mix them in one group. Only checkbox, radio and toggle have
no fluid form.

## Translucent surfaces — shared recipe

Use `frame-sticky frame-translucent` for a sticky surface that should reveal
content passing behind it. The shared recipe mixes the active theme's
`--rux-layer-01` at `--rux-surface-translucent-opacity-01` (62%) over a 16px
backdrop blur that saturates what is behind to 160%, and turns solid for a
reader who asks for reduced transparency. A product can set
`--frame-translucent-color` or `--frame-translucent-strength` on a specific
surface when its art or text needs a different treatment. A surface that
stands over content from the start, such as a row over a picture, adds
`frame-translucent--over` and is the same glass at once. Existing layer and
field tokens stay opaque and unchanged.

A small control standing on art or a tinted surface, such as a chip over a
coloured header, takes `--rux-layer-translucent`, with
`--rux-layer-translucent-hover` under the pointer: the theme's primary text
colour at `--rux-layer-translucent-strength` (14%) and
`--rux-layer-translucent-hover-strength` (24%), so the colour under it shows
through in every theme. A control drawn in another ink mixes that ink at the
same two strengths.

A list-box control takes fluid on its wrapper, `rux--list-box__wrapper--fluid`,
rather than a `--fluid` class of its own, which is why it reads as missing.

## Buttons — kinds, sizes, states

- **Kinds**, seven: primary, secondary, tertiary, ghost, danger, danger
  tertiary, danger ghost. Suggestion: one primary per view, secondary beside
  it, ghost for the quiet action, danger only for the destructive one.
- **Sizes**, five: `xs` `sm` `md` `lg` `xl`, and `lg` is the default with no
  size class. Every template button is bare `lg`, the one toolbar
  (`table-page`) included. Carbon's own guidance, unattested here, is
  "sm inside tables and toolbars" and `xl` only for a hero action.
  `expressive` is a type-scale variant, not a size.
- **States**: disabled, loading, selected. The page sets them; they are not
  choices made at creation.

## Data tables — five row densities

- **Densities**, five: `xs` `sm` `md` `lg` `xl`, written as
  `rux--data-table--<size>` on the `<table>` itself, never on a wrapper. All
  five are attested in Carbon's captures and demoed in `sink/table.html`.
  `lg` is the default: every table here uses it, and `.rux--data-table tr` is
  already 3rem without a density class. Suggestion: `lg` for a table people
  read a row at a time, `sm` or `xs` to see many rows at once, `xl` only where
  a row holds two lines.
- **A row will not shrink below what it holds.** A selection column's checkbox
  floors every row at 41px, so `xs` and `sm` look identical there. Pick density
  for a table you have looked at.
- **The toolbar does not shrink with the table.** Carbon pairs a small table
  with `cds--table-toolbar--sm`, which is not compiled here.

## Content blocks

Anything in `sink/` can be dropped into a page body; the kitchen sink is the
catalogue and `sink/ORDER` the index. The skill offers every fragment by name.
The builder offers only what carries a `BLOCK:BEGIN` marker, plus every
REPLACE region of a template's `<main>`, because a whole fragment brings `ks-`
wrappers that `css/rux.css` does not style and specimens a page does not want.
`builder/blocks.json` is the list, and `tools/check-blocks.mjs` keeps it a
verbatim copy of its sources.

## Where a block may go — evidence, not permission

**Nothing refuses a block.** The builder offers every block in every slot
(`builder/page.mjs`). It sorts and labels them, so the reader can tell one kind
of choice from another:

| | |
|---|---|
| **An attested placement** | a block in **its own source slot**. `templates/detail-page/metric-row` in `detail-page/body`, and nowhere else. |
| **The same recorded layout** | a slot whose enclosing grid, grid column and stack classes are identical to the ones the block was marked in. **Evidence about a placement, never a verdict on one.** |

A `sink/` block matches no slot, because a sink fragment has no grid ancestry to
record.

**The grid is part of the signature.** `form-page` opens
`<div class="rux--css-grid">` and `wizard-page` opens
`<div class="rux--css-grid rux--css-grid--with-row-gap">`; their columns and
stacks are identical, and comparing only those would match blocks between them
that do not fit.

**What the comparison cannot see:** layer, siblings, what sits above in the same
stack, the frame, the theme, and the traps in `docs/composing-pages.md` §3.
§3.1 is the example: a `rux--tile` inside `layer-two` is invisible on a plain
page, and no class signature sees it. §3.10 is the general rule: an unattested
composition inherits no spacing, there may be no fix, and no gate reads it.

So a matching layout means the repository has *seen* an arrangement like this
one, not that this one works. `builder/guide.json`'s `reviewed` field records
whether rux has read a suggestion.
