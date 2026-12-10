// Protein: a daily target from your body weight, meals logged with quick buttons, by hand, or from a photo
// (Gemini estimates it on the server; the photo isn't stored anywhere).

import { useLiveQuery } from 'dexie-react-hooks'
import type { MealEstimate } from '../../supabase/functions/_shared/coach.ts'
import { db, newUid, type MealEntry } from '../db'
import { supabase } from './supabase'
import { recordDeletion, requestSync } from './sync'
import { dayKey } from './weight'
import { DEFAULT_G_PER_KG, FALLBACK_TARGET, proteinTarget } from './protein'

export { DEFAULT_G_PER_KG, FALLBACK_TARGET, proteinTarget }

export type { MealEstimate }

const G_PER_KG_KEY = 'protein-g-per-kg'

export function getGramsPerKg(): number {
  const v = Number(localStorage.getItem(G_PER_KG_KEY))
  return v >= 0.8 && v <= 3 ? v : DEFAULT_G_PER_KG
}

export function setGramsPerKg(v: number): void {
  localStorage.setItem(G_PER_KG_KEY, String(Math.round(v * 10) / 10))
}

export interface NewMeal {
  name: string
  protein: number
  calories?: number
  source: MealEntry['source']
  at?: number
}

export async function addMeal(m: NewMeal): Promise<number> {
  const at = m.at ?? Date.now()
  const id = await db.meals.add({
    uid: newUid(),
    at,
    day: dayKey(at),
    name: m.name.trim().slice(0, 120) || 'Meal',
    protein: Math.round(m.protein * 10) / 10,
    ...(m.calories !== undefined ? { calories: Math.round(m.calories) } : {}),
    source: m.source,
    dirty: 1,
    mtime: Date.now(),
  })
  requestSync()
  return id
}

export async function deleteMeal(id: number): Promise<void> {
  await db.transaction('rw', db.meals, db.deletions, async () => {
    const m = await db.meals.get(id)
    if (m) await recordDeletion('meals', m.uid)
    await db.meals.delete(id)
  })
  requestSync()
}

/** Meals for one day, in order. */
export function useMealsOn(day: string): MealEntry[] | undefined {
  return useLiveQuery(() => db.meals.where('day').equals(day).sortBy('at'), [day])
}

/** Protein per day for the last `days` days (oldest first), for the chart. */
export function useProteinByDay(days: number, today: string): { day: string; protein: number }[] | undefined {
  return useLiveQuery(async () => {
    const list = await db.meals.where('day').aboveOrEqual(shiftDay(today, -(days - 1))).toArray()
    return Array.from({ length: days }, (_, i) => {
      const day = shiftDay(today, i - days + 1)
      return { day, protein: Math.round(list.filter((m) => m.day === day).reduce((n, m) => n + m.protein, 0)) }
    })
  }, [days, today])
}

export function shiftDay(day: string, by: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + by, 12).getTime())
}

// ---------- Photo → estimate ----------

/** Shrinks a photo on the phone before it's sent: longest side 768 px, JPEG. Returns base64 without the prefix. */
export async function shrinkPhoto(file: Blob, maxSide = 768): Promise<{ data: string; preview: string }> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const preview = canvas.toDataURL('image/jpeg', 0.72)
  return { data: preview.slice(preview.indexOf(',') + 1), preview }
}

/** Asks the coach (Gemini, server-side) what's on the plate. */
export async function estimateMeal(photo: string, hint?: string): Promise<MealEstimate> {
  if (!supabase) throw new Error('Meal photos need an account.')
  const { data, error } = await supabase.functions.invoke('coach', {
    body: { action: 'meal', image: { mimeType: 'image/jpeg', data: photo }, ...(hint?.trim() ? { hint } : {}) },
  })
  if (error) {
    let message = 'Couldn’t estimate that photo. Try again, or add it by hand.'
    try {
      const j = (await (error as { context?: Response }).context?.json()) as { error?: string } | undefined
      if (j?.error) message = j.error
    } catch {
      // keep the general message
    }
    throw new Error(message)
  }
  return (data as { result: MealEstimate }).result
}

// ---------- Your own foods (remembered on this phone) ----------

export interface MyFood {
  id: string
  name: string
  serving: string
  protein: number
  calories: number
}

const MY_FOODS_KEY = 'my-foods'

export function getMyFoods(): MyFood[] {
  try {
    const list = JSON.parse(localStorage.getItem(MY_FOODS_KEY) ?? '[]') as MyFood[]
    return Array.isArray(list) ? list.filter((f) => f && typeof f.name === 'string' && f.protein >= 0) : []
  } catch {
    return []
  }
}

/** Remembers a food (newest first, one per name, up to 20). */
export function rememberFood(f: Omit<MyFood, 'id'>): MyFood[] {
  const item: MyFood = { ...f, id: `my-${Date.now().toString(36)}` }
  const list = [item, ...getMyFoods().filter((x) => x.name.toLowerCase() !== f.name.toLowerCase())].slice(0, 20)
  localStorage.setItem(MY_FOODS_KEY, JSON.stringify(list))
  return list
}

export function forgetFood(id: string): MyFood[] {
  const list = getMyFoods().filter((f) => f.id !== id)
  localStorage.setItem(MY_FOODS_KEY, JSON.stringify(list))
  return list
}

/** "Egg", 2 → "2 × Egg"; 1 → "Egg"; 1.5 → "1.5 × Chicken breast". */
export function servingName(name: string, servings: number): string {
  return servings === 1 ? name : `${servings} × ${name}`
}
