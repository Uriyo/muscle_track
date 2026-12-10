// Your training split, worked out from the stored days. Pure; shared by the app (src/lib/routines.ts) and the
// `push` Edge Function (what the workout reminder says is up next).
//
// Until you change anything, your plan is the starter plan in code and nothing is stored. Your first change to the
// plan (a day's exercises, a name, the order, a new or deleted day, a template) stores every day with its name and
// position, and from then on the stored days are the plan. Rows without a name come from the first version of
// routines, which only stored the edited exercises of a starter day: those are merged into the starter plan.

export interface PlanRow<I> {
  id: string
  name?: string | null
  position?: number | null
  items: I[]
}

export interface PlanDay<I> {
  id: string
  name: string
  items: I[]
}

export type ResolvedDay<I> = PlanDay<I> & { stored: boolean }

export function resolvePlan<I>(rows: readonly PlanRow<I>[], starter: readonly PlanDay<I>[]): ResolvedDay<I>[] {
  const starterAt = (id: string) => {
    const i = starter.findIndex((s) => s.id === id)
    return i < 0 ? 1e6 : i
  }
  if (!rows.some((r) => r.name)) {
    const byId = new Map(rows.map((r) => [r.id, r]))
    return starter.map((s) => {
      const r = byId.get(s.id)
      return r ? { id: s.id, name: s.name, items: r.items, stored: true } : { id: s.id, name: s.name, items: s.items, stored: false }
    })
  }
  return [...rows]
    .sort((a, b) => (a.position ?? starterAt(a.id)) - (b.position ?? starterAt(b.id)) || a.id.localeCompare(b.id))
    .map((r) => ({ id: r.id, name: r.name || starter.find((s) => s.id === r.id)?.name || 'Day', items: r.items, stored: true }))
}

/** "Push day", "Chest day"; names of more than one word stay as they are ("Upper A", "Day 1", "Full body"). */
export function dayLabel(name: string): string {
  const n = name.trim()
  return /\s/.test(n) || /day$/i.test(n) ? n : `${n} day`
}

/** The day after the last one you finished, in your plan's order (the first day if none, or if that day is gone). */
export function dayAfter<D extends { id: string }>(plan: readonly D[], lastFinished: string | null | undefined): D | undefined {
  if (plan.length === 0) return undefined
  const i = lastFinished ? plan.findIndex((d) => d.id === lastFinished) : -1
  return plan[(i + 1) % plan.length]
}
