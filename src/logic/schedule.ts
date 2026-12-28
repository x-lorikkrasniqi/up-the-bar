import { addDays, dayInWeek, daysBetween } from './dates'
import { finishedNewestFirst, inOrder, openSession, workoutRows } from './session'
import type { Data, Schedule, ScheduleKind, Session, Workout } from './types'

const mod = (n: number, size: number) => ((n % size) + size) % size

/** Workouts with at least one exercise, in order. */
export const trainable = (data: Data) =>
  inOrder(data.workouts).filter((workout) => workoutRows(data, workout.id).length > 0)

/** Taking turns: the workout after the last one that was done. `steps` looks further ahead, or back. */
export function inTurn(data: Data, steps = 0): Workout | undefined {
  const workouts = trainable(data)
  if (workouts.length === 0) return undefined
  const last = finishedNewestFirst(data).find((session) => workouts.some((w) => w.id === session.workoutId))
  const index = workouts.findIndex((workout) => workout.id === last?.workoutId)
  return workouts[mod(index + 1 + steps, workouts.length)]
}

/** A workout done today counts for today's plan, whichever workout it was. */
const trainedOn = (data: Data, day: string) =>
  data.sessions.some((session) => session.finishedAt !== null && session.date === day)

/** How many training days there are from one day up to another, without the last one. */
function trainingDays(train: boolean[], from: string, to: string): number {
  const days = daysBetween(from, to)
  return Array.from({ length: Math.max(0, days) }, (_, i) => train[mod(dayInWeek(from) + i, 7)]).filter(Boolean).length
}

/** The plan for today or a later day. Nothing means rest. */
export function plannedOn(data: Data, today: string, day: string): Workout | undefined {
  const { schedule } = data
  if (!schedule) return undefined
  const find = (id: string | null | undefined) => trainable(data).find((workout) => workout.id === id)
  switch (schedule.kind) {
    case 'fixed':
      return find(schedule.week[dayInWeek(day)])
    case 'cycle':
      return find(schedule.cycle[cycleDay(schedule, day)])
    case 'turns': {
      if (!schedule.train[dayInWeek(day)]) return undefined
      const from = trainedOn(data, today) ? addDays(today, 1) : today
      return inTurn(data, trainingDays(schedule.train, from, day))
    }
    case 'any':
      return day === today ? inTurn(data) : undefined
  }
}

/** Which day of the cycle a date is. 0 is day 1. */
export const cycleDay = (schedule: Schedule, day: string) =>
  mod(daysBetween(schedule.cycleStart, day), schedule.cycle.length)

export interface Upcoming {
  /** Null for "any day". */
  day: string | null
  workout: Workout
}

/** The next workouts after today. */
export function upcoming(data: Data, today: string, count: number): Upcoming[] {
  if (data.schedule?.kind === 'any') {
    const workout = inTurn(data)
    return workout ? [{ day: null, workout }] : []
  }
  const found: Upcoming[] = []
  // A cycle has at most 14 days, so 60 days is always enough.
  for (let i = 1; i <= 60 && found.length < count; i++) {
    const day = addDays(today, i)
    const workout = plannedOn(data, today, day)
    if (workout) found.push({ day, workout })
  }
  return found
}

export type Home =
  | { kind: 'open'; session: Session }
  | { kind: 'done'; session: Session }
  /** `planned` is missing when today is a rest day. */
  | { kind: 'start'; workout: Workout; planned?: Workout }
  | { kind: 'rest'; next?: Upcoming }
  | { kind: 'empty' }

/** What Home shows today. */
export function homeToday(data: Data, today: string): Home {
  const open = openSession(data)
  if (open) return { kind: 'open', session: open }
  const done = finishedNewestFirst(data).find((session) => session.date === today)
  const choice = data.settings.todayChoice
  // A choice made after the last workout means: train again today.
  const chosen =
    choice?.date === today && (!done || choice.at > done.finishedAt!)
      ? trainable(data).find((workout) => workout.id === choice.workoutId)
      : undefined
  if (done && !chosen) return { kind: 'done', session: done }
  const planned = plannedOn(data, today, today)
  const workout = chosen ?? planned
  if (workout) return { kind: 'start', workout, planned }
  if (trainable(data).length === 0) return { kind: 'empty' }
  return { kind: 'rest', next: upcoming(data, today, 1)[0] }
}

/** Taking turns: the workout for each day of this week and the next one. */
export function turnsThisWeek(data: Data, today: string): (Workout | undefined)[] {
  const { schedule } = data
  if (!schedule) return []
  const from = trainedOn(data, today) ? addDays(today, 1) : today
  const monday = addDays(today, -dayInWeek(today))
  return Array.from({ length: 14 }, (_, i) => {
    const day = addDays(monday, i)
    if (!schedule.train[i % 7]) return undefined
    const ahead = daysBetween(from, day) >= 0
    return inTurn(data, ahead ? trainingDays(schedule.train, from, day) : -trainingDays(schedule.train, day, from))
  })
}

export interface NewSchedule {
  kind: ScheduleKind
  /** Training days, 0 for Monday. */
  days: number[]
  workoutIds: string[]
  today: string
}

/** A new schedule. The kinds that were not chosen get a sensible start too. */
export function makeSchedule({ kind, days, workoutIds, today }: NewSchedule): Schedule {
  const train = Array.from({ length: 7 }, (_, i) => days.includes(i))
  let turn = 0
  return {
    id: 'plan',
    kind,
    week: train.map((on) => (on ? (workoutIds[turn++ % workoutIds.length] ?? null) : null)),
    train,
    cycle: [...workoutIds, null],
    cycleStart: today,
    goal: Math.min(7, Math.max(1, days.length)),
    since: today,
  }
}

/** For people who already have workouts: nothing changes, the workouts keep taking turns. */
export const keepTakingTurns = (workoutIds: string[], today: string) =>
  makeSchedule({ kind: 'any', days: [0, 2, 4], workoutIds, today })

export function changeKind(schedule: Schedule, kind: ScheduleKind, today: string): Schedule {
  if (kind === schedule.kind) return schedule
  return { ...schedule, kind, since: today, cycleStart: kind === 'cycle' ? today : schedule.cycleStart }
}

/** Changes, adds or removes a day of the cycle. Today stays on the same day of the cycle. */
export function changeCycle(
  schedule: Schedule,
  index: number,
  change: { workoutId: string | null } | 'remove',
  today: string,
): Schedule {
  let now = cycleDay(schedule, today)
  const cycle = [...schedule.cycle]
  if (change === 'remove') {
    cycle.splice(index, 1)
    if (index < now) now--
    now = Math.min(now, cycle.length - 1)
  } else {
    cycle[index] = change.workoutId
  }
  return { ...schedule, cycle, cycleStart: addDays(today, -now), since: today }
}

/** A deleted workout becomes a rest day. */
export function withoutWorkout(schedule: Schedule, workoutId: string): Schedule {
  const clear = (id: string | null) => (id === workoutId ? null : id)
  return { ...schedule, week: schedule.week.map(clear), cycle: schedule.cycle.map(clear) }
}

/** Names that fit in a small box: "Full A" and "Full B", "Push", "Delts". */
export function shortNames(workouts: Workout[]): Map<string, string> {
  const inBrackets = (name: string) => /\((\p{L})(.*)\)/u.exec(name)
  const first = (name: string) => name.trim().split(/\s+/)[0] ?? ''
  return new Map(
    workouts.map(({ id, name }) => {
      const nick = inBrackets(name)
      if (nick) return [id, nick[1]!.toUpperCase() + nick[2]!]
      const words = name.trim().split(/\s+/)
      const same = workouts.filter((other) => first(other.name).toLowerCase() === words[0]!.toLowerCase())
      if (words.length === 1 || same.length === 1) return [id, words[0]!]
      return [id, `${words[0]!.slice(0, 4)} ${words.at(-1)!.charAt(0).toUpperCase()}`]
    }),
  )
}
