import type { Unit } from './types'

export const PLATES: Record<Unit, readonly number[]> = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
  lb: [45, 35, 25, 10, 5, 2.5],
}

// Work in whole quarters, so 1.25 is exact.
const PARTS = 4
const MOST_PER_SIDE = 1000

const tables = new Map<string, Int32Array>()

/** For each weight on one side: how many plates it needs at least, or -1. */
function plateCounts(plates: readonly number[]): Int32Array {
  const key = plates.join()
  const known = tables.get(key)
  if (known) return known
  const counts = new Int32Array(MOST_PER_SIDE * PARTS + 1).fill(-1)
  counts[0] = 0
  for (let side = 1; side < counts.length; side++) {
    for (const plate of plates) {
      const before = counts[side - plate * PARTS] ?? -1
      const now = counts[side]!
      if (before >= 0 && (now < 0 || before + 1 < now)) counts[side] = before + 1
    }
  }
  tables.set(key, counts)
  return counts
}

/** Every total weight the plates can make with this bar, from light to heavy. */
export function loadableWeights(bar: number, plates: readonly number[]): number[] {
  const totals: number[] = []
  plateCounts(plates).forEach((count, side) => {
    if (count >= 0) totals.push(bar + (side * 2) / PARTS)
  })
  return totals
}

/** The plates for one side, heaviest first, or null when these plates cannot make the weight. */
export function platesPerSide(total: number, bar: number, plates: readonly number[]): number[] | null {
  const counts = plateCounts(plates)
  let side = ((total - bar) / 2) * PARTS
  if (!Number.isInteger(side) || (counts[side] ?? -1) < 0) return null
  const heavyFirst = [...plates].sort((a, b) => b - a)
  const result: number[] = []
  while (side > 0) {
    const plate = heavyFirst.find((p) => (counts[side - p * PARTS] ?? -1) === counts[side]! - 1)!
    result.push(plate)
    side -= plate * PARTS
  }
  return result
}
