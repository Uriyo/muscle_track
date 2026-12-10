import { describe, expect, it } from 'vitest'
import { DEMOS } from '../data/demos'
import { BUILTIN_EXERCISES } from '../data/exercises'
import { BODY, blend, dist, ik, phaseAt, solve, type Key } from './pose'

const scale = (x: number | readonly number[] | undefined, i: number) => (x === undefined ? 1 : typeof x === 'number' ? x : x[i])

describe('two-bone IK', () => {
  it('reaches a target in range and keeps both bone lengths', () => {
    const [mid, end] = ik([0, 0], [20, 30], 27, 21, 1)
    expect(dist([0, 0], mid)).toBeCloseTo(27, 6)
    expect(dist(mid, end)).toBeCloseTo(21, 6)
    expect(end[0]).toBeCloseTo(20, 6)
    expect(end[1]).toBeCloseTo(30, 6)
  })

  it('straightens toward a target out of reach instead of breaking', () => {
    const [mid, end] = ik([0, 0], [0, 100], 27, 21, 1)
    expect(dist([0, 0], mid) + dist(mid, end)).toBeCloseTo(48, 2)
    expect(end[1]).toBeCloseTo(48, 2)
  })

  it('the bend sign picks the side the joint goes', () => {
    // Arm hanging down: +1 puts the elbow behind (−x), −1 in front.
    expect(ik([0, 0], [0, 40], 27, 21, 1)[0][0]).toBeLessThan(0)
    expect(ik([0, 0], [0, 40], 27, 21, -1)[0][0]).toBeGreaterThan(0)
  })
})

describe('timing', () => {
  it('starts at the first pose, holds at the second, and comes back', () => {
    const tempo = [1, 0.5, 2, 0.5] as const
    expect(phaseAt(tempo, 0).t).toBe(0)
    expect(phaseAt(tempo, 0.5).t).toBeCloseTo(0.5, 6)
    expect(phaseAt(tempo, 1.2)).toEqual({ t: 1, going: 'hold-end' })
    expect(phaseAt(tempo, 2.5).going).toBe('back')
    expect(phaseAt(tempo, 3.8)).toEqual({ t: 0, going: 'hold-start' })
    expect(phaseAt(tempo, 4.5).t).toBeCloseTo(0.5, 6) // loops
  })
})

describe('form demos', () => {
  it('every built-in exercise has a demo with captions and three cues', () => {
    for (const ex of BUILTIN_EXERCISES) {
      const demo = DEMOS[ex.id]
      expect(demo, ex.id).toBeDefined()
      expect(demo.say.every((s) => s.length > 3)).toBe(true)
      expect(demo.cues).toHaveLength(3)
    }
    expect(Object.keys(DEMOS).sort()).toEqual(BUILTIN_EXERCISES.map((e) => e.id).sort())
  })

  it('every frame is a valid body: finite points, limbs the right length, feet not through the floor', () => {
    const sunk: string[] = []
    for (const [id, demo] of Object.entries(DEMOS)) {
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const key: Key = blend(demo.keys[0], demo.keys[1], t)
        const fig = solve(key, demo.view, demo.bends)
        const points = [fig.hip, fig.top, fig.head, ...fig.arms.flatMap((l) => [l.root, l.mid, l.end, l.a, l.b]), ...fig.legs.flatMap((l) => [l.mid, l.end, l.a, l.b])]
        expect(points.flat().every(Number.isFinite), `${id} @${t}`).toBe(true)
        fig.arms.forEach((arm, i) => {
          expect(dist(arm.root, arm.mid), `${id} upper arm @${t}`).toBeCloseTo(BODY.upper * scale(key.upper, i), 3)
          expect(dist(arm.mid, arm.end), `${id} forearm @${t}`).toBeCloseTo(BODY.fore * scale(key.fore, i), 3)
        })
        fig.legs.forEach((leg, i) => {
          expect(dist(leg.root, leg.mid), `${id} thigh @${t}`).toBeCloseTo(BODY.thigh * scale(key.thigh, i), 3)
          expect(dist(leg.mid, leg.end), `${id} shin @${t}`).toBeCloseTo(BODY.shin * scale(key.shin, i), 3)
          if (demo.floor !== false && Math.max(leg.a[1], leg.b[1]) > 191.5) sunk.push(`${id} leg ${i} @${t}: ${Math.max(leg.a[1], leg.b[1]).toFixed(1)}`)
        })
      }
    }
    expect(sunk).toEqual([])
  })

  it('planted feet stay planted through the rep (no sliding)', () => {
    for (const id of ['squat', 'deadlift', 'romanian-deadlift', 'lunge', 'overhead-press', 'barbell-curl']) {
      const demo = DEMOS[id]
      const at = (t: number) => solve(blend(demo.keys[0], demo.keys[1], t), demo.view, demo.bends).legs[0].end
      expect(dist(at(0), at(0.5)), id).toBeLessThan(0.5)
      expect(dist(at(0), at(1)), id).toBeLessThan(0.5)
    }
  })

  it('the bar travels in a straight vertical line for the big barbell lifts', () => {
    // (A bench press travels in a slight J-curve, so it isn't in this list.)
    for (const id of ['deadlift', 'romanian-deadlift']) {
      const demo = DEMOS[id]
      const xs = [0, 0.25, 0.5, 0.75, 1].map((t) => solve(blend(demo.keys[0], demo.keys[1], t), demo.view, demo.bends).arms[0].a[0])
      expect(Math.max(...xs) - Math.min(...xs), id).toBeLessThan(4)
    }
  })
})
