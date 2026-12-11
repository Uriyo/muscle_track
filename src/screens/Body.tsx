import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CardioSheet } from '../components/CardioSheet'
import { ColumnChart } from '../components/ColumnChart'
import { AddFood, MealSnap, ProteinBar, QuickProtein } from '../components/Meals'
import { Stepper } from '../components/Stepper'
import { useNow } from '../hooks/useData'
import { CARDIO_GROUPS, GROUP_OF, YOGA_GROUPS } from '../data/cardio'
import { CARDIO_NAME, cardioTotals, deleteCardio, formatMinutes, pace, useCardio, weekCardio } from '../lib/cardio'
import { deleteMeal, getGramsPerKg, proteinTarget, setGramsPerKg, useMealsOn, useProteinByDay } from '../lib/food'
import { recentWeeks } from '../lib/summary'
import { formatDay, startOfWeek } from '../lib/time'
import { dayKey, dayStart } from '../lib/weight'
import { useWeights } from '../lib/weightLog'
import { WeightPanel } from './Weight'

type Tab = 'weight' | 'food' | 'cardio' | 'yoga'
const TABS: { id: Tab; name: string }[] = [
  { id: 'weight', name: 'Weight' },
  { id: 'food', name: 'Food' },
  { id: 'cardio', name: 'Cardio' },
  { id: 'yoga', name: 'Yoga' },
]

/** Body: weight, food (protein), cardio (and sport) and yoga. */
export function Body() {
  const [params, setParams] = useSearchParams()
  const asked = params.get('tab')
  const tab: Tab = asked === 'food' || asked === 'cardio' || asked === 'yoga' ? asked : 'weight'
  return (
    <div className="screen-pad body-screen">
      <div className="screen-glow" style={{ ['--glow' as string]: '#1d5865' }} />
      <h1 className="screen-title">Body</h1>
      <div className="pills" role="group" aria-label="Show">
        {TABS.map((t) => (
          <button key={t.id} type="button" className="pill" aria-pressed={tab === t.id} onClick={() => setParams(t.id === 'weight' ? {} : { tab: t.id }, { replace: true })}>
            {t.name}
          </button>
        ))}
      </div>
      {tab === 'weight' ? <WeightPanel /> : tab === 'food' ? <FoodPanel /> : <ActivityPanel kind={tab} />}
    </div>
  )
}

const timeOf = (ts: number) => new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

function FoodPanel() {
  const now = useNow(60_000)
  const today = dayKey(now)
  const meals = useMealsOn(today)
  const week = useProteinByDay(7, today)
  const weights = useWeights()
  const [gPerKg, setGPerKgState] = useState(getGramsPerKg)
  const [editingTarget, setEditingTarget] = useState(false)
  const [manual, setManual] = useState(false)
  if (!meals || !week || !weights) return null

  const bodyKg = weights.at(-1)?.kg
  const target = proteinTarget(bodyKg, gPerKg)
  const eaten = meals.reduce((n, m) => n + m.protein, 0)
  const kcal = meals.reduce((n, m) => n + (m.calories ?? 0), 0)

  return (
    <div className="food-panel">
      <section className="panel food-today" aria-label="Protein today">
        <ProteinBar eaten={eaten} target={target} calories={kcal || undefined} />
        <p className="food-target">
          {bodyKg ? (
            <>
              Target: <span className="num">{gPerKg}</span> g per kg of your <span className="num">{bodyKg}</span> kg.{' '}
            </>
          ) : (
            <>Target: {target} g until you log your weight. </>
          )}
          <button type="button" className="link-btn" onClick={() => setEditingTarget((v) => !v)}>
            {editingTarget ? 'Done' : 'Change'}
          </button>
        </p>
        {editingTarget && bodyKg && (
          <div className="sheet-field">
            <span>Grams per kg of body weight (1.6–2.2 suits most people building muscle)</span>
            <Stepper
              label="Grams per kg"
              unit="g/kg"
              value={gPerKg}
              step={0.1}
              min={1}
              display={(v) => v.toFixed(1)}
              onChange={(v) => {
                const next = Math.min(3, Math.max(1, Math.round(v * 10) / 10))
                setGramsPerKg(next)
                setGPerKgState(next)
              }}
            />
          </div>
        )}
        <MealSnap />
        <div className="food-actions">
          <QuickProtein />
          <button type="button" className="secondary-btn small" onClick={() => setManual(true)}>
            Add food
          </button>
        </div>
      </section>

      <h2 className="group-title">Today</h2>
      {meals.length === 0 ? (
        <p className="empty">Nothing logged yet today. Snap your next meal, add eggs or whey with Add food, or tap +20 g.</p>
      ) : (
        <ul className="panel list meal-list">
          {meals.map((m) => (
            <li key={m.id} className="meal-row">
              <span className="meal-row-text">
                <span className="meal-row-name">{m.name}</span>
                <span className="meal-row-meta">
                  {timeOf(m.at)}
                  {m.source === 'photo' ? ', from a photo' : ''}
                  {m.calories ? `, ${m.calories} kcal` : ''}
                </span>
              </span>
              <span className="num meal-row-protein">{Math.round(m.protein)} g</span>
              <button type="button" className="icon-btn small" aria-label={`Delete ${m.name}`} onClick={() => void deleteMeal(m.id)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <section className="panel chart-panel" aria-label="Protein, last 7 days">
        <h2 className="panel-title">Last 7 days</h2>
        <ColumnChart
          data={week.map((d) => ({
            label: new Date(dayStart(d.day)).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }),
            value: d.protein,
            current: d.day === today,
          }))}
          unit="g protein"
          format={String}
        />
        <p className="footnote">
          {week.filter((d) => d.protein >= target).length} of 7 days at or above {target} g.
        </p>
      </section>
      {manual && <AddFood onClose={() => setManual(false)} />}
    </div>
  )
}

const ACTIVITY = {
  cardio: {
    groups: CARDIO_GROUPS,
    label: 'Cardio',
    log: 'Log cardio or a sport',
    empty: 'Runs, rides, badminton, cricket, football: everything active counts. Log one after your next session.',
  },
  yoga: {
    groups: YOGA_GROUPS,
    label: 'Yoga',
    log: 'Log yoga',
    empty: 'Yoga, stretching, mobility, pilates and breathwork go here. Ten minutes of stretching after a workout counts too.',
  },
} as const

/** Body → Cardio (cardio and sport) or Body → Yoga (yoga and mobility). */
function ActivityPanel({ kind }: { kind: 'cardio' | 'yoga' }) {
  const now = useNow(60_000)
  const all = useCardio()
  const [logging, setLogging] = useState(false)
  const cfg = ACTIVITY[kind]
  if (!all) return null
  const groups = [...cfg.groups]
  const list = all.filter((c) => groups.includes(GROUP_OF[c.type] ?? 'sport'))
  const thisWeek = startOfWeek(now)
  const week = weekCardio(list, thisWeek, groups)
  const weeks = recentWeeks(thisWeek, 8).map((start) => ({ start, ...cardioTotals(list, start, start + 7 * 24 * 3600_000, groups) }))

  return (
    <div className="cardio-panel">
      <section className="panel cardio-week" aria-label={`${cfg.label} this week`}>
        <p className="cardio-week-value">
          <span className="num">{formatMinutes(week.minutes)}</span>
        </p>
        <p className="cardio-week-meta">
          this week, {week.sessions} {week.sessions === 1 ? 'session' : 'sessions'}
          {week.km ? `, ${week.km} km` : ''}
        </p>
        <button type="button" className="primary-btn block" onClick={() => setLogging(true)}>
          {cfg.log}
        </button>
        {kind === 'yoga' && (
          <Link to="/library?tab=yoga" className="secondary-btn block">
            Follow a flow
          </Link>
        )}
      </section>

      {list.length > 0 && (
        <>
          <section className="panel chart-panel" aria-label={`${cfg.label} minutes, last 8 weeks`}>
            <h2 className="panel-title">Last 8 weeks</h2>
            <ColumnChart
              data={weeks.map((w) => ({
                label: new Date(w.start).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
                value: w.minutes,
                current: w.start === thisWeek,
              }))}
              unit="minutes"
              format={String}
            />
          </section>
          <h2 className="group-title">Sessions</h2>
          <ul className="panel list cardio-list">
            {list.slice(0, 40).map((c) => {
              const p = c.type === 'run' || c.type === 'walk' ? pace(c.minutes, c.distanceKm) : null
              return (
                <li key={c.id} className="meal-row">
                  <span className="meal-row-text">
                    <span className="meal-row-name">
                      {c.title ?? CARDIO_NAME[c.type]}, {formatMinutes(c.minutes)}
                      {c.distanceKm ? `, ${c.distanceKm} km` : ''}
                    </span>
                    <span className="meal-row-meta">
                      {dayKey(c.at) === dayKey(now) ? `Today, ${timeOf(c.at)}` : formatDay(c.at)}
                      {p ? `, ${p}` : ''}
                      {c.workoutUid ? ', with a workout' : ''}
                      {c.title ? `, ${CARDIO_NAME[c.type].toLowerCase()}` : ''}
                    </span>
                  </span>
                  <button type="button" className="icon-btn small" aria-label={`Delete ${CARDIO_NAME[c.type].toLowerCase()} session`} onClick={() => void deleteCardio(c.id)}>
                    ×
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {list.length === 0 && <p className="empty">{cfg.empty}</p>}
      {logging && <CardioSheet groups={groups} onClose={() => setLogging(false)} />}
    </div>
  )
}
