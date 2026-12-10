// Rest-timer alerts: vibration, a short beep, and a notification if the app is in the background.

import type { NextSet } from './nextSet'

let audio: AudioContext | null = null

/** Call from a tap so the browser allows sound later. */
export function primeAudio(): void {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  } catch {
    audio = null
  }
}

function beep(): void {
  if (!audio || audio.state !== 'running') return
  const t0 = audio.currentTime
  for (const [offset, freq] of [
    [0, 880],
    [0.22, 1175],
  ] as const) {
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.frequency.value = freq
    osc.type = 'sine'
    gain.gain.setValueAtTime(0.0001, t0 + offset)
    gain.gain.exponentialRampToValueAtTime(0.3, t0 + offset + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.18)
    osc.connect(gain).connect(audio.destination)
    osc.start(t0 + offset)
    osc.stop(t0 + offset + 0.2)
  }
}

export function tapFeedback(): void {
  navigator.vibrate?.(12)
}

export async function requestNotificationPermission(): Promise<void> {
  if (!('Notification' in window) || Notification.permission !== 'default') return
  try {
    await Notification.requestPermission()
  } catch {
    // Some browsers reject outside a user gesture; the in-app alert still works.
  }
}

/** Notification options Chrome supports that TypeScript's DOM types leave out. */
type RichNotification = NotificationOptions & { actions?: { action: string; title: string }[]; renotify?: boolean }

async function notify(title: string, body: string, next?: NextSet): Promise<void> {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  if (document.visibilityState === 'visible') return
  const reg = await navigator.serviceWorker?.getRegistration()
  const options: RichNotification = {
    body,
    tag: 'rest-timer',
    renotify: true,
    icon: 'pwa-192x192.png',
    // The button is handled in public/sw-notify.js.
    ...(next ? { data: { next }, actions: [{ action: 'log', title: `Log ${next.set}` }] } : {}),
  }
  await reg?.showNotification(title, options)
}

export function restOverAlert(exerciseName: string, next?: NextSet): void {
  navigator.vibrate?.([250, 120, 250, 120, 400])
  beep()
  void notify('Rest over', next ? `Next: ${next.name} ${next.set}` : `Next set: ${exerciseName}`, next).catch(() => {})
}
