import { expect, it } from 'vitest'
import { addDays, clock, dayOf, longDate, shortDate } from './dates'
import { link, readRoute, TABS, type Route } from './routes'
import { count, inSentence, weightText } from './text'

it('uses the day on the phone, not UTC', () => {
  expect(dayOf(new Date(2026, 11, 28, 0, 5))).toBe('2026-12-28')
  expect(dayOf(new Date(2026, 11, 28, 23, 55))).toBe('2026-12-28')
})

it('counts days across months, years and clock changes', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
  expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
})

it('writes dates and times', () => {
  expect(shortDate('2026-12-28')).toBe('Mon 28 Dec')
  expect(longDate('2026-12-14')).toBe('Mon 14 December')
  expect(clock(65)).toBe('1:05')
})

it('opens each page from its address', () => {
  const routes: Route[] = [
    ...TABS.map((page) => ({ page })),
    { page: 'log' },
    { page: 'workout', id: 'full-body-a' },
    { page: 'library', target: { to: 'workout', id: 'a/b c' } },
    { page: 'new-exercise', target: { to: 'swap' } },
  ]
  for (const route of routes) expect(readRoute(link(route))).toEqual(route)
})

it('opens Today when the address is empty or unknown', () => {
  for (const hash of ['', '#/', '#/nothing', '#/workout', '#/library/nowhere', '#/%']) {
    expect(readRoute(hash)).toEqual({ page: 'today' })
  }
})

it('writes names and weights the way people say them', () => {
  expect(inSentence('Bench press')).toBe('bench press')
  expect(inSentence('RDL')).toBe('RDL')
  expect(count(1, 'rep')).toBe('1 rep')
  expect(weightText(0, 'kg', 'bodyweight')).toBe('Bodyweight')
  expect(weightText(5, 'kg', 'bodyweight')).toBe('+5 kg')
})
