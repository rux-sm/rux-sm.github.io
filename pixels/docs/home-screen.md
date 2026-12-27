---
type: reference
---

# Pixels on the home screen

Pixels is added to a phone's home screen and opens from there as an app: its
own icon and name, its own window with no browser bars, the same pages and the
same database. It plays offline, as the browser does.

## Adding it

Me's list has Add to home screen, where the browser can add Pixels and the
page was not opened from the icon.

- **Android and desktop Chrome** open the browser's own install window from
  that row, once the browser says it may.
- **An iPhone** is sent to the front page, as `#add`, and shown the steps
  there in a modal: in Safari, tap Share, then Add to Home Screen, then Add.
  Share may be in the menu beside the address, and Add to Home Screen under
  View More.

## What each phone is told

- **`manifest.json` is linked from each page's head.** It names `/pixels/` as
  the page the icon opens, whichever page it was added from, and its scope is
  the whole site, so the log-in page opens inside the app's window with no
  browser bars. Google's own page is another site's, so an iPhone draws its
  bars around that one.
- **An iPhone draws the icon from `apple-touch-icon`,** a tag in each page's
  head.
- **An icon keeps what it was told when it was added,** so one added before a
  change to `manifest.json` is removed and added again to follow it.
- **`Pixels.installed` says the page was opened from the icon.** An iPhone
  tells by `navigator.standalone`; the others tell by the `display-mode`
  query.
- **The bar over the page is the page's colour,** since a game has no
  header on a phone. An iPhone takes it from the page by itself. Android takes it from
  `theme-color`, which `app.js` keeps as the page's colour through every
  change of theme.
- **The last row of a page keeps clear of an iPhone's home bar,** by the
  bottom padding of `.game-main` in `design/css/rux-game.css`.
- **The first row keeps clear of the blur an iPhone draws under its status
  bar,** where the page was opened from the icon: `app.js` marks the page
  `game-home-screen`, and `design/css/rux-game.css` starts it 1.5rem lower.

## Logging in

- **An iPhone keeps an installed app's storage apart from Safari's,** so the
  account logs in once more inside the app. Android shares the storage.

## With no browser around it

The front page and a category's load again when they come back to the front
after a minute or more away, because the app's window has no reload. A puzzle
being played is left alone.
