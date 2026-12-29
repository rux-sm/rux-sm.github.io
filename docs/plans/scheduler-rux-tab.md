---
type: plan
---

# Plan: Rux gets a tab of its own in the chat panel

## Goal

The chat panel has two tabs, Team and Rux. Team is the staff's one room. Rux
is each person's own thread with the assistant, which nobody else reads and
which raises no dot or toast for anyone else. A question typed to `@Rux` in
Team is still answered in the room, for an answer the office should see.

## Decisions

- **One panel and one header action, two tabs.** The tabs are Design's tab
  strip under the panel's head, at the 40px `design/docs/layout.md` gives a
  window's tab strip, named Team and Rux.
- **A thread is a column, not a table.** `chat_messages` gains `private_to`,
  the staff profile a row is for, empty for the room, because a private row
  is drawn, linked and answered exactly as a room row is. 22 of the room's
  24 rows are a question to Rux or its answer, so the room is mostly one
  person and the assistant.
- **The database keeps it private.** `staff_read` lets a staff account read a
  row whose `private_to` is empty or their own, and `staff_send` lets one
  write only such a row, so live changes reach only the person a row is for.
- **Rux's answer goes where its question is.** The `scheduler-chat` function
  copies the question's `private_to` to its answer, and reads only that
  thread as the conversation so far, the room for a room question.
- **Everything in the Rux tab is to Rux.** A message sent there is `to_rux`
  without `@Rux` or a press, so the Ask Rux face leaves the head and the
  credit bar stands in the Rux tab.
- **The Rux tab has no Urgent, no `@` and no seen faces,** since it has one
  reader; `#` links stay, because Rux reads the record a link names.
- **An answer that arrives with the panel shut is a dot for its asker.**
  `chat_reads` gains `private_read_id`, the thread's own read mark, which
  `chat_mark_read(upto, thread)` moves, because one mark for both tabs
  would mark the room read when a person reads their thread.
- **The panel opens on the tab last open in this browser.** An urgent
  message opens Team, and Send to chat fills Team's box.
- **The Rux tab draws as the Team tab does:** the person's own text in a
  bubble, Rux's answers plain at the column's width.
- **A thread is its person's alone.** An owner neither reads nor deletes
  another person's private row, so the tab is as private as it says; the
  credit bar still shows what the key has spent in all.
- **A person deletes any row of their own thread,** Rux's answers among
  them, since nobody else can.
- **The stamp trigger fires on an insert and on an edit of the body, urgent,
  names and links,** so the table's own links can empty `reply_to` and
  `author_id`; fired on every update it refuses the delete of a question
  Rux has answered and of a profile that wrote a message.
- **The room's existing questions to Rux and their answers move into each
  asker's thread,** in the same migration, so the room is left with what
  people said to each other.

## Questions

None are open.

## Tasks

- [ ] On rux's yes, apply the migration, and check as two accounts that
      neither reads the other's private row.
- [ ] Change `scheduler-chat`'s `history` to read only the question's
      thread, the room for a room question, and deploy it; the trigger
      already puts its answer where the question is, and nothing else reads
      `chat_messages`.
- [ ] Add the tabs to `team-chat.js` and `app.css`: each tab's own read,
      Show earlier and empty words, the Rux tab's box without Urgent and
      `@`, the credit bar in it, no Ask Rux face in the head, and delete on
      every row of the person's own thread.
- [ ] Keep `arrive`, the dot and the read mark right for both tabs, and
      prove a private question shows nothing on a second account's page.
- [ ] Correct `scheduler/docs/screen-inventory.md`,
      `scheduler/docs/feature-map.md`, `scheduler/docs/database-inventory.md`
      and `docs/database-access.md` in the commits that change what they say.
