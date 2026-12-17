// A trip as a QuickBooks Online invoice, with no imports, so it runs the same
// in the Edge runtime and under Node, where scheduler/tools/check-quickbooks.mjs
// hands it invented trips. Its lines are the printed quote's, from
// `saved-quote.js` in `rules.ts`, which this is handed, so the paper the
// customer signed and the invoice they are billed name the same lines in the
// same words.
//
// THE COMPANY'S CHOICE is which of its QuickBooks items each kind of line
// posts to, and which of its custom fields holds the PO number, kept in the
// `quickbooks-invoice-v1` settings row for the QuickBooks company it was made
// in. `choiceOf` fills what the row leaves open from the company's own lists:
// an item by the office's name for it, and the first custom field it has.
//
// A TRIP IS HELD BACK, NEVER GUESSED: a customer not linked to a QuickBooks
// customer, a line whose kind has no item chosen, as an Other line never
// has, no price, or a PO number longer than the custom field keeps.
// `invoiceOf` says which.
//
// WHAT QUICKBOOKS DOES WITH A LINE, as its practice company showed:
//
//   An amount that is not its quantity times its rate is refused, and a rate
//   it is handed is kept to seven places and printed so, as 1,666.6666667. So
//   a line goes with its quantity and rate when they make its amount to the
//   cent, as every saved quote line does, and else with its amount alone,
//   which prints no quantity or rate; its words still name the buses.
//   A description keeps its line breaks, and keeps 4,000 characters.
//   A discount is a line of its own with a negative amount, as the office's
//   Deductions item posts it.
//   A line names no tax: QuickBooks gives each the tax code of its item, and
//   the office's items carry none.
//   A custom field refuses a value longer than it keeps: 31 characters in
//   one of the three older fields, which takes a value by its number whether
//   or not the company has turned it on, and 1,000 in one from the newer
//   Custom fields list, which takes one by the id an invoice shows it by.
//
// QuickBooks numbers the invoice, and the trip's number is its private note.

// The choices a company makes, each the kinds of quote line it covers and
// the office's own item for it, found by name until a company picks another.
export const CHOICES: { key: string; label: string; kinds: string[]; name: string }[] = [
  { key: 'rental', label: 'Vehicle rental', kinds: ['rental'], name: 'Bus Rental' },
  { key: 'driver', label: 'Additional driver', kinds: ['second_driver', 'relief'], name: "Addt'l Driver" },
  { key: 'hotel', label: 'Hotel', kinds: ['hotel'], name: 'Hotel' },
  { key: 'discount', label: 'Discount', kinds: ['discount'], name: 'Deductions' },
  { key: 'card_fee', label: 'Card fee', kinds: ['card_fee'], name: 'Credit Card Fee' },
]

// The most of a line's description QuickBooks keeps.
export const DESCRIPTION_MAX = 4000

export type QuoteLine = {
  kind: string
  item: string
  desc: string
  qty: number | null
  cost: number | null
  total: number | null
}

export type SavedQuote = { lines(trip: unknown): QuoteLine[] }

export type Trip = {
  trip_ref?: string | number | null
  customer?: string | null
  po_ref?: string | null
  booking_contact_name?: string | null
  booking_contact_phone?: string | null
  booking_contact_email?: string | null
  customers?: { name?: string | null; qb_id?: string | null } | null
}

// A QuickBooks item and a custom field, as the company lists them; `max` is
// the most characters the field keeps.
export type Item = { id: string; name: string }
export type Field = { id: string; name: string; max: number }

// What the `quickbooks-invoice-v1` row keeps: the company it was made in, an
// item id for each choice, and custom fields for the PO and booking contact,
// '' for none.
export type Saved = { realm?: string | null; items?: Record<string, string | null>; po_field?: string | null; contact_field?: string | null }

// The company's choice: an item for each choice key, or null, and the PO's field.
export type Choice = { items: Record<string, Item | null>; poField: Field | null; contactField: Field | null }

// The field a company that has chosen none gets, by its name: one named for a
// PO or for the booking contact, and no other, so a PO never fills a field
// meant for something else.
const PO_NAME = /^\s*(p\.?\s*o\.?|purchase\s+order)\s*(#|no\.?|number)?\s*$/i
const CONTACT_NAME = /^\s*(booking\s+)?contact\s*$/i

// The row's choices for this company, each one it leaves open, or that
// names an item or field the company no longer has, filled by name.
export function choiceOf(saved: Saved | null, realm: string, items: Item[], fields: Field[]): Choice {
  const mine = saved?.realm === realm ? saved : null
  const byId = new Map(items.map(i => [i.id, i]))
  const byName = new Map(items.map(i => [i.name.toLowerCase(), i]))
  const chosen: Record<string, Item | null> = {}
  for (const c of CHOICES) {
    const id = mine?.items?.[c.key]
    chosen[c.key] = id ? byId.get(id) ?? null : id === '' ? null : byName.get(c.name.toLowerCase()) ?? null
  }
  const field = mine && 'po_field' in mine ? mine.po_field : undefined
  const poField = field === '' ? null : fields.find(f => f.id === field) ?? (field ? null : fields.find(f => PO_NAME.test(f.name)) ?? null)
  const contact = mine && 'contact_field' in mine ? mine.contact_field : undefined
  const contactField = contact === '' ? null
    : fields.find(f => f.id === contact) ?? (contact ? null : fields.find(f => CONTACT_NAME.test(f.name)) ?? null)
  return { items: chosen, poField, contactField }
}

export type Line = {
  kind: string
  item: string
  itemId: string
  desc: string
  qty: number | null
  rate: number | null
  amount: number
}

export type Built =
  | { held: string }
  | { invoice: Record<string, unknown>; lines: Line[]; total: number }

const cents = (n: number) => Math.round(n * 100)

// `on` is the invoice's day.
export function invoiceOf(trip: Trip, quote: SavedQuote, choice: Choice, on: string): Built {
  const name = String(trip.customers?.name || trip.customer || '').trim()
  const customer = String(trip.customers?.qb_id || '')
  if (!customer) return { held: `${name || 'Its customer'} isn't linked to a QuickBooks customer` }
  const po = String(trip.po_ref ?? '').trim()
  if (po && choice.poField && po.length > choice.poField.max) {
    return { held: `its PO number is longer than the ${choice.poField.max} characters QuickBooks keeps` }
  }

  const lines: Line[] = []
  for (const l of quote.lines(trip)) {
    const c = CHOICES.find(x => x.kinds.includes(l.kind))
    if (!c) return { held: `its line "${l.item || 'Other'}" has no QuickBooks item` }
    const item = choice.items[c.key]
    if (!item) return { held: `no QuickBooks item is chosen for ${c.label.toLowerCase()} lines` }
    if (l.total == null) return { held: 'it has no price' }
    const even = l.qty != null && l.cost != null && cents(l.qty * l.cost) === cents(l.total)
    lines.push({
      kind: l.kind,
      item: item.name,
      itemId: item.id,
      desc: String(l.desc ?? '').trim().slice(0, DESCRIPTION_MAX),
      qty: even ? l.qty : null,
      rate: even ? l.cost : null,
      amount: cents(l.total) / 100,
    })
  }
  const total = cents(lines.reduce((s, l) => s + l.amount, 0)) / 100
  if (!lines.length || !total) return { held: 'it has no price' }

  const contact = [trip.booking_contact_name, trip.booking_contact_phone, trip.booking_contact_email]
    .map(value => String(value ?? '').trim()).filter(Boolean).join('\n')
  if (contact && choice.contactField && contact.length > choice.contactField.max) {
    return { held: `the booking contact is longer than the ${choice.contactField.max} characters QuickBooks keeps` }
  }
  const customFields = [
    ...(po && choice.poField ? [{ DefinitionId: choice.poField.id, Type: 'StringType', StringValue: po }] : []),
    ...(contact && choice.contactField ? [{ DefinitionId: choice.contactField.id, Type: 'StringType', StringValue: contact }] : []),
  ]

  return {
    lines,
    total,
    invoice: {
      CustomerRef: { value: customer },
      TxnDate: on,
      PrivateNote: `Trip ${trip.trip_ref ?? ''}`.trim(),
      ...(customFields.length ? { CustomField: customFields } : {}),
      Line: lines.map(l => ({
        DetailType: 'SalesItemLineDetail',
        Amount: l.amount,
        Description: l.desc,
        SalesItemLineDetail: {
          ItemRef: { value: l.itemId },
          ...(l.qty == null ? {} : { Qty: l.qty, UnitPrice: l.rate }),
        },
      })),
    },
  }
}
