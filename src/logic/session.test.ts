import { describe, expect, it } from 'vitest'
import { coach, compare, restLabel } from './coach'
import { nextTime } from './goals'
import {
  hasSetsLeft, homeToday, moveLater, nextItem, nextWorkout, pastOf, planItems, recordsOf, summaryOf, viewItem, viewOf,
} from './session'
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
    expect(nextWorkout(plan())?.id).toBe('a')
    let data = train(plan(), 1, 'a', bench([10]))
    expect(nextWorkout(data)?.id).toBe('b')
    data = train(data, 3, 'b', bench([10]))
    data = train(data, 4, null, bench([10]))
    expect(nextWorkout(data)?.id).toBe('a')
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
      headline: 'Aim for 10 reps.\n1 rep ahead so far.',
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
    expect(coach(view, session, 0, null).headline).toBe('New weight: 62.5 kg.\nAim for 8 reps.')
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
})
