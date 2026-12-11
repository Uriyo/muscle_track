import { Link, useSearchParams } from 'react-router'
import { ExerciseList } from './Exercises'
import { WorkoutList } from './History'
import { RoutineList } from './Routines'
import { YogaLibrary } from './Yoga'

export function Library() {
  const [params, setParams] = useSearchParams()
  const asked = params.get('tab')
  const tab = asked === 'exercises' || asked === 'routines' || asked === 'yoga' ? asked : 'workouts'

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
        {tab === 'yoga' && (
          <Link to="/yoga/new" className="secondary-btn small">
            New flow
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
          aria-pressed={tab === 'routines'}
          onClick={() => setParams({ tab: 'routines' }, { replace: true })}
        >
          Plan
        </button>
        <button
          type="button"
          className="pill"
          aria-pressed={tab === 'exercises'}
          onClick={() => setParams({ tab: 'exercises' }, { replace: true })}
        >
          Exercises
        </button>
        <button type="button" className="pill" aria-pressed={tab === 'yoga'} onClick={() => setParams({ tab: 'yoga' }, { replace: true })}>
          Yoga
        </button>
      </div>
      {tab === 'workouts' ? <WorkoutList /> : tab === 'routines' ? <RoutineList /> : tab === 'yoga' ? <YogaLibrary /> : <ExerciseList />}
    </div>
  )
}
