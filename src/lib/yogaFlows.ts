// Yoga flows: the built-in ones plus your own (stored on the phone and synced), and logging a flow you did.

import { useLiveQuery } from 'dexie-react-hooks'
import { db, newUid, type StoredFlow } from '../db'
import { BUILTIN_FLOWS, cleanFlowName, cleanSteps, isFlowStyle, type FlowStep, type YogaFlow } from '../data/yoga'
import { logCardio } from './cardio'
import { recordDeletion, requestSync } from './sync'

const BUILTIN = new Map(BUILTIN_FLOWS.map((f) => [f.id, f]))

const toFlow = (f: StoredFlow): YogaFlow => ({ id: f.id, name: f.name, blurb: '', style: f.style, steps: f.steps, custom: true })

/** Your flows (newest first), then the built-in ones. `undefined` while loading. */
export function useFlows(): { mine: YogaFlow[]; builtin: YogaFlow[] } | undefined {
  const mine = useLiveQuery(async () => (await db.flows.toArray()).sort((a, b) => b.createdAt - a.createdAt).map(toFlow), [])
  return mine && { mine, builtin: BUILTIN_FLOWS }
}

/** A flow by id: built-in or yours. `null` if there's no such flow, `undefined` while loading. */
export function useFlow(id: string | undefined): YogaFlow | null | undefined {
  return useLiveQuery(async () => {
    if (!id) return null
    const builtin = BUILTIN.get(id)
    if (builtin) return builtin
    const mine = await db.flows.get(id)
    return mine ? toFlow(mine) : null
  }, [id])
}

export interface FlowDraft {
  name: string
  style: string
  steps: FlowStep[]
}

/** Saves one of your flows (a new one without `id`). Returns its id. */
export async function saveFlow(draft: FlowDraft, id?: string): Promise<string> {
  const name = cleanFlowName(draft.name)
  const steps = cleanSteps(draft.steps)
  if (!name) throw new Error('Give your flow a name.')
  if (!steps.length) throw new Error('Add at least one pose.')
  const now = Date.now()
  const existing = id ? await db.flows.get(id) : undefined
  const flow: StoredFlow = {
    id: existing?.id ?? newUid(),
    name,
    style: isFlowStyle(draft.style) ? draft.style : 'yoga',
    steps,
    createdAt: existing?.createdAt ?? now,
    dirty: 1,
    mtime: now,
  }
  await db.flows.put(flow)
  requestSync()
  return flow.id
}

export async function deleteFlow(id: string): Promise<void> {
  await db.transaction('rw', db.flows, db.deletions, async () => {
    await db.flows.delete(id)
    await recordDeletion('yoga_flows', id)
  })
  requestSync()
}

/** A copy of any flow as a new one of yours, to change as you like. */
export function copyOf(flow: YogaFlow): FlowDraft {
  return { name: cleanFlowName(`${flow.name} (my version)`), style: flow.style, steps: flow.steps.map((s) => ({ ...s })) }
}

/** Logs a flow you did (or part of it) as a yoga session. Returns the session's id. */
export function logFlow(flow: Pick<YogaFlow, 'name' | 'style'>, startedAt: number, seconds: number): Promise<number> {
  return logCardio({ type: flow.style, minutes: Math.max(1, Math.round(seconds / 60)), at: startedAt, title: flow.name })
}
