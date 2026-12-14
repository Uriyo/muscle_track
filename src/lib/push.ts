// Push notifications on this phone: subscribe with the browser's push service, save the subscription to your
// account (so the server can reach this phone), and book rest alerts the server sends if the app can't.

import { supabase } from './supabase'

/** The server's public push key (VAPID). Public by design: browsers need it to subscribe. */
export const VAPID_PUBLIC_KEY =
  import.meta.env.VITE_VAPID_PUBLIC_KEY || 'BMTt3TJ-dG0FE9yUXgKflRXRj8T1yKSzAICb-Xqmn1vYncF2oXZuybMnBigjv4Enb1KGrAEzbtz3iXmtERRPgTM'

const ON_KEY = 'push-on'
const REST_KEY = 'push-rest'
const BOOKED_KEY = 'rest-booked'

export interface ReminderPrefs {
  workout_on: boolean
  workout_days: number[]
  workout_time: string
  streak_on: boolean
  weigh_in_on: boolean
  weigh_in_time: string
  wrapped_on: boolean
  weekly_on: boolean
  rest_on: boolean
  /** Props, comments and new followers from the feed. */
  social_on: boolean
}

export const DEFAULT_PREFS: ReminderPrefs = {
  workout_on: true,
  workout_days: [1, 3, 5, 6],
  workout_time: '18:00',
  streak_on: true,
  weigh_in_on: false,
  weigh_in_time: '08:00',
  wrapped_on: true,
  weekly_on: true,
  rest_on: true,
  social_on: true,
}

export function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window &&
    !!supabase
  )
}

/** Remembered on the phone so the rest timer can check it instantly. */
export const pushOnHere = () => localStorage.getItem(ON_KEY) === '1'
const restAlertsOn = () => pushOnHere() && localStorage.getItem(REST_KEY) !== '0'

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const b64 = base64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (base64url.length % 4)) % 4)
  const bin = atob(b64)
  const out = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.ready
  return reg.pushManager.getSubscription()
}

export type EnableResult = 'on' | 'denied' | 'unsupported' | 'signed-out' | 'error'

/** Asks for permission, subscribes this phone and saves it to your account. */
export async function enablePush(): Promise<EnableResult> {
  if (!pushSupported() || !supabase) return 'unsupported'
  const { data } = await supabase.auth.getSession()
  if (!data.session) return 'signed-out'
  if ((await Notification.requestPermission()) !== 'granted') return 'denied'
  try {
    const reg = await navigator.serviceWorker.ready
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }))
    const keys = sub.toJSON().keys
    if (!keys?.p256dh || !keys.auth) throw new Error('The browser returned an incomplete subscription.')
    const saved = await supabase.from('push_subscriptions').upsert({ endpoint: sub.endpoint, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: 'endpoint' })
    if (saved.error) throw saved.error
    // Creates your reminder settings with the defaults the first time; keeps the time zone current.
    const settings = await supabase.from('reminder_settings').upsert({ timezone: timeZone() }, { onConflict: 'user_id' })
    if (settings.error) throw settings.error
    localStorage.setItem(ON_KEY, '1')
    return 'on'
  } catch (e) {
    console.error('push subscribe failed', e)
    return 'error'
  }
}

/** Stops push on this phone (other phones keep theirs). */
export async function disablePush(): Promise<void> {
  const sub = await currentSubscription()
  if (sub && supabase) {
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe().catch(() => false)
  }
  await cancelRestAlert()
  localStorage.removeItem(ON_KEY)
}

export async function loadPrefs(): Promise<ReminderPrefs> {
  if (!supabase) return DEFAULT_PREFS
  const { data } = await supabase.from('reminder_settings').select('*').maybeSingle()
  if (!data) return DEFAULT_PREFS
  const prefs: ReminderPrefs = {
    workout_on: data.workout_on,
    workout_days: data.workout_days,
    workout_time: String(data.workout_time).slice(0, 5),
    streak_on: data.streak_on,
    weigh_in_on: data.weigh_in_on,
    weigh_in_time: String(data.weigh_in_time).slice(0, 5),
    wrapped_on: data.wrapped_on,
    weekly_on: data.weekly_on ?? true,
    rest_on: data.rest_on,
    social_on: data.social_on ?? true,
  }
  localStorage.setItem(REST_KEY, prefs.rest_on ? '1' : '0')
  return prefs
}

export async function savePrefs(prefs: ReminderPrefs): Promise<boolean> {
  localStorage.setItem(REST_KEY, prefs.rest_on ? '1' : '0')
  if (!supabase) return false
  const { error } = await supabase.from('reminder_settings').upsert({ ...prefs, timezone: timeZone() }, { onConflict: 'user_id' })
  return !error
}

/** Asks the server to send "Notifications are on" to your phones. */
export async function sendTestPush(): Promise<string | null> {
  if (!supabase) return 'Push needs an account.'
  const { data, error } = await supabase.functions.invoke('push', { body: { action: 'test' } })
  if (error) {
    const detail = await (error as { context?: Response }).context?.json?.().catch(() => null)
    return detail?.error ?? 'Couldn’t send a test notification.'
  }
  return data?.sent ? null : 'No phone received it. Turn notifications off and on again.'
}

/**
 * Books the end of a rest with the server. If the app is frozen or closed when it ends, the server sends it
 * (with the "Log …" button). If the app shows the alert itself, it cancels the booking first.
 */
export async function bookRestAlert(endsAt: number, payload: Record<string, unknown>): Promise<void> {
  if (!supabase || !restAlertsOn()) return
  const sub = await currentSubscription()
  if (!sub) return
  const { error } = await supabase
    .from('scheduled_pushes')
    .upsert({ kind: 'rest', send_at: new Date(endsAt).toISOString(), endpoint: sub.endpoint, payload }, { onConflict: 'user_id,kind' })
  if (!error) localStorage.setItem(BOOKED_KEY, '1')
}

export async function cancelRestAlert(): Promise<void> {
  if (!supabase || localStorage.getItem(BOOKED_KEY) !== '1') return
  localStorage.removeItem(BOOKED_KEY)
  await supabase.from('scheduled_pushes').delete().eq('kind', 'rest')
}
