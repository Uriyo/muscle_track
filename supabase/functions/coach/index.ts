// AI coach: weekly insights and voice-command parsing, using Gemini.
// The Gemini key stays here as a secret (GEMINI_KEY); the app never sees it.
// Only signed-in users can call this, up to DAILY_LIMIT times a day each.

import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  COACH_RULES,
  INSIGHTS_SCHEMA,
  VOICE_SCHEMA,
  geminiRequest,
  geminiText,
  insightsPrompt,
  voicePrompt,
  type VoiceContext,
  type WeekSummary,
} from '../_shared/coach.ts'

const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite'
const DAILY_LIMIT = Number(Deno.env.get('COACH_DAILY_LIMIT') ?? 60)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405)

  const geminiKey = Deno.env.get('GEMINI_KEY')
  if (!geminiKey) return json({ error: 'The coach isn’t set up yet (missing GEMINI_KEY secret).' }, 500)

  const authorization = req.headers.get('Authorization') ?? ''
  const apikey = req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, apikey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  })
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return json({ error: 'Sign in to use the coach.' }, 401)

  let body: { action?: string; summary?: WeekSummary; transcript?: string; context?: VoiceContext }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Send JSON.' }, 400)
  }
  const kind = body.action === 'voice' ? 'voice' : body.action === 'insights' ? 'insights' : null
  if (!kind) return json({ error: 'Unknown action.' }, 400)
  if (kind === 'insights' && !body.summary) return json({ error: 'Missing summary.' }, 400)
  if (kind === 'voice' && (!body.transcript || !body.context)) return json({ error: 'Missing transcript.' }, 400)

  // Daily limit. Rows in ai_calls can't be deleted by users, so the count holds.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const { count } = await supabase.from('ai_calls').select('id', { count: 'exact', head: true }).gte('created_at', since)
  if ((count ?? 0) >= DAILY_LIMIT) return json({ error: 'You’ve reached today’s coach limit. Try again tomorrow.' }, 429)
  await supabase.from('ai_calls').insert({ kind })

  const request =
    kind === 'insights'
      ? geminiRequest(COACH_RULES, insightsPrompt(body.summary!), INSIGHTS_SCHEMA)
      : geminiRequest(
          'You convert spoken gym logs into JSON commands. Always fill every number the speaker said.',
          voicePrompt(body.transcript!, body.context!),
          VOICE_SCHEMA,
        )
  Object.assign(request.generationConfig, { thinkingConfig: { thinkingLevel: kind === 'voice' ? 'minimal' : 'low' } })

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
    body: JSON.stringify(request),
  })
  if (!res.ok) {
    console.error('gemini error', res.status, (await res.text()).slice(0, 500))
    return json({ error: 'The coach couldn’t answer right now. Try again in a minute.' }, 502)
  }
  const text = geminiText(await res.json())
  try {
    return json({ result: JSON.parse(text ?? '') })
  } catch {
    return json({ error: 'The coach gave an unreadable answer. Try again.' }, 502)
  }
})
