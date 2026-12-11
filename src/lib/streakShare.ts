// Keeps your weekly streak on your Feed profile up to date, but only while you've chosen to show it.

import { db, getMeta, setMeta } from '../db'
import { NO_STREAK, streakFields, type StreakFields } from './streak'
import { supabase } from './supabase'

const PUBLISHED = 'streakPublished'

async function myStreak(): Promise<StreakFields> {
  return streakFields(await db.sets.toArray(), Date.now())
}

const stamp = (userId: string, f: StreakFields) => `${userId}:${f.streak_weeks ?? 0}:${f.streak_week ?? ''}`

/**
 * Runs after every sync: if your streak has changed since it was last sent, updates it on your Feed profile.
 * The update only touches a profile that shows its streak, so with it off (or no profile) nothing is sent.
 */
export async function publishStreak(userId: string): Promise<void> {
  if (!supabase) return
  const fields = await myStreak()
  const key = stamp(userId, fields)
  if ((await getMeta(PUBLISHED)) === key) return
  const res = await supabase.from('profiles').update(fields).eq('user_id', userId).eq('show_streak', true)
  if (res.error) throw res.error
  await setMeta(PUBLISHED, key)
}

/** Turns showing your streak on (sending it now) or off (removing it from your profile). */
export async function setShowStreak(userId: string, on: boolean): Promise<StreakFields & { show_streak: boolean }> {
  if (!supabase) throw new Error('The feed needs the online version of the app.')
  const fields = on ? await myStreak() : NO_STREAK
  const row = { show_streak: on, ...fields }
  const res = await supabase.from('profiles').update(row).eq('user_id', userId)
  if (res.error) throw res.error
  if (on) await setMeta(PUBLISHED, stamp(userId, fields))
  return row
}
