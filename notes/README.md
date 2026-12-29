# Notes

**Infor LN tasks to follow, one step at a time**, at
[ruxio.net/notes](https://ruxio.net/notes/). Notes draws; it does
not author. The repository's `AGENTS.md` is the policy, and its `README.md`
covers setup, the commands and how a push deploys.

## What it is

A documentation site, one file per page, with a walked mode inside it:

- **Home**, `index.html`, asks what you are doing: a search box, the place you
  stopped, the processes in the order to learn them, and, for the owner,
  what is still to confirm.
- **A process**, `follow/<id>.html`, is its Document: a procedure to read,
  print and share, with every task's steps numbered 2.3, Why before them,
  troubleshooting under them, the decisions between tasks in its Summary, and
  the sessions it opens at the end.
- **A task**, `do/<id>.html`, is the same Document for one task. **Walk it**
  turns it into Guided, one step at a time; a phone opens Guided and a wide
  screen the Document.
- **A session**, `screens/<code>.html`, and **an idea**, `ideas/<id>.html`,
  each have a page, and `do/`, `screens/` and `ideas/` each have an index.
- **A topic to learn**, `learn/<topic>.html`, takes a reader through one idea
  in six steps and keeps what they wrote, and `learn/index.html` lists them.
  It is an atlas experiment with a `topic`, and is drawn only once its answers
  have been read there. `learn.js` is its behaviour.
- **Search**, `search.html`, takes a plain question or a name. It reads
  `search.json`, the one file that indexes every task, problem, process,
  session and idea, and `rank.js` puts the best answers first.
  `tools/check-search.mjs` asks it the questions in
  `tools/search-questions.json`; a question that found nothing is added there.
- **Ask**, on Search, answers the owner's question from the guides and the
  private shelf, with links to the pages it cites. `ask.js` is its behaviour and
  `ask/` the Edge Function `notes-ask`, which runs on `ruxio-apps`, keeps the
  Claude key linked on Account settings, and stops at a monthly limit.
  `tools/check-ask.mjs` runs it against a stand-in Claude.
- **A task's screenshot** shows under its step, in the Document and Guided,
  to an account that can open Notes; `data.js` reads it from the private
  `ln-screens` bucket, which atlas's `tools/sync.py` fills.
- **Print**, on a task and a process, prints the Document from the browser's
  dialog, where Save as PDF is a destination. `docs/document-standard.md` is
  what paper carries, in order. A guide nobody has walked says so on screen
  and not on paper. In an iPhone home-screen app, which cannot print, Print
  opens the page in Safari, which prints it. `print.css` holds it, and the
  PDF takes the page's title as its name.

Where the reader stopped is kept in their browser and nowhere else: from a
task's step 2, forgotten at its last step, and cleared by the X on Carry on.
`docs/plans/ln-guide.md` in the repository root is what it is for and what is
still to build, and `docs/plans/ln-guide-document.md` what the Document and
the Guide are.

- **Still to confirm**, `confirm.html`, lists the tasks nobody has walked in
  LN, and Home links it for the owner alone; Guided carries the owner's two answers under each of their steps.

## How the page is made

1. `sh tools/sync-export.sh` copies atlas's **export tier** into `data/atlas/`
   and writes `data/atlas/PIN`: the atlas commit, the contract and a sha256 of
   the bytes. `tools/check-data.mjs` refuses data that does not match it.
2. `tools/build-views.mjs` writes the pages from that data, one file each,
   and lists what the export does not yet say. `app.css` and `app.js` are
   their styles and behaviour, `data.js` the reads and writes for the owner,
   and `tools/shell.mjs` is the site header.
3. `print.css` lays the Document out on paper, and `tools/check-paper.mjs`,
   part of the full check, prints every page and warns of a near-empty last one.

The data contract is atlas's `standards/export-json.md`. Every control on the
page is Design's, linked at `/design/`.

## Privacy

Atlas holds evidence, session help and screenshots of a licensed environment,
and none of it comes across. Atlas's `emit.py` refuses to write the export tier
if a name, an issue id or an evidence path survives. `check-publishable` sweeps
for names using atlas's list, from `../../atlas` or `ATLAS=<dir>`. CI
cannot read atlas, so that sweep runs in the pre-commit hook.

Nothing on the page may identify a person, an environment, a client or a
vendor document. The fix is upstream in atlas, never a filter here.

## What comes from the database

`data.js` reads and writes it after log-in, and row security decides who may.
What a reader wrote in Learn is in `platform.ln_learning`, where each account
reaches only its own rows. Two more are the owner's alone:

- **A card's whole text.** A session's fields and an idea's full account rest on
  Infor's help, so they are never built into this page. Atlas sends them to
  `platform.ln_private` with its `tools/sync.py`, and a card reads its row
  when it opens.
- **What was confirmed.** A task atlas has no walked date for says so. The
  owner answers per step, it matched or it was different, with a line and a
  screenshot, into `platform.ln_confirmations` and the private bucket
  `ln-confirmations`. Atlas's `tools/sync.py` brings the rows home as evidence.

## Run, check, export

From the repository root:

```sh
npm run export               # sync-export.sh from ../../atlas, then build and check
npm run serve                # the whole site on :8640, this app at /notes/
npm run check                # every gate here, plus the rest of the site
```

**Export from a committed, pushed atlas.** `PIN` records a commit another
machine has to be able to reproduce.

## Never edited by hand

`data/atlas/`, `index.html`, `search.html`, `search.json`, `confirm.html`
and every page under `do/`, `follow/`, `learn/`, `screens/` and `ideas/` are generated, and
the next sync or build overwrites them. Fix content in atlas, a component in
Design, markup in `tools/build-views.mjs`. `theme.css` and `overrides.css` are this app's
override hooks, linked after Design's own.
