import { clock, dayMonth, daysBetween, withYear } from './dates'
import { estimatedMax } from './records'
import { recordsOf, workoutRows } from './session'
import { trainable } from './schedule'
import { count, weightText } from './text'
import { amountsText, distanceUnit, kindOf, loadText } from './timed'
import type { Data, EasyWeek, Exercise, SetRow, Unit } from './types'
import { convert, convertDistance, show, toKg } from './units'
import { gearOf, showLoad } from './weights'

/** The sets of one exercise in one finished, normal workout. */
interface Done {
  day: string
  sets: SetRow[]
}

const cache = new WeakMap<Data, Map<string, Done[]>>()

/** Every exercise that was logged, with its workouts from old to new. Easy workouts are left out. */
function historyOf(data: Data): Map<string, Done[]> {
  const known = cache.get(data)
  if (known) return known
  const history = new Map<string, Done[]>()
  const bySession = new Map<string, SetRow[]>()
  for (const set of data.sets) bySession.set(set.sessionId, [...(bySession.get(set.sessionId) ?? []), set])
  const sessions = data.sessions.filter((one) => one.finishedAt !== null && !one.easy)
  for (const session of sessions.sort((a, b) => a.startedAt - b.startedAt)) {
    const byExercise = new Map<string, SetRow[]>()
    const sets = (bySession.get(session.id) ?? []).sort((a, b) => a.index - b.index)
    for (const set of sets) byExercise.set(set.exerciseId, [...(byExercise.get(set.exerciseId) ?? []), set])
    for (const [id, own] of byExercise) history.set(id, [...(history.get(id) ?? []), { day: session.date, sets: own }])
  }
  cache.set(data, history)
  return history
}

/** Exercises with something to show: the ones in the plan first, in order, then the others by name. */
export function loggedExercises(data: Data): Exercise[] {
  const history = historyOf(data)
  const planned = trainable(data).flatMap((workout) => workoutRows(data, workout.id).map((row) => row.exerciseId))
  const place = (one: Exercise) => (planned.includes(one.id) ? planned.indexOf(one.id) : planned.length)
  return data.exercises
    .filter((one) => history.has(one.id))
    .sort((a, b) => place(a) - place(b) || a.name.localeCompare(b.name, 'en'))
}

export interface Point {
  day: string
  value: number
}

export interface RecordLine {
  name: string
  day: string
  value: string
}

export interface Progress {
  exercise: Exercise
  /** The estimated one-rep max, the most reps when there is no weight, the longest hold or the longest cardio. */
  by: 'max' | 'reps' | 'hold' | 'cardio'
  unit: Unit
  /** One for each day, from old to new. There is always at least one. */
  points: Point[]
  records: RecordLine[]
}

/** The first one with the highest value. Tiny differences from converting do not count. */
function best<T>(all: T[], value: (one: T) => number): T {
  return all.reduce((top, one) => (value(one) > value(top) + 1e-6 ? one : top))
}

const repsIn = (sets: SetRow[]) => sets.reduce((sum, set) => sum + set.reps, 0)
const kilosIn = (sets: SetRow[]) => sets.reduce((sum, set) => sum + toKg(set.weight, set.unit) * set.reps, 0)

/** One point for each day, with the best value. */
function pointsOf(all: Done[], top: (sets: SetRow[]) => number): Point[] {
  const points: Point[] = []
  for (const { day, sets } of all) {
    const last = points.at(-1)
    if (last?.day === day) last.value = Math.max(last.value, top(sets))
    else points.push({ day, value: top(sets) })
  }
  return points
}

/** The longest hold or cardio of an exercise. With easy workouts left out, like all records. */
export function longestTime(data: Data, exerciseId: string): { seconds: number; day: string } | undefined {
  const easy = new Set(data.sessions.filter((one) => one.easy).map((one) => one.id))
  const sets = data.sets.filter((one) => one.exerciseId === exerciseId && !easy.has(one.sessionId)).sort((a, b) => a.at - b.at)
  if (sets.length === 0) return undefined
  const top = best(sets, (one) => one.reps)
  return { seconds: top.reps, day: data.sessions.find((one) => one.id === top.sessionId)!.date }
}

function timedProgress(data: Data, exercise: Exercise, history: Done[]): Progress {
  const { unit } = data.settings
  const gear = gearOf(exercise, data.settings)
  const cardio = exercise.equipment === 'cardio'
  const longest = (sets: SetRow[]) => Math.max(...sets.map((set) => set.reps))
  const all = history.flatMap(({ day, sets }) => sets.map((set) => ({ day, set })))
  const top = best(all, (one) => one.set.reps)
  const last = history.at(-1)!
  const records: RecordLine[] = [
    { name: 'Last time', day: last.day, value: amountsText(last.sets.map((set) => set.reps), exercise.equipment) },
    { name: cardio ? 'Longest time' : 'Longest hold', day: top.day, value: clock(top.set.reps) },
  ]
  if (cardio) {
    const far = all.filter(({ set }) => set.distance)
    if (far.length > 0) {
      const km = (one: (typeof all)[number]) => convertDistance(one.set.distance!, one.set.unit, 'kg')
      const farthest = best(far, km)
      const value = Math.round(convertDistance(farthest.set.distance!, farthest.set.unit, unit) * 100) / 100
      records.push({ name: 'Longest distance', day: farthest.day, value: `${value} ${distanceUnit(unit)}` })
    }
    if (gear.effort !== 'none') {
      const isSpeed = gear.effort === 'speed'
      const fast = best(all, ({ set }) => (isSpeed ? convertDistance(set.weight, set.unit, 'kg') : set.weight))
      const value = showLoad(fast.set.weight, fast.set.unit, unit, gear)
      records.push({ name: isSpeed ? 'Fastest speed' : 'Highest level', day: fast.day, value: isSpeed ? loadText(value, unit, gear) : String(value) })
    }
  } else {
    const session = best(history, (one) => repsIn(one.sets))
    records.push({ name: 'Longest in one session', day: session.day, value: clock(repsIn(session.sets)) })
  }
  return {
    exercise, by: cardio ? 'cardio' : 'hold', unit, records,
    points: pointsOf(history, (sets) => (cardio ? Math.round(longest(sets) / 6) / 10 : longest(sets))),
  }
}

/** The chart and the records of one exercise. */
export function progressOf(data: Data, exerciseId: string): Progress | undefined {
  const history = historyOf(data).get(exerciseId)
  const exercise = data.exercises.find((one) => one.id === exerciseId)
  if (!history || !exercise) return undefined
  const { unit } = data.settings
  if (kindOf(exercise.equipment) !== 'lift') return timedProgress(data, exercise, history)
  // Pull-ups can be done with and without extra weight. The last workout decides what to show.
  const by = history.at(-1)!.sets.some((set) => set.weight > 0) ? 'max' : 'reps'
  const used = history
    .map(({ day, sets }) => ({ day, sets: sets.filter((set) => set.weight > 0 === (by === 'max')) }))
    .filter(({ sets }) => sets.length > 0)
  const all = used.flatMap(({ day, sets }) => sets.map((set) => ({ day, set })))

  const top = (sets: SetRow[]) =>
    by === 'reps'
      ? Math.max(...sets.map((set) => set.reps))
      : Math.round(convert(Math.max(...sets.map(estimatedMax)), 'kg', unit) * 10) / 10
  const points = pointsOf(used, top)

  const weight = (set: SetRow) => weightText(show(set.weight, set.unit, unit), unit, exercise.equipment)
  if (by === 'reps') {
    const set = best(all, (one) => one.set.reps)
    const session = best(used, (one) => repsIn(one.sets))
    return {
      exercise, by, unit, points,
      records: [
        { name: 'Most reps in one set', day: set.day, value: count(set.set.reps, 'rep') },
        { name: 'Most reps in one session', day: session.day, value: count(repsIn(session.sets), 'rep') },
      ],
    }
  }
  const heaviest = best(all, (one) => toKg(one.set.weight, one.set.unit))
  const set = best(all, (one) => estimatedMax(one.set))
  const session = best(used, (one) => kilosIn(one.sets))
  const lifted = Math.round(convert(kilosIn(session.sets), 'kg', unit)).toLocaleString('en-US')
  return {
    exercise, by, unit, points,
    records: [
      { name: 'Heaviest weight', day: heaviest.day, value: weight(heaviest.set) },
      { name: 'Best set', day: set.day, value: `${weight(set.set)} × ${set.set.reps}` },
      { name: 'Most lifted in one session', day: session.day, value: `${lifted} ${unit}` },
    ],
  }
}

/** "80 kg", "8 reps", "45 s" or "20 min" */
export function valueText({ by, unit }: Pick<Progress, 'by' | 'unit'>, value: number): string {
  if (by === 'reps') return count(value, 'rep')
  return `${value} ${{ max: unit, hold: 's', cardio: 'min' }[by]}`
}

/** The title above the chart. */
export const PROGRESS_TITLES: Record<Progress['by'], string> = {
  max: 'Estimated one-rep max', reps: 'Most reps in one set', hold: 'Longest hold', cardio: 'Longest time',
}

/** "Up 16.7 kg since 9 November". With only one day there is nothing to compare. */
export function gainText(progress: Progress, today: string, short = false): string | null {
  const [first] = progress.points
  const last = progress.points.at(-1)!
  if (!first || first === last) return null
  const more = Math.round((last.value - first.value) * 10) / 10
  const since = withYear(dayMonth(first.day, short), first.day, today)
  if (more === 0) return `Same as on ${since}`
  return `${more > 0 ? 'Up' : 'Down'} ${valueText(progress, Math.abs(more))} since ${since}`
}

/** The newest record from a finished workout. */
export function newestRecord(data: Data): { exercise: Exercise; set: SetRow; day: string } | undefined {
  const records = recordsOf(data)
  const finished = new Map(data.sessions.filter((one) => one.finishedAt !== null).map((one) => [one.id, one.date]))
  const set = data.sets
    .filter((one) => records.has(one.id) && finished.has(one.sessionId))
    .reduce<SetRow | undefined>((newest, one) => (newest && newest.at > one.at ? newest : one), undefined)
  const exercise = data.exercises.find((one) => one.id === set?.exerciseId)
  return set && exercise && { exercise, set, day: finished.get(set.sessionId)! }
}

/** The exercise for the small chart on Home: the first one with weight, or else the first one that was logged. */
export function mainProgress(data: Data, exerciseIds: string[]): Progress | undefined {
  const find = (ids: string[]) => {
    const all = ids.flatMap((id) => progressOf(data, id) ?? [])
    return all.find((one) => one.by === 'max') ?? all[0]
  }
  return find(exerciseIds) ?? find(loggedExercises(data).map((one) => one.id))
}

// The chart

/** Sizes of the drawing area. The labels go around it. */
export interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

export interface Chart {
  ticks: { value: number; y: number }[]
  /** The line, in pieces. It has a gap at every easy week. */
  line: string
  /** Over the easy weeks, with dots. */
  dots: string
  strips: { x: number; width: number; label: boolean }[]
  end: { x: number; y: number }
}

const round = (n: number) => Math.round(n * 10) / 10

/** Three round numbers around all the values, like 60, 70 and 80. */
export function ticksFor(values: number[]): [number, number, number] {
  const low = Math.min(...values)
  const high = Math.max(...values)
  for (let size = 1; ; size *= 10) {
    for (const part of [1, 2, 5]) {
      const step = size * part
      const base = Math.floor(low / step) * step
      // A little above the highest number still looks right.
      if (base + 2 * step >= high - step * 0.1) return [base, base + step, base + 2 * step]
    }
  }
}

/** Easy weeks between the first and the last point. */
export const easyBetween = (weeks: EasyWeek[], points: Point[]) =>
  weeks.filter((week) => week.end >= points[0]!.day && week.start <= points.at(-1)!.day)

/** Days are spread out by date, so a long break is a long line. */
export function drawChart(points: Point[], weeks: EasyWeek[], box: Box, ticks?: [number, number, number]): Chart {
  const values = points.map((one) => one.value)
  const [low, , high] = ticks ?? [Math.min(...values), 0, Math.max(...values)]
  const first = points[0]!.day
  const last = points.at(-1)!.day
  const days = daysBetween(first, last)
  const x = (day: string) => round(days === 0 ? box.left : box.left + (daysBetween(first, day) / days) * (box.right - box.left))
  const y = (value: number) =>
    round(high === low ? (box.top + box.bottom) / 2 : box.bottom - ((value - low) / (high - low)) * (box.bottom - box.top))
  const at = (one: Point) => `${x(one.day)} ${y(one.value)}`
  const easy = easyBetween(weeks, points)

  let line = `M${at(points[0]!)}`
  let dots = ''
  points.slice(1).forEach((point, i) => {
    const before = points[i]!
    const passes = easy.some((week) => week.start <= point.day && week.end >= before.day)
    line += `${passes ? 'M' : 'L'}${at(point)}`
    if (passes) dots += `M${at(before)}L${at(point)}`
  })

  // From new to old, so the newest label stays when two are too close.
  let free = Infinity
  const strips = [...easy].sort((a, b) => (a.start < b.start ? 1 : -1)).map((week) => {
    const from = x(week.start < first ? first : week.start)
    const to = x(week.end > last ? last : week.end)
    const middle = (from + to) / 2
    const label = middle + LABEL / 2 < free && middle - LABEL / 2 >= 0
    if (label) free = middle - LABEL / 2 - 6
    return { x: from, width: Math.max(2, round(to - from)), label }
  })
  const end = points.at(-1)!
  return {
    ticks: (ticks ?? []).map((value) => ({ value, y: y(value) })),
    line, dots, strips, end: { x: x(end.day), y: y(end.value) },
  }
}

/** How wide "Easy week" is on the chart. */
const LABEL = 68

// Backup

export const BACKUP_DAYS = 30

export interface BackupAge {
  label: string
  value: string
  /** Time for a new one. */
  old: boolean
}

export function backupAge(data: Data, today: string): BackupAge {
  const { lastExport } = data.settings
  if (!lastExport) {
    const first = data.sessions.reduce<string | null>((day, one) => (day && day < one.date ? day : one.date), null)
    return { label: 'No backup yet', value: 'Back up now', old: first !== null && daysBetween(first, today) >= BACKUP_DAYS }
  }
  const days = Math.max(0, daysBetween(lastExport, today))
  if (days >= BACKUP_DAYS) return { label: `Backup is ${days} days old`, value: 'Back up now', old: true }
  const value = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`
  return { label: 'Last backup', value, old: false }
}
