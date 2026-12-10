// The last Wrapped slide as an image (1080 × 1920, story size) to share or save.

import { monthKey } from './time'
import type { MonthWrapped, Tone } from './wrapped'

export const TONES: Record<Tone, [string, string]> = {
  plum: ['#5c1740', '#c8445c'],
  ocean: ['#10285e', '#1d8aa3'],
  moss: ['#26400f', '#6f9322'],
  ember: ['#6e200e', '#d9711c'],
  night: ['#0e1230', '#3a2a7c'],
  violet: ['#33186b', '#8a59dc'],
}

/** "23.4 tonnes" or "860 kg". */
export function formatLifted(kg: number): { value: string; unit: string } {
  if (kg >= 1000) {
    const value = (kg / 1000).toFixed(kg >= 100_000 ? 0 : 1).replace(/\.0$/, '')
    return { value, unit: value === '1' ? 'tonne' : 'tonnes' }
  }
  return { value: kg.toLocaleString('en-GB'), unit: 'kg' }
}

const CONDENSED = '"Barlow Condensed", "Arial Narrow", sans-serif'
const BODY = 'Barlow, system-ui, sans-serif'

/** Largest font size (≤ max) at which `text` fits in `width`. */
function fit(ctx: CanvasRenderingContext2D, text: string, weight: string, family: string, max: number, width: number): number {
  let size = max
  for (; size > 24; size -= 4) {
    ctx.font = `${weight} ${size}px ${family}`
    if (ctx.measureText(text).width <= width) break
  }
  return size
}

export async function wrappedImage(w: MonthWrapped): Promise<Blob> {
  await Promise.all(
    [`700 120px ${CONDENSED}`, `600 40px ${BODY}`, `500 40px ${BODY}`].map((f) => document.fonts?.load(f).catch(() => undefined)),
  )
  const W = 1080
  const H = 1920
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const [from, to] = TONES[w.personality.tone]
  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H)
  bg.addColorStop(0, from)
  bg.addColorStop(1, to)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // The plate: the app's mark, big in the corner.
  ctx.strokeStyle = 'rgba(255,255,255,0.13)'
  ctx.lineWidth = 90
  ctx.beginPath()
  ctx.arc(930, 250, 380, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 40
  ctx.beginPath()
  ctx.arc(930, 250, 110, 0, Math.PI * 2)
  ctx.stroke()

  const X = 90
  const text = (s: string, x: number, y: number, font: string, alpha = 1) => {
    ctx.font = font
    ctx.fillStyle = `rgba(255,255,255,${alpha})`
    ctx.fillText(s, x, y)
  }
  ctx.textBaseline = 'alphabetic'

  text('Gym Log', X, 200, `600 40px ${BODY}`, 0.85)
  text(`My ${w.name}${w.inProgress ? ' so far' : ''}, wrapped`, X, 290, `700 ${fit(ctx, `My ${w.name} so far, wrapped`, '700', CONDENSED, 92, W - 2 * X)}px ${CONDENSED}`)

  text('Training personality', X, 520, `600 38px ${BODY}`, 0.8)
  text(w.personality.name, X, 650, `700 ${fit(ctx, w.personality.name, '700', CONDENSED, 140, W - 2 * X)}px ${CONDENSED}`)

  const lifted = formatLifted(w.volumeKg)
  const stats: [string, string][] = [
    [String(w.workouts), w.workouts === 1 ? 'workout' : 'workouts'],
    [lifted.value, `${lifted.unit} lifted`],
    [String(w.workingSets), 'working sets'],
    [String(w.prCount), w.prCount === 1 ? 'personal best' : 'personal bests'],
  ]
  stats.forEach(([value, label], i) => {
    const x = X + (i % 2) * 470
    const y = 930 + Math.floor(i / 2) * 290
    text(value, x, y, `700 170px ${CONDENSED}`)
    text(label, x, y + 60, `500 40px ${BODY}`, 0.85)
  })

  ctx.fillStyle = 'rgba(255,255,255,0.22)'
  ctx.fillRect(X, 1440, W - 2 * X, 3)
  if (w.topExercises[0]) {
    text('Top exercise', X, 1530, `600 36px ${BODY}`, 0.8)
    const top = `${w.topExercises[0].name}, ${w.topExercises[0].sets} sets`
    text(top, X, 1610, `700 ${fit(ctx, top, '700', CONDENSED, 76, W - 2 * X)}px ${CONDENSED}`)
  }
  if (w.muscles[0]?.sets > 0) {
    text('Most trained', X, 1710, `600 36px ${BODY}`, 0.8)
    text(w.muscles[0].name, X, 1790, `700 76px ${CONDENSED}`)
  }

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not draw the image'))), 'image/png'))
}

/** Opens the share sheet with the image, or saves it where sharing files isn't supported. */
export async function shareWrapped(w: MonthWrapped): Promise<'shared' | 'saved' | 'cancelled'> {
  const blob = await wrappedImage(w)
  const file = new File([blob], `gym-log-wrapped-${monthKey(w.monthStart)}.png`, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `My ${w.name}, wrapped` })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
      // Fall through to saving.
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return 'saved'
}
