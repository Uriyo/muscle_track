import type { Exercise } from '../data/exercises'
import { db } from '../db'
import type { VoiceCommand } from './coach'
import { formatKg, formatSet } from './format'
import { firstTimeDefaults, suggestNextSet } from './suggest'
import type { ParsedCommand } from './voice'
import { dayKey } from './weight'
import { deleteWeight, saveWeight } from './weightLog'
import {
  addExerciseToWorkout,
  deleteSet,
  deleteWorkout,
  getActiveWorkout,
  logSet,
  previousSessionSets,
  removeExerciseFromWorkout,
  startWorkout,
} from './workouts'

export interface VoiceResult {
  ok: boolean
  message: string
  undo?: () => Promise<void>
}

/** Converts the coach's answer, dropping exercise ids it made up. */
export function fromCoach(c: VoiceCommand, exercises: Map<string, Exercise>): ParsedCommand | null {
  if (c.intent === 'log_weight' && c.bodyWeightKg) return { intent: 'log_weight', bodyWeightKg: c.bodyWeightKg }
  if (c.intent !== 'log_set') return null
  if (c.reps === undefined && c.weightKg === undefined) return null
  return {
    intent: 'log_set',
    exerciseId: c.exerciseId && exercises.has(c.exerciseId) ? c.exerciseId : undefined,
    weightKg: c.weightKg,
    reps: c.reps,
    sets: c.sets && c.sets > 1 && c.sets <= 10 ? Math.round(c.sets) : undefined,
    warmup: c.warmup || undefined,
  }
}

interface Options {
  exercises: Map<string, Exercise>
  /** The exercise open on the workout screen. */
  focusExerciseId?: string
  startRest?: (seconds: number, label: string, context?: { workoutId: number; exerciseId: string }) => void
}

export async function runVoiceCommand(cmd: ParsedCommand, { exercises, focusExerciseId, startRest }: Options): Promise<VoiceResult> {
  if (cmd.intent === 'log_weight') {
    const kg = Math.round((cmd.bodyWeightKg ?? 0) * 10) / 10
    if (kg < 20 || kg > 400) return { ok: false, message: `${kg} kg doesn’t look like a body weight.` }
    const today = dayKey(Date.now())
    const before = await db.weights.where('day').equals(today).first()
    await saveWeight(today, kg)
    return {
      ok: true,
      message: `Saved today’s weight: ${formatKg(kg)} kg`,
      undo: async () => {
        if (before) await saveWeight(today, before.kg)
        else {
          const added = await db.weights.where('day').equals(today).first()
          if (added) await deleteWeight(added.id)
        }
      },
    }
  }

  let workout = await getActiveWorkout()
  const started = !workout
  if (!workout) workout = await db.workouts.get(await startWorkout())
  if (!workout) return { ok: false, message: 'Couldn’t start a workout.' }
  const workoutId = workout.id

  const sets = await db.sets.where({ workoutId }).sortBy('at')
  const exerciseId = cmd.exerciseId ?? focusExerciseId ?? sets.at(-1)?.exerciseId
  const ex = exerciseId ? exercises.get(exerciseId) : undefined
  if (!ex) {
    if (started) await deleteWorkout(workoutId)
    return { ok: false, message: 'Say the exercise too, like “bench 80 for 8”.' }
  }

  const wasInWorkout = workout.exerciseIds.includes(ex.id)
  await addExerciseToWorkout(workoutId, ex.id)
  const current = sets.filter((s) => s.exerciseId === ex.id)
  const previous = await previousSessionSets(ex.id, workoutId)
  const suggestion = suggestNextSet(current, previous?.sets ?? [], firstTimeDefaults(ex))
  const values = {
    weight: cmd.weightKg ?? suggestion.weight,
    reps: cmd.reps ?? suggestion.reps,
    warmup: cmd.warmup ?? (cmd.repeat ? suggestion.warmup : false),
  }
  const count = cmd.sets ?? 1
  const ids: number[] = []
  for (let i = 0; i < count; i++) ids.push(await logSet(workoutId, ex.id, values))
  startRest?.(values.warmup ? 60 : ex.restSec, ex.name, { workoutId, exerciseId: ex.id })

  const what = `${ex.name} ${formatSet(ex, values.weight, values.reps)}${count > 1 ? `, ${count} sets` : ''}${values.warmup ? ' (warm-up)' : ''}`
  return {
    ok: true,
    message: `Logged ${what}${started ? '. Started a workout for it.' : ''}`,
    undo: async () => {
      for (const id of ids) await deleteSet(id)
      if (started) await deleteWorkout(workoutId)
      else if (!wasInWorkout) await removeExerciseFromWorkout(workoutId, ex.id)
    },
  }
}
