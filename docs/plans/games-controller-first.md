---
type: plan
---

# Plan: Games with a controller in hand

## Goal

Every controller is told apart, however it reports itself, so each keeps its
own name, place and set-up: an 8BitDo in Switch mode apart from a real Pro
Controller, and one controller the same over a cable and over Bluetooth. The
rest of the controller work is built, and `games/README.md` describes it.

## Decisions

Controllers:

- **A controller is known by its model, so every one of a model shares its
  set-up,** a second DualSense playing at once as the first does; two of one
  model take neighbouring players.
- **Where controllers of different models give Chrome the same model, Set
  up asks which one is held,** as an 8BitDo Ultimate 2 in Switch mode gives
  Nintendo's Pro Controller's, and Games tells them apart after by the
  serial the helper reads, so each keeps its own picture, buttons and name;
  one with no serial is asked once per Mac.
- **A controller that gives one model over a cable and another over
  Bluetooth is one controller,** its two models kept together in its row, so
  it is set up once.

## Questions

None.

## Tasks

- [ ] Models that share an ID told apart by serial, and a controller's cable
      and Bluetooth models kept as one.
