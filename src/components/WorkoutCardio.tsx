import { CARDIO_NAME, deleteCardio, formatMinutes, pace, useWorkoutCardio } from '../lib/cardio'

/** Cardio done as part of a workout (a treadmill finisher, a game after training). */
export function WorkoutCardio({ workoutUid, editable }: { workoutUid: string; editable: boolean }) {
  const list = useWorkoutCardio(workoutUid)
  if (!list?.length) return null
  return (
    <section className="ex-card workout-cardio" aria-label="Cardio">
      <h2 className="workout-cardio-title">Cardio</h2>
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
