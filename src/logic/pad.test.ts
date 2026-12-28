import { describe, expect, it } from 'vitest'
import { pressPadKey, REPS, WEIGHT, type PadKey, type PadRules } from './pad'

const type = (keys: PadKey[], rules: PadRules, start = '') =>
  keys.reduce((text, key) => pressPadKey(text, key, rules), start)

describe('number pad', () => {
  it('types a weight with a quarter kilo', () => {
    expect(type(['1', '0', '1', '.', '2', '5'], WEIGHT)).toBe('101.25')
  })

  it('stops at two decimals and four digits', () => {
    expect(type(['1', '.', '2', '5', '5'], WEIGHT)).toBe('1.25')
    expect(type(['1', '2', '3', '4', '5'], WEIGHT)).toBe('1234')
  })

  it('allows one point only, and puts a zero before it', () => {
    expect(type(['.', '5', '.'], WEIGHT)).toBe('0.5')
  })

  it('has no leading zeros', () => {
    expect(type(['0', '0', '5'], WEIGHT)).toBe('5')
  })

  it('allows only whole reps, up to two digits', () => {
    expect(type(['1', '.', '2', '3'], REPS)).toBe('12')
  })

  it('deletes the last character, and does nothing when empty', () => {
    expect(type(['delete'], WEIGHT, '60')).toBe('6')
    expect(type(['delete'], WEIGHT)).toBe('')
  })
})
