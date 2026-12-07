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
// and written on the service role, since no account can reach them. It is
// deployed with Verify JWT off, because Intuit's callback carries no log-in.

// Each import names one exact version, as check-connector.mjs holds it to;
// supabase-js is the version the site's pages load.
import 'jsr:@supabase/functions-js@2.116.0/edge-runtime.d.ts'

import { createClient } from 'npm:@supabase/supabase-js@2.116.0'
import { handle, type Config, type Connection, type Deps } from './handler.ts'
import { CHOICES, choiceOf } from './invoice.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const COLUMNS = 'realm_id,practice,refresh_token,refresh_expires_at,access_token,access_expires_at,connected_by,connected_at,updated_at'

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
    fetch: (url, init) => fetch(url, init),
  }
  return handle(req, deps)
})
