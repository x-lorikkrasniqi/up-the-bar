import { useEffect, useState, type ReactNode } from 'react'
import { newId, saveSchedule, stopEasyWeek } from '../../db/actions'
import { dateRange, fullDate, WEEK } from '../../logic/dates'
import { easyOn, easyPlanned } from '../../logic/easy'
import { link } from '../../logic/routes'
import { changeCycle, changeKind, cycleDay, inTurn, shortNames, trainable, turnsThisWeek } from '../../logic/schedule'
import { inOrder, workoutRows } from '../../logic/session'
import { inSentence } from '../../logic/text'
import type { Data, Schedule, ScheduleKind } from '../../logic/types'
import { useToday } from '../hooks'
import { go } from '../nav'
import { Button } from '../parts/Button'
import { Days, type DayBox } from '../parts/Days'
import { EasySheet } from '../parts/EasySheet'
import { Icon } from '../parts/Icon'
import { Option } from '../parts/Option'
import { Sheet } from '../parts/Sheet'
import { Stepper } from '../parts/Stepper'
import { keepDraft } from '../workoutDraft'
import { Calendar } from './Calendar'
import './Lists.css'

const KINDS: { kind: ScheduleKind; name: string; text: string }[] = [
  { kind: 'fixed', name: 'Fixed days', text: 'The same workout on the same weekday' },
  { kind: 'turns', name: 'Fixed days, taking turns', text: 'Set days, but the workouts alternate' },
  { kind: 'cycle', name: 'Repeating cycle', text: 'A pattern that ignores weekdays, like 3 on, 1 off' },
  { kind: 'any', name: 'Any day', text: 'Do the next workout whenever you go' },
]

const MOST_CYCLE_DAYS = 14

export function Plan({ data, schedule, update }: { data: Data; schedule: Schedule; update: ReactNode }) {
  useEffect(() => keepDraft(null), [])
  const today = useToday()
  /** 'schedule', 'easy', or the day that is being changed. */
  const [open, setOpen] = useState<'schedule' | 'easy' | number | null>(null)
  const close = () => setOpen(null)
  const save = (next: Schedule) => {
    void saveSchedule(next)
    close()
  }

  const names = (workoutId: string) =>
    workoutRows(data, workoutId)
      .map((row) => data.exercises.find((one) => one.id === row.exerciseId)?.name ?? '')
      .map((name, i) => (i === 0 ? name : inSentence(name)))
      .join(', ')

  const pickDay = (index: number, workoutId: string | null) =>
    save(
      schedule.kind === 'cycle'
        ? changeCycle(schedule, index, { workoutId }, today, cycleDay(data, schedule, today))
        : { ...schedule, week: schedule.week.map((id, i) => (i === index ? workoutId : id)), since: today },
    )

  const kind = KINDS.find((one) => one.kind === schedule.kind)!
  const inPlan = schedule.kind === 'cycle' ? schedule.cycle : schedule.week

  return (
    <main className="screen">
      <header className="screen-head plan-head">
        <h1>Plan</h1>
        {update}
      </header>
      <button type="button" className="plan-row" onClick={() => setOpen('schedule')}>
        <span>
          <span>Schedule</span>
          <b>{kind.name}</b>
        </span>
        <Icon name="next" size={20} />
      </button>
      <PlanDays data={data} schedule={schedule} today={today} onOpen={setOpen} onSave={save} />
      <EasyRow data={data} today={today} onOpen={() => setOpen('easy')} />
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
        <div className="plan-buttons">
          <Button kind="quiet" size="small" onClick={() => go({ page: 'new-workout', id: newId() })}>Add workout</Button>
          <a className="button button-quiet button-small" href={link({ page: 'exercises' })}>All exercises</a>
        </div>
      </section>
      <Calendar data={data} today={today} names={names} />

      {open === 'easy' && <EasySheet data={data} today={today} onClose={close} />}
      {open === 'schedule' && (
        <Sheet label="When do you train?" onClose={close}>
          <h2 className="plan-sheet-title">When do you train?</h2>
          <div className="options">
            {KINDS.map((one) => (
              <Option key={one.kind} name={one.name} text={one.text} on={one.kind === schedule.kind}
                onPick={() => save(changeKind(schedule, one.kind, today))} />
            ))}
          </div>
        </Sheet>
      )}
      {typeof open === 'number' && (
        <Sheet label={schedule.kind === 'cycle' ? `Day ${open + 1}` : WEEK[open]!.full} onClose={close}>
          <h2 className="plan-sheet-title">{schedule.kind === 'cycle' ? `Day ${open + 1}` : WEEK[open]!.full}</h2>
          <div className="options">
            {trainable(data).map((workout) => (
              <Option key={workout.id} name={workout.name} text={names(workout.id)} on={inPlan[open] === workout.id}
                onPick={() => pickDay(open, workout.id)} />
            ))}
            <Option name="Rest" on={!inPlan[open]} onPick={() => pickDay(open, null)} />
            {schedule.kind === 'cycle' && schedule.cycle.length > 1 && (
              <Option name="Remove this day" on={false} onPick={() => save(changeCycle(schedule, open, 'remove', today, cycleDay(data, schedule, today)))} />
            )}
          </div>
        </Sheet>
      )}
    </main>
  )
}

/** Starts an easy week, or shows the one that is planned or going on. */
function EasyRow({ data, today, onOpen }: { data: Data; today: string; onOpen: () => void }) {
  const now = easyOn(data, today)
  const week = now ?? easyPlanned(data, today)
  if (!week) {
    return (
      <button type="button" className="plan-easy" onClick={onOpen}>
        Take an easy week
        <Icon name="next" size={20} />
      </button>
    )
  }
  return (
    <section className="plan-easy plan-easy-on">
      <div>
        <b>{now ? 'Easy week' : 'Easy week is planned'}</b>
        <span>{now ? `Until ${fullDate(week.end)}` : dateRange(week.start, week.end)}</span>
      </div>
      <Button kind="dark" size="small" onClick={() => void stopEasyWeek()}>{now ? 'End it' : 'Cancel'}</Button>
    </section>
  )
}

function PlanDays({ data, schedule, today, onOpen, onSave }: {
  data: Data
  schedule: Schedule
  today: string
  onOpen: (day: number) => void
  onSave: (schedule: Schedule) => void
}) {
  const workouts = trainable(data)
  const short = shortNames(workouts)
  // An easy week has every weekday once. The days of a cycle are not dates.
  const easy = schedule.kind !== 'cycle' && easyOn(data, today) !== undefined
  const box = (key: string, day: string, id: string | null | undefined): DayBox => {
    const mark = (id && short.get(id)) || 'Rest'
    return { key, day, mark, on: mark !== 'Rest', easy }
  }

  if (schedule.kind === 'any') {
    return (
      <section className="plan-any">
        <h2>Next up: {inTurn(data)?.name ?? 'nothing yet'}</h2>
        <p>Train whenever you like. Your workouts take turns.</p>
        <div className="between">
          <b>Goal per week</b>
          <Stepper big name="workouts per week" value={String(schedule.goal)}
            canLess={schedule.goal > 1} canMore={schedule.goal < 7}
            onLess={() => onSave({ ...schedule, goal: schedule.goal - 1 })}
            onMore={() => onSave({ ...schedule, goal: schedule.goal + 1 })} />
        </div>
      </section>
    )
  }

  let hint = 'Tap a day to choose its workout.'
  let after = ''
  let days: DayBox[]
  if (schedule.kind === 'fixed') {
    days = WEEK.map((name, i) => {
      const day = box(name.short, name.short, schedule.week[i])
      return { ...day, label: `${name.full}, ${day.mark}, tap to change`, onTap: () => onOpen(i) }
    })
  } else if (schedule.kind === 'turns') {
    const turns = turnsThisWeek(data, today)
    const next = turns.slice(7).flatMap((workout) => (workout ? [short.get(workout.id)!] : []))
    hint = 'Tap a day to train or rest.'
    after = next.length > 0 ? `Next week: ${next.join(', ')}` : 'Pick at least one day.'
    days = WEEK.map((name, i) => {
      const day = box(name.short, name.short, turns[i]?.id)
      return {
        ...day,
        label: `${name.full}, ${day.mark}, tap to switch`,
        onTap: () => onSave({ ...schedule, train: schedule.train.map((on, j) => (j === i ? !on : on)), since: today }),
      }
    })
  } else {
    hint = 'Tap a day to change it.'
    after = `After day ${schedule.cycle.length} it starts again at day 1.`
    days = schedule.cycle.map((id, i) => {
      const day = box(String(i), `Day ${i + 1}`, id)
      return { ...day, label: `Day ${i + 1}, ${day.mark}, tap to change`, onTap: () => onOpen(i) }
    })
    if (days.length < MOST_CYCLE_DAYS) {
      const index = days.length
      days.push({
        key: 'add', day: 'Add', mark: '+', on: false, add: true, label: 'Add a day',
        onTap: () => {
          onSave(changeCycle(schedule, index, { workoutId: null }, today, cycleDay(data, schedule, today)))
          onOpen(index)
        },
      })
    }
  }
  return (
    <section className="plan-days">
      <p>{hint}</p>
      <Days days={days} />
      {after && <p className="plan-after">{after}</p>}
    </section>
  )
}
