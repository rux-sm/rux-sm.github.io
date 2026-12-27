---
type: plan
---

# Plan: Games on the TV

## Goal

Games has a screen for a controller: one game fills the window, a
controller does everything on it, and nothing needs a pointer. It is used
most days on the MacBook's own screen and some days on a TV, and reads well
on both. From it rux plays or downloads the game, manages its saves, and
sees whether each controller that is on is set up for that console.

The Library today is a desk layout of three panes with small words, menus
and windows. It already has every action the TV needs, in
`games/library.js`, `games/this-mac.js`, `games/carry.js`, `games/pads.js`
and `games/gamepad.js`; this plan gives them a second face.

## Decisions

### How it is built

- **The TV screen is a view of the Library page, not a page of its own.**
  Play's steps and questions, a download's progress, the controllers'
  status and a game's saves all live in `games/library.js`, so a second
  page would copy them.
- **`games/tv.js` draws it and `games/library.js` stays the one owner of
  what is chosen and what is done.** The Library hands the view its games,
  the chosen game and the actions, and the view calls nothing else.
- **Play, Download and the page's words report to one reporter, which each
  face draws.** Today Play's steps, questions and failures write straight
  into the Library's window, and what a move did into its strip; the
  reporter is what lets the view show them without a second Play.
- **One game is chosen for both faces.** Going to the view and back lands
  on the same game, a console comes back to the game last chosen on it,
  and `?game=` works beside the view's address.
- **Its parts are Games' own, under `games-tv`,** every colour a `--rux-*`
  token. Words over the fan art stand on a shade of the theme's own
  background, at the left, the top and the foot, so they read in a light
  theme and a dark one.
- **It fills the window with no bars,** on the MacBook's taller screen and
  a TV's wider one alike, and its sizes follow the window, its smallest
  words 24px on a 1080p TV. In a window narrower than the Library's three
  panes need, 65.25rem, the view is not offered.
- **The site's frame is not on it:** the header, the pages' menu, Search
  across the site, the account and the app switcher are the Library's, and
  B on the game goes back to them.
- **What moves follows Carbon's motion,** as the Library's cover does when
  Play lifts it, and nothing moves under reduced motion.
- **It needs the helper,** as the game's pane does; a Mac without it is
  not offered the view.

### The screen

- **The layout is Spotlight.** The chosen game's fan art fills the screen;
  the consoles stand in a row across the top; the game's facts, name,
  description and when it was last played stand at the left; a strip of
  the console's covers runs along the foot with the chosen one in the
  middle; hints for the controller stand under it.
- **The game's cover is in the strip alone,** because a second, larger one
  beside the words would say the game's name a third time.
- **Each console in the top row is its drawing from
  `games/brand/consoles/`, with its name on the chosen one only,** so all
  fifteen fit beside whatever stands before them. A console this Mac is
  not set up for is faded, as the Library fades it, and a list with
  nothing in it is passed over.
- **Down opens the console's every game as a wall of covers,** because the
  strip shows about nine and nine consoles hold more than fifty. A goes
  back to the Spotlight on the game chosen, and B or up from the top row
  goes back to the game it was on.
- **A game this Mac lacks is marked in the strip and the wall** as the
  Library marks it, and a game with no logo, fan art, clip, screenshot or
  description shows what the Library's pane shows in its place.
- **One line above the hints is the view's place for words,** as the strip
  is the Library's: what is wrong at rest, a move's name while it runs,
  and what it did or why it failed after.
- **Before the games are read the view shows the shape of itself,** and
  where they cannot be read it says so with Try again.

### The buttons

- **Three actions stand under the game, each with its button:** A is Play
  or Download with its size, X is Saves with how many, Y is the
  controllers with Ready or Needs a fix.
- **X and Y are not the Library's.** There Y goes to Show and X opens Game
  settings; here Game settings stay at the desk, and a game's saves and
  its controllers are what a couch needs one press away.
- **Every button means one thing on the strip and the wall alike:** the
  arrows choose a game, a trigger a console, a bumper the next letter,
  Start plays, Select makes a favourite, B goes back, the left stick
  pressed in turns Show between All, Installed and Favorites, the right
  stick pressed in opens Search with its keyboard.
- **The first controller Chrome lists moves the view,** as it moves the
  Library, and the hints name its buttons as that controller prints them.
- **The keyboard and the pointer work too.** The arrow keys, Return and
  Esc move it, every part can be pressed, and the pointer hides once a
  controller is used.
- **Each move makes the Library's sound for it.**

### Play and Download

- **Download goes on while rux browses,** several at once. A bar fills
  along each cover, and the words under the game count it. A on a game
  that is coming asks before it stops it, Keep downloading first, because
  stopping removes what has come.
- **A download says where it stands in the Library's words:** Resume
  download, Try again, Sign in to download, Update the helper to download,
  and that downloads wait while the home server is away.
- **A console not set up is set up by the same press,** and the words
  under the game say that Download sets it up too.
- **Play shows its steps as the Library's checklist does,** in the same
  words. Each question, such as Try again, Fix it or Play anyway, is
  answered with the controller, and an instruction that waits, such as
  turning a second controller off until the game opens, stands in the
  view's largest words.
- **While the game plays the screen says so and how to quit,** and the
  controller moves nothing. A game already playing when the view opens
  shows the same screen, with Stop for the keyboard or the pointer.
- **Where the helper stops answering the view says so and offers Start;**
  what needs Terminal or Chrome's settings is said in words, and B goes to
  the Library.

### Saves

- **Saves is a panel at the right.** It lists the game's saves, the one in
  use marked, with Start a new save first, and under each its last play,
  its note and, for a Pokémon game, its trainer, badges and party.
- **A on a save offers Use this save, Duplicate and Delete,** each
  `games/carry.js`'s own. Delete says the save stays in the bin for 30
  days.
- **What the Library says about saves it says here:** quit the game first,
  the save in use cannot be deleted, a console that keeps its saves in the
  emulator.

### Controllers

- **Y shows every controller that is on,** each with its player, Ready,
  Needs a fix or New, and its battery, as the Library's row does.
- **A on one opens the console's buttons.** The console's own controller
  is drawn as the map draws it, each press lighting its button, beside a
  list of the console's buttons with the controller's own for each. Where
  it needs a fix it says why and offers Set up, which asks for each button
  in turn.

### Who sees what

- **A member sees what the owner set and changes none of it,** as in the
  Library: no Favorite, so no Select hint, and no Set up. Saves are each
  account's own.

### What stays at the desk

- **Game settings:** patches, Finished, playlists, Sound, Full screen and
  Remove from this Mac, and a game's controller type and Tilt.
- **A save's Rename, note, earlier copies, Bring back, Download and Add a
  save from a file,** because they need typing or a file.
- **Controllers' order, renaming one, and changing one button.**
- **Sort.** The view's consoles are A to Z, which the next letter needs,
  and Continue playing is by last played.
- **The side panel, About, More, a game's notes, the emulator's settings,
  and the other pages:** Pokémon, Collection, Problems, Status, Saves and
  Emulators.

A mock of the layout with made-up games is `design/m/tv-layouts.html`, an
uncommitted page on rux's Mac.

## Questions

- **How does the TV screen open and close?** Recommended: a TV button in
  the Library's head and an address to bookmark, `?tv`, with B on the game
  going back to the Library, and Games opening on this Mac in whichever of
  the two was open last. The other way is opening by itself whenever the
  window is full screen.
- **What stands before the consoles in the top row?** Recommended:
  Continue playing and Favorites, so the game played last is one press
  away. Playlists could follow them, each by its picture, or wait.
- **What do the game's clip and screens do?** The server keeps a clip, a
  screenshot, a title screen, a logo, fan art, a back cover, a 3D box, a
  cartridge or disc and a manual for almost every game. Recommended: the
  fan art stays the backdrop; a screen beside the game shows its
  screenshot at once and its clip after a moment, whole and sharp as the
  Library's pane draws it, with sound only where Sound is on; the logo
  stands for the name; the title screen stands behind Play's steps. The
  back cover, 3D box, cartridge and manual stay at the desk. The other way
  is the clip over the whole backdrop, which makes an old console's small
  picture soft.
- **When a game quits today, does the Library take the controller again
  with no click, and do its sounds play when only the controller has been
  used?** The view rests on both, and only a controller in hand shows
  them. Where either answer is no, the fix is its own task before the
  view is drawn.

## Tasks

- [ ] The reporter: Play's steps, questions and failures, a download's
      progress and the page's words go through it, and the Library's
      window and strip draw from it. The Library's screens are captured
      before and after and compared, since it must look the same.
- [ ] Hand the view the rest it needs from `games/library.js`: the games
      by console, the chosen game and choosing one, Show, Favorite, each
      controller's status, a game's saves, and whether the owner is
      signed in.
- [ ] Draw the view in `games/tv.js`: fan art, the top row, the game, the
      strip, the three actions, the line for words and the hints, moved by
      a controller, the keyboard and the pointer, in a light theme and a
      dark one, at the MacBook's window and a TV's.
- [ ] The wall of a console's every game, opened by down and left by A, B
      or up.
- [ ] Download and Play on the view: the bars on the covers, the question
      before a download stops, a console set up by the same press, the
      checklist with its questions and its waits, the screen while a game
      plays, and each failure in the line for words.
- [ ] The Saves panel, for every console whose saves can move, and the
      list alone for one whose saves cannot.
- [ ] The controllers: each one on with its status, the console's buttons
      lit by presses, why one needs a fix, and Set up.
- [ ] Search on the view, with the Library's keyboard.
- [ ] What a member sees, and the view with no helper answering.
- [ ] Delete the mock, `design/m/tv-layouts.html`.
