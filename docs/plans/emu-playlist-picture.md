---
type: plan
---

# Plan: A playlist takes a picture of rux's own

## Goal

A playlist can show a picture rux uploads, where a game's picture does not
say what the playlist is.

The code is `emu/library.js`, `emu/data.js` and `emu/app.css`; the picture
is kept in the `emu-collection` bucket.

## Decisions

- **The picture is a file in the `emu-collection` bucket,** named by an
  `emu_files` row of the account's, as a save's bytes are, so the
  bucket's rules already cover who reads it.
- **It is chosen from the playlist's menu, Upload a picture,** shrunk in
  the page to 512px before it is sent, and Remove the picture puts the
  game's back.

## Questions

## Tasks

- [ ] A playlist's uploaded picture: the column, the upload, the menu.
