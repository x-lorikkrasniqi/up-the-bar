import { useEffect, useState } from 'react'
import { finishWorkout, saveSet, type Undo } from '../db/actions'
import { clock } from '../logic/dates'
import { viewOf, type View } from '../logic/session'
import { inSentence } from '../logic/text'
import { amountsText, clockSeconds, loadText, minutesText, unsavedCardio } from '../logic/timed'
import type { Data, Item, Session } from '../logic/types'
import { convertDistance } from '../logic/units'
import { useNow } from './hooks'
import { goInstead } from './nav'
import { Ask } from './parts/Ask'

export const nameOf = (data: Data, item: Item) => data.exercises.find((one) => one.id === item.exerciseId)?.name ?? ''

/** What the next set or exercise is, with its goal. Always about the next one to do, also while an earlier set is open. */
export function nextUpText(data: Data, session: Session, view: View, next: Item | undefined): string {
  const load = (one: View) => {
    const text = inSentence(loadText(one.weight, one.unit, one.gear))
    return text && !(one.kind === 'hold' && one.weight === 0) ? `, ${text}` : ''
  }
  const goal = (one: View) => {
    const { goal } = one.rows[Math.max(0, one.active)]!
    // A lift has nothing to aim for the first time and in an easy week.
    if (one.kind === 'lift') return one.last && !one.easy ? `, goal ${goal}` : ''
    return `, goal ${one.kind === 'cardio' ? minutesText(goal) : amountsText([goal], 'hold')}`
  }
  if (!view.done) return `Next: set ${view.active + 1}${load(view)}${goal(view)}`
  if (!next) return ''
  const nextView = viewOf(data, session, next)
  return `Next: ${inSentence(nextView.exercise.name)}${load(nextView)}${goal(nextView)}`
}

/** Finishes the workout, and asks first when there is cardio on the clock that is not saved. */
export function useFinish(data: Data, session: Session) {
  const [asking, setAsking] = useState(false)
  const open = unsavedCardio(session.items, data.exercises)
  const now = useNow(asking)
  const seconds = open?.clock ? Math.max(1, clockSeconds(open.clock, now)) : 0
  const leave = async () => {
    const kept = await finishWorkout(session.id)
    goInstead(kept ? { page: 'summary', id: session.id } : { page: 'today' })
  }
  const saveFirst = async () => {
    const { weight, unit } = viewOf(data, session, open!)
    const distance = open!.distance && convertDistance(open!.distance, open!.unit, unit)
    const values = { index: 0, weight, unit, reps: seconds, ...(distance && { distance }) }
    await saveSet(session, open!, values, 0)
    await leave()
  }
  const finish = () => {
    if (open) setAsking(true)
    else void leave()
  }
  const question = asking && open && (
    <Ask
      title={`Save ${clock(seconds)} of ${inSentence(nameOf(data, open))}?`}
      text="The clock is still open. You haven’t saved this time yet."
      yes={`Save ${clock(seconds)} and finish`}
      no="Finish without it"
      onYes={() => void saveFirst()}
      onNo={() => void leave()}
      onClose={() => setAsking(false)}
    />
  )
  return { finish, question }
}

/** "Undo" shows for 6 seconds. */
export function useUndo() {
  const [undo, setUndo] = useState<Undo | null>(null)
  useEffect(() => {
    if (!undo) return
    const timer = setTimeout(() => setUndo(null), 6000)
    return () => clearTimeout(timer)
  }, [undo])
  return { undo, setUndo }
}
