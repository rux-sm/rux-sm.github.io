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

- **Every controller the account has used is listed, on or off, in a
  Controllers view,** opened from the bar's seats and from the consoles'
  menu, each with its picture, the name rux gives it, its place as First to
  Fourth, and Set up; today a controller is seen only while it is on.
- **Set up asks for each button in turn,** "Press the bottom button", the
  d-pad, the sticks and the triggers, through Chrome, so Games knows a
  controller Chrome does not lay out as standard, finds a button that does
  not answer, and learns the back buttons a model like the 8BitDo copies;
  what it learns is kept in the controller's row in `emu_controllers` as
  `details.buttons`.
- **A controller seen for the first time is added at once** with Games' own
  layouts, its seat saying New, with Set up a press away, so a new
  controller plays before it is set up.
- **Games' own layout for each console is the default everywhere,** the
  `LAYOUTS` in `games/pads.js`, by position, so the bottom button does the
  same on every console whatever each emulator had: Play writes the
  account's layout for that controller and console, else Games' own, and no
  longer keeps the one a Mac's emulator had, which is why the same
  controller could differ between consoles today.
- **A layout is changed only in Games,** the controller's map per console,
  as now; Set up's buttons and the console's layout together are what Play
  writes into each emulator's file, through the writers `games/pads.js` has.

Leaving a game:

- **The helper listens to the controllers while a game plays,** through the
  SDL it already loads for `/controllers`, because the page cannot: Chrome
  tells it nothing while the emulator is in front.
- **Holding the chosen button for one second quits the emulator** the way
  its own Quit does, so saves are carried up as after any game, and the
  strip and the hints name it. Which button is the first question.

Battery:

- **The helper's `/controllers` says each wireless controller's battery,**
  from SDL, and a seat shows a battery icon under 20 percent, with the level
  in its words under the pointer; Chrome itself cannot read a battery.

Getting to a game:

- **A Recent row heads the consoles,** the last 12 games played on any
  console, newest first, chosen like a playlist and kept by the play times
  the notes already hold.
- **One Find, for both searching and jumping by letter,** an on-screen
  keyboard of A to Z and 0 to 9 over the wall, opened from the controller
  and closed with B: each letter narrows the wall as the header's search
  does, and A on a game chooses it. Carbon has no on-screen keyboard, so it
  is Games' own, under `games-`.

## Questions

- **Which button quits a game?** Holding Home for one second is what most
  controllers have, but macOS may take Home for itself, which is not known
  yet; holding Select and Start together works
  on every controller. Recommended: Select and Start, held one second.
- **Which button opens Find?** Pressing the right stick in is free on every
  controller. Recommended: the right stick pressed in.
- **Should the first Play after this change put Games' layouts over what
  each emulator has now?** The settings are backed up first, as every
  session's are. Recommended: yes, once, so every console starts the same.

## Tasks

- [ ] The Controllers view: every row in `emu_controllers`, on or off, with
      its name, picture, place and Set up; the seats and the consoles' menu
      open it.
- [ ] Set up: press each button in turn, kept as `details.buttons`, and a
      new controller added at once with Games' layouts and a New seat.
- [ ] Play writes the account's layout, else Games' own, for every
      controller and console, in `games/pads.js`'s `beforePlay`, and
      `games/docs/controller-settings.md` says so.
- [ ] The helper watches the controllers while a game plays and quits the
      emulator on the chosen hold; a new helper build, installed as
      `games/README.md` says.
- [ ] Each controller's battery in `/controllers`, and the seat's icon.
- [ ] The Recent row at the head of the consoles.
- [ ] Find, with its on-screen keyboard, opened from the controller.
