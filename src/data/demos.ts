// How each built-in exercise looks done well: two poses the figure loops between, the kit, a caption for each
// half of the rep, and three short cues. Coordinates are in a 200 × 200 box with the floor at y = 190.
// Figures face right. Side view: the first wrist/ankle is the near one. Front view: screen left, then right.

import type { Bends, Key, Target, Tempo, Vec } from '../lib/pose'

export type Anchor = 'gripN' | 'gripF' | 'gripMid' | 'wristN' | 'top' | 'hip' | 'kneeN' | 'ankleN' | 'head'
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
}

/** Built-in exercises have a demo; custom ones don't. */
export const hasDemo = (exerciseId: string) => Object.hasOwn(DEMOS, exerciseId)
