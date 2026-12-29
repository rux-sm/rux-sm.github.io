---
name: trips
description: Review, enter or update charter trips in the scheduler with rux. Read the customer's email thread in Missive for the quote, itinerary, PO and requests, check the trip's Route, Assign, Billing and Files against it, make the changes in rux's Chrome and save on his yes. Use for any request to review a trip or a week's trips, enter a trip from an itinerary or email, fix a trip's price, stops, contacts or updates, or draft a customer email about a trip. rux's office rules are in rules.md beside this file, and every new rule he gives is added there.
---

# Working trips with rux

This skill owns one trip, or one customer's thread. The team inbox and the
to do list's rows are the `inbox-review` skill's.

**Read `rules.md` first.** It is rux's office policy, and it answers most
questions before they need asking. `emails.md` is how a customer email is
written. `scheduler/docs/booking.md` is what each booking step must say, and
`scheduler/docs/working-from-claude.md` is the scheduler's connector from
rux's side.

## The tools

| Tool | For | Never for |
| :--- | :--- | :--- |
| Scheduler connector: `find_trips`, `get_trip`, `list_buses`, `list_drivers`, `recommend_drivers`, `find_availability`, `find_contacts`, `needs_attention` | reading a trip, its buses and drivers, who should drive a leg as Assign best would pick, and what the board says it lacks; checking a save landed | saving: it writes drafts only |
| `read_trip_document` | the text of a PDF on the trip's Files tab, by the id `get_trip` lists under `documents` | a scanned page, which has no text: say it could not be read |
| `draft_trip`, `draft_trip_change`, `draft_time_off` | a new trip, a change, or a driver's days off, as a link that opens the editor or the time off dialog filled in | |
| rux's Chrome, through Claude in Chrome, logged in | the trip editor and the forms on the published site, `https://ruxio.net/scheduler/`, for every real Save, since it runs only checked code | the built-in browser pane, which cannot pass the log-in; `http://localhost:8641/scheduler/`, which is for testing a change with its writes recorded (`scheduler/docs/proving-a-save.md`) |
| Missive connector: `get_conversations`, `search_conversations`, `get_search_results`, `get_conversation_entries` | the customer's emails, quotes and itineraries | `change_labels` and `manage_calendar_events`, which write to Missive |
| Missive's `compose_draft` and `deliver_draft` | drafting every customer email in its thread, for rux to review and send there; sending one only when he asks in chat (see Missive below) | sending an email he has not asked to send |
| Gmail connector | nothing: it is rux's personal mail | |
| Supabase | a read the connector lacks | writing a trip: the editor's Save is the only writer |

## Reviewing a trip

The customer's latest word is what the trip should be: the newest itinerary
on its Files tab, and its email thread, newer mail over an older file. The
scheduler is the office's copy of it, so a review lists where the copy
differs.

1. `get_trip` for the numbers. Note `booking_contact_email`,
   `booking_contact_missive_url` and `documents`.
2. Read the newest Itinerary in `documents` with `read_trip_document`, and
   the newest PO and contract when the trip has them. A page with no text, or
   a trip with no itinerary, is said in the report, never guessed around.
3. Read the whole email thread (see Missive below). Find the latest quote sent,
   any itinerary or change sent after the file was added, what confirms the
   trip (contract, PO, payment) and where that stands, what the customer asked
   for, and who to contact if the booking contact is away. A trip with no
   thread linked is searched for by its booking contact; a trip with neither
   says so.
4. Open the trip: `/scheduler/?trip=<id>&date=<start_date>`, `<id>` being the uuid `get_trip` answers as `id`, since the six-digit reference opens no editor. Read
   Route, Assign, Billing, Details and Files, and the bar's card for what
   the trip still lacks: the card opens from the bar's alert count or
   update line, or Space on the bar, and never beside the trip's own
   editor, so read it with the editor closed.
5. List each difference with both values, the trip's and the customer's, and
   where the customer said it: a stop, a time, a day, the headcount, the bus
   count, the price. Then what else disagrees: a typed Estimated miles against
   the route's, the quote lines against the quote sent, Quote sent marked or
   not, Route's notices (second driver, fuel card), contacts, the newest
   update.
6. Report before changing anything: the differences, what you would change,
   and only the questions `rules.md` does not already answer.
7. On rux's go, draft the fixes as one `draft_trip_change`: fields by name,
   saved stops' times, days and waits by `stop_changes`, each stop named by
   the `id` `get_trip` answers, and `booking_contact_missive_url` when the
   review found the thread and the trip has none, so the next review has it.
   Open its link on the published site, check the fields and stops with a
   blue bar and the notice, press each tab's Done once it is reviewed, say
   exactly what Save will write, and save on his yes (see Saving). Where the
   stops themselves differ, a place added, gone or moved, draft `stops` in
   place of `stop_changes`: every stop of the leg, each with its day, which
   replace the leg's once the editor's question is answered Yes. A PO or a
   signed contract on the paper goes in as `purchase_order` or `contract`.
   One link is one trip.

## Entering a quote

The order is the editor's tabs, Details, Route, Assign, Billing, and each step
reads only the ones before it. Nothing is written until step 10.

1. **Read.** The whole Missive thread and any itinerary: who is asking, the
   day, every timed stop, the headcount, and what they asked for.
2. **Look up.** `find_trips` for a placeholder on the same customer and day
   (`rules.md`) and for the customer's other trips; `find_contacts` for the
   saved booking contact; `find_availability` for the day's free buses
   and its `waiting`, the customers already told that day was full.
   With none free, stop here and report it: rux decides whether to make room
   or reply that the office is fully booked, and once that reply goes out
   the customer goes on the waiting list (`rules.md`).
3. **Draft.** `draft_trip` with the fields you are sure of: `passengers`,
   the conversation's `link` as `booking_contact_missive_url`, and `stops`, the
   places between the pickup and the drop-off in order, each with its name,
   address and arrive and leave times. Anything with no field goes in its
   notes. Open the link it returns, on the published site. The link opens
   once, so the tab stays open until the save.
4. **Details.** Check each field with a blue bar against the email.
5. **Route.** Pick the pickup, by name first. Set Spot when the itinerary
   gives a meeting time. The drafted stops are laid out, each with a blue
   bar: check each against the itinerary and press Done in its window. One
   marked No location opens with its address searched, to choose from the
   list. A night of 8 hours or more starts off duty by itself. Read the
   Summary. On a second-driver notice follow `rules.md`: press Count as off
   duty when it is offered for hotel nights, or Rest in the sleeper, which
   sets that wait to sleeper berth and the Sleeper need on the leg's
   vehicles; when it offers the co-driver alone, `rules.md` keeps one
   driver with a reset stop or a relief seat. Add
   the fuel card when the tab offers it.
6. **Buses.** In the vehicle's window turn on any other need the route gave
   it, and Co-driver when rux chose a second driver. Pick the bus by `rules.md`. An unconfirmed trip gets
   no driver. A bus another company covers, which rux names, is its partner's: set Runs it to the
   partner, then their price, Confirmed once they have said yes, their coach, and their driver from
   the partner's list or New driver; the partner is made on the Partners page first.
7. **Billing.** Press the Quote card's No quote lines yet row, which adds the
   vehicle rental and opens its window, and Done. It prices the line at the rate
   the Settings page's Calendar gives the trip's month, and the line names
   the rate; set another rate on the line only when `rules.md` asks for one
   the Calendar does not give. Take the dead-mile discount when the tab
   offers it. An Addt'l Driver line follows a co-driver seat by itself.
   Leave Estimated miles blank: it shows the route's miles and Save writes
   them. Open the calculator only for another rate or a price match.
8. **Review.** Read the Route tab's stops, each wait's status and the
   Summary's hours and miles, and the Billing tab's rate and price, against
   the email. No sheet shows them yet, because Forms draws the saved trip.
9. **Report.** Tell rux what the emails say, the route's figures, the price
   and what made it, the bus, exactly what Save will write, and only the
   questions `rules.md` leaves open. A new quote with a free bus saves
   without waiting (`rules.md`); anything else waits for his yes.
10. **Save.** Turn on Route complete at the Route tab's foot, press Save,
    keep the update box's line, "Quote not sent", and answer the lists
    prompt by `rules.md`. Then add the itinerary on the saved trip's Files
    tab and answer No to replacing the stops, since a new trip's itinerary
    rewrites its route unasked.
11. **After the save.** Read it back with `get_trip`, then Forms, Worksheet on the
    bar's right-click menu: one sheet with the stops, each wait's status,
    the hours, the miles, the rate and the price, as the save wrote them.
12. **Reply.** Draft the email in Missive by `emails.md`, with the quote from
    Forms, Quote, which is two sheets, saved as a PDF and attached when the
    session can; the report says when it could not. rux sends it himself, and
    its Office copy prints the quote's first sheet and the Detailed route for the office.
13. **Quote sent.** Press the Billing tile's Quote sent row, set Sent to the day the quote went out, and press Done, then
    Save, only when rux asks for the mark in words. "Done" or "sent" alone is
    not that, because the mark records what the customer was sent.

### Where each step's facts are written

| The fact | Written in | Seen in the editor as |
| :--- | :--- | :--- |
| What each tab holds, and what its Done needs | `scheduler/docs/screen-inventory.md`, section 2 | each tab's Mark done line says what is still needed |
| The quote lines follow the route's miles and the Assign tab's seats | `scheduler/docs/quote-calculator.md` | turning a co-driver seat on adds the Addt'l Driver line |
| Add the vehicle rental and the calculator give one price | `scheduler/docs/quote-calculator.md`, Rounding | the same route shows the same total in both, for one driver and for two |
| A second driver is needed over 10 hours driving or 15 on duty less rest | `scheduler/docs/quote-calculator.md` | the Route tab's Second driver notice, over the stops |
| A saved location is listed first and carries a location icon | `scheduler/docs/screen-inventory.md`, the Route tab's row | the icon beside the result, and Saved location over the field |
| A return after midnight stays on a one-day trip | `scheduler/docs/screen-inventory.md`, the Route tab's row | Returns with the next weekday, and +1 on the board's bar |
| What the checklist counts | `scheduler/checklist.js` | the Trip prep panel's lines for a leg leaving soon, and the to-do rules for one further out |
| What confirms a trip, and what goes out with a quote | `scheduler/docs/booking.md` | the Billing tab's summary tile |
| The rates and what each is for | the Settings page, `scheduler/settings.html`, never this repository | the Mileage rate select in the calculator |


## Where each fact is in the editor

- **Details:** the leg on screen's dates and type, Round trip or One way,
  destination, Passengers (the headcount, which the Assign tab holds against
  the buses' seats), booking contact (Add email thread follows its Email
  label), trip contacts. A split is a trip whose first leg is one way with a
  later leg, the pickup. On a trip of more than one leg the switch over the
  tabs picks the leg: its dates, type, route, vehicles, own contacts and
  itinerary are entered with that leg on, and a pickup with none takes the
  drop-off's.
- **Updates:** the trip has no notes; what has been said about it is its
  updates, newest first on its card, `updates` in `get_trip`. Add one with
  the card's Add update, which opens a box that adds what is typed on Enter;
  pressing an update's pencil opens its editor.
- **Route:** the fuel card and second-driver notices over the stops, the
  days with any times still needed, the stops with their waits, the first
  day's menu with Measure drives again for a leg saved with old drives, Route
  complete, which locks the route while on: turn it off to change a stop.
- **Buses:** each bus, its driver and co-driver or relief seats, a warning
  when Passengers is above the seats, Mark buses done. A vehicle's window
  starts with Runs it, our bus and driver or a partner; a partner's bus
  has no seats, sits in its partner's row on the board, and its itinerary
  for the partner is Forms' Route for <partner>.
- **Billing:** a tile of Quoted, Paid and Balance over confirmed or not;
  Quote: one card, a row per line and their total, each row opening that line's
  window and its right-click menu holding Move, Use calculator price and
  Remove: the vehicle rental (it shows the calculator's price), the Addt'l
  Driver line a co-driver seat adds, Add line (Discount, Second driver,
  Hotel, Other); a trip saved with a price and no line shows it on one
  tile, and its rental starts from it; and Calculator and Copy for QuickBooks in its ⋮; Billing: Quote
  sent, the contract, purchase orders, invoices and payments as one tile, a
  row each, each row opening its window; Miles: Estimated miles, blank while it
  follows the route, beside Actual miles, then each driver's miles, and Get
  from Samsara in its ⋮.
- **Files:** the uploaded itineraries, contracts and POs; a file opens in a viewer.
- **Forms,** a submenu of the bar's right-click menu: Worksheet for the
  office, Quote for the customer, and Trip sheet, Envelope and Hours of
  service for the drivers. The Quote offers
  to mark it sent the moment it is opened: leave the offer alone. The
  Trip sheet is the driver's, which says Rest in sleeper on a stop whose
  wait counts as sleeper berth, and the Worksheet the office's,
  with the yard, each wait's status, the day totals and the price.

## Saving

- A new quote with a free bus is saved without asking, by `rules.md`. Every
  other Save needs rux's yes in chat for that trip, after you have said what it
  will write. "Save", "press Done" or "yes" from him is that yes; approval of
  one trip is not approval of the next.
- A save, its update, Done marks and History entry are named rux alone, as
  if he made the change by hand, because he wants every update to read as his.
- Save opens Updates: replace its suggestion with a few general words by
  `rules.md`, such as Updated itinerary.
- "Update your lists?" after a save offers to add new places to Locations:
  answer it by `rules.md`, and name in the report each place saved.
- Check with `get_trip` that it landed: `quote_lines`, `quote_sent_price`,
  the three `_done_at` marks and `passengers` are in it, and a time past
  midnight on a one-day leg has `arrive_on` or `depart_prev_on`, its real day.
- If Chrome disconnects mid-save, look at the page before doing anything
  again, so nothing is saved twice.
- A save left on "Saving the trip…" can have written the trip but not its
  update or the lists prompt: read it with `get_trip`, and add a missing
  update from the card's Add update rather than saving again.

## Missive

- Missive is read through its connector, which reads as rux and leaves his
  unread marks as they are. A session that has no Missive tools says so and
  asks rux to connect Missive in the Claude app under Settings, Connectors.
- Open the trip's thread from `booking_contact_missive_url` when it is set:
  the id at the end of that address goes to `get_conversations` as
  `conversation_ids`, with `include_content` true.
- Otherwise `search_conversations` with the booking contact's full email
  address as both `query` and `email`. The search answers in parts: call
  `get_search_results` with its `search_id` until `done` is true, keeping
  each call's threads, because a call gives only the ones found since the
  last. Then read the thread with `get_conversations`.
- A thread's messages come oldest first, each with its sender, its time,
  which is in UTC, and its `direction`; the team's comments follow under
  `internal`. `Status: Completed` in the metadata is a closed conversation.
  A thread cut short carries `next_entries_before`, and
  `get_conversation_entries` reads the older part.
- A message's body ends at `* * *` where the sender quoted earlier mail.
  When that mail is not among the thread's messages it is another thread
  with the same person, found by the search above.
- `include_attachments` true gives each attachment's file name, type and
  size, and a link that works for a short time; it does not hand over the
  file, and a picture in a message shows as `(image)`. Look for the same
  itinerary on the trip's Files tab first. Otherwise ask rux before fetching
  the file, naming it, who sent it and its size.
- A PDF is read with no download in rux's Chrome: open the conversation's
  `link`, press Open in browser if "Opening in Missive app" shows, and press
  the eye icon on the attachment. Opening a thread there clears its unread
  mark. A Word file (.docx) has no preview there, "This file cannot be
  previewed", so ask rux before downloading it rather than opening the viewer.
- Link the thread while reviewing: Details, Booking contact ⋮, Add email
  thread. The dialog's field has the focus and takes the conversation's
  `link`.
- Merge, in a conversation's ⋯ menu, keeps the conversation it is opened from, its id and its subject, and takes in the one whose link is pasted, whose old link then opens nothing: open the thread the trip links and paste the other's link, else link the trip again to the one that is left and read `booking_contact_missive_url` back.
- Every customer email is drafted in Missive as rux, written by
  `emails.md`, because he reviews and sends it there. `compose_draft` in
  `reply` mode drafts it in the customer's thread, replying to their last
  message, with `to` set to the people the thread writes to and `reply_all`
  false. `get_conversations` then reads the draft back: its author is rux,
  its sender the office's address, and its recipients the customer's.
  `deliver_draft` sends it only when rux asks in chat for it to be sent, and
  only once all three are right, because a sent email cannot be taken back.
- A reply rux has just sent can still read as `type="draft"` in `get_conversations` for a few minutes, so on his word that it went out read the thread again before asking him, and take his word once it shows as an outbound email.
- `compose_draft` reads its body as Markdown, so lines meant to stand one
  under another, such as trips and their prices, each end in two spaces,
  because a plain line break joins them into one line.

## Traps in the editor

- A place search shows its list only after a click in the field following the
  typing. A saved location, marked with a location icon, is found by its
  name or by its street address however the street is written, and the
  map's copy of the same address is not listed beside it. A hotel not found by name is
  found by its street address, with the Name field set to the hotel.
- A street address typed alone lists the same street in other towns first: type the town and ZIP after it. The right one may name a colonia where the customer names the town, and a place the map has no name for is named in the Name field that shows once it is picked.
- Set a time input with `form_input` as `HH:MM`, and read the dialog back before Done.
- A closed stop window stays in the page, so `find` can hand back its hidden Arrives or Leaves box in place of the open window's: set a time by its id (`#scheduler-f-leave` for the pickup's Departs, `#scheduler-f-endtrip` for the drop-off's Returns, `#scheduler-f-stoparrive` and `#scheduler-f-stopleave` for a stop) with `input` and `change` events, and read the tiles back after Done.
- A long route goes in at a stop a batch, with no `ref` to read: a place's list can take several seconds to come back from the map, and ArrowDown then Enter in the Location field picks from it, the first press landing on the first place; the page's script then sets the window's `#scheduler-f-stopday` select and its Arrival time and Leave time inputs with `input` and `change` events and reads them back, and after Done each stop tile's `aria-label` gives its times, drive and miles.
- A stop's "The wait counts as" is a plain select: set it with `form_input` as `on`, `off` or `sleeper`, because a click shows no menu in a screenshot.
- Done in a quote line's window keeps whatever its Cost field holds as a typed cost, so a rental opened to change its Mileage rate stops following the route: clear the Cost before Done, or afterwards choose Use calculator price from the line's menu, which is offered only when the two figures differ, and read the line back.
- A dialog may be closing as you click, and a stop's window moves the focus to its Close button a moment after it opens, so a place typed at once goes nowhere: click in the Location field and check what has the focus before typing.
- A tab whose editor holds unsaved changes does not close: Chrome waits on its leave-page question and the close call times out. Press Reset first when the changes are to be dropped, such as a draft opened only to measure a route.
- A draft's stop named like a saved location takes that location, wherever it is, so a chain restaurant can land in another city: read each leg's miles on the Route tab, and search the stop again by its name and town, such as "Whataburger Falfurrias", or by its street address, when a leg is far too long. Two saved locations can share an address, and the draft may take the wrong one's name: read each stop's name too, and pick the right one by name.
- A round trip's `stops` in a draft leave out the return to the pickup, which is the drop-off already: listed, it becomes a second stop beside the drop-off, and the drop-off's own time stays blank.
- The editor has no field for a driver's instructions, so a note such as where to meet the group or a call-on-arrival rule cannot be entered there: name it in the report.
- `scroll_to` can shift the whole page; reset the window's scroll before a
  click by coordinates.
- Leaving the editor drops unsaved changes; Reset takes them back.
- An editor tab left open while waiting on rux's yes can be gone when he answers, with every unsaved change: check with `get_trip` that nothing was saved, then draft the change again and rebuild it.
- Save on a trip someone saved after the editor opened asks "This trip changed since you opened it", and Save anyway writes back the editor's older copy over theirs, such as a contract just marked signed: read what they changed with `get_trip`, press Reload trip, then draft the change again and rebuild it.
- A quote line's Done that changes the total drops a "The quote changed" notice in over the Billing tile, pushing its rows down, so a click aimed at the Quote sent row from an earlier screenshot opens the new price's Quote sent window: take a fresh screenshot before any click on the Billing tile.
- Marking the contract signed, or adding a Contract file, also marks an unsent quote sent at the quoted price, dated the day signed; check that price is the one they signed.
- On a new trip, Save's Updates box opens on "Quote not sent", or "Quote sent" with the price once it is marked: save that line as it stands, with a few words added only when the trip waits on something else. A new trip's update is never a summary of the trip.
- The "Saved" notice sits over the lists prompt's buttons, and a click on it closes the prompt with nothing saved: press Save to lists from the page's script, then check the place is on the Locations page.
- The lists prompt can close and save every place as first listed while its boxes and fields are changed from the page's script, so a place meant to be left out lands on Locations: untick and edit each by a click from a fresh screenshot, and read the Locations page back after.
- Save's Updates box shows "Reading updates…" before it lists the trip's updates, and the list pushes the new-update field down as it lands, so a click made meanwhile opens an old update for editing: wait for the list, click the field under the line that says what changed, and read it back before Save with update.
- An update added from the page's script can save even when the script reports a failure or "Detached", so a second try doubles it: read the card's newest update, or `get_trip`, before trying again, and remove a double from its Edit update, Delete, then Delete again to confirm.
- A cancelled trip has no bar, so no card and no Add update; its editor offers only History, Close and Bring back, so what the customer is told when it is cancelled goes in the cancellation reason, such as "Told fully booked", written when Cancel trip asks.
- Add update is on the trip's card, opened by the speech-bubble mark at the bar's foot, never on the bar's right-click menu; a link `?trip=<id>&date=<day>&open=contacts`, then Escape, brings the bar on screen with the editor shut. The bar's colour is Trip bar color in the ⋮ menu of Details' Trip information heading.
- On a new trip the Files tab holds a file until Save sends it; on a saved trip the file goes up as soon as its type is chosen, with no Save, and an older file of the same type stays as an earlier version. The upload tool cannot read the Desktop: copy the PDF to the session's scratch folder, press the Add file button, `#scheduler-f-fileadd`, from the page's script so no file dialog opens, since a click on its list row arms no pick and the file is dropped, give the copy to the hidden file input, choose its type and press Upload, then delete the copy.
- Add route, and switching the Route tab between routes, asks to save the editor first and saves at once with its update box answered, so a two-route trip takes one Save a route: say so to rux before the first.
- Escape on the Route tab's open Route list closes the whole editor: right-click the vehicle's bar on the leg's day and press Open trip, which opens that leg and route, or set the list with `form_input`.
- A second Itinerary for the same leg or route becomes the newer version of the first, under "1 earlier version". On a leg of more than one route, one group's own sheet is added with For set to its route, which the dialog starts on the route on screen, or moved there from the file's menu, Move to its route; it is then that route's drivers' alone and replaces no other route's, and a route with none is handed the leg's, entered with For: Every route. Trip prep, the driver's link and the reminder each hand a driver their own route's.
- A file is read only when Upload and read, in the type dialog, or Read on its menu is pressed; Upload files it and reads nothing, which is the button for a trip whose route is already entered. A read Itinerary on a new trip merges its stops into the drafted route unasked, duplicating stops and renaming the pickup, while on a saved trip it asks to replace the stops first, so answer that question No. Either way it can put the customer's own drop-off time back over one set from the drive, such as 5:01 PM turning into 4:00 PM: set the drop-off's time after the file is read, and read the return back with `get_trip` after the save.
- On a saved trip whose route is still a placeholder, Yes to the reader's "Replace this leg's stops with the draft's?" lays the itinerary's stops in unsaved, Reset taking them back, which is quicker than drafting them: each stop is then picked from its Location list, since one left with No location saves but is measured past, so its miles are missing, and the Save still waits on rux's yes.
- The Files tab refuses a file over 20 MB. A PDF made of full-page pictures shrinks under it with no quality a driver would miss: `pdftoppm -r 200 -jpeg -jpegopt quality=82` renders its pages, and a PDFKit script in Swift joins the JPEGs onto 792 by 612 point pages, because `sips` keeps each picture's pixel size as its page size.
- Forms draws the saved trip, never what the editor holds: it is off on a new trip until its first save, and on a placeholder being filled in its sheets leave out every change not yet saved.
- A click by `ref` on a tab that is not showing does nothing: take a screenshot to see which tab is open before pressing a button on it.
- `draft_trip_change`'s `stops` replace only the leg the link opens, its first, after a Yes to the editor's question, so a drop-off and pickup trip's pickup leg is changed on its own bar. Its `stop_changes` changes saved stops only, and a stop on the leg the link does not open, or the drop-off, is named in the notice and left for the Route tab.
- A draft's `stops` carry no wait status, so a saved stop they replace comes back on duty and the second-driver notice returns: press Rest in the sleeper or Count as off duty again, and read each wait's status in its window after changing its times.
- A Vehicle rental line with no typed Cost follows the route and the days, so stops added to a signed trip, or its days moved, move its price and the quoted price with it, and a Billing notice says The quote changed: read `quote_lines` back, and type the agreed Cost on the line when the price is fixed.
- Changing Kind in a quote line's window redraws its fields, so a `ref` read before it is gone and a click by it lands on the page's corner, which closes the window with nothing added: take a fresh screenshot after the Kind changes.
- The Route tab redraws its list as each drive is measured, so a `ref` read before a stop's Done is gone after it: scroll the tab to its end and press Add stop from a fresh screenshot.
- Add stop pressed while the Route tab is still redrawing can open no window, and a click by coordinates then lands on the board, where it opens another trip's card and Escape asks to save or discard the whole editor: check the stop's window is showing before clicking or typing in it.
- A stop's tile menu, Edit, Move up, Move down and Remove, takes a click by coordinates from a fresh screenshot of the open menu, because a click by `ref` can land on Move up and move the stop instead: read the Route tab's stops back after any of them.
- A vehicle comes off a trip from its tile's own menu, a right-click on the tile, then Remove, which asks first: pressing the tile opens its window, which has no remove.
- A co-driver seat taken off lowers the Addt'l Driver line but leaves the Discount that matched it, so the quoted price drops below the signed one with no prompt but a "The quote changed" notice on Billing: set the Discount's Amount off to the line that is left, and read Quoted back before Save.
- The No quote lines yet row on a trip with a quoted price starts the vehicle rental at that price, spread over the buses now on it: after the bus count changes, open the line and type the Cost for one bus that the PO or the quote sent gives.
- A trip saved with its quoted price apart from its lines opens with The lines and the quoted price differ, and the price follows the lines only once one of them changes: in a line's window change a typed Cost by a dollar and back, or switch a following line's Mileage rate and back, pressing Done each time, then read Quoted back.
- Changing a round trip's pickup or drop-off, such as a one-way trip turned round trip, leaves the old place behind as an extra stop before the return, and it shows only after the save: read the Route tab again once it is saved, remove the leftover stop from its tile's menu, and save once more.
- `draft_trip_change` fills only the fields the panel shows as one input: `bus_count` is named in the note at the top and left for the Assign tab.
- `stop_changes` changes stops between the pickup and the drop-off only: the pickup's Departs and the drop-off's Returns are set in their own windows on the Route tab, and the notice names the change it left.
- A `stop_changes` leave moved past the next stop's saved arrival leaves that arrival as it was, so the next stop and every one after it roll to the next day: open that stop's window, set its arrival from the drive, and read the tiles' days back before Save.
- A draft's `pickup_location` that is not a saved location renames the pickup but keeps the old pickup's address and map point, so the miles are still measured from there: open the pickup's window and pick the place from its list before Save, and read its address back with `get_trip` after.
- On a new trip, a `pickup_location` that is not a saved location, such as a bare town, comes with no map point, so no drive is measured and Route says it still needs a pickup place: open the pickup's window, type the place, click the field and pick it from the list.
- A draft's `departure_time` fills Departs, but a Spot saved apart from it stays, since the editor keeps a customer's own spot time: set Spot in the pickup's window and read it back there.
- Any Save on a trip whose Estimated miles is blank writes the route's miles into it, even a route with a stop not yet measured, so a save made only to link a thread can write a wrong figure: check the Route tab's miles before such a save.
- A new round trip's destination, from the draft or typed in the Details tab's Destination field, becomes a blank "McAllen, TX"-style stop once saved, which blocks Route complete and shows on the Route tab only after the save: once the venue is known, open the saved trip and pick that stop's place, else remove it from its menu and save, on each leg Add leg copies, and read Departs back.
- A round trip's drop-off has no day of its own and takes the leg's last day, so a trip whose drop-off is the evening before an early-morning yard return saves the drop-off and the return a day late: set the end date to the drop-off's day, since the late-return hour already counts the early return as that night, and read `arrive_date` on the drop-off and the yard return back after the save.
- A drop-off after midnight on a trip of more than one day cannot be entered: 00:05 lands at the start of the leg's last day, before its own departure, and an end date a day later makes Save's update box name the next day's trips on those buses as clashes, so keep the end date and give the drop-off a time before midnight, and say so to rux.
- The Details tab's date fields keep their text when typed into, so a triple-click and typing doubles the date: set `#scheduler-f-start` or `#scheduler-f-end` from the page's script with `input` and `change` events, and read the field back.
- On a drop-off and pickup trip just opened by its link, the first press of the Pickup switch asks to save changes with nothing edited: answer Discard, which switches to the pickup leg and drops nothing, since a Save there writes an empty update.
- Add leg makes the day after the last leg: change that leg's start date to the real day on its Details tab, then set its times and bus, and save.
- Add leg saves the moment its update box is answered, a copy of every bus on the day after the trip, and the leg list under the tabs asks to save before it switches: ask rux before pressing it, and plan one Save a leg.
- Add legs raises the Vehicle rental line's Qty but leaves the quoted price at one day's, with The lines and the quoted price differ on Billing: change the line's Cost by a dollar and back, Done each time, Save, and read `quoted_price` back.
- A Vehicle rental line counts the first leg's buses, and the calculator opened on a later leg reads the first leg's route: a later leg's own rental goes in as an Add line of kind Vehicle rental, quantity 1, its cost typed, because the quote prints a rental row, such as Coach Rental, for each day; only when rux asks for one line per vehicle across the days is it an Other line, as `rules.md` says.

## When rux teaches something new

When rux states a rule, corrects you, or a trap costs a step:

1. Add one line, or fix the wrong one, in `rules.md` for office policy, or in
   the traps above for how a tool behaves. Write it in the present tense, with
   its reason in the same line.
2. Quote the line to rux in your reply.
3. Report it READY with its files for the Dev Manager to commit, scope
   `scheduler`, and run no git add, commit or push yourself, because the
   sessions share one index and one `main` and `AGENTS.md` gives commits to
   the Dev Manager alone. Do not keep it only in memory, which stays on one
   computer. A change to `rules.md` goes with `scheduler/chat/office-rules.ts`
   rebuilt from it, because the commit hook fails a `rules.md` the chat's
   copy does not match.

A rule that turns out wrong is replaced, never annotated.

## One source: memory folds into this skill

This skill and its two files are the only home for how rux works trips,
customers and their emails, because memory stays on the computer it was
written on and this folder reaches every computer through git.

The first time this skill is used on a computer, and whenever a memory about
trips, customers, quotes, drivers, the scheduler's editor, Missive or customer
emails turns up in the memory index:

1. Read each such memory in full.
2. Fold what it says into `rules.md`, `emails.md` or this file: a fact already
   here is left as it is, a fact that disagrees with a line here is asked
   about, and a new one is added where it belongs. Leave out anything that
   names a customer, a person or a vendor document, since this repository is
   public; keep the rule, not the example.
3. Show rux what changed and, on his say-so, report it READY for the Dev
   Manager to commit.
4. Once it is committed, delete those memory files and their lines in the
   memory index, MEMORY.md, leaving one line there that points to this skill,
   so no second copy is left to drift.
