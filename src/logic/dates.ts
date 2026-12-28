const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const FULL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** The phone's own day as YYYY-MM-DD. Never UTC. */
export function dayOf(time: number | Date): string {
  const date = new Date(time)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

function parse(day: string): Date {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}

export function addDays(day: string, days: number): string {
  const date = parse(day)
  date.setDate(date.getDate() + days)
  return dayOf(date)
}

/** Whole days from one day to another. Clock changes do not matter. */
export function daysBetween(from: string, to: string): number {
  const count = (day: string) => {
    const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
    return Date.UTC(year, month - 1, date) / 86_400_000
  }
  return count(to) - count(from)
}

/** 0 for Monday to 6 for Sunday. */
export const dayInWeek = (day: string) => (parse(day).getDay() + 6) % 7

export const WEEK = [1, 2, 3, 4, 5, 6, 0].map((i) => ({ short: DAYS[i]!, full: FULL_DAYS[i]! }))

/** "tomorrow", "on Thursday", or "on Thu 14 Jan" when it is a week or more away. */
export function onDay(today: string, day: string): string {
  const away = daysBetween(today, day)
  if (away === 1) return 'tomorrow'
  return `on ${away < 7 ? fullWeekday(day) : shortDate(day)}`
}

/** "yesterday" or "on Monday", for a day in the last week. */
export const pastDay = (today: string, day: string) =>
  daysBetween(day, today) === 1 ? 'yesterday' : `on ${fullWeekday(day)}`

/** Every day from the first to the last, both included. */
export function daysFrom(first: string, last: string): string[] {
  return Array.from({ length: Math.max(0, daysBetween(first, last) + 1) }, (_, i) => addDays(first, i))
}

/** The first day of the month, `months` later or earlier. */
export function monthOf(day: string, months = 0): string {
  const date = parse(day)
  return dayOf(new Date(date.getFullYear(), date.getMonth() + months, 1))
}

export const monthName = (day: string) => MONTHS[parse(day).getMonth()]!

/** Noon, for a workout that is added later. This time exists on every day, also when the clocks change. */
export const noonOf = (day: string) => parse(day).setHours(12)

export const weekday = (day: string) => DAYS[parse(day).getDay()]!
export const fullWeekday = (day: string) => FULL_DAYS[parse(day).getDay()]!

/** Mon 28 Dec */
export function shortDate(day: string): string {
  const date = parse(day)
  return `${weekday(day)} ${date.getDate()} ${MONTHS[date.getMonth()]!.slice(0, 3)}`
}

/** Mon 28 December */
export function longDate(day: string): string {
  const date = parse(day)
  return `${weekday(day)} ${date.getDate()} ${MONTHS[date.getMonth()]!}`
}

/** 9 November, or 9 Nov */
export const dayMonth = (day: string, short = false) => `${parse(day).getDate()} ${short ? monthName(day).slice(0, 3) : monthName(day)}`

/** Adds the year when the day is so long ago that it could be another one. */
export const withYear = (text: string, day: string, today: string) =>
  daysBetween(day, today) > 330 ? `${text} ${day.slice(0, 4)}` : text

/** Mon 4 to Sun 10 January, or Mon 28 December to Sun 3 January */
export function dateRange(first: string, last: string): string {
  const start = first.slice(0, 7) === last.slice(0, 7) ? `${weekday(first)} ${parse(first).getDate()}` : longDate(first)
  return `${start} to ${longDate(last)}`
}

/** Thursday 24 December */
export function fullDate(day: string): string {
  return `${fullWeekday(day)} ${parse(day).getDate()} ${monthName(day)}`
}

/** 1:05 */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
