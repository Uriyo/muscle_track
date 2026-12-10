// How each built-in exercise looks done well: two poses the figure loops between, the kit, a caption for each
// half of the rep, and three short cues. Coordinates are in a 200 × 200 box with the floor at y = 190.
// Figures face right. Side view: the first wrist/ankle is the near one. Front view: screen left, then right.

import type { Bends, Key, Target, Tempo, Vec } from '../lib/pose'

export type Anchor = 'gripN' | 'gripF' | 'gripMid' | 'wristN' | 'top' | 'hip' | 'kneeN' | 'kneeF' | 'ankleN' | 'head'
/** A fixed point, or one that follows the body. `at` is an offset (two values = one per pose, blended). */
export type Point = Vec | { ref: Anchor; at?: Vec | readonly [Vec, Vec]; body?: boolean }

export type Prop =
  /** A barbell seen end-on (side view). */
  | { kind: 'plate'; at: Point; r?: number }
  /** Dumbbells in the hands: 'end' = handle points at you, 'side' = handle across the forearm. */
  | { kind: 'dumbbells'; look: 'end' | 'side'; hands?: 'both' | 'near' }
  /** A barbell seen from the front, through both hands. */
  | { kind: 'barbell' }
  /** Bars, levers, pads and platforms. */
  | { kind: 'rod'; from: Point; to: Point; w?: number; back?: boolean }
  | { kind: 'cable'; from: Point; to: Point }
  /** Pulleys, rollers and pivots. */
  | { kind: 'wheel'; at: Point; r?: number; back?: boolean }
  /** Fixed scenery (benches, steps), drawn behind the figure. */
  | { kind: 'shape'; d: string }
  /** A dashed line showing what should stay straight or where the bar should travel. */
  | { kind: 'guide'; from: Point; to: Point }

export interface Demo {
  view: 'side' | 'front'
  /** The rep starts at the first pose and goes to the second. Equal poses = a hold. */
  keys: readonly [Key, Key]
  tempo?: Tempo
  bends?: Bends
  props?: Prop[]
  floor?: boolean
  /** What to do on the way to the second pose, and on the way back. */
  say: readonly [string, string]
  cues: readonly [string, string, string]
}

// ---------- scenery ----------

const box = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1}H${x2}V${y2}H${x1}Z`
/** A flat bench: pad from x1 to x2 with its top at y, on two legs. */
const flatBench = (x1: number, x2: number, y: number): Prop[] => [
  { kind: 'shape', d: box(x1, y, x2, y + 7) },
  { kind: 'rod', from: [x1 + 10, y + 7], to: [x1 + 10, 189], w: 4, back: true },
  { kind: 'rod', from: [x2 - 10, y + 7], to: [x2 - 10, 189], w: 4, back: true },
]
const barbellSide = (r = 15): Prop => ({ kind: 'plate', at: { ref: 'gripN' }, r })
const barPath = (x: number, y1 = 14, y2 = 186): Prop => ({ kind: 'guide', from: [x, y1], to: [x, y2] })
/** Dashed line along the back, just clear of the body: from `legs` units toward the feet to past the shoulders. */
const backLine = (legs: number): Prop => ({
  kind: 'guide',
  from: { ref: 'hip', at: [-16, legs], body: true },
  to: { ref: 'top', at: [-16, -8], body: true },
})

// ---------- poses used a lot ----------

const STAND_HIP: Vec = [100, 116]
const FEET: Vec = [100, 184]
const armsDown: Target = { from: 'shoulder', at: [2, 45] }
const stand = (k: Partial<Key> = {}): Key => ({ hip: STAND_HIP, torso: 0, ankles: FEET, wrists: armsDown, ...k })
const frontStand = (k: Partial<Key> = {}): Key => ({
  hip: STAND_HIP,
  torso: 0,
  ankles: [
    [93, 184],
    [107, 184],
  ],
  wrists: [
    { from: 'shoulder', at: [-4, 45] },
    { from: 'shoulder', at: [4, 45] },
  ],
  ...k,
})

/** Lying on a flat bench, head to the left, feet on the floor. */
const lying = (k: Partial<Key>): Key => ({ hip: [102, 140], torso: -90, ankles: [142, 184], wrists: [62, 95], ...k })
const BENCH = flatBench(26, 124, 150)

/** Incline bench at about 35°. */
const inclineKey = (k: Partial<Key>): Key => ({ hip: [108, 142], torso: -55, ankles: [146, 184], wrists: [76, 73], ...k })
const INCLINE: Prop[] = [
  { kind: 'shape', d: box(96, 152, 136, 159) },
  { kind: 'rod', from: [101, 153], to: [52, 118], w: 8, back: true },
  { kind: 'rod', from: [104, 159], to: [104, 189], w: 4, back: true },
  { kind: 'rod', from: [66, 128], to: [66, 189], w: 4, back: true },
]

/** Curls: elbows stay at the sides, the forearm comes up. */
const curlKeys: readonly [Key, Key] = [stand({ wrists: { from: 'shoulder', at: [3, 45] } }), stand({ wrists: { from: 'shoulder', at: [14, 10] } })]

/** Wrist curls: forearms on the thighs, only the hand moves. */
const wristCurlKeys = (down: number, up: number): readonly [Key, Key] => {
  const k = (hands: number): Key => ({ hip: [80, 146], torso: 45, ankles: [115, 184], wrists: [121, 136], hands })
  return [k(down), k(up)]
}
const SEAT = flatBench(50, 110, 153)

/** Seated upright on a bench with a back pad (presses). */
const seatedKey = (k: Partial<Key>): Key => ({ hip: [96, 146], torso: -6, ankles: [136, 184], wrists: armsDown, ...k })
const SEATED_BACK: Prop[] = [...flatBench(70, 122, 153), { kind: 'rod', from: [85, 150], to: [78, 86], w: 8, back: true }]

/** Seated, seen from the front (machines): thighs point at you. */
const frontSeat = (k: Partial<Key>): Key => ({
  hip: [100, 142],
  torso: 0,
  ankles: [
    [86, 184],
    [114, 184],
  ],
  thigh: 0.35,
  wrists: [
    { from: 'shoulder', at: [-4, 45] },
    { from: 'shoulder', at: [4, 45] },
  ],
  ...k,
})
const FRONT_SEAT: Prop[] = [{ kind: 'shape', d: box(70, 149, 130, 156) }, { kind: 'rod', from: [100, 156], to: [100, 189], w: 6, back: true }]

/** Lying on the floor on your back, head to the left. */
const floorKey = (k: Partial<Key>): Key => ({ hip: [108, 179], torso: -90, ankles: [146, 184], wrists: [140, 184], ...k })

/** A cable stack on the right with a low pulley; the cable runs to `to`. */
const lowCable = (to: Point, x = 176): Prop[] => [
  { kind: 'rod', from: [x, 24], to: [x, 189], w: 8, back: true },
  { kind: 'wheel', at: [x - 8, 182], r: 5 },
  { kind: 'cable', from: [x - 8, 182], to },
]

// ---------- the library ----------

export const DEMOS: Record<string, Demo> = {
  // Shoulders
  'overhead-press': {
    view: 'side',
    keys: [stand({ head: -10, upper: 0.7, wrists: { from: 'shoulder', at: [7, -4] } }), stand({ wrists: { from: 'shoulder', at: [3, -45] } })],
    tempo: [1.0, 0.4, 1.4, 0.4],
    props: [barPath(105), barbellSide()],
    say: ['Press straight up, head through', 'Lower to the front of your shoulders'],
    cues: [
      'Bar on the front of your shoulders, hands just outside them, forearms vertical.',
      'Brace your abs and glutes, then press straight up, moving your head back so the bar passes your face.',
      'Finish with the bar over your mid-foot and your head through. Don’t lean back to finish the rep.',
    ],
  },
  'db-shoulder-press': {
    view: 'side',
    keys: [
      { hip: [96, 146], torso: -6, ankles: [136, 184], upper: 0.72, wrists: { from: 'shoulder', at: [6, -5] } },
      { hip: [96, 146], torso: -6, ankles: [136, 184], wrists: { from: 'shoulder', at: [3, -45] } },
    ],
    tempo: [1.0, 0.3, 1.4, 0.4],
    props: [...flatBench(70, 122, 153), { kind: 'rod', from: [85, 150], to: [78, 86], w: 8, back: true }, { kind: 'dumbbells', look: 'end' }],
    say: ['Press up', 'Lower to ear height'],
    cues: [
      'Sit tall with your back on the pad, dumbbells at shoulder height, palms forward.',
      'Press up and slightly in until your arms are straight.',
      'Lower under control until the dumbbells are about level with your ears.',
    ],
  },
  'lateral-raise': {
    view: 'front',
    keys: [
      frontStand({
        wrists: [
          [80, 118],
          [120, 118],
        ],
      }),
      frontStand({
        wrists: [
          [44, 80],
          [156, 80],
        ],
      }),
    ],
    tempo: [1.0, 0.3, 1.6, 0.3],
    props: [{ kind: 'dumbbells', look: 'end' }],
    say: ['Raise out to shoulder height', 'Lower slowly'],
    cues: [
      'Stand tall with a slight bend in your elbows, dumbbells at your sides.',
      'Raise your arms out to the sides until they’re level with your shoulders, leading with the elbows.',
      'Lower slowly. Don’t swing the weight up or shrug your shoulders.',
    ],
  },
  'cable-lateral-raise': {
    view: 'front',
    keys: [
      frontStand({
        wrists: [
          [104, 122],
          [150, 108],
        ],
      }),
      frontStand({
        wrists: [
          [46, 80],
          [150, 108],
        ],
      }),
    ],
    tempo: [1.0, 0.3, 1.6, 0.3],
    props: [
      { kind: 'rod', from: [176, 24], to: [176, 189], w: 8, back: true },
      { kind: 'wheel', at: [168, 182], r: 5 },
      { kind: 'cable', from: [168, 182], to: { ref: 'gripN' } },
      { kind: 'wheel', at: { ref: 'gripN' }, r: 3.5 },
    ],
    say: ['Raise out to the side', 'Lower slowly across your body'],
    cues: [
      'Stand side-on to a low pulley with the handle in your far hand, so the cable runs across your body.',
      'Raise your arm out to the side to shoulder height with a soft elbow.',
      'Lower slowly. The cable keeps the side delt working at the bottom, where dumbbells go slack.',
    ],
  },
  'reverse-fly': {
    view: 'front',
    keys: [
      frontStand({
        torsoScale: 0.38,
        wrists: [
          [86, 146],
          [114, 146],
        ],
      }),
      frontStand({
        torsoScale: 0.38,
        wrists: [
          [44, 104],
          [156, 104],
        ],
      }),
    ],
    tempo: [1.0, 0.4, 1.5, 0.3],
    props: [{ kind: 'dumbbells', look: 'end' }],
    say: ['Raise out wide, squeeze', 'Lower slowly'],
    cues: [
      'Hinge forward until your chest is close to parallel with the floor, back flat, dumbbells hanging.',
      'With soft elbows, raise the dumbbells out to the sides until your arms are level with your back.',
      'Keep the weight light and the movement slow. This trains the rear delts, which pressing barely reaches.',
    ],
  },
  'face-pull': {
    view: 'side',
    keys: [stand({ torso: -3, wrists: [146, 70] }), stand({ torso: -3, upper: 0.35, wrists: { from: 'shoulder', at: [-2, -15] } })],
    bends: { elbows: [-1, -1] },
    tempo: [1.0, 0.5, 1.3, 0.3],
    props: [
      { kind: 'rod', from: [186, 20], to: [186, 189], w: 8, back: true },
      { kind: 'wheel', at: [178, 64], r: 5 },
      { kind: 'cable', from: [178, 64], to: { ref: 'gripN' } },
      { kind: 'wheel', at: { ref: 'gripN' }, r: 3.5 },
    ],
    say: ['Pull to your face, elbows high', 'Arms forward again'],
    cues: [
      'Set the rope at upper-chest to face height and step back until your arms are straight.',
      'Pull toward your face with your elbows high, finishing with your hands beside your ears.',
      'Pause and squeeze between your shoulder blades, then let the arms go forward slowly.',
    ],
  },

  // Chest
  'bench-press': {
    view: 'side',
    keys: [lying({}), lying({ upper: 0.62, wrists: [74, 126] })],
    tempo: [1.6, 0.2, 1.0, 0.5],
    props: [...BENCH, barbellSide()],
    say: ['Lower to mid-chest', 'Press up'],
    cues: [
      'Lie with your eyes under the bar, shoulder blades pulled back and down, feet flat on the floor.',
      'Lower the bar to mid-chest, elbows about 45–70° from your sides.',
      'Press up and slightly back to over your shoulders. Don’t bounce it off your chest.',
    ],
  },
  'db-bench-press': {
    view: 'side',
    keys: [lying({}), lying({ upper: 0.55, wrists: [70, 128] })],
    tempo: [1.6, 0.2, 1.0, 0.5],
    props: [...BENCH, { kind: 'dumbbells', look: 'end' }],
    say: ['Lower beside your chest', 'Press up'],
    cues: [
      'Lie back with the dumbbells over your chest and your shoulder blades pinched together.',
      'Lower until the dumbbells are beside your chest, elbows angled about 45° from your sides.',
      'Press up and slightly together. Dumbbells let you go deeper than a bar for a bigger stretch.',
    ],
  },
  'incline-bench-press': {
    view: 'side',
    keys: [inclineKey({}), inclineKey({ upper: 0.62, wrists: [84, 109] })],
    tempo: [1.6, 0.2, 1.0, 0.5],
    props: [...INCLINE, barbellSide()],
    say: ['Lower to your upper chest', 'Press up over your shoulders'],
    cues: [
      'Set the bench to 30–45° and pull your shoulder blades back and down.',
      'Lower the bar to your upper chest, just below the collarbone.',
      'Press straight up over your shoulders. The incline shifts the work to the upper chest.',
    ],
  },
  'incline-db-press': {
    view: 'side',
    keys: [inclineKey({}), inclineKey({ upper: 0.55, wrists: [82, 111] })],
    tempo: [1.6, 0.2, 1.0, 0.5],
    props: [...INCLINE, { kind: 'dumbbells', look: 'end' }],
    say: ['Lower beside your upper chest', 'Press up'],
    cues: [
      'Set the bench to 30–45°, dumbbells over your shoulders.',
      'Lower until they’re beside your upper chest, elbows a little below the bench line.',
      'Press up and slightly together. Keep your shoulder blades pinned to the bench.',
    ],
  },
  dips: {
    view: 'side',
    keys: [
      { hip: [91, 96], torso: 12, wrists: [104, 103], ankles: { from: 'hip', at: [-28, 38], body: true }, feetRel: 40 },
      { hip: [98, 118], torso: 32, wrists: [104, 103], ankles: { from: 'hip', at: [-28, 38], body: true }, feetRel: 40 },
    ],
    tempo: [1.4, 0.2, 1.0, 0.5],
    props: [
      { kind: 'rod', from: [84, 110], to: [130, 110], w: 5, back: true },
      { kind: 'rod', from: [126, 110], to: [126, 189], w: 5, back: true },
    ],
    say: ['Lean forward and lower', 'Press back up'],
    cues: [
      'Start at the top with your arms straight and shoulders pressed down.',
      'Lean your torso forward a little and lower until your upper arms are about level with the floor.',
      'Press back up without swinging. Stop higher if your shoulders complain.',
    ],
  },
  'push-up': {
    view: 'side',
    keys: [
      { hip: [92.4, 151.1], torso: 70.4, wrists: [132, 184], hands: -90, ankles: [27.8, 174.2], feetRel: -20 },
      { hip: [96.2, 169.1], torso: 85.75, upper: 0.8, wrists: [132, 184], hands: -90, ankles: [27.8, 174.2], feetRel: -20 },
    ],
    tempo: [1.4, 0.2, 1.0, 0.4],
    props: [backLine(62)],
    say: ['Lower your chest, body straight', 'Push back up'],
    cues: [
      'Hands just wider than your shoulders, body in one straight line from head to heels.',
      'Lower your chest to just above the floor, elbows about 45° from your sides.',
      'Push back up. Don’t let your hips sag or stick up.',
    ],
  },
  'cable-fly': {
    view: 'front',
    keys: [
      frontStand({
        wrists: [
          [44, 70],
          [156, 70],
        ],
      }),
      frontStand({
        upper: 0.55,
        fore: 0.9,
        wrists: [
          [97, 104],
          [103, 104],
        ],
      }),
    ],
    tempo: [1.1, 0.4, 1.5, 0.3],
    props: [
      { kind: 'rod', from: [10, 20], to: [10, 189], w: 8, back: true },
      { kind: 'rod', from: [190, 20], to: [190, 189], w: 8, back: true },
      { kind: 'wheel', at: [17, 30], r: 5 },
      { kind: 'wheel', at: [183, 30], r: 5 },
      { kind: 'cable', from: [17, 30], to: { ref: 'gripN' } },
      { kind: 'cable', from: [183, 30], to: { ref: 'gripF' } },
    ],
    say: ['Hug the hands together', 'Open wide, feel the stretch'],
    cues: [
      'Pulleys high, a handle in each hand, one foot forward and a slight lean.',
      'Keep a fixed soft bend in your elbows and sweep your hands together in front of your chest.',
      'Open slowly until you feel a stretch across your chest. Your elbows shouldn’t bend and straighten.',
    ],
  },

  // Back
  'pull-up': {
    view: 'front',
    floor: false,
    keys: [
      {
        hip: [100, 121],
        torso: 0,
        wrists: [
          [70, 35],
          [130, 35],
        ],
        ankles: [
          { from: 'hip', at: [-3, 51] },
          { from: 'hip', at: [3, 51] },
        ],
        thigh: 0.95,
        shin: 0.55,
      },
      {
        hip: [100, 82],
        torso: 0,
        wrists: [
          [70, 35],
          [130, 35],
        ],
        ankles: [
          { from: 'hip', at: [-3, 51] },
          { from: 'hip', at: [3, 51] },
        ],
        thigh: 0.95,
        shin: 0.55,
      },
    ],
    bends: { elbows: [-1, 1] },
    tempo: [1.0, 0.3, 1.5, 0.4],
    props: [{ kind: 'rod', from: [36, 30], to: [164, 30], w: 5, back: true }],
    say: ['Pull your elbows down to your ribs', 'Lower all the way'],
    cues: [
      'Hang with your hands just wider than your shoulders and your arms straight.',
      'Pull your elbows down toward your ribs until your chin is over the bar.',
      'Lower all the way under control. No kicking or swinging.',
    ],
  },
  'lat-pulldown': {
    view: 'front',
    keys: [
      {
        hip: [100, 142],
        torso: 0,
        wrists: [
          [68, 58],
          [132, 58],
        ],
        ankles: [
          [86, 184],
          [114, 184],
        ],
        thigh: 0.35,
      },
      {
        hip: [100, 142],
        torso: 0,
        wrists: [
          [69, 101],
          [131, 101],
        ],
        ankles: [
          [86, 184],
          [114, 184],
        ],
        thigh: 0.35,
      },
    ],
    bends: { elbows: [-1, 1] },
    tempo: [1.0, 0.4, 1.5, 0.3],
    props: [
      { kind: 'shape', d: box(70, 149, 130, 156) },
      { kind: 'rod', from: [100, 156], to: [100, 189], w: 6, back: true },
      { kind: 'wheel', at: [100, 6], r: 5 },
      { kind: 'cable', from: [100, 6], to: { ref: 'gripMid' } },
      { kind: 'barbell' },
      { kind: 'rod', from: [74, 131], to: [126, 131], w: 7 },
    ],
    say: ['Pull to your upper chest', 'Let the arms go up slowly'],
    cues: [
      'Thighs locked under the pads, hands just wider than your shoulders.',
      'Lean back a little and pull the bar to your upper chest, driving your elbows down.',
      'Let the bar rise slowly until your arms are straight and you feel the lats stretch.',
    ],
  },
  'barbell-row': {
    view: 'side',
    keys: [
      { hip: [86, 118], torso: 68, ankles: [102, 184], wrists: [123, 147] },
      { hip: [86, 118], torso: 68, ankles: [102, 184], wrists: [106, 124] },
    ],
    tempo: [0.9, 0.4, 1.3, 0.3],
    props: [backLine(6), barbellSide()],
    say: ['Row to your lower ribs', 'Lower without standing up'],
    cues: [
      'Hinge until your torso is around 45° or lower, back flat, knees soft.',
      'Pull the bar to your lower ribs, elbows going back past your body.',
      'Lower under control and stay bent over between reps.',
    ],
  },
  'cable-row': {
    view: 'side',
    keys: [
      { hip: [72, 158], torso: 12, ankles: [140, 166], feet: 75, wrists: [118, 140] },
      { hip: [72, 158], torso: -6, ankles: [140, 166], feet: 75, wrists: [92, 142] },
    ],
    tempo: [1.0, 0.4, 1.4, 0.3],
    props: [
      ...flatBench(38, 104, 166),
      { kind: 'rod', from: [151, 150], to: [155, 186], w: 5, back: true },
      { kind: 'rod', from: [180, 110], to: [180, 189], w: 8, back: true },
      { kind: 'wheel', at: [174, 152], r: 5 },
      { kind: 'cable', from: [174, 152], to: { ref: 'gripN' } },
      { kind: 'wheel', at: { ref: 'gripN' }, r: 3.5 },
    ],
    say: ['Pull to your belly, chest up', 'Arms forward slowly'],
    cues: [
      'Sit tall with your knees soft and your arms straight in front of you.',
      'Pull the handle to your belly, elbows back, chest up.',
      'Let your arms go straight again slowly. Don’t rock your torso to move the weight.',
    ],
  },
  'db-row': {
    view: 'side',
    keys: [
      { hip: [64, 114], torso: 80, ankles: [[70, 183], [28, 146]], feetRel: [null, 70], wrists: [[106, 150], [118, 148]], hands: [0, -70] },
      { hip: [64, 114], torso: 80, ankles: [[70, 183], [28, 146]], feetRel: [null, 70], wrists: [[84, 112], [118, 148]], hands: [0, -70] },
    ],
    tempo: [0.9, 0.4, 1.3, 0.3],
    props: [...flatBench(24, 128, 152), { kind: 'dumbbells', look: 'side', hands: 'near' }],
    say: ['Pull toward your hip', 'Lower until your arm is straight'],
    cues: [
      'One hand and knee on the bench, back flat, the dumbbell hanging under your shoulder.',
      'Pull the dumbbell toward your hip, keeping your elbow close to your side.',
      'Lower until your arm is straight. Don’t twist your torso to lift it.',
    ],
  },
  shrug: {
    view: 'front',
    keys: [frontStand(), frontStand({ shrug: 8 })],
    tempo: [0.8, 0.8, 1.2, 0.4],
    props: [{ kind: 'dumbbells', look: 'end' }],
    say: ['Shoulders up to your ears, hold', 'Lower slowly'],
    cues: [
      'Stand tall with the dumbbells at your sides and your arms straight.',
      'Raise your shoulders straight up toward your ears and hold for a moment.',
      'Lower slowly. Don’t roll your shoulders or bend your arms.',
    ],
  },
  deadlift: {
    view: 'side',
    keys: [
      { hip: [67.1, 136.7], torso: 68, ankles: FEET, wrists: [105.5, 169] },
      { hip: [100, 116], torso: -2, ankles: FEET, wrists: [104, 121] },
    ],
    tempo: [1.2, 0.5, 1.4, 0.5],
    props: [barPath(105, 60), barbellSide()],
    say: ['Push the floor away, bar close', 'Hips back, lower the bar'],
    cues: [
      'Bar over your mid-foot, shins close to it, back flat, shoulders just in front of the bar.',
      'Push the floor away and keep the bar against your legs as you stand up.',
      'Finish tall with your hips locked, without leaning back. Lower by pushing your hips back first.',
    ],
  },
  'back-extension': {
    view: 'side',
    keys: [
      { hip: [104, 114], torso: 45, ankles: [57.3, 160.7], feetRel: 0, upper: 0.6, wrists: { from: 'shoulder', at: [10, 12], body: true } },
      { hip: [104, 114], torso: 158, ankles: [57.3, 160.7], feetRel: 0, upper: 0.6, wrists: { from: 'shoulder', at: [10, 12], body: true } },
    ],
    tempo: [1.4, 0.2, 1.1, 0.5],
    props: [
      { kind: 'rod', from: [44, 188], to: [112, 126], w: 6, back: true },
      { kind: 'wheel', at: [112, 123], r: 7 },
      { kind: 'wheel', at: [50, 157], r: 5 },
    ],
    say: ['Bend at the hips, back flat', 'Rise to a straight line'],
    cues: [
      'Set the pad just below your hips with your feet anchored and your body in a straight line.',
      'Bend at the hips to lower your chest, keeping your back flat.',
      'Rise until your body is straight again. Don’t arch past that line.',
    ],
  },

  // Biceps
  'barbell-curl': {
    view: 'side',
    keys: curlKeys,
    tempo: [1.0, 0.3, 1.5, 0.3],
    props: [barbellSide(12)],
    say: ['Curl up, elbows still', 'Lower all the way'],
    cues: [
      'Stand tall with a shoulder-width underhand grip and your elbows at your sides.',
      'Curl the bar up by bending only at the elbows.',
      'Lower all the way down slowly. Don’t swing your hips to get it up.',
    ],
  },
  'db-curl': {
    view: 'side',
    keys: curlKeys,
    tempo: [1.0, 0.3, 1.5, 0.3],
    props: [{ kind: 'dumbbells', look: 'end' }],
    say: ['Curl up, squeeze', 'Lower all the way'],
    cues: [
      'Dumbbells at your sides with your palms facing forward.',
      'Curl up with your elbows pinned to your sides and squeeze at the top.',
      'Lower slowly until your arms are fully straight.',
    ],
  },
  'hammer-curl': {
    view: 'side',
    keys: curlKeys,
    tempo: [1.0, 0.3, 1.5, 0.3],
    props: [{ kind: 'dumbbells', look: 'side' }],
    say: ['Curl up, thumbs up', 'Lower all the way'],
    cues: [
      'Dumbbells at your sides, palms facing each other.',
      'Curl up with your thumbs pointing up and your elbows still.',
      'Lower slowly. The thumbs-up grip works the brachialis and forearm more than regular curls.',
    ],
  },

  // Triceps
  'triceps-pushdown': {
    view: 'side',
    keys: [stand({ torso: 8, wrists: { from: 'shoulder', at: [18, 18] } }), stand({ torso: 8, wrists: { from: 'shoulder', at: [5, 45] } })],
    tempo: [0.9, 0.4, 1.4, 0.3],
    props: [
      { kind: 'rod', from: [172, 14], to: [172, 189], w: 8, back: true },
      { kind: 'wheel', at: [164, 22], r: 5 },
      { kind: 'cable', from: [164, 22], to: { ref: 'gripN' } },
      { kind: 'wheel', at: { ref: 'gripN' }, r: 3.5 },
    ],
    say: ['Push down, arms straight', 'Forearms up, elbows still'],
    cues: [
      'Stand close to a high pulley with your elbows tucked at your sides.',
      'Push down until your arms are straight. Only your forearms move.',
      'Let your forearms come up to about level with the floor, keeping your elbows pinned.',
    ],
  },
  'overhead-triceps-extension': {
    view: 'side',
    keys: [
      {
        hip: [98, 117],
        torso: 18,
        ankles: [
          [118, 184],
          [78, 180],
        ],
        feet: [0, -20],
        wrists: { from: 'shoulder', at: [-7, -9], body: true },
      },
      {
        hip: [98, 117],
        torso: 18,
        ankles: [
          [118, 184],
          [78, 180],
        ],
        feet: [0, -20],
        wrists: { from: 'shoulder', at: [5, -45], body: true },
      },
    ],
    tempo: [1.0, 0.3, 1.5, 0.4],
    props: [
      { kind: 'rod', from: [16, 30], to: [16, 189], w: 8, back: true },
      { kind: 'wheel', at: [24, 120], r: 5 },
      { kind: 'cable', from: [24, 120], to: { ref: 'gripN' } },
      { kind: 'wheel', at: { ref: 'gripN' }, r: 3.5 },
    ],
    say: ['Straighten overhead', 'Lower behind your head, stretch'],
    cues: [
      'Face away from the pulley with the rope behind your head and your elbows pointing up.',
      'Straighten your arms overhead, keeping your upper arms still and close to your head.',
      'Lower behind your head into a deep stretch. Working with the arms overhead is what trains the long head.',
    ],
  },
  'skull-crusher': {
    view: 'side',
    keys: [lying({ wrists: [56, 96] }), lying({ wrists: [42, 120] })],
    tempo: [1.4, 0.2, 1.0, 0.4],
    props: [...BENCH, barbellSide(12)],
    say: ['Bend the elbows, bar to your forehead', 'Straighten your arms'],
    cues: [
      'Lie on a bench holding the bar over your chest with a narrow grip.',
      'Bend only at the elbows to lower the bar toward your forehead or just behind your head.',
      'Straighten your arms. Your upper arms stay angled slightly back and don’t move.',
    ],
  },
  'close-grip-bench': {
    view: 'side',
    keys: [lying({}), lying({ upper: 0.75, wrists: [78, 127] })],
    tempo: [1.6, 0.2, 1.0, 0.5],
    props: [...BENCH, barbellSide()],
    say: ['Lower to your lower chest', 'Press, straighten the elbows'],
    cues: [
      'Grip the bar about shoulder-width apart with your elbows tucked close to your sides.',
      'Lower the bar to your lower chest.',
      'Press up, thinking about straightening your elbows. It’s a triceps press, not a wide bench.',
    ],
  },

  // Forearms
  'wrist-curl': {
    view: 'side',
    keys: wristCurlKeys(65, -55),
    tempo: [0.8, 0.3, 1.2, 0.3],
    props: [...SEAT, { kind: 'dumbbells', look: 'end', hands: 'near' }],
    say: ['Curl the wrist up', 'Let it roll down'],
    cues: [
      'Sit with your forearms on your thighs, palms up, wrists just past your knees.',
      'Let the dumbbell roll down toward your fingers, then curl your wrist up.',
      'Only your wrist moves. Your forearm stays flat on your leg.',
    ],
  },
  'reverse-curl': {
    view: 'side',
    keys: curlKeys,
    tempo: [1.0, 0.3, 1.5, 0.3],
    props: [barbellSide(10)],
    say: ['Curl up, wrists straight', 'Lower slowly'],
    cues: [
      'Hold the bar with an overhand grip, shoulder-width apart, elbows at your sides.',
      'Curl up, keeping your wrists straight and in line with your forearms.',
      'Lower slowly. Use less weight than for regular curls.',
    ],
  },
  'reverse-wrist-curl': {
    view: 'side',
    keys: wristCurlKeys(55, -50),
    tempo: [0.8, 0.3, 1.2, 0.3],
    props: [...SEAT, { kind: 'dumbbells', look: 'end', hands: 'near' }],
    say: ['Lift the back of your hand', 'Lower slowly'],
    cues: [
      'Sit with your forearms on your thighs, palms down, wrists just past your knees.',
      'Raise the back of your hand as high as you can. Only your wrist moves.',
      'Lower slowly. A light weight is plenty.',
    ],
  },

  // Abs
  crunch: {
    view: 'side',
    keys: [
      { hip: [108, 180], torso: -90, ankles: [146, 184], upper: 0.6, wrists: { from: 'shoulder', at: [9, 10], body: true } },
      { hip: [108, 180], torso: -84, spine: 34, head: 10, ankles: [146, 184], upper: 0.6, wrists: { from: 'shoulder', at: [9, 10], body: true } },
    ],
    tempo: [0.9, 0.4, 1.3, 0.4],
    say: ['Curl your ribs toward your hips', 'Lower slowly'],
    cues: [
      'Lie on your back with knees bent, feet flat, and hands crossed on your chest or lightly at your temples.',
      'Curl your ribs toward your hips until your shoulder blades lift off the floor.',
      'Lower slowly. Don’t pull on your neck. Your lower back stays down.',
    ],
  },
  'cable-crunch': {
    view: 'side',
    keys: [
      { hip: [96, 148], torso: 10, ankles: [64, 184], feetRel: 85, upper: 0.7, wrists: { from: 'shoulder', at: [8, -10], body: true } },
      { hip: [96, 148], torso: 38, spine: 75, head: 15, ankles: [64, 184], feetRel: 85, upper: 0.7, wrists: { from: 'shoulder', at: [8, -10], body: true } },
    ],
    tempo: [1.0, 0.4, 1.3, 0.3],
    props: [
      { kind: 'rod', from: [178, 10], to: [178, 189], w: 8, back: true },
      { kind: 'wheel', at: [170, 18], r: 5 },
      { kind: 'cable', from: [170, 18], to: { ref: 'gripN' } },
    ],
    say: ['Round down toward your knees', 'Come back up'],
    cues: [
      'Kneel facing a high pulley with the rope held beside your head.',
      'Curl your chest down toward your knees by rounding your back. Your hips stay still.',
      'Come back up slowly until your back is straight. Don’t just sit back on your heels.',
    ],
  },
  'hanging-leg-raise': {
    view: 'side',
    floor: false,
    keys: [
      { hip: [100, 119], torso: 0, wrists: [100, 33], hands: 0, ankles: { from: 'hip', at: [3, 68] }, feetRel: 30 },
      { hip: [106, 118], torso: -14, spine: 14, wrists: [100, 33], ankles: { from: 'hip', at: [67, -6] }, feetRel: 30 },
    ],
    tempo: [1.1, 0.4, 1.6, 0.4],
    props: [{ kind: 'wheel', at: [100, 27], r: 4.5 }],
    say: ['Raise your legs, curl the hips up', 'Lower without swinging'],
    cues: [
      'Hang from a bar with your arms straight and your legs together.',
      'Raise your legs to at least hip height, curling your pelvis up at the top.',
      'Lower slowly. Stop the swing before the next rep.',
    ],
  },
  plank: {
    view: 'side',
    keys: [
      { hip: [97, 163], torso: 80, wrists: [158, 183], ankles: [30, 173], feetRel: 0 },
      { hip: [97, 163], torso: 80, wrists: [158, 183], ankles: [30, 173], feetRel: 0 },
    ],
    props: [backLine(62)],
    say: ['Hold, body straight', 'Breathe, keep the line'],
    cues: [
      'Forearms on the floor with your elbows under your shoulders.',
      'Make one straight line from head to heels: brace your abs and squeeze your glutes.',
      'Don’t let your hips sag or rise. Keep breathing.',
    ],
  },
  'side-plank': {
    view: 'front',
    keys: [
      {
        hip: [100, 167],
        torso: 77,
        upper: [1, 0.7],
        fore: [1, 0.4],
        wrists: [
          [136, 100],
          [150, 186],
        ],
        ankles: [
          [34, 176],
          [34, 184],
        ],
      },
      {
        hip: [100, 167],
        torso: 77,
        upper: [1, 0.7],
        fore: [1, 0.4],
        wrists: [
          [136, 100],
          [150, 186],
        ],
        ankles: [
          [34, 176],
          [34, 184],
        ],
      },
    ],
    props: [backLine(60)],
    say: ['Hold, hips up', 'Breathe, keep the line'],
    cues: [
      'Lie on your side with your elbow under your shoulder and your feet stacked.',
      'Lift your hips until your body is one straight line from head to feet.',
      'Hold without letting your hips drop. Switch sides.',
    ],
  },

  // Glutes
  'hip-thrust': {
    view: 'side',
    keys: [
      { hip: [86, 178], torso: -43, head: 15, ankles: [135, 184], upper: 0.7, wrists: { from: 'hip', at: [15, -3], body: true } },
      { hip: [100, 148], torso: -90, head: 15, ankles: [135, 184], upper: 0.7, wrists: { from: 'hip', at: [15, -3], body: true } },
    ],
    tempo: [1.0, 0.6, 1.3, 0.3],
    props: [...flatBench(8, 58, 158), { kind: 'plate', at: { ref: 'hip', at: [14, 0], body: true } }],
    say: ['Drive your hips up, squeeze', 'Lower under control'],
    cues: [
      'Upper back on the edge of a bench, bar padded over your hips, feet flat about hip-width apart.',
      'Drive through your heels to lift your hips until your body is flat from shoulders to knees.',
      'Squeeze your glutes at the top with your chin tucked. Don’t arch your lower back to get higher.',
    ],
  },
  lunge: {
    view: 'side',
    keys: [
      { hip: [99, 123], torso: 2, ankles: [[130, 184], [68, 175]], feet: [0, -35], wrists: armsDown },
      { hip: [96, 148], torso: 4, ankles: [[130, 184], [62, 172]], feet: [0, -50], wrists: armsDown },
    ],
    tempo: [1.2, 0.3, 1.0, 0.4],
    props: [{ kind: 'dumbbells', look: 'side' }],
    say: ['Lower until both knees are about 90°', 'Push through the front heel'],
    cues: [
      'Take a long step forward and keep your torso upright.',
      'Lower until both knees are bent to about 90°, the back knee just above the floor.',
      'Push through your front heel and step through into the next rep.',
    ],
  },
  'bulgarian-split-squat': {
    view: 'side',
    keys: [
      { hip: [100, 118], torso: 8, ankles: [[128, 184], [50, 146]], feetRel: [null, 80], wrists: armsDown },
      { hip: [96, 148], torso: 12, ankles: [[128, 184], [50, 146]], feetRel: [null, 80], wrists: armsDown },
    ],
    tempo: [1.3, 0.2, 1.0, 0.4],
    props: [...flatBench(14, 58, 152), { kind: 'dumbbells', look: 'side' }],
    say: ['Lower straight down', 'Push up through the front foot'],
    cues: [
      'Rear foot on a bench behind you, front foot far enough forward that your knee stays over your foot.',
      'Lower straight down until your front thigh is about level with the floor.',
      'Push through your front foot to stand, keeping the front knee in line with your toes.',
    ],
  },

  // Quads
  squat: {
    view: 'side',
    keys: [
      stand({ upper: 0.7, wrists: { from: 'shoulder', at: [-4, -1], body: true } }),
      { hip: [82, 156], torso: 40, ankles: FEET, upper: 0.7, wrists: { from: 'shoulder', at: [-4, -1], body: true } },
    ],
    tempo: [1.5, 0.2, 1.1, 0.5],
    bends: { elbows: [-1, -1] },
    props: [barPath(105, 60), { kind: 'plate', at: { ref: 'top', at: [-8, 4], body: true }, r: 13 }],
    say: ['Sit down between your heels', 'Drive up, chest up'],
    cues: [
      'Bar across your upper back, feet about shoulder-width apart, toes turned out a little.',
      'Sit down between your heels with your knees going out over your toes and your chest up.',
      'Go to at least parallel, then drive up. Keep your heels down and the bar over your mid-foot.',
    ],
  },
  'leg-press': {
    view: 'side',
    keys: [
      { hip: [70, 152], torso: -55, ankles: [116, 106], feetRel: 0, wrists: { from: 'hip', at: [8, 2] } },
      { hip: [70, 152], torso: -55, ankles: [97, 125], feetRel: 0, wrists: { from: 'hip', at: [8, 2] } },
    ],
    tempo: [1.4, 0.2, 1.0, 0.4],
    props: [
      { kind: 'rod', from: [64, 163], to: [20, 131], w: 8, back: true },
      { kind: 'shape', d: box(52, 162, 96, 168) },
      { kind: 'rod', from: [103, 151], to: [182, 72], w: 4, back: true },
      { kind: 'rod', from: { ref: 'ankleN', at: [-8, -18] }, to: { ref: 'ankleN', at: [18, 8] }, w: 6 },
    ],
    say: ['Lower until your knees are about 90°', 'Press, don’t lock out'],
    cues: [
      'Back and hips flat against the pad, feet shoulder-width apart in the middle of the platform.',
      'Lower until your knees are bent to about 90°, without your lower back lifting off the pad.',
      'Press the platform away, stopping just short of locking your knees hard.',
    ],
  },
  'leg-extension': {
    view: 'side',
    keys: [
      { hip: [84, 146], torso: -12, ankles: [113, 180], feetRel: 0, wrists: { from: 'hip', at: [6, 4] } },
      { hip: [84, 146], torso: -12, ankles: [152, 144], feetRel: 0, wrists: { from: 'hip', at: [6, 4] } },
    ],
    tempo: [1.0, 0.5, 1.4, 0.3],
    props: [
      { kind: 'shape', d: box(58, 153, 118, 160) },
      { kind: 'rod', from: [74, 150], to: [64, 92], w: 8, back: true },
      { kind: 'rod', from: [88, 160], to: [88, 189], w: 5, back: true },
      { kind: 'rod', from: [119, 147], to: { ref: 'ankleN', at: [[7, -2], [0, -8]] }, w: 4 },
      { kind: 'wheel', at: [119, 147], r: 4 },
      { kind: 'wheel', at: { ref: 'ankleN', at: [[7, -2], [0, -8]] }, r: 6 },
    ],
    say: ['Straighten your legs, squeeze', 'Lower slowly'],
    cues: [
      'Line your knee joint up with the machine’s pivot and set the pad on the front of your ankles.',
      'Straighten your legs fully and squeeze your quads at the top.',
      'Lower slowly. Hold the handles to keep your hips on the seat.',
    ],
  },

  // Hamstrings
  'romanian-deadlift': {
    view: 'side',
    keys: [
      { hip: [100, 116], torso: 0, ankles: FEET, wrists: [103, 121] },
      { hip: [78, 119], torso: 76, ankles: FEET, wrists: [105, 158] },
    ],
    tempo: [1.5, 0.3, 1.1, 0.4],
    props: [barPath(105, 60), barbellSide()],
    say: ['Push your hips back, bar down your legs', 'Drive your hips forward'],
    cues: [
      'Stand holding the bar with soft knees.',
      'Push your hips back and slide the bar down your thighs, back flat, until you feel a big hamstring stretch.',
      'Drive your hips forward to stand. Your knee bend barely changes.',
    ],
  },
  'leg-curl': {
    view: 'side',
    keys: [
      { hip: [98, 140], torso: 90, ankles: [30, 141], feetRel: 0, wrists: [156, 156] },
      { hip: [98, 140], torso: 90, ankles: [70, 108], feetRel: 0, wrists: [156, 156] },
    ],
    tempo: [1.0, 0.4, 1.5, 0.3],
    props: [
      ...flatBench(40, 150, 151),
      { kind: 'rod', from: [64, 150], to: { ref: 'ankleN', at: [[0, -8], [8, 2]] }, w: 4 },
      { kind: 'wheel', at: { ref: 'ankleN', at: [[0, -8], [8, 2]] }, r: 6 },
    ],
    say: ['Curl your heels to your glutes', 'Lower slowly'],
    cues: [
      'Lie face down with your knees just off the end of the pad and the roller above your heels.',
      'Curl the pad toward your glutes as far as you can.',
      'Lower slowly, keeping your hips pressed into the bench.',
    ],
  },

  // Calves
  'standing-calf-raise': {
    view: 'side',
    keys: [
      { hip: [92.6, 101.9], torso: 0, ankles: [90.65, 170.5], feet: 20, upper: 0.65, wrists: { from: 'shoulder', at: [9, -3] } },
      { hip: [99.6, 91.6], torso: 0, ankles: [97.6, 160.2], feet: -35, upper: 0.65, wrists: { from: 'shoulder', at: [9, -3] } },
    ],
    tempo: [0.8, 0.8, 1.2, 0.8],
    props: [{ kind: 'shape', d: box(104, 172, 160, 190) }, { kind: 'rod', from: { ref: 'top', at: [-12, -11] }, to: { ref: 'top', at: [14, -11] }, w: 9 }],
    say: ['Rise high onto your toes, hold', 'Lower into a deep stretch'],
    cues: [
      'Stand with the balls of your feet on the edge of a step and your knees straight.',
      'Lower your heels for a full stretch and pause there.',
      'Rise as high as you can onto your toes and squeeze. Straight knees work the gastrocnemius.',
    ],
  },
  'seated-calf-raise': {
    view: 'side',
    keys: [
      { hip: [78, 142], torso: 5, ankles: [114.65, 172.5], feet: 20, wrists: [104, 134] },
      { hip: [78, 142], torso: 5, ankles: [121.6, 162.2], feet: -35, wrists: [104, 127] },
    ],
    tempo: [0.8, 0.8, 1.2, 0.8],
    props: [
      ...flatBench(48, 100, 150),
      { kind: 'shape', d: box(124, 174, 160, 190) },
      { kind: 'rod', from: { ref: 'kneeN', at: [-14, -10] }, to: { ref: 'kneeN', at: [6, -10] }, w: 8 },
    ],
    say: ['Rise onto your toes', 'Lower for a deep stretch'],
    cues: [
      'Sit with the pad on your thighs just above the knees and the balls of your feet on the platform.',
      'Lower your heels for a deep stretch.',
      'Rise high onto your toes. Bent knees shift the work to the soleus.',
    ],
  },

  // Added with the four-day starter plan
  'seated-overhead-press': {
    view: 'side',
    keys: [
      { hip: [96, 146], torso: -6, head: -10, ankles: [136, 184], upper: 0.7, wrists: { from: 'shoulder', at: [7, -4] } },
      { hip: [96, 146], torso: -6, ankles: [136, 184], wrists: { from: 'shoulder', at: [3, -47] } },
    ],
    tempo: [1.0, 0.4, 1.4, 0.4],
    props: [...flatBench(70, 122, 153), { kind: 'rod', from: [85, 150], to: [78, 86], w: 8, back: true }, barbellSide()],
    say: ['Press straight up, head through', 'Lower to your upper chest'],
    cues: [
      'Sit tall with your back on the pad, the bar on the front of your shoulders, hands just outside them.',
      'Press straight up, moving your head back a little so the bar clears your chin, then bring your head through.',
      'Lower under control to your upper chest. Keep your back on the pad instead of arching.',
    ],
  },
  'chest-supported-row': {
    view: 'side',
    keys: [
      { hip: [82, 130], torso: 52, ankles: [70, 184], wrists: [115, 151] },
      { hip: [82, 130], torso: 52, ankles: [70, 184], wrists: [98, 121] },
    ],
    tempo: [0.9, 0.4, 1.3, 0.3],
    props: [
      { kind: 'shape', d: box(66, 141, 98, 147) },
      { kind: 'rod', from: [93, 144], to: [132, 113], w: 8, back: true },
      { kind: 'rod', from: [98, 147], to: [98, 189], w: 4, back: true },
      { kind: 'rod', from: [132, 116], to: [132, 189], w: 4, back: true },
      { kind: 'dumbbells', look: 'end' },
    ],
    say: ['Row your elbows back', 'Lower until your arms hang straight'],
    cues: [
      'Lie face down on a bench set to 30–45°, chest on the pad, dumbbells hanging under your shoulders.',
      'Row the dumbbells toward your lower ribs, driving your elbows back past your body.',
      'Lower until your arms are straight. The pad stops you using your lower back or swinging.',
    ],
  },
  'straight-arm-pulldown': {
    view: 'side',
    keys: [
      { hip: [94, 118], torso: 15, ankles: FEET, wrists: { from: 'shoulder', angle: 135, reach: 47 } },
      { hip: [94, 118], torso: 15, ankles: FEET, wrists: { from: 'shoulder', angle: 20, reach: 47 } },
    ],
    tempo: [1.0, 0.4, 1.5, 0.3],
    props: [
      { kind: 'rod', from: [186, 14], to: [186, 189], w: 8, back: true },
      { kind: 'wheel', at: [178, 22], r: 5 },
      { kind: 'cable', from: [178, 22], to: { ref: 'gripN' } },
      { kind: 'wheel', at: { ref: 'gripN' }, r: 3.5 },
    ],
    say: ['Sweep the bar down to your thighs, arms straight', 'Let your arms rise slowly'],
    cues: [
      'Face a high pulley, step back and hinge forward a little, arms straight out in front holding the bar.',
      'Keep your arms straight and sweep the bar down in an arc to your thighs, squeezing your lats.',
      'Let your arms rise slowly until you feel the lats stretch. Bending the elbows turns it into a pushdown.',
    ],
  },
  'incline-db-curl': {
    view: 'side',
    keys: [
      { hip: [92, 146], torso: -35, ankles: [136, 184], wrists: { from: 'shoulder', at: [1, 47] } },
      { hip: [92, 146], torso: -35, ankles: [136, 184], wrists: { from: 'shoulder', at: [10.5, 8.8] } },
    ],
    tempo: [1.0, 0.3, 1.6, 0.4],
    props: [...flatBench(80, 126, 153), { kind: 'rod', from: [82, 153], to: [52, 110], w: 8, back: true }, { kind: 'dumbbells', look: 'end' }],
    say: ['Curl up, upper arms still', 'Lower all the way into the stretch'],
    cues: [
      'Sit back on a bench set to 45–60° and let your arms hang straight down behind your body.',
      'Curl the dumbbells up without letting your elbows swing forward.',
      'Lower all the way. The stretched start position works the long head of the biceps.',
    ],
  },
  // ---------- more exercises ----------

  // Chest
  'decline-bench-press': {
    view: 'side',
    keys: [
      { hip: [112, 126], torso: -108, ankles: [146, 152], feetRel: 10, wrists: [84, 95] },
      { hip: [112, 126], torso: -108, ankles: [146, 152], feetRel: 10, upper: 0.62, wrists: [90, 124] },
    ],
    tempo: [1.6, 0.2, 1.0, 0.5],
    props: [
      { kind: 'rod', from: [128, 133], to: [40, 165], w: 8, back: true },
      { kind: 'rod', from: [112, 138], to: [112, 189], w: 4, back: true },
      { kind: 'rod', from: [56, 160], to: [56, 189], w: 4, back: true },
      { kind: 'rod', from: [154, 146], to: [154, 189], w: 4, back: true },
      { kind: 'wheel', at: [153, 145], r: 6 },
      barbellSide(),
    ],
    say: ['Lower to your lower chest', 'Press up'],
    cues: [
      'Hook your legs under the pads and lie back with your shoulder blades pulled together, the bar over your lower chest.',
      'Lower the bar to your lower chest with your elbows about 45° from your sides.',
      'Press straight up. Have a spotter or use safeties: getting stuck head-down is harder to escape.',
    ],
  },
  'machine-chest-press': {
    view: 'side',
    keys: [
      seatedKey({ torso: -4, upper: 0.7, wrists: { from: 'shoulder', at: [12, 10] } }),
      seatedKey({ torso: -4, wrists: { from: 'shoulder', at: [46, 10] } }),
    ],
    tempo: [1.0, 0.3, 1.5, 0.3],
    props: [
      ...SEATED_BACK,
      { kind: 'rod', from: [174, 40], to: [174, 189], w: 8, back: true },
      { kind: 'rod', from: { ref: 'gripN' }, to: { ref: 'gripN', at: [30, 0] }, w: 4, back: true },
      { kind: 'rod', from: { ref: 'gripN', at: [0, -7] }, to: { ref: 'gripN', at: [0, 7] }, w: 5 },
    ],
    say: ['Press the handles away', 'Bring them back to your chest'],
    cues: [
      'Set the seat so the handles line up with your mid-chest, back flat against the pad.',
      'Press forward until your arms are straight, without letting your shoulders roll forward off the pad.',
      'Bring the handles back slowly until you feel a stretch across your chest.',
    ],
  },
  'pec-deck': {
    view: 'front',
    keys: [
      frontSeat({
        wrists: [
          [44, 100],
          [156, 100],
        ],
      }),
      frontSeat({
        upper: 0.55,
        fore: 0.9,
        wrists: [
          [97, 114],
          [103, 114],
        ],
      }),
    ],
    bends: { elbows: [-1, 1] },
    tempo: [1.1, 0.4, 1.5, 0.3],
    props: [
      { kind: 'shape', d: box(84, 56, 116, 140) },
      ...FRONT_SEAT,
      { kind: 'rod', from: [60, 34], to: [140, 34], w: 6, back: true },
      { kind: 'wheel', at: [72, 34], r: 4, back: true },
      { kind: 'wheel', at: [128, 34], r: 4, back: true },
      { kind: 'rod', from: [72, 34], to: { ref: 'gripN' }, w: 3, back: true },
      { kind: 'rod', from: [128, 34], to: { ref: 'gripF' }, w: 3, back: true },
    ],
    say: ['Bring the handles together', 'Open slowly, feel the stretch'],
    cues: [
      'Set the seat so the handles are at chest height, back against the pad.',
      'With a slight bend in your elbows, bring the handles together in front of your chest and squeeze.',
      'Open slowly until you feel a stretch, without letting the weights touch down.',
    ],
  },
  'db-fly': {
    // Seen from above, lying on the bench: the arc of the arms is what matters, and a side view hides it.
    view: 'front',
    floor: false,
    keys: [
      frontStand({
        upper: 0.35,
        fore: 0.35,
        wrists: [
          [96, 88],
          [104, 88],
        ],
      }),
      frontStand({
        wrists: [
          [44, 80],
          [156, 80],
        ],
      }),
    ],
    tempo: [1.5, 0.3, 1.1, 0.4],
    props: [{ kind: 'shape', d: box(80, 46, 120, 168) }, { kind: 'dumbbells', look: 'end' }],
    say: ['Open your arms wide, slight bend', 'Hug them back over your chest'],
    cues: [
      'Lie on a flat bench with the dumbbells over your chest, palms facing each other, elbows slightly bent.',
      'Open your arms out to the sides in a wide arc until you feel a stretch across your chest. The elbow bend stays fixed.',
      'Bring them back up as if hugging a tree. Go lighter than for presses and stop before your shoulders feel strained.',
    ],
  },
  'low-cable-fly': {
    view: 'front',
    keys: [
      frontStand({
        wrists: [
          [58, 114],
          [142, 114],
        ],
      }),
      frontStand({
        upper: 0.55,
        fore: 0.9,
        wrists: [
          [97, 84],
          [103, 84],
        ],
      }),
    ],
    tempo: [1.1, 0.4, 1.5, 0.3],
    props: [
      { kind: 'rod', from: [10, 20], to: [10, 189], w: 8, back: true },
      { kind: 'rod', from: [190, 20], to: [190, 189], w: 8, back: true },
      { kind: 'wheel', at: [17, 178], r: 5 },
      { kind: 'wheel', at: [183, 178], r: 5 },
      { kind: 'cable', from: [17, 178], to: { ref: 'gripN' } },
      { kind: 'cable', from: [183, 178], to: { ref: 'gripF' } },
    ],
    say: ['Sweep up and together', 'Lower out wide'],
    cues: [
      'Set both pulleys low and stand in the middle with a handle in each hand, arms down and out.',
      'Sweep your hands up and together to about chin height, keeping a soft fixed bend in your elbows.',
      'Lower slowly back out and down. Sweeping upward puts the work on the upper chest.',
    ],
  },

  // Shoulders
  'arnold-press': {
    view: 'side',
    keys: [
      seatedKey({ upper: 0.95, wrists: { from: 'shoulder', at: [12, -12] } }),
      seatedKey({ wrists: { from: 'shoulder', at: [3, -45] } }),
    ],
    tempo: [1.2, 0.3, 1.5, 0.4],
    props: [...SEATED_BACK, { kind: 'dumbbells', look: 'side' }],
    say: ['Turn the palms out as you press up', 'Lower, turning the palms back to you'],
    cues: [
      'Sit tall with the dumbbells in front of your shoulders, palms facing you and elbows in front.',
      'Press up while turning your palms to face forward, finishing with your arms straight overhead.',
      'Reverse the turn on the way down. Keep it smooth and your lower back against the pad.',
    ],
  },
  'machine-shoulder-press': {
    view: 'side',
    keys: [
      seatedKey({ upper: 0.72, wrists: { from: 'shoulder', at: [6, -5] } }),
      seatedKey({ wrists: { from: 'shoulder', at: [3, -45] } }),
    ],
    tempo: [1.0, 0.3, 1.4, 0.4],
    props: [
      ...SEATED_BACK,
      { kind: 'rod', from: [62, 20], to: [62, 189], w: 8, back: true },
      { kind: 'rod', from: { ref: 'gripN' }, to: { ref: 'gripN', at: [-30, 4] }, w: 4, back: true },
      { kind: 'wheel', at: { ref: 'gripN' }, r: 3.5 },
    ],
    say: ['Press up', 'Lower to shoulder height'],
    cues: [
      'Set the seat so the handles start at about shoulder height, back flat on the pad.',
      'Press up until your arms are straight, without arching your lower back off the pad.',
      'Lower under control to shoulder height. The machine guides the path, so focus on pushing hard.',
    ],
  },
  'front-raise': {
    view: 'side',
    keys: [
      stand({ wrists: { from: 'shoulder', angle: 8, reach: 46 } }),
      stand({ wrists: { from: 'shoulder', angle: 88, reach: 46 } }),
    ],
    tempo: [1.0, 0.3, 1.6, 0.3],
    props: [{ kind: 'dumbbells', look: 'end' }],
    say: ['Raise in front to shoulder height', 'Lower slowly'],
    cues: [
      'Stand tall with the dumbbells in front of your thighs and a slight bend in your elbows.',
      'Raise them in front of you to shoulder height, without leaning back.',
      'Lower slowly. Presses already work the front delts a lot, so a few light sets are plenty.',
    ],
  },
  'upright-row': {
    view: 'front',
    keys: [
      frontStand({
        wrists: [
          [82, 120],
          [118, 120],
        ],
      }),
      frontStand({
        wrists: [
          [76, 93],
          [124, 93],
        ],
      }),
    ],
    tempo: [1.0, 0.4, 1.4, 0.3],
    props: [{ kind: 'barbell' }],
    say: ['Lead with the elbows, bar to mid-chest', 'Lower slowly'],
    cues: [
      'Hold the bar with your hands a little wider than shoulder-width, arms hanging.',
      'Pull the bar up close to your body, leading with your elbows, until it reaches mid-chest.',
      'Stop with your elbows at shoulder height and lower slowly. A wider grip is kinder to the shoulders.',
    ],
  },
  'reverse-pec-deck': {
    view: 'front',
    keys: [
      frontSeat({
        upper: 0.55,
        fore: 0.9,
        wrists: [
          [96, 104],
          [104, 104],
        ],
      }),
      frontSeat({
        wrists: [
          [44, 98],
          [156, 98],
        ],
      }),
    ],
    tempo: [1.0, 0.5, 1.5, 0.3],
    props: [
      { kind: 'shape', d: box(84, 70, 116, 140) },
      ...FRONT_SEAT,
      { kind: 'rod', from: [60, 34], to: [140, 34], w: 6, back: true },
      { kind: 'wheel', at: [72, 34], r: 4, back: true },
      { kind: 'wheel', at: [128, 34], r: 4, back: true },
      { kind: 'rod', from: [72, 34], to: { ref: 'gripN' }, w: 3, back: true },
      { kind: 'rod', from: [128, 34], to: { ref: 'gripF' }, w: 3, back: true },
    ],
    say: ['Sweep the arms out wide', 'Bring them back in slowly'],
    cues: [
      'Sit facing the machine, chest against the pad, holding the handles in front at shoulder height.',
      'With soft elbows, sweep your arms out and back until they’re in line with your body.',
      'Return slowly. Lead with the backs of your hands and don’t shrug.',
    ],
  },

  // Back
  'chin-up': {
    view: 'front',
    floor: false,
    keys: [
      {
        hip: [100, 121],
        torso: 0,
        wrists: [
          [80, 35],
          [120, 35],
        ],
        ankles: [
          { from: 'hip', at: [-3, 51] },
          { from: 'hip', at: [3, 51] },
        ],
        thigh: 0.95,
        shin: 0.55,
      },
      {
        hip: [100, 84],
        torso: 0,
        upper: 0.8,
        wrists: [
          [80, 35],
          [120, 35],
        ],
        ankles: [
          { from: 'hip', at: [-3, 51] },
          { from: 'hip', at: [3, 51] },
        ],
        thigh: 0.95,
        shin: 0.55,
      },
    ],
    bends: { elbows: [-1, 1] },
    tempo: [1.0, 0.3, 1.5, 0.4],
    props: [{ kind: 'rod', from: [40, 30], to: [160, 30], w: 5, back: true }],
    say: ['Pull your chest to the bar', 'Lower all the way'],
    cues: [
      'Hang with your palms facing you, hands about shoulder-width apart.',
      'Pull your chest toward the bar, driving your elbows down and in, until your chin clears it.',
      'Lower all the way under control. The underhand grip brings your biceps in more than a pull-up.',
    ],
  },
  't-bar-row': {
    view: 'side',
    keys: [
      { hip: [84, 118], torso: 62, ankles: [102, 184], wrists: [119, 152] },
      { hip: [84, 118], torso: 62, ankles: [102, 184], wrists: [104, 126] },
    ],
    tempo: [0.9, 0.4, 1.3, 0.3],
    props: [
      { kind: 'rod', from: [24, 187], to: { ref: 'gripN', at: [14, -4] }, w: 4, back: true },
      { kind: 'plate', at: { ref: 'gripN', at: [12, -3] }, r: 14 },
      backLine(6),
    ],
    say: ['Row to your chest', 'Lower until your arms are straight'],
    cues: [
      'Straddle the bar, hinge until your torso is about 45°, back flat, knees soft.',
      'Row the handle toward your chest, squeezing your shoulder blades together.',
      'Lower until your arms are straight and stay bent over. Don’t jerk the weight up with your back.',
    ],
  },
  'machine-row': {
    view: 'side',
    keys: [
      { hip: [80, 150], torso: 2, ankles: [120, 184], wrists: [124, 116] },
      { hip: [80, 150], torso: 2, ankles: [120, 184], wrists: [90, 124] },
    ],
    tempo: [0.9, 0.4, 1.3, 0.3],
    props: [
      ...flatBench(56, 104, 157),
      { kind: 'rod', from: [99, 114], to: [99, 140], w: 8, back: true },
      { kind: 'rod', from: [99, 140], to: [99, 157], w: 4, back: true },
      { kind: 'rod', from: [154, 40], to: [154, 189], w: 8, back: true },
      { kind: 'rod', from: { ref: 'gripN' }, to: { ref: 'gripN', at: [28, 0] }, w: 4, back: true },
      { kind: 'rod', from: { ref: 'gripN', at: [0, -7] }, to: { ref: 'gripN', at: [0, 7] }, w: 5 },
    ],
    say: ['Row the handles back', 'Arms forward slowly'],
    cues: [
      'Sit with your chest against the pad and the handles at arm’s length.',
      'Pull the handles back, driving your elbows behind you and squeezing your shoulder blades together.',
      'Let your arms go straight again slowly. Keep your chest on the pad the whole time.',
    ],
  },
  'close-grip-pulldown': {
    view: 'side',
    keys: [
      { hip: [90, 150], torso: -10, ankles: [128, 184], wrists: { from: 'shoulder', at: [12, -46] } },
      { hip: [90, 150], torso: -10, ankles: [128, 184], wrists: { from: 'shoulder', at: [14, 10] } },
    ],
    tempo: [1.0, 0.4, 1.5, 0.3],
    props: [
      ...flatBench(64, 114, 157),
      { kind: 'rod', from: { ref: 'kneeN', at: [-14, -10] }, to: { ref: 'kneeN', at: [6, -10] }, w: 8 },
      { kind: 'wheel', at: [104, 6], r: 5 },
      { kind: 'cable', from: [104, 6], to: { ref: 'gripN' } },
      { kind: 'wheel', at: { ref: 'gripN' }, r: 3.5 },
    ],
    say: ['Pull to your upper chest', 'Let the arms go up slowly'],
    cues: [
      'Sit with your thighs under the pads, holding a close-grip handle with your arms straight up.',
      'Lean back slightly and pull the handle to your upper chest, driving your elbows down to your sides.',
      'Let your arms rise slowly until they’re straight and your lats stretch.',
    ],
  },
  'db-pullover': {
    view: 'side',
    keys: [
      lying({ wrists: { from: 'shoulder', angle: 95, reach: 44 } }),
      lying({ wrists: { from: 'shoulder', angle: 168, reach: 44 } }),
    ],
    tempo: [1.5, 0.3, 1.2, 0.4],
    props: [...BENCH, { kind: 'dumbbells', look: 'end', hands: 'near' }],
    say: ['Lower behind your head, arms long', 'Pull back over your chest'],
    cues: [
      'Lie on a bench holding one dumbbell with both hands over your chest, elbows slightly bent.',
      'Lower it in an arc behind your head until you feel a stretch in your lats and chest. The elbow bend stays fixed.',
      'Pull it back over your chest. Keep your ribs down rather than arching your back.',
    ],
  },
  'inverted-row': {
    view: 'side',
    keys: [
      { hip: [104.5, 168.9], torso: -78, ankles: [171, 182.5], feetRel: 0, wrists: [87, 116] },
      { hip: [112, 149], torso: -60, ankles: [171, 182.5], feetRel: 0, wrists: [87, 116] },
    ],
    tempo: [0.9, 0.4, 1.3, 0.3],
    props: [
      { kind: 'rod', from: [88, 114], to: [88, 189], w: 6, back: true },
      { kind: 'wheel', at: [88, 115], r: 4.5 },
    ],
    say: ['Pull your chest to the bar', 'Lower until your arms are straight'],
    cues: [
      'Lie under a bar set about waist height, hands just wider than shoulders, heels on the floor.',
      'Keep your body in one straight line and pull your chest up to the bar.',
      'Lower until your arms are straight. Bend your knees to make it easier, raise your feet to make it harder.',
    ],
  },
  'rack-pull': {
    view: 'side',
    keys: [
      { hip: [80, 124], torso: 55, ankles: FEET, wrists: [105, 146] },
      { hip: [100, 116], torso: -2, ankles: FEET, wrists: [104, 121] },
    ],
    tempo: [1.0, 0.5, 1.4, 0.5],
    props: [{ kind: 'shape', d: box(88, 166, 124, 190) }, barPath(105, 96, 162), barbellSide()],
    say: ['Stand up tall, shoulders back', 'Lower to the blocks'],
    cues: [
      'Set the bar on pins or blocks just below your knees. Grip it, back flat and shoulders over the bar.',
      'Push your hips forward and stand up tall, keeping the bar against your thighs.',
      'Finish with your shoulders back, without leaning back. Lower under control to the blocks.',
    ],
  },
  'good-morning': {
    view: 'side',
    keys: [
      stand({ upper: 0.7, wrists: { from: 'shoulder', at: [-4, -1], body: true } }),
      { hip: [80, 119], torso: 72, ankles: FEET, upper: 0.7, wrists: { from: 'shoulder', at: [-4, -1], body: true } },
    ],
    bends: { elbows: [-1, -1] },
    tempo: [1.5, 0.3, 1.1, 0.4],
    props: [backLine(6), { kind: 'plate', at: { ref: 'top', at: [-8, 4], body: true }, r: 13 }],
    say: ['Push your hips back, back flat', 'Drive your hips forward to stand'],
    cues: [
      'Bar across your upper back as for a squat, feet hip-width apart, knees soft.',
      'Push your hips back and lower your chest with a flat back until you feel your hamstrings stretch.',
      'Drive your hips forward to stand. Start light: a rounded back under a bar is how this one hurts people.',
    ],
  },

  // Biceps
  'preacher-curl': {
    view: 'side',
    keys: [
      { hip: [80, 148], torso: 15, ankles: [118, 184], wrists: [128, 137] },
      { hip: [80, 148], torso: 15, ankles: [118, 184], wrists: [116, 107] },
    ],
    tempo: [1.0, 0.3, 1.6, 0.4],
    props: [
      ...flatBench(54, 100, 155),
      { kind: 'rod', from: [86, 120], to: [118, 152], w: 9, back: true },
      { kind: 'rod', from: [118, 152], to: [118, 189], w: 4, back: true },
      barbellSide(10),
    ],
    say: ['Curl up, arms on the pad', 'Lower until almost straight'],
    cues: [
      'Sit with the backs of your upper arms flat on the pad and your armpits snug against its top.',
      'Curl the bar up without lifting your elbows off the pad.',
      'Lower slowly until your arms are nearly straight. Don’t drop into a locked elbow at the bottom.',
    ],
  },
  'cable-curl': {
    view: 'side',
    keys: curlKeys,
    tempo: [1.0, 0.3, 1.5, 0.3],
    props: [...lowCable({ ref: 'gripN' }, 170), barbellSide(6)],
    say: ['Curl up, elbows still', 'Lower all the way'],
    cues: [
      'Face a low pulley with a straight or EZ bar, elbows at your sides.',
      'Curl the bar up, bending only at the elbows.',
      'Lower all the way. The cable keeps tension on the biceps at the bottom.',
    ],
  },
  'concentration-curl': {
    view: 'side',
    keys: [
      { hip: [76, 150], torso: 40, ankles: [[118, 184], [112, 184]], wrists: [[104, 166], [112, 146]] },
      { hip: [76, 150], torso: 40, ankles: [[118, 184], [112, 184]], wrists: [[114, 127], [112, 146]] },
    ],
    tempo: [1.0, 0.4, 1.6, 0.3],
    props: [...flatBench(36, 100, 157), { kind: 'dumbbells', look: 'end', hands: 'near' }],
    say: ['Curl up, squeeze', 'Lower all the way'],
    cues: [
      'Sit on a bench, lean forward and brace the back of your upper arm against your inner thigh.',
      'Curl the dumbbell toward your shoulder, keeping your upper arm still.',
      'Squeeze at the top, then lower all the way until your arm is straight.',
    ],
  },

  // Triceps
  'db-overhead-extension': {
    view: 'side',
    keys: [
      stand({ wrists: { from: 'shoulder', at: [-8, -10], body: true } }),
      stand({ wrists: { from: 'shoulder', at: [4, -46], body: true } }),
    ],
    tempo: [1.0, 0.3, 1.5, 0.4],
    props: [{ kind: 'dumbbells', look: 'end', hands: 'near' }],
    say: ['Straighten your arms overhead', 'Lower behind your head'],
    cues: [
      'Hold one dumbbell overhead with both hands under the top plate, elbows pointing up.',
      'Lower it behind your head by bending only at the elbows, keeping them close to your head.',
      'Straighten your arms to lift it back up. Brace your abs so your lower back doesn’t arch.',
    ],
  },
  'triceps-kickback': {
    view: 'side',
    keys: [
      { hip: [64, 114], torso: 80, ankles: [[70, 183], [28, 146]], feetRel: [null, 70], wrists: [[79, 132], [118, 148]], hands: [0, -70] },
      { hip: [64, 114], torso: 80, ankles: [[70, 183], [28, 146]], feetRel: [null, 70], wrists: [[58, 115], [118, 148]], hands: [0, -70] },
    ],
    tempo: [0.9, 0.5, 1.3, 0.3],
    props: [...flatBench(24, 128, 152), { kind: 'dumbbells', look: 'end', hands: 'near' }],
    say: ['Straighten your arm back', 'Bend to 90°, elbow still'],
    cues: [
      'One hand and knee on a bench, back flat, upper arm tucked against your side and parallel to the floor.',
      'Straighten your arm behind you until it’s in line with your body.',
      'Bend back to about 90° without letting your elbow drop. Use a light dumbbell.',
    ],
  },
  'bench-dip': {
    view: 'side',
    keys: [
      { hip: [86, 138], torso: -6, ankles: [136, 184], wrists: [72, 146], hands: 80 },
      { hip: [88, 160], torso: -2, ankles: [136, 184], wrists: [72, 146], hands: 80 },
    ],
    tempo: [1.3, 0.2, 1.0, 0.4],
    props: [...flatBench(14, 74, 150)],
    say: ['Lower, elbows back', 'Press back up'],
    cues: [
      'Hands on the edge of a bench behind you, fingers forward, legs out in front.',
      'Bend your elbows straight back to lower your hips, keeping them close to the bench.',
      'Stop when your upper arms are about level with the floor and press back up. Bend your knees to make it easier.',
    ],
  },

  // Forearms
  'farmers-walk': {
    view: 'side',
    keys: [
      stand({ hip: [100, 118], ankles: [[116, 184], [84, 184]] }),
      stand({ hip: [100, 118], ankles: [[84, 184], [116, 184]] }),
    ],
    tempo: [0.6, 0, 0.6, 0],
    props: [{ kind: 'dumbbells', look: 'end' }],
    say: ['Walk tall, short steps', 'Keep the weights still'],
    cues: [
      'Pick up heavy dumbbells or handles, one in each hand, and stand tall with your shoulders back.',
      'Walk with short, quick steps, brace your abs and don’t let the weights swing.',
      'Grip hard until the time is up, then set them down with a flat back.',
    ],
  },

  // Abs
  'russian-twist': {
    // From the front: sitting on the floor, knees bent and out, leaning back a little.
    view: 'front',
    keys: [
      {
        hip: [100, 174],
        torso: -12,
        torsoScale: 0.85,
        thigh: 0.75,
        shin: 0.6,
        ankles: [
          [84, 184],
          [116, 184],
        ],
        wrists: [
          [64, 168],
          [70, 168],
        ],
      },
      {
        hip: [100, 174],
        torso: 12,
        torsoScale: 0.85,
        thigh: 0.75,
        shin: 0.6,
        ankles: [
          [84, 184],
          [116, 184],
        ],
        wrists: [
          [130, 168],
          [136, 168],
        ],
      },
    ],
    tempo: [0.9, 0.2, 0.9, 0.2],
    props: [{ kind: 'plate', at: { ref: 'gripMid' }, r: 8 }],
    say: ['Turn to the other side', 'And back'],
    cues: [
      'Sit leaning back about 45°, knees bent and heels down (or lifted for more), holding a weight at your chest.',
      'Turn your shoulders from side to side, bringing the weight beside each hip.',
      'Move from your ribs rather than just swinging your arms, and keep your back long.',
    ],
  },
  'bicycle-crunch': {
    view: 'side',
    keys: [
      floorKey({
        spine: 30,
        head: 10,
        upper: 0.5,
        wrists: { from: 'shoulder', at: [4, -13], body: true },
        ankles: [
          { from: 'hip', at: [30, -32] },
          { from: 'hip', at: [66, -10] },
        ],
        feetRel: 20,
      }),
      floorKey({
        spine: 34,
        head: 10,
        upper: 0.5,
        wrists: { from: 'shoulder', at: [4, -13], body: true },
        ankles: [
          { from: 'hip', at: [66, -10] },
          { from: 'hip', at: [30, -32] },
        ],
        feetRel: 20,
      }),
    ],
    tempo: [0.8, 0.3, 0.8, 0.3],
    say: ['Elbow to the opposite knee, switch', 'Other side'],
    cues: [
      'Lie on your back with your hands lightly behind your head and your shoulders lifted.',
      'Bring one knee in as you turn the opposite elbow toward it, extending the other leg.',
      'Switch sides in a slow pedalling motion. Turn from your ribs; don’t pull on your neck.',
    ],
  },
  'ab-wheel': {
    view: 'side',
    keys: [
      { hip: [76, 150], torso: 55, ankles: [34, 182], feetRel: 80, wrists: [118, 172] },
      { hip: [96, 162], torso: 76, ankles: [34, 182], feetRel: 80, wrists: [180, 178] },
    ],
    tempo: [1.6, 0.2, 1.4, 0.5],
    props: [{ kind: 'wheel', at: { ref: 'gripN' }, r: 9 }],
    say: ['Roll out slowly, back flat', 'Pull back with your abs'],
    cues: [
      'Kneel holding the wheel under your shoulders, abs braced and hips slightly tucked.',
      'Roll forward slowly as far as you can without your lower back sagging.',
      'Pull back to the start using your abs, not your hips. Go only as far as you can control.',
    ],
  },
  'dead-bug': {
    view: 'side',
    keys: [
      floorKey({
        wrists: [
          { from: 'shoulder', angle: 90, reach: 46 },
          { from: 'shoulder', angle: 90, reach: 46 },
        ],
        ankles: [
          { from: 'hip', at: [30, -32] },
          { from: 'hip', at: [30, -32] },
        ],
        feetRel: 20,
      }),
      floorKey({
        wrists: [
          { from: 'shoulder', angle: 165, reach: 46 },
          { from: 'shoulder', angle: 90, reach: 46 },
        ],
        ankles: [
          { from: 'hip', at: [30, -32] },
          { from: 'hip', at: [66, -6] },
        ],
        feetRel: 20,
      }),
    ],
    tempo: [1.3, 0.3, 1.3, 0.4],
    say: ['Reach the arm back and opposite leg out', 'Bring them back, switch sides'],
    cues: [
      'Lie on your back, arms straight up, knees bent at 90° over your hips.',
      'Slowly lower one arm overhead and the opposite leg toward the floor, keeping your lower back pressed down.',
      'Return and switch sides. If your back lifts, don’t lower as far.',
    ],
  },
  'lying-leg-raise': {
    view: 'side',
    keys: [
      floorKey({ wrists: [110, 184], ankles: { from: 'hip', angle: 6, reach: 67 }, feetRel: 20 }),
      floorKey({ wrists: [110, 184], ankles: { from: 'hip', angle: 86, reach: 67 }, feetRel: 20 }),
    ],
    bends: { elbows: [-1, -1] },
    tempo: [1.1, 0.3, 1.6, 0.3],
    say: ['Raise your legs to vertical', 'Lower slowly, back down'],
    cues: [
      'Lie on your back with your legs straight and your hands flat by your hips.',
      'Raise your legs together until they point at the ceiling.',
      'Lower them slowly, stopping just before your lower back starts to lift off the floor.',
    ],
  },
  'mountain-climber': {
    view: 'side',
    keys: [
      { hip: [92.4, 149], torso: 70.4, wrists: [132, 184], hands: -90, ankles: [[98, 170], [27.8, 174.2]], feetRel: [40, -20] },
      { hip: [92.4, 149], torso: 70.4, wrists: [132, 184], hands: -90, ankles: [[27.8, 174.2], [98, 170]], feetRel: [-20, 40] },
    ],
    tempo: [0.45, 0.05, 0.45, 0.05],
    say: ['Drive a knee to your chest', 'Switch legs'],
    cues: [
      'Start in a high plank, hands under your shoulders, body straight.',
      'Drive one knee toward your chest, then switch legs quickly.',
      'Keep your hips level with your shoulders and your hands planted.',
    ],
  },

  // Glutes
  'reverse-lunge': {
    view: 'side',
    keys: [
      { hip: [120, 116], torso: 0, ankles: [[124, 184], [116, 184]], wrists: armsDown },
      { hip: [94, 148], torso: 6, ankles: [[124, 184], [60, 172]], feet: [0, -50], wrists: armsDown },
    ],
    tempo: [1.2, 0.3, 1.0, 0.4],
    props: [{ kind: 'dumbbells', look: 'side' }],
    say: ['Step back and lower', 'Push through the front heel to stand'],
    cues: [
      'Stand tall with your feet hip-width apart, dumbbells at your sides.',
      'Step one foot back and lower until both knees are bent to about 90°.',
      'Push through your front heel to bring the back foot in. Easier on the knees than a forward lunge.',
    ],
  },
  'sumo-deadlift': {
    view: 'front',
    keys: [
      {
        hip: [100, 158],
        torso: 0,
        torsoScale: 0.75,
        ankles: [
          [70, 184],
          [130, 184],
        ],
        wrists: [
          [90, 170],
          [110, 170],
        ],
      },
      {
        hip: [100, 119],
        torso: 0,
        ankles: [
          [70, 184],
          [130, 184],
        ],
        wrists: [
          [90, 122],
          [110, 122],
        ],
      },
    ],
    tempo: [1.2, 0.5, 1.4, 0.5],
    props: [{ kind: 'barbell' }],
    say: ['Push your knees out and stand up', 'Hips back, lower the bar'],
    cues: [
      'Take a wide stance with toes turned out, gripping the bar inside your legs with straight arms.',
      'Push your knees out over your toes, chest up, and stand up by pushing the floor apart.',
      'Lock out with your hips under you. Lower by sitting your hips back, keeping the bar close.',
    ],
  },
  'glute-bridge': {
    view: 'side',
    keys: [
      { hip: [94, 180], torso: -90, ankles: [136, 184], upper: 0.85, wrists: [106, 186] },
      { hip: [100, 152], torso: -123, head: 33, ankles: [136, 184], upper: 0.85, wrists: [106, 186] },
    ],
    bends: { elbows: [-1, -1] },
    tempo: [1.0, 0.6, 1.3, 0.3],
    say: ['Drive your hips up, squeeze', 'Lower slowly'],
    cues: [
      'Lie on your back, knees bent, feet flat and close to your hips.',
      'Push through your heels and lift your hips until your body is straight from shoulders to knees.',
      'Squeeze your glutes at the top, then lower slowly. Don’t arch your lower back.',
    ],
  },
  'cable-kickback': {
    view: 'side',
    keys: [
      { hip: [100, 118], torso: 22, ankles: [[100, 180], [104, 184]], wrists: [150, 112] },
      { hip: [100, 118], torso: 22, ankles: [[48, 154], [104, 184]], feetRel: [10, null], wrists: [150, 112] },
    ],
    tempo: [0.9, 0.5, 1.3, 0.3],
    props: [...lowCable({ ref: 'ankleN' }, 170), { kind: 'wheel', at: { ref: 'gripN' }, r: 3.5 }],
    say: ['Kick back, squeeze the glute', 'Bring the leg forward slowly'],
    cues: [
      'Strap the cuff to your ankle, face the low pulley and hold the machine, leaning forward slightly.',
      'Kick the leg back and up, squeezing your glute at the top.',
      'Bring it forward slowly. Move from the hip without arching your lower back.',
    ],
  },
  'hip-abduction': {
    view: 'front',
    keys: [
      frontSeat({
        thigh: 0.3,
        shin: 0.95,
        ankles: [
          [92, 184],
          [108, 184],
        ],
        wrists: [
          [74, 150],
          [126, 150],
        ],
      }),
      frontSeat({
        thigh: 0.3,
        shin: 0.95,
        ankles: [
          [72, 182],
          [128, 182],
        ],
        wrists: [
          [74, 150],
          [126, 150],
        ],
      }),
    ],
    tempo: [0.9, 0.5, 1.3, 0.3],
    props: [
      { kind: 'shape', d: box(82, 74, 118, 142) },
      { kind: 'shape', d: box(62, 146, 138, 153) },
      { kind: 'rod', from: [100, 153], to: [100, 189], w: 6, back: true },
      { kind: 'rod', from: { ref: 'kneeN', at: [-7, -6] }, to: { ref: 'kneeN', at: [-7, 14] }, w: 6 },
      { kind: 'rod', from: { ref: 'kneeF', at: [7, -6] }, to: { ref: 'kneeF', at: [7, 14] }, w: 6 },
    ],
    say: ['Push your knees out', 'Bring them in slowly'],
    cues: [
      'Sit back with the pads on the outside of your knees.',
      'Push your knees apart as far as you can and pause.',
      'Bring them back in slowly, without letting the weights touch down. Leaning forward a little hits more glute.',
    ],
  },

  // Quads
  'front-squat': {
    view: 'side',
    keys: [
      stand({ upper: 0.7, fore: 0.75, wrists: { from: 'shoulder', at: [6, -8] } }),
      { hip: [84, 158], torso: 22, ankles: FEET, upper: 0.7, fore: 0.75, wrists: { from: 'shoulder', at: [6, -8], body: true } },
    ],
    tempo: [1.5, 0.2, 1.1, 0.5],
    props: [barPath(108, 60), { kind: 'plate', at: { ref: 'top', at: [10, -2], body: true }, r: 13 }],
    say: ['Sit down, elbows high', 'Drive up, chest up'],
    cues: [
      'Bar on the front of your shoulders, fingertips under it and elbows pointing forward and high.',
      'Sit straight down between your heels, keeping your chest up and elbows high.',
      'Drive up through your whole foot. If your elbows drop, the bar rolls forward.',
    ],
  },
  'goblet-squat': {
    view: 'side',
    keys: [
      stand({ wrists: { from: 'shoulder', at: [10, 10], body: true } }),
      { hip: [84, 158], torso: 20, ankles: FEET, wrists: { from: 'shoulder', at: [10, 10], body: true } },
    ],
    tempo: [1.5, 0.2, 1.1, 0.5],
    props: [{ kind: 'dumbbells', look: 'end', hands: 'near' }],
    say: ['Sit down between your heels', 'Drive up'],
    cues: [
      'Hold a dumbbell upright against your chest, feet a little wider than shoulder-width.',
      'Sit down between your heels with your chest up, elbows brushing the inside of your knees.',
      'Go as deep as you can with a flat back, then drive up. A great way to learn the squat.',
    ],
  },
  'hack-squat': {
    view: 'side',
    keys: [
      { hip: [96, 130], torso: -40, ankles: [140, 180], feet: 20, upper: 0.8, wrists: { from: 'shoulder', at: [8, -4], body: true } },
      { hip: [117, 155], torso: -40, ankles: [140, 180], feet: 20, upper: 0.8, wrists: { from: 'shoulder', at: [8, -4], body: true } },
    ],
    tempo: [1.5, 0.2, 1.1, 0.5],
    props: [
      { kind: 'rod', from: [30, 82], to: [116, 185], w: 5, back: true },
      { kind: 'rod', from: { ref: 'hip', at: [-13, 10], body: true }, to: { ref: 'top', at: [-13, -6], body: true }, w: 8, back: true },
      { kind: 'wheel', at: { ref: 'top', at: [2, -5], body: true }, r: 5 },
      { kind: 'rod', from: [130, 190], to: [168, 176], w: 5, back: true },
    ],
    say: ['Lower until your thighs are parallel', 'Press up through your feet'],
    cues: [
      'Back flat against the pad, shoulders under the pads, feet shoulder-width on the platform.',
      'Bend your knees and lower until your thighs are about parallel to the platform.',
      'Press up through your whole foot, stopping just short of locking your knees.',
    ],
  },
  'step-up': {
    view: 'side',
    keys: [
      { hip: [100, 122], torso: 8, ankles: [[128, 152], [80, 184]], wrists: armsDown },
      { hip: [124, 88], torso: 0, ankles: [[128, 152], [110, 140]], wrists: armsDown },
    ],
    tempo: [1.1, 0.3, 1.3, 0.4],
    props: [{ kind: 'shape', d: box(104, 158, 160, 190) }, { kind: 'dumbbells', look: 'side' }],
    say: ['Push through the top foot to stand', 'Step back down slowly'],
    cues: [
      'Stand facing a box or bench about knee height, dumbbells at your sides, and put one foot fully on it.',
      'Push through the top foot to stand up on the box. Don’t push off with the back foot.',
      'Lower yourself back down slowly, then repeat on the same leg.',
    ],
  },

  // Hamstrings
  'seated-leg-curl': {
    view: 'side',
    keys: [
      { hip: [84, 146], torso: -12, ankles: [152, 144], feetRel: 0, wrists: { from: 'hip', at: [6, 4] } },
      { hip: [84, 146], torso: -12, ankles: [106, 176], feetRel: 0, wrists: { from: 'hip', at: [6, 4] } },
    ],
    tempo: [1.0, 0.4, 1.5, 0.3],
    props: [
      { kind: 'shape', d: box(58, 153, 118, 160) },
      { kind: 'rod', from: [74, 150], to: [64, 92], w: 8, back: true },
      { kind: 'rod', from: [88, 160], to: [88, 189], w: 5, back: true },
      { kind: 'rod', from: { ref: 'kneeN', at: [-16, -10] }, to: { ref: 'kneeN', at: [4, -10] }, w: 8 },
      { kind: 'rod', from: [119, 147], to: { ref: 'ankleN', at: [[2, 8], [-8, 2]] }, w: 4 },
      { kind: 'wheel', at: [119, 147], r: 4 },
      { kind: 'wheel', at: { ref: 'ankleN', at: [[2, 8], [-8, 2]] }, r: 6 },
    ],
    say: ['Curl your heels down and back', 'Straighten slowly'],
    cues: [
      'Line your knees up with the machine’s pivot, the pad on top of your thighs and the roller behind your ankles.',
      'Curl your heels down and back under the seat as far as you can.',
      'Let your legs straighten slowly. Sitting tall puts the hamstrings on more stretch than the lying version.',
    ],
  },
  'nordic-curl': {
    view: 'side',
    keys: [
      { hip: [80, 149], torso: 0, ankles: [46, 182], feetRel: 90, wrists: { from: 'shoulder', at: [10, 18], body: true } },
      { hip: [110.3, 166.5], torso: 60, ankles: [46, 182], feetRel: 90, wrists: { from: 'shoulder', at: [10, 18], body: true } },
    ],
    tempo: [2.4, 0.2, 1.0, 0.5],
    props: [
      { kind: 'rod', from: [44, 166], to: [44, 189], w: 4, back: true },
      { kind: 'wheel', at: [44, 172], r: 6 },
    ],
    say: ['Lower slowly, body straight', 'Push back up with your hands'],
    cues: [
      'Kneel on a pad with your ankles anchored under something solid, body upright.',
      'Lower your body forward as slowly as you can, keeping a straight line from knees to head.',
      'Catch yourself with your hands and push back up. Fighting the way down is the exercise.',
    ],
  },
  'single-leg-rdl': {
    view: 'side',
    keys: [
      { hip: [100, 116], torso: 0, ankles: [[100, 184], [94, 176]], wrists: armsDown },
      { hip: [90, 120], torso: 80, ankles: [[100, 184], [25, 132]], feetRel: [null, 0], wrists: armsDown },
    ],
    tempo: [1.5, 0.3, 1.1, 0.4],
    props: [{ kind: 'dumbbells', look: 'end', hands: 'near' }],
    say: ['Hinge, back leg goes up behind you', 'Stand tall again'],
    cues: [
      'Stand on one leg with a soft knee, a dumbbell in the opposite hand.',
      'Hinge at the hip, letting your free leg rise behind you in line with your back.',
      'Stop when you feel the hamstring stretch, then stand back up. Keep your hips square to the floor.',
    ],
  },

  // Calves
  'leg-press-calf-raise': {
    view: 'side',
    keys: [
      { hip: [70, 152], torso: -55, ankles: [116, 106], feetRel: -15, wrists: { from: 'hip', at: [8, 2] } },
      { hip: [70, 152], torso: -55, ankles: [116, 106], feetRel: 30, wrists: { from: 'hip', at: [8, 2] } },
    ],
    tempo: [0.8, 0.8, 1.2, 0.8],
    props: [
      { kind: 'rod', from: [64, 163], to: [20, 131], w: 8, back: true },
      { kind: 'shape', d: box(52, 162, 96, 168) },
      { kind: 'rod', from: [103, 151], to: [182, 72], w: 4, back: true },
      { kind: 'rod', from: { ref: 'ankleN', at: [[-2, -20], [4, -26]] }, to: { ref: 'ankleN', at: [[26, 6], [32, 0]] }, w: 6 },
    ],
    say: ['Push through the balls of your feet', 'Let your heels come back'],
    cues: [
      'Sit in the leg press with your legs straight (knees soft) and only the balls of your feet on the platform’s edge.',
      'Push the platform away by pointing your toes as far as you can.',
      'Let your toes come back toward you for a full stretch. Never bend your knees with the safeties off.',
    ],
  },
}

/** Built-in exercises have a demo; custom ones don't. */
export const hasDemo = (exerciseId: string) => Object.hasOwn(DEMOS, exerciseId)
