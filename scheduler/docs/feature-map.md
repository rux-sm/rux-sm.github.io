---
type: reference
---

# Feature map

Where each Scheduler feature is on screen, how to reach it, what it needs
first and which files own it, named as the screen names it. What a feature
does is `screen-inventory.md`; how to check one without saving is
`../../docs/checking-in-a-browser.md` and `proving-a-save.md`.

Every page needs a staff log-in: Chrome on :8641 is logged in, and the
Browser pane needs a stand-in. "Claude key" means one linked in Settings →
Office, for the person or the company. Files are in `scheduler/`; the
board's behaviour is nearly all in `data.js`, and `billing.js` holds the
billing rules every page shares.

## Pages

The ☰ side nav is the same on every page (`ui-shell.js`). On a phone
held upright the ☰ is gone: a bar at the foot of every page holds Trips, Map, Drivers and
More (`place-bar.js`), and the header's Account button is on More alone. A
record opens at `?id=`, a blank one at `?new`.

| Nav label | Page | Its parts | Files |
| :--- | :--- | :--- | :--- |
| Schedule | `index.html` | the board, its panes and the trip editor, below | `data.js`, `app.js`, `bar.js` |
| Live map | `live.html`, `?show=` a bus on the map | Show all; a bus opens its panel, All buses goes back. On a phone the list is a sheet that pulls up by its head; a tile opens the bus's screen, `?bus=`, and a pin shows the bus on the map | `live.js`, `live-map.js`, `screens.js` |
| Trips | `trips.html`, `?show=` | Show select, Follow-ups, paging; a row opens the trip on the board | `trips.js` |
| Fleet | `fleet.html` | Vehicle types, which opens Settings → Fleet; on a phone a row opens the vehicle's screen; tabs Details, Trips, Maintenance (Add inspection, Add repair) | `fleet.js`, `bus-record.js`, `away.js`, `inspection-items.js`, `vehicles.js`, `leg-facts.js` (its equipment); the screen `screens.js` |
| Drivers | `drivers.html` | Forms to sign (`#forms`), a button in the band, and its Back; on a phone each row's Call and Text, and a row opens the driver's screen; record tabs Details, Availability (Add time off, Add driver to keep apart), Trips (`#send`; Open their page beside the link, under Driver's page at its foot), Documents, the last two once the driver is saved | the list `drivers.js`; the record `driver-record.js`, `driver-forms.js`, `driver-send.js`; Call and Text `pair.js`; the screen `screens.js` |
| — | `drivers.html?form=` | one form: Ask every driver, Download all signed, Send to all | `driver-forms.js` |
| Partners | `partners.html` | tabs Details, Contacts, Drivers, Trips, Documents; on a phone a saved partner opens read first, Edit at its foot | `partners.js`; read first `pair.js` |
| Contacts | `contacts.html` | Show All or Phone to fix; on a phone each row's Call and Text; tabs Details, Trips; on a phone a saved contact opens read first, Call and Text by its number, Edit at its foot | `contacts.js`; Call and Text, read first `pair.js` |
| Customers | `customers.html` | list columns Name, Part of, Bill address, QuickBooks name (green, yellow not in QuickBooks' customer list, red none), Show, Export; on a phone a row opens the customer's screen; tabs Details (Usual pickup, None, they book for others, Bill address, Merge customer), Contacts, Trips, Documents | `customers.js`, `customer-record.js`, `customer-names.js`; the customer list from `quickbooks.js`; the screen `screens.js` |
| Locations | `locations.html` | one record panel; on a phone a saved location opens read first, its address opening the phone's maps, Edit at its foot | `locations.js`, `places.js`; read first `pair.js` |
| Quote calculator | `quote.html` | tabs Calculator, Rules; Add to quote lines only beside the editor; on a phone Back over the title, to the page that opened it, or to More | `quote.js`; Back `back.js` |
| Maintenance schedule | `maintenance.html` | Create public link, Public link actions; a trip bar opens its details, with Open trip and See on Samsara; Show all changes | `../share/maintenance.js`, `../maintenance-status/` |
| Forms | `print.html?form=…&trip=` | every printed form; `?trip=` alone lists a trip's forms; on a phone Back over the title, to the page that opened it, or to More | `print.js`; Back `back.js` |
| Documents | `documents.html` | Kinds, Upload, Show old, Read under one picked certificate, medical card or licence copy, for someone with a Claude key; `?trip=&kind=` is the driver-forms view | `documents.js`, `document-status.js` |
| QuickBooks | `quickbooks.html` | report drop zone, customer list drop zone, Invoices to import, QuickBooks names | `quickbooks.js`, `quickbooks-match.js` |
| History | `history.html`, `?trip=`, `?record=` | What, person and when filters, Show older | `history.js` |
| Settings | `settings.html`, `#fleet` for the Fleet tab | tabs Rates, Calendar, Trips, Fleet (Called, Vehicle types with each type's drawing or initial inside its name field and a Vehicles count, only Name and Shown on a phone, Add type), Office (QuickBooks, Claude, Open pages) | `quote.js`, `fleet-settings.js`, `vehicles.js`, `claude-connection.js`, `quickbooks-connection.js` |
| More, in a phone's foot bar, a dot on it while a task, a waiting customer or a follow-up is due | `more.html` | To do first, with how many are due; then every page the foot bar does not hold, under People, Buses and trips, Office and Best on a computer; Trips' list is All trips there; Account in its header | `place-bar.js`; the count `to-do-due.js` |
| To do, first in More | `to-do.html`, `?list=waiting`, `?list=follow-ups` | a switcher of three lists, each with how many are due: Tasks, the to do list with its whose menu and Add; Waiting; Follow-ups, each opening its trip | `to-do-page.js`, `to-do-list.js`, `waiting-list.js`, `follow-up.js` |
| — | `components.html` | bar and tip samples, by address only | `components.js` |

Every record panel's head is the trip editor's: the name, the status, the
History and Send to chat icons and Close, over the editor's tab strip; a
driver's has Close alone, and a partner's no Send to chat. Its
Close, History, Send to chat, Save and the "Someone else changed this"
question are `pair.js`. Its foot is the editor's too on a driver, a vehicle
and a customer: Reset puts back what was saved and Save saves, both grey until
something is changed, Save lit from the start on a new one. A partner, a
contact and a location have Cancel in Reset's place. The driver's own
pages, opened from a driver's Trips tab, are in `../share/`; the link they
are texted is `/d/?` and their token, which `d/index.html` at the root
forwards.

## The board's header and toolbar

| Label | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Search trips | header, or ⌘K | — | `data.js` |
| Team chat | header; a Team tab and a Rux tab under its head | the Rux tab needs a Claude key | `team-chat.js`, `app.css` |
| Face pile | Team chat's head, after its title; wide screens only | someone else in the Scheduler | `people.js`, `team-chat.js`, `app.css` |
| Date: the month in view, and its calendar | toolbar's first button, a calendar glyph and the month, over the days, after the title Fleet over the buses, which a phone leaves out, or in Rux 100 over the buses, Fleet being on the row below; a press opens the calendar, and a swipe on it, or M or Y held with ←/→, turns a month or a year, its tooltip saying so | — | `data.js`, `app.css` |
| Today, Previous week, Next week | toolbar; T, ←/→ (Shift a week); a phone has no arrows: a finger scrolls By bus across the days, and a swipe across By day steps it a week | Today is wide screens and phones | `data.js` |
| By bus, By day | on a phone, two toggle icon buttons at the toolbar's end, a bus and a list, the one shown pressed; the week stands in place of the board, By bus first. By bus: a row a bus, its number over its type opening the vehicle's screen, a bar a trip, green while its bus is out, today the brighter, where it goes over who drives it, today's column shaded down the rows, an empty day starting New trip on that bus and day, No bus yet's counts opening By day at that day. By day: the week's seven days, a tap bringing a day to the top, then each day's head with its trips and free buses and a row a trip, which opens the trip's screen | a phone | `week-views.js`, `data.js` |
| To do list | ⋮ → To do list, saying how many are due, and its shortcut; window over the board, dragged by its head and sized from its corner | not on a phone, where it is More → To do | `to-do-list.js`, `to-do-rows.js` |
| Trip prep | ⋮ → Trip prep, saying how many are not ready, and its shortcut, the clipboard; window over the board, as the to do list's; day menu, every leg leaving that day | not on a phone | `departures-panel.js`, `departures.js` |
| Waiting | ⋮ → Waiting, saying how many are free, and its shortcut; window over the board, as the to do list's, shut by its × | not on a phone, where it is More → To do | `waiting-list.js`, `waiting.js` |
| Cancelled trips | ⋮ → Show → Cancelled trips, and its shortcut, pressed while it is on; a row under No bus, scrolled to as it is turned on, the × on its tile hiding it again | the shortcut is not on a phone | `data.js` |
| Forms | ⋮ → Forms, and its shortcut: Worksheet, Quote, Invoice, Card authorization, Trip sheet, Envelope, Hours of service and the customer's driver forms; window in the middle of the board, or beside the trip editor or a record where one is open, framing `print.html`, sized from its corner | opens on the selected trip, else the editor's, else the list; Invoice needs a QuickBooks invoice | `data.js`, `print.js` |
| Quote calculator | ⋮ → Quote calculator, and its shortcut; window over the board, as Forms', framing `quote.html` | filled from the selected or editor trip | `data.js`, `quote.js` |
| New trip | ⋮ → New trip, and its shortcut, the +; header on a phone | — | `data.js` |
| More ⋮ | toolbar's end: Today where the bar has no room, New trip, To do list, Trip prep, Waiting, Forms, Quote calculator, Print week; Show (Cancelled trips, Time at the yard, Confirmed trips in gray, Activity), in Rux 100 Fleet and Drivers, Week starts, Motion; Bar shortcuts, What the colours mean. A dot on it while a list off the bar has something due | New trip, the three lists and Bar shortcuts are not on a phone | `data.js` |
| Bar shortcuts | ⋮ → Bar shortcuts: which of New trip, To do list, Trip prep, Waiting, Forms, Quote calculator, Print week and Cancelled trips have a button on the bar too; the first three until changed. Those the bar has no room for leave it, the last first | not on a phone | `data.js` |
| Sort the fleet | the button under Fleet, Newest or a count, `2 match`, or in Rux 100 the toolbar's ⋮ → Fleet, the count beside the column's name: Newest first, Free these days, Sleeper, Wheelchair lift, `56 seats`; the ⋮ beside it, or in Rux 100 the same submenu: Show equipment | not on a phone | `data.js`, `fleet-sort.js` |
| Drivers rail | right of the week; sort, in Rux 100 the toolbar's ⋮ → Drivers, Show the week; a solid person before a full-time driver, outline for the rest, green while their bus is out on their trip; an alert's icon in yellow or red at the name's line's end, an ID card for the licence or a page with a cross for the medical card, with the days it has left, `34d`; under the name what they are doing, `Driving` with the hours left at its end, or in colour with its icon where that is wrong, `Logged out`; one icon alone with the week shown; a moon before `Ready at 2:53p` under the name while they rest under eight hours, and a bar under them that fills as they rest and empties as they drive | not on a phone or a small tablet; the week, room for two days beside it, its arrow greyed without | `data.js`, `driver-head.js` |

A driver tile's right-click: Open driver, Call, Text.

## On the board

| Feature | How to reach it | Needs | Files |
| :--- | :--- | :--- | :--- |
| Crew tip | rest the mouse on a bar's drivers row, the last line | a name shortened or cut in that row, or a +1 count after two seats | `crew-tip.js`, `bar.js` |
| Driver conflict | a trip bar's drivers row, before the bus leaves: a red sign and the reason after the name, `Marco · Time off`; rest the mouse on the sign for every reason and the driver's answer | time off, another trip, Inactive, an expired paper or a driver kept apart, on the trip's days | `bar.js`, `clashes.js` |
| No times | a trip bar's times row, where a time is not set: `No times`, `No departure time`, `No return time`, marked once the trip leaves within a week | — | `bar.js`, `follow-up.js` |
| Trip on the road | a bar whose bus Samsara has seen leave the yard: its head green and its tail the theme's darker step, or in Rux 100 green all along, and its bus's tile in the same green, its words on today, its times the yard-out it left at, `Sun 6:46a`, and `No return time` where it has no return, then, once its path is read, the stop it goes to next and when it gets there before its yard-back, `To San Antonio ~2:40p · back 6:00p`, or `At San Antonio` while it stands at one, the stop by its town with its name in the hover, and while it is parked `Leaves 8:30a · to San Antonio` before a planned departure or `Stopped · to San Antonio` on the way, `· 12m late` after the times while it is late to the spot, the red alert Trip unconfirmed while its trip is unconfirmed, and after each driver's name a square of what Samsara has them doing, orange for D, ON and YM (white on Rux 100), blue for SB and for anyone resting under eight hours, white for OFF, PC and a ? not logged in (grey on Rux 100), red for a ? not in Samsara and for a driver over hours; the outline check on a relief at start once the bus reaches their handover stop, and an empty relief seat gone then; grey, with the outline check on every seat, once the bus is back at the yard | Samsara read for the office; the bus's path, a minute after the page loads | `road-bar.js`, `road.js`, `data.js`, `app.css` |
| Trip on a vehicle with no GPS | a bar whose vehicle Samsara has none of, as a van with no gateway, from its planned yard-out to its yard-back or until Mark as back: green as a trip on the road is, its words on today, its times the plan's; the vehicle's tile says `No GPS` after the no-signal sign, on a trip or off it, and its tip's Where says why | Samsara read for the office, once it has answered; the leg's dates | `road.js`, `data.js`, `road-bar.js`, `bus-head.js` |
| Trip about to leave | from thirty minutes before its yard-out until the bus is seen out: each seat's square, the ? until the driver logs into the bus, the crew tip `Pre-trip 5:12a` or `No pre-trip yet`, the driver tile `Leaves 10:13a` in blue, yellow in the last ten minutes until they log into a bus; past the yard-out by more than ten minutes, `Not out 12m` in yellow on the bar and the driver tile, and the same in the bus tile's tip | Samsara read for the office | `road-bar.js`, `live-trip.js`, `driver-head.js`, `bus-head.js`, `data.js` |
| Driver card | press a driver's tile in the Drivers rail: what is wrong, with Tell for a change they have not been told; Drive, Shift and Cycle; Now, Rest, Trip, Next and Phone; Call, Text, Send trips, Open driver | the rail; Samsara's hours for the clocks; a number for Call, a number or a texting link for Text | `trip-tips.js`, `data.js`, `driver-head.js` |
| Trip card | press a bar's Updates mark at the destination row's end, solid red or yellow for an alert: what is wrong, Alerts or a trip back's Close-out, then Updates; Route from its menu; on a phone the trip's screen, with the live card on a bus out | — | `trip-tips.js`, `trip-sheet.js`, `bar.js` |
| Open the trip | press a bar to select it, then Enter; or double-click it; or Open trip in its menu | a second single press clears the selection; a double-click on one of the bar's marks opens its card, not the trip | `app.js`, `data.js` |
| Real return time | on the bar of a bus that is back, in place of the planned return: a pin before Samsara's time, a person before one the office marked, and the planned time with neither where the real one is not known; the time's title has the plan too, as the phone's trip screen does under Route, and that and Close-out say `3 h 10 min late` behind the yellow warning mark from two hours after the plan | a time saved by the nightly run or Mark as back, or the board seeing the bus home | `bar.js`, `close-out.js`, `trip-tips.js`, `app.css` |
| Is 897 back? | on a bar with no planned return, in place of the return time; opens Mark as back | the bus in the yard since it left and not yet home by the rule, or not heard from in Samsara from noon on the leg's last day | `road.js`, `road-bar.js`, `data.js` |
| Bar menu | right-click anywhere on a bar, or hold it with a finger and let go without moving: Open trip, Forms, Assign vehicle on a trip with none, a line for each driver, Itinerary, Contract, PO, Email, Call or text, Copy tracking link, Show on map, Send to chat, Mark as back, Mark hotel booked, History, Copy trip…, Take off this vehicle, Cancel trip… | items hide by state, and for the trip open in the editor; a cancelled bar keeps only the read-only ones | `data.js` |
| Forms in the bar menu | the bar menu's Forms: Worksheet with its miles, Quote with the price sent, Invoice with its number or Make, Card authorization, Trip sheet, Envelope and Hours of service with Printed, and the customer's driver forms, which open the Forms window | Envelope and Hours of service need a driver on the bus; a cancelled bar keeps Quote and Invoice | `data.js` |
| Assign vehicle | on the drivers' line of a trip in the No vehicle row, and in its bar menu: the vehicles free on its days, then the busy ones greyed with what they are on; a pick saves at once, with Undo | logged in; a placeholder has it in the bar menu alone; on the trip open in the editor it opens the Assign tab; on a phone the trip's screen | `bar.js`, `data.js` |
| Driver in the bar menu | the bar menu's Driver, Co-driver and Relief lines, each with the mark of their answer: the four answers, Change driver, Move to seat, Take off this seat, Open driver, Call, Text, Remind or Tell; on a seat to fill, Assign driver and its drivers, ranked | logged in to change anything; not on the trip open in the editor, a cancelled trip or a partner's bus; on a finished trip no driver is changed; on a phone the trip's screen | `data.js`, `clashes.js` |
| Driver's record | double-click a driver's tile in the rail, Open driver in its menu or card, Send trips in its card, Open driver in the bar menu's driver line, or any link to a driver: the Drivers page's record in a window over the board, in the middle, or beside the trip editor where a trip is open; a trip in it opens on the board | on a phone it is the driver's screen | `record-window.js`, `driver-record.js`, `windows.js`; its markup `drivers.html` |
| Vehicle's record | double-click a bus's tile, Open vehicle in its menu, or any link to a vehicle: the Fleet page's record in a window as a driver's is, beside one already open; a trip in it opens on the board | on a phone it is the vehicle's screen | `record-window.js`, `bus-record.js`, `windows.js`; its markup `fleet.html` |
| Customer's record | Saved customer beside the trip editor's Customer label, or any link to a customer, such as the chat's: the Customers page's record in a window as a driver's is, beside one already open; a trip in it opens on the board, a contact or a document in a new tab | a customer picked from the list; on a phone it is the Customers page | `record-window.js`, `customer-record.js`, `windows.js`; its markup `customers.html` |
| Vehicle menu | right-click a vehicle number: Open vehicle, Show on map, Mark out of service… | Show on map only for a vehicle Samsara reports | `bus-head.js`, `away.js` |
| New trip here | right-click an empty day | — | `data.js` |
| Move a trip | drag a bar to another bus row, or hold Space and ↑/↓; No bus takes it off; a trip that is back, cancelled, a partner's or open in the editor shakes instead | mouse; a stand-in page proves it, not the tools' drag | `data.js` |
| Add a PDF | drop it on a bar or the open editor, or use Add file or the bar menu's Upload; "What is this file?", one select a file for several, then Upload or Upload and read | Upload and read needs a Claude key | `data.js` |
| Contact list | Call or text, in the bar menu, or Contacts on a trip's alert | — | `data.js` |
| Trip screen | press a trip on a phone, in By bus or By day: Back, its ⋮ (Copy tracking link, Show in Trips, Send to chat, History, Copy trip…, Cancel trip…); Call, Text, Itinerary, Track; Crew (the Vehicle and each driver open their own screen, Change opens the list), Now, Route, People (Customer opens its screen) and Money (each Edit opens the editor at its tab), Files, Updates; Back and the phone's back return to where it was opened from, the week, another screen or another page, and a reload keeps it | a phone | `trip-sheet.js`, `data.js` |
| Vehicle screen | on a phone, press a bus's number in By bus, a row on Fleet, or Crew's Vehicle on a trip's screen, `?bus=`: Back; Map, Call driver, Out of service; Now, its alerts, where it is, fuel and miles; Next 7 days, a strip with its trips under it, each opening the trip; Days out; About; Open full record | a phone; Samsara for Now | `screens.js`, `bus-head.js`, `away.js` |
| Driver screen | on a phone, press a row on Drivers or a driver in Crew on a trip's screen, `?driver=`: Back; Call, Text; Hours left, Drive, Shift and Cycle; Next 7 days, each trip with its answer and Tell where they have not been told; Time off; Papers; Edit profile | a phone; Samsara's hours for Hours left | `screens.js`, `driver-head.js`, `leg-facts.js` |
| Customer screen | on a phone, press a row on Customers or People's Customer on a trip's screen, `?customer=`: Back; Coming trips, each opening the trip; Contacts with Call and Text; Bill to; Open full record | a phone | `screens.js` |

## The trip editor

A window over the board: drag its head to move it, its lower corner to size
it, double-click its head to put it back; it opens centred each time; in front of the board on a small
tablet and a phone. Opened from the board, Trips, a record's Trips tab or
`index.html?trip=<id>` (with `&leg=`, `&tab=`). Its
head holds only its number and Close; the foot holds Reset and Save, or Close and Bring back on a
cancelled trip.

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Leg tags | under the tabs | a saved trip of more than one leg | `trip-shape.js` |
| From a request | Details, top | an empty new trip and a Claude key | `claude-file.js` |
| Trip bar color | Details → Trip information menu: Standard, Placeholder | saves with the trip | `data.js` |
| Add legs, Remove leg | Details → Trip information menu | Add on a saved trip, Remove on more than one leg | `data.js` |
| Booking contact, email thread | Details → Booking contact | — | `data.js` |
| Usual pickup, Bill address | Details, under Customer: This trip's pickup, Another place, None, they book for others | a new customer, or one missing either, on a new trip or a changed Customer; This trip's pickup needs the Route tab's pickup | `data.js` |
| Trip contacts, Same as booking contact | Details; Drop-off and Pickup contacts on a split, each with its own Same as booking contact box over the contacts | — | `data.js` |
| Pickup, Drop-off, stops | Route tiles; right-click a stop to move or remove it | — | `data.js`, `route-figures.js` |
| Route menu | Route → the ⋮ beside the Stops heading: Preview and print worksheet, Measure drives again, Route times, Fuel card limits, Add route, Remove route | Measure, Add and Remove are off while Route complete is on | `data.js` |
| Route complete | Route, the switch at the foot | the route lacks nothing | `data.js` |
| Vehicles, drivers | Assign: a vehicle tile, Add vehicle | — | `data.js` |
| Relief driver | Route: a stop's, the Pickup's or the Drop-off's window, Relief driver and Vehicle; Assign: Reliefs, a relief's tile | a vehicle saved, for the Vehicle select | `data.js`, `leg-facts.js` |
| Estimate | Billing → Estimate: lines, Quoted price, Estimate sent with the customer quote's button, Signed quote with its PDF's, Approved to run unpaid | the approval is the owner's; a warning shows while a stop has no place on the map; the PDF's button shows once a signed quote is in Files | `data.js`, `quote-lines.js` |
| Purchase orders | Billing; a PO's document icon for its PDF, on the heading while there are several POs | the office asks for POs, or a PO is filed | `data.js`, `billing.js` |
| Invoice | Billing: Invoice in QuickBooks, Manually enter invoice; Refresh from QuickBooks in its window; an invoice's document icon for the customer invoice and saved PDFs, the PDFs on the heading while there are several invoices | QuickBooks connected for the QuickBooks ones | `data.js`, `invoice-copy.js` |
| Payments, Miles, Driver pay | Billing; a payment's document icon for its PDF, on the heading while there are several payments | Miles from the trip's first day; Get from Samsara, which fills each driver's, co-driver's and relief's miles; a bus marked Check miles is not filled, as Samsara's figures for it do not match | `data.js`, `billing.js` |
| Trip files | Files; a row's menu: Read…, Replace, Move to…, Delete; nothing is read unless Read or Upload and read is pressed | Read needs a Claude key | `data.js`, `claude-file.js`, `file-names.js` |
| Cancel trip… | the bar menu, or the ⋮ on a phone's trip screen | a saved trip that is not cancelled | `data.js` |
| History | the bar menu → History, or `history.html?trip=` | — | `trip-history.js`, `history.js` |

## Settings kept in the browser

What a session finds changed on screen may be rux's own choice, kept per
browser:

- `scheduler.view`: the bar's rows, Bar shortcuts, Time at the yard, gray confirmed
  trips, Activity, Cancelled trips, Motion, Week starts and the rail's
  sort. Read by the board, the Live map and `components.html`.
- `scheduler.form-widths`: the width each form's window was last sized to, and a stored file's.
- `scheduler.chat.sound` and `scheduler.chat.notify`: the team chat's.
- The theme, which follows the account.

A test never writes these; `../../docs/checking-in-a-browser.md` says how
to look past them.
