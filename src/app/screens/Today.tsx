import { useState, type ReactNode } from 'react'
import { chooseToday, finishWorkout, startWorkout } from '../../db/actions'
import { addDays, shortDate, weekday } from '../../logic/dates'
import { link } from '../../logic/routes'
import {
  homeToday, inOrder, lastSessionOf, nextItem, nextWorkout, planItems, summaryOf, trainedDays, viewItem, viewOf,
  workoutRows, type View,
} from '../../logic/session'
import { count, inSentence, repsText, weightText } from '../../logic/text'
import type { Data, Session, Workout } from '../../logic/types'
import { useToday } from '../hooks'
import { go } from '../nav'
import { Button } from '../parts/Button'
import { Sheet } from '../parts/Sheet'
import './Today.css'

export function Today({ data, update }: { data: Data; update: ReactNode }) {
  const today = useToday()
  const home = homeToday(data, today)
  return (
    <main className="screen today">
      {home.kind === 'open' && <InProgress data={data} session={home.session} today={today} />}
      {home.kind === 'done' && <DoneToday data={data} session={home.session} today={today} />}
      {home.kind === 'start' && <Start data={data} workout={home.workout} planned={home.planned} today={today} />}
      {home.kind === 'empty' && <Head data={data} today={today} title="Today" />}
      {update && <div className="today-update">{update}</div>}
    </main>
  )
}

/** The name, the date and the last 7 days. */
function Head({ data, today, title, note = '', trainedToday = false, onChange }: {
  data: Data
  today: string
  title: string
  note?: string
  trainedToday?: boolean
  onChange?: () => void
}) {
  const days = [6, 5, 4, 3, 2, 1, 0].map((ago) => addDays(today, -ago))
  const trained = trainedDays(data, days)
  const names = days.slice(0, 6).filter((_, i) => trained[i]).map(weekday)
  const done = trainedToday || trained[6]
  const label = `Last 7 days: trained on ${[...names, ...(done ? ['today'] : [])].join(', ') || 'no day'}${done ? '' : ', today still to do'}`
  return (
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
          <span key={day} className={i === 6 ? 'week-today' : ''}>
            <i className={trained[i] ? 'week-done' : ''} />
            {i === 6 ? 'Today' : weekday(day)}
          </span>
        ))}
      </div>
    </header>
  )
}

function Start({ data, workout, planned, today }: { data: Data; workout: Workout; planned: Workout; today: string }) {
  const [changing, setChanging] = useState(false)
  const views = planItems(data, workout.id).map((item) => ({ item, view: viewItem(data, item, workout.id) }))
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
        note={workout.id === planned.id ? '' : `, instead of ${planned.name}`}
        onChange={isNew ? undefined : () => setChanging(true)}
      />
      {isNew ? (
        <section className="today-card today-card-big">
          <h2 className="today-first">Your first workout</h2>
          <p>Start with a weight that feels easy. From the next workout on, you’ll see what to beat.</p>
          <Button onClick={() => void start(first.item.exerciseId)}>Start with {name}</Button>
        </section>
      ) : (
        <section className="today-card">
          <h2>Next: {first.view.exercise.name}</h2>
          <NextUp view={first.view} />
          <Button size="medium" onClick={() => void start(first.item.exerciseId)}>Start {name}</Button>
        </section>
      )}
      {views.length > 1 && (
        <section className="today-list">
          <h2>After that</h2>
          {views.slice(1).map(({ item, view }) => (
            <button key={item.exerciseId} type="button" onClick={() => void start(item.exerciseId)}>
              <b>
                {view.exercise.name}
                {view.next?.up && <em>{upBy(view)} up</em>}
              </b>
              {view.last ? (
                <>
                  <b>{weightText(view.weight, view.unit, view.gear.equipment)}</b>
                  <span className="today-goals">{repsText(view.rows.map((row) => row.goal))}</span>
                </>
              ) : (
                <span>{count(item.sets, 'set')} of {item.low}–{item.high}</span>
              )}
            </button>
          ))}
        </section>
      )}
      {changing && <Change data={data} current={workout} planned={planned} onClose={() => setChanging(false)} />}
    </>
  )
}

const upBy = (view: View) => `${Math.round((view.weight - view.next!.lastWeight) * 100) / 100} ${view.unit}`

function NextUp({ view }: { view: View }) {
  if (!view.last) {
    return <p className="next-new">Find your starting weight. Pick one you can lift {view.low} to {view.high} times.</p>
  }
  const text = weightText(view.weight, view.unit, view.gear.equipment)
  const isBody = view.gear.equipment === 'bodyweight'
  const small = String(view.weight).length > 3 || view.rows.length > 3
  return (
    <div className="next">
      {isBody ? (
        <span className="next-body">{text}</span>
      ) : (
        <span className={small ? 'next-weight next-weight-small' : 'next-weight'}>
          {view.weight}<span>{view.unit}</span>
        </span>
      )}
      <div className="next-goals" style={{ '--sets': view.rows.length, '--set': view.rows.length > 3 ? '32px' : '44px' }}>
        <span className="next-label">Last</span>
        {view.rows.map((row) => <span key={row.index} className="next-last">{row.last ?? '–'}</span>)}
        <span className="next-label">Goal</span>
        {view.rows.map((row) => <b key={row.index}>{row.goal}</b>)}
      </div>
    </div>
  )
}

function Change({ data, current, planned, onClose }: {
  data: Data
  current: Workout
  planned: Workout
  onClose: () => void
}) {
  const workouts = inOrder(data.workouts).filter((workout) => workoutRows(data, workout.id).length > 0)
  return (
    <Sheet label="What do you want to train?" onClose={onClose}>
      <h2>What do you want to train?</h2>
      <p className="sheet-note">This only changes today. Your plan stays the same.</p>
      <div className="change-list">
        {workouts.map((workout) => {
          const last = lastSessionOf(data, workout.id)
          const info =
            workout.id === planned.id ? 'Planned for today' : last ? `Last done ${shortDate(last.date)}` : 'Not done yet'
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
  return (
    <>
      <Head data={data} today={today} title={session.name} />
      <section className="today-card today-card-big">
        <h2>Workout in progress</h2>
        <p>{openView ? `${openView.exercise.name}, set ${openView.active + 1} of ${openView.rows.length}.` : 'Every set is done.'}</p>
        <div className="today-pair">
          <Button onClick={() => go({ page: 'log' })}>Continue workout</Button>
          <Button kind="dark" className="button-plain" onClick={async () => {
            if (await finishWorkout(session.id)) go({ page: 'summary', id: session.id })
          }}>
            Finish
          </Button>
        </div>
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
                  {one.last || item.weight !== null
                    ? weightText(one.weight, one.unit, one.gear.equipment)
                    : `${count(item.sets, 'set')} of ${item.low}–${item.high}`}
                </span>
              </div>
            )
          })}
        </section>
      )}
    </>
  )
}

function DoneToday({ data, session, today }: { data: Data; session: Session; today: string }) {
  const summary = summaryOf(data, session)
  const next = nextWorkout(data)
  const records = summary.records > 0 ? `, ${count(summary.records, 'new record')}` : ''
  return (
    <>
      <Head data={data} today={today} title="Done for today" trainedToday />
      <section className="today-card today-card-big today-card-done">
        <h2>{session.name}: {count(summary.sets, 'set')}{records}</h2>
        <p>Eat, sleep, and come back{next ? ` for ${next.name}` : ''}.</p>
        <Button kind="dark" size="medium" className="button-plain" onClick={() => go({ page: 'summary', id: session.id })}>
          See the summary
        </Button>
      </section>
      {next && (
        <section className="today-list">
          <h2>Coming up</h2>
          <button type="button" onClick={() => void chooseToday(next.id)}>
            <b>{next.name}</b>
            <span>Next workout</span>
          </button>
        </section>
      )}
    </>
  )
}
