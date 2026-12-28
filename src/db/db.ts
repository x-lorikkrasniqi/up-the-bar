import Dexie, { type EntityTable, type Transaction } from 'dexie'
import type { Exercise, Session, SetRow, Workout, WorkoutExercise } from '../logic/types'
import { isFirstPlan, seedPlan } from './seed'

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

// Only the plan changes here. Sessions and sets are never touched.
db.version(3).stores({}).upgrade(newFullBody)

// A new phone skips the upgrades, so it gets the plan here.
db.on('populate', addPlan)

async function addPlan(tx: Transaction) {
  const plan = seedPlan()
  await tx.table('exercises').bulkAdd(plan.exercises)
  await tx.table('workouts').bulkAdd(plan.workouts)
  await tx.table('workoutExercises').bulkAdd(plan.workoutExercises)
}

async function newFullBody(tx: Transaction) {
  const plan = seedPlan()
  const exercises = tx.table<Exercise, string>('exercises')
  const workoutExercises = tx.table<WorkoutExercise, string>('workoutExercises')
  for (const { id } of plan.workouts) {
    const old = await workoutExercises.where('workoutId').equals(id).toArray()
    if (!isFirstPlan(id, old)) continue
    const rows = plan.workoutExercises.filter((row) => row.workoutId === id)
    for (const { exerciseId } of rows) {
      const saved = await exercises.get(exerciseId)
      if (saved?.deleted) await exercises.update(exerciseId, { deleted: false })
      else if (!saved) await exercises.add(plan.exercises.find((one) => one.id === exerciseId)!)
    }
    await workoutExercises.bulkDelete(old.map((row) => row.id))
    await workoutExercises.bulkAdd(rows)
  }
}
