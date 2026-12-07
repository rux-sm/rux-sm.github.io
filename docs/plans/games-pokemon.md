---
type: plan
---

# Plan: Pokémon, a section of Games

## Goal

Games has a Pokémon page that opens the save of any main Pokémon game the
emulators keep, shows its boxes and party, and moves Pokémon between a save
and a bank the account keeps, as PKSM does on a 3DS. Later builds edit a
Pokémon, edit the bag and add event gifts. A save is never written without
the save as it stood being kept first.

## Decisions

- **PKHeX's engine reads and writes every save,** run in the page as
  WebAssembly, because it already knows every game from Red to Legends Z-A
  and is still kept up, and a reader of our own would be years behind it.
- **Nothing is reverse engineered.** PKSM, PKHeX and OpenHome are open
  source under GPL 3, and PKSM's own engine is a C++ copy of PKHeX's.
- **The page has the Library's three panes.** At the left the saves, a row
  for each game with its trainer's name, then the banks; in the middle two
  boxes, the bank's over the save's, as PKSM stands them; at the right the
  chosen Pokémon, as the Library shows the chosen game.
- **It follows PKSM's shape and mends what its users report.** Few
  sections and two boxes side by side stay. A Pokémon moves by dragging,
  the pointer needs no modes, Save says what it will change before it
  writes, and the copy is kept at Save, not when the save opens.
- **PKHeX's window is not followed,** because every tool for a save sits
  behind one tab of buttons and a beginner cannot find them.
- **The bank is in Supabase, the account's own,** so it is the same on
  every Mac. Each Pokémon is kept as the exact bytes it had, with the game
  it came from, and is converted only when it is put in a save, which is
  how OpenHome loses nothing.
- **A Pokémon moves within its generation and forward,** by the routes the
  games themselves allow, which is what PKHeX converts without guessing.
- **Every write is guarded.** No save is written while its emulator runs.
  The save as it stood is kept as a card of its game first. The written
  save is read back by the engine before it takes the old one's place.
- **Each Pokémon shows whether the games would accept it,** from PKHeX's
  legality check, as a mark on its slot and the reasons in its pane.
- **What is built, in this order:**

  | Build | What it holds | PKSM | PKHeX |
  | :--- | :--- | :--- | :--- |
  | 1 | Open a save; boxes and party; a Pokémon's summary; the legality mark | Storage, top screen | Box and Party tabs |
  | 1 | The bank: move, swap a whole box, move a group, name a box, find by species or move | Storage | none; boxes are dumped to files |
  | 2 | Edit a Pokémon: level, nature, ability, item, moves, stats, shiny, nickname | Editor | the six editor tabs |
  | 2 | The bag | Bag | Items |
  | 3 | Event gifts from PKHeX's own list | Events | Mystery Gift Database |
  | 3 | Trainer and Pokédex; a Pokémon in or out as a file or Showdown text | Dump only | Trainer Info, Pokédex, Showdown |

- **Left out:** PKSM's scripts, hex editor, QR codes, wireless sending and
  its online sharing, which has closed; PKHeX's batch editor and its
  editors for one game's side features, each added only when asked for.
- **Generations come in the order their saves are simplest to reach:**

  | Games | Emulator | The save |
  | :--- | :--- | :--- |
  | Generations 1 to 3 | mGBA | one file named as the game is |
  | Generations 4 and 5 | melonDS | one file named as the game is |
  | Generations 6 and 7 | Azahar | `main`, in a folder named by title ID |
  | Generations 8 and 9 | Ryujinx | `main`, in a folder named by title ID |
  | Colosseum and XD | Dolphin | a memory card file for each game |

- **Stadium and the side games are not part of this plan,** because
  Gopher64's save files are not ones PKHeX names.
- **The section is its own folder, `games/pokemon/`,** with the engine's
  files beside its page, so what is under GPL stands apart from the rest.
- **The helper needs no new call for the first build,** because it already
  hands the page a carried save's bytes and takes them back.
- **Tests use empty saves the engine makes,** never a real one, because the
  repository is public: a save written unchanged is the same bytes, and a
  Pokémon moved to the bank and back is the same Pokémon.

## Questions

- **May the Pokémon section's own code be published under GPL 3?** PKHeX's
  engine is, and a page built on it has to be. The rest of the site stays
  Apache 2. The other way is a reader of our own, for the Game Boy and
  Game Boy Advance games alone.
- **Where do the Pokémon's pictures come from?** They are Nintendo's art.
  They could be kept in the collection's bucket, as the covers are, where
  only the account reads them, or drawn in Sprites, or the slots could show
  names alone.
- **Should a Pokémon be able to move back to an older game?** PKSM allows
  it and PKHeX can, by copying what fits and dropping the rest. The first
  build leaves it out.
- **Is the first build the bank alone, with editing second?** That is the
  order above.

## Tasks

- [ ] Prove the engine in a page: open one save of each generation the
      collection has, written back unchanged as the same bytes. Try
      PKHeX.Everywhere's package first and a small wrapper of our own
      around PKHeX.Core second, and keep the one that is smaller and
      opens them all. Say how large the download is.
- [ ] Read how a save that only the home server holds reaches the page,
      and write the decision here.
- [ ] Draw the page with invented Pokémon in Design: the three panes, a
      box, a slot with its legality mark, the chosen Pokémon's pane.
- [ ] Add the bank's table to `ruxio-apps`, read and written by its
      account alone, as a named migration rux has said yes to.
- [ ] Build 1 for generations 1 to 5: saves at the left, boxes and party,
      the summary, the bank, Save with its list of changes and its card.
- [ ] Add the engine's round trip and the bank's move to `npm run check`,
      on empty saves the engine makes.
- [ ] Build 1 for generations 6 to 9, then Colosseum and XD.
- [ ] Build 2: the Pokémon editor and the bag.
- [ ] Build 3: event gifts, trainer and Pokédex, files and Showdown text.
- [ ] Describe the section in `games/README.md` and add its licence and
      credit files to `games/pokemon/`.
