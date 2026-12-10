import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { addMeal, estimateMeal, shrinkPhoto, type MealEstimate } from '../lib/food'
import { Sheet } from './Sheet'
import { Stepper } from './Stepper'

/** Today's protein against the target. */
export function ProteinBar({ eaten, target, calories }: { eaten: number; target: number; calories?: number }) {
  const done = eaten >= target
  const pct = Math.min(100, Math.round((eaten / target) * 100))
  return (
    <div className="protein-bar">
      <p className="protein-line">
        <span className="num protein-eaten">{Math.round(eaten)}</span>
        <span className="protein-of">
          {' '}
          / {target} g protein{done ? ', target hit' : ''}
        </span>
        {calories ? <span className="protein-kcal num">≈ {calories.toLocaleString('en-GB')} kcal</span> : null}
      </p>
      <div
        className={`protein-track${done ? ' done' : ''}`}
        role="progressbar"
        aria-label="Protein today"
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.round(eaten)}
      >
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

/** +10 / +20 / +30 g buttons for a shake, a scoop, a yoghurt… */
export function QuickProtein() {
  const toast = useToast()
  return (
    <div className="quick-protein" role="group" aria-label="Quick add protein">
      {[10, 20, 30].map((g) => (
        <button
          key={g}
          type="button"
          className="pill"
          onClick={() => void addMeal({ name: `Quick add`, protein: g, source: 'quick' }).then(() => toast({ text: `Added ${g} g protein` }))}
        >
          +{g} g
        </button>
      ))}
    </div>
  )
}

const CONFIDENCE = { low: 'Rough guess', medium: 'Fair guess', high: 'Good guess' } as const

type Step = { kind: 'idle' } | { kind: 'working'; preview: string } | { kind: 'review'; preview: string; photo: string; meal: MealEstimate } | { kind: 'error'; preview?: string; message: string }

/** "Snap a meal": photo → Gemini estimate (server-side) → you check it → saved. The photo isn't kept. */
export function MealSnap({ compact = false }: { compact?: boolean }) {
  const { session, cloud } = useAuth()
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>({ kind: 'idle' })
  const [name, setName] = useState('')
  const [protein, setProtein] = useState(0)
  const [hint, setHint] = useState('')
  const [needSignIn, setNeedSignIn] = useState(false)

  const run = async (photo: string, preview: string, note?: string) => {
    setStep({ kind: 'working', preview })
    try {
      const meal = await estimateMeal(photo, note)
      setName(meal.name)
      setProtein(meal.protein_g)
      setStep({ kind: 'review', preview, photo, meal })
    } catch (e) {
      setStep({ kind: 'error', preview, message: e instanceof Error ? e.message : 'Couldn’t estimate that photo.' })
    }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setHint('')
    try {
      const { data, preview } = await shrinkPhoto(file)
      await run(data, preview)
    } catch {
      setStep({ kind: 'error', message: 'Couldn’t read that photo. Try another one.' })
    }
  }

  const save = async () => {
    if (step.kind !== 'review') return
    await addMeal({ name: name || step.meal.name, protein, calories: step.meal.calories, source: 'photo' })
    toast({ text: `Added ${protein} g protein` })
    setStep({ kind: 'idle' })
  }

  const close = () => setStep({ kind: 'idle' })
  const start = () => {
    if (!cloud || !session) return setNeedSignIn(true)
    input.current?.click()
  }

  return (
    <>
      <button type="button" className={compact ? 'secondary-btn small snap-btn' : 'primary-btn block snap-btn'} onClick={start}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="snap-icon">
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
        Snap a meal
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void onFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />

      {needSignIn && (
        <Sheet label="Sign in to snap meals" onClose={() => setNeedSignIn(false)} className="form-sheet">
          <h2 className="sheet-title">Sign in to snap meals</h2>
          <p className="sheet-text">
            The estimate comes from the AI coach, which needs your account. You can still add protein with the quick buttons or by hand.
          </p>
          <Link to="/account" className="primary-btn block" onClick={() => setNeedSignIn(false)}>
            Go to Account
          </Link>
        </Sheet>
      )}

      {step.kind !== 'idle' && (
        <Sheet label="Meal estimate" onClose={close} className="form-sheet meal-sheet">
          {'preview' in step && step.preview && <img className="meal-photo" src={step.preview} alt="Your meal" />}
          {step.kind === 'working' && (
            <p className="meal-working" role="status">
              Looking at your plate…
            </p>
          )}
          {step.kind === 'error' && (
            <>
              <p className="form-error" role="alert">
                {step.message}
              </p>
              <button type="button" className="secondary-btn block" onClick={close}>
                Close
              </button>
            </>
          )}
          {step.kind === 'review' && (
            <>
              <label className="sheet-field">
                <span>Meal</span>
                <input className="text-input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
              </label>
              {step.meal.items.length > 0 ? (
                <ul className="meal-items">
                  {step.meal.items.map((i) => (
                    <li key={i.name}>
                      <span>
                        {i.name} <span className="meal-portion">({i.portion})</span>
                      </span>
                      <span className="num">
                        {i.protein_g} g, {i.calories} kcal
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="meal-note">
                <span className="meal-confidence">{CONFIDENCE[step.meal.confidence]}.</span> {step.meal.note}
              </p>
              <div className="sheet-field">
                <span>Protein (adjust if you know better)</span>
                <Stepper label="Protein" unit="g" value={protein} step={5} min={0} onChange={(v) => setProtein(Math.min(500, Math.round(v)))} />
              </div>
              <div className="meal-hint">
                <input
                  className="text-input"
                  placeholder="Different portion? Tell the coach"
                  value={hint}
                  maxLength={160}
                  onChange={(e) => setHint(e.target.value)}
                />
                <button type="button" className="secondary-btn small" disabled={!hint.trim()} onClick={() => void run(step.photo, step.preview, hint)}>
                  Ask again
                </button>
              </div>
              <button type="button" className="primary-btn block" disabled={step.meal.items.length === 0 && protein === 0} onClick={() => void save()}>
                Add {protein} g protein
              </button>
              <p className="sheet-footnote">The photo went to Google Gemini for this estimate and wasn’t saved.</p>
            </>
          )}
        </Sheet>
      )}
    </>
  )
}

/** Add a meal by hand: a name and the protein, calories if you know them. */
export function ManualMeal({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const [name, setName] = useState('')
  const [protein, setProtein] = useState(25)
  const [kcal, setKcal] = useState(0)
  return (
    <Sheet label="Add a meal" onClose={onClose} className="form-sheet">
      <h2 className="sheet-title">Add a meal</h2>
      <label className="sheet-field">
        <span>What was it?</span>
        <input className="text-input" value={name} maxLength={120} placeholder="e.g. Paneer wrap" onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="sheet-fields">
        <div className="sheet-field">
          <span>Protein</span>
          <Stepper label="Protein" unit="g" value={protein} step={5} min={0} onChange={(v) => setProtein(Math.min(500, v))} />
        </div>
        <div className="sheet-field">
          <span>Calories (optional)</span>
          <Stepper label="Calories" unit="kcal" value={kcal} step={50} min={0} display={(v) => (v ? String(v) : '–')} onChange={(v) => setKcal(Math.min(10000, v))} />
        </div>
      </div>
      <button
        type="button"
        className="primary-btn block"
        onClick={() =>
          void addMeal({ name: name || 'Meal', protein, calories: kcal || undefined, source: 'manual' }).then(() => {
            toast({ text: `Added ${protein} g protein` })
            onClose()
          })
        }
      >
        Add {protein} g protein
      </button>
    </Sheet>
  )
}
