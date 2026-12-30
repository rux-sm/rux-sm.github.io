# Scheduler

Fleet scheduling and dispatch — one app on [design](../design/),
served at **ruxio.net/scheduler/**.

The repository root's `AGENTS.md` is the policy. The site's `docs/status.md`
lists what is unfinished here, and `docs/feature-map.md` where each feature is on screen.

## What it is

A week board: buses down the side, days across, one bar per assignment, behind
a staff log-in. It reads and writes the trip tables in Supabase — trips and
their stops, bus and driver assignments, contacts, payments, POs and
invoices. That database is production, so nothing here is ever tried with a
test record. The retired trips app's addresses forward here, as
`docs/screen-inventory.md` lists them.

`trips.html` lists every trip, cancelled ones with their reason, searched,
sorted, filtered to upcoming, needs follow-up, past, to close or cancelled,
and paged fifty at a time. A row opens the trip on the board through
`./?trip=<id>&date=<day>`, and a cancelled one opens there in the editor,
read-only, with its reason and Bring back. Its Follow-ups dialog sets the wait and the chase window; `follow-up.js`
and `close-out.js` hold the rules the list and the board share, on `billing.js`;
a trip that is back stops moving, its bar marks what close-out still asks, and its Updates say how it closed.

`history.html` lists what changed on trips and who changed it, newest first;
`docs/screen-inventory.md` says what it shows and where it opens from.

`fleet.html` lists every unit, a coach, van or any vehicle, by its type and
then its model year, and opens one at `fleet.html?id=` in a side panel beside the list, the one the board opens in a window over itself. Its Vehicle types
dialog edits the office's own list of types, and `vehicles.js` names a unit
everywhere as its type and number. `buses.html` forwards to it.

`drivers.html` lists every driver, each licence and medical card opening its
paper or upload and flagged within 30 days, and opens one at `drivers.html?id=` in a side panel beside the list, the one the board opens in a window over itself:
details, photo, time off, the drivers they are kept apart from, which the board
warns of on one trip, a Trips tab and a Documents tab. A driver is set Inactive, never
deleted, and the schedule link is made on the record's Trips tab. A trip in a
driver's list opens on the board through `./?trip=<id>&date=<day>`.

`contacts.html` lists every contact, the people who book, travel or work for
a partner, with their title, customer or partner, phone, email and trips, and opens one at
`contacts.html?id=` in a panel beside the list. A contact on any trip is never deleted, and editing one
never changes a trip, which keeps the phone it was saved with.

`locations.html` lists the saved places a bus goes, and opens one at `locations.html?id=` in a panel beside the list. An address is picked
from the search in `places.js`, or typed and its spot tapped on the map under
it, so every place has its map point. Search, drives and the map are
Geoapify's, whose free plan lets a place found be kept. A trip
keeps its own copy of each stop, and a location a customer uses as their usual
pickup is never deleted.

`customers.html` lists who pays, each with a usual pickup picked from
Locations and a bill-to address only when bills go somewhere else, and opens
one at `customers.html?id=` in a panel beside the list. Two customers never share a name, since
QuickBooks matches on it; renaming one renames the organization text its
contacts carry. `partners.html` lists and edits the partners that cover a bus. `more.html` is a phone's list of every page its bar does not hold, first `to-do.html`, the to do list, Waiting and the trips to follow up.

Those six pages save through `pair.js`, which also holds what they show and do
alike: the notices, search, sort, field errors, the unsaved-changes and conflict
modals and the staff gate. A new record's id is made before its insert, and each
write that lands is kept as the page's saved state, so a Save that stops partway
says what did not save, and Save again sends only the rest: never a second bus,
a doubled day out or a conflict with the page's own write. `away.js` is Drivers'
and Fleet's time off dialog, which the board opens too.
`phone.js` writes a number, shown and saved alike, as (956) 994-1169, shows
(956) 555-0123 in an empty field, and a page saves no number it cannot read.
Every page loads `people.js`, the faces of who else has the Scheduler open,
each a link to their page or open trip, and `team-chat.js`, the team chat
whose head holds them, which `docs/screen-inventory.md` describes.

In the trip editor, Customer is picked from that list and saved with the trip;
a name not in it becomes a new customer on Save. Picking the booking contact
fills an empty customer, a customer fills an empty pickup and drop-off from
its usual pickup, and the address search offers saved locations first. The
quote's bill-to is drawn from the trip's customer.

After a trip saves, Update your lists offers what the edit brought that the
lists lack: a person who is no one's contact yet, a contact's missing or
different phone or email, and a pickup or drop-off no location holds. Nothing
is added to a list unless ticked, and the trip is saved either way.

The board is one strip of days from the first week of 2026 to the last of next year, which the browser scrolls both ways, a trackpad's gesture and the arrows' smooth scroll alike, its days 240px, the board showing as many as fit the window, on a small tablet three fitted to it, and on a phone the week is drawn as By bus, a bus a row and a day a column, or By day, a list of its days, `week-views.js`'s, as `docs/screen-inventory.md` describes, the strip standing empty under them at seven days to the pane, a swipe or the arrows moving a week; a tapped trip opens its screen over the week, the whole trip with Call, Text, Itinerary and Track; on the Mac it comes to rest on a day's edge, the week in view at its left, and up or down on the top of a bus's row or a stacked trip, so the day header cuts no bar, each row as tall as its trips stack in view, fitted half a second after a scroll stops, a bus no longer active below the fleet and shut until one of its trips is on screen, then a row for each partner, headed with its name, of the buses it covers with its own coach and driver, and the No bus row, all shut the same way, the No bus row opening for a drag. Its days and rows are drawn once and its trips only within two weeks of the view, `drawNear` in `data.js`, taken out again once a month off; what is held is a week's four weeks either side read first, so the board draws fast, and seventeen weeks either side read right after, and days not yet read show the loading skeleton. `docs/review.md` is the board reviewed for what could lose an edit, show the wrong bar or cost a frame.

The quote page, `quote.html`, is the quote calculator: the office spreadsheet's
formulas in `quote-formulas.js`, drawn by `quote.js`. Its rates, and the rules the formulas follow such as
the 295-mile line, are edited on `settings.html`, the Settings page, beside the rate each month starts from and the limits a trip's suggestions use, and kept in the
`quote_rates` and `quote_mileage_rates` tables, which only a staff session
can read or change. Its Rules tab says how a quote is priced and lists where
it copies the spreadsheet's quirks, each worked out at the saved rates.

`print.html` is the forms this app fills in and prints. On its own it lists
them, in the order the office prints them, Quote, Card authorization, Route, Envelope and Hours of service, the driver itinerary listed as Route because an itinerary is the customer's file; with a form named in the query it reads that form's subject and draws it,
filled in. The driver envelope is one copy per seat on a bus, in a standard and
a multi-stop layout, on the 6 by 9 envelope itself, its pickup named over its street address; the hours-of-service record
is one per seat too, in the top half of Letter, dated back 7 days from the leg, each day the driver was on duty for the company filled from their Samsara log, `driver_duty_days`, and the time released left for the driver, whose last shift may have been for someone else.
The driver itinerary is one copy per leg, or per route on a leg of more than one, named by its days and the route's name, each with its own stops and figures, and one for each bus a partner covers, headed with the partner to send it, on Letter, running onto as many sheets as its stops need, a day never starting
at the foot of a sheet and named again over the rest of it on the next, every line typed into before it is printed. Its
Simple layout is the driver's, naming only the rest taken in the sleeper, and its Detailed one the office's, set as the quote it is filed behind, with the quote's head, boxes, grey bands and margin; on either, a time past midnight on a one-day leg or the last day of a longer one carries its weekday, and the customer quote names both days of a trip back past midnight, both by `past-midnight.js`, the one rule for the day an undated time falls on, which `tools/check-past-midnight.mjs` checks. The Detailed one adds the yard, each wait and the leg's daily miles and
hours from `route-figures.js`, the Route tab's own sum, which `tools/check-route-figures.mjs` checks. The
customer quote is one copy per trip, on two Letter sheets with a 0.75in margin all round that clears a ring binder's holes, laid out as the office's QuickBooks invoice is: the QUOTE
the office sends, with its quote number, its date and the date its price holds until, 30 days on or the day before the trip leaves where that is sooner, the customer and its booking contact side by side, and the trip's quote lines, or its price as one bus rental
where it has none, each line's description typed over on the sheet and saved to the trip's line, a rental's kept as the trip's wording saved blank so it follows the trip, lines of words typed under them, figures that are the trip's and are not typed on the sheet, a Total that is the sum of the lines the sheet prints, the 20% deposit worked from it, nine numbered terms and a line to accept it;
and the Terms and Conditions Agreement behind it, with its quote number, the trip's destination and its dates under its name, and the same line to accept it. The credit card authorization is one Letter sheet per trip, in Carbon's form language and IBM Plex: the trip in the quote's words, and an amount that is the balance due, typed over for a deposit, with the card fee on it from `billing.js`, which the agreement's payment policy names too; the cardholder's lines can be typed, the card number, expiry and code never are, and a box at the foot takes the CardPointe authorization code. A rental's wording is `quote-text.js`, which the
trip editor's Copy for QuickBooks reads too, each leg from its own stops, so the description
pasted into an estimate and the one printed on the quote read the same; the quote's lines from a saved trip are `saved-quote.js`, which the QuickBooks export writes on the invoice too, as `docs/quickbooks.md` describes. The week schedule is the billing report of a week on
Legal landscape, five buses a sheet in the board's order, each vehicle type after the coaches with its drawing in its number's place, and a row for each partner covering one that week, opened from the board's menu as Print
week; `week.js` places its trips as it places the board's, and a trip that
does not fit its row is named above the sheet. The binder is the office's one binder a year of confirmed trips, drawn from a year and no trip, this year's or the next, picked as a copy: a Letter cover, a spine strip in five ring sizes, their words typed over on the sheet, and a divider for each month, punched, listing that month's confirmed trips that are not cancelled, by estimate number, date, customer and destination, a month with none saying so and a long one going on to another sheet. `BINDER_START` in `print.js` is the month its year starts in, January. `print.js` holds the registry every form is an entry in; a
new form names its group, its short name for the list, a
Carbon icon from Design's sprite, or one drawn there where Carbon has none, what it binds to and its paper, and the
page gives it the same row, frame and fit as the rest. A form leaves as paper
or as Save as PDF in the print dialog, which keeps its type sharp, under the
name `file-names.js` gives every file a trip has, uploaded or printed. The page
follows the theme the person keeps and the sheet on it carries the light one,
so the ink drawn there is the ink that prints. After a sent quote: `docs/booking.md`.

The pages in `share/` are for people without a log-in, who arrive by a link: `share/document.html`
opens a trip document, `share/track.html` shows a customer their bus on Samsara's map while its leg is out, `share/maintenance.html` shows the maintenance crew two weeks of buses, their
days out and the recent changes, a bar green while its bus is out and grey once it is back, opening its leg's times and whether its bus has left, is on
the road or is back, and `share/driver.html`, texted as the shorter `/d/?<token>` that `d/index.html` forwards, shows a driver, in English or Spanish, a home with To do,
the legs to answer and the forms to sign, over Your trips, the rest of the legs dispatch sent them, and Signed forms. A leg opens its own screen:
where and when, who to call and the itinerary file, with
Accept and Decline at its foot; a declined or cancelled one says only that, and stays until its day passes, and the page reads the
trips again on return and before Accept. Staff see the same schedule inside the app at `maintenance.html`,
from the side nav, where a bar's details also say its bus's next stop and when it gets there, and open its trip and the bus on Samsara's map, and they copy the public link to send and replace it when it has gone further
than it should, and a driver's page on the Trips tab of the driver's record, `drivers.html?id=<id>#send`,
where the driver's upcoming trips are listed and a switch for each, saved as it is flipped, says what their page shows, and they copy the message and open, replace or revoke the link.

Staff can also work the schedule from the Claude app, which asks the
`scheduler-connector` Edge Function, with its source in `connector/`. It reads the live tables and writes no trip: a trip Claude
fills in comes back as a link that opens the editor at `./?draft=<id>` with
the filled fields marked, and Save there writes it. `docs/working-from-claude.md`
is how to use it, and section 4 of `docs/database-inventory.md` is what it is.
Trip documents open through `trip-document-link/`; `quickbooks/` connects QuickBooks Online from Settings, with `quickbooks-connection.js`;
`samsara-miles/` fills Actual miles, and `samsara-now/` shows a bus out on its trip, its drivers' duties on its bar and its warnings, speed, fuel, engine lamp and drivers in the live card on a phone's trip screen, and every bus on the Live map, `live.html`, with the same warnings.

The schedule grid and the trip bar are this app's own; Carbon has neither. `bar.js` draws the trip bar, `road-bar.js` a bus out on its trip, `bus-head.js` the head of each bus's row, `driver-head.js` a driver's in the roster, `trip-tips.js` what a press on a bar opens, `trip-sheet.js` the phone's trip screen and `week-views.js` the phone's week, its By bus and its By day, for the board and for `components.html`, which opens with section links and Every mark, a bar of each trip state for each kind of mark, then shows every state of each, drawn from the invented trips in `components-data.js`. `screens.js` draws a bus's, a driver's and a customer's screen on a phone, for the board and for the Fleet, Drivers and Customers lists.
A bus out on its trip has its live card on a phone's trip screen, and its movement and engine state are the bus column's; each driver's icon describes their Samsara duty, with solid IBM symbols: arrows for Driving, Yard move and Personal conveyance, a clock for On duty, a moon for Sleeper, a minus-circle for Off duty and a question diamond for Unknown. Duties, assignment statuses and alerts share Design's status colour tokens; availability and continuous rest have separate meters, with an eight-hour rest reference that does not assert a reset of the HOS clocks. With multiple live drivers, the bar shows icons, names and meter tracks without numeric readings; tooltips retain exact values. Everything else is Design's, linked live at `/design/…` with no copy here.

## Run and check it

From the repository root, one level up:

    npm run check        # Design's shared check, the sprite, the print rule, the rules' sample trips, and every page's scripts parsed and loaded
    node scheduler/tools/check-strip.mjs   # the strip grown each way against a whole draw, then every view's rows on the 8px grid and the bus heads on whole pixels, then a month a swipe, in headless Chrome on invented trips; under a minute
    node scheduler/tools/check-drawn.mjs   # what `components.html` draws, and each list page, against Carbon's scales: no type under 10px, each size's tracking, 4.5 to 1 (3 to 1 for a placeholder), gaps on the spacing scale, a mark's press of 24px by 18px and a crew inside its row, in headless Chrome; Gray 100, or `--themes=all`, which a full check runs; `--pages=components,trips` for some; five seconds a theme

Open it at http://localhost:8641/scheduler/, the always-on preview the root `README.md` describes; the pages link `/design/…` absolutely, so this folder is
never served alone. No check can see whether a page looks right.
