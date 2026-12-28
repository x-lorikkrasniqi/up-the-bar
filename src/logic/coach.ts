import { shortDate } from './dates'
import { workingSet } from './goals'
import type { Next } from './goals'
import type { Session } from './types'
import type { View } from './session'
import { clean, show } from './units'
import { count, repsText, weightText } from './text'

export interface Words {
  headline: string
  subline: string
}

/** Above the timer: what the rest is for. */
export function restLabel(view: Pick<View, 'active' | 'done'>, nextName: string | undefined): string {
  if (!view.done) return `Rest before set ${view.active + 1}`
  return nextName ? `Rest before ${nextName}` : 'Rest'
}

const sum = (reps: number[]) => reps.reduce((all, n) => all + n, 0)

/** The big text above the sets. `index` is the set that is open. */
export function coach(view: View, session: Session, index: number, next: Next | null): Words {
  const { low, high, unit, last, rows } = view
  const equipment = view.gear.equipment
  const editing = index >= 0

  if (!last || !view.next) {
    if (!editing) return { headline: 'First workout saved.', subline: 'Next time you’ll see what to beat.' }
    return {
      headline: view.sets.length === 0 ? 'Find your starting weight.' : 'Good. Same weight again.',
      subline: `Pick one you can lift ${low} to ${high} times.`,
    }
  }

  const newWeight = view.next.up && view.weight > view.next.lastWeight

  if (editing) {
    const goal = `Aim for ${count(rows[index]?.goal ?? low, 'rep')}.`
    const before = last.sets.map((set) => set.reps)
    const working = workingSet(last.sets)
    const lastWeight = weightText(show(working.weight, working.unit, unit), unit, equipment)
    const subline =
      `${session.workoutId ? `Last ${last.session.name}` : 'Last time'}, ${shortDate(last.session.date)}: ` +
      `${equipment === 'bodyweight' ? lastWeight.replace('B', 'b') : lastWeight} for ${repsText(before)}`
    if (newWeight) return { headline: `New weight: ${weightText(view.weight, unit, equipment)}.\n${goal}`, subline }
    const compared = rows.filter((row) => row.done && row.last !== undefined)
    const ahead = sum(compared.map((row) => row.done!.reps - row.last!))
    const second =
      view.next.up || view.sets.length === 0
        ? 'Any extra rep counts.'
        : ahead > 0
          ? `${count(ahead, 'rep')} ahead so far.`
          : ahead === 0
            ? 'Level with last time.'
            : `${count(-ahead, 'rep')} behind so far.`
    return { headline: `${goal}\n${second}`, subline }
  }

  if (view.top) return { headline: 'Top of the range on every set.', subline: 'Next time the weight goes up.' }

  const today = next?.weight ?? view.weight
  const subline =
    equipment === 'bodyweight' && today === 0
      ? 'Next time: bodyweight again and add a rep.'
      : `Next time: stay at ${weightText(today, unit, equipment)} and add a rep.`
  if (newWeight) return { headline: `First time at ${weightText(today, unit, equipment)}.`, subline }
  return { headline: `${compare(view, today).long} last time.`, subline }
}

/** Today next to last time, for the summary and the end of an exercise. */
export function compare(view: View, today: number): { short: string; long: string; better: boolean } {
  if (!view.last || !view.next) return { short: 'First time', long: 'First time', better: false }
  const { unit } = view
  const heavier = clean(today - view.next.lastWeight)
  if (heavier > 0) {
    return { short: `${heavier} ${unit} more`, long: `${heavier} ${unit} more than`, better: true }
  }
  const more = sum(view.sets.map((set) => set.reps)) - sum(view.last.sets.map((set) => set.reps))
  if (heavier < 0) {
    const long = more > 0 ? `${count(more, 'rep')} more than` : more === 0 ? 'Same reps as' : 'Fewer reps than'
    return { short: `${-heavier} ${unit} less`, long, better: false }
  }
  if (more > 0) return { short: count(more, 'more rep'), long: `${count(more, 'rep')} more than`, better: true }
  if (more === 0) return { short: 'Same as last time', long: 'Same as', better: false }
  return { short: count(-more, 'fewer rep'), long: 'Fewer reps than', better: false }
}
