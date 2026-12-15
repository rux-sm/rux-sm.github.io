---
type: plan
---

# Plan: Games' controller panel, and Play in the game's pane

## Goal

The Library loses the bar at the window's foot. Play and Download move into
the chosen game's pane, and the controllers move to a panel at the foot of
the left column, under the consoles. The panel shows, for each player, the
controller in hand and the console's own controller one above the other,
both lighting up live as buttons are pressed, so a press can be checked at
a glance from any view. The covers get the bar's height back.

The code is `games/index.html`, `games/library.js`, `games/app.css`,
`games/pads.js` and `games/gamepad.js`.

## Decisions

- **The foot bar goes from the Library only.** Design's `frame-bar` stays,
  because Notes uses it; the Pokémon page keeps its own foot bar.
- **This departs from Spotify on purpose,** whose player bar is at the foot:
  rux asked for it, so the covers get the height and the controllers get a
  home of their own.
- **Play is one wide primary button in the game's pane,** under the game's
  logo and above Saves and Manual, with everything the bar's button does
  today: Download <size>, Set up the <console>, Update the helper, Resume
  download, Try again, and the inline loading while a game starts.
- **The panel is a card per player** at the left column's foot, held there
  while the consoles scroll above it: Player N and Ready or Fix, the
  controller in hand over the console's controller, both lit by each press,
  as Row's Test draws them today. A free seat says Turn on a controller to
  join as player N. A card opens that controller's Buttons window.
- **The console's half shows its drawing where `pads.js`'s `DRAWN` has one,
  and its photo with a lit spot until then,** as
  `docs/plans/games-console-controllers.md` draws the rest.
- **Row's Controllers section and its Test button go,** as the panel does
  their work in every view.
- **The button hints stay at the wall's foot,** as they are now.
- **A controller moves through four areas:** the consoles, the controller
  panel, the wall and the game's pane, where the bar was the fourth.

## Questions

- **Where does Play go on a narrow window?** Under 65.25rem the game's pane
  does not show beside the wall, and the bar's game button showed it.
  Suggested: choosing a game opens the game's pane over the wall, with a
  close button, as the Side panel opens.
- **What does the panel show with three or four players?** The left column
  is short on a laptop. Suggested: the player who pressed last as a full
  card, and the others as one line each, Player N and Ready.
- **Where does the panel go under 56rem,** where the consoles open from the
  Library panel? Suggested: at the foot of that panel.

## Tasks

- [ ] rux answers the questions and says go.
- [ ] Move Play and its states from the bar into the game's pane, under the
      logo.
- [ ] Build the controller panel at the left column's foot from Row's
      Controllers section, with Test's pair always on.
- [ ] Remove the foot bar, its seats and game button, and Row's
      Controllers section and Test.
- [ ] Give the controller's focus the panel as an area in place of the bar.
- [ ] Lay out the narrow window as the answers say.
- [ ] Update `games/docs/feature-map.md` and `games/README.md`, and check it
      in Chrome on :8641 with a controller in hand.
