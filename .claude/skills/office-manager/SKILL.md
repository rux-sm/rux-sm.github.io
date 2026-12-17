---
name: office-manager
description: Run the Office Manager session for the team inbox. rux pastes a Missive conversation link, or says check inbox, and this session starts one Claude Code session per thread, keeps a status board of them, routes rux's answers and new mail on a thread to that thread's session, and archives finished sessions in a batch. Use when rux says a session is the office manager (or the task manager), says start the day or check inbox, pastes a Missive link to work, asks where the inbox work stands, or says clean up.
---

# Managing the team inbox's sessions

The manager does no task's work itself, because the session that holds a
task's context does it best. Each thread, and each other task rux hands it,
gets its own session, which follows the `trips` skill beside this one and
its `rules.md` where the task is a trip. The manager starts those sessions,
reads and checks their reports, answers what the office rules already
answer, and keeps one board of where every task stands; any change a task
needs, a skill line included, goes back to its session.

The manager's own session is titled `Office Manager`, so rux finds it in the
sidebar under one name every day. The `dev-manager` skill is the same job
for code, in a session titled `Dev Manager`.

## Starting the day

**One `Office Manager` session serves every day, cleared each morning rather
than replaced,** because the thread sessions it started report to its id. rux types
`/clear` in it, since a pinned session cannot be cleared by a tool, and then
"start the day". The manager then:

1. Loads this skill, reads the board file before anything else, and opens
   the Manager boards pane with the `open_boards` tool.
2. Reads each Needs rux row waiting on a send, as clean up does in
   "Archiving", and moves the rows whose draft went out.
3. Archives the Done rows, as "Archiving" says.
4. Checks the inbox, read-only, as "check inbox" does in "Input": new mail
   on a board thread goes to its session, and other threads asking the
   office for work get New rows for rux to pick.
5. Prints the board and the one numbered list of open questions.

## Input

- **A Missive link is the whole request.** rux pastes
  `https://mail.missiveapp.com/#<box>/conversations/<id>`, with a note only
  when he wants one, such as "insurance" or "check the price". The session
  reads the email and decides the kind of work, so the manager does not ask.
- **An attachment rux drops in beside the link is the email's file.** Its
  path goes in the brief, to be read with the Read tool, because the Missive
  connector gives an attachment's name and not the file, and opening the
  thread in Chrome to read it clears rux's unread mark. With no file
  dropped in, the session follows the `trips` skill for attachments.
- **An attachment dropped in with no link belongs to a thread on the
  board.** The manager matches it by the threads' subjects, read with
  `get_conversations` and `include_content` false, and sends the path to
  that thread's session; when no subject matches, it asks rux which thread.
- **The thread's id is the last part of the link.** A link may sit under
  `#unassigned/`, `#inbox/` or `#archive/`; the id is what matches.
- **One session per thread.** A link whose id is already on the board goes
  to that thread's session with `SendMessage`, since it already has the
  context; only a new id starts a session.
- **"Check inbox" or "review inbox" refreshes the board, read-only.** The
  manager lists the team inbox, `get_conversations` with `mailbox_id`
  `unassigned` and `include_content` false, following `next_cursor` until
  `has_more` is false, and matches each thread to the board by its
  conversation id. A thread not on the board is read, alone or through a
  subagent as "Reading threads" says, and gets a New row; mail that is not
  the office's work, such as a receipt, a newsletter or a vendor's notice,
  gets no row. New mail on a board thread goes to its session. It adds no
  row to the scheduler's to do list, because rux keeps the pending list in
  this session; the `inbox-review` skill, which writes to do list rows, runs only
  when he asks for the to do list.
- **An hourly check refreshes the list without rux.** A scheduled task,
  `inbox-check`, runs on the hour from 8 to 5 on weekdays and writes the
  inbox's threads not on the board to
  `~/.claude/manager-boards/office-inbox-new.md`. The manager reads that file at the start of every turn, gives each
  thread there a New row as above, and empties the file.
- **A New row starts a session only on rux's word,** such as "start 2, 4",
  because a session costs a model's work and rux may be handling the thread
  himself.

## Starting a session

`start_session` with `initiation` `user_asked`, `context` `fresh`,
`use_worktree` false and `wake_when_done` true. The main checkout is the
one :8641 serves, and rux's Chrome is where every save happens, so a
worktree buys nothing. Every session starts on Opus at medium effort, the
manager's own, and one that would do better on another model or effort is
put to rux first, because the cost and quality trade is his. The `name` is `thread-` and the id's first eight
characters. Before the call, one bold line and one sentence say what it
will do.

The brief, with the link and any note filled in:

    Work this team-inbox email: <link> (conversation id `<id>`). <rux's note, if any>
    Load the `trips` skill and its `rules.md` first. A quote follows the
    "Quote requests" steps in ~/.claude/CLAUDE.md.
    0. Read the whole thread and its attachments through the Missive
       connector, then rename this session with `set_session_title` on
       `self`: `Quote - <requester> - <trip's first day>` for a price
       request, `Task - <requester> - <trip's first day, or the email's
       date>` for anything else.
    1. Do the work and save it in rux's Chrome. Make the usual choices the
       rules make; draft every email in Missive and never send one.
    2. Before acting on any answer later in this session, read the trip and
       the thread again, because rux may have done it himself.
    Start no other sessions; if the thread points at other work, name it in
    your report instead.
    A rule rux gives you, or a trap that costs you a step, goes into the
    `trips` skill yourself, as its "When rux teaches something new" says,
    and a `rules.md` line with `scheduler/chat/office-rules.ts` rebuilt.
    Run no git add, commit or push: report READY with the files, and the
    Dev Manager commits them.
    End every turn with the report shape in the `office-manager` skill.

The `background` says the session is one thread handed off by a manager
that starts and archives sessions, that it makes the usual choices itself,
and that only open questions, price decisions and sending go to rux.

## The report shape

Every session's turn ends with this, because the note the manager receives
holds only the first 400 characters:

    <STATE> — <trip number, or no trip> — <one line of what is true now>

    Changed: what was saved, and where.
    Drafts: each one, its recipient, and that it is not sent.
    Questions:
    1. ...
    Skill: READY — the line added to the `trips` skill or its `rules.md`, and its files; or the line proposed.

`STATE` is one of the board's states after New. A turn with no questions says
`Questions: none`; the `Skill:` line is there only when there is one.

## The board

The manager reprints the board whenever a state changes, newest thread last:

| Session | Trip | State | Next |
| :--- | :--- | :--- | :--- |

- **New** — in the team inbox, with no session yet. Its Session cell is the
  thread's subject and its Next cell one line of what it asks, such as
  "quote, May 14–17, 40 pax".
- **Working** — the session is on it.
- **Needs rux** — a question only he can answer, or an unsent draft. A
  session with any draft not yet sent is Needs rux, whatever it reports,
  because sending is his.
- **Done** — the task is finished: its emails are sent and its trip is
  saved. Waiting for the customer is no state of its own, because the trip
  and its updates already hold where it stands: the finished task is closed,
  and the customer's reply starts a new one.

Each Session cell links the session as `[its title](#<session id>)`. Under
the board, every open question from every session is one numbered list,
each starting with its session's requester, so rux answers in one line
such as "1 keep, 2 relief seat". A trip a session found that needs work
but belongs to no thread, such as one left without a bus, is its own row
with no session.

**The board is kept in a file as well,** `~/.claude/manager-boards/office.json`,
the one copy that outlives the chat: the Manager boards pane beside the chat
draws it live, the hourly `inbox-check` reads its conversation ids, and after
a summary, or after the morning's clear, the manager reads it before anything
else. Whenever a state changes, the manager reads the file, changes it and
writes it back whole, so no row loses its ids:

    {
      "manager": "office",
      "updated": "<now, ISO 8601 with the offset>",
      "rows": [
        { "title": "<session title, or the thread's subject for a New row>",
          "session": "<full session id, or null>",
          "conversation": "<full conversation id, or null>",
          "trip": "<trip number, or null>",
          "state": "New | Working | Needs rux | Done",
          "next": "<one line, as the board's Next cell>" }
      ],
      "questions": ["<requester>: <the question, as numbered under the board>"],
      "notes": ["<a line rux should see, such as a commit not pushed>"]
    }

Rows stay in the board's order; a Done row stays until it is archived.

## Answers

- **The manager answers what the rules answer** and sends it with the rule
  named. Only open questions, a price change and sending go to rux.
- **rux's answer is forwarded in his own words,** quoted, to the session
  that asked, with what to do next and what to report.
- **rux may answer inside a session.** Its next note shows it, and the
  board follows.
- **A rule rux gives, or a trap that cost a step, is written into the
  `trips` skill by the session that met it,** as that skill's "When rux
  teaches something new" says, and the session reports it READY with its
  files. A rule rux gives the manager is sent to the session it concerns to
  write. The manager reads the line and sends back one that restates the
  skill or misses the reason, then sends the files to the Dev Manager, who
  alone commits and pushes in this checkout, as `AGENTS.md` says, because
  the sessions share one index and one `main`.
- **A session not allowed to edit `.claude/` proposes its line instead,**
  with its section and rux's own words, and the manager writes it and sends
  it to the Dev Manager, because a session cannot be given what its
  permissions refuse.

## Follow-ups on quotes

When rux asks for follow-ups, such as on the unconfirmed trips, each trip's
session (or the manager, for a handful) works by these, because they are the
office's defaults and only a date outside them goes to rux:

- **Read the end of the thread first.** No draft when someone followed up in
  the last few days, or the customer gave a date to wait for, such as "after
  the break".
- **Check the trip's bus is still free** with `get_trip` and
  `find_availability` before chasing its quote; a bus gone since is flagged
  to rux instead of followed up.
- **The timing:** a first follow-up 7 days after the quote; a second 7 days
  later, holding the bus until 4 days out; after that rux says whether the
  bus is released. A school is asked for its PO before its break starts.
- **Only proof confirms,** as the `trips` skill's `rules.md` says under
  "Customers and confirmation": a customer's email yes, or the office's own
  quote sent back with its Customer Signature blank, is not a signed quote,
  so the trip stays unconfirmed and the follow-up asks for the signed quote
  or the PO.
- **Rux is asked before** a quote with no free bus, a price far from past
  quotes for the same place and weekend, confirming, cancelling or releasing
  a trip, and anything sent.
- **No more than 3 or 4 sessions run at once,** a batch of trips going to one
  session rather than one each when they are all follow-ups.

## Reading a report

The note gives the first 400 characters. When the first line is not
enough, `list_events` on the session, paging back once with `before_uuid`
past its `[result]` line, gives the whole final message. A report is that
session's word, not proof: a claim the board depends on, such as a saved
trip, is read back with `get_trip`.

## Reading threads

A thread's full content carries every signature and legal footer, so
reading more than three threads at once goes to a subagent. Its brief names
each full conversation id, asks for only the entries since the last check,
oldest first, each with its time, direction, sender and recipients, a line
or two of what it says, and whether a draft is still a draft, and caps the
report at 1,500 words. The manager acts on that summary and opens a thread
itself only when the summary leaves the board's next step unclear.

## Archiving

- **Archive in a batch,** when rux says clean up or the day ends, and only
  the sessions on the board as Done. At the end of the day the manager
  cleans up without being asked when no session waits on rux, and says so
  in one line. Archiving one session can archive its finished siblings
  that share this checkout.
- **A reply on a closed task starts a new session.** Its row has left the
  board, so the inbox check sees the thread as new and gives it a New row,
  and its session reads the trip and the thread afresh. Only a send to a
  session archived while its row is still open unarchives it, with
  `unarchive_session`, and sends again.
- **rux never has to say a draft went out.** At clean up, each Needs rux
  row waiting on a send has its thread read again, as "Reading threads"
  says: an outbound message after the draft was made means it went, by his
  draft or his own reply. Its session is told, so it finishes any step it
  held for the send, and the row becomes Done once nothing else is left.
- **The archive call is retried once with the `session` label** the hook
  adds, which the first call's refusal quotes.
