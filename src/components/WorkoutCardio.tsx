import { GROUP_OF } from '../data/cardio'
import { CARDIO_NAME, deleteCardio, formatMinutes, pace, useWorkoutCardio } from '../lib/cardio'

/** Cardio or yoga done as part of a workout (a treadmill finisher, a stretch at the end). */
export function WorkoutCardio({ workoutUid, editable }: { workoutUid: string; editable: boolean }) {
  const list = useWorkoutCardio(workoutUid)
  if (!list?.length) return null
  const yoga = list.filter((c) => GROUP_OF[c.type] === 'yoga').length
  const title = yoga === list.length ? 'Yoga' : yoga ? 'Cardio and yoga' : 'Cardio'
  return (
    <section className="ex-card workout-cardio" aria-label={title}>
      <h2 className="workout-cardio-title">{title}</h2>
      <ul className="workout-cardio-list">
        {list.map((c) => {
          const p = pace(c.minutes, c.distanceKm)
          return (
            <li key={c.id}>
              <span>
                {CARDIO_NAME[c.type]}, <span className="num">{formatMinutes(c.minutes)}</span>
                {c.distanceKm ? (
                  <>
                    , <span className="num">{c.distanceKm}</span> km
                  </>
                ) : null}
                {p && (c.type === 'run' || c.type === 'walk') ? <span className="workout-cardio-pace"> ({p})</span> : null}
              </span>
              {editable && (
                <button type="button" className="icon-btn small" aria-label={`Delete ${CARDIO_NAME[c.type].toLowerCase()}`} onClick={() => void deleteCardio(c.id)}>
                  ×
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
