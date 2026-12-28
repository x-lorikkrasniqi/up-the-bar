import { addDays, shortDate } from './dates'
import { weightIn, workingSet, type DoneSet, type Next } from './goals'
import type { EasyWeek, Session } from './types'
import { overLast, type View } from './session'
import { show } from './units'
import { count, repsText, weightText } from './text'
import { heavier } from './weights'

export interface Words {
  headline: string
  /** When the weight goes up. */
  rule?: string
  subline: string
}

/** Above the timer: what the rest is for. */
export function restLabel(view: Pick<View, 'active' | 'done'>, nextName: string | undefined): string {
  if (!view.done) return `Rest before set ${view.active + 1}`
  return nextName ? `Rest before ${nextName}` : 'Rest'
}

const sum = (reps: number[]) => reps.reduce((all, n) => all + n, 0)

/** The big text above the sets. `index` is the set that is open, `week` the easy week of this workout. */
export function coach(view: View, session: Session, index: number, next: Next | null, week?: EasyWeek): Words {
  const { low, high, unit, last, rows } = view
  const equipment = view.gear.equipment
  const editing = index >= 0

  if (view.easy) {
    if (!editing) return { headline: 'Done. That’s enough today.', subline: 'Your normal goals haven’t changed.' }
    const headline = `Aim for ${count(low, 'easy rep')}.\nNothing to beat today.`
    const { normal } = view
    if (!normal) return { headline, subline: `Pick one you can lift ${low} to ${high} times.` }
    const at = equipment === 'bodyweight' && normal.weight === 0 ? '' : ` at ${weightText(normal.weight, unit, equipment)}`
    const until = week ? ` Back on ${shortDate(addDays(week.end, 1))}.` : ''
    return { headline, subline: `Normal is ${count(normal.sets, 'set')}${at}.${until}` }
  }

  if (!last || !view.next) {
    if (!editing) return { headline: 'First workout saved.', subline: 'Next time you’ll see what to beat.' }
    return {
      headline: view.sets.length === 0 ? 'Find your starting weight.' : 'Good. Same weight again.',
      subline: `Pick one you can lift ${low} to ${high} times.`,
    }
  }

  if (editing) {
    const reps = rows[index]?.goal ?? low
    const goal =
      equipment === 'bodyweight'
        ? `Aim for ${count(reps, 'rep')}.`
        : `Aim for ${weightText(view.weight, unit, equipment)} × ${reps}.`
    const before = last.sets.map((set) => set.reps)
    const working = workingSet(last.sets)
    const lastWeight = weightText(show(working.weight, working.unit, unit), unit, equipment)
    const lifted = `${equipment === 'bodyweight' ? lastWeight.replace('B', 'b') : lastWeight} for ${repsText(before)}`
    if (view.back) {
      const headline = `${goal}\nThen build back up.`
      return { headline, rule: whenUp(view, index), subline: `Before your break: ${lifted}` }
    }
    const subline =
      `${session.workoutId ? `Last ${last.session.name}` : 'Last time'}, ${shortDate(last.session.date)}: ` + lifted
    return { headline: `${goal}\n${soFar(view, view.next)}`, rule: whenUp(view, index), subline }
  }

  if (view.top) return { headline: 'Top of the range on every set.', subline: 'Next time the weight goes up.' }

  const today = next?.weight ?? view.weight
  const subline =
    equipment === 'bodyweight' && today === 0
      ? 'Next time: bodyweight again and add a rep.'
      : `Next time: stay at ${weightText(today, unit, equipment)} and add a rep.`
  if (view.back) return { headline: 'Good restart.', subline }
  return { headline: `${compare(view, today).long} last time.`, subline }
}

/** The second line of the goal. Reps count only against sets with the same weight as last time. */
function soFar(view: View, next: Next): string {
  const over = overLast(next, view.weight)
  if (over !== 0) return `${Math.abs(over)} ${view.unit} ${over > 0 ? 'more' : 'less'} than last time.`
  const compared = view.rows.filter((row) => row.last !== undefined && atLastWeight(view, next, row.done))
  if (compared.length === 0) return 'Any extra rep counts.'
  const ahead = sum(compared.map((row) => row.done!.reps - row.last!))
  if (ahead === 0) return 'Level with last time.'
  return ahead > 0 ? `${count(ahead, 'rep')} ahead so far.` : `${count(-ahead, 'rep')} behind so far.`
}

const atLastWeight = (view: View, next: Next, set: DoneSet | undefined) =>
  set !== undefined && overLast(next, weightIn(set, view.unit, view.gear)) === 0

/** "12 reps on every set, then 62.5 kg", from the weight of today's sets. */
function whenUp(view: View, index: number): string {
  const { gear, unit, high, rows, weight } = view
  const sets = rows.map((row) => (row.done && row.index !== index ? row.done : { index: row.index, weight, unit, reps: high }))
  const then = heavier(weightIn(workingSet(sets), unit, gear), gear)
  return `${count(high, 'rep')} on every set, then ${weightText(then, unit, gear.equipment)}`
}

/** Today next to last time, for the summary and the end of an exercise. `today` is the weight of most sets. */
export function compare(view: View, today: number): { short: string; long: string; better: boolean } {
  const { last, next, unit } = view
  if (!last || !next) return { short: 'First time', long: 'First time', better: false }
  const over = overLast(next, today)
  if (over !== 0) {
    const text = `${Math.abs(over)} ${unit} ${over > 0 ? 'more' : 'less'}`
    return { short: text, long: `${text} than`, better: over > 0 }
  }
  // A set with another weight says nothing about the reps, so it is left out on both sides.
  const others = view.sets.filter((set) => !atLastWeight(view, next, set)).map((set) => set.index)
  const total = (sets: DoneSet[]) => sum(sets.filter((set) => !others.includes(set.index)).map((set) => set.reps))
  const more = total(view.sets) - total(last.sets)
  if (more > 0) return { short: count(more, 'more rep'), long: `${count(more, 'rep')} more than`, better: true }
  if (more === 0) return { short: 'Same as last time', long: 'Same as', better: false }
  return { short: count(-more, 'fewer rep'), long: 'Fewer reps than', better: false }
}
