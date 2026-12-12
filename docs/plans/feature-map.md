---
type: plan
---

# Plan: a feature map, so a session finds and checks a feature without rediscovering it

## Goal

A session told "the Forms panel" or "Add legs" opens one short reference and
learns, in one row, where it is on screen, how to get there, what the page
needs before it shows it, which files own it, and what to watch for when
checking it in a browser. The ways of checking a page without saving,
logging in or touching rux's settings, now kept only in Claude's private
memory, move into the repository, so every session has them.

## Decisions

- **A reference document, not a skill,** because a skill only adds steps and
  AGENTS.md already says how and where to check; a "verify" skill waits until
  a few real checking runs show what it should say.
- **The Scheduler first, in `scheduler/docs/feature-map.md`,** because it is
  the one app big enough that sessions reread code to find a button; the
  other apps get a map only when one of them proves the same.
- **Named the way the screen names it:** the side nav label, tab, button or
  menu item as it reads, so rux's words and a Chrome tool's find-by-text both
  land on it.
- **One row per feature, five columns:** the feature, where it is (page and
  click path), what it needs (log-in, a trip of more than one leg, a Claude
  key), the files that own it, and the gotcha, if any, in one line.
- **It links to `screen-inventory.md` instead of describing behaviour,**
  because the inventory is the one home for what a screen does; the map says
  only where and how to reach it.
- **No test ids are added to the pages.** The Chrome tools find elements by
  visible text and role, so the map names the label instead.
- **The browser-checking tricks become one site-wide how-to,
  `docs/checking-in-a-browser.md`,** since most apply to every app: seeing
  the board without a log-in, testing a theme without saving it, phone width
  in Chrome, the pane needing to be visible, colours read with transitions
  off, drags that start but never drop, print measured as screen rules.
  `scheduler/docs/proving-a-save.md` stays the home for writes and is linked.
- **Kept current by the same rule as every document:** a change that moves,
  renames or adds a feature updates its row in the same commit; no scheduled
  job, because `npm run check` already fails when a named file goes missing.
- **AGENTS.md's "Where things are" gets one row** pointing at the map and the
  how-to, so a session finds them without being told.

## Questions

- Is the Scheduler alone the right start, or should Games and Pixels get a
  map in the same pass?

## Tasks

- [ ] Write `docs/checking-in-a-browser.md` from the checking notes in
      Claude's memory, each trick in a few lines, linking
      `scheduler/docs/proving-a-save.md`; then delete those memory notes so
      each trick has one home.
- [ ] Write `scheduler/docs/feature-map.md`: one row for each side nav page,
      each editor tab, each board toolbar button and panel, and each bar and
      ⋮ menu item, read from the running page in Chrome on :8641, not from
      code alone.
- [ ] Link both from the Scheduler `README.md`, the root `README.md`'s docs
      row and AGENTS.md's "Where things are", and run `npm run check`.
- [ ] Prove the map by using it: pick three features at random, reach each in
      Chrome by its row alone, and fix any row that was not enough.
