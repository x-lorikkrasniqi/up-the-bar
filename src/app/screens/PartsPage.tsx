import { useState } from 'react'
import { REPS, WEIGHT } from '../../logic/pad'
import { Button } from '../parts/Button'
import { NumberPad } from '../parts/NumberPad'
import { Sheet } from '../parts/Sheet'
import { Stepper } from '../parts/Stepper'

/** For trying the shared parts while building. Not part of the real app. */
export default function PartsPage() {
  const [open, setOpen] = useState<'weight' | 'reps' | 'sheet' | null>(null)
  const [weight, setWeight] = useState(60)
  const [reps, setReps] = useState(8)
  const close = () => setOpen(null)

  return (
    <div style={{ padding: '0 16px', display: 'grid', gap: 12 }}>
      <Button onClick={() => setOpen('weight')}>Weight: {weight} kg</Button>
      <Button kind="light" size="medium" onClick={() => setOpen('reps')}>
        Reps: {reps}
      </Button>
      <Button kind="quiet" size="small" onClick={() => setOpen('sheet')}>
        Open a sheet
      </Button>
      <div style={{ padding: 16, borderRadius: 16, background: 'var(--panel)' }}>
        <Stepper
          name="reps"
          value={String(reps)}
          canLess={reps > 1}
          onLess={() => setReps(reps - 1)}
          onMore={() => setReps(reps + 1)}
        />
      </div>
      {open === 'weight' && (
        <NumberPad title="Weight" unit="kg" doneText="Use this weight" rules={WEIGHT} start={weight} onClose={close}
          onDone={(value) => { setWeight(value || weight); close() }} />
      )}
      {open === 'reps' && (
        <NumberPad title="Reps in set 2" unit="reps" doneText="Save this set" rules={REPS} onClose={close}
          onDone={(value) => { setReps(value || reps); close() }} />
      )}
      {open === 'sheet' && (
        <Sheet label="Example" onClose={close}>
          <Button kind="dark" onClick={close}>Close</Button>
        </Sheet>
      )}
    </div>
  )
}
