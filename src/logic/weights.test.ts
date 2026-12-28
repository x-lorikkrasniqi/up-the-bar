import { describe, expect, it } from 'vitest'
import { loadableWeights, PLATES, platesPerSide } from './plates'
import { barbell, bodyweight, dumbbell } from './testdata'
import { convert } from './units'
import { heavier, minusWeight, roundWeight, startWeight, tenPercentLess, warmUps, type Gear } from './weights'

const pounds: Gear = { equipment: 'barbell', bar: 45, step: 5, plates: PLATES.lb }

describe('plates', () => {
  it('shows the plates for one side, heaviest first', () => {
    expect(platesPerSide(60, 20, PLATES.kg)).toEqual([20])
    expect(platesPerSide(80, 20, PLATES.kg)).toEqual([25, 5])
    expect(platesPerSide(62.5, 20, PLATES.kg)).toEqual([20, 1.25])
    expect(platesPerSide(135, 45, PLATES.lb)).toEqual([45])
    expect(platesPerSide(20, 20, PLATES.kg)).toEqual([])
  })

  it('finds a way when taking the heaviest plate first does not work', () => {
    expect(platesPerSide(100, 20, [25, 20])).toEqual([20, 20])
  })

  it('says when the plates cannot make a weight', () => {
    expect(platesPerSide(61, 20, PLATES.kg)).toBeNull()
    expect(platesPerSide(15, 20, PLATES.kg)).toBeNull()
    expect(loadableWeights(20, [20]).slice(0, 3)).toEqual([20, 60, 100])
  })
})

describe('rounding', () => {
  it('takes 10% off, like the examples in the spec', () => {
    expect(tenPercentLess(60, barbell)).toBe(55)
    expect(tenPercentLess(80, barbell)).toBe(72.5)
    expect(tenPercentLess(100, barbell)).toBe(90)
  })

  it('is always lighter, or offers nothing', () => {
    expect(tenPercentLess(5, dumbbell)).toBe(2.5)
    expect(tenPercentLess(2.5, dumbbell)).toBeNull()
    expect(tenPercentLess(20, barbell)).toBeNull()
    expect(tenPercentLess(0, bodyweight)).toBeNull()
  })

  it('uses the bar of the exercise and the plates that are on', () => {
    expect(roundWeight(54, { ...barbell, plates: [20, 10, 5] })).toBe(50)
    expect(roundWeight(12, barbell)).toBe(20)
    expect(roundWeight(38, { ...barbell, bar: 15 })).toBe(37.5)
  })

  it('rounds the rest to the step', () => {
    expect(roundWeight(23.4, dumbbell)).toBe(22.5)
    expect(roundWeight(24, { ...dumbbell, step: 2 })).toBe(24)
  })

  it('turns 60 kg into 130 lb, and 130 lb into 60 kg', () => {
    expect(roundWeight(convert(60, 'kg', 'lb'), pounds)).toBe(130)
    expect(roundWeight(convert(130, 'lb', 'kg'), barbell)).toBe(60)
  })
})

describe('more and less weight', () => {
  it('adds the step', () => {
    expect(heavier(60, barbell)).toBe(62.5)
    expect(heavier(100, { ...barbell, step: 5 })).toBe(105)
    expect(heavier(0, bodyweight)).toBe(2.5)
    expect(heavier(22.5, dumbbell)).toBe(25)
  })

  it('is a real increase when the plates cannot make the step', () => {
    expect(heavier(60, { ...barbell, plates: [20, 10, 5] })).toBe(70)
    expect(heavier(61, barbell)).toBe(65)
    expect(heavier(21, { ...dumbbell, step: 2 })).toBeGreaterThan(21)
  })

  it('does not go below the empty bar, the lightest dumbbell or bodyweight', () => {
    expect(minusWeight(60, barbell)).toBe(57.5)
    expect(minusWeight(20, barbell)).toBe(20)
    expect(minusWeight(2.5, dumbbell)).toBe(2.5)
    expect(minusWeight(0, bodyweight)).toBe(0)
  })

  it('has a sensible first weight', () => {
    expect(startWeight(barbell, 'kg')).toBe(40)
    expect(startWeight(dumbbell, 'kg')).toBe(10)
    expect(startWeight(bodyweight, 'kg')).toBe(0)
  })
})

describe('warm-ups', () => {
  it('gives the bar, 65% and 85% for a barbell', () => {
    expect(warmUps(60, barbell)).toEqual([{ weight: 20, reps: 10 }, { weight: 40, reps: 5 }, { weight: 50, reps: 3 }])
  })

  it('leaves out the ones that are too heavy or the same', () => {
    expect(warmUps(20, barbell)).toEqual([])
    expect(warmUps(22.5, barbell)).toEqual([{ weight: 20, reps: 10 }])
  })

  it('gives 50% and 75% for dumbbells and machines, and nothing for bodyweight', () => {
    expect(warmUps(20, dumbbell)).toEqual([{ weight: 10, reps: 10 }, { weight: 15, reps: 5 }])
    expect(warmUps(10, bodyweight)).toEqual([])
  })
})
