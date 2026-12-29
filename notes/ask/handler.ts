// What `notes-ask` answers. It imports only what a call to Claude costs, so it
// runs the same in the Edge runtime and under Node, where tools/check-ask.mjs
// sends it a stand-in database and a stand-in Claude.
//
// THE OWNER ALONE may call it, checked on their own log-in, because each answer
// costs money and the private shelf is the owner's. It takes one action:
//   status   which key is linked, by its last four characters, this month's
//            spending and the limit; never the key
//   link     keeps a key, once Claude takes it
//   remove   forgets the key
//   ask      answers a question from the library
//   mark     says an answer was not right, or takes that back
//
// AN ANSWER WITHOUT A CITATION IS NOT SHOWN. The library has nothing on it, and
// the page is told so.
//
// THE MONTHLY LIMIT is kept here, not in the Claude Console, because the key
// may be one another app uses. A question is written down with RESERVE as its
// cost before Claude is asked, and with what it came to after, so an answer
// that was never written down is never paid for, and one whose cost was lost
// counts for more than it cost.

import { costOf, type Usage } from '../../scheduler/trip-file-reader/handler.ts'

// The pages that ask: the site, and its log-in preview.
export const ORIGINS = new Set(['https://ruxio.net', 'http://localhost:8641'])
const HOME = 'https://ruxio.net'
// What a question holds back from the month's limit until its cost is known.
export const RESERVE = 0.5
export const MAX_QUESTION = 500
// How many earlier exchanges go with a question, and how much of each.
export const HISTORY = 3
const MAX_ANSWER = 4000
const MAX_LINKS = 3
const KEY = /^[A-Za-z0-9_-]{20,300}$/

export type Key = { api_key: string; key_end: string; linked_at: string; month_limit_usd: number }
export type Exchange = { question: string; answer: string }
export type Cited = { source: string; title: string; href: string | null; walked: boolean | null }
export type Link = { title: string; href: string; walked: boolean | null }
export type Asked =
  | { ok: { text: string; cited: Cited[] }; usage: Usage[] }
  | { error: 'key-refused' | 'no-credit' | 'declined' | 'unavailable'; usage: Usage[] }
export type Outcome = 'answered' | 'not-found' | 'declined' | 'failed'

export type Deps = {
  // The caller's id when they are the owner, else null.
  owner(): Promise<string | null>
  key(user: string): Promise<Key | null>
  // What Claude says of a key.
  check(key: string): Promise<'ok' | 'refused' | 'no-model' | 'unavailable'>
  link(user: string, key: string, end: string): Promise<void>
  unlink(user: string): Promise<void>
  // What the owner's questions have cost since `from`.
  spent(user: string, from: string): Promise<number>
  // Writes a question down with what it holds back, and answers its id.
  open(row: { user_id: string; question: string; cost_usd: number }): Promise<string>
  close(id: string, row: { outcome: Outcome; answer: string | null; links: Link[]; model: string | null; cost_usd: number }): Promise<void>
  mark(user: string, id: string, wrong: boolean): Promise<void>
  ask(key: string, input: { question: string; history: Exchange[] }): Promise<Asked>
  now(): Date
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

// The month a day is in, from its first moment, as the Claude Console counts it.
export const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()

// The pages an answer cites, each once by its address, at most MAX_LINKS.
export function linksOf(cited: Cited[]): Link[] {
  const out = new Map<string, Link>()
  for (const { href, title, walked } of cited) if (href && !out.has(href)) out.set(href, { href, title, walked })
  return [...out.values()].slice(0, MAX_LINKS)
}

// The earlier exchanges as sent: whole ones only, the last few, each kept short.
export function historyOf(sent: unknown): Exchange[] {
  return (Array.isArray(sent) ? sent : [])
    .filter(x => typeof x?.question === 'string' && x.question.trim() && typeof x?.answer === 'string' && x.answer.trim())
    .slice(-HISTORY).map(x => ({ question: x.question.trim().slice(0, MAX_QUESTION), answer: x.answer.trim().slice(0, MAX_ANSWER) }))
}

const total = (usage: Usage[]) => Math.round(usage.reduce((t, u) => t + costOf(u), 0) * 10_000) / 10_000

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const base = headers(req.headers.get('origin'))
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...base, 'Content-Type': 'application/json' } })

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: base })
  if (req.method !== 'POST') return reply(405, { error: 'method' })
  if (!/^Bearer\s+\S+/i.test(req.headers.get('authorization') ?? '')) return reply(401, { error: 'log-in' })

  let body: { action?: unknown; key?: unknown; question?: unknown; history?: unknown; id?: unknown; wrong?: unknown } = {}
  try { body = await req.json() ?? {} } catch { /* no body is no action */ }

  try {
    const user = await deps.owner()
    if (!user) return reply(403, { error: 'not-owner' })
    const spent = () => deps.spent(user, monthStart(deps.now()))
    const status = async () => {
      const key = await deps.key(user)
      return reply(200, key
        ? { key: { end: key.key_end, at: key.linked_at }, limit: Number(key.month_limit_usd), spent: await spent() }
        : { key: null })
    }

    if (body.action === 'status') return await status()

    if (body.action === 'link') {
      const key = typeof body.key === 'string' ? body.key.trim() : ''
      if (!KEY.test(key)) return reply(400, { error: 'key-shape' })
      const said = await deps.check(key)
      if (said !== 'ok') return reply(said === 'unavailable' ? 502 : 400, { error: said })
      await deps.link(user, key, key.slice(-4))
      return await status()
    }

    if (body.action === 'remove') {
      await deps.unlink(user)
      return await status()
    }

    if (body.action === 'mark') {
      if (typeof body.id !== 'string' || !/^[0-9a-f-]{36}$/.test(body.id)) return reply(400, { error: 'id' })
      await deps.mark(user, body.id, body.wrong === true)
      return reply(200, { wrong: body.wrong === true })
    }

    if (body.action === 'ask') {
      const question = typeof body.question === 'string' ? body.question.trim() : ''
      if (!question || question.length > MAX_QUESTION) return reply(400, { error: 'question' })
      const key = await deps.key(user)
      if (!key) return reply(400, { error: 'no-key' })
      if (await spent() + RESERVE > Number(key.month_limit_usd)) return reply(400, { error: 'limit' })

      const id = await deps.open({ user_id: user, question, cost_usd: RESERVE })
      const asked = await deps.ask(key.api_key, { question, history: historyOf(body.history) })
      const answer = 'ok' in asked && asked.ok.cited.length ? asked.ok.text.trim() : ''
      const links = 'ok' in asked ? linksOf(asked.ok.cited) : []
      const outcome: Outcome = 'ok' in asked ? (answer ? 'answered' : 'not-found') : asked.error === 'declined' ? 'declined' : 'failed'
      try {
        await deps.close(id, { outcome, answer: answer || null, links: answer ? links : [], model: asked.usage.at(-1)?.model ?? null, cost_usd: total(asked.usage) })
      } catch { /* the answer stands, and what it held back stays counted */ }
      if (!('ok' in asked)) return reply(asked.error === 'unavailable' ? 502 : 400, { error: asked.error })
      return reply(200, answer ? { id, found: true, answer, links } : { id, found: false })
    }

    return reply(400, { error: 'action' })
  } catch (err) {
    console.warn(`notes-ask: ${(err as Error).message}`)
    return reply(502, { error: 'unavailable' })
  }
}
