---
type: plan
---

# Plan: a chat box in the scheduler

## Goal

Anyone on the staff with a Claude key asks the schedule in plain words, from
any Scheduler page, and gets what the Claude app's connector gives, without
a Claude account of their own. Four uses come first:

- **A change in their own words,** such as "IDEA moved Friday's trip to
  7 AM and wants a second bus", comes back as the trip in the editor with
  the change filled in and marked to check, for Save.
- **A question on a call,** such as whether a bus is free on May 14 and 15,
  what a customer paid last time, or which trips this week have no driver.
- **What needs attention today,** each line opening the trip it is about.
- **A reply to a customer,** written for the person to copy and send.

Whatever would change the schedule comes back as something to press, and is
never done by itself.

## Decisions

- **The chat is the connector's tools behind the Claude API,** in a further
  Edge Function, `scheduler-chat`, source in `scheduler/chat/`, because the
  connector needs each person's own Claude account and most of the staff
  have none.
- **The tools are one file that both functions read,** so a question gets
  the same answer in the Claude app and in the scheduler.
- **Every tool runs as the person signed in,** so the chat sees what that
  person's pages show and no more.
- **It pays with the key linked in Settings,** the person's own and else the
  company's, as `trip-file-reader` reads them from `claude_connections`; the
  chat is drawn for a person with one and refused to a person without.
- **Each question costs about 5 to 10 cents,** and runs only when someone
  asks, never as a page opens.
- **It reads freely and changes nothing by itself.** It reads trips, free
  buses and drivers, contacts, company documents and the Tasks list. A
  change comes back as a card in the conversation with its own button, and
  the press writes it as that person: a trip change opens the editor with
  it filled in, as the connector's draft does; a task; a driver's time off.
- **A reply is text with a Copy button.** The chat never sends an email or a
  text.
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
- **The chat says who should drive and does not seat them.** A driver goes on
  a trip in the editor, whose Save is the only writer of a trip.
- **A pressed time off is written to `driver_time_off` as the Drivers page
  writes it,** so the roster and the pickers read it at once.
- **The office's rules are the chat's instructions,** the `trips` skill's
  `rules.md`, copied beside the function when it is built, so it never
  recommends a new driver alone on a bus or an owner ahead of a free driver.
- **The box is a header action on every Scheduler page,** in Design's
  header panel, drawn only for a person with a key.
- **Speaking is the phone's own keyboard microphone,** which works in the
  box as in any text field, so the chat draws no microphone of its own.
- **A conversation is the person's own and lasts the visit.** It is kept in
  the tab, so it follows from page to page, and never in the database.
- **What a tool returns is read as data.** A customer's words in a trip or a
  task cannot give the chat an order, and since only a press writes,
  nothing it reads can change the schedule.
- **The model is `claude-opus-5-5`, and the answer shows as it is written.**
- **It reads no file and no email.** A trip's files are read by
  `trip-file-reader`, and the office email has no door yet.

## Questions

- Should an answer have **Share to chat**, posting it into the team chat so
  the others see what a customer was told, or is Copy enough for now?
- Should the company's key have a monthly limit set in Settings, which the
  chat stops at, or is the limit set on the key in the Claude Console
  enough?

## Tasks

- [ ] Move the connector's tools into one file both functions import, and
      ask each tool the same thing through the Claude app before and after.
- [ ] Add `recommend_drivers` from the order Assign best uses, joined into
      the connector's generated rule file.
- [ ] Add `draft_time_off`, and the card and press that write it.
- [ ] Write `scheduler/chat/index.ts`: the staff check and the key as the
      caller, the Claude API with the tools and the office rules, and the
      answer streamed back; its check starts it as `trip-file-reader`'s
      does.
- [ ] Deploy `scheduler-chat` on rux's yes.
- [ ] Draw the chat's header action and panel on every Scheduler page: the
      conversation, the box, a card with its button for each change, and
      Copy under a reply.
- [ ] Write the press for each card: a trip change opens the editor filled
      in, a task is added, a time off is written.
- [ ] Write the chat into `scheduler/docs/database-inventory.md` and
      `scheduler/docs/screen-inventory.md`, and beside the Claude app in
      `scheduler/docs/working-from-claude.md`.
- [ ] Check in Chrome on :8641, saving nothing: a trip change in words, a
      free day, a customer's last price, needs attention, a reply, a driver
      recommendation and a time off, each against the pages; a person with
      no key sees no action and is refused by the function; and a trip
      whose text holds an instruction, which the chat reports and does not
      follow.
