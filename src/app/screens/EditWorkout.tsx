import { useState } from 'react'
import { saveWorkout } from '../../db/actions'
import { viewItem, newItem, workoutRows } from '../../logic/session'
import { count, weightText } from '../../logic/text'
import type { Data, WorkoutExercise } from '../../logic/types'
import { go } from '../nav'
import { Button } from '../parts/Button'
import { Icon } from '../parts/Icon'
import { PageHead } from '../parts/PageHead'
import { Sheet } from '../parts/Sheet'
import { Stepper } from '../parts/Stepper'
import { getDraft, keepDraft, type WorkoutDraft } from '../workoutDraft'
import './Edit.css'

export function EditWorkout({ data, id }: { data: Data; id: string }) {
  const workout = data.workouts.find((one) => one.id === id)
  const [draft, setDraft] = useState<WorkoutDraft>(
    () => getDraft(id) ?? { id, name: workout?.name ?? '', rows: workoutRows(data, id) },
  )
  const [open, setOpen] = useState<string | null>(null)
  if (!workout) return <PageHead title="Edit workout" back={{ page: 'plan' }} backLabel="Back to plan" />

  const change = (next: Partial<WorkoutDraft>) => {
    const changed = { ...draft, ...next }
    setDraft(changed)
    keepDraft(changed)
  }
  const changeRow = (rowId: string, next: Partial<WorkoutExercise>) =>
    change({ rows: draft.rows.map((row) => (row.id === rowId ? { ...row, ...next } : row)) })

  const lines = draft.rows.flatMap((row) => {
    const exercise = data.exercises.find((one) => one.id === row.exerciseId)
    return exercise ? [{ row, exercise, low: row.low ?? exercise.low, high: row.high ?? exercise.high }] : []
  })
  const opened = lines.find((line) => line.row.id === open)
  const name = draft.name.trim()

  return (
    <main className="page">
      <PageHead title="Edit workout" back={{ page: 'plan' }} backLabel="Back to plan" />
      <div className="page-body">
        <label className="field-label" htmlFor="workout-name">Name</label>
        <input id="workout-name" className="field field-tall" value={draft.name} maxLength={40}
          placeholder="For example Push or Back" onChange={(event) => change({ name: event.target.value })} />
        <section className="workout-rows">
          <h2>Exercises, in order</h2>
          <p>Each workout keeps its own reps and last time.</p>
          {lines.length === 0 && (
            <p className="workout-empty">Nothing here yet. Add the exercises you want to do, in order.</p>
          )}
          {lines.map(({ row, exercise, low, high }) => {
            const view = viewItem(data, newItem(data, exercise, id, row.sets, { low, high }), id)
            const next = weightText(view.weight, view.unit, exercise.equipment).replace('B', 'b')
            return (
              <div key={row.id} className="workout-row">
                <button type="button" onClick={() => setOpen(row.id)}>
                  <b>{exercise.name}</b>
                  <span>{count(row.sets, 'set')} of {low}–{high}{view.last && `, next: ${next}`}</span>
                </button>
                <button type="button" aria-label={`Remove ${exercise.name}`}
                  onClick={() => change({ rows: draft.rows.filter((one) => one.id !== row.id) })}>
                  <Icon name="close" size={20} />
                </button>
              </div>
            )
          })}
          <Button kind="quiet" size="medium" className="button-plain"
            onClick={() => go({ page: 'library', target: { to: 'workout', id } })}>
            Add exercise
          </Button>
        </section>
      </div>
      <div className="page-foot">
        <Button disabled={!name || lines.length === 0} onClick={async () => {
          await saveWorkout(id, name, lines.map((line) => line.row))
          keepDraft(null)
          go({ page: 'plan' })
        }}>
          Save
        </Button>
      </div>
      {opened && (
        <Sheet label={opened.exercise.name} onClose={() => setOpen(null)}>
          <h2>{opened.exercise.name}</h2>
          <p className="sheet-note">Only in {name || workout.name}</p>
          <div className="between workout-sets">
            <span>Sets</span>
            <Stepper big name="sets" value={String(opened.row.sets)} canLess={opened.row.sets > 1} canMore={opened.row.sets < 10}
              onLess={() => changeRow(opened.row.id, { sets: opened.row.sets - 1 })}
              onMore={() => changeRow(opened.row.id, { sets: opened.row.sets + 1 })} />
          </div>
          <p className="card-title">Reps</p>
          <RangeSteppers big low={opened.low} high={opened.high} onChange={(range) => changeRow(opened.row.id, range)} />
          <Button className="workout-done" onClick={() => setOpen(null)}>Done</Button>
        </Sheet>
      )}
    </main>
  )
}

export function RangeSteppers({ low, high, big, onChange }: {
  low: number
  high: number
  big?: boolean
  onChange: (range: { low: number; high: number }) => void
}) {
  return (
    <div className="between range">
      <Stepper big={big} name="fewest reps" value={String(low)} canLess={low > 1} canMore={low < high - 1}
        onLess={() => onChange({ low: low - 1, high })} onMore={() => onChange({ low: low + 1, high })} />
      <span className="range-to">to</span>
      <Stepper big={big} name="most reps" value={String(high)} canLess={high > low + 1} canMore={high < 50}
        onLess={() => onChange({ low, high: high - 1 })} onMore={() => onChange({ low, high: high + 1 })} />
    </div>
  )
}
