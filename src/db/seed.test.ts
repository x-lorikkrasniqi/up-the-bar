import { expect, it } from 'vitest'
import { isFirstPlan, seedPlan } from './seed'

it('has the ready-made Full body A and B', () => {
  const plan = seedPlan()
  const list = (id: string) =>
    plan.workoutExercises
      .filter((row) => row.workoutId === id)
      .map((row) => plan.exercises.find((one) => one.id === row.exerciseId)!)
      .map((one) => `${one.name} ${one.low}-${one.high}`)
  expect(list('full-body-a')).toEqual(['Bench press 8-12', 'Squat 6-10', 'Barbell row 8-12', 'Hanging leg raise 8-15'])
  expect(list('full-body-b')).toEqual(['Deadlift 5-8', 'Overhead press 6-10', 'Lat pulldown 8-12', 'Lunge 8-12'])
})

it('replaces the first plan only when nobody changed it', () => {
  const row = (exerciseId: string, order: number) => ({
    id: exerciseId, workoutId: 'full-body-b', exerciseId, order, sets: 3, low: null, high: null,
  })
  const first = [row('lunge', 2), row('overhead-press', 0), row('barbell-row', 1)]
  expect(isFirstPlan('full-body-b', first)).toBe(true)
  expect(isFirstPlan('full-body-b', first.slice(1))).toBe(false)
  expect(isFirstPlan('full-body-b', first.map((one) => ({ ...one, sets: 4 })))).toBe(false)
  expect(isFirstPlan('full-body-a', seedPlan().workoutExercises.filter((one) => one.workoutId === 'full-body-a'))).toBe(false)
})
