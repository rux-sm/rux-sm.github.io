---
type: plan
---

# Plan: Games in one layout

## Goal

The Library is one layout that a pointer and a controller use alike, on
the MacBook's own screen and on a TV: the consoles across the top, the
chosen game large over its fan art, and the console's every game under it.
Nothing is switched to go from the desk to the couch.

Games opens in that layout, `games/tv.js`, where the helper answers and
the window is wide. The three panes it grew out of are still behind it,
one press away, for what the layout lacks. This plan grows the layout
until it holds everything the panes do, and deletes the panes.

## Decisions

### How it is built

- **The view is what Games opens in, and becomes the page.** `games/tv.js`
  draws from what `games/library.js` hands it as `R.library`. B on the
  wall's first row goes to the three panes, the button over their wall
  comes back, and a link to a game's details opens them, until nothing is
  left in them and they are deleted.
- **`games/library.js` stays the one owner of what is chosen and what is
  done.** Play, Download, saves and the controllers' status are its own,
  and the layout calls nothing else.
- **One face is left at the end.** `toFace` and `desk` in
  `games/library.js` exist for two looks, so they go with the panes.
- **The word TV goes with the second look.** `games/tv.js` becomes
  `games/library-view.js` and its `games-tv` classes `games-view`, in the
  step that makes it the page.
- **Its sizes follow the window,** its smallest words 24px on a 1080p TV,
  down to a floor of 1rem, under which the wall loses columns instead.
- **A narrow window gets the same layout:** under 56rem the screen beside
  the game goes, the buttons wrap and the top row scrolls.
- **A Mac with no helper, a phone and an iPad get the same layout** with
  no Play, Saves or controller button, as the Library shows them less
  today.
- **What moves follows Carbon's motion,** and nothing moves under reduced
  motion.
- **Words over the fan art stand on a shade of the theme's own
  background,** so they read in a light theme and a dark one.

### The screen

- **The site's header stays over the page while the pointer or the
  keyboard is in use,** with the pages' menu, Search, the account and the
  app switcher as on every Games page. **While a controller is in use the
  page fills the window, over the header.**
- **The top row holds the playlists and the consoles.** A console is its drawing from `games/brand/consoles/` and a
  playlist its picture, each with its name while it is chosen or under the
  pointer, so every one fits. A console this Mac is not set up for is
  faded.
- **The chosen game fills the top of the page over its fan art:** its
  facts, its logo, its description, when it was last played and its
  buttons at the left, and at the right a screen that shows its screenshot
  at once and its clip after a moment.
- **Four buttons stand under the game:** Play or Download with its size,
  Saves with how many, the controller with Ready or Needs a fix, and ⋮ for
  the game's options.
- **The wall is under the game:** its head with the console's name, how
  many games, Show, Sort and the console's Set up and settings, then every
  cover. Sort says the order the wall stands in and a press turns it to
  the next. A game this Mac lacks is marked as the Library marks it.
- **Scrolling the wall leaves the game as a band** under the top row: its
  cover, logo, facts and the same four buttons, so Play is never off
  screen.
- **Everything else opens as a panel at the right,** over the page: Saves,
  the controllers and the game's options.
- **One line at the foot is the page's place for words:** what is wrong at
  rest, a move's name while it runs, and what it did or why it failed.
- **A controller or the keyboard in use brings the hints at the foot and
  a key on each button; the pointer takes them away.** Nothing else on the
  page differs. Until the three panes are deleted, the pointer's foot
  holds Old layout, the one move no part has.
- **A cover held by the mouse is a third its size under the pointer,** so
  the console it is held over still shows, with a word for what letting
  go will do.
- **Before the games are read the page shows the shape of itself,** and
  where they cannot be read it says so with Try again.

### What moves where

| Today | In the one layout |
| :--- | :--- |
| Consoles and Handhelds, the left pane | the top row, after the playlists |
| Playlists and New playlist, the left pane | the top row, first, New playlist after the last |
| A playlist's ⋮ | the wall's head, over a playlist; its options open in the panel the game's do |
| The Library panel under 56rem | gone, since the top row scrolls |
| Show, Sort, Play next, Set up, the emulator's Settings gear | the wall's head, as now |
| The emulator's Settings window | as now |
| The button over the three panes' wall | gone |
| A cover | a press chooses it, two play it; right-click opens the game's options |
| Dragging a cover | onto its console in the top row, or within a playlist |
| The game's pane, the right pane | the chosen game over the wall, and the band |
| The game's pane over the wall in a narrow window | gone, since the game is always there |
| Play, Download | the first button under the game |
| Saves | the second button; a panel with every save action |
| The controller panel at the pane's foot | the third button, its status |
| The Controllers view | the Controllers panel |
| Favorite | the game's options, Select, and a heart on the cover |
| Game settings ⋮ | the game's options: patches, Favorite, Finished, In a playlist, Sound, Full screen, About this copy, Manual, Remove from this Mac |
| Manual | the game's options; its window as now |
| About, More | the facts and description on the game; the rest in About this copy |
| The side panel | About this copy, in the game's options |
| The strip at the pane's foot | the line for words |
| The starting checklist window | Play's screen, its steps over the game's title screen |
| The site's header: pages, Search, account, app switcher | stays, for the pointer and the keyboard; a controller in use hides it, and opens Search by the right stick pressed in |

What `emu-game-tile.md` and `games-library-polish.md` add to the game's
pane goes where this table puts the pane's parts.

### The buttons

- **The arrows choose a cover, and A plays the chosen game.** Up from the
  first row of covers goes to the wall's head, and up again to the top
  row, so a controller reaches Sort and the console's settings.
- **X opens Saves and Y the controllers,** each closing its own again.
- **Start opens the game's options,** as a console's own menu button
  does; in the three panes it plays, which A does. Remove from this Mac
  asks first there, Keep it chosen.
- **A trigger chooses the console before or after, a bumper the next
  letter,** or three rows on where the wall is not A to Z; the left stick
  pressed in turns Show, Select makes a favorite, and the right stick
  scrolls.
- **B goes back a step:** it closes what is open, and on the wall goes to
  its top.
- **The right stick pressed in opens Search with the Library's keys,**
  A to Z and 0 to 9, as large as the layout. The same letters type a
  name: a save's, its note, a controller's and a playlist's, so nothing
  needs a real keyboard.
- **A name typed by a controller follows a console's keyboard:** A types
  the key the stick is on, X takes a letter off, Y is a space, Start
  keeps it and B puts it back. The first letter is a capital.
- **The first controller Chrome lists moves the page,** and the hints name
  its buttons as that controller prints them.
- **A move makes one of the Library's small sounds:** its click where it
  chose something and its thud where it went back.

### Play and Download

- **Download goes on while rux browses,** several at once. A bar fills
  along each cover and the first button counts it. Pressing it again asks
  before it stops, Keep downloading first, because stopping removes what
  has come.
- **A download says where it stands in the Library's words:** Resume
  download, Try again, Sign in to download, Update the helper to download,
  and that downloads wait while the home server is away.
- **A console not set up is set up by the same press,** and the words
  under the game say that Download sets it up too.
- **Play shows its steps over the game's title screen,** in the Library's
  words. Each question, such as Try again, Fix it or Play anyway, is
  answered with the controller or the pointer.
- **While the game plays the page says so and how to quit,** with Stop,
  and the controller moves nothing.
- **When the game quits the page is in front and has the controller
  again, with no click.** Where macOS does not bring the browser back,
  `games/helper/main.swift` does. The buttons held to quit the game count
  as no press.
- **Where the helper stops answering the page says so and offers Start.**

### Saves

- **Saves is a panel at the right.** It lists the game's saves, the one in
  use marked, with Start a new save first, and under each its last play,
  its note and, for a Pokémon game, its trainer, badges and party. It
  opens on the save in use, so a second press starts nothing.
- **A save offers everything its menu does today:** Use this save, Rename,
  its note, Duplicate, Earlier copies, Download and Delete, and the panel
  ends with Add a save from a file and the bin's Bring back. Delete is
  asked first with Keep it chosen, and says the save stays in the bin for
  30 days.
- **Rename and its note are a field under the save,** with the keys
  under it for a controller. Earlier copies is a list under the save,
  and Add a save from a file opens this Mac's own file window.
- **What the Library says about saves it says here:** quit the game first,
  deleting the save in use starts a new one, and a console that keeps its
  saves in the emulator opens no panel.

### Controllers

- **The panel shows every controller kept, on or off,** each with its
  place, its player, its battery, and Ready, New, or Needs a fix and why.
- **A controller's own options are in its row:** Buttons, Fix it where it
  needs one, Rename, First to Fourth, and Same as another or Its own
  controller. Set up joins them once a controller alone can skip a
  button it lacks and keep what it learnt.
- **Buttons opens the map's own window,** where each press lights the
  console's button it is, so B is held to close it.

### Who sees what

- **A member sees what the owner set and changes none of it,** as in the
  Library: no Favorite, so no Select hint, and no Set up. Saves are each
  account's own.

### What this plan leaves alone

- **The other pages:** Pokémon, Collection, Problems, Status, Saves and
  Emulators keep their layouts and the site's header.
- **The emulator's Settings window, the manual's window and a map's own
  screen** keep their shapes.

A mock of the layout with made-up games is
`design/m/games-one-layout.html`, an uncommitted page on rux's Mac.

## Questions

None open.

## Tasks

- [ ] New playlist in the top row on the view, after the last playlist,
      its name typed as a save's is.
- [ ] A controller's Set up in the Controllers panel: a button it lacks
      skipped and what it learnt kept with no pointer.
- [ ] A game found by Search chosen in place, with no page read again.
- [ ] What a member sees, a Mac with no helper, a narrow window, a phone
      and an iPad.
- [ ] Make the view the page: delete the three panes, the button over
      their wall, Old layout at the view's foot and the second face, rename
      `games/tv.js` and its
      classes, and bring `games/README.md` and
      `games/docs/feature-map.md` to it.
- [ ] Delete the mocks, `design/m/tv-layouts.html` and
      `design/m/games-one-layout.html`, and their pictures.
