import { describe, expect, it } from 'vitest'
import { dayOf } from '../logic/dates'
import { dateOn, readTestDate } from './testDate'

function memory() {
  const saved = new Map<string, string>()
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  }
}

describe('test date', () => {
  it('stays until it is turned off', () => {
    const storage = memory()
    expect(readTestDate('', storage)).toBeNull()
    expect(readTestDate('?today=2027-01-05', storage)).toBe('2027-01-05')
    expect(readTestDate('', storage)).toBe('2027-01-05')
    expect(readTestDate('?today=2027-01-06', storage)).toBe('2027-01-06')
    expect(readTestDate('?today=off', storage)).toBeNull()
    expect(readTestDate('', storage)).toBeNull()
  })

  it('ignores days that do not exist', () => {
    for (const day of ['', 'tomorrow', '2027-02-29', '2027-13-01', '2027-1-5']) {
      expect(readTestDate(`?today=${day}`, memory())).toBeNull()
    }
  })

  it('moves the day, keeps the time, and leaves other dates alone', () => {
    const Moved = dateOn('2027-01-05', Date)
    const before = new Date()
    expect(dayOf(Moved.now())).toBe('2027-01-05')
    expect(dayOf(new Moved())).toBe('2027-01-05')
    expect(new Moved().getHours()).toBe(before.getHours())
    expect(dayOf(new Moved(2026, 11, 28))).toBe('2026-12-28')
    expect(new Moved(5).getTime()).toBe(5)
    expect(new Moved()).toBeInstanceOf(Date)
  })

  it('keeps running, so timers work', async () => {
    const Moved = dateOn('2027-01-05', Date)
    const start = Moved.now()
    await new Promise((done) => setTimeout(done, 30))
    const passed = Moved.now() - start
    expect(passed).toBeGreaterThan(20)
    expect(passed).toBeLessThan(5000)
  })
})
