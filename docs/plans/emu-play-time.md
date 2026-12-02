---
type: plan
---

# Plan: Emu keeps time played, and a playlist takes a picture of rux's own

## Goal

Emu says how long each game has been played and how many times, so the
chosen game's line, Sort and a playlist of the most played have something
to stand on; and a playlist can show a picture rux uploads, where a game's
picture does not say what the playlist is.

The code is `emu/library.js`, `emu/data.js` and `emu/app.css`; the time is
kept in `emu_notes`, and the picture in the `emu-collection` bucket.

## Decisions

Time played:

- **The page counts it, with no change to the helper.** It already asks
  the helper every three seconds while a game plays, so it adds the time
  between two answers, and never a gap of over two minutes, which is the
  Mac asleep.
- **It is written every five minutes and when the game stops,** so a
  closed page loses five minutes at most.
- **`emu_notes` gains `seconds_played` and `times_played`,** beside when
  the game was last played, written by the owner as that is.
- **The chosen game's line says it after when it was played,** as hours
  and minutes, and Sort gains Most played.
- **Emu makes a fifth playlist, Most played,** the 24 with the most time.

A playlist's own picture:

- **The picture is a file in the `emu-collection` bucket,** named by an
  `emu_files` row of the account's, as a save's bytes are, so the
  bucket's rules already cover who reads it.
- **It is chosen from the playlist's menu, Upload a picture,** shrunk in
  the page to 512px before it is sent, and Remove the picture puts the
  game's back.

## Questions

## Tasks

- [ ] The two columns on `emu_notes`, as SQL for rux's yes.
- [ ] Count the time while a game plays and write it.
- [ ] Say it on the chosen game's line, and Sort by it.
- [ ] The Most played playlist.
- [ ] A playlist's uploaded picture: the column, the upload, the menu.
