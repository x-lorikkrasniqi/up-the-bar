import { setTaken } from '../../db/actions'
import { clock, shortDate, withYear } from '../../logic/dates'
import { backupAge, drawChart, gainText, mainProgress, newestRecord, valueText } from '../../logic/progress'
import { link } from '../../logic/routes'
import type { Home } from '../../logic/schedule'
import { workoutRows } from '../../logic/session'
import { inTimeOrder, isTaken } from '../../logic/supplements'
import { kindOf } from '../../logic/timed'
import type { Data } from '../../logic/types'
import { show } from '../../logic/units'
import { Icon } from '../parts/Icon'
import './Tiles.css'

const NAMES = { max: ' max (est.)', reps: ', most reps', hold: ', longest hold', cardio: ', longest time' }
const LINE = { left: 4, right: 144.4, top: 6.4, bottom: 45.1 }

/** The exercises of the workout that Home is about. */
function exercisesOn(data: Data, home: Home): string[] {
  if (home.kind === 'open' || home.kind === 'done') return home.session.items.map((item) => item.exerciseId)
  const workout = home.kind === 'start' ? home.workout : home.kind === 'rest' ? home.next?.workout : undefined
  return workout ? workoutRows(data, workout.id).map((row) => row.exerciseId) : []
}

/** Small boxes at the end of Home. Progress and backup start after the first finished workout. */
export function Tiles({ data, today, home }: { data: Data; today: string; home: Home }) {
  const trained = data.sessions.some((session) => session.finishedAt !== null)
  if (!trained && data.supplements.length === 0) return null
  const progress = mainProgress(data, exercisesOn(data, home))
  const record = newestRecord(data)
  const isTimed = record && kindOf(record.exercise.equipment) !== 'lift'
  const backup = backupAge(data, today)
  const { unit } = data.settings
  const chart = progress && drawChart(progress.points, [], LINE)
  const last = progress?.points.at(-1)
  return (
    <section className="tiles" aria-label="Progress and backup">
      {progress && chart && last && (
        <a className="tile" href={link({ page: 'progress', id: progress.exercise.id })}>
          <span>{progress.exercise.name}{NAMES[progress.by]}</span>
          <svg viewBox="0 0 150 52" aria-hidden="true">
            <path d={chart.line} />
            <circle cx={chart.end.x} cy={chart.end.y} r="4.5" />
          </svg>
          <b>{valueText(progress, last.value)}</b>
          <span>{gainText(progress, today, true) ?? withYear(shortDate(last.day), last.day, today)}</span>
        </a>
      )}
      {record && (
        <a className="tile" href={link({ page: 'progress', id: record.exercise.id })}>
          <span>Newest record</span>
          <span className="tile-record">
            {isTimed ? clock(record.set.reps) : record.set.weight > 0 ? show(record.set.weight, record.set.unit, unit) : record.set.reps}
            {!isTimed && <small>{record.set.weight > 0 ? unit : 'reps'}</small>}
          </span>
          <b>{record.exercise.name}</b>
          <span>
            {record.day === today ? 'Today' : withYear(shortDate(record.day), record.day, today)}
          </span>
        </a>
      )}
      {inTimeOrder(data.supplements).map(({ id, name, time }) => {
        const taken = isTaken(data, id, today)
        return (
          <button key={id} type="button" className="tile tile-tick" aria-pressed={taken} onClick={() => void setTaken(id, today, !taken)}>
            <span>
              <span>{taken ? 'Done today' : `Daily, ${time}`}</span>
              <b>{name}</b>
            </span>
            <span className="tick">{taken && <Icon name="tick" size={20} />}</span>
          </button>
        )
      })}
      {trained && (
        <a className={backup.old ? 'tile tile-old' : 'tile'} href={link({ page: 'settings' })}>
          <span>{backup.label}</span>
          <b className="tile-backup">{backup.value}</b>
        </a>
      )}
    </section>
  )
}
