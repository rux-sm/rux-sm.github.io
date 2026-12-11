// What `quickbooks` answers, with no imports, so it runs the same in the Edge
// runtime and under Node, where scheduler/tools/check-quickbooks.mjs sends it
// a stand-in Intuit. It is the Scheduler's one door to QuickBooks Online, and
// it keeps the connection: a staff member connects a QuickBooks company from
// the Settings page, Intuit sends them back to `callback`, and every later
// call asks `accessFor` for a key, which renews it when it is old.
//
// THE CONNECTION'S KEYS live in `quickbooks_connections`, a row for each
// QuickBooks company, which no account can read; only the service role writes
// it. Intuit's refresh key changes about once a day and every renewal answers
// a new one, so each answer is saved whole, and a refresh key Intuit no longer
// takes means the company has to be allowed again.
//
// THE STATE sent through Intuit is the caller's id, the page's origin and an
// end ten minutes on, signed with the app's secret, so a callback carries back
// only what this function wrote, and no table holds a half-made connection.
//
// PRACTICE OR REAL is the app's keys': development keys reach only Intuit's
// practice companies, and a connection made with them is marked practice, so
// nothing later writes a trip from it.
//
// THE COMPANY'S LISTS, its active items and the custom fields its invoices
// use, are `options`, with the choice the Settings page shows:
// the `quickbooks-invoice-v1` row filled in by `invoice.ts`'s `choiceOf`,
// which deps hands in so this file keeps no imports.
//
// A TRIP'S INVOICE is `preview`, what Create would send, and `create`, which
// sends it. Both go to the one real company connected, or with none to the
// practice company. Against the practice company Create makes the invoice
// there and writes nothing on the trip, and the trip's customer is found by
// its name, since `customers.qb_id` names the real company's customer.
// Against the real one, the `trip_invoices` row is saved with `sending_at`
// before QuickBooks is asked, and its id is Intuit's `requestid`, so a press
// that is repeated, or comes back to a row left sending, answers the invoice
// already made; then the row takes QuickBooks' id, number, total and day,
// QuickBooks' PDF is filed on the trip as its Invoice, and the trip's
// history says so. Every trip read and write is on the caller's own log-in.
//
// WHAT COMES BACK is `refresh`: the trip's invoice as QuickBooks holds it now,
// and each payment received against it, a `trip_payments` row with `qb_id`
// for that invoice's share, its day, its method and its check number. A row
// read before whose payment is gone goes. Then the trip's `confirmed`,
// `balance_paid` and `date_paid` follow its rows by `billing.js`, as an editor
// Save derives them, since no Save happens when a payment comes. Against the
// practice company the invoice is the latest whose note is the trip's number,
// and what would change is answered, never written. It is asked three ways:
// by the Billing tab as a trip opens, by QuickBooks' own message the moment
// an invoice or payment changes, at this function's `/webhook`, and by a
// nightly run that asks for everything changed in the day, in case a message
// never came. The last two carry no log-in and write on the service role.

export const SCOPE = 'com.intuit.quickbooks.accounting'
export const AUTHORIZE = 'https://appcenter.intuit.com/connect/oauth2'
export const TOKENS = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer'
export const REVOKE = 'https://developer.api.intuit.com/v2/oauth2/tokens/revoke'
export const API = {
  practice: 'https://sandbox-quickbooks.api.intuit.com',
  real: 'https://quickbooks.api.intuit.com',
}
// The lowest minor version Intuit still answers.
export const MINOR_VERSION = '75'

const STATE_MS = 10 * 60_000
// An access key is renewed this long before Intuit says it ends.
const EARLY_MS = 5 * 60_000

// The pages that ask: the site, and its log-in preview.
export const ORIGINS = new Set([
  'https://ruxio.net',
  'https://rux-sm.github.io',
  'http://localhost:8641',
])
const HOME = 'https://ruxio.net'
const REALM = /^\d{1,30}$/

export type Connection = {
  realm_id: string
  practice: boolean
  refresh_token: string
  refresh_expires_at: string
  access_token: string | null
  access_expires_at: string | null
  connected_by: string | null
  connected_at: string
  updated_at: string
}

export type Config = {
  clientId: string
  clientSecret: string
  redirectUri: string
  practice: boolean
  // Sandbox readback stays inert unless this explicit development switch is on.
  practiceSync: boolean
  // The Intuit app's webhook verifier token, which signs QuickBooks' messages.
  webhookToken: string
  // The nightly run's shared key.
  nightKey: string
}

export type Deps = {
  config: Config
  now(): number
  // The caller's account id when it is staff, or null.
  staff(): Promise<string | null>
  connections(): Promise<Connection[]>
  connection(realm: string): Promise<Connection | null>
  save(row: Connection): Promise<void>
  remove(realm: string): Promise<void>
  // The `quickbooks-invoice-v1` settings row, on the caller's session, or null.
  saved(): Promise<Saved | null>
  // invoice.ts's.
  choices: { key: string; label: string }[]
  choiceOf(saved: Saved | null, realm: string, items: Item[], fields: Field[]): Choice
  // invoice.ts's, with the quote's lines from rules.ts.
  invoiceOf(trip: TripRow, choice: Choice, on: string): Built
  // The trip with what its invoice is made from, on the caller's log-in, or null.
  trip(id: string): Promise<TripRow | null>
  // A practice invoice's private note names the Scheduler trip reference.
  tripByRef(ref: string): Promise<TripRow | null>
  // Inserts the trip's invoice row as sending and answers its id.
  startInvoice(tripId: string, position: number, at: string): Promise<string>
  // Moves a trip's old invoice columns into a history row before Online links a new invoice.
  storeLegacyInvoice(tripId: string, position: number, row: Pick<InvoiceRow, 'number' | 'amount' | 'date'>): Promise<string>
  // Fills the row in from QuickBooks' invoice, or takes back a row QuickBooks refused.
  finishInvoice(id: string, row: Partial<InvoiceRow>): Promise<void>
  dropInvoice(id: string): Promise<void>
  // Files QuickBooks' PDF on the trip as its Invoice, and answers the file's name.
  fileInvoice(trip: TripRow, pdf: Uint8Array, qbId: string): Promise<string>
  // Writes the trip's QuickBooks payments: new rows, changed rows by id, and rows whose payment is gone.
  writePayments(tripId: string, inserts: PaymentRow[], updates: { id: string; row: PaymentRow }[], deletes: string[]): Promise<void>
  // Writes the trip's derived billing columns.
  updateTrip(id: string, patch: Record<string, unknown>): Promise<void>
  // `billing.js`'s, from rules.ts, and the `billing-workflow-v1` row it is set from.
  billing: { setWorkflow(value: unknown): void; of(trip: unknown): { rung: string; price: number; paid: number; approved: boolean }; confirmsTrip(rung: string, approved?: boolean): boolean }
  workflow(): Promise<unknown>
  // The trips whose invoice is one of `invoices`, or that hold a payment read from one of `payments`.
  tripsTouched(invoices: string[], payments: string[]): Promise<string[]>
  // These deps on the service role, for QuickBooks' messages and the nightly run, which carry no log-in.
  unattended: Deps
  // Keeps the function running for work done after its answer.
  later(work: Promise<unknown>): void
  // A `record_trip_history` entry.
  history(trip: TripRow, changes: { field: string; label: string; before: unknown; after: unknown }[], metadata: Record<string, unknown>): Promise<void>
  // Intuit's, and only Intuit's.
  fetch(url: string, init: RequestInit): Promise<Response>
}

export type InvoiceRow = {
  id: string
  position: number | null
  number: string | null
  amount: number | null
  date: string | null
  qb_id: string | null
  qb_status?: 'active' | 'voided' | 'deleted' | null
  sending_at: string | null
}

// A payment as `trip_payments` keeps one read from QuickBooks.
export type PaymentRow = { qb_id: string; amount: number; date: string | null; method: string | null; ref: string | null; position?: number }

export type TripRow = {
  id: string
  trip_ref?: string | number | null
  customer?: string | null
  confirmed?: boolean | null
  cancelled_at?: string | null
  invoiced?: boolean | null
  invoice_number?: string | null
  customers?: { name?: string | null; qb_id?: string | null } | null
  trip_invoices?: InvoiceRow[]
  trip_payments?: (Partial<PaymentRow> & { id: string; position?: number | null; qb_id?: string | null })[]
  trip_documents?: { label?: string | null; file_path?: string | null }[]
  [key: string]: unknown
}

type Line = { item: string; desc: string; qty: number | null; rate: number | null; amount: number }
type Built = { held: string } | { invoice: Record<string, unknown>; lines: Line[]; total: number }

type State = { u: string; o: string; e: number; n: string }

type Item = { id: string; name: string }
type Field = { id: string; name: string; max: number }
type Saved = { realm?: string | null; items?: Record<string, string | null>; po_field?: string | null; contact_field?: string | null }
type Choice = { items: Record<string, Item | null>; poField: Field | null; contactField: Field | null }

type Tokens = {
  access_token: string
  refresh_token: string
  expires_in: number
  x_refresh_token_expires_in: number
}

export type Access =
  | { token: string; realm: string; base: string; practice: boolean; allowBy: string }
  | { problem: 'not-connected' | 'allow-again' | 'unavailable' }

// ── the signed state ────────────────────────────────────────────────────────

const enc = new TextEncoder()

function b64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function unb64url(text: string): string {
  const s = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4))
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))
}

async function hmac(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text))))
}

// Equal strings compared in a time that does not depend on where they differ.
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}

export async function signState(secret: string, state: State): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify(state)))
  return `${body}.${await hmac(secret, body)}`
}

// The state this function signed, still in time and naming a page that asks,
// or null.
export async function readState(secret: string, text: string, now: number): Promise<State | null> {
  const [body, sig, extra] = text.split('.')
  if (!body || !sig || extra !== undefined) return null
  if (!same(sig, await hmac(secret, body))) return null
  let s: State
  try { s = JSON.parse(unb64url(body)) } catch { return null }
  if (typeof s?.u !== 'string' || typeof s?.o !== 'string' || typeof s?.e !== 'number') return null
  if (s.e <= now || !ORIGINS.has(s.o)) return null
  return s
}

// ── Intuit ──────────────────────────────────────────────────────────────────

function basic(config: Config): string {
  return `Basic ${btoa(`${config.clientId}:${config.clientSecret}`)}`
}

// Intuit's keys for a code or a refresh key, or why there are none: Intuit's
// own word, such as invalid_grant for a refresh key it no longer takes.
async function tokens(deps: Deps, form: Record<string, string>): Promise<{ tokens: Tokens } | { error: string }> {
  let r: Response
  try {
    r = await deps.fetch(TOKENS, {
      method: 'POST',
      headers: {
        Authorization: basic(deps.config),
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(form).toString(),
    })
  } catch {
    return { error: 'unreachable' }
  }
  const body = await r.json().catch(() => null)
  if (!r.ok || typeof body?.access_token !== 'string' || typeof body?.refresh_token !== 'string') {
    // Intuit's tid names the request to its support.
    console.warn(`intuit tokens ${r.status} ${body?.error ?? ''} tid ${r.headers.get('intuit_tid') ?? ''}`)
    return { error: String(body?.error ?? r.status) }
  }
  return { tokens: body as Tokens }
}

function iso(ms: number): string {
  return new Date(ms).toISOString()
}

// The row an answer from Intuit makes, keeping who connected it and when.
function rowFrom(realm: string, t: Tokens, now: number, practice: boolean, by: string | null, at: string): Connection {
  return {
    realm_id: realm,
    practice,
    refresh_token: t.refresh_token,
    refresh_expires_at: iso(now + Number(t.x_refresh_token_expires_in) * 1000),
    access_token: t.access_token,
    access_expires_at: iso(now + Number(t.expires_in) * 1000),
    connected_by: by,
    connected_at: at,
    updated_at: iso(now),
  }
}

// A key for a connected company, renewed when it is old, or why there is none.
export async function accessFor(deps: Deps, realm: string): Promise<Access> {
  const row = await deps.connection(realm)
  if (!row) return { problem: 'not-connected' }
  const now = deps.now()
  const base = row.practice ? API.practice : API.real
  if (row.access_token && row.access_expires_at && Date.parse(row.access_expires_at) - EARLY_MS > now) {
    return { token: row.access_token, realm, base, practice: row.practice, allowBy: row.refresh_expires_at }
  }
  if (Date.parse(row.refresh_expires_at) <= now) return { problem: 'allow-again' }
  const got = await tokens(deps, { grant_type: 'refresh_token', refresh_token: row.refresh_token })
  if ('error' in got) return { problem: got.error === 'invalid_grant' ? 'allow-again' : 'unavailable' }
  const saved = rowFrom(realm, got.tokens, now, row.practice, row.connected_by, row.connected_at)
  await deps.save(saved)
  return { token: saved.access_token!, realm, base, practice: row.practice, allowBy: saved.refresh_expires_at }
}

// The company's name, which proves the key reaches it, or why it does not.
async function companyName(deps: Deps, a: { token: string; realm: string; base: string }): Promise<{ name: string } | { problem: string }> {
  let r: Response
  try {
    r = await deps.fetch(`${a.base}/v3/company/${a.realm}/companyinfo/${a.realm}?minorversion=${MINOR_VERSION}`, {
      headers: { Authorization: `Bearer ${a.token}`, Accept: 'application/json' },
    })
  } catch {
    return { problem: 'unavailable' }
  }
  // A key Intuit just gave that it refuses is one the company took back.
  if (r.status === 401 || r.status === 403) return { problem: 'allow-again' }
  const body = await r.json().catch(() => null)
  const name = body?.CompanyInfo?.CompanyName
  return r.ok && typeof name === 'string' ? { name } : { problem: 'unavailable' }
}

// ── the company's lists ─────────────────────────────────────────────────────

// The kinds of item an invoice line can name: not a category or a bundle.
const SOLD = new Set(['Service', 'NonInventory', 'Inventory'])

async function ask(deps: Deps, a: { token: string; realm: string; base: string }, path: string, query = ''): Promise<any> {
  const r = await deps.fetch(`${a.base}/v3/company/${a.realm}/${path}?minorversion=${MINOR_VERSION}${query}`, {
    headers: { Authorization: `Bearer ${a.token}`, Accept: 'application/json' },
  })
  if (!r.ok) {
    const fault = await r.json().catch(() => null)
    const code = String(fault?.Fault?.Error?.[0]?.code ?? '')
    console.warn(`quickbooks ${path} ${r.status} code ${code} tid ${r.headers.get('intuit_tid') ?? ''}`)
    throw new QuickBooksError(`quickbooks ${path} ${r.status}`, r.status, code)
  }
  return r.json()
}

class QuickBooksError extends Error {
  readonly status: number
  readonly code: string
  constructor(message: string, status: number, code: string) { super(message); this.status = status; this.code = code }
}

// QuickBooks answers a read of a deleted invoice with 400 and fault code 610,
// Object Not Found; any other failure leaves the invoice as it is.
const OBJECT_NOT_FOUND = '610'

// The company's active items an invoice line can name, by name.
export async function itemsOf(deps: Deps, a: { token: string; realm: string; base: string }): Promise<Item[]> {
  const q = encodeURIComponent('select * from Item where Active = true maxresults 1000')
  const body = await ask(deps, a, 'query', `&query=${q}`)
  return ((body?.QueryResponse?.Item ?? []) as any[])
    .filter(i => SOLD.has(i?.Type))
    .map(i => ({ id: String(i.Id), name: String(i.FullyQualifiedName || i.Name) }))
    .sort((x, y) => x.name.localeCompare(y.name))
}

/* The text custom fields the company's invoices use. The three older ones
   are each a Use switch and a name in its sales forms preferences, by their
   number. A field from the newer Custom fields list is listed only to apps
   Intuit approves, so it is found where an invoice carries a value in it,
   among the company's latest invoices, by the id the invoice shows. */
export const OLDER_MAX = 31
export const NEWER_MAX = 1000
const LATEST = 200

export async function fieldsOf(deps: Deps, a: { token: string; realm: string; base: string }): Promise<Field[]> {
  const q = encodeURIComponent(`select * from Invoice orderby MetaData.CreateTime desc maxresults ${LATEST}`)
  const [body, latest] = await Promise.all([
    ask(deps, a, 'preferences'),
    ask(deps, a, 'query', `&query=${q}&include=enhancedAllCustomFields`),
  ])
  const prefs = ((body?.Preferences?.SalesFormsPrefs?.CustomField ?? []) as any[]).flatMap(g => g?.CustomField ?? [])
  const value = (name: string) => prefs.find(p => p?.Name === `SalesFormsPrefs.${name}`)
  const older: Field[] = []
  for (const n of [1, 2, 3]) {
    if (value(`UseSalesCustom${n}`)?.BooleanValue !== true) continue
    older.push({ id: String(n), name: String(value(`SalesCustomName${n}`)?.StringValue || `Custom field ${n}`), max: OLDER_MAX })
  }
  const newer = new Map<string, Field>()
  for (const inv of (latest?.QueryResponse?.Invoice ?? []) as any[]) {
    for (const f of (inv?.CustomField ?? []) as any[]) {
      const id = String(f?.DefinitionId ?? '')
      if (f?.Type !== 'StringType' || !f?.StringValue || !id || ['1', '2', '3'].includes(id) || newer.has(id)) continue
      newer.set(id, { id, name: String(f.Name || `Custom field ${id}`), max: NEWER_MAX })
    }
  }
  return [...older, ...[...newer.values()].sort((x, y) => x.name.localeCompare(y.name))]
}

// ── a trip's invoice ────────────────────────────────────────────────────────

// The day in the office's time zone, which an invoice is dated.
export function officeDay(now: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date(now))
}

// The company an invoice goes to: the one real company connected, or with
// none the one practice company; null with none, or more than one of either.
export function companyOf(rows: Connection[]): Connection | null {
  const real = rows.filter(r => !r.practice)
  if (real.length) return real.length === 1 ? real[0] : null
  return rows.length === 1 ? rows[0] : null
}

// The trip's invoice as QuickBooks made it, and a row left sending, which a press settles.
const madeOf = (trip: TripRow) => (trip.trip_invoices ?? []).find(i => i.qb_id && (i.qb_status == null || i.qb_status === 'active')) ?? null
const sendingOf = (trip: TripRow) => (trip.trip_invoices ?? []).find(i => !i.qb_id && i.sending_at) ?? null
function invoiceSummaryPatch(trip: TripRow, rows = trip.trip_invoices ?? []): Record<string, unknown> {
  const current = rows.find(i => i.qb_id && (i.qb_status == null || i.qb_status === 'active'))
    ?? rows.find(i => !i.qb_id)
  const legacyColumns = !rows.some(i => i.qb_id) && !current && (!!trip.invoice_number || !!trip.invoiced)
  const exists = !!current || legacyColumns
  return { invoice_status: exists ? 'Invoiced' : 'Pending', invoiced: exists,
    invoice_number: current?.number ?? (legacyColumns ? trip.invoice_number ?? null : null) }
}
function mergeChanged(target: Record<string, unknown>, trip: TripRow, patch: Record<string, unknown>) {
  for (const [key, value] of Object.entries(patch)) if ((trip as any)[key] !== value) target[key] = value
}
async function preserveLegacyInvoice(deps: Deps, trip: TripRow): Promise<TripRow> {
  const hasQuickBooksHistory = (trip.trip_invoices ?? []).some(i => i.qb_id)
  const hasManualRow = (trip.trip_invoices ?? []).some(i => !i.qb_id && (i.number || i.amount != null || i.date))
  if (hasQuickBooksHistory || hasManualRow || (!trip.invoice_number && !trip.invoiced)) return trip
  const position = Math.max(-1, ...(trip.trip_invoices ?? []).map(i => Number(i.position ?? -1))) + 1
  const facts = { number: trip.invoice_number ?? null, amount: null, date: null }
  const id = await deps.storeLegacyInvoice(trip.id, position, facts)
  return { ...trip, trip_invoices: [...(trip.trip_invoices ?? []), { id, position, ...facts, qb_id: null, qb_status: null, sending_at: null }] }
}
const filed = (trip: TripRow, qbId: string | null) => !!qbId && (trip.trip_documents ?? []).some(d =>
  String(d.label ?? '').trim().toLowerCase() === 'invoice' && String(d.file_path ?? '').includes(`/quickbooks/${qbId}/`))

// Why a trip gets no invoice whatever its lines, or null.
function heldOf(trip: TripRow): string | null {
  if (trip.cancelled_at) return 'it is cancelled'
  if (!trip.confirmed) return "it isn't confirmed"
  return null
}

// A name inside a QuickBooks query's quotes.
const quoted = (text: string) => text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")

/* The trip as the company knows its customer: in the practice company, the
   customer of the trip's customer's name, or none. */
async function inCompany(deps: Deps, a: { token: string; realm: string; base: string; practice: boolean }, trip: TripRow): Promise<TripRow> {
  if (!a.practice) return trip
  const name = String(trip.customers?.name || trip.customer || '').trim()
  let id: string | null = null
  if (name) {
    const q = encodeURIComponent(`select Id from Customer where DisplayName = '${quoted(name)}'`)
    const body = await ask(deps, a, 'query', `&query=${q}`)
    id = body?.QueryResponse?.Customer?.[0]?.Id ?? null
  }
  return { ...trip, customers: { ...(trip.customers ?? {}), name, qb_id: id ? String(id) : null } }
}

type Seen = {
  practice: boolean
  practiceSync?: boolean
  company: string | null
  trip: { id: string; ref: unknown }
  customer?: string
  held?: string | null
  sending?: boolean
  made?: { id?: string; number: string | null; amount: number | null; date: string | null; qb_id: string | null; filed: boolean }
  lines?: { item: string; desc: string; qty: number | null; rate: number | null; amount: number }[]
  total?: number
  invoice?: Record<string, unknown>
}

// What a press shows: the invoice the trip has, or what Create would send and anything holding it back.
async function previewOf(deps: Deps, a: Extract<Access, { token: string }>, trip: TripRow, company: string | null): Promise<Seen> {
  const head = { practice: a.practice, practiceSync: a.practice && deps.config.practiceSync, company, trip: { id: trip.id, ref: trip.trip_ref ?? null } }
  const made = madeOf(trip)
  if (made && (!a.practice || deps.config.practiceSync)) {
    return { ...head, made: { id: made.id, number: made.number, amount: made.amount, date: made.date, qb_id: made.qb_id, filed: filed(trip, made.qb_id) } }
  }
  // An unlinked number may belong to the old desktop books, so it does not
  // mean this company already has an Online invoice. Recover an Online
  // invoice made before its trip row was saved by the trip reference instead.
  const recovered = await invoiceIn(deps, a, trip, true)
  if (recovered) return { ...head, made: {
    number: recovered.DocNumber ? String(recovered.DocNumber) : null,
    amount: Number(recovered.TotalAmt), date: recovered.TxnDate ?? null,
    qb_id: String(recovered.Id), filed: filed(trip, String(recovered.Id)),
  } }
  const why = heldOf(trip)
  const known = await inCompany(deps, a, trip)
  const [items, fields, saved] = await Promise.all([itemsOf(deps, a), fieldsOf(deps, a), deps.saved()])
  const built = deps.invoiceOf(known, deps.choiceOf(saved, a.realm, items, fields), officeDay(deps.now()))
  const customer = String(known.customers?.name || known.customer || '')
  if ('held' in built) {
    const held = a.practice && !known.customers?.qb_id
      ? `the practice company has no customer named ${customer || 'as its customer is'}`
      : built.held
    return { ...head, customer, held: why ?? held }
  }
  return {
    ...head, customer, held: why, sending: !!sendingOf(trip),
    lines: built.lines.map(l => ({ item: l.item, desc: l.desc, qty: l.qty, rate: l.rate, amount: l.amount })),
    total: built.total, invoice: built.invoice,
  }
}

// What a press is answered: all but the invoice as it is sent.
const shown = (seen: Seen) => {
  const { invoice: _sent, ...rest } = seen
  return rest
}

// QuickBooks' PDF of an invoice.
async function pdfOf(deps: Deps, a: { token: string; realm: string; base: string }, id: string): Promise<Uint8Array> {
  const r = await deps.fetch(`${a.base}/v3/company/${a.realm}/invoice/${id}/pdf?minorversion=${MINOR_VERSION}`, {
    headers: { Authorization: `Bearer ${a.token}`, Accept: 'application/pdf' },
  })
  if (!r.ok) throw new Error(`quickbooks pdf ${r.status}`)
  return new Uint8Array(await r.arrayBuffer())
}

const money = (n: unknown) => `$${Number(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/* Files the PDF of the trip's invoice when it has none filed. A PDF that does
   not come is no reason to fail the invoice already made: the next press
   files it. */
async function fileOnce(deps: Deps, a: { token: string; realm: string; base: string }, trip: TripRow, qbId: string | null): Promise<boolean> {
  if (!qbId) return false
  if (filed(trip, qbId)) return true
  try {
    const name = await deps.fileInvoice(trip, await pdfOf(deps, a, qbId), qbId)
    await deps.history(trip, [{ field: 'document', label: 'Document', before: null, after: 'Invoice uploaded' }],
      { fileName: name, quickbooks: qbId })
    trip.trip_documents = [...(trip.trip_documents ?? []), { label: 'Invoice', file_path: `/quickbooks/${qbId}/` }]
    return true
  } catch (err) {
    console.warn(`quickbooks invoice pdf not filed: ${err instanceof Error ? err.message : err}`)
    return false
  }
}

type Sent = { ok: true; invoice: any } | { ok: false; refused: boolean }

// Sends the invoice under `requestid`, which Intuit answers once.
async function send(deps: Deps, a: { token: string; realm: string; base: string }, invoice: Record<string, unknown>, requestid: string): Promise<Sent> {
  let r: Response
  try {
    r = await deps.fetch(`${a.base}/v3/company/${a.realm}/invoice?minorversion=${MINOR_VERSION}&requestid=${encodeURIComponent(requestid)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${a.token}`, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(invoice),
    })
  } catch {
    return { ok: false, refused: false }
  }
  const body = await r.json().catch(() => null)
  if (r.ok && body?.Invoice?.Id) return { ok: true, invoice: body.Invoice }
  console.warn(`quickbooks invoice ${r.status} ${JSON.stringify(body?.Fault ?? '').slice(0, 300)} tid ${r.headers.get('intuit_tid') ?? ''}`)
  // A refusal made nothing; a failure past it may have, so its row stays sending.
  return { ok: false, refused: r.status === 400 }
}

// The row a made invoice fills in.
const rowOf = (inv: any) => ({
  qb_id: String(inv.Id),
  number: inv.DocNumber ? String(inv.DocNumber) : null,
  amount: Number(inv.TotalAmt),
  date: inv.TxnDate ?? null,
  sending_at: null,
  qb_status: /^voided\b/i.test(String(inv.PrivateNote ?? '').trim()) ? 'voided' as const : 'active' as const,
})

// ── what comes back ─────────────────────────────────────────────────────────

/* A QuickBooks payment method's name as the scheduler's methods say it:
   Cash, Check, Card, ACH, Zelle or Other, as `PAYMENT_METHODS` in data.js. */
export function methodOf(name: string | null | undefined): string | null {
  const n = String(name ?? '').toLowerCase()
  if (!n) return null
  if (/check|cheque/.test(n)) return 'Check'
  if (/cash/.test(n)) return 'Cash'
  if (/zelle/.test(n)) return 'Zelle'
  if (/ach|transfer|eft|wire|direct deposit/.test(n)) return 'ACH'
  if (/card|visa|master|amex|american express|discover|diners/.test(n)) return 'Card'
  return 'Other'
}

const centsOf = (n: unknown) => Math.round(Number(n ?? 0) * 100)

/* Each payment received against invoice `id`, for that invoice's share of
   it: a payment that pays several invoices names each in its lines. */
export function paymentsOf(id: string, payments: any[], methods: Map<string, string>): PaymentRow[] {
  return payments.map(p => {
    const share = ((p?.Line ?? []) as any[])
      .filter(l => ((l?.LinkedTxn ?? []) as any[]).some(t => t?.TxnType === 'Invoice' && String(t?.TxnId) === id))
      .reduce((n, l) => n + centsOf(l?.Amount), 0)
    const method = p?.PaymentMethodRef?.name ?? methods.get(String(p?.PaymentMethodRef?.value ?? '')) ?? null
    return {
      qb_id: String(p.Id),
      amount: share / 100,
      date: p?.TxnDate ?? null,
      method: methodOf(method),
      ref: p?.PaymentRefNum ? String(p.PaymentRefNum) : null,
    }
  }).filter(p => p.amount !== 0)
}

// What a read changes on the trip, from what QuickBooks holds and what the trip has.
export function changesOf(deps: Deps, trip: TripRow, invoice: InvoiceRow | null, inv: any, found: PaymentRow[]) {
  const had = (trip.trip_payments ?? []).filter(p => p.qb_id)
  const typed = (trip.trip_payments ?? []).filter(p => !p.qb_id)
  let next = Math.max(-1, ...(trip.trip_payments ?? []).map(p => Number(p.position ?? -1))) + 1
  const inserts: PaymentRow[] = []
  const updates: { id: string; row: PaymentRow }[] = []
  const rows: PaymentRow[] = []
  for (const p of found) {
    const was = had.find(h => h.qb_id === p.qb_id)
    if (!was) { const row = { ...p, position: next++ }; inserts.push(row); rows.push(row); continue }
    rows.push({ ...p, position: Number(was.position ?? 0) })
    if (centsOf(was.amount) !== centsOf(p.amount) || (was.date ?? null) !== p.date
      || (was.method ?? null) !== p.method || (was.ref ?? null) !== p.ref) updates.push({ id: was.id, row: p })
  }
  const deletes = had.filter(h => !found.some(p => p.qb_id === h.qb_id)).map(h => h.id)

  const invoicePatch: Record<string, unknown> = {}
  if (invoice && inv) {
    const now = { number: inv.DocNumber ? String(inv.DocNumber) : null, amount: Number(inv.TotalAmt), date: inv.TxnDate ?? null }
    if (now.number !== invoice.number) invoicePatch.number = now.number
    if (centsOf(now.amount) !== centsOf(invoice.amount)) invoicePatch.amount = now.amount
    if (now.date !== invoice.date) invoicePatch.date = now.date
    const status = /^voided\b/i.test(String(inv.PrivateNote ?? '').trim()) ? 'voided' : 'active'
    if ((invoice.qb_status ?? 'active') !== status) invoicePatch.qb_status = status
  }

  // The billing columns as an editor Save derives them, from the rows as they will stand.
  const after = [...typed, ...rows]
  const b = deps.billing.of({ ...trip, trip_payments: after, deposit_amount: null, date_paid: null, balance_paid: null })
  const fullyPaid = b.price > 0 && b.price - b.paid <= 0
  const lastPaid = after.filter(p => Number(p.amount) > 0 && p.date).map(p => String(p.date)).sort().pop() ?? null
  const derived = { confirmed: deps.billing.confirmsTrip(b.rung, b.approved), balance_paid: fullyPaid, date_paid: fullyPaid ? lastPaid : null }
  const tripPatch: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(derived)) if ((trip as any)[k] !== v && !((trip as any)[k] == null && v == null)) tripPatch[k] = v

  return { inserts, updates, deletes, invoicePatch, tripPatch }
}

// The trip's invoice in the company, by its saved QuickBooks id or trip note.
async function invoiceIn(deps: Deps, a: { token: string; realm: string; base: string; practice: boolean }, trip: TripRow, recoverUnlinked = a.practice): Promise<any | null> {
  const id = madeOf(trip)?.qb_id
  if (id) {
    let body: any
    try { body = await ask(deps, a, `invoice/${id}`) }
    catch (err) {
      if (err instanceof QuickBooksError && err.code === OBJECT_NOT_FOUND) return null
      throw err
    }
    if (body?.Invoice) return body.Invoice
  }
  if (!recoverUnlinked) return null
  // Every invoice this integration makes is under the trip's customer and noted
  // with the trip reference, so only that customer's invoices are read, and the
  // note tells an Online invoice from an old desktop number.
  const customer = (await inCompany(deps, a, trip)).customers?.qb_id
  if (!customer) return null
  const note = `Trip ${trip.trip_ref ?? ''}`.trim()
  const pageSize = 1000
  for (let start = 1; ; start += pageSize) {
    const q = encodeURIComponent(`select * from Invoice where CustomerRef = '${quoted(String(customer))}' orderby MetaData.CreateTime desc startposition ${start} maxresults ${pageSize}`)
    const body = await ask(deps, a, 'query', `&query=${q}`)
    const invoices = (body?.QueryResponse?.Invoice ?? []) as any[]
    const match = invoices.find(i => String(i?.PrivateNote ?? '').trim() === note)
    if (match) return match
    if (invoices.length < pageSize) return null
  }
}

// The PO number on the invoice, from the field the company's choice names.
function poOf(deps: Deps, saved: Saved | null, realm: string, inv: any): string | null {
  const values = ((inv.CustomField ?? []) as any[]).filter(f => f?.DefinitionId && f?.StringValue)
  const fields = values.map(f => ({ id: String(f.DefinitionId), name: String(f.Name ?? ''), max: NEWER_MAX }))
  const id = deps.choiceOf(saved, realm, [], fields).poField?.id
  return values.find(f => String(f.DefinitionId) === id)?.StringValue ?? null
}

/* QuickBooks can wrap the billable lines inside a GroupLineDetail. The group
   total is only a container; its nested lines are what the customer sees. */
function invoiceLines(lines: any[] = []): any[] {
  return lines.flatMap(line => line?.DetailType === 'GroupLineDetail'
    ? invoiceLines(line.GroupLineDetail?.Line ?? [])
    : line?.Amount != null ? [line] : [])
}

// Each payment against the invoice, and the names of the payment methods they use.
async function paymentsIn(deps: Deps, a: { token: string; realm: string; base: string }, inv: any): Promise<PaymentRow[]> {
  const ids = ((inv?.LinkedTxn ?? []) as any[]).filter(t => t?.TxnType === 'Payment').map(t => String(t.TxnId))
  const payments = (await Promise.all(ids.map(id => ask(deps, a, `payment/${id}`)))).map(b => b?.Payment).filter(Boolean)
  const methods = new Map<string, string>()
  const wanted = [...new Set(payments.map(p => p?.PaymentMethodRef).filter(r => r?.value && !r?.name).map(r => String(r.value)))]
  for (const id of wanted) {
    const m = await ask(deps, a, `paymentmethod/${id}`)
    if (m?.PaymentMethod?.Name) methods.set(id, String(m.PaymentMethod.Name))
  }
  return paymentsOf(String(inv.Id), payments, methods)
}

const said = (p: { amount?: unknown; method?: unknown; date?: unknown } | null) =>
  p ? [money(p.amount), p.method, p.date].filter(Boolean).join(' · ') : null

type Reached = { token: string; realm: string; base: string; practice: boolean }

/* One trip read back: its invoice and payments as QuickBooks holds them, and
   what that changes written with a history entry. Practice writes require an
   explicit development switch. */
export async function readBack(deps: Deps, access: Reached, trip: TripRow) {
  if (!madeOf(trip)) {
    const retired = (trip.trip_invoices ?? []).find(i => i.qb_id && (i.qb_status === 'deleted' || i.qb_status === 'voided'))
    if (retired) return { practice: access.practice, invoice: null, changed: false, invoiceStatus: retired.qb_status }
  }
  const inv = await invoiceIn(deps, access, trip)
  if (!inv) {
    const invoice = madeOf(trip)
    if (!invoice || invoice.qb_status === 'deleted') return { practice: access.practice, invoice: null, changed: false }
    const canWrite = !access.practice || deps.config.practiceSync
    deps.billing.setWorkflow(await deps.workflow())
    const change = changesOf(deps, trip, invoice, null, [])
    const retiredRows = (trip.trip_invoices ?? []).map(row => row.id === invoice.id ? { ...row, qb_status: 'deleted' as const } : row)
    mergeChanged(change.tripPatch, trip, invoiceSummaryPatch(trip, retiredRows))
    if (!canWrite) return { practice: true, synced: false, invoice: null, changed: false, would: { status: 'deleted', ...change } }
    await deps.finishInvoice(invoice.id, { qb_status: 'deleted' })
    await deps.writePayments(trip.id, change.inserts, change.updates, change.deletes)
    if (Object.keys(change.tripPatch).length) await deps.updateTrip(trip.id, change.tripPatch)
    await deps.history(trip, [
      { field: 'invoice', label: 'Invoice', before: `${invoice.number ?? 'QuickBooks invoice'} · ${money(invoice.amount)}`, after: 'Deleted in QuickBooks' },
      ...change.deletes.map(id => ({ field: 'payment', label: 'Payment',
        before: said((trip.trip_payments ?? []).find(p => p.id === id) as any), after: null })),
    ], { quickbooks: invoice.qb_id, invoiceStatus: 'deleted' })
    return { practice: access.practice, synced: true, invoice: null, changed: true, invoiceStatus: 'deleted' }
  }
  const found = await paymentsIn(deps, access, inv)
  deps.billing.setWorkflow(await deps.workflow())
  const canWrite = !access.practice || deps.config.practiceSync
  let invoice = madeOf(trip)
  let workingTrip = trip
  let linked = false
  // Keep a manually entered invoice as history; the Online invoice gets its
  // own row so switching systems never overwrites the old record.
  if (canWrite && !invoice) {
    workingTrip = await preserveLegacyInvoice(deps, workingTrip)
    const position = Math.max(-1, ...(workingTrip.trip_invoices ?? []).map(i => Number(i.position ?? -1))) + 1
    const id = await deps.startInvoice(trip.id, position, iso(deps.now()))
    await deps.finishInvoice(id, rowOf(inv))
    invoice = { id, position, ...rowOf(inv) }
    workingTrip = { ...workingTrip, trip_invoices: [...(workingTrip.trip_invoices ?? []), invoice] }
    linked = true
  }
  const change = changesOf(deps, workingTrip, invoice, inv, found)
  const invoiceStatus = /^voided\b/i.test(String(inv.PrivateNote ?? '').trim()) ? 'voided' : 'active'
  const syncedRows = (workingTrip.trip_invoices ?? []).map(row => row.id === invoice?.id
    ? { ...row, ...change.invoicePatch } : row) as InvoiceRow[]
  mergeChanged(change.tripPatch, workingTrip, invoiceSummaryPatch(workingTrip, syncedRows))
  const changed = linked || !!(change.inserts.length || change.updates.length || change.deletes.length
    || Object.keys(change.invoicePatch).length || Object.keys(change.tripPatch).length)
  const answer = {
    practice: access.practice,
    synced: canWrite,
    invoice: {
      qb_id: String(inv.Id), number: inv.DocNumber ?? null, amount: Number(inv.TotalAmt),
      balance: Number(inv.Balance), date: inv.TxnDate ?? null,
      status: invoiceStatus,
      lines: invoiceLines(inv.Line ?? []).map((line: any) => ({
        item: line.SalesItemLineDetail?.ItemRef?.name
          ?? (line.DetailType === 'DiscountLineDetail' ? 'Discount' : line.DetailType === 'SubTotalLineDetail' ? 'Subtotal' : ''),
        description: line.Description ?? '',
        quantity: line.SalesItemLineDetail?.Qty ?? null,
        rate: line.SalesItemLineDetail?.UnitPrice ?? null,
        amount: Number(line.Amount ?? 0),
      })),
      po: poOf(deps, await deps.saved(), access.realm, inv),
    },
    payments: found,
    changed,
    invoiceStatus,
    ...(access.practice && !canWrite ? { would: change } : {}),
  }
  if (!canWrite || !changed) return answer

  await deps.writePayments(trip.id, change.inserts, change.updates, change.deletes)
  if (invoice && Object.keys(change.invoicePatch).length) await deps.finishInvoice(invoice.id, change.invoicePatch)
  if (Object.keys(change.tripPatch).length) await deps.updateTrip(trip.id, change.tripPatch)
  const byId = new Map((workingTrip.trip_payments ?? []).map(p => [p.id, p]))
  const lines = [
    ...(linked ? [{ field: 'invoice', label: 'Invoice', before: null, after: `${invoice?.number ?? 'QuickBooks invoice'} · ${money(invoice?.amount)}` }] : []),
    ...change.inserts.map(p => ({ field: 'payment', label: 'Payment', before: null, after: said(p) })),
    ...change.updates.map(u => ({ field: 'payment', label: 'Payment', before: said(byId.get(u.id) as any), after: said(u.row) })),
    ...change.deletes.map(id => ({ field: 'payment', label: 'Payment', before: said(byId.get(id) as any), after: null })),
    ...(change.invoicePatch.qb_status !== undefined
      ? [{ field: 'invoice', label: 'QuickBooks invoice status', before: invoice?.qb_status ?? 'active', after: change.invoicePatch.qb_status }] : []),
    ...(change.invoicePatch.amount !== undefined
      ? [{ field: 'invoice', label: 'Invoice', before: money(invoice?.amount), after: money(change.invoicePatch.amount) }] : []),
  ]
  if (lines.length) await deps.history(trip, lines, { quickbooks: String(inv.Id) })
  return answer
}

// ── what QuickBooks says changed ────────────────────────────────────────────

// An invoice or a payment QuickBooks says changed, and whether it was deleted.
export type Change = { name: 'Invoice' | 'Payment'; id: string; deleted: boolean }

/* The changes a message from QuickBooks names, by company. It comes in
   Intuit's older shape, `eventNotifications`, or as a list of CloudEvents,
   whose `type` is `qbo.<entity>.<operation>.v1`; any other entity is left. */
export function changesIn(body: any): Map<string, Change[]> {
  const out = new Map<string, Change[]>()
  const add = (realm: unknown, name: unknown, id: unknown, op: unknown) => {
    const n = String(name ?? '').toLowerCase()
    const entity = n === 'invoice' ? 'Invoice' : n === 'payment' ? 'Payment' : null
    if (!entity || realm == null || id == null) return
    const list = out.get(String(realm)) ?? []
    list.push({ name: entity, id: String(id), deleted: /delete|void/i.test(String(op ?? '')) })
    out.set(String(realm), list)
  }
  for (const n of body?.eventNotifications ?? []) {
    for (const e of n?.dataChangeEvent?.entities ?? []) add(n.realmId, e?.name, e?.id, e?.operation)
  }
  if (Array.isArray(body)) {
    for (const e of body) {
      const [, entity, op] = String(e?.type ?? '').split('.')
      add(e?.intuitaccountid, entity, e?.intuitentityid, op)
    }
  }
  return out
}

/* Reads back every trip a company's changes touch: the trips whose invoice
   changed, those with a payment changed, and those whose invoice a changed
   payment pays. Practice changes write only when the development switch is on. */
export async function readChanges(deps: Deps, realm: string, changes: Change[]): Promise<{ trips: number; written: number }> {
  const access = await accessFor(deps, realm)
  if (!('token' in access) || (access.practice && !deps.config.practiceSync)) return { trips: 0, written: 0 }
  const invoices = new Set(changes.filter(c => c.name === 'Invoice').map(c => c.id))
  const payments = changes.filter(c => c.name === 'Payment')
  for (const p of payments.filter(p => !p.deleted)) {
    const got = await ask(deps, access, `payment/${p.id}`).catch(() => null)
    for (const l of got?.Payment?.Line ?? []) {
      for (const t of l?.LinkedTxn ?? []) if (t?.TxnType === 'Invoice') invoices.add(String(t.TxnId))
    }
  }
  const ids = new Set(await deps.tripsTouched([...invoices], payments.map(p => p.id)))
  if (access.practice && deps.config.practiceSync) {
    for (const invoiceId of invoices) {
      const body = await ask(deps, access, `invoice/${invoiceId}`).catch(() => null)
      const note = String(body?.Invoice?.PrivateNote ?? '').trim()
      const match = note.match(/^Trip\s+(.+)$/i)
      if (!match) continue
      const trip = await deps.tripByRef(match[1].trim())
      if (trip) ids.add(trip.id)
    }
  }
  let written = 0
  for (const id of ids) {
    const trip = await deps.trip(id)
    if (!trip || (!access.practice && !madeOf(trip)?.qb_id)) continue
    try {
      if ((await readBack(deps, access, trip)).changed) written++
    } catch (err) {
      console.warn(`quickbooks read back ${id}: ${(err as Error).message}`)
    }
  }
  return { trips: ids.size, written }
}

// A message's `intuit-signature`: its body signed with the app's webhook verifier token, in base64.
export async function signedBy(token: string, body: string, signature: string | null): Promise<boolean> {
  if (!token || !signature) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(token), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body)))
  const want = btoa(String.fromCharCode(...mac))
  if (want.length !== signature.length) return false
  let diff = 0
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ signature.charCodeAt(i)
  return diff === 0
}

// QuickBooks CDC accepts a 30-day window; use 29 days to tolerate delayed runs.
const NIGHT_MS = 29 * 24 * 60 * 60 * 1000

/* EACH NIGHT a schedule inside Supabase asks every connected company for the
   last 29 days of invoice and payment changes, within QuickBooks' 30-day CDC
   window, so a missed run or webhook can be reconciled on the next run. */
export async function night(deps: Deps): Promise<{ companies: number; trips: number; written: number }> {
  const since = new Date(deps.now() - NIGHT_MS).toISOString()
  let companies = 0, trips = 0, written = 0
  for (const row of (await deps.connections()).filter(r => !r.practice || deps.config.practiceSync)) {
    const access = await accessFor(deps, row.realm_id)
    if (!('token' in access)) { console.warn(`quickbooks night ${row.realm_id}: ${access.problem}`); continue }
    const body = await ask(deps, access, 'cdc', `&entities=Invoice,Payment&changedSince=${encodeURIComponent(since)}`)
    const changes: Change[] = []
    for (const q of body?.CDCResponse?.[0]?.QueryResponse ?? []) {
      for (const name of ['Invoice', 'Payment'] as const) {
        for (const e of q?.[name] ?? []) changes.push({ name, id: String(e.Id), deleted: e?.status === 'Deleted' })
      }
    }
    companies++
    const r = await readChanges(deps, row.realm_id, changes)
    trips += r.trips
    written += r.written
  }
  return { companies, trips, written }
}

// ── the requests ────────────────────────────────────────────────────────────

function headers(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin && ORIGINS.has(origin) ? origin : HOME,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  }
}

// Back to the Settings page, with what came of the connecting.
function back(origin: string, result: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: `${origin}/scheduler/settings.html?quickbooks=${result}`, 'Cache-Control': 'no-store' },
  })
}

// Intuit sends the browser here once the company is allowed, or refused.
export async function callback(url: URL, deps: Deps): Promise<Response> {
  const { config } = deps
  if (!config.clientId || !config.clientSecret) return back(HOME, 'failed')
  const now = deps.now()
  const state = await readState(config.clientSecret, url.searchParams.get('state') ?? '', now)
  if (!state) return back(HOME, 'expired')
  if (url.searchParams.get('error')) return back(state.o, 'declined')
  const code = url.searchParams.get('code') ?? ''
  const realm = url.searchParams.get('realmId') ?? ''
  if (!code || !REALM.test(realm)) return back(state.o, 'failed')
  const got = await tokens(deps, { grant_type: 'authorization_code', code, redirect_uri: config.redirectUri })
  if ('error' in got) return back(state.o, 'failed')
  try {
    await deps.save(rowFrom(realm, got.tokens, now, config.practice, state.u, iso(now)))
  } catch {
    return back(state.o, 'failed')
  }
  return back(state.o, 'connected')
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const url = new URL(req.url)
  const last = url.pathname.split('/').pop()
  if (req.method === 'GET' && last === 'callback') return callback(url, deps)
  const plain = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

  // QuickBooks' message that an invoice or payment changed, answered at once and read back after.
  if (req.method === 'POST' && last === 'webhook') {
    const text = await req.text()
    if (!(await signedBy(deps.config.webhookToken, text, req.headers.get('intuit-signature')))) return plain(401, { error: 'signature' })
    let body: unknown = null
    try { body = JSON.parse(text) } catch { return plain(400, { error: 'body' }) }
    const work = Promise.all([...changesIn(body)].map(([realm, changes]) => readChanges(deps.unattended, realm, changes)
      .catch(err => console.warn(`quickbooks message ${realm}: ${(err as Error).message}`))))
    deps.later(work)
    return plain(200, { ok: true })
  }

  // The nightly run, which carries the shared key in `x-night-key`.
  if (req.headers.has('x-night-key')) {
    if (req.method !== 'POST') return plain(405, { error: 'method' })
    if (!deps.config.nightKey || req.headers.get('x-night-key') !== deps.config.nightKey) return plain(401, { error: 'key' })
    try {
      return plain(200, await night(deps.unattended))
    } catch {
      return plain(502, { error: 'unavailable' })
    }
  }

  const origin = req.headers.get('origin')
  const base = headers(origin)
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...base, 'Content-Type': 'application/json' } })

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: base })
  if (req.method !== 'POST') return reply(405, { error: 'method' })
  if (!/^Bearer\s+\S+/i.test(req.headers.get('authorization') ?? '')) return reply(401, { error: 'log-in' })

  let staff: string | null
  try {
    staff = await deps.staff()
  } catch {
    return reply(502, { error: 'unavailable' })
  }
  if (!staff) return reply(403, { error: 'not-staff' })
  const { config } = deps
  if (!config.clientId || !config.clientSecret) return reply(503, { error: 'no-key' })

  let body: { action?: unknown; realm?: unknown; trip?: unknown } = {}
  try { body = await req.json() } catch { /* no body is no action */ }

  if (body.action === 'connect') {
    if (!origin || !ORIGINS.has(origin)) return reply(400, { error: 'origin' })
    const nonce = b64url(crypto.getRandomValues(new Uint8Array(16)))
    const state = await signState(config.clientSecret, { u: staff, o: origin, e: deps.now() + STATE_MS, n: nonce })
    const q = new URLSearchParams({
      client_id: config.clientId,
      response_type: 'code',
      scope: SCOPE,
      redirect_uri: config.redirectUri,
      state,
    })
    return reply(200, { url: `${AUTHORIZE}?${q}` })
  }

  if (body.action === 'status') {
    let rows: Connection[]
    try { rows = await deps.connections() } catch { return reply(502, { error: 'unavailable' }) }
    const connections = []
    for (const row of rows) {
      let access: Access
      try { access = await accessFor(deps, row.realm_id) } catch { access = { problem: 'unavailable' } }
      const named = 'token' in access ? await companyName(deps, access) : access
      connections.push({
        realm: row.realm_id,
        practice: row.practice,
        company: 'name' in named ? named.name : null,
        problem: 'problem' in named ? named.problem : null,
        // A renewal moves the day the company must be allowed again by.
        allow_by: 'token' in access ? access.allowBy : row.refresh_expires_at,
        connected_at: row.connected_at,
      })
    }
    return reply(200, { practice_keys: config.practice, practice_sync: config.practiceSync, connections })
  }

  if (body.action === 'options') {
    const realm = typeof body.realm === 'string' ? body.realm : ''
    if (!REALM.test(realm)) return reply(400, { error: 'no-realm' })
    let access: Access
    try { access = await accessFor(deps, realm) } catch { return reply(502, { error: 'unavailable' }) }
    if (!('token' in access)) return reply(409, { error: access.problem })
    try {
      const [items, fields, saved] = await Promise.all([itemsOf(deps, access), fieldsOf(deps, access), deps.saved()])
      const choice = deps.choiceOf(saved, realm, items, fields)
      return reply(200, {
        realm,
        choices: deps.choices.map(c => ({ key: c.key, label: c.label })),
        items,
        fields,
        chosen: {
          items: Object.fromEntries(Object.entries(choice.items).map(([k, v]) => [k, v?.id ?? null])),
          po_field: choice.poField?.id ?? null,
          contact_field: choice.contactField?.id ?? null,
        },
      })
    } catch {
      return reply(502, { error: 'unavailable' })
    }
  }

  if (body.action === 'preview' || body.action === 'create') {
    const tripId = typeof body.trip === 'string' ? body.trip : ''
    if (!/^[0-9a-f-]{36}$/i.test(tripId)) return reply(400, { error: 'no-trip' })
    let row: Connection | null
    let trip: TripRow | null
    try {
      ;[row, trip] = await Promise.all([deps.connections().then(companyOf), deps.trip(tripId)])
    } catch {
      return reply(502, { error: 'unavailable' })
    }
    if (!trip) return reply(404, { error: 'no-trip' })
    if (!row) return reply(409, { error: 'not-connected' })
    let access: Access
    try { access = await accessFor(deps, row.realm_id) } catch { return reply(502, { error: 'unavailable' }) }
    if (!('token' in access)) return reply(409, { error: access.problem })
    const named = await companyName(deps, access)
    const company = 'name' in named ? named.name : null

    let seen: Seen
    try { seen = await previewOf(deps, access, trip, company) } catch { return reply(502, { error: 'unavailable' }) }
    if (body.action === 'preview') return reply(200, shown(seen))

    // An invoice already made is only filed, where its PDF is missing.
    if (seen.made) return reply(200, { ...seen, made: { ...seen.made, filed: await fileOnce(deps, access, trip, seen.made.qb_id) } })
    if (seen.held || !seen.invoice) return reply(409, { error: 'held', held: seen.held ?? 'it has no invoice to make' })

    if (access.practice && !deps.config.practiceSync) {
      const sent = await send(deps, access, seen.invoice, crypto.randomUUID())
      if (!sent.ok) return reply(502, { error: sent.refused ? 'refused' : 'unavailable' })
      const { sending_at: _s, ...made } = rowOf(sent.invoice)
      return reply(200, { ...shown(seen), made: { ...made, filed: false } })
    }

    let id: string
    try {
      trip = await preserveLegacyInvoice(deps, trip)
      id = sendingOf(trip)?.id ?? await deps.startInvoice(trip.id,
        Math.max(-1, ...(trip.trip_invoices ?? []).map(i => Number(i.position ?? -1))) + 1, iso(deps.now()))
    } catch {
      return reply(502, { error: 'unavailable' })
    }
    const sent = await send(deps, access, seen.invoice, id)
    if (!sent.ok) {
      if (sent.refused) {
        try { await deps.dropInvoice(id) } catch { /* left sending, settled by the next press */ }
      }
      return reply(502, { error: sent.refused ? 'refused' : 'unavailable' })
    }
    const { sending_at: _s, ...made } = rowOf(sent.invoice)
    try {
      await deps.finishInvoice(id, rowOf(sent.invoice))
      const rows = [...(trip.trip_invoices ?? []), { id, position: Math.max(-1, ...(trip.trip_invoices ?? []).map(i => Number(i.position ?? -1))) + 1, ...rowOf(sent.invoice) }]
      const summary = invoiceSummaryPatch(trip, rows)
      const tripPatch: Record<string, unknown> = {}
      mergeChanged(tripPatch, trip, summary)
      if (Object.keys(tripPatch).length) await deps.updateTrip(trip.id, tripPatch)
    } catch {
      return reply(502, { error: 'unavailable' })
    }
    await deps.history(trip, [{ field: 'invoice', label: 'Invoice', before: null,
      after: `${made.number ?? 'QuickBooks invoice'} · ${money(made.amount)}` }], { quickbooks: made.qb_id })
    return reply(200, { ...shown(seen), made: { id, ...made, filed: await fileOnce(deps, access, trip, made.qb_id) } })
  }

  if (body.action === 'refresh') {
    const tripId = typeof body.trip === 'string' ? body.trip : ''
    if (!/^[0-9a-f-]{36}$/i.test(tripId)) return reply(400, { error: 'no-trip' })
    let row: Connection | null
    let trip: TripRow | null
    try {
      ;[row, trip] = await Promise.all([deps.connections().then(companyOf), deps.trip(tripId)])
    } catch {
      return reply(502, { error: 'unavailable' })
    }
    if (!trip) return reply(404, { error: 'no-trip' })
    if (!row) return reply(409, { error: 'not-connected' })
    let access: Access
    try { access = await accessFor(deps, row.realm_id) } catch { return reply(502, { error: 'unavailable' }) }
    if (!('token' in access)) return reply(409, { error: access.problem })
    try {
      return reply(200, await readBack(deps, access, trip))
    } catch {
      return reply(502, { error: 'unavailable' })
    }
  }

  if (body.action === 'disconnect') {
    const realm = typeof body.realm === 'string' ? body.realm : ''
    if (!REALM.test(realm)) return reply(400, { error: 'no-realm' })
    let row: Connection | null
    try { row = await deps.connection(realm) } catch { return reply(502, { error: 'unavailable' }) }
    if (!row) return reply(404, { error: 'not-found' })
    // Intuit is told first; a key it cannot be told about still goes here,
    // and the company's own Apps list can take it back there.
    try {
      const r = await deps.fetch(REVOKE, {
        method: 'POST',
        headers: { Authorization: basic(config), Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: row.refresh_token }),
      })
      if (!r.ok) console.warn(`intuit revoke ${r.status} tid ${r.headers.get('intuit_tid') ?? ''}`)
    } catch {
      console.warn('intuit revoke unreachable')
    }
    try { await deps.remove(realm) } catch { return reply(502, { error: 'unavailable' }) }
    return reply(200, { disconnected: realm })
  }

  return reply(400, { error: 'action' })
}
