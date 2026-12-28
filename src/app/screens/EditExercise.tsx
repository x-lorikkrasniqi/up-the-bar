import { useState } from 'react'
import { deleteExercise, newId, saveExercise } from '../../db/actions'
import { clock } from '../../logic/dates'
import { BAR, STEPS } from '../../logic/library'
import { WEIGHT } from '../../logic/pad'
import type { Target } from '../../logic/routes'
import type { Data, Equipment, Exercise } from '../../logic/types'
import { addExercises } from '../addExercises'
import { go, goInstead } from '../nav'
import { Ask } from '../parts/Ask'
import { Button } from '../parts/Button'
import { Choices } from '../parts/Choices'
import { NumberPad } from '../parts/NumberPad'
import { PageHead } from '../parts/PageHead'
import { Stepper } from '../parts/Stepper'
import { RangeSteppers } from './EditWorkout'
import './Edit.css'

// Cardio and timed holds come in step 4.
const EQUIPMENT: { value: Equipment; name: string }[] = [
  { value: 'barbell', name: 'Barbell' },
  { value: 'dumbbell', name: 'Dumbbell' },
  { value: 'machine', name: 'Machine' },
  { value: 'bodyweight', name: 'Bodyweight' },
]

const NOTES: Record<Equipment, string> = {
  barbell: 'Bar weight',
  dumbbell: 'Enter the weight of one dumbbell.',
  machine: 'Enter the number on the stack.',
  bodyweight: 'Enter only the weight you add.',
}

const makeNew = (): Exercise => ({
  id: newId(), name: '', equipment: 'barbell', bar: BAR, step: { kg: 2.5, lb: 5 },
  low: 8, high: 12, rest: null, note: '', deleted: false,
})

/** With an id it changes an exercise. With a target it makes a new one and puts it there. */
export function EditExercise({ data, id, target }: { data: Data; id?: string; target?: Target }) {
  const saved = data.exercises.find((one) => one.id === id)
  const [draft, setDraft] = useState<Exercise>(() => saved ?? makeNew())
  const [open, setOpen] = useState<'pad' | 'delete' | null>(null)
  const { unit, rest: normalRest } = data.settings
  const change = (next: Partial<Exercise>) => setDraft({ ...draft, ...next })

  const step = draft.step[unit]
  const setStep = (value: number) => change({ step: { ...draft.step, [unit]: value } })
  const custom = !STEPS[unit].includes(step)
  const bar = draft.bar[unit]
  const rest = draft.rest ?? normalRest
  const name = draft.name.trim()
  const title = target ? 'New exercise' : 'Edit exercise'
  const stepTitle = `Weight to add (${unit})`

  const save = async () => {
    // The same as the normal rest means: follow the normal rest.
    const exercise = { ...draft, name, note: draft.note.trim(), rest: rest === normalRest ? null : rest }
    await saveExercise(exercise)
    if (target) goInstead(await addExercises(target, [exercise.id], data))
    else go({ page: 'exercises' })
  }

  return (
    <main className="page">
      <PageHead title={title} back={target ? { page: 'library', target } : { page: 'exercises' }} backLabel="Back to exercises" />
      <div className="page-body edit">
        <div>
          <label className="field-label" htmlFor="exercise-name">Name</label>
          <input id="exercise-name" className="field" value={draft.name} maxLength={40}
            onChange={(event) => change({ name: event.target.value })} />
        </div>
        <section className="card">
          <p className="card-title">Equipment</p>
          <Choices label="Equipment" columns={2} options={EQUIPMENT} value={draft.equipment}
            onPick={(equipment) => change({ equipment })} />
          <div className="between edit-gear">
            <span>{NOTES[draft.equipment]}{draft.equipment === 'barbell' && ` (${unit})`}</span>
            {draft.equipment === 'barbell' && (
              <Stepper name="bar weight" value={String(bar)} canLess={bar > 5} canMore={bar < (unit === 'kg' ? 30 : 65)}
                onLess={() => change({ bar: { ...draft.bar, [unit]: bar - 5 } })}
                onMore={() => change({ bar: { ...draft.bar, [unit]: bar + 5 } })} />
            )}
          </div>
        </section>
        <section className="card">
          <p className="card-title">Reps</p>
          <RangeSteppers low={draft.low} high={draft.high} onChange={change} />
        </section>
        <section className="card">
          <p className="card-title">{stepTitle}</p>
          <div className="choices" role="group" aria-label={stepTitle} style={{ '--columns': 5 }}>
            {STEPS[unit].map((value) => (
              <button key={value} type="button" className="choice edit-step" aria-pressed={value === step}
                onClick={() => setStep(value)}>
                {value}
              </button>
            ))}
            <button type="button" className={custom ? 'choice edit-step' : 'choice'} aria-pressed={custom}
              aria-label={custom ? `${step}, type another amount` : 'Type another amount'} onClick={() => setOpen('pad')}>
              {custom ? step : 'Other'}
            </button>
          </div>
        </section>
        <p className="edit-rule">
          When every set reaches {draft.high} reps, add {step} {unit} and start again at {draft.low}.
        </p>
        <section className="card">
          <div className="between">
            <span className="edit-name">Rest after a set</span>
            <Stepper name="rest time" value={clock(rest)} canLess={rest > 15} canMore={rest < 900}
              onLess={() => change({ rest: rest - 15 })} onMore={() => change({ rest: rest + 15 })} />
          </div>
          <p className="edit-small">
            {rest === normalRest
              ? 'Same as your normal rest in Settings.'
              : `Only for this exercise. Your normal rest is ${clock(normalRest)}.`}
          </p>
        </section>
        <section className="card">
          <label className="field-label" htmlFor="exercise-note">Note</label>
          <input id="exercise-note" className="field field-note" value={draft.note} maxLength={200}
            placeholder="Seat height, grip, anything to remember" onChange={(event) => change({ note: event.target.value })} />
        </section>
        {saved && (
          <button type="button" className="danger-link" onClick={() => setOpen('delete')}>Delete exercise</button>
        )}
      </div>
      <div className="page-foot">
        <Button disabled={!name} onClick={() => void save()}>Save</Button>
      </div>
      {open === 'pad' && (
        <NumberPad title={stepTitle} unit="" doneText="Use this" rules={{ ...WEIGHT, digits: 2 }} onClose={() => setOpen(null)}
          onDone={(value) => {
            if (value > 0) setStep(value)
            setOpen(null)
          }} />
      )}
      {open === 'delete' && (
        <Ask danger title="Delete this exercise?" yes="Delete exercise" no="Keep it"
          text="It’s removed from your workouts. Your old results stay in your calendar."
          onNo={() => setOpen(null)}
          onYes={async () => {
            await deleteExercise(draft.id)
            go({ page: 'exercises' })
          }} />
      )}
    </main>
  )
}
