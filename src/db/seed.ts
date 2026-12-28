import { LIBRARY } from '../logic/library'
import type { Data, WorkoutExercise } from '../logic/types'

const PLAN = [
  { id: 'full-body-a', name: 'Full body A', exercises: ['bench-press', 'squat', 'barbell-row', 'hanging-leg-raise'] },
  { id: 'full-body-b', name: 'Full body B', exercises: ['deadlift', 'overhead-press', 'lat-pulldown', 'lunge'] },
]

/** The two workouts that are ready to use. */
export function seedPlan(): Pick<Data, 'exercises' | 'workouts' | 'workoutExercises'> {
  return {
    exercises: PLAN.flatMap((workout) => workout.exercises).map(
      (id) => LIBRARY.find((entry) => entry.exercise.id === id)!.exercise,
    ),
    workouts: PLAN.map(({ id, name }, order) => ({ id, name, order })),
    workoutExercises: PLAN.flatMap((workout) =>
      workout.exercises.map((exerciseId, order) => ({
        id: `${workout.id}:${exerciseId}`,
        workoutId: workout.id,
        exerciseId,
        order,
        sets: 3,
        low: null,
        high: null,
      })),
    ),
  }
}

/** The first test version had other exercises in these workouts. */
const FIRST_PLAN: Record<string, string[]> = {
  'full-body-a': ['bench-press', 'squat', 'deadlift', 'pull-ups'],
  'full-body-b': ['overhead-press', 'barbell-row', 'lunge'],
}

/** Whether this workout is still exactly the one from the first test version, so nobody has changed it. */
export function isFirstPlan(workoutId: string, rows: WorkoutExercise[]): boolean {
  const old = FIRST_PLAN[workoutId]
  const now = [...rows].sort((a, b) => a.order - b.order)
  return (
    old !== undefined &&
    now.map((row) => row.exerciseId).join() === old.join() &&
    now.every((row) => row.sets === 3 && row.low === null && row.high === null)
  )
}
