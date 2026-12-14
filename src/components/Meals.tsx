import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { COMMON_FOODS, type Food } from '../data/foods'
import { addMeal, estimateMeal, forgetFood, getMyFoods, rememberFood, servingName, shrinkPhoto, type MealEstimate, type MyFood } from '../lib/food'
import { Chevron } from './FormGuide'
import { Sheet } from './Sheet'
import { Stepper } from './Stepper'
import { FactWhileWaitingWithYours } from './Facts'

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
          {step.kind === 'working' && <FactWhileWaitingWithYours label="Looking at your plate…" labelClassName="meal-working" />}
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

function Counter({ label, value, step, onChange }: { label: string; value: number; step: number; onChange: (v: number) => void }) {
  return (
    <div className={`counter${value > 0 ? ' on' : ''}`} role="group" aria-label={label}>
      <button type="button" aria-label={`Less ${label}`} disabled={value <= 0} onClick={() => onChange(Math.max(0, value - step))}>
        −
      </button>
      <span className="num" aria-live="polite">
        {value}
      </span>
      {/* The first tap is one whole serving; after that, half portions where they make sense. */}
      <button type="button" aria-label={`More ${label}`} onClick={() => onChange(value === 0 ? 1 : value + step)}>
        +
      </button>
    </div>
  )
}

/**
 * Add food by hand: your remembered foods, common protein foods with typical amounts (whey, eggs, paneer…),
 * or something else typed in. Each food you pick is saved as its own entry.
 */
export function AddFood({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const [mine, setMine] = useState<MyFood[]>(getMyFoods)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [other, setOther] = useState(false)
  const [name, setName] = useState('')
  const [protein, setProtein] = useState(25)
  const [kcal, setKcal] = useState(0)
  const [remember, setRemember] = useState(true)

  const rows: (Food & { mine?: boolean })[] = [...mine.map((f) => ({ ...f, step: 0.5, mine: true })), ...COMMON_FOODS]
  const picked = rows.filter((f) => (counts[f.id] ?? 0) > 0)
  const typed = other && name.trim() !== ''
  const total = picked.reduce((n, f) => n + f.protein * counts[f.id], 0) + (typed ? protein : 0)
  const summary = [...picked.map((f) => servingName(f.name, counts[f.id])), ...(typed ? [name.trim()] : [])].join(', ')

  const save = async () => {
    for (const f of picked) {
      const n = counts[f.id]
      await addMeal({ name: servingName(f.name, n), protein: f.protein * n, calories: Math.round(f.calories * n), source: 'manual' })
    }
    if (typed) {
      await addMeal({ name: name.trim(), protein, calories: kcal || undefined, source: 'manual' })
      if (remember) rememberFood({ name: name.trim(), serving: '1 serving', protein, calories: kcal })
    }
    toast({ text: `Added ${Math.round(total)} g protein` })
    onClose()
  }

  const row = (f: Food & { mine?: boolean }) => (
    <li key={f.id} className="food-row">
      <span className="food-row-text">
        <span className="food-row-name">{f.name}</span>
        <span className="food-row-meta">
          {f.serving}, <span className="num">{f.protein}</span> g protein
        </span>
      </span>
      {f.mine && (
        <button type="button" className="icon-btn small" aria-label={`Forget ${f.name}`} onClick={() => setMine(forgetFood(f.id))}>
          ×
        </button>
      )}
      <Counter label={f.name} value={counts[f.id] ?? 0} step={f.step} onChange={(v) => setCounts((c) => ({ ...c, [f.id]: Math.round(v * 2) / 2 }))} />
    </li>
  )

  return (
    <Sheet label="Add food" onClose={onClose} className="form-sheet food-sheet">
      <h2 className="sheet-title">Add food</h2>
      {mine.length > 0 && (
        <section>
          <p className="chip-group-title">Your foods</p>
          <ul className="food-rows">{rows.filter((f) => f.mine).map(row)}</ul>
        </section>
      )}
      <section>
        <p className="chip-group-title">Common foods</p>
        <ul className="food-rows">{COMMON_FOODS.map(row)}</ul>
        <p className="sheet-footnote">Typical amounts. Your brand may differ: add it under Something else and it’s remembered.</p>
      </section>
      <section>
        <button type="button" className="food-other-toggle" aria-expanded={other} onClick={() => setOther((v) => !v)}>
          Something else
          <Chevron open={other} />
        </button>
        {other && (
          <div className="food-other">
            <label className="sheet-field">
              <span>What is it?</span>
              <input className="text-input" value={name} maxLength={120} placeholder="e.g. My whey, 1 scoop" onChange={(e) => setName(e.target.value)} />
            </label>
            <div className="sheet-fields">
              <div className="sheet-field">
                <span>Protein</span>
                <Stepper label="Protein" unit="g" value={protein} step={1} min={0} onChange={(v) => setProtein(Math.min(500, v))} />
              </div>
              <div className="sheet-field">
                <span>Calories (optional)</span>
                <Stepper label="Calories" unit="kcal" value={kcal} step={10} min={0} display={(v) => (v ? String(v) : '–')} onChange={(v) => setKcal(Math.min(10000, v))} />
              </div>
            </div>
            <label className="check-row">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Remember it for next time
            </label>
          </div>
        )}
      </section>
      <div className="food-footer">
        {summary && <p className="food-summary">{summary}</p>}
        <button type="button" className="primary-btn block" disabled={total <= 0} onClick={() => void save()}>
          {total > 0 ? `Add ${Math.round(total)} g protein` : 'Pick a food'}
        </button>
      </div>
    </Sheet>
  )
}
