---
type: app
---

# AGENTS.md — the policy

The one instruction file for this repository; `CLAUDE.md` imports it.
`README.md` is setup and the everyday commands. `docs/status.md` is what is
unfinished, and `docs/plans/` holds the plans.

## What this repository is

**Public, and the whole of ruxio.net.** GitHub Pages serves this tree at
https://ruxio.net/, its scripts and styles stamped as `README.md` says: `/` is
`index.html` here, and every folder named like a
URL path is that app — `design/` at `/design/`, `scheduler/` at
`/scheduler/`, `notes/` at `/notes/`, `pixels/` at `/pixels/`, `sevens/` at
`/sevens/`, `money/` at `/money/`, `games/` at `/games/`, `paint/` at `/paint/`. **A push to `main` publishes**, after CI
runs the check.
There is no release, no tag and no separate publish step.

Two things stay outside it, cloned beside it. `atlas`, for privacy, is the
LN knowledge library Notes is generated from. `escamillatourbuses` is the
company's public website, served at ruxio.net/escamillatourbuses/,
because a custom domain takes a repository's whole address; it copies
Design's build in and sends quote requests to the Scheduler. A task that
needs either edits it in the same session, after reading its own
`AGENTS.md`.

**The database has no repository.** It is two Supabase projects:
`ruxio-scheduler` for the Scheduler and `ruxio-apps` for every other app,
which `docs/database-access.md` names. A change to either is SQL shown to
rux and applied on a yes through the Supabase connection, as a named
migration the project lists; sign-in settings are changed in the dashboard.
No migration file and no database configuration is committed here. The
`rux-backend` repository that held them was archived on 2026-09-13, private,
with the identity plan and the schema snapshot.

## One session

A task edits every folder it touches in one session. No memo, no request to
another folder, no second authorization for the same task. What does not
relax: atlas content leaves atlas only through `npm run export`; Design is
authored with invented, generic content, and nothing from atlas or a client
goes under `design/`; a database change is applied to production as its own
deliberate step, never by a deploy of either site.

## Every change is the real fix

A change fixes the cause in the code that owns it and leaves that code
cleaner: never a patch over a symptom, a special case beside the rule, a
hold or cache standing in for the fix, or a workaround left for later. Where
the clean fix is bigger than the task, it is planned rather than patched
around, because every patch is one more thing the next change has to know.

## The four commands

    npm run serve               the site at http://localhost:8640/, loopback only, offline
    npm run serve -- --cloud    the same at http://localhost:8641/, with log-in and live data
    npm run build               regenerate what is committed but derived
    npm run check               every app through the shared check, Notes' gates, the names sweep, the print, selector and Rux 100 rules
    npm run check -- --full     the same plus Design's own verify and Notes' paper check; what CI runs
    npm run export              atlas's export tier into notes/data/atlas/, rebuilt and checked

Publishing is `git push`. The pre-commit hook sweeps the staged bytes of
every text file for names before the commit exists, then runs the fast
check on a copy of what is staged, so another session's unfinished files
never fail it. `npm run check` and `npm install` switch it on in a clone where it is
off, and a Claude session cannot skip it, as `.claude/settings.json` holds.

## Previewing

Work in the main checkout, not a worktree, because the preview on :8641
serves only this folder and a worktree's edits never show there. That server
is always running, as `README.md` describes: open it with the `serve-cloud`
launch entry, which attaches, and never start, stop or kill a server on 8641;
if it is down, ask rux, who turns it off on purpose. Test in rux's Chrome
through Claude in Chrome, already logged in there, because the built-in
browser pane cannot pass the log-in's captcha; the pane is fine for pages
behind no log-in. Close the tabs a session opened before it ends.

## What must not be invented

Every `rux--*` class comes from `design/css/rux.css`, compiled from Carbon;
the check fails on one that does not. A class or rule an app needs is added
to Design with invented content, never as a local rule on a `rux--*` class.
What a theme changes goes in the app's `theme.css` under a `[data-theme]`
selector, its colours and any rule for that theme alone, as Design keeps
each theme in one place; a component rule for every theme goes in its
`overrides.css` at Carbon's specificity; a
component Carbon lacks is the app's own, under its own prefix, every colour
a `--rux-*` token. The parts every game has and Carbon lacks are Design's,
in `design/css/rux-game.css` under `game-`, and the parts of a page's frame
Carbon lacks, such as the bar at the foot, are in `design/css/rux-frame.css`
under `frame-`; the check fails on a `game-*` or `frame-*` class that is not
there, so an app does not invent one. No Carbon file is ever edited.

Anything that moves follows Carbon's motion, its curves and durations in
`design/docs/motion.md`, so every app moves the same way; a motion Carbon has
no answer for says so in a comment beside it.

## Where things are

| | |
| :--- | :--- |
| the app list | `switcher.json` — one entry per app; the check reads it, the switcher fills from it |
| a new app | a folder named for its URL, an `index.html` started from a `design/templates/` page, one entry in `switcher.json`, and an `icon.svg` in its `brand/`, chosen by `docs/app-icons.md`; nothing else |
| Design | `design/README.md` for its build, gates and pages; `design/docs/` for its references |
| Notes | its page is generated by `notes/tools/build-views.mjs` from `notes/data/atlas/`, both committed and never hand-edited. Nothing on a page may identify a person, an environment, a client or a vendor document; the fix is upstream in atlas, never a filter here |
| the scheduler | `scheduler/docs/` — inventories and plans; `scheduler-*` is its own prefix |
| a feature on screen | `docs/feature-map.md` for Home, the log-in and the account, and a `feature-map.md` in each app's `docs/`: `scheduler/docs/feature-map.md`, `games/docs/feature-map.md`, `pixels/docs/feature-map.md`, `notes/docs/feature-map.md`, `money/docs/feature-map.md`, `sevens/docs/feature-map.md`, `paint/docs/feature-map.md`, `design/docs/feature-map.md` — where it is, what it needs and the files that own it; the `feature-map` skill in `.claude/skills/feature-map/` keeps them current, and the commit hook names a map whose app changed without it |
| checking in a browser | `docs/checking-in-a-browser.md` — seeing a change work without saving, logging in or touching rux's settings |
| outside code | a folder a tool builds from another project's code is marked `linguist-vendored` in `.gitattributes`, and the parse and shadow rules, which are for the site's own scripts, skip it; the Pokémon engine's `games/pokemon/engine/_framework/` is the one there is |
| the database | no repository, see the opening; `docs/database-access.md` is who may read it and how to check that has not slipped; the identity plan is in the archived `rux-backend` repository; the publishable keys in `funnel.js` and `scheduler/data.js` are not secrets |

## Documents

Git history is the record. A commit message says what changed and why; a
document says only what is true now.

**Six kinds, each with one place.** A how-to answers "how do I do this?" A
reference answers "what is true about this?"

| Kind | Where it lives | What it is for |
| :--- | :--- | :--- |
| readme | `README.md` at the root and in each app folder | what this is, and how to run and check it |
| rules | this `AGENTS.md`, which `CLAUDE.md` imports | the rules, each with one line of reason |
| status | `docs/status.md` | open work |
| how-to | the owning folder's `docs/` | the steps to perform a task |
| reference | the owning folder's `docs/` | a contract, spec or inventory to look up |
| plan | `docs/plans/` | a change being decided or built |

Readme, rules and status files, and a skill's `SKILL.md`, are known by their
names. Every other document opens with a `type:` header line naming its kind.

**`tools/check-docs.mjs` checks these, as part of `npm run check`:**

- Every document says its kind, and a plan lives only in `docs/plans/`.
- Every document is reachable by following links and file names from the root
  `README.md`. A folder named covers the files directly in it.
- Every file a document names exists. Plans are skipped, because they name
  files that do not exist yet. A name only atlas could hold is checked when
  atlas sits beside this repository, and the check says when it could not look.
- A README fails over 150 lines. Any other document warns over 300.
- A status item is one bullet of at most three lines.
- A plan has four parts: `## Goal`, `## Decisions`, `## Questions` and
  `## Tasks`. A ticked box or a plan with no tasks fails, because finished work
  is deleted. A plan untouched for 30 days warns.
- A phrase that records history, like "corrected on" or "until 2026-", warns.

**Plans.** Work that spans more than one session gets a plan first, and rux
answers its questions and says go before building starts. A plan changes like
any document: decisions get corrected, found work gets added, and answered
questions and finished tasks get deleted. It never records when something was
done, and it is deleted with its last task. Site work is planned here even when
it touches atlas; atlas-only work is planned in atlas. The status list does not
name plans, because the plans folder is the list. No plan or status item asks rux to
check a result: a session checks its own work in Chrome on :8641, and its
report says what only a real save could prove.

**Principles no check can prove:**

- **One home per fact.** Other documents link to it and never restate it.
- **A reason is one sentence.** The argument, measurements and rejected
  options go in the commit message.
- **A correction replaces the wrong sentence.** It never adds a note beside it.
- **Code and its document change in the same commit.**
- **No other kind.** No logs, audits, memos or decision records.
- **Comments too.** A code comment says what the code does and why, in the
  present tense.

## Names

Every app has one word, and its names derive from it. The database keeps
the older words in its table, function and bucket names, such as
`coins_bills` and `emu-collection`, because nobody reads them.

| App | Folder and address | Header | Class prefix | Commit scope |
| :--- | :--- | :--- | :--- | :--- |
| Home | `/` | Ruxio | none | `home` |
| Design | `design/` | Design | `rux--` | `design` |
| Notes | `notes/` | Notes | `notes-` | `notes` |
| Scheduler | `scheduler/` | the company logo, alone | `scheduler-` | `scheduler` |
| Website | the `escamillatourbuses` repository | the company logo, with its page links | `website-` | `website` |
| Pixels | `pixels/` | Pixels on a wide screen, a bar of places below it | `pixels-` | `pixels` |
| Sevens | `sevens/` | Sevens | `sevens-` | `sevens` |
| Money | `money/` | Money | `money-` | `money` |
| Games | `games/` | Games | `games-` | `games` |
| Paint | `paint/` | Paint | `paint-` | `paint` |

- **A header shows the app's icon, then the name above,** the icon from its
  `brand/icon.svg`, as `design/docs/composing-pages.md` writes it.
- **`game-` and `frame-` are no app's prefix.** They are Design's shared
  sheets, the games' and the page frame's, which an app links beside its own
  classes, as Pixels links the games' and Notes the frame's.
- **Names people read are sentence case.** A page title is `Page — App`, and
  an app's front page is titled with the app name alone. The website's pages
  are the company's, so the company's name stands where the app's would.
- **Names the computer reads are lowercase.** Hyphens join words, and an
  underscore separates the parts of a name, such as a topic and a date:
  `order-planning-training_2026-08-20`.
- **Every app uses the same file names:** `index.html`, `app.js`, `data.js`,
  `app.css`, `theme.css`, `overrides.css`, `brand/`, `docs/` and `README.md`.
  Design keeps its library layout.
- **A name a tool or a convention fixes keeps its spelling:** `README.md`,
  `AGENTS.md`, `CLAUDE.md`, `LICENSE`, `NOTICE`, `SKILL.md`, `ORDER`, `PIN`,
  and Design's `design/css/rux-theme.css` and `design/css/rux-overrides.css`.
- **A tool's name starts with its action,** such as `build-`, `check-` or
  `sync-`. A `.js` file runs in the browser and a `.mjs` file on the Mac.
- **Stored browser keys and the exported theme format tag keep their names,**
  so nobody loses a saved theme or setting.

## Commits

`type(scope): Subject`, imperative, authored by rux alone with no AI
attribution. The scope is the app's commit scope from
Names, or `site` for shared files. No hook checks the typography any more; the pre-commit hook
checks what matters.

When a manager session runs several sessions in this checkout, it alone
commits and pushes, as the `dev-manager` skill in
`.claude/skills/dev-manager/` says, because the sessions share one index and
one `main`, and a session committing or pushing carries the others' work
with it.
