---
type: reference
---

# The quote calculator

The quote calculator's details the page itself does not state. No rate is
written here, because this repository is public.

## Rounding

- Each part of a charge rounds up to the next $5 on its own: the regular
  miles, the dead miles, the extra days, the local daily rate, and each part
  of the second driver's pay and meals. So no charge it works out has cents.
- The working under a charge shows the exact figure and, after an arrow, the
  $5 it was rounded up to. The relief flat charge, other charges and
  discounts stay as entered.
- The Billing tab prices its lines with the same formulas, so its Bus rental
  and Second driver lines round the same way, and so does the price Rux gives
  in the team chat for a trip not entered yet, `scheduler/connector/price.ts`.

## Drivers and dead miles

- The second driver's pay is worked out on both drivers' combined miles,
  which are the trip's miles, at the two-driver rates. How the miles are split
  between the drivers doesn't change it, as long as the days are the same.
- The dead-mile discount lowers only the mileage charge. Driver pay counts dead
  miles like any other mile.
- Dead miles are part of the trip's miles. More of them than the trip has
  would make the mileage charge negative, so the dead miles field warns and the
  Mileage note says to check it. The quote still counts them.
- The rates page's one-driver rate for the fourth driver pay band is not used.
- The spreadsheet's local church choice is not offered, so its rate is not on
  the rates page.

## From a trip

The trip's facts come first: the Assign tab's buses and seats and the Route
tab's miles and days, in either order. The calculator reads them to try a
price, and the Billing tab holds the quote Save keeps.

The Quote calculator shortcut, and Calculator in the Billing tab's Quote
lines, open the calculator in the board's document panel, without the header or the Rules tab, its three tiles laid out
as sections of the panel with a rule between them and the total as the panel's foot. Its days are the Route tab's
days, a day's miles each, from what the editor's fields say now,
saved or not, once the drives a trip opens without are looked up. A trip
picked on the board opens in the editor first, because the Route tab is where
its days are counted. Until the route has miles, typed estimated miles stand
in, spread over the trip's days. The Billing tab's lines price from the same
days, so the two agree.

Dead miles are counted only when asked for. The calculator offers the route's,
the drive from the yard and back, as a checkbox, ticked when the trip's rental
already counts them; a rental line counts them once its Dead miles field has a
figure.

The mileage and a second driver are one vehicle's, times the Vehicles field; each
relief driver is the rates page's flat charge, so the total is the trip's.
Opened from a trip, Buses is the leg's buses and Relief drivers its
numbered reliefs, Relief 1 and Relief 2, each one charge whichever ends they
drive. The Billing tab's Relief driver line, an Addt'l Driver described as a
relief driver, counts them as the Second driver line counts co-drivers.

Drivers starts at 2 when the leg has a co-driver seat on. The Assign tab's
co-driver seats decide the Second driver line, one a seat, and the Route tab
warns over its stops when a leg needs one: over 10 hours driving by any one
driver, a relief's drives being theirs, or over 15 on duty less rest, the
driver on duty from where a relief gets off to where one gets on, on any
day, the rule the line's own words quote.

While the calculator is open, a change on the trip's Route or Assign tab that
its fields do not already show is named in a notice, with Update calculator to
fill them again; the editor's Reset is the way back for the trip.

Add to quote lines replaces the leg's lines, all but its hotel, with the
calculator's quote: a Bus rental at its rate, a Second driver for two drivers,
a Relief driver line, and a Discount and an Other line for those fields.
Buses and reliefs stay the Assign and Route tabs' to change, and a count that
differs from the calculator's is said. It turns the leg's co-driver
seats on for two drivers and off for one, except a seat with a driver in it,
which stays with its line. Show dead miles as a discount prices the rental at
the full rate on every mile and adds a Dead miles discount line for the
difference, a bus at a time. While the calculator's days are the route's, the
rental and second driver are left to follow the route; days changed in the
calculator are typed in as its figures. Where the leg has lines, or a typed
quoted price and no lines, it first shows them beside the calculator's, with
both totals and any co-driver seat it changes, to replace or keep. Nothing is
kept until Save. A typed line's menu offers the calculator's price once the
two differ.

## A rental the customer drives

A self-drive rental, a bus of ours the customer drives with no driver of
ours, mostly the van, has no rate on the rates page. So its Bus rental
line, where the customer drives every vehicle it rents, has no
calculator figure and no rate under it, and its price is the Cost typed
in its window, one trip at a time. Add to quote lines does nothing on such
a leg and says to type the price instead.

## What the customer was sent

The Billing tab's Quote sent keeps the price the customer was sent and the
day it went out, for Save: its window opens at the quoted price and today,
and either can be changed, because follow-ups are counted from that day. The Customer quote form, opened beside the trip with nothing
unsaved, offers to mark it sent at the price it prints. A contract newly
signed, from its window, a Contract upload or a draft, marks a quote not yet
marked sent at the quoted price on the day signed, because the customer had
it to sign. When the lines move
past it, the section says by how much, and once the contract is signed it
names the price as the one they signed. Marking it fills the Updates box with
Quote sent and the price, or the new day when only the day changed, and the calculator's replace check names it.

## Where it follows the spreadsheet

The calculator's Rules tab, in `scheduler/quote.html`, lists each place it
copies the spreadsheet though the result looks wrong, with an example worked
out by `scheduler/quote.js` at the saved rates.
