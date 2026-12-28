import { afterAll, describe, expect, it } from 'vitest'
import { addDays, dayInWeek, dayOf, daysBetween, onDay } from './dates'
import { LIBRARY } from './library'
import { PLANS, startPlan, weekOf } from './plans'
import {
  changeCycle, changeKind, homeToday, makeSchedule, plannedOn, shortNames, turnsThisWeek, upcoming, withoutWorkout,
} from './schedule'
import { plan, train } from './testdata'
import type { Data, Schedule } from './types'

const bench = { 'bench-press': { weight: 60, reps: [10, 9, 8] } }

/** Workouts a and b with this schedule. The default training days are Monday, Wednesday and Friday. */
const withPlan = (kind: Schedule['kind'], change: Partial<Schedule> = {}, today = '2026-12-28'): Data => ({
  ...plan(),
  schedule: { ...makeSchedule({ kind, days: [0, 2, 4], workoutIds: ['a', 'b'], today }), ...change },
})

/** The next workouts as "a 2026-12-30". */
const ahead = (data: Data, today: string, count: number) =>
  upcoming(data, today, count).map(({ day, workout }) => `${workout.id} ${day}`)

describe('fixed days', () => {
  const data = withPlan('fixed')

  it('has the same workout on the same weekday', () => {
    expect(data.schedule!.week).toEqual(['a', null, 'b', null, 'a', null, null])
    expect(plannedOn(data, '2026-12-28', '2026-12-28')?.id).toBe('a')
    expect(plannedOn(data, '2026-12-29', '2026-12-29')).toBeUndefined()
  })

  it('goes on across the end of a week, month and year', () => {
    expect(ahead(data, '2026-12-28', 5)).toEqual([
      'b 2026-12-30', 'a 2027-01-01', 'a 2027-01-04', 'b 2027-01-06', 'a 2027-01-08',
    ])
    expect(ahead(data, '2028-02-28', 2)).toEqual(['b 2028-03-01', 'a 2028-03-03'])
  })

  it('stays the same after another workout was done', () => {
    const trained = { ...train(data, 28, 'b', bench), schedule: data.schedule }
    expect(ahead(trained, '2026-12-28', 1)).toEqual(['b 2026-12-30'])
  })
})

describe('taking turns', () => {
  const data = withPlan('turns')

  it('alternates over the training days, also in the next year', () => {
    expect(plannedOn(data, '2026-12-28', '2026-12-28')?.id).toBe('a')
    expect(ahead(data, '2026-12-28', 5)).toEqual([
      'b 2026-12-30', 'a 2027-01-01', 'b 2027-01-04', 'a 2027-01-06', 'b 2027-01-08',
    ])
  })

  it('goes on after the last workout that was done', () => {
    const trained = train(data, 28, 'a', bench)
    expect(ahead(trained, '2026-12-28', 2)).toEqual(['b 2026-12-30', 'a 2027-01-01'])
    expect(plannedOn(trained, '2026-12-30', '2026-12-30')?.id).toBe('b')
  })

  it('shows this week and the next one', () => {
    const ids = (from: Data, today: string) => turnsThisWeek(from, today).map((workout) => workout?.id ?? '-').join('')
    expect(ids(data, '2026-12-28')).toBe('a-b-a--b-a-b--')
    // On Wednesday, after A on Monday: Monday still shows A.
    expect(ids(train(data, 28, 'a', bench), '2026-12-30')).toBe('a-b-a--b-a-b--')
    expect(ids(train(data, 28, 'a', bench), '2026-12-28')).toBe('a-b-a--b-a-b--')
  })
})

describe('repeating cycle', () => {
  const data = withPlan('cycle', { cycle: ['a', 'b', null] })

  it('ignores weekdays and goes on in the new year', () => {
    expect(plannedOn(data, '2026-12-28', '2026-12-28')?.id).toBe('a')
    expect(ahead(data, '2026-12-28', 4)).toEqual(['b 2026-12-29', 'a 2026-12-31', 'b 2027-01-01', 'a 2027-01-03'])
  })

  it('still knows the day after a year', () => {
    expect(daysBetween('2026-12-28', '2027-12-28')).toBe(365)
    expect(plannedOn(data, '2027-12-28', '2027-12-28')?.id).toBe(['a', 'b', undefined][365 % 3])
  })

  it('keeps today on the same day when the cycle changes', () => {
    const today = '2026-12-29' // Day 2, workout b.
    const longer = changeCycle(data.schedule!, 3, { workoutId: null }, today, 1)
    expect(longer.cycle).toEqual(['a', 'b', null, null])
    expect(plannedOn({ ...data, schedule: longer }, today, today)?.id).toBe('b')
    const shorter = changeCycle(data.schedule!, 0, 'remove', today, 1)
    expect(shorter.cycle).toEqual(['b', null])
    expect(plannedOn({ ...data, schedule: shorter }, today, today)?.id).toBe('b')
  })

  it('starts at day 1 when it is chosen', () => {
    const chosen = changeKind(withPlan('fixed').schedule!, 'cycle', '2027-01-15')
    expect(chosen).toMatchObject({ kind: 'cycle', cycleStart: '2027-01-15', since: '2027-01-15' })
  })
})

describe('any day', () => {
  it('always has the next workout', () => {
    const data = train(withPlan('any'), 28, 'a', bench)
    expect(homeToday(data, '2026-12-29')).toMatchObject({ kind: 'start', workout: { id: 'b' } })
    expect(upcoming(data, '2026-12-28', 2)).toMatchObject([{ day: null, workout: { id: 'b' } }])
  })
})

describe('home', () => {
  const choose = (data: Data, date: string, workoutId: string): Data => ({
    ...data,
    settings: { ...data.settings, todayChoice: { date, workoutId, at: Date.now() * 2 } },
  })

  it('shows a rest day with the next workout, and lets you train anyway', () => {
    const data = withPlan('fixed')
    expect(homeToday(data, '2026-12-31')).toMatchObject({ kind: 'rest', next: { day: '2027-01-01', workout: { id: 'a' } } })
    const home = homeToday(choose(data, '2026-12-31', 'a'), '2026-12-31')
    expect(home).toMatchObject({ kind: 'start', workout: { id: 'a' } })
    expect(home.kind === 'start' && home.planned).toBeUndefined()
  })

  it('has nothing to show without workouts, and rests when no day is chosen', () => {
    expect(homeToday({ ...withPlan('fixed'), workouts: [] }, '2026-12-28').kind).toBe('empty')
    const free = withPlan('fixed', { week: Array.from({ length: 7 }, () => null) })
    expect(homeToday(free, '2026-12-28')).toEqual({ kind: 'rest', next: undefined })
  })
})

it('turns the days of a deleted workout into rest days', () => {
  const schedule = withoutWorkout(withPlan('cycle').schedule!, 'a')
  expect(schedule.week).toEqual([null, null, 'b', null, null, null, null])
  expect(schedule.cycle).toEqual([null, 'b', null])
})

it('makes names that fit in the small boxes', () => {
  const names = (...list: string[]) => [...shortNames(list.map((name, i) => ({ id: String(i), name, order: i }))).values()]
  expect(names('Full body A', 'Full body B')).toEqual(['Full A', 'Full B'])
  expect(names('Push heavy', 'Push light', 'Legs')).toEqual(['Push H', 'Push L', 'Legs'])
  expect(names('Shoulders (delts)', 'Upper body')).toEqual(['Delts', 'Upper'])
})

describe('ready-made plans', () => {
  it('use exercises that are in the list', () => {
    const known = LIBRARY.map((entry) => entry.exercise.id)
    for (const one of PLANS) for (const workout of one.workouts) expect(known).toEqual(expect.arrayContaining(workout.exercises))
  })

  it('fill the training days in order', () => {
    const week = (days: number[], index = 0) => weekOf(PLANS[index]!, days).map((workout) => workout?.short ?? '-').join(' ')
    expect(week([0, 2, 4])).toBe('A - B - A - -')
    expect(week([5, 1])).toBe('- A - - - B -')
    expect(week([0, 1, 2, 3, 4], 3)).toBe('Chest Back Delts Legs Arms - -')
  })

  it('start today with a cycle', () => {
    const start = startPlan(PLANS[2]!, 'cycle', PLANS[2]!.days, '2026-12-30')
    expect(start.schedule).toMatchObject({ cycle: ['push', 'pull', 'legs', null], cycleStart: '2026-12-30', goal: 6 })
    expect(start.workoutExercises).toHaveLength(12)
  })
})

describe('dates', () => {
  // Node reads this again for every new date.
  const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env
  const home = env.TZ
  afterAll(() => {
    env.TZ = home
  })

  it('says when in words', () => {
    expect(onDay('2026-12-31', '2027-01-01')).toBe('tomorrow')
    expect(onDay('2026-12-29', '2026-12-31')).toBe('on Thursday')
    expect(onDay('2026-12-28', '2027-01-04')).toBe('on Mon 4 Jan')
  })

  // In these places the clocks change on different days. In São Paulo and Beirut it once happened at midnight.
  for (const zone of ['Europe/Berlin', 'America/New_York', 'America/Sao_Paulo', 'Asia/Beirut', 'Australia/Lord_Howe', 'Pacific/Apia', 'UTC']) {
    it(`never skips or repeats a day in ${zone}`, () => {
      env.TZ = zone
      for (const year of [2018, 2026, 2028]) {
        let day = `${year}-01-01`
        for (let i = 0; i < 800; i++) {
          const next = addDays(day, 1)
          expect(daysBetween(day, next)).toBe(1)
          expect(addDays(next, -1)).toBe(day)
          expect(dayInWeek(next)).toBe((dayInWeek(day) + 1) % 7)
          day = next
        }
        expect(day).toBe(addDays(`${year}-01-01`, 800))
      }
    })

    it(`keeps the cycle and the week right when the clocks change in ${zone}`, () => {
      env.TZ = zone
      const cycle = withPlan('cycle', { cycle: ['a', 'b', null] }, '2026-03-20')
      const fixed = withPlan('fixed', {}, '2026-03-20')
      for (let i = 0; i < 300; i++) {
        const day = addDays('2026-03-20', i)
        expect(plannedOn(cycle, day, day)?.id).toBe(['a', 'b', undefined][i % 3])
        // 20 March 2026 is a Friday.
        expect(plannedOn(fixed, day, day)?.id).toBe(['a', undefined, 'b', undefined, 'a', undefined, undefined][(i + 4) % 7])
      }
    })
  }

  it('uses the day on the phone just before and after midnight', () => {
    env.TZ = 'Europe/Berlin'
    expect(dayOf(new Date(2026, 9, 25, 0, 1))).toBe('2026-10-25')
    expect(dayOf(new Date(2026, 9, 25, 23, 59))).toBe('2026-10-25')
    expect(dayOf(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01')
  })
})
