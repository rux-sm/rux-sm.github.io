// The connector's tools, which the Claude app's connector and the
// scheduler's chat both register: each runs as the person signed in, through
// the database client it is handed, so its answer is the same in either.

// Each import names one exact version, as index.ts's do.
import type { McpServer } from 'npm:@modelcontextprotocol/server@2.3.1'
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.116.0'
import { z } from 'npm:zod@4.6.5'

// The pages' own rule files, joined by build-connector-rules.mjs: what a
// draft may fill, and what Departures and the to-do rules say a trip lacks.
import rules from './rules.ts'
import { pdfText } from './pdf-text.ts'
import { priceTrip, type Customer, type Point, type Quoted } from './price.ts'
const DraftFields = rules.SchedulerDraftFields
const Billing = rules.SchedulerBilling
const LegFacts = rules.SchedulerLegFacts
const ToDo = rules.SchedulerToDo
const Departures = rules.SchedulerDepartures
const FollowUp = rules.SchedulerFollowUp
const Week = rules.SchedulerWeek
const Shape = rules.SchedulerTripShape
const Past = rules.SchedulerPastMidnight
const Availability = rules.SchedulerAvailability
const Waiting = rules.SchedulerWaiting
const Phone = rules.SchedulerPhone
const Clashes = rules.SchedulerClashes
const Vehicles = rules.SchedulerVehicles
const Places = rules.SchedulerPlaces
const QuoteLines = rules.SchedulerQuoteLines

// Where a draft link points. The scheduler's trip editor reads `?draft=<id>`.
const SCHEDULER_URL = Deno.env.get('SCHEDULER_URL') ?? 'https://ruxio.net/scheduler/'

/*
 * A TRIP'S LEGS ARE READ AS THE BOARD READS THEM, by the pages' own rule
 * files: trip-shape.js for the legs, their routes and contacts, week.js for
 * the days each leg takes, and past-midnight.js for the day an undated time
 * falls on. A trip is read with `TRIP_LEGS`, and its stops and vehicles with
 * the route each is on.
 */
const TRIP_LEGS = 'trip_legs(id, leg, kind, start_date, end_date, bus_count, hotel_booked, hotel_itinerary_number, created_at, trip_routes(id, position, name))'
// A trip in a list: enough to recognise it, not enough to bury the answer.
const TRIP_SUMMARY = [
  'id', 'trip_ref', 'destination', 'customer', 'start_date', 'end_date',
  'departure_time', 'spot_time', 'return_time', 'trip_type',
  'vehicle_type', 'confirmed', 'cancelled_at', 'trip_bar_color',
  'booking_contact_name', 'pay_terms', 'est_miles', 'quoted_price', 'quote_sent_on',
].join(', ')

// A trip on its own: what a dispatcher reads off the editor's tabs.
const TRIP_DETAIL = [
  TRIP_SUMMARY, 'pickup_address', 'actual_miles',
  'deposit_amount',
  'balance_paid', 'date_paid', 'contract_status', 'contract_note',
  'pay_terms', 'pay_terms_payer', 'pay_terms_note', 'pay_terms_on', 'pay_terms_by',
  'po_received', 'po_ref', 'po_amount', 'invoiced', 'invoice_status',
  'invoice_number', 'booking_contact_phone',
  'booking_contact_email', 'booking_contact_missive_url',
  'trip_contact_1_name', 'trip_contact_1_phone', 'trip_contact_2_name',
  'trip_contact_2_phone', 'trip_contact_3_name', 'trip_contact_3_phone',
  'trip_contact_4_name', 'trip_contact_4_phone', 'trip_contact_5_name',
  'trip_contact_5_phone',
  // The leg of a split trip each trip contact is for, null being the drop-off's.
  'trip_contact_1_leg', 'trip_contact_2_leg', 'trip_contact_3_leg',
  'trip_contact_4_leg', 'trip_contact_5_leg',
  // The trip's legs in date order, each with its days, vehicles and routes, and
  // its day-of contacts as a list, each naming the leg it is for, or none.
  TRIP_LEGS, 'trip_contacts(position, leg_id, name, phone)',
  'trip_reqs',
  'cancellation_reason', 'updated_at',
  // What a save writes to the Details and Billing tabs and the Route tab's
  // Done mark, so a session reads its own save back.
  'passengers', 'quote_sent_price',
  'route_done_at', 'route_done_by',
].join(', ')

// The only trip fields a draft may fill, draft-fields.js's list. Anything
// else is refused. A deposit is money a person takes, so it is not there.
const DRAFT_FIELDS: string[] = DraftFields.FIELDS.map((f: { key: string }) => f.key)

const ISO_DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'a date as YYYY-MM-DD')

// A to-do row as a tool answers it: names in place of profile ids, and enough
// of its trip to recognise it.
const TO_DO_ROW = [
  'id', 'number', 'kind', 'who', 'body', 'detail', 'source', 'due_on', 'thread_url', 'thread_key', 'created_at',
  'closed_at', 'closed_reason',
  'owner:owner_id(display_name)', 'made_by:created_by(display_name)',
  'for_session_of:session_of(display_name)', 'closed_by:closed_by(display_name)',
  'trip:trip_id(id, trip_ref, destination, customer, start_date)',
].join(', ')

/** An MCP answer. Objects go back as JSON so Claude can read the fields. */
function answer(value: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value, null, 1) }] }
}

/** Throws the database's own message, which says plainly when it refused. */
function orThrow<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data as T
}

/** PostgREST reads commas and brackets as syntax, so a search drops them. */
function safeSearch(text: string) {
  return text.replace(/[,()*\\]/g, ' ').trim()
}

/** The day `n` days from a day, as YYYY-MM-DD. */
function dayFrom(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** A placeholder is not a trip yet, as billing.js reads one. The board asks no vehicle of it. */
const isPlaceholder = (trip: Record<string, unknown>): boolean => Billing.placeholder(trip)

/** A leg in words: its old word where it has one, or its place on the trip. */
const legWords = (l: { leg: string | null; number: number }) => (l.leg ? `the ${l.leg} leg` : `leg ${l.number}`)

/**
 * A stop dated more than a day outside its leg's days, which is a date typed
 * wrong. One day either side is a real stop: the vehicle spotted the evening
 * before, and the group let off past midnight.
 */
function stopDateWarnings(
  trip: Record<string, unknown>,
  stops: {
    route_id?: string | null; position: number; name?: string | null
    arrive_date?: string | null; spot_date?: string | null; depart_prev_date?: string | null
  }[],
) {
  const warnings: string[] = []
  for (const l of Shape.legsOf(trip)) {
    // A leg with no day has none to be outside of.
    if (!l.start) continue
    const first = dayFrom(l.start, -1), last = dayFrom(l.end, 1)
    const routes = new Set(l.routes.map((r: { id: string }) => r.id))
    for (const s of stops.filter((x) => routes.has(x.route_id))) {
      for (const day of [s.arrive_date, s.spot_date, s.depart_prev_date]) {
        if (day && (day < first || day > last)) {
          warnings.push(`Stop ${s.position + 1}${s.name ? ` (${s.name})` : ''} is dated ${day}, outside ${legWords({ leg: l.word, number: l.number })}'s ${l.start} to ${l.end}.`)
        }
      }
    }
  }
  return warnings
}

type Row = Record<string, any>

/** A row the to-do rules give from the trips, in words: its kind, its trip and leg, and what it says. */
function toDoWords(r: Row) {
  return {
    kind: ToDo.KINDS[r.kind]?.label ?? r.kind, trip_id: r.trip.id, trip_ref: r.trip.trip_ref ?? null,
    destination: r.trip.destination ?? null, customer: r.trip.customer ?? null,
    ...(r.legName ? { leg: r.legName } : {}), day: r.day, what: r.what,
    ...(r.detail ? { detail: r.detail } : {}), ...(r.due ? { due: true } : {}),
  }
}

/** A waiting-list row in words: who, their days and vehicles, the thread, and whether a vehicle is free for it now. */
function waitingWords(w: Row) {
  return {
    id: w.id, customer: w.customer ?? null, contact: w.contact_name, email: w.contact_email ?? null, phone: w.contact_phone ?? null,
    first_day: w.first_day, last_day: w.last_day, buses: w.bus_count, vehicle_type: w.vehicle_type ?? null,
    passengers: w.passengers ?? null, pickup: w.pickup ?? null, destination: w.destination ?? null,
    third_party: w.third_party, notes: w.notes ?? null, thread_url: w.thread_url ?? null, thread_key: w.thread_key ?? null,
    added: w.created_at, ...(w.spare != null ? { spare: w.spare, bus_free: w.bus_free } : {}),
  }
}

/** A leg's Departures page in words: its trip, whether it is ready, and each gap. */
function prepWords(p: Row) {
  return {
    trip_id: p.trip.id, trip_ref: p.trip.trip_ref ?? null, destination: p.trip.destination ?? null,
    customer: p.trip.customer ?? null, ...(p.legName ? { leg: p.legName } : {}), day: p.day,
    ready: p.left === 0, gaps: Departures.gapWords(p),
  }
}

/**
 * A time past midnight keeps its day's date on its row. This counts the day
 * by past-midnight.js's rule, as the Route tab does, for each of the leg's
 * routes on its own, since each is its own vehicle's timeline: down the route's
 * times in order, one earlier than the one before it is the next day's. On a
 * one-day leg that is every time, and the day the group leaves the route's
 * pickup is the leg's; on a longer leg it is the times from the first dated
 * its last day, which is that day. A time on another day gains
 * `<time>_on`, its real day; the row's own date is left as saved.
 */
const DATE_OF = { depart_prev: 'depart_prev_date', spot: 'spot_date', arrive: 'arrive_date' } as const
function markPastMidnight<T extends {
  route_id?: string | null; position: number; type?: string | null
  depart_prev?: string | null; arrive?: string | null; spot?: string | null
  depart_prev_date?: string | null; arrive_date?: string | null; spot_date?: string | null
}>(trip: Record<string, unknown>, stops: T[]) {
  for (const l of Shape.legsOf(trip)) {
    if (!l.start) continue
    const oneDay = l.start === l.end
    for (const route of l.routes as { id: string }[]) {
      const rows = stops.filter((s) => s.route_id === route.id).sort((a, b) => a.position - b.position)
      const all = rows.flatMap((row) => (['depart_prev', 'spot', 'arrive'] as const)
        .filter((key) => Past.minutesOf(row[key]) != null).map((key) => ({ row, key })))
      // A longer leg's last day starts at its first time dated that day.
      const first = oneDay ? 0 : all.findIndex((t) => t.row[DATE_OF[t.key]] === l.end)
      if (first < 0) continue
      const seen = all.slice(first)
      const days: number[] = Past.daysPast(seen.map((t) => t.row[t.key]))
      // The group leaves the pickup at the route's first stop's departure.
      const group = oneDay ? seen.findIndex((t) => t.key === 'depart_prev' && t.row.type !== 'pickup') : 0
      const start = group >= 0 ? days[group] : 0
      seen.forEach((t, i) => {
        const off = days[i] - start
        if (off !== 0) (t.row as Record<string, unknown>)[`${t.key}_on`] = dayFrom(oneDay ? l.start : l.end, off)
      })
    }
  }
  return stops
}


/** The server the tools are registered on: the MCP server, or the chat's list. */
export type ToolServer = Pick<McpServer, 'registerTool'>

/** Registers every tool on `server`, each running as the person `supabase` is signed in as. */
export function registerTools(server: ToolServer, supabase: SupabaseClient) {

  server.registerTool(
    'find_trips',
    {
      title: 'Find trips',
      description:
        'Find trips by date, destination, a place it stops at, customer, booking contact or trip reference. Returns trips, a short line per trip, soonest first, with est_miles, the whole trip\'s miles, and quoted_price, the price of all its vehicles, and matching, how many trips match. When more match than limit lets through, cut says how many were left out: narrow the days or the search, or raise limit. Use get_trip for one in full.',
      inputSchema: z.object({
        from: ISO_DATE.optional().describe('Include trips running on or after this day.'),
        to: ISO_DATE.optional().describe('Include trips running on or before this day.'),
        search: z.string().max(80).optional().describe('Text to match in destination, the name or address of a stop other than the pickup, customer, trip reference, or the booking contact\'s name or email. A venue such as Six Flags is a stop more often than a destination, which is mostly a town.'),
        include_cancelled: z.boolean().default(false),
        limit: z.number().int().min(1).max(50).default(20),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ from, to, search, include_cancelled, limit }) => {
      // A trip with a leg that ends, or with no end starts, on or after `from`, by `ends`, an embed that returns nothing.
      // One that goes to a place that matches is found by `at`, another embed that returns nothing. A pickup is not
      // where a trip goes, and most are in one town, so a town's name would find every trip.
      const text = search ? safeSearch(search) : ''
      const columns = [TRIP_SUMMARY, ...(from ? ['ends:trip_legs!inner()'] : []), ...(text ? ['at:trip_stops()'] : [])].join(', ')
      let q = supabase.from('trips').select(columns, { count: 'exact' })
        .order('start_date', { ascending: true }).limit(limit)
      if (to) q = q.lte('start_date', to)
      if (from) q = q.or(`end_date.gte.${from},start_date.gte.${from}`, { referencedTable: 'ends' })
      if (text) {
        q = q.or(`name.ilike.*${text}*,address.ilike.*${text}*`, { referencedTable: 'at' }).eq('at.type', 'stop')
          .or(`at.not.is.null,destination.ilike.*${text}*,customer.ilike.*${text}*,trip_ref.ilike.*${text}*,booking_contact_name.ilike.*${text}*,booking_contact_email.ilike.*${text}*`)
      }
      if (!include_cancelled) q = q.is('cancelled_at', null)
      // A list cut at its limit says so, or a short answer reads as every trip there is.
      const { data, error, count } = await q
      const trips = orThrow({ data, error })
      const matching = count ?? trips.length
      return answer(matching > trips.length
        ? { trips, matching, cut: `Only the first ${trips.length} of ${matching} matching trips are listed, soonest first.` }
        : { trips, matching })
    },
  )

  server.registerTool(
    'get_trip',
    {
      title: 'Get one trip',
      description:
        'One trip in full, with the vehicles and drivers on it (each vehicle under buses with its number, type, full name such as Coach 218, seats and equipment, everything it has by the office\'s names, Restroom included), its stops, its quote lines, and what it lacks. warnings are each leg\'s gaps as the board\'s Departures panel lists them, such as a vehicle not assigned, a driver not confirmed or an itinerary missing, each a line, and a stop dated more than a day outside its leg. to_do is what the scheduler\'s to-do rules say of the trip, such as a follow-up due or a driver to tell of a change; neither is a stored row, and each goes once the trip is fixed. A placeholder and a cancelled trip lack nothing. An amber trip_bar_color on a trip not confirmed and with no quote_sent_price or quote_sent_on is a placeholder, not quoted yet, and needs no vehicle. booking_contact_missive_url, when filled, is the trip\'s email thread in Missive. updates are what has been said about the trip, newest first, as its card lists them. quote_lines are the Billing tab\'s lines, which add up to quoted_price; route_done_at says when the Route tab was marked Done, and quote_sent_price and quote_sent_on what the customer was sent. A stop\'s time past midnight, on a one-day leg or the last day of a longer one, also has depart_prev_on, spot_on or arrive_on, the day it falls on, counted along its own route. documents are the files on its Files tab, newest first, each with its label, such as Itinerary, PO or Contract, the day it was added, its leg, and its route where it is one route\'s. The trip\'s start_date and end_date are its first and last day across its legs. trip_legs are the trip\'s legs, each one time a vehicle leaves the yard and comes back, with its id, its old word (outbound, return, or null for a leg that has none), its kind (round_trip or one_way), its days, its bus_count and its routes; legs run in date order, and a split is a first leg one way with a later one, the pickup. Each stop and vehicle names its route_id, and is on the leg whose trip_routes hold it. trip_contacts are the day-of contacts in order, each with the leg_id it is for, or null for the whole trip. A vehicle a partner covers, another company with its own coach and driver, has partner (its name and phone), partner_price (what the office pays it), partner_confirmed, partner_vehicle (their coach as typed) and partner_driver (one of the partner\'s own, with phone) in place of a vehicle and drivers; it counts as one of the leg\'s vehicles assigned, and asks only that the partner confirm and its price be entered. A document\'s leg_id is the leg it is for, on a trip of more than one; a null leg_id is the first leg\'s, and a later leg with no itinerary of its own is handed the first leg\'s. A document\'s route_id, on a leg of more than one route, makes it that route\'s alone, one group\'s own itinerary; each route\'s drivers are handed the newest itinerary naming their route, or with none the newest of their leg\'s naming no route. On a split trip (trip_type dropoff_pickup) each trip_contact_<n>_leg says which day it is for: return is the pickup\'s, and outbound or null the drop-off\'s, which the pickup is handed too while it has none of its own; on any other trip they mean nothing. read_trip_document reads one. Give either a trip id or a trip reference.',
      inputSchema: z.object({
        trip_id: z.string().uuid().optional(),
        trip_ref: z.string().max(40).optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ trip_id, trip_ref }) => {
      if (!trip_id && !trip_ref) throw new Error('Give a trip_id or a trip_ref.')
      const found = supabase.from('trips').select(TRIP_DETAIL)
      const trip = orThrow(
        await (trip_id ? found.eq('id', trip_id) : found.eq('trip_ref', trip_ref!)).maybeSingle(),
      )
      if (!trip) throw new Error('No such trip, or it is not one you can see.')

      const rows = orThrow(await supabase.from('trip_assignments')
        .select('id, position, leg, route_id, active_roles, self_drive, partner_id, buses(number, type, capacity, ada_lift, sleeper, equipment), trip_drivers(id, role, relief_number, also_on, pay, instructions, drivers(name, short_name, phone)), partner:partner_id(name, phone), partner_price, partner_confirmed, partner_vehicle, partner_driver:partner_driver_id(name, phone)')
        .eq('trip_id', trip.id).order('leg').order('position'))
      const stops = orThrow(await supabase.from('trip_stops')
        .select('id, leg, route_id, position, type, label, name, address, depart_prev, depart_prev_date, arrive, arrive_date, spot, spot_date, arrive_estimated, depart_prev_estimated, spot_estimated, miles, drive, dwell_status, relief_swaps')
        .eq('trip_id', trip.id).order('leg').order('position'))
      /* A co-driver who moves between the leg's vehicles is listed once, on
         their own vehicle, with the numbers of the others they ride; their
         pay is the one pay. A numbered relief is listed once, on the vehicle
         their row sits on, with each swap the Route tab marks: where they
         get off a vehicle they drove from the yard, and where they get on one
         to drive it back. */
      const busNumber = new Map(rows.map((a: Row) => [String(a.id), a.buses?.number ?? null]))
      const whole = { ...trip, trip_stops: stops, trip_assignments: rows }
      // The office's needs, which name each vehicle's equipment, read before the vehicles are.
      const basics = await LegFacts.readBasics(supabase, { forms: true })
      const buses = rows.map(({ id: _id, partner_id: _partner, ...a }: Row) => ({
        ...a,
        // Each vehicle's type and full name, and everything it has by name, Restroom among them.
        ...(a.buses ? { buses: { ...a.buses, name: Vehicles.name(a.buses), equipment: LegFacts.equipmentOf(a.buses).map((e: Row) => e.label) } } : {}),
        trip_drivers: (a.trip_drivers ?? []).map(({ id, also_on, relief_number, ...d }: Row) => ({
          ...d,
          ...(also_on?.length ? { also_rides: also_on.map((x: string) => busNumber.get(String(x)) ?? 'a vehicle with no number yet') } : {}),
          ...(d.role === 'relief' ? {
            relief: relief_number,
            swaps: LegFacts.reliefSwapsOf(whole, id).map((x: Row) => ({
              swap: x.swap === 'off' ? 'gets off' : 'gets on', at: x.at, place: x.place, bus: x.assign?.buses?.number ?? null,
            })),
          } : {}),
        })),
      }))

      // The Billing tab's lines, which add up to `quoted_price`.
      const quote_lines = orThrow(await supabase.from('trip_quote_lines')
        .select('position, kind, leg, item, description, quantity, cost, amount, miles, dead_miles, rate')
        .eq('trip_id', trip.id).order('position'))

      // The trip's updates, newest first, as its card lists them; a
      // `nothing` row marks a skipped prompt and is left out, as the card
      // leaves it out.
      const updates = orThrow(await supabase.from('trip_updates')
        .select('body, created_at, actor_name')
        .eq('trip_id', trip.id).neq('kind', 'nothing').order('created_at', { ascending: false }))

      // What Departures and the to-do rules say the trip lacks, by the pages' own rules.
      const prep = await Departures.readTrip(supabase, trip.id, basics)
      const live = !!prep && !trip.cancelled_at && !isPlaceholder(prep.trip)
      const gaps = live ? prep.pages.flatMap((p: Row) => Departures.gapWords(p).map((w: string) => (p.legName ? `${p.legName}: ${w}` : w))) : []
      const to_do = prep ? ToDo.rows([prep.trip], ToDo.handed(prep.read)).map(toDoWords) : []

      // The Files tab, newest first, so the customer's latest paper leads.
      const documents = orThrow(await supabase.from('trip_documents')
        .select('id, label, file_name, file_size, created_at, leg, leg_id, route_id')
        .eq('trip_id', trip.id).order('created_at', { ascending: false }))

      return answer({
        trip, updates, warnings: [...gaps, ...stopDateWarnings(trip, stops)], to_do, buses,
        stops: markPastMidnight(trip, stops), quote_lines, documents,
      })
    },
  )

  server.registerTool(
    'read_trip_document',
    {
      title: 'Read a trip\'s file',
      description:
        'The text of one file on a trip\'s Files tab, by the id get_trip lists under documents, as the person signed in may open it: each page\'s text in order. Only a PDF is read. A page with no text, such as a scanned one, is listed in no_text, and readable is false with the reason when the file cannot be read; nothing on such a page can be known from here, so say so rather than guess. A table comes back as lines of words, so read each time against the place on its own line. An itinerary is the customer\'s word on the trip only as of the day it was added; a newer email in its thread says more.',
      inputSchema: z.object({ document_id: z.string().uuid() }),
      annotations: { readOnlyHint: true },
    },
    async ({ document_id }) => {
      const doc = orThrow(await supabase.from('trip_documents')
        .select('id, trip_id, label, file_name, file_path, file_size, created_at, leg')
        .eq('id', document_id).maybeSingle())
      if (!doc) throw new Error('No such file, or it is not one you can see.')
      const about = { id: doc.id, trip_id: doc.trip_id, label: doc.label, file_name: doc.file_name, added: doc.created_at, leg: doc.leg }
      // The bucket is private and staff-only, so the download is the caller's own.
      const { data: blob, error } = await supabase.storage.from('trip-documents').download(doc.file_path)
      if (error || !blob) {
        return answer({ ...about, readable: false, why: `The file could not be fetched: ${error?.message ?? 'it is not in storage'}.` })
      }
      return answer({ ...about, ...(await pdfText(new Uint8Array(await blob.arrayBuffer()))) })
    },
  )

  server.registerTool(
    'needs_attention',
    {
      title: 'What needs attention',
      description:
        'What the scheduler itself says needs doing, by the board\'s own rules. to_do is every row its to-do rules work out from the trips: a follow-up due, a trip short of vehicles, no times, a clash, a driver who declined or has a change to be told, a leg leaving soon with something open. A vehicle a partner covers counts as assigned and is named by its partner, asking only that the partner confirm and its price be entered. departures is each day the office preps for, tomorrow and on to the next working day, or the day asked, with every leg leaving that day, whether it is ready, and its gaps as the Departures panel lists them. None of this is a stored row: each goes once its trip is fixed, so never add a task for it. waiting_bus_free is every customer on the waiting list whose days now have their vehicles free, in first-call order: rux decides whether to offer them the vehicle. today is the office\'s day.',
      inputSchema: z.object({
        day: ISO_DATE.optional().describe('List the legs leaving on this day. Left out, the days the office preps for today.'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ day }) => {
      const today = FollowUp.today()
      const days: string[] = day ? [day] : Departures.prepDays(today)
      const basics = await LegFacts.readBasics(supabase, { forms: true })
      const [rows, waiting, ...pages] = await Promise.all([
        ToDo.read(supabase).then((r: Row) => r.rows),
        Waiting.read(supabase, today),
        ...days.map((d) => Departures.readDay(supabase, d, basics)),
      ])
      return answer({
        today,
        to_do: rows.map(toDoWords),
        waiting_bus_free: waiting.filter((w: Row) => w.bus_free).map(waitingWords),
        departures: days.map((d, i) => ({ day: d, legs: pages[i].map(prepWords) })),
      })
    },
  )

  server.registerTool(
    'recommend_drivers',
    {
      title: 'Recommend drivers for a leg',
      description:
        'The drivers to put on one leg of a trip, in the order the editor\'s Assign best takes them: every free driver with no trip right before or after, by priority and then fewest days driven lately, before one with a back-to-back trip and enough rest. recommended lists them with why; others are the drivers it would not pick, each with what stands in the way: another trip or time off, a licence or medical card that runs out first, being kept apart from someone already on the trip, or too little rest. Drivers already in a seat on the leg are left out. It says who should drive and seats nobody: a driver goes on a trip in the editor. leg is a trip_legs id from get_trip, the first leg when left out; role is the seat: relief-start for a relief driving from the yard to where they get off, relief-end for one getting on to drive back, read on their own part of the leg as the Route tab marks it. Give either a trip id or a trip reference.',
      inputSchema: z.object({
        trip_id: z.string().uuid().optional(),
        trip_ref: z.string().max(40).optional(),
        leg: z.string().uuid().optional().describe('A trip_legs id from get_trip. Left out, the trip\'s first leg.'),
        role: z.enum(['driver', 'co-driver', 'relief-start', 'relief-end']).default('driver'),
        limit: z.number().int().min(1).max(30).default(8),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ trip_id, trip_ref, leg, role, limit }) => {
      if (!trip_id && !trip_ref) throw new Error('Give a trip id or a trip reference.')
      const found = orThrow(await (trip_id
        ? supabase.from('trips').select('id, start_date, end_date').eq('id', trip_id)
        : supabase.from('trips').select('id, start_date, end_date').eq('trip_ref', trip_ref!.trim())).maybeSingle())
      if (!found) throw new Error('No such trip, or it is not one you can see.')
      // The trip and everything around it, read as the Assign tab reads them.
      const nearby = await Clashes.readNearby(supabase, found.start_date, found.end_date ?? found.start_date)
      const trip = nearby.trips.find((t: Row) => t.id === found.id)
      if (!trip) throw new Error('That trip is cancelled or has no days, so no driver is wanted.')
      const legs = Week.legsOf(trip)
      const theLeg = leg ? legs.find((l: Row) => l.key === leg) : legs[0]
      if (!theLeg) throw new Error('That trip has no such leg. Use a trip_legs id from get_trip.')
      const range = Week.rangesOf(trip).find((r: Row) => r.key === theLeg.key)
      // A relief's part ends or starts at the swap the Route tab marks on the leg, where it marks one.
      const swap = LegFacts.reliefPartsOf(trip).find((p: Row) => p.legKey === theLeg.key && p.role === role)?.at ?? null
      const part = Clashes.seatRange(range, role, swap)
      const fit = Clashes.fitFor(nearby, part, { tripId: trip.id })
      const drivers = orThrow(await supabase.from('drivers')
        .select(`id, name, short_name, status, priority, phone, license_exp, med_card_expiry, ${Clashes.APART_COLUMNS}`))
      const byId = new Map(drivers.map((d: Row) => [d.id, d]))
      const crew = Clashes.tripCrew(trip, range).map((c: Row) => byId.get(c.driverId)).filter(Boolean)
      const seated = new Set(crew.map((d: Row) => d.id))
      const active = drivers.filter((d: Row) => (!d.status || d.status === 'active') && !seated.has(d.id))
      const ranked = Clashes.rankDrivers(active, fit, crew, trip.id)
      const picks = Clashes.autoPicks(ranked)
      const words = (r: Row) => ({
        id: r.d.id, name: r.d.name, short_name: r.d.short_name ?? null, phone: r.d.phone ?? null,
        priority: r.d.priority ?? null, days_lately: r.days,
        why: [r.detail, r.rested].filter(Boolean).join(' · '),
      })
      const others = ranked.filter((r: Row) => !picks.includes(r)).map((r: Row) => ({
        ...words(r), in_the_way: [r.busy, r.lapse, r.apart, r.near && `Too little rest: ${r.near}`].filter(Boolean).join(' · '),
      }))
      return answer({
        trip_id: trip.id, leg: theLeg.key, leg_days: { from: range.from, to: range.ends ?? range.to }, role,
        already_on: crew.map((d: Row) => d.short_name || d.name),
        recommended: picks.slice(0, limit).map(words),
        ...(picks.length > limit ? { more_free: picks.length - limit } : {}),
        others: others.slice(0, limit),
      })
    },
  )

  server.registerTool(
    'find_availability',
    {
      title: 'Find free vehicles and drivers',
      description:
        'Which vehicles and drivers are free across a range of days, and every trip with a leg running then, with how many vehicles it needs and has. free_buses lists each free vehicle with its number, type, seats, ada_lift and sleeper, and equipment, everything it has by the office\'s names (Sleeper, ADA lift, Restroom, Wi-Fi and any other); a trip\'s needs are its vehicle type and every vehicle need it asks for, by the same names, so a trip that needs a restroom is offered only a vehicle whose equipment lists one. A vehicle is busy on the days its leg takes, or while out of service; a driver is busy on the days of the leg they drive, or on time off; a relief driver drives two hours or less at one end of a leg, so is busy only on the day the vehicle leaves (relief at start) or is back (relief at end). A vehicle that leaves the yard the day before its leg, to be at a far pickup by its spot, takes that day too. A vehicle back at the yard before the office\'s late-return hour (4:00 AM unless the Settings page says otherwise) came back the night before, so its leg does not take the day it is back on, and one back at or after that hour takes that day: a leg\'s takes_to is its last day counted so. back_after_midnight lists, for each route of a leg that took the day before and only reaches the yard on the morning of the first day asked, its vehicles and drivers with the time, naming the route when the leg has more than one: one that is free that day is not promised a departure before it, and the driver\'s rest is counted from it. A vehicle that leaves the yard the evening before its leg at or after the office\'s night hour (11:00 PM unless the Settings page says otherwise) left for that leg, so its leg does not take that evening\'s day either: leaves_that_night lists, for each route of a leg that starts the day after the last day asked and leaves the yard on its evening, its vehicles and drivers with the time, naming the route likewise: one that is free that day is not promised a return after it, and the driver\'s rest is counted to it. Between a drop-off and its pickup the trip holds neither. A trip still short of vehicles will take free ones: buses_still_needed is how many, and spare_buses is, for each vehicle type, the free ones of it left once those are taken, which is the number that can be promised: a trip short of a vehicle takes one of its own type, or of any type when it names none, so one type\'s spare never stands in for another\'s, as a van is never a coach. A placeholder (not quoted yet) is listed but asks for no vehicle. waiting is the customers on the waiting list whose days overlap the range, told those days were fully booked, in first-call order, each with spare and bus_free for its own days: one with bus_free gets first call on that vehicle, so put it to rux before quoting the day to a new request.',
      inputSchema: z.object({
        from: ISO_DATE,
        to: ISO_DATE.optional().describe('Defaults to the same day as from.'),
        vehicle_type: z.string().max(20).optional().describe('Only vehicles of this type, such as Coach or Van.'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ from, to, vehicle_type }) => {
      const count = await Availability.read(supabase, { from, to, vehicleType: vehicle_type })
      // The customers told those days were fully booked, in first-call order, each saying whether its vehicles are free now.
      const waiting = await Waiting.withSpare(supabase, Waiting.on(await Waiting.readOpen(supabase, FollowUp.today()), count.from, count.to))
      return answer({ ...count, waiting: Waiting.order(waiting).map(waitingWords) })
    },
  )

  server.registerTool(
    'price_trip',
    {
      title: 'Price a trip',
      description:
        'What a trip would be quoted, worked out as the Billing tab prices it: the drive from the yard through every stop and back, by the rates in Settings. Use it for any question about what a trip costs; it saves nothing. ' +
        'Pickups are mostly on file, so give customer, or pickup as the customer\'s name, and never ask for an address before trying. A stop is a saved place\'s name, a street address, or a town as "Houston, TX"; leave out stops for food or rest on the way, which add no miles. ' +
        'Read the address each place came back with, and ask again when it is not the one meant. priced false comes with unclear, each place that could be more than one with its choices, or was not found: ask again with the one meant. ' +
        'prices has the price at each of the office\'s rates, per_vehicle and for them all, and this_trips on the one the Calendar gives first_day; with no first_day, give the price at each rate and its months. ' +
        'second_driver says whether the driving alone needs one and what it adds, which prices leaves out. ' +
        'quoted_before is what other trips of as many days to the farthest stop were quoted, the closest in miles first, to compare with. ' +
        'The rates are a coach\'s. A van, a contract by the day and a price the office agreed go by the office\'s rules instead. ' +
        'A drop-off with the pickup on a later day is two trips from the yard: ask for each and add them. A local job over several days, home each night, is one day\'s price times its days.',
      inputSchema: z.object({
        customer: z.string().max(120).optional().describe('The customer the trip is for, whose usual pickup is used when pickup is left out.'),
        pickup: z.string().max(200).optional().describe('Where the group is picked up, when it is not the customer\'s usual place.'),
        stops: z.array(z.object({
          place: z.string().min(2).max(200),
          day: z.number().int().min(1).max(20).optional().describe('Which day of the trip it is reached. Left out, the day of the stop before it.'),
        })).max(15).default([]).describe('Where the trip goes, in order, not counting the pickup or the drop-off.'),
        dropoff: z.string().max(200).optional().describe('Where the group is let off at the end, when it is not the pickup.'),
        first_day: ISO_DATE.optional(),
        days: z.number().int().min(1).max(20).default(1),
        vehicles: z.number().int().min(1).max(30).default(1),
      }),
      annotations: { readOnlyHint: true },
    },
    async (input) => answer(await priceTrip(input, await pricing())),
  )

  /** What `price_trip` works from: the office's places, customers, rates and quotes, read as the person asking. */
  async function pricing() {
    const [settings, named, mileage] = await Promise.all([
      supabase.from('settings').select('key, value').in('key', ['geoapify-key-v1', 'yard-location-v1', 'rate-calendar-v1', 'route-times-v1']),
      supabase.from('quote_rates').select('key, value'),
      supabase.from('quote_mileage_rates').select('id, rate, note, is_default'),
    ])
    const setting = new Map(orThrow(settings).map((r: Row) => [r.key, r.value]))
    const yard = setting.get('yard-location-v1')
    Places.use(setting.get('geoapify-key-v1'), yard)
    if (Places.unavailable()) throw new Error(Places.unavailable())
    const POINT = 'name, address, lat, lng'
    return {
      yard: yard?.lat != null && yard?.lng != null ? { name: 'the yard', address: yard.address ?? null, lat: yard.lat, lng: yard.lng } : null,
      async locations(words: string[]) {
        let q = supabase.from('locations').select(POINT).not('lat', 'is', null)
        for (const w of words) q = q.or(`name.ilike.*${w}*,address.ilike.*${w}*`)
        return orThrow(await q.order('name')) as Point[]
      },
      async customers(words: string[]) {
        let q = supabase.from('customers').select(`id, name, short_name, no_usual_pickup, usual:usual_location_id(${POINT})`)
        for (const w of words) q = q.or(`name.ilike.*${w}*,short_name.ilike.*${w}*`)
        return orThrow(await q.order('name')) as unknown as Customer[]
      },
      async latestPickup(c: Customer) {
        const [row] = orThrow(await supabase.from('trip_stops').select(`${POINT}, trip:trip_id!inner(trip_ref, start_date)`)
          .eq('type', 'pickup').not('lat', 'is', null).eq('trip.customer_id', c.id).is('trip.cancelled_at', null)
          .order('trip(start_date)', { ascending: false }).limit(1)) as Row[]
        if (!row) return null
        const { trip, ...point } = row
        return { ...point, trip_ref: trip.trip_ref } as Point & { trip_ref: string | null }
      },
      search: Places.search as (text: string, options: { town: boolean }) => Promise<Point[]>,
      drive: (a: Point, b: Point) => Places.drive(a, b),
      addressFits: Places.addressFits,
      rates: {
        named: Object.fromEntries(orThrow(named).map((r: Row) => [r.key, Number(r.value)])),
        mileage: orThrow(mileage).map((m: Row) => ({ ...m, rate: Number(m.rate) })).sort((a: Row, b: Row) => a.rate - b.rate) as any[],
        months: setting.get('rate-calendar-v1')?.months ?? {},
        slow: Number(setting.get('route-times-v1')?.drive_slowdown_percent) || 0,
      },
      lines: QuoteLines, tripQuote: rules.Rux.quote.tripQuote,
      async quotedTo(p: Point, days: number) {
        // A stop within about half a mile of the place, on a trip of the last year or to come.
        const near = 0.007
        const rows = orThrow(await supabase.from('trips')
          .select('id, trip_ref, customer, start_date, end_date, confirmed, quote_sent_on, at:trip_stops!inner(), lines:trip_quote_lines!inner(cost, miles, rate)')
          .gte('at.lat', p.lat - near).lte('at.lat', p.lat + near).gte('at.lng', p.lng - near).lte('at.lng', p.lng + near)
          .eq('lines.kind', 'rental').not('lines.cost', 'is', null).is('cancelled_at', null)
          .gte('start_date', dayFrom(FollowUp.today(), -365)).order('start_date', { ascending: false }).limit(200)) as unknown as Row[]
        return rows.filter(t => t.lines.length === 1 && dayFrom(t.start_date, days - 1) === (t.end_date ?? t.start_date)).map((t): Quoted => ({
          trip_id: t.id, trip_ref: t.trip_ref, customer: t.customer, start_date: t.start_date, confirmed: !!t.confirmed, quote_sent_on: t.quote_sent_on,
          price_per_vehicle: Number(t.lines[0].cost), miles: t.lines[0].miles == null ? null : Number(t.lines[0].miles), per_mile: t.lines[0].rate == null ? null : Number(t.lines[0].rate),
        }))
      },
    }
  }

  server.registerTool(
    'find_contacts',
    {
      title: 'Find contacts',
      description: 'Find the people the office deals with at its customers. Answers each contact\'s id, name, phone, email and client, the customer they belong to, sorted by name. Drivers and staff are not contacts: list_drivers has the drivers.',
      inputSchema: z.object({
        search: z.string().min(1).max(80).describe('Part of a contact\'s name, phone number or email, or of their customer\'s name.'),
        limit: z.number().int().min(1).max(50).default(10),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ search, limit }) => {
      const text = safeSearch(search)
      if (!text) throw new Error('Nothing left to search for once brackets and commas are dropped.')
      return answer(orThrow(await supabase.from('contacts')
        .select('id, name, phone, email, client')
        .or(`name.ilike.*${text}*,phone.ilike.*${text}*,email.ilike.*${text}*,client.ilike.*${text}*`)
        .order('name').limit(limit)))
    },
  )

  server.registerTool(
    'find_documents',
    {
      title: 'Find company documents',
      description: 'Find the office\'s own paperwork, such as an insurance certificate, the W-9 or a driver\'s background check form, by its kind, the holder named on it, the customer it belongs to, the driver, the partner, a company that covers a vehicle for the office, its file name or its note. A customer that is part of another, as a school is of its district, finds that customer\'s documents too. Every word has to match. Answers with the current copies only, each with the day it ends and a link to the file that lasts ten minutes. Leave search out to list them all.',
      inputSchema: z.object({
        search: z.string().max(80).default(''),
        limit: z.number().int().min(1).max(50).default(10),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ search, limit }) => {
      const rows = orThrow(await supabase.from('company_documents')
        .select('id, holder, ends_on, note, file_name, file_path, customer_id, kind:kind_id(name), customer:customer_id(name), driver:driver_id(name), partner:partner_id(name)')
        .is('replaced_at', null).order('created_at', { ascending: false })) as Record<string, any>[]
      // A district's certificate covers its schools, so a school's name finds it.
      const parts = orThrow(await supabase.from('customers').select('name, part_of_id')
        .not('part_of_id', 'is', null)) as Record<string, any>[]
      const partsOf = (id: string) => parts.filter(p => p.part_of_id === id).map(p => p.name)
      const words = search.toLowerCase().split(/\s+/).filter(Boolean)
      const found = rows.filter(row => {
        const hay = [row.kind?.name, row.holder, row.customer?.name, row.driver?.name, row.partner?.name, row.file_name, row.note,
          ...(row.customer_id ? partsOf(row.customer_id) : [])]
          .filter(Boolean).join(' ').toLowerCase()
        return words.every(word => hay.includes(word))
      }).slice(0, limit)
      // The bucket is private, so each file is reached through a link signed as the person asking.
      const out = []
      for (const row of found) {
        const { data } = await supabase.storage.from('company-documents').createSignedUrl(row.file_path, 600)
        out.push({
          id: row.id, kind: row.kind?.name ?? null, holder: row.holder ?? null, customer: row.customer?.name ?? null,
          driver: row.driver?.name ?? null, partner: row.partner?.name ?? null, ends_on: row.ends_on, note: row.note, file_name: row.file_name,
          link: data?.signedUrl ?? null, link_lasts: '10 minutes',
        })
      }
      return answer(out)
    },
  )

  server.registerTool(
    'list_buses',
    {
      title: 'List the fleet',
      description: 'The active vehicles, in the board\'s order, each with its number, its type and its full name (such as Coach 218 or Van 12), seats, whether it has an ADA lift or a sleeper, equipment (everything it has, by the office\'s names: Sleeper, ADA lift, Restroom, Wi-Fi and any other), its next service and its notes. The office\'s vehicle types are on the Settings page\'s Fleet tab.',
      inputSchema: z.object({ include_inactive: z.boolean().default(false).describe('Also list the vehicles that are not active.') }),
      annotations: { readOnlyHint: true },
    },
    async ({ include_inactive }) => {
      let q = supabase.from('buses')
        .select('id, number, type, capacity, ada_lift, sleeper, equipment, status, next_service, notes')
        .order('sort_order')
      if (!include_inactive) q = q.eq('status', 'active')
      const [rows, office] = await Promise.all([q, supabase.from('settings').select('key, value').in('key', ['requirements-v1', Vehicles.KEY, Vehicles.WORD_KEY])])
      const setting = (key: string) => (orThrow(office) as Row[]).find((r: Row) => r.key === key)?.value
      LegFacts.setRequirementList(setting('requirements-v1'))
      Vehicles.set(setting(Vehicles.KEY) ?? [])
      Vehicles.setWord(setting(Vehicles.WORD_KEY))
      return answer((orThrow(rows) as Row[]).map((b: Row) => ({
        ...b, name: Vehicles.name(b), equipment: LegFacts.equipmentOf(b).map((e: Row) => e.label),
      })))
    },
  )

  server.registerTool(
    'list_drivers',
    {
      title: 'List the drivers',
      description: 'The active drivers, in the board\'s order, each with their name, short name, phone, employment type, priority, licence class, and the days their licence and medical card expire.',
      inputSchema: z.object({ include_inactive: z.boolean().default(false).describe('Also list the drivers no longer active.') }),
      annotations: { readOnlyHint: true },
    },
    async ({ include_inactive }) => {
      let q = supabase.from('drivers')
        .select('id, name, short_name, phone, status, employment_type, priority, cdl_class, license_exp, med_card_expiry')
        .order('sort_order')
      if (!include_inactive) q = q.eq('status', 'active')
      return answer(orThrow(await q))
    },
  )

  // The two writes. Neither touches `trips`: they park a draft and hand
  // back a link, and the scheduler's own Save is still the only writer.
  const draftShape = {
    fields: z.record(z.string(), z.unknown())
      .describe(`Only the trip fields you are sure of. Allowed: ${[...DRAFT_FIELDS].join(', ')}. ` +
        'stops is the places between the pickup and the drop-off, in the order the vehicle reaches them, ' +
        'each { name, address, arrive, leave, date, leave_date } with a name or an address, times as HH:MM, ' +
        'and on a leg of more than one day the day it is reached and the day it is left as YYYY-MM-DD; ' +
        'on a round trip the destination is one of them. The editor lays them out on the Route tab, ' +
        'sets a place that is a saved location, and leaves any other for the person to choose from its list. ' +
        'On draft_trip_change, stops are the whole route again: they replace the stops of the leg the link opens, ' +
        'after the editor asks, so give every stop, not only the new ones. ' +
        'bus_count adds empty vehicles up to that many and takes none away. ' +
        'self_drive true is a rental the customer drives themselves, mostly the van: the first vehicle wants no driver of ours. ' +
        'stop_changes, on draft_trip_change only, changes the trip\'s saved stops, each named by the id get_trip answers: ' +
        '{ id, arrive, leave, date, leave_date, dwell, arrive_estimated, leave_estimated } with at least one of the rest, times as HH:MM, days as YYYY-MM-DD, ' +
        'and dwell what the wait counts as, on, off or sleeper; a hotel night is off. arrive_estimated or leave_estimated true marks that time ' +
        'the office\'s estimate where the customer gave none, shown as ~9:30 PM; a time changed without it is the customer\'s. ' +
        'A stop\'s leave is kept on the next stop\'s row, so get_trip shows its mark there as depart_prev_estimated. ' +
        'It never adds, removes or moves a stop. ' +
        'purchase_order is { ref, date, amount }, the PO\'s number, its day and its amount, its number or amount at least; ' +
        'it fills the Billing list\'s purchase order with that number, else one with no number, else adds one. ' +
        'contract is { signed_on, signed_by }, a signed contract\'s day and who signed it, the Billing list\'s Contract signed row. ' +
        'pay_terms is { terms, payer, note }, terms after_trip or third_party, the Billing list\'s Approved to run unpaid row, which confirms the trip with nothing paid: ' +
        'give it only when rux says so, or when find_trips shows the customer\'s earlier trips ran on the same pay_terms, and say which in note. ' +
        'trip_contacts is the people to reach while the trip runs, up to five, each { name, phone, leg }; on a split trip ' +
        '(dropoff_pickup) leg is outbound for the drop-off\'s or return for the pickup\'s, and each goes into that day\'s contacts, ' +
        'whichever day the link opens. A person the trip already has is matched, not added twice. ' +
        'Give each only from the paper itself. A deposit is not a field, so say it in notes.'),
    notes: z.string().max(2000).optional()
      .describe('What you could not work out, shown at the top of the editor.'),
  }

  // What draft-fields.js says is wrong with a draft's fields, as one refusal.
  function checkFields(fields: Record<string, unknown>, change = false) {
    const wrong: string[] = DraftFields.problems(fields, { change })
    if (wrong.length) throw new Error(wrong.join(' '))
  }

  async function saveDraft(row: Record<string, unknown>) {
    const draft = orThrow(await supabase.from('trip_drafts').insert(row).select('id').single())
    const link = new URL(SCHEDULER_URL)
    link.searchParams.set('draft', draft.id)
    return answer({
      draft_id: draft.id,
      open: link.toString(),
      saved: false,
      next: 'Nothing is saved yet. Open the link, check the marked fields, and press Save in the scheduler.',
    })
  }

  server.registerTool(
    'draft_trip',
    {
      title: 'Draft a new trip',
      description:
        'Park a new trip for the person to check. This does NOT create a trip: it returns a link that opens the scheduler\'s trip editor filled in, and only their Save creates it.',
      inputSchema: z.object(draftShape),
    },
    async ({ fields, notes }) => {
      checkFields(fields)
      return saveDraft({ fields, notes: notes ?? null })
    },
  )

  server.registerTool(
    'draft_trip_change',
    {
      title: 'Draft a change to a trip',
      description:
        'Park a change to an existing trip for the person to check: its fields, its whole route again with stops, its saved stops\' times and waits with stop_changes, a purchase order or a signed contract. A draft carries stops or stop_changes, not both. This does NOT change the trip: it returns a link that opens that trip in the editor with the changes filled in and marked, and only a Save applies them. One draft is one trip, and the link opens its first leg; a stop change on the other leg is named in the editor\'s notice.',
      inputSchema: z.object({ trip_id: z.string().uuid(), ...draftShape }),
    },
    async ({ trip_id, fields, notes }) => {
      checkFields(fields, true)
      const trip = orThrow(await supabase.from('trips').select('id').eq('id', trip_id).maybeSingle())
      if (!trip) throw new Error('No such trip, or it is not one you can see.')
      return saveDraft({ trip_id, fields, notes: notes ?? null })
    },
  )

  server.registerTool(
    'draft_time_off',
    {
      title: 'Draft a driver\'s time off',
      description:
        'Park a driver\'s days off for the person to check. This does NOT save it: it returns a link that opens the scheduler\'s board with the time-off window filled in, and only their Done saves it, as the board\'s Add time off does. It also answers the time off the driver already has on those days and the trips the driver is on then, which the person must move to someone else. driver is a driver id from list_drivers, or the name or short name as the roster shows it.',
      inputSchema: z.object({
        driver: z.string().min(1).max(120),
        from: ISO_DATE.describe('The first day off.'),
        to: ISO_DATE.optional().describe('The last day off. Left out, the first day.'),
        reason: z.enum(['vacation', 'sick', 'personal', 'suspended', 'other']).default('vacation'),
        notes: z.string().max(200).optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ driver, from, to, reason, notes }) => {
      const last = to ?? from
      if (last < from) throw new Error('The last day is before the first day.')
      const all = orThrow(await supabase.from('drivers').select('id, name, short_name, status'))
      const want = driver.trim().toLowerCase()
      const found = all.filter((d: Row) => d.id === driver.trim()
        || String(d.name ?? '').trim().toLowerCase() === want || String(d.short_name ?? '').trim().toLowerCase() === want)
      if (found.length !== 1) {
        const near = all.filter((d: Row) => `${d.name} ${d.short_name ?? ''}`.toLowerCase().includes(want)).map((d: Row) => d.name)
        throw new Error(found.length ? `More than one driver is called "${driver}": ${found.map((d: Row) => d.name).join(', ')}. Use the id from list_drivers.`
          : `No driver is called "${driver}".${near.length ? ` Did you mean ${near.join(', ')}?` : ''}`)
      }
      const d = found[0]
      const [off, trips] = await Promise.all([
        supabase.from('driver_time_off').select('start_date, end_date, reason, notes')
          .eq('driver_id', d.id).lte('start_date', last).gte('end_date', from),
        supabase.from('trips')
          .select('id, trip_ref, destination, start_date, end_date, trip_assignments!inner(trip_drivers!inner(driver_id))')
          .eq('trip_assignments.trip_drivers.driver_id', d.id).is('cancelled_at', null)
          .lte('start_date', last).gte('end_date', from).order('start_date'),
      ])
      const link = new URL(SCHEDULER_URL)
      link.searchParams.set('away', d.id)
      link.searchParams.set('from', from)
      link.searchParams.set('to', last)
      link.searchParams.set('reason', reason)
      if (notes?.trim()) link.searchParams.set('notes', notes.trim())
      return answer({
        driver: { id: d.id, name: d.name, short_name: d.short_name ?? null },
        from, to: last, reason, notes: notes?.trim() || null,
        open: link.toString(),
        already_off: orThrow(off),
        on_trips: orThrow(trips).map((t: Row) => ({ id: t.id, trip_ref: t.trip_ref, destination: t.destination, start_date: t.start_date, end_date: t.end_date })),
        next: 'Nothing is saved yet. Open the link, check the days, and press Done in the scheduler.',
      })
    },
  )

  // The to do list. These four touch `to_dos` and nothing else. A row a
  // tool adds is an agent's: the database stamps it as Rux's, keeps
  // the signed-in person beside it, and refuses a tool's close on a row
  // a person wrote.
  const OPEN_IT = 'It shows on the to do list on the scheduler\'s board, for everyone in the office.'

  /** A staff member's profile id by name, since a row's owner is a profile. */
  async function ownerId(name: string) {
    const staff = orThrow(await supabase.from('profiles').select('id, display_name').not('user_id', 'is', null))
    const want = name.trim().toLowerCase()
    const found = staff.filter((p) => String(p.display_name ?? '').trim().toLowerCase() === want)
    if (found.length !== 1) {
      throw new Error(`No one staff member is called "${name}". The staff are: ${staff.map((p) => p.display_name).join(', ')}.`)
    }
    return found[0].id as string
  }

  /** The row a tool may change or close: one an agent made, still open. */
  async function agentRow(id: string) {
    const row = orThrow(await supabase.from('to_dos').select('id, source, closed_at').eq('id', id).maybeSingle())
    if (!row) throw new Error('No such to-do row, or it is not one you can see.')
    if (row.source !== 'agent') {
      throw new Error('A person wrote that row, so it is theirs to change or tick. Say in your review what you found, and leave the row.')
    }
    if (row.closed_at) throw new Error('That row is already closed.')
    return row
  }

  server.registerTool(
    'list_to_dos',
    {
      title: 'List the to-do rows',
      description:
        'The rows stored in the office\'s to do list: what a person typed and what a review added, each with its number, which the list shows and people use to name a row ("task 112"), its kind, who it is about, its words and its detail. It does NOT list what the scheduler works out from the trips itself, such as a follow-up due or a trip short of a vehicle; needs_attention lists those, and get_trip gives one trip\'s. Open rows by default.',
      inputSchema: z.object({
        include_closed: z.boolean().default(false).describe('Also the rows already ticked or closed.'),
        trip_id: z.string().uuid().optional().describe('Only the rows about this trip.'),
        thread_key: z.string().max(200).optional().describe('Only the row about this email thread.'),
        number: z.number().int().min(1).optional().describe('Only the row with this number, open or closed, as a person names it: "task 112" is 112.'),
        limit: z.number().int().min(1).max(200).default(100),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ include_closed, trip_id, thread_key, number, limit }) => {
      let q = supabase.from('to_dos').select(TO_DO_ROW).order('created_at', { ascending: false }).limit(limit)
      if (!include_closed && number === undefined) q = q.is('closed_at', null)
      if (number !== undefined) q = q.eq('number', number)
      if (trip_id) q = q.eq('trip_id', trip_id)
      if (thread_key) q = q.eq('thread_key', thread_key)
      return answer(orThrow(await q))
    },
  )

  // The kinds of work a row can be. `scheduler/to-do-list.js` holds each
  // one's words and colour; this repeats the names, since a function
  // cannot load a browser file.
  const TO_DO_KINDS = ['quote', 'itinerary', 'po', 'change', 'respond', 'form', 'invoice'] as const
  /** A row's detail with each line trimmed and its blank lines dropped, or null for none. */
  const detailLines = (text: string) => text.split('\n').map((s) => s.trim()).filter(Boolean).join('\n') || null

  const toDoShape = {
    kind: z.enum(TO_DO_KINDS).optional().describe(
      'What kind of work it is, shown as a coloured tag: quote, a quote to send; itinerary, trips to enter or check from one; po, a PO or a signed contract to record; change, a booked trip or its quote to change; respond, a question to answer; form, a customer\'s form to fill in; invoice, an invoice to send.'),
    who: z.string().min(1).max(120).optional().describe(
      'Who it is about: the person, or the company when no person is named. The list shows it as the row\'s first line.'),
    body: z.string().min(1).max(500).describe(
      'What to do, in a few words that fit one line: the group and the place, such as "cheer trip to Austin". The kind already says the work and who says the person, so leave both out.'),
    detail: z.string().min(1).max(1000).optional().describe(
      'A few short lines, split by line breaks. The first is the days and any count, such as "Jan 15 to 17, 2027 · 30 passengers", and shows on the closed row; leave the place out when the row has a trip, which names it. The rest are its notes, a list shown when the row is opened: one line for each thing the office needs before it opens the email, each a phrase of a few words and never a sentence, such as "Quoted Sep 24, never answered". 35 characters fill one line of the row, and a note runs to 70 at most.'),
    due_on: ISO_DATE.optional().describe('The day it is due. Left out, the row has no date.'),
    owner: z.string().max(80).optional().describe('The staff member it is for, by name. Left out, it is anyone\'s.'),
    trip_id: z.string().uuid().optional().describe('The trip it is about.'),
    thread_url: z.string().url().max(500).optional().describe('The email thread it came from, as a link.'),
    thread_key: z.string().max(200).optional().describe('The email thread\'s own id. One open row is kept per thread.'),
  }

  server.registerTool(
    'add_to_do',
    {
      title: 'Add a to-do row',
      description:
        'Add a row to the office\'s to do list after a review, in four parts: its kind, who it is about, what to do in a few words, and its detail. A closed row is three lines, each cut short where it runs long: who it is about and its due day, then what to do, then its kind and its number; the detail shows only once the row is opened, so what to do and who it is about stay short. Before adding a row about a trip, read get_trip: if its warnings or to_do already say it, do not add it, because the scheduler shows that itself. With a thread_key, a second call for the same thread changes the open row it made rather than adding a copy, and changes only the parts it gives: a part left out stays as the row has it.',
      inputSchema: z.object(toDoShape),
    },
    async ({ kind, who, body, detail, due_on, owner, trip_id, thread_url, thread_key }) => {
      // The parts this call gives, and no others, so a second call for a thread leaves the rest of its row alone.
      const given: Record<string, unknown> = { body }
      if (kind !== undefined) given.kind = kind
      if (who !== undefined) given.who = who.trim() || null
      if (detail !== undefined) given.detail = detailLines(detail)
      if (due_on !== undefined) given.due_on = due_on
      if (owner !== undefined) given.owner_id = await ownerId(owner)
      if (trip_id !== undefined) given.trip_id = trip_id
      if (thread_url !== undefined) given.thread_url = thread_url
      if (thread_key) {
        const open = orThrow(await supabase.from('to_dos').select('id, source')
          .eq('thread_key', thread_key).is('closed_at', null).maybeSingle())
        if (open) {
          if (open.source !== 'agent') throw new Error('A person already wrote the open row for that thread. Leave it, and say in your review what you found.')
          const changed = orThrow(await supabase.from('to_dos').update(given).eq('id', open.id).select(TO_DO_ROW).single())
          return answer({ changed: true, added: false, row: changed, next: OPEN_IT })
        }
      }
      const added = orThrow(await supabase.from('to_dos').insert({ ...given, thread_key: thread_key ?? null, source: 'agent' }).select(TO_DO_ROW).single())
      return answer({ added: true, row: added, next: OPEN_IT })
    },
  )

  server.registerTool(
    'change_to_do',
    {
      title: 'Change a to-do row',
      description:
        'Change a row a review added: its kind, who it is about, its words, its detail, its day, who it is for, its trip or its thread link. Only what you give is changed. A row a person wrote is refused.',
      inputSchema: z.object({
        id: z.string().uuid(),
        kind: z.enum(TO_DO_KINDS).nullable().optional().describe('The kind of work, as add_to_do lists them, or null for none.'),
        who: z.string().min(1).max(120).nullable().optional().describe('Who it is about, or null for nobody.'),
        body: toDoShape.body.optional(),
        detail: z.string().min(1).max(1000).nullable().optional().describe('Its detail, as add_to_do describes it, or null for none.'),
        due_on: ISO_DATE.nullable().optional().describe('The day it is due, or null for no date.'),
        owner: z.string().max(80).nullable().optional().describe('The staff member it is for, by name, or null for anyone.'),
        trip_id: z.string().uuid().nullable().optional().describe('The trip it is about, or null for none.'),
        thread_url: z.string().url().max(500).nullable().optional(),
      }),
    },
    async ({ id, kind, who, body, detail, due_on, owner, trip_id, thread_url }) => {
      await agentRow(id)
      const patch: Record<string, unknown> = {}
      if (kind !== undefined) patch.kind = kind
      if (who !== undefined) patch.who = who?.trim() || null
      if (body !== undefined) patch.body = body
      if (detail !== undefined) patch.detail = detail === null ? null : detailLines(detail)
      if (due_on !== undefined) patch.due_on = due_on
      if (owner !== undefined) patch.owner_id = owner === null ? null : await ownerId(owner)
      if (trip_id !== undefined) patch.trip_id = trip_id
      if (thread_url !== undefined) patch.thread_url = thread_url
      if (!Object.keys(patch).length) throw new Error('Nothing to change.')
      const row = orThrow(await supabase.from('to_dos').update(patch).eq('id', id).select(TO_DO_ROW).single())
      return answer({ changed: true, row })
    },
  )

  server.registerTool(
    'close_to_do',
    {
      title: 'Close a to-do row',
      description:
        'Close a row a review added, once what it asked for is done, with the reason: "The reply went out", "The PO arrived". The row moves to Done in the list for the rest of the day, where anyone can undo it. A row a person wrote is refused: say it looks done in your review, and leave it for them to tick.',
      inputSchema: z.object({
        id: z.string().uuid(),
        reason: z.string().min(1).max(300).describe('Why it is done, in a few words.'),
      }),
    },
    async ({ id, reason }) => {
      await agentRow(id)
      const ruxbot = orThrow(await supabase.rpc('ruxbot_profile_id'))
      const row = orThrow(await supabase.from('to_dos')
        .update({ closed_at: new Date().toISOString(), closed_by: ruxbot, closed_reason: reason })
        .eq('id', id).select(TO_DO_ROW).single())
      return answer({ closed: true, row })
    },
  )

  // The waiting list. These three touch `waiting_requests` and nothing else. A row a tool adds is an
  // agent's, which the database stamps as Rux's with the signed-in person beside it.
  const WAITING_SHOWS = 'It shows in Waiting on the scheduler\'s board, and leads it with Vehicle free once a vehicle frees up on its days.'

  server.registerTool(
    'add_to_waiting_list',
    {
      title: 'Add a customer to the waiting list',
      description:
        'Keep a customer the office told was fully booked, by their days, so when a vehicle frees up on them the office sees who to reach. Add one only once the fully booked reply has gone out. With a thread_key, a second call for the same thread changes the open row rather than adding a copy, and changes only the parts it gives. A group already waiting, asked for again through someone else such as a reseller, is not added again: change its row with change_waiting. find_availability lists the rows whose days it is asked about, and needs_attention the ones whose vehicles are free now.',
      inputSchema: z.object({
        contact_name: z.string().min(1).max(120).describe('The person who asked.'),
        customer: z.string().min(1).max(120).optional().describe('The school, company or group, as the scheduler names customers, such as "School Name (ECISD)".'),
        contact_email: z.string().max(200).optional(),
        contact_phone: z.string().max(40).optional(),
        first_day: ISO_DATE.describe('The trip\'s first day.'),
        last_day: ISO_DATE.optional().describe('Its last day. Defaults to the first.'),
        bus_count: z.number().int().min(1).max(20).default(1),
        vehicle_type: z.string().max(40).optional().describe('A type from list_buses, such as Van. Left out, the office\'s first type, such as Coach.'),
        passengers: z.number().int().min(1).max(1000).optional(),
        pickup: z.string().max(200).optional().describe('Where they leave from, as a city or a place.'),
        destination: z.string().max(200).optional(),
        third_party: z.boolean().default(false).describe('A reseller such as The Charter Bus or TMF, whom a direct customer comes before.'),
        notes: z.string().min(1).max(1000).optional().describe('Short lines: times, what they were told, anything the office needs before it opens the email.'),
        thread_url: z.string().url().max(500).optional().describe('The email thread, as a link.'),
        thread_key: z.string().max(200).optional().describe('The email thread\'s own id. One open row is kept per thread.'),
      }),
    },
    async (input) => {
      const last = input.last_day ?? input.first_day
      if (last < input.first_day) throw new Error('last_day is before first_day.')
      const given: Record<string, unknown> = {
        contact_name: input.contact_name.trim(), first_day: input.first_day, last_day: last,
        bus_count: input.bus_count, third_party: input.third_party,
      }
      for (const key of ['customer', 'contact_email', 'contact_phone', 'vehicle_type', 'passengers', 'pickup', 'destination', 'thread_url'] as const) {
        if (input[key] !== undefined) given[key] = input[key]
      }
      if (input.notes !== undefined) given.notes = detailLines(input.notes)
      // A phone is saved as the pages save it; one phone.js cannot read is kept as given.
      if (typeof given.contact_phone === 'string') given.contact_phone = Phone.format(given.contact_phone) || null
      if (input.thread_key) {
        const open = orThrow(await supabase.from('waiting_requests').select('id')
          .eq('thread_key', input.thread_key).is('closed_at', null).maybeSingle())
        if (open) {
          const changed = orThrow(await supabase.from('waiting_requests').update(given).eq('id', open.id).select('*').single())
          return answer({ changed: true, added: false, row: waitingWords(changed), next: WAITING_SHOWS })
        }
      }
      const added = orThrow(await supabase.from('waiting_requests')
        .insert({ ...given, thread_key: input.thread_key ?? null, source: 'agent' }).select('*').single())
      return answer({ added: true, row: waitingWords(added), next: WAITING_SHOWS })
    },
  )

  server.registerTool(
    'change_waiting',
    {
      title: 'Change a waiting-list row',
      description:
        'Change an open waiting-list row by its id, from find_availability or needs_attention: its customer, person, email, phone, days, vehicles, vehicle type, passengers, route, whether it is a third party, its notes or its thread. Only what you give is changed; notes replace the row\'s notes, so give them whole. A request for a group already waiting, coming through someone else such as a reseller, changes that group\'s row rather than adding another.',
      inputSchema: z.object({
        id: z.string().uuid(),
        customer: z.string().min(1).max(120).nullable().optional(),
        contact_name: z.string().min(1).max(120).optional(),
        contact_email: z.string().max(200).nullable().optional(),
        contact_phone: z.string().max(40).nullable().optional(),
        first_day: ISO_DATE.optional(),
        last_day: ISO_DATE.optional(),
        bus_count: z.number().int().min(1).max(20).optional(),
        vehicle_type: z.string().max(40).nullable().optional().describe('A type from list_buses, or null for the office\'s first type.'),
        passengers: z.number().int().min(1).max(1000).nullable().optional(),
        pickup: z.string().max(200).nullable().optional(),
        destination: z.string().max(200).nullable().optional(),
        third_party: z.boolean().optional(),
        notes: z.string().min(1).max(1000).nullable().optional().describe('The row\'s notes in full, short lines, or null for none.'),
        thread_url: z.string().url().max(500).nullable().optional(),
      }),
    },
    async ({ id, notes, ...rest }) => {
      const row = orThrow(await supabase.from('waiting_requests').select('id, closed_at, first_day, last_day').eq('id', id).maybeSingle())
      if (!row) throw new Error('No such waiting-list row, or it is not one you can see.')
      if (row.closed_at) throw new Error('That row is closed. Add the customer again if they are waiting once more.')
      const patch: Record<string, unknown> = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined))
      if (typeof patch.contact_name === 'string') patch.contact_name = patch.contact_name.trim()
      if (typeof patch.contact_phone === 'string') patch.contact_phone = Phone.format(patch.contact_phone) || null
      if (notes !== undefined) patch.notes = notes === null ? null : detailLines(notes)
      if (!Object.keys(patch).length) throw new Error('Nothing to change.')
      if (String(patch.last_day ?? row.last_day) < String(patch.first_day ?? row.first_day)) throw new Error('last_day would be before first_day.')
      const changed = orThrow(await supabase.from('waiting_requests').update(patch).eq('id', id).select('*').single())
      return answer({ changed: true, row: waitingWords(changed), next: WAITING_SHOWS })
    },
  )

  server.registerTool(
    'close_waiting',
    {
      title: 'Take a customer off the waiting list',
      description:
        'Close a waiting-list row by its id, from find_availability or needs_attention, with why: booked, once their trip is entered; contacted, once they were offered the vehicle and it is up to them; not-needed, once they went elsewhere or no longer need it. A row past its first day leaves the list by itself.',
      inputSchema: z.object({
        id: z.string().uuid(),
        reason: z.enum(['booked', 'contacted', 'not-needed']),
      }),
    },
    async ({ id, reason }) => {
      const row = orThrow(await supabase.from('waiting_requests').select('id, closed_at').eq('id', id).maybeSingle())
      if (!row) throw new Error('No such waiting-list row, or it is not one you can see.')
      if (row.closed_at) throw new Error('That row is already closed.')
      const ruxbot = orThrow(await supabase.rpc('ruxbot_profile_id'))
      const closed = orThrow(await supabase.from('waiting_requests')
        .update({ closed_at: new Date().toISOString(), closed_by: ruxbot, closed_reason: reason })
        .eq('id', id).select('*').single())
      return answer({ closed: true, row: waitingWords(closed) })
    },
  )

}
