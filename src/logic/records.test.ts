import { expect, it } from 'vitest'
import { estimatedMax, findRecords } from './records'
import { plan, train } from './testdata'

const ids = (data: ReturnType<typeof plan>) => [...findRecords(data.sets).keys()]

it('estimates the one-rep max', () => {
  expect(estimatedMax({ weight: 60, unit: 'kg', reps: 10 })).toBe(80)
  expect(estimatedMax({ weight: 100, unit: 'lb', reps: 30 })).toBeCloseTo(90.72, 2)
})

it('has no records in the first session', () => {
  expect(ids(train(plan(), 1, 'a', { 'bench-press': { weight: 60, reps: [8, 9, 10] } }))).toEqual([])
})

it('finds every set that beats all earlier ones, in any workout', () => {
  let data = train(plan(), 1, 'a', { 'bench-press': { weight: 60, reps: [10, 9, 8] } })
  data = train(data, 3, 'b', { 'bench-press': { weight: 60, reps: [10, 11, 11] } })
  expect(ids(data)).toEqual(['s3-bench-press:1'])
  expect(findRecords(data.sets).get('s3-bench-press:1')?.reps).toBe(10)
})

it('compares kg with lb', () => {
  let data = train(plan(), 1, 'a', { 'bench-press': { weight: 60, reps: [10] } })
  data = train(data, 3, 'a', { 'bench-press': { weight: 130, unit: 'lb', reps: [10] } })
  data = train(data, 5, 'a', { 'bench-press': { weight: 135, unit: 'lb', reps: [10] } })
  expect(ids(data)).toEqual(['s5-bench-press:0'])
})

it('counts reps for bodyweight, and the first added weight as a record', () => {
  let data = train(plan(), 1, 'a', { 'pull-ups': { weight: 0, reps: [8, 7] } })
  data = train(data, 3, 'a', { 'pull-ups': { weight: 0, reps: [8, 9] } })
  data = train(data, 5, 'a', { 'pull-ups': { weight: 2.5, reps: [6] } })
  expect(ids(data)).toEqual(['s3-pull-ups:1', 's5-pull-ups:0'])
})

it('changes when a set is taken away', () => {
  let data = train(plan(), 1, 'a', { 'bench-press': { weight: 60, reps: [10] } })
  data = train(data, 3, 'a', { 'bench-press': { weight: 60, reps: [12, 11] } })
  expect(ids(data)).toEqual(['s3-bench-press:0'])
  const sets = data.sets.filter((set) => set.id !== 's3-bench-press:0')
  expect([...findRecords(sets).keys()]).toEqual(['s3-bench-press:1'])
})
