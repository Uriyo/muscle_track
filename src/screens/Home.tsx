import { useLiveQuery } from 'dexie-react-hooks'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { AccountButton } from '../components/AccountButton'
import { BodyFigures } from '../components/BodyMap'
import { Cover, DayCover, WorkoutCover } from '../components/Cover'
import { DidYouKnow } from '../components/Facts'
import { VoiceButton } from '../components/Voice'
import { WeightLogger } from '../components/WeightLogger'
import { TodayPanel } from '../components/TodayPanel'
import { WrappedBanner } from '../components/WrappedEntry'
import { MUSCLES, volumeStatus } from '../data/muscles'
import { dayAfter } from '../../supabase/functions/_shared/plan.ts'
import { dayLabel, workoutTitle, type RoutineId } from '../data/routines'
import { db } from '../db'
import { useActiveWorkout, useNow } from '../hooks/useData'
import { useProgress } from '../hooks/useHistory'
import { useWeekVolume } from '../hooks/useWeek'
import { primeAudio, requestNotificationPermission } from '../lib/alerts'
import { formatKg, formatSetCount } from '../lib/format'
import { formatDay, formatDuration, startOfWeek } from '../lib/time'
import { dayKey, rollingAverage } from '../lib/weight'
import { useWeights } from '../lib/weightLog'
import { useRoutines } from '../lib/routines'
import { lastFinishedRoutine, startWorkout } from '../lib/workouts'

function greeting(now: number): string {
  const h = new Date(now).getHours()
  if (h < 5) return 'Late session?'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export function Home() {
  const navigate = useNavigate()
  const active = useActiveWorkout()
  const lastRoutine = useLiveQuery(async () => (await lastFinishedRoutine()) ?? null, [])
  const activeSetCount = useLiveQuery(
    () => (active ? db.sets.where({ workoutId: active.id }).filter((s) => !s.warmup).count() : 0),
    [active?.id],
  )
  const now = useNow(30_000)
  const week = useWeekVolume(startOfWeek(now))
  const prog = useProgress(now)
  const weights = useWeights()
  const routines = useRoutines()

  const begin = async (routineId?: RoutineId) => {
    primeAudio()
    void requestNotificationPermission()
    await startWorkout(routineId)
    navigate('/workout')
  }

  if (active === undefined || lastRoutine === undefined || !routines) return null

  const nextRoutine = dayAfter(routines, lastRoutine)!
  const next = nextRoutine.id
  const untrained = MUSCLES.filter((m) => week.muscles[m.id] === 0)
  const today = weights?.find((w) => w.day === dayKey(now))

  const tiles: { key: string; cover: ReactNode; title: string; onClick: () => void; sub?: string }[] = [
    ...routines.map((r) => ({
      key: r.id,
      cover: <DayCover id={r.id} name={r.name} exerciseIds={r.items.map((i) => i.exerciseId)} />,
      title: r.name,
      onClick: () => void begin(r.id),
    })),
    { key: 'free', cover: <Cover kind="empty" />, title: 'Free workout', onClick: () => void begin() },
    {
      key: 'weight',
      cover: <Cover kind="weight" />,
      title: 'Weight',
      sub: today ? `${formatKg(today.kg)} kg` : 'Log today',
      onClick: () => navigate('/body'),
    },
  ]

  return (
    <div className="screen-pad home">
      <div className="screen-glow" style={{ ['--glow' as string]: '#4b2a91' }} />
      <header className="home-head">
        <h1>{greeting(now)}</h1>
        <div className="head-actions">
          <VoiceButton />
          <AccountButton />
        </div>
      </header>

      <div className="quick-grid">
        {tiles.map((t) => (
          <button key={t.key} type="button" className="quick-tile" onClick={t.onClick}>
            {t.cover}
            <span className="quick-title">{t.title}</span>
            {t.sub && <span className="quick-sub num">{t.sub}</span>}
          </button>
        ))}
      </div>

      <WrappedBanner now={now} />

      {active ? (
        <Link to="/workout" className="up-next live">
          <WorkoutCover workout={active} size="md" />
          <span className="up-next-text">
            <span className="up-next-title">{workoutTitle(active)}</span>
            <span className="up-next-meta">
              Training now, {formatDuration(now - active.startedAt)}, {activeSetCount ?? 0} sets
            </span>
          </span>
          <span className="play-btn" aria-label="Resume">
            <PlayIcon />
          </span>
        </Link>
      ) : (
        <section className="up-next" aria-label="Up next">
          <DayCover id={next} name={nextRoutine.name} exerciseIds={nextRoutine.items.map((i) => i.exerciseId)} size="md" />
          <Link to={`/routines/${next}`} className="up-next-text">
            <span className="up-next-title">{dayLabel(nextRoutine.name)}</span>
            <span className="up-next-meta">
              {lastRoutine ? 'Next in your rotation' : 'Your first workout'}:{' '}
              {nextRoutine.items.length ? `${nextRoutine.items.length} ${nextRoutine.items.length === 1 ? 'exercise' : 'exercises'}` : 'no exercises yet, tap to plan it'}
            </span>
          </Link>
          <button type="button" className="play-btn" aria-label={`Start ${nextRoutine.name.toLowerCase()}`} onClick={() => void begin(next)}>
            <PlayIcon />
          </button>
        </section>
      )}

      <DidYouKnow />

      <TodayPanel />

      {weights && !today && (
        <section className="panel weight-glance logging" aria-label="Log today's weight">
          <div className="weight-glance-head">
            <h2>Today's weight</h2>
            {weights.length > 0 && <Link to="/body">See trend</Link>}
          </div>
          <WeightLogger entries={weights} />
        </section>
      )}
      {weights && today && weights.length > 1 && (
        <Link to="/body" className="panel weight-glance">
          <span className="weight-glance-label">Weight today</span>
          <span className="weight-glance-value">
            <span className="num">{formatKg(today.kg)}</span> kg
          </span>
          <span className="weight-glance-meta">
            7-day average <span className="num">{rollingAverage(weights).at(-1)?.toFixed(1)}</span>
          </span>
        </Link>
      )}

      {prog && (
        <section className="level-card" aria-label="Your level">
          <div className="level-ring" style={{ ['--p' as string]: (prog.xp - prog.levelFrom) / (prog.levelTo - prog.levelFrom) }}>
            <span className="num">{prog.level}</span>
          </div>
          <div className="level-text">
            <p className="level-title">Level {prog.level}</p>
            <p className="level-meta">
              <span className="num">{(prog.levelTo - prog.xp).toLocaleString('en-US')}</span> XP to level {prog.level + 1}
            </p>
          </div>
          <div className="streak">
            <span className="num streak-n">{prog.streakWeeks}</span>
            <span className="streak-label">week streak</span>
          </div>
        </section>
      )}

      {prog && (
        <Shelf title="This week's quests">
          {prog.quests.map((q) => (
            <article key={q.id} className={`quest ${q.done ? 'done' : ''}`}>
              <p className="quest-title">{q.title}</p>
              <p className="quest-detail">{q.detail}</p>
              <div className="quest-bar" aria-hidden="true">
                <span style={{ width: `${(q.value / q.target) * 100}%` }} />
              </div>
              <p className="quest-count num">
                {q.done ? 'Done' : `${formatSetCount(q.value)} / ${q.target}`}
              </p>
            </article>
          ))}
        </Shelf>
      )}

      <section className="home-week" aria-label="This week">
        <Link to="/summary" className="section-head">
          <h2>This week</h2>
          <span className="section-head-meta">
            {week.workingSets} sets, {week.workouts} {week.workouts === 1 ? 'workout' : 'workouts'}
          </span>
        </Link>
        <Link to="/summary" className="panel week-glance" aria-label="This week's sets per muscle. Open your week.">
          <div className="glance-figures">
            <BodyFigures heat={week.heat} period="this week" />
          </div>
          <ul className="glance-list">
            {MUSCLES.map((m) => {
              const n = week.muscles[m.id]
              return (
                <li key={m.id} className={`status-${volumeStatus(n)}`}>
                  <span className="glance-mark" aria-hidden="true" />
                  <span className="glance-name">{m.name}</span>
                  <span className="glance-count num">{formatSetCount(n)}</span>
                </li>
              )
            })}
          </ul>
        </Link>
        {week.loaded && untrained.length > 0 && untrained.length < MUSCLES.length && (
          <p className="callout">Not trained yet this week: {untrained.map((m) => m.name.toLowerCase()).join(', ')}.</p>
        )}
      </section>

      {prog && (
        <Shelf title="Badges">
          {[...prog.badges.filter((b) => b.earned), ...prog.badges.filter((b) => !b.earned).sort((a, b) => b.value / b.target - a.value / a.target)].map(
            (b) => (
              <article key={b.id} className={`badge ${b.earned ? 'earned' : ''}`}>
                <span className="badge-medal" aria-hidden="true">
                  <svg viewBox="0 0 40 40">
                    <circle cx="20" cy="20" r="17" />
                    <path d="M13 21l5 5 9-11" />
                  </svg>
                </span>
                <p className="badge-name">{b.name}</p>
                <p className="badge-detail">{b.detail}</p>
                {!b.earned && (
                  <p className="badge-progress num">
                    {b.value.toLocaleString('en-US')} / {b.target.toLocaleString('en-US')}
                  </p>
                )}
              </article>
            ),
          )}
        </Shelf>
      )}

      <RecentWorkouts />
    </div>
  )
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
      <path d="M8 5.5v13l11-6.5z" />
    </svg>
  )
}

function Shelf({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="shelf" aria-label={title}>
      <h2 className="shelf-title">{title}</h2>
      <div className="shelf-track">{children}</div>
    </section>
  )
}

function RecentWorkouts() {
  const recent = useLiveQuery(async () => {
    const ws = await db.workouts.orderBy('startedAt').reverse().filter((w) => !!w.endedAt).limit(8).toArray()
    return Promise.all(ws.map(async (w) => ({ ...w, sets: await db.sets.where({ workoutId: w.id }).filter((s) => !s.warmup).count() })))
  }, [])
  if (!recent?.length) return null
  return (
    <Shelf title="Recent workouts">
      {recent.map((w) => (
        <Link key={w.id} to={`/history/${w.id}`} className="recent-card">
          <WorkoutCover workout={w} size="md" />
          <span className="recent-name">{workoutTitle(w)}</span>
          <span className="recent-meta">
            {formatDay(w.startedAt)}, {w.sets} sets
          </span>
        </Link>
      ))}
    </Shelf>
  )
}
