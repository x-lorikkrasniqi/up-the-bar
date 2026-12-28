import { lazy, Suspense, useSyncExternalStore } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { tabFromHash, type Tab } from '../logic/tabs'
import { Button } from './parts/Button'
import { TabBar } from './parts/TabBar'
import './App.css'

// A page to try the shared parts. Only in `npm run dev`, never in the real app.
const PartsPage = import.meta.env.DEV ? lazy(() => import('./screens/PartsPage')) : null

const TITLES: Record<Tab, string> = { today: 'Today', plan: 'Plan', progress: 'Progress', settings: 'Settings' }

function onHashChange(callback: () => void) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

export function App() {
  const hash = useSyncExternalStore(onHashChange, () => window.location.hash)
  const tab = tabFromHash(hash)
  const {
    needRefresh: [updateReady],
    updateServiceWorker,
  } = useRegisterSW()

  return (
    <div className="app">
      <main key={tab} className="screen">
        <header className="screen-head">
          <h1>{TITLES[tab]}</h1>
          {updateReady && (
            <Button kind="light" size="small" onClick={() => void updateServiceWorker()}>
              Update
            </Button>
          )}
        </header>
        {PartsPage && hash === '#/parts' && (
          <Suspense>
            <PartsPage />
          </Suspense>
        )}
      </main>
      <TabBar current={tab} />
    </div>
  )
}
