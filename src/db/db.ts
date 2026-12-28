import Dexie, { type EntityTable, type Transaction } from 'dexie'
import type { Exercise, Session, SetRow, Workout, WorkoutExercise } from '../logic/types'
import { seedPlan } from './seed'

export interface Setting {
  key: string
  value: unknown
}

/**
 * Everything the app saves on the phone. Later steps add their tables with a
 * new `version(n)`. Never change a version that people already have.
 */
export const db = new Dexie('up-the-bar') as Dexie & {
  settings: EntityTable<Setting, 'key'>
  exercises: EntityTable<Exercise, 'id'>
  workouts: EntityTable<Workout, 'id'>
  workoutExercises: EntityTable<WorkoutExercise, 'id'>
  sessions: EntityTable<Session, 'id'>
  sets: EntityTable<SetRow, 'id'>
}

db.version(1).stores({ settings: 'key' })

db.version(2)
  .stores({
    exercises: 'id',
    workouts: 'id',
    workoutExercises: 'id, workoutId, exerciseId',
    sessions: 'id, date',
    sets: 'id, sessionId, exerciseId',
  })
  .upgrade(addPlan)

// A new phone skips the upgrades, so it gets the plan here.
db.on('populate', addPlan)

async function addPlan(tx: Transaction) {
  const plan = seedPlan()
  await tx.table('exercises').bulkAdd(plan.exercises)
  await tx.table('workouts').bulkAdd(plan.workouts)
  await tx.table('workoutExercises').bulkAdd(plan.workoutExercises)
}
