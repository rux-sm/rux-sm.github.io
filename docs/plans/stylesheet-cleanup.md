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
- **The Scheduler's own parts live in `app.css`,** which every Scheduler
  page links, the Forms page included.
- **An app's `theme.css` holds everything one theme changes,** its colours
  and its rules for that theme alone, as Design keeps each theme in one
  place; `overrides.css` and `app.css` hold the rules for every theme.
- **A window fills a phone's screen only in the Scheduler;** every app's
  window gives its fields `field-02`.
- **The stack's `min-inline-size: 0` stays in each app,** scoped to that
  app's own region: on every page it would also reach the account panel's
  stack, which takes its width from its content and folds to nothing
  while the panel is closed.
- **A theme family's shared rule may be followed by one theme's exception**
  where splitting it would only add rules, as the tertiary button's ring
  and the header's frame lines are.
- **A theme list is written out where it is used,** since CSS cannot
  name a selector list; a value used more than once is a custom property
  on the theme's own rule, as `--pixel-dark-cut` is.
- **A file is read in the order of the page.** Design's
  `rux-overrides.css` keeps one section per theme, after the repairs every
  theme shares.

## Questions

None open.

## Tasks

- [ ] Gather each Scheduler component's rules in `scheduler/app.css` into
  one place: the trip bar is written in six places, the bus head in four,
  the roster's name in three.
- [ ] Reorder `rux-overrides.css` into the shared repairs, then one
  section per theme, as its opening says, checking hover, focus and open
  states as well as the snapshot, since order decides ties there.
