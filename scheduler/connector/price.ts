// What `price_trip` answers: a trip that is not entered yet, priced as the
// Billing tab would price it once it is. The drive is yard to pickup, stop to
// stop and back to the yard, measured by the pages' own `places.js`, and the
// price is `quote-lines.js`'s on the saved rates, so a price given in the chat
// is the one Billing shows for the same stops.
//
// It imports nothing: the rule files and the reads are handed in, so
// scheduler/tools/check-price.mjs runs it on invented places and rates.
//
// A PLACE IS FOUND WHERE THE OFFICE ALREADY KEEPS IT, in this order: a saved
// location by its name or address, a customer's usual pickup, the pickup of
// that customer's latest trip, and only then the address search. Words that
// fit several places are answered with the choices and no price, because a
// price to the wrong town reads exactly like a right one.

export type Point = { name: string; address: string | null; lat: number; lng: number }
export type Found = Point & { found_by: string }
export type Unclear = { asked: string; choices: { name: string; address: string | null }[]; say: string }
export type Customer = {
  id: string; name: string; short_name: string | null; no_usual_pickup: boolean | null; usual: Point | null
}
export type Rate = { id: string; rate: number; note: string | null; is_default: boolean }
export type Quoted = {
  trip_id: string; trip_ref: string | null; customer: string | null; start_date: string; confirmed: boolean
  quote_sent_on: string | null; price_per_vehicle: number; miles: number | null; per_mile: number | null
}

export type Input = {
  customer?: string; pickup?: string; stops: { place: string; day?: number }[]; dropoff?: string
  first_day?: string; days: number; vehicles: number
}

// deno-lint-ignore no-explicit-any
type Rule = (...args: any[]) => any
export type Deps = {
  yard: Point | null
  // The saved locations and the customers that hold every one of these words.
  locations(words: string[]): Promise<Point[]>
  customers(words: string[]): Promise<Customer[]>
  latestPickup(customer: Customer): Promise<(Point & { trip_ref: string | null }) | null>
  // `places.js`: the address search, a drive in minutes and miles, and whether a result is the address asked.
  search(text: string, options: { town: boolean }): Promise<Point[]>
  drive(a: Point, b: Point): Promise<{ min: number; miles: number } | null>
  addressFits(asked: string, found: string | null): boolean
  // The rates, the Calendar's months and how much slower than the map a vehicle is, in percent.
  rates: { named: Record<string, number>; mileage: Rate[]; months: Record<string, string>; slow: number }
  // `quote-lines.js`, and `quote-formulas.js`'s trip formula.
  lines: { milesADay: Rule; startingRate: Rule; calculated: Rule }
  tripQuote: Rule
  // What other trips of as many days to the same place were quoted.
  quotedTo(place: Point, days: number): Promise<Quoted[]>
}

const MAX_CHOICES = 6
const NEAR_QUOTES = 4
// The driving in a day past which one driver may not go on, as the Route tab warns.
const DRIVER_MINUTES = 600
// Two saved places this close, in degrees, are one place saved twice: about 300 m, or 2 km for two of one name.
const SAME_SPOT = 0.003
const SAME_NAME = 0.02
// How far off a drive's miles may be once the route is final, and the share of the price worth saying when that moves it.
const MILES_OFF = 0.01
const PRICE_OFF = 0.05

const fold = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[.'’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
// A town with its state and without it is one name.
const noState = (v: string) => fold(v).replace(/ (tx|texas)$/, '')
// A town alone, as "Lubbock, TX", and not a venue or an address.
const isTown = (v: string) => /^[^\d,]+,\s*([A-Za-z]{2}|texas)$/i.test(v.trim())

/** The words to look a name up by, as typed; the state is written two ways, so it is left out. */
export function wordsOf(text: string): string[] {
  const all = text.split(/[\s,]+/).map(w => w.replace(/[()*\\%"]/g, '').replace(/\.$/, '')).filter(Boolean)
  const rest = all.filter(w => !/^(tx|texas)$/i.test(w))
  return rest.length ? rest : all
}

/** The rows whose names fit what was asked best: the same name, else a name that starts as asked, else one holding every word, else one holding any. */
export function closest<T>(asked: string, rows: T[], names: (row: T) => (string | null)[]): { rows: T[]; exact: boolean } {
  const want = noState(asked), words = want.split(' ').filter(Boolean)
  const read = rows.map(row => ({ row, names: names(row).filter(Boolean).map(n => noState(n!)) }))
  const tiers = [
    (n: string) => n === want,
    (n: string) => n.startsWith(words.slice(0, 2).join(' ')),
    (n: string) => words.every(w => n.includes(w)),
    (n: string) => words.some(w => n.split(' ').includes(w)),
  ]
  for (const [i, fits] of tiers.entries()) {
    const kept = read.filter(r => r.names.some(fits))
    if (kept.length) return { rows: kept.map(r => r.row), exact: i === 0 }
  }
  return { rows: [], exact: false }
}

const apart = (a: Point, b: Point) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180))
const oneEach = (found: Point[], within: number) => found.reduce<Point[]>((kept, p) => (kept.some(k => apart(k, p) < within) ? kept : [...kept, p]), [])
const unclear = (asked: string, found: Point[]): Unclear => ({
  asked, choices: found.slice(0, MAX_CHOICES).map(p => ({ name: p.name, address: p.address })),
  say: 'More than one place fits. Ask again with the full name of the one meant, its street address, or a town as Houston, TX, and say which you took; when nothing tells them apart, ask the person.',
})

/** Where a customer is picked up: their usual pickup, or their latest trip's unless they are marked as having no usual one. */
async function pickupOf(c: Customer, deps: Deps): Promise<Found | null> {
  if (c.usual) return { ...c.usual, found_by: `${c.name}'s usual pickup` }
  if (c.no_usual_pickup) return null
  const last = await deps.latestPickup(c)
  if (!last) return null
  const { trip_ref, ...point } = last
  return { ...point, found_by: `the pickup of ${c.name}'s latest trip${trip_ref ? `, #${trip_ref}` : ''}` }
}
const customersOf = async (asked: string, deps: Deps) =>
  closest(asked, await deps.customers(wordsOf(asked)), c => [c.name, c.short_name])

/** A place from the words for it. A pickup or a drop-off may be a customer's name. */
export async function placeOf(asked: string, deps: Deps, { orCustomer = false } = {}): Promise<Found | Unclear> {
  const text = asked.trim()
  const saved = await deps.locations(wordsOf(text))
  const at = saved.find(p => deps.addressFits(text, p.address))
  if (at) return { ...at, found_by: 'a saved location' }
  const near = closest(text, saved, p => [p.name])
  const rows = near.exact ? oneEach(near.rows, SAME_NAME) : isTown(text) ? [] : oneEach(near.rows, SAME_SPOT)
  if (near.exact && rows.length === 1) return { ...rows[0], found_by: 'a saved location' }
  if (orCustomer) {
    const c = await customersOf(text, deps)
    const pickup = c.rows.length === 1 ? await pickupOf(c.rows[0], deps) : null
    if (pickup) return pickup
  }
  if (rows.length === 1) return { ...rows[0], found_by: 'a saved location' }
  if (rows.length) return unclear(text, rows)
  const found = await deps.search(text, { town: isTown(text) })
  // A street address must come back as that address: the search answers its nearest guess otherwise.
  const fits = /^\d/.test(text) ? found.filter(p => deps.addressFits(text, p.address)) : found
  if (fits.length) return { ...fits[0], found_by: 'the address search, not a saved place, so say which address you took' }
  return found.length ? unclear(text, found)
    : { asked: text, choices: [], say: 'No saved location, customer or address search has this. Ask the person for its street address.' }
}

/** The pickup of the customer a trip is for, when none was given. */
async function customerPickup(asked: string, deps: Deps): Promise<Found | Unclear> {
  const { rows } = await customersOf(asked, deps)
  if (rows.length > 1) {
    return { asked, choices: rows.slice(0, MAX_CHOICES).map(c => ({ name: c.name, address: c.usual?.address ?? null })),
      say: 'More than one customer fits. Ask again with the full name of the one meant.' }
  }
  return (rows.length ? await pickupOf(rows[0], deps) : null)
    ?? { asked, choices: [], say: rows.length ? 'This customer has no usual pickup. Ask the person where it is picked up.' : 'No customer has this name. Give the pickup instead.' }
}

const isUnclear = (p: Found | Unclear): p is Unclear => 'choices' in p
const hours = (min: number) => Math.round(min / 6) / 10

export async function priceTrip(input: Input, deps: Deps) {
  const { rates, lines, yard } = deps
  if (!yard) throw new Error('The yard has no place in Settings, so no trip can be measured from it.')
  if (!input.customer && !input.pickup) throw new Error('Give the pickup, or the customer whose usual pickup it is.')
  if (!input.stops.length && !input.dropoff) throw new Error('Give at least one stop, or a drop-off other than the pickup.')
  let day = 1
  const days = input.stops.map(s => {
    if (s.day != null && (s.day < day || s.day > input.days)) throw new Error(`${s.place} cannot be on day ${s.day}: stops run in order over the trip's ${input.days} day(s).`)
    return day = s.day ?? day
  })

  // ── the places ──
  const [from, to, ...stops] = await Promise.all([
    input.pickup ? placeOf(input.pickup, deps, { orCustomer: true }) : customerPickup(input.customer!, deps),
    input.dropoff ? placeOf(input.dropoff, deps, { orCustomer: true }) : null,
    ...input.stops.map(s => placeOf(s.place, deps)),
  ])
  const missing = [from, to, ...stops].filter((p): p is Unclear => !!p && isUnclear(p))
  if (missing.length) return { priced: false, unclear: missing }
  const pickup = from as Found, dropoff = (to ?? from) as Found, between = stops as Found[]

  // ── the drive ──
  const route = [
    { at: yard, day: 1 }, { at: pickup, day: 1 }, ...between.map((at, i) => ({ at: at as Point, day: days[i] })),
    { at: dropoff, day: input.days }, { at: yard, day: input.days },
  ]
  const drives = await Promise.all(route.slice(1).map((next, i) => deps.drive(route[i].at, next.at)))
  const gap = drives.findIndex(d => !d)
  if (gap >= 0) throw new Error(`The drive from ${route[gap].at.name} to ${route[gap + 1].at.name} could not be measured, so there is no price.`)
  const minutes = Array.from({ length: input.days }, () => 0)
  drives.forEach((d, i) => { minutes[route[i + 1].day - 1] += Math.round(d!.min * (1 + rates.slow / 100)) })
  const miles = Math.round(drives.reduce((n, d) => n + d!.miles, 0))

  // ── the price ──
  const cost = (kind: string, rate: number | null = null, over = miles): number | null =>
    lines.calculated(kind, { perDay: lines.milesADay(null, over, input.days), days: input.days, dead: 0, rate }, rates.named)
  // The rate the trip starts from, the default while its day is not known.
  const own: Rate | null = lines.startingRate(input.first_day ?? null, rates.mileage, rates.months)
  const monthsOf = (r: Rate) => Object.keys(rates.months).filter(m => rates.months[m] === r.id).map(Number)
  // The trip's own rate, and each the office has named or gives a month, as Regular and Busy season are.
  const prices = rates.mileage.filter(r => r.is_default || r.note?.trim() || monthsOf(r).length).map(r => {
    const each = cost('rental', r.rate)
    return {
      rate: r.note?.trim() || 'Default', per_mile: r.rate,
      calendar_months: r.is_default ? 'every month no other rate has' : monthsOf(r),
      ...(input.first_day ? { this_trips: r.id === own?.id } : {}),
      per_vehicle: each, total: each == null ? null : each * input.vehicles,
    }
  })
  /* The formulas step at some miles, as at 750, where the free days change, so
     a final route a few miles off can move a price by hundreds. */
  const price = cost('rental', own?.rate)
  const stepped = [1 - MILES_OFF, 1 + MILES_OFF].map(n => cost('rental', own?.rate, Math.round(miles * n)))
    .find(n => n != null && price != null && Math.abs(n - price) > price * PRICE_OFF)
  const longest = Math.max(...minutes)
  // Over several days, a stop with no day given counts on the day of the one before it.
  const daysGiven = input.days === 1 || input.stops.every(s => s.day != null)
  // The farthest stop from the pickup is where the trip goes, which other quotes are looked up by.
  const goes = [...between, dropoff].reduce((a, b) => (apart(b, pickup) > apart(a, pickup) ? b : a))
  const quoted = (await deps.quotedTo(goes, input.days)).filter(q => q.miles != null)
  return {
    priced: true,
    pickup, stops: between, dropoff, days: input.days, vehicles: input.vehicles,
    miles, miles_are: 'from the yard and back to it, as the Route tab counts them',
    hours_driving_a_day: minutes.map(hours),
    priced_by: deps.tripQuote({ miles: lines.milesADay(null, miles, input.days), rate: 0, dead: 0 }, rates.named).local ? 'the local daily rate, whatever the mileage rate' : 'the mile, rounded up to the next $5',
    prices,
    ...(stepped != null ? { close_call: `The price steps near these miles: a route a few miles different makes it $${stepped} a vehicle, so the final route decides it.` } : {}),
    second_driver: longest > DRIVER_MINUTES && !daysGiven
      ? { needed: 'not known', until: 'each stop is given its day', adds_per_vehicle: cost('second_driver') }
      : longest > DRIVER_MINUTES
      ? { needed: true, why: `a day of ${hours(longest)} hours driving is over 10`, adds_per_vehicle: cost('second_driver') }
      : { needed: false, unless: 'the trip\'s times put its driver on duty over 15 hours in a day' },
    quoted_before: quoted.sort((a, b) => Math.abs(a.miles! - miles) - Math.abs(b.miles! - miles)).slice(0, NEAR_QUOTES),
  }
}
