import type { Exercise } from '../data/exercises'

export function formatKg(kg: number): string {
  return Number.isInteger(kg) ? String(kg) : kg.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

/** "80", "BW", "BW+10" */
export function formatWeight(ex: Exercise | undefined, kg: number): string {
  if (ex?.equipment === 'bodyweight') return kg > 0 ? `BW+${formatKg(kg)}` : 'BW'
  return formatKg(kg)
}

/** "80 × 8", "BW × 12", "BW × 45s" */
export function formatSet(ex: Exercise | undefined, weight: number, reps: number): string {
  const amount = ex?.unit === 'seconds' ? `${reps}s` : String(reps)
  return `${formatWeight(ex, weight)} × ${amount}`
}

/** Set counts can be fractional (helper muscles count half). */
export function formatSetCount(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}
