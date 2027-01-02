---
type: plan
---

# Plan: Ruxio Fleet, for any business that sends out vehicles

## Goal

The Scheduler becomes **Ruxio Fleet**, at `/fleet/`, and every app's header
shows its own icon and plain name. An office picks what kind of business it is,
and sees only the features and words that business uses. The charter office
that uses it today sees the new name and no other change.

Three parts, in this order, each useful by itself:

1. **The name:** every app's header, and Fleet's address, folder and words.
2. **The switches:** features that turn off, and a kind of business that sets
   them.
3. **What other businesses need** that the app cannot do yet.

Two other plans hold the rest. [scheduler-companies.md](scheduler-companies.md)
lets more than one company use the app, with its own logo, address and terms.
[scheduler-generic-fleet.md](scheduler-generic-fleet.md) has the vehicle types.

## Decisions

### The name

- **The app is Ruxio Fleet, its one word `fleet`,** because it suits any
  business with vehicles. Folder, address, class prefix and commit scope
  follow it, as AGENTS.md's Names asks.
- **Every app's header is its icon and its plain name,** such as a bus and
  Fleet, because the icon tells the apps apart and the short name leaves room.
  The icon is the app's `icon.svg` at 20px in the text color. Home is the house
  and Ruxio.
- **Ruxio is said in full on the log-in page,** the bus and Ruxio Fleet on
  Fleet's, because the headers inside no longer say it.
- **A company's logo follows the app's name, after a thin line,** so the name
  stands in the same place in every app. It is 20px tall, or 28px for a round
  or square one. A logo too dark for the header stands on a white plate, and a
  company with no logo has its name in words.
- **On a phone the header leaves the logo out,** because the buttons leave no
  room for both. It stands at the top of the More page instead.
- **Pages a customer or driver opens from a link show the company's logo
  alone,** because to them it is the company. Their tab titles drop the app's
  name for the same reason.
- **The Fleet page becomes Vehicles,** or Units where the office says unit, and
  so does every other "Fleet" on the board and in Settings, so the word means
  only the app.
- **Everything moves in one evening, not in steps,** because only a handful of
  people use it, and the move of Notes, Money, Games and Paint worked this way.
- **Old links keep working.** `404.html` forwards `/scheduler/` as it does the
  apps that moved, because drivers and customers hold links already.
- **The database, its functions and the browser's saved settings keep the word
  scheduler,** because nobody reads them and renaming them could lose data.
- **Accounts hold both access words, `scheduler` and `fleet`, for a day,**
  because a browser's kept log-in takes up to an hour to learn the new one.

### The switches

- **One list names every feature that can turn off,** in one file,
  `features.js`. Each entry says what it is called and which features it needs,
  so no page decides for itself.
- **Off means gone from every place:** the menu, the page, the editor, the bar,
  the alerts, the to do list, the forms and the driver's page. An alert for a
  feature nobody can see would be a dead end.
- **Off never deletes.** What was saved stays, and shows again when the feature
  is turned back on.
- **A kind of business is a starting point, not a lock.** It sets the switches
  and words once, and the office can then change any of them.
- **Settings keeps the kind and only what the office changed,** in
  `features-v1`. With no row an office is a charter office with everything on,
  so today's office needs no change.
- **The switches are in Settings, on a tab called Features,** which only an
  owner changes, because one person's change alters everyone's screen.
- **A trip can be called a trip, job, ride, move or delivery,** one setting, as
  the vehicle's word is now, in English and in the driver page's Spanish.
- **Always on:** the board, vehicles, drivers, customers, contacts, stops and
  times, price, payments, files, updates, to do, team chat and history.

What each kind starts with. These are a first guess, to be checked with a real
office of that kind before it is offered:

| Switch | Charter | Limo and shuttle | Moving | Delivery |
| :--- | :--- | :--- | :--- | :--- |
| Passengers and seats | on | on | off | off |
| Wheelchair lift, sleeper, restroom | on | on | off | off |
| Overnight: hotel and off-duty nights | on | off | on | off |
| Co-drivers and relief drivers | on | off | off | off |
| Hours of service | on | off | on | on |
| Customer's itinerary | on | on | off | off |
| More than one leg, or route | on | on | off | off |
| Purchase orders | on | on | off | on |
| Signed contract | on | on | on | off |
| Fuel cards | on | off | on | on |
| Driver envelope | on | off | off | off |
| Forms a customer asks drivers to sign | on | off | off | off |
| Partners who cover a job | on | on | on | on |
| Waiting list | on | on | on | off |
| Customer tracking link | on | on | on | on |
| Mileage quote calculator | on | off | off | off |
| Inspections and repairs | on | on | on | on |

Samsara and QuickBooks need no switch: an office that has not connected one
should see nothing of it.

### What other businesses need

| What is missing | Who needs it | What it does |
| :--- | :--- | :--- |
| Hours on the board | all three | A day view by the hour, because today a vehicle counts as busy for the whole day and each job takes its own row |
| The office's own fields | all three | Extra lines on a job: flight number, stairs, packing list, load size |
| Price by the hour or the item | limo, moving | A line with an hourly rate and a minimum, or a count and a price each |
| Helpers | moving | A person on the crew who does not drive |
| Load size | moving, delivery | A vehicle's weight or volume limit, in place of seats |
| Proof it was done | moving, delivery | A photo and the customer's signature, from the driver's page |

- **Limo and shuttle comes first after charter, then moving, then delivery,**
  because each is further from what the app does now.
- **Taxis are out,** because their rides go to the nearest car within minutes,
  which is a different app from a board planned days ahead.
- **Medical rides are out for now,** because patient details bring privacy law
  that the database is not built for.
- **Jobs that repeat each week wait for an office that asks,** because today's
  office has none.
- **Part 3 is built only once a real office of that kind wants it,** because
  guessing at another trade's work makes features nobody uses.
- **A new ability is a switch too, off for charter,** so today's office never
  sees it arrive.

## Questions

- Which kind of business would you like to offer first after charter?
  Recommended: limo and shuttle, because it needs the least new work.
- Is there a real office of that kind you could ask? Part 3 waits for one.
- Should the pages drivers and customers open from a link say "Sent with Ruxio
  Fleet" in small words at the foot? Recommended: yes once a second company
  uses it, because it tells other offices what the app is.

## Tasks

### Part 1: the name

- [ ] Give every app but the Scheduler the new header, as one Design part for
      the icon and its name, and say it in AGENTS.md's Names. Make the gap after
      ☰ the same in all of them, since on a phone Notes, Money and Design stand
      wider than Games. Check all eight in every theme, wide and on a phone.
- [ ] Draw Sevens a bolder icon, because its small 7 is faint at 20px, and let
      rux pick it from pictures.
- [ ] With no other session working and every trip's driver page quiet, rename
      the folder to `fleet/`, and the `scheduler-` classes and ids to `fleet-`,
      in one commit. `fleet.html` becomes `vehicles.html` and its script
      `vehicles-page.js`, because `vehicles.js` is the naming rules. Keep
      forwards at `fleet.html` and `buses.html`.
- [ ] In the same commit, give every staff page the new header with the logo
      after the name, and the More page the logo at its top. Start the room a
      toast takes after the logo, since `toast.js` measures from the name.
- [ ] In the same commit, change what names the app or its address:
      `switcher.json`, `funnel.js`, `404.html`, `d/index.html`, the site's
      tools and hooks, the two log-in and Account pages, tab titles, AGENTS.md,
      `README.md`, the feature maps, the skills, and the open plans. Change the
      phone header in [scheduler-phone-layout.md](scheduler-phone-layout.md)
      from the logo to the icon and name.
- [ ] Before that commit is pushed, add `fleet` beside `scheduler` to each
      staff account's access words, and `/fleet/` to the addresses a log-in may
      return to if the list names paths. Both are shown to rux first.
- [ ] After the push, deploy the `chat`, `connector` and `quickbooks` functions,
      which write the app's address. Then check in Chrome: a log-in, a trip
      link, a driver link, a tracking link and a document link, each at its old
      and new address.
- [ ] Change the Scheduler's name in the company website's `README.md` and
      `AGENTS.md`.
- [ ] After a day, take `scheduler` off the accounts' access words.

### Part 2: the switches

- [ ] List every place each switch touches, by page, alert, form and driver
      page, in a reference in the app's `docs/`. The checklist, the to do rules
      and the bar are the ones most easily missed.
- [ ] Write `features.js` and its check: a feature off takes the features that
      need it with it, and no row means everything on.
- [ ] Turn features off one at a time, the easiest first: fuel cards, driver
      envelope, waiting list, partners, purchase orders. Snapshot the charter
      board, editor, forms and alerts before and after each, and prove nothing
      moved.
- [ ] Do the ones that reach further: passengers and seats, overnight,
      co-drivers and relief, hours of service, itinerary, more than one leg.
- [ ] Add the word for a trip, to every page, form, text and the driver's page.
- [ ] Add the Features tab to Settings: the kind of business, what it will
      change before it is saved, and every switch.
- [ ] Have the Claude connector leave out what is off, so it never asks for a
      passenger count from a moving company.
- [ ] Try each kind with an invented office in an offline database, and fix
      whatever still says bus, passenger or trip.

### Part 3: what other businesses need

- [ ] The office's own fields, set in Settings and shown in the editor, and
      where the office says, on the bar, the quote and the driver's page.
- [ ] Hours on the board: a day view, free time counted by the hour, and no
      rest warning between two jobs on one day.
- [ ] Price by the hour with a minimum, and by the item.
- [ ] Helpers on a crew, who need no licence or medical card.
- [ ] Load size on a vehicle and a job, with a warning when it does not fit.
- [ ] A photo and a signature from the driver's page, filed on the job.
