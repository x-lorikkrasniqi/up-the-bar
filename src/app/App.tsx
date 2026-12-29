import { useRegisterSW } from 'virtual:pwa-register/react'
import { readRoute, TABS, type Route, type Tab } from '../logic/routes'
import { openSession } from '../logic/session'
import type { Data } from '../logic/types'
import { useData, useHash, useRestAlert, useWorkoutMode } from './hooks'
import { Button } from './parts/Button'
import { TabBar } from './parts/TabBar'
import { isInstalled } from './install'
import { getWaitingSchedule } from './setupDraft'
import { EditExercise } from './screens/EditExercise'
import { EditWorkout } from './screens/EditWorkout'
import { Exercises } from './screens/Exercises'
import { LevelUp } from './screens/LevelUp'
import { Install } from './screens/Install'
import { Library } from './screens/Library'
import { Log } from './screens/Log'
import { AddPast, PastWorkout } from './screens/PastWorkout'
import { Plan } from './screens/Plan'
import { Plates } from './screens/Plates'
import { ProgressPage } from './screens/ProgressPage'
import { Setup } from './screens/Setup'
import { SettingsPage } from './screens/SettingsPage'
import { Supplements } from './screens/Supplements'
import { Summary } from './screens/Summary'
import { Today } from './screens/Today'
import './App.css'
import './parts/TopStrip.css'

export function App() {
  const data = useData()
  if (data === null) return <div className="app" />
  if (data === undefined) {
    return (
      <div className="app">
        <main className="screen">
          <header className="screen-head">
            <h1>The app can’t open your workouts</h1>
          </header>
          <p className="screen-text">Close the app and open it again. Private browsing can also stop it from saving.</p>
        </main>
      </div>
    )
  }
  return <Pages data={data} />
}

function Pages({ data }: { data: Data }) {
  const hash = useHash()
  const asked = readRoute(hash)
  const { schedule } = data
  // Only the first own workout is made outside the setup pages.
  const making =
    getWaitingSchedule() !== null &&
    (asked.page === 'new-workout' || asked.page === 'library' || asked.page === 'new-exercise')
  const route: Route = schedule && asked.page === 'setup' ? { page: 'today' } : asked
  const session = openSession(data)
  useRestAlert(session?.rest ?? null, data.settings.alert)
  useWorkoutMode(session !== undefined)
  const {
    needRefresh: [updateReady],
    updateServiceWorker,
  } = useRegisterSW()

  // Never during a workout, because it reloads the app.
  const update = updateReady && !session && (
    <Button kind="light" size="small" onClick={() => void updateServiceWorker()}>
      Update
    </Button>
  )

  if (!schedule && !making) {
    const inside = asked.page === 'setup' ? <Setup step={asked.id} /> : isInstalled() ? <Setup step="1" /> : <Install />
    return <div className="app">{inside}</div>
  }

  const page = () => {
    switch (route.page) {
      case 'log':
        return <Log data={data} />
      case 'up':
        return <LevelUp data={data} itemId={route.id} />
      case 'summary':
        return <Summary data={data} sessionId={route.id} />
      case 'plates':
        return <Plates settings={data.settings} />
      case 'supplements':
        return <Supplements data={data} />
      case 'exercises':
        return <Exercises data={data} />
      case 'workout':
        return <EditWorkout key={route.id} data={data} id={route.id} />
      case 'new-workout':
        return <EditWorkout key={route.id} data={data} id={route.id} isNew />
      case 'past':
        return <PastWorkout key={route.id} data={data} id={route.id} />
      case 'add-past':
        return <AddPast key={route.id + route.day} data={data} workoutId={route.id} day={route.day} />
      case 'exercise':
        return <EditExercise key={route.id} data={data} id={route.id} />
      case 'new-exercise':
        return <EditExercise data={data} target={route.target} />
      case 'library':
        return <Library data={data} target={route.target} />
      case 'plan':
        return schedule && <Plan data={data} schedule={schedule} update={update} />
      case 'settings':
        return <SettingsPage data={data} update={update} />
      case 'progress':
        return <ProgressPage data={data} id={'id' in route ? route.id : undefined} update={update} />
      default:
        return <Today data={data} update={update} />
    }
  }

  const tab: Tab | null = route.page === 'exercises' ? 'plan' : (TABS.find((name) => name === route.page) ?? null)
  return (
    <div className="app">
      {page()}
      {tab && <TabBar current={tab} />}
    </div>
  )
}
