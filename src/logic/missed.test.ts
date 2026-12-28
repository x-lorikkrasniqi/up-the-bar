import { afterAll, describe, expect, it } from 'vitest'
import { makeBackup, readBackup } from './backup'
import { coach } from './coach'
import { addDays, daysFrom, monthOf, noonOf, pastDay } from './dates'
import {
  answerMissed, askAboutMissed, changeKind, coversDay, daysOff, doneEarly, homeToday, makeSchedule, missedDays, plannedOn,
  upcoming, withMissed,
} from './schedule'
import { forgottenWorkout, viewOf } from './session'
import { plan, train } from './testdata'
import type { Data, Schedule, Session } from './types'

/** Workouts a and b on Monday, Wednesday and Friday. The plan starts on Monday 21 December 2026. */
const start = (kind: Schedule['kind'], change: Partial<Schedule> = {}): Data => ({
  ...plan(),
  schedule: { ...makeSchedule({ kind, days: [0, 2, 4], workoutIds: ['a', 'b'], today: '2026-12-21' }), ...change },
})

/** A finished workout, saved the same way as the app does. `today` is the day it is entered. */
function did(data: Data, day: string, workoutId: string | null, today = day): Data {
  const covers = coversDay(data, today, day, workoutId)
  const at = noonOf(day)
  const session: Session = {
    id: `${day}-${workoutId}`, workoutId, name: `Full body ${workoutId?.toUpperCase()}`, date: day, startedAt: at,
    finishedAt: at + 1, easy: false, items: [], current: '', rest: null, ...(covers && { covers }),
  }
  return { ...data, sessions: [...data.sessions, session] }
}

const without = (data: Data, day: string): Data => ({ ...data, sessions: data.sessions.filter((one) => one.date !== day) })
const put = (data: Data, schedule: Schedule): Data => ({ ...data, schedule })
const missed = (data: Data, today: string) => missedDays(data, today).map((one) => `${one.day} ${one.workoutId}`)
const week = (data: Data, today: string, days = 7) =>
  daysFrom(today, addDays(today, days - 1)).map((day) => plannedOn(data, today, day)?.id ?? '-').join('')

describe('done early on fixed days', () => {
  // Monday a, Tuesday early. Wednesday is b's normal day.
  const data = did(did(start('fixed'), '2026-12-21', 'a'), '2026-12-22', 'b')

  it('makes the normal day a rest day that says when it was done', () => {
    expect(data.sessions[1]!.covers).toBe('2026-12-23')
    expect(homeToday(data, '2026-12-23')).toMatchObject({
      kind: 'rest', early: { date: '2026-12-22' }, next: { day: '2026-12-25', workout: { id: 'a' } },
    })
    expect(upcoming(data, '2026-12-22', 2).map((one) => one.day)).toEqual(['2026-12-25', '2026-12-28'])
  })

  it('leaves all other days alone, also the same day a week later', () => {
    expect(week(data, '2026-12-23', 14)).toBe('--a--a-b-a--a-')
  })

  it('is never a missed day', () => {
    expect(missed(data, '2026-12-24')).toEqual([])
    expect(missed(did(data, '2026-12-25', 'a'), '2027-01-01')).toEqual(['2026-12-28 a', '2026-12-30 b'])
  })

  it('brings the normal day back when the early workout is deleted', () => {
    const deleted = without(data, '2026-12-22')
    expect(plannedOn(deleted, '2026-12-23', '2026-12-23')?.id).toBe('b')
    expect(missed(deleted, '2026-12-24')).toEqual(['2026-12-23 b'])
  })

  it('still lets you train on that day', () => {
    const today = '2026-12-23'
    const chosen = { ...data, settings: { ...data.settings, todayChoice: { date: today, workoutId: 'b', at: Date.now() * 2 } } }
    expect(homeToday(chosen, today)).toMatchObject({ kind: 'start', workout: { id: 'b' } })
    // It is b's own day, so nothing else is taken away.
    expect(did(data, today, 'b').sessions.at(-1)!.covers).toBeUndefined()
  })

  it('takes away the next day of the workout that was done, not of another one', () => {
    const other = did(did(start('fixed'), '2026-12-21', 'a'), '2026-12-22', 'a')
    expect(other.sessions[1]!.covers).toBe('2026-12-25')
    expect(week(other, '2026-12-23', 7)).toBe('b----a-')
  })

  it('works over the end of a month and a year', () => {
    const early = did(start('fixed'), '2026-12-31', 'a')
    expect(early.sessions[0]!.covers).toBe('2027-01-01')
    expect(homeToday(early, '2027-01-01')).toMatchObject({ kind: 'rest', early: { date: '2026-12-31' } })
    expect(week(early, '2027-01-02', 5)).toBe('--a-b')
  })

  it('is early, not made up, when an older missed day is not asked about any more', () => {
    // Monday's a is missed, Wednesday's b is done. On Thursday, a counts for Friday.
    const data = did(did(start('fixed'), '2026-12-23', 'b'), '2026-12-24', 'a')
    expect(data.sessions[1]!.covers).toBe('2026-12-25')
    expect(missed(data, '2026-12-26')).toEqual(['2026-12-21 a'])
  })

  it('counts nothing for an empty workout, on a training day, or with "any day"', () => {
    expect(coversDay(start('fixed'), '2026-12-22', '2026-12-22', null)).toBeUndefined()
    expect(coversDay(start('fixed'), '2026-12-21', '2026-12-21', 'b')).toBeUndefined()
    expect(coversDay(start('any'), '2026-12-22', '2026-12-22', 'a')).toBeUndefined()
  })
})

describe('done early in the other schedules', () => {
  it('taking turns: just goes on with the next workout', () => {
    const data = did(did(start('turns'), '2026-12-21', 'a'), '2026-12-22', 'b')
    expect(week(data, '2026-12-23', 7)).toBe('a-b--a-')
    expect(missed(data, '2026-12-23')).toEqual([])
  })

  it('repeating cycle: goes on with the workout after it', () => {
    // Day 1 a, day 2 b, day 3 rest.
    let data = did(did(start('cycle'), '2026-12-21', 'a'), '2026-12-22', 'b')
    expect(week(data, '2026-12-23', 6)).toBe('-ab-ab')
    data = did(data, '2026-12-23', 'a')
    expect(week(data, '2026-12-24', 6)).toBe('b-ab-a')
    expect(week(without(data, '2026-12-23'), '2026-12-24', 6)).toBe('ab-ab-')
    // Not doing b on the 24th is still a missed day.
    expect(missed(data, '2026-12-25')).toEqual(['2026-12-24 b'])
  })

  it('repeating cycle: a workout that is not the next one changes nothing', () => {
    const data = did(did(did(start('cycle'), '2026-12-21', 'a'), '2026-12-22', 'b'), '2026-12-23', 'b')
    expect(week(data, '2026-12-24', 6)).toBe('ab-ab-')
  })
})

describe('a missed day', () => {
  const data = did(start('fixed'), '2026-12-21', 'a')

  it('is asked about on a rest day', () => {
    const question = askAboutMissed(data, '2026-12-24')
    expect(question).toMatchObject({ missed: { day: '2026-12-23' }, workout: { id: 'b' }, canMove: false })
    expect(question?.freeDay).toBeUndefined()
    expect(homeToday(data, '2026-12-24')).toMatchObject({ kind: 'rest', missed: { workout: { id: 'b' } } })
  })

  it('is not missed any more after "Do it today", and nothing else moves', () => {
    const made = did(data, '2026-12-24', 'b')
    expect(made.sessions[1]!.covers).toBe('2026-12-23')
    expect(missed(made, '2026-12-25')).toEqual([])
    expect(week(made, '2026-12-25', 6)).toBe('a--a-b')
  })

  it('stays missed after "Skip it", without asking again', () => {
    const skipped = put(data, answerMissed(data, '2026-12-24', askAboutMissed(data, '2026-12-24')!, 'skip'))
    expect(askAboutMissed(skipped, '2026-12-24')).toBeUndefined()
    expect(missed(skipped, '2026-12-24')).toEqual(['2026-12-23 b'])
    // Training on this rest day is now early again.
    expect(did(skipped, '2026-12-24', 'b').sessions[1]!.covers).toBe('2026-12-30')
  })

  it('asks only about the most recent one', () => {
    expect(askAboutMissed(data, '2026-12-26')?.missed.day).toBe('2026-12-25')
    expect(missed(data, '2026-12-26')).toHaveLength(2)
  })

  it('does not ask when something was trained since, after a week, or before the first workout', () => {
    expect(askAboutMissed(did(data, '2026-12-25', 'a'), '2026-12-26')).toBeUndefined()
    expect(askAboutMissed(start('fixed'), '2026-12-22')).toBeUndefined()
    const once = did(start('fixed', { week: [null, null, 'b', null, null, null, null] }), '2026-12-21', 'a')
    expect(askAboutMissed(once, '2026-12-29')?.missed.day).toBe('2026-12-23')
    expect(askAboutMissed(did(once, '2026-12-23', 'b'), '2027-01-05')?.missed.day).toBe('2026-12-30')
    expect(askAboutMissed(once, addDays('2026-12-23', 7))).toBeUndefined()
  })

  it('never happens with "any day"', () => {
    expect(missed(did(start('any'), '2026-12-21', 'a'), '2027-01-20')).toEqual([])
  })
})

describe('a missed day in a busy week', () => {
  // Six days a week: a b a b a b, Sunday free. Monday 28 December is missed.
  const base = start('fixed', { week: ['a', 'b', 'a', 'b', 'a', 'b', null], since: '2026-12-27' })
  const data = did(base, '2026-12-26', 'b')
  const today = '2026-12-29'
  const question = askAboutMissed(data, today)!

  it('offers the next free day, moving everything, or skipping', () => {
    expect(question).toMatchObject({ missed: { day: '2026-12-28' }, workout: { id: 'a' }, freeDay: '2027-01-03', canMove: true })
    expect(homeToday(data, today)).toMatchObject({ kind: 'start', workout: { id: 'b' }, missed: { freeDay: '2027-01-03' } })
  })

  it('puts it on the next free day, in the new year', () => {
    const later = put(data, answerMissed(data, today, question, 'later'))
    expect(week(later, today, 13)).toBe('bababaababab-')
    expect(missed(later, today)).toEqual([])
    expect(askAboutMissed(later, today)).toBeUndefined()
    // When that day is missed too, it asks again.
    let done = later
    for (const [i, id] of ['b', 'a', 'b', 'a', 'b'].entries()) done = did(done, addDays(today, i), id)
    expect(missed(done, '2027-01-04')).toEqual(['2027-01-03 a'])
  })

  it('moves everything back a day until the free day, then the normal week goes on', () => {
    const moved = put(data, answerMissed(data, today, question, 'moved'))
    expect(week(data, today, 13)).toBe('babab-ababab-')
    expect(week(moved, today, 13)).toBe('abababababab-')
    expect(missed(moved, today)).toEqual([])
  })

  it('can only be skipped when there is no free day', () => {
    const full = put(data, { ...data.schedule!, week: ['a', 'b', 'a', 'b', 'a', 'b', 'a'] })
    expect(askAboutMissed(full, today)).toMatchObject({ canMove: false })
    expect(askAboutMissed(full, today)?.freeDay).toBeUndefined()
  })

  it('moves a whole cycle, also after a rest day in between', () => {
    // a, b, rest. a is missed on the 24th, b is planned on the 25th.
    const cycle = did(did(start('cycle'), '2026-12-21', 'a'), '2026-12-22', 'b')
    const asked = askAboutMissed(cycle, '2026-12-25')!
    expect(asked).toMatchObject({ missed: { day: '2026-12-24' }, workout: { id: 'a' }, freeDay: '2026-12-26', canMove: true })
    const moved = put(cycle, answerMissed(cycle, '2026-12-25', asked, 'moved'))
    expect(week(moved, '2026-12-25', 7)).toBe('ab-ab-a')
    expect(missed(moved, '2026-12-25')).toEqual([])
    const later = put(cycle, answerMissed(cycle, '2026-12-25', asked, 'later'))
    expect(week(later, '2026-12-25', 7)).toBe('baab-ab')
  })
})

describe('missed days when taking turns', () => {
  const data = did(start('turns'), '2026-12-21', 'a')

  it('brings the missed workout back by itself on the next training day', () => {
    expect(missed(data, '2026-12-24')).toEqual(['2026-12-23 b'])
    expect(plannedOn(data, '2026-12-25', '2026-12-25')?.id).toBe('b')
    expect(askAboutMissed(data, '2026-12-25')).toBeUndefined()
  })

  it('goes on with the workout after it when it is skipped or done today', () => {
    const question = askAboutMissed(data, '2026-12-24')!
    expect(question.workout.id).toBe('b')
    const skipped = put(data, answerMissed(data, '2026-12-24', question, 'skip'))
    expect(week(skipped, '2026-12-25', 6)).toBe('a--b-a')
    const done = did(data, '2026-12-24', 'b')
    expect(week(done, '2026-12-25', 6)).toBe('a--b-a')
    expect(missed(done, '2026-12-25')).toEqual([])
  })
})

describe('changing the plan', () => {
  it('keeps the days that were missed before, and does not ask about them', () => {
    const data = did(start('fixed'), '2026-12-21', 'a')
    const today = '2026-12-24'
    const next = put(data, withMissed(data, today, changeKind(data.schedule!, 'cycle', today)))
    expect(missed(next, '2026-12-24')).toEqual(['2026-12-23 b'])
    expect(askAboutMissed(next, today)).toBeUndefined()
    // Adding the forgotten workout on that day takes the mark away.
    expect(missed(did(next, '2026-12-23', 'b', today), today)).toEqual([])
  })
})

describe('a forgotten workout', () => {
  it('counts like one that was logged on that day', () => {
    // Entered on Thursday, done on Tuesday: Wednesday was done early after all.
    const data = did(did(start('fixed'), '2026-12-21', 'a'), '2026-12-22', 'b', '2026-12-24')
    expect(missed(data, '2026-12-24')).toEqual([])
    expect(doneEarly(data, '2026-12-24', '2026-12-23')?.date).toBe('2026-12-22')
  })

  it('does not move the cycle of today, or a plan that did not exist yet', () => {
    const cycle = did(did(start('cycle'), '2026-12-21', 'a'), '2026-12-22', 'b')
    expect(coversDay(cycle, '2026-12-26', '2026-12-23', 'a')).toBeUndefined()
    expect(coversDay(start('fixed'), '2026-12-22', '2026-12-20', 'a')).toBeUndefined()
  })

  it('is filled in from the last one before that day', () => {
    let data = train(plan(), 1, 'a', { 'bench-press': { weight: 60, reps: [10, 9, 8] } })
    data = train(data, 10, 'a', { 'bench-press': { weight: 70, reps: [5] } })
    const { items, known } = forgottenWorkout(data, 'a', noonOf('2026-12-05'))
    expect(known).toBe(true)
    expect(items[0]!.sets.map((set) => [set.weight, set.reps])).toEqual([[60, 10], [60, 9], [60, 8]])
    // Pull-ups were never done: the planned sets at the bottom of the range.
    expect(items[1]!.sets.map((set) => [set.weight, set.reps])).toEqual([[0, 6], [0, 6], [0, 6]])
  })
})

describe('a long break', () => {
  const data = did(start('fixed'), '2026-12-21', 'a')

  it('starts after 14 days', () => {
    expect(daysOff(data, '2027-01-04')).toBe(14)
    expect(homeToday(data, '2027-01-04')).toMatchObject({ kind: 'start', daysOff: 14 })
    expect(homeToday(data, '2027-01-01')).toMatchObject({ kind: 'start', daysOff: undefined })
    expect(daysOff(start('fixed'), '2027-01-04')).toBeNull()
  })

  it('does not ask about missed days as well', () => {
    expect(askAboutMissed(data, '2027-01-03')).toBeDefined()
    expect(askAboutMissed(data, '2027-01-05')).toBeUndefined()
  })

  it('takes 10% off and starts at the bottom of the range, and becomes the new last time', () => {
    const bench = (weight: number, reps: number[]) => ({ 'bench-press': { weight, reps }, 'pull-ups': { weight: 0, reps: [8, 7, 6] } })
    let old = train(plan(), 1, 'a', bench(60, [12, 12, 12]))
    old = train(old, 20, 'a', { 'bench-press': { weight: 60, reps: [] }, 'pull-ups': { weight: 0, reps: [] } }, { finishedAt: null, back: true })
    const session = old.sessions[1]!
    const [press, pull] = session.items.map((item) => viewOf(old, session, item))
    expect([press!.weight, ...press!.rows.map((row) => row.goal)]).toEqual([55, 8, 8, 8])
    expect(press!.rows.map((row) => row.last)).toEqual([undefined, undefined, undefined])
    expect([pull!.weight, pull!.rows[0]!.goal]).toEqual([0, 8])
    expect(coach(press!, session, 0, null)).toEqual({
      headline: 'Aim for 55 kg × 8.\nThen build back up.',
      rule: '12 reps on every set, then 57.5 kg',
      subline: 'Before your break: 60 kg for 12, 12, 12',
    })
    let after = train(plan(), 1, 'a', bench(60, [10, 9, 8]))
    after = train(after, 20, 'a', bench(55, [8, 8, 8]), { back: true })
    after = train(after, 22, 'a', bench(55, []), { finishedAt: null })
    const next = viewOf(after, after.sessions[2]!, after.sessions[2]!.items[0]!)
    expect([next.weight, next.rows[0]!.goal, next.back]).toEqual([55, 9, false])
  })
})

describe('backup', () => {
  it('keeps missed, moved, early and lighter workouts', () => {
    const data = did(did(start('fixed'), '2026-12-21', 'a'), '2026-12-22', 'b')
    const full = {
      ...data,
      sessions: data.sessions.map((session) => ({ ...session, back: true })),
      schedule: {
        ...data.schedule!,
        missed: [{ day: '2026-12-28', workoutId: 'a', answer: 'later' as const }],
        moved: [{ day: '2027-01-03', workoutId: 'a', made: '2026-12-29' }],
      },
    }
    const file = makeBackup(full, new Date(2026, 11, 29))
    expect(readBackup(JSON.stringify(file))).toEqual(file)
    const wrong = { ...file, schedule: { ...file.schedule, moved: [{ day: 'Sunday', workoutId: 'a', made: '2026-12-29' }] } }
    expect(readBackup(JSON.stringify(wrong))).toBe('damaged')
  })

  it('reads a file from the first version of step 2', () => {
    const file = makeBackup(start('turns'), new Date(2026, 11, 29))
    const old = JSON.parse(JSON.stringify(file))
    delete old.schedule.missed
    delete old.schedule.moved
    expect(readBackup(JSON.stringify(old))).toEqual(file)
  })
})

describe('dates', () => {
  const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env
  const home = env.TZ
  afterAll(() => {
    env.TZ = home
  })

  it('knows months and says when', () => {
    expect([monthOf('2026-12-31'), monthOf('2026-12-31', 1), monthOf('2027-01-31', -1)]).toEqual(['2026-12-01', '2027-01-01', '2026-12-01'])
    expect(pastDay('2027-01-01', '2026-12-31')).toBe('yesterday')
    expect(pastDay('2027-01-01', '2026-12-28')).toBe('on Monday')
  })

  for (const zone of ['Europe/Berlin', 'America/New_York', 'America/Sao_Paulo', 'Asia/Beirut', 'Australia/Lord_Howe']) {
    it(`finds the same missed and early days when the clocks change in ${zone}`, () => {
      env.TZ = zone
      for (const [first, base] of [['2026-03-23', 10], ['2026-10-19', 10], ['2026-12-28', 10]] as const) {
        const begin = { ...start('fixed'), schedule: { ...start('fixed').schedule!, since: first } }
        // First week: a on Monday, b early on Tuesday, a missed on Friday.
        const data = did(did(begin, first, 'a'), addDays(first, 1), 'b')
        expect(data.sessions[1]!.covers).toBe(addDays(first, 2))
        expect(missed(data, addDays(first, base))).toEqual([
          `${addDays(first, 4)} a`, `${addDays(first, 7)} a`, `${addDays(first, 9)} b`,
        ])
      }
    })
  }
})
