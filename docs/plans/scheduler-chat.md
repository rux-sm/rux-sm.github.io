---
type: plan
---

# Plan: Rux, the assistant in the team chat

## Goal

Anyone on the staff with a Claude key asks Rux, the Scheduler's assistant,
in the team chat, and Rux answers there, so the whole office sees the
question and the answer and nobody copies one across. Four uses come first:

- **A change in their own words,** such as "IDEA moved Friday's trip to
  7 AM and wants a second bus", comes back as a message whose button opens
  the trip in the editor with the change filled in and marked to check, for
  Save.
- **A question on a call,** such as whether a bus is free on May 14 and 15,
  what a customer paid last time, or which trips this week have no driver.
- **What needs attention today,** each line a link to the trip it is about.
- **A reply to a customer,** written for the person to copy and send.

Whatever would change the schedule comes back as something to press, and is
never done by itself.

## Decisions

- **Rux lives in the team chat, and there is no other chat box.** The team
  chat is already on every page, and an answer there needs no sharing.
- **Rux's face sits in the chat's header, and pressing it starts a message
  to Rux.** The box then says it is to Rux, and only such a message calls
  the API. `@Rux` stays a mention of the person named Rux.
- **Rux's face is a plain icon from Design's set until the company uploads
  a picture** in the Claude tile in Settings, kept in storage and shown on
  every message from Rux.
- **Beside Rux's face is a bar of the credit left,** the amount the person
  who links a key types as its credit, less what the Scheduler has spent on
  that key, for readings and answers alike. The Claude API tells a key
  nothing of its balance, so the bar is the Scheduler's own count and the
  Claude Console is the truth; Settings says so beside the amount.
- **What a call costs is written as it is made,** from the tokens the API
  reports and the model's price, to a row for the key, by `trip-file-reader`
  and the chat alike.
- **A message to Rux and Rux's answer are ordinary chat messages,** the
  question the asker's and the answer from Rux, so the room keeps both in
  its history. The chat function writes Rux's answer, as nobody signed in
  can write a message in Rux's name.
- **An answer is up to 2,000 characters,** the room's limit, and a longer
  one ends with what to ask for the rest.
- **Rux reads the question and the asker's last few exchanges with Rux,**
  not the whole room, so an answer costs about 5 to 10 cents.
- **The chat is the connector's tools behind the Claude API,** in a further
  Edge Function, `scheduler-chat`, source in `scheduler/chat/`, because the
  connector needs each person's own Claude account and most of the staff
  have none.
- **The tools are one file that both functions read,** so a question gets
  the same answer in the Claude app and in the team chat.
- **Every tool runs as the person who asked,** so Rux sees what that
  person's pages show and no more.
- **It pays with the key linked in Settings,** the asker's own and else the
  company's, as `trip-file-reader` reads them from `claude_connections`.
  Rux's face is drawn for a person with a key, and the function refuses a
  person without one.
- **It reads freely and changes nothing by itself.** A change comes back as
  a button on Rux's message, and whoever presses it writes it as themself:
  a trip change opens the editor with it filled in, as the connector's draft
  does; a task; a driver's time off.
- **A reply is text with a Copy button.** Rux never sends an email or a
  text.
- **Trips, customers and drivers in an answer are the message's links,** as
  the team chat already draws them.
- **What needs attention is the connector's `needs_attention`,** so it never
  disagrees with the board or the Trips page.
- **Two tools are new, and the connector gets them too.** `recommend_drivers`
  answers the free drivers for a trip's leg in the order Assign best takes
  them, each with why; `draft_time_off` parks a driver's days off for a
  press.
- **A recommendation is the page's own rule, not a second copy of it.** The
  order Assign best uses joins the connector's rules,
  `scheduler/connector/rules.ts`, which `build-connector-rules.mjs` makes
  from the pages' rule files.
- **Rux says who should drive and does not seat them.** A driver goes on a
  trip in the editor, whose Save is the only writer of a trip.
- **A pressed time off is written to `driver_time_off` as the Drivers page
  writes it,** so the roster and the pickers read it at once.
- **The office's rules are Rux's instructions,** the `trips` skill's
  `rules.md`, copied beside the function when it is built, so it never
  recommends a new driver alone on a bus or an owner ahead of a free driver.
- **Speaking is the phone's own keyboard microphone,** which works in the
  chat's box as in any text field, so Rux draws no microphone of its own.
- **What a tool or the room returns is read as data.** A customer's words in
  a trip or a teammate's message cannot give Rux an order, and since only a
  press writes, nothing it reads can change the schedule.
- **The model is `claude-opus-5-5`.**
- **It reads no file and no email.** A trip's files are read by
  `trip-file-reader`, and the office email has no door yet.

## Questions

None open.

## Tasks

- [ ] Move the connector's tools into one file both functions import, and
      ask each tool the same thing through the Claude app before and after.
- [ ] Add `recommend_drivers` from the order Assign best uses, joined into
      the connector's generated rule file.
- [ ] Add `draft_time_off`, and the button and press that write it.
- [ ] Try on PGlite, then show rux the SQL: a key's credit amount and its
      spend, Rux's messages in `chat_messages` with their buttons, and the
      picture's storage.
- [ ] Make `trip-file-reader` write what each reading cost.
- [ ] Write `scheduler/chat/index.ts`: the staff check and the key as the
      asker, the Claude API with the tools and the office rules, the answer
      written as Rux's message, and its cost; its check starts it as
      `trip-file-reader`'s does.
- [ ] Deploy `scheduler-chat` and the new `trip-file-reader` on rux's yes.
- [ ] Add to the Claude tile in Settings the credit amount, with the Console
      as the truth, and Rux's picture.
- [ ] Draw in the team chat Rux's face, the credit bar, the box's To Rux,
      Rux's messages with their buttons and Copy, and the wait while Rux
      answers.
- [ ] Write the press for each button: a trip change opens the editor
      filled in, a task is added, a time off is written.
- [ ] Write Rux into `scheduler/docs/database-inventory.md` and
      `scheduler/docs/screen-inventory.md`, and beside the Claude app in
      `scheduler/docs/working-from-claude.md`.
- [ ] Check in Chrome on :8641, saving nothing a test does not need: a trip
      change in words, a free day, a customer's last price, needs attention,
      a reply, a driver recommendation and a time off, each against the
      pages; the bar falling by what each costs; a person with no key, who
      sees no face and is refused by the function; and a trip or message
      whose text holds an instruction, which Rux reports and does not
      follow.
