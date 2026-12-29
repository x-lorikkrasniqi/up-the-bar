import { dayOf } from './dates'
import { keepTakingTurns } from './schedule'
import { inOrder } from './session'
import type {
  Clock, Data, EasyWeek, Exercise, Item, Missed, Moved, Schedule, Session, SetRow, Settings, Supplement, SupplementTick,
  Workout, WorkoutExercise,
} from './types'

export const BACKUP_APP = 'up-the-bar'
/** 2 has the schedule, 3 has cardio, holds and supplements. Files with version 1 and 2 are still fine. */
export const BACKUP_VERSION = 3

export interface Backup extends Data {
  app: typeof BACKUP_APP
  version: number
  exportedAt: string
}

export type BackupProblem = 'not-a-backup' | 'too-new' | 'damaged'

export const makeBackup = (data: Data, now: Date): Backup => ({
  app: BACKUP_APP,
  version: BACKUP_VERSION,
  exportedAt: now.toISOString(),
  settings: data.settings,
  exercises: data.exercises,
  workouts: data.workouts,
  workoutExercises: data.workoutExercises,
  schedule: data.schedule,
  sessions: data.sessions,
  sets: data.sets,
  easyWeeks: data.easyWeeks,
  supplements: data.supplements,
  supplementTicks: data.supplementTicks,
})

type Check = (value: unknown) => boolean
type Shape<T> = { [K in keyof T]-?: Check }

const text: Check = (v) => typeof v === 'string'
const id: Check = (v) => typeof v === 'string' && v !== ''
const flag: Check = (v) => typeof v === 'boolean'
const number: Check = (v) => typeof v === 'number' && Number.isFinite(v)
const amount: Check = (v) => number(v) && (v as number) >= 0
const above: Check = (v) => number(v) && (v as number) > 0
const whole: Check = (v) => Number.isInteger(v) && (v as number) >= 0
const wholeAbove: Check = (v) => whole(v) && v !== 0
const day: Check = (v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v)
const oneOf = (...values: string[]): Check => (v) => values.includes(v as string)
const orNull = (check: Check): Check => (v) => v === null || check(v)
const orMissing = (check: Check): Check => (v) => v === undefined || check(v)
const listOf = (check: Check): Check => (v) => Array.isArray(v) && v.every(check)

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const shaped =
  <T>(shape: Shape<T>): Check =>
  (v) =>
    isObject(v) && Object.entries<Check>(shape).every(([key, check]) => check(v[key]))

const unit = oneOf('kg', 'lb')
const perUnit = (check: Check) => shaped<{ kg: unknown; lb: unknown }>({ kg: check, lb: check })
const plates = listOf(oneOfNumbers(25, 20, 15, 10, 5, 2.5, 1.25, 45, 35))

function oneOfNumbers(...values: number[]): Check {
  return (v) => values.includes(v as number)
}

const settings = shaped<Settings>({
  unit,
  rest: wholeAbove,
  alert: oneOf('sound', 'vibrate', 'off'),
  plates: perUnit(plates),
  lastExport: orNull(day),
  todayChoice: orNull(shaped({ date: day, workoutId: id, at: number })),
  easyReminder: orNull(shaped({ weeks: wholeAbove, since: day })),
  easyHidden: orNull(day),
})

const exercise = shaped<Exercise>({
  id,
  name: text,
  equipment: oneOf('barbell', 'dumbbell', 'machine', 'bodyweight', 'cardio', 'hold'),
  effort: orMissing(oneOf('speed', 'level', 'none')),
  bar: perUnit(above),
  step: perUnit(above),
  low: wholeAbove,
  high: wholeAbove,
  rest: orNull(wholeAbove),
  note: text,
  deleted: flag,
})

const workout = shaped<Workout>({ id, name: text, order: number })

const workoutExercise = shaped<WorkoutExercise>({
  id,
  workoutId: id,
  exerciseId: id,
  order: number,
  sets: wholeAbove,
  low: orNull(wholeAbove),
  high: orNull(wholeAbove),
})

const listOfSize = (min: number, max: number, check: Check): Check => (v) =>
  listOf(check)(v) && (v as unknown[]).length >= min && (v as unknown[]).length <= max

const schedule = shaped<Schedule>({
  id: oneOf('plan'),
  kind: oneOf('fixed', 'turns', 'cycle', 'any'),
  week: listOfSize(7, 7, orNull(id)),
  train: listOfSize(7, 7, flag),
  cycle: listOfSize(1, 14, orNull(id)),
  cycleStart: day,
  goal: wholeAbove,
  since: day,
  missed: listOf(shaped<Missed>({ day, workoutId: id, answer: orNull(oneOf('skip', 'later', 'moved')) })),
  moved: listOf(shaped<Moved>({ day, workoutId: id, made: day })),
})

const item = shaped<Item>({
  id,
  exerciseId: id,
  low: wholeAbove,
  high: wholeAbove,
  base: wholeAbove,
  sets: wholeAbove,
  weight: orNull(amount),
  unit,
  stayed: flag,
  warm: listOf(whole),
  clock: orMissing(shaped<Clock>({ index: whole, startedAt: orNull(number), before: amount })),
  distance: orMissing(above),
})

const session = shaped<Session>({
  id,
  workoutId: orNull(id),
  name: text,
  date: day,
  startedAt: number,
  finishedAt: orNull(number),
  easy: flag,
  covers: orMissing(day),
  back: orMissing(flag),
  items: listOf(item),
  current: text,
  rest: orNull(shaped({ endsAt: number, seconds: wholeAbove })),
})

const setRow = shaped<SetRow>({
  id,
  sessionId: id,
  itemId: id,
  exerciseId: id,
  index: whole,
  weight: amount,
  unit,
  reps: wholeAbove,
  distance: orMissing(above),
  at: number,
})

const easyWeek: Check = (v) =>
  shaped<EasyWeek>({ id, start: day, end: day })(v) && (v as EasyWeek).start <= (v as EasyWeek).end

const supplement = shaped<Supplement>({ id, name: text, time: (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) })
const supplementTick = shaped<SupplementTick>({ id, supplementId: id, day })

/** Checks the whole file before anything is touched. */
export function readBackup(file: string): Backup | BackupProblem {
  let value: unknown
  try {
    value = JSON.parse(file)
  } catch {
    // A backup that was cut off, for example by a download that stopped.
    return file.trimStart().startsWith(`{"app":"${BACKUP_APP}"`) ? 'damaged' : 'not-a-backup'
  }
  if (!isObject(value) || value.app !== BACKUP_APP || !Number.isInteger(value.version)) return 'not-a-backup'
  if ((value.version as number) < 1) return 'damaged'
  if ((value.version as number) > BACKUP_VERSION) return 'too-new'
  const isFirstVersion = value.version === 1
  // The first test version of step 2 had no missed or moved days yet.
  if (isObject(value.schedule)) value.schedule = { missed: [], moved: [], ...value.schedule }
  // Files from before the easy week.
  if (isObject(value.settings)) value.settings = { easyReminder: null, easyHidden: null, ...value.settings }
  value.easyWeeks ??= []
  // Files from before supplements.
  value.supplements ??= []
  value.supplementTicks ??= []
  const complete =
    settings(value.settings) &&
    listOf(exercise)(value.exercises) &&
    listOf(workout)(value.workouts) &&
    listOf(workoutExercise)(value.workoutExercises) &&
    (isFirstVersion || orNull(schedule)(value.schedule)) &&
    listOf(session)(value.sessions) &&
    listOf(setRow)(value.sets) &&
    listOf(easyWeek)(value.easyWeeks) &&
    listOf(supplement)(value.supplements) &&
    listOf(supplementTick)(value.supplementTicks)
  if (!complete) return 'damaged'
  const backup = value as unknown as Backup
  if (isFirstVersion) {
    const ids = inOrder(backup.workouts).map((one) => one.id)
    backup.schedule = ids.length > 0 ? keepTakingTurns(ids, savedOn(backup)) : null
  }
  backup.version = BACKUP_VERSION
  return fitsTogether(backup) ? backup : 'damaged'
}

function savedOn(backup: Backup): string {
  const time = Date.parse(backup.exportedAt)
  return dayOf(Number.isNaN(time) ? 0 : time)
}

/** Every row must have its own id, and must point to rows that are in the file. */
function fitsTogether(backup: Backup): boolean {
  const tables = [
    backup.exercises, backup.workouts, backup.workoutExercises, backup.sessions, backup.sets, backup.easyWeeks,
    backup.supplements, backup.supplementTicks,
  ]
  if (tables.some((rows) => new Set(rows.map((row) => row.id)).size !== rows.length)) return false
  const exercises = new Set(backup.exercises.map((row) => row.id))
  const workouts = new Set(backup.workouts.map((row) => row.id))
  const items = new Map(
    backup.sessions.flatMap((one) => one.items.map((i) => [i.id, `${one.id} ${i.exerciseId}`] as const)),
  )
  const planned = [...(backup.schedule?.week ?? []), ...(backup.schedule?.cycle ?? [])]
  return (
    planned.every((workoutId) => workoutId === null || workouts.has(workoutId)) &&
    backup.workoutExercises.every((row) => workouts.has(row.workoutId) && exercises.has(row.exerciseId)) &&
    backup.sessions.every((one) => one.items.every((i) => exercises.has(i.exerciseId) && i.low <= i.high)) &&
    backup.sessions.filter((one) => one.finishedAt === null).length <= 1 &&
    backup.sessions.every((one) => one.finishedAt !== null || one.items.some((i) => i.id === one.current)) &&
    backup.sets.every((set) => items.get(set.itemId) === `${set.sessionId} ${set.exerciseId}`)
  )
}
