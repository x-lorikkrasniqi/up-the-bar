import { addToSession, ensureExercises, newId, startEmptyWorkout, swapExercise } from '../db/actions'
import { LIBRARY } from '../logic/library'
import type { Route, Target } from '../logic/routes'
import { workoutRows } from '../logic/session'
import type { Data } from '../logic/types'
import { getDraft, keepDraft } from './workoutDraft'

const isCardio = (data: Data, id: string) =>
  (data.exercises.find((one) => one.id === id) ?? LIBRARY.find(({ exercise }) => exercise.id === id)?.exercise)?.equipment === 'cardio'

/** Puts the picked exercises where they belong and says which page comes next. */
export async function addExercises(target: Target, ids: string[], data: Data): Promise<Route> {
  if (target.to === 'exercises') {
    await ensureExercises(ids)
    return { page: 'exercises' }
  }
  if (target.to === 'workout') {
    await ensureExercises(ids)
    const workoutId = target.id
    const old = getDraft(workoutId) ?? {
      id: workoutId,
      name: data.workouts.find((one) => one.id === workoutId)?.name ?? '',
      rows: workoutRows(data, workoutId),
    }
    const fresh = ids.map((exerciseId, i) => ({
      id: newId(), workoutId, exerciseId, order: old.rows.length + i, sets: isCardio(data, exerciseId) ? 1 : 3, low: null, high: null,
    }))
    keepDraft({ ...old, rows: [...old.rows, ...fresh] })
    return workoutPage(data, workoutId)
  }
  if (ids[0] === undefined) return { page: target.to === 'start' ? 'today' : 'log' }
  if (target.to === 'swap') await swapExercise(ids[0])
  else if (target.to === 'session') await addToSession(ids)
  else await startEmptyWorkout(ids)
  return { page: 'log' }
}

/** A workout that is not saved yet has its own page. */
const workoutPage = (data: Data, id: string): Route => ({
  page: data.workouts.some((one) => one.id === id) ? 'workout' : 'new-workout',
  id,
})

export function backFrom(target: Target, data: Data): Route {
  if (target.to === 'workout') return workoutPage(data, target.id)
  if (target.to === 'exercises') return { page: 'exercises' }
  return { page: target.to === 'start' ? 'today' : 'log' }
}
