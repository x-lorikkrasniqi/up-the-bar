import { useEffect, type ReactNode } from 'react'
import { link } from '../../logic/routes'
import { inOrder, workoutRows } from '../../logic/session'
import { inSentence } from '../../logic/text'
import type { Data } from '../../logic/types'
import { Icon } from '../parts/Icon'
import { keepDraft } from '../workoutDraft'
import './Lists.css'

/** Only the workouts for now. The schedule and the calendar come in step 2. */
export function Plan({ data, update }: { data: Data; update: ReactNode }) {
  useEffect(() => keepDraft(null), [])
  const names = (workoutId: string) =>
    workoutRows(data, workoutId)
      .map((row) => data.exercises.find((one) => one.id === row.exerciseId)?.name ?? '')
      .map((name, i) => (i === 0 ? name : inSentence(name)))
      .join(', ')
  return (
    <main className="screen">
      <header className="screen-head plan-head">
        <h1>Plan</h1>
        {update}
      </header>
      <section className="plan-workouts">
        <h2>Workouts</h2>
        {inOrder(data.workouts).map((workout) => (
          <a key={workout.id} href={link({ page: 'workout', id: workout.id })}>
            <span>
              <b>{workout.name}</b>
              <span>{names(workout.id)}</span>
            </span>
            <Icon name="next" size={20} />
          </a>
        ))}
        <a className="button button-quiet button-small" href={link({ page: 'exercises' })}>All exercises</a>
      </section>
    </main>
  )
}
