---
type: reference
---

# rux's rules for trips

One rule a line, with its reason. When rux gives a new one, it goes in the
section it belongs to; when one turns out wrong, the line is replaced.

## Quotes and billing

- A quote request with a free bus is entered, the free bus assigned, and saved without waiting for rux's yes, marked Quote not sent, and its reply drafted in Missive with the quote PDF from Forms attached where the session can attach it, ready for rux to send, because every quote belongs on the board and in a draft before he reads it; a question the rules leave open is answered with the usual choice and named in the report rather than holding the save. Availability is checked first, and with no free bus nothing is drafted: the report says so, and rux decides whether the office makes room or the reply says the office is fully booked.
- A customer told the office is fully booked goes on the waiting list with `add_to_waiting_list` once that reply has gone out, from the thread: their days, buses, passengers, route, and whether they are a third party, because the office reaches them when a bus frees up on those days.
- A request for a group already on the waiting list, coming through someone else such as The Charter Bus reselling it, changes that row with `change_waiting`, its note naming who else asked and their thread, rather than adding a second row, because it is one group waiting for one bus.
- A day `find_availability` shows with a waiting customer whose bus is free is put to rux before it is quoted to a new request, because the customer waiting gets first call, a direct customer before a third party, each in the order they asked; once one books, is offered the bus or no longer needs it, its row is closed with `close_waiting`.
- The price that counts is the latest quote the customer was sent: a revised or price-matched quote replaces the first, since it is what they agreed to.
- A quote is entered as the lines that make it, such as a Vehicle rental line and a Discount line for a price match, so the quoted price is their sum and Billing can be marked Done.
- A trip split between two payers, such as a school's PO and its booster club, is quoted at its whole total on one Vehicle rental line and marked sent at that total, because Quoted is what the trip costs and Balance shows what is still owed.
- A plain quote is priced with the vehicle rental the Billing tab's Quote starts from, from the Route tab's miles a day; the dead-mile discount is the Billing tab's own offer, past the limit on the Settings page, and the quote calculator is opened only for another rate or a price match. Both round each charge (regular miles, dead miles, driver pay) up to the next $5, because those miles include the yard legs and a quote with no cents reads cleaner.
- The priced quote is then compared with past quotes for the same destination and weekend, and a big difference is named in the report rather than changed, because the Billing tab sets the price and past quotes only show whether something is off, such as a wrong stop or rate.
- A one-day local trip is never quoted under the daily rate, $1,400, even when the calculator's mileage price comes out lower: the Vehicle rental line's Cost is typed at $1,400, and a price under it needs a discount rux has approved, because the daily rate is the least a bus and driver cost the office for a day; a trip of more than one day or out of town is priced by the calculator alone.
- The van rents at $700 a day with our driver and $350 a day without one, flat by the day rather than by the mile, because those are the van's rates.
- A trip from April to early June is quoted at the Busy season mileage rate, not Regular, because those are the busiest weeks and the buses fill either way; the Settings page's Calendar gives each month its rate, and a month it leaves on Default is set on the line by hand.
- A PO fixes the price; a cost the office takes on after it, such as a second driver, goes in as its own line with an equal Discount, and an update says the decision is still open.
- A crew change on a signed trip, such as a co-driver taken off, leaves the price as signed: its Discount is set equal to the Addt'l Driver line that is left, because the signed contract fixes the price.
- A quote can go out with a leg's times as TBD, because the times are settled with the customer later and never hold a quote back.
- A quote reply says nothing of the driver's meals, even when the customer asks about them, because rux leaves them out of his replies.
- A quote names the departing city and the farthest destination city only, even when the trip stops in more, because one pair of cities keeps the quote simple.
- When a customer changes a quoted trip's days or route, the trip is priced again by the calculator on the new route and days, as its Vehicle rental line, never as the old price with a line added, because the calculator's figure is what the office quotes that trip new.
- When a customer changes a signed trip's days or route, only the route and days are changed and the price stays as signed, because the signed contract fixes it; a new price the office quotes for the change replaces it, as the latest quote sent. The customer is not asked to sign the quote again for the new days, because the scheduler holds the trip as it now runs.
- A new itinerary on a signed trip keeps the signed price when its measured route miles are close to the quoted miles, a few percent over, because the contract's price is for that trip and a small difference is not worth a new quote; a bigger difference is put to rux before replying.
- A transfer a customer adds after their trip is signed and paid is quoted as its own trip with its own price, never as a leg on the signed one, because the signed quote and its invoice stay as they were.
- A contract quoted by the day before its days are known, such as a shuttle for weeks, is entered as its first day alone, a route for each group of buses at one rate, and a Vehicle rental line per route with its route picked and its daily rate typed, the line's words saying it is a daily rate and the span, because the quote is a price a day; the days go in as legs once the customer confirms them.
- A booking whose buses run different itineraries on the same days is one trip, each group a route of its leg, added with Add route on the Route tab's menu, at the end of the first day's heading, and named for the group, with its buses chosen in each vehicle's window, because one booking has one contract, PO, quote and invoice.

## Route

- Every stop with a time in the customer's itinerary goes on the route; a meal or stop with no time and no place stays off until it has one.
- Times the customer has not given stay TBD, except an arrival worked out from the drive, or an estimate marked as one (`arrive_estimated` or `leave_estimated` in `stop_changes`) with an update saying what it is based on, such as "7 PM show, then dinner, so about 9:30 PM", because an unmarked guess can decide the sleeper or second-driver plan and the price while a marked one shows as ~9:30 PM, prints as about, and stays TBD on the quote; the quote email says the times are TBD and that a driver needs 8 hours off to reset after more than 10 driving hours, so a finalized itinerary may be needed to confirm.
- An arrival the customer does not give, after a departure they do give, is filled from the route's measured drive, because the itinerary sheet needs it to count the day's hours; it is no guess, so the rule above leaves it out.
- A stop that matches a saved location uses the saved location, never a fresh map result, because the saved one already carries the right name and map point.
- A local trip over several days is one trip with one leg a day, each from the yard and back, made at once with Add legs from the first day's leg, because the bus comes home every night and each day can have its own driver. The days need not be consecutive: the dialog's weekdays and tags leave days out, the pickup and drop-off are the same saved place with no stop between, and each leg's own bus and times are set on its own leg. Its price is one Other line named Bus Rental, with Qty the number of days at the daily rate, which Add legs keeps counting when its box is ticked, because the quote stays one row while the days are alike; a day that differs gets its own line. When rux asks for one line per vehicle across the days, each is such an Other line named Bus Rental or Van Rental, with the dates and times typed in its description, because a Vehicle rental line covers one leg's buses and cannot count days.
- A long day where the group stays nowhere overnight is kept as a one-day trip even when it gets back after midnight, because the +1 beside the time already shows the overlap.
- A trip is entered with the real day and time the bus leaves and is back at the yard, and its dates are never stretched or shortened by hand: a return before the late-return hour on the Settings page, 4:00 AM, counts as the night before, and a departure the evening before at or after its night hour, 11:00 PM, counts as the trip's own day, both by themselves, so the board, the picks and the quote's days leave that day free, because it leaves room for a whole other trip.
- Add a fuel card whenever the Route tab suggests one; no need to ask.
- When the deadhead to a far pickup or home from its drop-off runs straight into a long day, a co-driver and a sleeper coach take it, one driver resting in the sleeper while the other drives, rather than a hotel night in the pickup's town, because the drivers rest in turn without a night off the road.
- When a save offers to add new places to Locations, save each one whose address is a full, correct street address and whose name is the place's accurate name, and leave out the rest, because a saved location gives the next trip the right name and map point; one the offer says is saved nearby stays unticked, because it is that place again.
- A day under 10 hours of driving has its long waits set to off duty, for now, because the drivers switch to off duty during them; the sleeper and second-driver rules below are for a day of 10 hours of driving or more.
- An overnight trip always has a hotel night where the driver resets their hours, so the night between one day's last stop and the next day's first counts as rest even with no hotel stop on the route, and the Route tab counts it so by itself; a trip is never given a second driver for that night.
- When the Route tab's second-driver notice offers Count as off duty, take it where the driver spends those nights at a hotel, because a hotel night is off duty; ask rux where the itinerary does not say where the driver sleeps.
- On a day of 10 hours of driving or more, when the Route tab's second-driver notice offers Rest in the sleeper, take it: one driver resting in a sleeper coach during that wait is the plan, because rux always prefers it to a second driver. When the notice offers the co-driver alone, set the long waits at the day's stops, such as a museum or a zoo, to sleeper berth in each stop's window until the notice clears; if it still shows, the trip keeps one driver, and the plan is a stop for the driver to reset, a relief seat, or the one shared extra driver below, never a co-driver on every bus, because a co-driver changes the cost and the crew.
- A trip of two or more buses whose drivers each go a little over 10 hours of driving, too little for a reset stop, takes one extra driver on one bus, as a co-driver seat and its Addt'l Driver line, who drives each bus in turn on the way home and swaps buses at a rest stop, with an update naming the swap, because one extra driver brings every bus under the limit for one driver's pay.
- With one driver resting in the sleeper, the trip requires a sleeper and an update carries the rest plan the driver is told, such as hours in the sleeper at the stop with the bus parked there; the driver's itinerary says Rest in sleeper on that stop and nothing more.

## Buses and drivers

- A bus held by an unconfirmed quote can be moved to make room for another customer, its trip left with no bus and an update saying so, because an unconfirmed quote holds no promise; the report names each trip a bus was moved off.
- When the bus to move must come off another direct customer's unconfirmed trip, it comes off the one least likely to book, such as a school that is not local to the office, even one already quoted, because a local school is the office's surer business.
- A day with no free bus, counting no bus a confirmed trip holds, is answered with no availability even when the van is free, because the van is not offered in place of a bus and because a quote is an offer of a bus the office does not have; when rux says the office will make room, the trip is quoted with its bus left empty and the quote and its email say the bus is tentative, because the bus is not yet freed.
- An unconfirmed quote with no bus assigned holds no bus against another customer: its buses are found later or it is moved, so a day whose free buses only such quotes ask for still has them to offer, because nothing is promised until a trip is confirmed.
- Drivers are sent the trip only once it is confirmed, so an unconfirmed trip's drivers not confirming is expected, not a problem.
- A text telling a driver of new times is very brief, just the basics, such as "Thu 12/10: pick up at Rock & Brews 10:45 PM", because the driver's itinerary carries the rest.
- A new driver goes out first as co-driver beside an experienced driver, never alone on a bus, so they learn the work before they drive a trip of their own.
- A driver gets trips on two days in a row only when the rest between them is clearly enough, at least 10 hours from one trip's return to the yard to the next trip's departure, such as an evening trip back by 19:30 before a 10:30 departure, so the driver's hours reset. A trip spanning several days counts as one trip.
- A relief driver drives 2 hours or less, bringing the bus from the yard or taking it home, so they are busy only on that day and free for another trip on the trip's other days. Each relief is numbered, Relief 1 and Relief 2, and seated on the Assign tab; where they get off or on is marked in the Route tab's stop window, the pickup's or the drop-off's, with its Relief driver select, as Relief 1 gets off here or gets on here, and the swap time is that stop's arrival, the pickup's spot or the time the group is let off, because the scheduler counts a relief as busy only from the yard departure to the swap, or from the swap to the yard return, and 2 hours from the yard time when the stop has none. A driver who relieves on two separate days of a trip is two reliefs, Relief 1 gets off on the first and Relief 2 gets on on the second, because each relief is paid and billed once and rux pays the driver for each day.
- With a relief on the bus, the driver is on duty from the stop where a relief who brought the bus from the yard gets off to the stop where one who takes it home gets on, and a relief only while on the bus, never on their own way to or from the swap, because each person's hours are the time they are on the bus; the Worksheet and the Route tab's second-driver notice count them so.
- A driver rux has said not to depend on is not counted as cover: a review leaves them out of the free drivers and offers them for no seat, because a trip that waits on them may have no driver on the day; who that is stays out of this public file.
- When the week needs part-time drivers, seat them on Saturday first and the full-time drivers on the weekdays, because Saturday is when most part-timers are available.
- The owners drive only when no other driver is free, and then on the shortest trips of the day, because they run the company the rest of the time.
- A trip's equipment needs pick its bus first, such as a sleeper for a long one-driver day, an ADA lift or 56 seats; among the buses that meet them, the farthest trips take the newest, as the board lists the buses newest first, because the newest are the most comfortable and reliable over distance.
- A request for 56 seats, or for a sleeper, never makes a day unavailable or rules out a coach, because the office can take a sleeper out of a coach for seats or put one in; the bus is picked by the rule above, and a change it needs goes in an update on the trip, such as Remove sleeper for 56 seats, so the shop sees it on the bar.
- Every coach has three-point seatbelts, so a customer or district that asks for it in writing is told yes whichever bus is assigned, because it never depends on the bus.
- Every coach has a working microphone for a guide, Wi-Fi and power outlets, so a customer or bid that asks for any of them is told yes whichever bus is assigned, because it never depends on the bus.
- A bid that asks about the fleet is told the coaches are 2014 to 2025 models and the office belongs to no industry association such as ABA or UMA, because those are the fleet's years and the office's standing.
- Coaches 763 and 218, the two newest, have leather seats and the rest have cloth, so a customer who asks for leather is offered one of those two, as long as one is free.
- A bus gets as long at the yard between trips as the week allows, so it can be cleaned and fuelled: a bus back late at night goes out on a later departure the next day rather than an early one.
- When a trip's drivers rest in the sleeper and one of its buses has none, the fixes are tried in this order, because a swap is the easiest and a co-driver is the last resort: swap the bus with a sleeper from a trip on the same days that needs none; install a sleeper in the bus, which the office can always do and is written as a to do list row on the trip, kind change, due before the trip; and only when neither can be done, a co-driver.
- Need hotel is on only when the office books the driver's room; when the customer provides it, as they usually do, it stays off.

## Customers and confirmation

- A trip is confirmed by a signed contract, a PO, a payment, or rux's approval on its Billing tab to run before it is paid, Pay after the trip or Billed to a third party with who pays, which only rux gives; until then an update says what it is waiting on.
- A broker's booking that rux has accepted on the broker's own platform, such as Bus Bank's, is confirmed as Billed to a third party with the broker as payer and its payment terms in the note, because the platform acceptance is the broker's booking and the broker pays on its terms.
- Claude drafts a trip's pay terms only when rux says to, or when `find_trips` shows the customer's earlier trips ran on the same terms, and the note says which, because the approval is rux's word that the trip runs unpaid and his Save is what gives it.
- "Bus (52 passengers)" on a PO or signed quote repeats the office's own quote line, the bus's size, so it is never entered as Passengers; only a count of the people riding is.
- A PO whose amount matches the signed quote confirms the trip even when its travel dates differ a little from the trip's, such as Jan 14–16 against a quote for Jan 14–17, because the amount is what the PO commits; the trip keeps the signed quote's days and the customer is not asked to correct the PO.
- When an itinerary gives no headcount, the last count the customer gave stands as Passengers, because it is still their word and a blank only keeps the board flagging it.
- When the booking contact is away, an update names who to reach instead, with their email.
- The email thread is linked to the trip while reviewing it, and the trip's other threads with its booking contact are merged into it in Missive first, because the trip links one thread and the next review reads only that one; a thread from someone else, such as a district's contracts office, or one about several trips stays apart, and the trip's update names it.
- An itinerary sent as a link to the customer's own site, such as SharePoint or OneDrive, is never signed into: the reply asks them to download it and send it as a PDF attachment, because the office has no access to their site.
- A customer's request that has not been answered in the thread, such as driver information or documents, goes in the report.
- A reply to a customer never says their schedule does not fit the drive, such as a stop's time the route cannot make; the mismatch goes in the report instead, because raising it with the customer is rux's to do.
- A new customer, or one the trip editor asks about under the Customer field, is answered before Save, because every customer keeps a bill address and an answer on its usual pickup: This trip's pickup for a school, church or company the bus collects at home, None, they book for others for a broker, a travel agency or a district, and the bill address from the customer's email signature or PO, or else the place's own address.
- TMF is a third party, like The Charter Bus, and a direct customer comes before a third party's unconfirmed trip when they need the same bus, because a direct customer is the office's own business.
- A quote request from The Charter Bus is worked like any other quote: each trip with a free bus is entered, saved and answered, and the reply says which dates are fully booked.
- A booster club is a customer of its own, set in Part of under its school and named for the school as saved, its activity, then Booster Club, as `<school> Swim Booster Club`, or `<school> Booster Club` for one that backs the whole school, because it then sorts beside its school, says which club it is, and never takes the club's own shortening of the school's name.
- A third party asking for the same trip a direct customer already asked us for, the same group and itinerary, is quoted 10% above the direct quote, rounded up to the next $5, as its Vehicle rental line's typed Cost, because the third party is reselling our own customer's trip.

## Checklist and paperwork

- Route, Assign and Billing are marked Done once each is reviewed against what we know now; a later itinerary is updated in and the tab marked again.
- Printing the itinerary and envelopes is prep for the day before the trip, so it is not reported as missing earlier.
- A driver background check form goes to a school with the trip's dates and campus on its first page, every time, because the district approves the driver for that trip and campus.

## Updates

- An update is a few general words, such as Updated itinerary or Bus assignment changed, never the details, because the bar and its card show the update whole and the details already sit on the trip's tabs and files.
- Every email, call or text with a customer gets an update on its trip, such as Will follow up Monday, unless an update already says it, because the trip's bar is where the office sees what the customer was last told.

## Placeholders

- A yellow (amber) trip is a placeholder: the bus is held, no quote is sent yet. Asked to add a trip, look for a placeholder with the same customer and dates and fill it in with `draft_trip_change` rather than drafting a new one. Report it as a placeholder, not a booking.
- A customer still choosing between dates gets a placeholder on each date, and one still choosing a destination names both, as `Corpus Christi or San Antonio, TX`, because an undecided trip holds a bus with nothing quoted or confirmed, which is what a placeholder is.
- A customer who asks for quotes to two destinations on the same day, only one of which will run, gets one trip naming both, as `Alice or San Antonio, TX`, priced at the farther destination, and the other quote is a second trip printed from Forms and then cancelled, because two live trips ask the board for twice the buses; the one trip's quote names its own destination, typed on the sheet before printing.

## Not yet decided

Questions rux has been asked and has not answered. An answer becomes a rule
in its section above, and its question is deleted.

- When a save offers to add new contact details to the lists, which are added? Until rux says, the answer is Not now.
