import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { restOverAlert } from '../lib/alerts'
import { logPlannedSet, planNextSet, type NextSet } from '../lib/nextSet'
import { bookRestAlert, cancelRestAlert } from '../lib/push'
import { formatClock } from '../lib/time'

interface RestTimer {
  endsAt: number
  total: number
  label: string
  /** The set the "Rest over" notification offers to log. */
  next?: NextSet
}

/** Which exercise the rest follows, so the next set can be planned. */
export interface RestContext {
  workoutId: number
  exerciseId: string
}

interface RestTimerApi {
  timer: RestTimer | null
  /** Seconds left, or 0 when finished. */
  remaining: number
  /** True for a few seconds after the timer runs out. */
  justFinished: boolean
  start: (seconds: number, label: string, context?: RestContext) => void
  add: (seconds: number) => void
  stop: () => void
}

const STORAGE_KEY = 'rest-timer'
const Ctx = createContext<RestTimerApi | null>(null)

function load(): RestTimer | null {
  try {
    const t = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as RestTimer | null
    return t && t.endsAt > Date.now() ? t : null
  } catch {
    return null
  }
}

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const [timer, setTimer] = useState<RestTimer | null>(load)
  const [now, setNow] = useState(() => Date.now())
  const [justFinished, setJustFinished] = useState(false)
  const firedFor = useRef<number | null>(null)

  useEffect(() => {
    if (timer) localStorage.setItem(STORAGE_KEY, JSON.stringify(timer))
    else localStorage.removeItem(STORAGE_KEY)
  }, [timer])

  // With push on, the server holds a copy of the alert in case the app is frozen or closed when the rest ends.
  // When the app alerts (or the rest is stopped), the booking is cancelled, so it never arrives twice.
  useEffect(() => {
    if (timer && timer.endsAt > Date.now()) {
      void bookRestAlert(timer.endsAt, {
        title: 'Rest over',
        body: timer.next ? `Next: ${timer.next.name} ${timer.next.set}` : `Next set: ${timer.label}`,
        tag: 'rest-timer',
        url: './#/workout',
        ...(timer.next ? { next: timer.next } : {}),
      })
    } else void cancelRestAlert()
  }, [timer])

  useEffect(() => {
    if (!timer) return
    const tick = () => {
      const t = Date.now()
      setNow(t)
      if (t >= timer.endsAt && firedFor.current !== timer.endsAt) {
        firedFor.current = timer.endsAt
        restOverAlert(timer.label, timer.next)
        setTimer(null)
        setJustFinished(true)
      }
    }
    tick()
    const id = window.setInterval(tick, 250)
    // Background tabs get throttled; check as soon as the app is visible again.
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [timer])

  useEffect(() => {
    if (!justFinished) return
    const id = window.setTimeout(() => setJustFinished(false), 5000)
    return () => window.clearTimeout(id)
  }, [justFinished])

  const start = useCallback((seconds: number, label: string, context?: RestContext) => {
    const endsAt = Date.now() + seconds * 1000
    setJustFinished(false)
    setNow(Date.now())
    setTimer({ endsAt, total: seconds, label })
    if (context)
      void planNextSet(context.workoutId, context.exerciseId).then((next) => {
        if (next) setTimer((t) => (t && t.label === label && t.endsAt >= endsAt ? { ...t, next } : t))
      })
  }, [])

  // "Log 60 × 8" on the notification: the service worker asks the open app to log it (sw-notify.js).
  useEffect(() => {
    const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined
    if (!sw) return
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type !== 'log-set') return
      const next = e.data.next as NextSet
      const sentAt = Number(e.data.sentAt) || 0
      void logPlannedSet(next).then((result) => {
        e.ports[0]?.postMessage(result === 'gone' ? null : { label: `${next.name} ${next.set}`, rest: formatClock(next.restSec) })
        // A message that arrives late (the app was asleep, the set was saved without it) starts no stale timer.
        if (result === 'logged' || (result === 'already' && Date.now() - sentAt < 15_000)) {
          start(next.restSec, next.name, { workoutId: next.workoutId, exerciseId: next.exerciseId })
        }
      })
    }
    sw.addEventListener('message', onMessage)
    return () => sw.removeEventListener('message', onMessage)
  }, [start])

  const add = useCallback((seconds: number) => {
    setTimer((t) => {
      if (!t) return t
      const endsAt = t.endsAt + seconds * 1000
      if (endsAt <= Date.now()) return null
      return { ...t, endsAt, total: Math.max(1, t.total + seconds) }
    })
  }, [])

  const stop = useCallback(() => {
    setTimer(null)
    setJustFinished(false)
  }, [])

  const remaining = timer ? Math.max(0, (timer.endsAt - now) / 1000) : 0

  const api = useMemo(
    () => ({ timer, remaining, justFinished, start, add, stop }),
    [timer, remaining, justFinished, start, add, stop],
  )
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useRestTimer(): RestTimerApi {
  const api = useContext(Ctx)
  if (!api) throw new Error('useRestTimer must be used inside RestTimerProvider')
  return api
}
