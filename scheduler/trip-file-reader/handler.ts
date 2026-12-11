// What `trip-file-reader` answers, with no imports, so it runs the same in the
// Edge runtime and under Node, where scheduler/tools/check-trip-file-reader.mjs
// sends it a stand-in table and a stand-in Claude API. It keeps the Claude API
// keys that turn on reading a trip's files, by the Settings page's Claude tile,
// and reads a trip's PO with them for the trip editor.
//
// TWO KINDS OF KEY: the company's, a row with no `user_id`, which everyone at
// the company reads with, and a person's own, a row with their `user_id`,
// which only they read with and only they see. A reading uses the reader's own
// key when they have one, else the company's. Any staff account can link,
// replace or remove the company's key; a person's own is theirs alone.
//
// THE KEYS live in `claude_connections`, which no account can read; only the
// service role reaches it. A key never comes back: the page learns only which
// keys are linked, each one's last four characters, and who linked it when.
//
// LINK CHECKS THE KEY FIRST by asking the Claude API for the model a reading
// uses, which costs nothing, and keeps nothing when the API refuses it.
//
// A READING takes a stored file's `trip_documents` id, fetches the file as
// the caller, so it opens only what they could, and sends it to the Claude API
// with the caller's own key or else the company's. A PO answers its number,
// date, amount and the customer it is made out to, each null where the paper
// does not say, and a note of what it leaves unclear. It writes nothing: the
// editor lays the answer in to check, and its Save is the only writer.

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

export type Row = {
  id: string
  user_id: string | null
  api_key: string
  key_end: string
  linked_by: string | null
  linked_by_name: string | null
  linked_at: string
}

// What the API said of a key: kept, refused, without the model a reading
// uses, or not reached.
export type Checked = 'ok' | 'refused' | 'no-model' | 'unavailable'

// What a PO says, as the Claude API answers it.
export type PoRead = { ref: string | null; date: string | null; amount: number | null; customer: string | null; notes: string | null }
// A reading, or why there is none: the key refused, no credit left on it,
// the API declined the paper, its answer could not be read, or not reached.
export type Read = { ok: PoRead } | { error: 'key-refused' | 'no-credit' | 'declined' | 'unreadable' | 'unavailable' }

export type Deps = {
  // The caller's account id and display name when it is staff, or null.
  staff(): Promise<{ id: string; name: string | null } | null>
  // The company's key and the caller's own, whichever are linked.
  keys(user: string): Promise<Row[]>
  // Keeps a key for the company (`user_id` null) or one person, in place of the one there.
  link(row: Omit<Row, 'id' | 'linked_at'>): Promise<void>
  // Takes away the company's key (null) or one person's.
  unlink(user: string | null): Promise<void>
  check(key: string): Promise<Checked>
  // A stored file's label and bytes, fetched as the caller, or null.
  document(id: string): Promise<{ label: string; bytes: Uint8Array } | null>
  // The Claude API's reading of a PO with `key`.
  readPo(key: string, pdf: Uint8Array): Promise<Read>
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

// What the page is told: which keys are linked, never the keys.
export function statusOf(rows: Row[], user: string) {
  const company = rows.find(r => r.user_id === null)
  const own = rows.find(r => r.user_id === user)
  return {
    company: company ? { end: company.key_end, by: company.linked_by_name, at: company.linked_at } : null,
    own: own ? { end: own.key_end, at: own.linked_at } : null,
  }
}

// A PDF starts `%PDF-`.
export function isPdf(bytes: Uint8Array): boolean {
  return bytes.length > 5 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-'
}

// The answer kept to its shape: a day as YYYY-MM-DD, an amount of money, and short words.
export function cleanPo(read: PoRead) {
  const words = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
  const amount = typeof read.amount === 'number' && Number.isFinite(read.amount) && read.amount >= 0
    ? Math.round(read.amount * 100) / 100 : null
  const date = typeof read.date === 'string' && DAY.test(read.date) && !Number.isNaN(Date.parse(read.date)) ? read.date : null
  return {
    purchase_order: { ref: words(read.ref, 100), date, amount },
    customer: words(read.customer, 200),
    notes: words(read.notes, 500),
  }
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const origin = req.headers.get('origin')
  const base = headers(origin)
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...base, 'Content-Type': 'application/json' } })

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: base })
  if (req.method !== 'POST') return reply(405, { error: 'method' })
  if (!/^Bearer\s+\S+/i.test(req.headers.get('authorization') ?? '')) return reply(401, { error: 'log-in' })

  let staff: { id: string; name: string | null } | null
  try {
    staff = await deps.staff()
  } catch {
    return reply(502, { error: 'unavailable' })
  }
  if (!staff) return reply(403, { error: 'not-staff' })

  let body: { action?: unknown; key?: unknown; scope?: unknown; document?: unknown } = {}
  try { body = await req.json() } catch { /* no body is no action */ }
  const scope = body.scope === 'company' ? null : body.scope === 'me' ? staff.id : undefined

  try {
    if (body.action === 'status') return reply(200, statusOf(await deps.keys(staff.id), staff.id))

    if (body.action === 'link') {
      if (scope === undefined) return reply(400, { error: 'scope' })
      const key = typeof body.key === 'string' ? body.key.trim() : ''
      if (!KEY.test(key)) return reply(400, { error: 'key-shape' })
      const checked = await deps.check(key)
      if (checked === 'unavailable') return reply(502, { error: 'unavailable' })
      if (checked !== 'ok') return reply(400, { error: checked })
      await deps.link({ user_id: scope, api_key: key, key_end: key.slice(-4), linked_by: staff.id, linked_by_name: staff.name })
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
      if (doc.label !== 'PO') return reply(400, { error: 'kind' })
      if (!isPdf(doc.bytes)) return reply(400, { error: 'not-pdf' })
      if (doc.bytes.length > MAX_BYTES) return reply(400, { error: 'too-big' })
      const read = await deps.readPo(key.api_key, doc.bytes)
      if ('error' in read) return reply(read.error === 'unavailable' ? 502 : 400, { error: read.error })
      return reply(200, cleanPo(read.ok))
    }
  } catch {
    return reply(502, { error: 'unavailable' })
  }

  return reply(400, { error: 'action' })
}
