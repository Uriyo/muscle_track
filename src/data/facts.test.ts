import { describe, expect, it } from 'vitest'
import { FACTS, FACT_TOPICS } from './facts'

describe('facts', () => {
  it('has about a hundred, with unique ids', () => {
    expect(FACTS.length).toBeGreaterThanOrEqual(90)
    expect(new Set(FACTS.map((f) => f.id)).size).toBe(FACTS.length)
  })

  it('keeps every fact short, sourced and on a known topic', () => {
    for (const f of FACTS) {
      expect(f.text.length, f.id).toBeLessThanOrEqual(150)
      expect(f.text.length, f.id).toBeGreaterThan(20)
      expect(f.source.trim().length, f.id).toBeGreaterThan(2)
      expect(FACT_TOPICS, f.id).toContain(f.topic)
      if (f.url) expect(f.url, f.id).toMatch(/^https:\/\//)
    }
  })

  it('covers every topic, with myths, mobility and sleep among them', () => {
    for (const t of FACT_TOPICS) expect(FACTS.filter((f) => f.topic === t).length, t).toBeGreaterThanOrEqual(5)
    expect(FACTS.some((f) => f.topic === 'recovery' && /sleep/i.test(f.text))).toBe(true)
  })

  it('reads like plain sentences: capital first, full stop at the end, no shouting', () => {
    for (const f of FACTS) {
      expect(f.text[0], f.id).toMatch(/[A-Z0-9“]/)
      expect(f.text, f.id).toMatch(/[.!?]$/)
      expect(f.text, f.id).not.toMatch(/\b[A-Z]{5,}\b/)
    }
  })
})
