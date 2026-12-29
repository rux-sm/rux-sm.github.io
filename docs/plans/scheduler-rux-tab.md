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
- **An answer that arrives with the panel shut is a dot for its asker,** and
  one read mark per person covers both tabs, since message ids are one
  series.
- **The panel opens on the tab last open in this browser.** An urgent
  message opens Team, and Send to chat fills Team's box.
- **The Rux tab draws as the Team tab does:** the person's own text in a
  bubble, Rux's answers plain at the column's width.

## Questions

- May an owner read another person's Rux thread? Recommended: no, so a
  thread is private as its tab says; the credit bar still shows what the
  key has spent in all.
- Do the room's existing questions to Rux and their answers move into each
  asker's thread? Recommended: yes, in the same migration, so the room is
  left with what people said to each other.
- Does an owner's delete reach a private row? Recommended: no, since an
  owner cannot read it.

## Tasks

- [ ] Read the deployed `scheduler-chat` function and every other reader of
      `chat_messages`, the connector among them, and list what each needs
      for `private_to`.
- [ ] Write the migration: the column, its index, the changed `staff_read`,
      `staff_send`, `own_change` and `own_delete`, and the move of the
      existing rows if rux says so; test it in PGlite as two staff accounts
      and an owner, then show rux the SQL.
- [ ] On rux's yes, apply the migration, and check as two accounts that
      neither reads the other's private row.
- [ ] Change `scheduler-chat` to answer into the question's thread and to
      read only that thread, and deploy it.
- [ ] Add the tabs to `team-chat.js` and `app.css`: each tab's own read,
      Show earlier and empty words, the Rux tab's box without Urgent and
      `@`, the credit bar in it, and no Ask Rux face in the head.
- [ ] Keep `arrive`, the dot and the read mark right for both tabs, and
      prove a private question shows nothing on a second account's page.
- [ ] Correct `scheduler/docs/screen-inventory.md`,
      `scheduler/docs/feature-map.md`, `scheduler/docs/database-inventory.md`
      and `docs/database-access.md` in the commits that change what they say.
