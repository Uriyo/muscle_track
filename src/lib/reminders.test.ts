import { describe, expect, it } from 'vitest'
import {
  ROTATION,
  buildReminders,
  dueKinds,
  localNow,
  nextDayFor,
  previousMonthKey,
  shiftDate,
  weekStartDate,
  type Facts,
  type ReminderSettings,
} from '../../supabase/functions/_shared/reminders.ts'
import { STARTER_ROUTINES } from '../data/routines'

const settings = (over: Partial<ReminderSettings> = {}): ReminderSettings => ({
  timezone: 'Asia/Kolkata',
  workout_on: true,
  workout_days: [1, 3, 5, 6],
  workout_time: '18:00:00',
  streak_on: true,
  weigh_in_on: true,
  weigh_in_time: '08:00',
  wrapped_on: true,
  last_sent: {},
  ...over,
})
const facts = (over: Partial<Facts> = {}): Facts => ({
  trainedToday: false,
  workoutsThisWeek: 1,
  weighedToday: false,
  lastMonthWorkouts: 14,
  lastWeek: { workouts: 4, sets: 62 },
  nextDay: { name: 'Pull', exercises: 6 },
  ...over,
})
// 12:35 UTC on Thursday 10 Dec 2026 = 18:05 in India (UTC+5:30)
const thu1805 = localNow(new Date(Date.UTC(2026, 11, 10, 12, 35)), 'Asia/Kolkata')

describe('local time', () => {
  it('reads the date, weekday and time in your time zone', () => {
    expect(thu1805).toEqual({ date: '2026-12-10', weekday: 4, minutes: 18 * 60 + 5, day: 10 })
    expect(localNow(new Date(Date.UTC(2026, 11, 10, 20, 0)), 'Asia/Kolkata').date).toBe('2026-12-11') // past midnight there
    expect(localNow(new Date(Date.UTC(2026, 11, 10, 12, 0)), 'Not/AZone').minutes).toBe(12 * 60) // unknown zone → UTC
  })

  it('does date arithmetic across months and years', () => {
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(weekStartDate(thu1805)).toBe('2026-12-07')
    expect(previousMonthKey('2027-01-01')).toBe('2026-12')
  })
})

describe('which reminders are due', () => {
  it('a training-day reminder at your time, on your days, once', () => {
    expect(dueKinds(settings({ workout_days: [4] }), thu1805)).toEqual(['workout'])
    expect(dueKinds(settings({ workout_days: [1, 3] }), thu1805)).toEqual([]) // not a training day
    expect(dueKinds(settings({ workout_days: [4], workout_time: '17:30' }), thu1805)).toEqual([]) // window passed
    expect(dueKinds(settings({ workout_days: [4], last_sent: { workout: '2026-12-10' } }), thu1805)).toEqual([]) // already sent today
    expect(dueKinds(settings({ workout_days: [4], workout_on: false }), thu1805)).toEqual([])
  })

  it('the weekly nudge on Saturday morning, Wrapped on the 1st, weigh-in at its time', () => {
    const sat1003 = localNow(new Date(Date.UTC(2026, 11, 12, 4, 33)), 'Asia/Kolkata')
    expect(dueKinds(settings(), sat1003)).toEqual(['streak'])
    const first1000 = localNow(new Date(Date.UTC(2027, 0, 1, 4, 30)), 'Asia/Kolkata')
    expect(dueKinds(settings(), first1000)).toContain('wrapped')
    const morning = localNow(new Date(Date.UTC(2026, 11, 10, 2, 40)), 'Asia/Kolkata') // 08:10
    expect(dueKinds(settings(), morning)).toEqual(['weigh'])
  })
})

describe('the weekly review', () => {
  // 03:35 UTC on Monday 14 Dec 2026 = 09:05 in India
  const mon0905 = localNow(new Date(Date.UTC(2026, 11, 14, 3, 35)), 'Asia/Kolkata')

  it('is due on Monday morning, once, unless turned off', () => {
    expect(dueKinds(settings({ weigh_in_on: false }), mon0905)).toEqual(['weekly'])
    expect(dueKinds(settings({ weigh_in_on: false, weekly_on: false }), mon0905)).toEqual([])
    expect(dueKinds(settings({ weigh_in_on: false, last_sent: { weekly: '2026-12-14' } }), mon0905)).toEqual([])
    expect(dueKinds(settings({ weigh_in_on: false }), thu1805)).not.toContain('weekly')
  })

  it('sums up last week and opens it in Summary', () => {
    expect(buildReminders(['weekly'], mon0905, facts())).toEqual([
      {
        kind: 'weekly',
        title: 'Your week in review',
        body: '4 workouts and 62 sets last week. Tap to see what stood out.',
        tag: 'reminder-weekly',
        url: './#/summary?week=2026-12-07',
      },
    ])
    expect(buildReminders(['weekly'], mon0905, facts({ lastWeek: { workouts: 1, sets: 0 } }))[0].body).toBe('1 workout last week. Tap to see what stood out.')
    expect(buildReminders(['weekly'], mon0905, facts({ lastWeek: { workouts: 0, sets: 0 } }))).toEqual([])
  })
})

describe('reminder messages', () => {
  it('names the next day and opens the app ready to start', () => {
    expect(buildReminders(['workout'], thu1805, facts())).toEqual([
      { kind: 'workout', title: 'Pull day is up next', body: '6 exercises. Tap to start your workout.', tag: 'reminder-workout', url: './?go=start' },
    ])
  })

  it('stays quiet when there is nothing to say', () => {
    expect(buildReminders(['workout'], thu1805, facts({ trainedToday: true }))).toEqual([])
    expect(buildReminders(['streak'], thu1805, facts({ workoutsThisWeek: 3 }))).toEqual([])
    expect(buildReminders(['weigh'], thu1805, facts({ weighedToday: true }))).toEqual([])
    expect(buildReminders(['wrapped'], thu1805, facts({ lastMonthWorkouts: 0 }))).toEqual([])
  })

  it('counts down to the weekly goal and points Wrapped at last month', () => {
    const [streak] = buildReminders(['streak'], thu1805, facts({ workoutsThisWeek: 2 }))
    expect(streak.title).toBe('1 more workout for your weekly goal')
    expect(streak.body).toBe("You've trained 2 times this week. 1 more by Sunday keeps your streak going.")
    const jan1 = localNow(new Date(Date.UTC(2027, 0, 1, 4, 30)), 'Asia/Kolkata')
    const [wrapped] = buildReminders(['wrapped'], jan1, facts())
    expect(wrapped).toMatchObject({ title: 'Your December, wrapped', url: './#/wrapped/2026-12' })
  })

  it('follows the same rotation and starter plan as the app', () => {
    expect(ROTATION.map((r) => [r.id, r.name, r.exercises])).toEqual(STARTER_ROUTINES.map((r) => [r.id, r.name, r.items.length]))
    expect(nextDayFor([], undefined)).toEqual({ name: 'Push', exercises: 6 })
    expect(nextDayFor([], 'legs')).toEqual({ name: 'Upper', exercises: 7 })
    expect(nextDayFor([], 'upper')).toEqual({ name: 'Push', exercises: 6 })
    // A first-version row only changes that day's exercises.
    expect(nextDayFor([{ id: 'pull', items: [1, 2] }], 'push')).toEqual({ name: 'Pull', exercises: 2 })
  })

  it('follows your own split', () => {
    const plan = [
      { id: 'upper-a', name: 'Upper A', position: 0, items: [1, 2, 3] },
      { id: 'day-x1', name: 'Arms', position: 2, items: [] },
      { id: 'lower-a', name: 'Lower A', position: 1, items: [1, 2] },
    ]
    expect(nextDayFor(plan, 'upper-a')).toEqual({ name: 'Lower A', exercises: 2 })
    expect(nextDayFor(plan, 'day-x1')).toEqual({ name: 'Upper A', exercises: 3 })
    // Last trained a day that's since been deleted: back to the first day.
    expect(nextDayFor(plan, 'push')).toEqual({ name: 'Upper A', exercises: 3 })
    const [upper] = buildReminders(['workout'], thu1805, facts({ nextDay: { name: 'Upper A', exercises: 3 } }))
    expect(upper.title).toBe('Upper A is up next')
    const [arms] = buildReminders(['workout'], thu1805, facts({ nextDay: { name: 'Arms', exercises: 0 } }))
    expect(arms).toMatchObject({ title: 'Arms day is up next', body: 'Tap to start your workout.' })
  })
})
