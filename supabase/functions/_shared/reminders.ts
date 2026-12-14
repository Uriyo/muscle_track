// Which reminders are due and what they say. Pure functions, shared by the `push` Edge Function and the
// app's tests (src/lib/reminders.test.ts).

import { dayAfter, dayLabel, resolvePlan, type PlanRow } from './plan.ts'

export type ReminderKind = 'workout' | 'streak' | 'weigh' | 'wrapped' | 'weekly'

export interface ReminderSettings {
  timezone: string
  workout_on: boolean
  /** 0 = Sunday … 6 = Saturday */
  workout_days: number[]
  /** "18:00" or "18:00:00" (local) */
  workout_time: string
  streak_on: boolean
  weigh_in_on: boolean
  weigh_in_time: string
  wrapped_on: boolean
  /** Monday's "your week in review". Missing on rows from before it existed: treated as on. */
  weekly_on?: boolean
  last_sent: Record<string, string>
}

/** What a push carries; the service worker turns it into a notification (public/sw-notify.js). */
export interface PushPayload {
  title: string
  body: string
  tag: string
  /** Opened when the notification is tapped, relative to the app. */
  url?: string
  /** A planned set, for the "Log …" button on rest alerts. */
  next?: unknown
}

export interface LocalNow {
  /** "2026-12-10" */
  date: string
  /** 0 = Sunday … 6 = Saturday */
  weekday: number
  /** Minutes since local midnight. */
  minutes: number
  /** Day of the month. */
  day: number
}

export interface Facts {
  trainedToday: boolean
  workoutsThisWeek: number
  weighedToday: boolean
  lastMonthWorkouts: number
  /** Last Monday-to-Sunday week. */
  lastWeek: { workouts: number; sets: number }
  nextDay: { name: string; exercises: number }
}

/** The starter plan's days, in rotation order, with their exercise counts (kept in step with src/data/routines.ts by a test). */
export const ROTATION = [
  { id: 'push', name: 'Push', exercises: 6 },
  { id: 'pull', name: 'Pull', exercises: 6 },
  { id: 'legs', name: 'Legs', exercises: 6 },
  { id: 'upper', name: 'Upper', exercises: 7 },
] as const

export const WEEKLY_GOAL = 3
/** Saturday morning nudge, and the Wrapped reminder on the 1st, at this local time. */
export const NUDGE_TIME = '10:00'
/** Monday's week in review, at this local time. */
export const WEEKLY_TIME = '09:00'
/** Reminders are checked every 5 minutes; anything due within this many minutes is sent. */
export const WINDOW_MIN = 15

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** The local date, weekday and time at `at` in a time zone (falls back to UTC for an unknown zone). */
export function localNow(at: Date, timeZone: string): LocalNow {
  let parts: Intl.DateTimeFormatPart[]
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(at)
  } catch {
    return localNow(at, 'UTC')
  }
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    weekday: WEEKDAYS.indexOf(get('weekday')),
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
    day: Number(get('day')),
  }
}

/** "2026-12-10" shifted by whole days. */
export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** Monday of the week containing `date`. */
export const weekStartDate = (now: LocalNow) => shiftDate(now.date, -((now.weekday + 6) % 7))

/** "2026-11" for the month before `date`. */
export function previousMonthKey(date: string): string {
  const [y, m] = date.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 2, 1))
  return d.toISOString().slice(0, 7)
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
const inWindow = (now: LocalNow, time: string) => now.minutes >= toMinutes(time) && now.minutes < toMinutes(time) + WINDOW_MIN

/** Reminders whose time has come and that haven't gone out today. */
export function dueKinds(s: ReminderSettings, now: LocalNow): ReminderKind[] {
  const fresh = (k: ReminderKind) => s.last_sent?.[k] !== now.date
  const out: ReminderKind[] = []
  if (s.workout_on && s.workout_days.includes(now.weekday) && inWindow(now, s.workout_time) && fresh('workout')) out.push('workout')
  if (s.streak_on && now.weekday === 6 && inWindow(now, NUDGE_TIME) && fresh('streak')) out.push('streak')
  if (s.weigh_in_on && inWindow(now, s.weigh_in_time) && fresh('weigh')) out.push('weigh')
  if (s.wrapped_on && now.day === 1 && inWindow(now, NUDGE_TIME) && fresh('wrapped')) out.push('wrapped')
  if (s.weekly_on !== false && now.weekday === 1 && inWindow(now, WEEKLY_TIME) && fresh('weekly')) out.push('weekly')
  return out
}

/** What's up next in your plan (your stored days, or the starter plan): the day after the last one you finished. */
export function nextDayFor(rows: readonly PlanRow<unknown>[], lastRoutineId: string | null | undefined): Facts['nextDay'] {
  const starter = ROTATION.map((r) => ({ id: r.id, name: r.name, items: Array.from({ length: r.exercises }) as unknown[] }))
  const day = dayAfter(resolvePlan(rows, starter), lastRoutineId)!
  return { name: day.name, exercises: day.items.length }
}

const monthName = (key: string) => new Date(`${key}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })

/** The messages for the due reminders. Some stay quiet: you already trained, weighed in, or hit the goal. */
export function buildReminders(kinds: ReminderKind[], now: LocalNow, f: Facts): (PushPayload & { kind: ReminderKind })[] {
  const out: (PushPayload & { kind: ReminderKind })[] = []
  for (const kind of kinds) {
    if (kind === 'workout' && !f.trainedToday) {
      out.push({
        kind,
        title: `${dayLabel(f.nextDay.name)} is up next`,
        body: f.nextDay.exercises > 0 ? `${f.nextDay.exercises} exercises. Tap to start your workout.` : 'Tap to start your workout.',
        tag: 'reminder-workout',
        url: './?go=start',
      })
    }
    if (kind === 'streak' && f.workoutsThisWeek < WEEKLY_GOAL) {
      const n = f.workoutsThisWeek
      const left = WEEKLY_GOAL - n
      out.push({
        kind,
        title: `${left} more ${left === 1 ? 'workout' : 'workouts'} for your weekly goal`,
        body:
          n === 0
            ? 'Nothing logged yet this week. A session today or tomorrow still counts.'
            : `You've trained ${n} ${n === 1 ? 'time' : 'times'} this week. ${left} more by Sunday keeps your streak going.`,
        tag: 'reminder-streak',
        url: './?go=start',
      })
    }
    if (kind === 'weigh' && !f.weighedToday) {
      out.push({ kind, title: 'Morning weigh-in', body: 'Step on the scale and log it in one tap.', tag: 'reminder-weigh', url: './?go=weight' })
    }
    if (kind === 'weekly' && f.lastWeek.workouts > 0) {
      const w = f.lastWeek.workouts
      const monday = shiftDate(weekStartDate(now), -7)
      out.push({
        kind,
        title: 'Your week in review',
        body: `${w} ${w === 1 ? 'workout' : 'workouts'}${f.lastWeek.sets ? ` and ${f.lastWeek.sets} sets` : ''} last week. Tap to see what stood out.`,
        tag: 'reminder-weekly',
        url: `./#/summary?week=${monday}`,
      })
    }
    if (kind === 'wrapped' && f.lastMonthWorkouts > 0) {
      const key = previousMonthKey(now.date)
      out.push({
        kind,
        title: `Your ${monthName(key)}, wrapped`,
        body: `${f.lastMonthWorkouts} ${f.lastMonthWorkouts === 1 ? 'workout' : 'workouts'} in one story. Tap to watch.`,
        tag: 'reminder-wrapped',
        url: `./#/wrapped/${key}`,
      })
    }
  }
  return out
}
