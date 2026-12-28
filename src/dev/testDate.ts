import { dayOf, shortDate } from '../logic/dates'

/** Only for `npm run dev`. main.tsx leaves this file out of the production build. */
const KEY = 'up-the-bar-test-date'

/**
 * Opening `/app/?today=2027-01-05` saves that day, `?today=off` forgets it.
 * Returns the test date, or null for the real one.
 */
export function readTestDate(search: string, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): string | null {
  const asked = new URLSearchParams(search).get('today')
  if (asked === 'off') storage.removeItem(KEY)
  else if (asked !== null && isDay(asked)) storage.setItem(KEY, asked)
  return storage.getItem(KEY)
}

function isDay(text: string): boolean {
  const [year = 0, month = 0, date = 0] = text.split('-').map(Number)
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && dayOf(new Date(year, month - 1, date)) === text
}

/** A clock that shows the time of `real`, but on another day. It keeps running, so the rest timer works. */
export function dateOn(day: string, Real: DateConstructor): DateConstructor {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  const now = new Real()
  const moved = new Real(now)
  moved.setFullYear(year, month - 1, date)
  const ahead = moved.getTime() - now.getTime()
  return class extends Real {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(Real.now() + ahead)
      else super(...(args as [number]))
    }
    static override now() {
      return Real.now() + ahead
    }
  } as DateConstructor
}

/** Moves the clock of the whole page and shows a label, so nobody forgets it. */
export function startTestDate() {
  const day = readTestDate(window.location.search, window.localStorage)
  // Without it in the address, a reload cannot turn a date on again that was turned off in another tab.
  const { pathname, search, hash } = window.location
  if (new URLSearchParams(search).has('today')) window.history.replaceState(null, '', pathname + hash)
  if (!day) return
  globalThis.Date = dateOn(day, Date)
  const label = document.createElement('div')
  label.style.cssText =
    'position:fixed;bottom:0;left:50%;transform:translateX(-50%);z-index:9;padding:1px 8px;border-radius:6px 6px 0 0;' +
    'background:var(--text);color:var(--on-light);font-size:11px;font-weight:700;white-space:nowrap;pointer-events:none'
  const show = () => {
    const today = dayOf(Date.now())
    label.textContent = `Test date: ${shortDate(today)} ${today.slice(0, 4)}`
  }
  show()
  setInterval(show, 30_000)
  document.body.append(label)
}
