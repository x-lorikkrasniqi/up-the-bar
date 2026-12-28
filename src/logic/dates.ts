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

/** 1:05 */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
