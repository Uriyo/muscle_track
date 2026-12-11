import { describe, expect, it } from 'vitest'
import { CARDIO_TYPES } from '../data/cardio'
import { BUILTIN_FLOWS, FLOW_STEPS_MAX, FLOW_STYLES, POSE_BY_ID, YOGA_POSES, cleanFlowName, cleanSteps, flowMinutes, flowSeconds } from '../data/yoga'
import { YOGA_DEMOS } from '../data/yogaDemos'
import type { StoredFlow } from '../db'
import { cardioFromRemote, cardioToRemote, flowFromRemote, flowToRemote } from './sync'

describe('yoga poses and flows', () => {
  it('every pose has a unique id, names, cues and a figure', () => {
    expect(new Set(YOGA_POSES.map((p) => p.id)).size).toBe(YOGA_POSES.length)
    for (const p of YOGA_POSES) {
      expect(p.name && p.sanskrit, p.id).toBeTruthy()
      expect(p.cues.every((c) => c.length > 5), p.id).toBe(true)
      expect(YOGA_DEMOS[p.id], `figure for ${p.id}`).toBeTruthy()
    }
  })

  it('built-in flows use real poses, and one-sided poses say which side', () => {
    for (const f of BUILTIN_FLOWS) {
      expect(FLOW_STYLES).toContain(f.style)
      for (const s of f.steps) {
        const p = POSE_BY_ID.get(s.pose)
        expect(p, `${f.id}: ${s.pose}`).toBeTruthy()
        expect(!!s.side, `${f.id}: ${s.pose} side`).toBe(!!p?.sided)
      }
      // Cleaning a built-in flow changes nothing.
      expect(cleanSteps(f.steps)).toEqual(f.steps)
    }
  })

  it('flows can be logged as a yoga style the database knows', () => {
    for (const s of FLOW_STYLES) expect(CARDIO_TYPES.some((t) => t.id === s && t.group === 'yoga'), s).toBe(true)
  })

  it('times add up: Sun Salutation A is three rounds of one breath per move', () => {
    const sunA = BUILTIN_FLOWS.find((f) => f.id === 'sun-a')!
    expect(flowSeconds(sunA)).toBe(3 * (10 * 5 + 25) + 10)
    expect(flowMinutes(sunA)).toBe(4)
    expect(flowMinutes({ steps: [{ pose: 'mountain', sec: 5 }] })).toBe(1)
  })
})

describe('cleaning flows', () => {
  it('drops unknown poses, keeps holds in range and fixes sides', () => {
    expect(
      cleanSteps([
        { pose: 'downward-dog', sec: 30 },
        { pose: 'made-up', sec: 30 },
        { pose: 'pigeon', sec: 2, side: 'sideways' },
        { pose: 'pigeon', sec: 9999, side: 'left' },
        { pose: 'mountain', sec: 20, side: 'left' },
        { pose: 'child', sec: '30' },
        null,
        'cobra',
      ]),
    ).toEqual([
      { pose: 'downward-dog', sec: 30 },
      { pose: 'pigeon', sec: 5, side: 'right' },
      { pose: 'pigeon', sec: 600, side: 'left' },
      { pose: 'mountain', sec: 20 },
    ])
    expect(cleanSteps('nope')).toEqual([])
    expect(cleanSteps(Array.from({ length: 80 }, () => ({ pose: 'child', sec: 30 })))).toHaveLength(FLOW_STEPS_MAX)
  })

  it('tidies names', () => {
    expect(cleanFlowName('  Evening\n\tstretch  ')).toBe('Evening stretch')
    expect(cleanFlowName('Bad\u0001name\u0085')).toBe('Badname')
    expect(cleanFlowName('x'.repeat(60))).toHaveLength(40)
    expect(cleanFlowName(42)).toBe('')
  })
})

describe('syncing flows and flow sessions', () => {
  const flow: StoredFlow = {
    id: '6c1f3b8e-1d1e-4c1a-9d8e-000000000001',
    name: 'Evening stretch',
    style: 'yin',
    steps: [
      { pose: 'child', sec: 60 },
      { pose: 'pigeon', sec: 45, side: 'right' },
    ],
    createdAt: Date.UTC(2026, 11, 11, 18),
    dirty: 1,
    mtime: 1,
  }

  it('round-trips a flow', () => {
    const remote = flowToRemote(flow, 'user-1')
    expect(remote).toMatchObject({ id: flow.id, user_id: 'user-1', name: 'Evening stretch', style: 'yin', deleted: false })
    expect(flowFromRemote(remote)).toMatchObject({ id: flow.id, name: flow.name, style: 'yin', steps: flow.steps, createdAt: flow.createdAt, dirty: 0 })
  })

  it('ignores a flow from the cloud that has nothing usable in it, and fixes an unknown style', () => {
    const remote = flowToRemote(flow, 'u')
    expect(flowFromRemote({ ...remote, steps: [{ pose: 'nope', sec: 5 }] as never })).toBeNull()
    expect(flowFromRemote({ ...remote, name: '   ' })).toBeNull()
    expect(flowFromRemote({ ...remote, style: 'karate' })?.style).toBe('yoga')
  })

  it('keeps the flow name on a yoga session', () => {
    const c = { id: 1, uid: 'c-1', type: 'vinyasa' as const, at: Date.UTC(2026, 11, 11, 7), minutes: 4, title: 'Sun Salutation A', dirty: 1 as const, mtime: 1 }
    const remote = cardioToRemote(c, 'u')
    expect(remote.title).toBe('Sun Salutation A')
    expect(cardioFromRemote(remote).title).toBe('Sun Salutation A')
    expect(cardioFromRemote({ ...remote, title: null }).title).toBeUndefined()
  })
})
