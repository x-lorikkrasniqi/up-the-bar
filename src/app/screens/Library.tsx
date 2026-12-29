import { useState } from 'react'
import { LIBRARY } from '../../logic/library'
import type { Target } from '../../logic/routes'
import { openSession, workoutRows } from '../../logic/session'
import { count } from '../../logic/text'
import { rangeText } from '../../logic/timed'
import type { Data, Equipment, Exercise } from '../../logic/types'
import { addExercises, backFrom } from '../addExercises'
import { go, goInstead } from '../nav'
import { Button } from '../parts/Button'
import { Icon } from '../parts/Icon'
import { PageHead } from '../parts/PageHead'
import { getDraft } from '../workoutDraft'
import './Lists.css'

type Filter = 'all' | Equipment

const FILTERS: { value: Filter; name: string }[] = [
  { value: 'all', name: 'All' },
  { value: 'barbell', name: 'Barbell' },
  { value: 'dumbbell', name: 'Dumbbell' },
  { value: 'machine', name: 'Machine' },
  { value: 'bodyweight', name: 'Bodyweight' },
  { value: 'cardio', name: 'Cardio' },
  { value: 'hold', name: 'Timed' },
]

/** The ones that are already there do not need to be added again. */
function alreadyThere(data: Data, target: Target): string[] {
  if (target.to === 'exercises') return data.exercises.filter((one) => !one.deleted).map((one) => one.id)
  if (target.to === 'workout') {
    return (getDraft(target.id)?.rows ?? workoutRows(data, target.id)).map((row) => row.exerciseId)
  }
  if (target.to === 'start') return []
  return openSession(data)?.items.map((item) => item.exerciseId) ?? []
}

export function Library({ data, target }: { data: Data; target: Target }) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [picked, setPicked] = useState<string[]>([])
  const swap = target.to === 'swap'

  const hidden = alreadyThere(data, target)
  const own = data.exercises.filter((one) => !one.deleted && !LIBRARY.some((entry) => entry.exercise.id === one.id))
  const all: { exercise: Exercise; muscle?: string }[] = [
    ...own.map((exercise) => ({ exercise })),
    // Shows the name and reps the user gave it, if there are any.
    ...LIBRARY.map(({ exercise, muscle }) => ({
      exercise: data.exercises.find((one) => one.id === exercise.id && !one.deleted) ?? exercise,
      muscle,
    })),
  ]
  const word = search.trim().toLowerCase()
  const hits = all.filter(
    ({ exercise }) =>
      !hidden.includes(exercise.id) &&
      (filter === 'all' || exercise.equipment === filter) &&
      exercise.name.toLowerCase().includes(word),
  )

  const toggle = (id: string) => {
    if (picked.includes(id)) setPicked(picked.filter((one) => one !== id))
    else setPicked(swap ? [id] : [...picked, id])
  }
  const back = backFrom(target, data)

  return (
    <main className="page">
      <PageHead title={swap ? 'Swap exercise' : 'Add exercises'} back={back} backLabel="Back" />
      <div className="library-search">
        <input className="field" type="search" aria-label="Search exercises" placeholder="Search" value={search}
          onChange={(event) => setSearch(event.target.value)} />
      </div>
      <div className="library-filters" role="group" aria-label="Equipment">
        {FILTERS.map((one) => (
          <button key={one.value} type="button" className="choice" aria-pressed={one.value === filter}
            onClick={() => setFilter(one.value)}>
            {one.name}
          </button>
        ))}
      </div>
      <div className="page-body library">
        {hits.map(({ exercise, muscle }) => {
          const on = picked.includes(exercise.id)
          return (
            <button key={exercise.id} type="button" aria-pressed={on} onClick={() => toggle(exercise.id)}>
              <span>
                <b>{exercise.name}</b>
                <span>{muscle && `${muscle}, `}{rangeText(exercise.low, exercise.high, exercise.equipment)}</span>
              </span>
              <span className="tick">{on && <Icon name="tick" size={18} />}</span>
            </button>
          )
        })}
        {hits.length === 0 && <p>Nothing found. Try a shorter word, or create your own below.</p>}
      </div>
      <div className="page-foot library-foot">
        <Button kind="quiet" className="button-plain" onClick={() => go({ page: 'new-exercise', target })}>Create my own</Button>
        <Button
          disabled={swap && picked.length === 0}
          onClick={async () => goInstead(picked.length > 0 ? await addExercises(target, picked, data) : back)}
        >
          {swap ? 'Swap' : picked.length > 0 ? `Add ${count(picked.length, 'exercise')}` : 'Done'}
        </Button>
      </div>
    </main>
  )
}
