---
name: feature-map
description: Keep the apps' feature maps true to the screen. Use whenever a change adds, removes, renames or moves something a person sees or presses — a button, menu item, tab, panel, page, label, keyboard key or shortcut — or changes what one needs first or which file owns it, and before committing such a change; also when the commit hook prints a feature-map reminder, or when rux asks to check, refresh or rebuild a map. The map row changes in the same commit as the code.
---

# Keeping the feature maps current

Each app's `docs/feature-map.md`, and `docs/feature-map.md` at the root for
Home, the log-in and the account, says where a feature is on screen, how to
reach it, what it needs first and which files own it, **named as the screen
names it**. `AGENTS.md`'s "a feature on screen" row lists them. A session
reads the map to find a feature instead of reading the code, so a row that
no longer matches the screen sends the next session to the wrong place.

## On every change to what is on screen

1. **Find the row.** Search the app's map for the old label, the page or
   the owning file. A label can sit in more than one row, and in the
   "What saves" part.
2. **Change it to what the code now says.** Copy the label from the HTML or
   the script that writes it, character for character, ellipsis included.
   Say where it now is in a person's words: the bar, the foot bar, a
   panel's head, under a heading the screen shows.
3. **Add a row** for a new feature a person would look for, or a new page;
   **delete the row** of one that is gone. A small control inside a feature
   already listed joins that row rather than getting its own.
4. **Follow its needs and its files.** A feature that now needs a log-in,
   the owner, a selection or the Mac helper says so; a feature whose code
   moved names the file it moved to.
5. **Commit the map with the code,** in the same commit, as `AGENTS.md`
   asks of every document.

Nothing to change when the change is a colour, a spacing, a font, an icon
drawn differently or text a person reads but never looks for. Say so in the
report rather than touching the map.

## Checking a row

Look at the row on :8641 in rux's Chrome, through Claude in Chrome, as
`docs/checking-in-a-browser.md` says: reach the feature using only the row,
and read its label from the page. Look only; a button in the map's "What
saves" part is never pressed. A row that could not be reached says why in
the report.

## Refreshing a whole map

When rux asks, or a map has drifted far: read the app's pages and scripts
for every visible label, read the running app on :8641, and compare both
with the map, one part at a time. Change what is wrong in place. Then reach
three rows in Chrome, chosen from different parts of the map, and report
which matched.

## What a map is not

It is not the inventory of every element, a history of what moved, or a
how-to. A row is one line: no reasons, no dates, no "was". `AGENTS.md`'s
Documents rules hold, and `tools/check-docs.mjs` fails a map that names a
file that does not exist.
