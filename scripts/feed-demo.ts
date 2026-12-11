// Demo content for the Feed: eight pretend people with a week of workout posts, photo posts, props, comments and
// follows, so the feed has something in it while you build and show it.
//
//   npm run feed-demo              add the demo people and posts (or, if the people are already there, bring
//                                  their streaks up to date and add any photo posts they're missing)
//   npm run feed-demo -- --remove  delete them (and everything they posted)
//
// Every demo person's bio starts with "Demo account", and their accounts are tagged (demo_feed) so --remove
// finds exactly them. Remove them before you open the feed to real people.
//
// The photos are free Unsplash photos kept in scripts/feed-demo-photos (credits in CREDITS.md there).
//
// Needs the Supabase CLI logged in (`supabase login`) and the project linked; the service key is read from the
// CLI into this process only, never written to disk. Post stats are built with the app's own code
// (src/lib/postStats.ts), so bests, volume and the body map are real.

import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { BUILTIN_EXERCISES } from '../src/data/exercises'
import type { CardioType, SetEntry } from '../src/db'
import { autoTitle, buildWorkoutStats } from '../src/lib/postStats'
import { startOfWeek } from '../src/lib/time'
import { dayKey } from '../src/lib/weight'

const env = Object.fromEntries(
  readFileSync('.env', 'utf8')
    .split('\n')
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^"|"$/g, '')]),
)
const URL = env.VITE_SUPABASE_URL
if (!URL) throw new Error('VITE_SUPABASE_URL is missing from .env')
const REF = new globalThis.URL(URL).hostname.split('.')[0]
const KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ??
  (JSON.parse(execFileSync('supabase', ['projects', 'api-keys', '--project-ref', REF, '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })) as { name: string; api_key: string }[]).find(
    (k) => k.name === 'service_role',
  )!.api_key

async function api(path: string, init: { method?: string; body?: unknown; prefer?: string } = {}) {
  const res = await fetch(`${URL}${path}`, {
    method: init.method ?? 'GET',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.prefer ? { Prefer: init.prefer } : {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path.split('?')[0]} failed (${res.status}): ${text.slice(0, 300)}`)
  return text ? JSON.parse(text) : null
}

const BUCKET = 'post-photos'

async function upload(path: string, file: string) {
  const res = await fetch(`${URL}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'image/jpeg', 'x-upsert': 'true' },
    body: readFileSync(`scripts/feed-demo-photos/${file}`),
  })
  if (!res.ok) throw new Error(`Uploading ${file} failed (${res.status}): ${(await res.text()).slice(0, 300)}`)
}

async function demoUsers(): Promise<{ id: string; email: string }[]> {
  const out: { id: string; email: string; user_metadata?: { demo_feed?: boolean } }[] = []
  for (let page = 1; ; page++) {
    const { users } = await api(`/auth/v1/admin/users?page=${page}&per_page=200`)
    out.push(...users)
    if (users.length < 200) break
  }
  return out.filter((u) => u.user_metadata?.demo_feed === true)
}

// ---------- The people ----------

// `streak`: weeks in a row with 3+ workouts, shown on the Feed; null for someone who hasn't turned that on.
const PEOPLE = [
  { key: 'riya', name: 'Riya Sharma', handle: 'riya_lifts', bio: 'Demo account. Chasing a 100 kg deadlift.', streak: 6 },
  { key: 'arjun', name: 'Arjun Mehta', handle: 'arjun_trains', bio: 'Demo account. Push, pull, legs, six days a week.', streak: 14 },
  { key: 'kavya', name: 'Kavya Nair', handle: 'kavya_moves', bio: 'Demo account. Yoga in the morning, weights at night.', streak: 9 },
  { key: 'dev', name: 'Dev Patel', handle: 'devpatel_fit', bio: 'Demo account. Back after a knee injury, building slowly.', streak: 3 },
  { key: 'sana', name: 'Sana Qureshi', handle: 'sana_squats', bio: 'Demo account. Leg day is the best day.', streak: 8 },
  { key: 'rohan', name: 'Rohan Iyer', handle: 'rohan_runs', bio: 'Demo account. Runner learning to lift.', streak: 21 },
  { key: 'meera', name: 'Meera Joshi', handle: 'meera_strong', bio: 'Demo account. Home gym, dumbbells only.', streak: null },
  { key: 'kabir', name: 'Kabir Malhotra', handle: 'kabir_benches', bio: 'Demo account. Bench press enthusiast.', streak: 5 },
] as const
type Who = (typeof PEOPLE)[number]['key']

// ---------- The workouts ----------

type Ex = [exerciseId: string, sets: [kg: number, reps: number][]]
const x = (n: number, kg: number, reps: number): [number, number][] => Array.from({ length: n }, () => [kg, reps])

interface Session {
  who: Who
  daysAgo: number
  /** Local start time, e.g. 18.5 = 6:30 pm */
  at: number
  minutes: number
  day?: string
  title?: string
  caption: string
  ex: Ex[]
  cardio?: { type: CardioType; minutes: number; distanceKm?: number }[]
  /** An earlier session these sets are compared with, so beating it shows as a new best. */
  before?: Ex[]
  hideWeights?: boolean
  props: number
  comments?: [Who, string][]
}

const SESSIONS: Session[] = [
  {
    who: 'riya', daysAgo: 0, at: 7, minutes: 58, day: 'Pull', title: 'Deadlift PR!',
    caption: 'Finally pulled 95 kg for 3. 100 is coming 👀',
    ex: [['deadlift', [[80, 5], [90, 3], [95, 3]]], ['pull-up', [[0, 6], [0, 5], [0, 5]]], ['barbell-row', x(3, 45, 8)], ['face-pull', x(3, 15, 15)], ['hammer-curl', x(2, 10, 12)]],
    before: [['deadlift', [[90, 3]]]],
    props: 7,
    comments: [['sana', '95! Huge 👏'], ['arjun', '100 next week for sure'], ['riya', 'Thanks! Grip was the limit today.']],
  },
  {
    who: 'arjun', daysAgo: 0, at: 18.5, minutes: 72, day: 'Push',
    caption: 'Chest pump was unreal today',
    ex: [['bench-press', [[60, 8], [70, 6], [75, 5], [75, 5]]], ['seated-overhead-press', x(3, 40, 8)], ['incline-db-press', x(3, 24, 10)], ['lateral-raise', x(3, 10, 15)], ['triceps-pushdown', x(3, 25, 12)]],
    before: [['bench-press', [[72.5, 5]]]],
    props: 5,
    comments: [['kabir', '75 × 5 is clean. Paused or touch and go?'], ['arjun', 'Touch and go, but controlled.']],
  },
  {
    who: 'kavya', daysAgo: 0, at: 6.5, minutes: 41, title: 'Morning workout',
    caption: 'Short one before work. Yoga flow to finish.',
    ex: [['goblet-squat', x(3, 16, 12)], ['glute-bridge', x(3, 0, 15)], ['dead-bug', x(3, 0, 10)], ['plank', x(2, 0, 45)]],
    cardio: [{ type: 'vinyasa', minutes: 20 }],
    props: 4,
    comments: [['meera', 'Love a morning session']],
  },
  {
    who: 'sana', daysAgo: 1, at: 19, minutes: 80, day: 'Legs', title: 'Heavy legs',
    caption: 'Squats felt smooth. Could barely walk down the stairs after.',
    ex: [['squat', [[60, 8], [80, 5], [90, 3], [90, 3]]], ['romanian-deadlift', x(3, 60, 10)], ['bulgarian-split-squat', x(3, 14, 10)], ['leg-curl', x(3, 35, 12)], ['standing-calf-raise', x(4, 60, 15)]],
    before: [['squat', [[87.5, 3]]]],
    props: 6,
    comments: [['dev', 'Respect. Stairs after leg day are the worst.'], ['riya', '90 for triples 🔥']],
  },
  {
    who: 'rohan', daysAgo: 1, at: 6, minutes: 64, title: 'Run + upper body',
    caption: '5k easy, then upper. Still learning the bench groove.',
    ex: [['bench-press', x(3, 40, 10)], ['lat-pulldown', x(3, 45, 10)], ['db-shoulder-press', x(3, 12, 10)], ['db-curl', x(2, 8, 12)]],
    cardio: [{ type: 'run', minutes: 28, distanceKm: 5 }],
    props: 3,
    comments: [['kavya', 'Running and lifting on the same day, legend']],
  },
  {
    who: 'dev', daysAgo: 1, at: 17.5, minutes: 55, day: 'Upper',
    caption: 'Knee-friendly day. Upper body only, all pain free.',
    ex: [['incline-bench-press', x(3, 50, 8)], ['chest-supported-row', x(3, 20, 10)], ['db-shoulder-press', x(3, 16, 10)], ['straight-arm-pulldown', x(3, 20, 12)], ['cable-fly', x(3, 10, 15)], ['incline-db-curl', x(3, 10, 10)]],
    props: 5,
    comments: [['arjun', 'Good to see you back!'], ['dev', 'Slowly but surely.']],
  },
  {
    who: 'meera', daysAgo: 1, at: 20, minutes: 47, title: 'Dumbbells only',
    caption: 'Home gym session. Who needs a barbell anyway.',
    ex: [['goblet-squat', x(4, 20, 12)], ['db-bench-press', x(3, 16, 10)], ['db-row', x(3, 18, 10)], ['arnold-press', x(3, 10, 10)], ['hammer-curl', x(2, 10, 12)], ['triceps-kickback', x(2, 6, 12)]],
    props: 3,
  },
  {
    who: 'kabir', daysAgo: 2, at: 19.5, minutes: 66, day: 'Push', title: 'Bench day',
    caption: '100 kg for a single. Been chasing this since March.',
    ex: [['bench-press', [[60, 8], [80, 5], [90, 3], [100, 1]]], ['close-grip-bench', x(3, 70, 6)], ['dips', x(3, 10, 8)], ['overhead-triceps-extension', x(3, 20, 12)]],
    before: [['bench-press', [[97.5, 1]]]],
    props: 7,
    comments: [['arjun', 'Triple digits!!'], ['riya', 'Welcome to the 100 club'], ['sana', 'What’s next, 105?'], ['kabir', '105 by summer 🤞']],
  },
  {
    who: 'arjun', daysAgo: 2, at: 18, minutes: 70, day: 'Pull',
    caption: 'Back thickness day',
    ex: [['deadlift', x(3, 100, 5)], ['pull-up', [[0, 10], [0, 8], [0, 8]]], ['barbell-row', x(3, 60, 8)], ['face-pull', x(3, 20, 15)], ['barbell-curl', x(3, 30, 10)]],
    props: 4,
  },
  {
    who: 'riya', daysAgo: 2, at: 7.25, minutes: 52, day: 'Push',
    caption: '',
    ex: [['bench-press', x(4, 40, 8)], ['seated-overhead-press', x(3, 25, 8)], ['incline-db-press', x(3, 12, 10)], ['lateral-raise', x(3, 6, 15)], ['triceps-pushdown', x(3, 15, 12)]],
    props: 2,
  },
  {
    who: 'sana', daysAgo: 3, at: 19, minutes: 58, day: 'Upper',
    caption: 'Pull-ups are getting easier!',
    ex: [['pull-up', [[0, 5], [0, 5], [0, 4]]], ['db-shoulder-press', x(3, 12, 10)], ['chest-supported-row', x(3, 16, 12)], ['incline-db-press', x(3, 14, 10)], ['lateral-raise', x(3, 6, 15)]],
    before: [['pull-up', [[0, 4]]]],
    props: 5,
    comments: [['meera', 'Pull-ups are so hard, well done']],
  },
  {
    who: 'kavya', daysAgo: 3, at: 18, minutes: 50, title: 'Strength + stretch',
    caption: 'Hip thrusts are my new favourite.',
    ex: [['hip-thrust', [[60, 10], [70, 8], [70, 8]]], ['lunge', x(3, 10, 10)], ['cable-kickback', x(3, 10, 12)], ['side-plank', x(2, 0, 30)]],
    cardio: [{ type: 'stretching', minutes: 15 }],
    props: 3,
  },
  {
    who: 'dev', daysAgo: 3, at: 17, minutes: 50, day: 'Pull',
    caption: 'Light Romanian deadlifts, focused on form. Knee held up fine.',
    ex: [['romanian-deadlift', x(3, 50, 10)], ['lat-pulldown', x(3, 50, 10)], ['cable-row', x(3, 45, 12)], ['face-pull', x(3, 15, 15)], ['hammer-curl', x(3, 12, 10)]],
    props: 2,
  },
  {
    who: 'rohan', daysAgo: 4, at: 6.25, minutes: 85, title: 'Long run day',
    caption: '12 km at an easy pace, then core.',
    ex: [['hanging-leg-raise', x(3, 0, 10)], ['plank', x(2, 0, 60)], ['russian-twist', x(3, 5, 20)]],
    cardio: [{ type: 'run', minutes: 68, distanceKm: 12 }],
    props: 6,
    comments: [['dev', '12 km before breakfast?!']],
  },
  {
    who: 'kabir', daysAgo: 4, at: 19, minutes: 61, day: 'Legs',
    caption: 'Skipped legs last week. Not this week.',
    ex: [['squat', x(3, 100, 5)], ['leg-press', x(3, 160, 10)], ['leg-extension', x(3, 50, 12)], ['seated-leg-curl', x(3, 45, 12)], ['standing-calf-raise', x(3, 80, 12)]],
    props: 4,
    comments: [['sana', 'Finally 😂']],
  },
  {
    who: 'meera', daysAgo: 4, at: 7, minutes: 44, title: 'Morning legs',
    caption: 'Bulgarian split squats humbled me again.',
    ex: [['bulgarian-split-squat', x(3, 10, 10)], ['single-leg-rdl', x(3, 12, 10)], ['step-up', x(3, 10, 12)], ['glute-bridge', x(3, 20, 15)]],
    props: 3,
    comments: [['kavya', 'Bulgarians humble everyone']],
  },
  {
    who: 'arjun', daysAgo: 5, at: 18.5, minutes: 68, day: 'Legs',
    caption: 'Front squats are humbling.',
    ex: [['squat', x(3, 100, 6)], ['front-squat', x(3, 70, 6)], ['leg-curl', x(3, 50, 12)], ['standing-calf-raise', x(4, 90, 15)]],
    props: 3,
    comments: [['kabir', 'Front squats hurt my wrists, any tips?'], ['arjun', 'Cross-arm grip helped me.']],
  },
  {
    who: 'riya', daysAgo: 5, at: 7, minutes: 55, day: 'Legs',
    caption: 'Hit every rep. Coffee is a pre-workout.',
    ex: [['squat', x(4, 50, 8)], ['romanian-deadlift', x(3, 50, 10)], ['leg-press', x(3, 100, 12)], ['hip-abduction', x(3, 40, 15)]],
    props: 4,
  },
  {
    who: 'sana', daysAgo: 6, at: 19.5, minutes: 49, title: 'Full body',
    caption: '',
    ex: [['deadlift', x(3, 70, 5)], ['bench-press', x(3, 40, 8)], ['cable-row', x(3, 35, 12)], ['plank', x(3, 0, 45)]],
    props: 2,
  },
  {
    who: 'kabir', daysAgo: 6, at: 20, minutes: 57, day: 'Pull', hideWeights: true,
    caption: 'Not sharing numbers today, just showing up.',
    ex: [['pull-up', x(3, 0, 8)], ['t-bar-row', x(3, 50, 10)], ['lat-pulldown', x(3, 60, 10)], ['preacher-curl', x(3, 25, 10)]],
    props: 3,
  },
]

// ---------- The photo posts ----------

interface PhotoPost {
  who: Who
  daysAgo: number
  at: number
  /** In scripts/feed-demo-photos: already 1080 px on the long side, with the metadata removed. */
  file: string
  caption: string
  props: number
  comments?: [Who, string][]
}

const PHOTO_POSTS: PhotoPost[] = [
  {
    who: 'riya', daysAgo: 0, at: 12.5, file: 'barbell-floor.jpg',
    caption: 'Left the bar loaded for Saturday. 100 kg is happening.',
    props: 6,
    comments: [['sana', 'Saturday!! Video or it didn’t happen'], ['riya', 'Phone is charged and ready']],
  },
  {
    who: 'meera', daysAgo: 0, at: 10, file: 'home-gym-rack.jpg',
    caption: 'Home gym upgrade: a squat rack! Time to change my bio 😄',
    props: 6,
    comments: [['kavya', 'Dumbbells only no more!'], ['sana', 'Squats at home 🔥'], ['meera', 'Barbell squats on Monday, finally']],
  },
  {
    who: 'sana', daysAgo: 1, at: 21.5, file: 'thali.jpg',
    caption: 'Post leg day thali. Earned every bite.',
    props: 5,
    comments: [['riya', 'Proper recovery meal'], ['kabir', 'Where’s the protein? 👀'], ['sana', 'Dal counts!']],
  },
  {
    who: 'kabir', daysAgo: 1, at: 20, file: 'bench-station.jpg',
    caption: 'Same bench, two days later. Still smiling about that 100.',
    props: 3,
    comments: [['arjun', 'The scene of the crime']],
  },
  {
    who: 'rohan', daysAgo: 2, at: 7, file: 'running-shoes.jpg',
    caption: 'New shoes, first run in them. The old pair did 700 km.',
    props: 4,
    comments: [['kavya', 'How do they feel?'], ['rohan', 'Comfy so far. Ask me again after 100 km.']],
  },
  {
    who: 'dev', daysAgo: 2, at: 17, file: 'dumbbell-rack.jpg',
    caption: 'Six months ago I couldn’t walk in here without a knee brace. Today: no brace.',
    props: 6,
    comments: [['arjun', 'So good to see this'], ['sana', 'No brace! 🙌']],
  },
  {
    who: 'arjun', daysAgo: 3, at: 22, file: 'racks-night.jpg',
    caption: 'Empty gym at 10 pm is the best gym.',
    props: 4,
    comments: [['dev', 'Which gym is this?'], ['arjun', 'The one near the metro, open till midnight.']],
  },
  {
    who: 'sana', daysAgo: 4, at: 18, file: 'colour-plates.jpg',
    caption: '',
    props: 2,
  },
  {
    who: 'kavya', daysAgo: 5, at: 18.25, file: 'yoga-sunset.jpg',
    caption: 'Sunset flow at the top of the trek. Worth every step of the climb.',
    props: 7,
    comments: [['meera', 'This is stunning 😍'], ['rohan', 'Where is this?'], ['kavya', 'A short trek near Lonavala. Go at sunset!']],
  },
  {
    who: 'riya', daysAgo: 5, at: 8.25, file: 'eggs-toast.jpg',
    caption: 'Post leg day breakfast. Eggs, avocado and a lot of coffee.',
    props: 3,
  },
]

/** Who follows whom. */
const FOLLOWS: Record<Who, Who[]> = {
  riya: ['sana', 'arjun', 'kabir', 'kavya'],
  arjun: ['kabir', 'riya', 'dev', 'sana'],
  kavya: ['meera', 'rohan', 'riya'],
  dev: ['arjun', 'rohan', 'sana'],
  sana: ['riya', 'kabir', 'meera', 'arjun', 'kavya'],
  rohan: ['kavya', 'dev', 'arjun'],
  meera: ['kavya', 'sana', 'riya'],
  kabir: ['arjun', 'sana', 'riya', 'dev'],
}

// ---------- Add / remove ----------

const exercises = new Map(BUILTIN_EXERCISES.map((e) => [e.id, e]))
for (const s of SESSIONS) for (const [id] of [...s.ex, ...(s.before ?? [])]) if (!exercises.has(id)) throw new Error(`Unknown exercise ${id}`)

/** The demo people "joined" this long before they were added. */
const JOINED_DAYS_AGO = 30
const iso = (t: number) => new Date(t).toISOString()

/** A demo person's streak as of `now`: earned this week, so it shows until the end of next week. */
const streakOf = (p: (typeof PEOPLE)[number], now: number) =>
  p.streak ? { show_streak: true, streak_weeks: p.streak, streak_week: dayKey(startOfWeek(now)) } : { show_streak: null, streak_weeks: null, streak_week: null }

/** Brings the demo streaks up to date (they lapse on their own a week or two after they were set). */
async function refreshStreaks(ids: Record<Who, string>) {
  for (const p of PEOPLE) await api(`/rest/v1/profiles?user_id=eq.${ids[p.key]}`, { method: 'PATCH', body: streakOf(p, Date.now()) })
}

/** `daysAgo` days before `now` at local hour `at`; if that (plus `minutes`) is still to come, an hour before `now` instead. */
function timeOf(now: number, daysAgo: number, at: number, minutes = 0) {
  const day = new Date(now)
  day.setDate(day.getDate() - daysAgo)
  day.setHours(Math.floor(at), Math.round((at % 1) * 60), 0, 0)
  return day.getTime() + minutes * 60_000 > now ? now - (minutes + 60) * 60_000 : day.getTime()
}

interface Reactions {
  props: object[]
  comments: object[]
}

/** Props from the people who follow this person first, then others; comments in order. */
function react(out: Reactions, ids: Record<Who, string>, postId: string, postedAt: number, s: { who: Who; props: number; comments?: [Who, string][] }) {
  PEOPLE.map((p) => p.key)
    .filter((k) => k !== s.who)
    .sort((a, b) => Number(FOLLOWS[b].includes(s.who)) - Number(FOLLOWS[a].includes(s.who)))
    .slice(0, s.props)
    .forEach((k, j) => out.props.push({ post_id: postId, user_id: ids[k], created_at: iso(Math.min(Date.now(), postedAt + (j + 1) * 7 * 60_000)) }))
  ;(s.comments ?? []).forEach(([k, body], j) =>
    out.comments.push({ post_id: postId, user_id: ids[k], body, created_at: iso(Math.min(Date.now() - (3 - j) * 60_000, postedAt + (j + 1) * 23 * 60_000)) }),
  )
}

/** Uploads the photos, then adds the photo posts with their props and comments. Times are relative to `seededAt`. */
async function addPhotoPosts(ids: Record<Who, string>, seededAt: number) {
  const posts: object[] = []
  const out: Reactions = { props: [], comments: [] }
  const paths: string[] = []
  try {
    for (const p of PHOTO_POSTS) {
      const id = randomUUID()
      const path = `${ids[p.who]}/${id}.jpg`
      await upload(path, p.file)
      paths.push(path)
      const postedAt = timeOf(seededAt, p.daysAgo, p.at)
      posts.push({ id, user_id: ids[p.who], kind: 'photo', source_id: null, title: '', caption: p.caption, stats: {}, photo_path: path, created_at: iso(postedAt) })
      react(out, ids, id, postedAt, p)
    }
    await api('/rest/v1/posts', { method: 'POST', body: posts })
  } catch (e) {
    // Don't leave photos behind that no post points to.
    if (paths.length) await api(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', body: { prefixes: paths } }).catch(() => {})
    throw e
  }
  await api('/rest/v1/props', { method: 'POST', body: out.props })
  await api('/rest/v1/comments', { method: 'POST', body: out.comments })
  return { posts: posts.length, props: out.props.length, comments: out.comments.length }
}

async function remove() {
  const users = await demoUsers()
  for (const u of users) {
    const files = (await api(`/storage/v1/object/list/${BUCKET}`, { method: 'POST', body: { prefix: u.id, limit: 1000 } })) as { name: string }[]
    if (files.length) await api(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', body: { prefixes: files.map((f) => `${u.id}/${f.name}`) } })
    await api(`/auth/v1/admin/users/${u.id}`, { method: 'DELETE' })
  }
  console.log(users.length ? `Removed ${users.length} demo people and everything they posted.` : 'No demo people to remove.')
}

/**
 * The demo people are already there: bring their streaks up to date and add the photo posts if they don't have
 * them yet. Everything else (including anything you did with their posts) is left alone.
 */
async function refreshDemo(users: { id: string }[]) {
  const startOver = 'Run `npm run feed-demo -- --remove` first to start over.'
  const profiles = (await api(`/rest/v1/profiles?select=user_id,handle,created_at&user_id=in.(${users.map((u) => u.id).join(',')})`)) as {
    user_id: string
    handle: string
    created_at: string
  }[]
  const ids = {} as Record<Who, string>
  for (const p of PEOPLE) {
    const row = profiles.find((r) => r.handle === p.handle)
    if (!row) return console.log(`Demo person @${p.handle} is missing. ${startOver}`)
    ids[p.key] = row.user_id
  }
  await refreshStreaks(ids)
  const streaks = `Demo streaks are up to date (they show until the end of next week; run this again to refresh them).`
  const photos = await api(`/rest/v1/posts?select=id&kind=eq.photo&limit=1&user_id=in.(${Object.values(ids).join(',')})`)
  if (photos.length) return console.log(`The demo people and their photo posts are already there. ${streaks}\n${startOver}`)
  // Line the photo posts up with the workout posts: both count back from when the demo people were added.
  const seededAt = Math.min(Date.now(), Math.min(...profiles.map((r) => Date.parse(r.created_at))) + JOINED_DAYS_AGO * 86_400_000)
  const n = await addPhotoPosts(ids, seededAt)
  console.log(`Added ${n.posts} photo posts to the demo people, with ${n.props} props and ${n.comments} comments. ${streaks}`)
}

async function add() {
  const existing = await demoUsers()
  if (existing.length) return refreshDemo(existing)

  const seededAt = Date.now()
  const ids = {} as Record<Who, string>
  for (const p of PEOPLE) {
    const u = await api('/auth/v1/admin/users', {
      method: 'POST',
      body: { email: `feed-demo-${p.handle.replace(/_/g, '-')}@example.com`, password: randomUUID() + randomUUID(), email_confirm: true, user_metadata: { demo_feed: true } },
    })
    ids[p.key] = u.id
  }
  const joined = seededAt - JOINED_DAYS_AGO * 86_400_000
  await api('/rest/v1/profiles', {
    method: 'POST',
    body: PEOPLE.map((p) => ({ user_id: ids[p.key], handle: p.handle, display_name: p.name, bio: p.bio, created_at: iso(joined), ...streakOf(p, seededAt) })),
  })
  await api('/rest/v1/follows', {
    method: 'POST',
    body: Object.entries(FOLLOWS).flatMap(([a, list]) =>
      list.map((b, i) => ({ follower: ids[a as Who], followee: ids[b], created_at: iso(joined + (i + 1) * 3_600_000) })),
    ),
  })

  const posts: object[] = []
  const out: Reactions = { props: [], comments: [] }
  let setId = 0
  const sets = (workoutId: number, list: Ex[], start: number): SetEntry[] =>
    list.flatMap(([exerciseId, ss]) =>
      ss.map(([weight, reps]) => ({ id: ++setId, uid: `d${setId}`, workoutId, exerciseId, weight, reps, warmup: false, at: start + setId * 1000, dirty: 0 as const, mtime: 0 })),
    )

  SESSIONS.forEach((s, i) => {
    const startedAt = timeOf(seededAt, s.daysAgo, s.at, s.minutes)
    const endedAt = startedAt + s.minutes * 60_000
    const workout = { id: i + 2, startedAt, endedAt, exerciseIds: s.ex.map(([id]) => id) }
    const today = sets(workout.id, s.ex, startedAt)
    const earlier = s.before ? sets(1, s.before, startedAt - 7 * 86_400_000) : []
    const stats = buildWorkoutStats({ workout, sets: today, allSets: [...earlier, ...today], cardio: s.cardio ?? [], exercises, showWeights: !s.hideWeights })
    const id = randomUUID()
    const postedAt = endedAt + 10 * 60_000
    posts.push({
      id,
      user_id: ids[s.who],
      kind: 'workout',
      source_id: randomUUID(),
      title: s.title ?? autoTitle(startedAt, s.day),
      caption: s.caption,
      stats,
      created_at: iso(postedAt),
    })
    react(out, ids, id, postedAt, s)
  })

  await api('/rest/v1/posts', { method: 'POST', body: posts })
  await api('/rest/v1/props', { method: 'POST', body: out.props })
  await api('/rest/v1/comments', { method: 'POST', body: out.comments })
  const photos = await addPhotoPosts(ids, seededAt)
  console.log(
    `Added ${PEOPLE.length} demo people (${PEOPLE.map((p) => '@' + p.handle).join(', ')}), ${posts.length} workout posts, ${photos.posts} photo posts, ` +
      `${out.props.length + photos.props} props, ${out.comments.length + photos.comments} comments and ${Object.values(FOLLOWS).flat().length} follows.`,
  )
  console.log('Demo streaks show until the end of next week; run `npm run feed-demo` again to refresh them.')
  console.log('Remove them any time with: npm run feed-demo -- --remove')
}

await (process.argv.includes('--remove') ? remove() : add())
