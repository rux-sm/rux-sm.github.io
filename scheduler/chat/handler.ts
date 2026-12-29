// What `scheduler-chat` answers. It imports nothing but the file reader's
// rules for which key pays and what a call costs, so it runs the same in the
// Edge runtime and under Node, where scheduler/tools/check-chat.mjs sends it
// a stand-in database and a stand-in Claude.
//
// A STAFF MEMBER ASKS RUX by posting a chat message marked `to_rux`, in the
// team room or in their own thread, `private_to` them, then sending its id
// here. The question must be theirs and not yet answered. Rux reads it with
// their last few exchanges with Rux in the same place, answers through the
// connector's tools, run as the asker so it sees only what their pages show,
// and the answer is posted as Rux's message, which only this function can
// write and the database puts where its question is.
//
// RUX CHANGES NOTHING BY ITSELF. A trip change, a new trip or a driver's time
// off comes back as a button on Rux's message that opens it filled in for the
// person's Save or Done; a task is a button that adds it; a reply to a
// customer is text with a Copy button. Rux never sends an email or a text.
//
// IT PAYS with the asker's own Claude key, else the company's, as
// `trip-file-reader` reads them, and writes what the answer cost to
// `claude_spend`. Someone with neither key is refused.

import { costOf, keyFor, type Row, type Usage } from '../trip-file-reader/handler.ts'

// The pages that ask: the site, and its log-in preview.
export const ORIGINS = new Set(['https://ruxio.net', 'https://rux-sm.github.io', 'http://localhost:8641'])
const HOME = 'https://ruxio.net'
// A chat message holds at most this many characters.
export const MAX_BODY = 2000
// How many of the asker's earlier exchanges with Rux, in the question's place, it reads.
export const HISTORY = 3
// The kinds of record a message links to, as the team chat draws them.
export const LINK_KINDS = new Set(['trip', 'customer', 'contact', 'driver', 'bus', 'location'])
const MAX_LINKS = 8
const MAX_ACTIONS = 4

export type Staff = { id: string; name: string | null; profile: string }
export type Question = { id: number; author_id: string | null; body: string; to_rux: boolean; private_to: string | null }
export type Exchange = { question: string; answer: string }
export type Link = { kind: string; id: string; label: string; date?: string | null }
// A button on Rux's message: a link that opens something filled in, a task to
// add, or text to copy.
export type Action =
  | { type: 'open'; label: string; href: string }
  | { type: 'task'; label: string; task: Record<string, unknown> }
  | { type: 'copy'; label: string; text: string }
// What asking Claude came to: the answer and what it attaches, or why there is none.
export type Asked =
  | { ok: { text: string; links: Link[]; actions: Action[] }; usage: Usage[] }
  | { error: 'key-refused' | 'no-credit' | 'declined' | 'unavailable'; usage: Usage[] }

export type Deps = {
  staff(): Promise<Staff | null>
  // A chat message as the asker reads it, or null.
  question(id: number): Promise<Question | null>
  // Whether Rux has already answered it.
  answered(id: number): Promise<boolean>
  // The company's key and the asker's own, whichever are linked.
  keys(user: string): Promise<Row[]>
  // The asker's last exchanges with Rux before this question, oldest first:
  // those of their own thread when `thread` names it, else those in the room.
  history(profile: string, thread: string | null, before: number, count: number): Promise<Exchange[]>
  ask(key: string, input: { question: string; history: Exchange[]; asker: string; today: string }): Promise<Asked>
  // Posts Rux's message, where its question is, and answers its id.
  post(row: { body: string; reply_to: number; links: Link[]; actions: Action[] }): Promise<number>
  spend(row: { connection_id: string; kind: 'answer'; model: string; input_tokens: number
    output_tokens: number; cost_usd: number; profile_id: string | null }): Promise<void>
  // Today in the office's own time zone, as YYYY-MM-DD.
  today(): string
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

// An answer kept to a chat message, which shows text as it is written: no
// bold or heading marks, at most MAX_BODY characters, a long one cut at a
// line or a word and ending with how to get the rest.
export function fit(text: string): string {
  const t = text.replace(/\r\n/g, '\n').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1')
    .replace(/^#{1,6}\s+/gm, '').replace(/\n{3,}/g, '\n\n').trim()
  if (t.length <= MAX_BODY) return t
  const more = '\n\n… Ask me for the rest.'
  const room = t.slice(0, MAX_BODY - more.length)
  const cut = Math.max(room.lastIndexOf('\n'), room.lastIndexOf(' '))
  return `${room.slice(0, cut > MAX_BODY / 2 ? cut : room.length).trimEnd()}${more}`
}

// The links Rux attaches, each a kind the chat draws with an id and a label, and no repeats.
export function cleanLinks(links: unknown): Link[] {
  const out: Link[] = []
  for (const l of Array.isArray(links) ? links : []) {
    const kind = typeof l?.kind === 'string' ? l.kind : ''
    const id = typeof l?.id === 'string' ? l.id.trim() : ''
    const label = typeof l?.label === 'string' ? l.label.trim().slice(0, 80) : ''
    if (!LINK_KINDS.has(kind) || !id || id.length > 80 || !label) continue
    if (out.some(o => o.kind === kind && o.id === id)) continue
    const date = typeof l?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(l.date) ? l.date : null
    out.push({ kind, id, label, ...(date ? { date } : {}) })
  }
  return out.slice(0, MAX_LINKS)
}

// The buttons Rux attaches: a link only to the scheduler itself, a task, or
// text to copy, each with a short label, at most MAX_ACTIONS.
export function cleanActions(actions: unknown, scheduler: string): Action[] {
  const out: Action[] = []
  for (const a of Array.isArray(actions) ? actions : []) {
    const label = typeof a?.label === 'string' ? a.label.trim().slice(0, 40) : ''
    if (!label) continue
    if (a.type === 'open' && typeof a.href === 'string' && a.href.startsWith(scheduler)) out.push({ type: 'open', label, href: a.href })
    else if (a.type === 'copy' && typeof a.text === 'string' && a.text.trim()) out.push({ type: 'copy', label, text: a.text.trim().slice(0, MAX_BODY) })
    else if (a.type === 'task' && a.task && typeof a.task === 'object' && typeof a.task.body === 'string' && a.task.body.trim()) {
      out.push({ type: 'task', label, task: a.task })
    }
  }
  return out.slice(0, MAX_ACTIONS)
}

// The words of an answer, from the rounds Claude took to make it, oldest
// first: the last round's, or, when that one says nothing, those of the
// latest round that put a link or a button on the message. Claude often
// writes its whole answer beside those calls and then ends with nothing, as
// it has said it all; words beside a look-up are about the looking, so they
// are no answer.
export function answerWords(rounds: { text: string; dressed: boolean }[]): string {
  const last = rounds.at(-1)?.text.trim() ?? ''
  if (last) return last
  return rounds.findLast(r => r.dressed && r.text.trim())?.text.trim() ?? ''
}

// What Rux says in the room when it could not answer.
export const SORRY: Record<string, string> = {
  'key-refused': "I couldn't answer: Claude refused the linked key. Link a new one in Settings → Office → Claude.",
  'no-credit': "I couldn't answer: the linked Claude key has no credit left. Add credit in the Claude Console.",
  'declined': "I can't help with that one.",
  'unavailable': "I couldn't reach Claude just now. Ask me again in a minute.",
}

// One row for what an answer cost, from every call it made, by the model that answered most.
export function spentOn(usage: Usage[]) {
  if (!usage.length) return null
  const total = (k: keyof Usage) => usage.reduce((t, u) => t + Number(u[k] ?? 0), 0)
  return {
    model: usage.at(-1)!.model,
    input_tokens: total('input_tokens') + total('cache_creation_input_tokens') + total('cache_read_input_tokens'),
    output_tokens: total('output_tokens'),
    cost_usd: Math.round(usage.reduce((t, u) => t + costOf(u), 0) * 10_000) / 10_000,
  }
}

export async function handle(req: Request, deps: Deps, scheduler: string): Promise<Response> {
  const origin = req.headers.get('origin')
  const base = headers(origin)
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...base, 'Content-Type': 'application/json' } })

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: base })
  if (req.method !== 'POST') return reply(405, { error: 'method' })
  if (!/^Bearer\s+\S+/i.test(req.headers.get('authorization') ?? '')) return reply(401, { error: 'log-in' })

  let staff: Staff | null
  try {
    staff = await deps.staff()
  } catch {
    return reply(502, { error: 'unavailable' })
  }
  if (!staff) return reply(403, { error: 'not-staff' })

  let body: { message?: unknown } = {}
  try { body = await req.json() } catch { /* no body is no message */ }
  const id = typeof body.message === 'number' ? body.message : Number(body.message)
  if (!Number.isSafeInteger(id) || id <= 0) return reply(400, { error: 'message' })

  try {
    const question = await deps.question(id)
    if (!question || !question.to_rux) return reply(404, { error: 'message' })
    if (question.author_id !== staff.profile) return reply(403, { error: 'not-yours' })
    if (await deps.answered(id)) return reply(409, { error: 'answered' })
    const key = keyFor(await deps.keys(staff.id), staff.id)
    if (!key) return reply(400, { error: 'no-key' })

    const history = await deps.history(staff.profile, question.private_to, id, HISTORY)
    const asked = await deps.ask(key.api_key, {
      question: question.body, history, asker: staff.name ?? 'A staff member', today: deps.today(),
    })
    const spent = spentOn(asked.usage)
    if (spent) {
      try {
        await deps.spend({ connection_id: key.id, kind: 'answer', profile_id: staff.profile, ...spent })
      } catch { /* the answer stands; the credit left is short of this one */ }
    }
    // Two presses can race; the second posts nothing.
    if (await deps.answered(id)) return reply(409, { error: 'answered' })
    const row = 'ok' in asked
      ? { body: fit(asked.ok.text) || 'I found nothing to say to that.', reply_to: id,
        links: cleanLinks(asked.ok.links), actions: cleanActions(asked.ok.actions, scheduler) }
      : { body: SORRY[asked.error], reply_to: id, links: [], actions: [] }
    const posted = await deps.post(row)
    return 'ok' in asked ? reply(200, { answer: posted }) : reply(asked.error === 'unavailable' ? 502 : 400, { error: asked.error, answer: posted })
  } catch {
    return reply(502, { error: 'unavailable' })
  }
}
