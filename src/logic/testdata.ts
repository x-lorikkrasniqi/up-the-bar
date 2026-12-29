import { LIBRARY } from './library'
import { PLATES } from './plates'
import { makeSchedule } from './schedule'
import type { Data, Item, Session, SetRow, Settings, Unit } from './types'
import type { Gear } from './weights'

export const settings: Settings = {
  unit: 'kg',
  rest: 120,
  alert: 'sound',
  plates: { kg: [...PLATES.kg], lb: [...PLATES.lb] },
  lastExport: null,
  todayChoice: null,
  easyReminder: null,
  easyHidden: null,
}

export const barbell: Gear = { equipment: 'barbell', bar: 20, step: 2.5, plates: PLATES.kg }
export const dumbbell: Gear = { equipment: 'dumbbell', bar: 20, step: 2.5, plates: PLATES.kg }
export const bodyweight: Gear = { equipment: 'bodyweight', bar: 20, step: 2.5, plates: PLATES.kg }

/** Two workouts: A with bench press and pull-ups, B with bench press and squat. */
export function plan(): Data {
  const row = (workoutId: string, exerciseId: string, order: number) => ({
    id: `${workoutId}:${exerciseId}`, workoutId, exerciseId, order, sets: 3, low: null, high: null,
  })
  return {
    settings,
    exercises: LIBRARY.map((entry) => entry.exercise),
    workouts: [{ id: 'a', name: 'Full body A', order: 0 }, { id: 'b', name: 'Full body B', order: 1 }],
    workoutExercises: [row('a', 'bench-press', 0), row('a', 'pull-ups', 1), row('b', 'bench-press', 0), row('b', 'squat', 1)],
    schedule: makeSchedule({ kind: 'any', days: [0, 2, 4], workoutIds: ['a', 'b'], today: '2026-12-01' }),
    sessions: [],
    sets: [],
    easyWeeks: [],
    supplements: [],
    supplementTicks: [],
  }
}

type Log = Record<string, { weight: number; reps: number[]; unit?: Unit; base?: number; stayed?: boolean }>

/** Adds a finished workout on a day in December 2026. */
export function train(data: Data, day: number, workoutId: string | null, log: Log, change: Partial<Session> = {}): Data {
  const id = `s${day}`
  const startedAt = new Date(2026, 11, day, 18).getTime()
  const items = Object.entries(log).map(([exerciseId, one]): Item => ({
    id: `${id}-${exerciseId}`, exerciseId, low: 8, high: 12, base: one.base ?? 3, sets: Math.max(3, one.reps.length),
    weight: null, unit: 'kg', stayed: one.stayed ?? false, warm: [],
  }))
  const sets = items.flatMap((item) => {
    const { weight, reps, unit = 'kg' } = log[item.exerciseId]!
    return reps.map((count, index): SetRow => ({
      id: `${item.id}:${index}`, sessionId: id, itemId: item.id, exerciseId: item.exerciseId,
      index, weight, unit, reps: count, at: startedAt + (index + 1) * 180_000,
    }))
  })
  const session: Session = {
    id, workoutId, name: `Full body ${workoutId?.toUpperCase()}`, date: `2026-12-${String(day).padStart(2, '0')}`,
    startedAt, finishedAt: startedAt + 3_600_000, easy: false, items, current: items[0]!.id, rest: null, ...change,
  }
  return { ...data, sessions: [...data.sessions, session], sets: [...data.sets, ...sets] }
}
