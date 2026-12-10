import { useState } from 'react'
import { Link } from 'react-router'
import { useNow } from '../hooks/useData'
import { YOGA_GROUPS } from '../data/cardio'
import { formatMinutes, useCardio, weekCardio } from '../lib/cardio'
import { getGramsPerKg, proteinTarget, useMealsOn } from '../lib/food'
import { startOfWeek } from '../lib/time'
import { dayKey } from '../lib/weight'
import { useWeights } from '../lib/weightLog'
import { CardioSheet } from './CardioSheet'
import { AddFood, MealSnap, ProteinBar } from './Meals'

/** Home: today's protein with Snap a meal, and this week's cardio and yoga. */
export function TodayPanel() {
  const now = useNow(60_000)
  const meals = useMealsOn(dayKey(now))
  const weights = useWeights()
  const cardio = useCardio()
  const [logging, setLogging] = useState(false)
  const [adding, setAdding] = useState(false)
  if (!meals || !weights || !cardio) return null
  const eaten = meals.reduce((n, m) => n + m.protein, 0)
  const target = proteinTarget(weights.at(-1)?.kg, getGramsPerKg())
  const week = weekCardio(cardio, startOfWeek(now))
  const yoga = weekCardio(cardio, startOfWeek(now), YOGA_GROUPS)
  const parts = [week.minutes && `${formatMinutes(week.minutes)} cardio`, yoga.minutes && `${formatMinutes(yoga.minutes)} yoga`].filter(Boolean)

  return (
    <section className="panel today-panel" aria-label="Today">
      <div className="today-head">
        <h2>Today</h2>
        <Link to="/body?tab=food">Food</Link>
      </div>
      <ProteinBar eaten={eaten} target={target} />
      <div className="today-actions">
        <MealSnap compact />
        <button type="button" className="secondary-btn small" onClick={() => setAdding(true)}>
          Add food
        </button>
      </div>
      <div className="today-cardio">
        <p>
          This week: <span className="num">{parts.length ? parts.join(', ') : 'no cardio or yoga yet'}</span>
        </p>
        <button type="button" className="secondary-btn small" onClick={() => setLogging(true)}>
          Log activity
        </button>
      </div>
      {logging && <CardioSheet onClose={() => setLogging(false)} />}
      {adding && <AddFood onClose={() => setAdding(false)} />}
    </section>
  )
}
