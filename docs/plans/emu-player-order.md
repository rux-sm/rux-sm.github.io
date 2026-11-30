---
type: plan
---

# Plan: Emu's player order

## Goal

Any controller rux has set up plays as player 1 when it is the only one
on, and with two or more on they take players 1, 2, 3 in the order rux
chose, never leaving a player empty. Each controller keeps its own
buttons for each console, whichever player it ends up as, so an 8BitDo,
an Xbox controller, a PS5 controller or a Pro Controller each work alone
on any console.

Today each controller keeps a fixed player with the account,
`details.player` in `emu_controllers`, chosen in its Buttons window: the
8BitDo is 1 and the Xbox 2, so the Xbox alone is still player 2, and
`beforePlay` in `emu/pads.js` skips it on a one-player console such as
the 3DS. The tile's words come from `padState` in `emu/library.js`.

## Decisions

- **The kept number becomes a place in rux's order, not a fixed player,**
  so a controller's player is its place among the controllers that are on:
  the first one on in the order is player 1, the next player 2.
- **One function in `emu/pads.js` hands out the players,** from the
  controllers connected and the order the account keeps, and both
  `beforePlay` and the controllers tile use it, so what the tile says is
  what Play sets up.
- **A controller with no place in the order comes after the ones with
  one,** in the order the helper reports them, so a new controller plays
  at once without being set up first.
- **Past the console's players, a controller is left out,** as the tile
  already does: on a 3DS only the first in the order plays.
- **Play writes each controller's own buttons for that console into the
  player it got,** from `details.layouts`, as `fix` does now for a fixed
  player, so buttons never belong to a player number.
- **The Buttons window's Player dropdown becomes Order, First to
  Fourth,** since "Player 2" reads as fixed, and choosing a place another controller has swaps the two, as
  choosing a player does now.
- **Two of the same model share one place,** because Emu tells
  controllers apart by maker and product, `057e:2009` for both a Pro
  Controller and the 8BitDo in Switch mode; they take neighbouring
  players in the order the helper reports them. Telling two of one model
  apart by serial number is left out until rux has two of one.
- **Mesen 2, PCSX2, and DuckStation for a controller with no serial keep
  counting controllers in the order they connect,** which Emu cannot set,
  as `emu/docs/controller-settings.md` explains; one controller alone is
  player 1 there anyway, and with two the tile says which one the
  emulator counts first.

## Questions

None.

## Tasks

- [ ] Add the function that hands out players in `emu/pads.js`, and have
      `beforePlay` set each controller up as the player it gets.
- [ ] Have the controllers tile's `padState` and `padStatus` in
      `emu/library.js` show the player the function gives.
- [ ] Turn the Buttons window's Player dropdown into Order, keeping the
      swap.
- [ ] Say in `emu/docs/controller-settings.md` how players are handed out.
- [ ] In Chrome on :8641, with the 8BitDo alone, the Xbox alone and both,
      play a 3DS game, an NES game and a Wii game, and see each controller
      play as the player the tile says.
