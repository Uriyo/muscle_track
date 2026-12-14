import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { BodyFigures } from '../components/BodyMap'
import { useExerciseMap, useNow } from '../hooks/useData'
import { useHistory } from '../hooks/useHistory'
import { formatMinutes } from '../lib/cardio'
import { getGramsPerKg } from '../lib/food'
import { formatSetCount } from '../lib/format'
import { formatLifted, shareWrapped, TONES } from '../lib/shareCard'
import { monthFromKey } from '../lib/time'
import { monthWrapped, yearWrapped, type MonthWrapped, type Tone } from '../lib/wrapped'
import '../styles/insights.css'

const SLIDE_MS = 6500
const HOLD_MS = 180
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Counts up to `to` from the moment it appears (each slide mounts fresh). */
function useCountUp(to: number, ms = 900): number {
  const [still] = useState(reducedMotion)
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (still) return
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const x = Math.min(1, (now - t0) / ms)
      setValue(to * (1 - Math.pow(1 - x, 3)))
      if (x < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms, still])
  return still ? to : value
}

function Count({ to, decimals = 0, sign = false }: { to: number; decimals?: number; sign?: boolean }) {
  const v = useCountUp(Math.abs(to))
  const text = v.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
  return (
    <>
      {sign && (to > 0 ? '+' : to < 0 ? '−' : '')}
      {text}
    </>
  )
}

interface Slide {
  key: string
  tone: Tone | 'surface'
  /** Where the big plate sits on this slide. */
  ring: 'tr' | 'bl' | 'br' | 'center'
  label: string
  body: () => ReactNode
}

/** Children animate in one after another when the slide opens. */
const In = ({ i, children, className = '' }: { i: number; children: ReactNode; className?: string }) => (
  <div className={`w-in ${className}`} style={{ ['--i' as string]: i } as CSSProperties}>
    {children}
  </div>
)

/** Longer numbers get a smaller size, so "121,450" fits as well as "17". */
const huge = (shown: string) => `w-huge num${shown.length >= 7 ? ' w-huge-s' : shown.length >= 5 ? ' w-huge-m' : ''}`

function hoursText(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} minutes`
  return m ? `${h} h ${m} min` : `${h} hours`
}

function buildSlides(w: MonthWrapped): Slide[] {
  const slides: Slide[] = []
  const so = w.inProgress ? ' so far' : ''

  slides.push({
    key: 'cover',
    tone: 'violet',
    ring: 'center',
    label: `Your ${w.name}, wrapped`,
    body: () => (
      <>
        <In i={0}>
          <p className="w-kicker">Gym Log</p>
        </In>
        <In i={1}>
          <h2 className="w-title">
            Your {w.name}
            {so},<br />
            wrapped
          </h2>
        </In>
        <In i={2}>
          <p className="w-line">
            {w.workouts} {w.workouts === 1 ? 'workout' : 'workouts'}
            {w.inProgress ? ' in' : ''}. Tap through to look back.
          </p>
        </In>
      </>
    ),
  })

  const diff = w.lastMonth ? w.workouts - w.lastMonth.workouts : null
  slides.push({
    key: 'showed-up',
    tone: 'plum',
    ring: 'tr',
    label: `${w.workouts} workouts over ${w.days} days`,
    body: () => (
      <>
        <In i={0}>
          <p className="w-kicker">You showed up</p>
        </In>
        <In i={1}>
          <p className={huge(String(w.workouts))}>
            <Count to={w.workouts} />
          </p>
        </In>
        <In i={2}>
          <p className="w-line">
            {w.workouts === 1 ? 'workout' : 'workouts'} over {w.days} {w.days === 1 ? 'day' : 'days'}, {hoursText(w.minutes)} of training
          </p>
        </In>
        <In i={3}>
          {w.kind === 'year' ? (
            <div className="w-months" role="img" aria-label={`Workouts by month: ${w.months.map((m) => `${m.label} ${m.workouts}`).join(', ')}`}>
              {w.months.map((m) => (
                <span key={m.label} className="w-month">
                  <i style={{ height: `${(m.workouts / Math.max(1, ...w.months.map((x) => x.workouts))) * 100}%` }} />
                  <b>{m.label.charAt(0)}</b>
                </span>
              ))}
            </div>
          ) : (
            <div className="w-cal" role="img" aria-label={`Calendar: trained on ${w.days} days`}>
              {DAY_LETTERS.map((d, i) => (
                <span key={`h${i}`} className="w-cal-head">
                  {d}
                </span>
              ))}
              {w.calendar.map((on, i) => (
                <span key={i} className={on === null ? 'w-cal-pad' : on ? 'w-cal-day on' : 'w-cal-day'} />
              ))}
            </div>
          )}
        </In>
        {w.bestMonth && (
          <In i={4}>
            <p className="w-chip">
              Busiest month: {w.bestMonth.name}, {w.bestMonth.workouts} {w.bestMonth.workouts === 1 ? 'workout' : 'workouts'}
            </p>
          </In>
        )}
        {diff !== null && diff !== 0 && (
          <In i={4}>
            <p className="w-chip">
              {diff > 0 ? `${diff} more than ${w.previousName}` : `${-diff} fewer than ${w.previousName}`}
            </p>
          </In>
        )}
      </>
    ),
  })

  const lifted = formatLifted(w.volumeKg)
  slides.push({
    key: 'lifted',
    tone: 'ocean',
    ring: 'bl',
    label: `${lifted.value} ${lifted.unit} lifted`,
    body: () => (
      <>
        <In i={0}>
          <p className="w-kicker">You lifted</p>
        </In>
        <In i={1}>
          <p className={huge(lifted.value)}>
            <Count to={Number(lifted.value.replace(/,/g, ''))} decimals={lifted.value.includes('.') ? 1 : 0} />
            <span className="w-unit">{lifted.unit}</span>
          </p>
        </In>
        {w.likeLifting && (
          <In i={2}>
            <p className="w-line">That&rsquo;s about as heavy as {w.likeLifting}.</p>
          </In>
        )}
        <In i={3}>
          <p className="w-chip">
            {w.workingSets.toLocaleString('en-GB')} working sets, {w.reps.toLocaleString('en-GB')} reps
          </p>
        </In>
      </>
    ),
  })

  if (w.topExercises.length) {
    slides.push({
      key: 'top',
      tone: 'moss',
      ring: 'tr',
      label: `Top exercise: ${w.topExercises[0].name}`,
      body: () => (
        <>
          <In i={0}>
            <p className="w-kicker">Your top exercises</p>
          </In>
          <ol className="w-rank">
            {w.topExercises.map((e, i) => (
              <li key={e.id} className="w-in" style={{ ['--i' as string]: i + 1 } as CSSProperties}>
                <span className="w-rank-n num">{i + 1}</span>
                <span className="w-rank-name">{e.name}</span>
                <span className="w-rank-sets num">{e.sets} sets</span>
              </li>
            ))}
          </ol>
        </>
      ),
    })
  }

  const most = w.muscles[0]
  const least = w.muscles.at(-1)!
  if (most.sets > 0) {
    slides.push({
      key: 'muscles',
      tone: 'surface',
      ring: 'br',
      label: `Most trained: ${most.name}`,
      body: () => (
        <>
          <In i={0}>
            <p className="w-kicker">Where the work went</p>
          </In>
          <In i={1} className="w-body">
            <BodyFigures heat={w.heat} period={`in ${w.name}`} />
          </In>
          <In i={2}>
            <p className="w-line">
              Most: <strong>{most.name}</strong>, {formatSetCount(most.sets)} sets.{' '}
              {least.sets === 0 ? (
                <>
                  <strong>{least.name}</strong> didn&rsquo;t get a set. Next {w.kind}?
                </>
              ) : (
                <>
                  Least: <strong>{least.name}</strong>, {formatSetCount(least.sets)}.
                </>
              )}
            </p>
          </In>
        </>
      ),
    })
  }

  if (w.prCount > 0) {
    slides.push({
      key: 'prs',
      tone: 'ember',
      ring: 'tr',
      label: `${w.prCount} personal bests`,
      body: () => (
        <>
          <In i={0}>
            <p className="w-kicker">Personal bests</p>
          </In>
          <In i={1}>
            <p className={huge(String(w.prCount))}>
              <Count to={w.prCount} />
            </p>
          </In>
          <In i={2}>
            <p className="w-line">{w.prCount === 1 ? 'time you beat your best' : 'times you beat your best'}</p>
          </In>
          <ul className="w-list">
            {w.prs.map((p, i) => (
              <li key={p.name} className="w-in" style={{ ['--i' as string]: i + 3 } as CSSProperties}>
                <span>{p.name}</span>
                <span className="num">{p.set}</span>
              </li>
            ))}
          </ul>
        </>
      ),
    })
  }

  if (w.biggestGain) {
    const g = w.biggestGain
    slides.push({
      key: 'gain',
      tone: 'violet',
      ring: 'bl',
      label: `Biggest jump: ${g.name}, up ${g.pct}%`,
      body: () => (
        <>
          <In i={0}>
            <p className="w-kicker">Biggest jump</p>
          </In>
          <In i={1}>
            <p className="w-title">{g.name}</p>
          </In>
          <In i={2}>
            <p className={huge(`+${g.pct}%`)}>
              <Count to={g.pct} sign />%
            </p>
          </In>
          <In i={3}>
            <p className="w-line">
              Your {g.what} went from {g.from} to {g.to}.
            </p>
          </In>
        </>
      ),
    })
  }

  if (w.favoriteDay || w.timeOfDay || w.longestRun >= 2) {
    slides.push({
      key: 'rhythm',
      tone: 'ocean',
      ring: 'br',
      label: 'Your rhythm',
      body: () => (
        <>
          <In i={0}>
            <p className="w-kicker">Your rhythm</p>
          </In>
          {w.favoriteDay && (
            <In i={1}>
              <p className="w-title">{w.favoriteDay.name}s</p>
              <p className="w-line">were your day: {w.favoriteDay.count} workouts.</p>
            </In>
          )}
          {w.timeOfDay && (
            <In i={2}>
              <p className="w-sub">{w.timeOfDay.label}</p>
              <p className="w-line">{w.timeOfDay.detail}.</p>
            </In>
          )}
          {w.longestRun >= 2 && (
            <In i={3}>
              <p className="w-chip">Longest run: {w.longestRun} days in a row</p>
            </In>
          )}
        </>
      ),
    })
  }

  if (w.active || w.yoga || w.protein) {
    const a = w.active
    const y = w.yoga
    const p = w.protein
    slides.push({
      key: 'beyond',
      tone: 'ember',
      ring: 'bl',
      label: 'Beyond the weights',
      body: () => (
        <>
          <In i={0}>
            <p className="w-kicker">Beyond the weights</p>
          </In>
          {a && (
            <>
              <In i={1}>
                <p className="w-title">{formatMinutes(a.minutes)}</p>
              </In>
              <In i={2}>
                <p className="w-line">
                  of cardio and sport over {a.sessions} {a.sessions === 1 ? 'session' : 'sessions'}
                  {a.top ? `, mostly ${a.top.toLowerCase()}` : ''}.
                </p>
              </In>
              {a.km > 0 && (
                <In i={3}>
                  <p className="w-chip">{a.km} km covered</p>
                </In>
              )}
            </>
          )}
          {y && (
            <In i={a ? 4 : 1}>
              <p className="w-sub">Yoga</p>
              <p className="w-line">
                {formatMinutes(y.minutes)} over {y.sessions} {y.sessions === 1 ? 'session' : 'sessions'}
                {y.top && y.top !== 'Yoga' ? `, mostly ${y.top.toLowerCase()}` : ''}.
              </p>
            </In>
          )}
          {p && (
            <In i={5}>
              <p className="w-sub">Protein</p>
              <p className="w-line">
                {p.daysLogged === 1
                  ? `You logged food on one day: ${p.average} g of protein${p.daysOnTarget ? ', right on target' : ''}.`
                  : `You hit your target on ${p.daysOnTarget} of the ${p.daysLogged} days you logged food, averaging ${p.average} g.`}
              </p>
            </In>
          )}
        </>
      ),
    })
  }

  if (w.weight) {
    const wt = w.weight
    slides.push({
      key: 'weight',
      tone: 'moss',
      ring: 'tr',
      label: `Body weight ${wt.change > 0 ? 'up' : wt.change < 0 ? 'down' : 'steady'}`,
      body: () => (
        <>
          <In i={0}>
            <p className="w-kicker">Body weight</p>
          </In>
          <In i={1}>
            <p className={huge(`+${Math.abs(wt.change).toFixed(1)}`)}>
              <Count to={wt.change} decimals={1} sign />
              <span className="w-unit">kg</span>
            </p>
          </In>
          <In i={2}>
            <p className="w-line">
              {wt.from.toFixed(1)} → {wt.to.toFixed(1)} kg over {wt.entries} weigh-ins.
            </p>
          </In>
        </>
      ),
    })
  }

  if (w.xp > 0) {
    slides.push({
      key: 'xp',
      tone: 'plum',
      ring: 'bl',
      label: `${w.xp} XP earned`,
      body: () => (
        <>
          <In i={0}>
            <p className="w-kicker">You earned</p>
          </In>
          <In i={1}>
            <p className={huge(w.xp.toLocaleString('en-GB'))}>
              <Count to={w.xp} />
              <span className="w-unit">XP</span>
            </p>
          </In>
          <In i={2}>
            <p className="w-line">
              {w.levelsGained > 0
                ? `Up ${w.levelsGained} ${w.levelsGained === 1 ? 'level' : 'levels'}, to level ${w.level}.`
                : `You're on level ${w.level}.`}
            </p>
          </In>
          {w.badges.length > 0 && (
            <In i={3}>
              <ul className="w-chips" aria-label="Badges earned">
                {w.badges.map((b) => (
                  <li key={b} className="w-chip">
                    {b}
                  </li>
                ))}
              </ul>
            </In>
          )}
        </>
      ),
    })
  }

  if (w.insights.length > 0) {
    slides.push({
      key: 'insights',
      tone: 'night',
      ring: 'br',
      label: `What stood out: ${w.insights.map((i) => i.title).join('; ')}`,
      body: () => (
        <>
          <In i={0}>
            <p className="w-kicker">What stood out</p>
          </In>
          <div className="w-insights">
            {w.insights.map((ins, i) => (
              <In key={ins.id} i={i + 1} className={`w-insight ${ins.tone}`}>
                <p className="w-insight-title">{ins.title}</p>
                <p className="w-insight-body">{ins.body}</p>
              </In>
            ))}
          </div>
        </>
      ),
    })
  }

  const p = w.personality
  slides.push({
    key: 'personality',
    tone: p.tone,
    ring: 'center',
    label: `Your training personality: ${p.name}`,
    body: () => (
      <>
        <In i={0}>
          <p className="w-kicker">Your training personality</p>
        </In>
        <In i={1}>
          <h2 className="w-title w-title-xl">{p.name}</h2>
        </In>
        <In i={2}>
          <p className="w-line">{p.line}</p>
        </In>
        {p.traits.length > 0 && (
          <In i={3}>
            <ul className="w-chips">
              {p.traits.map((t) => (
                <li key={t} className="w-chip">
                  {t}
                </li>
              ))}
            </ul>
          </In>
        )}
      </>
    ),
  })

  slides.push({
    key: 'card',
    tone: p.tone,
    ring: 'tr',
    label: `Your ${w.kind} on one card`,
    body: () => (
      <>
        <In i={0} className="w-card">
          <p className="w-kicker">
            My {w.name}
            {so}, wrapped
          </p>
          <p className="w-card-name">{p.name}</p>
          <dl className="w-card-stats">
            <div>
              <dt>{w.workouts === 1 ? 'workout' : 'workouts'}</dt>
              <dd className="num">{w.workouts}</dd>
            </div>
            <div>
              <dt>{lifted.unit} lifted</dt>
              <dd className="num">{lifted.value}</dd>
            </div>
            <div>
              <dt>working sets</dt>
              <dd className="num">{w.workingSets}</dd>
            </div>
            <div>
              <dt>{w.prCount === 1 ? 'personal best' : 'personal bests'}</dt>
              <dd className="num">{w.prCount}</dd>
            </div>
          </dl>
          {w.topExercises[0] && (
            <p className="w-card-line">
              Top exercise <strong>{w.topExercises[0].name}</strong>
            </p>
          )}
          {most.sets > 0 && (
            <p className="w-card-line">
              Most trained <strong>{most.name}</strong>
            </p>
          )}
        </In>
      </>
    ),
  })

  return slides
}

/** Full-screen story: tap right for next, left for back, hold to pause. */
export function Wrapped() {
  const { month } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const year = month && /^\d{4}$/.test(month) ? Number(month) : undefined
  const monthStart = year !== undefined ? new Date(year, 0, 1).getTime() : monthFromKey(month)
  const history = useHistory()
  const exercises = useExerciseMap()
  const now = useNow(60_000)
  const [index, setIndex] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [held, setHeld] = useState(false)
  const [shareNote, setShareNote] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)
  const holdTimer = useRef<number | undefined>(undefined)
  const elapsedRef = useRef(0)
  const wasHeld = useRef(false)

  const data = useMemo(
    () =>
      history && monthStart !== undefined
        ? year !== undefined
          ? yearWrapped({ ...history, exercises, year, now, gramsPerKg: getGramsPerKg() })
          : monthWrapped({ ...history, exercises, monthStart, now, gramsPerKg: getGramsPerKg() })
        : undefined,
    [history, exercises, monthStart, year, now],
  )

  const close = useCallback(() => {
    if (location.key !== 'default') navigate(-1)
    else navigate('/summary', { replace: true })
  }, [location.key, navigate])

  const share = useCallback(async () => {
    if (!data) return
    setSharing(true)
    setShareNote(null)
    try {
      const result = await shareWrapped(data)
      setShareNote(result === 'saved' ? 'Saved the image to your downloads.' : result === 'shared' ? 'Shared.' : null)
    } catch {
      setShareNote('Couldn’t make the image. Try again.')
    } finally {
      setSharing(false)
    }
  }, [data])

  const slides = useMemo(() => (data && data.workouts > 0 ? buildSlides(data) : []), [data])
  const last = slides.length - 1

  const go = useCallback(
    (to: number) => {
      setIndex(Math.max(0, Math.min(last, to)))
      elapsedRef.current = 0
      setElapsed(0)
    },
    [last],
  )

  const actions = (
    <div className="w-actions">
      <button type="button" className="w-btn primary" disabled={sharing} onClick={() => void share()}>
        {sharing ? 'Making the image…' : 'Share'}
      </button>
      <button type="button" className="w-btn" onClick={() => go(0)}>
        Watch again
      </button>
      {shareNote && (
        <p className="w-note" role="status">
          {shareNote}
        </p>
      )}
    </div>
  )

  // Remember it's been seen (the Home banner stops showing).
  useEffect(() => {
    if (month) localStorage.setItem(`wrapped-seen:${month}`, '1')
  }, [month])

  // Auto-advance; the last slide stays. Pausing keeps the time already spent on the slide.
  useEffect(() => {
    if (held || index >= last || slides.length === 0) return
    let raf = 0
    let prev = performance.now()
    const tick = (t: number) => {
      elapsedRef.current += t - prev
      prev = t
      if (elapsedRef.current >= SLIDE_MS) {
        elapsedRef.current = 0
        setElapsed(0)
        setIndex((i) => Math.min(last, i + 1))
        return
      }
      setElapsed(elapsedRef.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [held, index, last, slides.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight') go(index + 1)
      else if (e.key === 'ArrowLeft') go(index - 1)
      else if (e.key === ' ') {
        e.preventDefault()
        setHeld((h) => !h)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close, go, index])

  if (monthStart === undefined) return <Navigate to="/summary" replace />
  if (!data) return null

  const isControl = (t: EventTarget | null) => t instanceof Element && !!t.closest('button, a')
  const onDown = (e: React.PointerEvent) => {
    if (isControl(e.target)) return
    wasHeld.current = false
    holdTimer.current = window.setTimeout(() => {
      wasHeld.current = true
      setHeld(true)
    }, HOLD_MS)
  }
  const onUp = (e: React.PointerEvent) => {
    if (isControl(e.target)) return
    window.clearTimeout(holdTimer.current)
    if (wasHeld.current) {
      setHeld(false)
      return
    }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    go(e.clientX - rect.left < rect.width * 0.3 ? index - 1 : index + 1)
  }

  if (slides.length === 0) {
    return (
      <div className="wrapped tone-violet" role="dialog" aria-modal="true" aria-label={`${data.name} wrapped`}>
        <div className="w-top">
          <span className="w-top-label">{data.name} wrapped</span>
          <button type="button" className="w-close" aria-label="Close" onClick={close}>
            ×
          </button>
        </div>
        <div className="w-slide active ring-center">
          <span className="w-ring" aria-hidden="true" />
          <p className="w-kicker">Nothing to wrap yet</p>
          <h2 className="w-title">No workouts in {data.name}</h2>
          <p className="w-line">Finish a workout and your {data.kind} will show up here.</p>
        </div>
      </div>
    )
  }

  const slide = slides[Math.min(index, last)]
  const tone = slide.tone === 'surface' ? undefined : TONES[slide.tone]
  return (
    <div
      className={`wrapped ${slide.tone === 'surface' ? 'tone-surface' : ''}`}
      style={tone ? ({ ['--w-from' as string]: tone[0], ['--w-to' as string]: tone[1] } as CSSProperties) : undefined}
      role="dialog"
      aria-modal="true"
      aria-label={`${data.name} wrapped`}
    >
      <div className="w-bars" aria-hidden="true">
        {slides.map((s, i) => (
          <span key={s.key} className="w-bar">
            <i style={{ width: `${i < index ? 100 : i === index ? (index === last ? 100 : (elapsed / SLIDE_MS) * 100) : 0}%` }} />
          </span>
        ))}
      </div>
      <div className="w-top">
        <span className="w-top-label">
          {data.name}
          {data.inProgress ? ' so far' : ''}
          {held && <span className="w-paused">, paused</span>}
        </span>
        <button type="button" className="w-close" aria-label="Close" onClick={close}>
          ×
        </button>
      </div>
      <div className="w-stage" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => window.clearTimeout(holdTimer.current)}>
        <section key={slide.key} className={`w-slide active ring-${slide.ring}`} aria-live="polite" aria-label={`${index + 1} of ${slides.length}: ${slide.label}`}>
          <span className="w-ring" aria-hidden="true" />
          {slide.body()}
          {slide.key === 'card' && <In i={1}>{actions}</In>}
        </section>
      </div>
      <div className="sr-only">
        <button type="button" onClick={() => go(index - 1)} disabled={index === 0}>
          Previous
        </button>
        <button type="button" onClick={() => go(index + 1)} disabled={index === last}>
          Next
        </button>
      </div>
    </div>
  )
}
