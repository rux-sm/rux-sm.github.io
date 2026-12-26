---
type: reference
---

# Pixels profiles, friends and rifts of your own

What a player has besides the puzzles, and the rule for who is sent a rift.
`../README.md` says what each page draws.

## A profile

- **A profile is a player:** a row with a username nobody else has.
- **An account's player is made the first time it opens Pixels,** named as
  the account is, with a number after it where that name is taken.
- **A player draws their own picture,** 15 squares a side, in the Pixelator
  at `make.html?me`. It is no puzzle, so it needs no single answer.
- **Until it is drawn, the picture is made from the username,** by `face` in
  `app.js`, the same in every browser.
- **Me** shows the picture, the username, the sprites found and the
  fairies, and changes the first two. A player's own rifts are on
  Create.
- **A player's character is kept as their gear,** which `pixels_me` sends
  and `pixels_set_gear` takes whole: one ink for the skin, one for the
  eyes, and for a piece of armour the player's drawing of it, 225
  characters, an ink where the piece has a square and a dot where it has
  none. Anything else is refused. The owner alone has a character while
  it is a placeholder.

## Friends

- **A player sees another only as a friend.** Friends lists a player's
  friends, the ranking holds them and the player, and a maker is told which
  friends found their sprites. The database sends nobody else.
- **Every player has a friend link of their own,** `?join=` and their code,
  on Friends with Share and Copy. New link makes a new code, which closes
  the old one.
- **A friend link asks before it adds.** Whoever opens it is shown the
  sharer's username and picture with Add friend and Not now, after the
  log-in where they are signed out.
- **Add makes the two friends both ways, and Remove ends it both ways.**
- **Nobody is added from a list or by a typed name.**

## Who is sent a rift

- **`pixels_sees` in the database is the one rule,** and every function that
  sends a puzzle or keeps a time asks it.
- **A hidden rift is sent to nobody.** A player's rift is hidden until they
  publish it.
- **A rift has an audience:** `everyone`, which is one of the owner's as it
  starts; `friends`, which is a player's own, sent to its maker and to
  their friends; or `picked`, which is one of the owner's kept for
  the players ticked in Game, on Create.
- **A rift is its maker's and a number,** and holds boards of any size. No
  maker is the owner's, so a player's first rift and the owner's can both be
  number one.

## Rifts of your own

- **Every player has the Pixelator,** for their own picture, puzzles and
  rifts only.
- **Making a puzzle is free,** so the game never asks a player to earn the
  right to make one.
- **The owner has rifts of their own too,** on Create's Mine and sent to
  their friends as any player's are. They are not held to five. The rifts
  every player is sent are made on Create's Game.
- **A new puzzle in a rift already published waits, off,** until the rift
  is published again, which switches on all its puzzles, so a half-made
  puzzle is never sent.
- **A player has at most five rifts.** A rift holds 15 puzzles and is
  published with 3 or more. One left with no puzzle is gone.
- **A player writes through database functions, never a table,** which
  refuse a wrong size, wrong squares, a long name, a full
  rift or a sixth rift.
- **Only the browser checks that a puzzle has one answer,** because the
  database cannot run the solver. On Players the owner hides or deletes any
  player's rift, and clears any picture.

## Fairies

- **A fairy is a hint that adds no time and finishes the line.** Hint picks
  the line where the numbers decide the most, and a fairy fills and crosses
  out every square of it as the picture has it. Where there is a wrong X,
  the line is that X's row. Undo takes her squares back, and the fairy
  stays spent.
- **With none left a hint lights the line and adds 30 seconds.**
- **A new player has three, and clearing a rift of the course gives three:**
  one of the owner's rifts that everyone is sent, with every puzzle of it
  that is on found. A player's own rift and a friend's give none, because
  three puzzles make a rift and two players could trade them for ever.
- **The database counts them from what is there.**
  `pixels_fairies` is three, three for each such rift, less
  `pixels_players.fairies_used`, and never under none, so a rift that gains
  a puzzle gives its three again once that one is found.
- **`pixels_use_fairy` takes one and says how many are left.** The page
  asks it before it fills the line, and with no answer the hint costs its
  time.
- **Me and the Hint key say how many a player has,** and the finish says
  `+3 fairies` on a rift just cleared. The fairy is drawn in pixels by
  `app.js`.

## The payoff

- **A maker sees who has found sprites in each of their rifts,** on Create: each
  player's picture, username, how many, and their time.
- **A rift a player has not opened, with nothing found in it, says New.** It
  is kept in their browser under `pixels-seen`.
- **A player's rifts come after the owner's** on the front page, each tile
  saying who made it.
