import { liveQuery } from 'dexie'
import { PLATES } from '../logic/plates'
import type { Data, Settings } from '../logic/types'
import { db } from './db'

export const DEFAULTS: Settings = {
  unit: 'kg',
  rest: 120,
  alert: 'sound',
  plates: { kg: [...PLATES.kg], lb: [...PLATES.lb] },
  lastExport: null,
  todayChoice: null,
  easyReminder: null,
  easyHidden: null,
}

export async function readAll(): Promise<Data> {
  return db.transaction('r', db.tables, async () => {
    const [settings, exercises, workouts, workoutExercises, schedule, sessions, sets, easyWeeks, supplements, supplementTicks] = await Promise.all([
      db.settings.toArray(),
      db.exercises.toArray(),
      db.workouts.toArray(),
      db.workoutExercises.toArray(),
      db.schedule.get('plan'),
      db.sessions.toArray(),
      db.sets.toArray(),
      db.easyWeeks.toArray(),
      db.supplements.toArray(),
      db.supplementTicks.toArray(),
    ])
    const saved = Object.fromEntries(settings.map((row) => [row.key, row.value])) as Partial<Settings>
    return {
      settings: { ...DEFAULTS, ...saved },
      exercises, workouts, workoutExercises, sessions, sets, easyWeeks, supplements, supplementTicks,
      // The first test version of step 2 had no missed or moved days yet.
      schedule: schedule ? { ...schedule, missed: schedule.missed ?? [], moved: schedule.moved ?? [] } : null,
    }
  })
}

/** Null while loading. Undefined when the phone cannot open the database. */
let snapshot: Data | null | undefined = null
let started = false
const listeners = new Set<() => void>()

function update(data: Data | undefined) {
  snapshot = data
  listeners.forEach((call) => call())
}

/** Shows what was just saved right now. Use it before opening a page that needs it. */
export async function refresh() {
  update(await readAll())
}

/** For `useSyncExternalStore`: the screens always show what is really saved. */
export function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!started) {
    started = true
    liveQuery(readAll).subscribe({ next: update, error: () => update(undefined) })
  }
  return () => listeners.delete(listener)
}

export const getSnapshot = () => snapshot
