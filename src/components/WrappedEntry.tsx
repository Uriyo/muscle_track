import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { db, type Workout } from '../db'
import { TONES } from '../lib/shareCard'
import { monthKey, monthName, shiftMonth, startOfMonth } from '../lib/time'
import { wrappedMonths, type Tone } from '../lib/wrapped'

const CYCLE: Tone[] = ['violet', 'plum', 'ocean', 'moss', 'ember', 'night']
const toneStyle = (tone: Tone) => ({ ['--w-from' as string]: TONES[tone][0], ['--w-to' as string]: TONES[tone][1] }) as CSSProperties

/** Summary: a poster for every month you trained, newest first. */
export function WrappedShelf({ workouts, now }: { workouts: Workout[]; now: number }) {
  const months = wrappedMonths(workouts)
  if (months.length === 0) return null
  const thisMonth = startOfMonth(now)
  return (
    <section className="shelf wrapped-shelf" aria-label="Your months, wrapped">
      <h2 className="shelf-title">Your months, wrapped</h2>
      <div className="shelf-track">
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

/** Home, in the first week of a month: last month's Wrapped, until you've watched it. */
export function WrappedBanner({ now }: { now: number }) {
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
