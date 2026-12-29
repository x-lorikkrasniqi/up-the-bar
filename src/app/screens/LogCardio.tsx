import { useState } from 'react'
import { changeItem, openItem, saveSet, setClock, undoSet } from '../../db/actions'
import { restLabel } from '../../logic/coach'
import { coachCardio } from '../../logic/coachTimed'
import { clock } from '../../logic/dates'
import { easyOn } from '../../logic/easy'
import { nextTime, weightIn } from '../../logic/goals'
import { DISTANCE, MINUTES } from '../../logic/pad'
import { longestTime } from '../../logic/progress'
import { nextItem, viewOf } from '../../logic/session'
import { clockSeconds, distanceUnit, goOnClock, loadText, pauseClock } from '../../logic/timed'
import type { Data, Item, Session } from '../../logic/types'
import { convertDistance } from '../../logic/units'
import { minusWeight, plusWeight } from '../../logic/weights'
import { useNow } from '../hooks'
import { nameOf, nextUpText, useFinish, useUndo } from '../logging'
import { Button } from '../parts/Button'
import { NumberPad } from '../parts/NumberPad'
import { unlockSound } from '../sound'
import { ExerciseList, LoadRow, RestFull, RestStrip, TimedPage, UndoRow } from './LogParts'
import './LogTimed.css'

/** Cardio is one long set. The clock goes on when the phone is locked or the app is closed. */
export function LogCardio({ data, session, item }: { data: Data; session: Session; item: Item }) {
  const view = viewOf(data, session, item)
  const { gear, unit, exercise, last, high } = view
  const [open, setOpen] = useState<'list' | 'minutes' | 'distance' | null>(null)
  const [full, setFull] = useState(false)
  const { undo, setUndo } = useUndo()
  const { finish, question } = useFinish(data, session)
  const done = view.rows[0]!.done
  const running = item.clock?.startedAt != null
  const now = useNow(running)
  const seconds = done?.reps ?? (item.clock ? Math.max(0, clockSeconds(item.clock, now)) : 0)

  const weight = done ? weightIn(done, unit, gear) : view.weight
  const kept = done ?? item
  const distance = kept.distance && Math.round(convertDistance(kept.distance, kept.unit, unit) * 100) / 100
  const goal = view.rows[0]!.goal
  const lastTime = view.easy || view.back ? undefined : last?.sets[0]?.reps
  const record = longestTime(data, exercise.id)?.seconds
  const next = nextItem(data, session, item.id)
  const after = done ? nextTime({ sets: view.sets, base: 1, stayed: false }, view, unit, gear) : null
  const words = coachCardio({ ...view, weight }, seconds, done !== undefined, after, easyOn(data, session.date))
  const label = restLabel(view, next && nameOf(data, next))
  const minus = minusWeight(weight, gear)

  const save = async (reps: number, more: { weight?: number; distance?: number } = {}) => {
    const far = more.distance ?? distance
    const result = await saveSet(
      session, item, { index: 0, weight: more.weight ?? weight, unit, reps, ...(far && { distance: far }) }, 0, true,
    )
    if (result && !result.old) setUndo(result)
  }
  // After saving, a change goes to the saved time.
  const change = (more: { weight?: number; distance?: number }) => {
    if (done) void save(done.reps, more)
    else void changeItem(session.id, item.id, { weight: more.weight ?? weight, unit, distance: more.distance ?? distance })
  }
  const toggle = () => {
    unlockSound()
    const at = Date.now()
    const fresh = { index: 0, startedAt: null, before: 0 }
    void setClock(session.id, item.id, running ? pauseClock(item.clock!, at) : goOnClock(item.clock ?? fresh, at))
  }

  const at = (time: number) => `${Math.min(100, (time / Math.max(high, seconds)) * 100)}%`
  const shown = clock(seconds)
  const moveOn = next
    ? { text: `Next: ${nameOf(data, next)}`, act: () => void openItem(session.id, next.id) }
    : { text: 'Finish workout', act: finish }
  const loadName = gear.effort === 'level' ? 'Level' : 'Speed'

  return (
    <main className={view.easy ? 'log log-easy' : 'log'}>
      <TimedPage data={data} session={session} item={item} {...words} note={exercise.note}
        inert={full && session.rest !== null} onList={() => setOpen('list')}
        panel={
          <>
            <RestStrip rest={session.rest} label={`Rest before ${exercise.name}`} sessionId={session.id} onOpen={() => setFull(true)} />
            {gear.effort !== 'none' && (
              <LoadRow name={loadName} value={gear.effort === 'speed' ? weight.toFixed(1) : String(weight)}
                info={view.next && `Last time ${loadText(view.next.lastWeight, unit, gear)}`} canLess={minus < weight}
                onLess={() => change({ weight: minus })} onMore={() => change({ weight: plusWeight(weight, gear) })} />
            )}
            {gear.effort !== 'none' && (
              <button type="button" className="cardio-distance" onClick={() => setOpen('distance')}>
                <span>Distance (optional)</span>
                <span className={distance ? '' : 'cardio-add'}>{distance ? `${distance} ${distanceUnit(unit)}` : 'Add'}</span>
              </button>
            )}
            {done ? (
              <>
                {undo && (
                  <UndoRow text={`Saved ${shown}`} onUndo={() => {
                    setUndo(null)
                    void undoSet(undo)
                  }} />
                )}
                <Button onClick={moveOn.act}>{moveOn.text}</Button>
              </>
            ) : item.clock ? (
              <div className="cardio-pair">
                <Button kind="light" onClick={toggle}>{running ? 'Pause' : 'Continue'}</Button>
                <Button disabled={seconds < 1} onClick={() => void save(Math.max(1, clockSeconds(item.clock!, Date.now())))}>
                  Save {shown}
                </Button>
              </div>
            ) : (
              <Button onClick={toggle}>Start</Button>
            )}
            <button type="button" className="cardio-type" onClick={() => setOpen('minutes')}>Type the minutes instead</button>
          </>
        }>
        <div className="cardio">
          <p className="cardio-clock" role="timer" style={{ '--letters': shown.length }}>{shown}</p>
          <div className="cardio-bar" aria-hidden="true">
            <div style={{ width: at(seconds) }} />
            {lastTime !== undefined && <i style={{ left: at(lastTime) }} />}
            <i className="cardio-goal" style={{ left: at(goal) }} />
          </div>
          <div className="cardio-numbers">
            <div><span>Last time</span><b>{lastTime === undefined ? '–' : clock(lastTime)}</b></div>
            <div><span>Goal</span><b className="cardio-goal-number">{clock(goal)}</b></div>
            <div><span>Record</span><b>{record === undefined ? '–' : clock(record)}</b></div>
          </div>
        </div>
      </TimedPage>
      {full && (
        <RestFull rest={session.rest} label={done ? label : `Rest before ${exercise.name}`} sessionId={session.id}
          nextUp={nextUpText(data, session, view, next).replace('set 1', exercise.name)}
          doneText={done ? moveOn.text : 'Start'} onClose={() => setFull(false)}
          onDone={() => {
            setFull(false)
            if (done) moveOn.act()
            else toggle()
          }} />
      )}
      {open === 'minutes' && (
        <NumberPad title="How long?" unit="minutes" doneText="Save this time" rules={MINUTES} onClose={() => setOpen(null)}
          onDone={(value) => {
            setOpen(null)
            if (value > 0) void save(Math.max(1, Math.round(value * 60)))
          }} />
      )}
      {open === 'distance' && (
        <NumberPad title="Distance" unit={distanceUnit(unit)} doneText="Use this distance" rules={DISTANCE} start={distance}
          onClose={() => setOpen(null)}
          onDone={(value) => {
            setOpen(null)
            if (value > 0) change({ distance: value })
          }} />
      )}
      {question}
      {open === 'list' && <ExerciseList data={data} session={session} onClose={() => setOpen(null)} onFinish={finish} />}
    </main>
  )
}
