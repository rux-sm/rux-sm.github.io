// What `trip-file-reader` answers, with no imports, so it runs the same in the
// Edge runtime and under Node, where scheduler/tools/check-trip-file-reader.mjs
// sends it a stand-in table and a stand-in Claude API. It keeps the Claude API
// keys that turn on reading a trip's files, by the Settings page's Claude tile,
// and reads a trip's PO, itinerary, contract, invoice or payment with them for the trip editor,
// and an insurance certificate, medical card or licence copy for the
// Documents page's form, and a customer's quote request for a new trip.
//
// TWO KINDS OF KEY: the company's, a row with no `user_id`, which everyone at
// the company reads with, and a person's own, a row with their `user_id`,
// which only they read with and only they see. A reading uses the reader's own
// key when they have one, else the company's. Any staff account can link,
// replace or remove the company's key; a person's own is theirs alone.
//
// THE KEYS live in `claude_connections`, which no account can read; only the
// service role reaches it. A key never comes back: the page learns only which
// keys are linked, each one's last four characters, who linked it when, and
// its credit left.
//
// CREDIT: the Claude API tells a key nothing of its balance, so the person
// who links a key types its credit from the Claude Console, and every reading
// writes what it cost to `claude_spend`, from the tokens the API reports and
// the model's price. The credit left is the credit less what was spent since
// it was typed.
//
// LINK CHECKS THE KEY FIRST by asking the Claude API for the model a reading
// uses, which costs nothing, and keeps nothing when the API refuses it.
//
// A READING takes a stored file's `trip_documents` id, fetches the file as
// the caller, so it opens only what they could, and sends it to the Claude API
// with the caller's own key or else the company's. A PO answers its number,
// date, amount and the customer it is made out to; an itinerary answers where
// the group is picked up and when it leaves, the places the bus takes it in
// order with each one's day and times, where and when it is let off at the
// end, the headcount and the day-of contacts, in the fields a draft carries,
// with the times the paper marks as estimates and when the group loads at a
// stop, which no field holds;
// a contract answers whether it is signed, on what day and by whom, and the
// trip's day and total it agrees to; and a payment's check, receipt or
// remittance answers its amount, day, method, reference and who paid.
//
// A PAPER READING takes a file the Documents page's form has picked and not
// saved, sent in the body, and the kind of paper it is: a certificate answers
// who it is made out to, who it insures and the end date of each of the parts
// the page names; a medical card the driver's name and its end date; a
// licence copy the driver's name, its end date, number, state, CDL class and
// endorsements.
//
// A REQUEST READING takes a customer's quote request pasted into the new trip
// panel, its words, a screenshot or PDF of it, or both, and answers it as the
// fields a draft fills, as scheduler/draft-fields.js names them, with a note
// of what the request leaves for the office to ask. It never answers a price.
// Each is null where the paper does not say, with a note of what it leaves
// unclear. It writes nothing: the editor lays the answer in to check, and its
// Save is the only writer.

// The pages that ask: the site, and its log-in preview.
export const ORIGINS = new Set([
  'https://ruxio.net',
  'https://rux-sm.github.io',
  'http://localhost:8641',
])
const HOME = 'https://ruxio.net'
// A Claude API key's characters, as the Console makes them.
const KEY = /^[A-Za-z0-9_-]{20,300}$/
// A stored file's id, as `trip_documents` makes them.
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DAY = /^\d{4}-\d{2}-\d{2}$/
// The Claude API's limit on a PDF.
export const MAX_BYTES = 32 * 1024 * 1024
// The files a paper reading takes, and the most of each the Claude API reads:
// a photo is made smaller by the page before it is sent.
export const TYPES: Record<string, number> = {
  'application/pdf': MAX_BYTES,
  'image/jpeg': 5 * 1024 * 1024,
  'image/png': 5 * 1024 * 1024,
}

export type Row = {
  id: string
  user_id: string | null
  api_key: string
  key_end: string
  linked_by: string | null
  linked_by_name: string | null
  linked_at: string
  credit_usd: number | null
  credit_set_at: string | null
  // What the Scheduler has spent on the key since its credit was typed.
  spent_usd?: number
}

// What a call to the Claude API used, as it reports it, with what it wrote to and read from the prompt cache.
export type Usage = {
  model: string; input_tokens: number; output_tokens: number
  cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null
}

// Dollars per million tokens, by the model the API says answered: read fresh,
// written out, and read from the cache where that is not a tenth of reading
// fresh.
export const PRICES: Record<string, [number, number, number?]> = {
  'claude-opus-5-6': [4, 20, 0.2], 'claude-opus-5-5': [4, 20, 0.2], 'claude-opus-5': [5, 25], 'claude-opus-4-8': [5, 25], 'claude-opus-4-7': [5, 25],
  'claude-sonnet-5-5': [2, 10, 0.1], 'claude-sonnet-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5],
  'claude-fable-5-2': [8, 40, 0.2], 'claude-fable-5-1': [10, 50, 0.25],
}
// The most a call can cost per million tokens, for a model the table does not know.
const DEAREST: [number, number] = [10, 50]
// What a call cost in dollars, to four places: a token written to the cache
// costs a quarter more than one read fresh, and one read from it the cache price.
export function costOf(usage: Usage): number {
  const [inPrice, outPrice, readPrice = inPrice / 10] = PRICES[usage.model] ?? PRICES[usage.model.replace(/-\d{8}$/, '')] ?? DEAREST
  const dollars = (usage.input_tokens + 1.25 * (usage.cache_creation_input_tokens ?? 0)) * inPrice +
    (usage.cache_read_input_tokens ?? 0) * readPrice + usage.output_tokens * outPrice
  return Math.round(dollars / 100) / 10_000
}
// The most credit a person may type.
const MAX_CREDIT = 100_000

// What the API said of a key: kept, refused, without the model a reading
// uses, or not reached.
export type Checked = 'ok' | 'refused' | 'no-model' | 'unavailable'

// What a PO says, as the Claude API answers it.
export type PoRead = { ref: string | null; date: string | null; amount: number | null; customer: string | null; notes: string | null }
// A place on an itinerary, as the Claude API answers it.
export type StopRead = {
  name: string | null; address: string | null; arrive: string | null; leave: string | null; date: string | null; leave_date: string | null
  // When the group loads there, and whether the paper marks the arrival or the leave an estimate.
  load?: string | null; arrive_estimated?: boolean; leave_estimated?: boolean
}
// What an itinerary says, as the Claude API answers it, with an empty string or 0 for what it does not say.
export type ItineraryRead = {
  day: string | null; pickup_name: string | null; pickup_address: string | null; departure_time: string | null
  spot_time: string | null
  stops: StopRead[]; end_name: string | null; end_address: string | null; return_time: string | null
  departure_estimated?: boolean; return_estimated?: boolean
  passengers: number | null; contacts: { name: string | null; phone: string | null }[]; notes: string | null
}
// What a contract says, as the Claude API answers it, with an empty string for what it does not say.
export type ContractRead = {
  signed: boolean; signed_on: string; signed_by: string; trip_day: string; total: number; notes: string
}
// What an insurance certificate says, as the Claude API answers it.
export type CertificateRead = { holder: string; insured: string; parts: { name: string; ends_on: string }[]; notes: string }
// What a medical card says.
export type MedicalRead = { name: string; ends_on: string; notes: string }
// What a licence says.
export type LicenceRead = {
  name: string; ends_on: string; number: string; state: string; class: string; endorsements: string[]; notes: string
}
// What a quote request asks for, as the Claude API answers it, with an empty string, 0 or false for what it does not say.
export type RequestRead = {
  customer: string; contact_name: string; contact_phone: string; contact_email: string; trip_type: string
  start_date: string; end_date: string; spot_time: string; departure_time: string; return_time: string
  pickup_name: string; pickup_address: string; destination: string; dropoff_name: string; dropoff_address: string
  stops: { name: string; address: string; date: string; arrive: string; leave: string }[]
  passengers: number; buses: number; wheelchair: boolean; notes: string
}
// What an invoice reading answers: the company's own invoice to its customer, with any payment it shows received.
export type InvoiceRead = {
  number: string | null; date: string | null; amount: number | null; customer: string | null; notes: string | null
  payments: { amount: number; date: string; method: string; ref: string }[]
}
// What a payment reading answers: a check, a receipt or a transfer's remittance, as the one payment it shows.
export type PaymentRead = {
  amount: number | null; date: string | null; method: string | null; ref: string | null
  payer: string | null; notes: string | null
}
// The ways the editor records a payment.
export const PAYMENT_METHODS = ['Cash', 'Check', 'Card', 'ACH', 'Zelle', 'Other']
export type Kind = 'po' | 'itinerary' | 'contract' | 'invoice' | 'payment' | 'certificate' | 'medical' | 'licence' | 'request'
// The most of a pasted request that is read.
export const MAX_WORDS = 20_000
// The office's own papers a reading takes, named by the page from what their kind does.
export const PAPER_KINDS = new Set<Kind>(['certificate', 'medical', 'licence'])
// The endorsements the driver profile keeps.
const ENDORSEMENTS = ['P', 'S', 'H', 'N', 'T', 'X']
// The papers a reading takes, by their Files tab label.
export const KINDS: Record<string, Kind> = { PO: 'po', Itinerary: 'itinerary', Contract: 'contract', Invoice: 'invoice', Payment: 'payment' }
// A reading, or why there is none: the key refused, no credit left on it,
// the API declined the paper, its answer could not be read, or not reached.
// `usage` is what it used, when the API answered at all.
export type Read = ({ ok: unknown } | { error: 'key-refused' | 'no-credit' | 'declined' | 'unreadable' | 'unavailable' }) & { usage?: Usage }

export type Deps = {
  // The caller's account id, display name and staff profile id when it is staff, or null.
  staff(): Promise<{ id: string; name: string | null; profile?: string | null } | null>
  // The company's key and the caller's own, whichever are linked, each with what it has spent.
  keys(user: string): Promise<Row[]>
  // Keeps a key for the company (`user_id` null) or one person, in place of the one there.
  link(row: Omit<Row, 'id' | 'linked_at' | 'spent_usd'>): Promise<void>
  // Sets the credit typed for the company's key (null) or one person's, from now on.
  credit(user: string | null, amount: number | null): Promise<void>
  // Writes what one call cost to the key that paid.
  spend(row: { connection_id: string; kind: 'reading' | 'answer'; model: string; input_tokens: number
    output_tokens: number; cost_usd: number; profile_id: string | null }): Promise<void>
  // Takes away the company's key (null) or one person's.
  unlink(user: string | null): Promise<void>
  check(key: string): Promise<Checked>
  // A stored file's label and bytes, fetched as the caller, or null.
  document(id: string): Promise<{ label: string; bytes: Uint8Array } | null>
  // The Claude API's reading of a file of that kind with `key`: a
  // certificate's asks for the parts named, and a request's is of its words,
  // its file or both, on the day the page says it is.
  read(key: string, kind: Kind, file: { bytes: Uint8Array; type: string } | null,
    extra?: { parts?: string[]; text?: string; today?: string }): Promise<Read>
}

function headers(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin && ORIGINS.has(origin) ? origin : HOME,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  }
}

// The key a reading by `user` uses: their own, else the company's, else none.
export function keyFor(rows: Row[], user: string): Row | null {
  return rows.find(r => r.user_id === user) ?? rows.find(r => r.user_id === null) ?? null
}

// A key's credit as the page is told it: what was typed, when, and what is left, or null when none was typed.
export function creditOf(row: Row) {
  if (row.credit_usd == null) return null
  const amount = Number(row.credit_usd)
  return { amount, since: row.credit_set_at, left: Math.round((amount - (row.spent_usd ?? 0)) * 100) / 100 }
}

// What the page is told: which keys are linked and their credit, never the keys.
export function statusOf(rows: Row[], user: string) {
  const company = rows.find(r => r.user_id === null)
  const own = rows.find(r => r.user_id === user)
  return {
    company: company ? { end: company.key_end, by: company.linked_by_name, at: company.linked_at, credit: creditOf(company) } : null,
    own: own ? { end: own.key_end, at: own.linked_at, credit: creditOf(own) } : null,
  }
}

// A credit as sent: dollars from 0 to MAX_CREDIT, null to clear it, or undefined when it is not one.
function creditSent(v: unknown): number | null | undefined {
  if (v === null || v === '') return null
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(/[$,\s]/g, '')) : NaN
  return Number.isFinite(n) && n >= 0 && n <= MAX_CREDIT ? Math.round(n * 100) / 100 : undefined
}

// A PDF starts `%PDF-`.
export function isPdf(bytes: Uint8Array): boolean {
  return bytes.length > 5 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-'
}
// Whether a file's bytes are what its type says: a PDF, a JPEG or a PNG.
export function isType(bytes: Uint8Array, type: string): boolean {
  if (type === 'application/pdf') return isPdf(bytes)
  if (type === 'image/jpeg') return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (type === 'image/png') return bytes.length > 8 && bytes[0] === 0x89 && String.fromCharCode(...bytes.slice(1, 4)) === 'PNG'
  return false
}
// A file sent as base64 of a type it must be, or why it is not read.
function fileOf(sent: unknown, type: string): { bytes: Uint8Array; type: string } | { error: 'too-big' | 'not-pdf' } {
  const text = typeof sent === 'string' ? sent : ''
  if (text.length * 0.75 > TYPES[type] + 3) return { error: 'too-big' }
  const bytes = unbase64(text)
  return bytes && isType(bytes, type) ? { bytes, type } : { error: 'not-pdf' }
}

// A file sent as base64, or null when it is not base64.
function unbase64(text: string): Uint8Array | null {
  try {
    const raw = atob(text)
    const bytes = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
    return bytes
  } catch {
    return null
  }
}

const words = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const day = (v: unknown) => (typeof v === 'string' && DAY.test(v) && !Number.isNaN(Date.parse(v))
  && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v ? v : null)
// A time of day as HH:MM on a 24-hour clock, or null.
const clock = (v: unknown) => {
  const m = typeof v === 'string' ? /^(\d{1,2}):(\d{2})$/.exec(v.trim()) : null
  return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : null
}
const PHONE = /^[\d\s()+.\-x]{7,30}$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// The answer kept to its shape: a day as YYYY-MM-DD, an amount of money, and short words.
export function cleanPo(read: PoRead) {
  const amount = typeof read.amount === 'number' && Number.isFinite(read.amount) && read.amount >= 0
    ? Math.round(read.amount * 100) / 100 : null
  const date = day(read.date)
  return {
    purchase_order: { ref: words(read.ref, 100), date, amount },
    customer: words(read.customer, 200),
    notes: words(read.notes, 500),
  }
}

const dollars = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null

/* Payments kept to a payment row's shape, `{ method, amount, date, ref }`: up
   to 10, each with an amount above nothing, a method of the editor's or
   none, and the rest null where the paper does not say. */
const cleanPayments = (read: { method: unknown; amount: unknown; date: unknown; ref: unknown }[]) => read
  .map(p => ({ method: PAYMENT_METHODS.includes(p?.method as string) ? p.method as string : null, amount: dollars(p?.amount),
    date: day(p?.date), ref: words(p?.ref, 60) }))
  .filter(p => p.amount != null && p.amount > 0).slice(0, 10)

// A check, receipt or remittance as the payment it shows, none without an amount, with who paid it.
export function cleanPayment(read: PaymentRead) {
  return { payments: cleanPayments([read]), payer: words(read.payer, 200), notes: words(read.notes, 500) }
}

/* An invoice kept to an invoice row's shape, `{ number, date, amount }`, with
   whom it bills and each payment it shows received. */
export function cleanInvoice(read: InvoiceRead) {
  return {
    invoice: { number: words(read.number, 60), date: day(read.date), amount: dollars(read.amount) },
    payments: cleanPayments(Array.isArray(read.payments) ? read.payments : []),
    customer: words(read.customer, 200),
    notes: words(read.notes, 500),
  }
}

/* An itinerary kept to the shape a draft's fields take, as draft-fields.js
   checks them: times HH:MM, days YYYY-MM-DD, up to 30 stops each with a name
   or an address, up to 5 contacts each with a name, and a headcount of 1 to
   1000. The pickup and the place the group is let off come apart from the
   fields, since the editor fills them only where the leg has none or a bare
   town. So do `loads`, when the group loads at a stop, each { place, day,
   time }, since the route has no field for one, and `estimated`, which of the
   departure and the return the paper marks as an estimate. A stop carries its
   own marks, only where it has the time marked. */
export function cleanItinerary(read: ItineraryRead) {
  const place = (name: unknown, address: unknown) => {
    const n = words(name, 200), a = words(address, 200)
    return n || a ? { name: n, address: a } : null
  }
  const listed = (Array.isArray(read.stops) ? read.stops : []).filter(s => words(s?.name, 200) || words(s?.address, 200)).slice(0, 30)
  const stops = listed.map(s => ({
    name: words(s.name, 200), address: words(s.address, 200),
    arrive: clock(s.arrive), leave: clock(s.leave), date: day(s.date), leave_date: day(s.leave_date),
    ...(s.arrive_estimated === true && clock(s.arrive) ? { arrive_estimated: true } : {}),
    ...(s.leave_estimated === true && clock(s.leave) ? { leave_estimated: true } : {}),
  }))
  const loads = listed.map(s => ({ place: words(s.name, 200) ?? words(s.address, 200), day: day(s.leave_date) ?? day(s.date), time: clock(s.load) }))
    .filter((l, i) => l.time && l.time !== stops[i].leave)
  const contacts = (Array.isArray(read.contacts) ? read.contacts : []).map(c => ({
    name: words(c?.name, 200), phone: typeof c?.phone === 'string' && PHONE.test(c.phone.trim()) ? c.phone.trim() : null,
  })).filter(c => c.name).slice(0, 5)
  const people = typeof read.passengers === 'number' && Number.isInteger(read.passengers)
    && read.passengers >= 1 && read.passengers <= 1000 ? read.passengers : null
  const fields: Record<string, unknown> = {}
  if (clock(read.departure_time)) fields.departure_time = clock(read.departure_time)
  if (clock(read.spot_time)) fields.spot_time = clock(read.spot_time)
  if (clock(read.return_time)) fields.return_time = clock(read.return_time)
  if (people) fields.passengers = people
  if (contacts.length) fields.trip_contacts = contacts.map(c => (c.phone ? { name: c.name, phone: c.phone } : { name: c.name }))
  if (stops.length) fields.stops = stops
  return {
    fields,
    day: day(read.day),
    pickup: place(read.pickup_name, read.pickup_address),
    end: place(read.end_name, read.end_address),
    loads,
    estimated: [['departure_time', read.departure_estimated], ['return_time', read.return_estimated]]
      .filter(([key, marked]) => marked === true && fields[key as string]).map(([key]) => key as string),
    notes: words(read.notes, 800),
  }
}

/* A contract kept to the shape a draft's `contract` takes, `{ signed_on,
   signed_by }`, which only a contract the customer signed carries. */
export function cleanContract(read: ContractRead) {
  const signed = read.signed === true
  return {
    signed,
    contract: signed ? { signed_on: day(read.signed_on), signed_by: words(read.signed_by, 200) } : null,
    day: day(read.trip_day),
    total: typeof read.total === 'number' && Number.isFinite(read.total) && read.total > 0 ? Math.round(read.total * 100) / 100 : null,
    notes: words(read.notes, 500),
  }
}

/* A certificate kept to the parts the page asked for, each by its name as
   the page gave it and a day, the parts it does not show left out. */
export function cleanCertificate(read: CertificateRead, names: string[]) {
  const parts: { name: string; ends_on: string }[] = []
  for (const part of Array.isArray(read.parts) ? read.parts : []) {
    const name = names.find(n => n.toLowerCase() === String(part?.name ?? '').trim().toLowerCase())
    const ends = day(part?.ends_on)
    if (name && ends && !parts.some(p => p.name === name)) parts.push({ name, ends_on: ends })
  }
  return { holder: words(read.holder, 200), insured: words(read.insured, 200), parts, notes: words(read.notes, 500) }
}

// A medical card kept to a name and a day.
export function cleanMedical(read: MedicalRead) {
  return { name: words(read.name, 200), ends_on: day(read.ends_on), notes: words(read.notes, 500) }
}

/* A licence kept to the profile's own fields: a state of two letters, a class
   of A, B or C, and the endorsements the profile has a box for. */
export function cleanLicence(read: LicenceRead) {
  const state = typeof read.state === 'string' ? read.state.trim().toUpperCase() : ''
  const cdl = typeof read.class === 'string' ? read.class.trim().toUpperCase() : ''
  const letters = (Array.isArray(read.endorsements) ? read.endorsements : [])
    .map(e => String(e ?? '').trim().toUpperCase())
  return {
    name: words(read.name, 200),
    ends_on: day(read.ends_on),
    number: words(read.number, 40),
    state: /^[A-Z]{2}$/.test(state) ? state : null,
    class: ['A', 'B', 'C'].includes(cdl) ? cdl : null,
    endorsements: ENDORSEMENTS.filter(e => letters.includes(e)),
    notes: words(read.notes, 500),
  }
}

/* A request kept to the fields a draft takes, as scheduler/draft-fields.js
   checks them, each left out where the request does not say. A round trip's
   destination is a stop on the way when the request names no other, and a
   one-way trip's is where it ends, as a website request's Start trip lays
   them. */
export function cleanRequest(read: RequestRead) {
  const fields: Record<string, unknown> = {}
  const put = (key: string, value: unknown) => { if (value != null && value !== '') fields[key] = value }
  put('customer', words(read.customer, 200))
  put('booking_contact_name', words(read.contact_name, 200))
  const phone = typeof read.contact_phone === 'string' ? read.contact_phone.trim() : ''
  if (PHONE.test(phone)) put('booking_contact_phone', phone)
  const email = typeof read.contact_email === 'string' ? read.contact_email.trim() : ''
  if (EMAIL.test(email) && email.length <= 200) put('booking_contact_email', email)
  const type = ['round_trip', 'one_way'].includes(read.trip_type) ? read.trip_type : null
  put('trip_type', type)
  const start = day(read.start_date)
  const end = day(read.end_date)
  put('start_date', start)
  if (start && end && end >= start) put('end_date', end)
  put('departure_time', clock(read.departure_time))
  put('spot_time', clock(read.spot_time))
  if (type !== 'one_way') put('return_time', clock(read.return_time))
  put('pickup_location', words(read.pickup_name, 200))
  put('pickup_address', words(read.pickup_address, 200))
  const destination = words(read.destination, 200)
  put('destination', destination)
  if (type === 'one_way') {
    put('dropoff_location', words(read.dropoff_name, 200))
    put('dropoff_address', words(read.dropoff_address, 200))
  }
  const stops = (Array.isArray(read.stops) ? read.stops : []).map(s => {
    const stop: Record<string, string> = {}
    for (const [key, value] of [['name', words(s?.name, 200)], ['address', words(s?.address, 200)],
      ['date', day(s?.date)], ['arrive', clock(s?.arrive)], ['leave', clock(s?.leave)]] as const) if (value) stop[key] = value
    return stop
  }).filter(s => s.name || s.address).slice(0, 30)
  if (stops.length) fields.stops = stops
  else if (type === 'round_trip' && destination) fields.stops = [{ name: destination }]
  const people = typeof read.passengers === 'number' && Number.isInteger(read.passengers)
    && read.passengers >= 1 && read.passengers <= 1000 ? read.passengers : null
  put('passengers', people)
  if (typeof read.buses === 'number' && Number.isInteger(read.buses) && read.buses > 1 && read.buses <= 50) put('bus_count', read.buses)
  if (read.wheelchair === true) fields.req_ada = true
  return { fields, notes: words(read.notes, 800) }
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const origin = req.headers.get('origin')
  const base = headers(origin)
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...base, 'Content-Type': 'application/json' } })

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: base })
  if (req.method !== 'POST') return reply(405, { error: 'method' })
  if (!/^Bearer\s+\S+/i.test(req.headers.get('authorization') ?? '')) return reply(401, { error: 'log-in' })

  let staff: { id: string; name: string | null; profile?: string | null } | null
  try {
    staff = await deps.staff()
  } catch {
    return reply(502, { error: 'unavailable' })
  }
  if (!staff) return reply(403, { error: 'not-staff' })

  let body: {
    action?: unknown; key?: unknown; scope?: unknown; document?: unknown
    paper?: unknown; type?: unknown; file?: unknown; parts?: unknown; text?: unknown; today?: unknown; credit?: unknown
  } = {}
  try { body = await req.json() } catch { /* no body is no action */ }
  const scope = body.scope === 'company' ? null : body.scope === 'me' ? staff.id : undefined
  const who = staff
  // A reading writes what it cost to the key that paid, and a lost write never loses the reading.
  const read = async (key: Row, kind: Kind, file: { bytes: Uint8Array; type: string } | null,
    extra?: { parts?: string[]; text?: string; today?: string }): Promise<Read> => {
    const got = await deps.read(key.api_key, kind, file, extra)
    if (got.usage) {
      try {
        await deps.spend({ connection_id: key.id, kind: 'reading', model: got.usage.model, input_tokens: got.usage.input_tokens,
          output_tokens: got.usage.output_tokens, cost_usd: costOf(got.usage), profile_id: who.profile ?? null })
      } catch { /* the reading stands; the credit left is short of this one */ }
    }
    return got
  }

  try {
    if (body.action === 'status') return reply(200, statusOf(await deps.keys(staff.id), staff.id))

    if (body.action === 'link') {
      if (scope === undefined) return reply(400, { error: 'scope' })
      const key = typeof body.key === 'string' ? body.key.trim() : ''
      if (!KEY.test(key)) return reply(400, { error: 'key-shape' })
      const credit = body.credit === undefined ? null : creditSent(body.credit)
      if (credit === undefined) return reply(400, { error: 'credit' })
      const checked = await deps.check(key)
      if (checked === 'unavailable') return reply(502, { error: 'unavailable' })
      if (checked !== 'ok') return reply(400, { error: checked })
      await deps.link({ user_id: scope, api_key: key, key_end: key.slice(-4), linked_by: staff.id, linked_by_name: staff.name,
        credit_usd: credit, credit_set_at: credit == null ? null : new Date().toISOString() })
      return reply(200, statusOf(await deps.keys(staff.id), staff.id))
    }

    if (body.action === 'credit') {
      if (scope === undefined) return reply(400, { error: 'scope' })
      const credit = creditSent(body.credit)
      if (credit === undefined) return reply(400, { error: 'credit' })
      if (!(await deps.keys(staff.id)).some(r => r.user_id === scope)) return reply(400, { error: 'no-key' })
      await deps.credit(scope, credit)
      return reply(200, statusOf(await deps.keys(staff.id), staff.id))
    }

    if (body.action === 'remove') {
      if (scope === undefined) return reply(400, { error: 'scope' })
      await deps.unlink(scope)
      return reply(200, statusOf(await deps.keys(staff.id), staff.id))
    }

    if (body.action === 'read') {
      const id = typeof body.document === 'string' ? body.document : String(body.document ?? '')
      if (!ID.test(id)) return reply(400, { error: 'document' })
      const key = keyFor(await deps.keys(staff.id), staff.id)
      if (!key) return reply(400, { error: 'no-key' })
      const doc = await deps.document(id)
      if (!doc) return reply(404, { error: 'document' })
      const kind = Object.hasOwn(KINDS, doc.label) ? KINDS[doc.label] : null
      if (!kind) return reply(400, { error: 'kind' })
      if (!isPdf(doc.bytes)) return reply(400, { error: 'not-pdf' })
      if (doc.bytes.length > MAX_BYTES) return reply(400, { error: 'too-big' })
      const got = await read(key, kind, { bytes: doc.bytes, type: 'application/pdf' })
      if ('error' in got) return reply(got.error === 'unavailable' ? 502 : 400, { error: got.error })
      return reply(200, kind === 'po' ? cleanPo(got.ok as PoRead)
        : kind === 'invoice' ? cleanInvoice(got.ok as InvoiceRead)
          : kind === 'payment' ? cleanPayment(got.ok as PaymentRead)
          : kind === 'itinerary' ? cleanItinerary(got.ok as ItineraryRead) : cleanContract(got.ok as ContractRead))
    }

    if (body.action === 'read-paper') {
      const kind = typeof body.paper === 'string' && PAPER_KINDS.has(body.paper as Kind) ? body.paper as Kind : null
      const names = Array.isArray(body.parts)
        ? [...new Set(body.parts.filter(p => typeof p === 'string').map(p => (p as string).trim()).filter(p => p && p.length <= 60))].slice(0, 10)
        : []
      if (!kind || (kind === 'certificate' && !names.length)) return reply(400, { error: 'kind' })
      const type = typeof body.type === 'string' && Object.hasOwn(TYPES, body.type) ? body.type : null
      if (!type) return reply(400, { error: 'not-pdf' })
      const key = keyFor(await deps.keys(staff.id), staff.id)
      if (!key) return reply(400, { error: 'no-key' })
      const file = fileOf(body.file, type)
      if ('error' in file) return reply(400, file)
      const got = await read(key, kind, file, { parts: names })
      if ('error' in got) return reply(got.error === 'unavailable' ? 502 : 400, { error: got.error })
      return reply(200, kind === 'certificate' ? cleanCertificate(got.ok as CertificateRead, names)
        : kind === 'medical' ? cleanMedical(got.ok as MedicalRead) : cleanLicence(got.ok as LicenceRead))
    }

    if (body.action === 'read-request') {
      const text = typeof body.text === 'string' ? body.text.trim() : ''
      const sent = body.file != null
      if (!text && !sent) return reply(400, { error: 'empty' })
      if (text.length > MAX_WORDS) return reply(400, { error: 'too-big' })
      let file: { bytes: Uint8Array; type: string } | null = null
      if (sent) {
        const type = typeof body.type === 'string' && Object.hasOwn(TYPES, body.type) ? body.type : null
        if (!type) return reply(400, { error: 'not-pdf' })
        const got = fileOf(body.file, type)
        if ('error' in got) return reply(400, got)
        file = got
      }
      const key = keyFor(await deps.keys(staff.id), staff.id)
      if (!key) return reply(400, { error: 'no-key' })
      const today = day(body.today) ?? new Date().toISOString().slice(0, 10)
      const got = await read(key, 'request', file, { text, today })
      if ('error' in got) return reply(got.error === 'unavailable' ? 502 : 400, { error: got.error })
      return reply(200, cleanRequest(got.ok as RequestRead))
    }
  } catch {
    return reply(502, { error: 'unavailable' })
  }

  return reply(400, { error: 'action' })
}
