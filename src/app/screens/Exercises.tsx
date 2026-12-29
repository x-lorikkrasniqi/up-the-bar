import { link } from '../../logic/routes'
import { count } from '../../logic/text'
import { rangeText, speedUnit } from '../../logic/timed'
import type { Data, Exercise, Unit } from '../../logic/types'
import { go } from '../nav'
import { Button } from '../parts/Button'
import { Icon } from '../parts/Icon'
import { PageHead } from '../parts/PageHead'
import './Lists.css'

function thenAdd({ equipment, effort, step }: Exercise, unit: Unit): string {
  if (equipment !== 'cardio') return `, then add ${step[unit]} ${unit}`
  if (effort === 'speed') return `, then add ${step[unit]} ${speedUnit(unit)}`
  return effort === 'level' ? `, then add ${count(step[unit], 'level')}` : ''
}

export function Exercises({ data }: { data: Data }) {
  const { unit } = data.settings
  const exercises = data.exercises
    .filter((exercise) => !exercise.deleted)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
  return (
    <main className="page">
      <PageHead title="All exercises" back={{ page: 'plan' }} backLabel="Back to plan" />
      <div className="page-body exercises">
        {exercises.map((exercise) => (
          <a key={exercise.id} href={link({ page: 'exercise', id: exercise.id })}>
            <span>
              <b>{exercise.name}</b>
              <span>{rangeText(exercise.low, exercise.high, exercise.equipment)}{thenAdd(exercise, unit)}</span>
            </span>
            <Icon name="next" />
          </a>
        ))}
      </div>
      <div className="page-foot page-foot-tabs">
        <Button onClick={() => go({ page: 'library', target: { to: 'exercises' } })}>Add exercise</Button>
      </div>
    </main>
  )
}
