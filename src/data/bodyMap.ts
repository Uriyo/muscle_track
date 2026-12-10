// Stylised front and back body figures for the heat map.
// viewBox 0 0 200 460, centre line x = 100. Shapes marked `mirror` are drawn for the
// left half and reflected to the right.

import type { RegionId } from './muscles'

/** A heat-map part: a muscle region, or hamstrings as a whole (its two regions are
 *  movement patterns, not separate areas you could colour). */
export type BodyPartKey = RegionId | 'hamstrings'

export interface BodyShape {
  d: string
  /** Muscle part, or undefined for head, hands, knees and other non-muscle areas. */
  part?: BodyPartKey
  mirror?: boolean
}

export const VIEWBOX = '0 0 200 460'
export const MIRROR = 'matrix(-1 0 0 1 200 0)'

function rr(x: number, y: number, w: number, h: number, r: number): string {
  return `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`
}

const HEAD = 'M100 10 C112 10 120 20 120 34 C120 48 112 58 100 58 C88 58 80 48 80 34 C80 20 88 10 100 10 Z'
const NECK = 'M90 52 L110 52 L113 74 L87 74 Z'

/** Neutral silhouette pieces shared by both views (left half, mirrored). */
const SILHOUETTE: BodyShape[] = [
  { d: HEAD },
  { d: NECK },
  { d: 'M100 70 L86 72 C72 76 62 80 58 92 L60 124 C64 150 70 172 72 196 C72 210 70 222 68 236 L100 244 Z', mirror: true },
  { d: 'M60 84 C48 84 42 94 42 108 L39 160 C40 168 46 172 54 170 L60 166 L62 124 Z', mirror: true },
  { d: 'M39 164 L58 168 C58 192 54 220 50 244 L36 244 C33 220 33 190 39 164 Z', mirror: true },
  { d: 'M36 244 L50 244 C54 256 52 272 44 280 C36 272 32 256 36 244 Z', mirror: true },
  { d: 'M68 232 L100 242 L98 260 C97 296 95 324 94 342 L72 342 C66 310 64 270 68 232 Z', mirror: true },
  { d: 'M72 340 L94 340 C96 350 94 358 92 362 L74 362 C70 356 70 348 72 340 Z', mirror: true },
  { d: 'M74 360 L92 360 C96 384 94 410 90 432 L78 432 C72 410 70 384 74 360 Z', mirror: true },
  { d: 'M78 430 L90 430 C92 438 94 446 92 450 L70 450 C70 442 74 436 78 430 Z', mirror: true },
]

const SIDE_DELT = 'M56 84 C46 88 41 98 41 112 C42 118 44 122 46 124 C47 110 50 98 56 88 Z'
const FOREARM_MUSCLE = 'M42 174 C38 192 38 212 40 232 L47 234 C51 214 54 194 55 174 C50 172 46 172 42 174 Z'

export const FRONT: BodyShape[] = [
  ...SILHOUETTE,
  // Shoulders
  { d: 'M89 60 L91 74 C82 76 74 78 66 82 C72 72 80 64 89 60 Z', part: 'back.traps', mirror: true },
  { d: SIDE_DELT, part: 'shoulders.side', mirror: true },
  {
    d: 'M58 86 C53 94 50 104 50 116 L54 120 C60 110 66 102 72 96 C73 90 72 85 70 82 C66 82 62 83 58 86 Z',
    part: 'shoulders.front',
    mirror: true,
  },
  // Chest, split into upper / mid / lower fibres
  { d: 'M98 80 L76 84 C70 88 68 94 68 100 L98 100 Z', part: 'chest.upper', mirror: true },
  { d: 'M98 102 L68 102 C67 110 68 116 71 122 L98 122 Z', part: 'chest.mid', mirror: true },
  { d: 'M98 124 L72 124 C76 132 84 136 92 136 L98 134 Z', part: 'chest.lower', mirror: true },
  // Arms
  { d: 'M58 122 C52 126 49 136 49 146 C50 156 53 162 57 166 C61 154 62 140 61 124 Z', part: 'biceps.curl', mirror: true },
  { d: 'M47 138 C44 148 44 158 46 166 L52 168 C49 160 47 150 47 140 Z', part: 'biceps.brachialis', mirror: true },
  { d: FOREARM_MUSCLE, part: 'forearms.flexors', mirror: true },
  // Core
  { d: 'M86 140 L74 134 C70 154 70 174 73 193 L86 193 Z', part: 'abs.obliques', mirror: true },
  { d: rr(89, 140, 9, 16, 3), part: 'abs.rectus', mirror: true },
  { d: rr(89, 158, 9, 16, 3), part: 'abs.rectus', mirror: true },
  { d: rr(89, 176, 9, 16, 3), part: 'abs.rectus', mirror: true },
  { d: 'M89 211 L98 211 L98 234 L94 232 C91 226 89 218 89 211 Z', part: 'abs.rectus', mirror: true },
  // Deep core: wraps the waist like a weight belt
  { d: rr(72, 195, 56, 13, 5), part: 'abs.deep' },
  // Legs
  { d: 'M70 246 C66 276 68 310 76 336 L85 338 C83 306 84 274 88 250 C82 246 76 244 70 246 Z', part: 'quads', mirror: true },
  { d: 'M90 252 C87 280 86 310 88 338 L95 334 C97 306 97 280 97 256 Z', part: 'quads', mirror: true },
  { d: 'M90 366 C94 378 95 392 92 404 L88 402 C90 390 90 378 88 366 Z', part: 'calves.gastroc', mirror: true },
  { d: 'M76 372 C73 386 73 400 76 412 L79 410 C77 398 77 386 78 372 Z', part: 'calves.soleus', mirror: true },
]

export const BACK: BodyShape[] = [
  ...SILHOUETTE,
  // Back (mid-back first so the traps overlap it)
  { d: 'M88 96 L98 130 L98 138 L84 142 C78 128 76 112 78 100 Z', part: 'back.mid', mirror: true },
  {
    d: 'M62 118 C66 150 72 176 78 196 C86 192 92 188 98 186 L98 142 L84 144 C78 132 74 120 72 108 Z',
    part: 'back.lats',
    mirror: true,
  },
  { d: 'M90 150 L98 146 L98 222 L88 226 C86 200 86 174 90 150 Z', part: 'back.lower', mirror: true },
  {
    d: 'M100 56 L110 60 C118 68 126 74 134 80 C126 86 118 90 112 94 L104 128 L100 134 L96 128 L88 94 C82 90 74 86 66 80 C74 74 82 68 90 60 Z',
    part: 'back.traps',
  },
  // Shoulders
  { d: SIDE_DELT, part: 'shoulders.side', mirror: true },
  {
    d: 'M64 84 C58 86 52 92 51 100 C50 108 52 114 54 118 C60 108 66 100 72 94 L70 86 Z',
    part: 'shoulders.rear',
    mirror: true,
  },
  // Arms
  { d: 'M46 104 C41 120 41 140 44 156 L50 162 C49 142 50 122 54 108 Z', part: 'triceps.lateral', mirror: true },
  { d: 'M56 108 C52 126 51 146 52 164 L59 166 C62 148 63 128 62 112 Z', part: 'triceps.long', mirror: true },
  { d: FOREARM_MUSCLE, part: 'forearms.extensors', mirror: true },
  // Legs
  { d: 'M70 232 C66 246 68 262 74 272 C82 278 92 278 98 274 L98 238 C90 232 80 230 70 232 Z', part: 'glutes', mirror: true },
  { d: 'M72 278 C68 300 70 322 76 338 L85 340 C83 318 84 296 87 280 Z', part: 'hamstrings', mirror: true },
  { d: 'M89 280 C87 302 87 322 90 340 L96 336 C97 316 97 296 97 278 Z', part: 'hamstrings', mirror: true },
  { d: 'M76 362 C71 374 71 388 76 400 L84 396 C85 384 85 372 84 362 Z', part: 'calves.gastroc', mirror: true },
  { d: 'M86 362 C91 372 93 386 91 398 L95 394 C97 382 96 370 93 362 Z', part: 'calves.gastroc', mirror: true },
  {
    d: 'M75 402 C75 412 77 420 80 426 L88 426 C91 418 92 410 92 402 C86 406 80 406 75 402 Z',
    part: 'calves.soleus',
    mirror: true,
  },
]
