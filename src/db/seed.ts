import { PLANS, planRows } from '../logic/plans'
import type { WorkoutExercise } from '../logic/types'

/** Full body A and B, for phones that had the app before there was a setup. */
export const seedPlan = () => planRows(PLANS[0]!)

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
