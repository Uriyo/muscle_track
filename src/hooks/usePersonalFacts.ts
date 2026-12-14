import { useMemo } from 'react'
import type { Fact } from '../data/facts'
import { getGramsPerKg } from '../lib/food'
import { personalFacts } from '../lib/personalFacts'
import { useExerciseMap, useNow } from './useData'
import { useHistory } from './useHistory'

/** Facts about your own training (empty while loading or with too little logged). */
export function usePersonalFacts(): Fact[] {
  const history = useHistory()
  const exercises = useExerciseMap()
  const now = useNow(60 * 60_000)
  return useMemo(() => (history ? personalFacts({ ...history, exercises, gramsPerKg: getGramsPerKg(), now }) : []), [history, exercises, now])
}
