import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../hooks/useAuth'
import { useExerciseMap } from '../hooks/useData'
import { useRestTimer } from '../hooks/useRestTimer'
import { useSpeech } from '../hooks/useSpeech'
import { parseWithCoach } from '../lib/coach'
import { parseVoice } from '../lib/voice'
import { fromCoach, runVoiceCommand, type VoiceResult } from '../lib/voiceActions'
import { getActiveWorkout } from '../lib/workouts'

const EXAMPLES = ['bench 80 for 8', '3 sets of 10 at 22.5', 'warm up 40 for 10', 'same again', 'body weight 72.4']

export function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  )
}

/** Mic button that opens the voice sheet and starts listening in the same tap. */
export function VoiceButton({ focusExerciseId, className = '' }: { focusExerciseId?: string; className?: string }) {
  const exercises = useExerciseMap()
  const rest = useRestTimer()
  const { session } = useAuth()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [heard, setHeard] = useState('')
  const [result, setResult] = useState<VoiceResult | null>(null)
  const [typed, setTyped] = useState('')

  const handle = async (text: string) => {
    setHeard(text)
    setResult(null)
    setBusy(true)
    try {
      const workout = await getActiveWorkout()
      const inWorkout = (workout?.exerciseIds ?? []).map((id) => exercises.get(id)).filter((e) => !!e)
      let cmd = parseVoice(text, inWorkout, [...exercises.values()])
      let aiError = ''
      if (!cmd && session && navigator.onLine) {
        try {
          const list = [...inWorkout, ...[...exercises.values()].filter((e) => !inWorkout.includes(e))]
          const ai = await parseWithCoach(text, {
            exercises: list.map((e) => ({ id: e.id, name: e.name })),
            currentExerciseId: focusExerciseId,
          })
          cmd = fromCoach(ai, exercises)
        } catch (e) {
          aiError = e instanceof Error ? ` ${e.message}` : ''
        }
      }
      if (!cmd) {
        setResult({ ok: false, message: `Couldn’t read “${text}”. Try “bench 80 for 8”.${aiError}` })
        return
      }
      setResult(await runVoiceCommand(cmd, { exercises, focusExerciseId, startRest: rest.start }))
    } finally {
      setBusy(false)
    }
  }

  const speech = useSpeech((text) => void handle(text))

  const openAndListen = () => {
    setOpen(true)
    setResult(null)
    setHeard('')
    if (speech.supported) speech.start()
  }

  const status = busy
    ? 'Working it out…'
    : result
      ? result.message
      : speech.listening
        ? speech.interim || 'Listening…'
        : (speech.error ?? (heard ? `“${heard}”` : speech.supported ? 'Tap the mic and say a set.' : 'Type a set below.'))

  return (
    <>
      <button type="button" className={`mic-btn ${className}`} aria-label="Log by voice" onClick={openAndListen}>
        <MicIcon />
      </button>
      {open &&
        createPortal(
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="bottom-sheet voice-sheet" role="dialog" aria-modal="true" aria-label="Log by voice" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={`voice-orb ${speech.listening ? 'listening' : ''}`}
              aria-label={speech.listening ? 'Stop listening' : 'Start listening'}
              onClick={() => {
                if (speech.listening) speech.stop()
                else {
                  setResult(null)
                  speech.start()
                }
              }}
              disabled={!speech.supported}
            >
              <MicIcon />
            </button>
            <p className={`voice-status ${result && !result.ok ? 'bad' : ''} ${result?.ok ? 'good' : ''}`} aria-live="polite">
              {status}
            </p>
            {result?.ok && result.undo && (
              <div className="voice-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={async () => {
                    await result.undo?.()
                    setResult({ ok: true, message: 'Undone.' })
                  }}
                >
                  Undo
                </button>
                <button type="button" className="primary-btn" onClick={() => setOpen(false)}>
                  Done
                </button>
              </div>
            )}
            <form
              className="voice-type"
              onSubmit={(e) => {
                e.preventDefault()
                speech.cancel()
                if (typed.trim()) void handle(typed.trim())
                setTyped('')
              }}
            >
              <input
                className="text-input"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder="Or type it: squat 100 for 5"
                aria-label="Type a command"
              />
              <button type="submit" className="secondary-btn">
                Log
              </button>
            </form>
            <ul className="voice-examples" aria-label="Things you can say">
              {EXAMPLES.map((x) => (
                <li key={x}>
                  <button type="button" className="chip" onClick={() => setTyped(x)}>
                    {x}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>,
          document.body,
        )}
    </>
  )
}
