import type { Effort, Equipment, Exercise, PerUnit } from './types'

type Row = [name: string, muscle: string, equipment: Equipment, low: number, high: number, step?: number, effort?: Effort]

const ROWS: Row[] = [
  ['Bench press', 'Chest', 'barbell', 8, 12],
  ['Incline bench press', 'Chest', 'barbell', 8, 12],
  ['Dumbbell press', 'Chest', 'dumbbell', 8, 12],
  ['Incline dumbbell press', 'Chest', 'dumbbell', 8, 12],
  ['Chest fly', 'Chest', 'machine', 10, 15],
  ['Push-ups', 'Chest', 'bodyweight', 10, 20],
  ['Dips', 'Chest', 'bodyweight', 6, 12],
  ['Barbell row', 'Back', 'barbell', 8, 12],
  ['Dumbbell row', 'Back', 'dumbbell', 8, 12],
  ['Lat pulldown', 'Back', 'machine', 8, 12],
  ['Cable row', 'Back', 'machine', 8, 12],
  ['Pull-ups', 'Back', 'bodyweight', 6, 10],
  ['Chin-ups', 'Back', 'bodyweight', 6, 10],
  ['Overhead press', 'Shoulders', 'barbell', 6, 10],
  ['Dumbbell shoulder press', 'Shoulders', 'dumbbell', 8, 12],
  ['Lateral raise', 'Shoulders', 'dumbbell', 12, 20],
  ['Face pull', 'Shoulders', 'machine', 12, 20],
  ['Squat', 'Legs', 'barbell', 6, 10],
  ['Deadlift', 'Legs', 'barbell', 5, 8, 5],
  ['Romanian deadlift', 'Legs', 'barbell', 8, 12],
  ['Hip thrust', 'Legs', 'barbell', 8, 12],
  ['Lunge', 'Legs', 'dumbbell', 8, 12, 2],
  ['Leg press', 'Legs', 'machine', 10, 15],
  ['Leg curl', 'Legs', 'machine', 10, 15],
  ['Leg extension', 'Legs', 'machine', 10, 15],
  ['Calf raise', 'Legs', 'machine', 10, 15],
  ['Biceps curl', 'Arms', 'dumbbell', 10, 15],
  ['Hammer curl', 'Arms', 'dumbbell', 10, 15],
  ['Triceps pushdown', 'Arms', 'machine', 10, 15],
  ['Hanging leg raise', 'Core', 'bodyweight', 8, 15],
  // Seconds
  ['Plank', 'Core', 'hold', 30, 60],
  ['Side plank', 'Core', 'hold', 20, 45],
  ['Dead hang', 'Grip', 'hold', 20, 60],
  // Minutes
  ['Treadmill', 'Cardio', 'cardio', 20, 30, 1, 'speed'],
  ['Running outside', 'Cardio', 'cardio', 20, 40, 1, 'speed'],
  ['Bike', 'Cardio', 'cardio', 20, 40, 1, 'level'],
  ['Rowing machine', 'Cardio', 'cardio', 10, 20, 1, 'level'],
  ['Stairs', 'Cardio', 'cardio', 10, 20, 1, 'level'],
  ['Jump rope', 'Cardio', 'cardio', 5, 15, 1, 'none'],
]

export const STEPS: PerUnit<number[]> = { kg: [1.25, 2.5, 5, 10], lb: [2.5, 5, 10, 20] }
export const SPEED_STEPS = [0.5, 1, 1.5, 2]
export const LEVEL_STEPS = [1, 2, 3, 5]
/** 1 km/h is about 0.5 mph. */
export const cardioStep = (effort: Effort): PerUnit<number> => ({ kg: 1, lb: effort === 'speed' ? 0.5 : 1 })
export const BAR: PerUnit<number> = { kg: 20, lb: 45 }

export interface LibraryEntry {
  muscle: string
  exercise: Exercise
}

export const LIBRARY: LibraryEntry[] = ROWS.map(([name, muscle, equipment, low, high, step = 2.5, effort]) => ({
  muscle,
  exercise: {
    id: name.toLowerCase().replaceAll(' ', '-'),
    name,
    equipment,
    ...(effort && { effort }),
    bar: BAR,
    step: effort ? cardioStep(effort) : { kg: step, lb: step === 5 ? 10 : 5 },
    low,
    high,
    rest: null,
    note: '',
    deleted: false,
  },
}))
