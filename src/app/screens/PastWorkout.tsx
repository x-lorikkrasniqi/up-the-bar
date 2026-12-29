import { useState } from 'react'
import { addPastWorkout, deleteSession, newId, savePastSets } from '../../db/actions'
import { clock, fullDate, noonOf } from '../../logic/dates'
import { easyOn } from '../../logic/easy'
import { weightIn } from '../../logic/goals'
import { forgottenWorkout, summaryOf, type PastSet } from '../../logic/session'
import { DISTANCE } from '../../logic/pad'
import { count } from '../../logic/text'
import { distanceUnit, kindOf, secondsRange, speedUnit } from '../../logic/timed'
import type { Data, Exercise, Item } from '../../logic/types'
import { convertDistance } from '../../logic/units'
import { gearOf, minusWeight, plusWeight, showLoad, startWeight } from '../../logic/weights'
import { goInstead } from '../nav'
import { Ask } from '../parts/Ask'
import { Button } from '../parts/Button'
import { NumberPad } from '../parts/NumberPad'
import { PageHead } from '../parts/PageHead'
import { Stepper } from '../parts/Stepper'
import './PastWorkout.css'

interface Part {
  exercise: Exercise
  sets: PastSet[]
}

/** Shows and changes the workout of a day in the past. */
export function PastWorkout({ data, id }: { data: Data; id: string }) {
  const session = data.sessions.find((one) => one.id === id && one.finishedAt !== null)
  const [asking, setAsking] = useState(false)
  if (!session) return <PageHead title="Workout" back={{ page: 'plan' }} backLabel="Back to plan" />
  const parts = session.items.map((item) => ({
    exercise: data.exercises.find((one) => one.id === item.exerciseId)!,
    sets: data.sets
      .filter((set) => set.itemId === item.id)
      .sort((a, b) => a.index - b.index)
      .map((set): PastSet => ({ key: set.id, weight: set.weight, unit: set.unit, reps: set.reps, distance: set.distance, at: set.at })),
  }))
  // A workout that was added later has no time.
  const minutes = session.finishedAt! > session.startedAt ? `, ${count(summaryOf(data, session).minutes, 'minute')}` : ''
  return (
    <>
      <EditSets
        data={data}
        title={fullDate(session.date)}
        info={`${session.name}${minutes}. Tap a set to fix it.`}
        start={parts}
        saveText="Save changes"
        onDelete={() => setAsking(true)}
        onSave={(changed) =>
          savePastSets(id, session.items.map((item, i) => ({ itemId: item.id, exerciseId: item.exerciseId, sets: changed[i]! })))
        }
      />
      {asking && (
        <Ask danger title="Delete this workout?" yes="Delete workout" no="Keep it"
          text="It disappears from your calendar and records. Your next goals use the workout before it. You can’t undo this."
          onNo={() => setAsking(false)}
          onYes={async () => {
            await deleteSession(id)
            goInstead({ page: 'plan' })
          }} />
      )}
    </>
  )
}

/** Adds a workout that was forgotten, filled in from the last one before that day. */
export function AddPast({ data, workoutId, day }: { data: Data; workoutId: string; day: string }) {
  const workout = data.workouts.find((one) => one.id === workoutId)
  const easy = easyOn(data, day) !== undefined
  const [{ items, known }] = useState(() => forgottenWorkout(data, workoutId, noonOf(day), easy))
  if (!workout || items.length === 0) return <PageHead title={fullDate(day)} back={{ page: 'plan' }} backLabel="Back to plan" />
  const parts = items.map(({ item, sets }, i) => ({
    exercise: data.exercises.find((one) => one.id === item.exerciseId)!,
    sets: sets.map((set, j) => ({ ...set, key: `${i}-${j}` })),
  }))
  return (
    <EditSets
      data={data}
      title={fullDate(day)}
      info={known ? `${workout.name}, filled in ${easy ? 'for your easy week' : 'from last time'}. Fix what was different.` : `${workout.name}. Tap a set to fix it.`}
      start={parts}
      saveText="Save workout"
      onSave={(changed) =>
        addPastWorkout(workoutId, day, items.map(({ item }: { item: Omit<Item, 'id'> }, i) => ({ item, done: changed[i]! })))
      }
    />
  )
}

function EditSets({ data, title, info, start, saveText, onSave, onDelete }: {
  data: Data
  title: string
  info: string
  start: Part[]
  saveText: string
  onSave: (sets: PastSet[][]) => Promise<void>
  onDelete?: () => void
}) {
  const [sets, setSets] = useState(() => start.map((part) => part.sets))
  const [open, setOpen] = useState(() => ({ part: Math.max(0, start.findIndex((part) => part.sets.length > 0)), set: 0 }))
  const { settings } = data
  const { unit } = settings
  const part = start[open.part]!
  const current = sets[open.part]?.[open.set]
  const gear = gearOf(part.exercise, settings)

  const changePart = (index: number, next: PastSet[]) => setSets(sets.map((old, i) => (i === index ? next : old)))
  const change = (next: Partial<PastSet>) =>
    changePart(open.part, sets[open.part]!.map((set, i) => (i === open.set ? { ...set, ...next } : set)))
  // A set keeps the unit it was logged in until its weight is changed.
  const setWeight = (weight: number) =>
    change({ weight, unit, ...(current?.distance && { distance: convertDistance(current.distance, current.unit, unit) }) })
  const [typing, setTyping] = useState(false)
  const kind = kindOf(part.exercise.equipment)
  // Minutes go up by one, seconds by five.
  const step = { lift: 1, hold: 5, cardio: 60 }[kind]
  const most = { lift: 99, hold: 3600, cardio: 36_000 }[kind]
  const far = current?.distance && Math.round(convertDistance(current.distance, current.unit, unit) * 100) / 100

  const add = (index: number) => {
    const old = sets[index]!
    const like = old.at(-1)
    const fresh: PastSet = {
      key: newId(),
      weight: like?.weight ?? startWeight(gearOf(start[index]!.exercise, settings), unit),
      unit: like?.unit ?? unit,
      reps: like?.reps ?? secondsRange(start[index]!.exercise, start[index]!.exercise.equipment).low,
    }
    changePart(index, [...old, fresh])
    setOpen({ part: index, set: old.length })
  }
  const drop = () => {
    changePart(open.part, sets[open.part]!.filter((_, i) => i !== open.set))
    setOpen({ ...open, set: Math.max(0, open.set - 1) })
  }

  const weight = current ? weightIn(current, unit, gear) : 0
  const shown = current ? showLoad(current.weight, current.unit, unit, gear) : 0
  const minus = minusWeight(weight, gear)
  const loadName = kind !== 'cardio' ? `Weight (${unit})` : gear.effort === 'level' ? 'Level' : `Speed (${speedUnit(unit)})`

  return (
    <main className="page">
      <PageHead title={title} back={{ page: 'plan' }} backLabel="Back to plan">
        {onDelete && (
          <button type="button" className="danger-link past-delete" aria-label="Delete this workout" onClick={onDelete}>Delete</button>
        )}
      </PageHead>
      <div className="page-body past">
        <p>{info}</p>
        {start.map(({ exercise }, i) => (
          <section key={i}>
            <h2>{exercise.name}</h2>
            <div className="past-sets">
              {sets[i]!.map((set, j) => {
                const text = setText(showLoad(set.weight, set.unit, unit, gearOf(exercise, settings)), set.reps, exercise)
                return (
                  <button key={set.key} type="button" className={text.length > 9 ? 'past-long' : ''}
                    aria-pressed={i === open.part && j === open.set} aria-label={`Set ${j + 1}, ${text}`}
                    onClick={() => setOpen({ part: i, set: j })}>
                    {text}
                  </button>
                )
              })}
              {!(exercise.equipment === 'cardio' && sets[i]!.length > 0) && (
                <button type="button" className="past-add" aria-label={`Add a set of ${exercise.name}`} onClick={() => add(i)}>+</button>
              )}
            </div>
          </section>
        ))}
      </div>
      <div className="past-panel">
        {current && (
          <>
            <div className="between past-title">
              <b>{part.exercise.name}{kind !== 'cardio' && `, set ${open.set + 1}`}</b>
              <button type="button" className="danger-link" onClick={drop}>{kind === 'cardio' ? 'Delete' : 'Delete set'}</button>
            </div>
            {gear.effort !== 'none' && <div className="between past-line">
              <span>{loadName}</span>
              <Stepper big name={loadName.toLowerCase()} value={String(shown)} canLess={minus < weight}
                onLess={() => setWeight(minus)} onMore={() => setWeight(plusWeight(weight, gear))} />
            </div>}
            <div className="between past-line">
              <span>{kind === 'lift' ? 'Reps' : 'Time'}</span>
              <Stepper big name={kind === 'lift' ? 'reps' : 'time'} value={kind === 'lift' ? String(current.reps) : clock(current.reps)}
                canLess={current.reps > step} canMore={current.reps + step <= most}
                onLess={() => change({ reps: current.reps - step })} onMore={() => change({ reps: current.reps + step })} />
            </div>
            {kind === 'cardio' && gear.effort !== 'none' && (
              <button type="button" className="between past-line past-distance" onClick={() => setTyping(true)}>
                <span>Distance (optional)</span>
                <b>{far ? `${far} ${distanceUnit(unit)}` : 'Add'}</b>
              </button>
            )}
          </>
        )}
        <Button disabled={sets.every((list) => list.length === 0)} onClick={async () => {
          await onSave(sets)
          goInstead({ page: 'plan' })
        }}>
          {saveText}
        </Button>
      </div>
      {typing && current && (
        <NumberPad title="Distance" unit={distanceUnit(unit)} doneText="Use this distance" rules={DISTANCE} start={far || undefined}
          onClose={() => setTyping(false)}
          onDone={(value) => {
            setTyping(false)
            change({ distance: value > 0 ? convertDistance(value, unit, current.unit) : undefined })
          }} />
      )}
    </main>
  )
}

function setText(weight: number, reps: number, exercise: Exercise): string {
  if (exercise.equipment === 'cardio') return clock(reps)
  if (exercise.equipment === 'hold') return weight === 0 ? clock(reps) : `${weight} × ${clock(reps)}`
  return exercise.equipment === 'bodyweight' && weight === 0 ? count(reps, 'rep') : `${weight} × ${reps}`
}
