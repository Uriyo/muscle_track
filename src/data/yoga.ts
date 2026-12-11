// Yoga: the poses (with Sanskrit names, how to do them and how long to hold) and ready-made flows.
// Each pose has a figure in yogaDemos.ts. Doing a flow logs a yoga session (Body → Yoga), counted apart from
// cardio and from your lifting.

import type { CardioType } from '../db'
import type { RegionId } from './muscles'

export type PoseCategory = 'standing' | 'balance' | 'floor' | 'backbend' | 'seated' | 'twist' | 'rest'

export const POSE_CATEGORIES: { id: PoseCategory; name: string }[] = [
  { id: 'standing', name: 'Standing' },
  { id: 'balance', name: 'Balance' },
  { id: 'floor', name: 'Hands and knees' },
  { id: 'backbend', name: 'Backbends' },
  { id: 'seated', name: 'Seated and hips' },
  { id: 'twist', name: 'Twists' },
  { id: 'rest', name: 'Rest' },
]

export type PoseLevel = 'beginner' | 'intermediate' | 'advanced'

export interface YogaPose {
  id: string
  name: string
  sanskrit: string
  category: PoseCategory
  level: PoseLevel
  /** Done on one side, then the other. The figure shows the right side; the left is its mirror image. */
  sided?: boolean
  /** The figure keeps moving (cat–cow) rather than holding still. */
  moving?: boolean
  /** A usual hold, in seconds (each side). */
  holdSec: number
  /** Where you'll feel it: stretched or working. Lit up on the figure. */
  targets: RegionId[]
  cues: readonly [string, string, string]
  /** Who should ease off or skip it. */
  caution?: string
}

const pose = (
  id: string,
  name: string,
  sanskrit: string,
  category: PoseCategory,
  targets: RegionId[],
  holdSec: number,
  cues: readonly [string, string, string],
  more: Partial<Pick<YogaPose, 'level' | 'sided' | 'moving' | 'caution'>> = {},
): YogaPose => ({ id, name, sanskrit, category, targets, holdSec, cues, level: more.level ?? 'beginner', ...more })

export const YOGA_POSES: YogaPose[] = [
  // Standing
  pose('mountain', 'Mountain', 'Tadasana', 'standing', ['abs.deep'], 20, [
    'Feet hip-width, weight even across both feet',
    'Lengthen up through the crown of your head',
    'Shoulders soft and down, arms by your sides',
  ]),
  pose('upward-salute', 'Upward salute', 'Urdhva Hastasana', 'standing', ['back.lats', 'shoulders.front'], 15, [
    'From Mountain, sweep your arms up overhead',
    'Palms face each other, shoulders away from your ears',
    'Keep your ribs in; don’t arch your lower back',
  ]),
  pose('forward-fold', 'Standing forward fold', 'Uttanasana', 'standing', ['hamstrings.hinge', 'calves.gastroc', 'back.lower'], 30, [
    'Hinge at the hips and let your upper body hang',
    'Bend your knees as much as you need',
    'Let your head and neck relax',
  ]),
  pose('half-lift', 'Half lift', 'Ardha Uttanasana', 'standing', ['hamstrings.hinge', 'back.lower'], 10, [
    'From the fold, lift your chest halfway up',
    'Hands on your shins or thighs, back flat',
    'Look at the floor a little ahead of you',
  ]),
  pose('chair', 'Chair', 'Utkatasana', 'standing', ['quads', 'glutes', 'shoulders.front'], 30, [
    'Sit back as if into a chair, knees over your ankles',
    'Arms up alongside your ears',
    'Weight in your heels, chest lifted',
  ]),
  pose('warrior-1', 'Warrior I', 'Virabhadrasana I', 'standing', ['quads', 'glutes', 'shoulders.front'], 30, [
    'Big step back, back heel down and turned out a little',
    'Bend the front knee over the ankle',
    'Hips face forward, arms reach up',
  ], { sided: true }),
  pose('warrior-2', 'Warrior II', 'Virabhadrasana II', 'standing', ['quads', 'glutes', 'shoulders.side'], 30, [
    'Wide stance, front foot forward, back foot turned in',
    'Bend the front knee over the ankle',
    'Arms out level with the floor, look past the front hand',
  ], { sided: true }),
  pose('triangle', 'Triangle', 'Trikonasana', 'standing', ['hamstrings.hinge', 'abs.obliques'], 30, [
    'Wide stance with both legs straight',
    'Reach forward, then tip down: hand to shin or a block',
    'Top arm up, chest open to the side',
  ], { sided: true }),
  pose('side-angle', 'Extended side angle', 'Utthita Parsvakonasana', 'standing', ['quads', 'abs.obliques', 'back.lats'], 30, [
    'From Warrior II, forearm rests on the front thigh',
    'Top arm reaches over your ear',
    'One long line from the back heel to the fingertips',
  ], { sided: true }),
  pose('pyramid', 'Pyramid', 'Parsvottanasana', 'standing', ['hamstrings.hinge', 'calves.gastroc'], 30, [
    'Short stance, both legs straight, hips square',
    'Fold over the front leg with a long spine',
    'Hands on the shin, blocks or the floor',
  ], { sided: true }),
  pose('wide-fold', 'Wide-legged forward fold', 'Prasarita Padottanasana', 'standing', ['hamstrings.hinge', 'back.lower'], 30, [
    'Feet wide and parallel',
    'Hinge forward, hands on the floor under your shoulders',
    'Let the top of your head drop toward the floor',
  ]),
  pose('low-lunge', 'Low lunge', 'Anjaneyasana', 'standing', ['quads', 'glutes'], 30, [
    'Front knee over the ankle, back knee down',
    'Sink your hips forward and down',
    'Lift your chest, arms up or hands on the front knee',
  ], { sided: true }),
  pose('high-lunge', 'High lunge', 'Ashta Chandrasana', 'standing', ['quads', 'glutes', 'shoulders.front'], 30, [
    'Front knee bent, back leg straight on the ball of the foot',
    'Hips level and facing forward',
    'Arms reach up, shoulders relaxed',
  ], { sided: true }),
  pose('goddess', 'Goddess', 'Utkata Konasana', 'standing', ['quads', 'glutes'], 30, [
    'Wide stance, toes turned out',
    'Bend your knees out over your toes',
    'Arms bent at right angles, chest up',
  ]),
  pose('garland', 'Garland (yogi squat)', 'Malasana', 'standing', ['glutes', 'calves.soleus', 'back.lower'], 30, [
    'Feet a little wider than your hips, toes out',
    'Sink into a deep squat, heels down if you can',
    'Palms together, elbows press the knees open',
  ]),

  // Balance
  pose('tree', 'Tree', 'Vrksasana', 'balance', ['glutes', 'calves.gastroc', 'abs.deep'], 30, [
    'Stand on one leg, the other foot on the inner calf or thigh (not the knee)',
    'Press foot and leg into each other',
    'Hands at your chest or overhead, eyes on one still point',
  ], { sided: true }),
  pose('warrior-3', 'Warrior III', 'Virabhadrasana III', 'balance', ['glutes', 'hamstrings.hinge', 'back.lower'], 20, [
    'Tip forward on one leg as the other lifts behind',
    'Body and back leg in one line, hips level',
    'Arms forward or at your sides',
  ], { sided: true, level: 'intermediate' }),
  pose('dancer', 'Dancer', 'Natarajasana', 'balance', ['quads', 'glutes', 'shoulders.front'], 20, [
    'Hold one foot behind you',
    'Kick the foot into your hand as you tip forward',
    'Reach the other arm forward',
  ], { sided: true, level: 'intermediate' }),

  // Hands and knees
  pose('tabletop', 'Tabletop', 'Bharmanasana', 'floor', ['abs.deep'], 15, [
    'Hands under shoulders, knees under hips',
    'Back flat, neck long',
    'Spread your fingers and press the floor away',
  ]),
  pose('cat-cow', 'Cat–cow', 'Marjaryasana–Bitilasana', 'floor', ['back.lower', 'back.mid', 'abs.rectus'], 45, [
    'From Tabletop, breathe in: belly drops, chest and gaze lift',
    'Breathe out: round your back, chin to chest',
    'Move slowly with your breath',
  ], { moving: true }),
  pose('downward-dog', 'Downward-facing dog', 'Adho Mukha Svanasana', 'floor', ['hamstrings.hinge', 'calves.gastroc', 'shoulders.front', 'back.lats'], 30, [
    'Hips up and back into an upside-down V',
    'Press your hands down, arms by your ears',
    'Heels reach toward the floor; knees can bend',
  ]),
  pose('plank-pose', 'Plank', 'Phalakasana', 'floor', ['abs.deep', 'shoulders.front', 'triceps.lateral'], 30, [
    'Hands under shoulders, body in one straight line',
    'Squeeze your legs and glutes',
    'Push the floor away; don’t let your hips sag',
  ]),
  pose('chaturanga', 'Four-limbed staff', 'Chaturanga Dandasana', 'floor', ['triceps.lateral', 'chest.mid', 'abs.deep'], 5, [
    'From Plank, shift forward and lower halfway',
    'Elbows stay close to your ribs',
    'Knees down is a fine way to learn it',
  ], { level: 'intermediate', caution: 'Take it with knees down if your shoulders complain.' }),
  pose('upward-dog', 'Upward-facing dog', 'Urdhva Mukha Svanasana', 'floor', ['abs.rectus', 'chest.mid', 'back.lower'], 10, [
    'Straighten your arms and lift your chest',
    'Tops of the feet press down; thighs lift off the floor',
    'Shoulders down and back, away from your ears',
  ], { level: 'intermediate' }),
  pose('cobra', 'Cobra', 'Bhujangasana', 'floor', ['back.lower', 'chest.mid'], 20, [
    'Lie on your front, hands under your shoulders',
    'Lift your chest using your back, not your arms',
    'Elbows bent and close, hips stay down',
  ]),
  pose('sphinx', 'Sphinx', 'Salamba Bhujangasana', 'floor', ['back.lower', 'abs.rectus'], 45, [
    'Lie on your front, forearms down, elbows under shoulders',
    'Lift your chest; let your lower back soften',
    'Gaze forward, neck long',
  ]),
  pose('puppy', 'Puppy', 'Uttana Shishosana', 'floor', ['back.lats', 'shoulders.front', 'chest.mid'], 45, [
    'From Tabletop, walk your hands forward',
    'Hips stay over your knees as your chest sinks',
    'Forehead or chin down',
  ]),
  pose('side-plank', 'Side plank', 'Vasisthasana', 'floor', ['abs.obliques', 'shoulders.side'], 20, [
    'Turn onto one hand and the side of one foot',
    'Stack your feet (or drop the bottom knee)',
    'Lift your hips; top arm reaches up',
  ], { sided: true, level: 'intermediate' }),

  // Backbends
  pose('locust', 'Locust', 'Salabhasana', 'backbend', ['back.lower', 'glutes', 'back.mid'], 20, [
    'Lie on your front, arms by your sides',
    'Lift chest, arms and legs together',
    'Look down to keep your neck long',
  ]),
  pose('bow', 'Bow', 'Dhanurasana', 'backbend', ['back.lower', 'quads', 'chest.mid', 'shoulders.front'], 20, [
    'Lie on your front, bend your knees, hold your ankles',
    'Kick your feet into your hands to lift',
    'Chest and thighs rise; breathe steadily',
  ], { level: 'intermediate' }),
  pose('bridge', 'Bridge', 'Setu Bandha Sarvangasana', 'backbend', ['glutes', 'hamstrings.curl', 'back.lower'], 30, [
    'Lie on your back, knees bent, feet hip-width',
    'Press through your feet and lift your hips',
    'Arms down by your sides, chin away from the chest',
  ]),
  pose('camel', 'Camel', 'Ustrasana', 'backbend', ['quads', 'abs.rectus', 'chest.mid'], 20, [
    'Kneel with your hips over your knees',
    'Hands to your lower back, lift your chest',
    'Reach for your heels only if it feels easy',
  ], { level: 'intermediate', caution: 'Keep your neck long; skip it with a sore lower back.' }),
  pose('wheel', 'Wheel', 'Urdhva Dhanurasana', 'backbend', ['shoulders.front', 'back.lower', 'glutes', 'triceps.lateral'], 10, [
    'On your back, hands by your ears, fingers to your shoulders',
    'Press up through hands and feet',
    'Straighten your arms as far as is comfortable',
  ], { level: 'advanced', caution: 'Warm up first, and skip it with wrist, shoulder or back pain.' }),

  // Seated and hips
  pose('easy-seat', 'Easy seat', 'Sukhasana', 'seated', ['abs.deep'], 60, [
    'Sit cross-legged, on a cushion if your knees are high',
    'Sit tall, hands on your knees',
    'Close your eyes and breathe slowly',
  ]),
  pose('staff', 'Staff', 'Dandasana', 'seated', ['hamstrings.hinge', 'abs.deep'], 20, [
    'Sit with legs straight out in front',
    'Hands by your hips, press down to sit tall',
    'Flex your feet, toes up',
  ]),
  pose('seated-forward-fold', 'Seated forward fold', 'Paschimottanasana', 'seated', ['hamstrings.hinge', 'back.lower', 'calves.gastroc'], 60, [
    'From Staff, hinge forward from the hips',
    'Hold your shins, ankles or feet',
    'Long spine first; bend the knees if you need',
  ]),
  pose('head-to-knee', 'Head-to-knee', 'Janu Sirsasana', 'seated', ['hamstrings.hinge', 'back.lower'], 45, [
    'One leg straight, the other foot against the inner thigh',
    'Turn toward the straight leg and fold over it',
    'Breathe into the back of the leg',
  ], { sided: true }),
  pose('butterfly', 'Butterfly', 'Baddha Konasana', 'seated', ['glutes'], 60, [
    'Soles of the feet together, knees fall open',
    'Hold your feet and sit tall',
    'Fold forward a little if it feels good',
  ]),
  pose('hero', 'Hero', 'Virasana', 'seated', ['quads'], 45, [
    'Kneel, then sit between your heels or on a block',
    'Knees together, tops of the feet down',
    'Hands on your thighs, sit tall',
  ], { caution: 'Sit on a block or cushion if your knees complain.' }),
  pose('pigeon', 'Pigeon', 'Eka Pada Rajakapotasana', 'seated', ['glutes'], 60, [
    'Front shin across the mat, back leg straight behind',
    'Square your hips and sink them down',
    'Stay up on your hands or fold forward',
  ], { sided: true, caution: 'Ease off if you feel it in the knee rather than the hip.' }),
  pose('lizard', 'Lizard', 'Utthan Pristhasana', 'seated', ['glutes', 'quads', 'hamstrings.hinge'], 45, [
    'From a low lunge, both hands inside the front foot',
    'Back knee down or lifted',
    'Lower onto your forearms for more',
  ], { sided: true }),
  pose('boat', 'Boat', 'Navasana', 'seated', ['abs.rectus', 'abs.deep'], 20, [
    'Sit, lean back and lift your feet',
    'Shins level with the floor, or straighten your legs',
    'Chest up, arms reach forward',
  ], { level: 'intermediate' }),

  // Twists
  pose('seated-twist', 'Seated twist', 'Ardha Matsyendrasana', 'twist', ['abs.obliques', 'back.lower', 'glutes'], 30, [
    'Sit, cross one foot over the other knee',
    'Breathe in to sit tall, out to twist toward the bent knee',
    'Hand behind you on the floor; turn from the belly, not the neck',
  ], { sided: true }),
  pose('supine-twist', 'Lying twist', 'Supta Matsyendrasana', 'twist', ['abs.obliques', 'back.lower', 'glutes'], 45, [
    'Lie on your back, hug one knee in',
    'Let it fall across your body',
    'Arms out wide, look the other way',
  ], { sided: true }),

  // Rest
  pose('child', 'Child’s pose', 'Balasana', 'rest', ['back.lower', 'back.lats', 'glutes'], 45, [
    'Kneel, sit back on your heels',
    'Fold forward, forehead down',
    'Arms forward or by your sides; breathe into your back',
  ]),
  pose('knees-to-chest', 'Knees to chest', 'Apanasana', 'rest', ['back.lower', 'glutes'], 45, [
    'Lie on your back and hug both knees in',
    'Rock gently side to side',
    'Let your lower back sink into the floor',
  ]),
  pose('happy-baby', 'Happy baby', 'Ananda Balasana', 'rest', ['glutes', 'back.lower', 'hamstrings.hinge'], 45, [
    'On your back, hold the outsides of your feet',
    'Knees wide, toward your armpits',
    'Ankles over knees; rock if it feels good',
  ]),
  pose('legs-up-wall', 'Legs up the wall', 'Viparita Karani', 'rest', ['hamstrings.hinge', 'calves.gastroc'], 180, [
    'Sit side-on to a wall, then swing your legs up it',
    'Hips close to the wall, back flat on the floor',
    'Arms out, eyes closed, breathe slowly',
  ]),
  pose('corpse', 'Corpse', 'Savasana', 'rest', [], 180, [
    'Lie on your back, legs and arms out, palms up',
    'Let your whole body go heavy',
    'Breathe naturally; stay still',
  ]),
]

export const POSE_BY_ID = new Map(YOGA_POSES.map((p) => [p.id, p]))

// ---------- Flows ----------

export type Side = 'right' | 'left'

export interface FlowStep {
  pose: string
  /** Seconds to hold. */
  sec: number
  side?: Side
}

export interface YogaFlow {
  id: string
  name: string
  /** One line on what it's for. */
  blurb: string
  /** What it's logged as in Body → Yoga. */
  style: CardioType
  steps: FlowStep[]
  /** Your own flow (editable). */
  custom?: boolean
}

/** About one slow breath. */
const BREATH = 5
const s = (pose: string, sec: number): FlowStep => ({ pose, sec })
/** Right side, then left. */
const both = (pose: string, sec: number): FlowStep[] => [
  { pose, sec, side: 'right' },
  { pose, sec, side: 'left' },
]
const rounds = (n: number, steps: FlowStep[]) => Array.from({ length: n }, () => steps).flat()

const SUN_A: FlowStep[] = [
  s('mountain', BREATH),
  s('upward-salute', BREATH),
  s('forward-fold', BREATH),
  s('half-lift', BREATH),
  s('plank-pose', BREATH),
  s('chaturanga', BREATH),
  s('upward-dog', BREATH),
  s('downward-dog', 5 * BREATH),
  s('half-lift', BREATH),
  s('forward-fold', BREATH),
  s('upward-salute', BREATH),
]
const vinyasa = [s('plank-pose', BREATH), s('chaturanga', BREATH), s('upward-dog', BREATH), s('downward-dog', BREATH)]
const SUN_B: FlowStep[] = [
  s('mountain', BREATH),
  s('chair', BREATH),
  s('forward-fold', BREATH),
  s('half-lift', BREATH),
  ...vinyasa,
  { pose: 'warrior-1', sec: 3 * BREATH, side: 'right' },
  ...vinyasa,
  { pose: 'warrior-1', sec: 3 * BREATH, side: 'left' },
  s('plank-pose', BREATH),
  s('chaturanga', BREATH),
  s('upward-dog', BREATH),
  s('downward-dog', 5 * BREATH),
  s('half-lift', BREATH),
  s('forward-fold', BREATH),
  s('chair', BREATH),
]

export const BUILTIN_FLOWS: YogaFlow[] = [
  {
    id: 'sun-a',
    name: 'Sun Salutation A',
    blurb: 'Surya Namaskar A, three rounds. A classic warm-up, one breath per move.',
    style: 'vinyasa',
    steps: [...rounds(3, SUN_A), s('mountain', 10)],
  },
  {
    id: 'sun-b',
    name: 'Sun Salutation B',
    blurb: 'Surya Namaskar B, two rounds: A plus Chair and Warrior I.',
    style: 'vinyasa',
    steps: [...rounds(2, SUN_B), s('mountain', 10)],
  },
  {
    id: 'morning',
    name: 'Morning wake-up',
    blurb: 'Ten easy minutes to loosen up after sleep.',
    style: 'hatha',
    steps: [
      s('child', 45),
      s('cat-cow', 45),
      s('downward-dog', 30),
      ...both('low-lunge', 30),
      s('forward-fold', 30),
      s('mountain', 15),
      s('upward-salute', 15),
      ...both('warrior-2', 30),
      ...both('triangle', 30),
      ...both('tree', 30),
      s('seated-forward-fold', 45),
      ...both('supine-twist', 30),
      s('corpse', 60),
    ],
  },
  {
    id: 'after-legs',
    name: 'After leg day',
    blurb: 'Long holds for hips, hamstrings and quads once the squats are done.',
    style: 'stretching',
    steps: [
      s('forward-fold', 45),
      ...both('low-lunge', 45),
      ...both('lizard', 45),
      ...both('pigeon', 60),
      s('seated-forward-fold', 60),
      s('butterfly', 60),
      s('happy-baby', 45),
      ...both('supine-twist', 45),
      s('legs-up-wall', 120),
    ],
  },
  {
    id: 'back-relief',
    name: 'Back relief',
    blurb: 'Gentle moves for a stiff lower back after a day at a desk.',
    style: 'mobility',
    steps: [
      s('child', 45),
      s('cat-cow', 45),
      s('sphinx', 45),
      s('cobra', 20),
      s('puppy', 45),
      s('knees-to-chest', 45),
      ...both('supine-twist', 45),
      s('bridge', 30),
      s('happy-baby', 45),
      s('corpse', 60),
    ],
  },
  {
    id: 'core-balance',
    name: 'Core and balance',
    blurb: 'Planks, Boat and one-leg balances. Short and hard.',
    style: 'power-yoga',
    steps: [
      s('plank-pose', 30),
      ...both('side-plank', 20),
      s('boat', 30),
      s('downward-dog', 20),
      ...both('warrior-3', 30),
      ...both('tree', 30),
      ...both('dancer', 20),
      s('boat', 30),
      s('locust', 20),
      s('bridge', 30),
      s('child', 45),
    ],
  },
  {
    id: 'wind-down',
    name: 'Wind down',
    blurb: 'Slow, quiet holds before bed.',
    style: 'yin',
    steps: [
      s('child', 90),
      s('butterfly', 120),
      s('seated-forward-fold', 120),
      ...both('supine-twist', 90),
      s('happy-baby', 90),
      s('legs-up-wall', 180),
      s('corpse', 180),
    ],
  },
]

/** Total length in seconds. */
export const flowSeconds = (f: Pick<YogaFlow, 'steps'>) => f.steps.reduce((n, st) => n + st.sec, 0)

/** "6 min" (rounded up to the minute). */
export const flowMinutes = (f: Pick<YogaFlow, 'steps'>) => Math.max(1, Math.ceil(flowSeconds(f) / 60))

/** What a flow can be logged as. */
export const FLOW_STYLES: CardioType[] = ['yoga', 'hatha', 'vinyasa', 'power-yoga', 'yin', 'stretching', 'mobility']

/** Your own flows: limits. */
export const FLOW_NAME_MAX = 40
export const FLOW_STEPS_MAX = 60
export const STEP_SEC_MIN = 5
export const STEP_SEC_MAX = 600

/** A flow's steps from storage or the cloud, with anything unknown or out of range dropped or fixed. */
export function cleanSteps(raw: unknown): FlowStep[] {
  if (!Array.isArray(raw)) return []
  const out: FlowStep[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const { pose, sec, side } = r as Record<string, unknown>
    const p = typeof pose === 'string' ? POSE_BY_ID.get(pose) : undefined
    if (!p || typeof sec !== 'number' || !Number.isFinite(sec)) continue
    const step: FlowStep = { pose: p.id, sec: Math.round(Math.min(STEP_SEC_MAX, Math.max(STEP_SEC_MIN, sec))) }
    if (p.sided) step.side = side === 'left' ? 'left' : 'right'
    out.push(step)
    if (out.length >= FLOW_STEPS_MAX) break
  }
  return out
}

/** A flow name: single spaces, no control characters, at most FLOW_NAME_MAX characters. */
export function cleanFlowName(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  // Spaces of any kind become one space; other control characters (which the cloud refuses) go.
  const visible = [...raw.replace(/\s+/g, ' ')].filter((c) => {
    const n = c.charCodeAt(0)
    return n >= 32 && !(n >= 127 && n < 160)
  })
  return visible.join('').trim().slice(0, FLOW_NAME_MAX)
}

export const isFlowStyle = (x: unknown): x is CardioType => typeof x === 'string' && (FLOW_STYLES as string[]).includes(x)
