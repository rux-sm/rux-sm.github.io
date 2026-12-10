---
type: plan
---

# Plan: the Pokémon page as a game pane beside a bank pane

## Goal

The Pokémon page has the games list at the left and two panes of one width
beside it: the chosen save's, its party over its box, and the bank's, its
box. The trainer's facts stand in the chosen game's tile, so the party is
shown once, and a Pokémon picked is shown in a strip at the top of its own
pane, so nothing slides in over the boxes.

## Decisions

- **The chosen game's tile grows to hold its trainer:** ID, time played,
  money, Pokédex caught and seen, and the badges, under the cover and name.
  The trainer's picture and the party leave the right of the page.
- **Each pane opens with a strip of one fixed height,** so the boxes under
  it never move: the Pokémon picked in that pane, or a line asking for one.
  The strip holds its picture, name and level, whether the games accept it,
  nature, ability, trainer, where it was met, the game it is from, and its
  four moves.
- **The game pane is the save's party over its box,** the bank pane the
  bank's box, at one size, so a slot on one side matches one on the other.
- **The Pokémon's pane, its button in the bar and the layout's third column
  go,** since nothing is left in them.
- **Copy Showdown set and Save as a file move into the strip** as two icon
  buttons beside the name.

## Questions

- **Where do Edit and "can learn as it evolved" go?** Their fields do not fit
  a strip. Proposed: a dialog from an Edit button in the strip, as Rename
  box is a dialog, which Done closes.
- **Where do a living dex's Forms and Where to find it go?** Proposed: in
  the bank's strip in place of met, from and moves, since a living dex slot
  has no moves of its own to show.
- **What does a phone show?** Proposed: the games row across the top as
  now, then the game pane over the bank pane; the trainer's facts as the
  game pane's strip until a Pokémon there is picked.

## Tasks

- [ ] The page's frame: the games list, then the game pane and the bank pane
      of one width, the third column and the pane's button gone.
- [ ] The chosen game's tile with its trainer's facts.
- [ ] The strip on each pane, and Copy Showdown set and Save as a file in it.
- [ ] Edit, learning a move, Forms and Where to find it, as the questions
      decide.
- [ ] The phone, as the questions decide.
- [ ] Check in Chrome on :8641, wide and at phone width, picking, moving,
      editing and saving; then move the decisions into `games-pokemon.md`
      and delete this plan.
