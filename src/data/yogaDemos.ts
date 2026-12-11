// How each yoga pose looks: the figure moves from where you come from (keys[0]) into the pose (keys[1]) and holds
// it there. keys[1] is the pose itself: thumbnails and the flow player show it, and the player blends from one
// pose's keys[1] to the next when both use the same view, so poses that follow each other share positions
// (standing poses stand at x ≈ 100 with the feet on the floor, floor poses lie on the floor).
// Coordinates are in a 200 × 200 box with the floor at y = 190. Figures face right; one-sided poses show the
// right side (the player mirrors them for the left). Side view: the first wrist/ankle is the near one (the
// right). Front view: screen left, then screen right.

import type { Key, Target, Tempo, Vec } from '../lib/pose'
import type { Demo } from './demos'
import { POSE_BY_ID } from './yoga'

/** Ease in, hold the pose, come back out. */
const HOLD: Tempo = [1.3, 2.6, 1.0, 0.7]
/** Cat–cow: an even breath each way. */
const BREATHE: Tempo = [1.7, 0.5, 1.7, 0.5]

const box = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1}H${x2}V${y2}H${x1}Z`

// ---------- standing, side view ----------

const FEET: Vec = [100, 184]
const armsDown: Target = { from: 'shoulder', at: [2, 45] }
const armsUp: Target = { from: 'shoulder', angle: 176, reach: 47 }
const stand = (k: Partial<Key> = {}): Key => ({ hip: [100, 116], torso: 0, ankles: FEET, wrists: armsDown, ...k })
/** Standing forward fold: hips back over the heels, chest hanging in front of the legs, hands to the floor. */
const FOLD: Key = { hip: [97, 116], torso: 128, spine: 24, head: 26, ankles: FEET, wrists: [130, 186], hands: -30 }
/** Palms together in front of the chest. */
const prayer: Target = { from: 'shoulder', at: [17, 22], body: true }

// ---------- standing, front view ----------

const frontStand = (k: Partial<Key> = {}): Key => ({
  hip: [100, 116],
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
/** Feet wide apart, legs straight, arms down. */
const wideStand = (k: Partial<Key> = {}): Key =>
  frontStand({
    hip: [100, 128],
    ankles: [
      [52, 184],
      [148, 184],
    ],
    ...k,
  })

// ---------- on the floor, side view ----------

/** Hands and knees: knees under the hips, hands under the shoulders, head to the right. */
const TABLE: Key = { hip: [78, 147], torso: 78, upper: 0.92, ankles: [44, 186], feetRel: 90, wrists: [120, 184], hands: -90 }
/** Lying on your front, head to the right. */
const prone = (k: Partial<Key> = {}): Key => ({
  hip: [84, 181],
  torso: 90,
  head: -6,
  ankles: [16, 185],
  feetRel: 90,
  upper: 0.8,
  wrists: { from: 'shoulder', at: [-4, 36], body: true },
  ...k,
})
/** Lying on your back, head to the left. */
const supine = (k: Partial<Key> = {}): Key => ({ hip: [108, 180], torso: -90, ankles: [176, 184], feetRel: 30, wrists: [114, 186], ...k })
/** Lying on your back with the knees bent, feet flat. */
const supineKnees = (k: Partial<Key> = {}): Key => supine({ ankles: [140, 184], feetRel: undefined, ...k })
/** High plank (straight arms). */
const PLANK: Key = { hip: [92, 151], torso: 70, wrists: [132, 184], hands: -90, ankles: [28, 174], feetRel: -20 }

// ---------- seated, side view ----------

/** Sitting on the floor, legs straight out in front. */
const staffKey = (k: Partial<Key> = {}): Key => ({ hip: [72, 180], torso: 0, ankles: [139, 184], feetRel: 0, wrists: [76, 186], hands: -90, ...k })
/** Kneeling upright: shins on the floor behind, thighs straight up. */
const tallKneel = (k: Partial<Key> = {}): Key => ({ hip: [100, 150], torso: 0, ankles: [66, 186], feetRel: 90, wrists: armsDown, ...k })

// ---------- seated, front view ----------

const frontSeat = (k: Partial<Key> = {}): Key => ({
  hip: [100, 176],
  torso: 0,
  thigh: 0.92,
  ankles: [
    [93, 186],
    [107, 186],
  ],
  wrists: [
    [64, 176],
    [136, 176],
  ],
  ...k,
})

type Draft = Omit<Demo, 'cues'>

const DRAFTS: Record<string, Draft> = {
  // ---------- Standing ----------
  mountain: {
    view: 'side',
    keys: [stand({ spine: 10, head: 12 }), stand({ shrug: -1, wrists: { from: 'shoulder', at: [0, 45] } })],
    say: ['Stand tall, crown of the head lifts', 'Breathe and stay steady'],
  },
  'upward-salute': {
    view: 'side',
    keys: [stand(), stand({ spine: -4, head: -14, wrists: armsUp })],
    say: ['Sweep your arms up overhead', 'Lower your arms to your sides'],
  },
  'forward-fold': {
    view: 'side',
    keys: [stand({ wrists: armsUp }), FOLD],
    bends: { elbows: [-1, -1] },
    say: ['Hinge at the hips and fold', 'Roll up slowly to stand'],
  },
  'half-lift': {
    view: 'side',
    keys: [
      FOLD,
      stand({ hip: [88, 117], torso: 98, head: -14, wrists: [106, 150], hands: 20 }),
    ],
    say: ['Lift your chest halfway, back flat', 'Fold back down'],
  },
  chair: {
    view: 'side',
    keys: [stand(), stand({ hip: [80, 146], torso: 34, head: -8, wrists: { from: 'shoulder', angle: 172, reach: 47 } })],
    say: ['Sit back, arms reach up', 'Stand up and lower your arms'],
  },
  'warrior-1': {
    view: 'side',
    keys: [
      stand({ hip: [96, 122], ankles: [[132, 184], [52, 184]], wrists: armsDown }),
      stand({ hip: [99, 150], torso: -3, spine: -4, head: -10, ankles: [[138, 184], [42, 184]], wrists: armsUp }),
    ],
    say: ['Bend the front knee, arms up', 'Straighten the front leg'],
  },
  'warrior-2': {
    view: 'front',
    keys: [
      wideStand({ hip: [100, 130], ankles: [[40, 184], [158, 184]] }),
      wideStand({
        hip: [96, 150],
        ankles: [
          [36, 184],
          [140, 184],
        ],
        wrists: [
          { from: 'shoulder', at: [-48, -1] },
          { from: 'shoulder', at: [48, -1] },
        ],
      }),
    ],
    say: ['Bend the front knee, arms out wide', 'Straighten up'],
  },
  triangle: {
    view: 'front',
    keys: [
      wideStand({ hip: [100, 130], ankles: [[46, 184], [154, 184]] }),
      wideStand({
        hip: [96, 130],
        torso: 72,
        ankles: [
          [44, 184],
          [152, 184],
        ],
        wrists: [
          { from: 'shoulder', at: [0, -47] },
          [151, 174],
        ],
      }),
    ],
    say: ['Reach forward, then tip down', 'Come back up to standing'],
  },
  'side-angle': {
    view: 'front',
    keys: [
      wideStand({
        hip: [96, 150],
        ankles: [
          [36, 184],
          [140, 184],
        ],
        wrists: [
          { from: 'shoulder', at: [-47, 0] },
          { from: 'shoulder', at: [47, 0] },
        ],
      }),
      wideStand({
        hip: [94, 152],
        torso: 58,
        ankles: [
          [34, 184],
          [140, 184],
        ],
        wrists: [{ from: 'shoulder', at: [-6, -47], body: true }, { from: 'shoulder', at: [18, 6] }],
      }),
    ],
    say: ['Forearm to thigh, top arm over the ear', 'Come back to Warrior II'],
  },
  pyramid: {
    view: 'side',
    keys: [
      stand({ ankles: [[126, 184], [76, 184]], wrists: { from: 'shoulder', at: [-4, 34] } }),
      stand({ hip: [97, 120], torso: 115, spine: 12, head: 12, ankles: [[126, 184], [76, 184]], wrists: [[146, 186], [143, 186]], hands: -40 }),
    ],
    say: ['Fold over the front leg', 'Rise with a flat back'],
  },
  'wide-fold': {
    view: 'front',
    keys: [
      wideStand({
        wrists: [
          { from: 'shoulder', at: [-5, 47] },
          { from: 'shoulder', at: [5, 47] },
        ],
      }),
      wideStand({
        hip: [100, 124],
        torso: 180,
        torsoScale: 0.72,
        wrists: [
          [118, 186],
          [82, 186],
        ],
      }),
    ],
    // Upside down, the shoulders swap sides: bend the elbows outward.
    bends: { elbows: [-1, 1] },
    say: ['Hinge forward, hands to the floor', 'Rise slowly'],
  },
  'low-lunge': {
    view: 'side',
    keys: [
      { hip: [92, 152], torso: 12, ankles: [[138, 184], [42, 186]], feetRel: [null, 90], wrists: [134, 146] },
      { hip: [100, 158], torso: -4, spine: -8, head: -12, ankles: [[140, 184], [40, 186]], feetRel: [null, 90], wrists: armsUp },
    ],
    bends: { knees: [-1, 1] },
    say: ['Sink your hips forward, arms up', 'Hands back to the front knee'],
  },
  'high-lunge': {
    view: 'side',
    keys: [
      { hip: [100, 158], torso: 2, ankles: [[140, 184], [40, 186]], feetRel: [null, 90], wrists: [138, 150] },
      { hip: [100, 148], torso: 0, head: -8, ankles: [[138, 184], [38, 178]], feet: [0, -45], wrists: armsUp },
    ],
    bends: { knees: [-1, 1] },
    say: ['Lift the back knee, arms up', 'Lower the back knee'],
  },
  goddess: {
    view: 'front',
    keys: [
      wideStand({ hip: [100, 126], ankles: [[58, 184], [142, 184]] }),
      wideStand({
        hip: [100, 150],
        ankles: [
          [58, 184],
          [142, 184],
        ],
        wrists: [
          { from: 'shoulder', at: [-26, -20] },
          { from: 'shoulder', at: [26, -20] },
        ],
      }),
    ],
    bends: { elbows: [-1, 1] },
    say: ['Sink down, knees out over the toes', 'Straighten your legs'],
  },
  garland: {
    view: 'side',
    keys: [stand({ wrists: prayer }), stand({ hip: [86, 168], torso: 26, head: -6, ankles: [104, 184], wrists: { from: 'shoulder', at: [16, 24], body: true } })],
    say: ['Sink into a deep squat', 'Press up to standing'],
  },

  // ---------- Balance ----------
  tree: {
    view: 'front',
    keys: [
      frontStand({
        wrists: [
          { from: 'shoulder', at: [-3, 47.5] },
          { from: 'shoulder', at: [3, 47.5] },
        ],
      }),
      frontStand({
        ankles: [
          [96, 184],
          [99, 140],
        ],
        wrists: [
          [95, 33],
          [105, 33],
        ],
        hands: [-16, 16],
      }),
    ],
    // Palms together overhead, elbows out.
    bends: { elbows: [-1, 1] },
    say: ['Foot to the inner leg, arms up', 'Lower the foot and arms'],
  },
  'warrior-3': {
    view: 'side',
    keys: [
      stand(),
      stand({ hip: [96, 118], torso: 88, head: -6, ankles: [[102, 184], [30, 112]], feetRel: [null, 0], wrists: { from: 'shoulder', angle: 178, reach: 47 } }),
    ],
    say: ['Tip forward, back leg lifts', 'Come back up to standing'],
  },
  dancer: {
    view: 'side',
    keys: [
      stand(),
      stand({
        hip: [100, 118],
        torso: 32,
        ankles: [[76, 84], [100, 184]],
        feetRel: [40, null],
        wrists: [[80, 86], { from: 'shoulder', angle: 150, reach: 47 }],
      }),
    ],
    bends: { knees: [-1, -1], elbows: [-1, 1] },
    say: ['Kick the foot into your hand, tip forward', 'Come back to standing'],
  },

  // ---------- Hands and knees ----------
  tabletop: {
    view: 'side',
    keys: [{ hip: [70, 170], torso: 108, head: 12, ankles: [64, 186], feetRel: 90, wrists: [156, 184], hands: -90 }, TABLE],
    say: ['Come up onto hands and knees', 'Sit back to rest'],
  },
  'cat-cow': {
    view: 'side',
    keys: [
      { ...TABLE, hip: [78, 145], torso: 74, spine: 28, head: 30 },
      { ...TABLE, hip: [78, 149], torso: 90, spine: -24, head: -26 },
    ],
    tempo: BREATHE,
    say: ['Breathe in: belly drops, chest lifts', 'Breathe out: round your back'],
  },
  'downward-dog': {
    view: 'side',
    keys: [TABLE, { hip: [82, 120], torso: 135, head: 4, ankles: [48, 184], feet: -14, wrists: [146, 186], hands: -45 }],
    say: ['Lift your hips up and back', 'Lower your knees'],
  },
  'plank-pose': {
    view: 'side',
    keys: [TABLE, PLANK],
    say: ['Step back into one straight line', 'Lower your knees'],
  },
  chaturanga: {
    view: 'side',
    keys: [PLANK, { hip: [95, 165], torso: 84, upper: 0.85, wrists: [132, 184], hands: -90, ankles: [26, 176], feetRel: -20 }],
    say: ['Lower halfway, elbows in', 'Press back up to Plank'],
  },
  'upward-dog': {
    view: 'side',
    keys: [
      { hip: [95, 165], torso: 84, upper: 0.85, wrists: [132, 184], hands: -90, ankles: [26, 176], feetRel: -20 },
      { hip: [84, 166], torso: 40, spine: -12, head: -16, wrists: [114, 184], hands: -90, ankles: [18, 185], feetRel: 90 },
    ],
    say: ['Straighten your arms, chest forward and up', 'Lower down'],
  },
  cobra: {
    view: 'side',
    keys: [prone(), prone({ torso: 62, spine: -10, head: -12, wrists: [114, 186], hands: -90 })],
    say: ['Lift your chest with your back', 'Lower down slowly'],
  },
  sphinx: {
    view: 'side',
    keys: [prone(), prone({ torso: 60, spine: -6, head: -10, upper: 0.9, wrists: [141, 185], hands: 0 })],
    say: ['Forearms down, chest lifts', 'Lower down'],
  },
  puppy: {
    view: 'side',
    keys: [TABLE, { ...TABLE, hip: [76, 147], torso: 116, head: 18, wrists: [170, 186], hands: 0 }],
    say: ['Walk your hands forward, chest sinks', 'Walk back to Tabletop'],
  },
  'side-plank': {
    view: 'front',
    keys: [
      {
        hip: [92, 172],
        torso: 72,
        wrists: [
          { from: 'shoulder', at: [0, 30] },
          [144, 186],
        ],
        ankles: [
          [28, 180],
          [28, 186],
        ],
      },
      {
        hip: [94, 148],
        torso: 60,
        wrists: [
          { from: 'shoulder', at: [0, -48] },
          [140, 186],
        ],
        ankles: [
          [32, 178],
          [34, 184],
        ],
      },
    ],
    say: ['Lift your hips, top arm up', 'Lower your hips'],
  },

  // ---------- Backbends ----------
  locust: {
    view: 'side',
    keys: [
      prone({ wrists: { from: 'shoulder', at: [0, 46], body: true } }),
      prone({ hip: [86, 180], torso: 78, spine: -10, head: -6, ankles: [20, 172], wrists: { from: 'shoulder', at: [-8, 46], body: true } }),
    ],
    say: ['Lift chest, arms and legs', 'Lower down'],
  },
  bow: {
    view: 'side',
    keys: [
      prone({ ankles: [50, 150], feetRel: 40, wrists: { from: 'shoulder', at: [0, 46], body: true } }),
      prone({ hip: [94, 176], torso: 56, spine: -14, head: -14, ankles: [66, 136], feetRel: 40, upper: 1, wrists: [70, 138] }),
    ],
    say: ['Kick into your hands, lift', 'Lower and let go'],
  },
  bridge: {
    view: 'side',
    keys: [
      supineKnees({ hip: [96, 180], upper: 0.85, wrists: [106, 186] }),
      supineKnees({ hip: [102, 150], torso: -124, head: 34, upper: 0.85, wrists: [106, 186] }),
    ],
    bends: { elbows: [-1, -1] },
    say: ['Press through your feet, hips up', 'Lower one vertebra at a time'],
  },
  camel: {
    view: 'side',
    keys: [
      tallKneel({ wrists: { from: 'shoulder', at: [-14, 30] } }),
      tallKneel({ hip: [108, 150], torso: -34, spine: -30, head: -40, wrists: [70, 182] }),
    ],
    bends: { elbows: [-1, -1] },
    say: ['Lift the chest, reach back for the heels', 'Come up slowly, chin last'],
  },
  wheel: {
    view: 'side',
    keys: [
      supineKnees({ hip: [102, 180], ankles: [134, 184], wrists: { from: 'shoulder', at: [-16, -10] } }),
      { hip: [104, 126], torso: -122, spine: -22, head: -20, ankles: [130, 184], wrists: [64, 186], hands: 90 },
    ],
    bends: { elbows: [-1, -1] },
    say: ['Press up through hands and feet', 'Tuck the chin and lower down'],
  },

  // ---------- Seated and hips ----------
  'easy-seat': {
    view: 'front',
    keys: [frontSeat({ torso: 0, head: 14, torsoScale: 0.94 }), frontSeat()],
    say: ['Sit tall, hands on your knees', 'Breathe slowly'],
  },
  staff: {
    view: 'side',
    keys: [staffKey({ torso: 14, spine: 14, head: 10 }), staffKey()],
    say: ['Press your hands down, sit tall', 'Relax'],
  },
  'seated-forward-fold': {
    view: 'side',
    keys: [staffKey({ wrists: armsUp }), staffKey({ torso: 58, spine: 22, head: 14, wrists: [152, 182], hands: 0 })],
    say: ['Hinge forward, hold your feet', 'Roll up to sitting'],
  },
  'head-to-knee': {
    view: 'side',
    keys: [
      staffKey({ ankles: [[139, 184], [98, 186]], thigh: [1, 0.5], shin: [1, 0.62], wrists: armsUp }),
      staffKey({ torso: 56, spine: 22, head: 14, ankles: [[139, 184], [98, 186]], thigh: [1, 0.5], shin: [1, 0.62], wrists: [[152, 182], [150, 181]], hands: 0 }),
    ],
    say: ['Fold over the straight leg', 'Roll up to sitting'],
  },
  butterfly: {
    view: 'front',
    keys: [
      frontSeat({
        thigh: 0.6,
        ankles: [
          [97, 186],
          [103, 186],
        ],
        wrists: [
          [80, 150],
          [120, 150],
        ],
      }),
      frontSeat({
        ankles: [
          [97, 186],
          [103, 186],
        ],
        wrists: [
          [94, 182],
          [106, 182],
        ],
      }),
    ],
    say: ['Soles together, knees fall open', 'Bring the knees back up'],
  },
  hero: {
    view: 'side',
    keys: [tallKneel(), tallKneel({ hip: [84, 172], ankles: [80, 186], wrists: [114, 168], hands: 0 })],
    say: ['Sit down between your heels', 'Rise back to kneeling'],
  },
  pigeon: {
    view: 'side',
    keys: [
      { hip: [92, 156], torso: 30, ankles: [[108, 186], [18, 186]], shin: [0.4, 1], feetRel: [115, 90], wrists: [124, 186], hands: -90 },
      { hip: [86, 177], torso: 6, head: -6, ankles: [[108, 186], [14, 186]], shin: [0.4, 1], feetRel: 90, wrists: [98, 186], hands: -90 },
    ],
    say: ['Sink your hips down, sit tall', 'Press back up'],
  },
  lizard: {
    view: 'side',
    keys: [
      { hip: [92, 152], torso: 12, ankles: [[138, 184], [42, 186]], feetRel: [null, 90], wrists: [134, 146] },
      { hip: [96, 160], torso: 72, spine: 6, head: -6, ankles: [[142, 184], [38, 186]], feetRel: [null, 90], wrists: [[132, 186], [130, 186]], hands: -90 },
    ],
    bends: { knees: [-1, 1] },
    say: ['Both hands inside the front foot, sink', 'Come back to a lunge'],
  },
  boat: {
    view: 'side',
    keys: [
      staffKey({ hip: [92, 180], torso: -14, ankles: [132, 184], feetRel: undefined, wrists: { from: 'shoulder', angle: 90, reach: 46 } }),
      { hip: [96, 178], torso: -34, head: 8, ankles: [140, 124], feetRel: 16, wrists: { from: 'shoulder', angle: 124, reach: 46 } },
    ],
    say: ['Lean back, lift your legs', 'Lower your feet'],
  },

  // ---------- Twists ----------
  'seated-twist': {
    // From the front: the left leg folded on the floor, the right foot planted across it, the knee up; one arm
    // hooks the knee and the other hand goes to the floor behind.
    view: 'front',
    keys: [
      frontSeat({
        ankles: [
          [96, 186],
          [82, 184],
        ],
        wrists: [
          [74, 186],
          [126, 186],
        ],
      }),
      frontSeat({
        torso: 6,
        ankles: [
          [96, 186],
          [82, 184],
        ],
        wrists: [
          [100, 144],
          [138, 186],
        ],
      }),
    ],
    bends: { knees: [1, 1] },
    say: ['Sit tall, then twist toward the knee', 'Unwind to the front'],
  },
  'supine-twist': {
    // Seen from above: lying on your back, arms out wide, one knee dropped across the body.
    view: 'front',
    floor: false,
    keys: [
      {
        hip: [116, 150],
        torso: -90,
        ankles: [
          [184, 158],
          [184, 142],
        ],
        wrists: [
          { from: 'shoulder', at: [0, 47.5] },
          { from: 'shoulder', at: [0, -47.5] },
        ],
      },
      {
        hip: [116, 150],
        torso: -90,
        ankles: [
          [184, 158],
          [148, 152],
        ],
        wrists: [
          { from: 'shoulder', at: [0, 47.5] },
          { from: 'shoulder', at: [0, -47.5] },
        ],
      },
    ],
    bends: { knees: [1, 1] },
    say: ['Let the knee fall across, arms wide', 'Bring the knee back to center'],
  },

  // ---------- Rest ----------
  child: {
    view: 'side',
    keys: [TABLE, { hip: [70, 160], torso: 94, spine: 26, head: 16, ankles: [64, 186], feetRel: 90, wrists: [164, 186], hands: 0 }],
    say: ['Sit back on your heels, fold forward', 'Come back to Tabletop'],
  },
  'knees-to-chest': {
    view: 'side',
    keys: [supineKnees(), supine({ ankles: [124, 156], feetRel: 20, wrists: [106, 154] })],
    say: ['Hug both knees in', 'Lower your feet to the floor'],
  },
  'happy-baby': {
    view: 'side',
    keys: [supine({ ankles: [124, 156], feetRel: 20, wrists: [106, 154] }), supine({ ankles: [82, 126], feetRel: 0, wrists: [82, 132] })],
    say: ['Hold your feet, knees wide', 'Let go and lower your feet'],
  },
  'legs-up-wall': {
    view: 'side',
    keys: [
      supineKnees({ hip: [128, 180], ankles: [140, 150], feetRel: 0, wrists: [124, 186] }),
      supine({ hip: [132, 180], ankles: [136, 113], feetRel: 0, wrists: [128, 186] }),
    ],
    props: [{ kind: 'shape', d: box(142, 40, 150, 190) }],
    say: ['Swing your legs up the wall', 'Bend your knees and roll to the side'],
  },
  corpse: {
    view: 'side',
    keys: [supineKnees({ wrists: [112, 186] }), supine({ wrists: [116, 186], hands: 20 })],
    say: ['Let your whole body go heavy', 'Stay still and breathe'],
  },
}

/** The yoga figures, by pose id (see yoga.ts). */
export const YOGA_DEMOS: Record<string, Demo> = Object.fromEntries(
  Object.entries(DRAFTS).map(([id, d]) => {
    const pose = POSE_BY_ID.get(id)
    return [id, { tempo: HOLD, ...d, cues: pose ? pose.cues : (['', '', ''] as const) }]
  }),
)
