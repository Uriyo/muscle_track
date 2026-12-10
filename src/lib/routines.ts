import { useLiveQuery } from 'dexie-react-hooks'
import { resolvePlan } from '../../supabase/functions/_shared/plan.ts'
import type { PlanTemplate } from '../data/plans'
import { DAY_NAME_MAX, MAX_DAYS, STARTER_ROUTINES, newDayId, type Routine, type RoutineId, type RoutineItem } from '../data/routines'
import { db, type StoredRoutine } from '../db'
import { recordDeletion, requestSync } from './sync'

export type MyRoutine = Routine & { stored: boolean }

const planOf = (rows: StoredRoutine[]): MyRoutine[] => resolvePlan<RoutineItem>(rows, STARTER_ROUTINES)

/** Your split: the days in rotation order. */
export async function getPlan(): Promise<MyRoutine[]> {
  return planOf(await db.routines.toArray())
}

export async function getRoutine(id: RoutineId): Promise<MyRoutine | undefined> {
  return (await getPlan()).find((d) => d.id === id)
}

/** All days, in rotation order. */
export function useRoutines(): MyRoutine[] | undefined {
  return useLiveQuery(getPlan, [])
}

const same = (a: StoredRoutine | undefined, d: Routine, position: number) =>
  !!a && a.name === d.name && a.position === position && JSON.stringify(a.items) === JSON.stringify(d.items)

/**
 * Changes your plan. `change` gets the current days (read inside the transaction, so quick taps never undo each
 * other) and returns the new ones. Every day is stored with its name and place; days left out are deleted.
 */
export async function updatePlan(change: (days: Routine[]) => Routine[]): Promise<void> {
  await db.transaction('rw', db.routines, db.deletions, async () => {
    const rows = await db.routines.toArray()
    const next = change(planOf(rows).map(({ id, name, items }) => ({ id, name, items })))
    if (next.length === 0) throw new Error('A plan needs at least one day.')
    const byId = new Map(rows.map((r) => [r.id, r]))
    const keep = new Set(next.map((d) => d.id))
    for (const r of rows) {
      if (keep.has(r.id)) continue
      await recordDeletion('routines', r.id)
      await db.routines.delete(r.id)
    }
    // A delete still waiting to upload would otherwise remove a day you've just brought back.
    await db.deletions.filter((d) => d.table === 'routines' && keep.has(d.key)).delete()
    const now = Date.now()
    const changed = next.filter((d, i) => !same(byId.get(d.id), d, i)).map((d) => ({ ...d, position: next.indexOf(d), dirty: 1 as const, mtime: now }))
    if (changed.length) await db.routines.bulkPut(changed)
  })
  requestSync()
}

export const saveRoutine = (id: RoutineId, items: RoutineItem[]) => updatePlan((days) => days.map((d) => (d.id === id ? { ...d, items } : d)))

export function cleanDayName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, DAY_NAME_MAX)
}

export const renameDay = (id: RoutineId, name: string) => {
  const clean = cleanDayName(name)
  if (!clean) return Promise.resolve()
  return updatePlan((days) => days.map((d) => (d.id === id ? { ...d, name: clean } : d)))
}

export const moveDay = (id: RoutineId, by: -1 | 1) =>
  updatePlan((days) => {
    const i = days.findIndex((d) => d.id === id)
    const j = i + by
    if (i < 0 || j < 0 || j >= days.length) return days
    const next = [...days]
    ;[next[i], next[j]] = [next[j], next[i]]
    return next
  })

/** Adds an empty day at the end of your plan and returns its id. */
export async function addDay(): Promise<RoutineId> {
  const id = newDayId()
  await updatePlan((days) => {
    if (days.length >= MAX_DAYS) throw new Error(`A plan can have up to ${MAX_DAYS} days.`)
    const taken = new Set(days.map((d) => d.name.toLowerCase()))
    let n = days.length + 1
    while (taken.has(`day ${n}`)) n++
    return [...days, { id, name: `Day ${n}`, items: [] }]
  })
  return id
}

export const deleteDay = (id: RoutineId) => updatePlan((days) => days.filter((d) => d.id !== id))

/** Replaces your days with a template's. Your workout history stays as it is. */
export const applyTemplate = (t: PlanTemplate) => updatePlan(() => t.days.map((d) => ({ id: d.id, name: d.name, items: d.items.map((i) => ({ ...i })) })))

/** The routine target for an exercise in a workout (also when you swapped to the "or" choice). */
export function targetFor(items: RoutineItem[] | undefined, exerciseId: string): RoutineItem | undefined {
  return items?.find((i) => i.exerciseId === exerciseId) ?? items?.find((i) => i.alt === exerciseId)
}
