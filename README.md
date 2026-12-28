# Ruxio apps

Every app rux builds, one repository, served by GitHub Pages at
https://ruxio.net/. The folders are the site:

| Folder | Serves | What |
| :--- | :--- | :--- |
| `index.html`, `404.html`, `account/`, `login/`, `switcher.json`, `switcher.js`, `account.js`, `funnel.js`, `robots.txt` | `/` | the hub: the front door, the not-found page, the account panel, the log-in page and the page lock |
| `design/` | `/design/` | the design system: Carbon v11 compiled under the `rux` prefix, its kitchen sink, templates, page builder and theme creator |
| `scheduler/` | `/scheduler/` | fleet scheduling and dispatch |
| `notes/` | `/notes/` | Notes: Infor LN tasks to follow step by step, generated from the private `atlas` |
| `pixels/` | `/pixels/` | picture logic puzzles and a maker to draw them |
| `sevens/` | `/sevens/` | an online card game by the rules of Flip 7 |
| `money/` | `/money/` | Money, the household's money: income, spending, accounts, debts and bills |
| `games/` | `/games/` | Games, the game collection on the drive, its emulators, saves and backups |
| `paint/` | `/paint/` | Paint, a pixel-art editor that saves icons and sprites straight into this checkout |
| `tools/` | — | the commands below |
| `docs/` | — | `docs/status.md`, what is unfinished, `docs/database-access.md`, who may read the database, `docs/app-icons.md`, how an app icon is chosen, `docs/brand-logo.md`, how the logo is drawn, `docs/checking-in-a-browser.md`, how to check a page without saving, and `docs/plans/`, changes being decided or built |

The company's public website, in English and Spanish, is a repository of its
own, `escamillatourbuses`, served at ruxio.net/escamillatourbuses/ and
cloned beside this one; `404.html` forwards the addresses it had here.

`AGENTS.md` is the policy, including how documents are kept.

## Setup, once

```sh
git clone https://github.com/rux-sm/rux-sm.github.io.git
cd rux-sm.github.io
git config core.hooksPath .githooks        # the privacy sweep and the fast check of what is staged, before every commit; npm run check sets it too
git config emu.share /Volumes/games        # where a new Rux Emu Helper is built after its commit, on a Mac that builds it
(cd design && npm ci --ignore-scripts)     # Carbon and Sass, for Design's build and verify
git clone --depth 1 https://github.com/carbon-design-system/carbon-website.git design/carbon-website
```

`design/carbon-website/` is gitignored and named by a document, so the docs
check fails without it.

Notes also needs the private library cloned beside this repository, under
the name every tool looks for:

```sh
git clone https://github.com/rux-sm/rux-ln-atlas.git ../atlas
```

Database work needs no checkout; `AGENTS.md` says how.

## Every day

```sh
npm run serve                  # http://localhost:8640/ — the whole site, loopback only, offline
npm run serve -- --cloud       # http://localhost:8641/ — the same, with log-in and live data
npm run build                  # regenerate what is committed but derived
npm run check                  # every app, Notes' gates, the names sweep, the print and selector rules; --full adds Design verify, the paper check and the Scheduler's drawn check in every theme
npm test                       # the same check, under the name every tool expects
npm run export                 # pull atlas's export tier into Notes, rebuild, check
git push                       # publishes, after CI runs the full check
```

A page links `/design/css/rux.css` and `/design/assets/fonts/…` by absolute
path, so served from this folder it renders with no internet connection.
Opening a file with `file://` does not work; use the server.

On rux's Mac the `--cloud` server runs from this folder at log-in, restarted if
it stops, from `~/Library/LaunchAgents/io.github.rux-sm.serve-cloud.plist`,
and the Site server shortcut in the menu bar turns it off and on.

## A new app

Make a folder named for its URL, start its `index.html` from a page in
`design/templates/`, add one entry to `switcher.json`. The check reads that
list, the switcher fills from it, and the next push publishes it.

## How it deploys

`.github/workflows/pages.yml`: every push runs `npm run check -- --full` and
refuses a tree whose committed output is stale; a push to `main` then publishes
a copy of the tree. A failing push stays in git and the last good deployment
keeps serving. Rollback is `git revert` and push.

GitHub Pages lets a browser keep a file for ten minutes, so
`tools/stamp-files.mjs` writes that copy with a stamp on every script and style
a page loads, such as `data.js?v=9af2321275`, and a new page never runs an old
script. The committed files and the preview have none. A script that loads
another file names it as one whole quoted path, which is what the tool stamps.
To look at the published copy:

```sh
node tools/stamp-files.mjs /tmp/site && (cd /tmp/site && PORT=8655 node design/tools/serve.mjs)
```
