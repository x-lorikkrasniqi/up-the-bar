import { describe, expect, it } from 'vitest'
import { coach, compare, restLabel } from './coach'
import { nextTime } from './goals'
import {
  hasSetsLeft, moveLater, nextItem, openSet, pastOf, planItems, recordsOf, summaryOf, viewItem, viewOf,
} from './session'
import { homeToday, inTurn } from './schedule'
import { plan, train } from './testdata'
import type { Data, Session } from './types'

const bench = (reps: number[], weight = 60) => ({ 'bench-press': { weight, reps } })

const open = (data: Data): { data: Data; session: Session } => ({ data, session: data.sessions.at(-1)! })

describe('last time', () => {
  it('is separate for each workout', () => {
    let data = train(plan(), 1, 'a', bench([10, 9, 8]))
    data = train(data, 3, 'b', bench([15, 15, 15], 40))
    expect(pastOf(data, 'bench-press', 'a')[0]?.session.id).toBe('s1')
    expect(pastOf(data, 'bench-press', 'b')[0]?.session.id).toBe('s3')
  })

  it('leaves out easy weeks and workouts that are still open', () => {
    let data = train(plan(), 1, 'a', bench([10, 9, 8]))
    data = train(data, 3, 'a', bench([8, 8], 55), { easy: true })
    data = train(data, 5, 'a', bench([11]), { finishedAt: null })
    expect(pastOf(data, 'bench-press', 'a').map((past) => past.session.id)).toEqual(['s1'])
  })

  it('uses the last weight from another workout as the first weight', () => {
    const data = train(plan(), 1, 'a', bench([10, 9, 8], 70))
    const item = planItems(data, 'b')[0]!
    const view = viewItem(data, item, 'b')
    expect(view.last).toBeUndefined()
    expect(view.weight).toBe(70)
    expect(view.rows.map((row) => row.goal)).toEqual([8, 8, 8])
  })
})

describe('home', () => {
  it('lets the two workouts take turns', () => {
    expect(inTurn(plan())?.id).toBe('a')
    let data = train(plan(), 1, 'a', bench([10]))
    expect(inTurn(data)?.id).toBe('b')
    data = train(data, 3, 'b', bench([10]))
    data = train(data, 4, null, bench([10]))
    expect(inTurn(data)?.id).toBe('a')
  })

  it('shows an open workout first, also on the next day', () => {
    const data = train(plan(), 1, 'a', bench([10]), { finishedAt: null })
    expect(homeToday(data, '2026-12-02').kind).toBe('open')
  })

  it('shows done after a workout, and the next one a day later', () => {
    const data = train(plan(), 1, 'a', bench([10]))
    expect(homeToday(data, '2026-12-01').kind).toBe('done')
    expect(homeToday(data, '2026-12-02')).toMatchObject({ kind: 'start', workout: { id: 'b' } })
  })

  it('changes only today', () => {
    const at = new Date(2026, 11, 2, 9).getTime()
    const base = train(plan(), 1, 'a', bench([10]))
    const data = { ...base, settings: { ...base.settings, todayChoice: { date: '2026-12-02', workoutId: 'a', at } } }
    expect(homeToday(data, '2026-12-02')).toMatchObject({ workout: { id: 'a' }, planned: { id: 'b' } })
    expect(homeToday(data, '2026-12-03')).toMatchObject({ workout: { id: 'b' }, planned: { id: 'b' } })
  })
})

describe('during a workout', () => {
  const start = () => {
    const data = train(plan(), 1, 'a', { 'bench-press': { weight: 60, reps: [10, 9, 8] }, 'pull-ups': { weight: 0, reps: [8, 7, 6] } })
    return open(train(data, 3, 'a', { 'bench-press': { weight: 60, reps: [11] }, 'pull-ups': { weight: 0, reps: [] } }, { finishedAt: null }))
  }

  it('says what to aim for and how it goes', () => {
    const { data, session } = start()
    const view = viewOf(data, session, session.items[0]!)
    expect(view.active).toBe(1)
    expect(coach(view, session, 1, null)).toEqual({
      headline: 'Aim for 60 kg × 10.\n1 rep ahead so far.',
      rule: '12 reps on every set, then 62.5 kg',
      subline: 'Last Full body A, Tue 1 Dec: 60 kg for 10, 9, 8',
    })
  })

  it('goes to the next exercise with sets to do, and can move one later', () => {
    const { data, session } = start()
    const [first, second] = session.items
    expect(nextItem(data, session, first!.id)?.id).toBe(second!.id)
    expect(nextItem(data, session, second!.id)?.id).toBe(first!.id)
    expect(moveLater(data, session)).toMatchObject({ current: second!.id, items: [{ id: second!.id }, { id: first!.id }] })
  })

  it('rests after every set, except the last one of the whole workout', () => {
    const log = (pullUps: number[]) => {
      const data = train(plan(), 3, 'a', { 'bench-press': { weight: 60, reps: [10, 9, 8] }, 'pull-ups': { weight: 0, reps: pullUps } })
      return hasSetsLeft(data.sessions[0]!.items, data.sets)
    }
    expect(log([])).toBe(true)
    expect(log([8, 7])).toBe(true)
    expect(log([8, 7, 6])).toBe(false)
  })

  it('says what the rest is for', () => {
    expect(restLabel({ active: 1, done: false }, 'Squat')).toBe('Rest before set 2')
    expect(restLabel({ active: -1, done: true }, 'Squat')).toBe('Rest before Squat')
  })

  it('cannot move the only exercise that is left', () => {
    const data = train(plan(), 3, 'a', bench([10]), { finishedAt: null })
    expect(moveLater(data, data.sessions[0]!)).toBeNull()
  })

  it('announces a new weight', () => {
    let data = train(plan(), 1, 'a', bench([12, 12, 12]))
    data = train(data, 3, 'a', bench([]), { finishedAt: null })
    const { session } = open(data)
    const view = viewOf(data, session, session.items[0]!)
    expect(view.weight).toBe(62.5)
    expect(coach(view, session, 0, null).headline).toBe('Aim for 62.5 kg × 8.\n2.5 kg more than last time.')
  })

  it('offers a lighter weight when stuck, until it is answered', () => {
    let data = plan()
    for (const day of [1, 3, 5, 7]) data = train(data, day, 'a', bench([10, 9, 8]))
    data = train(data, 9, 'a', bench([]), { finishedAt: null })
    const { session } = open(data)
    const item = session.items[0]!
    expect(viewOf(data, session, item).lighter).toBe(55)
    expect(viewOf(data, session, { ...item, stayed: true }).lighter).toBeNull()
    expect(viewOf(data, session, { ...item, weight: 55 }).lighter).toBeNull()
  })
})

describe('another weight than last time', () => {
  // Last time: 60 kg for 10, 9, 8. Range 8 to 12, step 2.5 kg.
  const words = (weight: number, done: { weight: number; reps: number[] } = { weight: 60, reps: [] }) => {
    const before = train(plan(), 1, 'a', bench([10, 9, 8]))
    const { data, session } = open(train(before, 3, 'a', { 'bench-press': done }, { finishedAt: null }))
    const view = viewOf(data, session, { ...session.items[0]!, weight })
    return { ...coach(view, session, view.active, null), goals: view.rows.map((row) => row.goal) }
  }

  it('heavier: says how much, and starts at the bottom of the range', () => {
    expect(words(62.5)).toMatchObject({
      headline: 'Aim for 62.5 kg × 8.\n2.5 kg more than last time.',
      rule: '12 reps on every set, then 65 kg',
      goals: [8, 8, 8],
    })
  })

  it('heavier: never says "reps behind"', () => {
    expect(words(62.5, { weight: 62.5, reps: [6] }).headline).toBe('Aim for 62.5 kg × 8.\n2.5 kg more than last time.')
    // Back at the old weight, the heavier set is left out.
    expect(words(60, { weight: 62.5, reps: [6] }).headline).toBe('Aim for 60 kg × 10.\nAny extra rep counts.')
  })

  it('lighter: says how much, and does not count extra reps', () => {
    expect(words(57.5, { weight: 57.5, reps: [15] })).toMatchObject({
      headline: 'Aim for 57.5 kg × 10.\n2.5 kg less than last time.',
      rule: '12 reps on every set, then 60 kg',
    })
    expect(words(60, { weight: 57.5, reps: [15] }).headline).toBe('Aim for 60 kg × 10.\nAny extra rep counts.')
  })

  it('also when an earlier set is changed', () => {
    const before = train(plan(), 1, 'a', bench([10, 9, 8]))
    const { data, session } = open(train(before, 3, 'a', bench([11]), { finishedAt: null }))
    const view = openSet(viewOf(data, session, session.items[0]!), 0, 65)
    expect(coach(view, session, 0, null).headline).toBe('Aim for 65 kg × 8.\n5 kg more than last time.')
    expect(view.rows.map((row) => row.goal)).toEqual([8, 10, 9])
  })

  it('keeps the goal in reps for bodyweight exercises', () => {
    const before = train(plan(), 1, 'a', { 'pull-ups': { weight: 0, reps: [8, 7, 6] } })
    const { data, session } = open(train(before, 3, 'a', { 'pull-ups': { weight: 0, reps: [] } }, { finishedAt: null }))
    const item = { ...session.items[0]!, low: 6, high: 10 }
    expect(coach(viewOf(data, session, item), session, 0, null)).toMatchObject({
      headline: 'Aim for 9 reps.\nAny extra rep counts.',
      rule: '10 reps on every set, then +2.5 kg',
    })
    expect(coach(viewOf(data, session, { ...item, weight: 2.5 }), session, 0, null)).toMatchObject({
      headline: 'Aim for 6 reps.\n2.5 kg more than last time.',
      rule: '10 reps on every set, then +5 kg',
    })
  })

  it('uses the step, the plates and the unit of the exercise for the next weight', () => {
    const data = train(plan(), 1, 'a', bench([10, 9, 8]))
    const inPounds = { ...data, settings: { ...data.settings, unit: 'lb' as const } }
    const big = { ...data, settings: { ...data.settings, plates: { ...data.settings.plates, kg: [20, 10, 5] } } }
    const rule = (from: Data) => {
      const now = open(train(from, 3, 'a', bench([]), { finishedAt: null }))
      return coach(viewOf(now.data, now.session, now.session.items[0]!), now.session, 0, null).rule
    }
    expect(rule(inPounds)).toBe('12 reps on every set, then 135 lb')
    expect(rule(big)).toBe('12 reps on every set, then 70 kg')
  })
})

describe('summary', () => {
  it('adds everything up and compares with last time', () => {
    let data = train(plan(), 1, 'a', bench([10, 9, 8]))
    data = train(data, 3, 'a', bench([11, 10, 9]))
    const { session } = open(data)
    const summary = summaryOf(data, session)
    expect(summary).toMatchObject({ minutes: 9, sets: 3, lifted: 1800, records: 1 })
    expect(recordsOf(data).size).toBe(1)
    const { view, next } = summary.lines[0]!
    expect(compare(view, next.lastWeight)).toMatchObject({ short: '3 more reps', better: true })
    expect([0, 1, 2].map(next.goal)).toEqual([12, 11, 10])
  })

  it('says it simply when it went up, down or stayed the same', () => {
    const base = train(plan(), 1, 'a', bench([10, 9, 8]))
    const say = (reps: number[], weight?: number) => {
      const data = train(base, 3, 'a', bench(reps, weight))
      const { session } = open(data)
      const view = viewOf(data, session, session.items[0]!)
      const next = nextTime({ sets: view.sets, base: 3, stayed: false }, view, 'kg', view.gear)
      return compare(view, next.lastWeight).short
    }
    expect(say([8, 8, 8], 62.5)).toBe('2.5 kg more')
    expect(say([12, 12, 12], 55)).toBe('5 kg less')
    expect(say([10, 9, 8])).toBe('Same as last time')
    expect(say([10, 9, 7])).toBe('1 fewer rep')
  })

  const finish = (sets: [weight: number, reps: number][]) => {
    const base = train(plan(), 1, 'a', bench([10, 9, 8]))
    const trained = train(base, 3, 'a', bench(sets.map(([, reps]) => reps)))
    const now = trained.sets.map((set) => (set.sessionId === 's3' ? { ...set, weight: sets[set.index]![0] } : set))
    const data = { ...trained, sets: now }
    const { session } = open(data)
    const { view, next } = summaryOf(data, session).lines[0]!
    return { ...compare(view, next.lastWeight), next, end: coach(view, session, -1, next) }
  }

  it('does not call extra reps with a lighter weight progress', () => {
    expect(finish([[57.5, 15], [57.5, 15], [57.5, 15]])).toMatchObject({ short: '2.5 kg less', better: false })
    expect(finish([[57.5, 11], [57.5, 9], [57.5, 9]]).end.headline).toBe('2.5 kg less than last time.')
    expect(finish([[60, 10], [60, 9], [50, 20]])).toMatchObject({ short: 'Same as last time', better: false })
  })

  it('does not call fewer reps with a heavier weight worse', () => {
    expect(finish([[62.5, 6], [62.5, 6], [62.5, 5]])).toMatchObject({ short: '2.5 kg more', better: true })
    expect(finish([[62.5, 6], [62.5, 6], [62.5, 5]]).end.headline).toBe('2.5 kg more than last time.')
    expect(finish([[62.5, 5], [60, 10], [60, 8]])).toMatchObject({ short: '1 more rep', better: true })
  })

  it('takes the next goal from the weight that was really lifted', () => {
    const { next } = finish([[62.5, 8], [62.5, 7], [62.5, 6]])
    expect([next.weight, ...[0, 1, 2].map(next.goal)]).toEqual([62.5, 9, 8, 7])
    const lighter = finish([[55, 12], [55, 12], [55, 12]]).next
    expect([lighter.weight, lighter.goal(0)]).toEqual([57.5, 8])
  })
})
