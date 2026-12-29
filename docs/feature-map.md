---
type: reference
---

# Feature map: Home

Where each part of Home is on screen, how to reach it, what it needs first
and which files own it, named as the screen names it. Home is the front
door, the log-in, the account and the lock every app shares. How to check
a page without saving is `checking-in-a-browser.md`.

**Where a page is served decides the lock.** On :8640 there is no lock,
no log-in and no cloud: every page opens, every app is listed, and the
log-in page says the preview has none. On :8641 and ruxio.net `/funnel.js`
hides each page until it knows who is looking. The Scheduler is its own
Supabase project with its own log-in at `/scheduler/login/` and its own
`/scheduler/account/`, on the same scripts.

## Pages

| Page | Address | Needs | Files |
| :--- | :--- | :--- | :--- |
| The front door | `/` | a log-in with an app, or :8640 | `index.html`, `switcher.js`, `app.js` |
| Log in | `/login/?next=<path>` | open to anyone | `login/app.js`, `account.js` |
| About | `/login/about.html`, from About on the log-in page | open to anyone | `login/about.html` |
| Privacy | `/login/privacy.html`, from Privacy on the log-in page | open to anyone | `login/privacy.html` |
| Account settings | `/account/` | a log-in | `account/app.js`, `account/data.js`, `account/claude.js` |
| Allow access | `/oauth/consent/?authorization_id=` | a Scheduler log-in; sent there by an app asking | `oauth/consent/app.js` |
| Not found | any address with no file; old app folders forward | — | `404.html` |

## The front door and the header

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| The app tiles | `/`, two columns in the page's middle and one on a phone, a tile per app the account may open, its icon and its name, from `switcher.json` | the owner sees every app; anyone else Home and their ticked apps | `switcher.js`, `overrides.css` |
| Search | the header's magnifier on `/`, or Command K or Control K; a field opens out of the magnifier toward the header's middle, narrows the tiles by name, and Enter opens the first; Escape in the empty field, or leaving it empty, shuts it; No match shows under an emptied list | — | `../design/js/frame-search.js`, `app.js` |
| Number keys | `/`, 1 to 9 opens the tile that shows that number; the numbers show where there is a keyboard | not while typing, nor while a panel is open | `app.js` |
| Account | every app's header, right; opens the account panel | — | `account.js`, `../design/js/profile.js` |
| Profile | the account panel | a log-in | `account.js` |
| Theme | the account panel's select, ten themes and any saved custom ones; the last one picked, on any app or device, is the one every app opens in | a wide screen in Pixels, which has no header on a phone | `../design/js/profile.js`, `../design/js/theme.js`, `account.js` |
| Log out | the account panel | a log-in | `../design/js/profile.js`, `account.js` |
| Applications | the account panel's list, the current app marked | another app to show | `switcher.js` |

## Log in

`/login/` and `/scheduler/login/` are one card with Username, Password and Log
in, then Continue with Google, which goes to Google and comes back to the page.
On `/login/` someone's first Google log-in makes their account; one with a
password is made in the Supabase dashboard. Either opens nothing until the
owner ticks an app under Access. On `/scheduler/login/` Google opens only a
staff account that already has that address, and tells anyone else to use their
username and password. A password log-in carries a Turnstile check that shows
only when Cloudflare asks for a press; a username is turned into an address on
`staff.invalid`, and a full email address is used as typed. The eye in Password
shows what was typed.
After a log-in the page goes to `?next=` if the account may open it, else
to its landing: `/`, or its one app. An account with no app is told so and
logged out at once.

## Account settings

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Upload photo, Remove photo | Profile | an account on this project; on the Scheduler's, staff | `account.js` |
| Display name | Profile | — | `account/app.js` |
| Theme | seven radios, fewer than the panel's select | — | `account/app.js` |
| Log out | Account | a log-in | `account/app.js` |
| Claude: Link key, Remove key, this month's spending | above Access on `/account/`, not on the Scheduler's | the owner | `account/claude.js`, `notes/ask/` |
| Access | a table of people and apps, Discard and Save, and a question before a tick is taken away | the owner | `account/data.js` |

Access saves through `set_account_apps`; a test never presses its Save.

## Who may open what

`funnel.js` lets the owner open everything. Anyone else opens Home and the
apps ticked for them on this project; a page they may not open sends them
to their landing, and someone signed out goes to the log-in with `?next=`.
The log-in pages and the Scheduler's driver pages, `/scheduler/share/`,
open to anyone, and so does `/d/`, the short link a driver is texted, which
`d/index.html` sends on to their page.

## Settings kept in the browser

`rux.profile` holds the name and theme and follows the account;
`rux.profile.agreed` holds the theme this browser and each account's saved
copy last had in common, so a page can tell which of the two changed;
`rux.custom-themes` holds the themes made in Design's theme creator. Each
project's log-in is kept under its own `sb-…-auth-token`.
