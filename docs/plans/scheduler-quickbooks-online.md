---
type: plan
---

# Plan: QuickBooks Online from the scheduler

## Goal

A trip's invoice is made in QuickBooks Online by one press on the trip, from
the quote lines the customer already signed, and a payment the office records
once shows on the trip and in QuickBooks. Nothing about an invoice or a
payment is typed twice.

## Decisions

### Where things stand

- **The books move to QuickBooks Online first.** The office has an Online
  company that holds nothing yet and types every invoice into QuickBooks
  Desktop for Mac, which has no way in but a file, so nothing here runs until
  Online is the office's QuickBooks.
- **The Online company is past Intuit's window for bringing a Desktop file
  in,** which is 90 days from sign-up, or 180 when an accountant does it, so
  the move needs one of the routes in Questions.
- **The scheduler's side is built and proven before the move,** against the
  practice company Intuit gives every developer account, so only the first
  real invoice waits for Online to be the office's QuickBooks.
- **What the office types twice today is four things:** the estimate, pasted
  from the Billing tab's Copy for QuickBooks and marked on the bar menu; the
  invoice, typed into QuickBooks and then its number, amount and day on the
  Billing tab; the payment, on the Billing tab and in QuickBooks; and a new
  customer's name in both.
- **An invoice is made when the office says, never by itself,** because the
  office bills some trips weeks ahead and others once the bus is back: of the
  dated invoices on trips, about four in ten are dated before the trip.
- **Close-out, the bar's marks and what confirms a trip stay as they are.**
  They read `trip_invoices`, `trip_pos` and `trip_payments` through
  `scheduler/billing.js` and `scheduler/close-out.js`, and this plan only
  changes who fills those rows.

### How the scheduler reaches QuickBooks

- **One Edge Function, `quickbooks`, is the only thing that talks to
  QuickBooks,** source in `scheduler/quickbooks/`, because Intuit's keys must
  never reach the public site. It reads the trip on the caller's own log-in,
  as `samsara-miles` does, so only staff can use it.
- **One Intuit app, the Scheduler's own, serves every company,** as
  [scheduler-companies.md](scheduler-companies.md) has each company connect
  its own QuickBooks. The app and its developer account belong to whoever
  owns the Scheduler, never to a company that uses it, so the first company
  is only the first to connect.
- **The app is unlisted and on Intuit's free tier.** An unlisted app still
  answers Intuit's questionnaire before it gets production keys, and gives a
  privacy page, a terms page, and a connect and a disconnect address. The
  free tier allows 500,000 reads a month across every company connected and
  does not count a create or an update; one office needs a few thousand.
- **A company connects once, on the Settings page.** Connect QuickBooks
  sends its QuickBooks admin to Intuit to allow it and comes back to the
  function.
  Intuit's key to keep the connection changes about once a day and ends five
  years on at the latest, so the function stores the newest one each time,
  and the Settings page says when the connection needs allowing again.
- **A connection's keys live in a table no account can read,**
  `quickbooks_connections`, a row for each QuickBooks company connected,
  with no rule and no grant, so only the function's service role reaches it.
  It takes `company_id` when every Scheduler table does. The app's own id
  and secret are the same for every company, so they are function secrets
  set in the dashboard.
- **The function builds the invoice with the pages' own rules,**
  `scheduler/quickbooks/rules.ts`, joined from `past-midnight.js`,
  `quote-text.js`, `trip-shape.js` and `saved-quote.js` by a build tool, as
  the connector's `rules.ts` is, so the quote's words have one copy;
  `billing.js` joins them when payments are read back.
- **A practice connection never writes a trip.** The connection says whether
  it is the practice company or the real one, and against the practice one
  Create shows what QuickBooks made and saves nothing. The trip's customer is
  found there by its name, because `qb_id` is the real company's.
- **An invoice goes to the one real company connected,** or with none to the
  practice company, until [scheduler-companies.md](scheduler-companies.md)
  gives each company its own.
- **The scheduler does this itself, not through Intuit's connector for
  Claude,** because the office presses Invoice on the board with no Claude
  session open.

### Customers and items

- **A customer is linked by QuickBooks' own id, `customers.qb_id`,** which
  takes the place of `qb_name`, because a name can be retyped in QuickBooks
  and an id cannot. The first fill finds each `qb_name` in QuickBooks.
- **A trip whose customer has no link is held back and says so,** as the file
  export holds it back now. The Customers page links one by picking from
  QuickBooks' list, or adds it to QuickBooks on a press. QuickBooks refuses
  two customers with one name, so a new one is checked against the list
  first.
- **Bill To is QuickBooks' own,** the address on its customer, so the
  scheduler sends none and `customers.bill_to` stays the printed quote's.
- **Which QuickBooks item each kind of quote line uses is a setting,**
  chosen on the Settings page from the company's own QuickBooks items and
  kept in a `settings` row, because another company's items have other
  names. An item not chosen is found by the office's name for it: Bus
  Rental, Addt'l Driver, Deductions, Hotel and Credit Card Fee. A trip with
  an Other line is held back, as it is now, because it names no item.

### The invoice

- **The invoice is the printed quote's lines,** from `scheduler/saved-quote.js`,
  the one copy the quote and the file export already share: an item, its
  words, a quantity, a price. A trip with no lines gets a Bus Rental line
  from its quoted price, one per leg on a split trip, as the quote prints.
- **A description goes in whole.** QuickBooks Online keeps 4,000 characters
  of a line, and its line breaks, so the cutting the file export does for
  Desktop goes away.
- **The card fee is a line of its own on the invoice, when the office adds
  it,** a Card fee quote line priced by `billing.js`'s fee on the quote's
  other lines, because that is how the office bills it. It posts to an item
  of its own, Credit Card Fee, a service on an income account, so the fees
  collected show beside what the card processor charges.
- **A line's quantity and rate go only when they make its amount to the
  cent,** because QuickBooks refuses any other and prints a rate to seven
  places; a quoted price three buses do not share evenly goes as its amount
  alone, which prints no quantity or rate.
- **QuickBooks numbers the invoice.** The function sends no number and saves
  the one QuickBooks gives, so the Next invoice number setting and the list
  that orders the numbers both go.
- **The PO number is a QuickBooks custom field the company picks** on
  Settings, since an Online invoice has no PO field of its own: one of the
  three older fields, or one from the newer Custom fields list, which Intuit
  lists only to apps it approves, so Settings finds it on the company's latest
  invoices that carry a value in it.
- **The press shows the invoice before it is made:** customer, lines, total,
  and anything that holds it back. Create makes it, saves a `trip_invoices`
  row with `qb_id`, the number, the amount and the day, files QuickBooks' PDF
  on the trip as its Invoice document, and writes the trip's history.
- **An invoice is never made twice.** The row is saved with `sending_at`
  before QuickBooks is asked, and the create carries the row's id as Intuit's
  `requestid`, so a repeated create answers the invoice already made; a row
  left sending is settled by looking in QuickBooks for it before anything is
  sent again.
- **An invoice is changed in QuickBooks, not from the scheduler.** The trip
  says when its invoice's total and its quoted price differ, and the next
  read brings the invoice's new total back. Ten invoices on record differ
  from their trip's price, so editing from the scheduler is not worth its
  risk yet.
- **One invoice for one trip.** An invoice the office makes in QuickBooks for
  several trips of one customer is matched to each on the QuickBooks page,
  so `qb_id` may repeat across trips.

### Payments and what comes back

- **A payment is entered once, in QuickBooks, against its invoice, and the
  scheduler reads it,** because QuickBooks also needs the account it was
  deposited to, which the scheduler does not know. All but a handful of the
  payments on record came after their trip's invoice.
- **A payment read from QuickBooks is a `trip_payments` row with `qb_id`,**
  its amount, day, method and check number. The editor shows it and does not
  edit it. A payment that pays several invoices is a row on each trip, for
  that invoice's share. Paid, Balance, the trip's billing status and Balance
  due at close-out all follow from the rows, as they do from typed ones.
- **The function works out what a payment changes,** `confirmed`,
  `balance_paid` and `date_paid`, by the rules in `scheduler/billing.js`,
  because no editor Save happens when QuickBooks sends a payment.
- **Changes arrive three ways.** QuickBooks tells the function the moment an
  invoice or a payment changes, at one address for every company, each
  message naming the QuickBooks company it is about; a nightly run asks
  QuickBooks' change list for the day and two hours over, as `samsara-night`
  is scheduled, so a missed message is caught and no last run is stored; and
  the Billing tab asks when it opens. The message and the nightly run carry
  no log-in and write on the service role, with history as QuickBooks.
- **The practice company's invoice is found by its note,** `Trip` and the
  trip's number, since a practice invoice is never saved on the trip, and
  what reading it would change is answered and not written.
- **The QuickBooks page's Match reads QuickBooks itself,** not a saved
  report. The scoring in `scheduler/quickbooks-match.js` stays, and a saved
  match stores `qb_id`, so the trips that ran with no invoice recorded are
  settled against what QuickBooks holds. Where the old invoices stay in
  Desktop, Match keeps reading Desktop's report for them.

### What goes, and what is not done

- **The file route goes once the first invoice is made through Online:**
  `scheduler/quickbooks-iif.js`, the report upload, the export list and its
  `trip_prep.qb_export` columns, and `quickbooks-next-invoice-v1`.
  `scheduler/docs/quickbooks.md` is rewritten for Online in the same commit.
  Its import into Desktop stays unproven, because the office waits for
  Online rather than import a file.
- **Customers paying online through QuickBooks is not planned,** because the
  card fee and the card authorization form are the office's own and nobody
  has asked for a pay link.
- **Partner charges, driver pay and bills the office owes are not planned.**
  This is money coming in only.
- **Testing never touches the real books.** Intuit gives a free practice
  company; the function's rules run in a Node check against a stand-in
  QuickBooks, as `check-samsara-miles.mjs` does, and then against the
  practice company with invented trips from outside the repository.

## Questions

- How do the books get into Online, now the 90 days are past? Three routes.
  Recommended first: ask Intuit's support to reopen the import, since the
  Online company holds nothing to lose. Second: cancel it and start a new
  Online company, whose 90 days begin again, which Intuit's community answers
  say and no help article confirms. Third: bring in only the customer and
  item lists from spreadsheets and start invoices on a chosen day, which
  leaves every old invoice in Desktop. The office's accountant should weigh
  in, because the first two carry the whole history and the third does not.
- Should QuickBooks still get an estimate for each quote? Recommended: no,
  because the customer signs the scheduler's printed quote and an estimate
  changes nothing in the books. If yes, the scheduler makes it from the same
  lines, numbered with the trip's own number as the office types it now, and
  the bar menu's mark goes.
- Does the invoice go to the customer from QuickBooks' own email, or from
  Missive as now? Recommended: Missive, with the PDF the scheduler filed, so
  the customer's thread stays in one place.

## Tasks

- [ ] The office moves its books to Online by the route chosen: a backup,
      then Desktop's Export to QuickBooks Online or the two lists brought in,
      then the invoice form set up again with its custom fields, the PO
      number's among them.
- [ ] Write the Scheduler's own privacy and terms pages, as rux's, the
      app's maker, and publish them at ruxio.net once
      [site-address.md](site-address.md) has moved the site there.
- [ ] Fill in the Intuit app's profile as rux's and its production details
      at ruxio.net, and draft the answers to Intuit's questionnaire for the
      real keys, which rux sends.
- [ ] Read the moved company: whether invoice numbers carried on, the five
      items' names and a Credit Card Fee item, added if Desktop had none, the
      custom fields' names and that Settings offers the PO's, and that each
      `qb_name` finds one customer.
- [ ] Fill `qb_id` from `qb_name`, add the Customers page's link and Add to
      QuickBooks, and drop `qb_name`.
- [ ] Turn the QuickBooks page's Match to read QuickBooks, save `qb_id` on
      a match, and pick the matches the scores leave open.
- [ ] Make the first real invoice on rux's yes, then take out the file route
      and rewrite `scheduler/docs/quickbooks.md` and
      `scheduler/docs/database-inventory.md`.
