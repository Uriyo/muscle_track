// The daily protein target. Pure, so Wrapped and the tests can use it without the database.

export const DEFAULT_G_PER_KG = 1.8
/** Used until you've logged a body weight. */
export const FALLBACK_TARGET = 120

/** Daily protein target in grams, rounded to 5 g. */
export function proteinTarget(bodyWeightKg: number | undefined, gramsPerKg = DEFAULT_G_PER_KG): number {
  if (!bodyWeightKg) return FALLBACK_TARGET
  return Math.round((bodyWeightKg * gramsPerKg) / 5) * 5
}
