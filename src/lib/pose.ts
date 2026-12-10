// A tiny 2D figure rig for the exercise form demos.
// A pose says where the hips are, how the torso leans, and where the hands and feet should be; elbows and knees
// are solved with two-bone IK, so a bar path or a planted foot stays where it was put while the body moves.

export type Vec = readonly [number, number]
type Pair<T> = T | readonly [T, T]

/** Segment lengths, in view-box units (the figure stands about 144 tall in a 200 × 200 box). */
export const BODY = {
  torso: 42,
  neck: 9,
  headR: 9,
  upper: 27,
  fore: 21,
  hand: 9,
  thigh: 35,
  shin: 34,
  ankleH: 6,
  toe: 16,
  heel: 5,
  shoulderHalf: 13,
  hipHalf: 8,
}

/** Side view: the far arm and leg are drawn shifted by this, behind the body. */
export const FAR: Vec = [-3, -2]

/**
 * Where a wrist or ankle should be. A plain point is fixed in the scene; `from` makes it follow the shoulder or hip.
 * With `body`, the offset is [toward the chest, down the torso] instead of [x, y], so it turns with the torso.
 * With `angle`/`reach`, it's a direction from the joint (0° = straight down the torso, + = swinging toward the
 * chest) and a distance: blending two of these sweeps an arc, so a straight arm stays straight.
 */
export type Target =
  | Vec
  | { from: 'shoulder' | 'hip'; at: Vec; body?: boolean }
  | { from: 'shoulder' | 'hip'; angle: number; reach: number }

export interface Key {
  hip: Vec
  /** Lean of the lower torso in degrees from upright. Side view: + leans toward the way the figure faces (right). */
  torso: number
  /** Side view: the upper torso curls this much further (+ = rounding forward, as in a crunch). */
  spine?: number
  /** Extra head tilt, degrees (+ = chin down / forward). */
  head?: number
  /** Shoulders raised along the torso (shrugs). */
  shrug?: number
  /** Torso drawn shorter when it points at the viewer (front view of a bent-over body). */
  torsoScale?: number
  /** Side view: [near, far]. Front view: [screen left, screen right]. */
  wrists: Pair<Target>
  ankles: Pair<Target>
  /** Foot angle in degrees, 0 = flat; + = toes up. */
  feet?: Pair<number>
  /** Foot angle relative to the shin instead (0 = at a right angle, + = toes pointed). Per foot, null = use `feet`. */
  feetRel?: number | readonly [number | null, number | null]
  /** Wrist bend, degrees (+ = hand turns clockwise on screen from the forearm line). */
  hands?: Pair<number>
  /** Limb length factors, for limbs pointing toward or away from the viewer. */
  upper?: Pair<number>
  fore?: Pair<number>
  thigh?: Pair<number>
  shin?: Pair<number>
}

export interface Limb {
  root: Vec
  mid: Vec
  end: Vec
  /** Hand: grip point and fingertips. Foot: heel and toe. */
  a: Vec
  b: Vec
}

export interface Figure {
  view: 'side' | 'front'
  hip: Vec
  /** Where the lower and upper torso meet. */
  waist: Vec
  /** Top of the torso (between the shoulders). */
  top: Vec
  head: Vec
  /** Upper torso: unit vector toward the head, and the direction the chest faces. */
  up: Vec
  front: Vec
  /** Lower torso, the same two directions. */
  upLow: Vec
  frontLow: Vec
  /** Front view: the two shoulder and hip points. Side view: both equal top / hip (far ones shifted by FAR). */
  shoulders: [Vec, Vec]
  hips: [Vec, Vec]
  arms: [Limb, Limb]
  legs: [Limb, Limb]
  torsoScale: number
}

// ---------- vector helpers ----------

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]]
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]]
const mul = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k]
const len = (a: Vec) => Math.hypot(a[0], a[1])
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerpV = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const rad = (deg: number) => (deg * Math.PI) / 180
/** Rotate on screen (y down): + is clockwise. */
export const rot = (v: Vec, deg: number): Vec => {
  const c = Math.cos(rad(deg))
  const s = Math.sin(rad(deg))
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]
}
export const dist = (a: Vec, b: Vec) => len(sub(a, b))

const isVec = (x: unknown): x is Vec => Array.isArray(x) && typeof x[0] === 'number'
function numPair(x: Pair<number> | undefined, fallback: number): [number, number] {
  if (x === undefined) return [fallback, fallback]
  return typeof x === 'number' ? [x, x] : [x[0], x[1]]
}
function relPair(x: Key['feetRel']): [number | null, number | null] {
  if (x === undefined) return [null, null]
  return typeof x === 'number' ? [x, x] : [x[0], x[1]]
}
function targetPair(x: Pair<Target>): [Target, Target] {
  if (isVec(x) || !Array.isArray(x)) return [x as Target, x as Target]
  return [x[0] as Target, x[1] as Target]
}

/**
 * Two-bone IK: from root to target with bone lengths a and b. bend = +1 / -1 picks which side the middle joint
 * goes (+1 = clockwise from the root→target line on screen). Out-of-reach targets get a straight limb.
 */
export function ik(root: Vec, target: Vec, a: number, b: number, bend: 1 | -1): [Vec, Vec] {
  const d0 = dist(root, target)
  const u: Vec = d0 > 1e-6 ? mul(sub(target, root), 1 / d0) : [0, 1]
  const d = clamp(d0, Math.abs(a - b) + 1e-3, a + b - 1e-3)
  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)
  const angle = (Math.acos(cosA) * 180) / Math.PI
  const mid = add(root, mul(rot(u, bend * angle), a))
  const end = add(root, mul(u, d))
  return [mid, end]
}

// ---------- interpolation ----------

function lerpTarget(a: Target, b: Target, t: number): Target {
  if (isVec(a) && isVec(b)) return lerpV(a, b, t)
  if (isVec(a) || isVec(b) || a.from !== b.from) return t < 0.5 ? a : b
  if ('angle' in a && 'angle' in b) return { from: a.from, angle: lerp(a.angle, b.angle, t), reach: lerp(a.reach, b.reach, t) }
  if ('at' in a && 'at' in b && !!a.body === !!b.body) return { from: a.from, body: a.body, at: lerpV(a.at, b.at, t) }
  return t < 0.5 ? a : b
}
function lerpPair(a: Pair<number> | undefined, b: Pair<number> | undefined, fallback: number, t: number) {
  if (a === undefined && b === undefined) return undefined
  const pa = numPair(a, fallback)
  const pb = numPair(b, fallback)
  return [lerp(pa[0], pb[0], t), lerp(pa[1], pb[1], t)] as const
}

/** The pose between two keys (t = 0 → a, 1 → b). */
export function blend(a: Key, b: Key, t: number): Key {
  const ta = targetPair(a.wrists)
  const tb = targetPair(b.wrists)
  const la = targetPair(a.ankles)
  const lb = targetPair(b.ankles)
  const ra = relPair(a.feetRel)
  const rb = relPair(b.feetRel)
  const relMix = (x: number | null, y: number | null) => (x === null || y === null ? (t < 0.5 ? x : y) : lerp(x, y, t))
  return {
    hip: lerpV(a.hip, b.hip, t),
    torso: lerp(a.torso, b.torso, t),
    spine: lerp(a.spine ?? 0, b.spine ?? 0, t),
    head: lerp(a.head ?? 0, b.head ?? 0, t),
    shrug: lerp(a.shrug ?? 0, b.shrug ?? 0, t),
    torsoScale: lerp(a.torsoScale ?? 1, b.torsoScale ?? 1, t),
    wrists: [lerpTarget(ta[0], tb[0], t), lerpTarget(ta[1], tb[1], t)],
    ankles: [lerpTarget(la[0], lb[0], t), lerpTarget(la[1], lb[1], t)],
    feet: lerpPair(a.feet, b.feet, 0, t),
    feetRel: [relMix(ra[0], rb[0]), relMix(ra[1], rb[1])],
    hands: lerpPair(a.hands, b.hands, 0, t),
    upper: lerpPair(a.upper, b.upper, 1, t),
    fore: lerpPair(a.fore, b.fore, 1, t),
    thigh: lerpPair(a.thigh, b.thigh, 1, t),
    shin: lerpPair(a.shin, b.shin, 1, t),
  }
}

// ---------- solving ----------

export interface Bends {
  /** Which way elbows and knees bend (see ik). Defaults: side view elbows +1, knees -1; front view mirrored per side. */
  elbows?: readonly [1 | -1, 1 | -1]
  knees?: readonly [1 | -1, 1 | -1]
}

export function solve(key: Key, view: 'side' | 'front', bends: Bends = {}): Figure {
  const ts = key.torsoScale ?? 1
  const upLow = rot([0, -1], key.torso)
  const up = view === 'side' ? rot(upLow, key.spine ?? 0) : upLow
  // Side view: the chest faces "forward" of the torso line. Front view: this points to screen right.
  const front: Vec = [-up[1], up[0]]
  const frontLow: Vec = [-upLow[1], upLow[0]]
  const hip = key.hip
  const waist = add(hip, mul(upLow, BODY.torso * ts * 0.48))
  const top = add(waist, mul(up, BODY.torso * ts * 0.52))
  const shoulderTop = add(top, mul(up, key.shrug ?? 0))
  // Front view of a bent-over body: the head drops in front of the shoulders.
  const head = add(top, mul(rot(up, key.head ?? 0), (BODY.neck + BODY.headR) * (view === 'front' && ts < 0.6 ? 0.2 : 1)))

  const shoulders: [Vec, Vec] =
    view === 'side'
      ? [shoulderTop, add(shoulderTop, FAR)]
      : [add(shoulderTop, mul(front, -BODY.shoulderHalf)), add(shoulderTop, mul(front, BODY.shoulderHalf))]
  const hips: [Vec, Vec] =
    view === 'side' ? [hip, add(hip, FAR)] : [add(hip, mul(front, -BODY.hipHalf)), add(hip, mul(front, BODY.hipHalf))]

  const resolve = (t: Target, i: 0 | 1): Vec => {
    if (isVec(t)) return view === 'side' && i === 1 ? add(t, FAR) : t
    const fromHip = t.from === 'hip'
    const base = fromHip ? hips[i] : shoulders[i]
    const [f, u] = fromHip ? [frontLow, upLow] : [front, up]
    if ('angle' in t) {
      const a = rad(t.angle)
      return add(base, mul(add(mul(u, -Math.cos(a)), mul(f, Math.sin(a))), t.reach))
    }
    const off = t.body ? add(mul(f, t.at[0]), mul(u, -t.at[1])) : t.at
    return add(base, off)
  }

  const elbowBend = bends.elbows ?? (view === 'side' ? [1, 1] : [1, -1])
  const kneeBend = bends.knees ?? (view === 'side' ? [-1, -1] : [1, -1])
  const wrists = targetPair(key.wrists)
  const ankles = targetPair(key.ankles)
  const upperS = numPair(key.upper, 1)
  const foreS = numPair(key.fore, 1)
  const thighS = numPair(key.thigh, 1)
  const shinS = numPair(key.shin, 1)
  const handA = numPair(key.hands, 0)

  const arm = (i: 0 | 1): Limb => {
    const root = shoulders[i]
    const [elbow, wrist] = ik(root, resolve(wrists[i], i), BODY.upper * upperS[i], BODY.fore * foreS[i], elbowBend[i])
    const foreDir = mul(sub(wrist, elbow), 1 / Math.max(dist(wrist, elbow), 1e-6))
    const handDir = rot(foreDir, handA[i])
    return { root, mid: elbow, end: wrist, a: add(wrist, mul(handDir, 6)), b: add(wrist, mul(handDir, BODY.hand)) }
  }

  const leg = (i: 0 | 1): Limb => {
    const root = hips[i]
    const [knee, ankle] = ik(root, resolve(ankles[i], i), BODY.thigh * thighS[i], BODY.shin * shinS[i], kneeBend[i])
    let toeDir: Vec
    let soleDir: Vec
    if (view === 'front') {
      // Feet seen from the front: short stubs turned slightly out.
      toeDir = [i === 0 ? -1 : 1, 0]
      soleDir = [0, 1]
      return { root, mid: knee, end: ankle, a: add(ankle, add(mul(soleDir, BODY.ankleH), mul(toeDir, -2))), b: add(ankle, add(mul(soleDir, BODY.ankleH), mul(toeDir, 5))) }
    }
    const rel = relPair(key.feetRel)[i]
    if (rel !== null) {
      const shinDir = mul(sub(ankle, knee), 1 / Math.max(dist(ankle, knee), 1e-6))
      // Figures face right, so the toes sit a quarter turn anticlockwise from the shin; + points them.
      toeDir = rot(shinDir, -90 + rel)
      soleDir = shinDir
    } else {
      const angle = numPair(key.feet, 0)[i]
      toeDir = rot([1, 0], -angle)
      soleDir = rot([0, 1], -angle)
    }
    const sole = add(ankle, mul(soleDir, BODY.ankleH))
    return { root, mid: knee, end: ankle, a: add(sole, mul(toeDir, -BODY.heel)), b: add(sole, mul(toeDir, BODY.toe)) }
  }

  return {
    view,
    hip,
    waist,
    top,
    head,
    up,
    front,
    upLow,
    frontLow,
    shoulders,
    hips,
    arms: [arm(0), arm(1)],
    legs: [leg(0), leg(1)],
    torsoScale: ts,
  }
}

// ---------- timing ----------

/** Seconds: [start → end, hold at end, end → start, hold at start]. */
export type Tempo = readonly [number, number, number, number]
export const DEFAULT_TEMPO: Tempo = [1.1, 0.35, 1.5, 0.45]

const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2

/** How far between the two keys the movement is at time `s` (seconds), and which way it's going. */
export function phaseAt(tempo: Tempo, s: number): { t: number; going: 'out' | 'back' | 'hold-end' | 'hold-start' } {
  const [a, b, c, d] = tempo
  const total = a + b + c + d
  let x = ((s % total) + total) % total
  if (x < a) return { t: ease(x / a), going: 'out' }
  x -= a
  if (x < b) return { t: 1, going: 'hold-end' }
  x -= b
  if (x < c) return { t: 1 - ease(x / c), going: 'back' }
  return { t: 0, going: 'hold-start' }
}

export const cycleLength = (tempo: Tempo) => tempo[0] + tempo[1] + tempo[2] + tempo[3]
