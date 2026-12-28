import type { WorkoutExercise } from '../logic/types'

export interface WorkoutDraft {
  id: string
  name: string
  rows: WorkoutExercise[]
}

let draft: WorkoutDraft | null = null

/** Changes in Edit workout that are not saved yet. They stay while exercises are picked on another page. */
export const getDraft = (id: string) => (draft?.id === id ? draft : null)
export const keepDraft = (next: WorkoutDraft | null) => {
  draft = next
}
