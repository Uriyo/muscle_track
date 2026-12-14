import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import {
  DEFAULT_PREFS,
  currentSubscription,
  disablePush,
  enablePush,
  loadPrefs,
  pushOnHere,
  pushSupported,
  savePrefs,
  sendTestPush,
  type ReminderPrefs,
} from '../lib/push'

/** Monday first, as on the rest of the app; values are 0 = Sunday … 6 = Saturday. */
const DAYS: [number, string, string][] = [
  [1, 'M', 'Monday'],
  [2, 'T', 'Tuesday'],
  [3, 'W', 'Wednesday'],
  [4, 'T', 'Thursday'],
  [5, 'F', 'Friday'],
  [6, 'S', 'Saturday'],
  [0, 'S', 'Sunday'],
]

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle-row">
      <span className="toggle-text">
        <span className="toggle-label">{label}</span>
        {hint && <span className="toggle-hint">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

/** Account → Notifications: push on this phone, and what to be reminded about. */
export function PushSettings() {
  const { cloud, session } = useAuth()
  const [on, setOn] = useState<boolean | null>(null)
  const [prefs, setPrefs] = useState<ReminderPrefs>(DEFAULT_PREFS)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const saveTimer = useRef<number | undefined>(undefined)
  const supported = pushSupported()

  useEffect(() => {
    if (!supported || !session) return
    let alive = true
    void currentSubscription().then(async (sub) => {
      const isOn = !!sub && pushOnHere()
      if (!alive) return
      setOn(isOn)
      if (isOn) {
        const loaded = await loadPrefs()
        if (alive) setPrefs(loaded)
      }
    })
    return () => {
      alive = false
    }
  }, [supported, session])

  if (!cloud) return null

  const update = (patch: Partial<ReminderPrefs>) => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    setNote(null)
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => {
      void savePrefs(next).then((ok) => !ok && setNote('Couldn’t save that. Check your connection.'))
    }, 400)
  }

  const turnOn = async () => {
    setBusy(true)
    setNote(null)
    const result = await enablePush()
    setBusy(false)
    if (result === 'on') {
      setOn(true)
      setPrefs(await loadPrefs())
    } else
      setNote(
        result === 'denied'
          ? 'Notifications are blocked for this site. Allow them in Chrome’s site settings, then try again.'
          : result === 'signed-out'
            ? 'Sign in first.'
            : result === 'unsupported'
              ? 'This browser can’t receive push notifications.'
              : 'Couldn’t turn them on. Check your connection and try again.',
      )
  }

  const turnOff = async () => {
    setBusy(true)
    await disablePush()
    setBusy(false)
    setOn(false)
    setNote('Turned off on this phone.')
  }

  const test = async () => {
    setBusy(true)
    setNote(null)
    const problem = await sendTestPush()
    setBusy(false)
    setNote(problem ?? 'Sent. It should arrive in a few seconds.')
  }

  return (
    <section className="panel push-panel" aria-labelledby="push-title">
      <h2 id="push-title">Notifications</h2>
      {!supported ? (
        <p className="push-lead">
          This browser can’t receive push notifications. Open the app in Chrome on your phone and install it (menu → Install app),
          then turn them on here.
        </p>
      ) : !session ? (
        <p className="push-lead">Sign in to get reminders and rest alerts on this phone, even when the app is closed.</p>
      ) : on === null ? null : !on ? (
        <>
          <p className="push-lead">
            Get your training-day reminders, weekly nudges and rest alerts on this phone, even when the app is closed.
          </p>
          <button type="button" className="primary-btn block" disabled={busy} onClick={() => void turnOn()}>
            {busy ? 'Turning on…' : 'Turn on notifications'}
          </button>
        </>
      ) : (
        <>
          <Toggle
            label="Rest alerts when the app is closed"
            hint="With the Log button for your next set."
            checked={prefs.rest_on}
            onChange={(v) => update({ rest_on: v })}
          />
          <Toggle label="Training-day reminder" hint="Which day is up next, at your gym time." checked={prefs.workout_on} onChange={(v) => update({ workout_on: v })} />
          {prefs.workout_on && (
            <div className="push-sub">
              <div className="day-pick" role="group" aria-label="Training days">
                {DAYS.map(([d, letter, name]) => (
                  <button
                    key={d}
                    type="button"
                    className="day-chip"
                    aria-pressed={prefs.workout_days.includes(d)}
                    aria-label={name}
                    onClick={() =>
                      update({ workout_days: prefs.workout_days.includes(d) ? prefs.workout_days.filter((x) => x !== d) : [...prefs.workout_days, d] })
                    }
                  >
                    {letter}
                  </button>
                ))}
              </div>
              <label className="time-field">
                <span>At</span>
                <input type="time" value={prefs.workout_time} onChange={(e) => e.target.value && update({ workout_time: e.target.value })} />
              </label>
            </div>
          )}
          <Toggle
            label="Weekly goal nudge"
            hint="Saturday morning, if you’re short of 3 workouts."
            checked={prefs.streak_on}
            onChange={(v) => update({ streak_on: v })}
          />
          <Toggle label="Morning weigh-in" checked={prefs.weigh_in_on} onChange={(v) => update({ weigh_in_on: v })} />
          {prefs.weigh_in_on && (
            <div className="push-sub">
              <label className="time-field">
                <span>At</span>
                <input type="time" value={prefs.weigh_in_time} onChange={(e) => e.target.value && update({ weigh_in_time: e.target.value })} />
              </label>
            </div>
          )}
          <Toggle label="Weekly review" hint="Monday morning: last week in numbers, and what stood out." checked={prefs.weekly_on} onChange={(v) => update({ weekly_on: v })} />
          <Toggle label="Monthly Wrapped" hint="On the 1st, when last month’s story is ready." checked={prefs.wrapped_on} onChange={(v) => update({ wrapped_on: v })} />
          <Toggle label="Feed" hint="Props, comments and new followers." checked={prefs.social_on} onChange={(v) => update({ social_on: v })} />
          <div className="push-actions">
            <button type="button" className="secondary-btn" disabled={busy} onClick={() => void test()}>
              Send a test
            </button>
            <button type="button" className="text-btn" disabled={busy} onClick={() => void turnOff()}>
              Turn off on this phone
            </button>
          </div>
        </>
      )}
      {note && (
        <p className="push-note" role="status">
          {note}
        </p>
      )}
    </section>
  )
}
