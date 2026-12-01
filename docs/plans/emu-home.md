---
type: plan
---

# Plan: Emu's Home and playlists

## Goal

Opening Emu is pleasant before a game is chosen: a Home page of what was
played last, rux's own playlists, a few games to come back to and the
consoles, over the Library as it is. Play, download, saves and the helper
work as they do.

The code is `emu/index.html`, `emu/library.js`, `emu/app.css`,
`emu/overrides.css` and `emu/data.js`; Home and playlists add a page, a
script and two tables.

## Decisions

Where things are:

- **Home is Emu's front page, `index.html`, and the Library moves to
  `library.html`.** The side menu reads Home, Library, Collection, then the
  rest; Search and every link that chooses a game go to the Library.
- **Home is four rows and never scrolls far:** Continue playing, Playlists,
  Rediscover and Consoles. Each is one row of what fits, with no "see all"
  feed under it.
- **A playlist opens in the Library, in the console's place.** Its tile
  stands where the console's does, with its picture, name and line of
  words, and its games are the wall, so the chosen game's tile, the keys
  and the controllers work as they do for a console.

Home's rows:

- **Continue playing is the game played last and not finished,** large,
  with its fan art, logo, when it was played and its move, Play or
  Download; beside it the three played before it, as covers.
- **Rediscover is six covers chosen once a day** from the favourites and
  the games on this Mac not played for three months or never.
- **Consoles is each console's logo and its count,** opening the Library on
  it.
- **A row with nothing to show is left out,** but for Playlists, whose
  first tile is New playlist.

Playlists:

- **A playlist is a name, a line of words, a picture and games in rux's
  order,** from any console, kept with the account.
- **Its picture is its first four covers as a square of four** until rux
  picks one game's cover or fan art for it.
- **A game joins from its own menu, Add to playlist,** beside Favourite and
  Finished, and leaves from the same menu inside the playlist; games are
  put in order by dragging on the wall.
- **Its tile's foot holds Play next and Surprise me:** the first game not
  finished, and one at random.
- **Favourites, On this Mac, Recently played and Not played lately are
  made by Emu** from what it already keeps, and stand beside rux's own
  playlists with a mark that says so. They cannot be edited.

The Library:

- **The games row is a toolbar:** the count, Show as buttons where there is
  room and its dropdown where there is not, and Sort by name, last played
  or year.
- **The two tiles fold to one 48px bar once the wall is scrolled,** the
  console's logo and the chosen game's name and move, so the covers have
  the window.
- **A cover under the pointer lifts and shows its name;** the chosen one
  keeps its frame. A cover has no badge it does not have today.
- **The chosen game's line of facts is 14px in the text colour,** and its
  fan art is fainter behind the logo.
- **Every colour and corner stays a theme token,** so each theme keeps its
  look.

Character:

- **The pixel consoles in `brand/consoles/` stand in Home's Consoles row
  and in empty rows,** their first use on a page.
- **Play grows the chosen cover into the game's tile once,** by Carbon's
  motion, and nothing else moves on its own.

## Questions

- **Is Home the front page,** or does Emu keep opening on the Library with
  Home beside it?
- **Should Emu keep how long each game is played?** It keeps only when a
  game was last opened. Time played and a count need the helper to say
  when a game closed, and would let Home say "3 hours in".
- **Does a playlist need a picture of rux's own,** uploaded, or are a
  game's cover and the square of four enough?

## Tasks

- [ ] The Library: the line of facts, the fainter art and the cover under
  the pointer.
- [ ] The Library: the toolbar with Show and Sort.
- [ ] The Library: the tiles fold to a bar on scroll.
- [ ] Move the Library to `library.html` and point Search and the menu at
  it.
- [ ] Home with Continue playing, Rediscover and Consoles, from what
  Supabase already keeps.
- [ ] The two playlist tables and their access, as SQL for rux's yes.
- [ ] A playlist in the Library: its tile, its wall, order by dragging.
- [ ] Add to playlist in a game's menu, and New playlist.
- [ ] Home's Playlists row and the four playlists Emu makes.
- [ ] Play's cover growing into the tile.
- [ ] `emu/README.md` says Home, playlists and the toolbar.
