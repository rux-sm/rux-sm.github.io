---
type: plan
---

# Plan: the Pokémon page's left pane lists every game

## Goal

The Pokémon page's left pane is Games: every main Pokémon game in the
Library, in the order the games came out, each a row with its cover. The
chosen game opens under its row the saves Games keeps of it, the one in use
first, and the page opens whichever of them is picked. Nothing a row says
is said again on the trainer card.

## Decisions

- **A game's row is its cover, its name and one line:** the time played of
  the save in use, with how many saves it has where it has more than one,
  as "3 saves · 0h 14m". The trainer's name, ID, badges, money and counts
  are the trainer card's alone, and the card drops the game and time,
  which the row says.
- **The order is the games' own,** generation by generation and, inside
  one, as they came out: Red, Blue, Yellow, Gold, Silver, Crystal, Ruby,
  Sapphire, FireRed, LeafGreen, Emerald, Diamond, Pearl, Platinum,
  HeartGold, SoulSilver, Black, White, Black 2, White 2, X, Y, then each
  later game as the engine reads it. `CODES` in `games/pokemon/app.js` is
  put in this order and the list follows it, so a game has one place that
  names it.
- **A game in the Library with no save is listed, its cover faded,** with
  "No save yet". Chosen, the middle says to play it from the Library to
  start one, and the boxes are not shown.
- **The saves under a chosen game are its cards:** the one in use, then
  those out, newest first, read from `emu_cards` and the files under
  `cards/` through `R.data`, since `R.carry` is only there with a helper.
  A card in the bin is not listed. One with a note shows it under its name.
- **A game whose saves Supabase cannot open is listed as not readable,**
  as a save is now.
- **A save picked that is not in use is opened where it is,** its files
  under `cards/<id>/` read and written by the page, so the save in use is
  not touched and it works on a phone, where no helper swaps saves. Save
  keeps the card as it stood among its copies before writing it, as every
  write keeps the save first.
- **On a phone the games stay one row across,** cover and name, and the
  chosen game's saves are a menu from its tile, because a list under a
  tile does not fit a row across.

## Questions

None open.

## Tasks

- [ ] The left pane as Games: every Pokémon game in the Library in the
      order above, its cover, name and line, a game with no save faded;
      the trainer card without the game and time.
- [ ] Under the chosen game, its saves, the one in use ticked; picking
      one opens it where it is, and a Save writes the save that is open.
- [ ] On a phone, the chosen game's saves as a menu from its tile.
- [ ] Check in Chrome on :8641 with Platinum's three saves, a game with
      no save, and a trade between two saves; then move the left pane's
      decision into `games-pokemon.md` and delete this plan.
