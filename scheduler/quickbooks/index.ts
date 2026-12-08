// The Edge Function `quickbooks`: the Scheduler's one door to QuickBooks
// Online, which keeps a company's connection; what it answers is
// `handler.ts`. Intuit's keys must never reach the public site, so the
// Settings page asks here.
//
// QUICKBOOKS_CLIENT_ID and QUICKBOOKS_CLIENT_SECRET are the Intuit app's, set
// in the dashboard, and QUICKBOOKS_ENVIRONMENT says which keys they are:
// `production`, or anything else for the development keys, which reach only
// Intuit's practice companies. The redirect address Intuit's app lists is this
// function's `/callback`.
//
// The caller is checked on their own log-in, and the connection rows are read
// and written on the service role, since no account can reach them. A trip,
// its invoice row, its filed PDF and its history are read and written on the
// caller's log-in, as the board writes them. It is deployed with Verify JWT
// off, because Intuit's callback carries no log-in.

// Each import names one exact version, as check-connector.mjs holds it to;
// supabase-js is the version the site's pages load.
import 'jsr:@supabase/functions-js@2.116.0/edge-runtime.d.ts'

import { createClient } from 'npm:@supabase/supabase-js@2.116.0'
import { handle, type Config, type Connection, type Deps, type TripRow } from './handler.ts'
import { CHOICES, choiceOf, invoiceOf } from './invoice.ts'
import rules from './rules.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const COLUMNS = 'realm_id,practice,refresh_token,refresh_expires_at,access_token,access_expires_at,connected_by,connected_at,updated_at'
// A trip with what its invoice is made from: saved-quote.js's reading, its
// customer's QuickBooks id, its invoices and its filed documents.
const TRIP = 'id,trip_ref,customer,start_date,end_date,return_start_date,return_end_date,destination,trip_type,'
  + 'vehicle_type,quoted_price,po_ref,confirmed,cancelled_at,invoiced,invoice_number,'
  + 'booking_contact_name,trip_contact_1_name,trip_contact_2_name,customers(name,qb_id),'
  + 'trip_invoices(id,position,number,amount,date,qb_id,sending_at),trip_documents(label),'
  + 'trip_quote_lines(id,position,kind,leg,item,description,quantity,cost,amount),'
  + 'trip_legs(*,trip_routes(*)),trip_stops(route_id,leg,position,type,address,depart_prev,arrive),'
  + 'trip_assignments(route_id,leg,needs,vehicle_type,position,buses:bus_id(type,capacity))'
const DOC_BUCKET = 'trip-documents'

const config: Config = {
  clientId: Deno.env.get('QUICKBOOKS_CLIENT_ID') ?? '',
  clientSecret: Deno.env.get('QUICKBOOKS_CLIENT_SECRET') ?? '',
  redirectUri: `${SUPABASE_URL}/functions/v1/quickbooks/callback`,
  practice: Deno.env.get('QUICKBOOKS_ENVIRONMENT') !== 'production',
}

const service = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false, autoRefreshToken: false },
})

Deno.serve(req => {
  const authorization = req.headers.get('authorization') ?? ''
  // The caller's own session, with the page's publishable key it sent.
  const caller = createClient(SUPABASE_URL, req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const deps: Deps = {
    config,
    now: () => Date.now(),
    async staff() {
      const jwt = authorization.replace(/^Bearer\s+/i, '')
      const { data: who, error } = await caller.auth.getUser(jwt)
      if (error || !who?.user) return null
      const { data, error: notAsked } = await caller.rpc('is_staff')
      if (notAsked) throw notAsked
      return data === true ? who.user.id : null
    },
    async connections() {
      const { data, error } = await service.from('quickbooks_connections').select(COLUMNS).order('connected_at')
      if (error) throw error
      return (data ?? []) as Connection[]
    },
    async connection(realm) {
      const { data, error } = await service.from('quickbooks_connections').select(COLUMNS).eq('realm_id', realm).maybeSingle()
      if (error) throw error
      return data as Connection | null
    },
    async save(row) {
      const { error } = await service.from('quickbooks_connections').upsert(row, { onConflict: 'realm_id' })
      if (error) throw error
    },
    async remove(realm) {
      const { error } = await service.from('quickbooks_connections').delete().eq('realm_id', realm)
      if (error) throw error
    },
    async saved() {
      const { data, error } = await caller.from('settings').select('value').eq('key', 'quickbooks-invoice-v1').maybeSingle()
      if (error) throw error
      return data?.value ?? null
    },
    choices: CHOICES,
    choiceOf,
    invoiceOf: (trip, choice, on) => invoiceOf(trip, rules.SchedulerSavedQuote, choice, on),
    async trip(id) {
      const { data, error } = await caller.from('trips').select(TRIP).eq('id', id).maybeSingle()
      if (error) throw error
      return data as TripRow | null
    },
    async startInvoice(tripId, position, at) {
      const { data, error } = await caller.from('trip_invoices')
        .insert({ trip_id: tripId, position, sending_at: at }).select('id').single()
      if (error) throw error
      return String(data.id)
    },
    async finishInvoice(id, row) {
      const { error } = await caller.from('trip_invoices').update(row).eq('id', id)
      if (error) throw error
    },
    async dropInvoice(id) {
      const { error } = await caller.from('trip_invoices').delete().eq('id', id).is('qb_id', null)
      if (error) throw error
    },
    // Stored and filed as the board's Files tab files an upload.
    async fileInvoice(trip, pdf) {
      const name = rules.SchedulerFileNames.forUpload(trip, 'Invoice')
      const path = `${trip.id}/${Date.now()}/${name}`
      const bucket = caller.storage.from(DOC_BUCKET)
      const { error: upErr } = await bucket.upload(path, pdf, { contentType: 'application/pdf', upsert: false })
      if (upErr) throw upErr
      const { error } = await caller.from('trip_documents')
        .insert({ trip_id: trip.id, label: 'Invoice', file_name: name, file_path: path, file_size: pdf.byteLength, leg: null })
      if (error) {
        await bucket.remove([path]).catch(() => {})
        throw error
      }
      return name
    },
    // A history entry that fails is logged and never undoes what it records.
    async history(trip, changes, metadata) {
      const { error } = await caller.rpc('record_trip_history', {
        p_trip_id: trip.id, p_action: 'updated',
        p_snapshot: { id: trip.id, trip_ref: trip.trip_ref, start_date: trip.start_date, end_date: trip.end_date,
          customer: trip.customer, destination: trip.destination },
        p_changes: changes, p_metadata: { ...metadata, source: 'quickbooks' },
      })
      if (error) console.warn(`quickbooks history not written: ${error.message}`)
    },
    fetch: (url, init) => fetch(url, init),
  }
  return handle(req, deps)
})
