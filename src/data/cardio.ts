// Activities you can log: cardio, sports, and yoga & mobility.

import type { CardioType } from '../db'

export type CardioGroup = 'cardio' | 'sport' | 'yoga'

/** Activities you can log. `distance`: offer a distance field. */
export const CARDIO_TYPES: { id: CardioType; name: string; group: CardioGroup; distance: boolean }[] = [
  { id: 'walk', name: 'Walk', group: 'cardio', distance: true },
  { id: 'run', name: 'Run', group: 'cardio', distance: true },
  { id: 'cycle', name: 'Cycle', group: 'cardio', distance: true },
  { id: 'row', name: 'Row', group: 'cardio', distance: true },
  { id: 'elliptical', name: 'Elliptical', group: 'cardio', distance: false },
  { id: 'stairs', name: 'Stairs', group: 'cardio', distance: false },
  { id: 'swim', name: 'Swim', group: 'cardio', distance: true },
  { id: 'hike', name: 'Hike', group: 'cardio', distance: true },
  { id: 'skipping', name: 'Skipping', group: 'cardio', distance: false },
  { id: 'hiit', name: 'HIIT', group: 'cardio', distance: false },
  { id: 'badminton', name: 'Badminton', group: 'sport', distance: false },
  { id: 'cricket', name: 'Cricket', group: 'sport', distance: false },
  { id: 'football', name: 'Football', group: 'sport', distance: false },
  { id: 'tennis', name: 'Tennis', group: 'sport', distance: false },
  { id: 'table-tennis', name: 'Table tennis', group: 'sport', distance: false },
  { id: 'basketball', name: 'Basketball', group: 'sport', distance: false },
  { id: 'volleyball', name: 'Volleyball', group: 'sport', distance: false },
  { id: 'dance', name: 'Dance', group: 'sport', distance: false },
  { id: 'other', name: 'Other', group: 'sport', distance: false },
  { id: 'yoga', name: 'Yoga', group: 'yoga', distance: false },
  { id: 'hatha', name: 'Hatha', group: 'yoga', distance: false },
  { id: 'vinyasa', name: 'Vinyasa', group: 'yoga', distance: false },
  { id: 'power-yoga', name: 'Power yoga', group: 'yoga', distance: false },
  { id: 'yin', name: 'Yin', group: 'yoga', distance: false },
  { id: 'ashtanga', name: 'Ashtanga', group: 'yoga', distance: false },
  { id: 'hot-yoga', name: 'Hot yoga', group: 'yoga', distance: false },
  { id: 'stretching', name: 'Stretching', group: 'yoga', distance: false },
  { id: 'mobility', name: 'Mobility', group: 'yoga', distance: false },
  { id: 'pilates', name: 'Pilates', group: 'yoga', distance: false },
  { id: 'breathwork', name: 'Breathwork', group: 'yoga', distance: false },
]

export const GROUP_NAME: Record<CardioGroup, string> = { cardio: 'Cardio', sport: 'Sports', yoga: 'Yoga & mobility' }
export const GROUP_OF = Object.fromEntries(CARDIO_TYPES.map((t) => [t.id, t.group])) as Record<CardioType, CardioGroup>
/** Cardio and sport count as cardio; yoga & mobility is counted on its own. */
export const CARDIO_GROUPS: CardioGroup[] = ['cardio', 'sport']
export const YOGA_GROUPS: CardioGroup[] = ['yoga']
export const CARDIO_NAME = Object.fromEntries(CARDIO_TYPES.map((t) => [t.id, t.name])) as Record<CardioType, string>
