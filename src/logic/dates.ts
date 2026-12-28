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
