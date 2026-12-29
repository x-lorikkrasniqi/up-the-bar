import { useRef, useState, type ReactNode } from 'react'
import { saveSettings } from '../../db/actions'
import { exportBackup } from '../../db/backup'
import { clock, longDate } from '../../logic/dates'
import { link } from '../../logic/routes'
import { inTimeOrder } from '../../logic/supplements'
import type { Alert, Data, Unit } from '../../logic/types'
import { tryImport } from '../backupText'
import { Ask } from '../parts/Ask'
import { Button } from '../parts/Button'
import { Choices } from '../parts/Choices'
import { Icon } from '../parts/Icon'
import { Stepper } from '../parts/Stepper'
import { canVibrate, playAlert, unlockSound, vibrateAlert } from '../sound'
import './Settings.css'

export function SettingsPage({ data, update }: { data: Data; update: ReactNode }) {
  const { settings } = data
  const { unit, rest, alert, plates, lastExport } = settings
  const [open, setOpen] = useState<'import' | 'unit' | null>(null)
  const [message, setMessage] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const other: Unit = unit === 'kg' ? 'lb' : 'kg'
  const alerts: { value: Alert; name: string }[] = [
    { value: 'sound', name: 'Sound' },
    ...(canVibrate() ? [{ value: 'vibrate' as const, name: 'Vibrate' }] : []),
    { value: 'off', name: 'Off' },
  ]

  const pickAlert = (value: Alert) => {
    void saveSettings({ alert: value })
    if (value === 'sound') {
      unlockSound()
      playAlert()
    }
    if (value === 'vibrate') vibrateAlert()
  }

  const importFile = async (file: File | undefined) => {
    if (!file) return
    setMessage((await tryImport(file)) ?? 'Your backup is in place.')
  }

  return (
    <main className="screen">
      <header className="screen-head">
        <h1>Settings</h1>
        {update}
      </header>
      <div className="settings">
        <section className="card settings-line">
          <span>Weight</span>
          <Choices label="Weight" columns={2} value={unit} onPick={(value) => value !== unit && setOpen('unit')}
            options={[{ value: 'kg', name: 'kg' }, { value: 'lb', name: 'lb' }]} />
        </section>
        <section className="card">
          <div className="between settings-rest">
            <span>Rest between sets</span>
            <Stepper big name="rest time" value={clock(rest)} canLess={rest > 15} canMore={rest < 900}
              onLess={() => void saveSettings({ rest: rest - 15 })} onMore={() => void saveSettings({ rest: rest + 15 })} />
          </div>
          <div className="settings-line">
            <span>Alert</span>
            <Choices label="Alert" columns={alerts.length} value={alert} options={alerts} onPick={pickAlert} />
          </div>
          <p>It can’t ring while your phone is locked or another app is open. Your screen stays on during a workout.</p>
        </section>
        <div className="card settings-links">
          <a className="settings-link" href={link({ page: 'plates' })}>
            <span>
              <span>My plates</span>
              <b>{plates[unit].join(', ')} {unit}</b>
            </span>
            <Icon name="next" size={20} />
          </a>
          <a className="settings-link" href={link({ page: 'supplements' })}>
            <span>
              <span>Supplements</span>
              <b>{inTimeOrder(data.supplements).map((one) => `${one.name}, ${one.time}`).join(' · ') || 'None'}</b>
            </span>
            <Icon name="next" size={20} />
          </a>
        </div>
        <section className="settings-backup">
          <h2>Backup</h2>
          <p>Your workouts are stored only on this phone. Export a file now and then to keep a copy.</p>
          <div>
            <Button kind="light" size="medium" onClick={() => {
              setMessage('')
              exportBackup(data).catch(() => setMessage('The export didn’t work. Try again.'))
            }}>
              Export backup
            </Button>
            <Button kind="quiet" size="medium" onClick={() => setOpen('import')}>Import backup</Button>
          </div>
          <p role="status">{message || (lastExport ? `Last export: ${longDate(lastExport)}.` : 'No export yet.')}</p>
        </section>
      </div>
      <input ref={picker} type="file" accept=".json,application/json" hidden onChange={(event) => {
        void importFile(event.target.files?.[0])
        event.target.value = ''
      }} />
      {open === 'import' && (
        <Ask danger title="Replace everything on this phone?" yes="Choose a backup file" no="Cancel"
          text="The backup takes the place of all your workouts here. Not sure? Export a backup first."
          onNo={() => setOpen(null)}
          onYes={() => {
            picker.current?.click()
            setOpen(null)
          }} />
      )}
      {open === 'unit' && (
        <Ask
          title={unit === 'kg' ? 'Switch to pounds?' : 'Switch to kilos?'}
          text={`Your history stays and shows in ${other}. Your next weights are rounded to ${other} plates, so ${unit === 'kg' ? '60 kg becomes 130 lb' : '130 lb becomes 60 kg'}.`}
          yes={`Switch to ${other}`}
          no={`Keep ${unit}`}
          onNo={() => setOpen(null)}
          onYes={() => {
            void saveSettings({ unit: other })
            setOpen(null)
          }} />
      )}
    </main>
  )
}
