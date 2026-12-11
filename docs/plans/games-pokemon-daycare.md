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
  profile's row has the room. A game with two daycares shows the one the
  game last used, and the other from the head's menu.
- **An egg waiting shows as a slot of its own after the daycare's,** an
  egg's picture saying the daycare has one, and is collected in the game,
  not from the page, because the games make the egg as it is collected
  and making it here would be a second way that could go wrong. The
  egg's pane names the species it will hatch as, worked out from its
  parents; its stats are made by the game as it is collected, so none
  are shown.
- **A Pokémon in the daycare is picked and shown in the Pokémon's pane as
  any other,** with its level as the save holds it.
- **Moving a Pokémon in and out is a later build than showing it,**
  because showing it writes nothing and a write needs its own proof on
  copies of real saves.
- **A Pokémon moves in and out by dragging, as between the party and a
  box,** and the move waits for Save like any other; Save lists it as
  "Into the daycare" or "Out of the daycare".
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

- [ ] Add `Daycare(save)` to `Engine.cs`: each daycare's slots, each
  slot's summary as `Box` gives one, and whether an egg waits; nothing
  for a save with no daycare. Rebuild the engine with
  `games/tools/build-pokemon.mjs`.
- [ ] Find which of the listed games' saves carry a daycare in PKHeX:
  Red, Crystal, HeartGold, Platinum, Black, Black 2 and X, on empty saves
  the engine makes, and add it to `games/tools/pokemon.test.mjs`.
- [ ] Show the daycare in the profile after the party, its head and
  slots, and an egg waiting, in `games/pokemon/index.html`, `app.js` and
  `app.css`; nothing for a game without one. Check it in Chrome on :8641
  at three widths.
- [ ] Let a daycare Pokémon be picked and shown in the Pokémon's pane.
- [ ] Add `DaycarePut` and `DaycareTake` to `Engine.cs`, putting a Pokémon
  in an empty daycare slot and taking one out to a party or box slot,
  readied as the games ready it.
- [ ] Drag a Pokémon in and out, waiting for Save and listed by it.
- [ ] Give a Pokémon taken out its experience, with the dialog saying how
  much and the level reached, its new moves offered in turn and its
  evolution by level with Stop, through new `Engine.cs` calls; check the
  levels, moves and evolutions against the games for a Pokémon of each
  generation.
- [ ] Name the species an egg waiting will hatch as.
- [ ] Lay out the daycare on a phone, once the desktop layout is done.
- [ ] Write a daycare change to a copy of a real save of each listed game,
  read it back, and play on from it in its emulator, before that game's
  daycare writes are offered.
