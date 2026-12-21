---
type: plan
---

# Plan: a customer is who pays

## Goal

A customer is the office's name for it, the QuickBooks customer it is
linked to, whose full name and bill address the invoice carries, its main
contact, and the district it belongs to where it has one. The person who books is a contact, whose name, phone and email go on
each trip and invoice. The Customers list shows each customer's name, bill address and QuickBooks
name, with each district holding its schools, at a width the eye can
follow.

## Decisions

- **Two names, one typed.** Name is the office's everyday name, such as
  Hidalgo ISD, and is typed here. QuickBooks name is the linked customer's
  full name, such as Hidalgo Independent School District, read from
  QuickBooks and never typed, because the link is QuickBooks' customer id,
  `customers.qb_id`, as
  [scheduler-quickbooks-online.md](scheduler-quickbooks-online.md) decides;
  a name read from the link cannot drift from it. Until then the typed
  `qb_name` stands in for it. A group someone else pays for links to the
  payer's QuickBooks customer, as three casino groups link to one resort
  today, so no Paid by field is needed. QuickBooks' own typos are fixed
  there.
- **A QuickBooks column says the link:** a checkmark and Linked, with
  QuickBooks' name beside it when it differs from the scheduler's, or Not
  linked with Link and Add to QuickBooks. Until the books are on QuickBooks
  Online it reads `qb_name`: green with the name, yellow when QuickBooks'
  customer list lacks it, and red with none.
- **The bill address is the customer's own field, always filled.** A pickup
  is where the bus goes and a bill goes where the payer reads its mail, so
  the address no longer comes from the usual pickup. `bill_to` becomes that
  field; a customer with none takes its usual pickup's address once, and the
  15 with neither are filled by rux from QuickBooks or the last invoice.
- **A third party has no usual pickup.** A broker or tour company, such as
  Bus Bank, books for a school and its bus never goes to the broker's
  office, so that office is its bill address alone and a new trip for it
  takes no pickup.
- **Part of stays,** because it groups a district's schools on the list and
  a certificate written to a district covers them.
- **Usual pickup, Driver forms and Notes stay as optional extras;** Usual
  needs and Usual bus type go, because no customer has ever used them.
- **Contacts keep name, phone, email and title,** and link to their customer
  as today; a customer's page lists them and holds none of their details.
- **The list's columns are Name, Bill address and QuickBooks name,** what
  an invoice needs, so a gap in any of them shows at a glance: a missing
  bill address in the warning colour, and Not linked with Link and Add to
  QuickBooks. Usual pickup and Contacts leave the list.
- **A district is one row that opens to its schools,** Carbon's expandable
  row; a school is never a row of
  its own at the top level.
- **Show is All, Not in QuickBooks and Bill address to fix,** each with its
  count, as Contacts' Phone to fix is, and the search also matches a
  contact's name, phone and email, so a booker finds their customer.
- **Main contact is a field,** picked from the customer's own contacts,
  the person the office calls first, such as a district's transportation
  coordinator. It is the scheduler's alone: QuickBooks' customer keeps no contact, since the
  booker goes on each invoice.
- **Every list page spans the middle 12 of the 16 grid columns from lg up,**
  centred, about 1,200 px on a wide screen, and the full width below lg,
  because past that a row is too long for the eye to carry a name across to
  its last column. Contacts, Drivers, Partners, Locations and Fleet change
  with Customers, so the lists stay alike.

## Questions

- Where do the 10 missing QuickBooks names come from: the Online company's
  Customer Contact List, matched by a session for rux to approve, or rux
  typing them on the Customers page as trips come up?
- Which address bills the 8 whose usual pickup and QuickBooks' bill address
  differ: Donna North, Flour Bluff, IDEA Riverview, IDEA San Juan, Marine
  Military Academy, Oratory Academy, Ringgold and Roma?

## Tasks

- [ ] Migration: `main_contact_id` to `contacts`, `bill_to` filled from the
      usual pickup where empty, `usual_reqs` and `usual_vehicle_type`
      dropped.
- [ ] Every reader of `usual_reqs` and `usual_vehicle_type`: the trip
      editor's customer pick and the connector.
- [ ] The customer form: Name, QuickBooks name (read only, with Link), Main
      contact, Bill address, Part of, then Usual pickup, Driver forms and
      Notes.
- [ ] The list's QuickBooks column read from `qb_id`, with Link and Add to
      QuickBooks, once the QuickBooks Online link exists.
- [ ] `scheduler/docs/screen-inventory.md`, `scheduler/docs/database-inventory.md`
      and `scheduler/customers.js`'s header, for the form and the migration.
- [ ] Delete `docs/plans/scheduler-customers-and-locations.md`, whose last
      task, picking usual pickups, this plan replaces with bill addresses.
