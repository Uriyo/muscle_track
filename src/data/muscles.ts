// The 11 muscle groups and the parts of each that need different exercises.

export type MuscleId =
  | 'shoulders'
  | 'chest'
  | 'back'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves'

export type RegionId =
  | 'shoulders.front'
  | 'shoulders.side'
  | 'shoulders.rear'
  | 'chest.upper'
  | 'chest.mid'
  | 'chest.lower'
  | 'back.lats'
  | 'back.mid'
  | 'back.traps'
  | 'back.lower'
  | 'biceps.curl'
  | 'biceps.brachialis'
  | 'triceps.long'
  | 'triceps.lateral'
  | 'forearms.flexors'
  | 'forearms.extensors'
  | 'abs.rectus'
  | 'abs.obliques'
  | 'abs.deep'
  | 'glutes'
  | 'quads'
  | 'hamstrings.curl'
  | 'hamstrings.hinge'
  | 'calves.gastroc'
  | 'calves.soleus'

export interface Region {
  id: RegionId
  name: string
  hint: string
}

export interface Muscle {
  id: MuscleId
  name: string
  regions: Region[]
}

export const MUSCLES: Muscle[] = [
  {
    id: 'shoulders',
    name: 'Shoulders',
    regions: [
      { id: 'shoulders.front', name: 'Front delt', hint: 'Presses already cover it' },
      { id: 'shoulders.side', name: 'Side delt', hint: 'Lateral raises, for width' },
      { id: 'shoulders.rear', name: 'Rear delt', hint: 'Reverse flies, the one people forget' },
    ],
  },
  {
    id: 'chest',
    name: 'Chest',
    regions: [
      { id: 'chest.upper', name: 'Upper chest', hint: 'Incline presses' },
      { id: 'chest.mid', name: 'Mid chest', hint: 'Flat presses' },
      { id: 'chest.lower', name: 'Lower chest', hint: 'Dips' },
    ],
  },
  {
    id: 'back',
    name: 'Back',
    regions: [
      { id: 'back.lats', name: 'Lats (width)', hint: 'Pull-ups and pull-downs' },
      { id: 'back.mid', name: 'Mid-back (thickness)', hint: 'Rows' },
      { id: 'back.traps', name: 'Traps', hint: 'Shrugs, rows, deadlifts' },
      { id: 'back.lower', name: 'Lower back', hint: 'Deadlifts, back extensions' },
    ],
  },
  {
    id: 'biceps',
    name: 'Biceps',
    regions: [
      { id: 'biceps.curl', name: 'Biceps (palms up)', hint: 'Regular curls' },
      { id: 'biceps.brachialis', name: 'Brachialis', hint: 'Hammer curls, for thicker arms' },
    ],
  },
  {
    id: 'triceps',
    name: 'Triceps',
    regions: [
      { id: 'triceps.long', name: 'Long head', hint: 'Overhead extensions only' },
      { id: 'triceps.lateral', name: 'Lateral and medial heads', hint: 'Pushdowns, presses, dips' },
    ],
  },
  {
    id: 'forearms',
    name: 'Forearms',
    regions: [
      { id: 'forearms.flexors', name: 'Flexors (inside)', hint: 'Wrist curls' },
      { id: 'forearms.extensors', name: 'Extensors (outside)', hint: 'Reverse curls' },
    ],
  },
  {
    id: 'abs',
    name: 'Abs',
    regions: [
      { id: 'abs.rectus', name: 'Six-pack', hint: 'Crunches, leg raises' },
      { id: 'abs.obliques', name: 'Obliques', hint: 'Side planks, twists' },
      { id: 'abs.deep', name: 'Deep core', hint: 'Planks' },
    ],
  },
  { id: 'glutes', name: 'Glutes', regions: [{ id: 'glutes', name: 'Glutes', hint: 'Squats, hip thrusts' }] },
  { id: 'quads', name: 'Quads', regions: [{ id: 'quads', name: 'Quads', hint: 'Deep squats, leg press' }] },
  {
    id: 'hamstrings',
    name: 'Hamstrings',
    regions: [
      { id: 'hamstrings.curl', name: 'Knee bend', hint: 'Leg curls' },
      { id: 'hamstrings.hinge', name: 'Hip hinge', hint: 'Romanian deadlifts' },
    ],
  },
  {
    id: 'calves',
    name: 'Calves',
    regions: [
      { id: 'calves.gastroc', name: 'Gastrocnemius', hint: 'Standing calf raises' },
      { id: 'calves.soleus', name: 'Soleus', hint: 'Seated calf raises' },
    ],
  },
]

export const muscleOf = (region: RegionId): MuscleId => region.split('.')[0] as MuscleId

export const REGION_BY_ID = new Map<RegionId, Region>(
  MUSCLES.flatMap((m) => m.regions.map((r) => [r.id, r] as const)),
)

export const MUSCLE_BY_ID = new Map<MuscleId, Muscle>(MUSCLES.map((m) => [m.id, m]))

/** Weekly working-set target per muscle. */
export const WEEKLY_TARGET = { min: 10, max: 20 }

export type VolumeStatus = 'zero' | 'low' | 'good' | 'high'

export function volumeStatus(sets: number): VolumeStatus {
  if (sets <= 0) return 'zero'
  if (sets < WEEKLY_TARGET.min) return 'low'
  if (sets <= WEEKLY_TARGET.max) return 'good'
  return 'high'
}
