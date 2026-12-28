import { useRef, useState } from 'react'
import { beginPlan, newId, saveSettings } from '../../db/actions'
import { WEEK } from '../../logic/dates'
import { exerciseOf, PLANS, weekOf } from '../../logic/plans'
import type { SetupStep } from '../../logic/routes'
import { makeSchedule } from '../../logic/schedule'
import { count } from '../../logic/text'
import type { ScheduleKind } from '../../logic/types'
import { tryImport } from '../backupText'
import { useToday } from '../hooks'
import { go, goInstead } from '../nav'
import { Button } from '../parts/Button'
import { Days } from '../parts/Days'
import { Option } from '../parts/Option'
import { PageHead } from '../parts/PageHead'
import { getChoices, keepChoices, keepWaitingSchedule, type SetupChoices } from '../setupDraft'
import './Setup.css'

const WHEN: { kind: ScheduleKind; name: string; text: string }[] = [
  { kind: 'fixed', name: 'Fixed days', text: 'The same workout on the same weekday. Good for most people.' },
  { kind: 'turns', name: 'Fixed days, taking turns', text: 'Set days, but the workouts alternate' },
  { kind: 'cycle', name: 'Repeating cycle', text: 'For example 3 days on, 1 day off' },
  { kind: 'any', name: 'Any day', text: 'Do the next workout whenever you go' },
]

const OWN = PLANS.length

export function Setup({ step }: { step: SetupStep }) {
  const [choices, setChoices] = useState(getChoices)
  const today = useToday()
  const change = (next: Partial<SetupChoices>) => {
    const changed = { ...choices, ...next }
    setChoices(changed)
    keepChoices(changed)
  }
  const pickPlan = (plan: number) => change({ plan, days: PLANS[plan]?.days ?? [0, 2, 4] })
  const { unit, kind, days } = choices
  const plan = PLANS[choices.plan]

  if (step === 'plans') {
    return <PlanDetail index={Math.min(choices.plan, OWN - 1)} onPick={pickPlan} onUse={() => go({ page: 'setup', id: '3' })} />
  }

  const start = async () => {
    if (plan) {
      await beginPlan(plan, kind, days, unit)
      goInstead({ page: 'today' })
      return
    }
    const workoutId = newId()
    await saveSettings({ unit })
    keepWaitingSchedule({ workoutId, schedule: makeSchedule({ kind, days, workoutIds: [workoutId], today }) })
    go({ page: 'new-workout', id: workoutId })
  }

  const number = Number(step)
  return (
    <main className="page setup">
      <div className="setup-bars" role="img" aria-label={`Step ${number} of 3`}>
        {[1, 2, 3].map((n) => <span key={n} className={n <= number ? 'setup-bar-on' : ''} />)}
      </div>
      {step === '1' && <Hello unit={unit} onUnit={(next) => change({ unit: next })} />}
      {step === '2' && (
        <div className="setup-body">
          <h1>What do you want to train?</h1>
          <div className="options">
            {PLANS.map((one, i) => (
              <Option key={one.name} big name={one.name} text={one.text} side={count(one.days.length, 'day')}
                on={i === choices.plan} onPick={() => pickPlan(i)} />
            ))}
            <Option big name="Build my own" text="Choose your own exercises and days." on={!plan} onPick={() => pickPlan(OWN)} />
          </div>
          {plan && (
            <button type="button" className="setup-link setup-link-left" onClick={() => go({ page: 'setup', id: 'plans' })}>
              See what’s in it
            </button>
          )}
        </div>
      )}
      {step === '3' && (
        <div className="setup-body">
          <h1>When will you train?</h1>
          <div className="options">
            {WHEN.map((one) => (
              <Option key={one.kind} big name={one.name} text={one.text} on={one.kind === kind}
                onPick={() => change({ kind: one.kind })} />
            ))}
          </div>
          {(kind === 'fixed' || kind === 'turns') && (
            <div className="setup-days">
              <p>Tap your training days</p>
              <Days picking days={WEEK.map((name, i) => {
                const on = days.includes(i)
                const mark = !on ? 'Rest' : plan ? weekOf(plan, days)[i]!.short : 'Train'
                return {
                  key: name.short, day: name.short, mark, on, label: `${name.full}, ${mark}`,
                  onTap: () => change({ days: on ? days.filter((day) => day !== i) : [...days, i].sort((a, b) => a - b) }),
                }
              })} />
            </div>
          )}
          <p className="setup-note">{note(choices)}</p>
        </div>
      )}
      <div className="setup-foot">
        {step !== '1' && (
          <Button kind="quiet" onClick={() => go({ page: 'setup', id: step === '3' ? '2' : '1' })}>Back</Button>
        )}
        {step === '3' ? (
          <Button disabled={(kind === 'fixed' || kind === 'turns') && days.length === 0} onClick={() => void start()}>
            {plan ? 'Start' : 'Make a workout'}
          </Button>
        ) : (
          <Button onClick={() => go({ page: 'setup', id: step === '1' ? '2' : '3' })}>Continue</Button>
        )}
      </div>
      {step === '1' && <HaveBackup />}
    </main>
  )
}

function note({ plan: index, kind, days }: SetupChoices): string {
  const plan = PLANS[index]
  if (kind === 'cycle') {
    const names = plan?.workouts.map((workout) => workout.short) ?? ['Train']
    return `Starts today: ${names.join(', ')}, rest, then again. You can change it in Plan.`
  }
  if (kind === 'any') return 'No days to pick. The app shows the next workout whenever you open it.'
  if (days.length === 0) return 'Pick at least one day.'
  if (plan && days.length !== plan.days.length) {
    return `This plan is made for ${plan.days.length} days. You picked ${days.length}, and that’s fine.`
  }
  return 'You can change this later in Plan.'
}

function Hello({ unit, onUnit }: { unit: SetupChoices['unit']; onUnit: (unit: SetupChoices['unit']) => void }) {
  return (
    <div className="setup-body setup-hello">
      <h1>{unit === 'kg' ? 'Up the kilos.' : 'Up the weight.'}</h1>
      <p>Up the Bar remembers what you lifted and tells you what to beat.</p>
      <h2>Weights in</h2>
      <div className="setup-units" role="group" aria-label="Weights in">
        {(['kg', 'lb'] as const).map((one) => (
          <button key={one} type="button" aria-pressed={one === unit} onClick={() => onUnit(one)}>{one}</button>
        ))}
      </div>
    </div>
  )
}

function HaveBackup() {
  const picker = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState('')
  const read = async (file: File | undefined) => {
    if (!file) return
    const wrong = await tryImport(file)
    if (wrong) setProblem(wrong)
    else goInstead({ page: 'today' })
  }
  return (
    <>
      <p className="setup-problem" role="status">{problem}</p>
      <button type="button" className="setup-link" onClick={() => picker.current?.click()}>I have a backup</button>
      <input ref={picker} type="file" accept=".json,application/json" hidden onChange={(event) => {
        void read(event.target.files?.[0])
        event.target.value = ''
      }} />
    </>
  )
}

function PlanDetail({ index, onPick, onUse }: { index: number; onPick: (index: number) => void; onUse: () => void }) {
  const plan = PLANS[index]!
  const week = weekOf(plan, plan.days)
  return (
    <main className="page">
      <PageHead title="Ready-made plans" back={{ page: 'setup', id: '2' }} backLabel="Back to setup" />
      <div className="choices detail-tabs" role="group" aria-label="Plans" style={{ '--columns': 2 }}>
        {PLANS.map((one, i) => (
          <button key={one.tab} type="button" className="choice" aria-pressed={i === index} onClick={() => onPick(i)}>
            {one.tab}
          </button>
        ))}
      </div>
      <div className="page-body detail">
        <Days days={WEEK.map((name, i) => ({
          key: name.short, day: name.short, mark: week[i]?.short ?? 'Rest', on: week[i] !== undefined,
        }))} />
        {plan.workouts.map((workout) => (
          <section key={workout.id}>
            <h2>{workout.name}</h2>
            {workout.exercises.map((id) => {
              const { name, low, high } = exerciseOf(id)
              return <p key={id}><span>{name}</span><span>3 sets of {low}–{high}</span></p>
            })}
          </section>
        ))}
      </div>
      <div className="page-foot">
        <Button onClick={onUse}>Use this plan</Button>
      </div>
    </main>
  )
}
