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
// caller's log-in, as the board writes them. QuickBooks' messages at
// `/webhook`, signed with QUICKBOOKS_WEBHOOK_TOKEN, the Intuit app's verifier
// token, and the nightly run, carrying QUICKBOOKS_NIGHT_KEY in `x-night-key`
// as the schedule reads it from the database's vault, carry no log-in, so
// they read and write trips on the service role. It is deployed with Verify
// JWT off, because Intuit's callback and messages carry no log-in.

// Each import names one exact version, as check-connector.mjs holds it to;
// supabase-js is the version the site's pages load.
import 'jsr:@supabase/functions-js@2.116.0/edge-runtime.d.ts'

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.116.0'
import { handle, type Config, type Connection, type Deps, type TripRow } from './handler.ts'
import { CHOICES, choiceOf, invoiceOf } from './invoice.ts'
import rules from './rules.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const COLUMNS = 'realm_id,practice,refresh_token,refresh_expires_at,access_token,access_expires_at,connected_by,connected_at,updated_at'
// A trip with what its invoice is made from: saved-quote.js's reading, its
// customer's QuickBooks id, its invoices and its filed documents; and what
// billing.js reads its money from.
const TRIP = 'id,trip_ref,customer,start_date,end_date,return_start_date,return_end_date,destination,trip_type,'
  + 'vehicle_type,quoted_price,po_ref,confirmed,cancelled_at,invoiced,invoice_number,invoice_status,'
  + 'booking_contact_name,booking_contact_phone,booking_contact_email,trip_contact_1_name,trip_contact_2_name,customers(name,qb_id),'
  + 'deposit_amount,po_amount,po_received,contract_status,pay_terms,date_paid,balance_paid,'
  + 'trip_invoices(id,position,number,amount,date,qb_id,qb_status,sending_at),trip_documents(label,file_path),'
  + 'trip_payments(id,position,amount,method,date,ref,qb_id),trip_pos(amount),'
  + 'trip_quote_lines(id,position,kind,leg,item,description,quantity,cost,amount),'
  + 'trip_legs(*,trip_routes(*)),trip_stops(route_id,leg,position,type,address,depart_prev,arrive),'
  + 'trip_assignments(route_id,leg,needs,vehicle_type,self_drive,position,buses:bus_id(type,capacity))'
const DOC_BUCKET = 'trip-documents'

const config: Config = {
  clientId: Deno.env.get('QUICKBOOKS_CLIENT_ID') ?? '',
  clientSecret: Deno.env.get('QUICKBOOKS_CLIENT_SECRET') ?? '',
  redirectUri: `${SUPABASE_URL}/functions/v1/quickbooks/callback`,
  practice: Deno.env.get('QUICKBOOKS_ENVIRONMENT') !== 'production',
  practiceSync: Deno.env.get('QUICKBOOKS_PRACTICE_SYNC') === 'true',
  webhookToken: Deno.env.get('QUICKBOOKS_WEBHOOK_TOKEN') ?? '',
  nightKey: Deno.env.get('QUICKBOOKS_NIGHT_KEY') ?? '',
}

const service = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false, autoRefreshToken: false },
})

/* The deps on a client: the caller's own, or the service role's for
   QuickBooks' messages and the nightly run, which carry no log-in and so
   record history as QuickBooks. */
function depsOn(db: SupabaseClient, authorization: string, onService: boolean): Deps {
  const deps: Deps = {
    config,
    now: () => Date.now(),
    async staff() {
      if (onService) return null
      const jwt = authorization.replace(/^Bearer\s+/i, '')
      const { data: who, error } = await db.auth.getUser(jwt)
      if (error || !who?.user) return null
      const { data, error: notAsked } = await db.rpc('is_staff')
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
      const { data, error } = await db.from('settings').select('value').eq('key', 'quickbooks-invoice-v1').maybeSingle()
      if (error) throw error
      return data?.value ?? null
    },
    choices: CHOICES,
    choiceOf,
    invoiceOf: (trip, choice, on) => invoiceOf(trip, rules.SchedulerSavedQuote, choice, on),
    async trip(id) {
      const { data, error } = await db.from('trips').select(TRIP).eq('id', id).maybeSingle()
      if (error) throw error
      return data as TripRow | null
    },
    async tripByRef(ref) {
      const { data, error } = await service.from('trips').select(TRIP).eq('trip_ref', ref).limit(2)
      if (error) throw error
      return data?.length === 1 ? data[0] as TripRow : null
    },
    async startInvoice(tripId, position, at) {
      const { data, error } = await db.from('trip_invoices')
        .insert({ trip_id: tripId, position, sending_at: at }).select('id').single()
      if (error) throw error
      return String(data.id)
    },
    async storeLegacyInvoice(tripId, position, row) {
      const { data, error } = await db.from('trip_invoices')
        .insert({ trip_id: tripId, position, ...row }).select('id').single()
      if (error) throw error
      return String(data.id)
    },
    async finishInvoice(id, row) {
      const { error } = await db.from('trip_invoices').update(row).eq('id', id)
      if (error) throw error
    },
    async dropInvoice(id) {
      const { error } = await db.from('trip_invoices').delete().eq('id', id).is('qb_id', null)
      if (error) throw error
    },
    // Stored and filed as the board's Files tab files an upload.
    async fileInvoice(trip, pdf, qbId) {
      const name = rules.SchedulerFileNames.forUpload(trip, 'Invoice')
      const path = `${trip.id}/quickbooks/${qbId}/${name}`
      const bucket = db.storage.from(DOC_BUCKET)
      const { error: upErr } = await bucket.upload(path, pdf, { contentType: 'application/pdf', upsert: false })
      if (upErr) throw upErr
      const { error } = await db.from('trip_documents')
        .insert({ trip_id: trip.id, label: 'Invoice', file_name: name, file_path: path, file_size: pdf.byteLength, leg: null })
      if (error) {
        await bucket.remove([path]).catch(() => {})
        throw error
      }
      return name
    },
    async writePayments(tripId, inserts, updates, deletes) {
      if (inserts.length) {
        const { error } = await db.from('trip_payments').insert(inserts.map(p => ({ ...p, trip_id: tripId })))
        if (error) throw error
      }
      for (const u of updates) {
        const { error } = await db.from('trip_payments').update(u.row).eq('id', u.id)
        if (error) throw error
      }
      if (deletes.length) {
        const { error } = await db.from('trip_payments').delete().in('id', deletes).not('qb_id', 'is', null)
        if (error) throw error
      }
    },
    async updateTrip(id, patch) {
      const { error } = await db.from('trips').update(patch).eq('id', id)
      if (error) throw error
    },
    billing: rules.SchedulerBilling,
    async workflow() {
      const { data, error } = await db.from('settings').select('value').eq('key', 'billing-workflow-v1').maybeSingle()
      if (error) throw error
      return data?.value ?? null
    },
    async tripsTouched(invoices, payments) {
      const ids = new Set<string>()
      if (invoices.length) {
        const { data, error } = await db.from('trip_invoices').select('trip_id').in('qb_id', invoices)
        if (error) throw error
        for (const r of data ?? []) ids.add(String(r.trip_id))
      }
      if (payments.length) {
        const { data, error } = await db.from('trip_payments').select('trip_id').in('qb_id', payments)
        if (error) throw error
        for (const r of data ?? []) ids.add(String(r.trip_id))
      }
      return [...ids]
    },
    get unattended() { return onService ? deps : unattended },
    later: work => EdgeRuntime.waitUntil(work),
    // A history entry that fails is logged and never undoes what it records.
    async history(trip, changes, metadata) {
      const snapshot = { id: trip.id, trip_ref: trip.trip_ref, start_date: trip.start_date, end_date: trip.end_date,
        customer: trip.customer, destination: trip.destination }
      if (onService) {
        // The service role is no one's log-in, which record_trip_history asks for, so the row is written as it writes one.
        const { error } = await db.from('trip_history').insert({
          trip_id: trip.id, trip_ref: trip.trip_ref ?? null, trip_start_date: trip.start_date ?? null, trip_end_date: trip.end_date ?? null,
          customer_name: trip.customer ?? null, destination: trip.destination ?? null, actor_name: 'QuickBooks', actor_id: null,
          action: 'updated', changes, metadata: { ...metadata, source: 'quickbooks' },
        })
        if (error) console.warn(`quickbooks history not written: ${error.message}`)
        return
      }
      const { error } = await db.rpc('record_trip_history', {
        p_trip_id: trip.id, p_action: 'updated',
        p_snapshot: snapshot,
        p_changes: changes, p_metadata: { ...metadata, source: 'quickbooks' },
      })
      if (error) console.warn(`quickbooks history not written: ${error.message}`)
    },
    fetch: (url, init) => fetch(url, init),
  }
  return deps
}

const unattended = depsOn(service, '', true)

Deno.serve(req => {
  const authorization = req.headers.get('authorization') ?? ''
  // The caller's own session, with the page's publishable key it sent.
  const caller = createClient(SUPABASE_URL, req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return handle(req, depsOn(caller, authorization, false))
})
