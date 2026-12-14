import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { BodyMap } from '../components/BodyMap'
import { ColumnChart } from '../components/ColumnChart'
import { InsightsCard } from '../components/Insights'
import { MuscleBars } from '../components/MuscleVolume'
import { WrappedShelf } from '../components/WrappedEntry'
import { WeightChart, type ChartPoint } from '../components/WeightChart'
import type { Exercise } from '../data/exercises'
import { MUSCLES, WEEKLY_TARGET } from '../data/muscles'
import { useAuth } from '../hooks/useAuth'
import { useExerciseMap, useNow } from '../hooks/useData'
import { useHistory, type History } from '../hooks/useHistory'
import { useWeekVolume } from '../hooks/useWeek'
import { YOGA_GROUPS } from '../data/cardio'
import { weekCardio, useCardio } from '../lib/cardio'
import { buildWeekSummary, getInsights, type Insights } from '../lib/coach'
import { getGramsPerKg } from '../lib/food'
import { formatSet, formatSetCount } from '../lib/format'
import { weekReport, type WeekReport } from '../lib/insights'
import { personalBests, progress } from '../lib/gamify'
import { formatVolume, percentChange, recentWeeks, setScore, weekStats } from '../lib/summary'
import { endOfWeek, shiftWeek, startOfWeek, weekLabel } from '../lib/time'
import { setsPerMuscle } from '../lib/volume'
import { dayStart } from '../lib/weight'

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** The week asked for in the link (?week=2026-12-07, e.g. from the Monday notification), if it's a real past week. */
function askedWeek(value: string | null, thisWeek: number): number | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined
  const start = startOfWeek(dayStart(value) + 12 * 3_600_000)
  return Number.isFinite(start) && start <= thisWeek ? start : undefined
}

export function Summary() {
  const now = useNow(60_000)
  const thisWeek = startOfWeek(now)
  const [params] = useSearchParams()
  const asked = params.get('week')
  const [weekStart, setWeekStart] = useState(() => askedWeek(asked, thisWeek) ?? thisWeek)
  // A new week link while Summary is open (the Monday notification tapped with the app open) switches weeks.
  const [linked, setLinked] = useState(asked)
  if (asked !== linked) {
    setLinked(asked)
    const w = askedWeek(asked, thisWeek)
    if (w !== undefined) setWeekStart(w)
  }
  const history = useHistory()
  const exercises = useExerciseMap()
  const report = useMemo(
    () => (history ? weekReport({ ...history, exercises, gramsPerKg: getGramsPerKg(), now }, weekStart) : undefined),
    [history, exercises, now, weekStart],
  )

  return (
    <div className="screen-pad summary">
      <div className="screen-glow" style={{ ['--glow' as string]: '#6a2c5d' }} />
      <header className="week-head">
        <button type="button" className="icon-btn" aria-label="Previous week" onClick={() => setWeekStart(shiftWeek(weekStart, -1))}>
          ‹
        </button>
        <div className="week-head-text">
          <h1>{weekStart === thisWeek ? 'Your week' : weekLabel(weekStart, now)}</h1>
          <p>{weekStart === thisWeek ? 'So far this week' : 'Week in review'}</p>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Next week"
          disabled={weekStart >= thisWeek}
          onClick={() => setWeekStart(shiftWeek(weekStart, 1))}
        >
          ›
        </button>
      </header>

      {history && (
        <>
          <Stories history={history} exercises={exercises} weekStart={weekStart} now={now} />
          {report && (
            <InsightsCard
              title={weekStart === thisWeek ? 'What stands out so far' : 'What stood out'}
              top={report.top}
              all={report.all}
              empty="Log a few workouts and what stands out about your training shows up here."
            />
          )}
          {history.sets.length > 0 && (
            <Link to="/records" className="lib-row records-link">
              <span className="records-link-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4" />
                </svg>
              </span>
              <span className="lib-text">
                <span className="lib-name">Your records</span>
                <span className="lib-meta">All-time bests, biggest weeks, longest runs</span>
              </span>
              <span className="records-link-go" aria-hidden="true">
                ›
              </span>
            </Link>
          )}
          <WrappedShelf workouts={history.workouts} now={now} />
          <CoachCard history={history} exercises={exercises} weekStart={weekStart} now={now} report={report} />
          <WeeklyCharts history={history} exercises={exercises} weekStart={weekStart} />
          <StrengthTrend history={history} exercises={exercises} />
        </>
      )}
      <MusclesSection weekStart={weekStart} now={now} />
    </div>
  )
}

interface Props {
  history: History
  exercises: Map<string, Exercise>
  weekStart: number
  now: number
}

/** Wrapped-style cards: swipe through the week's highlights. */
function Stories({ history, exercises, weekStart, now }: Props) {
  const data = useMemo(() => {
    const end = endOfWeek(weekStart)
    const before = (t: number) => ({
      workouts: history.workouts.filter((w) => w.startedAt < t),
      sets: history.sets.filter((s) => s.at < t),
      weights: history.weights.filter((w) => dayStart(w.day) < t),
      exercises,
    })
    const pBefore = progress({ ...before(weekStart), now: weekStart - 1 })
    const pAfter = progress({ ...before(end), now: Math.min(now, end - 1) })
    const week = history.sets.filter((s) => s.at >= weekStart && s.at < end)
    const muscles = setsPerMuscle(week, exercises)
    const ranked = MUSCLES.map((m) => ({ name: m.name, n: muscles[m.id] })).sort((a, b) => b.n - a.n)
    return {
      stats: weekStats(weekStart, history.sets, exercises),
      prev: weekStats(shiftWeek(weekStart, -1), history.sets, exercises),
      prs: personalBests(history.sets, exercises).filter((p) => p.at >= weekStart && p.at < end),
      top: ranked.filter((m) => m.n > 0).slice(0, 3),
      skipped: ranked.filter((m) => m.n === 0).map((m) => m.name.toLowerCase()),
      xp: pAfter.xp - pBefore.xp,
      level: pAfter.level,
      streak: pAfter.streakWeeks,
    }
  }, [history, exercises, weekStart, now])

  const { stats, prev, prs, top, skipped } = data
  const volChange = percentChange(stats.volumeKg, prev.volumeKg)

  return (
    <section className="stories" aria-label="Week highlights">
      <div className="story-track">
        <article className="story s1">
          <p className="story-big num">{stats.workouts}</p>
          <p className="story-line">{stats.workouts === 1 ? 'workout' : 'workouts'} this week</p>
          <ol className="day-dots" aria-label="Days trained">
            {stats.days.map((on, i) => (
              <li key={i} className={on ? 'on' : ''}>
                <span>{DAY_LETTERS[i]}</span>
              </li>
            ))}
          </ol>
        </article>

        <article className="story s2">
          <p className="story-big num">{formatVolume(stats.volumeKg)}</p>
          <p className="story-line">kg lifted over {stats.workingSets} working sets</p>
          {volChange !== null && (
            <p className="story-chip">
              {volChange >= 0 ? '+' : '−'}
              {Math.abs(volChange)}% vs last week
            </p>
          )}
        </article>

        <article className="story s3">
          {top.length ? (
            <>
              <p className="story-kicker">Led the week</p>
              <p className="story-title">{top[0].name}</p>
              <ol className="story-list">
                {top.map((m) => (
                  <li key={m.name}>
                    <span>{m.name}</span>
                    <span className="num">{formatSetCount(m.n)} sets</span>
                  </li>
                ))}
              </ol>
              {skipped.length > 0 && <p className="story-note">Skipped: {skipped.slice(0, 4).join(', ')}</p>}
            </>
          ) : (
            <>
              <p className="story-title">No sets yet</p>
              <p className="story-line">Your top muscles show up here.</p>
            </>
          )}
        </article>

        <article className="story s4">
          <p className="story-big num">{prs.length}</p>
          <p className="story-line">{prs.length === 1 ? 'new personal best' : 'new personal bests'}</p>
          {prs.length > 0 ? (
            <ol className="story-list">
              {prs.slice(0, 3).map((p) => (
                <li key={p.exerciseId + p.at}>
                  <span>{exercises.get(p.exerciseId)?.name}</span>
                  <span className="num">{formatSet(exercises.get(p.exerciseId), p.weight, p.reps)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="story-note">Add 2.5 kg or one rep to a lift you did last week to set one.</p>
          )}
        </article>

        <article className="story s5">
          <p className="story-big num">+{data.xp}</p>
          <p className="story-line">XP this week</p>
          <p className="story-chip">Level {data.level}</p>
          <p className="story-note">
            {data.streak > 0 ? `${data.streak}-week streak of 3+ workouts` : 'Train 3 times this week to start a streak'}
          </p>
        </article>
      </div>
    </section>
  )
}

function hashString(s: string): string {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return String(h)
}

function CoachCard({ history, exercises, weekStart, now, report }: Props & { report?: WeekReport }) {
  const auth = useAuth()
  // The coach writes around what the app found (so its numbers are the app's), plus the week's totals.
  const findings = useMemo(() => (report?.all ?? []).slice(0, 6).map((i) => `${i.title}. ${i.body}`), [report])
  const summary = useMemo(
    () => buildWeekSummary(weekStart, history.sets, history.weights, exercises, now, findings),
    [weekStart, history, exercises, now, findings],
  )
  const key = `coach:${weekStart}`
  const hash = hashString(JSON.stringify({ ...summary, week: '' }))
  const cached = (() => {
    try {
      const c = JSON.parse(localStorage.getItem(key) ?? 'null') as { hash: string; insights: Insights } | null
      return c?.hash === hash ? c.insights : null
    } catch {
      return null
    }
  })()
  const [state, setState] = useState<{ loading: boolean; insights: Insights | null; error: string | null; for: string }>({
    loading: false,
    insights: null,
    error: null,
    for: '',
  })
  const insights = state.for === key + hash ? state.insights : cached
  const error = state.for === key + hash ? state.error : null

  if (!auth.cloud) return null

  const run = async () => {
    setState({ loading: true, insights: null, error: null, for: key + hash })
    try {
      const result = await getInsights(summary)
      localStorage.setItem(key, JSON.stringify({ hash, insights: result }))
      setState({ loading: false, insights: result, error: null, for: key + hash })
    } catch (e) {
      setState({ loading: false, insights: null, error: e instanceof Error ? e.message : 'Try again.', for: key + hash })
    }
  }

  return (
    <section className="panel coach" aria-label="Coach review">
      <div className="coach-head">
        <h2>Coach review</h2>
        {insights && !state.loading && (
          <button type="button" className="text-btn" onClick={() => void run()}>
            Refresh
          </button>
        )}
      </div>
      {!auth.session ? (
        <>
          <p className="coach-note">Sign in to get a written review of each week: what went well, what you skipped, and what to do next.</p>
          <Link to="/account" className="secondary-btn">
            Sign in
          </Link>
        </>
      ) : state.loading ? (
        <p className="coach-note loading">Reading your week…</p>
      ) : insights ? (
        <div className="coach-body">
          <p className="coach-headline">{insights.headline}</p>
          {insights.wins.length > 0 && (
            <>
              <h3>Went well</h3>
              <ul className="coach-list wins">
                {insights.wins.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </>
          )}
          {insights.fixes.length > 0 && (
            <>
              <h3>Next week</h3>
              <ul className="coach-list fixes">
                {insights.fixes.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </>
          )}
          <p className="coach-focus">{insights.focus}</p>
        </div>
      ) : (
        <>
          {error && <p className="form-error">{error}</p>}
          <p className="coach-note">Your week’s numbers go to the AI coach (Gemini). It answers in a few seconds.</p>
          <button type="button" className="primary-btn" onClick={() => void run()} disabled={summary.workingSets === 0}>
            {summary.workingSets === 0 ? 'Log a set first' : 'Review my week'}
          </button>
        </>
      )}
    </section>
  )
}

type Metric = 'sets' | 'volume' | 'workouts' | 'cardio' | 'yoga'
const METRICS: { id: Metric; name: string; unit: string }[] = [
  { id: 'sets', name: 'Sets', unit: 'working sets' },
  { id: 'volume', name: 'Volume', unit: 'kg lifted' },
  { id: 'workouts', name: 'Workouts', unit: 'workouts' },
  { id: 'cardio', name: 'Cardio', unit: 'cardio minutes' },
  { id: 'yoga', name: 'Yoga', unit: 'yoga minutes' },
]

function WeeklyCharts({ history, exercises, weekStart }: Omit<Props, 'now'>) {
  const [metric, setMetric] = useState<Metric>('sets')
  const cardio = useCardio()
  const weeks = useMemo(
    () => recentWeeks(weekStart, 8).map((start) => weekStats(start, history.sets, exercises)),
    [history, exercises, weekStart],
  )
  const m = METRICS.find((x) => x.id === metric)!
  const data = weeks.map((w) => ({
    label: new Date(w.start).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
    value:
      metric === 'sets'
        ? w.workingSets
        : metric === 'volume'
          ? w.volumeKg
          : metric === 'cardio'
            ? weekCardio(cardio ?? [], w.start).minutes
            : metric === 'yoga'
              ? weekCardio(cardio ?? [], w.start, YOGA_GROUPS).minutes
              : w.workouts,
    current: w.start === weekStart,
  }))

  return (
    <section className="panel chart-panel" aria-label="Weekly progress">
      <h2 className="panel-title">Last 8 weeks</h2>
      <div className="pills" role="group" aria-label="Measure">
        {METRICS.map((x) => (
          <button key={x.id} type="button" className="pill" aria-pressed={metric === x.id} onClick={() => setMetric(x.id)}>
            {x.name}
          </button>
        ))}
      </div>
      <ColumnChart data={data} unit={m.unit} format={metric === 'volume' ? formatVolume : String} />
    </section>
  )
}

/** Best set per session for one exercise, with the best-so-far line. */
function StrengthTrend({ history, exercises }: Omit<Props, 'weekStart' | 'now'>) {
  const candidates = useMemo(() => {
    const sessions = new Map<string, Set<number>>()
    for (const s of history.sets) {
      if (s.warmup) continue
      sessions.set(s.exerciseId, (sessions.get(s.exerciseId) ?? new Set()).add(s.workoutId))
    }
    return [...sessions.entries()]
      .filter(([id, w]) => w.size >= 2 && exercises.has(id))
      .sort((a, b) => b[1].size - a[1].size)
      .slice(0, 6)
      .map(([id]) => exercises.get(id)!)
  }, [history, exercises])
  const [picked, setPicked] = useState<string | null>(null)
  const ex = candidates.find((c) => c.id === picked) ?? candidates[0]

  const points: ChartPoint[] = useMemo(() => {
    if (!ex) return []
    const byWorkout = new Map<number, { ts: number; score: number }>()
    for (const s of history.sets) {
      if (s.warmup || s.exerciseId !== ex.id) continue
      const score = setScore(ex, s.weight, s.reps)
      const cur = byWorkout.get(s.workoutId)
      if (!cur || score > cur.score) byWorkout.set(s.workoutId, { ts: s.at, score })
    }
    let best = 0
    return [...byWorkout.values()]
      .sort((a, b) => a.ts - b.ts)
      .map((p) => {
        best = Math.max(best, p.score)
        return { ts: p.ts, kg: p.score, avg: best }
      })
  }, [history, ex])

  const loaded = ex && ex.unit !== 'seconds' && ex.equipment !== 'bodyweight'
  return (
    <section className="panel chart-panel" aria-label="Strength trend">
      <h2 className="panel-title">Strength</h2>
      {!ex ? (
        <p className="coach-note">Do an exercise in two workouts to see its strength trend here.</p>
      ) : (
        <>
          <div className="pills scroll" role="group" aria-label="Exercise">
            {candidates.map((c) => (
              <button key={c.id} type="button" className="pill" aria-pressed={c.id === ex.id} onClick={() => setPicked(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
          <WeightChart
            key={ex.id}
            points={points}
            labels={
              loaded
                ? { unit: 'kg', dot: 'Session best (estimated 1-rep max)', line: 'Best so far', lineShort: 'best' }
                : { unit: ex.unit === 'seconds' ? 'sec' : 'reps', dot: 'Session best', line: 'Best so far', lineShort: 'best' }
            }
          />
        </>
      )}
    </section>
  )
}

function MusclesSection({ weekStart, now }: { weekStart: number; now: number }) {
  const [span, setSpan] = useState<1 | 4>(1)
  const week = useWeekVolume(weekStart, span)
  const thisWeek = startOfWeek(now)
  const period = span === 1 ? (weekStart === thisWeek ? 'this week' : 'that week') : 'a week, on average'
  return (
    <section className="muscles-section" aria-label="Muscles">
      <h2 className="section-title">Muscles</h2>
      <div className="segmented" role="group" aria-label="Time span">
        <button type="button" aria-pressed={span === 1} onClick={() => setSpan(1)}>
          Week
        </button>
        <button type="button" aria-pressed={span === 4} onClick={() => setSpan(4)}>
          4 weeks
        </button>
      </div>
      <BodyMap heat={week.heat} period={period} />
      <MuscleBars totals={week.muscles} regions={week.regions} />
      <p className="footnote">
        {span === 4 && 'Numbers are the average week across the 4 weeks. '}
        Shaded band: {WEEKLY_TARGET.min}–{WEEKLY_TARGET.max} sets a week. A set counts fully for the main muscle and half for
        helpers. Warm-ups don’t count. On the body map each part is compared with its share of the muscle’s target.
      </p>
    </section>
  )
}
