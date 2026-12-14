import { useMemo } from 'react'
import { Link } from 'react-router'
import { ExerciseThumb } from '../components/FormDemo'
import { useExerciseMap } from '../hooks/useData'
import { useHistory } from '../hooks/useHistory'
import { allTimeRecords, type Records as RecordsData } from '../lib/records'
import { formatDay } from '../lib/time'
import '../styles/insights.css'

const date = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const weekOf = (t: number) => `week of ${new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
const monthOf = (t: number) => new Date(t).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
const n = (x: number) => x.toLocaleString('en-US')

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rec-stat">
      <dd className="num">{value}</dd>
      <dt>{label}</dt>
    </div>
  )
}

function Row({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <li className="rec-row">
      <span className="rec-row-text">
        <span className="lib-name">{title}</span>
        <span className="lib-meta">{detail}</span>
      </span>
      <span className="rec-row-value num">{value}</span>
    </li>
  )
}

/** /records: lifetime totals, best set on every exercise, biggest weeks and runs. */
export function Records() {
  const history = useHistory()
  const exercises = useExerciseMap()
  const r: RecordsData | undefined = useMemo(() => (history ? allTimeRecords({ ...history, exercises }) : undefined), [history, exercises])

  return (
    <div className="screen-pad records">
      <div className="screen-glow" style={{ ['--glow' as string]: '#6b4a12' }} />
      <Link to="/summary" className="back-link">
        Back
      </Link>
      <h1 className="screen-title">Your records</h1>
      {!r ? null : r.totals.workouts === 0 ? (
        <p className="empty">Finish a workout and your records start here.</p>
      ) : (
        <>
          <p className="lib-note">Since {date(r.since!)}{r.totals.like ? `. You've lifted about as much as ${r.totals.like}.` : '.'}</p>
          <dl className="rec-stats">
            <Stat value={n(r.totals.workouts)} label={r.totals.workouts === 1 ? 'workout' : 'workouts'} />
            <Stat value={n(r.totals.sets)} label="working sets" />
            <Stat value={n(r.totals.tonnes)} label="tonnes lifted" />
            <Stat value={n(r.totals.hours)} label="hours trained" />
          </dl>

          <h2 className="group-title">Biggest and longest</h2>
          <ul className="panel list rec-list">
            {r.bestWeek && <Row title="Biggest week" value={`${r.bestWeek.sets} sets`} detail={weekOf(r.bestWeek.start)} />}
            {r.bestMonth && <Row title="Most workouts in a month" value={String(r.bestMonth.workouts)} detail={monthOf(r.bestMonth.start)} />}
            {r.longestStreak >= 2 && <Row title="Longest streak" value={`${r.longestStreak} weeks`} detail="In a row with 3 or more workouts" />}
            {r.heaviestSession && <Row title="Heaviest session" value={`${n(r.heaviestSession.kg)} kg`} detail={formatDay(r.heaviestSession.at)} />}
            {r.longestSession && <Row title="Longest session" value={`${r.longestSession.minutes} min`} detail={formatDay(r.longestSession.at)} />}
            {r.longestRun && <Row title="Longest run" value={`${r.longestRun.km} km`} detail={formatDay(r.longestRun.at)} />}
            {r.fastestPace && <Row title="Fastest run pace" value={`${clock(r.fastestPace.secPerKm)} /km`} detail={`${r.fastestPace.km} km, ${formatDay(r.fastestPace.at)}`} />}
            {r.mostActiveWeek && <Row title="Most cardio in a week" value={`${r.mostActiveWeek.minutes} min`} detail={weekOf(r.mostActiveWeek.start)} />}
            {r.yoga?.bestWeek && <Row title="Most yoga in a week" value={`${r.yoga.bestWeek.minutes} min`} detail={`${weekOf(r.yoga.bestWeek.start)}; ${n(r.yoga.minutes)} min in all`} />}
          </ul>

          <h2 className="group-title">Best set on every exercise</h2>
          <p className="lib-note">Most-trained first. The estimated one-rep max lets you compare sets of different reps.</p>
          <ul className="panel list rec-lifts">
            {r.lifts.map((l) => {
              const ex = exercises.get(l.exerciseId)
              return (
                <li key={l.exerciseId} className="rec-lift">
                  {ex ? <ExerciseThumb exercise={ex} size={40} /> : <span className="ex-thumb" style={{ width: 40, height: 40 }} />}
                  <span className="rec-row-text">
                    <span className="lib-name">{l.name}</span>
                    <span className="lib-meta">
                      {formatDay(l.at)}, {l.sessions} {l.sessions === 1 ? 'session' : 'sessions'}
                      {l.estMaxKg ? `, est. max ${l.estMaxKg} kg` : ''}
                    </span>
                  </span>
                  <span className="rec-row-value num">{l.set}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
