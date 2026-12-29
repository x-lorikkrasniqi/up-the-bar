export type Unit = 'kg' | 'lb'
export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'bodyweight' | 'cardio' | 'hold'
/** What makes cardio harder. Speed is km/h or mph. A level is only a number. */
export type Effort = 'speed' | 'level' | 'none'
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
  /** Asks for an easy week every few weeks, counted from the day it was turned on or the last easy week. */
  easyReminder: { weeks: number; since: string } | null
  /** The day of "Not now" for an easy week. */
  easyHidden: string | null
}

export interface Exercise {
  id: string
  name: string
  equipment: Equipment
  /** Only for cardio. */
  effort?: Effort
  bar: PerUnit<number>
  step: PerUnit<number>
  /** Reps. Seconds for holds, minutes for cardio. */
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

/** A planned day without a workout. */
export interface Missed {
  day: string
  workoutId: string
  /** Null means there was no answer. "later" and "moved" gave the workout another day, so it is not missed any more. */
  answer: 'skip' | 'later' | 'moved' | null
}

/** A workout on one date that is different from the normal plan. */
export interface Moved {
  day: string
  workoutId: string
  /** The day this was decided. */
  made: string
}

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
  /** Missed days with an answer, and the ones from before the last change of the plan. */
  missed: Missed[]
  moved: Moved[]
}

/** 7 days with less weight and fewer sets. Fewer days when it was ended early. */
export interface EasyWeek {
  id: string
  /** The first and the last day. */
  start: string
  end: string
}

/** A clock for a hold or cardio. It saves moments, not a counter, so it is right after the phone was locked. */
export interface Clock {
  /** Which set it is for. */
  index: number
  /** When it started or went on. Null while it is paused. A moment in the future means: get ready. */
  startedAt: number | null
  /** Milliseconds from before the last pause. */
  before: number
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
  /** Runs or is paused. Missing when nothing is timed. */
  clock?: Clock
  /** Typed during cardio, in km or miles like `unit`. */
  distance?: number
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
  /** Started in an easy week. It never counts as last time, for being stuck or for records. */
  easy: boolean
  /** The planned day this workout stands for, when that is not its own day: done early, or made up later. */
  covers?: string
  /** Started 10% lighter after a long break. */
  back?: boolean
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
  /** For cardio: the speed or level. */
  weight: number
  /** For cardio: kg means km and km/h, lb means miles and mph. */
  unit: Unit
  /** Reps, or seconds for holds and cardio. */
  reps: number
  /** Only for cardio, when it was typed. */
  distance?: number
  /** When it was first saved. Changing a set later keeps this. */
  at: number
}

export interface Supplement {
  id: string
  name: string
  /** 09:00 */
  time: string
}

/** Taken on this day. */
export interface SupplementTick {
  id: string
  supplementId: string
  day: string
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
  easyWeeks: EasyWeek[]
  supplements: Supplement[]
  supplementTicks: SupplementTick[]
}
