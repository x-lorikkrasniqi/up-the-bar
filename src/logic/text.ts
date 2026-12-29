import type { Unit } from './types'
import type { Gear } from './weights'

/** "2 reps", "1 rep" */
export const count = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

/** A name inside a sentence: "bench press", but "RDL" and "T-bar row" stay as they are. */
export function inSentence(name: string): string {
  return /^\p{Lu}\p{Ll}/u.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name
}

/** "60 kg", or "Bodyweight" and "+5 kg" for bodyweight exercises. */
export function weightText(weight: number, unit: Unit, equipment: Gear['equipment']): string {
  if (equipment !== 'bodyweight' && equipment !== 'hold') return `${weight} ${unit}`
  return weight > 0 ? `+${weight} ${unit}` : 'Bodyweight'
}

/** "Bench press, squat and deadlift" */
export function namesText(names: string[]): string {
  const [first = '', ...rest] = names
  const all = [first, ...rest.map(inSentence)]
  return all.length < 2 ? first : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`
}

export const repsText = (reps: number[]) => reps.join(', ')
