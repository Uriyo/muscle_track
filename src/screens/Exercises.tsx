import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { ExerciseThumb } from '../components/FormDemo'
import { Chevron, FormPanel } from '../components/FormGuide'
import { hasDemo } from '../data/demos'
import { MUSCLES, REGION_BY_ID, muscleOf } from '../data/muscles'
import { db } from '../db'
import { useExerciseMap } from '../hooks/useData'
import { recordDeletion, requestSync } from '../lib/sync'

/** Exercise library grouped by muscle, with search. */
export function ExerciseList() {
  const exercises = useExerciseMap()
  const used = useLiveQuery(async () => new Set((await db.sets.orderBy('exerciseId').uniqueKeys()) as string[]), [])
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const q = query.trim().toLowerCase()
  const list = [...exercises.values()].filter((e) => !q || e.name.toLowerCase().includes(q))

  const remove = async (id: string, name: string) => {
    if (!window.confirm(`Delete “${name}”?`)) return
    await db.transaction('rw', db.exercises, db.deletions, async () => {
      await recordDeletion('custom_exercises', id)
      await db.exercises.delete(id)
    })
    requestSync()
  }

  return (
    <div>
      <input className="search" type="search" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />

      {MUSCLES.map((m) => {
        const group = list.filter((e) => muscleOf(e.primary[0]) === m.id)
        if (group.length === 0) return null
        return (
          <section key={m.id}>
            <h2 className="group-title">{m.name}</h2>
            <ul className="exercise-list">
              {group.map((e) => {
                const open = openId === e.id
                const details = (
                  <>
                    <ExerciseThumb exercise={e} />
                    <span className="exercise-row-name">{e.name}</span>
                    <span className="exercise-row-meta">
                      {e.primary.map((r) => REGION_BY_ID.get(r)?.name).join(', ')}
                      {e.secondary.length > 0 && <> (helps: {e.secondary.map((r) => REGION_BY_ID.get(r)?.name).join(', ')})</>}
                    </span>
                  </>
                )
                return (
                  <li key={e.id} className="exercise-row">
                    {hasDemo(e.id) ? (
                      <button
                        type="button"
                        className="exercise-row-main"
                        aria-expanded={open}
                        aria-controls={`form-${e.id}`}
                        onClick={() => setOpenId(open ? null : e.id)}
                      >
                        {details}
                        <Chevron open={open} />
                      </button>
                    ) : (
                      <div className="exercise-row-main">{details}</div>
                    )}
                    {e.custom && !used?.has(e.id) && (
                      <button type="button" className="text-btn danger" onClick={() => void remove(e.id, e.name)}>
                        Delete
                      </button>
                    )}
                    {open && <FormPanel exercise={e} id={`form-${e.id}`} />}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
