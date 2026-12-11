import { liveStreak, streakLabel, type StreakFields } from '../lib/streak'

export function FlameIcon() {
  return (
    <svg className="flame" viewBox="0 0 24 24" aria-hidden="true">
      <path
        className="flame-outer"
        d="M12.6 2.2c.5 3-1 4.9-2.7 6.7C8.2 10.6 6.3 12.5 6.3 15.4a5.7 5.7 0 0 0 11.4 0c0-2.5-1.1-4.5-2.6-6-.1 1.5-.8 2.7-2 3.3.8-3.6-.1-7.4-.5-10.5z"
      />
      <path className="flame-core" d="M12 20.6a2.9 2.9 0 0 1-2.9-2.9c0-1.7 1.3-2.8 2.4-4 .1 1.1.7 1.8 1.5 2.3.9.6 1.9 1.1 1.9 2.1a2.9 2.9 0 0 1-2.9 2.5z" />
    </svg>
  )
}

/** A flame and the week count next to someone's name, while their streak is alive (nothing otherwise). */
export function StreakChip({ person, now }: { person: Partial<StreakFields>; now: number }) {
  const weeks = liveStreak(person, now)
  if (!weeks) return null
  return (
    <span className="streak-chip" title={`${streakLabel(weeks)}: 3+ workouts a week, ${weeks} ${weeks === 1 ? 'week' : 'weeks'} running`}>
      <FlameIcon />
      <span className="num" aria-hidden="true">
        {weeks}
      </span>
      <span className="sr-only">{streakLabel(weeks)}</span>
    </span>
  )
}
