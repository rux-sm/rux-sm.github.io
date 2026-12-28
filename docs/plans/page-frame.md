---
type: plan
---

# Plan: One page frame, narrow by default

## Goal

Every page of every app has the same shell in the same place: the header's
bar spans the window, its menu button and name at the left and its actions
at the right, the side nav at the left edge and the header's menus at the
right one, in every theme. Only the content stands in a frame. The frame is
narrow by default, a column centred in the window, and a page
that is worked in rather than read, the scheduler's board first, opts into
a wide frame of a fixed width, and what opens beside its work takes width
from the work rather than widening the frame. CSS draws the frame, so the
first paint is the final layout and nothing moves once the scripts load.

## Decisions

- **Narrow is Design's default and needs nothing from a page.** Home, LN
  Guide, the games and Design's own pages are framed without code of their
  own.
- **Narrow is 76.25rem,** Geist's 1220px container and the width the
  content's frame already is, so a framed page keeps its width.
- **The shell never moves.** In every theme and on every page the header's
  contents, the side nav and the header's menus stand on the window's edges,
  as Carbon's UI shell has them, so the buttons a person reaches for are in
  one place in every app. Geist dark, Rux dark and Rux 100 hold the header's
  contents, the nav its menu button opens and the menus 16px in, on every
  page alike, and rule a frame that stands in from the window with two
  hairlines down its text's edges.
- **A nav that stands open stands on the window's edge,** and the content
  beside it keeps the nav's width clear, so its text stands in the middle of
  the room beside the nav.
- **Wide is the one opt-in, declared as `data-frame="wide"` on `<html>`** by
  a page whose content is Carbon's full-width grid, `rux--css-grid--full-width`,
  Carbon's own mark of a page worked in rather than read. The frame in
  `design/css/rux-overrides.css` reads the declaration, not the tree, since a
  `:has()` on `body` costs every change to the page a full style pass.
- **Wide is 99rem,** Carbon's `max` breakpoint and its grid's widest, centred
  in the window, or the window less a 16px margin either side where it is
  narrower, the content standing on that margin. It is the
  narrowest width that keeps the scheduler's seven days at their 160px
  minimum beside any one panel, the 24rem document panel the widest.
- **A wide frame keeps its width whatever opens in it.** A panel takes its
  width from the work beside it, so opening one moves no edge of the page.
- **A wide page that should fill the window says so** by declaring
  `data-frame="wide fill"`, a frame with no edge and no lines, as every
  Scheduler page does.
- **Design places the whole shell,** so no app lines its header up with its
  content in code of its own.
- **CSS draws the frame on the first paint.** No script measures a page to
  size or centre it; a script may round a size to whole pixels, which moves
  nothing a person can see.
- **The scheduler opts into wide and keeps no framing of its own.** Its days
  share the frame down to their minimum, in every theme, rux-dark's 167px
  among them, and two panels that do not fit beside the week take the
  board's existing rule, the list over the week beside the editor.

## Questions

None open.

## Tasks

- [ ] Design: a template page on the wide frame, with its `BEHAVIOUR:`
  evidence, beside the narrow templates.
- [ ] Every app: its pages checked in the narrow frame at a phone and a
  laptop width, and the website's copy of Design's build checked once it is
  next copied.
