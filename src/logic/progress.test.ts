import { describe, expect, it } from 'vitest'
import {
  backupAge, drawChart, gainText, loggedExercises, mainProgress, newestRecord, progressOf, ticksFor, valueText,
} from './progress'
import { link, readRoute } from './routes'
import { plan, train } from './testdata'
import type { Data } from './types'

const today = '2026-12-28'
const bench = (weight: number, reps: number[]) => ({ 'bench-press': { weight, reps } })
const three = () => {
  let data = train(plan(), 1, 'a', bench(60, [10, 9, 8]))
  data = train(data, 3, 'b', bench(62.5, [8, 8, 8]))
  return train(data, 5, 'a', bench(60, [12, 11, 10]))
}
const lines = (data: Data, id = 'bench-press') => progressOf(data, id)!.records.map((one) => `${one.name} ${one.day.slice(8)}: ${one.value}`)
const values = (data: Data, id = 'bench-press') => progressOf(data, id)!.points.map((one) => one.value)
const inLb = (data: Data): Data => ({ ...data, settings: { ...data.settings, unit: 'lb' } })

describe('progress of an exercise', () => {
  it('has the best estimated max of each workout, from all workouts together', () => {
    expect(progressOf(three(), 'bench-press')!.points).toEqual([
      { day: '2026-12-01', value: 80 }, { day: '2026-12-03', value: 79.2 }, { day: '2026-12-05', value: 84 },
    ])
  })

  it('shows heaviest weight, best set and most lifted, with the first day of each', () => {
    const again = train(three(), 7, 'a', bench(60, [12, 11, 10]))
    expect(lines(again)).toEqual([
      'Heaviest weight 03: 62.5 kg', 'Best set 05: 60 kg × 12', 'Most lifted in one session 05: 1,980 kg',
    ])
  })

  it('counts reps without extra weight, and the added weight with it', () => {
    let data = train(plan(), 1, 'a', { 'pull-ups': { weight: 0, reps: [8, 7, 6] } })
    data = train(data, 3, 'a', { 'pull-ups': { weight: 0, reps: [9, 5, 5] } })
    expect(progressOf(data, 'pull-ups')).toMatchObject({ by: 'reps', points: [{ value: 8 }, { value: 9 }] })
    expect(lines(data, 'pull-ups')).toEqual(['Most reps in one set 03: 9 reps', 'Most reps in one session 01: 21 reps'])
    const belt = train(data, 5, 'a', { 'pull-ups': { weight: 10, reps: [6, 6, 6] } })
    expect(progressOf(belt, 'pull-ups')).toMatchObject({ by: 'max', points: [{ day: '2026-12-05', value: 12 }] })
    expect(lines(belt, 'pull-ups')[0]).toBe('Heaviest weight 05: +10 kg')
    const without = train(belt, 7, 'a', { 'pull-ups': { weight: 0, reps: [10] } })
    expect(values(without, 'pull-ups')).toEqual([8, 9, 10])
  })

  it('leaves out easy and open workouts', () => {
    let data = train(three(), 8, 'a', bench(100, [20]), { easy: true })
    data = train(data, 9, 'a', bench(100, [20]), { finishedAt: null })
    expect(values(data)).toEqual([80, 79.2, 84])
    expect(lines(data)).toEqual(lines(three()))
    expect(newestRecord(data)?.day).toBe('2026-12-05')
    expect(progressOf(train(plan(), 1, 'a', bench(60, [8]), { easy: true }), 'bench-press')).toBeUndefined()
  })

  it('shows one point for a day with two workouts', () => {
    const data = train(three(), 7, 'b', bench(60, [15]), { date: '2026-12-05' })
    expect(progressOf(data, 'bench-press')!.points.at(-1)).toEqual({ day: '2026-12-05', value: 90 })
    expect(values(data)).toHaveLength(3)
  })

  it('works in pounds without changing the history', () => {
    const data = inLb(three())
    expect(values(data)[0]).toBe(176.4)
    expect(lines(data)[0]).toBe('Heaviest weight 03: 137.8 lb')
    expect(valueText(progressOf(data, 'bench-press')!, 80)).toBe('80 lb')
  })

  it('changes when a set or workout is taken away', () => {
    const data = three()
    const less = { ...data, sessions: data.sessions.filter((one) => one.id !== 's5'), sets: data.sets.filter((one) => one.sessionId !== 's5') }
    expect(lines(less)[1]).toBe('Best set 01: 60 kg × 10')
  })

  it('says how much it went up or down', () => {
    const text = (data: Data, short?: boolean) => gainText(progressOf(data, 'bench-press')!, today, short)
    expect(text(three())).toBe('Up 4 kg since 1 December')
    expect(text(three(), true)).toBe('Up 4 kg since 1 Dec')
    expect(text(train(three(), 9, 'a', bench(60, [7])))).toBe('Down 6 kg since 1 December')
    expect(text(train(three(), 9, 'a', bench(60, [10])))).toBe('Same as on 1 December')
    expect(text(train(plan(), 1, 'a', bench(60, [10])))).toBeNull()
    expect(gainText(progressOf(three(), 'bench-press')!, '2027-12-28')).toBe('Up 4 kg since 1 December 2026')
  })
})

describe('choosing an exercise', () => {
  it('lists what was logged, in the order of the plan, also when it was deleted', () => {
    let data = train(plan(), 1, 'a', { 'pull-ups': { weight: 0, reps: [8] }, deadlift: { weight: 100, reps: [5] }, ...bench(60, [10]) })
    data = { ...data, exercises: data.exercises.map((one) => (one.id === 'deadlift' ? { ...one, deleted: true } : one)) }
    expect(loggedExercises(data).map((one) => one.id)).toEqual(['bench-press', 'pull-ups', 'deadlift'])
    expect(mainProgress(data, ['pull-ups', 'deadlift'])!.exercise.id).toBe('deadlift')
    expect(mainProgress(data, ['pull-ups'])!.by).toBe('reps')
    expect(mainProgress(data, ['squat'])!.exercise.id).toBe('bench-press')
    expect(mainProgress(plan(), ['squat'])).toBeUndefined()
  })

  it('has its own address', () => {
    expect(readRoute(link({ page: 'progress', id: 'bench-press' }))).toEqual({ page: 'progress', id: 'bench-press' })
    expect(readRoute('#/progress')).toEqual({ page: 'progress' })
  })
})

describe('the chart', () => {
  const box = { left: 0, right: 100, top: 0, bottom: 100 }
  const points = [{ day: '2026-12-01', value: 60 }, { day: '2026-12-06', value: 70 }, { day: '2026-12-21', value: 80 }]

  it('has three round numbers around the values', () => {
    expect(ticksFor([63.3, 80.5])).toEqual([60, 70, 80])
    expect(ticksFor([84, 103.3])).toEqual([80, 100, 120])
    expect(ticksFor([4, 8])).toEqual([4, 6, 8])
    expect(ticksFor([80])).toEqual([80, 81, 82])
    for (const [low, high] of [[1, 2], [7, 990], [99, 101], [0, 0], [12.3, 300]] as const) {
      const [bottom, , top] = ticksFor([low, high])
      expect(bottom).toBeLessThanOrEqual(low)
      expect(top * 1.05).toBeGreaterThanOrEqual(high)
    }
  })

  it('spreads the days by date', () => {
    const chart = drawChart(points, [], box, [60, 70, 80])
    expect(chart.line).toBe('M0 100L25 50L100 0')
    expect(chart).toMatchObject({ dots: '', strips: [], end: { x: 100, y: 0 } })
  })

  it('goes past an easy week with dots', () => {
    const week = { id: 'x', start: '2026-12-08', end: '2026-12-14' }
    const chart = drawChart(points, [week], { ...box, right: 300 }, [60, 70, 80])
    expect(chart.line).toBe('M0 100L75 50M300 0')
    expect(chart.dots).toBe('M75 50L300 0')
    expect(chart.strips).toEqual([{ x: 105, width: 90, label: true }])
  })

  it('hides easy weeks outside the line, and labels that would touch', () => {
    const weeks = [
      { id: 'before', start: '2026-11-20', end: '2026-11-26' }, { id: 'a', start: '2026-12-07', end: '2026-12-10' },
      { id: 'b', start: '2026-12-12', end: '2026-12-18' }, { id: 'after', start: '2026-12-28', end: '2027-01-03' },
    ]
    expect(drawChart(points, weeks, box).strips.map((one) => one.label)).toEqual([true, false])
  })

  it('works with one point and with a flat line', () => {
    const [first] = points
    expect(drawChart([first!], [], box, [60, 61, 62]).end).toEqual({ x: 0, y: 100 })
    expect(drawChart([first!, { ...first!, day: '2026-12-02' }], [], box).line).toBe('M0 50L100 50')
  })
})

describe('home tiles', () => {
  it('shows the newest record', () => {
    expect(newestRecord(three())).toMatchObject({ exercise: { name: 'Bench press' }, day: '2026-12-05', set: { weight: 60, reps: 12 } })
    expect(newestRecord(train(plan(), 1, 'a', bench(60, [10])))).toBeUndefined()
  })

  it('says how old the backup is, and asks for a new one after 30 days', () => {
    const age = (lastExport: string | null, data = three()) => {
      const { label, value, old } = backupAge({ ...data, settings: { ...data.settings, lastExport } }, today)
      return `${label}, ${value}${old ? ', old' : ''}`
    }
    expect(age('2026-12-28')).toBe('Last backup, Today')
    expect(age('2026-12-27')).toBe('Last backup, Yesterday')
    expect(age('2026-12-14')).toBe('Last backup, 14 days ago')
    expect(age('2026-11-29')).toBe('Last backup, 29 days ago')
    expect(age('2026-11-28')).toBe('Backup is 30 days old, Back up now, old')
    expect(age(null)).toBe('No backup yet, Back up now')
    const { settings } = plan()
    expect(backupAge({ ...three(), settings }, '2026-12-31').old).toBe(true)
  })
})
