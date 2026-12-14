// Everyday things that weigh about as much as what you lifted ("about as heavy as 22 African elephants").

const THINGS = [
  { one: 'blue whale', many: 'blue whales', kg: 150_000 },
  { one: 'African elephant', many: 'African elephants', kg: 6_000 },
  { one: 'car', many: 'cars', kg: 1_500 },
  { one: 'grand piano', many: 'grand pianos', kg: 450 },
  { one: 'washing machine', many: 'washing machines', kg: 70 },
]

/** "4 African elephants", "1.5 cars"… or null for very small totals. */
export function likeLifting(kg: number): string | null {
  for (const t of THINGS) {
    const n = kg / t.kg
    if (n < 1.5) continue
    const shown = n >= 3 ? String(Math.round(n)) : String(Math.round(n * 10) / 10).replace(/\.0$/, '')
    return `${shown} ${t.many}`
  }
  return null
}
