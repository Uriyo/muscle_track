import { describe, expect, it } from 'vitest'
import { FACTS } from '../data/facts'
import { drawFact, splashScript, type FactKey, type KV } from './factBag'

function memory(init: Record<string, string> = {}): KV & { data: Record<string, string> } {
  const data = { ...init }
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => void (data[k] = v) }
}
/** A repeatable random number generator. */
function seeded(seed = 1) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}
const KEYS: FactKey[] = FACTS.map((f) => [f.id, f.topic])

describe('fact shuffle bag', () => {
  it('shows every fact once before any repeats', () => {
    const store = memory()
    const rand = seeded(7)
    const seen = Array.from({ length: KEYS.length }, () => drawFact(store, KEYS, rand))
    expect(new Set(seen).size).toBe(KEYS.length)
  })

  it('starts a new round without repeating the last few shown', () => {
    const store = memory()
    const rand = seeded(3)
    const first = Array.from({ length: KEYS.length }, () => drawFact(store, KEYS, rand))
    const lastFew = first.slice(-10)
    const next = Array.from({ length: 10 }, () => drawFact(store, KEYS, rand))
    expect(next.filter((id) => lastFew.includes(id))).toEqual([])
  })

  it('shows topics you do a bit earlier in a round', () => {
    let early = 0
    let plain = 0
    for (let seed = 1; seed <= 40; seed++) {
      const leaned = memory({ 'facts-lean': JSON.stringify(['mobility']) })
      const normal = memory()
      const a = Array.from({ length: 20 }, () => drawFact(leaned, KEYS, seeded(seed)))
      const b = Array.from({ length: 20 }, () => drawFact(normal, KEYS, seeded(seed)))
      early += a.filter((id) => id!.startsWith('mob-')).length
      plain += b.filter((id) => id!.startsWith('mob-')).length
    }
    expect(early).toBeGreaterThan(plain)
  })

  it('copes with junk in storage and with facts that were removed', () => {
    const store = memory({ 'facts-bag': '{"not":"a list"}', 'facts-recent': 'oops', 'facts-lean': '[1,2]' })
    expect(KEYS.map((k) => k[0])).toContain(drawFact(store, KEYS, Math.random))
    const old = memory({ 'facts-bag': JSON.stringify(['gone-fact', KEYS[5][0]]) })
    expect(drawFact(old, KEYS, Math.random)).toBe(KEYS[5][0])
    expect(drawFact(memory(), [], Math.random)).toBeNull()
  })
})

describe('splash script', () => {
  function runSplash(store: KV, theme?: string) {
    if (theme) store.setItem('theme', theme)
    const el = (id: string) => ({ id, textContent: '', hidden: true })
    const nodes: Record<string, { id: string; textContent: string; hidden: boolean }> = {
      splash: el('splash'),
      'splash-fact': el('splash-fact'),
      'splash-source': el('splash-source'),
    }
    const doc = { documentElement: { dataset: {} as Record<string, string> }, getElementById: (id: string) => nodes[id] }
    const win: { __splashFact?: string } = {}
    new Function('localStorage', 'document', 'window', 'Math', splashScript(FACTS))(store, doc, win, Math)
    return { nodes, doc, win }
  }

  it('fills in a fact and its source, shows the splash and remembers the fact for Home', () => {
    const store = memory()
    const { nodes, win } = runSplash(store)
    const fact = FACTS.find((f) => f.id === win.__splashFact)!
    expect(fact).toBeTruthy()
    expect(nodes['splash-fact'].textContent).toBe(fact.text)
    expect(nodes['splash-source'].textContent).toBe(fact.source)
    expect(nodes.splash.hidden).toBe(false)
    expect(store.getItem('facts-current')).toBe(fact.id)
  })

  it('shares the bag with the app, so the splash and later picks don’t repeat each other', () => {
    const store = memory()
    const shown = runSplash(store).win.__splashFact
    const rest = Array.from({ length: KEYS.length - 1 }, () => drawFact(store, KEYS, Math.random))
    expect(rest).not.toContain(shown)
  })

  it('applies the saved theme before the app loads', () => {
    expect(runSplash(memory(), 'light').doc.documentElement.dataset.theme).toBe('light')
    expect(runSplash(memory()).doc.documentElement.dataset.theme).toBe('dark')
  })

  it('is safe to inline in HTML', () => {
    const script = splashScript(FACTS)
    expect(script).not.toMatch(/<\/script/i)
    expect(script).not.toContain('<!--')
  })
})
