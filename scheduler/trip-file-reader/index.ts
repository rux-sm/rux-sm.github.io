// The Edge Function `trip-file-reader`: keeps the Claude API keys that turn on
// reading a trip's files; what it answers is `handler.ts`. A key must never
// reach the public site, so the Settings page's Claude tile asks here.
//
// The caller is checked on their own log-in, and `claude_connections` is read
// and written on the service role, since no account can reach it. A key is
// checked with the Claude API's own SDK by asking for the model a reading
// uses. It is deployed with Verify JWT off, as the other functions are, and
// checks the log-in itself.

// Each import names one exact version, as check-connector.mjs holds it to;
// supabase-js is the version the site's pages load.
import 'jsr:@supabase/functions-js@2.116.0/edge-runtime.d.ts'

import Anthropic from 'npm:@anthropic-ai/sdk@1.20.0'
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.116.0'
import { handle, type Checked, type Deps, type Row } from './handler.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const COLUMNS = 'id,user_id,api_key,key_end,linked_by,linked_by_name,linked_at'
// The model a reading uses, which Link asks the API for.
const MODEL = 'claude-opus-5-5'

const service = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false, autoRefreshToken: false },
})

function depsOn(db: SupabaseClient, authorization: string): Deps {
  return {
    async staff() {
      const jwt = authorization.replace(/^Bearer\s+/i, '')
      const { data: who, error } = await db.auth.getUser(jwt)
      if (error || !who?.user) return null
      const { data: profile, error: notAsked } = await db.rpc('my_staff_profile')
      if (notAsked) throw notAsked
      return profile ? { id: who.user.id, name: profile.display_name ?? null } : null
    },
    async keys(user) {
      const { data, error } = await service.from('claude_connections').select(COLUMNS)
        .or(`user_id.is.null,user_id.eq.${user}`)
      if (error) throw error
      return (data ?? []) as Row[]
    },
    async link(row) {
      const gone = service.from('claude_connections').delete()
      const { error: notGone } = await (row.user_id === null ? gone.is('user_id', null) : gone.eq('user_id', row.user_id))
      if (notGone) throw notGone
      const { error } = await service.from('claude_connections').insert(row)
      if (error) throw error
    },
    async unlink(user) {
      const gone = service.from('claude_connections').delete()
      const { error } = await (user === null ? gone.is('user_id', null) : gone.eq('user_id', user))
      if (error) throw error
    },
    async check(key): Promise<Checked> {
      const claude = new Anthropic({ apiKey: key, maxRetries: 1, timeout: 15_000 })
      try {
        await claude.models.retrieve(MODEL)
        return 'ok'
      } catch (err) {
        if (err instanceof Anthropic.NotFoundError) return 'no-model'
        if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) return 'refused'
        console.warn(`trip-file-reader key check: ${(err as Error).message}`)
        return 'unavailable'
      }
    },
  }
}

Deno.serve(req => {
  const authorization = req.headers.get('authorization') ?? ''
  // The caller's own session, with the page's publishable key it sent.
  const caller = createClient(SUPABASE_URL, req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return handle(req, depsOn(caller, authorization))
})
