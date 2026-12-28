export type Unit = 'kg' | 'lb'
export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'bodyweight'
export type Alert = 'sound' | 'vibrate' | 'off'

/** One value for each unit, so switching between kg and lb loses nothing. */
export type PerUnit<T> = Record<Unit, T>

export interface Settings {
  unit: Unit
  /** Normal rest in seconds. */
  rest: number
  alert: Alert
  /** The plates that are turned on. */
  plates: PerUnit<number[]>
  /** The day of the last export, or null. */
  lastExport: string | null
  /** "Change" on Home. It counts only on its own day. */
  todayChoice: { date: string; workoutId: string; at: number } | null
}

export interface Exercise {
  id: string
  name: string
  equipment: Equipment
  bar: PerUnit<number>
  step: PerUnit<number>
  low: number
  high: number
  /** Seconds, or null for the normal rest. */
  rest: number | null
  note: string
  /** Deleted exercises stay here, because old workouts still need their name. */
  deleted: boolean
}

export interface Workout {
  id: string
  name: string
  order: number
}

export interface WorkoutExercise {
  id: string
  workoutId: string
  exerciseId: string
  order: number
  sets: number
  /** Null means: use the range of the exercise. */
  low: number | null
  high: number | null
}

/** Fixed days, fixed days taking turns, a repeating cycle, or any day. */
export type ScheduleKind = 'fixed' | 'turns' | 'cycle' | 'any'

/** There is one. It remembers all four kinds, so trying another one loses nothing. */
export interface Schedule {
  id: 'plan'
  kind: ScheduleKind
  /** Fixed days: a workout for each weekday, Monday first. Null is a rest day. */
  week: (string | null)[]
  /** Taking turns: which weekdays are training days, Monday first. */
  train: boolean[]
  /** Repeating cycle: a workout for each day of the cycle. */
  cycle: (string | null)[]
  /** The date of day 1 of the cycle. */
  cycleStart: string
  /** Any day: workouts per week. */
  goal: number
  /** The plan is like this since this day. Days before it are never missed. */
  since: string
}

/** One exercise inside a session. */
export interface Item {
  id: string
  exerciseId: string
  low: number
  high: number
  /** How many sets the plan asked for. */
  base: number
  /** How many sets to show, with the ones added by hand. */
  sets: number
  /** The weight chosen for the next set. Null means: use the suggested weight. */
  weight: number | null
  unit: Unit
  /** "Stay at this weight" was chosen when the exercise was stuck. */
  stayed: boolean
  /** Which warm-ups are ticked. */
  warm: number[]
}

export interface Rest {
  /** The moment the rest ends, so it is right after the app was in the background. */
  endsAt: number
  seconds: number
}

export interface Session {
  id: string
  /** Null for an empty workout. */
  workoutId: string | null
  name: string
  date: string
  startedAt: number
  /** Null while the workout is still open. */
  finishedAt: number | null
  easy: boolean
  items: Item[]
  current: string
  rest: Rest | null
}

export interface SetRow {
  id: string
  sessionId: string
  itemId: string
  exerciseId: string
  index: number
  weight: number
  unit: Unit
  reps: number
  /** When it was first saved. Changing a set later keeps this. */
  at: number
}

export interface Data {
  settings: Settings
  exercises: Exercise[]
  workouts: Workout[]
  workoutExercises: WorkoutExercise[]
  /** Null until the setup is done. */
  schedule: Schedule | null
  sessions: Session[]
  sets: SetRow[]
}
