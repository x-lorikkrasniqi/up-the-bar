import type { SetRow } from './types'
import { toKg } from './units'

/** Estimated one-rep max in kilos. */
export const estimatedMax = (set: Pick<SetRow, 'weight' | 'unit' | 'reps'>) =>
  toKg(set.weight, set.unit) * (1 + set.reps / 30)

const cache = new WeakMap<SetRow[], Map<string, SetRow>>()

/**
 * Every set that was a record when it was done, with the best set before it.
 * Give it normal sets only. The first session of an exercise is the starting point.
 * For `timed` exercises, holds and cardio, the longest time counts.
 */
export function findRecords(sets: SetRow[], timed: ReadonlySet<string> = new Set()): Map<string, SetRow> {
  const known = cache.get(sets)
  if (known) return known
  const records = new Map<string, SetRow>()
  const best = new Map<string, { first: string; weighted?: SetRow; body?: SetRow }>()
  for (const set of [...sets].sort((a, b) => a.at - b.at || a.index - b.index)) {
    const old = best.get(set.exerciseId) ?? { first: set.sessionId }
    best.set(set.exerciseId, old)
    const counts = set.sessionId !== old.first
    if (set.weight > 0 && !timed.has(set.exerciseId)) {
      const beaten = !old.weighted || estimatedMax(set) > estimatedMax(old.weighted) + 1e-6
      const before = old.weighted ?? old.body
      if (beaten && counts && before) records.set(set.id, before)
      if (beaten) old.weighted = set
    } else {
      const beaten = !old.body || set.reps > old.body.reps
      if (beaten && counts && old.body) records.set(set.id, old.body)
      if (beaten) old.body = set
    }
  }
  cache.set(sets, records)
  return records
}
