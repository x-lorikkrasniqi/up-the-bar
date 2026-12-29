import { dayOf, noonOf } from '../logic/dates'
import { addEasyWeek, easyOn, endEasyWeek, matchEasy } from '../logic/easy'
import { LIBRARY } from '../logic/library'
import { startPlan, type Plan } from '../logic/plans'
import {
  answerMissed, coversDay, withMissed, withoutWorkout, type MissedQuestion,
} from '../logic/schedule'
import {
  hasSetsLeft, moveLater, newItem, openSession, planItems, type PastSet,
} from '../logic/session'
import { tickId } from '../logic/supplements'
import { GET_READY, kindOf } from '../logic/timed'
import type {
  Clock, Data, EasyWeek, Exercise, Item, Rest, Schedule, ScheduleKind, Session, SetRow, Settings, Supplement, Unit,
  WorkoutExercise,
} from '../logic/types'
import { db } from './db'
import { readAll, refresh } from './store'

/** Works without https too, unlike `crypto.randomUUID`. */
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('')

export async function saveSettings(change: Partial<Settings>) {
  await db.settings.bulkPut(Object.entries(change).map(([key, value]) => ({ key, value })))
}

export async function chooseToday(workoutId: string) {
  const at = Date.now()
  await saveSettings({ todayChoice: { date: dayOf(at), workoutId, at } })
}

// Sessions

async function write(work: () => Promise<void>) {
  await db.transaction('rw', db.tables, work)
  await refresh()
}

function build(workoutId: string | null, name: string, items: Omit<Item, 'id'>[], easy: boolean, exerciseId?: string): Session {
  const now = Date.now()
  const all = items.map((item) => ({ ...item, id: newId() }))
  return {
    id: newId(),
    workoutId,
    name,
    date: dayOf(now),
    startedAt: now,
    finishedAt: null,
    easy,
    items: all,
    current: (all.find((item) => item.exerciseId === exerciseId) ?? all[0])!.id,
    rest: null,
  }
}

/** Ask the phone not to clear the workouts when it needs space. */
export function keepStorage() {
  void navigator.storage?.persist?.().catch(() => false)
}

/** Starts a workout from the plan. When one is already open, that one stays. `back` starts lighter after a break. */
export async function startWorkout(workoutId: string, exerciseId?: string, back = false) {
  keepStorage()
  await write(async () => {
    const data = await readAll()
    const workout = data.workouts.find((one) => one.id === workoutId)
    const easy = easyOn(data, dayOf(Date.now())) !== undefined
    const items = planItems(data, workoutId, easy)
    if (openSession(data) || !workout || items.length === 0) return
    const session = build(workoutId, workout.name, items, easy, exerciseId)
    const covers = coversDay(data, session.date, session.date, workoutId)
    await db.sessions.add({ ...session, ...(covers && { covers }), ...(back && !easy && { back }) })
  })
}

export async function startEmptyWorkout(exerciseIds: string[]) {
  keepStorage()
  await write(async () => {
    await ensureExercises(exerciseIds)
    const data = await readAll()
    const easy = easyOn(data, dayOf(Date.now())) !== undefined
    const items = itemsFor(data, exerciseIds, null, easy)
    if (!openSession(data) && items.length > 0) await db.sessions.add(build(null, 'Empty workout', items, easy))
  })
}

function itemsFor(data: Data, exerciseIds: string[], workoutId: string | null, easy: boolean) {
  return exerciseIds.flatMap((id) => {
    const exercise = data.exercises.find((one) => one.id === id)
    return exercise ? [newItem(data, exercise, workoutId, 3, exercise, easy)] : []
  })
}

export async function addToSession(exerciseIds: string[]) {
  await write(async () => {
    await ensureExercises(exerciseIds)
    const data = await readAll()
    const session = openSession(data)
    if (!session) return
    const fresh = itemsFor(data, exerciseIds, session.workoutId, session.easy)
      .filter((item) => !session.items.some((old) => old.exerciseId === item.exerciseId))
      .map((item) => ({ ...item, id: newId() }))
    if (fresh.length === 0) return
    await db.sessions.update(session.id, { items: [...session.items, ...fresh], current: fresh[0]!.id })
  })
}

/** Only today. Sets that are already saved stay under the old exercise. */
export async function swapExercise(exerciseId: string) {
  await write(async () => {
    await ensureExercises([exerciseId])
    const data = await readAll()
    const session = openSession(data)
    const exercise = data.exercises.find((one) => one.id === exerciseId)
    const index = session?.items.findIndex((item) => item.id === session.current) ?? -1
    if (!session || !exercise || index < 0) return
    if (session.items.some((item) => item.exerciseId === exerciseId)) return
    const old = session.items[index]!
    const done = data.sets.filter((set) => set.itemId === old.id).length
    // Cardio is one set, which says nothing about how many sets of a lift to do.
    const wasCardio = data.exercises.find((one) => one.id === old.exerciseId)?.equipment === 'cardio'
    const base = wasCardio ? 3 : old.base
    const item = { ...newItem(data, exercise, session.workoutId, base, exercise, session.easy), id: newId() }
    const items = [...session.items]
    if (done > 0) items.splice(index, 1, { ...old, sets: done }, item)
    else items.splice(index, 1, item)
    await db.sessions.update(session.id, { items, current: item.id })
  })
}

export async function openItem(sessionId: string, itemId: string) {
  await db.sessions.update(sessionId, { current: itemId })
  await refresh()
}

export async function doItLater() {
  await write(async () => {
    const data = await readAll()
    const session = openSession(data)
    const moved = session && moveLater(data, session)
    if (moved) await db.sessions.update(session.id, moved)
  })
}

export async function changeItem(sessionId: string, itemId: string, change: Partial<Item>) {
  await db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(sessionId)
    if (!session) return
    const items = session.items.map((item) => (item.id === itemId ? { ...item, ...change } : item))
    await db.sessions.update(sessionId, { items })
  })
}

export async function setRest(sessionId: string, rest: Rest | null) {
  await db.sessions.update(sessionId, { rest })
}

/** Starts, pauses or goes on with a clock. The rest is over then. */
export async function setClock(sessionId: string, itemId: string, clock: Clock | undefined) {
  await db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(sessionId)
    if (!session) return
    const items = session.items.map((item) => (item.id === itemId ? { ...item, clock } : item))
    await db.sessions.update(sessionId, { items, ...(clock && { rest: null }) })
  })
}

/** A hold starts after the time to get ready. */
export const startHold = (sessionId: string, itemId: string, index: number) =>
  setClock(sessionId, itemId, { index, startedAt: Date.now() + GET_READY * 1000, before: 0 })

/** What is needed to take back the last tap. */
export interface Undo {
  set: SetRow
  old: SetRow | undefined
  item: Item
  rest: Rest | null
  /** Cardio goes on where it was. */
  clock?: Clock
}

/** Saves one set at once. Saving the same set twice only replaces it. */
export async function saveSet(
  session: Session,
  item: Item,
  values: { index: number; weight: number; unit: Unit; reps: number; distance?: number },
  /** 0 means no rest, like after cardio. */
  restSeconds: number,
  keepClock = false,
): Promise<Undo | null> {
  return db.transaction('rw', db.sessions, db.sets, async () => {
    const id = `${item.id}:${values.index}`
    const [now, old] = await Promise.all([db.sessions.get(session.id), db.sets.get(id)])
    const savedItem = now?.items.find((one) => one.id === item.id)
    if (!now || !savedItem || now.finishedAt !== null) return null
    const at = Date.now()
    const set: SetRow = {
      id, sessionId: now.id, itemId: item.id, exerciseId: item.exerciseId, ...values, at: old?.at ?? at,
    }
    await db.sets.put(set)
    if (!old) {
      const sets = await db.sets.where('sessionId').equals(now.id).toArray()
      const items = now.items.map((one) =>
        one.id === item.id ? { ...one, weight: values.weight, unit: values.unit, clock: undefined } : one,
      )
      const rest = restSeconds > 0 && hasSetsLeft(now.items, sets) ? { endsAt: at + restSeconds * 1000, seconds: restSeconds } : null
      await db.sessions.update(now.id, { items, rest })
    } else if (savedItem.clock) {
      const items = now.items.map((one) => (one.id === item.id ? { ...one, clock: undefined } : one))
      await db.sessions.update(now.id, { items })
    }
    return { set, old, item: savedItem, rest: now.rest, ...(keepClock && { clock: savedItem.clock }) }
  })
}

export async function undoSet({ set, old, item, rest, clock }: Undo) {
  await db.transaction('rw', db.sessions, db.sets, async () => {
    if (old) await db.sets.put(old)
    else await db.sets.delete(set.id)
    const session = await db.sessions.get(set.sessionId)
    if (!session || old) return
    const items = session.items.map((one) =>
      one.id === item.id ? { ...one, weight: item.weight, unit: item.unit, clock } : one,
    )
    await db.sessions.update(session.id, { items, rest })
  })
}

/** Returns false when nothing was logged. Then there is nothing to keep. */
export async function finishWorkout(sessionId: string): Promise<boolean> {
  const kept = await db.transaction('rw', db.sessions, db.sets, async () => {
    const count = await db.sets.where('sessionId').equals(sessionId).count()
    if (count > 0) await db.sessions.update(sessionId, { finishedAt: Date.now(), rest: null })
    else await db.sessions.delete(sessionId)
    return count > 0
  })
  await refresh()
  return kept
}

// Exercises and workouts

/** Exercises from the list are saved when they are first used. Deleted ones come back with their history. */
export async function ensureExercises(ids: string[]) {
  await db.transaction('rw', db.exercises, async () => {
    for (const id of ids) {
      const saved = await db.exercises.get(id)
      const entry = LIBRARY.find((one) => one.exercise.id === id)
      if (saved?.deleted) await db.exercises.update(id, { deleted: false })
      else if (!saved && entry) await db.exercises.add(entry.exercise)
    }
  })
}

export async function saveExercise(exercise: Exercise) {
  await db.transaction('rw', db.exercises, db.workoutExercises, async () => {
    const old = await db.exercises.get(exercise.id)
    await db.exercises.put(exercise)
    // 8 to 12 reps make no sense as minutes. This is only possible before the exercise was used.
    if (!old || kindOf(old.equipment) === kindOf(exercise.equipment)) return
    const sets = exercise.equipment === 'cardio' ? 1 : 3
    await db.workoutExercises.where('exerciseId').equals(exercise.id).modify({ low: null, high: null, sets })
  })
}

export async function saveNote(exerciseId: string, note: string) {
  await db.exercises.update(exerciseId, { note })
}

/** It leaves the workouts. Old sessions keep it. */
export async function deleteExercise(id: string) {
  await db.transaction('rw', db.exercises, db.workoutExercises, async () => {
    await db.workoutExercises.where('exerciseId').equals(id).delete()
    await db.exercises.update(id, { deleted: true })
  })
}

/** Saves a new or changed workout. During the setup, the first own workout also brings the schedule. */
export async function saveWorkout(id: string, name: string, rows: WorkoutExercise[], schedule?: Schedule) {
  await write(async () => {
    await ensureExercises(rows.map((row) => row.exerciseId))
    const others = await db.workouts.toArray()
    const order = others.find((one) => one.id === id)?.order ?? Math.max(-1, ...others.map((one) => one.order)) + 1
    await db.workouts.put({ id, name, order })
    await db.workoutExercises.where('workoutId').equals(id).delete()
    await db.workoutExercises.bulkAdd(rows.map((row, i) => ({ ...row, workoutId: id, order: i })))
    if (schedule) await db.schedule.put(schedule)
  })
}

/** It leaves the plan. The sessions that were done stay. */
export async function deleteWorkout(id: string) {
  await write(async () => {
    const data = await readAll()
    if (data.schedule) {
      const schedule = withMissed(data, dayOf(Date.now()), data.schedule)
      await db.schedule.put(withoutWorkout(schedule, id))
    }
    await db.workouts.delete(id)
    await db.workoutExercises.where('workoutId').equals(id).delete()
  })
}

/** Remembers which days were missed under the old plan before it changes. */
export async function saveSchedule(schedule: Schedule) {
  await write(async () => {
    await db.schedule.put(withMissed(await readAll(), dayOf(Date.now()), schedule))
  })
}

export async function saveMissedAnswer(question: MissedQuestion, answer: 'skip' | 'later' | 'moved') {
  await write(async () => {
    const data = await readAll()
    if (data.schedule) await db.schedule.put(answerMissed(data, dayOf(Date.now()), question, answer))
  })
}

// Easy week

async function changeEasyWeeks(change: (weeks: EasyWeek[], today: string) => EasyWeek[]) {
  await write(async () => {
    const weeks = change((await readAll()).easyWeeks, dayOf(Date.now()))
    await db.easyWeeks.clear()
    await db.easyWeeks.bulkAdd(weeks)
    const open = matchEasy(await readAll())
    if (open) await db.sessions.update(open.id, open.change)
  })
}

/** From today or from a later day. */
export const startEasyWeek = (start: string) => changeEasyWeeks((weeks, today) => addEasyWeek(weeks, newId(), start, today))

/** Ends it early, or cancels the planned one. */
export const stopEasyWeek = () => changeEasyWeeks(endEasyWeek)

export const hideEasyQuestion = () => saveSettings({ easyHidden: dayOf(Date.now()) })

export const remindEasyWeek = (weeks: number | null) =>
  saveSettings({ easyReminder: weeks === null ? null : { weeks, since: dayOf(Date.now()) } })

// Old workouts

interface PastItem {
  itemId: string
  exerciseId: string
  sets: PastSet[]
}

const rowsOf = (sessionId: string, items: PastItem[], startedAt: number): SetRow[] => {
  let last = Math.max(startedAt, ...items.flatMap((item) => item.sets.map((set) => set.at ?? 0)))
  return items.flatMap(({ itemId, exerciseId, sets }) =>
    sets.map(({ weight, unit, reps, distance, at }, index) => ({
      id: `${itemId}:${index}`, sessionId, itemId, exerciseId, index, weight, unit, reps, at: at ?? ++last,
      ...(distance && { distance }),
    })),
  )
}

/** Saves the sets of an old workout. Goals and records follow by themselves. */
export async function savePastSets(sessionId: string, items: PastItem[]) {
  await write(async () => {
    const session = await db.sessions.get(sessionId)
    if (!session) return
    await db.sets.where('sessionId').equals(sessionId).delete()
    await db.sets.bulkAdd(rowsOf(sessionId, items, session.startedAt))
  })
}

/** Adds a workout that was forgotten. The time is noon, and start and end are the same: nobody knows them. */
export async function addPastWorkout(workoutId: string, day: string, items: { item: Omit<Item, 'id'>; done: PastSet[] }[]) {
  await write(async () => {
    const data = await readAll()
    const workout = data.workouts.find((one) => one.id === workoutId)
    if (!workout) return
    const id = newId()
    const at = noonOf(day)
    const all = items.map(({ item, done }) => ({ item: { ...item, id: newId() }, done }))
    const covers = coversDay(data, dayOf(Date.now()), day, workoutId)
    await db.sessions.add({
      id, workoutId, name: workout.name, date: day, startedAt: at, finishedAt: at,
      easy: easyOn(data, day) !== undefined,
      items: all.map(({ item }) => item), current: all[0]!.item.id, rest: null, ...(covers && { covers }),
    })
    const past = all.map(({ item, done }) => ({ itemId: item.id, exerciseId: item.exerciseId, sets: done }))
    await db.sets.bulkAdd(rowsOf(id, past, at))
  })
}

export async function deleteSession(id: string) {
  await write(async () => {
    await db.sets.where('sessionId').equals(id).delete()
    await db.sessions.delete(id)
  })
}

// Supplements

export async function saveSupplement(supplement: Supplement) {
  await db.supplements.put(supplement)
}

export async function removeSupplement(id: string) {
  await db.transaction('rw', db.supplements, db.supplementTicks, async () => {
    await db.supplementTicks.where('supplementId').equals(id).delete()
    await db.supplements.delete(id)
  })
}

export async function setTaken(supplementId: string, day: string, taken: boolean) {
  const id = tickId(supplementId, day)
  if (taken) await db.supplementTicks.put({ id, supplementId, day })
  else await db.supplementTicks.delete(id)
}

/** The end of the setup with a ready-made plan. */
export async function beginPlan(plan: Plan, kind: ScheduleKind, days: number[], unit: Unit) {
  keepStorage()
  await write(async () => {
    const start = startPlan(plan, kind, days, dayOf(Date.now()))
    await saveSettings({ unit })
    await db.exercises.bulkPut(start.exercises)
    await db.workouts.bulkPut(start.workouts)
    await db.workoutExercises.bulkPut(start.workoutExercises)
    await db.schedule.put(start.schedule)
  })
}
