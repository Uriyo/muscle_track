// Turns what you say into a logging command. Handles the common phrasings instantly and
// offline; anything it can't read goes to the AI coach as a fallback.
//
//   "bench 80 for 8"            → log 80 × 8 on bench press
//   "8 reps at 60"              → log 60 × 8 on the open exercise
//   "3 sets of 10 at 22.5"      → log three 22.5 × 10 sets
//   "warm up 40 for 10"         → log a warm-up set
//   "same again" / "repeat"     → log the suggested next set
//   "body weight 72.4"          → save today's weight

import type { Exercise } from '../data/exercises'

export interface ParsedCommand {
  intent: 'log_set' | 'log_weight'
  exerciseId?: string
  weightKg?: number
  reps?: number
  sets?: number
  warmup?: boolean
  bodyWeightKg?: number
  /** "same again": use the app's suggestion for the next set. */
  repeat?: boolean
}

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
}
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }

/** "twenty two and a half" → "22.5", "a hundred and ten" → "110", "seventy two point four" → "72.4" */
export function wordsToDigits(text: string): string {
  const tokens = text
    .toLowerCase()
    .replace(/[,!?]/g, ' ')
    .replace(/(\d)\s*(kgs?|kilos?|kilograms?)\b/g, '$1 kg')
    .replace(/\bhalf\b/g, ' half ')
    .split(/\s+/)
    .filter(Boolean)
  const out: string[] = []
  let num: number | null = null
  let decimals: string | null = null
  const flush = () => {
    if (num !== null) out.push(decimals !== null ? `${num}.${decimals}` : String(num))
    num = null
    decimals = null
  }
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]
    const prevIsNum = num !== null
    if (decimals !== null && (t in UNITS || /^\d$/.test(t))) {
      decimals += t in UNITS ? String(UNITS[t]) : t
      continue
    }
    if (t in UNITS || t in TENS) {
      const v = t in UNITS ? UNITS[t] : TENS[t]
      if (num !== null && num % 100 !== 0 && num % 10 === 0 && v < 10 && num >= 20) num += v
      else if (num !== null && num >= 100 && num % 100 === 0 && v < 100) num += v
      else {
        flush()
        num = v
      }
      continue
    }
    if ((t === 'hundred' || t === 'hundreds') && (num === null || num < 10)) {
      num = (num ?? 1) * 100
      continue
    }
    if (t === 'a' && (tokens[i + 1] === 'hundred' || tokens[i + 1] === 'half')) continue
    if (t === 'and' && prevIsNum && (tokens[i + 1] === 'a' || tokens[i + 1] === 'half' || tokens[i + 1] in UNITS || tokens[i + 1] in TENS)) continue
    if (t === 'half' && prevIsNum) {
      num = (num ?? 0) + 0.5
      continue
    }
    if (t === 'point' && prevIsNum) {
      decimals = ''
      continue
    }
    if (/^\d+(\.\d+)?$/.test(t) && decimals !== null) {
      decimals += t
      continue
    }
    flush()
    out.push(t)
  }
  flush()
  return out.join(' ').replace(/\b(kgs|kilos?|kilograms?)\b/g, 'kg')
}

const ALIASES: [RegExp, string][] = [
  [/\brdls?\b|romanian/, 'romanian-deadlift'],
  [/\bohp\b|overhead press|military press|shoulder press/, 'overhead-press'],
  [/\bpull ?downs?\b|lat pull/, 'lat-pulldown'],
  [/\bpull ?ups?\b|chin ?ups?/, 'pull-up'],
  [/\bincline\b/, 'incline-db-press'],
  [/\bbench\b/, 'bench-press'],
  [/\bdips?\b/, 'dips'],
  [/\bsquats?\b/, 'squat'],
  [/\bdeadlifts?\b/, 'deadlift'],
  [/\bhammer\b/, 'hammer-curl'],
  [/\bpush ?downs?\b/, 'triceps-pushdown'],
  [/\blaterals?\b|side raises?/, 'lateral-raise'],
  [/\breverse fl(y|ies)\b|rear delt/, 'reverse-fly'],
  [/\bhip thrusts?\b/, 'hip-thrust'],
  [/\bleg press\b/, 'leg-press'],
  [/\bleg curls?\b|hamstring curls?/, 'leg-curl'],
  [/\bseated calf\b/, 'seated-calf-raise'],
  [/\bcalf raises?\b|\bcalves\b/, 'standing-calf-raise'],
  [/\brows?\b/, 'cable-row'],
  [/\bcurls?\b/, 'barbell-curl'],
]

const STOP = new Set(['press', 'raise', 'the', 'a', 'on', 'with', 'and', 'of', 'set', 'sets', 'for', 'at', 'reps', 'rep', 'kg', 'one', 'arm'])

/**
 * Finds the exercise named in the phrase. Exercises in the current workout win; aliases
 * are checked against them first, then the whole library.
 */
export function matchExercise(text: string, inWorkout: Exercise[], all: Exercise[]): string | undefined {
  const words = new Set(text.split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w) && !/^\d/.test(w)))
  const score = (ex: Exercise) =>
    ex.name
      .toLowerCase()
      .split(/[\s-]+/)
      .filter((w) => !STOP.has(w))
      .filter((w) => words.has(w) || words.has(`${w}s`) || words.has(w.replace(/s$/, ''))).length

  for (const pool of [inWorkout, all]) {
    let best: Exercise | undefined
    let bestScore = 0
    for (const ex of pool) {
      const s = score(ex)
      if (s > bestScore) {
        best = ex
        bestScore = s
      }
    }
    // A name match in the workout beats an alias guess from the whole library.
    if (best && (pool === inWorkout || bestScore >= 2)) return best.id
    for (const [re, id] of ALIASES) {
      if (!re.test(text)) continue
      const hit = pool.find((e) => e.id === id) ?? (pool === inWorkout ? pool.find((e) => e.id.includes(id.split('-')[0])) : undefined)
      if (hit) return hit.id
    }
    if (best) return best.id
  }
  return undefined
}

const LB_TO_KG = 0.45359237
const NUM = String.raw`(\d+(?:\.\d+)?)`

export function parseVoice(transcript: string, inWorkout: Exercise[], all: Exercise[]): ParsedCommand | null {
  const raw = transcript.toLowerCase()
  const repeatAsked = /\b(same|again|repeat|another one|one more)\b/.test(raw)
  const text = wordsToDigits(raw.replace(/\b(another one|one more)\b/g, 'again'))
  const pounds = /\b(pounds?|lbs?)\b/.test(text)
  const toKg = (v: number) => (pounds ? Math.round((v * LB_TO_KG) / 0.25) * 0.25 : v)

  // Body weight
  const bw = text.match(new RegExp(String.raw`\b(?:weigh(?:ed|t|ing)?|body ?weight|scale)\b[^\d]*${NUM}`))
  if (bw && !/\bfor\b|\breps?\b|\bsets?\b/.test(text)) {
    return { intent: 'log_weight', bodyWeightKg: toKg(Number(bw[1])) }
  }

  const warmup = /\bwarm ?-?ups?\b|\bwarming\b/.test(text)
  const exerciseId = matchExercise(text, inWorkout, all)

  if (repeatAsked && !/\d/.test(text)) {
    return { intent: 'log_set', exerciseId, repeat: true, warmup: warmup || undefined }
  }

  let weight: number | undefined
  let reps: number | undefined
  let sets: number | undefined

  let m = text.match(new RegExp(String.raw`${NUM}\s*sets?\s*(?:of|x)\s*${NUM}(?:\s*reps?)?(?:\s*(?:at|with|@)\s*${NUM})?`))
  if (m) {
    sets = Number(m[1])
    reps = Number(m[2])
    if (m[3]) weight = Number(m[3])
  }
  if (!m) {
    m = text.match(new RegExp(String.raw`${NUM}\s*(?:kg|pounds?|lbs?)?\s*(?:for|x|times|by|into)\s*${NUM}`))
    if (m) {
      weight = Number(m[1])
      reps = Number(m[2])
    }
  }
  if (!m) {
    m = text.match(new RegExp(String.raw`${NUM}\s*(?:reps?|seconds?|secs?)\s*(?:at|with|@|of)\s*${NUM}`))
    if (m) {
      reps = Number(m[1])
      weight = Number(m[2])
    }
  }
  if (!m) {
    m = text.match(new RegExp(String.raw`${NUM}\s*(?:reps?|seconds?|secs?)\b`))
    if (m) reps = Number(m[1])
  }
  if (weight === undefined && reps !== undefined) {
    // "3 sets of 8 on the incline at 22.5": the weight can come after the exercise name.
    const at = text.match(new RegExp(String.raw`(?:\bat|\bwith|@)\s*${NUM}`)) ?? text.match(new RegExp(String.raw`${NUM}\s*(?:kg|pounds?|lbs?)\b`))
    if (at) weight = Number(at[1])
  }
  if (reps === undefined && weight === undefined) return null
  if (reps !== undefined && (reps <= 0 || reps > 300)) return null

  return {
    intent: 'log_set',
    exerciseId,
    weightKg: weight !== undefined ? toKg(weight) : undefined,
    reps,
    sets: sets && sets > 1 && sets <= 10 ? sets : undefined,
    warmup: warmup || undefined,
  }
}
