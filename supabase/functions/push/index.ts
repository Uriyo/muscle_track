// Push notifications (Web Push with VAPID).
//
// Called by:
// - the database schedule (header x-cron-secret = PUSH_CRON_SECRET):
//     { job: 'due' }        send booked rest alerts whose time has come
//     { job: 'reminders' }  training-day, weekly-goal, weigh-in and Wrapped reminders
//     { job: 'probe', subscription }  send a test message to one browser (for checking the setup)
// - a signed-in user: { action: 'test' } sends "Notifications are on" to their own phones.
//
// Secrets: VAPID_KEYS (JSON of the JWK key pair), PUSH_CRON_SECRET, optional PUSH_CONTACT (https: or mailto:).

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import * as webpush from 'jsr:@negrel/webpush@^0.5.0'
import {
  buildReminders,
  dueKinds,
  localNow,
  nextDayFor,
  previousMonthKey,
  shiftDate,
  weekStartDate,
  type Facts,
  type LocalNow,
  type PushPayload,
  type ReminderSettings,
} from '../_shared/reminders.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

interface Sub {
  endpoint: string
  p256dh: string
  auth: string
}

let appServer: Promise<webpush.ApplicationServer> | undefined
function pushServer() {
  appServer ??= (async () =>
    webpush.ApplicationServer.new({
      contactInformation: Deno.env.get('PUSH_CONTACT') ?? Deno.env.get('SUPABASE_URL')!,
      vapidKeys: await webpush.importVapidKeys(JSON.parse(Deno.env.get('VAPID_KEYS')!)),
    }))()
  return appServer
}

/** Sends to each subscription and forgets the ones the push service says no longer exist. */
async function send(admin: SupabaseClient, subs: Sub[], payload: PushPayload, options: webpush.PushMessageOptions): Promise<number> {
  const app = await pushServer()
  let sent = 0
  for (const s of subs) {
    try {
      await app.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }).pushTextMessage(JSON.stringify(payload), options)
      sent++
    } catch (e) {
      const status = (e as { response?: Response }).response?.status ?? 0
      if (status === 404 || status === 410) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
      else console.error('push failed', status || String(e))
    }
  }
  return sent
}

/** Props, comments and new followers waiting to go out: taken off the list first, so each goes out once. */
async function sendSocial(admin: SupabaseClient) {
  const { data, error } = await admin.from('social_notices').delete().gte('id', 0).select()
  if (error) throw error
  const byUser = new Map<string, { payload: PushPayload; created_at: string }[]>()
  for (const n of data ?? []) {
    if (Date.now() - Date.parse(n.created_at) > 86_400_000) continue
    byUser.set(n.user_id, [...(byUser.get(n.user_id) ?? []), n])
  }
  let sent = 0
  if (byUser.size === 0) return { social: data?.length ?? 0, sent }
  const { data: prefs } = await admin.from('reminder_settings').select('user_id, social_on').in('user_id', [...byUser.keys()])
  const off = new Set((prefs ?? []).filter((p) => p.social_on === false).map((p) => p.user_id))
  for (const [userId, notes] of byUser) {
    if (off.has(userId)) continue
    const { data: subs } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', userId)
    if (!subs?.length) continue
    // Several props on one post in the same moment: only the latest (it has the count).
    const latest = new Map(notes.map((n) => [n.payload.tag, n.payload]))
    for (const payload of latest.values()) sent += await send(admin, subs, payload, { ttl: 86_400, urgency: webpush.Urgency.Normal })
  }
  return { social: data?.length ?? 0, sent }
}

/** Booked rest alerts that are due: taken off the list first, so each goes out once. */
async function sendDue(admin: SupabaseClient) {
  const { data, error } = await admin.from('scheduled_pushes').delete().lte('send_at', new Date().toISOString()).select()
  if (error) throw error
  let sent = 0
  for (const row of data ?? []) {
    // An alert that's minutes late (the schedule was paused) is no use any more.
    if (Date.now() - Date.parse(row.send_at) > 120_000) continue
    const { data: subs } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', row.user_id).eq('endpoint', row.endpoint)
    sent += await send(admin, subs ?? [], row.payload as PushPayload, { ttl: 120, urgency: webpush.Urgency.High, topic: 'rest' })
  }
  return { due: data?.length ?? 0, sent }
}

const localDateOf = (iso: string, tz: string) => localNow(new Date(iso), tz).date

async function factsFor(admin: SupabaseClient, userId: string, tz: string, now: LocalNow): Promise<Facts> {
  const since = new Date(Date.now() - 40 * 24 * 3600_000).toISOString()
  const tenDays = new Date(Date.now() - 10 * 24 * 3600_000).toISOString()
  const [recent, last, weighed, sets] = await Promise.all([
    admin.from('workouts').select('started_at, ended_at').eq('user_id', userId).eq('deleted', false).gte('started_at', since),
    admin
      .from('workouts')
      .select('routine_id')
      .eq('user_id', userId)
      .eq('deleted', false)
      .not('ended_at', 'is', null)
      .order('started_at', { ascending: false })
      .limit(1),
    admin.from('body_weights').select('day', { count: 'exact', head: true }).eq('user_id', userId).eq('deleted', false).eq('day', now.date),
    admin.from('sets').select('logged_at').eq('user_id', userId).eq('deleted', false).eq('warmup', false).gte('logged_at', tenDays),
  ])
  const workouts = recent.data ?? []
  const finishedDays = workouts.filter((w) => w.ended_at).map((w) => localDateOf(w.started_at, tz))
  const monday = weekStartDate(now)
  const lastMonday = shiftDate(monday, -7)
  const inLastWeek = (d: string) => d >= lastMonday && d < monday
  const lastMonth = previousMonthKey(now.date)
  const { data: plan } = await admin.from('routines').select('id, name, position, items').eq('user_id', userId).eq('deleted', false)
  const nextDay = nextDayFor(
    (plan ?? []).map((r) => ({ ...r, items: Array.isArray(r.items) ? r.items : [] })),
    last.data?.[0]?.routine_id,
  )
  return {
    trainedToday: workouts.some((w) => localDateOf(w.started_at, tz) === now.date),
    workoutsThisWeek: finishedDays.filter((d) => d >= monday && d <= now.date).length,
    weighedToday: (weighed.count ?? 0) > 0,
    lastMonthWorkouts: finishedDays.filter((d) => d.startsWith(lastMonth)).length,
    lastWeek: {
      workouts: finishedDays.filter(inLastWeek).length,
      sets: (sets.data ?? []).filter((s) => inLastWeek(localDateOf(s.logged_at, tz))).length,
    },
    nextDay,
  }
}

async function sendReminders(admin: SupabaseClient) {
  const { data: rows, error } = await admin.from('reminder_settings').select('*')
  if (error) throw error
  let sent = 0
  for (const s of (rows ?? []) as (ReminderSettings & { user_id: string })[]) {
    const now = localNow(new Date(), s.timezone)
    const kinds = dueKinds(s, now)
    if (kinds.length === 0) continue
    const { data: subs } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', s.user_id)
    const lastSent = { ...(s.last_sent ?? {}) }
    for (const k of kinds) lastSent[k] = now.date // once a day, even when it stays quiet
    if (subs?.length) {
      const facts = await factsFor(admin, s.user_id, s.timezone, now)
      for (const r of buildReminders(kinds, now, facts)) {
        sent += await send(admin, subs, r, { ttl: 3 * 3600, urgency: webpush.Urgency.Normal, topic: r.kind })
      }
    }
    await admin.from('reminder_settings').update({ last_sent: lastSent }).eq('user_id', s.user_id)
  }
  return { sent }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405)
  if (!Deno.env.get('VAPID_KEYS')) return json({ error: 'Push isn’t set up yet (missing VAPID_KEYS secret).' }, 500)
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!serviceKey) return json({ error: 'Missing service role key.' }, 500)
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey, { auth: { persistSession: false } })

  let body: { job?: string; action?: string; subscription?: { endpoint: string; keys: { p256dh: string; auth: string } } }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Send JSON.' }, 400)
  }

  // The database schedule.
  const cronSecret = Deno.env.get('PUSH_CRON_SECRET')
  if (cronSecret && req.headers.get('x-cron-secret') === cronSecret) {
    try {
      if (body.job === 'due') return json({ ...(await sendDue(admin)), ...(await sendSocial(admin)) })
      if (body.job === 'reminders') return json(await sendReminders(admin))
      if (body.job === 'probe' && body.subscription?.endpoint) {
        const { endpoint, keys } = body.subscription
        const sent = await send(admin, [{ endpoint, p256dh: keys.p256dh, auth: keys.auth }], {
          title: 'Push works',
          body: 'This came from the Gym Log server.',
          tag: 'probe',
          url: './#/account',
        }, { ttl: 60, urgency: webpush.Urgency.High })
        return json({ sent })
      }
      return json({ error: 'Unknown job.' }, 400)
    } catch (e) {
      console.error(e)
      return json({ error: 'Job failed.' }, 500)
    }
  }

  // A signed-in user.
  const user = createClient(Deno.env.get('SUPABASE_URL')!, req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false },
  })
  const { data: me } = await user.auth.getUser()
  if (!me.user) return json({ error: 'Sign in first.' }, 401)
  if (body.action !== 'test') return json({ error: 'Unknown action.' }, 400)
  const { data: subs } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', me.user.id)
  if (!subs?.length) return json({ error: 'Turn notifications on first.' }, 400)
  const sent = await send(admin, subs, {
    title: 'Notifications are on',
    body: 'Reminders and rest alerts will show up like this.',
    tag: 'test',
    url: './#/account',
  }, { ttl: 300, urgency: webpush.Urgency.High })
  return json({ sent })
})
