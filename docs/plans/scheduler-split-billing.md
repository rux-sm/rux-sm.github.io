---
type: plan
---

# Plan: a trip two payers split

## Goal

Some trips are paid by two customers: a school pays its share on a PO and
its booster club pays the rest by check. Four trips since November were
split this way, three with the district paying $1,300 and one $1,800. The
scheduler says so once, on the Billing tab: who pays, and how much each.
Each payer gets its own invoice for its share, each PO and payment counts
toward the payer that sent it, and the Billing tab, the board and close-out
can tell what each payer still owes.

Today the split is two lines typed into the rental line's description,
which print on the quote and on both invoices. The invoices, POs and
payments are already lists on the trip, but none says which payer it
belongs to, so the trip can show only one balance, the board shows only the
first invoice number, both invoice PDFs share one file name, and the
QuickBooks Online invoice and its payment read-back handle one invoice a
trip.

## Decisions

### The payers

- **A trip keeps one price,** quoted and marked sent at its whole total on
  one rental line, as `.claude/skills/trips/rules.md` already says, because
  Quoted is what the trip costs whoever pays it.
- **A trip's payers are a list on the Billing tab, Who pays,** a
  `trip_payers` row each: the customer, a fixed amount or the rest, and its
  position. A trip with no rows is paid by its own customer in full, so
  nothing changes on a trip that is not split.
- **One payer pays a fixed amount and the other pays the rest,** so a price
  that changes after the split moves only the rest's share. The fixed share
  is the one with the PO in every split so far.
- **A payer is a customer on the Customers page,** because the invoice
  needs its full name and bill address and QuickBooks needs its customer. A
  booster club is a customer of its own, set in Part of under its school.
- **Two payers at most to start,** since no trip on record has had three;
  the list allows more when one comes.

### The quote

- **The quote prints the split under its total,** each payer's name and
  share, from the payers list, so the description no longer carries it and
  the four trips' typed lines are taken out once their payers are entered.

### POs, payments and invoices

- **Each PO, payment and invoice names its payer,** a `payer_id` on
  `trip_pos`, `trip_payments` and `trip_invoices`, filled by itself on a
  trip with one payer and picked in the row's window on a split one.
- **One invoice for each payer,** billed to that payer for its share, with
  the trip's lines and its description. The PO number goes on the invoice of
  the payer whose PO it is.
- **The QuickBooks Online press makes every payer's invoice at once,** each
  to its own QuickBooks customer, and the read-back reads each invoice's
  payments onto that payer, since a QuickBooks payment already names the
  invoice it pays. This replaces the QuickBooks plan's One invoice for one
  trip.
- **An invoice PDF is named for its payer,** the payer's name where the
  trip's customer stands in `scheduler/file-names.js`, so the Files tab
  tells the two apart.

### What the trip reads as

- **The trip's own money stays as it is:** paid plus PO against the whole
  price confirms it and stills its alert, by `scheduler/billing.js`,
  because the sums are the same however they split.
- **The Billing tab adds a line for each payer:** its share, its PO, what it
  has paid and what it still owes, such as "Booster club $1,960 · paid".
- **Close-out asks per payer:** a trip that is back is closed out once every
  payer's share is invoiced and paid or on a PO, and its card names the
  payer that still owes. The bar's Paid tag needs every share paid in full.
- **The board's card and search show every invoice number,** not only the
  first.

## Questions

- Is a booster club its own customer, set in Part of under its school?
  Recommended: yes, because its invoice carries its own name, address and
  contact, and QuickBooks keeps it as a customer of its own.
- Is the fixed share always the payer with the PO? Recommended: no rule,
  the office picks which share is fixed, defaulting to the trip's customer,
  since the district's share has been $1,300 and $1,800.
- Does the split print on the quote the customer signs? Recommended: yes,
  as the typed lines do now, so both payers see their share before the trip.

## Tasks

- [ ] Apply a named migration on rux's yes: a `trip_payers` table, and
      `payer_id` on `trip_pos`, `trip_payments` and `trip_invoices`, read
      and written by the editor's Save and the connector.
- [ ] Add Who pays to the Billing tab: the payers, each one's share, the
      rest following the price, and a payer picked on each PO, payment and
      invoice of a split trip.
- [ ] Give `scheduler/billing.js` each payer's share, paid, PO and owed, and
      show them on the Billing tab's tile.
- [ ] Ask per payer in `scheduler/close-out.js`, and make the bar's Paid tag
      in `scheduler/bar.js` need every share paid.
- [ ] Print the split under the quote's total from the payers, and take the
      typed split out of the four trips' descriptions once their payers are
      entered.
- [ ] Name an invoice PDF for its payer in `scheduler/file-names.js`, and
      list every invoice number on the card and in search.
- [ ] Make one QuickBooks Online invoice for each payer in
      `scheduler/quickbooks/`, read each one's payments onto its payer, and
      change the QuickBooks plan's One invoice for one trip to match.
- [ ] Enter the payers on 100876, 101053, 101124 and 101040, with each PO,
      payment and invoice under its payer, and update
      `scheduler/docs/booking.md`, the feature map and the trips skill's
      split-payer rule.
