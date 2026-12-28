import { addDays, dayInWeek, daysBetween, daysFrom } from './dates'
import { easyOn } from './easy'
import { finishedNewestFirst, inOrder, openSession, workoutRows } from './session'
import type { Data, Missed, Schedule, ScheduleKind, Session, Workout } from './types'

const mod = (n: number, size: number) => ((n % size) + size) % size

/** Workouts with at least one exercise, in order. */
export const trainable = (data: Data) =>
  inOrder(data.workouts).filter((workout) => workoutRows(data, workout.id).length > 0)

/**
 * Taking turns: the workout after the last one that was done or skipped. `steps` looks further ahead, or back.
 * With `before`, it is the turn as it was on that day.
 */
export function inTurn(data: Data, steps = 0, before?: string): Workout | undefined {
  const workouts = trainable(data)
  if (workouts.length === 0) return undefined
  const counts = (day: string, id: string | null) =>
    (before === undefined || day < before) && workouts.some((workout) => workout.id === id)
  const done = finishedNewestFirst(data).find((session) => counts(session.date, session.workoutId))
  const skipped = (data.schedule?.missed ?? [])
    .filter((one) => one.answer === 'skip' && counts(one.day, one.workoutId))
    .reduce<Missed | undefined>((last, one) => (last && last.day > one.day ? last : one), undefined)
  const last = skipped && (!done || skipped.day > done.date) ? skipped.workoutId : done?.workoutId
  const index = workouts.findIndex((workout) => workout.id === last)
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

const finished = (data: Data) => data.sessions.filter((session) => session.finishedAt !== null)

const movedTo = (schedule: Schedule, day: string) => schedule.moved.find((one) => one.day === day)

/** What is planned for a day, before looking at workouts that were done early. */
function basePlan(data: Data, today: string, day: string): Workout | undefined {
  const { schedule } = data
  if (!schedule) return undefined
  const find = (id: string | null | undefined) => trainable(data).find((workout) => workout.id === id)
  const moved = find(movedTo(schedule, day)?.workoutId)
  if (moved) return moved
  switch (schedule.kind) {
    case 'fixed':
      return find(schedule.week[dayInWeek(day)])
    case 'cycle':
      return find(schedule.cycle[cycleDay(data, schedule, day)])
    case 'turns': {
      if (!schedule.train[dayInWeek(day)]) return undefined
      if (day < today) return inTurn(data, 0, day)
      const from = trainedOn(data, today) ? addDays(today, 1) : today
      return inTurn(data, trainingDays(schedule.train, from, day))
    }
    case 'any':
      return day === today ? inTurn(data) : undefined
  }
}

/** In a cycle, a workout done early moves the whole cycle forward. A single moved workout does not. */
const movesCycle = (schedule: Schedule, session: Session) =>
  session.covers !== undefined &&
  session.covers > session.date &&
  session.date >= schedule.since &&
  movedTo(schedule, session.covers)?.workoutId !== session.workoutId

/** Which day of the cycle a date is. 0 is day 1. */
export function cycleDay(data: Data, schedule: Schedule, day: string): number {
  const early = finished(data)
    .filter((session) => movesCycle(schedule, session) && session.date < day)
    .reduce((sum, session) => sum + daysBetween(session.date, session.covers!), 0)
  return mod(daysBetween(schedule.cycleStart, day) + early, schedule.cycle.length)
}

/** The workout that was already done for this day, on an earlier day. */
export function doneEarly(data: Data, today: string, day: string): Session | undefined {
  const { schedule } = data
  const workout = basePlan(data, today, day)
  if (!schedule || !workout) return undefined
  const moved = movedTo(schedule, day)
  if (!moved && schedule.kind !== 'fixed') return undefined
  return finished(data).find(
    (session) =>
      session.covers === day &&
      session.date < day &&
      session.workoutId === workout.id &&
      (!moved || session.date >= moved.made),
  )
}

/** The plan for a day. Nothing means rest. */
export function plannedOn(data: Data, today: string, day: string): Workout | undefined {
  return doneEarly(data, today, day) ? undefined : basePlan(data, today, day)
}

const missedCache = new WeakMap<Data, { today: string; missed: Missed[] }>()

/** Planned days in the past without a workout, oldest first. */
export function missedDays(data: Data, today: string): Missed[] {
  const known = missedCache.get(data)
  if (known?.today === today) return known.missed
  const { schedule } = data
  const missed: Missed[] = []
  if (schedule) {
    const free = (day: string) =>
      !trainedOn(data, day) &&
      !finished(data).some((session) => session.covers === day && !movesCycle(schedule, session))
    const old = schedule.missed.filter((one) => one.day < schedule.since && one.day < today)
    missed.push(...old.filter((one) => (one.answer === null || one.answer === 'skip') && free(one.day)))
    if (schedule.kind !== 'any') {
      for (const day of daysFrom(schedule.since, addDays(today, -1))) {
        const workout = free(day) ? plannedOn(data, today, day) : undefined
        const answer = schedule.missed.find((one) => one.day === day)?.answer ?? null
        if (workout && (answer === null || answer === 'skip')) missed.push({ day, workoutId: workout.id, answer })
      }
    }
  }
  missed.sort((a, b) => (a.day < b.day ? -1 : 1))
  missedCache.set(data, { today, missed })
  return missed
}

/** Keeps the missed days before the plan changes. Afterwards they cannot be worked out any more. */
export function withMissed(data: Data, today: string, next: Schedule): Schedule {
  const now = missedDays(data, today)
  const answered = (data.schedule?.missed ?? []).filter((one) => !now.some((other) => other.day === one.day))
  return { ...next, missed: [...answered, ...now] }
}

/** Not longer ago than this. After that it is no use to ask. */
const ASK_DAYS = 6
export const LONG_BREAK = 14

/** Days since the last workout, or null when there is none. */
export function daysOff(data: Data, today: string): number | null {
  const last = finished(data).reduce((latest, session) => (session.date > latest ? session.date : latest), '')
  return last ? daysBetween(last, today) : null
}

export interface MissedQuestion {
  missed: Missed
  workout: Workout
  /** The first day without a workout. Only when today already has one. */
  freeDay?: string
  /** "Move all back a day" is possible. */
  canMove: boolean
}

/** Asks only about the most recent missed workout, and only when nothing was trained since. */
export function askAboutMissed(data: Data, today: string): MissedQuestion | undefined {
  const { schedule } = data
  const off = daysOff(data, today)
  if (!schedule || off === null || off >= LONG_BREAK) return undefined
  const missed = missedDays(data, today).at(-1)
  const workout = trainable(data).find((one) => one.id === missed?.workoutId)
  if (!missed || !workout || missed.answer !== null || missed.day < schedule.since) return undefined
  if (daysBetween(missed.day, today) > ASK_DAYS || daysBetween(missed.day, today) >= off) return undefined
  if (!plannedOn(data, today, today)) return { missed, workout, canMove: false }
  // Taking turns: the missed workout is simply the next one, so it is already planned for today.
  if (schedule.kind === 'turns') return undefined
  const freeDay = daysFrom(addDays(today, 1), addDays(today, 14)).find((day) => !plannedOn(data, today, day))
  return { missed, workout, freeDay, canMove: schedule.kind === 'cycle' || freeDay !== undefined }
}

/** The plan after an answer to "You missed ...". */
export function answerMissed(
  data: Data,
  today: string,
  { missed, workout, freeDay }: MissedQuestion,
  answer: 'skip' | 'later' | 'moved',
): Schedule {
  const schedule = withMissed(data, today, data.schedule!)
  const next: Schedule = {
    ...schedule,
    missed: [...schedule.missed.filter((one) => one.day !== missed.day), { ...missed, answer }],
  }
  const move = (changes: [day: string, workoutId: string][]): Schedule['moved'] => [
    ...schedule.moved.filter((one) => !changes.some(([day]) => day === one.day)),
    ...changes.map(([day, workoutId]) => ({ day, workoutId, made: today })),
  ]
  if (answer === 'later' && freeDay) return { ...next, moved: move([[freeDay, workout.id]]) }
  if (answer !== 'moved') return next
  if (schedule.kind === 'cycle') {
    // Today is for the missed workout. From tomorrow on, the cycle goes on with what was planned for today.
    const now = cycleDay(data, schedule, today)
    return { ...next, cycleStart: addDays(today, 1 - now), since: today, moved: move([[today, workout.id]]) }
  }
  // Fixed days: everything moves one day until the first free day. After that, the normal week goes on.
  const days = daysFrom(today, freeDay ?? today)
  const workouts = [workout.id, ...days.map((day) => plannedOn(data, today, day)?.id)]
  return { ...next, moved: move(days.map((day, i) => [day, workouts[i]!])) }
}

/**
 * Which planned day a workout stands for when it is done on a rest day.
 * The day the app asks about as missed comes first, otherwise its next normal day: done early.
 */
export function coversDay(data: Data, today: string, day: string, workoutId: string | null): string | undefined {
  const { schedule } = data
  if (!schedule || schedule.kind === 'any' || workoutId === null) return undefined
  if (day < schedule.since || basePlan(data, today, day)) return undefined
  const missed = missedDays(data, today).filter((one) => one.day < day).at(-1)
  const trainedSince = finished(data).some((session) => missed && session.date > missed.day && session.date <= day)
  if (missed?.workoutId === workoutId && missed.answer === null && !trainedSince && daysBetween(missed.day, day) <= ASK_DAYS) {
    return missed.day
  }
  // A forgotten workout from the past must not move the cycle of today.
  if (schedule.kind === 'cycle' && day < today) return undefined
  const later = daysFrom(addDays(day, 1), addDays(day, 14))
  const next = later.find((one) => basePlan(data, today, one) && !doneEarly(data, today, one))
  if (schedule.kind === 'fixed') {
    // Each weekday has its own workout, so only the next day of this workout is done.
    return later.slice(0, 7).find((one) => plannedOn(data, today, one)?.id === workoutId)
  }
  // A cycle moves on only when its next workout was done. Taking turns moves on by itself.
  const isNext = next !== undefined && basePlan(data, today, next)?.id === workoutId
  if (!isNext) return undefined
  return schedule.kind === 'cycle' || movedTo(schedule, next) ? next : undefined
}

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
  | { kind: 'start'; workout: Workout; planned?: Workout; missed?: MissedQuestion; daysOff?: number }
  | { kind: 'rest'; next?: Upcoming; missed?: MissedQuestion; early?: Session }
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
  // Choosing a workout is an answer too.
  const missed = chosen ? undefined : askAboutMissed(data, today)
  // An easy week is lighter already.
  const off = easyOn(data, today) ? 0 : (daysOff(data, today) ?? 0)
  if (workout) return { kind: 'start', workout, planned, missed, daysOff: off >= LONG_BREAK ? off : undefined }
  if (trainable(data).length === 0) return { kind: 'empty' }
  return { kind: 'rest', next: upcoming(data, today, 1)[0], missed, early: doneEarly(data, today, today) }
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
    missed: [],
    moved: [],
  }
}

/** For people who already have workouts: nothing changes, the workouts keep taking turns. */
export const keepTakingTurns = (workoutIds: string[], today: string) =>
  makeSchedule({ kind: 'any', days: [0, 2, 4], workoutIds, today })

export function changeKind(schedule: Schedule, kind: ScheduleKind, today: string): Schedule {
  if (kind === schedule.kind) return schedule
  return { ...schedule, kind, since: today, moved: [], cycleStart: kind === 'cycle' ? today : schedule.cycleStart }
}

/** Changes, adds or removes a day of the cycle. Today is day `now` of the cycle, and stays that. */
export function changeCycle(
  schedule: Schedule,
  index: number,
  change: { workoutId: string | null } | 'remove',
  today: string,
  now: number,
): Schedule {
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
  return {
    ...schedule,
    week: schedule.week.map(clear),
    cycle: schedule.cycle.map(clear),
    moved: schedule.moved.filter((one) => one.workoutId !== workoutId),
  }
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
