import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { restOverAlert } from '../lib/alerts'

interface RestTimer {
  endsAt: number
  total: number
  label: string
}

interface RestTimerApi {
  timer: RestTimer | null
  /** Seconds left, or 0 when finished. */
  remaining: number
  /** True for a few seconds after the timer runs out. */
  justFinished: boolean
  start: (seconds: number, label: string) => void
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

  useEffect(() => {
    if (!timer) return
    const tick = () => {
      const t = Date.now()
      setNow(t)
      if (t >= timer.endsAt && firedFor.current !== timer.endsAt) {
        firedFor.current = timer.endsAt
        restOverAlert(timer.label)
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

  const start = useCallback((seconds: number, label: string) => {
    setJustFinished(false)
    setNow(Date.now())
    setTimer({ endsAt: Date.now() + seconds * 1000, total: seconds, label })
  }, [])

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
