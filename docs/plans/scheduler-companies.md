---
type: plan
---

# Plan: the Scheduler for more than one company

## Goal

The Scheduler is one app that any charter bus company can use. Each company
signs in to the same app and sees only its own trips, buses, drivers,
customers and files. Its name, logo, address and prices are its own settings,
not code. rux owns the app and updates it once for every company. A company
owns its data and can export all of it at any time.

The company that uses it today keeps working the whole way through, with no
day where its board is missing.

Today the Scheduler serves one company. The company's name is written into
28 of its files. Its tables, about fifty, share one database and one log-in with
Pixels, Coins, Emu, Sevens, Sprites and LN Guide. `is_staff()` asks only
whether the account has a staff profile, not which company it belongs to.

## Decisions

- **A company is a row in a new `companies` table, and every Scheduler
  table carries a `company_id`.** That includes the tables reached only
  through a parent, such as `trip_legs`, because one rule for every table
  is easier to check than a rule that changes by table.
- **Every staff account belongs to one company.** `profiles` gets a
  `company_id`. A new function, `my_company_id()`, reads it, and each
  `staff_*` rule asks `company_id = my_company_id()` as well as
  `is_staff()`.
- **New rows take the company from the account,** through a column default
  of `my_company_id()`. That way the pages never send the company, and a
  page cannot write into another company's rows.
- **One database for every company,** because one change then reaches every
  company at once. A company that demands its own database is a later
  question.
- **The Scheduler keeps the current database project, and rux's own apps
  move out of it** to a project of their own. The Scheduler holds the live
  business data, the functions and the drivers' links, so it stays put. A
  project's name is only a label, and renaming it changes no address. Once
  the games and LN Guide have moved, a company's data never sits beside
  rux's own apps, and the project can be billed or handed over on its own.
  That move has a plan of its own.
- **Numbers each company counts are counted per company.** `trip_ref` is
  the quote number and the estimate number the company's QuickBooks uses,
  so each company's count starts at its own first number. One shared
  sequence would skip numbers in every company's books.
- **What the code says about the company becomes a setting.** Name, logo,
  address, phone, the words on quotes and driver texts, the printed forms'
  header and the QuickBooks names are kept in `settings`, one row per
  company. A logo is uploaded in Settings.
- **Files sit under the company's folder in each bucket.** Each storage
  rule asks that the folder is the reader's company.
- **Live channels are named for the company.** A page joins only its own
  company's presence and chat channel.
- **Each company connects its own Samsara, QuickBooks and inbox.** Their
  keys are kept per company in a store that only the functions can read.
  Samsara's and the inbox's move there from function secrets. QuickBooks'
  start there, in the `quickbooks_connections` table
  [scheduler-quickbooks-online.md](scheduler-quickbooks-online.md) plans,
  under one Intuit app the Scheduler's owner holds. A company's Claude keys
  for reading files starts there too, in the `claude_connections` table
  that §13 of `scheduler/docs/database-inventory.md` describes. A company
  with nothing connected still has a working board.
- **The link pages need nothing new for this.** A driver, document,
  tracking or maintenance link already carries a token that finds one row,
  and that row names its company.
- **A company's admin manages its own staff.** The Account page's access
  list shows only the admin's own company. rux's own access across
  companies is a separate role, `operator`, and is never a company's admin.
- **Every company has a plan: trial, paid or comped.** Comped is free on
  purpose and is set only by the operator. A company never sees a bill or
  card form while it is comped.
- **Billing is the last step.** It runs through Stripe, and a company's plan
  changes only from Stripe's reply. Nothing is charged until a second
  company signs up.
- **Demos and screenshots use an invented company with invented data,**
  never a real company's trips, as Design's rule already requires.
- **Export is one button for the admin.** It downloads the company's rows as
  spreadsheets and its files as a zip.

## Questions

- What is the Scheduler called as a product, and at what address? It can
  be a page of the Rux site, as [site-address.md](site-address.md) plans,
  or have a name and domain of its own. The answer decides the log-in
  emails, the link pages' address and the move in
  [site-address.md](site-address.md).
- Should the Scheduler's code move to a private repository? While it is in
  this public one, anyone can copy it. A private repository can't publish
  through GitHub Pages on a free account; Cloudflare Pages can, and
  ruxui.app is already at Cloudflare. Moving means copying Design's build
  in, as the company website does.
- Is the written agreement with the first company signed? It decides who
  owns the app and who owns the data, so building waits for it.

## Tasks

- [ ] List every place the Scheduler is tied to one company: the 28 files
      that name it, the `settings` keys, the function secrets, the
      buckets, the channels and the sequences. Write the list into
      `scheduler/docs/database-inventory.md` as the reference to work from.
- [ ] Copy the Scheduler's schema, rules and functions into an offline
      PGlite database with two invented companies, to build and prove each
      database change before it is applied.
- [ ] Add `companies`, `profiles.company_id`, `my_company_id()` and the
      `operator` role. Add `company_id` to every Scheduler table with its
      default, and rewrite each `staff_*` rule to ask for the company. Prove
      with two invented companies, signed in as each through
      `set local role authenticated`, that neither reads, writes or deletes
      a row of the other.
- [ ] Count `trip_ref` per company, starting each company at a number it
      chooses.
- [ ] Move the storage rules to the company folder and the live channels to
      company names, and prove both with the two invented companies.
- [ ] Add the company settings to the Settings page: name, logo, address,
      phone, quote and text wording, and form headers. Replace each place
      in the 28 files that names the company with a read of those settings.
- [ ] Move the Samsara and quote-request keys to the per-company store,
      and change each function to read its company's key. Give
      `quickbooks_connections` its unique `company_id` and
      `claude_connections` its `company_id`, have `trip-file-reader` use
      the caller's own key or else their company's, and have the
      `quickbooks` function use the caller's company's connection and find a
      message's company by its `realm_id`, as
      [scheduler-quickbooks-online.md](scheduler-quickbooks-online.md) decides.
- [ ] Scope the Claude connector to the signed-in account's company.
- [ ] Limit the Account page's access list to the admin's company, and let
      the operator switch companies.
- [ ] Add the export button.
- [ ] Give the current company its `companies` row and fill its
      `company_id` on every existing row and file in a quiet hour, then
      check the board, a driver link, a document, a quote request and
      QuickBooks.
- [ ] Add sign-up for a new company: its admin account, its settings, and
      a trial plan.
- [ ] Add plans and Stripe billing: the trial's end, the card form, and
      comped companies that never see either.
