---
type: reference
---

# Feature map

Where each Pixels feature is on screen, how to reach it, what it needs
first and which files own it, named as the screen names it. What the
features do is `../README.md` and the other documents here; how to check a
page without saving is `../../docs/checking-in-a-browser.md`.

**Who is looking decides what shows.** A *guest* plays with a name and a
PIN and no account; a *member* is a signed-in account allowed Pixels; the
*owner* is rux's account, and anyone on :8640, whose local preview keeps
its whole database in `localStorage['pixels-preview']`. rux's Chrome on
:8641 is the owner, with real data. `/funnel.js` lets a guest open every
page but Create and Players, which go to `/login/`. Files are in `pixels/`.

**Switched off in `app.js`:** `WORLD` (the map, the character, the sword
and shield, the helmet) and `BOARD` (the Leaderboard tab). Their code is
there and draws nothing while off; `DAILY` is on.

## Getting around

On a wide screen (66rem and up) the header holds Play, Create and Me; on a
phone a bar of places at the foot holds the same three. Neither is drawn
until there is a player, and the puzzle and maker pages have only their
own Exit. The account panel's Profile and Log out show for an account.

| Page | Address | Reached by | Files |
| :--- | :--- | :--- | :--- |
| Play, the front page | `index.html` | Play; `#add` opens Add to home screen on an iPhone | `puzzles.js`, `app.js` |
| A rift | `category.html?at=<level>` (`&by=` a player's rift) | a rift tile | `category.js` |
| A puzzle | `play.html?id=`, `?daily`, `?lesson` | Continue, Today's puzzle, a rift's Play, Next | `play.js`, `app.js` |
| Create | `create.html`, `?view=game&rift=` | Create | `create.js`, `game.js` |
| The Pixelator | `make.html`, with `?id=`, `?own`, `?me`, `?size=&gate=` | New puzzle, a picture, Draw your picture | `make.js`, `picture.js` |
| Me | `me.html` | Me | `me.js` |
| Friends | `friends.html` | Me → Friends | `friends.js` |
| Players | `players.html` | Me → Owner → Players | `players.js` |
| — | `manage.html` | an old address; forwards to Create's Game view | inline |

Any page reads `?join=<code>`, a friend link, and `#me=<key>`, the
home-screen icon's player. A browser with no player gets the door instead
of the page: Name, PIN, Play, and Log in with an account (`data.js`).

## Playing a puzzle

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Tap to start, How to play | the cover over the board | the clock starts on the tap | `play.js`, `app.js` |
| Fill, Cross out | the tool switch; tap, drag along a line, right-click crosses | — | `app.js` |
| Pinch zoom | two fingers on the board, here and in the Pixelator | wider than 10 and squares under 32px | `app.js` |
| Keys | arrows, Z or Space, X, H, U, R, P or Escape | a keyboard; listed in How to play only without touch | `play.js` |
| Exit, Pause, Hint, Undo, Redo | the bar at the foot | Hint uses a fairy when there is one and a connection | `play.js` |
| Hearts | the status row | not in Relaxed or the lesson | `play.js` |
| Resume, Restart, Exit | the Paused cover | — | `play.js` |
| Use a fairy, Start again | the No hearts left cover | a fairy | `play.js` |
| Finish | solving every square: time, New best, the rift tile, Exit, Share, Next | — | `play.js`, `app.js` |

There is no Check button: the last square solves it. A game in progress
is kept in `pixels-progress`; a solve made offline waits in
`pixels-waiting` and is sent once online.

## The other pages

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Continue, Today's puzzle, rift tiles | Play | — | `puzzles.js`, `app.js` |
| Beat your time, Make a puzzle for friends | Play, in place of Continue | every open rift found | `puzzles.js` |
| Add to home screen | Play (`#add`) or Me | an iPhone not opened from the icon, or Chrome's install offer | `puzzles.js`, `me.js` |
| Sprites, Play | a rift: squares A–O, the boss last; a square's Play, or Play again once found | the boss waits for the others in a rift of the course | `category.js` |
| Change your username | Me → the pencil | — | `me.js` |
| Draw your picture | Me | — | `me.js`, `make.js` |
| PIN, Delete my player | Me | a guest | `me.js`, `data.js` |
| Sound, Relaxed, no hearts | Me's switches | — | `me.js` |
| New players can join | Me → Owner | the owner | `me.js` |
| Your friend link: Share, Copy, New link | Friends | Share only where the browser can share | `friends.js` |
| Remove a friend | Friends → a row's menu | — | `friends.js` |
| Players and Rifts players made | Players: Edit, Clear picture, Remove, Hide, Delete | the owner | `players.js` |
| Add friend | any page opened from a friend link | the link still open | `data.js` |

## Create and the Pixelator

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Mine, Game | Create's switcher | the owner; anyone else sees Mine alone | `create.js` |
| New puzzle | Create | — | `create.js` |
| A rift's menu | Mine: Rename, Publish, Hide, Delete; a picture edits, + adds | a rift publishes with three puzzles | `create.js`, `app.js` |
| Select puzzles, Move, Delete, Clear | Game view | the owner | `game.js` |
| A rift's published switch and menu | Game view: Who sees it, Rename, Delete | the owner | `game.js` |
| Open a rift's panel | Game view → the rift's name: Move <rift> up, Move <rift> down, and each puzzle's Edit, Play and Show <puzzle> to players | fifteen on at most | `game.js` |
| Name, Size, From a picture | the maker's top row | Size is fixed once saved; 20×20 is the owner's | `make.js`, `picture.js` |
| Draw, Colour, Bucket, Eraser, inks | under the board | Colour for the tools and inks | `make.js` |
| The check | the tag under the board: Empty, N to guess, Easy, Normal, Hard | — | `make.js` |
| Exit, Undo, Redo, Clear, Delete, Save | the maker's bar | Save needs a name and a green check | `make.js` |
| Where does it go? | Save: a rift, New rift…, Puzzle of the day… | the day is the owner's | `make.js` |

A draft waits in `pixels-draft`, `pixels-own-draft` or
`pixels-face-draft` until saved.

## Settings kept in the browser

`pixels-guest` is who the browser plays as; without it, the door.
`pixels-offline` is the copy pages draw from first and offline.
`pixels-sound`, `pixels-relaxed`, `pixels-seen` (the New tag), `pixels-at`
(where Continue goes), `pixels-lesson` and `pixels-create-view` change what
shows. A test on :8641 runs as rux's player, so it never solves, saves or
deletes: it reads, or runs on :8640.
