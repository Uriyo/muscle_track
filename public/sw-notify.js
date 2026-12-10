// Rest-timer notification buttons, imported by the generated service worker (see vite.config.ts).
//
// "Log 60 × 8" records the set the app planned when the rest started:
//   1. If the app is open (even in the background), it's asked to log it. It then syncs as usual and starts
//      the next rest, so the next notification offers the following set.
//   2. If no app answers, the set is written straight into the on-device database with the same fields the
//      app uses (marked as not yet uploaded), and it syncs the next time the app opens.
// The plan's token becomes the set's id, so a set can't be logged twice, whichever path runs.
// Tapping the notification itself opens the screen it's about (the workout, Weight, a Wrapped…).
//
// Push messages from the server (supabase/functions/push) carry { title, body, tag, url, next } and are shown the
// same way, so a server-sent rest alert has the same "Log …" button.

const ASK_TIMEOUT_MS = 2500
const NOTE = { tag: 'rest-timer', icon: 'pwa-192x192.png', silent: true }

self.addEventListener('push', (event) => {
  let data = null
  try {
    data = event.data ? event.data.json() : null
  } catch {
    data = null
  }
  if (data && data.title) event.waitUntil(showPush(data))
})

async function showPush(data) {
  // A rest alert while the app is on screen: the app has already shown it.
  if (data.tag === 'rest-timer' && (await appWindows()).some((w) => w.visibilityState === 'visible' && w.focused)) return
  const next = data.next
  return self.registration.showNotification(data.title, {
    body: data.body,
    tag: data.tag,
    renotify: true,
    icon: 'pwa-192x192.png',
    data: { url: data.url, next },
    actions: next ? [{ action: 'log', title: `Log ${next.set}` }] : [],
  })
}

self.addEventListener('notificationclick', (event) => {
  const { notification, action } = event
  const next = notification.data && notification.data.next
  const url = notification.data && notification.data.url
  notification.close()
  event.waitUntil(action === 'log' && next ? logPlanned(next) : openApp(url))
})

function appWindows() {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true })
}

/** Brings the app forward on `url` (default: the workout), or opens it. */
async function openApp(url) {
  const target = new URL(url || './#/workout', self.registration.scope).href
  for (const client of await appWindows()) {
    if (!('focus' in client)) continue
    await client.focus()
    return 'navigate' in client ? client.navigate(target) : client
  }
  return self.clients.openWindow(target)
}

/** Posts to one window and waits briefly for its answer (undefined = no answer). */
function ask(client, message) {
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => resolve(undefined), ASK_TIMEOUT_MS)
    channel.port1.onmessage = (e) => {
      clearTimeout(timer)
      resolve(e.data)
    }
    client.postMessage(message, [channel.port2])
  })
}

async function logPlanned(next) {
  let reply
  for (const client of await appWindows()) {
    reply = await ask(client, { type: 'log-set', next, sentAt: Date.now() })
    if (reply !== undefined) break
  }
  if (reply === undefined) reply = await writeDirect(next)
  if (!reply) return self.registration.showNotification('Workout already finished', { ...NOTE, body: 'Nothing was logged.' })
  return self.registration.showNotification('Set logged', {
    ...NOTE,
    body: reply.rest ? `${reply.label}. Rest ${reply.rest} started.` : `${reply.label}. Open Gym Log for the next set.`,
  })
}

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('gym-log')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

/** The app isn't running: save the set directly. Resolves null if the workout has ended. */
async function writeDirect(next) {
  const db = await openDb()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(['workouts', 'sets'], 'readwrite')
      let result = null
      const get = tx.objectStore('workouts').get(next.workoutId)
      get.onsuccess = () => {
        const workout = get.result
        if (!workout || workout.endedAt) return
        const now = Date.now()
        const add = tx.objectStore('sets').add({
          uid: next.token,
          workoutId: next.workoutId,
          exerciseId: next.exerciseId,
          weight: next.weight,
          reps: next.reps,
          warmup: next.warmup,
          at: now,
          dirty: 1,
          mtime: now,
        })
        const done = { label: `${next.name} ${next.set}` }
        add.onsuccess = () => (result = done)
        add.onerror = (e) => {
          // Same token already saved: it was logged before. Keep the transaction going.
          e.preventDefault()
          result = done
        }
      }
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => resolve(result)
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
