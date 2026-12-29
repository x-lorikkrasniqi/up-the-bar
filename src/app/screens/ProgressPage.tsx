import { useState, type ReactNode } from 'react'
import { startWorkout } from '../../db/actions'
import { dayMonth, shortDate, withYear } from '../../logic/dates'
import {
  drawChart, easyBetween, gainText, loggedExercises, PROGRESS_TITLES, progressOf, ticksFor, valueText, type Progress,
} from '../../logic/progress'
import { homeToday } from '../../logic/schedule'
import { count } from '../../logic/text'
import type { Data, EasyWeek } from '../../logic/types'
import { useToday } from '../hooks'
import { go, goInstead } from '../nav'
import { Button } from '../parts/Button'
import { Icon } from '../parts/Icon'
import { Sheet } from '../parts/Sheet'
import './ProgressPage.css'

export function ProgressPage({ data, id, update }: { data: Data; id?: string; update: ReactNode }) {
  const today = useToday()
  const [picking, setPicking] = useState(false)
  const exercises = loggedExercises(data)
  const progress = progressOf(data, id ?? '') ?? (exercises[0] && progressOf(data, exercises[0].id))
  if (!progress) return <Empty data={data} today={today} update={update} />
  const { exercise, by, records } = progress
  return (
    <main className="screen">
      <header className="screen-head progress-head">
        <h1>Progress</h1>
        {update}
      </header>
      <button type="button" className="progress-pick" aria-label={`${exercise.name}, choose another exercise`} onClick={() => setPicking(true)}>
        <span>{exercise.name}</span>
        <Icon name="down" />
      </button>
      <div className="progress">
        <h2>{PROGRESS_TITLES[by]}</h2>
        <p>{gainText(progress, today) ?? 'After two workouts, you’ll see a line.'}</p>
        <Chart progress={progress} weeks={data.easyWeeks} today={today} />
        <h2 className="progress-records">Records</h2>
        <dl className={records.length > 3 ? 'progress-many' : ''}>
          {records.map((record) => (
            <div key={record.name}>
              <dt>{record.name}<span>{withYear(shortDate(record.day), record.day, today)}</span></dt>
              <dd>{record.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {picking && (
        <Pick data={data} current={exercise.id} onClose={() => setPicking(false)} onPick={(next) => {
          setPicking(false)
          goInstead({ page: 'progress', id: next })
        }} />
      )}
    </main>
  )
}

const BOX = { left: 34, right: 346, top: 54, bottom: 190 }

function Chart({ progress, weeks, today }: { progress: Progress; weeks: EasyWeek[]; today: string }) {
  const { points, exercise } = progress
  const first = points[0]!
  const last = points.at(-1)!
  const alone = points.length === 1
  // A single point is not on the edge, so it does not touch the numbers.
  const box = alone ? { ...BOX, left: 44 } : BOX
  const { ticks, line, dots, strips, end } = drawChart(points, weeks, box, ticksFor(points.map((one) => one.value)))
  const day = (one: string) => withYear(dayMonth(one, true), one, today)
  const value = valueText(progress, last.value)
  // The number at the end is as high as "Easy week" when the line ends at the top.
  const clear = end.y - 16 < 58 ? BOX.right - value.length * 10 : BOX.right
  const easy = easyBetween(weeks, points).length
  const label = alone
    ? `Chart: ${exercise.name}, ${value} on ${day(first.day)}`
    : `Line chart: ${exercise.name} goes from ${valueText(progress, first.value)} on ${day(first.day)} to ${value} on ${day(last.day)}` +
      (easy > 0 ? `, with ${count(easy, 'easy week')}` : '')
  return (
    <svg className="chart" viewBox="0 0 354 222" role="img" aria-label={label}>
      {ticks.map((tick) => (
        <g key={tick.value}>
          <line x1="34" x2="350" y1={tick.y} y2={tick.y} />
          <text x="0" y={tick.y + 5}>{tick.value}</text>
        </g>
      ))}
      {strips.map((strip) => (
        <g key={strip.x} className="chart-easy">
          <rect x={strip.x} y="50" width={strip.width} height="140" rx={Math.min(4, strip.width / 2)} />
          {strip.label && strip.x + strip.width / 2 + 34 < clear && (
            <text x={strip.x + strip.width / 2} y="42" textAnchor="middle">Easy week</text>
          )}
        </g>
      ))}
      {dots && <path className="chart-dots" d={dots} />}
      {!alone && <path className="chart-line" d={line} />}
      <circle cx={end.x} cy={end.y} r="7" />
      <text className="chart-end" x={alone ? 34 : 352} y={end.y - 16} textAnchor={alone ? 'start' : 'end'}>{value}</text>
      <text x="34" y="216">{day(first.day)}</text>
      {!alone && <text x="350" y="216" textAnchor="end">{day(last.day)}</text>}
    </svg>
  )
}

function Pick({ data, current, onPick, onClose }: {
  data: Data
  current: string
  onPick: (id: string) => void
  onClose: () => void
}) {
  const [search, setSearch] = useState('')
  const word = search.trim().toLowerCase()
  const hits = loggedExercises(data).filter((one) => one.name.toLowerCase().includes(word))
  return (
    <Sheet label="Choose an exercise" onClose={onClose}>
      <div className="pick">
        <h2>Choose an exercise</h2>
        <input className="field" type="search" aria-label="Search exercises" placeholder="Search" value={search}
          onChange={(event) => setSearch(event.target.value)} />
        <div className="pick-list">
          {hits.map((one) => {
            const progress = progressOf(data, one.id)!
            return (
              <button key={one.id} type="button" aria-pressed={one.id === current} onClick={() => onPick(one.id)}>
                <b>{one.name}</b>
                <span>{valueText(progress, progress.points.at(-1)!.value)}</span>
              </button>
            )
          })}
          {hits.length === 0 && <p>You haven’t logged an exercise with that name.</p>}
        </div>
      </div>
    </Sheet>
  )
}

function Empty({ data, today, update }: { data: Data; today: string; update: ReactNode }) {
  const start = async () => {
    const home = homeToday(data, today)
    if (home.kind === 'start') await startWorkout(home.workout.id)
    // On a rest day, Home asks what to do.
    go({ page: home.kind === 'start' || home.kind === 'open' ? 'log' : 'today' })
  }
  return (
    <main className="page">
      <header className="screen-head progress-head">
        <h1>Progress</h1>
        {update}
      </header>
      <div className="page-body progress-empty">
        <svg viewBox="0 0 350 180" aria-hidden="true">
          {[20, 90, 160].map((y) => <line key={y} x1="0" x2="350" y1={y} y2={y} />)}
          <path d="M10 145 L330 40" />
          <circle cx="10" cy="145" r="7" />
        </svg>
        <h2>Your line starts here</h2>
        <p>Log a workout to get your first point and your first records. After two, you’ll see a line.</p>
      </div>
      <div className="page-foot page-foot-tabs">
        <Button onClick={() => void start()}>Start first workout</Button>
      </div>
    </main>
  )
}
