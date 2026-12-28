import { LIBRARY } from './library'
import { makeSchedule } from './schedule'
import type { Data, ScheduleKind } from './types'

interface PlanWorkout {
  id: string
  name: string
  /** For the small boxes in the week. */
  short: string
  exercises: string[]
}

export interface Plan {
  name: string
  /** For the buttons in "Ready-made plans". */
  tab: string
  text: string
  /** The best training days, 0 for Monday. */
  days: number[]
  workouts: PlanWorkout[]
}

const LEGS: PlanWorkout = {
  id: 'legs', name: 'Legs', short: 'Legs', exercises: ['squat', 'leg-press', 'leg-curl', 'calf-raise'],
}

export const PLANS: Plan[] = [
  {
    name: 'Full body',
    tab: 'Full body',
    text: 'Everything in each workout. Good if you’re new.',
    days: [0, 2, 4],
    workouts: [
      { id: 'full-body-a', name: 'Full body A', short: 'A', exercises: ['bench-press', 'squat', 'barbell-row', 'hanging-leg-raise'] },
      { id: 'full-body-b', name: 'Full body B', short: 'B', exercises: ['deadlift', 'overhead-press', 'lat-pulldown', 'lunge'] },
    ],
  },
  {
    name: 'Upper / lower',
    tab: 'Upper/lower',
    text: 'Upper body one day, legs the next.',
    days: [0, 1, 3, 4],
    workouts: [
      { id: 'upper', name: 'Upper', short: 'Upper', exercises: ['bench-press', 'barbell-row', 'overhead-press', 'lat-pulldown'] },
      { id: 'lower', name: 'Lower', short: 'Lower', exercises: ['squat', 'romanian-deadlift', 'leg-press', 'calf-raise'] },
    ],
  },
  {
    name: 'Push / pull / legs',
    tab: 'Push/pull/legs',
    text: 'Each one twice a week.',
    days: [0, 1, 2, 3, 4, 5],
    workouts: [
      { id: 'push', name: 'Push', short: 'Push', exercises: ['bench-press', 'overhead-press', 'incline-dumbbell-press', 'triceps-pushdown'] },
      { id: 'pull', name: 'Pull', short: 'Pull', exercises: ['deadlift', 'pull-ups', 'cable-row', 'biceps-curl'] },
      LEGS,
    ],
  },
  {
    name: 'One muscle a day',
    tab: 'One muscle a day',
    text: 'Chest, back, shoulders, legs, arms.',
    days: [0, 1, 2, 3, 4],
    workouts: [
      { id: 'chest', name: 'Chest', short: 'Chest', exercises: ['bench-press', 'incline-dumbbell-press', 'chest-fly', 'push-ups'] },
      { id: 'back', name: 'Back', short: 'Back', exercises: ['deadlift', 'pull-ups', 'barbell-row', 'cable-row'] },
      { id: 'shoulders', name: 'Shoulders (delts)', short: 'Delts', exercises: ['overhead-press', 'dumbbell-shoulder-press', 'lateral-raise', 'face-pull'] },
      LEGS,
      { id: 'arms', name: 'Arms', short: 'Arms', exercises: ['biceps-curl', 'triceps-pushdown', 'hammer-curl', 'dips'] },
    ],
  },
]

export const exerciseOf = (id: string) => LIBRARY.find((entry) => entry.exercise.id === id)!.exercise

/** The workout for each weekday when the training days are these. */
export const weekOf = (plan: Plan, days: number[]) => {
  const sorted = [...days].sort((a, b) => a - b)
  return Array.from({ length: 7 }, (_, day) => {
    const turn = sorted.indexOf(day)
    return turn < 0 ? undefined : plan.workouts[turn % plan.workouts.length]
  })
}

type PlanData = Pick<Data, 'exercises' | 'workouts' | 'workoutExercises'>

/** The rows for the database. Each exercise gets 3 sets and its own range. */
export function planRows(plan: Plan): PlanData {
  return {
    exercises: [...new Set(plan.workouts.flatMap((workout) => workout.exercises))].map(exerciseOf),
    workouts: plan.workouts.map(({ id, name }, order) => ({ id, name, order })),
    workoutExercises: plan.workouts.flatMap((workout) =>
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

export function startPlan(plan: Plan, kind: ScheduleKind, days: number[], today: string) {
  const workoutIds = plan.workouts.map((workout) => workout.id)
  return { ...planRows(plan), schedule: makeSchedule({ kind, days, workoutIds, today }) }
}
