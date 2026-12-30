---
type: reference
---

# Database inventory

The tables of Supabase project `udnmqhayzhrbltxzzhjw` that this app uses. It
reads and writes the tables below as they are; some columns and tables are
the retired trips app's and nothing reads them. Nothing here is a schema
change.

The live project is the contract. When it and this page disagree, read the
live tables through the Supabase connection and fix this page; do not fix
the schema to match the page.

## 1. How the pages reach the database

- **Staff log in.** The site's log-in page logs in a Supabase Auth user. A user is staff when a `public.profiles` row carries its id in
  `user_id` and the account's `app_metadata` has `owner` true or `scheduler`
  in `apps`. `my_staff_profile()` returns that row with `owner` and `apps`.
  This app's client is the site's `account.js`.
- **A third reader is the Claude connector**, an Edge Function rather than a
  page; section 4 covers it.
- **Two more are Samsara's Edge Functions**: `samsara-miles`, behind the
  Billing tab's Get from Samsara, and `samsara-now`, behind a bar's line while
  its bus is out and the Live map; sections 7 and 8 cover them.
- **The pages talk to the Supabase host directly.**
- **Every table has row level security, and the publishable key reaches
  none.** `anon` holds no table grant. The scheduler's tables carry a
  `staff_all` rule for a staff session; `profiles` lets staff read and each
  person update their own row, but never its `user_id`;
  `quote_rates` and `quote_mileage_rates` are staff only too.
- **Eight tables have no rule at all**, so they are reachable only through
  `security definer` functions: `trip_history`, `record_history`,
  `driver_schedule_shares`, `maintenance_schedule_shares`,
  `trip_tracking_links`, `trip_tracking_shares`,
  `trip_driver_statuses`, and Pixels' `pixels_door_log`.
- **The publishable key can run twelve functions, the ones the link pages
  call:** the driver page's `get_driver_schedule_share`,
  `get_driver_share_trips`, `get_driver_assignment_statuses`,
  `get_driver_confirmations`, `get_driver_accepted_views`,
  `record_driver_accepted_view`, `confirm_trip_assignment`,
  `decline_trip_assignment`, `get_driver_forms` and `get_driver_form`; and the maintenance page's
  `get_maintenance_schedule` and `get_maintenance_schedule_changes`. Each takes
  the link's token. Every other function of the scheduler's is closed to the
  key, and the ones a staff page calls check `is_staff` first, so an account
  signed in without the Scheduler is refused too. The key can also run
  Pixels' functions, which `pixels/README.md` lists; each finds its player
  from the log-in or a guest's key.

`platform.profiles` is a separate table that holds a staff member's name and
theme across the site. Its `scheduler_shortcuts` column held a choice of
shortcuts the scheduler no longer offers, and nothing reads it.

## 2. Tables

Every vehicle, a coach, a van or a sedan, is a `buses` row, and the names
that say bus, `buses`, `bus_id`, `bus_count` and the rest, stay as
AGENTS.md's Names says, since pages, edge functions and database functions
read them by name; only the words on screen follow the office's types.

Column lists are complete, apart from `created_at`, for the six tables the
schedule grid depends on; the rest name the columns that matter to a screen. Enumerations are `check`
constraints, not types; there are no views.

Every email column, `contacts.email`, `trips.booking_contact_email`,
`drivers.email`, `partners.email`, `waiting_requests.contact_email` and
`quote_requests.email`, is saved lowercase and trimmed, with a blank saved as
null: a `before` trigger runs `tidy_email()` on every write, from a page, the
connector or the website, and a `check` constraint holds the column to it, so
an address is matched exactly.

### The grid's six

| Table | Key and links | Columns |
|---|---|---|
| `trips` | `id`; `trip_ref` the quote number, QuickBooks' estimate number, six digits from 100001 off `trip_ref_seq`, unique, set by trigger on the first save and never changed; `booking_contact_id` and `trip_contact_1..5_id` to `contacts` | 98 columns. Scheduling: `destination`, `customer`, `passengers` (the headcount the customer gave, a whole number or null), `notes`, which nothing writes now and the trigger `trips_note_update` turns into an update, `notes_updated_at` (set by trigger whenever `notes` changes), `start_date` and `end_date`, the trip's first and last day across its legs, kept from `trip_legs`, `departure_time`, `spot_time`, `return_time`, `return_start_date`, `return_end_date`, `bus_count` and `return_bus_count`, a leg's old columns no longer written, `trip_type` (round_trip, one_way, dropoff_pickup), `vehicle_type` (a `buses.type`, null for any), `trip_bar_color`. Contacts: `booking_contact_name`, `_phone`, `_email`, `_missive_url`; `trip_contact_1..5_name` and `_phone`, and `_leg`, the leg of a split trip each is for (outbound, return, or null for the drop-off's, which the pickup takes until it has its own; `trip_contacts` mirrors each slot, and the pages read that); `contact_not_needed`. Money: `quoted_price`, `quote_sent_price` and `quote_sent_on` (the price the customer was sent and the day, null until the Billing tab marks it), `deposit_amount`, `contract_status`, `contract_signed_on` (the day the Billing tile's Contract signed row says, null on a contract signed before the column), `contract_note`, `pay_terms` (`after_trip` or `third_party`, null for none: the owner's approval for the trip to run before it is paid, which confirms it and ends every ask for money before it leaves), `pay_terms_payer`, `pay_terms_note`, `pay_terms_on` and `pay_terms_by` (a name), which the trigger `trips_pay_terms_owner_only` lets only the owner change on an update from a page, `po_received`, `po_ref`, `po_amount`, `invoiced`, `invoice_status`, `invoice_number`, `balance_paid`, `date_paid`. Needs: `req_sleeper`, `req_56pax`, `req_ada`, `need_hotel`, `need_fuel_card`, `trip_reqs` jsonb. Distance: `pickup_address`, `est_miles` (the trip's estimated miles; the scheduler writes the route's total into it unless a figure is typed), `actual_miles`, `driving_hours`, `on_duty_hours`. Per-leg workflow, `_outbound` and `_return`: `hotel_booked`, `hotel_itinerary_number`, `itinerary_printed`, `hos_form_printed`. Status: `updated_at` (trigger), `confirmed`, `itinerary_not_needed`, `cancelled_at`, `cancellation_reason`. Done: `route_done_at` and `route_done_by` (a name), `estimates_dismissed_at`, when the to-do list's Ask for the real times was dismissed for the trip, cleared by trigger when the route or the dates change; `buses_done_at`, `billing_done_at` and their `_by`, which no page writes, are still cleared by their triggers. |
| `buses` | `id`; `bus_ref` generated `BUS-###` by trigger | `number`, `capacity`, `type` (a name from `vehicle-types-v1`, free text), `ada_lift`, `sleeper`, `equipment` jsonb (every other `requirements-v1` vehicle entry it has, `{id: true}`, such as `restroom` and Wi-Fi), `status` (active, inactive), `make`, `model`, `year`, `vin`, `color`, `mileage`, `last_service`, `next_service`, `insurance_exp`, `registration_exp`, `inspection_exp`, `sort_order`, `notes`, `tank_gallons` (from the maker's sheet, 222 on a Prevost H3-45; null where unknown; no page reads it yet) |
| `bus_inspections`, `bus_maintenance_records`, `bus_service_rules` | `bus_id` to `buses`, cascade | Inspections: `kind` (monthly, exit, annual), `inspected_on`, `inspector`, `odometer`, `results` jsonb (`{item: ok, watch or now}`), `tires` jsonb (by position LF, RF, LI, RI, LO, RO, LT, RT: `psi`, `tread`), `comments`. Records: `kind` (oil, tires, battery, repair, defect, other), `performed_on`, `summary`, `odometer`, `vendor`, `cost`, `details` jsonb, `inspection_id` to the inspection that found it, and `closed_on`, null while a defect is open. Rules: `bus_id` or `vehicle_type` (null `bus_id` is every bus of the type), `item`, `every_miles` and or `every_days`. Staff only. |
| `drivers` | `id`; `driver_ref` generated `DRV-###` by trigger | `name`, `short_name`, `phone`, `email`, `texting_url` (the office's conversation with the driver: a Google Messages link, opened in `texting-v1`'s account, or `https://wa.me/` and the number with its country code for one reached on WhatsApp; `driver-text.js`'s `chat` reads which), `address`, `city`, `address_state`, `zip`, `date_of_birth`, `hire_date`, `employment_type` (full-time, part-time, contract, seasonal), `status`, `priority` (1 to 5), `sort_order`, `cdl_class`, `license_number`, `license_state`, `license_exp`, `med_card_expiry`, `endorsements` text[], `emergency_contact_name`, `emergency_contact_phone`, `photo_path`, `notes`, `language` (`en` or `es`, not null, default `en`: the language the driver's schedule link and the texts sent to them are written in, which `get_driver_schedule_share` returns with the driver) |
| `driver_kept_apart` | `id`; `driver_id` and `other_driver_id` to `drivers`, cascade | Two drivers the office does not put on one trip, one row a pair, the smaller id first by a check and unique together, so the rule runs both ways: `note`, `created_at`, `created_by` (default `auth.uid()`). The driver editor's Kept apart from writes it; a `drivers` read embeds it from both sides, with its note and the trips it is allowed on, by `scheduler/clashes.js`'s `APART_COLUMNS`, which the board, Trip prep, the to do list and the connector read. `driver_kept_apart_history` writes a line on both drivers' records. Staff only, never handed to a driver's link, broadcast on realtime. |
| `driver_duty_days` | `driver_id` to `drivers` cascade and `day`, together the key | A driver's day on duty by their Samsara duty log, one row a driver and McAllen calendar day with at least a minute on duty, written only by `samsara-miles`'s nightly run (§7): `on_duty_minutes`, driving, on duty not driving and yard moves, `driving_minutes`, `released_at`, when the day's last on-duty segment ended, null while it runs past midnight or is still open, and `read_at`. Staff read it under `staff_read` and nobody else writes it |
| `driver_kept_apart_allowed` | `id`; `pair_id` to `driver_kept_apart`, `trip_id` to `trips`, both cascade, unique together | A pair kept apart that the office let work one trip together, so neither warns on it there: `created_at`, `created_by` (default `auth.uid()`). Written when a person picks a kept-apart driver and answers Assign anyway, on the board at once or by the trip editor's save, which also writes a Buses and drivers line in the trip's History. Staff only, broadcast on realtime. |
| `trip_legs` | `id`; `trip_id` to `trips`, cascade | A trip's legs, each one time a bus leaves the yard and comes back: `kind` (round_trip, one_way), `start_date`, `end_date`, `bus_count`, `hotel_booked`, `hotel_itinerary_number`, `itinerary_printed`, `hos_form_printed`, and `leg`, the old word it mirrors (outbound, return), one of each a trip at most and null on any other leg. The trip editor, its Add leg and Remove leg, and the bar's hotel mark write it; `trip_legs_changed` gives a new leg its first route, keeps the trip's `start_date` and `end_date` as its first and last day, and takes off the Done marks and the drivers' printed steps a change of days, buses or kind affects. The board, Trip prep, the to do list, the forms and the driver link read it through `scheduler/trip-shape.js`. Staff only, broadcast on realtime. |
| `trip_routes` | `id`; `trip_id` to `trips` and `leg_id` to `trip_legs`, both cascade | A leg's routes, `position` from 1 and a `name`; every leg has one. Staff only, broadcast on realtime. |
| `trip_contacts` | `id`; `trip_id` to `trips`, cascade; `leg_id` to `trip_legs` and `contact_id` to `contacts`, set null | A trip's contacts, as many as it needs: `position`, `name` and `phone`, one of them at least, the leg it is for (none is the whole trip's), and `slot`, the old `trip_contact_<n>` it mirrors. The trigger `trips_sync_contacts` fills it from the five slots as they are written, through `trip_contacts_sync`, a slot read as the pages read it, and the board, Trip prep, the to do list, the forms and the driver link read it through `scheduler/trip-shape.js`. Staff only, broadcast on realtime. |
| `trip_stops` | `id`; `trip_id` to `trips`, cascade; `route_id` to `trip_routes`, set null | `position`, `leg` (outbound, return), the old word of the route's leg, kept by trigger and null on a leg with none, `type`, `label`, `name`, `address`, `lat`, `lng`, `mapbox_id`, `miles`, `drive`, `miles_source` and `drive_source` (estimated, manual), `depart_prev`, `arrive`, `spot`, `depart_prev_date`, `arrive_date`, `spot_date`, `arrive_estimated`, `depart_prev_estimated` and `spot_estimated`, false unless the office marked that time its own estimate, `dwell_status` (off, sleeper, on), `route_status`, and `relief_swaps` jsonb, an array, empty on every stop until the Route tab marks a numbered relief getting off or on there |
| `trip_assignments` | `id`; `trip_id` to `trips` cascade; `bus_id` to `buses` set null; `route_id` to `trip_routes`, set null | `position`, `leg` (outbound, return), kept as on `trip_stops`, `active_roles` text[], `needs` jsonb (the `requirements-v1` entries this vehicle must have, `{id: true}`), `vehicle_type` (a `buses.type`, null for any), `fuel_card_number`, the card that rides with this bus, typed on its first driver's envelope, `pickup_at`, when the bus reached its leg's pickup by the reach `scheduler/road.js` keeps, `stop_arrivals` jsonb, each later stop's `trip_stops` id to when the bus reached it by the same reach, the yard return left out, and `actual_yard_depart_at` and `actual_yard_return_at`, when it left the yard and got back, which the Billing tab's Get from Samsara and `samsara-miles`'s nightly run fill from its GPS history, and `yard_return_by` to `profiles`, set null, who marked the return by hand with the bar menu's Mark as back, which neither fill then replaces; whether each was on time is worked out from the planned times, never stored. A vehicle a partner covers, with its own coach and driver, has `partner_id` to `partners`, restrict, and no bus, by the check `trip_assignments_partner_or_bus`: `partner_price`, what the partner charges for it in dollars, `partner_confirmed` with `_at` and `_by`, which `trip_assignments_partner` sets as it is turned on and clears as it is turned off, `partner_vehicle`, their coach as typed, and `partner_driver_id` to `partner_drivers`, set null, the partner's driver, one of the vehicle's own partner's, which `trip_assignments_partner` holds to; none of these is set without a partner (`trip_assignments_partner_fields`). It takes no seat: `trip_assignments_partner` refuses a partner on a vehicle with seats, and `trip_drivers_not_covered` a seat on a covered vehicle. The rule files count a covered vehicle as a bus assigned with no crew, `scheduler/leg-facts.js`'s `isCovered`, and the trip editor's vehicle window writes the partner columns, taking a vehicle's seats out before it gives it a partner. `self_drive`, false unless set, marks a bus of ours the customer drives, a self-drive rental: it has no partner (`trip_assignments_self_drive_not_partner`) and no seat, as `trip_drivers_not_covered` refuses one, its `active_roles` is empty, and the rule files count it as a bus assigned with no crew, `leg-facts.js`'s `isSelfDrive` |
| `trip_drivers` | `id`; `assignment_id` to `trip_assignments` cascade; `driver_id` to `drivers` set null | `role`, `relief_number` (1 to 9), set on a `relief` row and on no other by `trip_drivers_relief_number`, `pay`, the seat's pay in dollars, `report_time`, `instructions`, `miles`, the whole miles the seat's driver drove its bus on its leg, and the driver's five steps, `envelope_printed`, `trip_reminder_sent`, `itinerary_printed`, `hos_form_printed` and `driver_forms_printed`, each with `_at` and `_by`, which `trip_drivers_stamp_steps` sets as a step is turned on and clears as it is turned off; a seat given another driver has all five turned off, and `trip_steps_off`, which takes a leg by its id, turns the envelope, itinerary and reminder off for the seats a change reaches: a stop added, removed, moved to another route or given another place or time on their leg, the leg its route is on (`trip_stops_steps_off`), the trip's days (`trips_steps_off`) or their vehicle's bus (`trip_assignments_steps_off`) |

A trip's place on the grid is `trips` for the dates and times,
`trip_assignments` for which bus row and which leg, `trip_drivers` for the
names on the bar. `bus_out_of_service` (`bus_id`, `start_date`, `end_date`,
`reason`) paints the out-of-service stripe; `driver_time_off` (`driver_id`,
`start_date`, `end_date`, `reason`, `notes`, `position`) feeds availability.

### The rest

| Table | Used by | Notes |
|---|---|---|
| `contacts` | trip editor, Customers view | `name`, `phone`, `email`, `client`, `customer_id` to `customers`, `partner_id` to `partners`, restrict, the partner a contact works for, beside or in place of its customer, and `title`, such as Owner or Dispatch, which the Contacts page edits and the trip editor's contact search and a customer's Contacts tab show. A save in either app gives the booking contact the trip's customer when they have none and carry no other organization. |
| `customers` | trip editor Customer field, Customers and Locations pages | `name`, `usual_location_id` to `locations`, `no_usual_pickup`, true for a broker, a travel agency or a district whose trips pick up somewhere new each time, never beside a usual pickup, `part_of_id` to `customers`, the customer this one is part of, as a school is of its district, never itself and restrict, so a customer another is part of is not deleted, `bill_to`, the bill address, which the printed quote writes under the customer's name and the QuickBooks export as the invoice's Bill To under its QuickBooks name, the usual pickup's address standing in for it in both where it is empty; a customer's Save on its page and the first trip that names it ask for the bill address and the usual pickup, a place or None, where it has neither, `notes`, `usual_reqs`, the needs a new trip for it starts with in the shape of `trips.trip_reqs`, `usual_vehicle_type`, `short_name`, what a trip bar says in place of the name, null or never blank, which the Customers page's Short name field edits and `merge_customers` takes from the merged customer when the kept one has none, and `qb_name`, its name in QuickBooks, null or never blank, which the QuickBooks page's Save names fills from its matched invoices and the Customers page's QuickBooks name field edits and Export writes on an invoice, holding back a trip whose customer has none; `qb_id`, its QuickBooks customer by QuickBooks' own id, digits only and not unique, since two customers may share one QuickBooks customer, which nothing fills yet. A save in either app links the trip, by `customer_id`, to the customer its Customer field names, and makes one for a name typed new. |
| `partners` | Partners page; the rule files through `readPartners`: what stands in a covered bus's way, and the partner named in its checklist | A company or owner-operator that covers a bus with its own coach and driver: `name`, unique whatever its case and spacing, `short_name`, what its row on the board says, null for its initials, `phone`, `email`, `usdot_number`, `notes`, `status` (active, inactive), `main_contact_id` to `contacts`, set null, one of its contacts, picked on its Details tab, `updated_at`. Staff only, `partners_history` writes `record_history`, broadcast on realtime. |
| `partner_drivers` | Partners page, a partner's Drivers tab; the trip editor's vehicle window, which adds a driver typed new; the rule files through `readPartners`, which hands each partner its drivers | A partner's own drivers, never rows of `drivers`: `partner_id` to `partners`, cascade, `name`, unique within its partner whatever its case and spacing, `phone`, `notes`, `status` (active, inactive), `updated_at`. `partner_drivers_history` writes a Drivers line on its partner's `record_history`. Staff only, broadcast on realtime. |
| `trip_payments` | trip editor Billing tab | `trip_id`, `position`, `amount`, `method`, `date`, `ref`, and `qb_id`, the QuickBooks payment it was read from, at most once a trip, which the `quickbooks` function's read-back writes for the trip's share of the payment, with the trip's `confirmed`, `balance_paid` and `date_paid` as `billing.js` derives them, and which the editor shows and does not change. Both apps write it row by row by id. |
| `trip_pos` | trip editor Billing tab | `trip_id` to `trips`, cascade; `position`, `ref`, `amount`, `date` |
| `trip_invoices` | trip editor Billing tab, QuickBooks page | `trip_id` to `trips`, cascade; `position`, `number`, `amount`, `date`, `qb_id`, the QuickBooks invoice id, `qb_status` (`active`, `voided` or `deleted`) for a QuickBooks row and null for a manually recorded invoice, and `sending_at`, set while the `quickbooks` function is making the invoice; Create writes an Online invoice on its own row and keeps any manual invoice row as history, while the QuickBooks page's Mark imported adds a manual row with the number its file gave the invoice |
| `trip_quote_lines` | trip editor Billing tab, customer quote | `trip_id` to `trips`, cascade; `leg_id` to `trip_legs` and `route_id` to `trip_routes`, set null, the leg or route a line is priced for, none for the trip's; `position`, `kind` (rental, second_driver, relief, discount, hotel, card_fee, other), `leg` (outbound, return or null), `item`, `description`, `quantity`, `cost`, `amount`, `cost_typed`, and a rental line's `miles`, `dead_miles` and `rate`, a typed rental or second driver line's `miles` its route's as Save last found them, which alone do not make a save. Staff only, broadcast on realtime. |
| `trip_updates` | the board, embedded in each trip for the bar's Updates mark and card; the trip's card, which adds, edits and deletes them in place, and the update prompt, which every Save opens | `trip_id` to `trips`, cascade; `created_at`, `actor_id` (default `auth.uid()`), `actor_name`, `body`, `kind` (update, nothing, imported), `changes` jsonb, `edited_at` (null until its words are changed). The `imported` rows are copied from `notes`: 217 from its dated lines, credited to Sergio, and each trip's whole note as an update of its own, unless an update already said the same words. What was said to the customer, newest first. Cancel writes its reason as one. Staff only, anon granted nothing, broadcast on realtime. |
| `trip_documents` | trip editor Files, driver page, `share/document.html`, the connector's `get_trip` and `read_trip_document` | `trip_id`, `leg_id` to `trip_legs`, set null, `route_id` to `trip_routes`, set null, `label`, `file_name`, `file_path`, `file_size`, and `leg`, the leg's old word, kept by trigger. `leg_id` is the leg an itinerary is for on a trip of more than one, null being the first leg's, which a leg without one of its own is handed. `route_id` makes an itinerary one route's alone, on a leg of more than one: the trigger files it on that route's leg, and drops a route that is not on the file's own trip and leg, so a file moved to another leg is every route's there. A route without one of its own is handed its leg's newest naming no route. Files in bucket `trip-documents`. Replacing a file points the same row at the new one in both apps, so a document link keeps working. A driver's link is handed only the rows labelled Itinerary, with their leg and route, and all five trip contacts with theirs, by `get_driver_share_trips`, which hands it the trip's legs, routes and `trip_contacts` too. |
| `document_kinds` | Documents page | `name`, unique whatever its case, `per_driver`, on for a kind kept once for each driver, such as a background check form, and `parts`, the names of the parts a document of the kind ends by, set in the database: Insurance certificate's are General liability, Auto, Umbrella and Workers' comp, and the others have none; and `sets_driver_date`, `med_card_expiry` or `license_exp`, the `drivers` column the current paper of the kind sets, at most one kind for each; and `partner_required`, on for a kind every partner must hold current, which the Documents page's Kinds marks, which the board reads for a bus a partner covers through `scheduler/leg-facts.js`'s `readPartners`, on for Insurance certificate. Starts as Insurance certificate, W-9, and the driver kinds PSJA background check, Medical card, which sets `med_card_expiry` and is the whole exam file with its certificate, Licence copy, which sets `license_exp`, Driving record (MVR), Clearinghouse query, Road test, Yearly review, Pre-service affidavit and McAllen ISD criminal waiver. Staff only. |
| `company_documents` | Documents page, the connector's `find_documents` | The office's own paperwork: `kind_id` to `document_kinds`, `customer_id` to `customers` for the customer it belongs to, `driver_id` to `drivers` for who it is about, `partner_id` to `partners` for the partner it belongs to, all four restrict, so a kind, customer, driver or partner with a document is not deleted; `holder`, the name printed on it, which a certificate's holder has without being a customer; `ends_on`; `parts`, a list of each part's `name` and `ends_on`, a part it does not cover left out, from which the trigger `company_documents_ends` sets `ends_on` to the earliest day; `note`, `file_name`, `file_path`, `file_size`, `replaced_at`, `created_by` (default `auth.uid()`), `updated_at`. Files in bucket `company-documents` at `<document id>/<file name>`. `replaced_at` is null on the current copy, and a unique index allows one current copy for each kind, holder, customer, driver and partner, the holder whatever its case: the trigger `company_documents_replace` makes the one before a new row old, and `company_documents_restore` brings the newest old one back when the current one is deleted. After any change, `company_documents_driver_dates` sets the driver's `med_card_expiry` and `license_exp` from their current papers of the kinds that set them, through `drivers_dates_for`, and a date with no such paper keeps what was typed. Staff only. |
| `customer_required_kinds` | Customers page, and every page's checklist through `leg-facts.js` | `customer_id` to `customers` and `kind_id` to `document_kinds`, both cascade: the kinds of driver form a customer asks for on its trips, and on the trips of every customer that is part of it. Staff only. |
| `trip_history` | History page | `trip_id`, `trip_ref`, `action` (ten values), `changes` jsonb, each `{ field, label, before, after }` in words, which for a scheduler save `scheduler/trip-history.js` works out from the trip and its rows read before and after the writes, a line for any column that differs, `metadata` jsonb, `actor_name`, the name the browser sends, and `actor_id`, the signed-in account, which is empty on a driver's entry, made from a link with no log-in. RPC only. |
| `record_history` | History page | `kind` (driver, bus, customer, contact, location, partner), `record_id`, `record_name`, `actor_id`, `actor_name`, `action` (created, updated, deleted), `changes` jsonb, one `field`, `before` and `after` per column that changed. Written only by the `*_history` triggers on those six tables and on `driver_time_off`, `driver_kept_apart`, `bus_out_of_service` and `partner_drivers`, whichever app made the change; a trigger that fails warns and never stops the save. RPC only. |
| `trip_driver_statuses` | driver page, to do list | `trip_id`, `driver_id`, `leg_id` to `trip_legs`, cascade, unique with `trip_id`, `driver_id` and `role`; `leg`, the leg's old word, null for a leg with none, kept by trigger; `role`, `status` (five values), `source` (dispatcher, driver), `accepted_at`, `declined_at`, `accepted_view`, what the driver page showed of the driver's job when they accepted, which a later change is compared with, and `told_at` and `told_by`, when the office marked the driver as told of a change or dismissed it, which sets `accepted_view` to the leg as it stood. Staff read it and hear its changes live; written by RPC only. |
| `driver_forms` | Drivers page Forms tab, `share/sign.html`, the `driver-form` Edge Function (§10) | A form drivers sign on their link, one row a version: `kind_id` to `document_kinds`, the kind its signed copies are filed as, restrict; `title`, `title_es`, `version`, `blank_path`, the blank PDF in bucket `driver-forms`, unique; `yearly`, whether a copy ends a year from its signing; `fields`, what the page asks and where each answer is written, as `scheduler/driver-form/handler.ts` describes them; `retired_at`, set when a new version replaces it, a unique index allowing one current form for each kind; `ask_everyone`, whether every active driver is asked for it, off for a new form. A new version takes `ask_everyone` and the asks of the form of its kind before it, by `driver_forms_carry_asks`. Staff only. |
| `driver_form_asks` | Drivers page Forms tab, a form's view and a driver's Documents tab | Which driver is asked for which form, which is what puts it on their link: `form_id`, cascade, and `driver_id`, cascade, together the key, `asked_at`, `asked_by` (default `auth.uid()`). The page writes a row as a switch goes on and deletes it as it goes off; `send_driver_forms` and `ask_every_driver` write them too. Staff only. |
| `driver_form_sends` | Drivers page Forms tab | Each time the office sends a driver a form: `form_id`, cascade, `driver_id`, cascade, `sent_at`, `sent_by` (default `auth.uid()`). A send after the last signing asks for the form again. Written by `send_driver_forms`. Staff only. |
| `trip_form_words` | Documents page, opening a trip's driver forms | What the office writes on a trip's copies of a driver form, such as a district's section 1: `trip_id` to `trips` and `kind_id` to `document_kinds`, both cascade, together the key; `words` jsonb, each of the form's `trip` lines by its `id`; `updated_at`, `updated_by` (default `auth.uid()`). Written by Save and open; a line whose `from` is `last` starts from the newest row of its kind. Staff only. |
| `driver_form_signings` | Drivers page Forms tab | Each signing, written only by the `driver-form` Edge Function: `form_id` and `driver_id`, restrict, `document_id` to the signed copy in `company_documents`, set null, `share_id` to the link it came from, set null, `signed_at`, `ip`, `user_agent`, `flagged`, whether an answer the form flags was given, and `flag_read_at` and `flag_read_by`, set by `read_driver_form_flag`. The answers are only in the signed PDF. Staff only. |
| `driver_schedule_shares` | driver editor, `share/driver.html` | `token`, `driver_id`, `trip_legs` jsonb, each `{ tripId, leg, legId }`, at most 50 and none on a link made only to send forms, `range_start`, `range_end`, `expires_at`, `revoked_at`. RPC only. `replace_driver_schedule_share`, staff only, gives a link a new token; the trigger `drivers_inactive_links` stops a driver's link, at a new token, when they are set Inactive. |
| `trip_drafts` | Claude connector, a task's Start trip, trip editor `?draft=` | `author` to `auth.users`, cascade; `trip_id` to `trips`, cascade and null for a new trip; `fields` jsonb, `notes`, `expires_at`; `quote_request_id` to `quote_requests`, set null, on a draft started from a website request, which the trip its Save makes takes. Only the author reads it, only while staff, only before it expires; a nightly job deletes the rest. |
| `to_dos` | the board's to do list and a phone's To do page, which read the open rows, add, edit and close them, and close one that is deleted with the reason Deleted, removing none | `number`, an identity the database alone writes, from 1 in the order the rows were made, which the list shows and people name a row by; `kind`, a lower-case name the panel gives words and a colour, `who` it is about, `body`, what to do, and `detail`, its further lines, the first three empty on a row that has none; `source` (person, agent, website); `quote_request_id` to `quote_requests`, set null, on a website request's New quote; `created_by`, `session_of`, `owner_id` and `closed_by` to `profiles`, set null; `due_on`; `trip_id` to `trips`, cascade; `thread_url`, `thread_key`, one open row per key; `closed_at`, `closed_reason`. Staff only, broadcast on realtime. `to_dos_stamp` sets who made a row and who closed it, an agent row as Rux with the signed-in person in `session_of`, a website row as no one, made only with no one signed in, and refuses an agent's close on a row a person wrote. |
| `waiting_requests` | the board's Waiting pane and a phone's To do page, which read the open rows and close them; the connector's `add_to_waiting_list`, `change_waiting` and `close_waiting`, and `find_availability` and `needs_attention`, which read them | A customer told the office was fully booked, kept by their days: `customer`, `contact_name`, `contact_email`, `contact_phone`; `thread_url`, `thread_key`, one open row per key; `first_day`, `last_day`; `passengers`; `bus_count` and `vehicle_type`, a coach where null; `pickup`, `destination`; `notes`; `third_party`, a reseller a direct customer comes before; `source` (person, agent), `created_by`, `session_of` and `closed_by` to `profiles`, set null; `closed_at` and `closed_reason` (booked, contacted, not-needed, deleted, a row added by mistake, which the pane alone closes so). Staff only, broadcast on realtime. `waiting_requests_stamp` sets who made a row and who closed it, an agent row as Rux with the signed-in person in `session_of`. Whether a row's days have its buses free is worked out by `scheduler/waiting.js`, never stored. |
| `quote_requests` | the `quote-request` Edge Function (§6), which adds them; a task's Start trip, which reads one; the trip editor's Save, which links one to its trip | The company website's quote requests: `number`, from 1001, the one the customer is shown; `lang` (en, es); `first_name`, `last_name`, `phone`, `email`, `organization`; `purchase_order` (yes, no, unsure); `trip_type` (round, oneway); `pickup`, `destination`; `leave_on`, `leave_at`, `return_on`, `return_at`, a return only on a round trip and never before the trip leaves; `passengers`, 1 to 1000; `wheelchair_lift`; `details`; `sender`, a keyed hash of the address it came from, for the hourly limit; `trip_id` to `trips`, set null. Staff read it and update only `trip_id`; no signed-in person adds or deletes one. |
| `trip_prep` | the Trip prep panel, and the Contact list, which marks it after Driver info on a yes and takes it back, the bar menu, which sends a trip to the QuickBooks list, and the QuickBooks page | one row a trip, `trip_id` to `trips`, cascade; `driver_info_sent` with `driver_info_sent_at` and `_by`, and `qb_estimate`, the trip's estimate made in QuickBooks, which the QuickBooks page's matching marks, with `qb_estimate_at` and `_by`, and `qb_export`, the trip on the QuickBooks page's list, which the bar menu's Invoice sends and the page's Remove and Mark imported take off, with `qb_export_at`, the moment it was sent, which orders the list and its invoice numbers, and `_by`, each pair set by `trip_prep_stamp`, and `trip_driver_info_off` turns off when a vehicle is given another bus or a seat is filled, emptied or given another driver. Kept off `trips` so marking it does not move `updated_at` under an open editor. Staff only, broadcast on realtime. |
| `maintenance_schedule_shares` | this app's maintenance pages | one row, `scope = 'main'`, `token`, `revoked_at`. RPC only. |
| `trip_tracking_links` | the Contact list's Driver info, the bar menu's Copy tracking link, `share/track.html` | a trip's link for its customer, one row a trip: `trip_id` to `trips`, cascade, and `token`, 32 characters. No rule and no grant: `trip_tracking_link`, staff only, makes the row on the first ask and answers its token after, and `samsara-share` (§11) finds the trip by it. |
| `trip_tracking_shares` | `samsara-share` (§11) | the Samsara live link made for one bus on one leg: `trip_id` to `trips`, `leg_id` to `trip_legs` and `bus_id` to `buses`, each cascade, unique by leg and bus, with `samsara_id`, `url` and `expires_at`. No rule and no grant; only the function reads and writes it. |
| `quickbooks_connections` | the `quickbooks` Edge Function (§12) | one row a QuickBooks Online company connected, keyed by `realm_id`, QuickBooks' company id: `practice`, made with the Intuit app's development keys, which reach only Intuit's practice companies, `refresh_token` and `refresh_expires_at`, `access_token` and `access_expires_at`, `connected_by` to `auth.users` and `connected_at`. No rule and no grant, so only the function's service role reaches it |
| `claude_connections` | the `trip-file-reader` Edge Function (§13) | the Claude API keys that turn on reading a trip's files: `user_id` to `auth.users`, cascade, null for the company's key and a person's id for their own, one of each by two unique indexes; `api_key`, `key_end`, its last four characters, `linked_by` to `auth.users`, set null, `linked_by_name` and `linked_at`; `credit_usd`, the credit the person typed from the Claude Console, and `credit_set_at`. No rule and no grant, so only the function's service role reaches it |
| `claude_spend` | `trip-file-reader` (§13) and `scheduler-chat` (§14) | what each call to Claude cost, by the key that paid: `connection_id` to `claude_connections`, cascade, `spent_at`, `kind` (reading or answer), `model`, `input_tokens`, `output_tokens`, `cost_usd` and `profile_id`, who asked. A key's credit left is its `credit_usd` less what it spent since `credit_set_at`. Locked like `claude_connections` |
| `settings` | Settings view | key-value, `value` jsonb. `yard-location-v1` (`{ name, address, lat, lng }`), `requirements-v1` (a list of `{ id, label, type, active, sortOrder, icon }`, `type` vehicle for a vehicle's need or driver for the trip's; with none saved the app offers Sleeper, 56 passengers, ADA lift, Restroom, Hotel and Fuel card), `billing-workflow-v1` (`{ workflow, confirmWhen }`: each of `contractSigned`, `poReceived` and `invoiced` with its `label` and `active`, and the billing statuses that confirm a trip), `texting-v1` (`{ messages_account }`, the Google account the office's phone is paired with, which every driver's Google Messages link opens in), which the Settings page's Office tab edits, as it does `quickbooks-invoice-v1` (`{ realm, items, po_field, contact_field }`: the QuickBooks company the choice was made in, the id of its item for each kind of quote line by `scheduler/quickbooks/invoice.ts`'s choices, and the ids of its custom fields for the PO and booking contact, an older one's number or a newer one's id, `''` for none; with neither chosen, each defaults to the field named for it, such as P.O. Number or Booking Contact, and to none when no field is, and a row from another company is not used), locations, `vehicle-types-v1`, the office's vehicle types laid over the app's standard ones in `scheduler/vehicles.js`, each `{ key?, name, label?, icon?, seats?, hidden? }`, `key` naming the standard type an entry renames, redraws, reseats, hides or moves and none on a type of the office's own, and `vehicle-word-v1` (`{ word }`, vehicle or unit, what every page calls a vehicle; vehicle with no row), live here, with the Settings page's `rate-calendar-v1` (`{ months }`, a month's number to the id of the mileage rate it starts from), `route-times-v1`, `fuel-card-v1` (`{ miles, days }`), `dead-miles-v1` (`{ miles }`, null for no offer), the QuickBooks page's `quickbooks-next-invoice-v1` (`{ number }`, the office's next invoice number) and `quickbooks-customers-v1` (`{ names, file, read_on }`, the customer full names in QuickBooks' Customer Contact List, the file they came from and the day it was chosen, which the Customers page checks each `qb_name` against) and `late-return-v1` (`{ hour, night_hour }`: `hour`, 0 to 12, the hour of the morning before which a bus back at the yard came back the night before, and `night_hour`, 1 to 12, the hour of the evening at or after which a bus that leaves the yard the evening before a leg left for the leg's first day, 12 counting none so; 4 and 11 with no row). `missing-alert-v1` (`{ days }`: how many days before a trip leaves its missing itinerary or trip contact becomes an alert on its bar; 14 with no row). |
| `profiles` | both apps' staff log-in, the old app's profile | `display_name`, `photo_path`, `settings` jsonb, `avatar_color`; `user_id`, the Auth user this staff member logs in as; which apps an account opens is in its `app_metadata`. Rux is the one row with no `user_id`, the profile an agent's to-do rows are made by, whose id `ruxbot_profile_id()` returns. Not `platform.profiles`. |
| `chat_messages` | the team chat, `team-chat.js` | one row a message: `body` up to 2,000 characters, `urgent`, `mentions` the staff it names as profile ids, `links` a list of `{ kind, id, label, date }` (trip, customer, contact, driver, bus, location or missive), `edited_at`; `to_rux`, a question to Rux, the assistant, which staff may set; `reply_to`, the question an answer of Rux's answers, and `actions`, an answer's buttons, both set only by the service role; `private_to`, the profile whose own thread with Rux the row is in, empty for the team room. A trigger, on an insert and on an edit of the body, urgent, names or links, sets `author_id` to the person logged in and the times, except that the service role writes as Rux, the profile `ruxbot_profile_id()` names; it makes a person's private row their own and to Rux, puts Rux's answer where its question is, and keeps a private row from being urgent or naming anyone. Only the sender edits, and an edit keeps the Rux columns and `private_to`. Staff read the room and their own thread and nobody else's, an owner included; the sender deletes their row, a person any row of their thread, and an owner any row of the room. |
| `chat_reads` | the team chat | one row a person: `last_read_id`, the newest message of the room they have seen, and `read_at`, when; `private_read_id`, the newest of their own thread. Both are written through `chat_mark_read(upto, thread)`, which only moves one forward. Staff read. |
| `game_*` (four tables, nine functions) | Flip Seven | dropped |
| `quote_rates` | quote calculator | this app's own. `key` and `value`, one row per named rate or rule; the keys are listed in `scheduler/quote.js` and `scheduler/quote-formulas.js`, and a rule not yet saved falls back to the spreadsheet's figure there. Staff only. |
| `quote_mileage_rates` | quote calculator | this app's own. `rate`, `note`, `is_default` (at most one true). Staff only. |

### Functions the app calls

Trigger functions `set_bus_ref`, `set_driver_ref`, `set_trip_ref`, `touch_trips_updated_at`
and `touch_updated_at` run on their own; `trip_legs_changed` keeps a trip's days from its legs,
`trips_old_leg_columns` refuses a page that still sends an old leg column, the
`*_leg_ids` triggers on the trip's rows keep a row's `leg` word following the
route or leg id a page sends, and fill the id from the word, the drop-off's
for a stop or vehicle with none, where a page sends only that,
and `trips_sync_contacts` keeps `trip_contacts` filled from the five slots, and so do
`trips_clear_done` and `trip_rows_clear_done`, which take a tab's Done off
`trips` when its dates, bus counts, needs or price change, or its stops,
buses or quote lines do, a stop's relief marks aside, which are the crew's. `to_dos_record_history` writes a to-do row's Done, and its
Undo, when the row has a trip, into `trip_history` as an Updated entry with
one To do line, who the row is about ahead of its words. The RPCs a screen calls:

| Area | Functions |
|---|---|
| Driver share links | `create_driver_schedule_share`, `update_driver_schedule_share`, which takes an empty list and leaves the link showing no trips, `get_driver_schedule_share`, `get_driver_schedule_share_for_driver`, `revoke_driver_schedule_share`; `get_driver_share_trips` hands each trip's `confirmed` with it |
| Driver acceptance | `confirm_trip_assignment`, `decline_trip_assignment`, `get_trip_driver_statuses`, `sync_trip_driver_statuses`, `get_driver_assignment_statuses`, `get_driver_confirmations`, `record_driver_accepted_view`, `get_driver_accepted_views`; every one names a seat's leg by its word and its `legId`, and takes a leg by either, read by `trip_leg_word`; `get_trip_driver_statuses` returns each seat's `acceptedView` and `toldAt`, and `mark_driver_told`, staff only, marks a confirmed seat told |
| Maintenance link | `create_maintenance_schedule_share`, `get_maintenance_schedule_share`, `get_maintenance_schedule`, `get_maintenance_schedule_changes`, `revoke_maintenance_schedule_share`; `replace_maintenance_schedule_share`, staff only, gives the link a new token or makes the first one. `get_maintenance_schedule` returns each bus's days out in its two weeks as `outOfService`, dates only, never the reason, every active bus and an inactive one only with days out or a trip in them, and of each trip only what the page draws, its legs with their routes and each stop's and vehicle's route among it, never its customer or requirements; a trip is in the two weeks by when its legs end, or with no end start. `get_maintenance_schedule_changes` returns the trip entries that touch the two weeks: added and removed trips, bus changes with only the bus, never a driver, cancellations of a trip that had a bus with only how many, reinstated and re-dated trips that have a bus with the days they had, and each bus's days out added, moved or removed, read from `record_history`, dates only, never the reason |
| Driver forms | `get_driver_forms` and `get_driver_form`, which take the link's token: each current form the driver is asked for, waiting or signed, and one such waiting form's fields with the profile's name, date of birth, address, phone and licence, handed out only while it waits; `get_driver_forms_overview`, staff only, every active driver against every current form with `asked`, whether it is on their link; `ask_every_driver`, staff only, which turns a form's `ask_everyone` on, or off, first giving every active driver a row of `driver_form_asks` so none loses the form; `send_driver_forms`, staff only, which records a send, asks for the form and keeps the driver's link live at least 30 days, making one with no trips where they have none; `read_driver_form_flag`, staff only. `driver_forms_state`, closed to the page, is every current form for a driver with `asked`, by a row of `driver_form_asks` or the form's `ask_everyone`, and `driver_forms_for`, which the link, the signing page and the Edge Function read, is the asked ones alone. A form waits for a driver until signed in its version, again once sent after the last signing, and again from 30 days before a yearly copy ends. The `driver-form` Edge Function (§10) files a signing |
| Document links | the `trip-document-link` Edge Function (§5), for the document link page; `get_trip_document` is staff only and nothing calls it |
| Tracking links | `trip_tracking_link`, staff only, for a trip's token; the `samsara-share` Edge Function (§11), for the customer's page |
| Website requests | the `quote-request` Edge Function (§6), for the company website's quote form; `quote_request_add`, which only the service role runs, is its one write |
| Samsara miles | the `samsara-miles` Edge Function (§7), for the Billing tab's Get from Samsara; it writes nothing |
| Samsara now | the `samsara-now` Edge Function (§8), for the board's line while a bus is out and the Live map; it writes nothing |
| Customers | `merge_customers(p_from, p_into)`, staff only, folds one customer into another in one transaction: its trips, with `customer` rewritten and a Customer line on each one's `trip_history`, its contacts, with `client` rewritten, its `company_documents`, its `customer_required_kinds` and the customers part of it move to `p_into`, which takes any of `part_of_id`, `qb_name`, `qb_id`, `usual_location_id`, `bill_to`, `usual_vehicle_type` and `notes` it has empty and the union of `usual_reqs`, and `p_from` is deleted; it answers how many trips, contacts, documents and parts moved. The Customers page's Merge calls it |
| Maintenance status | the `maintenance-status` Edge Function (§9), for a bar's details on the maintenance pages; it writes nothing |
| History | `record_trip_history`, which every trip entry is written through; `search_history` and `history_people`, the History page's read of trip and record entries together and its names; `get_trip_history`, which nothing calls. All staff only. `record_row_history` and `record_line_history` are the trigger functions, with `history_actor` and `history_text` under them, and nobody calls those four. |
| Vehicle types | `rename_vehicle_type`, staff only, which the Fleet page's Vehicle types list calls: it renames a type on `buses`, `trips`, `trip_assignments` and `customers`, and puts back the Buses done and Billing done the rename takes off |
| Team chat | `chat_people`, the staff who may open the Scheduler, whom a message can name; `chat_mark_read`; `set_rux_photo(path)`, Rux's picture, a path in `profile-photos` under Rux's own profile id. All staff only |
| Access, owner only, on the Account page | `is_owner`, `list_accounts`, `set_account_apps`; not callable without a log-in |

### Storage buckets

`trip-documents` (paths under the trip id), `driver-photos` and
`profile-photos`, with no size or file-type limit, and `company-documents`
(paths under the document id), 20 MB a file; only staff can upload, replace
or delete. All but `profile-photos` are private: staff pages read them through
ten-minute signed links, and the link pages reach a trip document through
`trip-document-link` (§5). `profile-photos` is public. `driver-forms` holds
the blank forms, PDFs only, 20 MB a file, staff only; the `driver-form` Edge
Function (§10) reads them.

### Realtime

The board subscribes three times: its `scheduler-board` channel to the
tables it, the to-do list, Trip prep and Waiting draw from, which hands
each change to all four, its `scheduler-to-do` channel to `to_dos`, and its
`scheduler-waiting` channel to `waiting_requests`. The Trips page,
which has no board, holds `scheduler-to-do-rows` to the trip tables the
to-do list reads, and a phone's To do page holds that one,
`scheduler-to-do` and `scheduler-waiting`. Every page with the team chat holds `scheduler-team-chat`
to `chat_messages` and `chat_reads`.

## 3. Table to screen

Which screen of this app reads and writes each table. Screens are named
as in `screen-inventory.md`.

| Table | Read by | Written by |
|---|---|---|
| `trips` | Schedule, Trips search, driver page | Trip editor; a save that changes billing also writes `confirmed`, `balance_paid` and `date_paid`, derived from the billing rows; Cancel writes `cancelled_at` and `cancellation_reason` |
| `trip_assignments` (with `active_roles`), `trip_drivers` | Schedule, Drivers, Fleet | Trip editor's Assign tab, which updates, inserts and deletes rows by id, and its Billing tab's Miles, which updates `trip_drivers.miles` and `trip_drivers.pay` and `trip_assignments.pickup_at`, `stop_arrivals`, `actual_yard_depart_at` and `actual_yard_return_at` by id, which `samsara-miles`'s nightly run also writes on the service role; the bar menu's Mark as back writes `actual_yard_return_at` and `yard_return_by` alone; a seat either tab or the bar gives another driver has its miles cleared; the bar menu's Assign driver, Change driver, Move to seat and Take off this seat and the phone sheet's Change driver, which change, add and delete one seat's `trip_drivers` row by id, write `active_roles` only to drop a status saved in it or to keep a seat on, and on Undo write back what a deleted row held, its `pay` and `miles` with it; the bus reassignment drag and the bar menu's Take off this vehicle write `trip_assignments.bus_id` and empty `pickup_at`, `stop_arrivals`, `actual_yard_depart_at`, `actual_yard_return_at` and `yard_return_by`, which were the old bus's and which the drag's Undo writes back, or the drag inserts the row when the bar is an empty slot; Cancel deletes the trip's rows, and their drivers with them, so they are free for other trips |
| `trip_stops` | Schedule, Trip editor Route tab, driver page | Trip editor Route tab: a leg's pickup, drop-off and return rows, added when missing |
| `buses`, `bus_out_of_service` | Schedule, Fleet, maintenance pages | Fleet editor |
| `bus_inspections`, `bus_maintenance_records`, `bus_service_rules` | Fleet editor's Maintenance tab | Fleet editor's Maintenance tab: Add inspection inserts an inspection and its defects, Add repair inserts a record, and Close sets a defect's `closed_on` |
| `drivers`, `driver_time_off`, `driver_kept_apart` | Schedule, Drivers | Driver editor |
| `driver_duty_days` | Hours-of-service record, trip editor's Billing tab Driver pay | `samsara-miles`'s nightly run, on the service role |
| `driver_kept_apart_allowed` | Schedule | Assign anyway, on the board or in the trip editor |
| `contacts` | Trip editor, Customers | Customer editor, trip editor |
| `customers` | Trip editor, Customers, Locations | Customers page, trip editor |
| `customer_required_kinds` | Customers page | Customers page, with the customer's Save |
| `trip_updates` | Schedule, trip editor | the trip's card; the update prompt from Save; Cancel |
| `trip_payments`, `trip_pos`, `trip_invoices` | Trip editor Billing | Trip editor |
| `trip_quote_lines` | Trip editor Billing, the customer quote on the Forms page | Trip editor, which writes `quoted_price` as the lines' sum |
| `trip_documents` + bucket | Trip editor Files, driver page, `share/document.html` | Trip editor Files, with its Move to another leg or route, and the bar menu's Itinerary with Upload beside it, each change with a `trip_history` entry |
| `company_documents` + bucket, `document_kinds` | Documents page | Documents page: an upload, a new copy, an edit of the facts, a delete, and the Kinds window |
| `trip_history` (RPC) | History page | every save in the trip editor |
| `record_history` (RPC) | History page | the database, on every change to a driver, a bus, a customer, a contact, a location or a partner |
| `trip_driver_statuses` (RPC) | Schedule, to do list, Drivers | driver page accepts and declines; the bar menu's answers |
| `driver_schedule_shares` (RPC) | Driver editor | Driver editor; the Forms tab's Send keeps a link live |
| `trip_tracking_links` (RPC), `trip_tracking_shares` | `share/track.html`, through `samsara-share` | the Contact list and the bar menu make a trip's link; `samsara-share` keeps and forgets a bus's Samsara link |
| `driver_forms`, `driver_form_asks`, `driver_form_sends`, `driver_form_signings` + bucket `driver-forms` | Drivers page Forms tab, a form's view, a driver's Documents tab, `share/driver.html`, `share/sign.html` | a form is set up by SQL; a driver's switch and Ask every driver; Send and Mark as read; a signing by the `driver-form` Edge Function |
| `settings` | Settings, trip editor defaults, the Billing tab's `billing-workflow-v1`, the Route tab's and Locations page's `yard-location-v1`, `geoapify-key-v1` and `route-times-v1` | Settings |

## 4. The Claude connector

`scheduler-connector`, one of the project's Edge Functions, source in
`scheduler/connector/`: `index.ts` serves the tools that `tools.ts`
registers, the file the team chat's assistant will register them from too. It serves MCP at
`/functions/v1/scheduler-connector`, which the Claude app speaks to a custom
connector, and it is deployed with Verify JWT off because it carries its own
check: `withOAuthProtectedResource` and `withSupabase({ auth: 'user' })` from
Supabase's middleware refuse a request with no token and answer the
unauthenticated one with the header that starts the sign-in. Every query runs
on the caller's own session, so the same rules apply to it as to a page.

Sign-in is Supabase's OAuth 2.1 server, whose consent screen is the site's
own page at `/oauth/consent/`; Supabase hosts none.

**The connector answers by the pages' own rules:** `connector/rules.ts` is the rule files joined by `scheduler/tools/build-connector-rules.mjs` at `npm run build`, which `check-connector.mjs` holds to the files as they are, and their days are the office's in America/Chicago though the function runs on UTC.

**Eleven tools read**, each on the tables above: `find_trips`, which also
matches the booking contact's name and email and the name or address of a stop other than the pickup, answers each trip's miles and price, and answers how many trips match beside the ones its limit lets through, saying so when it cut the list; `get_trip`, on `trips` with its
assignments, each vehicle with its full name and `equipment`, drivers, a covered vehicle's partner, price, confirmation, coach and driver, stops and quote lines, the Email thread link, its updates newest first, the passenger count, Quote sent and the three Done marks, the day a one-day leg's time past midnight falls on, `warnings`, each leg's
gaps as the Trip prep panel's `departures.js` reads them and a stop dated more than a day outside its leg, `to_do`, what `to-do.js` works out for the trip, neither for a placeholder or a cancelled trip, and `documents`, its `trip_documents` rows newest first; `read_trip_document`, which downloads one of those files from the `trip-documents` bucket as the caller and answers each page's text, drawn by `connector/pdf-text.ts` with `unpdf`, listing the pages with none and refusing a file that is not a PDF; `needs_attention`, every row `to-do.js` works out, each leg leaving on the days the office preps for, or a day asked, with its gaps, and the waiting-list rows whose buses are free now; `find_availability`, which
counts by `scheduler/availability.js`, the count the board's Waiting pane makes too, and answers the waiting-list rows whose days overlap the range, as `scheduler/waiting.js` reads them; it reads the trips with a leg running across a range, each leg on the days it takes by `late-return-v1` as the board counts them, and subtracts the buses and drivers on those legs,
then `bus_out_of_service` and `driver_time_off`, and lists `free_buses`, each free vehicle with its type and `equipment`, everything it has by the office's names from `leg-facts.js`'s `equipmentOf`, and each running trip
with the vehicles it needs and has, its needs its type and every vehicle need it asks for by name, and `customer_drives`, how many of them the customer drives, `spare_buses`, for each vehicle type the free ones left once the trips still waiting for one of that type, or of none named, have taken theirs, a placeholder taking none, `back_after_midnight`, for each route of a leg that took the day before and only reaches the yard on the morning of the first day asked, its buses and drivers with the time, and `leaves_that_night`, those of each route of a leg that takes the day after and leaves the yard on the evening of the last day asked, with the time, each route its own bus's timeline; `price_trip`, a trip not entered yet priced as the Billing tab would, by `connector/price.ts`: each place from `locations`, a customer's usual pickup or its latest trip's, or the address search, each drive by `places.js`, the price at each named rate by `quote-lines.js`, and what other trips to the same place were quoted; `find_contacts`; `list_buses`, each vehicle with its type, its full name by `vehicles.js`'s `name`, such as Coach 218, and its `equipment` as `free_buses` gives it; `list_drivers`; `recommend_drivers`, the free drivers for one leg's seat in the order an automatic pick takes them, by `scheduler/clashes.js`'s `rankDrivers` and `autoPicks` over what `readNearby` reads, and those it would not pick with what stands in their way, seating nobody; and `find_documents`, which reads the current rows of `company_documents`, keeps those holding every word asked for in their kind, holder, customer, driver, partner, file name or note, or in the name of a customer that is part of theirs, and answers each with the day it ends and a link to its file signed for ten minutes as the person asking.

The fields a draft may fill are mostly `trips` columns, but the route's four
are the Route tab's own names, because the tab writes `trip_stops` rather than
columns: `pickup_location`, `pickup_address`, `dropoff_location` and
`dropoff_address`.

**`draft_time_off` writes nothing:** it finds the driver by id or name and
returns a link to the board's time off dialog filled in, with the driver's
time off and trips already on those days, so only the person's Done saves.

**Two tools write, and neither writes a trip.** `draft_trip` and
`draft_trip_change` put a row in `trip_drafts` and return
`/scheduler/?draft=<id>`. A draft may fill only the trip fields the function
lists, `scheduler/draft-fields.js`, which the editor reads too: each field's kind of value, checked before a draft is parked, and the control it is typed into;
the panel's notice names any it cannot place. A draft's `stops` each carry their day and leave day, and on a change they replace the opened leg's stops after the editor asks; a change's `stop_changes` instead sets saved stops' times, days and waits by the ids `get_trip` answers, and never adds, removes or moves one, and a draft carries one or the other; a stop the opened leg does not list is named in the notice. A drafted bus count adds empty
vehicles on the Assign tab. `purchase_order` fills the Billing tile's purchase order with its number, else the one with none, else adds one, and the notice gives its amount against the quoted price when they differ; `contract` sets the Contract signed row with who signed as its note; each is marked to check, and a billing step the office's workflow leaves off is named in the notice. A deposit is not a field. The editor's Save stays the only writer of a trip.

**Four tools are the to do list's,** on `to_dos` and nothing else.
`list_to_dos` reads the stored rows, not the rows the scheduler works out
from the trips, which `needs_attention` and `get_trip` say. `add_to_do` adds a row as an
agent's, which the database makes Rux's with the signed-in person beside
it; given a thread's key it changes the open row for that thread instead of
adding a second, and only the parts the call gives. A row is written in four parts, its kind, one of the seven
names in the function's `TO_DO_KINDS`, who it is about, what to do, and its
detail, whose lines the function trims. `change_to_do` and `close_to_do` take only a row an agent
made, still open; a close names Rux and carries its reason. An owner is
given by a staff member's name.

**Three tools are the waiting list's,** on `waiting_requests` and nothing
else: `add_to_waiting_list` adds a row as an agent's, made Rux's, and
given a thread's key changes the open row for that thread instead of adding
a second; `change_waiting` changes an open row's fields, only those given;
`close_waiting` closes a row as booked, contacted or not-needed.

`scheduler/docs/working-from-claude.md` is how to use it.

## 5. The document link

`trip-document-link`, source in `scheduler/trip-document-link/`. A page without a log-in posts a
trip document's id to `/functions/v1/trip-document-link` and gets back a link to the file signed for
ten minutes, or 404 for an id with no file, or 410 once its trip is cancelled or two days past its
last day on the office's calendar, unless the caller is signed in as staff. It reads with the
service role, since the bucket is closed to all but staff, and it is deployed with Verify JWT off
because the publishable key is not a token; the document's id is its only secret, as it is on the
link pages. It answers the site's origin and the two local servers.

## 6. The website's quote requests

`quote-request`, source in `scheduler/quote-request/`, is the company
website's quote form's door to the scheduler. The form posts its fields, a
Turnstile token and a field only a bot fills to
`/functions/v1/quote-request`. The function checks the fields as the form does,
asks Cloudflare whether the token is good with its one secret,
`TURNSTILE_SECRET`, and refuses a fourth request from one address in an hour.
It then calls `quote_request_add` with the service role, which stores the
request and its New quote task together, and answers with the request's
number. It is deployed with Verify JWT off, as §5 is, and answers the site at
its GitHub address and at the company's, and the site's local server.
`scheduler/tools/check-quote-request.mjs` runs its rules against sample
requests.

## 7. Samsara miles

`samsara-miles`, source in `scheduler/samsara-miles/`, is the Billing tab's
Get from Samsara. It reads the trip with its legs and routes, as
`trip-shape.js` orders them, its stops and buses, and `drivers`, on
the caller's own session, so a caller who is not staff finds no trip and
Samsara is never asked. With `SAMSARA_API_TOKEN` it reads each bus's odometer
at the start and end of each leg the bus is on, and Samsara's own trips for
the bus, which name the driver logged in; it answers each bus's miles, or why
it has none, who drove it and how far on each leg and in all, matched as §8
matches drivers, and the farthest bus's total, each leg named by its old word
and, in `leg_id`, its id. A bus is the Samsara vehicle named with its number. A
bus on a leg is read from its own route's yard-out to its yard-back, widened by
two hours each side but never into the same bus's trip before or after. A bus
not in the yard by then is read on until it is back ten minutes, for 36 hours
past its planned yard-back at most, and one still out is not back yet; only a
route that ends at the yard, or a trip with no stops, is read on. Its
Samsara trips are added up against its odometer: more than 10 miles and 5
percent apart, or a drive cut at the window's end, is answered in the leg's
`check`, and the Billing tab says Check miles and fills none of that bus's. Without Read Vehicle
Trips nobody is known and the miles still come. Asked from the editor it
writes nothing; Save writes `trips.actual_miles` and each seat's
`trip_drivers.miles`. Each night at 10:30 UTC the database's `samsara-night`
schedule, through `pg_net`, asks it for the day before and that day with the
vault's `samsara_night_key` in `x-night-key`, which matches the function's
`SAMSARA_NIGHT_KEY`, and it saves each bus row's yard times and stop arrivals
on the service role. It also looks again at the bus rows with no return whose
legs ended in the three days before, and saves only what is blank on them. The
same run reads every active driver's Samsara duty
log across those days, from a day early, adds each driver's on-duty segments
by McAllen calendar day, and replaces those days' `driver_duty_days`, the
driver matched as §8 matches; a log that does not come leaves the saved days.
It is deployed with Verify JWT off, as §5 is.
`scheduler/tools/check-samsara-miles.mjs` runs it against sample trips.

## 8. Samsara now

`samsara-now`, source in `scheduler/samsara-now/`, feeds a bar's line while its bus is out, and the
Live map, asked once a minute while either is open. It reads `buses` and `drivers` on the caller's
session, so a caller who is not staff finds no fleet and Samsara is never asked. For each bus
Samsara names with its number it answers where it is; the engine, speed, place and heading, none
from a reading over fifteen minutes old but the engine's, kept while the GPS reports, with when the
engine came to its state; the fuel's percent and the engine's lamp, `stop` or `check`, with up to
three of its codes in words, from a second call because Samsara gives three readings a call; the
odometer in whole miles, the engine's reading else the GPS's, from a third; for a bus the
body's `paths` names, its path since the time given, a point a tenth of a mile, four days back at
most; and the drivers logged in: each one's duty, the least of their three clocks as hours left, and
who reports Driving duty, and how long each has been over their driving or cycle hours, with the key's Compliance permission, and the hours rules Samsara keeps each driver to, from its drivers list. Each bus has the inspections filed for it in Samsara in the last day, and any still unsafe from the last thirty, with the key's Read DVIRs permission, or null without it: pre-trip, post-trip or a mechanic's, when, safe, unsafe or resolved, the driver who signed it and how many defects it names. Each bus has its preventive maintenance as Samsara schedules it, overdue first, each item's title, the miles, engine hours or days to go and when it was last done, with the key's preventive maintenance permissions, or null without them. A driver whose app is not connected comes back with no duty. Yard move and Personal conveyance
remain distinct from On duty and Off duty. A resting driver has when the rest began, from a day of
duty logs, and one in the sleeper when that run began and the earlier sleeper period of two hours or
more it pairs with as a split, back to the last full eight hours; elapsed rest does not assert a reset of the clocks. Beside the buses it
answers every scheduler driver Samsara keeps a clock for, in a bus or not, the same way, for the
roster's line of what each driver is doing now. A Samsara driver is the scheduler's with
the same first and last name, unless two share it. It writes nothing, is deployed with Verify JWT
off as §5 is, and answers the site and the log-in preview.
`scheduler/tools/check-samsara-now.mjs` runs it against an invented fleet.

## 9. Maintenance status

`maintenance-status`, source in `scheduler/maintenance-status/`, says, for the bars and their details on the
maintenance pages, whether each bus on a leg now has not left, is on the road or is back, with when
it is expected in once its next stop is at the yard, the return or a drop-off there, and when it
came in, back being the board's own rule, `road.js`'s `homeOf`. It takes the link's token, finds it live in `maintenance_schedule_shares` and reads
`trips`, their legs, stops, assignments and drivers' ids, `drivers`' names, and the `settings` rows `geoapify-key-v1`,
`yard-location-v1`, `route-times-v1` and `late-return-v1` with the service role, as §5 does. Each
bus's readings and path are samsara-now's, asked as the board asks, with who is logged in, the
drivers' duties and the day's inspections, which that rule reads, and the drive home is
Geoapify's, chosen as `places.js` chooses and slowed by the office's percent. It answers only
`{ tripId, leg, legId, busId, state, back }` for each bus, the leg by its id and its old word, never a town, street, point, speed, fuel or driver, and one
answer serves every caller for a minute. A caller logged in as staff, checked with `is_staff()`, who
posts `bus`, `trip` and `leg` beside the token also gets `detail`: `url`, the bus's page in Samsara,
found by the number `buses` gives it, `place`, the town and state it is in on the road, and `next`, the stop it is at or goes to next, `{ name, town,
at, parked, arrives, leaves }`, by `live-trip.js`'s rule; the link alone is never given it. `road.ts` and `samsara.ts` are built from `trip-shape.js`,
`past-midnight.js`, `week.js`, `road.js`, `live-trip.js` and samsara-now's `handler.ts` by
`scheduler/tools/build-maintenance-road.mjs`, so a change to any of them is deployed again with
it. It writes nothing, is deployed with Verify JWT off as §5 is, and answers the site and the log-in
preview. `scheduler/tools/check-maintenance-status.mjs` runs it against an invented day trip.

## 10. Driver forms

`driver-form`, source in `scheduler/driver-form/`, files a form a driver signs on
`share/sign.html`. The page posts the link's token, the form's id, the answers and the drawn
signature as a PNG. With the service role it finds the link live through `driver_share_by_token`,
the form waiting for that driver through `driver_forms_for`, and checks every answer the form's
fields ask for, answering 422 with the fields to fix. It then writes the answers, the day and the
signature onto the blank from bucket `driver-forms` with pdf-lib in `pdf.ts`, which takes off the
blank's own fillable fields so the copy is fixed, and carries a box's answer its height cannot hold
onto pages added at the end, so no answer is cut short. It files the PDF in
`company-documents` as a `company_documents` row of the form's kind with the driver, ending a year
on for a yearly form, and records the signing in `driver_form_signings` with the caller's IP
address and browser. It is deployed with Verify JWT off, as §5 is, and answers the site and the
log-in preview. `scheduler/tools/check-driver-form.mjs` runs it against an invented form.

## 11. Samsara share

`samsara-share`, source in `scheduler/samsara-share/`, answers the customer's tracking page,
`share/track.html`, which sends its trip's token with no log-in. It finds the trip in
`trip_tracking_links` and reads it with the service role. With no bus out it answers when
the map starts, as the next one leaves, and after the last, or on a cancelled trip,
that it has ended; a bus's yard-out and yard-back are its own route's and are read as `samsara-miles` reads them, in
`miles.ts`, that function's handler as `scheduler/tools/build-samsara-share.mjs` copies it. While a
bus is out, to three hours after its yard-back or to its next trip, whichever is sooner, it answers it and every other of the company's then out with
Samsara's live sharing link of the vehicle, named for it by type and number, as Coach 218, and ending when the bus's
showing does, a week on at most. A link is made on the first visit and kept in
`trip_tracking_shares`, so a later visit gets the same one; a kept link whose bus is no longer out on
the leg, or whose trip is cancelled, is ended in Samsara and forgotten. It finds a vehicle with the
read-only `SAMSARA_API_TOKEN` and makes and ends links with `SAMSARA_SHARE_TOKEN`, a key with
Samsara's Write Live Sharing Links permission alone; without both it answers `no-key`, and a refused
link `no-permission`. It is deployed with Verify JWT off, as §5 is, and answers the site and its two
previews. `scheduler/tools/check-samsara-share.mjs` runs it against an invented trip.

## 12. QuickBooks

`quickbooks`, source in `scheduler/quickbooks/`, is the Scheduler's one door
to QuickBooks Online, and keeps a company's connection, for the Settings
page's QuickBooks tile. A staff caller, checked on their own log-in with
`is_staff()`, posts an action: `status` answers each connected company's name,
asked of QuickBooks, whether it is the practice company, and the day it must
be allowed again by; `connect` answers Intuit's address to send the browser
to, for the accounting scope, with a state naming the caller and the page,
signed with the app's secret and good for ten minutes; `options` answers a
connected company's active items and the text custom fields its invoices
use, the three older ones turned on in its preferences and, since Intuit lists
its newer Custom fields only to apps it approves, each newer one carrying a
value on one of its latest 200 invoices, with the choice `quickbooks-invoice-v1` makes of them as
`invoice.ts`'s `choiceOf` fills it in; `disconnect` tells
Intuit to take the key back and removes the row. Intuit sends the browser to
`/functions/v1/quickbooks/callback`, the redirect address the Intuit app
lists, which trades the code for keys, saves the `quickbooks_connections` row
on the service role and sends the browser back to Settings with
`?quickbooks=` and what came of it. Every other call asks `accessFor` for a
key, which renews one ending within five minutes and saves Intuit's new
refresh key each time. `QUICKBOOKS_CLIENT_ID` and `QUICKBOOKS_CLIENT_SECRET`
are the app's, and `QUICKBOOKS_ENVIRONMENT` is `production` for its real keys
and anything else for its development keys; without the first two it answers
`no-key`. It is deployed with Verify JWT off, as §5 is, because Intuit's
callback carries no log-in, and answers the site and its log-in preview.
`invoice.ts` makes a trip's invoice from the printed quote's lines, which
`rules.ts` joins from the pages' rule files, on the company's chosen items
with the PO and the booking contact's name, phone and email in their chosen
printable custom fields, and holds back a trip whose customer has no
`qb_id`, whose line has no item chosen, with no price, or whose PO is longer
than the field keeps, 31 characters in an older one and 1,000 in a newer one;
no action sends one yet.
`scheduler/tools/check-quickbooks.mjs` runs it against a stand-in Intuit.

## 13. Trip file reader

`trip-file-reader`, source in `scheduler/trip-file-reader/`, keeps the
Claude API keys that turn on reading a trip's files, a company paper or a
quote request, for the Settings page's Claude tile. A staff caller, checked on their own log-in with
`my_staff_profile()`, posts an action with a `scope` of `me` or `company`:
`status` answers which of the company's key and the caller's own are linked,
each by its last four characters, who linked it and when, and its `credit`
`{ amount, since, left }` or null, never the key; `link`, which may carry a
typed `credit` in dollars, asks the Claude API for `claude-opus-5-5` with the key, which costs
nothing, and keeps it in `claude_connections` in place of the one for that
scope only when the API takes it, else answers `refused`, `no-model`,
`key-shape` or `unavailable`; `credit` sets or clears a linked key's credit
from now on; `remove` takes the key for that scope away; and
`read` takes a `trip_documents` id, fetches the file as the caller, and sends
a PO, an itinerary, a contract, an invoice or a payment to the Claude API with the caller's own key or else the
company's, in a fixed answer shape for each with the API's own fallback
model. A PO answers its `purchase_order` `{ ref, date, amount }`, the
`customer` it is made out to and `notes`; an itinerary answers `fields` in a
draft's shape (`departure_time`, `spot_time`, `return_time`, `passengers`,
`trip_contacts`, `stops`, each stop with `arrive_estimated` or
`leave_estimated` where the paper marks that time an estimate), its first
`day`, the `pickup` and the `end` where the group is let off elsewhere, each
`{ name, address }`, `loads`, when the group loads at a stop, each `{ place,
day, time }`, `estimated`, which of `departure_time` and `return_time` the
paper marks an estimate, and `notes`; a
contract answers whether it is `signed`, its `contract` `{ signed_on,
signed_by }` when it is, the trip's first `day` and `total` it agrees to, and
`notes`; an invoice answers its `invoice` `{ number, date, amount }`, the
`customer` it bills, the `payments` it shows received, each `{ method, amount, date, ref }`, and `notes`; a payment, a check, a receipt or a remittance, answers its one payment in `payments`, its `payer` and `notes`. `read-paper` takes a file the Documents page's form has picked and
not saved, as base64 in the body, a PDF up to 32 MB or a JPEG or PNG up to
5 MB, with the `paper` it is: a `certificate`, sent with the names of its
kind's `parts`, answers its `holder`, the `insured` and each of those parts
it shows as `{ name, ends_on }`; a `medical` card its driver's `name` and
`ends_on`; and a `licence` its `name`, `ends_on`, `number`, `state`, `class`
and `endorsements`; each with `notes`. `read-request` takes a customer's
quote request pasted into a new trip, its `text` up to 20,000 characters, a
screenshot or PDF of it as `read-paper` takes one, or both, with the page's
`today` to read a day like "next Friday" against, and answers `fields` a
website request's Start trip would give a draft (customer, booking contact,
type, dates, times, pickup, destination, a one-way trip's drop-off, `stops`,
`passengers`, `bus_count`, `req_ada`) and `notes` of what to ask the customer
and what else it asks for, a budget among them; it never answers a price.
Each part is null or left out where the paper does not say. It answers
`no-key`, `kind`, `empty`,
`not-pdf`, `too-big`, `key-refused`, `no-credit`, `declined`, `unreadable` or
`unavailable`. Every reading the API answered writes what it cost to `claude_spend`, from the tokens it reports and the answering model's price, and a write that fails never loses the reading; it writes nothing else. Any staff account can link or remove the
company's key; a person's own is seen and removed only by them, and a
reading uses it before the company's. It is
deployed with Verify JWT off, as §5 is, and answers the site and its log-in
preview. `scheduler/tools/check-trip-file-reader.mjs` runs it against a
stand-in table and Claude API.

## 14. Rux in the team chat

`scheduler-chat`, source in `scheduler/chat/`, answers a team chat message
marked `to_rux`. A staff caller, checked on their own log-in with
`my_staff_profile()`, posts `{ message }`, the id of their own unanswered
message to Rux; it answers `log-in`, `not-staff`, `message`, `not-yours`,
`answered` or `no-key` otherwise. It asks `claude-opus-5-5`, under the
office's rules that `npm run build` copies from the trips skill's `rules.md`
into `scheduler/chat/office-rules.ts`, with the question and the caller's last three exchanges with Rux, through the
connector's readers and its three drafts (§5), each run on a client with the
caller's own log-in, and three tools of its own that put links, a task to add
or a reply to copy on the answer. The answer is posted as Rux's message, at
most 2,000 characters, with `reply_to`, `links` and `actions` that only the
service role may write; `actions` holds buttons of `type` `open`, a link into
the scheduler, `task` or `copy`. When Claude refuses the key, has no credit,
declines or cannot be reached, Rux's message says so and the answer is that
`error`. It pays as `trip-file-reader` does, the caller's own key before the
company's, and writes each answer's cost to `claude_spend` as `answer`. It is
deployed with Verify JWT off, as §5 is, and answers the site and its log-in
preview. `scheduler/tools/check-chat.mjs` runs it against a stand-in database
and Claude.
