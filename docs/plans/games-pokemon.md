---
type: plan
---

# Plan: Pokémon, a section of Games

## Goal

Games has a Pokémon page that opens the save of any main Pokémon game the
emulators keep, shows its boxes and party, and moves Pokémon between a save
and a bank the account keeps, as PKSM does on a 3DS. Later builds edit a
Pokémon, edit the bag and add event gifts, trade a Pokémon between two of
the account's saves as the games trade, and keep a living dex for each
generation, one of every species in a bank of its own. A save is never written without the save as it
stood being kept first.

## Decisions

- **PKHeX's engine reads and writes every save,** run in the page as
  WebAssembly, because it already knows every game from Red to Legends Z-A
  and is still kept up, and a reader of our own would be years behind it.
  It opens the emulators' saves of generations 1 to 6 as they are kept,
  and moves a Pokémon forward with its legality checked. Red and Crystal
  in mGBA and HeartGold in melonDS each continue from a save it wrote; X,
  written, reads back the same, untouched writes the file's own bytes,
  and has not been played from a written save.
- **The engine is PKHeX.Core behind a small wrapper of our own,**
  `games/pokemon/engine/Engine.cs`, built by
  `games/tools/build-pokemon.mjs` with the .NET SDK, because
  PKHeX.Everywhere's package has no call to empty a slot or fill a chosen
  one, which a bank needs.
- **The engine is about 7 MB to download, once,** 25 MB unpacked, and the
  browser keeps it. Most of it is PKHeX's own lists of every game's
  Pokémon.
- **The page reaches the engine through `games/pokemon/engine.js`,** which
  starts it once and says how far its download is. The engine's files,
  `games/pokemon/engine/_framework/`, are committed, and rebuilt by hand
  when `Engine.cs` or the PKHeX.Core it names changes, because the site's
  check has no .NET SDK.
- **The wrapper brings AES and MD5 of its own,** `Crypto.cs`, because .NET
  in a browser has neither, PKHeX needs them to write generation 7 and
  Brilliant Diamond saves, and it takes them from whoever supplies them.
- **A Pokémon is put in an empty slot, or in place of one going to the
  bank in the same swap,** so none is ever written over and lost.
- **A Game Boy box is a list with no gaps,** as the games keep it: a
  Pokémon put in one goes to its end, and one taken out closes the gap,
  so the page shows those boxes as lists.
- **A move from the bank leaves a save's counts of trades and catches
  alone,** so a Pokémon taken out and put back leaves the save as it was.
- **A save the engine cannot read is listed as not readable,** and nothing
  is written to it.
- **Nothing is reverse engineered.** PKSM, PKHeX and OpenHome are open
  source under GPL 3, and PKSM's own engine is a C++ copy of PKHeX's.
- **The page is only as wide as its panes, in the window's middle,** so
  no slot or picture is stretched: across the top the open save's profile
  beside the Pokémon's pane, each half the page, then the save's box, the
  field and the bank's box, the two boxes of one width so a slot on one
  side matches one on the other, and the field between them as tall as
  they are, so a Pokémon dropped there is one drag from either. The top
  row is one height for every game, so the boxes never move as a save is
  chosen. Between 56rem and 87.5rem the profile stands over the Pokémon, a
  strip of one fixed height, over the two boxes, the field under them.
  Under 56rem the profile is its field and party, and the save's pane
  stands over the field over the bank's.
- **The Pokémon's pane shows the Pokémon picked,** wherever it is, else a
  line asking for one, so the facts read down one column beside the
  boxes, the picture as it stands in a slot. It holds the picture, name
  and level, nature, ability, trainer, met, from and kept from, a line
  each, the four moves and the stats, with a warning only where the games
  would not accept it, because most are fine, and with
  Edit, Copy Showdown set and Save as a file as icon buttons by the name.
  In a living dex its species' forms stand in place of met, from and
  moves, and an empty slot shows where to find the Pokémon it waits for.
- **Edit and learning a move are dialogs** from the Pokémon's pane,
  because their fields do not fit it.
- **The band is the open save's profile,** because the page works in
  one save at a time: the trainer and the badges over the party, a row of
  six slots of a box slot's size.
- **The save open is at the start of the bar at the foot,** because the Pokémon's pane already names the Pokémon
  picked: the game's cover beside its name over the save's, or over what
  was last done, and its menu lists the saves of every main Pokémon
  game in the Library under a heading for each generation, in the order
  the games came out, `GENERATIONS` in `games/pokemon/app.js`, each a row
  of its cover beside the game over the save's name, its trainer and time
  played, the one open ticked. One list, not a game then a save, because
  most games hold one save. A game's saves are
  the one in use, then the cards out, newest first, read through `R.data`
  because `R.carry` is only there with a helper; a card in the bin is not
  listed, a game with no save is left out, and a save the engine cannot
  read is listed and cannot be chosen.
- **A save that is out opens where it is,** its files under `cards/<id>/`
  read and written by the page, so the save in use is not touched and it
  works on a phone. Save keeps it as it stood among its copies before
  writing it; the save in use is kept as a card of its own.
- **On a phone the profile is the party in one row,** so the
  boxes start near the top, and the Pokémon's strip shows the trainer
  until a Pokémon is picked.
- **The banks and living dexes are the bank pane's,** because they are the
  account's own storage: the bank's name at the head of its box is a field
  whose menu lists the banks, then the living dexes, then New bank.
- **Dragging is the page's own,** pressed, moved and released, with the
  Pokémon's picture following the pointer, because a browser's own drag
  stops short on some pages and phones; a finger is held still 350ms
  first, and one that moves first scrolls.
- **A chosen Pokémon is let go** by a second click on it or a click away
  from the Pokémon, on anything but a control, its pane, the foot bar or
  a menu.
- **The page is `games/pokemon/index.html`, drawn by `app.js` and styled by
  `app.css` beside it,** with the Library's own sheet for the panes, and
  its own parts under `games-pk-`. It is a row in every Games page's menu.
- **A save's game is the one the site's save rules find for it,** by its
  file's name in mGBA and melonDS and its title ID in Azahar, and the row
  is named from that game's title, since a Game Boy save does not say
  which of its pair it is. The page lists only the main games the engine
  is proved to write, by name, so no side game's save is opened.
- **A Pokémon whose picture Supabase does not hold is shown as its name,**
  so the page reads before the nightly scan has kept the pictures.
- **A box is six square slots by five.** A slot is 56px, and a picture,
  its empty edges cut away, stands in its middle at two screen pixels to
  each of its own, a page pixel on a Mac and two thirds of one on an
  iPhone, so every Pokémon is sharp, its pixels one size in a slot, the
  party, the Pokémon's pane, the field and the bar, and a big one stands
  bigger than a small one. Of PKHeX's 2,658 pictures 8 are wider than a
  slot, Kyogre, Gigantamax Rillaboom and both Eternatus with their shiny
  ones, and are cut at its sides rather than shrunk. On a 723px window
  the profile, both boxes and the field stand above the bar at the foot.
- **The page loads as its own skeleton:** the save open, the trainer, the
  party, the badges, both boxes' heads and every slot stand in their
  places as Carbon's skeletons until the saves are read, taking no
  clicks, and the Pokémon's pane says how far the reading is.
  A slot is a well in the layer's accent, not black, so a picture's
  own black outline shows. The chosen slot is ringed, a Pokémon the games
  would not accept has the warning mark at its corner, a bank's Pokémon
  the open save cannot take is faded with the block mark at its other
  corner, as Pokémon HOME marks one, and one moved since the last Save a
  dot. A box's head names whose it is, the save's head its game alone
  since the profile names the save, and on the same line its name between
  two arrows; the name is a field whose menu lists that side's boxes with
  how many each holds, so any box is one choice away, and the banks' menu
  says how far each living dex is.
- **The party is the profile's,** because it is the trainer's own six and
  a box of six slots left the save's pane mostly empty; Pokémon move
  between it and either box as between the boxes.
- **The bar at the foot is the save open and the tools,** its ends in
  line with the page's: the save open; Save in the middle, saying how many
  changes it writes; and at its end Move, Put in the field, Trade,
  Duplicate, Release and Find, which act on the Pokémon picked. A box's own options are at the end of its head.
- **Find's words stay after its dialog closes,** greying every Pokémon
  they do not match in every box, as the games' own Search does, with how
  many each box holds that match in the box list; Find, pressed while
  they stay, shows every Pokémon again.
- **A box sorts by Pokédex number, name or level,** from Sort this box in
  its options, packed to its start with eggs last, as the games' own Sort
  does, and waits for Save as a move does. A living dex has no Sort,
  because each Pokémon keeps its own slot.
- **Several Pokémon are chosen with ⌘, Ctrl or Shift held,** and move
  together into the empty slots from where they are let go; one let go
  on another swaps with it.
- **Inside a save a Pokémon moves as its bytes are,** and only one from
  another game is fitted to the save by the games' route.
- **Release lets go of a bank's Pokémon only,** so a save's Pokémon is
  never lost without passing through the bank first.
- **A box is named as long as its game allows,** and the page says the
  name the game kept; a game whose boxes have no names, such as Red,
  offers no Rename.
- **It follows PKSM's shape and mends what its users report.** Few
  sections and two boxes side by side stay. A Pokémon moves by dragging,
  the pointer needs no modes, Save says what it will change before it
  writes, and the copy is kept at Save, not when the save opens.
- **PKHeX's window is not followed,** because every tool for a save sits
  behind one tab of buttons and a beginner cannot find them.
- **The bank is in Supabase, the account's own,** so it is the same on
  every Mac: its banks and their boxes' names in `emu_pokemon_banks`, its
  Pokémon in `emu_pokemon`, which the server's daily copy keeps. Each
  Pokémon is kept as the exact bytes it had, with the game it came from,
  and is converted only when it is put in a save, which is how OpenHome
  loses nothing. The page finds a Pokémon by reading those bytes with the
  engine, so the table keeps no second copy of its species or moves.
- **A slot holds one Pokémon, by the table's own rule,** which is checked
  as a statement ends, so one statement swaps two slots or two boxes.
- **A Pokémon moves within its generation and forward,** by the routes the
  games themselves allow, which is what PKHeX converts without guessing.
  Moving back to an older game is not part of this plan.
- **A Pokémon's picture is the games' own, from PKHeX's set,** one small
  picture for each Pokémon and form, plain and shiny, named by the numbers
  the engine gives: about 2,700 pictures, 1.6 MB. The nightly scan keeps
  them in Supabase under `pokemon/`, beside the covers, those of the
  release the engine is built from, and they are never in the repository,
  because the art is Nintendo's and the repository is public.
- **Every write is guarded.** No save is written while its emulator runs,
  or over a copy newer than the page opened. The written save is read back
  by the engine and has to hold what the page shows; the save as it stood
  is kept as a card of its game; then the new one takes its place. The
  bank is changed only after that, so a Save that stops halfway leaves a
  Pokémon in the bank or in that card, never in neither, and Save again
  finishes it.
- **What waits for Save is the difference,** between the boxes on the page
  and what Supabase holds, not a list of steps, so a Pokémon put back
  where it was is no change. Save lists each change, and Undo puts the
  boxes back as Supabase holds them.
- **A Save writes one save,** so another save is chosen only once what
  waits is saved or undone; a swap between two saves is the one write of
  two, and it is its own step.
- **A party is a list of six with no gaps,** as every game keeps it, so
  one put in goes to its end, and it keeps a Pokémon that is not an egg,
  because no game lets a party go without one. One moved between a box
  and the party is readied as the games ready it, by PKHeX's own setting
  for that, which works out its battle stats on the way in.
- **An account with no bank is shown one, named Bank,** which its first
  Save writes, and a bank always has an empty box after its last one in
  use.
- **Each Pokémon shows whether the games would accept it,** from PKHeX's
  legality check, as a mark on its slot and the reasons in its pane.
- **What is built, in this order:**

  | Build | What it holds | PKSM | PKHeX |
  | :--- | :--- | :--- | :--- |
  | 1 | Open a save; boxes and party; a Pokémon's summary; the legality mark | Storage, top screen | Box and Party tabs |
  | 1 | The bank: move, duplicate, swap a whole box, move a group, name a box, find by species or move | Storage | none; boxes are dumped to files |
  | 2 | Edit a Pokémon: level, nature, ability, item, moves, stats, shiny, nickname | Editor | the six editor tabs |
  | 2 | The bag | Bag | Items |
  | 3 | Event gifts from PKHeX's own list | Events | Mystery Gift Database |
  | 3 | Trainer and Pokédex; a Pokémon in or out as a file or Showdown text | Dump only | Trainer Info, Pokédex, Showdown |
  | 4 | A living dex bank for each generation | none | none |
  | 4 | A trade between two of the account's saves | none | none |

- **A Pokémon is edited in a dialog from Edit in its pane:** Done sets
  the fields on the save, and Save writes them with the rest.
- **An edit may make a Pokémon the games would not accept.** The fields
  offer what the games allow where PKHeX can tell, such as the moves it can
  learn and its species' abilities; anything else is allowed and carries
  the warning mark, as PKHeX does.
- **Only a save's Pokémon is edited,** because the bank keeps each one's
  bytes as its game made them; one is put in a save to be edited, and a
  Pokémon put in from the bank is the bank's until Save.
- **The bag is a save box's option,** a dialog of its money and one pocket
  at a time, set on the save at Done and written by Save.
- **The trainer, the Pokédex and event gifts are a save box's options
  too,** each a dialog set on the save at Done; a gift, a Showdown set or
  a Pokémon file goes to the first empty slot of the box shown, by the
  games' own route, and the Pokémon's pane copies a Pokémon's set or keeps its file.
- **The profile holds the trainer:** the player, then name and gender,
  ID, time played, money and the Pokédex's caught and seen counts, in two
  columns, then each badge's picture, earned or greyed, four a row,
  with how many are earned, a game of sixteen eight a row. The secret ID is left out, because no
  game shows it. Money, badges and the Pokédex counts come from the
  engine's `Card`, not worked out in the page.
- **The player walks where the game's own walking picture is known,**
  generations 1 to 4 but HeartGold and SoulSilver, from the pret projects'
  sheets, and stands as Pokémon Showdown's trainer sprite elsewhere;
  PKHeX's set has no badges and players only for X and Y, so the badges
  of generations 1 to 6 come from PokeAPI's sprites. The nightly scan
  keeps them under `pokemon/` beside the Pokémon's, never in the
  repository.
- **Gifts are PKHeX's own list for the game,** so generations 1 to 3,
  for which it keeps none, offer none.
- **A game the engine writes is listed only once a copy of a real save of
  it is proved,** however well its empty saves test.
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
- **The section is its own folder, `games/pokemon/`, published under
  GPL 3 or later,** because PKHeX's engine is and a page built on it has
  to be. The engine's files sit beside its page, and the rest of the site
  stays Apache 2.
- **The helper needs no new call for the first build,** because it already
  hands the page a carried save's bytes and takes them back.
- **The page opens only the saves Games carries,** because the carry
  already keeps one copy of each in step between every Mac and Supabase,
  and Supabase holds its bytes. A save only the home server holds is not
  opened: the server sends games and never saves, and the scan only lists
  its saves folder. Put in its emulator's folder on a Mac, such a save is
  taken up by the next carry.
- **Tests use empty saves the engine makes,** and Pokémon it makes for
  them from the games' own encounters, never a real one, because the
  repository is public; `games/tools/pokemon.test.mjs` runs them in
  `npm run check`. PKHeX writes a whole file only from generation 5's and
  Brilliant Diamond's empty saves, so a save written twice being the same
  bytes is tested there, and by hand on copies of real saves for the rest.

- **A living dex is a bank of its own for a generation,** a slot for each
  Pokémon its kind asks for in National Pokédex order, 30 to a box: the
  standard kind's 151 for generation 1, then 251, 386, 493, 649 and 721.
  It is a bank like any other, filled by dragging, written by Save and in
  Find, made from New bank in the bank's menu with its generation and kind, and
  a generation has one of each kind.
- **A living dex's kind is four switches, all off by default,** the
  standard living dex most players keep; each one on makes a harder one:

  | Switch | On, a slot for each | Whose facts |
  | :--- | :--- | :--- |
  | Forms | form a Pokémon keeps in a box, such as each Unown letter; not one that lasts only a battle | PKHeX's forms of the generation's games |
  | Genders | gender, for a species that comes in both | PKHeX's gender ratios |
  | Shiny | species, and only a shiny one fills it | the Pokémon's own bytes |
  | Final evolutions | species that evolves no further, and no other | PKHeX's evolution rules |

- **A living dex's switches can be changed later,** its Pokémon moving to
  their new slots; one left with none, such as a Bulbasaur under Final
  evolutions, is named and moved out first.
- **A living dex holds Pokémon from its generation's games,** so one from
  an older game is put in a save of that generation first.
- **A living dex counts only Pokémon the games accept,** so its count is
  earned by playing; one with the warning mark takes its slot uncounted.
- **A Pokémon let go anywhere in a living dex goes to its own slot,** the
  first its kind gives it, any form or gender where those switches are
  off; where that slot is taken it is refused, and the page says what
  holds it. With Forms off, the Pokémon's pane lists the forms held and missing.
- **An empty slot shows the Pokémon it waits for, greyed,** and its pane
  says which of the account's games give it, and where, from PKHeX's
  encounter lists. The head says how many count, such as 142 of 151.
- **A bank row says whether it is a living dex,** by its
  `dex_generation`, none for a free bank, and its switches in `dex_forms`,
  `dex_genders`, `dex_shiny` and `dex_final`; the database allows an
  account one living dex of each kind for a generation.
- **A trade is offered only between games that trade with each other,**
  because a move to a later generation is Pal Park or Poké Transporter in
  the games, not a trade, and stays an ordinary move here:

  | Trade with each other | |
  | :--- | :--- |
  | Red, Blue and Yellow with Gold, Silver and Crystal | the Time Capsule |
  | Ruby, Sapphire, Emerald, FireRed and LeafGreen | generation 3 |
  | Diamond, Pearl, Platinum, HeartGold and SoulSilver | generation 4 |
  | Black, White, Black 2 and White 2 | generation 5 |
  | X and Y with Omega Ruby and Alpha Sapphire | generation 6 |

- **A trade does to the Pokémon what the games do,** from PKHeX's own
  evolution rules: one that evolves by trade evolves, one that needs a
  held item uses it up, an Everstone stops it, and Karrablast and Shelmet
  evolve only for each other. It keeps its original trainer, so its new
  game treats it as traded; from generation 6 its new holder is recorded,
  as every arrival already is; its evolved form is added to the new
  game's Pokédex; and each save's count of trades goes up.
- **The engine's trade is our own small call on PKHeX's rules,** because
  PKHeX has the evolution rules but no call that trades.
- **Trade is its own action, in the bar beside Move,** and comes in two
  kinds; a Pokémon moved through the bank stays a move and does not
  evolve, so a Kadabra can still be kept.
- **A swap trades a save's Pokémon for one in another save,** as every
  trade in the games is: the dialog offers the saves that trade with the
  one shown and the Pokémon of the box chosen there, says what each
  becomes, and Trade and save writes both at once, each save's old copy
  kept as a card and both read back before either is written. It starts
  only with nothing waiting, because it is saved as it is made.
- **A bank's Pokémon is traded into the save shown, one way,** from the
  game it was kept from, so a Pokémon evolves without one given back; it
  waits for Save like any move, and Save writes the one save.
- **A clone is Duplicate, then a trade from the bank,** so each game keeps
  its own and gets the other's without a third kind of trade.
- **A move a Pokémon learns as it evolves is offered from its pane** after
  the trade, as the game asks; left alone, it is not learned, as when the
  game's prompt is declined.
- **A trade is proved on copies of real saves before it is offered,** each
  pair once the game itself is seen to treat the arrival as traded, with
  its boosted experience and its limit on obedience.

- **The field is a box of the bank's, drawn as grass** between the two
  boxes, shown whatever save and bank are open: its Pokémon stand about in the grass instead of in slots. It is a
  place to show off favourites and a place to drop Pokémon while another
  box, bank or living dex is found for them, because a move today only
  crosses between the two boxes on screen.
- **The field is kept as the bank is,** so it is the same on every Mac and
  its Pokémon are back in the grass each time the page opens: a bank in
  `emu_pokemon_banks` marked as the account's one field, by a column that
  change adds, shown to rux and applied on a yes, its Pokémon in
  `emu_pokemon`, a slot each in its one box. Where each stands is not
  kept; the page places them as it draws.
- **A Pokémon goes into the field and out of it by the bank's own moves,**
  with their rules and refusals, a living dex's own slot for each, and
  every change waits for Save; so the field adds no new way to change a
  save. It is filled and emptied as a box is: a Pokémon is dragged in or
  sent by Move, and dragged or sent out to any slot shown, the party's
  too.
- **The field is alive, and never at the cost of sharp pixels:** each
  Pokémon bobs an art pixel now and then, as box icons do in the games,
  and now and then walks a short way, its picture turned to face where it
  goes, a whole art pixel a step. A few move at once, with pauses, and
  where motion is reduced they stand still. Carbon has no motion for this,
  so its timing is the page's own.

- **The field holds 30, a bank box's worth,** so a whole box can be
  carried at once.
- **Its ground is FireRed's,** as `docs/plans/games-pokemon-field.md`
  decides; until the scan keeps it, a strip in the success colour mixed
  into the layer with tufts of two art pixels stands in.
- **A Pokémon in the field stands whole,** with no slot's ring or fade;
  the chosen one has a ring on the grass at its feet. It answers a click
  with a hop, and fills the Pokémon's pane as one in a box does. A drag
  let go on the grass puts the chosen Pokémon there. Drop all, in the field's options,
  sends its Pokémon into the empty slots of the bank's or the save's box
  shown, in order, and into a living dex each to its own slot. While a
  living dex is shown, one it lacks has a "!" over its head, and one the
  open save cannot take has a box's block mark.

## Questions

None open.

## Tasks

- [ ] Build 1 for Omega Ruby and Alpha Sapphire, generations 7 to 9,
      Colosseum and XD, each once a save of it is carried and proved on a
      copy of it first.
- [ ] Prove a trade on copies of real saves, then add the pair to
      `PROVED` in `games/pokemon/app.js`: each pair not proved yet,
      once a save of each of its games is carried.
