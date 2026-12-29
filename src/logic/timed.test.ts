import { describe, expect, it } from 'vitest'
import { makeBackup, readBackup } from './backup'
import { coachCardio, coachHold, compareTimed, holdWords } from './coachTimed'
import { nextTime } from './goals'
import { LIBRARY } from './library'
import { gainText, longestTime, newestRecord, progressOf, ticksFor } from './progress'
import { matchEasy } from './easy'
import { forgottenWorkout, hasSetsLeft, planItems, recordsOf, summaryOf, viewItem, viewOf } from './session'
import { calendarFile, inTimeOrder, isTaken, tickId } from './supplements'
import { plan } from './testdata'
import {
  clockSeconds, goOnClock, lengthText, loadText, minutesText, pauseClock, planText, rangeText, readyCount, setsText, unsavedCardio,
} from './timed'
import type { Data, Item, Session, SetRow, Unit } from './types'
import { gearOf, plusWeight } from './weights'

type Log = Record<string, { weight?: number; reps: number[]; distance?: number; unit?: Unit }>

const exercise = (id: string) => LIBRARY.find((one) => one.exercise.id === id)!.exercise

/** One workout with a lift, a hold and cardio. */
const mixed = (): Data => {
  const data = plan()
  const row = (exerciseId: string, order: number, sets: number) => ({
    id: `m:${exerciseId}`, workoutId: 'm', exerciseId, order, sets, low: null, high: null,
  })
  return {
    ...data,
    workouts: [...data.workouts, { id: 'm', name: 'Push', order: 2 }],
    workoutExercises: [
      ...data.workoutExercises, row('bench-press', 0, 3), row('plank', 1, 3), row('treadmill', 2, 1), row('bike', 3, 1), row('jump-rope', 4, 1),
    ],
  }
}

/** A workout with the items the app would make. */
function train(data: Data, day: number, log: Log, change: Partial<Session> = {}): Data {
  const id = `s${day}`
  const startedAt = new Date(2026, 11, day, 18).getTime()
  const items: Item[] = planItems(data, 'm', change.easy).map((item) => ({ ...item, id: `${id}-${item.exerciseId}` }))
  const sets = items.flatMap((item): SetRow[] => {
    const one = log[item.exerciseId]
    return (one?.reps ?? []).map((reps, index) => ({
      id: `${item.id}:${index}`, sessionId: id, itemId: item.id, exerciseId: item.exerciseId, index, reps,
      weight: one!.weight ?? 0, unit: one!.unit ?? 'kg', at: startedAt + index + 1, ...(one!.distance && { distance: one!.distance }),
    }))
  })
  const session: Session = {
    id, workoutId: 'm', name: 'Push', date: `2026-12-${String(day).padStart(2, '0')}`, startedAt, finishedAt: startedAt + 1000,
    easy: false, items, current: items[0]!.id, rest: null, ...change,
  }
  return { ...data, sessions: [...data.sessions, session], sets: [...data.sets, ...sets] }
}

const view = (data: Data, id: string, easy = false) =>
  viewItem(data, planItems(data, 'm', easy).find((item) => item.exerciseId === id)!, 'm', undefined, easy)
const goals = (data: Data, id: string, easy = false) => view(data, id, easy).rows.map((row) => row.goal)
const run = (minutes: number, seconds = 0, weight = 9) => ({ treadmill: { weight, reps: [minutes * 60 + seconds] } })
const inLb = (data: Data): Data => ({ ...data, settings: { ...data.settings, unit: 'lb' } })

describe('the clock', () => {
  const start = Date.UTC(2026, 11, 28, 12)
  const after = (seconds: number) => start + seconds * 1000

  it('counts from saved moments, so it is right after an hour with the phone locked', () => {
    const one = { index: 0, startedAt: start, before: 0 }
    expect(clockSeconds(one, after(0))).toBe(0)
    expect(clockSeconds(one, after(59.9))).toBe(59)
    expect(clockSeconds(one, after(3600))).toBe(3600)
    // Closing the app writes nothing. The saved clock is all there is.
    expect(clockSeconds(JSON.parse(JSON.stringify(one)), after(3600))).toBe(3600)
  })

  it('leaves out the time while it is paused', () => {
    let one = pauseClock({ index: 0, startedAt: start, before: 0 }, after(100))
    expect(clockSeconds(one, after(5000))).toBe(100)
    expect(pauseClock(one, after(6000))).toEqual(one)
    one = goOnClock(one, after(5000))
    expect(clockSeconds(one, after(5010))).toBe(110)
    expect(goOnClock(one, after(5020))).toEqual(one)
    expect(clockSeconds(pauseClock(one, after(5020)), after(9000))).toBe(120)
  })

  it('gives 3 seconds to get ready', () => {
    const one = { index: 0, startedAt: after(3), before: 0 }
    const shown = [0, 0.5, 1.2, 2.9].map((at) => clockSeconds(one, after(at)))
    expect(shown.map(readyCount)).toEqual([3, 3, 2, 1])
    expect(shown.every((seconds) => seconds < 0)).toBe(true)
    expect(clockSeconds(one, after(3))).toBe(0)
    expect(clockSeconds(one, after(48.4))).toBe(45)
  })
})

describe('goals for cardio', () => {
  it('starts at the bottom of the range, in one set', () => {
    expect(goals(mixed(), 'treadmill')).toEqual([20 * 60])
    expect(planItems(mixed(), 'm').find((item) => item.exerciseId === 'treadmill')).toMatchObject({ base: 1, sets: 1 })
  })

  it('adds 2 minutes from 20 minutes up, otherwise 1, to a whole minute', () => {
    const next = (minutes: number, seconds = 0) => goals(train(mixed(), 1, run(minutes, seconds)), 'treadmill')[0]! / 60
    expect([next(20), next(22), next(12), next(19)]).toEqual([22, 24, 13, 20])
    expect([next(20, 15), next(14, 44), next(29)]).toEqual([22, 16, 30])
  })

  it('adds speed at the top and goes back to the bottom', () => {
    const top = view(train(mixed(), 1, run(30)), 'treadmill')
    expect([top.weight, top.rows[0]!.goal, top.next!.up]).toEqual([10, 1200, true])
    const bike = view(train(mixed(), 1, { bike: { weight: 6, reps: [40 * 60] } }), 'bike')
    expect([bike.weight, bike.rows[0]!.goal]).toEqual([7, 1200])
  })

  it('stays at the top when there is no speed or level', () => {
    const rope = view(train(mixed(), 1, { 'jump-rope': { reps: [15 * 60] } }), 'jump-rope')
    expect([rope.weight, rope.rows[0]!.goal, rope.next!.up]).toEqual([0, 900, false])
  })

  it('goes to the bottom with more speed, and compares the speed', () => {
    const data = train(train(mixed(), 1, run(24)), 3, run(20, 0, 10))
    const now = viewOf(data, data.sessions[1]!, data.sessions[1]!.items[2]!)
    expect(compareTimed(now, 10)).toEqual({ short: '1 km/h faster', better: true })
    const live = { ...view(train(mixed(), 1, run(24)), 'treadmill'), weight: 10 }
    expect(coachCardio(live, 0, false, null).headline).toContain('1 km/h faster than last time.')
  })

  it('never offers a lighter weight, and never opens the plate screen', () => {
    const same = [1, 3, 5, 7].reduce((data, day) => train(data, day, { ...run(20), plank: { reps: [40, 40, 40] } }), mixed())
    for (const id of ['treadmill', 'plank']) expect(view(same, id)).toMatchObject({ stuck: false, lighter: null })
    const done = train(mixed(), 1, run(30))
    expect(viewOf(done, done.sessions[0]!, done.sessions[0]!.items[2]!).top).toBe(false)
  })

  it('is miles in lb mode, and a level stays a level', () => {
    const data = inLb(train(mixed(), 1, { ...run(20), bike: { weight: 6, reps: [1200] } }))
    expect(view(data, 'treadmill').weight).toBe(5.6)
    expect(view(data, 'bike').weight).toBe(6)
    expect(loadText(5.6, 'lb', view(data, 'treadmill').gear)).toBe('5.6 mph')
    expect(plusWeight(9, gearOf(exercise('treadmill'), data.settings))).toBe(9.5)
  })
})

describe('goals for holds', () => {
  const plank = (...reps: number[]) => ({ plank: { reps } })

  it('adds 5 seconds, up to the top of the range', () => {
    expect(goals(mixed(), 'plank')).toEqual([30, 30, 30])
    expect(goals(train(mixed(), 1, plank(45, 40, 35)), 'plank')).toEqual([50, 45, 40])
    expect(goals(train(mixed(), 1, plank(58, 60, 20)), 'plank')).toEqual([60, 60, 25])
  })

  it('adds weight when every set is at the top', () => {
    const top = view(train(mixed(), 1, plank(60, 60, 62)), 'plank')
    expect([top.weight, top.rows.map((row) => row.goal)]).toEqual([2.5, [30, 30, 30]])
  })

  it('has the words from the design', () => {
    let data = train(mixed(), 24, plank(45, 40, 35))
    const start = view(data, 'plank')
    expect(coachHold(start, 0, null)).toEqual({
      headline: 'Hold for 50 seconds.\n5 more than last time.', subline: 'Last time, Thu 24 Dec: 0:45, 0:40, 0:35',
    })
    data = train(data, 28, plank(52), { finishedAt: null })
    const now = viewOf(data, data.sessions[1]!, data.sessions[1]!.items[1]!)
    expect(coachHold(now, 1, null).headline).toBe('Hold for 45 seconds.\n7 seconds ahead.')
    expect([-2, 10, 45, 46, 47].map((seconds) => holdWords(seconds, 45, 46))).toEqual([
      'Get ready', '36 seconds to beat last time', '1 second to beat last time', 'You beat last time. Keep going.', 'New record. Keep going.',
    ])
  })
})

describe('an easy week', () => {
  const before = train(mixed(), 21, { ...run(22), plank: { reps: [45, 40, 20] } })

  it('has the bottom of the range, at most last time, with the same speed', () => {
    expect(goals(before, 'treadmill', true)).toEqual([1200])
    expect(view(before, 'treadmill', true).weight).toBe(9)
    expect(goals(before, 'plank', true)).toEqual([30, 30])
    expect(goals(train(mixed(), 21, { ...run(12), plank: { reps: [20, 25, 20] } }), 'plank', true)).toEqual([20, 25])
    expect(goals(train(mixed(), 21, run(12)), 'treadmill', true)).toEqual([720])
  })

  it('changes no goals, records or times', () => {
    const after = train(before, 28, { ...run(60, 0, 20), plank: { reps: [300, 300] } }, { easy: true })
    expect(goals(after, 'treadmill')).toEqual(goals(before, 'treadmill'))
    expect(goals(after, 'plank')).toEqual(goals(before, 'plank'))
    expect(longestTime(after, 'plank')).toEqual({ seconds: 45, day: '2026-12-21' })
    expect(progressOf(after, 'treadmill')).toEqual(progressOf(before, 'treadmill'))
  })

  it('keeps cardio as one set when an open workout becomes easy', () => {
    const open = { ...train(before, 28, {}, { finishedAt: null }), easyWeeks: [{ id: 'e', start: '2026-12-28', end: '2027-01-03' }] }
    expect(matchEasy(open)!.change.items!.map((item) => item.sets)).toEqual([2, 2, 1, 1, 1])
  })
})

describe('a workout with a lift, a hold and cardio', () => {
  const first = train(mixed(), 24, {
    'bench-press': { weight: 60, reps: [10, 9, 8] }, plank: { reps: [45, 40, 35] }, ...run(20),
  })
  const data = train(first, 28, {
    'bench-press': { weight: 60, reps: [11, 10, 9] }, plank: { reps: [52, 45, 40] }, treadmill: { weight: 9, reps: [22 * 60], distance: 3.3 },
  })
  const session = data.sessions[1]!

  it('has a summary with all three', () => {
    const summary = summaryOf(data, session)
    // Cardio is not a set, and seconds are not kilos.
    expect([summary.sets, summary.lifted]).toEqual([6, 60 * 30])
    expect(summary.records).toBe(3)
    const [, plank, treadmill] = summary.lines
    expect(compareTimed(plank!.view, 0)).toEqual({ short: '17 more seconds', better: true })
    expect(compareTimed(treadmill!.view, 9)).toEqual({ short: '2 more minutes', better: true })
    expect([0, 1, 2].map(plank!.next.goal)).toEqual([57, 50, 45])
    expect(treadmill!.next.goal(0)).toBe(24 * 60)
  })

  it('counts the longest time as a record, not weight times seconds', () => {
    const ids = [...recordsOf(data).keys()]
    expect(ids).toEqual(['s28-bench-press:0', 's28-plank:0', 's28-treadmill:0'])
    const faster = train(data, 30, run(21, 0, 15))
    expect([...recordsOf(faster).keys()]).toEqual(ids)
    expect(newestRecord(data)).toBeDefined()
  })

  it('shows progress for each kind', () => {
    const cardio = progressOf(data, 'treadmill')!
    expect(cardio.points.map((one) => one.value)).toEqual([20, 22])
    expect(gainText(cardio, '2026-12-28')).toBe('Up 2 min since 24 December')
    expect(cardio.records.map((one) => `${one.name}: ${one.value}`)).toEqual([
      'Last time: 22:00', 'Longest time: 22:00', 'Longest distance: 3.3 km', 'Fastest speed: 9 km/h',
    ])
    const hold = progressOf(data, 'plank')!
    expect(gainText(hold, '2026-12-28')).toBe('Up 7 s since 24 December')
    expect(hold.records.map((one) => `${one.name}: ${one.value}`)).toEqual([
      'Last time: 0:52, 0:45, 0:40', 'Longest hold: 0:52', 'Longest in one session: 2:17',
    ])
    expect(progressOf(data, 'bench-press')!.by).toBe('max')
    expect(ticksFor([12, 20.3])).toEqual([10, 15, 20])
    expect(progressOf(inLb(data), 'treadmill')!.records[2]!.value).toBe('2.05 mi')
  })

  it('fills in a forgotten workout', () => {
    const { items } = forgottenWorkout(data, 'm', new Date(2026, 11, 29, 12).getTime())
    expect(items[2]!.sets).toEqual([{ weight: 9, unit: 'kg', reps: 1320, distance: 3.3 }])
    expect(items[3]!.sets).toEqual([{ weight: 3, unit: 'kg', reps: 1200 }])
    const early = forgottenWorkout(data, 'm', new Date(2026, 11, 1, 12).getTime())
    expect(early.items[1]!.sets.map((set) => set.reps)).toEqual([30, 30, 30])
  })

  it('knows cardio that is not saved yet', () => {
    const items = session.items.map((item) => (item.exerciseId === 'treadmill' ? { ...item, clock: { index: 0, startedAt: 1, before: 0 } } : item))
    expect(unsavedCardio(items, data.exercises)?.exerciseId).toBe('treadmill')
    expect(unsavedCardio(session.items, data.exercises)).toBeUndefined()
    expect(hasSetsLeft(session.items.slice(0, 3), data.sets)).toBe(false)
  })

  it('leaves lifts as they were', () => {
    const lift = view(data, 'bench-press')
    expect(lift).toMatchObject({ kind: 'lift', weight: 60 })
    expect(lift.rows.map((row) => row.goal)).toEqual([12, 11, 10])
    expect(nextTime({ sets: lift.last!.sets, base: 3, stayed: false }, lift, 'kg', lift.gear).goal(0)).toBe(12)
  })
})

it('writes times and ranges', () => {
  expect([minutesText(1200), minutesText(1215), minutesText(60)]).toEqual(['20 minutes', '20:15', '1 minute'])
  expect([lengthText(40), lengthText(1), lengthText(125)]).toEqual(['40 seconds', '1 second', '2 minutes'])
  expect([rangeText(20, 30, 'cardio'), rangeText(30, 60, 'hold'), rangeText(8, 12, 'barbell')]).toEqual([
    '20–30 minutes', '30–60 seconds', '8–12 reps',
  ])
  expect([setsText(3, 8, 12, 'barbell'), setsText(3, 30, 60, 'hold'), setsText(1, 20, 30, 'cardio')]).toEqual([
    '3 sets of 8–12', '3 sets of 30–60 seconds', '20–30 minutes',
  ])
  const gear = (id: string) => gearOf(exercise(id), plan().settings)
  expect(planText(9, 'kg', gear('treadmill'), [1320])).toBe('22 minutes at 9 km/h')
  expect(planText(6, 'kg', gear('bike'), [1320])).toBe('22 minutes at level 6')
  expect(planText(0, 'kg', gear('jump-rope'), [600])).toBe('10 minutes')
  expect(planText(0, 'kg', gear('plank'), [50, 45])).toBe('0:50, 0:45')
})

describe('supplements', () => {
  const creatine = { id: 'c', name: 'Creatine', time: '09:00' }
  const now = new Date(Date.UTC(2026, 11, 28, 8, 5, 6))

  it('makes a daily reminder in the phone’s own time', () => {
    const file = calendarFile(creatine, '2026-12-28', now)
    expect(file.split('\r\n')).toEqual(expect.arrayContaining([
      'UID:c@up-the-bar', 'DTSTAMP:20261228T080506Z', 'DTSTART:20261228T090000', 'DTEND:20261228T090500', 'RRULE:FREQ=DAILY',
      'SUMMARY:Creatine', 'TRIGGER:PT0M',
    ]))
    expect(file.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(calendarFile({ ...creatine, time: '23:58' }, '2026-12-28', now)).toContain('DTEND:20261228T235900')
    expect(calendarFile({ ...creatine, time: '23:59' }, '2026-12-28', now)).toContain('DURATION:PT1M')
  })

  it('escapes names and folds long lines', () => {
    const file = calendarFile({ ...creatine, name: `Vitamin D, K2; ${'ä'.repeat(60)}` }, '2026-12-28', now)
    expect(file).toContain('SUMMARY:Vitamin D\\, K2\\; ')
    expect(file.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true)
  })

  it('is ticked for one day only', () => {
    const tick = { id: tickId('c', '2026-12-28'), supplementId: 'c', day: '2026-12-28' }
    const data = { ...plan(), supplements: [creatine], supplementTicks: [tick] }
    expect([isTaken(data, 'c', '2026-12-28'), isTaken(data, 'c', '2026-12-29')]).toEqual([true, false])
    expect(inTimeOrder([creatine, { id: 'v', name: 'Vitamin D', time: '08:00' }]).map((one) => one.id)).toEqual(['v', 'c'])
  })
})

describe('backup', () => {
  it('keeps clocks, distance and supplements', () => {
    let data = train(mixed(), 24, { treadmill: { weight: 9, reps: [1200], distance: 3 } })
    data = train(data, 28, {}, { finishedAt: null })
    const items = data.sessions[1]!.items.map((item) => ({ ...item, clock: { index: 0, startedAt: null, before: 5000 }, distance: 1.5 }))
    data = {
      ...data, sessions: [data.sessions[0]!, { ...data.sessions[1]!, items }],
      supplements: [{ id: 'c', name: 'Creatine', time: '09:00' }],
      supplementTicks: [{ id: 'c:2026-12-28', supplementId: 'c', day: '2026-12-28' }],
    }
    const file = makeBackup(data, new Date(2026, 11, 28))
    expect(readBackup(JSON.stringify(file))).toEqual(file)
    expect(readBackup(JSON.stringify({ ...file, supplements: [{ id: 'c', name: 'Creatine', time: '25:00' }] }))).toBe('damaged')
  })

  it('reads a file from step 3', () => {
    const file = makeBackup(plan(), new Date(2026, 11, 28))
    const old = JSON.parse(JSON.stringify({ ...file, version: 2 }))
    delete old.supplements
    delete old.supplementTicks
    expect(readBackup(JSON.stringify(old))).toEqual(file)
  })
})
