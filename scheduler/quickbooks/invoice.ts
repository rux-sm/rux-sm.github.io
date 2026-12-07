// A trip as a QuickBooks Online invoice, with no imports, so it runs the same
// in the Edge runtime and under Node, where scheduler/tools/check-quickbooks.mjs
// hands it invented trips. Its lines are the printed quote's, from
// `saved-quote.js` in `rules.ts`, which this is handed, so the paper the
// customer signed and the invoice they are billed name the same lines in the
// same words.
//
// A TRIP IS HELD BACK, NEVER GUESSED: a customer not linked to a QuickBooks
// customer, a line whose kind has no QuickBooks item, as an Other line has
// none, or no price. `invoiceOf` says which.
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
//
// QuickBooks numbers the invoice, and the trip's number is its private note.

// Each kind of quote line and the QuickBooks item the office's invoices post
// it to, by name, until the Settings page lets a company pick its own.
export const ITEM_NAMES: Record<string, string> = {
  rental: 'Bus Rental',
  second_driver: "Addt'l Driver",
  relief: "Addt'l Driver",
  hotel: 'Hotel',
  discount: 'Deductions',
}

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
  customers?: { name?: string | null; qb_id?: string | null } | null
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

// `items` is each QuickBooks item's id by its name; `on` the invoice's day.
export function invoiceOf(trip: Trip, quote: SavedQuote, items: Record<string, string>, on: string): Built {
  const name = String(trip.customers?.name || trip.customer || '').trim()
  const customer = String(trip.customers?.qb_id || '')
  if (!customer) return { held: `${name || 'Its customer'} isn't linked to a QuickBooks customer` }

  const lines: Line[] = []
  for (const l of quote.lines(trip)) {
    const itemName = ITEM_NAMES[l.kind]
    if (!itemName) return { held: `its line "${l.item || 'Other'}" has no QuickBooks item` }
    const itemId = items[itemName]
    if (!itemId) return { held: `QuickBooks has no item named ${itemName}` }
    if (l.total == null) return { held: 'it has no price' }
    const even = l.qty != null && l.cost != null && cents(l.qty * l.cost) === cents(l.total)
    lines.push({
      kind: l.kind,
      item: itemName,
      itemId,
      desc: String(l.desc ?? '').trim().slice(0, DESCRIPTION_MAX),
      qty: even ? l.qty : null,
      rate: even ? l.cost : null,
      amount: cents(l.total) / 100,
    })
  }
  const total = cents(lines.reduce((s, l) => s + l.amount, 0)) / 100
  if (!lines.length || !total) return { held: 'it has no price' }

  return {
    lines,
    total,
    invoice: {
      CustomerRef: { value: customer },
      TxnDate: on,
      PrivateNote: `Trip ${trip.trip_ref ?? ''}`.trim(),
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
