import { LIBRARY } from '../logic/library'
import type { Data } from '../logic/types'

const PLAN = [
  { id: 'full-body-a', name: 'Full body A', exercises: ['bench-press', 'squat', 'deadlift', 'pull-ups'] },
  { id: 'full-body-b', name: 'Full body B', exercises: ['overhead-press', 'barbell-row', 'lunge'] },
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
