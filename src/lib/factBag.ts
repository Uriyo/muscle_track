// Which fact to show next: a shuffle bag kept in localStorage, so a fact doesn't come back until the others have
// been shown. The same function runs in the splash (inlined into index.html at build time, before the app's
// JavaScript loads) and in the app, so they share one bag. No DOM types here: vite.config.ts imports this file.

import type { Fact } from '../data/facts.ts'

/** The bits of localStorage this needs (so tests can pass a plain object). */
export interface KV {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** [id, topic] for each fact; anything after those two is ignored. */
export type FactKey = readonly [string, string, ...unknown[]]

/**
 * Takes the next fact id out of the bag in `store` and returns it (null with no facts). When the bag is empty a
 * new round starts: every fact once, in random order; facts on the topics in `facts-lean` tend to come earlier,
 * and the last dozen shown go to the back so a round doesn't open with a repeat.
 *
 * It must stay self-contained (no imports, no outside names): its source text is inlined into the splash.
 */
export function drawFact(store: KV, facts: readonly FactKey[], rand: () => number): string | null {
  if (!facts.length) return null
  const topicOf = new Map<string, string>()
  for (const f of facts) topicOf.set(f[0], f[1])
  const list = (key: string): string[] => {
    try {
      const v: unknown = JSON.parse(store.getItem(key) || '[]')
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
    } catch {
      return []
    }
  }
  let bag = list('facts-bag').filter((id) => topicOf.has(id))
  const recent = list('facts-recent')
  const lean = list('facts-lean')
  if (!bag.length) {
    // Weighted shuffle: a random key per fact, raised to 1/weight (weight 2 for topics you do), largest first.
    const keyed = facts.map((f) => ({ id: f[0], k: Math.pow(rand(), lean.indexOf(f[1]) >= 0 ? 0.5 : 1) }))
    keyed.sort((a, b) => b.k - a.k)
    bag = keyed.filter((x) => recent.indexOf(x.id) < 0).map((x) => x.id)
    bag = bag.concat(keyed.filter((x) => recent.indexOf(x.id) >= 0).map((x) => x.id))
  }
  const id = bag.shift() as string
  const nextRecent = [id].concat(recent.filter((x) => x !== id)).slice(0, 12)
  try {
    store.setItem('facts-bag', JSON.stringify(bag))
    store.setItem('facts-recent', JSON.stringify(nextRecent))
  } catch {
    // Storage full or blocked: still show a fact.
  }
  return id
}

/** JSON that's safe inside an inline <script>. */
function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
}

/**
 * The splash's inline script: sets the saved theme early (so the splash and app don't flash the wrong colours),
 * draws a fact, fills in the splash and shows it, and records the fact as this load's ("facts-current") so Home
 * can show the same one. Without JavaScript the splash stays hidden.
 */
export function splashScript(facts: readonly Fact[]): string {
  const compact = facts.map((f) => [f.id, f.topic, f.text, f.source])
  return [
    '(function(){try{',
    "document.documentElement.dataset.theme=localStorage.getItem('theme')==='light'?'light':'dark';",
    `var F=${scriptJson(compact)};`,
    `var draw=${drawFact.toString()};`,
    'var id=draw(localStorage,F,Math.random),f=null;',
    'for(var i=0;i<F.length;i++)if(F[i][0]===id)f=F[i];',
    'if(!f)return;',
    "localStorage.setItem('facts-current',id);window.__splashFact=id;",
    "document.getElementById('splash-fact').textContent=f[2];",
    "document.getElementById('splash-source').textContent=f[3];",
    "document.getElementById('splash').hidden=false;",
    '}catch(e){}})();',
  ].join('')
}
