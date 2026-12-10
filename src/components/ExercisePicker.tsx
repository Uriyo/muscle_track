import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import type { Exercise } from '../data/exercises'
import { MUSCLES, MUSCLE_BY_ID, REGION_BY_ID, muscleOf } from '../data/muscles'
import { useExerciseMap } from '../hooks/useData'
import { recentExerciseIds } from '../lib/workouts'
import { ExerciseThumb } from './FormDemo'

interface Props {
  excludeIds: string[]
  onPick: (exerciseId: string) => void
  onClose: () => void
}

function matches(ex: Exercise, q: string): boolean {
  if (!q) return true
  const hay = [ex.name, ...ex.primary.map((r) => `${REGION_BY_ID.get(r)?.name} ${MUSCLE_BY_ID.get(muscleOf(r))?.name}`)]
    .join(' ')
    .toLowerCase()
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((word) => hay.includes(word))
}

export function ExercisePicker({ excludeIds, onPick, onClose }: Props) {
  const exercises = useExerciseMap()
  const recent = useLiveQuery(() => recentExerciseIds(), [], [] as string[])
  const [query, setQuery] = useState('')

  const available = useMemo(
    () => [...exercises.values()].filter((e) => !excludeIds.includes(e.id) && matches(e, query.trim())),
    [exercises, excludeIds, query],
  )
  const recentList = query ? [] : recent.map((id) => available.find((e) => e.id === id)).filter((e) => !!e).slice(0, 8)

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Add exercise">
      <div className="sheet-head">
        <input
          className="search"
          type="search"
          placeholder="Search exercises or muscles"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="button" className="text-btn" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="sheet-body">
        {recentList.length > 0 && (
          <section>
            <h3 className="group-title">Recent</h3>
            {recentList.map((e) => (
              <PickRow key={e.id} ex={e} onPick={onPick} />
            ))}
          </section>
        )}

        {MUSCLES.map((m) => {
          const list = available.filter((e) => muscleOf(e.primary[0]) === m.id)
          if (list.length === 0) return null
          return (
            <section key={m.id}>
              <h3 className="group-title">{m.name}</h3>
              {list.map((e) => (
                <PickRow key={e.id} ex={e} onPick={onPick} />
              ))}
            </section>
          )
        })}

        {available.length === 0 && <p className="empty">No exercise matches “{query}”.</p>}

        <Link className="secondary-btn block" to="/exercises/new?add=1">
          Create a new exercise
        </Link>
      </div>
    </div>
  )
}

function PickRow({ ex, onPick }: { ex: Exercise; onPick: (id: string) => void }) {
  return (
    <button type="button" className="pick-row" onClick={() => onPick(ex.id)}>
      <ExerciseThumb exercise={ex} />
      <span className="pick-row-text">
        <span className="pick-row-name">{ex.name}</span>
        <span className="pick-row-meta">{ex.primary.map((r) => REGION_BY_ID.get(r)?.name).join(', ')}</span>
      </span>
    </button>
  )
}
