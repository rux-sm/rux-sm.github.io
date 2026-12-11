// The scheduler's connector for the Claude app: the one door between Claude
// and the trip database. Every tool runs as the person signed in, so the
// database's own staff rules decide what it sees. Nothing here writes a trip.
// The two draft tools park a filled-in trip in `trip_drafts` and hand back a
// link to the scheduler's editor, where the person checks it and presses Save.
// The to-do tools write rows of the office's Tasks list, in `to_dos`, and
// nothing else: the database makes each one Ruxbot's, with the signed-in
// person beside it, and lets a tool close only a row a tool made. The
// waiting-list tools write `waiting_requests` alone, stamped the same way.

// Each import names one exact version, so a deploy bundles what was tried
// and not whatever a range has come to mean since; check-connector.mjs
// holds every import to that.
import 'jsr:@supabase/functions-js@2.116.0/edge-runtime.d.ts'
import { createMcpHandler, McpServer } from 'npm:@modelcontextprotocol/server@2.3.1'
import { pipeline } from 'npm:@supabase/middleware@0.5.0'
import { withOAuthProtectedResource, withSupabase } from 'npm:@supabase/server@1.9.1'

import { registerTools } from './tools.ts'

Deno.serve(
  pipeline(
    [withOAuthProtectedResource(), withSupabase({ auth: 'user' })],
    async (req, { supabase }) => {
      const handler = createMcpHandler(() => {
        const server = new McpServer({ name: 'scheduler', version: '0.10.0' })
        registerTools(server, supabase)
        return server
      })

      return handler.fetch(req)
    },
  ),
)
