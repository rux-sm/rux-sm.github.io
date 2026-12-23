// What `samsara-miles` answers, with no imports, so it runs the same in the
// Edge runtime and under Node, where scheduler/tools/check-samsara-miles.mjs
// sends it sample trips. The trip editor's Get from Samsara sends a trip's id
// and gets back how far each of its buses went on each leg, by Samsara's
// odometer, who drove each one on each leg and in all, when each reached each
// leg's pickup, when each left the yard and got back, and the farthest bus's
// total for the Actual miles box.
//
// A BUS'S WINDOW on a leg is its own route's planned yard-out to yard-back,
// from the route's stops, since buses on one leg may leave hours apart, widened
// by two hours each side to catch an early start or a late return; a parked
// bus adds no miles, so the margin costs nothing. The margin stops where the
// same bus's previous or next trip begins, and a bus booked on another trip
// inside the window itself gets no miles for that leg.
//
// A BUS NOT IN THE YARD WHEN ITS WINDOW ENDS IS READ ON until it is back and
// stays ten minutes, for 36 hours past its planned yard-back at most and never
// into its next leg, and everything it did runs to then. One still out is
// `not-finished`. Only a route that ends at the yard, or one with no stops, is
// read on.
//
// MILES ARE CHECKED: Samsara's own trips for the bus, added up, against its
// odometer. Where the two are too far apart, or a drive ran past the window,
// the leg's `check` says so, and the editor fills none of its miles.
//
// A BUS'S PICKUP ARRIVAL is when it reached its leg's pickup by the reach the
// board's live line keeps in scheduler/road.js, for a stay that lasts until
// two hours before the pickup is due or later: the first point of a stay
// within a quarter mile of it, or when the bus came to rest where it stood
// still two minutes within half a mile, or five minutes within a mile and a
// half before it drove two and a half miles off. A bus already there when
// its window opens, as at a pickup in the yard, arrived when the window
// opens; one standing at a yard near the pickup has not. It is read across
// the leg's window, to twelve hours past the due time at most, and while the
// leg is still out.
//
// A BUS'S ACTUAL YARD DEPART AND RETURN are read from the same points against
// the yard's place, the `yard-location-v1` settings row: the depart is the
// last point within a quarter mile of the yard before the bus goes two miles
// off on its way to the pickup, so a run out for fuel and back is passed
// over; the return is the first point of the stay within a quarter mile of
// the yard that the leg's points end in. A bus that was never in the yard
// across the window, as on a leg starting from a hotel, has no depart, and
// one not back by the window's end, or on a leg still out, no return.
//
// TIMES ARE THE OFFICE'S. The stops keep McAllen wall-clock times with no zone,
// and each is turned into an instant with that date's offset.
//
// A TRIP'S LEGS are its `trip_legs` in date order, as scheduler/trip-shape.js
// orders them: a leg's stops are its routes' stops, and a bus row is on its
// route's leg. A trip read without its legs is read by its old date columns
// and each row's old word. Every leg in the answer carries `leg_id`, its id,
// beside `leg`, the old word it mirrors, which the Billing tab still reads.

export const ZONE = 'America/Chicago'
export const MARGIN_MS = 2 * 3600_000
const METERS_PER_MILE = 1609.344
const DAY_MS = 86_400_000
// A leg with no yard-back time ends at this hour the day after its last date,
// the office's late-return line.
const LATE_HOUR = 4

export type Stop = {
  id?: string | null
  leg: string | null
  route_id?: string | null
  type: string | null
  position: number | null
  depart_prev: string | null
  depart_prev_date: string | null
  arrive: string | null
  arrive_date: string | null
  spot: string | null
  spot_date: string | null
  lat?: number | string | null
  lng?: number | string | null
}
export type Assignment = { id?: string; bus_id: string | null; leg: string | null; route_id?: string | null; yard_return_by?: string | null
  // What the nightly run saved before, read by that run alone.
  actual_yard_depart_at?: string | null; actual_yard_return_at?: string | null; stop_arrivals?: Record<string, string> | null }
export type LegRow = {
  id: string
  leg: string | null
  start_date: string | null
  end_date: string | null
  created_at?: string | null
  trip_routes?: { id: string; position?: number | null }[]
}
// A trip's leg as this function reads it. `key` tells legs apart: its id, or
// on a trip read without its legs the old word, which `word` is either way.
export type Leg = { key: string; id: string | null; word: string | null; start: string | null; end: string | null; routes: string[] }
export type Trip = {
  id: string
  start_date: string | null
  end_date: string | null
  return_start_date: string | null
  return_end_date: string | null
  departure_time: string | null
  return_time: string | null
  trip_stops: Stop[]
  trip_assignments: Assignment[]
  trip_legs?: LegRow[]
}
export type Bus = { id: string; number: string | null }
export type Vehicle = { id: string; name: string }
export type Reading = { time: string; value: number }
export type Readings = Record<string, {
  obdOdometerMeters?: Reading
  gpsOdometerMeters?: Reading
  gpsDistanceMeters?: Reading
}>

export type Driver = { id: string; name: string | null }
export type VehicleTrip = { startMs: number; endMs?: number; driverId?: number | string | null; distanceMeters?: number }
export type SamsaraDriver = { id: string; name: string }
export type Fix = { time: string; latitude: number; longitude: number }

export type Deps = {
  // The trip with its stops and buses, read on the caller's own log-in, or
  // null when there is none or the caller may not read it.
  trip(id: string): Promise<Trip | null>
  // The buses by id, and every driver, read the same way.
  buses(ids: string[]): Promise<Bus[]>
  drivers(): Promise<Driver[]>
  // Other trips, not cancelled, that put one of these buses on the road
  // between the two dates; each carries only those buses' assignments.
  others(busIds: string[], from: string, to: string, except: string): Promise<Trip[]>
  // Every vehicle in Samsara.
  vehicles(): Promise<Vehicle[]>
  // Each vehicle's last odometer readings at or before an instant.
  readings(vehicleIds: string[], at: string): Promise<Readings>
  // Samsara's own trips for a vehicle between two instants, each with the
  // driver logged in; throws when the key may not read them.
  vehicleTrips(vehicleId: string, fromMs: number, toMs: number): Promise<VehicleTrip[]>
  // Every Samsara driver's id and name.
  samsaraDrivers(): Promise<SamsaraDriver[]>
  // A vehicle's GPS points between two instants.
  gps(vehicleId: string, fromMs: number, toMs: number): Promise<Fix[]>
  // The yard's place, or null when none is set.
  yard(): Promise<[number, number] | null>
  // Whether a Samsara key is set.
  keyed: boolean
  now(): number
}

// Samsara's own trips for a bus on a leg, added up, beside its odometer, where
// the two are too far apart or `cut` says a drive ran past the window's end.
export type MilesCheck = { trips: number; odometer: number | null; cut: boolean }
export type LegNote = 'not-in-samsara' | 'other-trip' | 'not-finished' | 'no-readings'
export type BusLeg = {
  leg: string | null
  leg_id: string | null
  miles: number | null
  source: 'engine' | 'gps' | null
  note: LegNote | null
  // Who drove the bus on this leg, for the leg's own seats, most miles first,
  // or null when Samsara could not say.
  drivers: Drove[] | null
  // Why the leg's miles are not to be kept as they are, or null.
  check: MilesCheck | null
  // When the bus reached the leg's pickup, or null when it did not, the
  // pickup has no map point, or Samsara could not say.
  pickup_at: string | null
  // When it left the yard and got back, or null where it did not or Samsara
  // could not say.
  yard_depart_at: string | null
  yard_return_at: string | null
  // When it reached each stop between the pickup and the yard return, each
  // stop's id to its time, or null when it reached none Samsara could say.
  stop_arrivals: Record<string, string> | null
}
// A driver Samsara saw drive the bus, matched to the scheduler's where it can
// be, or nobody logged in when `name` is null.
export type Drove = { driver_id: string | null; name: string | null; miles: number }
export type BusMiles = {
  bus_id: string; number: string | null; miles: number | null; legs: BusLeg[]
  // Who drove it, most miles first, or null when Samsara could not say.
  drivers: Drove[] | null
}
export type Answer = {
  legs: { leg: string | null; leg_id: string | null; from: string; to: string; timed: boolean }[]
  buses: BusMiles[]
  actual: number | null
}

// The pages that ask: the site, and its log-in preview.
const ORIGINS = new Set([
  'https://ruxio.net',
  'https://rux-sm.github.io',
  'http://localhost:8641',
])

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function headers(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin && ORIGINS.has(origin) ? origin : 'https://ruxio.net',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  }
}

// ── time ────────────────────────────────────────────────────────────────────

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const TIME = /^(\d{1,2}):(\d{2})/

// What a McAllen wall clock reads at an instant, as if it were UTC.
function wall(ms: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONE, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(ms))
  const n = (t: string) => Number(parts.find(p => p.type === t)?.value)
  return Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second'))
}

// The instant a McAllen date and time name. The offset is found at a first
// guess and checked once more, which settles a guess across a clock change.
export function instant(date: string, time: string | null): number | null {
  const d = DATE.exec(date ?? '')
  if (!d) return null
  const t = TIME.exec(time ?? '00:00')
  if (!t || Number(t[1]) > 23 || Number(t[2]) > 59) return null
  const asUtc = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]))
  // A date the calendar does not have would roll into the next month.
  if (new Date(asUtc).toISOString().slice(0, 10) !== date) return null
  let ms = asUtc - (wall(asUtc) - asUtc)
  ms = asUtc - (wall(ms) - ms)
  return ms
}

const iso = (ms: number) => new Date(ms).toISOString()

// ── a trip's legs ───────────────────────────────────────────────────────────

const WORD_ORDER: Record<string, number> = { outbound: 0, return: 1 }

// A trip's legs in date order, as scheduler/trip-shape.js orders them: a leg
// with no date last, two on one day in the order of the words they mirror,
// then as they were made. A trip read without its legs has the ones its old
// columns give.
export function legsOf(trip: Trip): Leg[] {
  if (Array.isArray(trip.trip_legs)) {
    const day = (v: string | null | undefined) => (v ? String(v).slice(0, 10) : null)
    return trip.trip_legs
      .map(l => ({ key: l.id, id: l.id, word: l.leg ?? null, start: day(l.start_date), end: day(l.end_date) ?? day(l.start_date),
        routes: [...(l.trip_routes ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map(r => r.id), made: l.created_at ?? '' }))
      .sort((a, b) => (Number(!a.start) - Number(!b.start)) || (a.start ?? '').localeCompare(b.start ?? '')
        || (WORD_ORDER[a.word ?? ''] ?? 2) - (WORD_ORDER[b.word ?? ''] ?? 2) || a.made.localeCompare(b.made))
      .map(({ made: _made, ...l }) => l)
  }
  const out: Leg[] = [{ key: 'outbound', id: null, word: 'outbound', start: trip.start_date, end: trip.end_date ?? trip.start_date, routes: [] }]
  if (trip.return_start_date) {
    out.push({ key: 'return', id: null, word: 'return', start: trip.return_start_date, end: trip.return_end_date ?? trip.return_start_date, routes: [] })
  }
  return out
}

// A trip's leg by its key, or by the old word a caller still names it by.
function legNamed(trip: Trip, named: string | null | undefined): Leg | null {
  const legs = legsOf(trip)
  return legs.find(l => l.key === named) ?? legs.find(l => l.word === (named || 'outbound')) ?? null
}

// A leg's stops in order, as scheduler/week.js reads them: those of the route
// named, or of the leg's first route with none named, since two buses on one
// leg may each run a route of their own; and on a trip read without its legs,
// those naming its word.
const stopsOfLeg = (trip: Trip, leg: Leg, routeId: string | null = null): Stop[] => {
  const route = leg.routes.find(r => r === routeId) ?? leg.routes[0]
  return (trip.trip_stops || [])
    .filter(s => (leg.id ? !!route && s.route_id === route : (s.leg || 'outbound') === leg.word))
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
}

// The key of the leg a bus row is on: its route's leg on a trip read with its
// legs, or the leg its old word names while it has no route; on a trip read
// without them, the word.
function legKeyOf(trip: Trip, a: Assignment): string | null {
  const word = a.leg === 'return' ? 'return' : 'outbound'
  if (!Array.isArray(trip.trip_legs)) return word
  const legs = legsOf(trip)
  return (a.route_id ? legs.find(l => l.routes.includes(a.route_id!)) : legs.find(l => l.word === word))?.key ?? null
}

// ── a leg's window ──────────────────────────────────────────────────────────

export type Window = { start: number; end: number; timed: boolean }

// A route's planned yard-out to yard-back on a leg, read the way the Route tab reads the
// saved rows: the `pickup` row's departure is the yard-out, the last `return`
// row's arrival the yard-back. With no times it is the leg's whole days, to
// the late-return hour after the last. Null when the leg has no dates. The
// leg is named by its key or its old word, and the route by its id, the leg's
// first with none; the trip's own departure and return times stand in for the
// word they belong to.
export function legWindow(trip: Trip, named: string, routeId: string | null = null): Window | null {
  const leg = legNamed(trip, named)
  const from = leg?.start ?? null
  const to = leg?.end ?? from
  if (!leg || !from || !to) return null
  const rows = stopsOfLeg(trip, leg, routeId)
  const pickup = rows.find(s => s.type === 'pickup') ?? null
  const back = [...rows].reverse().find(s => s.type === 'return') ?? null

  const alone = !legsOf(trip).some(l => l.word === 'return')
  const outTime = pickup?.depart_prev ?? pickup?.spot ?? (leg.word === 'outbound' ? trip.departure_time : null)
  const outDate = (pickup?.depart_prev ? pickup.depart_prev_date : pickup?.spot ? pickup.spot_date : null) ?? from
  const backTime = back?.arrive ?? back?.depart_prev ?? (leg.word === 'outbound' && alone ? trip.return_time : null)
  const backDate = (back?.arrive ? back.arrive_date : back?.depart_prev ? back.depart_prev_date : null) ?? to

  const timed = !!(outTime && backTime)
  const start = instant(outDate, outTime ?? '00:00')
  let end = backTime ? instant(backDate, backTime) : instant(to, `${LATE_HOUR}:00`)
  if (start == null || end == null) return null
  if (!backTime) end += DAY_MS
  // A yard-back read as earlier than the yard-out is past midnight.
  while (end <= start) end += DAY_MS
  return { start, end, timed }
}

// ── the pickup ──────────────────────────────────────────────────────────────

const NEAR_MILES = 0.25
const EARLY_MS = 2 * 3600_000
const AFTER_DUE_MS = 12 * 3600_000
// Standing still, and how near and how long counts, as scheduler/road.js has them.
const PARKED_MILES = 0.5
const STILL_MILES = 0.03
const CREPT_MILES = 0.15
const PARKED_MS = 2 * 60_000
const AREA_MILES = 1.5
const LOADED_MS = 5 * 60_000
const GONE_MILES = 2.5

// The miles between two points as the crow flies; each is [lat, lng].
export function crow(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180
  const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2
  return 3958.8 * 2 * Math.asin(Math.sqrt(h))
}

// A leg's pickup, the row week.js picks, with its map point and when the bus
// is due there: its Spot, or the leg's departure where it has none, on the
// row's own date or the leg's first day. Null when it has no map point. The
// leg and its route are named as `legWindow` names them.
export function pickupOf(trip: Trip, named: string, routeId: string | null = null): { point: [number, number]; due: number | null } | null {
  const leg = legNamed(trip, named)
  if (!leg) return null
  const rows = stopsOfLeg(trip, leg, routeId)
  const p = rows.find(s => s.type === 'pickup') ?? rows[0]
  if (!p || p.lat == null || p.lng == null || p.lat === '' || p.lng === '') return null
  const point: [number, number] = [Number(p.lat), Number(p.lng)]
  if (!point.every(Number.isFinite)) return null
  const from = leg.start
  const [time, date] = p.spot ? [p.spot, p.spot_date]
    : [p.depart_prev ?? (leg.word === 'outbound' ? trip.departure_time : leg.word ? trip.return_time : null), p.depart_prev ? p.depart_prev_date : null]
  return { point, due: time && (date ?? from) ? instant((date ?? from)!, time) : null }
}

// When the bus reached the pickup, for a stay that reaches two hours before
// it is due, as an instant, or null. A parked bus sends few points, so a stay
// inside the quarter mile is the points there with none outside between
// them, and a bus has stood still since it came to rest within GPS wander,
// or across a long quiet with little ground between two points. Standing
// still counts only once the bus has left where its points start, so a bus
// waiting at a yard near the pickup has not reached it.
export function arrivalAt(point: [number, number], due: number | null, fixes: Fix[]): number | null {
  const pts = fixes.map(f => ({ at: Date.parse(f.time), p: [f.latitude, f.longitude] as [number, number] }))
    .filter(f => Number.isFinite(f.at) && f.p.every(Number.isFinite)).sort((a, b) => a.at - b.at)
  const early = due == null ? -Infinity : due - EARLY_MS
  let came: number | null = null
  let left = false
  let rest: typeof pts[number] | null = null
  let before: typeof pts[number] | null = null
  let waited: number | null = null
  for (const f of pts) {
    const d = crow(point, f.p)
    came = d > NEAR_MILES ? null : came ?? f.at
    left ||= crow(pts[0].p, f.p) > NEAR_MILES
    if (!rest || crow(rest.p, f.p) > STILL_MILES) rest = f
    const crept = !!before && f.at - before.at >= PARKED_MS && crow(before.p, f.p) <= CREPT_MILES
    const since = crept ? Math.min(rest.at, before!.at) : rest.at
    before = f
    if (f.at < early) continue
    if (came != null) return came
    if (!left) continue
    if (f.at - since >= PARKED_MS && d <= PARKED_MILES) return since
    if (waited == null && f.at - since >= LOADED_MS && d <= AREA_MILES) waited = since
    if (waited != null && d > GONE_MILES) return waited
  }
  return null
}

// ── the stops after the pickup ──────────────────────────────────────────────

// How long a bus stands within a quarter mile of a stop to have reached it
// however early, as `scheduler/road.js` keeps it.
const SKIP_MS = 10 * 60_000

export type LegStop = { key: string; type: string | null; point: [number, number] | null; due: number | null }

// A leg's stops on a route, in order, each with its map point and when it is due:
// the pickup's spot and every other stop's arrival, on its saved date or the
// stop before's, and on the day after where that puts it before the stop
// before, as the board reads a time past midnight.
export function legStops(trip: Trip, named: string, routeId: string | null = null): LegStop[] {
  const leg = legNamed(trip, named)
  if (!leg) return []
  let date = leg.start
  let before: number | null = null
  return stopsOfLeg(trip, leg, routeId).map((s, i) => {
    const [time, on] = s.type === 'pickup' ? (s.spot ? [s.spot, s.spot_date] : [s.depart_prev, s.depart_prev_date])
      : [s.arrive, s.arrive_date]
    let due: number | null = null
    if (time && (on ?? date)) {
      if (on) date = on
      due = instant(date!, time)
      while (due != null && before != null && due < before) {
        date = new Date(Date.parse(`${date}T12:00:00Z`) + DAY_MS).toISOString().slice(0, 10)
        due = instant(date, time)
      }
      if (due != null) before = due
    }
    const point: [number, number] | null = s.lat == null || s.lng == null || s.lat === '' || s.lng === '' ? null
      : [Number(s.lat), Number(s.lng)]
    return { key: String(s.id ?? `${named}-${s.position ?? i}`), type: s.type, due,
      point: point && point.every(Number.isFinite) ? point : null }
  })
}

// When the bus reached each stop after the pickup and before the yard
// return, each stop's key to its instant, as the board's `whereOn` in
// `scheduler/road.js` reaches them: in order from the pickup, a stop once
// the bus has left the one before's quarter mile and comes within a quarter
// mile of it, no sooner than two hours before it is due, or however early
// once it has stood ten minutes there, the stops between then skipped. The
// arrival is the first point inside, or where it came to rest when it is
// reached by standing. A stop with no map point is passed over, and the yard
// return is `yardTimes`'s.
export function stopArrivals(stops: LegStop[], fixes: Fix[], pickupAt: number | null): Record<string, number> {
  const pts = fixes.map(f => ({ at: Date.parse(f.time), p: [f.latitude, f.longitude] as [number, number] }))
    .filter(f => Number.isFinite(f.at) && f.p.every(Number.isFinite)).sort((a, b) => a.at - b.at)
  const found: Record<string, number> = {}
  let reached = Math.max(0, stops.findIndex(s => s.type === 'pickup'))
  let inside = pickupAt != null && !!stops[reached]?.point
  let rest: typeof pts[number] | null = null
  let before: typeof pts[number] | null = null
  for (const f of pts) {
    if (pickupAt != null && f.at < pickupAt) continue
    if (!rest || crow(rest.p, f.p) > STILL_MILES) rest = f
    const crept = !!before && f.at - before.at >= PARKED_MS && crow(before.p, f.p) <= CREPT_MILES
    const since = crept ? Math.min(rest.at, before!.at) : rest.at
    before = f
    if (inside && crow(stops[reached].point!, f.p) > NEAR_MILES) inside = false
    if (inside) continue
    for (let j = reached + 1; j < stops.length; j++) {
      const s = stops[j]
      if (!s.point || s.type === 'return') continue
      const d = crow(s.point, f.p)
      if (d > NEAR_MILES) continue
      const early = s.due != null && f.at < s.due - EARLY_MS
      if (early && f.at - since < SKIP_MS) continue
      found[s.key] = early ? since : f.at
      reached = j
      inside = true
      break
    }
  }
  return found
}

// How far a bus goes from the yard before it has set out from it.
const LEFT_MILES = 2
// How long past its planned yard-back a bus is read, how much of that is asked
// for at once, and how long it stands in the yard to be back.
const READ_ON_MS = 36 * 3600_000
const READ_ON_STEP_MS = 6 * 3600_000
const HOME_MS = 10 * 60_000

// When a bus that was out at `after` came back to the yard for ten minutes,
// from its points up to `until`, or null; at an `until` that ends the reading,
// a shorter stay counts.
export function homeAfter(yard: [number, number], fixes: Fix[], after: number, until: number, ends: boolean): number | null {
  const pts = fixes.map(f => ({ at: Date.parse(f.time), d: crow(yard, [f.latitude, f.longitude]) }))
    .filter(f => Number.isFinite(f.at) && Number.isFinite(f.d) && f.at > after).sort((a, b) => a.at - b.at)
  let came: number | null = null
  for (const f of pts) {
    if (f.d <= NEAR_MILES) came ??= f.at
    else if (came != null && f.at - came >= HOME_MS) return came
    else came = null
  }
  return came != null && (ends || until - came >= HOME_MS) ? came : null
}

// When the bus left the yard and got back, as instants or null, from its
// points across the leg's window; `reached`, its pickup arrival, ends where
// the depart is looked for, and `finished` says the leg is over, so a return
// may be read.
export function yardTimes(yard: [number, number], fixes: Fix[], reached: number | null, finished: boolean):
  { depart: number | null; back: number | null } {
  const pts = fixes.map(f => ({ at: Date.parse(f.time), d: crow(yard, [f.latitude, f.longitude]) }))
    .filter(f => Number.isFinite(f.at) && Number.isFinite(f.d)).sort((a, b) => a.at - b.at)
  let depart: number | null = null
  let lastIn: number | null = null
  let out = false
  for (const f of pts) {
    if (reached != null && f.at > reached) break
    out = f.d > NEAR_MILES
    if (!out) lastIn = f.at
    else if (f.d > LEFT_MILES && lastIn != null) { depart = lastIn; lastIn = null }
  }
  // A pickup nearer than that is reached without going so far.
  if (reached != null && out && lastIn != null) depart = lastIn
  let back: number | null = null
  if (finished && pts.length && pts[pts.length - 1].d <= NEAR_MILES) {
    const from = Math.max(depart ?? -Infinity, reached ?? -Infinity)
    let i = pts.length - 1
    while (i > 0 && pts[i - 1].d <= NEAR_MILES) i--
    if (i > 0 && pts[i].at > from && pts.slice(0, i).some(f => f.at >= from && f.d > NEAR_MILES)) back = pts[i].at
  }
  return { depart, back }
}

// ── miles ───────────────────────────────────────────────────────────────────

// The McAllen date of an instant.
const day = (ms: number) => new Date(wall(ms)).toISOString().slice(0, 10)

// The miles between two sets of readings, from the engine's odometer where
// both have it, else Samsara's GPS ones. A kind whose last reading is from
// before the window was not read on the road, which a bus on a trip always
// is, so it is passed over; null when no kind is left.
export function between(a: Readings[string] | undefined, b: Readings[string] | undefined, start: number):
  { miles: number; source: 'engine' | 'gps' } | null {
  const kinds = [['obdOdometerMeters', 'engine'], ['gpsOdometerMeters', 'gps'], ['gpsDistanceMeters', 'gps']] as const
  for (const [kind, source] of kinds) {
    const x = a?.[kind]
    const y = b?.[kind]
    if (!x || !y || !Number.isFinite(x.value) || !Number.isFinite(y.value)) continue
    if (Date.parse(y.time) < start) continue
    const meters = y.value - x.value
    if (meters < 0) continue
    return { miles: Math.round(meters / METERS_PER_MILE), source }
  }
  return null
}

// How far a bus's trips and its odometer may be apart, in miles and as a share
// of the farther, before neither is taken: Samsara's two figures for one bus
// commonly differ by a few percent. A drive that ran past the window counts
// only once it is as long.
const APART_MILES = 10
const APART_SHARE = 0.05

const nameKey = (v: string | null | undefined) => String(v ?? '').trim().toLowerCase()

/* A SAMSARA DRIVER IS THE SCHEDULER'S WITH THE SAME FIRST AND LAST NAME, the
   rule samsara-now matches by: middle names, initials and a Jr. or Sr. are
   passed over, and a name two drivers share matches nobody. */
const SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv'])
export function personKey(name: string | null | undefined): string | null {
  const words = String(name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z\s-]/g, ' ').split(/\s+/).filter(w => w && w.length > 1 && !SUFFIXES.has(w))
  return words.length >= 2 ? `${words[0]} ${words.at(-1)}` : null
}
function driverIndex(drivers: Driver[]): Map<string, string> {
  const seen = new Map<string, string | null>()
  for (const d of drivers) {
    const key = personKey(d.name)
    if (key) seen.set(key, seen.has(key) ? null : d.id)
  }
  return new Map([...seen].filter((e): e is [string, string] => e[1] != null))
}

export async function milesFor(trip: Trip, deps: Deps): Promise<Answer> {
  // Each leg with the bus rows on it, each bus across its own route's window,
  // and the leg from the first of them out to the last back.
  const legs = legsOf(trip).flatMap(leg => {
    const rows = (trip.trip_assignments || []).filter(a => a.bus_id && legKeyOf(trip, a) === leg.key)
      .map(a => ({ bus: a.bus_id!, route: a.route_id ?? null, w: legWindow(trip, leg.key, a.route_id ?? null) }))
      .filter((r): r is { bus: string; route: string | null; w: Window } => !!r.w)
    const windows = rows.length ? rows.map(r => r.w) : [legWindow(trip, leg.key)].filter((w): w is Window => !!w)
    if (!windows.length) return []
    return [{ leg, rows, w: { start: Math.min(...windows.map(w => w.start)), end: Math.max(...windows.map(w => w.end)),
      timed: windows.every(w => w.timed) } }]
  })
  // A leg in the answer, by the old word it mirrors and its id.
  const named = (l: Leg) => ({ leg: l.word, leg_id: l.id })

  const busIds = [...new Set((trip.trip_assignments || []).map(a => a.bus_id).filter((v): v is string => !!v))]
  if (!busIds.length || !legs.length) {
    return { legs: legs.map(l => ({ ...named(l.leg), from: iso(l.w.start), to: iso(l.w.end), timed: l.w.timed })), buses: [], actual: null }
  }

  const first = Math.min(...legs.map(l => l.w.start))
  const last = Math.max(...legs.map(l => l.w.end))
  const [buses, others, vehicles] = await Promise.all([
    deps.buses(busIds),
    deps.others(busIds, day(first - DAY_MS), day(last + READ_ON_MS), trip.id),
    deps.vehicles(),
  ])
  // A bus is its Samsara vehicle when the vehicle's name is the bus's number.
  const vehicleOf = new Map(vehicles.map(v => [nameKey(v.name), v.id]))
  const numberOf = new Map(buses.map(b => [b.id, b.number]))

  // The same bus's windows on other trips.
  const busy = new Map<string, Window[]>()
  for (const o of others) {
    for (const a of o.trip_assignments || []) {
      const key = a.bus_id ? legKeyOf(o, a) : null
      if (!a.bus_id || key == null) continue
      const w = legWindow(o, key, a.route_id ?? null)
      if (w) busy.set(a.bus_id, [...(busy.get(a.bus_id) ?? []), w])
    }
  }

  // Each bus on each of its legs: the instants to read at, or why not.
  type Ask = { bus: string; leg: Leg; route: string | null; vehicle: string | null; from: number; to: number; note: LegNote | null
    // Whether each end is the leg's own margin, not where another trip or now stops it.
    openFrom: boolean; openTo: boolean
    // The planned yard-back, and how far past it the bus may be read.
    end: number; limit: number }
  const asks: Ask[] = []
  const now = deps.now()
  for (const bus of busIds) {
    const vehicle = vehicleOf.get(nameKey(numberOf.get(bus))) ?? null
    for (const { leg, rows } of legs) {
      const row = rows.find(r => r.bus === bus)
      if (!row) continue
      const w = row.w
      const near = busy.get(bus) ?? []
      let from = w.start - MARGIN_MS
      let to = w.end + MARGIN_MS
      let limit = w.end + READ_ON_MS
      let note: LegNote | null = vehicle ? null : 'not-in-samsara'
      for (const o of near) {
        if (o.start < w.end && o.end > w.start) note = note ?? 'other-trip'
        else if (o.end <= w.start) from = Math.max(from, o.end)
        else if (o.start >= w.end) { to = Math.min(to, o.start); limit = Math.min(limit, o.start) }
      }
      // Its other legs of this trip stop it the same way.
      for (const { w: o } of legs.filter(l => l.leg !== leg).flatMap(l => l.rows).filter(r => r.bus === bus)) {
        if (o.end <= w.start) from = Math.max(from, o.end)
        else if (o.start >= w.end) { to = Math.min(to, o.start); limit = Math.min(limit, o.start) }
      }
      if (!note && w.end > now) note = 'not-finished'
      asks.push({ bus, leg, route: row.route, vehicle, from, to: Math.min(to, now), note,
        openFrom: from === w.start - MARGIN_MS, openTo: to === w.end + MARGIN_MS && to <= now,
        end: w.end, limit: Math.min(limit, now) })
    }
  }

  // Each bus's points across its window, and on past it for one not back yet;
  // a vehicle whose points do not come is read across its window alone.
  const yard = await deps.yard().catch(() => null)
  const points = new Map<Ask, Fix[]>()
  await Promise.all(asks.map(async a => {
    if (!a.vehicle || (a.note && a.note !== 'not-finished') || a.to <= a.from) return
    const stops = legStops(trip, a.leg.key, a.route)
    if (!yard && !stops.some(s => s.point)) return
    let fixes = await deps.gps(a.vehicle, a.from, a.to).catch(() => [] as Fix[])
    points.set(a, fixes)
    const final = stops.at(-1)
    const toYard = !final || (final.type === 'return' && (!final.point || !yard || crow(yard, final.point) <= PARKED_MILES))
    if (!yard || a.note || !toYard || !fixes.length) return
    const latest = fixes.reduce((x, f) => (Date.parse(f.time) > Date.parse(x.time) ? f : x))
    if (crow(yard, [latest.latitude, latest.longitude]) <= NEAR_MILES) return
    // Back near its time and gone again is an errand, not a late return.
    if (homeAfter(yard, fixes, Math.max(a.from, a.end - MARGIN_MS), a.to, false) != null) return
    const planned = a.to
    const now = deps.now()
    let until = planned
    let home: number | null = null
    try {
      while (home == null && until < a.limit) {
        const next = Math.min(until + READ_ON_STEP_MS, a.limit)
        fixes = [...fixes, ...await deps.gps(a.vehicle, until, next)]
        until = next
        home = homeAfter(yard, fixes, planned, until, until === a.limit && a.limit < now)
      }
    } catch {
      return
    }
    a.openTo = home == null && a.limit === a.end + READ_ON_MS
    if (home == null) {
      a.to = a.limit
      if (a.limit >= now) a.note = 'not-finished'
      points.set(a, fixes)
    } else {
      a.to = Math.min(home + HOME_MS, a.limit)
      points.set(a, fixes.filter(f => Date.parse(f.time) <= home!))
    }
  }))

  // One Samsara call per instant, for every vehicle read at it.
  const wanted = new Map<number, Set<string>>()
  for (const a of asks) {
    if (a.note || !a.vehicle) continue
    for (const at of [a.from, a.to]) wanted.set(at, (wanted.get(at) ?? new Set()).add(a.vehicle))
  }
  const read = new Map<number, Readings>()
  await Promise.all([...wanted].map(async ([at, ids]) => { read.set(at, await deps.readings([...ids], iso(at))) }))

  // Each bus's arrival at each leg's pickup, and when it left the yard and
  // got back, from its points; a vehicle whose points do not come has none of
  // them.
  const arrived = new Map<string, number | null>()
  const yardAt = new Map<string, { depart: number | null; back: number | null }>()
  const stopsAt = new Map<string, Record<string, number>>()
  for (const [a, fixes] of points) {
    const pickup = pickupOf(trip, a.leg.key, a.route)
    const stops = legStops(trip, a.leg.key, a.route)
    let reached: number | null = null
    if (pickup) {
      const cut = pickup.due != null ? pickup.due + AFTER_DUE_MS : Infinity
      reached = arrivalAt(pickup.point, pickup.due, fixes.filter(f => Date.parse(f.time) <= cut))
      arrived.set(`${a.bus}|${a.leg.key}`, reached)
    }
    if (yard) yardAt.set(`${a.bus}|${a.leg.key}`, yardTimes(yard, fixes, reached, a.note !== 'not-finished'))
    stopsAt.set(`${a.bus}|${a.leg.key}`, stopArrivals(stops, fixes, reached))
  }
  const pickupAt = (bus: string, leg: string) => {
    const at = arrived.get(`${bus}|${leg}`)
    return at == null ? null : iso(at)
  }
  const yardTimesOf = (bus: string, leg: string) => {
    const t = yardAt.get(`${bus}|${leg}`)
    return { yard_depart_at: t?.depart == null ? null : iso(t.depart), yard_return_at: t?.back == null ? null : iso(t.back) }
  }
  const stopArrivalsOf = (bus: string, leg: string) => {
    const found = Object.entries(stopsAt.get(`${bus}|${leg}`) ?? {})
    return found.length ? Object.fromEntries(found.map(([k, at]) => [k, iso(at)])) : null
  }

  /* Who drove each bus: Samsara's own trips for it that start inside each
     leg's window, their miles added up for each driver logged in. A leg whose
     window has not begun has no trips to ask for, and Samsara refuses the
     whole answer if asked. Without the
     key's permission to read them, nobody is known. */
  let known = true
  const segments = new Map<string, VehicleTrip[]>()
  let names = new Map<string, string>()
  let index = new Map<string, string>()
  const askable = asks.filter(a => a.vehicle && a.note !== 'other-trip' && a.to > a.from)
  try {
    const [found, theirs, ours] = await Promise.all([
      Promise.all(askable.map(a => deps.vehicleTrips(a.vehicle!, a.from, a.to))),
      deps.samsaraDrivers().catch(() => [] as SamsaraDriver[]),
      deps.drivers(),
    ])
    askable.forEach((a, i) => segments.set(`${a.bus}|${a.leg.key}`, found[i]))
    names = new Map(theirs.map(d => [String(d.id), d.name]))
    index = driverIndex(ours)
  } catch {
    known = false
  }
  const droveFor = (bus: string, leg?: string): Drove[] | null => {
    if (!known) return null
    const meters = new Map<string, number>()
    for (const a of asks.filter(x => x.bus === bus && (!leg || x.leg.key === leg))) {
      for (const s of segments.get(`${bus}|${a.leg.key}`) ?? []) {
        if (!(s.startMs >= a.from && s.startMs <= a.to)) continue
        const who = s.driverId ? String(s.driverId) : ''
        meters.set(who, (meters.get(who) ?? 0) + (s.distanceMeters ?? 0))
      }
    }
    return [...meters].map(([who, m]) => {
      const name = who ? names.get(who) ?? null : null
      return { driver_id: index.get(personKey(name) ?? '') ?? null, name, miles: Math.round(m / METERS_PER_MILE) }
    }).filter(d => d.name || d.miles > 0).sort((x, y) => y.miles - x.miles)
  }

  /* Whether a leg's miles hold together: every Samsara trip that starts in the
     window, whoever was logged in, against the odometer across it. A drive
     that crosses an end the leg's own margin set was cut there, which both
     figures can miss alike. */
  const checkOf = (a: Ask, odometer: number | null): MilesCheck | null => {
    const found = segments.get(`${a.bus}|${a.leg.key}`)
    if (!known || a.note || !found?.length) return null
    const milesOf = (s: VehicleTrip) => (s.distanceMeters ?? 0) / METERS_PER_MILE
    const trips = Math.round(found.filter(s => s.startMs >= a.from && s.startMs <= a.to).reduce((n, s) => n + milesOf(s), 0))
    const crosses = (s: VehicleTrip, at: number) => s.startMs < at && (s.endMs ?? 0) > at
    const cut = found.some(s => milesOf(s) > APART_MILES
      && ((a.openFrom && crosses(s, a.from)) || (a.openTo && crosses(s, a.to))))
    const apart = odometer == null ? 0 : Math.abs(trips - odometer)
    const far = apart > APART_MILES && apart > APART_SHARE * Math.max(trips, odometer ?? 0)
    return cut || far ? { trips, odometer, cut } : null
  }

  const out: BusMiles[] = busIds.map(bus => {
    const mine: BusLeg[] = asks.filter(a => a.bus === bus).map(a => {
      const drivers = droveFor(bus, a.leg.key)
      const pickup_at = pickupAt(bus, a.leg.key)
      const times = { ...yardTimesOf(bus, a.leg.key), stop_arrivals: stopArrivalsOf(bus, a.leg.key) }
      if (a.note || !a.vehicle) return { ...named(a.leg), miles: null, source: null, note: a.note, drivers, check: null, pickup_at, ...times }
      const got = between(read.get(a.from)?.[a.vehicle], read.get(a.to)?.[a.vehicle], a.from)
      const check = checkOf(a, got?.miles ?? null)
      return got
        ? { ...named(a.leg), miles: got.miles, source: got.source, note: null, drivers, check, pickup_at, ...times }
        : { ...named(a.leg), miles: null, source: null, note: 'no-readings' as const, drivers, check, pickup_at, ...times }
    })
    const whole = mine.length > 0 && mine.every(l => l.miles != null)
    return { bus_id: bus, number: numberOf.get(bus) ?? null, miles: whole ? mine.reduce((n, l) => n + (l.miles ?? 0), 0) : null,
      legs: mine, drivers: droveFor(bus) }
  })
  // The farthest bus, unless one whose miles do not hold together could be farther.
  const sound = (b: BusMiles) => b.legs.every(l => !l.check)
  const totals = out.filter(sound).map(b => b.miles).filter((m): m is number => m != null)
  const farthest = totals.length ? Math.max(...totals) : null
  const unsure = Math.max(0, ...out.filter(b => !sound(b))
    .map(b => b.legs.reduce((n, l) => n + Math.max(l.miles ?? 0, l.check?.trips ?? 0), 0)))
  return {
    legs: legs.map(l => ({ ...named(l.leg), from: iso(l.w.start), to: iso(l.w.end), timed: l.w.timed })),
    buses: out,
    actual: farthest != null && unsure <= farthest ? farthest : null,
  }
}

// ── each night ──────────────────────────────────────────────────────────────

// ── each driver's day on duty ───────────────────────────────────────────────

/* A DRIVER'S DAY ON DUTY is read from their Samsara duty log, the segments
   of one status each that the ELD keeps, and not from a trip's times: the
   hours rules count by driver and calendar day, and a log knows the pre-trip
   inspection, the night off at the hotel and the co-driver in the sleeper,
   which a bus's yard times do not. On duty is driving, on duty not driving
   and yard moves; off duty, the sleeper and personal conveyance are not. Each
   segment is cut at McAllen's midnights, so a shift past midnight counts on
   both days. Released is when the day's last on-duty segment ended, and a
   segment still open at the run has not ended. A day with no minute on duty
   is no day, so a driver who did not work for the company that day has no
   row, and the form leaves the day for them to fill. */
export type HosSegment = { logStartTime?: string; logEndTime?: string; hosStatusType?: string }
export type HosDriverLogs = { driver?: { id?: string; name?: string }; hosLogs?: HosSegment[] }
export type DutyDay = { driver_id: string; day: string; on_duty_minutes: number; driving_minutes: number; released_at: string | null }
const ON_DUTY = new Set(['driving', 'onDuty', 'yardMove'])

// The date after a date, by the calendar.
const nextDate = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10)

/* Samsara can split one driver's log across entries, a page of the list
   ending inside it, and one person can have two Samsara profiles under the
   same name, so a driver's segments are gathered from every entry naming
   them, and time two segments share is counted once. */
type Span = { start: number; end: number }
function union(spans: Span[]): Span[] {
  const out: Span[] = []
  for (const s of [...spans].sort((a, b) => a.start - b.start)) {
    const last = out.at(-1)
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end)
    else out.push({ ...s })
  }
  return out
}
const within = (spans: Span[], start: number, end: number) =>
  spans.reduce((n, s) => n + Math.max(0, Math.min(s.end, end) - Math.max(s.start, start)), 0)

export function dutyDays(logs: HosDriverLogs[], drivers: Driver[], from: string, to: string, now: number): DutyDay[] {
  const index = driverIndex(drivers)
  const days: { date: string; start: number; end: number }[] = []
  for (let d = from; d <= to; d = nextDate(d)) {
    const start = instant(d, '00:00'), end = instant(nextDate(d), '00:00')
    if (start != null && end != null) days.push({ date: d, start, end })
  }
  const segmentsOf = new Map<string, HosSegment[]>()
  for (const entry of logs) {
    const key = personKey(entry.driver?.name)
    const driverId = key ? index.get(key) : undefined
    if (driverId) segmentsOf.set(driverId, [...(segmentsOf.get(driverId) ?? []), ...(entry.hosLogs ?? [])])
  }
  const out: DutyDay[] = []
  for (const [driverId, logged] of segmentsOf) {
    const segments = logged.filter(s => ON_DUTY.has(String(s.hosStatusType)) && s.logStartTime)
      .map(s => ({ start: Date.parse(String(s.logStartTime)), end: s.logEndTime ? Date.parse(s.logEndTime) : null,
        driving: s.hosStatusType === 'driving' }))
      .filter(s => Number.isFinite(s.start))
    // A segment still open runs on past the run, so it counts to the run and has not ended.
    const onSpans = union(segments.map(s => ({ start: s.start, end: s.end ?? Infinity })))
    const driveSpans = union(segments.filter(s => s.driving).map(s => ({ start: s.start, end: s.end ?? Infinity })))
    for (const day of days) {
      const on = within(onSpans, day.start, Math.min(day.end, now))
      const drove = within(driveSpans, day.start, Math.min(day.end, now))
      // Released is where a stretch on duty ends, so a shift carried past midnight is not released at it.
      const ends = onSpans.map(s => s.end).filter(end => end > day.start && end <= day.end)
      const released = ends.length ? Math.max(...ends) : null
      const minutes = Math.round(on / 60_000)
      if (minutes < 1) continue
      out.push({ driver_id: driverId, day: day.date, on_duty_minutes: minutes,
        driving_minutes: Math.min(minutes, Math.round(drove / 60_000)), released_at: released == null ? null : iso(released) })
    }
  }
  return out
}

// What the nightly run reads and writes besides what a trip's answer needs:
// the trips not cancelled whose dates touch the range, each bus row with its
// id, and the rows' yard times and stop arrivals, saved where one was found;
// every driver's duty log across the range, and their days on duty, which
// replace the range's saved days.
export type NightDeps = Deps & {
  tripsBetween(from: string, to: string): Promise<Trip[]>
  save(rows: YardRow[]): Promise<void>
  hosLogs(fromMs: number, toMs: number): Promise<HosDriverLogs[]>
  saveDuty(from: string, to: string, days: DutyDay[]): Promise<void>
}
export type YardRow = { id: string; actual_yard_depart_at?: string; actual_yard_return_at?: string; stop_arrivals?: Record<string, string> }

// How many days before its range a run looks again for a bus with no return.
const AGAIN_DAYS = 3

// The longest range one run reads, so a run stays inside the function's time.
const NIGHT_DAYS = 31

/* EACH NIGHT a schedule inside Supabase asks for the day before and the day
   itself, and every trip whose dates touch them is answered as Get from
   Samsara answers it; each bus row's actual yard depart and return that were
   found are saved, and a time not found, or a return a person marked, leaves
   the one saved; the stops it
   reached replace the stops saved, since each run reads the whole leg. A bus
   whose leg ended in the three days before with no return saved is read again,
   since it may have come back after the last run, and only what is blank on it
   is saved. Then
   every driver's days on duty across the range replace the range's saved
   days, the log read from a day early to a day late so a shift across either
   end of the range is whole; a log that does not come, as with a key without the hours
   permission, leaves the saved days and the yard times are saved anyway. Run
   over past days with `write` false it says what it would save and saves
   nothing. A Samsara list read once serves every trip in the run. */
export async function night(deps: NightDeps, from: string, to: string, write: boolean):
  Promise<{ trips: number; rows: YardRow[]; duty: DutyDay[] | null }> {
  const once = <T>(f: () => Promise<T>) => { let p: Promise<T> | null = null; return () => (p ??= f()) }
  const shared: NightDeps = { ...deps, vehicles: once(deps.vehicles), drivers: once(deps.drivers),
    samsaraDrivers: once(deps.samsaraDrivers), yard: once(deps.yard) }
  const early = new Date(Date.parse(`${from}T00:00:00Z`) - AGAIN_DAYS * DAY_MS).toISOString().slice(0, 10)
  const trips: Trip[] = []
  const again = new Set<string>()
  for (const trip of await deps.tripsBetween(early, to)) {
    if (legsOf(trip).some(l => l.start && l.start <= to && (l.end ?? l.start) >= from)) { trips.push(trip); continue }
    const blank = (trip.trip_assignments || []).filter(a => a.id && a.bus_id && !a.actual_yard_return_at)
    if (!blank.length) continue
    for (const a of blank) again.add(a.id!)
    trips.push({ ...trip, trip_assignments: blank })
  }
  const rows: YardRow[] = []
  for (const trip of trips) {
    const answer = await milesFor(trip, shared)
    for (const bus of answer.buses) {
      for (const leg of bus.legs) {
        const a = (trip.trip_assignments || []).find(x => x.bus_id === bus.bus_id && legKeyOf(trip, x) === (leg.leg_id ?? leg.leg) && x.id)
        const back = a?.yard_return_by ? null : leg.yard_return_at
        const blankOnly = !!a?.id && again.has(a.id)
        const depart = blankOnly && a?.actual_yard_depart_at ? null : leg.yard_depart_at
        const reached = blankOnly && a?.stop_arrivals ? null : leg.stop_arrivals
        if (!a?.id || (!depart && !back && !reached)) continue
        rows.push({ id: a.id, ...(depart ? { actual_yard_depart_at: depart } : {}),
          ...(back ? { actual_yard_return_at: back } : {}),
          ...(reached ? { stop_arrivals: reached } : {}) })
      }
    }
  }
  if (write && rows.length) await deps.save(rows)

  let duty: DutyDay[] | null = null
  const start = instant(from, '00:00'), end = instant(nextDate(to), '00:00')
  if (start != null && end != null) {
    const now = deps.now()
    try {
      // Samsara cuts a segment off where the read ends, so the read runs a day past the range too.
      const logs = await deps.hosLogs(start - DAY_MS, Math.min(end + DAY_MS, now))
      duty = dutyDays(logs, await shared.drivers(), from, to, now)
    } catch {
      // The function's log says why the list did not come.
    }
    if (write && duty) await deps.saveDuty(from, to, duty)
  }
  return { trips: trips.length, rows, duty }
}

// The run's request: the shared key in `x-night-key`, and a body of `from` and
// `to` dates, the day before and today by default, and `write`, true unless
// it says false.
export async function handleNight(req: Request, deps: NightDeps, key: string): Promise<Response> {
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
  if (req.method !== 'POST') return reply(405, { error: 'method' })
  if (!key || req.headers.get('x-night-key') !== key) return reply(401, { error: 'key' })
  if (!deps.keyed) return reply(503, { error: 'no-key' })
  let body: { from?: unknown; to?: unknown; write?: unknown } = {}
  try { body = await req.json() } catch { /* an empty body takes the defaults */ }
  const today = day(deps.now())
  const to = typeof body.to === 'string' ? body.to : today
  const from = typeof body.from === 'string' ? body.from : day(deps.now() - DAY_MS)
  if (!DATE.test(from) || !DATE.test(to) || from > to
    || (Date.parse(to) - Date.parse(from)) / DAY_MS >= NIGHT_DAYS) return reply(400, { error: 'range' })
  try {
    return reply(200, await night(deps, from, to, body.write !== false))
  } catch {
    return reply(502, { error: 'samsara' })
  }
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const base = headers(req.headers.get('origin'))
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...base, 'Content-Type': 'application/json' } })

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: base })
  if (req.method !== 'POST') return reply(405, { error: 'method' })
  if (!/^Bearer\s+\S+/i.test(req.headers.get('authorization') ?? '')) return reply(401, { error: 'log-in' })

  let id = ''
  try {
    const body = await req.json()
    id = typeof body?.trip_id === 'string' ? body.trip_id.trim() : ''
  } catch {
    // A body that is not JSON carries no id, and is answered as one.
  }
  if (!UUID.test(id)) return reply(400, { error: 'no-id' })

  let trip: Trip | null
  try {
    trip = await deps.trip(id)
  } catch {
    return reply(502, { error: 'unavailable' })
  }
  // A trip the caller may not read is answered as one that does not exist,
  // before Samsara is asked anything.
  if (!trip) return reply(404, { error: 'not-found' })
  if (!deps.keyed) return reply(503, { error: 'no-key' })

  try {
    return reply(200, await milesFor(trip, deps))
  } catch {
    return reply(502, { error: 'samsara' })
  }
}
