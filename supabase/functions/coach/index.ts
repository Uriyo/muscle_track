// AI coach, using Gemini: weekly insights, voice-command parsing, and protein estimates from meal photos.
// Meal photos are only passed through to Gemini; they aren't stored.
// The Gemini key stays here as a secret (GEMINI_KEY); the app never sees it.
// Only signed-in users can call this, up to DAILY_LIMIT times a day each.

import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  COACH_RULES,
  INSIGHTS_SCHEMA,
  MEAL_RULES,
  MEAL_SCHEMA,
  VOICE_SCHEMA,
  cleanMeal,
  geminiImageRequest,
  geminiRequest,
  geminiText,
  insightsPrompt,
  mealPrompt,
  voicePrompt,
  type MealEstimate,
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

  let body: {
    action?: string
    summary?: WeekSummary
    transcript?: string
    context?: VoiceContext
    image?: { mimeType?: string; data?: string }
    hint?: string
  }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Send JSON.' }, 400)
  }
  const kind = body.action === 'voice' || body.action === 'insights' || body.action === 'meal' ? body.action : null
  if (!kind) return json({ error: 'Unknown action.' }, 400)
  if (kind === 'insights' && !body.summary) return json({ error: 'Missing summary.' }, 400)
  if (kind === 'voice' && (!body.transcript || !body.context)) return json({ error: 'Missing transcript.' }, 400)
  const image = body.image
  if (kind === 'meal') {
    if (!image?.data || !['image/jpeg', 'image/png', 'image/webp'].includes(image.mimeType ?? '')) return json({ error: 'Send a JPEG, PNG or WebP photo.' }, 400)
    if (image.data.length > 2_000_000) return json({ error: 'That photo is too large. Try again.' }, 413)
  }

  // Daily limit. Rows in ai_calls can't be deleted by users, so the count holds.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const { count } = await supabase.from('ai_calls').select('id', { count: 'exact', head: true }).gte('created_at', since)
  if ((count ?? 0) >= DAILY_LIMIT) return json({ error: 'You’ve reached today’s coach limit. Try again tomorrow.' }, 429)
  await supabase.from('ai_calls').insert({ kind })

  const request =
    kind === 'insights'
      ? geminiRequest(COACH_RULES, insightsPrompt(body.summary!), INSIGHTS_SCHEMA)
      : kind === 'meal'
        ? geminiImageRequest(MEAL_RULES, mealPrompt(body.hint), MEAL_SCHEMA, { mimeType: image!.mimeType!, data: image!.data! })
        : geminiRequest(
            'You convert spoken gym logs into JSON commands. Always fill every number the speaker said.',
            voicePrompt(body.transcript!, body.context!),
            VOICE_SCHEMA,
          )
  Object.assign(request.generationConfig, { thinkingConfig: { thinkingLevel: kind === 'voice' ? 'minimal' : 'low' } })

  // Gemini sometimes answers "busy" (503/429); try again briefly before giving up.
  let res: Response | undefined
  for (const wait of [0, 700, 1800]) {
    if (wait) await new Promise((r) => setTimeout(r, wait))
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
      body: JSON.stringify(request),
    })
    if (res.status !== 503 && res.status !== 429 && res.status !== 500) break
  }
  res = res!
  if (!res.ok) {
    console.error('gemini error', res.status, (await res.text()).slice(0, 500))
    return json({ error: 'The coach couldn’t answer right now. Try again in a minute.' }, 502)
  }
  const text = geminiText(await res.json())
  try {
    const parsed = JSON.parse(text ?? '')
    return json({ result: kind === 'meal' ? cleanMeal(parsed as MealEstimate) : parsed })
  } catch {
    return json({ error: 'The coach gave an unreadable answer. Try again.' }, 502)
  }
})
