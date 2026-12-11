import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { db } from '../db'
import { feedMessage, getMyProfile, type Profile } from '../lib/feed'
import { streakFields, type StreakFields } from '../lib/streak'
import { useAuth } from './useAuth'

// Your feed profile, shared by every screen (loaded once per account).
let state: { userId: string; profile: Profile | null } | undefined
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function setMyProfile(userId: string, profile: Profile | null) {
  state = { userId, profile }
  emit()
}

export type MyProfile =
  | { status: 'no-cloud' }
  | { status: 'signed-out' }
  | { status: 'loading' }
  | { status: 'error'; error: string; retry: () => void }
  | { status: 'ready'; userId: string; profile: Profile | null }

/** Whether you're signed in and have a feed profile. */
export function useMyProfile(): MyProfile {
  const { cloud, session } = useAuth()
  const userId = session?.user.id
  const snap = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!userId || state?.userId === userId) return
    let live = true
    getMyProfile()
      .then((p) => live && setMyProfile(userId, p))
      .catch((e) => live && setError(feedMessage(e)))
    return () => {
      live = false
    }
  }, [userId, attempt])

  const retry = useCallback(() => {
    setError(null)
    setAttempt((n) => n + 1)
  }, [])

  if (!cloud) return { status: 'no-cloud' }
  if (session === undefined) return { status: 'loading' }
  if (!userId) return { status: 'signed-out' }
  if (snap?.userId === userId) return { status: 'ready', userId, profile: snap.profile }
  if (error) return { status: 'error', error, retry }
  return { status: 'loading' }
}

/** Your own streak, worked out from your log (undefined while loading). */
export function useMyStreak(now: number): StreakFields | undefined {
  const sets = useLiveQuery(() => db.sets.toArray(), [])
  return useMemo(() => (sets ? streakFields(sets, now) : undefined), [sets, now])
}
