import type { RegionId } from './muscles'

export type Equipment = 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight'
export type SetUnit = 'reps' | 'seconds'

export interface Exercise {
  id: string
  name: string
  equipment: Equipment
  /** Counts as 1 set for each muscle listed here. */
  primary: RegionId[]
  /** Counts as half a set for each muscle listed here (unless already primary). */
  secondary: RegionId[]
  restSec: number
  unit: SetUnit
  custom?: boolean
  /** Custom exercises only: 1 = not uploaded yet. */
  dirty?: 0 | 1
}

const BIG = 150
const SMALL = 90

function ex(
  id: string,
  name: string,
  equipment: Equipment,
  primary: RegionId[],
  secondary: RegionId[] = [],
  restSec = SMALL,
  unit: SetUnit = 'reps',
): Exercise {
  return { id, name, equipment, primary, secondary, restSec, unit }
}

export const BUILTIN_EXERCISES: Exercise[] = [
  // Shoulders
  ex('overhead-press', 'Overhead press', 'barbell', ['shoulders.front'], ['shoulders.side', 'triceps.lateral'], BIG),
  ex('db-shoulder-press', 'Dumbbell shoulder press', 'dumbbell', ['shoulders.front'], ['shoulders.side', 'triceps.lateral'], BIG),
  ex('seated-overhead-press', 'Seated overhead press', 'barbell', ['shoulders.front'], ['shoulders.side', 'triceps.lateral'], BIG),
  ex('lateral-raise', 'Lateral raise', 'dumbbell', ['shoulders.side']),
  ex('cable-lateral-raise', 'Cable lateral raise', 'cable', ['shoulders.side']),
  ex('reverse-fly', 'Reverse fly', 'dumbbell', ['shoulders.rear'], ['back.mid']),
  ex('face-pull', 'Face pull', 'cable', ['shoulders.rear'], ['back.mid', 'back.traps']),

  // Chest
  ex('bench-press', 'Bench press', 'barbell', ['chest.mid'], ['shoulders.front', 'triceps.lateral'], BIG),
  ex('db-bench-press', 'Dumbbell bench press', 'dumbbell', ['chest.mid'], ['shoulders.front', 'triceps.lateral'], BIG),
  ex('incline-bench-press', 'Incline bench press', 'barbell', ['chest.upper'], ['shoulders.front', 'triceps.lateral'], BIG),
  ex('incline-db-press', 'Incline dumbbell press', 'dumbbell', ['chest.upper'], ['shoulders.front', 'triceps.lateral'], BIG),
  ex('dips', 'Dips', 'bodyweight', ['chest.lower'], ['triceps.lateral', 'shoulders.front'], BIG),
  ex('push-up', 'Push-up', 'bodyweight', ['chest.mid'], ['triceps.lateral', 'shoulders.front']),
  ex('cable-fly', 'Cable fly', 'cable', ['chest.mid']),

  // Back
  ex('pull-up', 'Pull-up', 'bodyweight', ['back.lats'], ['biceps.curl', 'back.mid'], BIG),
  ex('lat-pulldown', 'Lat pull-down', 'cable', ['back.lats'], ['biceps.curl', 'back.mid'], BIG),
  ex('barbell-row', 'Barbell row', 'barbell', ['back.mid'], ['back.lats', 'shoulders.rear', 'biceps.curl', 'back.lower'], BIG),
  ex('cable-row', 'Seated cable row', 'cable', ['back.mid'], ['back.lats', 'shoulders.rear', 'biceps.curl'], BIG),
  ex('db-row', 'One-arm dumbbell row', 'dumbbell', ['back.mid'], ['back.lats', 'biceps.curl']),
  ex('chest-supported-row', 'Chest-supported row', 'dumbbell', ['back.mid'], ['back.lats', 'shoulders.rear', 'biceps.curl']),
  ex('straight-arm-pulldown', 'Straight-arm pulldown', 'cable', ['back.lats'], ['triceps.long']),
  ex('shrug', 'Shrug', 'dumbbell', ['back.traps'], ['forearms.flexors']),
  ex('deadlift', 'Deadlift', 'barbell', ['back.lower', 'glutes', 'hamstrings.hinge'], ['quads', 'back.traps', 'forearms.flexors'], 180),
  ex('back-extension', 'Back extension', 'bodyweight', ['back.lower'], ['glutes', 'hamstrings.hinge']),

  // Biceps
  ex('barbell-curl', 'Barbell curl', 'barbell', ['biceps.curl']),
  ex('db-curl', 'Dumbbell curl', 'dumbbell', ['biceps.curl']),
  ex('hammer-curl', 'Hammer curl', 'dumbbell', ['biceps.brachialis'], ['forearms.extensors']),
  ex('incline-db-curl', 'Incline dumbbell curl', 'dumbbell', ['biceps.curl']),

  // Triceps
  ex('triceps-pushdown', 'Triceps pushdown', 'cable', ['triceps.lateral']),
  ex('overhead-triceps-extension', 'Overhead triceps extension', 'cable', ['triceps.long']),
  ex('skull-crusher', 'Skull crusher', 'barbell', ['triceps.lateral'], ['triceps.long']),
  ex('close-grip-bench', 'Close-grip bench press', 'barbell', ['triceps.lateral'], ['chest.mid', 'shoulders.front'], BIG),

  // Forearms
  ex('wrist-curl', 'Wrist curl', 'dumbbell', ['forearms.flexors'], [], 60),
  ex('reverse-curl', 'Reverse curl', 'barbell', ['forearms.extensors'], ['biceps.brachialis'], 60),
  ex('reverse-wrist-curl', 'Reverse wrist curl', 'dumbbell', ['forearms.extensors'], [], 60),

  // Abs
  ex('crunch', 'Crunch', 'bodyweight', ['abs.rectus'], [], 60),
  ex('cable-crunch', 'Cable crunch', 'cable', ['abs.rectus'], [], 60),
  ex('hanging-leg-raise', 'Hanging leg raise', 'bodyweight', ['abs.rectus'], ['forearms.flexors'], 60),
  ex('plank', 'Plank', 'bodyweight', ['abs.deep'], ['abs.rectus'], 60, 'seconds'),
  ex('side-plank', 'Side plank', 'bodyweight', ['abs.obliques'], ['abs.deep'], 60, 'seconds'),

  // Glutes
  ex('hip-thrust', 'Hip thrust', 'barbell', ['glutes'], ['hamstrings.hinge'], BIG),
  ex('lunge', 'Walking lunge', 'dumbbell', ['quads', 'glutes'], ['hamstrings.hinge']),
  ex('bulgarian-split-squat', 'Bulgarian split squat', 'dumbbell', ['quads', 'glutes']),

  // Quads
  ex('squat', 'Squat', 'barbell', ['quads', 'glutes'], ['back.lower', 'abs.deep'], 180),
  ex('leg-press', 'Leg press', 'machine', ['quads'], ['glutes'], BIG),
  ex('leg-extension', 'Leg extension', 'machine', ['quads']),

  // Hamstrings
  ex('romanian-deadlift', 'Romanian deadlift', 'barbell', ['hamstrings.hinge', 'glutes'], ['back.lower', 'forearms.flexors'], BIG),
  ex('leg-curl', 'Leg curl', 'machine', ['hamstrings.curl']),

  // Calves
  ex('standing-calf-raise', 'Standing calf raise', 'machine', ['calves.gastroc'], [], 60),
  ex('seated-calf-raise', 'Seated calf raise', 'machine', ['calves.soleus'], [], 60),
]

export const WEIGHT_STEP_KG = 2.5
export const SECONDS_STEP = 5
