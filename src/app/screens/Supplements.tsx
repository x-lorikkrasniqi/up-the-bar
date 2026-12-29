import { useState } from 'react'
import { newId, removeSupplement, saveSupplement } from '../../db/actions'
import { saveFile } from '../../db/saveFile'
import { calendarFile, inTimeOrder } from '../../logic/supplements'
import type { Data, Supplement } from '../../logic/types'
import { useToday } from '../hooks'
import { Ask } from '../parts/Ask'
import { Button } from '../parts/Button'
import { PageHead } from '../parts/PageHead'
import './Supplements.css'

const makeNew = (): Supplement => ({ id: newId(), name: '', time: '09:00' })

/** Every change is saved at once. A supplement without a name is not there yet. */
export function Supplements({ data }: { data: Data }) {
  const today = useToday()
  const saved = inTimeOrder(data.supplements)
  const [draft, setDraft] = useState<Supplement>(() => saved[0] ?? makeNew())
  const [asking, setAsking] = useState(false)
  const name = draft.name.trim()
  const isSaved = saved.some((one) => one.id === draft.id)

  const change = (next: Partial<Supplement>) => {
    const changed = { ...draft, ...next }
    setDraft(changed)
    if (changed.name.trim() && changed.time) void saveSupplement({ ...changed, name: changed.name.trim() })
  }

  const addToCalendar = () => {
    const file = new File([calendarFile({ ...draft, name }, today, new Date())], 'up-the-bar-reminder.ics', { type: 'text/calendar' })
    void saveFile(file)
  }

  return (
    <main className="page">
      <PageHead title="Supplements" back={{ page: 'settings' }} backLabel="Back to settings" />
      <div className="page-body supplements">
        {(saved.length > 1 || (saved.length === 1 && !isSaved)) && (
          <div className="supplements-all" role="group" aria-label="Your supplements">
            {saved.map((one) => (
              <button key={one.id} type="button" className="choice" aria-pressed={one.id === draft.id} onClick={() => setDraft(one)}>
                {one.name}
              </button>
            ))}
          </div>
        )}
        <div>
          <label className="field-label" htmlFor="supplement-name">What do you take?</label>
          <input id="supplement-name" className="field" value={draft.name} maxLength={40}
            onChange={(event) => change({ name: event.target.value })} />
        </div>
        <div>
          <label className="field-label" htmlFor="supplement-time">Every day at</label>
          <input id="supplement-time" className="field" type="time" value={draft.time}
            onChange={(event) => change({ time: event.target.value })} />
        </div>
        <Button disabled={!name || !draft.time} onClick={addToCalendar}>Add to phone calendar</Button>
        <p>
          Your phone’s calendar sends the reminder, even when the app is closed. Tick it off on the home screen when
          you’ve taken it.
        </p>
      </div>
      <div className="supplements-foot">
        <p>
          Up the Bar doesn’t recommend supplements or doses. If you have a health condition or take medicine, ask a
          doctor first.
        </p>
        <div>
          <Button kind="quiet" size="medium" className="button-plain" disabled={!isSaved} onClick={() => setDraft(makeNew())}>Add another</Button>
          <Button kind="quiet" size="medium" className="button-plain supplements-remove" disabled={!isSaved} onClick={() => setAsking(true)}>
            Remove
          </Button>
        </div>
      </div>
      {asking && (
        <Ask danger title={`Remove ${name || 'this'}?`} yes="Remove" no="Keep it"
          text="It disappears from Home. If you added it to your phone’s calendar, delete it there too."
          onNo={() => setAsking(false)}
          onYes={async () => {
            await removeSupplement(draft.id)
            setAsking(false)
            setDraft(saved.find((one) => one.id !== draft.id) ?? makeNew())
          }} />
      )}
    </main>
  )
}
