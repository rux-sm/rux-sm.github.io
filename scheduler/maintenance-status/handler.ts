// What `maintenance-status` answers, with no imports, so it runs the same in
// the Edge runtime and under Node, where
// scheduler/tools/check-maintenance-status.mjs sends it invented legs and
// paths. The maintenance link asks it once a minute while a bar's details are
// open, with the link's token, and gets back, for each bus on a leg now:
//   yard  the bus has not left: it has reached none of its leg's stops and
//         stands within road.js's reach of the yard;
//   road  it is out on its leg by road.js's `isOut`, with `back` the time it
//         is expected in once its next stop is at the yard, the return or a
//         drop-off there before it, and null before;
//   back  it is home from its leg by road.js's `homeOf`, a return a person
//         marked too, with `back` the time it came into the yard, null where
//         nobody knows it.
// Nothing else leaves by the link, because it opens without a log-in: never a
// town, a street or a point on the map, how fast a bus goes or who drives it, nor
// where one is that is not out on its leg.
//
// STAFF ARE TOLD MORE, OF ONE BUS. A caller logged in as staff who names a bus,
// and the trip and leg whose details are open, is also given `detail`:
//   url   the bus's own page in Samsara, its map, or null for a bus Samsara
//         does not have; Samsara asks for its own log-in there;
//   place on the road, the town it is in, "Schertz, TX", never its street,
//         and null where Samsara names none;
//   next  on the road, the stop the bus is at or goes to next, by name and
//         town, with when it gets there or, parked, when it leaves, as the
//         board's bar says it, and whether it is parked, since a drive that
//         cannot be had leaves a moving bus with no time either; null
//         otherwise.
// Anyone else who names one gets the answer everyone gets.
//
// THE LEG AND WHERE THE BUS IS ON IT ARE THE BOARD'S OWN. `week`, `road` and
// `trip` are week.js, road.js and live-trip.js, built into road.ts, so the link and the board
// never disagree about a bus. The bus's readings and its path are
// samsara-now's `liveFor`, asked through road.js's `live`, so a path starts
// and is kept as the board's is. Who is logged in, the drivers' duties and the
// post-trip inspections are read only because `homeOf` does.
//
// A DRIVE, home or to the next stop, is Geoapify's, chosen as places.js chooses, the short route
// when it is at least SHORTER fewer miles for at most SLOWER more time, and
// slowed by the office's percent, as the board's driveBetween is. A bus's
// drive is asked again only after DRIVE_MS, as road.js's arrivals are.
//
// ONE ANSWER SERVES EVERYONE for CACHE_MS, since there is one link, so a link
// open on ten phones asks Samsara once a minute. The vehicles' list is kept
// for VEHICLES_MS, since it changes when a bus is bought.

export const CACHE_MS = 60_000
export const DRIVE_MS = 5 * 60_000
export const VEHICLES_MS = 60 * 60_000
export const SHORTER = 0.05
export const SLOWER = 0.10

export type Point = [number, number]
export type Settings = { yard: Point | null; slowPercent: number; lateReturn: unknown }
export type Route = { time: number; distance: number }
// A leg's trip as the board reads it: its stops, legs and routes, and its
// assignments, each with `bus_id`, `leg`, `route_id`, its real yard times, its
// drivers' ids and the bus's `number`.
// deno-lint-ignore no-explicit-any
export type Trip = any
export type Deps = {
  shareOk(token: string): Promise<boolean>
  // The trips with a bus that run on any day from `fromDay` to `toDay`.
  trips(fromDay: string, toDay: string): Promise<Trip[]>
  settings(): Promise<Settings>
  // samsara-now's liveFor, for these buses, each with its path since a time.
  // deno-lint-ignore no-explicit-any
  live(buses: { id: string; number: string | null }[], paths: Record<string, string>): Promise<{ at: string; buses: any[]; drivers?: any[] }>
  route(a: Point, b: Point, type: 'balanced' | 'short'): Promise<Route | null>
  // deno-lint-ignore no-explicit-any
  week: any
  // deno-lint-ignore no-explicit-any
  road: any
  // deno-lint-ignore no-explicit-any
  trip: any
  // Whether the caller is logged in as staff.
  staff(req: Request): Promise<boolean>
  // The bus's number, and every vehicle in Samsara, which names each with it.
  number(busId: string): Promise<string | null>
  vehicles(): Promise<{ id: string; name: string }[]>
  keyed: boolean
  now(): number
}
export type State = 'yard' | 'road' | 'back'
// `legId` is the leg's id, beside the old word a page that reads no legs still matches by.
export type Status = { tripId: string; leg: string; legId: string | null; busId: string; state: State; back: string | null }
export type Answer = { at: string; buses: Status[] }
// `name` is null for the yard; `parked` is a bus standing away from a stop; `arrives` and `leaves` are null where not known.
export type Next = { name: string | null; town: string | null; at: boolean; parked: boolean; arrives: string | null; leaves: string | null }
export type Detail = { url: string | null; place: string | null; next: Next | null }
export type Asked = { bus: string; trip: string; leg: string }

// A vehicle's own page in Samsara, which opens in whichever organization the person is logged in to.
export const vehiclePage = (id: string) => `https://cloud.samsara.com/devices/${encodeURIComponent(id)}/vehicle`

// An office day, "2026-10-20", `n` days from the one `ms` falls on.
export function officeDay(ms: number, n = 0): string {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date(ms)).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

// A place in Samsara's words as its town and state alone, or null where it names no town.
// deno-lint-ignore no-explicit-any
export function townAndState(road: any, place: string | null | undefined): string | null {
  const town = road.townOf(place)
  const state = String(place ?? '').split(',').map(p => p.trim()).filter(p => p && !/^\d{5}(-\d{4})?$/.test(p)).at(-1)
  return town ? `${town}, ${state}` : null
}

// The route a bus would drive, as places.js picks it, in whole minutes.
export function driveMinutes(fast: Route | null, short: Route | null): number | null {
  const p = fast && short && short.distance <= fast.distance * (1 - SHORTER)
    && short.time <= fast.time * (1 + SLOWER) ? short : fast
  return p ? Math.round(p.time / 60) : null
}

let held: { at: number; answer: Answer } | null = null
// deno-lint-ignore no-explicit-any
let paths: any = null
// The buses whose path the next answer asks for whole, by road.js's `wantsWhole`.
let whole: string[] = []
const drives = new Map<string, { at: number; stop: string; back: number | null }>()
// Each bus on the road in the held answer, by `keyOf`: the bus, its stops and
// where it is on them. It is replaced whole with that answer, never emptied,
// so a caller still waiting on its log-in reads one answer or the next.
// deno-lint-ignore no-explicit-any
type OnRoad = Map<string, { settings: Settings; bus: any; stops: any[]; where: any }>
let onRoad: OnRoad = new Map()
let fleet: { at: number; ids: Map<string, string> } | null = null
const keyOf = (trip: string, leg: string, bus: string) => `${trip} ${leg} ${bus}`
// For the check, which runs one answer after another on one clock.
export function forget() { held = null; paths = null; whole = []; drives.clear(); onRoad = new Map(); fleet = null }

// deno-lint-ignore no-explicit-any
async function driveTo(deps: Deps, settings: Settings, busId: string, stop: any, here: Point, now: number): Promise<number | null> {
  const had = drives.get(busId)
  if (had && had.stop === stop.key && now - had.at < DRIVE_MS) return had.back
  const [fast, short] = await Promise.all([
    deps.route(here, stop.point, 'balanced'),
    deps.route(here, stop.point, 'short').catch(() => null),
  ])
  const min = driveMinutes(fast, short)
  const slowed = min == null ? null : settings.slowPercent ? Math.round(min * (1 + settings.slowPercent / 100)) : min
  const back = slowed == null ? null : now + slowed * 60_000
  drives.set(busId, { at: now, stop: stop.key, back })
  return back
}

export async function statusFor(deps: Deps): Promise<Answer> {
  const now = deps.now()
  if (held && now - held.at < CACHE_MS) return held.answer
  const settings = await deps.settings()
  deps.week.setLateReturn(settings.lateReturn)
  const { week, road } = deps

  // Every bus's leg whose stretch on the road holds now, and when each bus's legs begin.
  const out: OnRoad = new Map()
  const legs = []
  const starts = new Map<string, number[]>()
  for (const trip of await deps.trips(officeDay(now, -1), officeDay(now, 1))) {
    for (const a of trip.trip_assignments ?? []) {
      if (!a.bus_id) continue
      const key = week.legKeyOfVehicle(trip, a)
      const leg = key != null ? week.legByKey(trip, key, a.route_id ?? null) : null
      const span = leg ? road.span(leg) : null
      if (!span) continue
      starts.set(a.bus_id, [...(starts.get(a.bus_id) ?? []), span[0]])
      if (now < span[0] || now > span[1]) continue
      legs.push({ trip, a, leg, span })
    }
  }

  const buses: Status[] = []
  if (legs.length) {
    // Each bus's path from the start of its leg's stretch; of two legs on
    // one bus, the later, as the board asks.
    const since: Record<string, number> = {}
    const fleet = new Map<string, { id: string; number: string | null }>()
    for (const { a, span } of legs) {
      since[a.bus_id] = Math.max(since[a.bus_id] ?? 0, span[0])
      fleet.set(a.bus_id, { id: a.bus_id, number: a.number ?? null })
    }
    // road.js's own asking, which holds a path to its last twelve hours and
    // keeps it between answers, handed samsara-now's liveFor as its function.
    paths ??= road.live({ functions: { invoke: async (_name: string, { body }: { body: { paths?: Record<string, string> } }) =>
      ({ data: await deps.live([...fleet.values()], body?.paths ?? {}), error: null }) } }, deps.now)
    const live = await paths.ask(since, whole)
    whole = []
    const byId = new Map((live?.buses ?? []).map((b: { bus_id: string }) => [b.bus_id, b]))

    for (const { trip, a, leg, span } of legs) {
      const bus = byId.get(a.bus_id) ?? null
      const stops = road.stopsOf(trip, leg.key, a.route_id ?? undefined)
      const base = { tripId: String(trip.id), leg: a.leg || 'outbound', legId: leg.legId ?? null, busId: String(a.bus_id) }
      const isHome = road.homeOf({ stops, bus, span, yard: settings.yard, assign: a, drivers: live?.drivers ?? [], now,
        nextFrom: Math.min(...starts.get(a.bus_id)!.filter(at => at > span[0])) })
      if (road.wantsWhole({ bus, span, yard: settings.yard, home: isHome })) whole.push(a.bus_id)
      if (isHome) {
        buses.push({ ...base, state: 'back', back: isHome.at == null ? null : new Date(isHome.at).toISOString() })
        continue
      }
      if (!bus) continue
      const where = road.whereOn(stops, bus.path ?? [], bus, now)
      const home = stops.map((s: { type: string }) => s.type).lastIndexOf('return')
      const yard: Point | null = (home >= 0 && stops[home].point) || settings.yard
      const here: Point | null = bus.lat != null && bus.lng != null ? [bus.lat, bus.lng] : null
      /* Whether every stop from `i` to the yard return is at the yard, within
         road.js's reach of the return, so a bus on its way to let a group
         off at the yard before it parks is heading in. */
      const atHome = (i: number) => home >= 0 && i >= 0 && stops.slice(i, home + 1)
        .every((s: { point: Point | null }) => !s.point || !stops[home].point || road.miles(s.point, stops[home].point) <= road.NEAR_MILES)
      if (where.reached < 0 && here && yard && road.miles(yard, here) <= road.NEAR_MILES) {
        buses.push({ ...base, state: 'yard', back: null })
      } else if (road.isOut(bus, span, now)) {
        const homeNext = atHome(where.next) && !where.at && here && stops[where.next].point
        const back = homeNext ? await driveTo(deps, settings, base.busId, stops[where.next], here, now).catch(() => null) : null
        out.set(keyOf(base.tripId, base.legId ?? base.leg, base.busId), { settings, bus, stops, where })
        buses.push({ ...base, state: 'road', back: back == null ? null : new Date(back).toISOString() })
      }
    }
  }
  const answer = { at: new Date(now).toISOString(), buses }
  held = { at: now, answer }
  onRoad = out
  return answer
}

// The stop a bus on the road is at or goes to next. A parked bus is on no drive, so none is asked for it.
async function nextFor(deps: Deps, asked: Asked): Promise<Next | null> {
  const look = onRoad.get(keyOf(asked.trip, asked.leg, asked.bus))
  if (!look) return null
  const { settings, bus, stops, where } = look
  const stop = where.at ? stops[where.reached] : stops[where.next] ?? null
  const yard = !stop || stop.type === 'return'
  const now = deps.now()
  const heading = (arrival: number | null) => deps.trip.headingOf({ bus, now, next: { stops, where, stop, at: where.at, arrival } })
  let { arrival, leaves } = heading(now)
  const parked = !where.at && arrival == null
  if (arrival != null) {
    const here: Point | null = bus.lat != null && bus.lng != null ? [bus.lat, bus.lng] : null
    arrival = here && stop?.point ? await driveTo(deps, settings, asked.bus, stop, here, now).catch(() => null) : null
  }
  const iso = (at: number | null) => (at == null ? null : new Date(at).toISOString())
  return { name: yard ? null : stop.name || null, town: yard ? null : stop.town ?? null, at: !!where.at, parked, arrives: iso(arrival), leaves: iso(leaves) }
}

// The bus's page in Samsara: the vehicle named with its number, as samsara-now finds it.
const plain = (v: string | null | undefined) => String(v ?? '').trim().toLowerCase()
async function urlFor(deps: Deps, busId: string): Promise<string | null> {
  const number = plain(await deps.number(busId))
  if (!number) return null
  const now = deps.now()
  if (!fleet || now - fleet.at >= VEHICLES_MS) fleet = { at: now, ids: new Map((await deps.vehicles()).map(v => [plain(v.name), v.id])) }
  const id = fleet.ids.get(number)
  return id ? vehiclePage(id) : null
}

// The pages that ask: the site, and its log-in preview.
const ORIGINS = new Set([
  'https://ruxio.net',
  'https://rux-sm.github.io',
  'http://localhost:8641',
])

function headers(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin && ORIGINS.has(origin) ? origin : 'https://ruxio.net',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  }
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const base = headers(req.headers.get('origin'))
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...base, 'Content-Type': 'application/json' } })

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: base })
  if (req.method !== 'POST') return reply(405, { error: 'method' })

  let token = ''
  let asked: Asked | null = null
  try {
    const body = await req.json()
    token = String(body?.token ?? '').trim().toLowerCase()
    if (body?.bus) asked = { bus: String(body.bus), trip: String(body.trip ?? ''), leg: String(body.leg ?? '') }
  } catch { /* no body */ }
  // A link's token is hex; anything else is no link, and the database is not asked.
  if (!/^[0-9a-f]{8,64}$/.test(token)) return reply(404, { error: 'not-found' })
  try {
    if (!(await deps.shareOk(token))) return reply(404, { error: 'not-found' })
  } catch {
    return reply(502, { error: 'unavailable' })
  }
  if (!deps.keyed) return reply(503, { error: 'no-key' })
  try {
    const answer = await statusFor(deps)
    if (!asked || !(await deps.staff(req).catch(() => false))) return reply(200, answer)
    // Either part that cannot be had is null, and the other stands.
    const [url, next] = await Promise.all([urlFor(deps, asked.bus).catch(() => null), nextFor(deps, asked).catch(() => null)])
    const place = townAndState(deps.road, onRoad.get(keyOf(asked.trip, asked.leg, asked.bus))?.bus.place)
    return reply(200, { ...answer, detail: { url, place, next } })
  } catch {
    return reply(502, { error: 'samsara' })
  }
}
