import { describe, expect, it } from 'vitest'
import { makeBackup, readBackup } from './backup'
import { coach } from './coach'
import { addDays, dateRange, daysFrom, noonOf } from './dates'
import { addEasyWeek, easyDays, easyOn, easyPlanned, endEasyWeek, matchEasy, nextMonday } from './easy'
import { askAboutEasy, easyTable, stuckExercises } from './easyAsk'
import { answerMissed, askAboutMissed, coversDay, homeToday, makeSchedule, missedDays, plannedOn } from './schedule'
import { forgottenWorkout, pastOf, planItems, recordsOf, summaryOf, viewItem, viewOf } from './session'
import { plan } from './testdata'
import { namesText } from './text'
import type { Data, Schedule, Session } from './types'

/** Workouts a (bench press, pull-ups) and b (bench press, squat) on Monday, Wednesday and Friday. */
const start = (kind: Schedule['kind'], today = '2026-12-21'): Data => ({
  ...plan(),
  schedule: makeSchedule({ kind, days: [0, 2, 4], workoutIds: ['a', 'b'], today }),
})

type Log = Record<string, { weight: number; reps: number[] }>

/** Starts a workout the way the app does. */
function open(data: Data, day: string, workoutId: string, today = day): Data {
  const easy = easyOn(data, day) !== undefined
  const covers = coversDay(data, today, day, workoutId)
  const items = planItems(data, workoutId, easy).map((item) => ({ ...item, id: `${day}-${item.exerciseId}` }))
  const session: Session = {
    id: day, workoutId, name: `Full body ${workoutId.toUpperCase()}`, date: day, startedAt: noonOf(day), finishedAt: null,
    easy, items, current: items[0]!.id, rest: null, ...(covers && { covers }),
  }
  return { ...data, sessions: [...data.sessions, session] }
}

/** Does a whole workout. */
function did(before: Data, day: string, workoutId: string, log: Log = {}, today = day): Data {
  const data = open(before, day, workoutId, today)
  const session = data.sessions.at(-1)!
  const sets = Object.entries(log).flatMap(([exerciseId, { weight, reps }]) =>
    reps.map((count, index) => ({
      id: `${day}-${exerciseId}:${index}`, sessionId: day, itemId: `${day}-${exerciseId}`, exerciseId, index, weight,
      unit: 'kg' as const, reps: count, at: session.startedAt + index + 1,
    })),
  )
  const done = { ...session, finishedAt: session.startedAt + 1000 }
  return { ...data, sessions: [...before.sessions, done], sets: [...data.sets, ...sets] }
}

const bench = (weight: number, ...reps: number[]): Log => ({ 'bench-press': { weight, reps } })
const easyFrom = (data: Data, first: string, today = first): Data => ({
  ...data, easyWeeks: addEasyWeek(data.easyWeeks, `easy-${first}`, first, today),
})
const ended = (data: Data, today: string): Data => ({ ...data, easyWeeks: endEasyWeek(data.easyWeeks, today) })
const easyDates = (data: Data, first: string, last: string) => daysFrom(first, last).filter((day) => easyOn(data, day))
const view = (data: Data, day: string, workoutId = 'a', exerciseId = 'bench-press') => {
  const easy = easyOn(data, day) !== undefined
  const item = planItems(data, workoutId, easy).find((one) => one.exerciseId === exerciseId)!
  return viewItem(data, item, workoutId, undefined, easy)
}
/** Weight and goals, for example "55: 8, 8". */
const goals = (data: Data, day: string, workoutId?: string, exerciseId?: string) => {
  const { weight, rows } = view(data, day, workoutId, exerciseId)
  return `${weight}: ${rows.map((row) => row.goal).join(', ')}`
}

describe('when the easy week is', () => {
  it('starts today, for 7 days', () => {
    const data = easyFrom(start('fixed'), '2026-12-23')
    expect(easyDates(data, '2026-12-01', '2027-01-31')).toEqual(daysFrom('2026-12-23', '2026-12-29'))
    expect(goals(did(data, '2026-12-21', 'a', bench(60, 10, 9, 8)), '2026-12-23')).toBe('55: 8, 8')
  })

  it('starts next Monday, and changes nothing before', () => {
    expect(nextMonday('2026-12-21')).toBe('2026-12-28')
    expect(nextMonday('2026-12-27')).toBe('2026-12-28')
    const data = easyFrom(did(start('fixed'), '2026-12-21', 'a', bench(60, 10, 9, 8)), nextMonday('2026-12-22'), '2026-12-22')
    expect(easyOn(data, '2026-12-22')).toBeUndefined()
    expect(easyPlanned(data, '2026-12-22')).toMatchObject({ start: '2026-12-28', end: '2027-01-03' })
    expect(easyPlanned(data, '2026-12-28')).toBeUndefined()
    expect(goals(data, '2026-12-27')).toBe('60: 11, 10, 9')
    expect(goals(data, '2026-12-28')).toBe('55: 8, 8')
  })

  it('goes across New Year', () => {
    let data = did(start('fixed'), '2026-12-28', 'a', bench(60, 10, 9, 8))
    data = easyFrom(data, '2026-12-30')
    expect(easyDates(data, '2026-12-01', '2027-01-31')).toEqual(daysFrom('2026-12-30', '2027-01-05'))
    data = did(data, '2026-12-30', 'b', bench(20, 8, 8))
    data = did(data, '2027-01-01', 'a', bench(55, 8, 8))
    data = did(data, '2027-01-04', 'a', bench(55, 9, 9))
    expect(data.sessions.map((one) => one.easy)).toEqual([false, true, true, true])
    expect(missedDays(data, '2027-01-06')).toMatchObject([
      { day: '2026-12-21' }, { day: '2026-12-23' }, { day: '2026-12-25' },
    ])
    expect(goals(data, '2027-01-05')).toBe('55: 8, 8')
    expect(goals(data, '2027-01-06')).toBe('60: 11, 10, 9')
    expect(dateRange('2026-12-28', '2027-01-03')).toBe('Mon 28 December to Sun 3 January')
    expect(dateRange('2027-01-04', '2027-01-10')).toBe('Mon 4 to Sun 10 January')
  })

  it('ends early: today is normal at once, the days before stay easy', () => {
    let data = easyFrom(did(start('fixed'), '2026-12-21', 'a', bench(60, 10, 9, 8)), '2026-12-28')
    data = did(data, '2026-12-28', 'a', bench(55, 8, 8))
    data = ended(data, '2026-12-30')
    expect(easyDates(data, '2026-12-01', '2027-01-31')).toEqual(['2026-12-28', '2026-12-29'])
    expect(data.sessions[1]!.easy).toBe(true)
    expect(goals(data, '2026-12-30')).toBe('60: 11, 10, 9')
    // Ending it again, or later, changes nothing.
    expect(ended(data, '2027-01-02').easyWeeks).toEqual(data.easyWeeks)
  })

  it('leaves nothing when it is ended on the first day or cancelled', () => {
    const first = easyFrom(start('fixed'), '2026-12-28')
    expect(ended(first, '2026-12-28').easyWeeks).toEqual([])
    const planned = easyFrom(start('fixed'), '2027-01-04', '2026-12-29')
    expect(ended(planned, '2026-12-29').easyWeeks).toEqual([])
    // An easy workout from that first day never becomes a normal one.
    const trained = did(did(start('fixed'), '2026-12-21', 'a', bench(60, 10, 9, 8)), '2026-12-28', 'a', bench(60, 12, 12, 12))
    const easy = { ...trained, sessions: trained.sessions.map((one, i) => ({ ...one, easy: i === 1 })) }
    expect(goals(easy, '2026-12-30')).toBe('60: 11, 10, 9')
  })

  it('is only there once, also after a double tap', () => {
    const data = easyFrom(start('fixed'), '2026-12-28')
    expect(easyFrom(data, '2026-12-28').easyWeeks).toBe(data.easyWeeks)
    expect(easyFrom(data, '2027-01-04', '2026-12-28').easyWeeks).toBe(data.easyWeeks)
    expect(easyFrom(data, '2027-01-04').easyWeeks).toHaveLength(2)
  })

  it('changes an open workout only while it has no sets', () => {
    const before = did(start('fixed'), '2026-12-21', 'a', bench(60, 10, 9, 8))
    const waiting = easyFrom(open(before, '2026-12-28', 'a'), '2026-12-28')
    const { change } = matchEasy(waiting)!
    expect(change).toMatchObject({ easy: true, items: [{ sets: 2 }, { sets: 2 }] })
    const switched = { ...waiting, sessions: [waiting.sessions[0]!, { ...waiting.sessions[1]!, ...change }] }
    expect(matchEasy(switched)).toBeNull()
    expect(matchEasy(ended(switched, '2026-12-28'))!.change).toMatchObject({ easy: false, items: [{ sets: 3 }, { sets: 3 }] })

    const done = did(before, '2026-12-28', 'a', bench(60, 11))
    const begun = { ...done, sessions: [done.sessions[0]!, { ...done.sessions[1]!, finishedAt: null }] }
    expect(matchEasy(easyFrom(begun, '2026-12-28'))).toBeNull()
  })
})

describe('an easy workout', () => {
  it('has 10% less weight, half the sets and the bottom of the range', () => {
    let data = did(start('fixed'), '2026-12-21', 'a', { ...bench(60, 10, 9, 8), 'pull-ups': { weight: 0, reps: [9, 8, 7] } })
    data = easyFrom(did(data, '2026-12-23', 'b', { squat: { weight: 80, reps: [8, 7, 7] } }), '2026-12-28')
    const bar = view(data, '2026-12-28')
    expect(bar).toMatchObject({ weight: 55, easy: true, back: false, normal: { weight: 60, sets: 3 } })
    expect(bar.rows.map((row) => [row.last, row.goal])).toEqual([[undefined, 8], [undefined, 8]])
    expect(view(data, '2026-12-28', 'b', 'squat')).toMatchObject({ weight: 72.5, normal: { weight: 80 } })
    const body = view(data, '2026-12-28', 'a', 'pull-ups')
    expect([body.weight, body.rows.length, body.rows[0]!.goal]).toEqual([0, 2, body.low])
  })

  it('rounds half the sets up, and counts sets that were added by hand', () => {
    const sets = (n: number) => {
      const data = easyFrom(start('fixed'), '2026-12-28')
      const rows = data.workoutExercises.map((row) => ({ ...row, sets: n }))
      return view({ ...data, workoutExercises: rows }, '2026-12-28').rows.length
    }
    expect([1, 2, 3, 4, 5].map(sets)).toEqual([1, 1, 2, 2, 3])
    const four = easyFrom(did(start('fixed'), '2026-12-21', 'a', bench(60, 10, 9, 8, 8, 8)), '2026-12-28')
    expect(view(four, '2026-12-28')).toMatchObject({ normal: { sets: 5 }, rows: { length: 3 } })
  })

  it('starts from the weight that would be next, also when it goes up', () => {
    const data = easyFrom(did(start('fixed'), '2026-12-21', 'a', bench(80, 12, 12, 12)), '2026-12-28')
    expect(view(data, '2026-12-28')).toMatchObject({ weight: 75, normal: { weight: 82.5 } })
    expect(goals(ended(data, '2026-12-28'), '2026-12-28')).toBe('82.5: 8, 8, 8')
  })

  it('never makes the weight go up', () => {
    let data = easyFrom(did(start('fixed'), '2026-12-21', 'a', bench(60, 10, 9, 8)), '2026-12-28')
    data = did(data, '2026-12-28', 'a', bench(55, 12, 12))
    const now = viewOf(data, data.sessions[1]!, data.sessions[1]!.items[0]!)
    expect([now.done, now.top, now.lighter]).toEqual([true, false, null])
  })

  it('says that there is nothing to beat', () => {
    const data = open(easyFrom(did(start('fixed'), '2026-12-21', 'a', bench(60, 10, 9, 8)), '2026-12-28'), '2026-12-28', 'a')
    const session = data.sessions[1]!
    const words = (i: number, index: number) =>
      coach(viewOf(data, session, session.items[i]!), session, index, null, easyOn(data, session.date))
    expect(words(0, 0)).toEqual({
      headline: 'Aim for 8 easy reps.\nNothing to beat today.', subline: 'Normal is 3 sets at 60 kg. Back on Mon 4 Jan.',
    })
    expect(words(0, -1)).toEqual({ headline: 'Done. That’s enough today.', subline: 'Your normal goals haven’t changed.' })
    expect(words(1, 0).subline).toMatch(/^Pick one you can lift/)
  })
})

describe('easy workouts change nothing that counts', () => {
  const before = did(start('fixed'), '2026-12-21', 'a', bench(60, 10, 9, 8))
  /** Much more than normal, so that any mistake shows. */
  const strong = did(easyFrom(before, '2026-12-28'), '2026-12-28', 'a', { ...bench(100, 20, 20, 20), squat: { weight: 200, reps: [10] } })

  it('last time and goals', () => {
    expect(pastOf(strong, 'bench-press', 'a').map((one) => one.session.date)).toEqual(['2026-12-21'])
    expect(goals(strong, '2027-01-04')).toBe('60: 11, 10, 9')
  })

  it('records', () => {
    const records = (data: Data) => [...recordsOf(data).keys()]
    expect(records(strong)).toEqual(records(before))
    expect(summaryOf(strong, strong.sessions[1]!).records).toBe(0)
    const later = did(strong, '2027-01-04', 'a', bench(62.5, 11))
    expect(records(later)).toEqual(['2027-01-04-bench-press:0'])
  })

  it('the first weight of an exercise in another workout', () => {
    // Bench press was never done in b, squat only in the easy week.
    expect(view(strong, '2027-01-04', 'b').weight).toBe(60)
    expect(view(strong, '2027-01-04', 'b', 'squat').weight).toBe(view(before, '2027-01-04', 'b', 'squat').weight)
  })

  it('the stuck count, in both directions', () => {
    const days = ['2026-12-07', '2026-12-14', '2026-12-21']
    const three = days.reduce((data, day) => did(data, day, 'a', bench(60, 10, 9, 8)), start('fixed', '2026-12-07'))
    // Two sessions without progress. The easy one is not the third.
    const easy = ended(did(easyFrom(three, '2026-12-28'), '2026-12-28', 'a', bench(60, 8, 8)), '2026-12-29')
    expect(view(easy, '2027-01-04').stuck).toBe(false)
    // The third one is, and an easy week with more reps does not take it away.
    const four = did(easy, '2027-01-04', 'a', bench(60, 10, 9, 8))
    expect(view(four, '2027-01-11').lighter).toBe(55)
    const after = did(easyFrom(four, '2027-01-11'), '2027-01-11', 'a', bench(60, 12, 12, 12))
    expect(view(after, '2027-01-12')).toMatchObject({ easy: true, lighter: null })
    expect(view(after, '2027-01-18').lighter).toBe(55)
  })

  it('also when an easy workout is changed or added later', () => {
    const fixed = { ...strong, sets: strong.sets.map((set) => (set.sessionId === '2026-12-28' ? { ...set, reps: 30 } : set)) }
    expect(goals(fixed, '2027-01-04')).toBe('60: 11, 10, 9')
    const { items } = forgottenWorkout(easyFrom(before, '2026-12-28'), 'a', noonOf('2026-12-30'), true)
    expect(items[0]!.sets).toEqual([{ weight: 55, unit: 'kg', reps: 8 }, { weight: 55, unit: 'kg', reps: 8 }])
    const added = did(easyFrom(before, '2026-12-28'), '2026-12-30', 'a', bench(55, 8, 8), '2027-01-05')
    expect(added.sessions[1]!.easy).toBe(true)
    expect(goals(added, '2027-01-05')).toBe('60: 11, 10, 9')
  })
})

describe('an easy week and a missed day', () => {
  // Monday a in the easy week, Wednesday b missed. Today is Thursday, a rest day.
  const base = did(start('fixed', '2026-12-21'), '2026-12-21', 'a', bench(60, 10, 9, 8))
  const normal = did(did(base, '2026-12-23', 'b', bench(40, 8, 8, 8)), '2026-12-25', 'a', bench(60, 10, 10, 9))
  const easy = did(easyFrom(normal, '2026-12-28'), '2026-12-28', 'a', bench(55, 8, 8))

  it('asks as always, and the workout is easy when it is made up in the week', () => {
    expect(askAboutMissed(easy, '2026-12-31')).toMatchObject({ missed: { day: '2026-12-30' }, workout: { id: 'b' } })
    const made = did(easy, '2026-12-31', 'b', bench(35, 8, 8))
    expect(made.sessions.at(-1)).toMatchObject({ easy: true, covers: '2026-12-30' })
    expect(missedDays(made, '2027-01-01')).toEqual([])
    expect(goals(made, '2027-01-06', 'b')).toBe('40: 9, 9, 9')
  })

  it('is a normal workout when it is made up after the week', () => {
    // Friday was missed. On Tuesday the week is over.
    const week = did(easy, '2026-12-30', 'b', bench(35, 8, 8))
    const question = askAboutMissed(week, '2027-01-02')!
    expect(question.missed.day).toBe('2027-01-01')
    const over = ended(week, '2027-01-02')
    const made = did(over, '2027-01-02', 'a', bench(60, 11, 11, 10))
    expect(made.sessions.at(-1)).toMatchObject({ easy: false, covers: '2027-01-01' })
    expect(goals(made, '2027-01-04')).toBe('60: 12, 12, 11')
  })

  it('stays the same week when everything moves back a day', () => {
    const question = askAboutMissed(easy, '2027-01-01')!
    const moved = { ...easy, schedule: answerMissed(easy, '2027-01-01', question, 'moved') }
    expect(moved.easyWeeks).toEqual(easy.easyWeeks)
    expect([plannedOn(moved, '2027-01-01', '2027-01-01')?.id, plannedOn(moved, '2027-01-01', '2027-01-02')?.id]).toEqual(['b', 'a'])
  })
})

describe('an easy week and a workout done early', () => {
  const base = did(start('fixed'), '2026-12-25', 'a', bench(60, 10, 9, 8))

  it('is easy when it is done in the week, for a day after it', () => {
    // Sunday 3 January is the last easy day. Monday's workout is done then.
    const week = [['2026-12-28', 'a'], ['2026-12-30', 'b'], ['2027-01-01', 'a']] as const
    const trained = week.reduce((data, [day, id]) => did(data, day, id), easyFrom(base, '2026-12-28'))
    const data = did(trained, '2027-01-03', 'a', bench(55, 8, 8))
    expect(data.sessions.at(-1)).toMatchObject({ easy: true, covers: '2027-01-04' })
    expect(homeToday(data, '2027-01-04')).toMatchObject({ kind: 'rest', early: { date: '2027-01-03' }, next: { day: '2027-01-06' } })
    expect(missedDays(data, '2027-01-05').map((one) => one.day)).not.toContain('2027-01-04')
    expect(goals(data, '2027-01-08')).toBe('60: 11, 10, 9')
  })

  it('is normal when it is done before the week, for a day in it', () => {
    const data = did(easyFrom(base, '2026-12-28', '2026-12-27'), '2026-12-27', 'a', bench(60, 11, 10, 9))
    expect(data.sessions.at(-1)).toMatchObject({ easy: false, covers: '2026-12-28' })
    expect(homeToday(data, '2026-12-28')).toMatchObject({ kind: 'rest', early: { date: '2026-12-27' } })
    expect(goals(data, '2027-01-04')).toBe('60: 12, 11, 10')
  })

  it('moves a cycle forward in the same way', () => {
    const cycle = { ...start('cycle', '2026-12-28'), sessions: [] }
    // a, b, rest. The rest day is used for the next a.
    let data = easyFrom(cycle, '2026-12-28')
    data = did(did(data, '2026-12-28', 'a'), '2026-12-29', 'b')
    data = did(data, '2026-12-30', 'a')
    expect(data.sessions.at(-1)).toMatchObject({ easy: true, covers: '2026-12-31' })
    expect(plannedOn(data, '2026-12-31', '2026-12-31')?.id).toBe('b')
  })
})

describe('an easy week and a long break', () => {
  const base = did(start('fixed', '2026-12-07'), '2026-12-07', 'a', bench(60, 10, 9, 8))

  it('takes the place of "Welcome back", so the weight goes down only once', () => {
    expect(homeToday(base, '2026-12-28')).toMatchObject({ kind: 'start', daysOff: 21 })
    const data = easyFrom(base, '2026-12-28')
    const home = homeToday(data, '2026-12-28')
    expect(home.kind === 'start' && home.daysOff).toBeUndefined()
    expect(goals(data, '2026-12-28')).toBe('55: 8, 8')
  })

  it('brings the old weights and goals back afterwards', () => {
    const data = did(easyFrom(base, '2026-12-28'), '2026-12-28', 'a', bench(55, 8, 8))
    const home = homeToday(data, '2027-01-04')
    expect(home.kind === 'start' && home.daysOff).toBeUndefined()
    expect(goals(data, '2027-01-04')).toBe('60: 11, 10, 9')
  })

  it('shows "Welcome back" when nothing was trained in the easy week', () => {
    expect(homeToday(easyFrom(base, '2026-12-28'), '2027-01-04')).toMatchObject({ kind: 'start', daysOff: 28 })
  })
})

describe('asking for an easy week', () => {
  const all = { ...bench(60, 10, 9, 8), 'pull-ups': { weight: 0, reps: [9, 8, 7] } }
  const other = { squat: { weight: 80, reps: [8, 7, 7] } }
  /** Four weeks without progress on three exercises, until Friday 25 December. */
  const stuck = ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'].reduce(
    (data, monday) => did(did(data, monday, 'a', all), addDays(monday, 4), 'b', other), start('any'),
  )
  const today = '2026-12-28'

  it('asks when 3 exercises are stuck', () => {
    expect(stuckExercises(stuck)).toHaveLength(3)
    expect(askAboutEasy(stuck, today)).toMatchObject({ why: 'stuck' })
    const two = { ...stuck, workoutExercises: stuck.workoutExercises.filter((row) => row.exerciseId !== 'squat') }
    expect(askAboutEasy(two, today)).toBeUndefined()
    expect(namesText(['Bench press', 'Squat', 'Deadlift'])).toBe('Bench press, squat and deadlift')
  })

  it('does not ask after a break of 7 days in the last 14 days', () => {
    expect(askAboutEasy(stuck, '2026-12-31')).toBeDefined()
    expect(askAboutEasy(stuck, '2027-01-01')).toBeUndefined()
    const without = { ...stuck, sessions: stuck.sessions.filter((one) => one.date !== '2026-12-18') }
    expect(askAboutEasy(without, today)).toBeUndefined()
  })

  it('does not ask during an easy week, before a planned one, or in the 4 weeks after it', () => {
    expect(askAboutEasy(easyFrom(stuck, today), today)).toBeUndefined()
    expect(askAboutEasy(easyFrom(stuck, '2027-01-04', today), today)).toBeUndefined()
    const past = (end: string) => ({ ...stuck, easyWeeks: [{ id: 'old', start: addDays(end, -6), end }] })
    expect(askAboutEasy(past('2026-12-01'), today)).toBeUndefined()
    expect(askAboutEasy(past('2026-11-30'), today)).toBeDefined()
  })

  it('waits 7 days after "Not now"', () => {
    const hidden = (day: string) => ({ ...stuck, settings: { ...stuck.settings, easyHidden: day } })
    expect(askAboutEasy(hidden('2026-12-22'), today)).toBeUndefined()
    expect(askAboutEasy(hidden('2026-12-21'), today)).toBeDefined()
  })

  it('reminds every few weeks, counted from the last easy week', () => {
    const data = start('any')
    const every = { ...data, settings: { ...data.settings, easyReminder: { weeks: 4, since: '2026-11-30' } } }
    expect(askAboutEasy(data, today)).toBeUndefined()
    expect(askAboutEasy(every, '2026-12-27')).toBeUndefined()
    expect(askAboutEasy(every, today)).toEqual({ why: 'reminder', weeks: 4 })
    const taken = easyFrom(every, today)
    expect(askAboutEasy(taken, '2027-01-30')).toBeUndefined()
    expect(askAboutEasy(taken, '2027-01-31')).toEqual({ why: 'reminder', weeks: 4 })
  })

  it('shows what changes', () => {
    const table = easyTable(stuck)
    expect(table.lifts.map((one) => [one.name, one.normal, one.easy])).toEqual([['Bench press', 60, 55], ['Squat', 80, 72.5]])
    expect(table.sets).toEqual({ normal: [3, 3], easy: [2, 2] })
    expect(easyTable({ ...stuck, workoutExercises: [] }).sets).toBeNull()
  })
})

describe('saving', () => {
  const data = did(easyFrom(start('fixed'), '2026-12-28'), '2026-12-28', 'a', bench(55, 8, 8))

  it('marks a day as easy only without a normal workout', () => {
    expect([...easyDays(data)]).toEqual(['2026-12-28'])
    const both = { ...data, sessions: [...data.sessions, { ...data.sessions[0]!, id: 'x', easy: false }] }
    expect([...easyDays(both)]).toEqual([])
  })

  it('keeps easy weeks and the reminder in a backup', () => {
    const settings = { ...data.settings, easyReminder: { weeks: 6, since: '2026-12-01' }, easyHidden: '2026-12-02' }
    const file = makeBackup({ ...data, settings }, new Date(2026, 11, 29))
    expect(readBackup(JSON.stringify(file))).toEqual(file)
    const wrong = { ...file, easyWeeks: [{ id: 'x', start: '2027-01-04', end: '2027-01-03' }] }
    expect(readBackup(JSON.stringify(wrong))).toBe('damaged')
  })

  it('reads a backup from before the easy week', () => {
    const file = makeBackup(start('fixed'), new Date(2026, 11, 29))
    const old = JSON.parse(JSON.stringify(file))
    delete old.easyWeeks
    delete old.settings.easyReminder
    delete old.settings.easyHidden
    expect(readBackup(JSON.stringify(old))).toEqual(file)
  })
})
