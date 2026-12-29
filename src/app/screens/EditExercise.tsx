import { useState } from 'react'
import { deleteExercise, newId, saveExercise } from '../../db/actions'
import { clock } from '../../logic/dates'
import { BAR, cardioStep, LEVEL_STEPS, SPEED_STEPS, STEPS } from '../../logic/library'
import { WEIGHT } from '../../logic/pad'
import type { Target } from '../../logic/routes'
import { count } from '../../logic/text'
import { kindOf, speedUnit, type Kind } from '../../logic/timed'
import type { Data, Effort, Equipment, Exercise, Unit } from '../../logic/types'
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

const EQUIPMENT: { value: Equipment; name: string }[] = [
  { value: 'barbell', name: 'Barbell' },
  { value: 'dumbbell', name: 'Dumbbell' },
  { value: 'machine', name: 'Machine' },
  { value: 'bodyweight', name: 'Bodyweight' },
  { value: 'cardio', name: 'Cardio' },
  { value: 'hold', name: 'Timed hold' },
]

const EFFORTS: { value: Effort; name: string }[] = [
  { value: 'speed', name: 'Speed' },
  { value: 'level', name: 'Level' },
  { value: 'none', name: 'Neither' },
]

const EFFORT_NOTES: Record<Effort, string> = {
  speed: 'You log minutes, speed and distance.',
  level: 'You log minutes, level and distance.',
  none: 'You log only minutes.',
}

/** A sensible start when the kind of exercise changes. */
const STARTS: Record<Kind, Partial<Exercise>> = {
  lift: { low: 8, high: 12, step: { kg: 2.5, lb: 5 } },
  hold: { low: 30, high: 60, step: { kg: 2.5, lb: 5 } },
  cardio: { low: 20, high: 30, step: cardioStep('speed') },
}

const RANGES: Record<Kind, string> = { lift: 'Reps', hold: 'Seconds', cardio: 'Minutes' }

const NOTES: Record<Equipment, string> = {
  barbell: 'Bar weight',
  dumbbell: 'Enter the weight of one dumbbell.',
  machine: 'Enter the number on the stack.',
  bodyweight: 'Enter only the weight you add.',
  cardio: '',
  hold: 'A timer runs while you hold.',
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

  const kind = kindOf(draft.equipment)
  const effort = draft.effort ?? 'none'
  // Reps can never become seconds, so an exercise with saved workouts stays what it is.
  const used = saved !== undefined && data.sessions.some((one) => one.items.some((item) => item.exerciseId === saved.id))
  const pickEquipment = (equipment: Equipment) => {
    const next = kindOf(equipment)
    if (used && next !== kind) return
    setDraft({ ...draft, equipment, ...(next !== kind && STARTS[next]), effort: next === 'cardio' ? effortOf(draft) : undefined })
  }

  const step = draft.step[unit]
  const setStep = (value: number) => change({ step: { ...draft.step, [unit]: value } })
  const steps = kind !== 'cardio' ? STEPS[unit] : effort === 'level' ? LEVEL_STEPS : SPEED_STEPS
  const custom = !steps.includes(step)
  const bar = draft.bar[unit]
  const rest = draft.rest ?? normalRest
  const name = draft.name.trim()
  const title = target ? 'New exercise' : 'Edit exercise'
  const stepTitle =
    kind !== 'cardio' ? `Weight to add (${unit})` : effort === 'level' ? 'Levels to add' : `Speed to add (${speedUnit(unit)})`
  const rule = ruleText(draft, step, unit)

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
          <Choices label="Equipment" columns={3} options={used ? EQUIPMENT.filter((one) => kindOf(one.value) === kind) : EQUIPMENT}
            value={draft.equipment} onPick={pickEquipment} />
          {kind === 'cardio' && !used && (
            <div className="edit-effort">
              <Choices label="What makes it harder" columns={3} options={EFFORTS} value={effort}
                onPick={(value) => change({ effort: value, step: cardioStep(value) })} />
            </div>
          )}
          <div className="between edit-gear">
            <span>{kind === 'cardio' ? EFFORT_NOTES[effort] : NOTES[draft.equipment]}{draft.equipment === 'barbell' && ` (${unit})`}</span>
            {draft.equipment === 'barbell' && (
              <Stepper name="bar weight" value={String(bar)} canLess={bar > 5} canMore={bar < (unit === 'kg' ? 30 : 65)}
                onLess={() => change({ bar: { ...draft.bar, [unit]: bar - 5 } })}
                onMore={() => change({ bar: { ...draft.bar, [unit]: bar + 5 } })} />
            )}
          </div>
        </section>
        <section className="card">
          <p className="card-title">{RANGES[kind]}</p>
          <RangeSteppers kind={kind} low={draft.low} high={draft.high} onChange={change} />
        </section>
        {!(kind === 'cardio' && effort === 'none') && (<section className="card">
          <p className="card-title">{stepTitle}</p>
          <div className="choices" role="group" aria-label={stepTitle} style={{ '--columns': 5 }}>
            {steps.map((value) => (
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
        </section>)}
        <p className="edit-rule">
          {rule}
        </p>
        {kind !== 'cardio' && (<section className="card">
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
        </section>)}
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

const effortOf = (one: Exercise): Effort => one.effort ?? 'speed'

/** When it gets harder, in one sentence. */
function ruleText({ equipment, effort, low, high }: Exercise, step: number, unit: Unit): string {
  const kind = kindOf(equipment)
  if (kind !== 'cardio') {
    return `When every set reaches ${high} ${kind === 'hold' ? 'seconds' : 'reps'}, add ${step} ${unit} and start again at ${low}.`
  }
  if (effort === 'speed') return `When you reach ${high} minutes, go ${step} ${speedUnit(unit)} faster and start again at ${low}.`
  if (effort === 'level') return `When you reach ${high} minutes, go up ${count(step, 'level')} and start again at ${low}.`
  return `Your goal goes up to ${high} minutes and stays there.`
}
