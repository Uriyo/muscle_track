const DAY = 24 * 60 * 60 * 1000

/** Monday 00:00 local time of the week containing `ts`. */
export function startOfWeek(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  const daysSinceMonday = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - daysSinceMonday)
  return d.getTime()
}

/** Start of the week `offset` weeks away from the week containing `ts`. */
export function shiftWeek(weekStart: number, offset: number): number {
  const d = new Date(weekStart)
  d.setDate(d.getDate() + offset * 7)
  return d.getTime()
}

export function endOfWeek(weekStart: number): number {
  return shiftWeek(weekStart, 1)
}

export function weekLabel(weekStart: number, now = Date.now()): string {
  const thisWeek = startOfWeek(now)
  if (weekStart === thisWeek) return 'This week'
  if (weekStart === shiftWeek(thisWeek, -1)) return 'Last week'
  const end = new Date(endOfWeek(weekStart) - DAY)
  const start = new Date(weekStart)
  const sameMonth = start.getMonth() === end.getMonth()
  const startText = start.toLocaleDateString(undefined, { day: 'numeric', month: sameMonth ? undefined : 'short' })
  const endText = end.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  return `${startText}–${endText}`
}

export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return h > 0 ? `${h} h ${m} min` : `${m} min`
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.ceil(totalSec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function formatDay(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}

// ---------- Months (for Wrapped) ----------

/** The 1st of the month containing `ts`, 00:00 local time. */
export function startOfMonth(ts: number): number {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime()
}

/** The 1st of the month `offset` months away. */
export function shiftMonth(monthStart: number, offset: number): number {
  const d = new Date(monthStart)
  return new Date(d.getFullYear(), d.getMonth() + offset, 1).getTime()
}

export function daysInMonth(monthStart: number): number {
  const d = new Date(monthStart)
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
}

/** "2026-12", used in addresses. */
export function monthKey(monthStart: number): string {
  const d = new Date(monthStart)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** The month start for "2026-12", or undefined if it isn't one. */
export function monthFromKey(key: string | undefined): number | undefined {
  const m = key?.match(/^(\d{4})-(\d{2})$/)
  if (!m) return undefined
  const month = Number(m[2])
  if (month < 1 || month > 12) return undefined
  return new Date(Number(m[1]), month - 1, 1).getTime()
}

/** "December" or, outside the current year, "December 2025". */
export function monthName(monthStart: number, now = Date.now(), withYear = false): string {
  const d = new Date(monthStart)
  const sameYear = d.getFullYear() === new Date(now).getFullYear()
  return d.toLocaleDateString('en-GB', { month: 'long', ...(withYear || !sameYear ? { year: 'numeric' } : {}) })
}
