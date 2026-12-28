import type { Equipment, Exercise, PerUnit } from './types'

type Row = [name: string, muscle: string, equipment: Equipment, low: number, high: number, step?: number]

// Cardio and timed holds come in step 4.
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
]

export const STEPS: PerUnit<number[]> = { kg: [1.25, 2.5, 5, 10], lb: [2.5, 5, 10, 20] }
export const BAR: PerUnit<number> = { kg: 20, lb: 45 }

export interface LibraryEntry {
  muscle: string
  exercise: Exercise
}

export const LIBRARY: LibraryEntry[] = ROWS.map(([name, muscle, equipment, low, high, step = 2.5]) => ({
  muscle,
  exercise: {
    id: name.toLowerCase().replaceAll(' ', '-'),
    name,
    equipment,
    bar: BAR,
    step: { kg: step, lb: step === 5 ? 10 : 5 },
    low,
    high,
    rest: null,
    note: '',
    deleted: false,
  },
}))
