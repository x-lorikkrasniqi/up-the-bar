export const TABS = ['today', 'plan', 'progress', 'settings'] as const
export type Tab = (typeof TABS)[number]

/** Three steps, and a look inside the ready-made plans. */
export const SETUP = ['1', '2', '3', 'plans'] as const
export type SetupStep = (typeof SETUP)[number]

/** Where the exercises picked in the list go. */
export type Target =
  | { to: 'exercises' }
  | { to: 'workout'; id: string }
  /** Replace the open exercise, only today. */
  | { to: 'swap' }
  /** Add to the empty workout that is open. */
  | { to: 'session' }
  /** Start an empty workout. */
  | { to: 'start' }

export type Route =
  | { page: Tab }
  | { page: 'log' | 'plates' | 'exercises' | 'supplements' }
  | { page: 'up' | 'summary' | 'workout' | 'new-workout' | 'exercise' | 'past'; id: string }
  /** Progress of one exercise. Without an id, it opens the first one. */
  | { page: 'progress'; id: string }
  /** A forgotten workout on a day. */
  | { page: 'add-past'; id: string; day: string }
  | { page: 'setup'; id: SetupStep }
  | { page: 'library' | 'new-exercise'; target: Target }

function readTarget(name = '', id = ''): Target | null {
  if (name === 'workout') return id ? { to: name, id } : null
  if (name === 'exercises' || name === 'swap' || name === 'session' || name === 'start') return { to: name }
  return null
}

/** Reads an address like `#/workout/full-body-a`. Anything unknown opens Today. */
export function readRoute(hash: string): Route {
  const [page = '', ...rest] = hash.replace(/^#\/?/, '').split('/').map(decode)
  if (page === 'progress' && rest[0]) return { page, id: rest[0] }
  const tab = TABS.find((name) => name === page)
  if (tab) return { page: tab }
  if (page === 'log' || page === 'plates' || page === 'exercises' || page === 'supplements') return { page }
  const id = rest[0]
  if (id && (page === 'up' || page === 'summary' || page === 'workout' || page === 'new-workout' || page === 'exercise' || page === 'past')) return { page, id }
  if (id && page === 'add-past' && /^\d{4}-\d{2}-\d{2}$/.test(rest[1] ?? '')) return { page, id, day: rest[1]! }
  const step = SETUP.find((one) => one === id)
  if (page === 'setup' && step) return { page, id: step }
  if (page === 'library' || page === 'new-exercise') {
    const target = readTarget(rest[0], rest[1])
    if (target) return { page, target }
  }
  return { page: 'today' }
}

function decode(part: string): string {
  try {
    return decodeURIComponent(part)
  } catch {
    return ''
  }
}

export function link(route: Route): string {
  const parts: string[] = [route.page]
  if ('id' in route) parts.push(route.id)
  if ('day' in route) parts.push(route.day)
  if ('target' in route) parts.push(route.target.to, ...('id' in route.target ? [route.target.id] : []))
  return '#/' + parts.map(encodeURIComponent).join('/')
}
