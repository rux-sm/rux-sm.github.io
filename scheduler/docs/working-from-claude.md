---
type: how-to
---

# Working the scheduler from the Claude app

Ask about the schedule in plain words, from the desktop, the web or the phone,
and hand Claude an itinerary to fill a trip in. Claude reads the live
database and writes no trip: a new trip or a change comes back as a link that
opens the trip editor already filled, and pressing Save there is what writes
it.

What the connector is, and every tool it serves, is section 4 of
`database-inventory.md`. Staff without a Claude account ask Rux in the team
chat instead, which answers through the same tools and pays with the Claude
key linked in Settings; `screen-inventory.md` says how it works.

## Connect it, once per person

Each person does this on their own Claude plan, with their own staff account.

1. In the Claude app, **Settings → Connectors → Add**.
2. Name it `Scheduler`, and give it the address
   `https://udnmqhayzhrbltxzzhjw.supabase.co/functions/v1/scheduler-connector`.
3. Press **Connect**. It sends you to the site's own Allow screen, which names
   what is being asked for. Approve it.

The Claude app keeps its own copy of the connector's tools and hands it to
every chat and Claude Code session, so a tool the connector gains shows only
once that copy is renewed: in the Claude app, **Settings → Connectors**, open
**rux scheduler**, press **Disconnect**, then **Connect** and approve it
again. Chats and sessions already open get the new tools too.

An account that cannot open the scheduler is refused, because the connector
queries as whoever signed in.

## Ask it things

Plain questions, no particular wording:

- what needs attention, or what is not ready for tomorrow
- what does bus 12 have next week
- who is free to drive on the 3rd
- show me the trips for a customer
- what is on trip 100842
- which trips go to Six Flags
- how much would a day trip from a school to Six Flags cost
- the current insurance certificate for a school
- when does a driver's background check end

Availability counts a bus busy when it is on a trip or out of service, and a
driver busy when they are on a trip or on time off. A relief driver is busy
only on the day they drive, to or from the stop the Route tab marks them
getting off or on at: the day the bus leaves for relief at start, the day it
is back for relief at end. A bus back at the yard
before the late-return hour, 4:00 AM unless the Settings page says otherwise,
came back the night before, so that day is free; the answer names it with the
time it is back, since a departure before then cannot be promised. A bus that
leaves the yard at or after the night hour, 11:00 PM unless the Settings page
says otherwise, on the evening before its trip left for the trip's day, so the
day it leaves on is free too; the answer names it with the time it leaves,
since a return after then cannot be promised.

A price is the one the Billing tab would show for the same stops: the drive
from the yard and back, at the rates in Settings, for a coach. Claude finds
the pickup itself, from the saved locations, the customer's usual pickup or
its latest trip, so a customer's name is enough. With no date it gives the
busy season's price and the regular one. A place that could be more than one
is asked about rather than guessed. Nothing is saved, and a van, a discount
or a contract by the day is still the office's to price.

Claude can read a trip's own files too, the itineraries, POs and contracts
on its Files tab, as text, and check the trip against them and its email
thread: ask it to review a trip. It lists each place the trip differs from
the customer's latest word, with both values, and drafts the fixes as one
link. Only a PDF is read, and a scanned page has no text to read, which
Claude says rather than guess.

A document from the Documents page comes back with a link to its file. The link works for ten
minutes and only for staff; ask again for a fresh one. Claude finds documents
and cannot upload, replace or delete one, which the Documents page does.

## Enter a trip from an itinerary

Attach the itinerary to the Claude app and ask it to enter the trip. Claude
reads the file itself and sends the connector only the details it found, so
the file never reaches the database — attach the real one to the trip
yourself, on the editor's Files tab.

What comes back is a link. Open it and the trip editor opens filled in:

- Every field the draft filled carries a blue bar down its side, and every
  stop and Billing row a blue ring. That is the mark to check, not a sign
  anything is wrong.
- A notice above them says what Claude could not work out.
- The same notice names anything it filled that the editor has no field for,
  with the value, so it can be typed in rather than lost.
- A place not found for sure is named in the notice, to choose from its list
  on the Route tab. Save waits for a pickup or a drop-off, and a stop left
  unchosen saves without its miles. One taken from an earlier trip is named
  too, to check.

Press **Save** and the trip is written. Press **Close** and nothing is. Either
way the draft is spent and the link does not open twice.

A change to an existing trip works the same way: the link opens that trip,
with the changes filled in over it, and Reset takes them back out. A change
can set a saved stop's times, its days and what its wait counts as, such as
a hotel night marked off duty; each changed stop carries the blue ring on
the Route tab. A change can also lay a whole route again from a newer
itinerary: its stops replace the leg's, after the editor asks, each on its
own day. And it can fill a purchase order's number, day and amount, or mark
the contract signed with the day and who signed, each marked on the Billing
list; when the PO's amount is not the quoted price, the notice gives both.
One link is one trip, so a fix across several trips is a link for each.

Claude can press Save on such a link too, after you say yes in chat to
that change, as for any Save it makes.

## Keep the to do list

Claude can read the office's to do list, the one the board's toolbar opens,
and add to it. Ask in plain words:

- what tasks are open
- add a task to call the school about the PO, for Friday
- close the task about the PO, it arrived
- work on task 112

Every task has a number, shown at the end of its tile's first line, that
it keeps for good, so "task 112" always means the same one.

A task Claude adds shows in the list at once, for everyone, made by Rux
with your name kept beside it. It shows what to do in a few words, then its
kind of work, such as New quote, PO or Respond, and who it is about; press
it for the rest, its trip, and Done and Email. Claude can change or close only the rows
Claude added. A row a person typed stays theirs: Claude says when it looks
done and leaves Done to them.

Claude sees the rows people and Claude wrote. What the scheduler works out by
itself, such as a follow-up due or a trip short of a bus, is not a row;
Claude reads those by the rules the board's Trip prep panel and the Trips
page use, and never adds a row for one.

Ask Claude Code to review the inbox and it reads the team's email in Missive,
matches each thread to its trip and adds the rows. It reads every open row
again too: one whose work is done is closed, and one whose words are behind,
such as whether a bus is free, is changed. How it does that is the
`inbox-review` skill in `.claude/skills/inbox-review/`.

Paste a Missive link into the Claude Code session made the office manager and
it starts one session for that thread, keeps a board of where every thread
stands, and passes your answers to the session that asked. How it does that
is the `office-manager` skill in `.claude/skills/office-manager/`.

It reads Missive through Missive's own connector, which each person connects
once: in the Claude app, **Settings → Connectors**, find Missive and press
**Connect**, then approve it in Missive with only the read permissions
ticked. Before that a Missive owner or admin turns the connector on for the
organization, in Missive under **Settings → Organizations → Overview → MCP
server**.

## Keep the waiting list

When the office tells a customer it is fully booked, Claude keeps them on the
waiting list, by their days, once that reply has gone out. The board's
⋮ → Waiting opens the list and says how many are free; each row says the customer's days and buses,
and a row whose days now have its vehicles free leads the list with Vehicle free,
however the bus came free. Ask in plain words:

- who is waiting in March
- is a bus free for anyone waiting
- add 44 passengers to the Orlando group on the waiting list
- take Harlingen off the waiting list, they booked

The same group asked for again through someone else, such as a reseller,
changes its row rather than adding a second. Asked about free buses on a
day, Claude names anyone waiting on it, and a
customer waiting gets first call on a bus that frees up, a direct customer
before a third party. A row past its first day leaves the list by itself.

## What it will not do

- It never writes or changes a trip. Only Save in the editor does. The to do
  list's rows and the waiting list's are the only things it writes itself.
- A draft can fill only the trip fields the connector lists. Anything else is
  refused, with the list, rather than written. A new trip's draft can carry
  its stops, which the editor lays out on the Route tab marked to check: a
  place that is a saved location is set to it, and any other waits to be
  chosen from its list. A split's pickup days go on the pickup leg, which
  the trip's first save makes, and are named in the notice at the top. Its
  trip contacts, up to five, each go into their day's contacts on a split
  trip; the other day's are saved with the trip and named in the notice.
- It cannot mark a trip paid, assign a bus or a driver, or upload, replace
  or delete a document. A drafted PO, signed contract or pay terms confirms
  a trip only once Save writes it, and drafted pay terms only once the
  owner saves them, as only the owner approves a trip to run unpaid.
- An unopened draft is deleted after 14 days.

## Saving from Claude Code

Claude Code, working in your own Chrome, can make a change in the trip editor
on the published site and press Save itself, but only after you say yes to
that change. It goes
through the editor rather than the connector, so the save runs the same
checks and history as yours. The save's update, Done marks and History entry
carry your name alone, as if you had made the change by hand.

How it reviews and enters trips, reads the customer's emails, and the office
rules it follows are the `trips` skill in `.claude/skills/trips/`, which it
adds to whenever you give it a new rule.
