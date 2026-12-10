import { useState } from 'react'
import type { Exercise } from '../data/exercises'
import type { SetEntry } from '../db'
import { deleteSet, updateSet } from '../lib/workouts'
import { SetEditor } from './SetEditor'
import { SetRow } from './SetRow'

/** Logged sets with inline editing. */
export function SetList({ exercise, sets }: { exercise: Exercise | undefined; sets: SetEntry[] }) {
  const [editingId, setEditingId] = useState<number | null>(null)
  // Working sets are numbered 1, 2, 3…; warm-ups get no number.
  const numbers: (number | null)[] = []
  let working = 0
  for (const s of sets) numbers.push(s.warmup ? null : ++working)

  return (
    <div className="set-list">
      {sets.map((s, i) => {
        const number = numbers[i]
        if (s.id === editingId && exercise) {
          return (
            <SetEditor
              key={s.id}
              exercise={exercise}
              mode="edit"
              initial={{ weight: s.weight, reps: s.reps, warmup: s.warmup }}
              onSubmit={async (v) => {
                await updateSet(s.id, v)
                setEditingId(null)
              }}
              onDelete={async () => {
                await deleteSet(s.id)
                setEditingId(null)
              }}
              onCancel={() => setEditingId(null)}
            />
          )
        }
        return (
          <SetRow
            key={s.id}
            exercise={exercise}
            set={s}
            number={number}
            onTap={() => setEditingId(s.id)}
            onLongPress={() => void updateSet(s.id, { weight: s.weight, reps: s.reps, warmup: !s.warmup })}
          />
        )
      })}
    </div>
  )
}
