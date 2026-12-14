// Facts in the app: the one the splash showed on this load (for Home's "Did you know?"), and fresh ones for
// waits. Personal facts can be mixed in by passing `extra`.

import { FACTS, FACT_BY_ID, type Fact, type FactTopic } from '../data/facts'
import { drawFact } from './factBag'

const KEYS = FACTS.map((f) => [f.id, f.topic] as const)
const SESSION = 'facts-session'

declare global {
  interface Window {
    /** Set by the splash script in index.html: the fact it showed on this load. */
    __splashFact?: string
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** The next fact from the shuffle bag (shared with the splash). */
function fromBag(): Fact {
  const store = safeStorage()
  const id = store ? drawFact(store, KEYS, Math.random) : null
  return (id && FACT_BY_ID.get(id)) || FACTS[Math.floor(Math.random() * FACTS.length)]
}

/**
 * A fact to show while waiting. With `extra` (for example facts about your own training), about one pick in four
 * comes from those instead of the shared bag.
 */
export function pickFact(extra: readonly Fact[] = []): Fact {
  if (extra.length && Math.random() < 0.25) return extra[Math.floor(Math.random() * extra.length)]
  return fromBag()
}

/**
 * The fact the splash showed on this load, so Home can repeat it. If the splash didn't run (an old cached page),
 * one is drawn once per session instead.
 */
export function currentFact(): Fact {
  const splash = typeof window !== 'undefined' ? window.__splashFact : undefined
  const shown = splash && FACT_BY_ID.get(splash)
  if (shown) return shown
  try {
    const saved = sessionStorage.getItem(SESSION)
    const known = saved && FACT_BY_ID.get(saved)
    if (known) return known
    const fact = fromBag()
    sessionStorage.setItem(SESSION, fact.id)
    safeStorage()?.setItem('facts-current', fact.id)
    return fact
  } catch {
    return fromBag()
  }
}

/** Topics to show a little more often (what you actually do). Takes effect from the next new round of facts. */
export function setFactLean(topics: readonly FactTopic[]): void {
  try {
    const next = JSON.stringify([...new Set(topics)].sort())
    if (safeStorage()?.getItem('facts-lean') !== next) safeStorage()?.setItem('facts-lean', next)
  } catch {
    // not important
  }
}

/** Fades the splash out (or removes it at once with reduced motion). Safe to call more than once. */
export function hideSplash(): void {
  const el = document.getElementById('splash')
  if (!el) return
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (el.hidden || reduced) {
    el.remove()
    return
  }
  el.classList.add('gone')
  const done = () => el.remove()
  el.addEventListener('transitionend', done, { once: true })
  window.setTimeout(done, 400)
}
