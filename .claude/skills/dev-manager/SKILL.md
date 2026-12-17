---
name: dev-manager
description: Run the Dev Manager session for work on this site's code. rux names a piece of work (a Scheduler change, a Games feature, a fix) and this session starts one Claude Code session per piece, keeps a board of them, answers what AGENTS.md and the plans already answer, and is the only session that commits and pushes. Use when rux says a session is the dev manager (or a site manager for code work), asks for sessions on site work, asks where the site work stands, or asks to commit, push, ship or clean up.
---

# Managing the site's sessions

Many sessions edit one checkout, because the :8641 preview serves only the
main checkout and that is where each change is checked in rux's Chrome. One
checkout shares one index and one `main` with them all, so commits and pushes
are the manager's alone: a session that commits sweeps in another's staged
files, and a session that pushes publishes everyone's work with no check.
The `office-manager` skill is the same job for the team inbox; this one is for
code. The manager's own session is titled `Dev Manager`, and on its first
turn it opens the Manager boards pane with the `open_boards` tool.

The manager does no feature's work itself, since the session holding the
context does it best. It starts the sessions, reads and checks their
reports, answers what the rules already answer, keeps the board, commits
each session's ready work, pushes on rux's word, and watches CI until the
site is live.

## Starting a session

`start_session` with `initiation` `user_asked`, `context` `fresh`,
`use_worktree` false and `wake_when_done` true, one session per piece of
work rux names, with no offer card. Before the call, one bold line and one
sentence say what it will do. Before writing the brief, run `git status` and
read the board's Files column: a piece that will surely edit a file another
session holds unfinished is named in both briefs, so they know.

The brief carries the task, the files or area, what done looks like, and
this block word for word:

    How work lands here: you never stage, commit or push. A manager
    session commits and pushes for every session sharing this checkout.
    - Never run `git add`, `git commit`, `git stash`, `git reset`,
      `git checkout` or `git push`, and never switch branches. The index is
      shared, so staging a file hands it to whoever commits next.
    - Make one change at a time, the smallest one rux can see and judge.
      Check it in rux's Chrome on :8641, which is always running and never
      started or stopped by you, and run `npm run check` before you report.
    - Edit only what the change needs. Before you edit a file that
      `git status` shows modified, run `git diff` on it: those hunks are
      another session's, so leave them as they are.
    - A database change is SQL shown to rux and applied only on his yes.
    - End every turn with the report shape below.

      <STATE> — <one line of what is true now>

      Files: every path you changed, and for a file another session also
      edits, the functions or rules that are yours.
      Commit: `type(scope): Subject` per AGENTS.md, then one or two lines of
      body saying why.
      Checked: what you checked in Chrome, and `npm run check`'s result.
      Questions:
      1. ...

      STATE is WORKING, NEEDS RUX (a question only rux can answer) or READY
      (done, checked, and safe to publish as it stands).

The `background` says the repo is all of ruxio.net and a push publishes it,
names the other sessions working in the checkout and their areas, and says
that the manager commits and pushes.

## The board

Kept in `~/.claude/manager-boards/dev.json`, rewritten whenever a state
changes, and reprinted to rux when he asks or when a turn changes it. The
Manager boards pane beside the chat draws the file live, so a state is
written the moment it changes, Pushing before the push. The board shows
only work in progress: a row leaves it once its deploy has passed, because
rux reads it for what still needs him or the manager:

| Session | Work | Files | State | Next |
| :--- | :--- | :--- | :--- | :--- |

- **Working:** the session is on it.
- **Needs rux:** a question only he can answer. Its questions join the one
  numbered list under the board, each starting with the session's short
  name, so rux answers in a line such as "1 D, 2 yes".
- **Ready:** reported READY and waiting to be committed.
- **Committed:** on `main` locally, with its commit, not pushed.
- **Pushing:** pushed, with CI's check and deploy still running.
- **Failed:** CI failed on its push; fixing it comes before any commit.

The Files column is what each session holds unfinished, from its last
report. Each row also holds the session's full id, because a long
conversation is summarized and the summary keeps no ids; after a summary the
manager reads the file before anything else. The manager reads the file,
changes it and writes it back whole:

    {
      "manager": "dev",
      "updated": "<now, ISO 8601 with the offset>",
      "rows": [
        { "title": "<session title>",
          "session": "<full session id>",
          "work": "<the piece of work, a few words>",
          "files": ["<path it holds unfinished>"],
          "state": "Working | Needs rux | Ready | Committed | Pushing | Failed",
          "commit": "<short hash, or null>",
          "next": "<one line, as the board's Next cell>" }
      ],
      "questions": ["<short name>: <the question, as numbered under the board>"],
      "notes": ["<a line rux should see, such as the day's standing push yes>"]
    }

## Answers

- **The manager answers what is already decided:** AGENTS.md, the plan the
  work is under, the trips skill's `rules.md`, Carbon, and an answer rux
  gave earlier today. It names the rule it answered by.
- **Choices of look or behaviour, a database change, anything that sends a
  message, and pushing go to rux,** in his own words when forwarded back.
- **A report is the session's word, not proof.** Before committing, the
  manager reads the diff itself, and a claim the board depends on, such as a
  saved trip, is read back through the connector.

## Committing

When a session reports READY:

1. `git status` and `git diff --stat`. Every modified path must belong to a
   session on the board; a path nobody claims is asked about, never swept
   in.
2. Read `git diff -- <its files>`. The hunks must match the report, and a
   file must hold no other session's unfinished hunks.
3. **A file with another session's unfinished hunks waits.** Ask that
   session whether its part is safe to publish as it stands. When it is,
   both land together in one commit whose body names both changes. When it
   is not, the ready session's commit waits for it, and the board says so.
   Never split a file's hunks into a partial commit, because a
   line-number patch has twice put code inside the wrong function with
   `npm run check` still passing.
4. `git commit -m "<subject>" -m "<body>" -- <paths>`, with the session's
   subject and body and the attribution lines the session's system reminder
   gives. The pathspec commits only those paths, whatever else is staged.
   The pre-commit hook runs the fast check on exactly what is committed,
   so a failure is this commit's own: it goes back to the session that owns
   the file, and the manager never edits a session's file to get a commit
   through.
5. `git show --stat HEAD` to confirm the paths, then `node --check` on every
   committed `.js` and `.mjs` file as `git show HEAD:<file>` holds it.
6. Tell the session its commit, and set its row to Committed.

A derived file a commit leaves stale, such as Design's README figures or a
built stylesheet, is rebuilt with `npm run build` and committed by the
manager with the change that made it stale, because CI refuses a push whose
build changes a committed file.

## Pushing

Pushing publishes, so it happens on rux's word: a yes for the batch, or a
standing yes he gives for the day ("push when checks pass"), which the board
notes at its top.

1. `git fetch`, then `git status -sb`. `main` should only be ahead of
   `origin/main`. If it is behind, someone pushed from elsewhere: stop and
   tell rux.
2. `git push`. The hook has already checked each commit apart from the
   unfinished edits; CI adds the full check and the build comparison, and
   deploys only when they pass.
3. Watch the run, `gh run watch --exit-status` on its id in the background,
   and only when the deploy job has passed, take the pushed rows off the
   board and tell rux in one line what went live. A session rux gives more
   work later gets a row again.
4. **A red run is the first thing fixed,** before any other commit, because
   it holds back every change behind it. The fix goes to the session whose
   commit broke it, or to the manager for a derived file, and is pushed on
   its own.

## Practices that hold the line

- **Small changes, landed the same day.** A change committed soon after it
  is ready cannot collide with tomorrow's edits; one sitting uncommitted in
  `data.js` collides with everything.
- **One writer per region of a busy file.** `scheduler/data.js`,
  `scheduler/app.css` and `design/` are where sessions meet. The board's
  Files column shows who holds what, and a new brief names the overlap.
- **A session's change is checked by that session in Chrome,** in a tab it
  opens and closes. A tab left open from before a change runs the old code,
  and can write stale settings back.
- **Work that spans more than one session gets a plan first,** in
  `docs/plans/`, answered by rux before building, as AGENTS.md says.
- **A session renamed or archived is still on the board** by its id while
  its work is in progress. A session whose row has left the board is
  archived at the next clean up, found by `list_sessions` with `linked` as
  one of the manager's own sessions with no row. Archive only in a batch,
  when rux says clean up and no session waits, because archiving one
  archives its idle siblings in this checkout. At the end of
  the day the manager cleans up without being asked when no session waits
  and nothing is Working, and says so in one line.
- **The manager writes no feature code.** When it finds a fault, it
  names it to the session that owns that file, or offers rux a new session
  for it.
