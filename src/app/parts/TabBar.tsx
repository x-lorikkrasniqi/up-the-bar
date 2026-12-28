import type { ReactNode } from 'react'
import { TABS, type Tab } from '../../logic/routes'
import './TabBar.css'

const LOOK: Record<Tab, { name: string; icon: ReactNode }> = {
  today: { name: 'Today', icon: <path d="M3 9v6M6.5 6v12M17.5 6v12M21 9v6M6.5 12h11" /> },
  plan: { name: 'Plan', icon: <path d="M5 6h14v14H5zM5 11h14M9 3v4M15 3v4" /> },
  progress: { name: 'Progress', icon: <path d="M4 18l5-6 4 3 7-9" /> },
  settings: {
    name: 'Settings',
    icon: (
      <>
        <path d="M4 8h9M19 8h1M4 16h1M11 16h9" />
        <circle cx="16" cy="8" r="3" />
        <circle cx="8" cy="16" r="3" />
      </>
    ),
  },
}

export function TabBar({ current }: { current: Tab }) {
  return (
    <nav className="tab-bar" aria-label="Main">
      {TABS.map((tab) => (
        <a key={tab} href={`#/${tab}`} aria-current={tab === current ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {LOOK[tab].icon}
          </svg>
          <span>{LOOK[tab].name}</span>
        </a>
      ))}
    </nav>
  )
}
