// Words for yoga screens: hold times and the parts of the body a pose works.

import type { RegionId } from '../data/muscles'

const AREA: Partial<Record<string, string>> = {
  'back.lats': 'Lats',
  'back.mid': 'Mid-back',
  'back.lower': 'Lower back',
  'back.traps': 'Traps',
  'abs.rectus': 'Abs',
  'abs.obliques': 'Obliques',
  'abs.deep': 'Deep core',
}
const GROUP: Record<string, string> = {
  shoulders: 'Shoulders',
  chest: 'Chest',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
}

/** "Hamstrings, calves and lower back" */
export function areaList(targets: readonly RegionId[]): string {
  const names = [...new Set(targets.map((t) => AREA[t] ?? GROUP[t.split('.')[0]] ?? t))]
  const lower = names.map((n, i) => (i === 0 ? n : n.toLowerCase()))
  return lower.length > 1 ? `${lower.slice(0, -1).join(', ')} and ${lower.at(-1)}` : (lower[0] ?? '')
}

/** "30 s", "1 min", "1 min 30 s" */
export function formatSec(sec: number): string {
  if (sec < 60) return `${sec} s`
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return s ? `${m} min ${s} s` : `${m} min`
}
