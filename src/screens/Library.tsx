import { Link, useSearchParams } from 'react-router'
import { ExerciseList } from './Exercises'
import { WorkoutList } from './History'

export function Library() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'exercises' ? 'exercises' : 'workouts'

  return (
    <div className="screen-pad library">
      <div className="screen-glow" style={{ ['--glow' as string]: '#24456b' }} />
      <div className="screen-title-row">
        <h1 className="screen-title">Your library</h1>
        {tab === 'exercises' && (
          <Link to="/exercises/new" className="secondary-btn small">
            New exercise
          </Link>
        )}
      </div>
      <div className="pills" role="group" aria-label="Show">
        <button type="button" className="pill" aria-pressed={tab === 'workouts'} onClick={() => setParams({}, { replace: true })}>
          Workouts
        </button>
        <button
          type="button"
          className="pill"
          aria-pressed={tab === 'exercises'}
          onClick={() => setParams({ tab: 'exercises' }, { replace: true })}
        >
          Exercises
        </button>
      </div>
      {tab === 'workouts' ? <WorkoutList /> : <ExerciseList />}
    </div>
  )
}
