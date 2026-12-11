// Playlist-style cover art for training days and shortcuts. A day shows its signature lift in white on its own
// gradient; none of the gradients reuse the plate status colours (red/yellow/green/blue).

import type { ReactNode } from 'react'
import { hasDemo } from '../data/demos'
import { workoutTitle } from '../data/routines'
import type { YogaFlow } from '../data/yoga'
import { YOGA_DEMOS } from '../data/yogaDemos'
import { heldDemo } from '../lib/yogaFigure'
import { CoverFigure, DemoFigure } from './FormDemo'

export type CoverKind = 'empty' | 'weight' | 'week'
type Art = { from: string; to: string }

const ART: Record<CoverKind, Art & { word: string }> = {
  empty: { from: '#3a3f46', to: '#636b74', word: 'Free' },
  weight: { from: '#1d5865', to: '#3f9a83', word: 'Scale' },
  week: { from: '#4b2a91', to: '#9a62de', word: 'Week' },
}

const PUSH: Art = { from: '#b2306a', to: '#e8794a' }
const PULL: Art = { from: '#3a3c9c', to: '#1f93a1' }
const LEGS: Art = { from: '#7d5a10', to: '#5e8a2c' }
const UPPER: Art = { from: '#1b2f6e', to: '#3f86de' }

/** The starter and template days keep fixed colours; days you add get one picked from their id. */
const DAY_ART: Record<string, Art> = {
  push: PUSH,
  chest: PUSH,
  pull: PULL,
  back: PULL,
  legs: LEGS,
  'leg-day': LEGS,
  'lower-a': LEGS,
  'lower-b': LEGS,
  upper: UPPER,
  'upper-a': UPPER,
  'upper-b': UPPER,
}
const MORE_ART: Art[] = [
  { from: '#6b2a7a', to: '#c2549b' },
  { from: '#14526b', to: '#2fa3b5' },
  { from: '#5b3b1a', to: '#c07a32' },
  { from: '#2c3d8f', to: '#7468d8' },
  { from: '#6a1f3a', to: '#c4465e' },
  { from: '#1f5a4a', to: '#4aa37a' },
  { from: '#3d2a6b', to: '#5a7fd6' },
  { from: '#7a3b12', to: '#d9773c' },
]

function artFor(id: string): Art {
  if (DAY_ART[id]) return DAY_ART[id]
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return MORE_ART[h % MORE_ART.length]
}

/** The lift a starter day is known by, shown while it's still in the day. */
const SIGNATURE: Record<string, string> = { push: 'bench-press', pull: 'pull-up', legs: 'squat', upper: 'incline-bench-press' }

function Frame({ art, size, word, children }: { art: Art; size: 'sm' | 'md' | 'lg'; word?: string; children: ReactNode }) {
  return (
    <span className={`cover cover-${size}`} style={{ background: `linear-gradient(135deg, ${art.from}, ${art.to})` }} aria-hidden="true">
      {children}
      {size !== 'sm' && word && <span className="cover-word">{word}</span>}
    </span>
  )
}

export function Cover({ kind, size = 'sm' }: { kind: CoverKind; size?: 'sm' | 'md' | 'lg' }) {
  const art = ART[kind]
  return (
    <Frame art={art} size={size} word={art.word}>
      {kind === 'empty' ? (
        <CoverFigure demoId="lateral-raise" />
      ) : kind === 'weight' ? (
        <svg viewBox="0 0 100 100" className="cover-glyph">
          <rect x="22" y="24" width="56" height="52" rx="12" />
          <path d="M37 46a13 13 0 0 1 26 0M50 46l6-8" />
        </svg>
      ) : (
        <svg viewBox="0 0 100 100" className="cover-plate">
          <circle cx="78" cy="22" r="30" />
          <circle cx="78" cy="22" r="10" />
        </svg>
      )}
    </Frame>
  )
}

/**
 * A training day's cover: its colour, and its signature lift (the starter day's own, or else the first exercise
 * that has a form demo). The name is printed on bigger covers when it's short enough to fit.
 */
export function DayCover({ id, name, exerciseIds, size = 'sm' }: { id: string; name: string; exerciseIds: readonly string[]; size?: 'sm' | 'md' | 'lg' }) {
  const sig = SIGNATURE[id]
  const lift = sig && exerciseIds.includes(sig) ? sig : exerciseIds.find(hasDemo)
  return (
    <Frame art={artFor(id)} size={size} word={name.length <= 7 ? name : undefined}>
      {lift ? (
        <CoverFigure demoId={lift} />
      ) : (
        <svg viewBox="0 0 100 100" className="cover-plate">
          <circle cx="78" cy="22" r="30" />
          <circle cx="78" cy="22" r="10" />
        </svg>
      )}
    </Frame>
  )
}

/** A workout's cover: its day's (from what was trained), or the free-workout cover. */
export function WorkoutCover({
  workout,
  size = 'sm',
}: {
  workout: { routineId?: string; routineName?: string; exerciseIds: readonly string[] }
  size?: 'sm' | 'md' | 'lg'
}) {
  if (!workout.routineId) return <Cover kind="empty" size={size} />
  return <DayCover id={workout.routineId} name={workoutTitle(workout)} exerciseIds={workout.exerciseIds} size={size} />
}

/** Built-in flows keep fixed colours (sunrise for the salutations, deep blue for winding down). */
const FLOW_ART: Record<string, Art> = {
  'sun-a': { from: '#a3346a', to: '#ec8a4b' },
  'sun-b': { from: '#7a2f8f', to: '#e0705a' },
  morning: { from: '#7d5a10', to: '#d39a3a' },
  'after-legs': { from: '#14526b', to: '#2fa3b5' },
  'back-relief': { from: '#1f5a4a', to: '#4aa37a' },
  'core-balance': { from: '#2c3d8f', to: '#7468d8' },
  'wind-down': { from: '#1b1f4a', to: '#4b3d8f' },
}
const FLOW_SIGNATURE: Record<string, string> = {
  'sun-a': 'downward-dog',
  'sun-b': 'warrior-1',
  morning: 'warrior-2',
  'after-legs': 'pigeon',
  'back-relief': 'cat-cow',
  'core-balance': 'warrior-3',
  'wind-down': 'butterfly',
}
const QUIET = new Set(['mountain', 'corpse', 'easy-seat', 'tabletop'])

/** The pose a flow is known by: its signature, or else the one you hold longest (not a resting one). */
function flowSignature(flow: Pick<YogaFlow, 'id' | 'steps'>): string | undefined {
  if (FLOW_SIGNATURE[flow.id]) return FLOW_SIGNATURE[flow.id]
  const time = new Map<string, number>()
  for (const s of flow.steps) if (!QUIET.has(s.pose)) time.set(s.pose, (time.get(s.pose) ?? 0) + s.sec)
  return [...time].sort((a, b) => b[1] - a[1])[0]?.[0] ?? flow.steps[0]?.pose
}

/** A yoga flow's cover: its colour and its signature pose in white. */
export function FlowCover({ flow, size = 'sm' }: { flow: Pick<YogaFlow, 'id' | 'steps'>; size?: 'sm' | 'md' | 'lg' }) {
  const sig = flowSignature(flow)
  const demo = sig ? YOGA_DEMOS[sig] : undefined
  return (
    <Frame art={FLOW_ART[flow.id] ?? artFor(flow.id)} size={size}>
      {demo ? (
        <DemoFigure demo={heldDemo(demo)} square minimal className="cover-figure" />
      ) : (
        <svg viewBox="0 0 100 100" className="cover-plate">
          <circle cx="78" cy="22" r="30" />
        </svg>
      )}
    </Frame>
  )
}
