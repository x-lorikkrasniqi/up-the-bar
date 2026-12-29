import { useState, type ReactNode } from 'react'
import { chooseToday, hideEasyQuestion, newId, saveMissedAnswer, startWorkout } from '../../db/actions'
import { addDays, clock, fullWeekday, onDay, pastDay, shortDate, weekday } from '../../logic/dates'
import { easyDays, easyOn } from '../../logic/easy'
import { askAboutEasy, type EasyQuestion } from '../../logic/easyAsk'
import { link } from '../../logic/routes'
import { homeToday, missedDays, trainable, upcoming, type MissedQuestion, type Upcoming } from '../../logic/schedule'
import {
  lastSessionOf, lighterStart, nextItem, planItems, summaryOf, trainedDays, viewItem, viewOf, type View,
} from '../../logic/session'
import { count, inSentence, namesText, repsText, weightText } from '../../logic/text'
import { amountsText, loadText, minutesText, planText, setsText } from '../../logic/timed'
import type { Data, Session, Workout } from '../../logic/types'
import { useToday } from '../hooks'
import { useFinish } from '../logging'
import { go } from '../nav'
import { Button } from '../parts/Button'
import { EasySheet } from '../parts/EasySheet'
import { EasyStrip } from '../parts/EasyStrip'
import { Sheet } from '../parts/Sheet'
import { Tiles } from './Tiles'
import './Today.css'

export function Today({ data, update }: { data: Data; update: ReactNode }) {
  const today = useToday()
  const home = homeToday(data, today)
  return (
    <main className="screen today">
      {home.kind === 'open' && <InProgress data={data} session={home.session} today={today} />}
      {home.kind === 'done' && <DoneToday data={data} session={home.session} today={today} />}
      {home.kind === 'start' && home.daysOff !== undefined && (
        <WelcomeBack data={data} workout={home.workout} daysOff={home.daysOff} today={today} />
      )}
      {home.kind === 'start' && home.daysOff === undefined && (
        <Start data={data} workout={home.workout} planned={home.planned} missed={home.missed} today={today} />
      )}
      {home.kind === 'rest' && home.missed && <MissedRest data={data} question={home.missed} today={today} />}
      {home.kind === 'rest' && !home.missed && <RestDay data={data} next={home.next} early={home.early} today={today} />}
      {home.kind === 'empty' && (
        <>
          <Head data={data} today={today} title="Today" rest />
          <section className="today-card today-card-big">
            <h2>Nothing here yet</h2>
            <p>Add the exercises you want to do, in order.</p>
            <Button onClick={() => go({ page: 'new-workout', id: newId() })}>Make a workout</Button>
          </section>
        </>
      )}
      <Tiles data={data} today={today} home={home} />
      {update && <div className="today-update">{update}</div>}
    </main>
  )
}

/** The name, the date and the last 7 days. */
function Head({ data, today, title, note = '', trainedToday = false, rest = false, onChange }: {
  data: Data
  today: string
  title: string
  note?: string
  trainedToday?: boolean
  /** Nothing to do today. */
  rest?: boolean
  onChange?: () => void
}) {
  const days = [6, 5, 4, 3, 2, 1, 0].map((ago) => addDays(today, -ago))
  const trained = trainedDays(data, days)
  const missed = new Set(missedDays(data, today).map((one) => one.day))
  const easy = easyDays(data)
  const names = days.slice(0, 6).filter((_, i) => trained[i]).map(weekday)
  const done = trainedToday || trained[6]
  const lost = days.filter((day) => missed.has(day)).map(weekday)
  const label = `Last 7 days: trained on ${[...names, ...(done ? ['today'] : [])].join(', ') || 'no day'}${lost.length > 0 ? `, missed ${lost.join(', ')}` : ''}${done || rest ? '' : ', today still to do'}`
  return (
    <>
      <header className="today-head">
        <div className={onChange ? 'today-title today-title-tall' : 'today-title'}>
          <div>
            <h1>{title}</h1>
            {onChange && <span>{shortDate(today)}{note}</span>}
          </div>
          {onChange ? (
            <Button kind="quiet" size="small" onClick={onChange}>Change</Button>
          ) : (
            <span>{shortDate(today)}</span>
          )}
        </div>
        <div className="week" role="img" aria-label={label}>
          {days.map((day, i) => (
            <span key={day} className={i < 6 ? '' : rest ? 'week-today week-rest' : 'week-today'}>
              <i className={trained[i] ? (easy.has(day) ? 'week-done week-easy' : 'week-done') : missed.has(day) ? 'week-missed' : ''} />
              {i === 6 ? 'Today' : weekday(day)}
            </span>
          ))}
        </div>
      </header>
      <EasyStrip data={data} today={today} />
    </>
  )
}

function Start({ data, workout, planned, missed, today }: {
  data: Data
  workout: Workout
  planned?: Workout
  missed?: MissedQuestion
  today: string
}) {
  const [changing, setChanging] = useState(false)
  const [planning, setPlanning] = useState(false)
  const easy = easyOn(data, today) !== undefined
  // One question at a time.
  const question = missed ? undefined : askAboutEasy(data, today)
  const views = planItems(data, workout.id, easy).map((item) => ({ item, view: viewItem(data, item, workout.id, undefined, easy) }))
  const first = views[0]!
  const isNew = !data.sessions.some((session) => session.finishedAt !== null)
  const start = async (exerciseId: string) => {
    await startWorkout(workout.id, exerciseId)
    go({ page: 'log' })
  }
  const name = inSentence(first.view.exercise.name)
  return (
    <>
      <Head
        data={data}
        today={today}
        title={workout.name}
        note={!planned || workout.id === planned.id ? '' : `, instead of ${planned.name}`}
        onChange={isNew || missed ? undefined : () => setChanging(true)}
      />
      {missed && <MissedBusy question={missed} workout={workout} today={today} />}
      {question && <EasyAsk question={question} onOpen={() => setPlanning(true)} />}
      {isNew ? (
        <section className="today-card today-card-big">
          <h2 className="today-first">Your first workout</h2>
          <p>Start with a weight that feels easy. From the next workout on, you’ll see what to beat.</p>
          <Button onClick={() => void start(first.item.exerciseId)}>Start with {name}</Button>
        </section>
      ) : (
        <section className="today-card">
          <div className="next-title">
            <h2>{missed ? 'Today' : 'Next'}: {first.view.exercise.name}</h2>
            {first.view.easy && first.view.normal && first.view.normal.weight !== first.view.weight && (
              <span>Normal: {weightText(first.view.normal.weight, first.view.unit, first.view.gear.equipment)}</span>
            )}
          </div>
          <NextUp view={first.view} small={question !== undefined} />
          <Button size="medium" kind={missed || question ? 'light' : 'main'} onClick={() => void start(first.item.exerciseId)}>
            Start {missed ? inSentence(workout.name) : name}
          </Button>
        </section>
      )}
      {views.length > 1 && (
        <section className="today-list">
          <h2>After that</h2>
          {views.slice(1).map(({ item, view }) => (
            <button key={item.exerciseId} type="button" onClick={() => void start(item.exerciseId)}>
              <b>
                {view.exercise.name}
                {view.next?.up && !easy && <em>{upBy(view)} up</em>}
              </b>
              {view.last ? (
                <>
                  <b>{loadText(view.weight, view.unit, view.gear)}</b>
                  <span className="today-goals">{shortGoal(view, easy)}</span>
                </>
              ) : (
                <span>{setsText(item.sets, item.low, item.high, view.exercise.equipment)}</span>
              )}
            </button>
          ))}
        </section>
      )}
      {isNew && (
        <a className="today-soon" href={link({ page: 'progress' })}>
          <b>Progress and records</b>
          <span>They show up here after your first workout.</span>
        </a>
      )}
      {planning && <EasySheet data={data} today={today} onClose={() => setPlanning(false)} />}
      {changing && <Change data={data} current={workout} planned={planned} onClose={() => setChanging(false)} />}
    </>
  )
}

function EasyAsk({ question, onOpen }: { question: EasyQuestion; onOpen: () => void }) {
  const why = question.why === 'stuck'
    ? `${namesText(question.names)} haven’t gone up in 3 workouts.`
    : `You asked for a reminder every ${question.weeks} weeks.`
  return (
    <section className="today-card today-card-big easy-ask">
      <h2>Time for an easy week?</h2>
      <p>{why} A lighter week can help you recover.</p>
      <div className="today-pair">
        <Button size="medium" onClick={onOpen}>See easy week</Button>
        <Button size="medium" kind="dark" className="button-plain" onClick={() => void hideEasyQuestion()}>Not now</Button>
      </div>
    </section>
  )
}

const upBy = (view: View) => {
  const more = Math.round((view.weight - view.next!.lastWeight) * 100) / 100
  return view.gear.effort === 'level' ? count(more, 'level') : loadText(more, view.unit, { ...view.gear, equipment: view.kind === 'cardio' ? 'cardio' : 'machine' })
}

/** "11, 10, 9", "0:50, 0:45, 0:40" or "22 minutes". In an easy week only the sets. */
function shortGoal(view: View, easy: boolean): string {
  if (view.kind === 'cardio') return minutesText(view.rows[0]!.goal)
  return easy ? count(view.rows.length, 'set') : amountsText(view.rows.map((row) => row.goal), view.exercise.equipment)
}

function NextUp({ view, small: smaller }: { view: View; small: boolean }) {
  if (view.kind !== 'lift') return <NextTimed view={view} />
  if (!view.last) {
    return <p className="next-new">Find your starting weight. Pick one you can lift {view.low} to {view.high} times.</p>
  }
  const text = weightText(view.weight, view.unit, view.gear.equipment)
  const isBody = view.gear.equipment === 'bodyweight'
  const small = smaller || String(view.weight).length > 3 || view.rows.length > 3 || view.easy
  return (
    <div className="next">
      {isBody ? (
        <span className="next-body">{text}</span>
      ) : (
        <span className={small ? 'next-weight next-weight-small' : 'next-weight'}>
          {view.weight}<span>{view.unit}</span>
        </span>
      )}
      {view.easy ? (
        <span className="next-easy">{count(view.rows.length, 'set')} of {view.low}</span>
      ) : (
        <div className="next-goals" style={{ '--sets': view.rows.length, '--set': view.rows.length > 3 ? '32px' : '44px' }}>
          <span className="next-label">Last</span>
          {view.rows.map((row) => <span key={row.index} className="next-last">{row.last ?? '–'}</span>)}
          <span className="next-label">Goal</span>
          {view.rows.map((row) => <b key={row.index}>{row.goal}</b>)}
        </div>
      )}
    </div>
  )
}

/** Holds and cardio: the goal is the big number. */
function NextTimed({ view }: { view: View }) {
  const { kind, weight, unit, gear, rows, last } = view
  const load = kind === 'hold' && weight === 0 ? '' : loadText(weight, unit, gear)
  const goal = rows[0]!.goal
  return (
    <div className="next">
      <span className="next-weight next-weight-small">
        {kind === 'hold' ? goal : goal % 60 === 0 ? goal / 60 : clock(goal)}<span>{kind === 'hold' ? 'seconds' : 'minutes'}</span>
      </span>
      <span className="next-timed">
        {kind === 'hold' && <b>{count(rows.length, 'set')}</b>}
        {load && <b>{load}</b>}
        {last && !view.easy && !view.back && <span>Last time {amountsText(last.sets.map((set) => set.reps), gear.equipment)}</span>}
      </span>
    </div>
  )
}

function Change({ data, current, planned, onClose }: {
  data: Data
  current: Workout
  planned?: Workout
  onClose: () => void
}) {
  return (
    <Sheet label="What do you want to train?" onClose={onClose}>
      <h2>What do you want to train?</h2>
      <p className="sheet-note">This only changes today. Your plan stays the same.</p>
      <div className="change-list">
        {trainable(data).map((workout) => {
          const last = lastSessionOf(data, workout.id)
          const info =
            workout.id === planned?.id ? 'Planned for today' : last ? `Last done ${shortDate(last.date)}` : 'Not done yet'
          return (
            <button key={workout.id} type="button" aria-current={workout.id === current.id || undefined} onClick={() => {
              onClose()
              void chooseToday(workout.id)
            }}>
              <b>{workout.name}</b>
              <span>{info}</span>
            </button>
          )
        })}
        <a href={link({ page: 'library', target: { to: 'start' } })}>
          <b>Empty workout</b>
          <span>Pick exercises as you go</span>
        </a>
      </div>
    </Sheet>
  )
}

function InProgress({ data, session, today }: { data: Data; session: Session; today: string }) {
  const current = session.items.find((item) => item.id === session.current)!
  const view = viewOf(data, session, current)
  const open = view.done ? nextItem(data, session, current.id) : current
  const openView = open && viewOf(data, session, open)
  const rest = session.items.filter(
    (item) => item.id !== open?.id && data.sets.filter((set) => set.itemId === item.id).length < item.sets,
  )
  const { finish, question } = useFinish(data, session)
  return (
    <>
      <Head data={data} today={today} title={session.name} />
      <section className="today-card today-card-big">
        <h2>Workout in progress</h2>
        <p>{openView ? openText(openView) : 'Every set is done.'}</p>
        <div className="today-pair">
          <Button onClick={() => go({ page: 'log' })}>Continue workout</Button>
          <Button kind="dark" className="button-plain" onClick={finish}>Finish</Button>
        </div>
        {question}
      </section>
      {rest.length > 0 && (
        <section className="today-list">
          <h2>Still to do</h2>
          {rest.map((item) => {
            const one = viewOf(data, session, item)
            return (
              <div key={item.id}>
                <b>{one.exercise.name}</b>
                <span>
                  {one.kind === 'cardio'
                    ? minutesText(one.rows[0]!.goal)
                    : one.last || item.weight !== null
                      ? loadText(one.weight, one.unit, one.gear)
                      : setsText(item.sets, item.low, item.high, one.exercise.equipment)}
                </span>
              </div>
            )
          })}
        </section>
      )}
    </>
  )
}

const openText = (view: View) =>
  view.kind === 'cardio' ? `${view.exercise.name}.` : `${view.exercise.name}, set ${view.active + 1} of ${view.rows.length}.`

function DoneToday({ data, session, today }: { data: Data; session: Session; today: string }) {
  const summary = summaryOf(data, session)
  const next = upcoming(data, today, 2)
  const records = summary.records > 0 ? `, ${count(summary.records, 'new record')}` : ''
  return (
    <>
      <Head data={data} today={today} title="Done for today" trainedToday />
      <section className={`today-card today-card-big today-card-done ${session.easy ? 'today-card-easy' : ''}`}>
        <h2>{session.name}: {summary.sets > 0 ? count(summary.sets, 'set') : count(summary.minutes, 'minute')}{records}</h2>
        <p>Eat, sleep, and come back{comeBack(today, next[0])}.</p>
        <Button kind="dark" size="medium" className="button-plain" onClick={() => go({ page: 'summary', id: session.id })}>
          See the summary
        </Button>
      </section>
      <ComingUp next={next} />
    </>
  )
}

function comeBack(today: string, next: Upcoming | undefined): string {
  if (!next) return ''
  return next.day ? ` ${onDay(today, next.day)}` : ` for ${next.workout.name}`
}

/** "Thursday and Saturday don't move." */
function stay(today: string, next: Upcoming[]): string {
  const days = next.flatMap(({ day }) => (day ? [onDay(today, day).replace(/^on /, '')] : []))
  if (days.length === 0) return ''
  return ` If you do it today, ${days.join(' and ')} ${days.length === 1 ? 'doesn’t' : 'don’t'} move.`
}

function MissedRest({ data, question, today }: { data: Data; question: MissedQuestion; today: string }) {
  const { missed, workout } = question
  const next = upcoming(data, today, 2)
  return (
    <>
      <Head data={data} today={today} title="Rest day" rest />
      <section className="today-card today-card-big today-missed">
        <h2>You missed {workout.name} {pastDay(today, missed.day)}</h2>
        <p>Your goals stay the same.{stay(today, next)}</p>
        <div className="today-pair">
          <Button size="medium" onClick={() => void chooseToday(workout.id)}>Do it today</Button>
          <Button size="medium" kind="dark" onClick={() => void saveMissedAnswer(question, 'skip')}>Skip it</Button>
        </div>
      </section>
      <ComingUp next={next} />
    </>
  )
}

function MissedBusy({ question, workout: planned, today }: { question: MissedQuestion; workout: Workout; today: string }) {
  const { missed, workout, freeDay, canMove } = question
  const free = freeDay && onDay(today, freeDay)
  return (
    <section className="today-card today-card-big today-missed today-busy">
      <h2>You missed {workout.name} {pastDay(today, missed.day)}</h2>
      <p>Today is {planned.name}.{free && ` Your next free day is ${free.replace(/^on /, '')}.`}</p>
      {free && (
        <Button size="medium" onClick={() => void saveMissedAnswer(question, 'later')}>Do {workout.name} {free}</Button>
      )}
      <div className={canMove ? 'today-pair' : ''}>
        {canMove && (
          <Button size="medium" kind="dark" onClick={() => void saveMissedAnswer(question, 'moved')}>Move all back a day</Button>
        )}
        <Button size="medium" kind="dark" onClick={() => void saveMissedAnswer(question, 'skip')}>Skip it</Button>
      </div>
    </section>
  )
}

function WelcomeBack({ data, workout, daysOff, today }: { data: Data; workout: Workout; daysOff: number; today: string }) {
  const views = planItems(data, workout.id).map((item) => viewItem(data, item, workout.id))
  const lighter = views.flatMap((view) => {
    const now = view.next && lighterStart(view.next, view.gear)
    return view.next && now !== undefined && now < view.next.lastWeight ? [{ view, before: view.next.lastWeight, now }] : []
  })
  const start = async (back: boolean) => {
    await startWorkout(workout.id, undefined, back)
    go({ page: 'log' })
  }
  return (
    <>
      <Head data={data} today={today} title={workout.name} />
      <section className="today-card today-card-big today-back">
        <h2>Welcome back</h2>
        <p>It’s been {daysOff} days. Start about 10% lighter today, then build back up.</p>
        {lighter.length > 0 && (
          <table>
            <thead><tr><th aria-label="Exercise" /><th>Before</th><th>Today</th></tr></thead>
            <tbody>
              {lighter.map(({ view, before, now }) => (
                <tr key={view.exercise.id}>
                  <th scope="row">{view.exercise.name}</th>
                  <td>{weightText(before, view.unit, view.gear.equipment)}</td>
                  <td>{weightText(now, view.unit, view.gear.equipment)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Button size="medium" onClick={() => void start(true)}>Start lighter</Button>
        <Button size="medium" kind="dark" className="button-plain" onClick={() => void start(false)}>Use my old weights</Button>
      </section>
    </>
  )
}

function ComingUp({ next }: { next: Upcoming[] }) {
  if (next.length === 0) return null
  return (
    <section className="today-list">
      <h2>Coming up</h2>
      {next.map(({ day, workout }) => (
        <button key={day ?? 'any'} type="button" onClick={() => void chooseToday(workout.id)}>
          <b>{workout.name}</b>
          <span>{day ? shortDate(day) : 'Next workout'}</span>
        </button>
      ))}
    </section>
  )
}

function RestDay({ data, next, early, today }: { data: Data; next?: Upcoming; early?: Session; today: string }) {
  const when = next?.day ? onDay(today, next.day) : ''
  const easy = easyOn(data, next?.day ?? today) !== undefined
  const views = next
    ? planItems(data, next.workout.id, easy).map((item) => ({ item, view: viewItem(data, item, next.workout.id, undefined, easy) }))
    : []
  const known = !easy && views.some(({ view }) => view.last)
  return (
    <>
      <Head data={data} today={today} title="Rest day" rest />
      <section className="today-card today-card-big">
        <h2>{next ? `Next: ${next.workout.name} ${when}` : 'No training days yet'}</h2>
        <p>
          {early
            ? `Done early on ${fullWeekday(early.date)}: ${early.name}.`
            : next ? 'Nothing to do today. Rest is part of the plan.' : 'Choose your training days in Plan.'}
        </p>
        <Button kind="dark" size="medium" className="button-plain"
          onClick={() => void chooseToday((next?.workout ?? trainable(data)[0]!).id)}>
          Train today instead
        </Button>
      </section>
      {views.length > 0 && (
        <section className="today-list">
          <h2>{known ? `What to beat ${when}` : 'Coming up'}</h2>
          {views.map(({ item, view }) => (
            <div key={view.exercise.id}>
              <b>{view.exercise.name}</b>
              <span>
                {view.last
                  ? view.kind === 'lift'
                    ? `${weightText(view.weight, view.unit, view.gear.equipment)} for ${repsText(view.rows.map((row) => row.goal))}`
                    : planText(view.weight, view.unit, view.gear, view.rows.map((row) => row.goal))
                  : setsText(item.sets, item.low, item.high, view.exercise.equipment)}
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  )
}
