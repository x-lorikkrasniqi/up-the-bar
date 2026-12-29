import type { Unit } from './types'
import { clean, toKg } from './units'
import { convertLoad, heavier, type Gear } from './weights'

export interface DoneSet {
  index: number
  weight: number
  unit: Unit
  reps: number
  distance?: number
}

/** One exercise in one session that is already done. */
export interface Past {
  sets: DoneSet[]
  /** How many sets the plan asked for that day. */
  base: number
  stayed: boolean
}

const same = (a: number, b: number) => Math.abs(a - b) < 0.01

const total = (past: Past) => past.sets.reduce((sum, set) => sum + set.reps, 0)

/** The set with the weight of most sets, and the heavier one in a tie. */
export function workingSet(sets: DoneSet[]): DoneSet {
  const kg = (set: DoneSet) => toKg(set.weight, set.unit)
  const count = (set: DoneSet) => sets.filter((other) => same(kg(other), kg(set))).length
  return sets.reduce((best, set) => {
    const more = count(set) - count(best)
    return more > 0 || (more === 0 && kg(set) > kg(best)) ? set : best
  })
}

/** Every set is at the top of the range, and at the working weight or heavier. */
export function reachedTop(past: Past, high: number): boolean {
  if (past.sets.length === 0 || past.sets.length < past.base) return false
  const working = workingSet(past.sets)
  const weight = toKg(working.weight, working.unit)
  return past.sets.every((set) => set.reps >= high && toKg(set.weight, set.unit) >= weight - 0.01)
}

export interface Range {
  low: number
  high: number
}

export interface Next {
  weight: number
  /** Last time's weight in today's unit, rounded only when the unit changed. */
  lastWeight: number
  /** The weight goes up, so every goal starts at the bottom again. */
  up: boolean
  goal: (index: number) => number
}

/** The weight of a set in today's unit. It is rounded only when the unit changed. */
export function weightIn(set: Pick<DoneSet, 'weight' | 'unit'>, unit: Unit, gear: Gear): number {
  return clean(convertLoad(set.weight, set.unit, unit, gear))
}

/** A bit more than last time: 1 rep, 5 seconds, or 1 to 2 minutes. */
export function aBitMore(last: number, gear?: Pick<Gear, 'equipment'>): number {
  if (gear?.equipment === 'hold') return last + 5
  if (gear?.equipment !== 'cardio') return last + 1
  // The goal is a whole minute. Nobody aims for 21:44.
  return Math.round(last / 60) * 60 + (last >= 20 * 60 ? 120 : 60)
}

/** The goal for one set. With more weight than last time, it starts at the bottom of the range. */
export function goalFor(last: Past, range: Range, index: number, heavierThanLast: boolean, gear?: Pick<Gear, 'equipment'>): number {
  const reps = last.sets.find((set) => set.index === index)?.reps
  return heavierThanLast || reps === undefined ? range.low : Math.min(range.high, aBitMore(reps, gear))
}

/** What to do next time, worked out from last time. */
export function nextTime(last: Past, range: Range, unit: Unit, gear: Gear): Next {
  const lastWeight = weightIn(workingSet(last.sets), unit, gear)
  // Cardio without speed or level has nothing to add. It stays at the top.
  const up = reachedTop(last, range.high) && gear.effort !== 'none'
  return {
    lastWeight,
    up,
    weight: up ? heavier(lastWeight, gear) : lastWeight,
    goal: (index) => goalFor(last, range, index, up, gear),
  }
}

/** A set added by hand counts as a normal set next time, until the plan itself changes. */
export function setsNextTime(planned: number, last: Past | undefined): number {
  if (!last || last.base !== planned) return planned
  return Math.max(planned, ...last.sets.map((set) => set.index + 1))
}

/** 3 sessions in a row, newest first, at the same weight and without more total reps. */
export function isStuck(past: Past[]): boolean {
  let count = 0
  for (let i = 0; i + 1 < past.length; i++) {
    const now = past[i]!
    const before = past[i + 1]!
    const [a, b] = [workingSet(now.sets), workingSet(before.sets)]
    if (!same(toKg(a.weight, a.unit), toKg(b.weight, b.unit)) || total(now) > total(before)) break
    count++
    // After "Stay", only this session and the ones after it count.
    if (now.stayed) break
  }
  return count >= 3
}

/** Every number in the rep row: 1 to 30, or higher when the range or last time is higher. */
export function repNumbers({ high }: Range, last = 0): number[] {
  return Array.from({ length: Math.max(30, high, last) }, (_, i) => i + 1)
}

/** The number at the left when the row opens. The goal is always one of the five from here. */
export function firstRepShown(goal: number, { low, high }: Range): number {
  return goal < low ? Math.max(1, goal - 2) : Math.max(low, Math.min(high - 4, goal - 2))
}

/** The coloured blocks: the range, and lower when any of these reps are below it. */
export function blockNumbers({ low, high }: Range, reps: number[]): number[] {
  const from = Math.max(1, Math.min(low, ...reps))
  return Array.from({ length: high - from + 1 }, (_, i) => from + i)
}
