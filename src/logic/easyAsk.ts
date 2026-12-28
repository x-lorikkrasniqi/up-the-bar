import { addDays, daysBetween } from './dates'
import { easyOn, easyPlanned } from './easy'
import { trainable } from './schedule'
import { planItems, viewItem } from './session'
import type { Data } from './types'

const STUCK_EXERCISES = 3
const BREAK_DAYS = 7
const LOOK_BACK_DAYS = 14
const PAUSE_DAYS = 28
const HIDE_DAYS = 7

export type EasyQuestion =
  /** Names of the exercises that are stuck. */
  | { why: 'stuck'; names: string[] }
  | { why: 'reminder'; weeks: number }

/** Exercises of the plan that are stuck, each one once. */
export function stuckExercises(data: Data): string[] {
  const names = trainable(data).flatMap((workout) =>
    planItems(data, workout.id)
      .map((item) => viewItem(data, item, workout.id))
      .filter((view) => view.stuck)
      .map((view) => view.exercise.name),
  )
  return [...new Set(names)]
}

/** 7 days or more between two workouts, or since the last one, that ended in the last 14 days. */
function hadBreak(data: Data, today: string): boolean {
  const days = data.sessions.filter((one) => one.finishedAt !== null && one.date <= today).map((one) => one.date)
  const all = [...days, today].sort()
  return all.some(
    (day, i) => i > 0 && day > addDays(today, -LOOK_BACK_DAYS) && daysBetween(all[i - 1]!, day) >= BREAK_DAYS,
  )
}

/** The last day of the last easy week. An easy workout counts too, when its week was ended on the first day. */
function lastEasyDay(data: Data): string | null {
  const days = [
    ...data.easyWeeks.map((week) => week.end),
    ...data.sessions.filter((session) => session.easy).map((session) => session.date),
  ]
  return days.length > 0 ? days.reduce((a, b) => (a > b ? a : b)) : null
}

/** "Time for an easy week?" on Home. */
export function askAboutEasy(data: Data, today: string): EasyQuestion | undefined {
  const { easyHidden, easyReminder } = data.settings
  if (easyOn(data, today) || easyPlanned(data, today)) return undefined
  const hidden = easyHidden ? daysBetween(easyHidden, today) : -1
  if (hidden >= 0 && hidden < HIDE_DAYS) return undefined

  const last = lastEasyDay(data)
  if ((!last || daysBetween(last, today) >= PAUSE_DAYS) && !hadBreak(data, today)) {
    const names = stuckExercises(data)
    if (names.length >= STUCK_EXERCISES) return { why: 'stuck', names }
  }
  if (easyReminder) {
    const from = last && last > easyReminder.since ? last : easyReminder.since
    if (daysBetween(from, today) >= easyReminder.weeks * 7) return { why: 'reminder', weeks: easyReminder.weeks }
  }
  return undefined
}

export interface EasyTable {
  lifts: { id: string; name: string; normal: number; easy: number }[]
  /** Fewest and most sets. The same number twice when every exercise has as many. Null without exercises. */
  sets: { normal: [number, number]; easy: [number, number] } | null
}

/** What an easy week changes: a few exercises of the plan with less weight, and the sets. */
export function easyTable(data: Data, count = 3): EasyTable {
  const views = trainable(data).flatMap((workout) =>
    planItems(data, workout.id, true).map((item) => ({ item, view: viewItem(data, item, workout.id, undefined, true) })),
  )
  const lifts = new Map<string, EasyTable['lifts'][number]>()
  for (const { view } of views) {
    const { id, name } = view.exercise
    if (!view.normal || view.normal.weight <= view.weight || lifts.has(id) || lifts.size === count) continue
    lifts.set(id, { id, name, normal: view.normal.weight, easy: view.weight })
  }
  const range = (all: number[]): [number, number] => [Math.min(...all), Math.max(...all)]
  return {
    lifts: [...lifts.values()],
    sets: views.length === 0 ? null : {
      normal: range(views.map(({ view, item }) => view.normal?.sets ?? item.base)),
      easy: range(views.map(({ item }) => item.sets)),
    },
  }
}
