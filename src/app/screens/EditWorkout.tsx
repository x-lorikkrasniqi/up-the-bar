import { useState } from 'react'
import { deleteWorkout, newId, saveWorkout } from '../../db/actions'
import { inOrder, newItem, viewItem, workoutRows } from '../../logic/session'
import { kindOf, loadText, minutesText, setsText, type Kind } from '../../logic/timed'
import { clock } from '../../logic/dates'
import type { Data, Exercise, WorkoutExercise } from '../../logic/types'
import { go, goInstead } from '../nav'
import { Ask } from '../parts/Ask'
import { Button } from '../parts/Button'
import { Icon } from '../parts/Icon'
import { PageHead } from '../parts/PageHead'
import { Sheet } from '../parts/Sheet'
import { Stepper } from '../parts/Stepper'
import { getWaitingSchedule, keepWaitingSchedule } from '../setupDraft'
import { getDraft, keepDraft, type WorkoutDraft } from '../workoutDraft'
import { ReorderList } from './ReorderList'
import './Edit.css'

interface Line {
  row: WorkoutExercise
  exercise: Exercise
  low: number
  high: number
}

const linesOf = (data: Data, rows: WorkoutExercise[]): Line[] =>
  rows.flatMap((row) => {
    const exercise = data.exercises.find((one) => one.id === row.exerciseId)
    return exercise ? [{ row, exercise, low: row.low ?? exercise.low, high: row.high ?? exercise.high }] : []
  })

export function EditWorkout({ data, id, isNew = false }: { data: Data; id: string; isNew?: boolean }) {
  const workout = data.workouts.find((one) => one.id === id)
  const [draft, setDraft] = useState<WorkoutDraft>(
    () => getDraft(id) ?? { id, name: workout?.name ?? '', rows: workoutRows(data, id) },
  )
  const [open, setOpen] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  // During the setup this is the first workout, and it brings the schedule along.
  const waiting = getWaitingSchedule()
  const setup = !data.schedule && waiting?.workoutId === id ? waiting.schedule : undefined
  const back = setup ? ({ page: 'setup', id: '3' } as const) : ({ page: 'plan' } as const)
  const head = (
    <PageHead title={isNew ? 'New workout' : 'Edit workout'} back={back} backLabel={setup ? 'Back to setup' : 'Back to plan'} />
  )
  if (!workout && !isNew) return head

  const change = (next: Partial<WorkoutDraft>) => {
    const changed = { ...draft, ...next }
    setDraft(changed)
    keepDraft(changed)
  }
  const changeRow = (rowId: string, next: Partial<WorkoutExercise>) =>
    change({ rows: draft.rows.map((row) => (row.id === rowId ? { ...row, ...next } : row)) })

  const lines = linesOf(data, draft.rows)
  const opened = lines.find((line) => line.row.id === open)
  const name = draft.name.trim()
  const complete = name !== '' && lines.length > 0

  const save = () => saveWorkout(id, name, lines.map((line) => line.row), setup)
  const saveAndLeave = async () => {
    await save()
    keepDraft(null)
    keepWaitingSchedule(null)
    goInstead({ page: setup ? 'today' : 'plan' })
  }
  /** Opens a copy that is not saved yet. Changes made here are saved first, so they are not lost. */
  const copy = async () => {
    await save()
    const copyId = newId()
    const rows = lines.map(({ row }) => ({ ...row, id: newId(), workoutId: copyId }))
    keepDraft({ id: copyId, name: `${name} copy`, rows })
    go({ page: 'new-workout', id: copyId })
  }

  return (
    <main className="page">
      {head}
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
          <ReorderList
            onOrder={(ids) => change({ rows: ids.map((rowId) => draft.rows.find((row) => row.id === rowId)!) })}
            rows={lines.map((line) => {
              const next = nextWeight(data, id, line)
              return {
                id: line.row.id,
                name: line.exercise.name,
                content: (
                  <>
                    <button type="button" onClick={() => setOpen(line.row.id)}>
                      <b>{line.exercise.name}</b>
                      <span>{lineText(line)}{next && `, next: ${next.replace('B', 'b')}`}</span>
                    </button>
                    <button type="button" aria-label={`Remove ${line.exercise.name}`}
                      onClick={() => change({ rows: draft.rows.filter((one) => one.id !== line.row.id) })}>
                      <Icon name="close" size={20} />
                    </button>
                  </>
                ),
              }
            })}
          />
          <Button kind="quiet" size="medium" className="button-plain"
            onClick={() => {
              keepDraft(draft)
              go({ page: 'library', target: { to: 'workout', id } })
            }}>
            Add exercise
          </Button>
        </section>
      </div>
      <div className="page-foot">
        <Button disabled={!complete} onClick={() => void saveAndLeave()}>Save</Button>
        {!isNew && (
          <div className="workout-more">
            <button type="button" disabled={!complete} onClick={() => void copy()}>Copy workout</button>
            <button type="button" className="danger-link" onClick={() => setAsking(true)}>Delete workout</button>
          </div>
        )}
      </div>
      {opened && (
        <Sheet label={opened.exercise.name} onClose={() => setOpen(null)}>
          <h2>{opened.exercise.name}</h2>
          <p className="sheet-note">Only in {name || workout?.name || 'this workout'}</p>
          {kindOf(opened.exercise.equipment) !== 'cardio' && <div className="between workout-sets">
            <span>Sets</span>
            <Stepper big name="sets" value={String(opened.row.sets)} canLess={opened.row.sets > 1} canMore={opened.row.sets < 10}
              onLess={() => changeRow(opened.row.id, { sets: opened.row.sets - 1 })}
              onMore={() => changeRow(opened.row.id, { sets: opened.row.sets + 1 })} />
          </div>}
          <p className="card-title">{{ lift: 'Reps', hold: 'Seconds', cardio: 'Minutes' }[kindOf(opened.exercise.equipment)]}</p>
          <RangeSteppers big kind={kindOf(opened.exercise.equipment)} low={opened.low} high={opened.high} onChange={(range) => changeRow(opened.row.id, range)} />
          <Versions data={data} id={id} name={name || 'This workout'} line={opened} />
          <Button className="workout-done" onClick={() => setOpen(null)}>Done</Button>
        </Sheet>
      )}
      {asking && (
        <Ask danger title="Delete this workout?" yes="Delete workout" no="Keep it"
          text="It disappears from your plan. The workouts you already did stay in your calendar."
          onNo={() => setAsking(false)}
          onYes={async () => {
            await deleteWorkout(id)
            keepDraft(null)
            goInstead({ page: 'plan' })
          }} />
      )}
    </main>
  )
}

const lineText = ({ row, exercise, low, high }: Line) => setsText(row.sets, low, high, exercise.equipment)

/** Empty when this exercise was never done in this workout. */
function nextWeight(data: Data, workoutId: string, { row, exercise, low, high }: Line): string {
  const view = viewItem(data, newItem(data, exercise, workoutId, row.sets, { low, high }), workoutId)
  if (!view.last) return ''
  if (view.kind === 'lift') return loadText(view.weight, view.unit, view.gear)
  const goal = view.rows[0]!.goal
  return view.kind === 'cardio' ? minutesText(goal) : clock(goal)
}

/** The same exercise in every workout that has it, for example heavy and light. */
function Versions({ data, id, name, line }: { data: Data; id: string; name: string; line: Line }) {
  const others = inOrder(data.workouts).flatMap((workout) => {
    if (workout.id === id) return []
    const other = linesOf(data, workoutRows(data, workout.id)).find((one) => one.exercise.id === line.exercise.id)
    return other ? [{ workout, line: other }] : []
  })
  return (
    <div className="versions">
      {[{ workout: { id, name }, line }, ...others].map((version) => (
        <div key={version.workout.id}>
          <span>
            <b>{version.workout.name}</b>
            <span>{lineText(version.line)}</span>
          </span>
          <strong>{nextWeight(data, version.workout.id, version.line)}</strong>
        </div>
      ))}
    </div>
  )
}

/** Seconds and minutes go in steps of 5. */
export function RangeSteppers({ low, high, big, kind, onChange }: {
  kind: Kind
  low: number
  high: number
  big?: boolean
  onChange: (range: { low: number; high: number }) => void
}) {
  const step = kind === 'lift' ? 1 : 5
  const most = { lift: 50, hold: 600, cardio: 300 }[kind]
  const unit = { lift: 'reps', hold: 'seconds', cardio: 'minutes' }[kind]
  return (
    <div className="between range">
      <Stepper big={big} name={`fewest ${unit}`} value={String(low)} canLess={low > step} canMore={low < high - step}
        onLess={() => onChange({ low: low - step, high })} onMore={() => onChange({ low: low + step, high })} />
      <span className="range-to">to</span>
      <Stepper big={big} name={`most ${unit}`} value={String(high)} canLess={high > low + step} canMore={high < most}
        onLess={() => onChange({ low, high: high - step })} onMore={() => onChange({ low, high: high + step })} />
    </div>
  )
}
