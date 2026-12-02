---
name: inbox-manager
description: Run a task-manager session for the team inbox. rux pastes a Missive conversation link, or says check inbox, and this session starts one Claude Code session per thread, keeps a status board of them, routes rux's answers and new mail on a thread to that thread's session, and archives finished sessions in a batch. Use when rux says a session is a task manager or session manager, pastes a Missive link to work, asks where the inbox work stands, or says clean up.
---

# Managing the team inbox's sessions

The manager works no thread itself. Each thread gets its own session, which
follows the `trips` skill beside this one and its `rules.md`; the team
inbox's Tasks rows are the `inbox-review` skill's. The manager starts those
sessions, reads their reports, answers what the office rules already
answer, and keeps one board of where every thread stands.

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
- **The thread's id is the last part of the link.** A link may sit under
  `#unassigned/`, `#inbox/` or `#archive/`; the id is what matches.
- **One session per thread.** A link whose id is already on the board goes
  to that thread's session with `SendMessage`, since it already has the
  context; only a new id starts a session.
- **"Check inbox"** runs the `inbox-review` skill here, then lists the
  threads that ask the office for work, and a session starts for each one
  rux picks.

## Starting a session

`start_session` with `initiation` `user_asked`, `context` `fresh`,
`use_worktree` false and `wake_when_done` true. The main checkout is the
one :8641 serves, and rux's Chrome is where every save happens, so a
worktree buys nothing. The `name` is `thread-` and the id's first eight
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
    End every turn with the report shape in the `inbox-manager` skill.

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

`STATE` is one of the board's four. A turn with no questions says
`Questions: none`.

## The board

The manager reprints the board whenever a state changes, newest thread last:

| Session | Trip | State | Next |
| :--- | :--- | :--- | :--- |

- **Working** — the session is on it.
- **Needs rux** — a question only he can answer, or an email to send.
- **Waiting on customer** — the office has replied and waits on their
  answer, which comes in as a new link on the same thread.
- **Done** — nothing is left for the office.

Each Session cell links the session as `[its title](#<session id>)`. Under
the board, every open question from every session is one numbered list,
each starting with its session's requester, so rux answers in one line
such as "1 keep, 2 relief seat". A trip a session found that needs work
but belongs to no thread, such as one left without a bus, is its own row
with no session.

## Answers

- **The manager answers what the rules answer** and sends it with the rule
  named. Only open questions, a price change and sending go to rux.
- **rux's answer is forwarded in his own words,** quoted, to the session
  that asked, with what to do next and what to report.
- **rux may answer inside a session.** Its next note shows it, and the
  board follows.
- **A rule rux gives inside a session is added to the `trips` skill's
  `rules.md` by the manager,** because a thread's session cannot edit the
  `.claude` folder. The manager first reads rux's own words in that
  session's transcript, then writes the line and commits it, and removes
  any memory note the session left in its place.

## Reading a report

The note gives the first 400 characters. When the first line is not
enough, `list_events` on the session, paging back once with `before_uuid`
past its `[result]` line, gives the whole final message. A report is that
session's word, not proof: a claim the board depends on, such as a saved
trip, is read back with `get_trip`.

## Archiving

- **Archive in a batch,** when rux says clean up or the day ends, and only
  the sessions on the board as Done. Archiving one session archives its
  finished siblings that share this checkout, so archiving them one by one
  takes a waiting session with them.
- **rux never has to say a draft went out.** At clean up, each Needs rux
  row waiting on a send has its thread read again: an outbound message after
  the draft was made means it went, by his draft or his own reply. Its
  session is told, so it finishes any step it held for the send, and the
  row becomes Waiting on customer or Done.
- **A send that fails because a session is archived** means unarchive it
  with `unarchive_session` and send again.
- **A Waiting on customer session stays** until the customer answers or rux
  drops the thread, because its context is what the answer needs.
