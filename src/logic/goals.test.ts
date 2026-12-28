import { describe, expect, it } from 'vitest'
import { isStuck, nextTime, repButtons, setsNextTime, type Past } from './goals'
import { barbell, bodyweight } from './testdata'
import type { Unit } from './types'

const range = { low: 8, high: 12 }

const past = (reps: number[], weight: number | number[] = 60, change: Partial<Past> & { unit?: Unit } = {}): Past => ({
  sets: reps.map((count, index) => ({
    index, reps: count, unit: change.unit ?? 'kg', weight: Array.isArray(weight) ? weight[index]! : weight,
  })),
  base: change.base ?? 3,
  stayed: change.stayed ?? false,
})

const goals = (last: Past) => {
  const next = nextTime(last, range, 'kg', barbell)
  return [next.weight, ...[0, 1, 2].map(next.goal)]
}

describe('goals', () => {
  it('asks for one more rep on every set', () => {
    expect(goals(past([10, 9, 8]))).toEqual([60, 11, 10, 9])
  })

  it('never asks for more than the top of the range', () => {
    expect(goals(past([12, 15, 8]))).toEqual([60, 12, 12, 9])
  })

  it('starts at the bottom for a set without a last time', () => {
    expect(goals(past([10, 9]))).toEqual([60, 11, 10, 8])
  })

  it('adds weight when every set reached the top', () => {
    expect(goals(past([12, 12, 12]))).toEqual([62.5, 8, 8, 8])
    expect(goals(past([13, 12, 14]))).toEqual([62.5, 8, 8, 8])
  })

  it('does not add weight when a set is missing', () => {
    expect(goals(past([12, 12]))).toEqual([60, 12, 12, 8])
  })

  it('uses the weight of most sets, and the heavier one in a tie', () => {
    expect(goals(past([10, 9, 8], [60, 60, 50]))[0]).toBe(60)
    expect(goals(past([10, 9], [50, 60]))[0]).toBe(60)
  })

  it('goes up from mixed weights only when no set was lighter', () => {
    expect(goals(past([12, 12, 12], [60, 60, 50]))[0]).toBe(60)
    expect(goals(past([12, 12, 12], [60, 60, 65]))[0]).toBe(62.5)
  })

  it('adds weight to bodyweight exercises', () => {
    expect(nextTime(past([12, 12, 12], 0), range, 'kg', bodyweight).weight).toBe(2.5)
  })

  it('rounds to the new plates after a switch to lb', () => {
    const gear = { ...barbell, bar: 45, step: 5, plates: [45, 35, 25, 10, 5, 2.5] }
    expect(nextTime(past([10, 9, 8]), range, 'lb', gear).weight).toBe(130)
    expect(nextTime(past([12, 12, 12]), range, 'lb', gear).weight).toBe(135)
  })
})

describe('sets added by hand', () => {
  it('count as normal sets next time', () => {
    expect(setsNextTime(3, past([10, 9, 8, 8]))).toBe(4)
    expect(setsNextTime(3, past([10, 9]))).toBe(3)
    expect(setsNextTime(3, undefined)).toBe(3)
  })

  it('are gone when the plan itself changes', () => {
    expect(setsNextTime(2, past([10, 9, 8, 8]))).toBe(2)
  })
})

describe('stuck', () => {
  const flat = past([10, 9, 8])

  it('needs 3 sessions in a row without an extra rep', () => {
    expect(isStuck([flat, flat, flat])).toBe(false)
    expect(isStuck([flat, flat, flat, flat])).toBe(true)
    expect(isStuck([past([9, 9, 8]), flat, flat, past([10, 10, 8])])).toBe(true)
  })

  it('starts again after an extra rep or another weight', () => {
    expect(isStuck([flat, flat, past([10, 10, 8]), flat, flat])).toBe(false)
    expect(isStuck([flat, flat, flat, past([10, 9, 8], 57.5)])).toBe(false)
  })

  it('waits 3 more sessions after "Stay"', () => {
    const stayed = past([10, 9, 8], 60, { stayed: true })
    expect(isStuck([stayed, flat, flat, flat, flat])).toBe(false)
    expect(isStuck([flat, stayed, flat, flat, flat])).toBe(false)
    expect(isStuck([flat, flat, stayed, flat, flat])).toBe(true)
  })
})

describe('rep buttons', () => {
  it('are five numbers around the goal, inside the range', () => {
    expect(repButtons(10, range)).toEqual([8, 9, 10, 11, 12])
    expect(repButtons(12, range)).toEqual([8, 9, 10, 11, 12])
    expect(repButtons(16, { low: 12, high: 20 })).toEqual([14, 15, 16, 17, 18])
    expect(repButtons(8, { low: 5, high: 8 })).toEqual([5, 6, 7, 8, 9])
  })

  it('always have the goal, also below the range', () => {
    expect(repButtons(5, range)).toContain(5)
    expect(repButtons(1, range)[0]).toBe(1)
  })
})
