import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { FormFigure } from '../components/FormDemo'
import { Sheet } from '../components/Sheet'
import type { Demo } from '../data/demos'
import { POSE_BY_ID, flowSeconds, type FlowStep, type YogaFlow } from '../data/yoga'
import { YOGA_DEMOS } from '../data/yogaDemos'
import { deleteCardio } from '../lib/cardio'
import { DEFAULT_TEMPO, phaseAt } from '../lib/pose'
import { logFlow, useFlow } from '../lib/yogaFlows'
import { formatSec } from '../lib/yogaText'

/** Seconds to get onto the mat before the first pose. */
const READY = 5
/** Seconds the figure takes to move from one pose into the next. */
const MOVE = 0.8

type Phase = 'ready' | 'playing' | 'paused' | 'done'
interface State {
  phase: Phase
  index: number
  /** Seconds into the current step. */
  inStep: number
  /** Seconds of yoga done (time spent paused doesn't count). */
  total: number
  ready: number
}
type Action = { type: 'tick'; dt: number } | { type: 'toggle' } | { type: 'pause' } | { type: 'next' } | { type: 'prev' }

function reducer(steps: FlowStep[]) {
  return (s: State, a: Action): State => {
    const go = (index: number): State => (index >= steps.length ? { ...s, phase: 'done', index: steps.length - 1, inStep: 0 } : { ...s, index: Math.max(0, index), inStep: 0 })
    switch (a.type) {
      case 'tick':
        if (s.phase === 'ready') return s.ready - a.dt > 0 ? { ...s, ready: s.ready - a.dt } : { ...s, phase: 'playing', ready: 0 }
        if (s.phase !== 'playing') return s
        if (s.inStep + a.dt >= steps[s.index].sec) return { ...go(s.index + 1), total: s.total + a.dt }
        return { ...s, inStep: s.inStep + a.dt, total: s.total + a.dt }
      case 'toggle':
        return s.phase === 'playing' || s.phase === 'ready' ? { ...s, phase: 'paused' } : s.phase === 'done' ? s : { ...s, phase: 'playing', ready: 0 }
      case 'pause':
        return s.phase === 'playing' || s.phase === 'ready' ? { ...s, phase: 'paused' } : s
      case 'next':
        return s.phase === 'done' ? s : { ...go(s.index + 1), phase: s.index + 1 >= steps.length ? 'done' : s.phase === 'ready' ? 'playing' : s.phase, ready: 0 }
      case 'prev':
        return s.inStep > 2 || s.index === 0 ? { ...s, inStep: 0 } : go(s.index - 1)
    }
  }
}

const sideWord = (st: FlowStep) => (st.side === 'left' ? 'Left side' : st.side === 'right' ? 'Right side' : '')

function speak(text: string) {
  if (typeof speechSynthesis === 'undefined') return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = 0.95
  speechSynthesis.speak(u)
}

/** Keeps the screen on while `on` (where the browser allows it). */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let gone = false
    const get = () =>
      navigator.wakeLock
        .request('screen')
        .then((l) => (gone ? void l.release() : (lock = l)))
        .catch(() => {})
    void get()
    const onVisible = () => document.visibilityState === 'visible' && void get()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release().catch(() => {})
    }
  }, [on])
}

/** /yoga/play/:id — follow a flow: each pose shown and timed, then the session saved to Body → Yoga. */
export function FlowPlayer() {
  const { id } = useParams()
  const flow = useFlow(id)
  if (flow === undefined) return <div className="player" />
  if (flow === null || !flow.steps.length)
    return (
      <div className="screen-pad">
        <Link to="/library?tab=yoga" className="back-link">
          Back
        </Link>
        <p className="empty">This flow isn’t here any more.</p>
      </div>
    )
  return <Player flow={flow} />
}

function Player({ flow }: { flow: YogaFlow }) {
  const navigate = useNavigate()
  const steps = flow.steps
  const [state, dispatch] = useReducer(useMemo(() => reducer(steps), [steps]), { phase: 'ready', index: 0, inStep: 0, total: 0, ready: READY })
  const [voice, setVoice] = useState(() => localStorage.getItem('yoga-voice') !== 'off')
  const [ending, setEnding] = useState(false)
  const [startedAt] = useState(() => Date.now())
  const running = state.phase === 'playing' || state.phase === 'ready'

  // The clock: runs only while playing (or counting down), so a paused flow or a hidden tab doesn't count.
  useEffect(() => {
    if (!running) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      dispatch({ type: 'tick', dt: Math.min(0.1, (now - last) / 1000) })
      last = now
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [running])

  useWakeLock(running)

  // Say each pose as it starts.
  const step = steps[state.index]
  const pose = POSE_BY_ID.get(step.pose)
  const spoken = state.phase === 'playing' ? state.index : -1
  useEffect(() => {
    if (!voice || spoken < 0) return
    const st = steps[spoken]
    const p = POSE_BY_ID.get(st.pose)
    if (p) speak([p.name, sideWord(st)].filter(Boolean).join('. '))
  }, [spoken, voice, steps])
  useEffect(() => () => (typeof speechSynthesis !== 'undefined' ? speechSynthesis.cancel() : undefined), [])

  // Finished: save it once, with Undo.
  const [saved, setSaved] = useState<{ id: number } | 'undone' | null>(null)
  const savedOnce = useRef(false)
  useEffect(() => {
    if (state.phase !== 'done' || savedOnce.current) return
    savedOnce.current = true
    if (voice) speak('Flow complete. Well done.')
    void logFlow(flow, startedAt, Math.max(state.total, 1)).then((sid) => setSaved({ id: sid }))
  }, [state.phase, state.total, flow, startedAt, voice])

  const figure = useMemo(() => figureFor(steps, state.index), [steps, state.index])
  const t = figure.moving && figure.demo ? phaseAt(figure.demo.tempo ?? DEFAULT_TEMPO, state.inStep).t : figure.transition ? ease(Math.min(1, state.inStep / MOVE)) : 1
  const remaining = Math.max(0, Math.ceil(step.sec - state.inStep))
  const doneSec = steps.slice(0, state.index).reduce((n, s) => n + s.sec, 0) + state.inStep
  const progress = state.phase === 'done' ? 1 : doneSec / flowSeconds(flow)
  const next = steps[state.index + 1]
  const nextPose = next && POSE_BY_ID.get(next.pose)
  const minutes = Math.max(1, Math.round(state.total / 60))

  const close = () => {
    if (state.phase === 'done' || state.total < 30) return navigate(`/yoga/flow/${flow.id}`, { replace: true })
    dispatch({ type: 'pause' })
    setEnding(true)
  }

  if (state.phase === 'done')
    return (
      <div className="player done" role="region" aria-label={`${flow.name}: complete`}>
        <div className="player-done">
          <svg viewBox="0 0 48 48" className="player-check" aria-hidden="true">
            <circle cx="24" cy="24" r="22" />
            <path d="M14 25l7 7 13-15" />
          </svg>
          <h1>Flow complete</h1>
          <p className="player-done-meta">
            {flow.name}, <span className="num">{minutes}</span> min
          </p>
          {saved && saved !== 'undone' && (
            <p className="player-saved">
              Saved to Body → Yoga.{' '}
              <button
                type="button"
                className="text-btn"
                onClick={() => {
                  void deleteCardio(saved.id)
                  setSaved('undone')
                }}
              >
                Undo
              </button>
            </p>
          )}
          {saved === 'undone' && <p className="player-saved">Not saved.</p>}
          <div className="player-done-actions">
            <Link to={`/yoga/flow/${flow.id}`} replace className="primary-btn block">
              Done
            </Link>
            <Link to="/body?tab=yoga" replace className="secondary-btn block">
              See your yoga
            </Link>
          </div>
        </div>
      </div>
    )

  return (
    <div className="player" role="region" aria-label={`${flow.name} player`}>
      <div className="player-top">
        <button type="button" className="icon-btn" aria-label="End the flow" onClick={close}>
          ×
        </button>
        <p className="player-count">
          {state.phase === 'ready' ? 'Get ready' : `${state.index + 1} of ${steps.length}`}
        </p>
        <button
          type="button"
          className="icon-btn"
          aria-pressed={voice}
          aria-label={voice ? 'Voice on: tap to mute' : 'Voice off: tap to hear pose names'}
          onClick={() => {
            const on = !voice
            setVoice(on)
            localStorage.setItem('yoga-voice', on ? 'on' : 'off')
            if (!on && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel()
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="player-voice">
            <path d="M4 9h4l5-4v14l-5-4H4z" />
            {voice ? <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" /> : <path d="M16 9l5 6M21 9l-5 6" />}
          </svg>
        </button>
      </div>
      <div className="player-bar" role="progressbar" aria-label="Flow progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
        <span style={{ width: `${progress * 100}%` }} />
      </div>

      <div className="player-stage">
        {figure.demo && (
          <svg viewBox="0 6 200 190" preserveAspectRatio="xMidYMax meet" className="fd-svg player-figure" role="img" aria-label={pose ? `${pose.name}${step.side ? `, ${sideWord(step).toLowerCase()}` : ''}` : ''}>
            <g transform={step.side === 'left' ? 'translate(200 0) scale(-1 1)' : undefined}>
              <FormFigure demo={figure.demo} regions={pose?.targets ?? []} t={t} />
            </g>
          </svg>
        )}
      </div>

      <div className="player-info" aria-live="polite">
        <h1 className="player-name">{pose?.name}</h1>
        <p className="player-sanskrit">
          {pose?.sanskrit}
          {step.side && <span className="player-side">{sideWord(step)}</span>}
        </p>
      </div>

      <div className="player-timer" aria-hidden="true">
        <span className="num">{state.phase === 'ready' ? Math.ceil(state.ready) : clock(remaining)}</span>
      </div>
      <p className="player-cue">{state.phase === 'ready' ? `First up: ${pose?.name}. Get onto your mat.` : pose?.cues[0]}</p>
      <p className="player-next">{nextPose ? `Next: ${nextPose.name}${next.side ? ` (${next.side})` : ''}` : 'Last one'}</p>

      <div className="player-controls">
        <button type="button" className="icon-btn" aria-label="Back to the previous pose" onClick={() => dispatch({ type: 'prev' })}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 5v14M19 5L9 12l10 7z" />
          </svg>
        </button>
        <button type="button" className="player-play" aria-label={running ? 'Pause' : 'Play'} onClick={() => dispatch({ type: 'toggle' })}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {running ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.5v13l10.5-6.5z" />}
          </svg>
        </button>
        <button type="button" className="icon-btn" aria-label="Skip to the next pose" onClick={() => dispatch({ type: 'next' })}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18 5v14M5 5l10 7-10 7z" />
          </svg>
        </button>
      </div>
      <p className="sr-only" aria-live="polite">
        {state.phase === 'paused' ? 'Paused' : ''}
      </p>

      {ending && (
        <Sheet label="End the flow?" onClose={() => setEnding(false)} className="form-sheet">
          <h2 className="sheet-title">End the flow?</h2>
          <p className="sheet-footnote">You’ve done {formatSec(Math.round(state.total))} of {flow.name}.</p>
          <div className="end-actions">
            <button
              type="button"
              className="primary-btn block"
              onClick={() => {
                void logFlow(flow, startedAt, state.total).then(() => navigate(`/yoga/flow/${flow.id}`, { replace: true }))
              }}
            >
              Save {minutes} min and end
            </button>
            <button type="button" className="secondary-btn block" onClick={() => setEnding(false)}>
              Keep going
            </button>
            <button type="button" className="text-btn danger" onClick={() => navigate(`/yoga/flow/${flow.id}`, { replace: true })}>
              End without saving
            </button>
          </div>
        </Sheet>
      )}
    </div>
  )
}

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2)
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

/**
 * What to draw for step `i`: the pose itself, or (when the previous pose is drawn from the same angle, on the
 * same side) a move from the previous pose into this one. Cat–cow keeps moving.
 */
function figureFor(steps: FlowStep[], i: number): { demo: Demo | undefined; transition: boolean; moving: boolean } {
  const st = steps[i]
  const demo = YOGA_DEMOS[st.pose]
  const moving = !!POSE_BY_ID.get(st.pose)?.moving
  const prev = steps[i - 1]
  const prevDemo = prev ? YOGA_DEMOS[prev.pose] : undefined
  if (!demo || moving || !prevDemo || prev.pose === st.pose || prevDemo.view !== demo.view || (prev.side === 'left') !== (st.side === 'left'))
    return { demo: demo && !moving ? { ...demo, keys: [demo.keys[1], demo.keys[1]] } : demo, transition: false, moving }
  return { demo: { ...demo, keys: [prevDemo.keys[1], demo.keys[1]] }, transition: true, moving }
}
