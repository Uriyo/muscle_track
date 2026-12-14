import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { db, type Workout } from '../db'
import { TONES } from '../lib/shareCard'
import { monthKey, monthName, shiftMonth, startOfMonth } from '../lib/time'
import { wrappedMonths, type Tone } from '../lib/wrapped'

const CYCLE: Tone[] = ['violet', 'plum', 'ocean', 'moss', 'ember', 'night']
const toneStyle = (tone: Tone) => ({ ['--w-from' as string]: TONES[tone][0], ['--w-to' as string]: TONES[tone][1] }) as CSSProperties

/** Years with a Year in review to watch: every past year you trained, and this one from December. */
function reviewYears(workouts: Workout[], now: number): number[] {
  const current = new Date(now).getFullYear()
  const years = [...new Set(workouts.filter((w) => w.endedAt).map((w) => new Date(w.startedAt).getFullYear()))]
  return years.filter((y) => y < current || new Date(now).getMonth() === 11).sort((a, b) => b - a)
}

/** Summary: Year in review, then a poster for every month you trained, newest first. */
export function WrappedShelf({ workouts, now }: { workouts: Workout[]; now: number }) {
  const months = wrappedMonths(workouts)
  if (months.length === 0) return null
  const thisMonth = startOfMonth(now)
  const years = reviewYears(workouts, now)
  return (
    <section className="shelf wrapped-shelf" aria-label="Your months, wrapped">
      <h2 className="shelf-title">Your months, wrapped</h2>
      <div className="shelf-track">
        {years.map((y) => {
          const count = workouts.filter((w) => w.endedAt && new Date(w.startedAt).getFullYear() === y).length
          return (
            <Link key={y} to={`/wrapped/${y}`} className="wrapped-tile year" style={toneStyle('ember')}>
              <span className="wrapped-tile-ring" aria-hidden="true" />
              <span className="wrapped-tile-kicker">{y === new Date(now).getFullYear() ? 'Your year so far' : 'Year in review'}</span>
              <span className="wrapped-tile-month">{y}</span>
              <span className="wrapped-tile-meta">
                {count} {count === 1 ? 'workout' : 'workouts'}
              </span>
            </Link>
          )
        })}
        {months.map((m) => {
          const count = workouts.filter((w) => w.endedAt && w.startedAt >= m && w.startedAt < shiftMonth(m, 1)).length
          // Tone by calendar month, so a month keeps its colour.
          const tone = CYCLE[new Date(m).getMonth() % CYCLE.length]
          return (
            <Link key={m} to={`/wrapped/${monthKey(m)}`} className="wrapped-tile" style={toneStyle(tone)}>
              <span className="wrapped-tile-ring" aria-hidden="true" />
              <span className="wrapped-tile-kicker">{m === thisMonth ? 'So far' : 'Wrapped'}</span>
              <span className="wrapped-tile-month">{monthName(m, now)}</span>
              <span className="wrapped-tile-meta">
                {count} {count === 1 ? 'workout' : 'workouts'}
              </span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

/**
 * Home: from 15 December to 15 January, the year's review (until you've watched it); otherwise in the first
 * week of a month, last month's Wrapped.
 */
export function WrappedBanner({ now }: { now: number }) {
  const d = new Date(now)
  const year = d.getMonth() === 11 && d.getDate() >= 15 ? d.getFullYear() : d.getMonth() === 0 && d.getDate() <= 15 ? d.getFullYear() - 1 : null
  const [yearSeen] = useState(() => year !== null && localStorage.getItem(`wrapped-seen:${year}`) === '1')
  const yearCount = useLiveQuery(
    () => (year === null ? 0 : db.workouts.where('startedAt').between(new Date(year, 0, 1).getTime(), new Date(year + 1, 0, 1).getTime(), true, false).filter((w) => !!w.endedAt).count()),
    [year],
  )
  if (year !== null && !yearSeen && yearCount) {
    return (
      <Link to={`/wrapped/${year}`} className="wrapped-banner" style={toneStyle('ember')}>
        <span className="wrapped-tile-ring" aria-hidden="true" />
        <span className="wrapped-banner-text">
          <span className="wrapped-tile-kicker">{year === d.getFullYear() ? 'Your year so far' : 'Ready to watch'}</span>
          <span className="wrapped-banner-title">Your {year} in review</span>
        </span>
        <span className="play-btn" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="icon">
            <path d="M8 5.5v13l11-6.5z" />
          </svg>
        </span>
      </Link>
    )
  }
  return <MonthBanner now={now} />
}

/** In the first week of a month: last month's Wrapped, until you've watched it. */
function MonthBanner({ now }: { now: number }) {
  const thisMonth = startOfMonth(now)
  const lastMonth = shiftMonth(thisMonth, -1)
  const key = monthKey(lastMonth)
  const [seen] = useState(() => localStorage.getItem(`wrapped-seen:${key}`) === '1')
  const count = useLiveQuery(
    () =>
      db.workouts
        .where('startedAt')
        .between(lastMonth, thisMonth, true, false)
        .filter((w) => !!w.endedAt)
        .count(),
    [lastMonth, thisMonth],
  )
  if (seen || !count || new Date(now).getDate() > 7) return null
  const tone = CYCLE[new Date(lastMonth).getMonth() % CYCLE.length]
  return (
    <Link to={`/wrapped/${key}`} className="wrapped-banner" style={toneStyle(tone)}>
      <span className="wrapped-tile-ring" aria-hidden="true" />
      <span className="wrapped-banner-text">
        <span className="wrapped-tile-kicker">Ready to watch</span>
        <span className="wrapped-banner-title">Your {monthName(lastMonth, now)}, wrapped</span>
      </span>
      <span className="play-btn" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="icon">
          <path d="M8 5.5v13l11-6.5z" />
        </svg>
      </span>
    </Link>
  )
}
