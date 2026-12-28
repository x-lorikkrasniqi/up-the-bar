import { useEffect } from 'react'
import { finishWorkout, openItem } from '../../db/actions'
import { nextTime } from '../../logic/goals'
import { platesPerSide } from '../../logic/plates'
import { nextItem, openSession, viewOf } from '../../logic/session'
import { count, weightText } from '../../logic/text'
import type { Data } from '../../logic/types'
import { clean } from '../../logic/units'
import { goInstead } from '../nav'
import { BarPicture, DumbbellPicture } from '../parts/BarPicture'
import { Button } from '../parts/Button'
import './Results.css'

/** Every set reached the top of the range, so the weight goes up. */
export function LevelUp({ data, itemId }: { data: Data; itemId: string }) {
  const session = openSession(data)
  const item = session?.items.find((one) => one.id === itemId)
  const view = session && item ? viewOf(data, session, item) : null
  const ready = view?.top ?? false
  useEffect(() => {
    if (!ready && window.location.hash.startsWith('#/up/')) goInstead({ page: 'log' })
  }, [ready])
  if (!session || !item || !view || !ready) return null

  const { gear, unit, low, high, exercise } = view
  const next = nextTime({ sets: view.sets, base: item.base, stayed: false }, item, unit, gear)
  const more = clean(next.weight - next.lastWeight)
  const following = nextItem(data, session, item.id)
  const plates = gear.equipment === 'barbell' ? platesPerSide(next.weight, gear.bar, gear.plates) : null
  const digits = String(next.weight).length
  const cells = Array.from({ length: high - low + 1 }, (_, i) => i)

  const carryOn = async () => {
    if (following) {
      await openItem(session.id, following.id)
      goInstead({ page: 'log' })
    } else {
      await finishWorkout(session.id)
      goInstead({ page: 'summary', id: session.id })
    }
  }

  return (
    <main className="up">
      <div className="up-body">
        <p className="up-name">{exercise.name}, {weightText(next.lastWeight, unit, gear.equipment).replace('B', 'b')}</p>
        <div className="up-sets">
          {view.sets.map((set) => (
            <div key={set.id}>
              <span>Set {set.index + 1}</span>
              <span className="up-cells" style={{ '--cells': cells.length, '--gap': cells.length > 15 ? '1px' : '3px' }} aria-hidden="true">
                {cells.map((cell) => <span key={cell} />)}
              </span>
              <b>{set.reps}</b>
            </div>
          ))}
        </div>
        <div className="up-load">
          {plates && (
            <>
              <BarPicture plates={plates} unit={unit} onMint />
              <div><span>Load each side</span><b>{plates.join(' + ')} {unit}</b></div>
            </>
          )}
          {gear.equipment === 'dumbbell' && (
            <>
              <DumbbellPicture onMint />
              <div><span>In each hand</span><b>{next.weight} {unit}</b></div>
            </>
          )}
        </div>
        <h1>You hit {high} on every set. Next time, {gear.equipment === 'bodyweight' ? 'add' : 'lift'}</h1>
        <p className="up-weight" style={{ '--size': digits <= 4 ? '128px' : digits === 5 ? '100px' : '84px' }}>
          {next.weight}<span>{unit}</span>
        </p>
        <p className="up-more">{more} {unit} more, starting again at {count(low, 'rep')}.</p>
      </div>
      <div className="page-foot">
        <Button kind="dark" onClick={() => void carryOn()}>
          {following ? `Next: ${data.exercises.find((one) => one.id === following.exerciseId)?.name}` : 'Finish workout'}
        </Button>
      </div>
    </main>
  )
}
