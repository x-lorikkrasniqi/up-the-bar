import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { count } from '../../logic/text'

interface Props {
  /** Which set is open. The row goes back to the goal when this changes. */
  set: number
  numbers: number[]
  /** The number at the left when the row opens. */
  first: number
  goal: number
  /** False the first time, when there is nothing to beat yet. */
  showGoal: boolean
  /** In an easy week the goal is only a suggestion. */
  easy: boolean
  last?: number
  onSave: (reps: number) => void
}

// How far a finger may move, in pixels, and how long the row must be still, in milliseconds.
const TAP_MOVE = 10
const STILL = 120

/** All the rep numbers in a row that swipes sideways. A tap saves the set, a swipe never does. */
export function RepRow({ set, numbers, first, goal, showGoal, easy, last, onSave }: Props) {
  const row = useRef<HTMLDivElement>(null)
  const opened = useRef(false)
  const lastScroll = useRef(-STILL)
  /** The touch that is going on. Null when a click comes without one, for example from a screen reader. */
  const press = useRef<{ x: number; y: number; left: number; clean: boolean } | null>(null)
  /** Tab reaches only one number. The arrow keys move to the others. */
  const [stop, setStop] = useState({ set, reps: goal })
  const tabStop = stop.set === set ? stop.reps : goal

  useLayoutEffect(() => {
    const element = row.current
    const target = element?.querySelector<HTMLElement>(`[data-reps="${first}"]`)
    if (!element || !target) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const left = target.offsetLeft - parseFloat(getComputedStyle(element).paddingLeft)
    element.scrollTo({ left, behavior: opened.current && !calm ? 'smooth' : 'instant' })
    // Someone who uses the keyboard goes on from the new goal.
    if (opened.current && element.querySelector(':focus-visible')) {
      element.querySelector<HTMLElement>(`[data-reps="${goal}"]`)?.focus({ preventScroll: true })
    }
    opened.current = true
  }, [set, first, goal])

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    press.current = {
      x: event.clientX,
      y: event.clientY,
      left: event.currentTarget.scrollLeft,
      // A touch that only stops a moving row is not a tap on a number.
      clean: event.timeStamp - lastScroll.current > STILL,
    }
  }

  const onClick = (event: MouseEvent<HTMLButtonElement>, reps: number) => {
    const touch = press.current
    press.current = null
    // `detail` is 0 for the keyboard. There is no swipe then.
    if (touch && event.detail > 0) {
      const moved = Math.max(Math.abs(event.clientX - touch.x), Math.abs(event.clientY - touch.y)) > TAP_MOVE
      const scrolled = Math.abs((row.current?.scrollLeft ?? touch.left) - touch.left) > 2
      if (!touch.clean || moved || scrolled) return
    }
    onSave(reps)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const now = Number((event.target as HTMLElement).dataset.reps)
    const steps: Record<string, number> = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 1, End: numbers.length }
    const next = steps[event.key]
    if (!next) return
    event.preventDefault()
    row.current?.querySelector<HTMLElement>(`[data-reps="${next}"]`)?.focus()
  }

  return (
    <div
      ref={row}
      className="rep-row"
      role="toolbar"
      aria-label={`Reps in set ${set + 1}`}
      onScroll={(event) => (lastScroll.current = event.timeStamp)}
      onPointerDown={onPointerDown}
      onPointerCancel={() => (press.current = null)}
      onKeyDown={onKeyDown}
    >
      {numbers.map((reps) => {
        const kind = easy && reps === goal ? 'easy' : showGoal && reps === goal ? 'goal' : reps === last ? 'last' : ''
        const extra = kind === 'goal' ? ', your goal' : kind === 'last' ? ', like last time' : kind === 'easy' ? ', easy' : ''
        return (
          <button
            key={reps}
            type="button"
            data-reps={reps}
            className={kind && `log-reps-${kind}`}
            tabIndex={reps === tabStop ? 0 : -1}
            aria-label={`Save ${count(reps, 'rep')}${extra}`}
            onFocus={() => setStop({ set, reps })}
            onClick={(event) => onClick(event, reps)}
          >
            <span>{reps}</span>
            {kind && <small>{kind}</small>}
          </button>
        )
      })}
    </div>
  )
}
