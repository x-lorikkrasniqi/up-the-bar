import { goalFor, isStuck, nextTime, reachedTop, setsNextTime, workingSet, type Next, type Past } from './goals'
import { findRecords } from './records'
import type { Data, Exercise, Item, Session, SetRow, Unit, Workout, WorkoutExercise } from './types'
import { clean, convert, show } from './units'
import { gearOf, roundWeight, startWeight, tenPercentLess, type Gear } from './weights'

export const openSession = (data: Data) => data.sessions.find((session) => session.finishedAt === null)

export const setsOf = (data: Data, sessionId: string) => data.sets.filter((set) => set.sessionId === sessionId)

export function workoutRows(data: Data, workoutId: string): WorkoutExercise[] {
  return data.workoutExercises.filter((row) => row.workoutId === workoutId).sort((a, b) => a.order - b.order)
}

export const inOrder = (workouts: Workout[]) => [...workouts].sort((a, b) => a.order - b.order)

export const finishedNewestFirst = (data: Data) =>
  data.sessions.filter((session) => session.finishedAt !== null).sort((a, b) => b.startedAt - a.startedAt)

export function lastSessionOf(data: Data, workoutId: string): Session | undefined {
  return finishedNewestFirst(data).find((session) => session.workoutId === workoutId)
}

interface PastSession extends Past {
  session: Session
}

/** Normal sessions of this exercise in this workout, newest first. */
export function pastOf(
  data: Data,
  exerciseId: string,
  workoutId: string | null,
  before?: Pick<Session, 'startedAt'> & { id?: string },
): PastSession[] {
  return finishedNewestFirst(data)
    .filter((s) => s.workoutId === workoutId && !s.easy && s.id !== before?.id)
    .filter((s) => !before || s.startedAt < before.startedAt)
    .flatMap((session) => {
      const item = session.items.find((one) => one.exerciseId === exerciseId)
      const sets = data.sets
        .filter((set) => set.sessionId === session.id && set.exerciseId === exerciseId)
        .sort((a, b) => a.index - b.index)
      return item && sets.length > 0 ? [{ session, sets, base: item.base, stayed: item.stayed }] : []
    })
}

/** The items for a new session. In an easy week with half the sets. */
export function planItems(data: Data, workoutId: string, easy = false): Omit<Item, 'id'>[] {
  return workoutRows(data, workoutId).flatMap((row) => {
    const exercise = data.exercises.find((one) => one.id === row.exerciseId)
    if (!exercise) return []
    const range = { low: row.low ?? exercise.low, high: row.high ?? exercise.high }
    return [newItem(data, exercise, workoutId, row.sets, range, easy)]
  })
}

/** How many sets to do now. Half of the normal ones in an easy week, rounded up. */
export function setsFor(data: Data, exerciseId: string, workoutId: string | null, planned: number, easy: boolean): number {
  const normal = setsNextTime(planned, pastOf(data, exerciseId, workoutId)[0])
  return easy ? Math.ceil(normal / 2) : normal
}

export function newItem(
  data: Data,
  exercise: Exercise,
  workoutId: string | null,
  sets: number,
  range: { low: number; high: number } = exercise,
  easy = false,
): Omit<Item, 'id'> {
  return {
    exerciseId: exercise.id,
    low: range.low,
    high: range.high,
    base: sets,
    sets: setsFor(data, exercise.id, workoutId, sets, easy),
    weight: null,
    unit: data.settings.unit,
    stayed: false,
    warm: [],
  }
}

export interface Row {
  index: number
  done?: SetRow
  last?: number
  goal: number
}

/** Everything the screens need to know about one exercise in a workout. */
export interface View {
  exercise: Exercise
  gear: Gear
  unit: Unit
  low: number
  high: number
  last?: PastSession
  next?: Next
  /** The weight for the next set. */
  weight: number
  rows: Row[]
  sets: SetRow[]
  /** The first set that is still to do, or -1. */
  active: number
  done: boolean
  /** Every set reached the top of the range today. */
  top: boolean
  /** The first workout after a long break: lighter, and nothing to beat. */
  back: boolean
  /** In an easy week: lighter, and nothing to beat. */
  easy: boolean
  /** What comes after the easy week. Missing when this exercise is new. */
  normal?: { weight: number; sets: number }
  /** 3 sessions without progress. */
  stuck: boolean
  /** The lighter weight to offer, when stuck. */
  lighter: number | null
}

/** How much more than last time this weight is. Below 0 means lighter. */
export const overLast = (next: Next, weight: number) => clean(weight - next.lastWeight)

/** The same view with one set open at its own weight, for example an earlier set that is being changed. */
export function openSet(view: View, index: number, weight: number): View {
  const { last, next } = view
  if (!last || !next) return { ...view, weight }
  const goal = goalFor(last, view, index, view.back || view.easy || overLast(next, weight) > 0)
  return { ...view, weight, rows: view.rows.map((row) => (row.index === index ? { ...row, goal } : row)) }
}

export function viewItem(
  data: Data,
  item: Omit<Item, 'id'> & { id?: string },
  workoutId: string | null,
  session?: Pick<Session, 'startedAt'> & Partial<Session>,
  easy = session?.easy ?? false,
): View {
  const { unit } = data.settings
  const exercise = data.exercises.find((one) => one.id === item.exerciseId)!
  const gear = gearOf(exercise, data.settings)
  const { low, high } = item
  const past = pastOf(data, exercise.id, workoutId, session)
  const last = past[0]
  const next = last && nextTime(last, item, unit, gear)
  const sets = data.sets.filter((set) => set.itemId === item.id).sort((a, b) => a.index - b.index)
  const size = Math.max(item.sets, ...sets.map((set) => set.index + 1))
  const back = session?.back === true && next !== undefined && !easy
  const known = next?.weight ?? latestWeight(data, exercise, gear, unit)
  let weight = back ? lighterStart(next, gear) : (known ?? startWeight(gear, unit))
  if (easy && known !== undefined) weight = tenPercentLess(known, gear) ?? known
  if (item.weight !== null) {
    weight = item.unit === unit ? item.weight : roundWeight(convert(item.weight, item.unit, unit), gear)
  }
  const rows = Array.from({ length: size }, (_, index): Row => ({
    index,
    done: sets.find((set) => set.index === index),
    last: back || easy ? undefined : last?.sets.find((set) => set.index === index)?.reps,
    goal: last && next ? goalFor(last, item, index, back || easy || overLast(next, weight) > 0) : low,
  }))
  const active = rows.findIndex((row) => !row.done)
  const stuck = next !== undefined && !next.up && isStuck(past)
  const untouched = sets.length === 0 && item.weight === null && !item.stayed
  return {
    exercise, gear, unit, low, high, last, next, weight, rows, sets, active, back, easy, stuck,
    normal: next && { weight: next.weight, sets: setsNextTime(item.base, last) },
    done: active < 0,
    top: active < 0 && !easy && reachedTop({ sets, base: item.base, stayed: false }, high),
    lighter: untouched && !back && !easy && stuck ? tenPercentLess(weight, gear) : null,
  }
}

/** After a long break: 10% less than last time, or the same when nothing lighter is possible. */
export const lighterStart = (next: Next, gear: Gear) => tenPercentLess(next.lastWeight, gear) ?? next.lastWeight

/** The last weight used in any workout, without easy weeks. */
function latestWeight(data: Data, exercise: Exercise, gear: Gear, unit: Unit): number | undefined {
  const latest = normalSets(data)
    .filter((set) => set.exerciseId === exercise.id)
    .reduce<SetRow | undefined>((newest, set) => (newest && newest.at > set.at ? newest : set), undefined)
  if (!latest) return undefined
  return latest.unit === unit ? latest.weight : roundWeight(convert(latest.weight, latest.unit, unit), gear)
}

export function viewOf(data: Data, session: Session, item: Item): View {
  return viewItem(data, item, session.workoutId, session)
}

/** The next exercise that still has sets to do: first the ones after this one, then the ones before. */
export function nextItem(data: Data, session: Session, from: string): Item | undefined {
  const start = session.items.findIndex((item) => item.id === from)
  return [...session.items.slice(start + 1), ...session.items.slice(0, Math.max(0, start))].find((item) => {
    const done = data.sets.filter((set) => set.itemId === item.id).length
    return done < item.sets
  })
}

/** False after the last set of the whole workout. Then there is nothing left to rest for. */
export function hasSetsLeft(items: Item[], sets: SetRow[]): boolean {
  return items.some((item) => sets.filter((set) => set.itemId === item.id).length < item.sets)
}

/** "Do it later": the open exercise moves behind the last one that still has sets to do. */
export function moveLater(data: Data, session: Session): Pick<Session, 'items' | 'current'> | null {
  const item = session.items.find((one) => one.id === session.current)
  const next = nextItem(data, session, session.current)
  if (!item || !next) return null
  const items = session.items.filter((one) => one !== item)
  const isOpen = (one: Item) => data.sets.filter((set) => set.itemId === one.id).length < one.sets
  items.splice(items.map(isOpen).lastIndexOf(true) + 1, 0, item)
  return { items, current: next.id }
}

/** Records from normal sessions. */
export function recordsOf(data: Data): Map<string, SetRow> {
  return findRecords(normalSets(data))
}

const normalCache = new WeakMap<Data, SetRow[]>()

function normalSets(data: Data): SetRow[] {
  const easy = new Set(data.sessions.filter((session) => session.easy).map((session) => session.id))
  const known = normalCache.get(data)
  const sets = known ?? (easy.size > 0 ? data.sets.filter((set) => !easy.has(set.sessionId)) : data.sets)
  if (!known) normalCache.set(data, sets)
  return sets
}

export interface Summary {
  minutes: number
  sets: number
  lifted: number
  records: number
  lines: { view: View; next: Next; working: number }[]
}

export function summaryOf(data: Data, session: Session): Summary {
  const { unit } = data.settings
  const sets = setsOf(data, session.id)
  const records = recordsOf(data)
  const lastSet = Math.max(session.startedAt, ...sets.map((set) => set.at))
  return {
    // Until the last set, so a workout that was finished hours later is not hours long.
    minutes: Math.max(1, Math.round((lastSet - session.startedAt) / 60000)),
    sets: sets.length,
    lifted: Math.round(sets.reduce((sum, set) => sum + convert(set.weight, set.unit, unit) * set.reps, 0)),
    records: sets.filter((set) => records.has(set.id)).length,
    lines: session.items.flatMap((item) => {
      const view = viewOf(data, session, item)
      if (view.sets.length === 0) return []
      const today = { sets: view.sets, base: item.base, stayed: false }
      const working = workingSet(view.sets)
      return [{ view, next: nextTime(today, item, unit, view.gear), working: show(working.weight, working.unit, unit) }]
    }),
  }
}

/** The last 7 days, today last. */
export function trainedDays(data: Data, days: string[]): boolean[] {
  const trained = new Set(data.sessions.filter((s) => s.finishedAt !== null).map((s) => s.date))
  return days.map((day) => trained.has(day))
}

/** One set on the page of an old workout. A new one has no id yet. */
export interface PastSet {
  key: string
  weight: number
  unit: Unit
  reps: number
  at?: number
}

/**
 * The exercises and sets for a forgotten workout, filled in from the last one before that day.
 * In an easy week, with the easy weights and sets.
 */
export function forgottenWorkout(data: Data, workoutId: string, startedAt: number, easy = false) {
  let known = false
  const items = planItems(data, workoutId, easy).map((item) => {
    const exercise = data.exercises.find((one) => one.id === item.exerciseId)!
    const gear = gearOf(exercise, data.settings)
    const last = pastOf(data, exercise.id, workoutId, { startedAt })[0]
    if (last) known = true
    const { unit } = data.settings
    if (easy) {
      const { weight, low } = viewItem(data, item, workoutId, { startedAt }, true)
      return { item, sets: Array.from({ length: item.sets }, () => ({ weight, unit, reps: low })) }
    }
    const sets = last
      ? last.sets.map(({ weight, unit: old, reps }) => ({ weight, unit: old, reps }))
      : Array.from({ length: item.base }, () => ({ weight: latestWeight(data, exercise, gear, unit) ?? startWeight(gear, unit), unit, reps: item.low }))
    return { item, sets }
  })
  return { items, known }
}
