import { useState } from 'react'
import { saveSettings } from '../../db/actions'
import { PLATES } from '../../logic/plates'
import type { Settings } from '../../logic/types'
import { go } from '../nav'
import { plateColour, plateSize } from '../parts/plateLook'
import { Button } from '../parts/Button'
import { PageHead } from '../parts/PageHead'
import './Lists.css'

export function Plates({ settings }: { settings: Settings }) {
  const { unit } = settings
  const [on, setOn] = useState(settings.plates[unit])
  const smallest = Math.min(...on)
  return (
    <main className="page">
      <PageHead title="My plates" back={{ page: 'settings' }} backLabel="Back to settings" />
      <div className="page-body plates">
        <p>Turn off the plates your gym doesn’t have.</p>
        {PLATES[unit].map((plate) => {
          const isOn = on.includes(plate)
          const [width, height] = plateSize(plate, unit)
          return (
            <button key={plate} type="button" role="switch" aria-checked={isOn}
              onClick={() => setOn(PLATES[unit].filter((one) => (one === plate ? !isOn : on.includes(one))))}>
              <span className="plates-picture">
                <span style={{ width, height: Math.round(height * 0.53), background: plateColour(plate, unit) }} />
              </span>
              <b>{plate} {unit}</b>
              <span className="switch"><span /></span>
            </button>
          )
        })}
        <div className="plates-jump">
          <b>{on.length ? `Smallest jump: ${smallest * 2} ${unit}` : 'Turn on at least one plate'}</b>
          <p>
            {on.length
              ? `That’s one ${smallest} ${unit} plate on each side.`
              : 'The app needs one to show how to load the bar.'}
          </p>
        </div>
      </div>
      <div className="page-foot">
        <Button disabled={on.length === 0} onClick={async () => {
          await saveSettings({ plates: { ...settings.plates, [unit]: on } })
          go({ page: 'settings' })
        }}>
          Save
        </Button>
      </div>
    </main>
  )
}
