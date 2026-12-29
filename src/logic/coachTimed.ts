import type { Words } from './coach'
import { addDays, shortDate } from './dates'
import { workingSet, type Next } from './goals'
import { overLast, type View } from './session'
import { count } from './text'
import { amountsText, lengthText, loadText, minutesText, planText } from './timed'
import type { EasyWeek } from './types'
import { showLoad } from './weights'

/** "1 km/h faster", "1 level higher" or "2.5 kg more" */
export function loadDifference(view: Pick<View, 'gear' | 'unit'>, over: number): string {
  const { gear, unit } = view
  const size = Math.abs(over)
  if (gear.equipment !== 'cardio') return `${size} ${unit} ${over > 0 ? 'more' : 'less'}`
  if (gear.effort === 'level') return `${count(size, 'level')} ${over > 0 ? 'higher' : 'lower'}`
  return `${loadText(size, unit, gear)} ${over > 0 ? 'faster' : 'slower'}`
}

const lastText = ({ last, unit, gear }: View) => {
  const working = workingSet(last!.sets)
  return planText(showLoad(working.weight, working.unit, unit, gear), unit, gear, last!.sets.map((set) => set.reps))
}

const whenLast = (view: View) =>
  view.back ? `Before your break: ${lastText(view)}` : `Last time, ${shortDate(view.last!.session.date)}: ${lastText(view)}`

function easyLine(view: View, week?: EasyWeek): string {
  const { normal, next, gear, unit } = view
  if (!normal || !next) return 'Take it easy.'
  const goals = Array.from({ length: normal.sets }, (_, i) => next.goal(i))
  const back = week ? ` Back on ${shortDate(addDays(week.end, 1))}.` : ''
  return `Normal is ${planText(normal.weight, unit, gear, goals)}.${back}`
}

/** What to do next time, after everything is done. */
const nextLine = (view: View, next: Next) =>
  `Next time: ${planText(next.weight, view.unit, view.gear, view.rows.map((row) => next.goal(row.index)))}.`

const FIRST = { headline: 'First workout saved.', subline: 'Next time you’ll see what to beat.' }
const EASY_DONE = { headline: 'Done. That’s enough today.', subline: 'Your normal goals haven’t changed.' }

/** The words for cardio. `seconds` is the clock now, or the saved time when `done`. */
export function coachCardio(view: View, seconds: number, done: boolean, today: Next | null, week?: EasyWeek): Words {
  const goal = view.rows[0]!.goal
  if (view.easy) {
    if (done) return EASY_DONE
    return { headline: `Aim for ${minutesText(goal).replace(' ', ' easy ')}.\nNothing to beat today.`, subline: easyLine(view, week) }
  }
  if (!view.last || !view.next) {
    return done ? FIRST : { headline: `Aim for ${minutesText(goal)}.`, subline: FIRST.subline }
  }
  const over = overLast(view.next, view.weight)
  const more = seconds - (view.last.sets[0]?.reps ?? 0)
  if (done) {
    const subline = today ? nextLine(view, today) : whenLast(view)
    if (view.back) return { headline: 'Good restart.', subline }
    if (over !== 0) return { headline: `${loadDifference(view, over)}\nthan last time.`, subline }
    if (more === 0) return { headline: 'Same time as last time.', subline }
    return { headline: `${lengthText(Math.abs(more))} ${more > 0 ? 'longer' : 'shorter'}\nthan last time.`, subline }
  }
  const second = view.back
    ? 'Then build back up.'
    : over !== 0
      ? `${loadDifference(view, over)} than last time.`
      : more > 0 ? 'You beat last time.' : 'Any extra time counts.'
  return { headline: `Aim for ${minutesText(goal)}.\n${second}`, subline: whenLast(view) }
}

/** The words above the sets of a hold. `index` is the open set, or -1. */
export function coachHold(view: View, index: number, today: Next | null, week?: EasyWeek): Words {
  const done = index < 0
  const goal = view.rows[index]?.goal ?? view.low
  if (view.easy) {
    return done ? EASY_DONE : { headline: `Hold for ${count(goal, 'easy second')}.\nNothing to beat today.`, subline: easyLine(view, week) }
  }
  if (!view.last || !view.next) {
    return done ? FIRST : { headline: `Hold for ${count(goal, 'second')}.`, subline: FIRST.subline }
  }
  const { next, last } = view
  if (done) {
    const subline = today ? nextLine(view, today) : whenLast(view)
    if (view.back) return { headline: 'Good restart.', subline }
    const over = overLast(next, today?.lastWeight ?? view.weight)
    if (over !== 0) return { headline: `${loadDifference(view, over)}\nthan last time.`, subline }
    const more = total(view.sets) - total(last.sets)
    return { headline: more > 0 ? `${count(more, 'second')} more\nthan last time.` : 'Done. Any extra second counts.', subline }
  }
  return { headline: `Hold for ${count(goal, 'second')}.\n${soFar(view, next, index, goal)}`, subline: whenLast(view) }
}

const total = (sets: { reps: number }[]) => sets.reduce((sum, set) => sum + set.reps, 0)

function soFar(view: View, next: Next, index: number, goal: number): string {
  if (view.back) return 'Then build back up.'
  const over = overLast(next, view.weight)
  if (over !== 0) return `${loadDifference(view, over)} than last time.`
  const compared = view.rows.filter((row) => row.done && row.last !== undefined)
  if (compared.length === 0) {
    const more = goal - (view.rows[index]?.last ?? goal)
    return more > 0 ? `${more} more than last time.` : 'Any extra second counts.'
  }
  const ahead = compared.reduce((sum, row) => sum + row.done!.reps - row.last!, 0)
  if (ahead === 0) return 'Level with last time.'
  return `${count(Math.abs(ahead), 'second')} ${ahead > 0 ? 'ahead' : 'behind'}.`
}

/** What the full screen says during a hold. */
export function holdWords(seconds: number, last: number | undefined, record: number | undefined): string {
  if (seconds < 0) return 'Get ready'
  if (record !== undefined && seconds > record) return 'New record. Keep going.'
  if (last === undefined) return 'Keep going.'
  if (seconds > last) return 'You beat last time. Keep going.'
  return `${count(last - seconds + 1, 'second')} to beat last time`
}

/** Today next to last time, for the summary. */
export function compareTimed(view: View, today: number): { short: string; better: boolean } {
  const { last, next } = view
  if (!last || !next) return { short: 'First time', better: false }
  const over = overLast(next, today)
  if (over !== 0) return { short: loadDifference(view, over), better: over > 0 }
  const more = total(view.sets) - total(last.sets)
  if (more === 0) return { short: 'Same as last time', better: false }
  const [size, name] = lengthOf(Math.abs(more), view.kind === 'cardio')
  return { short: count(size, `${more > 0 ? 'more' : 'less'} ${name}`), better: more > 0 }
}

const lengthOf = (seconds: number, minutes: boolean): [number, string] =>
  minutes && seconds >= 60 ? [Math.floor(seconds / 60), 'minute'] : [seconds, 'second']

export const timesText = (view: View) => amountsText(view.sets.map((set) => set.reps), view.gear.equipment)
