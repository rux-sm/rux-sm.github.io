---
type: plan
---

# Plan: Games with a controller in hand

## Goal

A controller is set up once, in Games, and then plays every console the
same way on every Mac, with no emulator's own window ever opened. Leaving a
game, finding one, going back to one just played and seeing a controller's
battery all work from the controller, as they do in Steam's Big Picture.
What is built already: moving the focus, the bumpers, triggers and right
stick, the hints, X, Y and Select, which `games/README.md` describes, and a
layout per controller and console that travels with the account, which
`docs/plans/emu-emulator-profiles.md` decided.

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

Leaving a game:

- **The helper listens to the controllers while a game plays,** through the
  SDL it already loads for `/controllers`, because the page cannot: Chrome
  tells it nothing while the emulator is in front.
- **Holding Select and Start together for one second quits the emulator**
  the way its own Quit does, so saves are carried up as after any game, and
  the strip and the hints name it; every controller has both, and Home may
  be macOS's own.

Battery:

- **The helper's `/controllers` says each wireless controller's battery,**
  from SDL, and a seat shows a battery icon under 20 percent, with the level
  in its words under the pointer; Chrome itself cannot read a battery.

## Questions

None.

## Tasks

- [ ] Models that share an ID told apart by serial, and a controller's cable
      and Bluetooth models kept as one.
- [ ] The helper watches the controllers while a game plays and quits the
      emulator on Select and Start held; a new helper build, installed as
      `games/README.md` says.
- [ ] Each controller's battery in `/controllers`, and the seat's icon.
