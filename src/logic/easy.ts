import { addDays, dayInWeek } from './dates'
import { openSession, setsFor } from './session'
import type { Data, EasyWeek, Session } from './types'

export const EASY_DAYS = 7

/** The easy week that a day is in. */
export const easyOn = (data: Data, day: string) => data.easyWeeks.find((week) => week.start <= day && day <= week.end)

/** An easy week that is planned, but has not started. */
export const easyPlanned = (data: Data, today: string) => data.easyWeeks.find((week) => week.start > today)

/** The Monday after today, also when today is a Monday. */
export const nextMonday = (today: string) => addDays(today, 7 - dayInWeek(today))

/** Adds an easy week. When one is going on or planned, nothing changes: there is only one at a time. */
export function addEasyWeek(weeks: EasyWeek[], id: string, start: string, today: string): EasyWeek[] {
  if (weeks.some((week) => week.end >= today)) return weeks
  return [...weeks, { id, start, end: addDays(start, EASY_DAYS - 1) }]
}

/** "End it" and "Cancel". Today is normal again. The days before today stay easy. */
export function endEasyWeek(weeks: EasyWeek[], today: string): EasyWeek[] {
  return weeks.flatMap((week) => {
    if (week.end < today) return [week]
    return week.start < today ? [{ ...week, end: addDays(today, -1) }] : []
  })
}

/**
 * An open workout without a set follows the easy week when that starts or ends.
 * As soon as there is a set, the workout stays what it was.
 */
export function matchEasy(data: Data): { id: string; change: Partial<Session> } | null {
  const open = openSession(data)
  if (!open || data.sets.some((set) => set.sessionId === open.id)) return null
  const easy = easyOn(data, open.date) !== undefined
  if (easy === open.easy) return null
  const items = open.items.map((item) => ({
    ...item, sets: setsFor(data, item.exerciseId, open.workoutId, item.base, easy), weight: null, stayed: false, warm: [],
  }))
  return { id: open.id, change: { easy, back: false, items } }
}

/** Days that only have easy workouts. */
export function easyDays(data: Data): Set<string> {
  const done = data.sessions.filter((session) => session.finishedAt !== null)
  const normal = new Set(done.filter((session) => !session.easy).map((session) => session.date))
  return new Set(done.map((session) => session.date).filter((day) => !normal.has(day)))
}
