import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { link } from '../../logic/routes'
import { askToInstall, canInstall, isAndroid, onInstallChange } from '../install'
import { Button } from '../parts/Button'
import './Setup.css'

const icon = (path: string) => (
  <svg className="icon" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>
)

interface Step {
  title: string
  text?: string
  icon?: ReactNode
}

const OPEN: Step = { title: 'Open it from your home screen', text: 'You can close this page.' }

const IPHONE: Step[] = [
  { title: 'Tap Share', text: 'Can’t see it? Tap the three dots first.', icon: icon('M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2') },
  { title: 'Choose “Add to Home Screen”', text: 'Scroll down the list to find it.', icon: icon('M4 4h16v16H4zM12 8v8M8 12h8') },
  { title: 'Tap Add' },
  OPEN,
]

const ANDROID: Step[] = [{ title: 'Tap the button below' }, { title: 'Tap Install' }, OPEN]

/** When the browser has no install question of its own. */
const ANDROID_BY_HAND: Step[] = [
  { title: 'Tap the three dots', icon: icon('M12 5v.01M12 12v.01M12 19v.01') },
  { title: 'Choose “Add to Home screen”', text: 'Some phones say “Install app”.', icon: icon('M4 4h16v16H4zM12 8v8M8 12h8') },
  { title: 'Tap Install' },
  OPEN,
]

/** Shown in a browser before anything else, because an installed iPhone app has its own storage. */
export function Install() {
  const [android, setAndroid] = useState(isAndroid)
  const ready = useSyncExternalStore(onInstallChange, canInstall)
  const steps = !android ? IPHONE : ready ? ANDROID : ANDROID_BY_HAND
  return (
    <main className="install">
      <div className="install-body">
      <div className="install-name">
        <svg width="38" height="38" viewBox="60 60 392 392" aria-hidden="true">
          <circle cx="256" cy="256" r="196" fill="var(--mint)" />
          <circle cx="256" cy="256" r="108" fill="none" stroke="var(--on-light)" strokeWidth="44" strokeLinecap="round"
            strokeDasharray="150 189.3" transform="rotate(-39.8 256 256)" />
          <circle cx="256" cy="256" r="166" fill="none" stroke="var(--on-light)" strokeWidth="10" />
          <circle cx="256" cy="256" r="38" fill="var(--on-light)" />
        </svg>
        Up the Bar
      </div>
      <h1>First, put it on your home screen</h1>
      <p>
        {android
          ? 'It opens like any other app and works with no signal.'
          : 'Do this before you log anything. Workouts saved in Safari don’t move to the app.'}
      </p>
      <div className="choices install-phones" role="group" aria-label="Your phone" style={{ '--columns': 2 }}>
        <button type="button" className="choice" aria-pressed={!android} onClick={() => setAndroid(false)}>iPhone</button>
        <button type="button" className="choice" aria-pressed={android} onClick={() => setAndroid(true)}>Android</button>
      </div>
      <ol>
        {steps.map((step, i) => (
          <li key={step.title}>
            <b aria-hidden="true">{i + 1}</b>
            <span>
              <strong>{step.title}</strong>
              {step.text && <span>{step.text}</span>}
            </span>
            {step.icon}
          </li>
        ))}
      </ol>
      {android && ready && <Button className="install-button" onClick={() => void askToInstall()}>Install the app</Button>}
      </div>
      <a className="setup-link" href={link({ page: 'setup', id: '1' })}>Use it in the browser for now</a>
    </main>
  )
}
