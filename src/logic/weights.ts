import { loadableWeights } from './plates'
import type { Equipment, Exercise, Settings } from './types'
import { clean } from './units'

/** What is needed to round a weight, all in one unit. */
export interface Gear {
  equipment: Equipment
  bar: number
  step: number
  plates: readonly number[]
}

export function gearOf(exercise: Exercise, settings: Settings): Gear {
  const { unit } = settings
  return {
    equipment: exercise.equipment,
    bar: exercise.bar[unit],
    step: exercise.step[unit],
    plates: settings.plates[unit],
  }
}

const TINY = 0.001

/** The nearest weight that can really be used. In a tie, the heavier one. */
export function roundWeight(weight: number, gear: Gear): number {
  if (gear.equipment !== 'barbell') return clean(Math.round(weight / gear.step + TINY) * gear.step)
  const all = loadableWeights(gear.bar, gear.plates)
  if (weight > all[all.length - 1]! && all.length > 1) return clean(weight)
  let best = gear.bar
  for (const total of all) {
    if (Math.abs(total - weight) <= Math.abs(best - weight) + TINY) best = total
    else if (total > weight) break
  }
  return best
}

/** One step heavier. If the plates cannot make the step, the next weight they can make. */
export function heavier(weight: number, gear: Gear): number {
  const target = weight + gear.step
  if (gear.equipment === 'barbell') {
    return loadableWeights(gear.bar, gear.plates).find((total) => total >= target - TINY) ?? clean(target)
  }
  const rounded = roundWeight(target, gear)
  return rounded > weight + TINY ? rounded : clean(target)
}

/** The + button. */
export function plusWeight(weight: number, gear: Gear): number {
  return gear.equipment === 'barbell' ? heavier(weight, gear) : clean(weight + gear.step)
}

/** The - button. It never goes below the empty bar, the lightest step or bodyweight. */
export function minusWeight(weight: number, gear: Gear): number {
  if (gear.equipment === 'barbell') {
    const target = weight - gear.step
    const lower = loadableWeights(gear.bar, gear.plates).filter((total) => total <= target + TINY)
    return lower.at(-1) ?? Math.min(weight, gear.bar)
  }
  const target = clean(weight - gear.step)
  if (gear.equipment === 'bodyweight') return Math.max(0, target)
  return target > 0 ? target : weight
}

/** 10% less, rounded. Null when nothing lighter is possible. */
export function tenPercentLess(weight: number, gear: Gear): number | null {
  const rounded = roundWeight(weight * 0.9, gear)
  const result = rounded < weight - TINY ? rounded : minusWeight(weight, gear)
  return result > 0 && result < weight - TINY ? result : null
}

/** A sensible first weight when an exercise was never done. */
export function startWeight(gear: Gear, unit: 'kg' | 'lb'): number {
  if (gear.equipment === 'bodyweight') return 0
  if (gear.equipment === 'barbell') return roundWeight(gear.bar * 2, gear)
  const kilos = gear.equipment === 'dumbbell' ? 10 : 20
  return Math.max(gear.step, roundWeight(unit === 'kg' ? kilos : kilos * 2, gear))
}

export interface WarmUp {
  weight: number
  reps: number
}

export function warmUps(weight: number, gear: Gear): WarmUp[] {
  if (gear.equipment === 'bodyweight') return []
  const part = (share: number, reps: number) => ({ weight: roundWeight(weight * share, gear), reps })
  const barbell = gear.equipment === 'barbell'
  const all = barbell ? [{ weight: gear.bar, reps: 10 }, part(0.65, 5), part(0.85, 3)] : [part(0.5, 10), part(0.75, 5)]
  return all.filter(
    (warm, i) =>
      warm.weight > 0 && warm.weight < weight - TINY && all.findIndex((other) => other.weight === warm.weight) === i,
  )
}
