// Yoga figures held still in the pose (for thumbnails and covers), so they're framed around the pose itself
// rather than around the whole move into it.

import type { Demo } from '../data/demos'

const held = new WeakMap<Demo, Demo>()

/** The same demo, holding its second (yoga: the pose) position. One object per demo, so framing is cached. */
export function heldDemo(demo: Demo): Demo {
  let h = held.get(demo)
  if (!h) {
    h = { ...demo, keys: [demo.keys[1], demo.keys[1]] }
    held.set(demo, h)
  }
  return h
}
