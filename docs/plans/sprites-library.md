---
type: plan
---

# Plan: Sprites keeps its drawings in the account

## Goal

Sprites' gallery is a library that belongs to the login, not to a folder on
one Mac. Any browser on any machine, Safari and an iPhone included, opens
the same drawings after logging in, saves into them, and needs no folder
picked. The checkout gets its files from the library in one step, in Chrome
on a Mac that has it: a copy of every drawing, and the file of each app
element a drawing is shown as, such as one of Emu's console pictures.

## Decisions

- **The library is a private Supabase bucket, `sprites-library`, open to
  the owner alone,** with the same four rules on `is_owner()` that
  `emu-collection` has, because Sprites is rux's until another account is
  given it. The bucket is made in the dashboard and its rules are one
  migration shown to rux and applied on a yes, as `AGENTS.md` says.
- **A drawing in the library is a 1× PNG under its name,** such as
  `nes-logo.png`, the same file Sprites saves now, so Open already reads it
  and a Sprites P3 drawing keeps its Display P3 profile. Names are flat,
  with no folders.
- **Save writes to the library.** Rename, Duplicate and Delete act on the
  library, and Delete still asks first. A name another drawing holds is
  written over only on a second Save, as now.
- **The larger PNGs and SVG are downloads,** a Download beside Save, since
  they are copies for somewhere else and the library holds the drawing.
- **The draft stays in the browser, one per tab,** as `sprites/data.js`
  keeps it now, and stands as Not saved until Save puts it in the library.
- **With no login, as on `npm run serve` at :8640, there is no library:**
  the gallery is New drawing and Browse, and Save downloads.
- **The checkout gets its files from the library, by one button.** Which
  drawing each element shows is recorded in the library, beside the
  drawings, in place of `sprites/assigned.json`. Saving, renaming or
  deleting a drawing on any machine marks it as changed. In Chrome with the
  checkout allowed, the gallery's bar offers Write to checkout, which
  makes `sprites/art/` match the library and writes the 1× PNG of every
  element a changed drawing shows, then clears the marks; nothing else
  needs the folder.
- **`sprites/art/` stays, as the library's copy in git,** because Supabase
  keeps no older versions of a stored file and git keeps every version
  committed.
- **A stored folder link that stops answering is asked for again.** If
  Chrome does not say within a few seconds whether the checkout may be
  used, Sprites forgets that link and shows Allow, so a broken link can
  never leave the gallery blank.
- **The 24 drawings in `sprites/art/` move into the library once,** by a
  button the gallery shows while `sprites/art/` holds drawings the library
  lacks. Emu's own files in `emu/brand/` stay where they are.

## Questions

None open.

## Tasks

- [ ] Make the `sprites-library` bucket in the dashboard and apply its four
      owner rules as one migration, on rux's yes; add it to
      `docs/database-access.md`.
- [ ] Give `sprites/data.js` the library: list, read, write, rename,
      duplicate and delete drawings, and read and write the element record.
- [ ] Make the gallery and Save use the library, Download take the larger
      PNGs and SVG, and the no-login page work with downloads alone.
- [ ] Move the element record into the library, add the changed mark and
      Write to checkout, and take `sprites/assigned.json` out.
- [ ] Ask again for a stored folder link that does not answer.
- [ ] Add the one-time move of `sprites/art/` into the library, and run it.
- [ ] Update `sprites/README.md` and `emu/docs/drawing-consoles.md`, and
      check in Chrome on :8641 and in Safari: a drawing saved in one shows
      in the other, and Write to checkout writes an element's file.
