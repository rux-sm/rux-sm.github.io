---
type: reference
---

# Feature map

Where each Money feature is on screen, how to reach it, what it needs
first and which files own it, named as the screen names it. How to check
a page without saving is `../../docs/checking-in-a-browser.md`.

**Every page needs a log-in linked to the household.** On :8640 there is
no database, so every page shows only "Money needs a log-in to read the
household." Every read and write is in `data.js`; the month, the
member switch and the bill states are in `app.js`. Files are in `money/`.

## Pages

The side nav holds every page; below 66rem it opens from ☰. The header's
name goes to the Overview.

| Page | Address | Files |
| :--- | :--- | :--- |
| Overview | `index.html?month=YYYY-MM&who=<person>` | `overview.js` |
| Transactions | `transactions.html?month=&who=` | `transactions.js` |
| Rules | `rules.html` | `rules.js` |
| Bills | `bills.html?view=all\|decide\|check&who=` | `bills.js` |
| A bill | `bill.html?id=<bill>`, or `?new=1` with `name`, `match`, `amount`, `day`, `account` to fill it | `bill.js` |
| Accounts | `accounts.html?who=` | `accounts.js` |
| Budget | `budget.html?month=` | `budget.js` |
| Import | `import.html` | `import.js`, `bank-file.js` |

A phone shows lists where a wide screen shows tables, from 41.98rem down.

## Features

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Previous month, Next month | beside the month on Overview, Transactions and Budget | — | `app.js` |
| Both and each member | the title row's switch on Overview, Transactions, Bills and Accounts | — | `app.js` |
| Left this month, Money in, Money out, Bills still to pay | Overview's tiles | — | `overview.js` |
| Due in the next 7 days | Overview, counted from today whatever the month | bills | `overview.js` |
| Search, the account and kind filters | Transactions, above the lines | — | `transactions.js` |
| A line's panel: Category, Kind, Note, Do the same for every line like this | Transactions, press a line | — | `transactions.js` |
| Mark N as looked at | Transactions' filter row | lines not looked at | `transactions.js` |
| Add a rule, a rule's panel | Rules | — | `rules.js` |
| This month, All bills, To decide, To check | Bills' view switch | — | `bills.js` |
| Are they bills? Review, Make it a bill, Not a bill | Bills, a notice when payments repeat with no bill | — | `bills.js` |
| Add a bill, Edit, Mark as checked, Moved its login | a bill's page | — | `bill.js` |
| All together, the groups, Paying off the cards | Accounts | a card with a rate and a minimum for the payoff | `accounts.js` |
| An account's panel | Accounts, press a row; edits only, no add or delete | — | `accounts.js` |
| Fixed, Flexible, Once a year | Budget's three parts | — | `budget.js` |
| Add a category, Add a yearly cost, Suggest categories | Budget | Suggest shows only with no flexible lines | `budget.js` |
| Account, Bank file, Check, Done | Import's four steps; Earlier imports under step 1 | a `.csv` from the bank | `import.js`, `bank-file.js` |

`bank-file.js` knows four bank files by their header row, sorts each line
into a kind, and applies the rules; the file is read on the device and
never uploaded.

## What saves

A test never presses these, because each one writes to the household:

- **Opening a line** on Transactions marks it looked at; so does Mark N
  as looked at.
- **Save** in any panel or form; **Save and sort** on a rule, which also
  rewrites every line containing its text.
- **Delete** after its second press, on a rule, a bill or a budget line.
- **Not a bill**, **Mark as checked**, **Moved its login**.
- **Suggest categories**, which saves at once.
- On Import: **Next** with Add an account, **Save N lines**, and
  **Remove N lines** under Earlier imports.

The month, the switches, search, filters, Review, Make it a bill, Edit,
Cancel and choosing a file only read. Money keeps no setting in the
browser: what a page shows is in its address.
