export const TABS = ['today', 'plan', 'progress', 'settings'] as const
export type Tab = (typeof TABS)[number]

/** Reads the tab from an address like `#/plan`. Anything unknown opens Today. */
export function tabFromHash(hash: string): Tab {
  const name = hash.replace(/^#\/?/, '')
  return TABS.find((tab) => tab === name) ?? 'today'
}
