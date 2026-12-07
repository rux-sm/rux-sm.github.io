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
const HOME = 'https://rux-sm.github.io'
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
  // Intuit's, and only Intuit's.
  fetch(url: string, init: RequestInit): Promise<Response>
}

type State = { u: string; o: string; e: number; n: string }

type Item = { id: string; name: string }
type Field = { id: string; name: string; max: number }
type Saved = { realm?: string | null; items?: Record<string, string | null>; po_field?: string | null }
type Choice = { items: Record<string, Item | null>; poField: Field | null }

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
    console.warn(`quickbooks ${path} ${r.status} tid ${r.headers.get('intuit_tid') ?? ''}`)
    throw new Error(`quickbooks ${path} ${r.status}`)
  }
  return r.json()
}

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
  if (req.method === 'GET' && url.pathname.split('/').pop() === 'callback') return callback(url, deps)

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

  let body: { action?: unknown; realm?: unknown } = {}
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
    return reply(200, { practice_keys: config.practice, connections })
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
        },
      })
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
