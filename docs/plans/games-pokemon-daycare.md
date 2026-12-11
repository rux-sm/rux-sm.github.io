---
type: plan
---

# Plan: the daycare on the Pokémon page

## Goal

The Pokémon page shows who is in the open save's daycare, and an egg
waiting there, in the profile beside the party, and moves a Pokémon in and
out of the daycare as it moves one between the party and a box, written by
Save under the same guards. A game whose save has no daycare shows none.
The rest of the Pokémon page is `docs/plans/games-pokemon.md`'s.

## Decisions

- **PKHeX reads and writes the daycare,** through its `IDaycareStorage`,
  which a save of a game with a daycare carries, with its slot count, each
  slot's Pokémon and whether it is filled; `IDaycareEggState` says an egg
  waits, and `IDaycareMulti` gives a game with two daycares, such as Omega
  Ruby, each of them. The wrapper adds calls to `Engine.cs` and nothing of
  its own, because the games keep the daycare in different places and
  PKHeX already knows them all.
- **A game with no daycare shows nothing,** not a greyed slot, because a
  greyed control is one that could be used later and that game's never
  can. Which games have one is what PKHeX's save says, not a list in the
  page.
- **The daycare stands in the profile, after the party,** headed Daycare
  with its slots, one in generation 1 and two from generation 2, each a
  box slot's size, because it is the trainer's own like the party and the
  profile's row has the room. Omega Ruby and Alpha Sapphire keep two, and
  their second is shown once those games are listed.
- **An egg waiting shows as a slot of its own after the daycare's,** an
  egg's picture saying the daycare has one, and is collected in the game,
  not from the page, because the games make the egg as it is collected
  and making it here would be a second way that could go wrong. It is
  shown and not picked, its title naming the species it will hatch as,
  worked out from its parents; its stats are made by the game as it is
  collected, so none are shown.
- **A Pokémon in the daycare is picked and shown in the Pokémon's pane as
  any other,** with its level as the save holds it.
- **The daycare is box -2 to the engine,** as the party is -1, so a
  Pokémon moves in and out by the calls that move one between the party
  and a box, readied as the games ready one into or out of the party.
- **A Pokémon moves in and out by dragging, as between the party and a
  box,** and the move waits for Save like any other; Save lists it as
  "Into the daycare" or "Out of the daycare".
- **A game's daycare takes moves on its save in use only once it is
  proved,** `DAYCARE_PROVED` in `games/pokemon/app.js`, as trades are; on
  a card, which is a copy, every game's daycare takes them, and that is
  how a game is proved.
- **Save tells a Pokémon apart by the engine's key,** its bytes as a box
  keeps them with its names, because its battle stats differ between the
  party and a box and the daycare, and a Pokémon that only moved is
  listed as moved.
- **The party keeps a Pokémon that is not an egg,** so the last one cannot
  be put in the daycare, as in the games.
- **A Pokémon taken out of the daycare gains the experience it earned
  there,** as the games give it at the counter, by PKHeX's count of it.
  A small dialog says how much it gained and the level it reached.
- **A Pokémon that reaches a level that teaches it a move learns it as in
  the games:** each move in turn, and with four moves already, a choice
  of which one to forget or to skip the new one, in that dialog.
- **A Pokémon that reaches the level it evolves at may evolve, as in the
  games:** the dialog shows it evolving into its next form, with Stop to
  keep it as it is. Only an evolution by level is offered, because a
  stone, a trade or friendship is not something the daycare gives.
  Moves the new form learns at its level follow, as in the games.
- **All of it waits for Save like any other change,** so Undo puts the
  Pokémon back in the daycare as it was.
- **Every write keeps the save's guards:** no write while its emulator
  runs, the save as it stood kept as a card first, the written save read
  back by the engine and played on from in its emulator before a game's
  daycare writes are offered.

## Questions

- Does a Pokémon that evolves keep the nickname it had, and a Pokémon
  with no nickname take the new species' name, as the games do? Yes,
  unless rux says otherwise.

## Tasks

- [ ] Give a Pokémon taken out its experience, with the dialog saying how
  much and the level reached, its new moves offered in turn and its
  evolution by level with Stop, through new `Engine.cs` calls; check the
  levels, moves and evolutions against the games for a Pokémon of each
  generation.
- [ ] Name the species an egg waiting will hatch as.
- [ ] Lay out the daycare on a phone, once the desktop layout is done.
- [ ] Prove each listed game's daycare: on a card of it, move a Pokémon in
  and another out, Save, put the card in use, and play on from it in its
  emulator; then add the game to `DAYCARE_PROVED`.
