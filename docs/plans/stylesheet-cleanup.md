---
type: plan
---

# Plan: Every stylesheet clean and in its place

## Goal

Carbon's compiled sheet stays untouched, and every hand-written rule sits
in the one file that owns it, once, with no dead rule, no rule that undoes
another and no comment about the past. Nothing on any page changes.

`design/css/rux.css` already meets this: a fresh compile gives the same
bytes, and `design/tools/build.mjs` lists the four changes the build makes
to Carbon's output. Theme tokens and their values are left alone; the
theme work is [theme-consistency.md](theme-consistency.md), and this plan
does not repeat its tasks.

## Decisions

- **No visible change.** Every task snapshots the computed styles of the
  pages it touches, in every theme, before and after, and the two must
  match; a difference is a bug in the task, not a new look.
- **One task, one commit,** so any one can be undone on its own.
- **A fix every app needs moves to Design,** in `rux-overrides.css`, and
  the copies in the apps are deleted in the same commit.
- **The Scheduler's own parts live in `app.css`,** and every Scheduler
  page links it, the Forms page and the Buses page included; their not
  linking it is why about 600 lines of the Scheduler's own parts sit in
  `scheduler/overrides.css`.
- **A file is read in the order of the page.** Design's
  `rux-overrides.css` keeps one section per theme, after the repairs every
  theme shares.

## Questions

None open.

## Tasks

- [ ] Delete the dead rules left in `scheduler/app.css` and
  `scheduler/theme.css`: `scheduler-tip__go`, `scheduler-bar--cyan`,
  `scheduler-bar--cool-gray`, `scheduler-pair--end`, `scheduler-def`,
  `scheduler-times`, `scheduler-hotel`, `scheduler-figures__ampm` and
  `scheduler-toolbar__weekrow--loading`.
- [ ] Point Rux 100's picked-day rule in `rux-overrides.css` at the class
  the calendar sets, `.rux--date-picker__day.selected`; it names
  `.flatpickr-day.selected`, which nothing carries.
- [ ] Move to Design the fixes three apps repeat: `.rux--side-panel[hidden]`
  (Scheduler, Games, Money), the stack's `min-inline-size: 0` (Notes,
  Games, Scheduler) and the side panel's `max-inline-size` (Games, Money).
- [ ] Move the Scheduler's generic Carbon fixes to Design: the side
  panel's grid and title ellipsis, fields in a modal and on layer three,
  the full-height phone modal, the avatar's fit, the empty file
  container and the disabled action button's border.
- [ ] Move the Scheduler's own parts out of `scheduler/overrides.css` into
  `scheduler/app.css` (team chat, toast, print toolbar, logo, people,
  drafted, copies), and link `app.css` from `print.html` and `buses.html`.
- [ ] Move the colours and per-theme rules in `scheduler/overrides.css`
  (the Gray 110 team panel, Geist's logo, status fills, today's tab fill,
  the ghost button's text) to `scheduler/theme.css`, and the layout rules
  in `scheduler/theme.css` (the four heads, rux-dark's board, Apple's
  bar, the contacts menu, the today blocks) to `scheduler/overrides.css`
  or `app.css`.
- [ ] Merge the duplicated rules in `scheduler/theme.css` (the contacts
  menu twice, the today blocks twice, three repeated region blocks) and
  the rules there that undo another: the card's tokens and shadow set
  three times, the close button's corner set per theme and reset.
- [ ] Gather each Scheduler component's rules in `scheduler/app.css` into
  one place: the trip bar is written in six places, the bus head in four,
  the roster's name in three.
- [ ] Delete the rux-dark rules in `rux-overrides.css` that set a corner
  to 0 after a shared rule that already reads `--frame-radius-*`, which
  is 0 in rux-dark; change the shared rules that write a corner as a
  number to read the token.
- [ ] Merge the rules in `rux-overrides.css` that a later rule undoes: the
  disabled field and the toggle for geist-dark then rux-dark, the
  secondary and tertiary borders, the header panel's border set five
  times, the active header action's image set four times, the pixel-dark
  toggle written twice.
- [ ] Say each repeated value once in `rux-overrides.css`: the Geist,
  Apple and pixel font stacks, the pixel-dark cut corner written five
  times, and the theme lists repeated on 150 lines.
- [ ] Reorder `rux-overrides.css` into the shared repairs, then one
  section per theme, and rewrite its opening comment to say what the file
  holds now.
- [ ] Rewrite every comment that records the past (dates, "was", "used
  to", "measured on") to say what the code does now, in `rux-overrides.css`,
  `rux-theme.css`, `scheduler/overrides.css`, `scheduler/theme.css`,
  `money/app.css` and `paint/app.css`; and fix the opening comment of nine
  app sheets that point to a `design/AGENTS.md` that does not exist.
- [ ] Give the raw motion in `pixels/app.css`, `games/app.css` (the 800ms
  step) and `rux-game.css` (the waiting pulse) Carbon's curves and
  durations, or a comment saying Carbon has none.
