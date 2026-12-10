// Ready-made splits to start your plan from. Picking one replaces your days; you can change anything after.

import { STARTER_BY_ID, STARTER_ROUTINES, type Routine, type RoutineItem } from './routines'

export interface PlanTemplate {
  id: string
  name: string
  /** Who it suits, in a line. */
  blurb: string
  days: Routine[]
}

const i = (exerciseId: string, sets: number, low: number, high = low, alt?: string): RoutineItem => ({
  exerciseId,
  sets,
  reps: [low, high],
  ...(alt ? { alt } : {}),
})
const starter = (id: string) => STARTER_BY_ID.get(id)!

export const PLAN_TEMPLATES: PlanTemplate[] = [
  {
    id: 'ppl-upper',
    name: 'Push, Pull, Legs, Upper',
    blurb: 'The starter plan. Four days that rotate, each muscle about twice a week.',
    days: STARTER_ROUTINES,
  },
  {
    id: 'ppl',
    name: 'Push, Pull, Legs',
    blurb: 'Three days that rotate. Run it 3 or 6 days a week.',
    days: [starter('push'), starter('pull'), starter('legs')],
  },
  {
    id: 'upper-lower',
    name: 'Upper / Lower',
    blurb: 'Four days, each muscle twice a week. Great on a 4-day schedule.',
    days: [
      {
        id: 'upper-a',
        name: 'Upper A',
        items: [
          i('bench-press', 4, 6, 8),
          i('barbell-row', 4, 6, 8),
          i('overhead-press', 3, 8, 10),
          i('lat-pulldown', 3, 10, 12),
          i('barbell-curl', 2, 10, 12),
          i('triceps-pushdown', 2, 10, 12),
        ],
      },
      {
        id: 'lower-a',
        name: 'Lower A',
        items: [
          i('squat', 4, 6, 8),
          i('romanian-deadlift', 3, 8, 10),
          i('leg-press', 3, 10, 12),
          i('leg-curl', 3, 10, 12),
          i('standing-calf-raise', 4, 12, 15),
          i('hanging-leg-raise', 3, 12),
        ],
      },
      {
        id: 'upper-b',
        name: 'Upper B',
        items: [
          i('incline-db-press', 4, 8, 10),
          i('chest-supported-row', 3, 10, 12),
          i('db-shoulder-press', 3, 10, 12),
          i('pull-up', 3, 6, 10, 'lat-pulldown'),
          i('lateral-raise', 3, 15),
          i('hammer-curl', 2, 12),
          i('overhead-triceps-extension', 2, 12, 15),
        ],
      },
      {
        id: 'lower-b',
        name: 'Lower B',
        items: [
          i('deadlift', 3, 5),
          i('front-squat', 3, 6, 8, 'hack-squat'),
          i('bulgarian-split-squat', 3, 8, 10),
          i('seated-leg-curl', 3, 10, 12),
          i('hip-thrust', 3, 8, 10),
          i('seated-calf-raise', 4, 15),
        ],
      },
    ],
  },
  {
    id: 'full-body',
    name: 'Full body',
    blurb: 'Three different whole-body days. Ideal if you train 3 times a week.',
    days: [
      {
        id: 'full-a',
        name: 'Full body A',
        items: [
          i('squat', 3, 6, 8),
          i('bench-press', 3, 6, 8),
          i('barbell-row', 3, 8, 10),
          i('overhead-press', 2, 8, 10),
          i('leg-curl', 2, 10, 12),
          i('plank', 3, 30, 45),
        ],
      },
      {
        id: 'full-b',
        name: 'Full body B',
        items: [
          i('deadlift', 3, 5),
          i('incline-db-press', 3, 8, 10),
          i('lat-pulldown', 3, 10, 12),
          i('lunge', 2, 10),
          i('face-pull', 2, 15),
          i('hanging-leg-raise', 3, 10, 12),
        ],
      },
      {
        id: 'full-c',
        name: 'Full body C',
        items: [
          i('leg-press', 3, 10, 12),
          i('db-bench-press', 3, 8, 10),
          i('cable-row', 3, 10, 12),
          i('db-shoulder-press', 2, 10, 12),
          i('romanian-deadlift', 2, 8, 10),
          i('cable-crunch', 2, 12, 15),
        ],
      },
    ],
  },
  {
    id: 'bro-split',
    name: 'Bro split',
    blurb: 'Five days, one muscle group each. Lots of volume per session.',
    days: [
      {
        id: 'chest',
        name: 'Chest',
        items: [i('bench-press', 4, 6, 8), i('incline-db-press', 3, 8, 10), i('pec-deck', 3, 12, 15), i('dips', 3, 8, 12), i('low-cable-fly', 2, 15)],
      },
      {
        id: 'back',
        name: 'Back',
        items: [
          i('deadlift', 3, 5),
          i('pull-up', 3, 6, 10, 'lat-pulldown'),
          i('barbell-row', 3, 8, 10),
          i('machine-row', 3, 10, 12),
          i('db-pullover', 2, 12),
        ],
      },
      {
        id: 'shoulders',
        name: 'Shoulders',
        items: [
          i('overhead-press', 4, 6, 8),
          i('lateral-raise', 4, 12, 15),
          i('reverse-pec-deck', 3, 15),
          i('upright-row', 3, 10, 12),
          i('shrug', 3, 12),
        ],
      },
      {
        id: 'leg-day',
        name: 'Legs',
        items: [
          i('squat', 4, 6, 8),
          i('leg-press', 3, 10, 12),
          i('romanian-deadlift', 3, 8, 10),
          i('leg-extension', 3, 12, 15),
          i('seated-leg-curl', 3, 10, 12),
          i('standing-calf-raise', 4, 15),
        ],
      },
      {
        id: 'arms',
        name: 'Arms',
        items: [
          i('barbell-curl', 3, 8, 12),
          i('close-grip-bench', 3, 6, 8),
          i('preacher-curl', 3, 10, 12),
          i('overhead-triceps-extension', 3, 10, 12),
          i('hammer-curl', 2, 12),
          i('triceps-pushdown', 2, 12),
        ],
      },
    ],
  },
  {
    id: 'blank',
    name: 'Start from scratch',
    blurb: 'One empty day. Add your own days and exercises.',
    days: [{ id: 'day-1', name: 'Day 1', items: [] }],
  },
]

/** Every template day by id (not the blank one), for "Put back the original exercises". */
export const TEMPLATE_DAYS: ReadonlyMap<string, Routine> = new Map(
  PLAN_TEMPLATES.filter((t) => t.id !== 'blank')
    .flatMap((t) => t.days)
    .map((d) => [d.id, d]),
)
