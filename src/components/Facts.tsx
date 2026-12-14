import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, type ReactNode } from 'react'
import { GROUP_OF } from '../data/cardio'
import type { Fact, FactTopic } from '../data/facts'
import { db } from '../db'
import { currentFact, hideSplash, pickFact, setFactLean } from '../lib/facts'
import '../styles/facts.css'
import { usePersonalFacts } from '../hooks/usePersonalFacts'

const DISMISSED = 'facts-dismissed'
const DAY = 86_400_000

function Source({ fact }: { fact: Fact }) {
  return (
    <p className="fact-source">
      {fact.url ? (
        <a href={fact.url} target="_blank" rel="noreferrer">
          {fact.source}
        </a>
      ) : (
        fact.source
      )}
    </p>
  )
}

/** Leans the facts a little toward what you do: yoga → mobility, cardio and sport → cardio, food logging → food. */
function useFactLean() {
  const lean = useLiveQuery(async () => {
    const since = Date.now() - 60 * DAY
    const [cardio, meals] = await Promise.all([db.cardio.where('at').above(since).toArray(), db.meals.where('at').above(since).count()])
    const topics: FactTopic[] = []
    if (cardio.some((c) => GROUP_OF[c.type] === 'yoga')) topics.push('mobility')
    if (cardio.some((c) => GROUP_OF[c.type] !== 'yoga')) topics.push('cardio')
    if (meals > 0) topics.push('nutrition')
    return topics
  }, [])
  useEffect(() => {
    if (lean) setFactLean(lean)
  }, [lean])
}

/**
 * Home: the fact the splash showed while the app opened, so there's time to read it. Hide it with ×; a new one
 * comes with the next app open. `fact` overrides it (for example with a fact about your own training).
 */
export function DidYouKnow({ fact: given }: { fact?: Fact }) {
  const [fact] = useState(() => given ?? currentFact())
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISSED) === fact.id
    } catch {
      return false
    }
  })
  useFactLean()
  if (hidden) return null
  return (
    <aside className="did-you-know" aria-label="Did you know?">
      <div className="dyk-body">
        <p className="dyk-text">
          <span className="dyk-label">Did you know? </span>
          {fact.text}
        </p>
        <Source fact={fact} />
      </div>
      <button
        type="button"
        className="dyk-close"
        aria-label="Hide this fact"
        onClick={() => {
          setHidden(true)
          try {
            sessionStorage.setItem(DISMISSED, fact.id)
          } catch {
            // fine: it just comes back on the next visit to Home
          }
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </aside>
  )
}

/**
 * For real waits (a meal photo being estimated, the feed loading): shows `label` at once and, if the wait lasts
 * longer than `delayMs`, a fact to read meanwhile. Quick loads never flash one.
 */
export function FactWhileWaiting({
  label,
  labelClassName,
  extra,
  delayMs = 500,
}: {
  label?: ReactNode
  labelClassName?: string
  extra?: readonly Fact[]
  delayMs?: number
}) {
  const [fact, setFact] = useState<Fact | null>(null)
  useEffect(() => {
    const t = window.setTimeout(() => setFact(pickFact(extra)), delayMs)
    return () => window.clearTimeout(t)
    // One fact per wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="fact-wait">
      {label && (
        <p className={labelClassName} role="status">
          {label}
        </p>
      )}
      {fact && (
        <div className="fact-wait-card">
          <p className="fact-wait-kicker">While you wait</p>
          <p className="fact-wait-text">{fact.text}</p>
          <Source fact={fact} />
        </div>
      )}
    </div>
  )
}

/** Rendered once at the root: fades the splash out as soon as the app has mounted. */
export function SplashGone() {
  useEffect(() => hideSplash(), [])
  return null
}

/** FactWhileWaiting with facts about your own training mixed in. */
export function FactWhileWaitingWithYours(props: { label?: ReactNode; labelClassName?: string; delayMs?: number }) {
  const yours = usePersonalFacts()
  return <FactWhileWaiting {...props} extra={yours} />
}
