import { clock } from './dates'
import { count, repsText, weightText } from './text'
import type { Clock, Equipment, Exercise, Item, Unit } from './types'
import type { Gear } from './weights'

/** Lifts count reps, holds count seconds, cardio is one long set in seconds. */
export type Kind = 'lift' | 'hold' | 'cardio'

export const kindOf = (equipment: Equipment): Kind =>
  equipment === 'cardio' || equipment === 'hold' ? equipment : 'lift'

/** The range of cardio is saved in minutes, but everything is counted in seconds. */
export function secondsRange({ low, high }: { low: number; high: number }, equipment: Equipment) {
  return equipment === 'cardio' ? { low: low * 60, high: high * 60 } : { low, high }
}

export const GET_READY = 3

/** Seconds on a clock that is running or paused. Below 0 means: get ready. It is right after the app was closed too. */
export const clockSeconds = ({ startedAt, before }: Clock, now: number) =>
  Math.floor((before + (startedAt === null ? 0 : now - startedAt)) / 1000)

/** 3, 2, 1 */
export const readyCount = (seconds: number) => Math.min(GET_READY, -seconds)

export const pauseClock = (one: Clock, now: number): Clock =>
  one.startedAt === null ? one : { ...one, startedAt: null, before: one.before + now - one.startedAt }

export const goOnClock = (one: Clock, now: number): Clock => (one.startedAt === null ? { ...one, startedAt: now } : one)

/** Cardio with time on the clock that is not saved yet. */
export const unsavedCardio = (items: Item[], exercises: Exercise[]) =>
  items.find((item) => item.clock && exercises.find((one) => one.id === item.exerciseId)?.equipment === 'cardio')

/** "20 minutes", or "20:15" when it is not a whole minute. */
export const minutesText = (seconds: number) => (seconds % 60 === 0 ? count(seconds / 60, 'minute') : clock(seconds))

/** How much longer or shorter: "2 minutes" or "40 seconds". */
export const lengthText = (seconds: number) =>
  seconds >= 60 ? count(Math.floor(seconds / 60), 'minute') : count(seconds, 'second')

export const speedUnit = (unit: Unit) => (unit === 'kg' ? 'km/h' : 'mph')
export const distanceUnit = (unit: Unit) => (unit === 'kg' ? 'km' : 'mi')

/** "60 kg", "Bodyweight", "9 km/h", "level 5", or nothing for cardio that has neither. */
export function loadText(weight: number, unit: Unit, gear: Pick<Gear, 'equipment' | 'effort'>): string {
  if (gear.equipment !== 'cardio') return weightText(weight, unit, gear.equipment)
  if (gear.effort === 'none') return ''
  return gear.effort === 'level' ? `level ${weight}` : `${weight} ${speedUnit(unit)}`
}

/** "11, 10, 9", or "0:50, 0:45" for holds and cardio. */
export const amountsText = (amounts: number[], equipment: Equipment) =>
  kindOf(equipment) === 'lift' ? repsText(amounts) : amounts.map(clock).join(', ')

/** "60 kg for 11, 10, 9", "0:50, 0:45, 0:40" or "22 minutes at 9 km/h" */
export function planText(weight: number, unit: Unit, gear: Gear, amounts: number[]): string {
  const load = loadText(weight, unit, gear)
  if (gear.equipment === 'cardio') return minutesText(amounts[0] ?? 0) + (load && ` at ${load}`)
  const all = amountsText(amounts, gear.equipment)
  return gear.equipment === 'hold' && weight === 0 ? all : `${load} for ${all}`
}

const AMOUNT: Record<Kind, string> = { lift: 'reps', hold: 'seconds', cardio: 'minutes' }

/** "8–12 reps", "30–60 seconds" or "20–30 minutes" */
export const rangeText = (low: number, high: number, equipment: Equipment) => `${low}–${high} ${AMOUNT[kindOf(equipment)]}`

/** "3 sets of 8–12", "3 sets of 30–60 seconds" or "20–30 minutes" */
export function setsText(sets: number, low: number, high: number, equipment: Equipment): string {
  const kind = kindOf(equipment)
  if (kind === 'cardio') return rangeText(low, high, equipment)
  return `${count(sets, 'set')} of ${kind === 'lift' ? `${low}–${high}` : rangeText(low, high, equipment)}`
}
