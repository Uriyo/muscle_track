import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { DEMOS, type Anchor, type Demo, type Point, type Prop } from '../data/demos'
import type { RegionId } from '../data/muscles'
import { blend, BODY, DEFAULT_TEMPO, phaseAt, solve, type Figure, type Limb, type Vec } from '../lib/pose'

/** Body parts the figure can light up. */
type Part = 'delt' | 'chest' | 'lats' | 'upperBack' | 'traps' | 'lowerBack' | 'abs' | 'upperArm' | 'forearm' | 'glutes' | 'thigh' | 'calf'

function partOf(region: RegionId): Part {
  const [muscle, part] = region.split('.')
  switch (muscle) {
    case 'shoulders':
      return 'delt'
    case 'chest':
      return 'chest'
    case 'back':
      return part === 'lats' ? 'lats' : part === 'traps' ? 'traps' : part === 'lower' ? 'lowerBack' : 'upperBack'
    case 'biceps':
    case 'triceps':
      return 'upperArm'
    case 'forearms':
      return 'forearm'
    case 'abs':
      return 'abs'
    case 'glutes':
      return 'glutes'
    case 'calves':
      return 'calf'
    default:
      return 'thigh' // quads, hamstrings
  }
}

// ---------- geometry helpers ----------

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]]
const mul = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k]
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]]
const unit = (a: Vec): Vec => {
  const l = Math.hypot(a[0], a[1]) || 1
  return [a[0] / l, a[1] / l]
}
const isVec = (x: unknown): x is Vec => Array.isArray(x) && typeof x[0] === 'number'

function anchor(fig: Figure, ref: Anchor): Vec {
  switch (ref) {
    case 'gripN':
      return fig.arms[0].a
    case 'gripF':
      return fig.arms[1].a
    case 'gripMid':
      return mul(add(fig.arms[0].a, fig.arms[1].a), 0.5)
    case 'wristN':
      return fig.arms[0].end
    case 'top':
      return fig.view === 'side' ? fig.shoulders[0] : fig.top
    case 'hip':
      return fig.hip
    case 'kneeN':
      return fig.legs[0].mid
    case 'kneeF':
      return fig.legs[1].mid
    case 'ankleN':
      return fig.legs[0].end
    case 'head':
      return fig.head
  }
}

function pointAt(p: Point, fig: Figure, t: number): Vec {
  if (isVec(p)) return p
  const base = anchor(fig, p.ref)
  if (!p.at) return base
  const at: Vec = isVec(p.at) ? p.at : [p.at[0][0] + (p.at[1][0] - p.at[0][0]) * t, p.at[0][1] + (p.at[1][1] - p.at[0][1]) * t]
  if (!p.body) return add(base, at)
  const [front, up] = p.ref === 'hip' ? [fig.frontLow, fig.upLow] : [fig.front, fig.up]
  return add(base, add(mul(front, at[0]), mul(up, -at[1])))
}

// ---------- drawing ----------

const Seg = ({ a, b, w, c }: { a: Vec; b: Vec; w: number; c: string }) => (
  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} strokeWidth={w} className={c} />
)

function limbClass(far: boolean, lit: boolean) {
  return `fd-limb${far ? ' far' : ''}${lit ? ' lit' : ''}`
}

/** A thin outline in the stage colour, so a limb in front of the body stays readable. */
function Halo({ points, widths }: { points: Vec[]; widths: number[] }) {
  return (
    <g>
      {widths.map((w, i) => (
        <Seg key={i} a={points[i]} b={points[i + 1]} w={w + 4} c="fd-halo" />
      ))}
    </g>
  )
}

function Arm({ arm, far, parts }: { arm: Limb; far: boolean; parts: Set<Part> }) {
  return (
    <g>
      {!far && <Halo points={[arm.root, arm.mid, arm.end, arm.b]} widths={[9.5, 8, 6]} />}
      <Seg a={arm.root} b={arm.mid} w={9.5} c={limbClass(far, parts.has('upperArm'))} />
      <Seg a={arm.mid} b={arm.end} w={8} c={limbClass(far, parts.has('forearm'))} />
      <Seg a={arm.end} b={arm.b} w={6} c={limbClass(far, false)} />
    </g>
  )
}

function Leg({ leg, far, parts, halo }: { leg: Limb; far: boolean; parts: Set<Part>; halo?: boolean }) {
  return (
    <g>
      {halo && <Halo points={[leg.root, leg.mid, leg.end]} widths={[13, 10]} />}
      <Seg a={leg.root} b={leg.mid} w={13} c={limbClass(far, parts.has('thigh'))} />
      <Seg a={leg.mid} b={leg.end} w={10} c={limbClass(far, parts.has('calf'))} />
      <Seg a={leg.a} b={leg.b} w={6} c={limbClass(far, false)} />
    </g>
  )
}

/** Highlights drawn over the torso: bands along the chest or back, a circle for the glutes, caps for the delts. */
function TorsoMarks({ fig, parts }: { fig: Figure; parts: Set<Part> }) {
  const out: ReactNode[] = []
  const { top, waist, hip, up, front, upLow, frontLow } = fig
  const band = (key: string, a: Vec, b: Vec, w = 8.5) => out.push(<Seg key={key} a={a} b={b} w={w} c="fd-mark" />)
  if (fig.view === 'side') {
    if (parts.has('chest')) band('chest', add(add(top, mul(up, -3)), mul(front, 6)), add(add(top, mul(up, -13)), mul(front, 6)))
    if (parts.has('upperBack')) band('ub', add(add(top, mul(up, -2)), mul(front, -6)), add(add(top, mul(up, -14)), mul(front, -6)))
    if (parts.has('lats')) band('lats', add(add(top, mul(up, -6)), mul(front, -6)), add(add(waist, mul(upLow, -3)), mul(frontLow, -6)))
    if (parts.has('traps')) band('traps', add(top, mul(front, -3)), add(add(top, mul(up, 7)), mul(front, -2)), 7)
    if (parts.has('lowerBack')) band('lb', add(waist, mul(frontLow, -6)), add(add(hip, mul(upLow, 4)), mul(frontLow, -6)))
    if (parts.has('abs')) {
      band('abs1', add(add(top, mul(up, -12)), mul(front, 6)), add(waist, mul(front, 6)))
      band('abs2', add(waist, mul(frontLow, 6)), add(add(hip, mul(upLow, 5)), mul(frontLow, 6)))
    }
    if (parts.has('glutes')) {
      const c = add(add(hip, mul(frontLow, -5)), mul(upLow, -1))
      out.push(<circle key="glutes" cx={c[0]} cy={c[1]} r={8} className="fd-mark-fill" />)
    }
  } else {
    const ts = fig.torsoScale
    const across = (key: string, at: number, half: number, w: number) =>
      band(key, add(add(top, mul(up, -at * ts)), mul(front, -half)), add(add(top, mul(up, -at * ts)), mul(front, half)), w)
    if (parts.has('chest')) across('chest', 8, 7, 10)
    if (parts.has('upperBack')) across('ub', 8, 7, 10)
    if (parts.has('abs') || parts.has('lowerBack')) band('abs', add(top, mul(up, -16 * ts)), add(hip, mul(up, 4 * ts)), 9)
    if (parts.has('lats'))
      for (const i of [0, 1] as const) {
        const side = i === 0 ? -1 : 1
        band(`lats${i}`, add(add(fig.shoulders[i], mul(up, -6 * ts)), mul(front, -2 * side)), add(add(fig.hips[i], mul(up, 9 * ts)), mul(front, 1 * side)), 6)
      }
    if (parts.has('traps'))
      for (const i of [0, 1] as const) band(`traps${i}`, add(top, mul(up, 6 * ts)), fig.shoulders[i], 7)
  }
  return <>{out}</>
}

function Delts({ fig, parts, which }: { fig: Figure; parts: Set<Part>; which: 0 | 1 }) {
  if (!parts.has('delt')) return null
  const s = fig.shoulders[which]
  return <circle cx={s[0]} cy={s[1]} r={6.5} className={`fd-mark-fill${fig.view === 'side' && which === 1 ? ' far' : ''}`} />
}

function Torso({ fig }: { fig: Figure }) {
  if (fig.view === 'side') {
    return (
      <g>
        <Seg a={fig.hip} b={fig.waist} w={21} c="fd-limb" />
        <Seg a={fig.waist} b={fig.top} w={23} c="fd-limb" />
      </g>
    )
  }
  const [s0, s1] = fig.shoulders
  const [h0, h1] = fig.hips
  return <polygon points={[s0, s1, h1, h0].map((p) => p.join(',')).join(' ')} className="fd-torso" />
}

function Dumbbell({ arm, look, far }: { arm: Limb; look: 'end' | 'side'; far: boolean }) {
  const c = arm.a
  if (look === 'end') {
    return (
      <g className={far ? 'far' : ''}>
        <circle cx={c[0]} cy={c[1]} r={6.5} className="fd-plate" />
        <circle cx={c[0]} cy={c[1]} r={2} className="fd-hub" />
      </g>
    )
  }
  const along = unit(sub(arm.end, arm.mid))
  const perp: Vec = [-along[1], along[0]]
  const end = (k: number) => add(c, mul(perp, k))
  return (
    <g className={far ? 'far' : ''}>
      <Seg a={end(-8)} b={end(8)} w={3} c="fd-rod" />
      <Seg a={end(-10)} b={end(-7)} w={9} c="fd-bell" />
      <Seg a={end(7)} b={end(10)} w={9} c="fd-bell" />
    </g>
  )
}

function PropMark({ prop, fig, t }: { prop: Prop; fig: Figure; t: number }) {
  const at = (p: Point) => pointAt(p, fig, t)
  switch (prop.kind) {
    case 'plate': {
      const c = at(prop.at)
      return (
        <g>
          <circle cx={c[0]} cy={c[1]} r={prop.r ?? 15} className="fd-plate" />
          <circle cx={c[0]} cy={c[1]} r={3} className="fd-hub" />
        </g>
      )
    }
    case 'barbell': {
      const a = fig.arms[0].a
      const b = fig.arms[1].a
      const dir = unit(sub(b, a))
      const perp: Vec = [-dir[1], dir[0]]
      const ends = [add(a, mul(dir, -18)), add(b, mul(dir, 18))]
      return (
        <g>
          <Seg a={add(a, mul(dir, -24))} b={add(b, mul(dir, 24))} w={3} c="fd-rod" />
          {ends.map((e, i) => (
            <Seg key={i} a={add(e, mul(perp, -12))} b={add(e, mul(perp, 12))} w={6} c="fd-bell" />
          ))}
        </g>
      )
    }
    case 'rod':
      return <Seg a={at(prop.from)} b={at(prop.to)} w={prop.w ?? 4} c="fd-rod" />
    case 'cable':
      return <Seg a={at(prop.from)} b={at(prop.to)} w={1.4} c="fd-cable" />
    case 'wheel': {
      const c = at(prop.at)
      return <circle cx={c[0]} cy={c[1]} r={prop.r ?? 5} className="fd-wheel" />
    }
    case 'shape':
      return <path d={prop.d} className="fd-scenery" />
    case 'guide': {
      const a = at(prop.from)
      const b = at(prop.to)
      return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="fd-guide" />
    }
    case 'dumbbells':
      return null
  }
}

/** Draws one frame of a demo. `t` is how far between the two poses (0–1). `minimal`: no floor or guide lines (thumbnails). */
export function FormFigure({ demo, regions, t, minimal = false }: { demo: Demo; regions: readonly RegionId[]; t: number; minimal?: boolean }) {
  const fig = useMemo(() => solve(blend(demo.keys[0], demo.keys[1], t), demo.view, demo.bends), [demo, t])
  const parts = useMemo(() => new Set(regions.map(partOf)), [regions])
  const props = demo.props ?? []
  const back = props.filter((p) => p.kind === 'shape' || p.kind === 'cable' || ((p.kind === 'rod' || p.kind === 'wheel') && p.back))
  const front = props.filter((p) => !back.includes(p) && p.kind !== 'guide')
  const guides = props.filter((p) => p.kind === 'guide')
  const dumbbells = props.find((p) => p.kind === 'dumbbells')
  const draw = (list: Prop[]) => list.map((p, i) => <PropMark key={i} prop={p} fig={fig} t={t} />)
  const bell = (i: 0 | 1) =>
    dumbbells && (dumbbells.hands !== 'near' || i === 0) ? <Dumbbell arm={fig.arms[i]} look={dumbbells.look} far={fig.view === 'side' && i === 1} /> : null
  const head = <circle cx={fig.head[0]} cy={fig.head[1]} r={BODY.headR} className="fd-head" />

  return (
    <>
      {demo.floor !== false && !minimal && <line x1={0} y1={190} x2={200} y2={190} className="fd-floor" />}
      {draw(back)}
      {fig.view === 'side' ? (
        <>
          <Leg leg={fig.legs[1]} far parts={parts} />
          <Arm arm={fig.arms[1]} far parts={parts} />
          {bell(1)}
          <Delts fig={fig} parts={parts} which={1} />
          <Torso fig={fig} />
          <TorsoMarks fig={fig} parts={parts} />
          {head}
          <Leg leg={fig.legs[0]} far={false} parts={parts} halo />
          <Arm arm={fig.arms[0]} far={false} parts={parts} />
          <Delts fig={fig} parts={parts} which={0} />
          {bell(0)}
        </>
      ) : (
        <>
          <Leg leg={fig.legs[0]} far={false} parts={parts} />
          <Leg leg={fig.legs[1]} far={false} parts={parts} />
          {fig.torsoScale >= 0.6 && head}
          <Torso fig={fig} />
          <TorsoMarks fig={fig} parts={parts} />
          {fig.torsoScale < 0.6 && head}
          <Arm arm={fig.arms[0]} far={false} parts={parts} />
          <Arm arm={fig.arms[1]} far={false} parts={parts} />
          <Delts fig={fig} parts={parts} which={0} />
          <Delts fig={fig} parts={parts} which={1} />
          {bell(0)}
          {bell(1)}
        </>
      )}
      {draw(front)}
      {!minimal && draw(guides)}
    </>
  )
}

/** A view box that fits the whole movement (every pose and piece of kit), so lying and standing demos fill the stage alike. */
function frameFor(demo: Demo): string {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  const take = (p: Vec, r = 0) => {
    x0 = Math.min(x0, p[0] - r)
    y0 = Math.min(y0, p[1] - r)
    x1 = Math.max(x1, p[0] + r)
    y1 = Math.max(y1, p[1] + r)
  }
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const fig = solve(blend(demo.keys[0], demo.keys[1], t), demo.view, demo.bends)
    take(fig.head, BODY.headR)
    for (const p of [fig.hip, fig.waist, fig.top, ...fig.shoulders, ...fig.hips]) take(p, 12)
    for (const l of [...fig.arms, ...fig.legs]) for (const p of [l.root, l.mid, l.end, l.a, l.b]) take(p, 7)
    for (const prop of demo.props ?? []) {
      const at = (p: Point) => pointAt(p, fig, t)
      if (prop.kind === 'plate') take(at(prop.at), prop.r ?? 15)
      else if (prop.kind === 'wheel') take(at(prop.at), prop.r ?? 5)
      else if (prop.kind === 'rod' || prop.kind === 'cable') {
        take(at(prop.from), 3)
        take(at(prop.to), 3)
      } else if (prop.kind === 'dumbbells') for (const a of fig.arms) take(a.a, 11)
      else if (prop.kind === 'barbell') for (const a of fig.arms) take(a.a, 26)
      else if (prop.kind === 'shape') {
        // Scenery is drawn with box(): M x y H x V y H x Z. Follow the pen.
        let pen: Vec = [0, 0]
        for (const m of prop.d.matchAll(/([MHV])\s*(-?[\d.]+)(?:\s+(-?[\d.]+))?/g)) {
          const v = Number(m[2])
          pen = m[1] === 'M' ? [v, Number(m[3])] : m[1] === 'H' ? [v, pen[1]] : [pen[0], v]
          take(pen)
        }
      }
    }
  }
  if (demo.floor !== false) y1 = Math.max(y1, 191)
  const pad = 8
  return `${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`
}

/** The same frame made square (for thumbnails and covers), centred on the movement. */
function squareFrame(frame: string, pad = 4): string {
  const [x, y, w, h] = frame.split(' ').map(Number)
  const side = Math.max(w, h) + pad * 2
  return `${x - (side - w) / 2} ${y - (side - h) / 2} ${side} ${side}`
}

const frames = new Map<Demo, string>()
const squareFrameFor = (demo: Demo) => {
  if (!frames.has(demo)) frames.set(demo, squareFrame(frameFor(demo)))
  return frames.get(demo)!
}

/** Which moment of the movement says the most in a tiny picture (default: the end position). */
const THUMB_T: Record<string, number> = {
  deadlift: 0,
  'back-extension': 0.15,
  'bench-press': 0.35,
  'close-grip-bench': 0.35,
  'incline-bench-press': 0.35,
  'decline-bench-press': 0.35,
  'rack-pull': 0,
  'sumo-deadlift': 0,
  'pec-deck': 0.5,
}

/** A small picture of an exercise: its form figure at a telling moment, working muscles lit. */
export function ExerciseThumb({ exercise, size = 44 }: { exercise: { id: string; primary: readonly RegionId[] }; size?: number }) {
  const demo = DEMOS[exercise.id]
  const style = { width: size, height: size }
  if (!demo) {
    // Your own exercises: a dumbbell.
    return (
      <span className="ex-thumb custom" style={style} aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12" />
        </svg>
      </span>
    )
  }
  return (
    <span className="ex-thumb" style={style} aria-hidden="true">
      <svg viewBox={squareFrameFor(demo)}>
        <FormFigure demo={demo} regions={exercise.primary} t={THUMB_T[exercise.id] ?? 1} minimal />
      </svg>
    </span>
  )
}

/**
 * Any demo's figure at moment `t` (0 = first pose, 1 = second), framed to fit. Used for yoga poses: `square` for
 * thumbnails, `mirrored` for the left side of a one-sided pose.
 */
export function DemoFigure({
  demo,
  regions = [],
  t = 1,
  square = false,
  mirrored = false,
  minimal = false,
  className,
  label,
}: {
  demo: Demo
  regions?: readonly RegionId[]
  t?: number
  square?: boolean
  mirrored?: boolean
  minimal?: boolean
  className?: string
  label?: string
}) {
  const frame = square ? squareFrameFor(demo) : frameFor(demo)
  const [x, , w] = frame.split(' ').map(Number)
  return (
    <svg
      viewBox={frame}
      preserveAspectRatio="xMidYMax meet"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <g transform={mirrored ? `translate(${2 * x + w} 0) scale(-1 1)` : undefined}>
        <FormFigure demo={demo} regions={regions} t={t} minimal={minimal} />
      </g>
    </svg>
  )
}

/** A white figure for cover art (training days). */
export function CoverFigure({ demoId, t = THUMB_T[demoId] ?? 1 }: { demoId: string; t?: number }) {
  const demo = DEMOS[demoId]
  if (!demo) return null
  return (
    <svg viewBox={squareFrameFor(demo)} className="cover-figure" aria-hidden="true">
      <FormFigure demo={demo} regions={[]} t={t} minimal />
    </svg>
  )
}

function useReducedMotion() {
  const [reduced] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  return reduced
}

/** Runs only while the element is on screen. */
function useOnScreen(ref: RefObject<Element | null>) {
  const [on, setOn] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => setOn(entry.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return on
}

/** The looping demonstration: a figure, a caption for the current half of the rep, and play/pause. */
export function FormDemo({ demo, regions, name }: { demo: Demo; regions: readonly RegionId[]; name: string }) {
  const tempo = demo.tempo ?? DEFAULT_TEMPO
  const isHold = demo.keys[0] === demo.keys[1] || JSON.stringify(demo.keys[0]) === JSON.stringify(demo.keys[1])
  const reduced = useReducedMotion()
  const [playing, setPlaying] = useState(!reduced && !isHold)
  // Paused before it ever plays: show the working position.
  const [time, setTime] = useState(reduced ? tempo[0] : 0)
  const ref = useRef<HTMLDivElement>(null)
  const onScreen = useOnScreen(ref)

  useEffect(() => {
    if (!playing || !onScreen) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      setTime((s) => s + dt)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, onScreen])

  const phase = isHold ? { t: 0, going: 'hold-end' as const } : phaseAt(tempo, time)
  const caption = phase.going === 'out' || phase.going === 'hold-end' ? demo.say[0] : demo.say[1]
  const frame = useMemo(() => frameFor(demo), [demo])

  return (
    <div className="fd-stage" ref={ref}>
      <svg viewBox={frame} preserveAspectRatio="xMidYMax meet" className="fd-svg" role="img" aria-label={`${name}: ${demo.say[0]}, then ${demo.say[1].toLowerCase()}.`}>
        <FormFigure demo={demo} regions={regions} t={phase.t} />
      </svg>
      <div className="fd-bar">
        <p className="fd-caption" aria-hidden="true">
          {caption}
        </p>
        {!isHold && (
          <button
            type="button"
            className="fd-play"
            aria-label={playing ? 'Pause demonstration' : 'Play demonstration'}
            onClick={() => setPlaying((p) => !p)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.5v13l10.5-6.5z" />}
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
