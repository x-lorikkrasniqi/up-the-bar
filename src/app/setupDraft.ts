import type { Schedule, ScheduleKind, Unit } from '../logic/types'

export interface SetupChoices {
  unit: Unit
  /** Place in the list of ready-made plans. One past the end is "Build my own". */
  plan: number
  kind: ScheduleKind
  days: number[]
}

let choices: SetupChoices = { unit: 'kg', plan: 0, kind: 'fixed', days: [0, 2, 4] }

/** They stay while the first own workout is made on another page. */
export const getChoices = () => choices
export const keepChoices = (next: SetupChoices) => {
  choices = next
}

let waiting: { workoutId: string; schedule: Schedule } | null = null

/** "Build my own": the schedule is saved together with the first workout, so the setup never ends half done. */
export const getWaitingSchedule = () => waiting
export const keepWaitingSchedule = (next: typeof waiting) => {
  waiting = next
}
