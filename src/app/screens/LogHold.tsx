import { useState } from 'react'
import { changeItem, openItem, saveSet, setClock, startHold, undoSet } from '../../db/actions'
import { restLabel } from '../../logic/coach'
import { coachHold, holdWords } from '../../logic/coachTimed'
import { clock, shortDate } from '../../logic/dates'
import { easyOn } from '../../logic/easy'
import { nextTime, weightIn } from '../../logic/goals'
import { longestTime } from '../../logic/progress'
import { nextItem, openSet, viewOf, type View } from '../../logic/session'
import { count, weightText } from '../../logic/text'
import { clockSeconds, readyCount } from '../../logic/timed'
import type { Data, Item, Session } from '../../logic/types'
import { minusWeight, plusWeight } from '../../logic/weights'
import { useNow, useToday } from '../hooks'
import { nameOf, nextUpText, useFinish, useUndo } from '../logging'
import { Button } from '../parts/Button'
import { unlockSound } from '../sound'
import { ExerciseList, LoadRow, RestFull, RestStrip, TimedPage, UndoRow } from './LogParts'
import './LogTimed.css'

export function LogHold({ data, session, item }: { data: Data; session: Session; item: Item }) {
  const saved = viewOf(data, session, item)
  const today = useToday()
  const [picked, setPicked] = useState<number | null>(null)
  const [list, setList] = useState(false)
  const [full, setFull] = useState(false)
  const { undo, setUndo } = useUndo()
  const { finish, question } = useFinish(data, session)

  const done = picked === null ? undefined : saved.rows[picked]?.done
  const view = picked === null ? saved : openSet(saved, picked, done ? weightIn(done, saved.unit, saved.gear) : saved.weight)
  const { gear, unit, weight, exercise, rows } = view
  const active = picked ?? view.active
  const next = nextItem(data, session, item.id)
  const after = view.sets.length > 0 ? nextTime({ sets: view.sets, base: item.base, stayed: false }, view, unit, gear) : null
  const words = coachHold(view, active, after, easyOn(data, session.date))
  const record = longestTime(data, exercise.id)
  const minus = minusWeight(weight, gear)
  // Only when weight is used. Most holds have none.
  const showWeight = active >= 0 && picked === null && Math.max(weight, view.next?.weight ?? 0, view.next?.lastWeight ?? 0) > 0
  const setWeight = (value: number) => void changeItem(session.id, item.id, { weight: value, unit })
  const moveOn = next
    ? { text: `Next: ${nameOf(data, next)}`, act: () => void openItem(session.id, next.id) }
    : { text: 'Finish workout', act: finish }
  const label = restLabel(saved, next && nameOf(data, next))

  const stop = async (seconds: number) => {
    const index = item.clock?.index ?? active
    // Nothing was held yet.
    if (seconds < 1) {
      await setClock(session.id, item.id, undefined)
      return
    }
    const result = await saveSet(session, item, { index, weight, unit, reps: seconds }, exercise.rest ?? data.settings.rest)
    setPicked(null)
    if (result) setUndo(result)
  }

  return (
    <main className={view.easy ? 'log log-easy' : 'log'}>
      <TimedPage data={data} session={session} item={item} {...words} note={exercise.note}
        inert={item.clock !== undefined || (full && session.rest !== null)} onList={() => setList(true)}
        panel={
          <>
            <RestStrip rest={session.rest} label={label} sessionId={session.id} onOpen={() => setFull(true)} />
            {showWeight && (
              <LoadRow name="Weight" value={weight > 0 ? weightText(weight, unit, 'machine') : '0'} canLess={minus < weight}
                onLess={() => setWeight(minus)} onMore={() => setWeight(plusWeight(weight, gear))} />
            )}
            {undo && (
              <UndoRow text={`Saved ${clock(undo.set.reps)}`} onUndo={() => {
                setUndo(null)
                setPicked(null)
                void undoSet(undo)
              }} />
            )}
            {active >= 0 ? (
              <>
                {!undo && <p className="hold-prompt">You get 3 seconds to get in position</p>}
                <Button className="hold-start" onClick={() => {
                  unlockSound()
                  setUndo(null)
                  setFull(false)
                  void startHold(session.id, item.id, active)
                }}>
                  Start set {active + 1}
                </Button>
              </>
            ) : (
              <div className="log-done">
                <Button kind="dark" size="medium" className="button-plain" onClick={() => {
                  setUndo(null)
                  void changeItem(session.id, item.id, { sets: rows.length + 1 })
                }}>
                  Add another set
                </Button>
                <Button onClick={moveOn.act}>{moveOn.text}</Button>
              </div>
            )}
          </>
        }>
        <HoldRows view={view} active={active} onPick={(index) => setPicked(index === saved.active ? null : index)} />
        {record && (
          <div className="hold-record">
            <span><b>Your record</b><span>{record.day === today ? 'Today' : shortDate(record.day)}</span></span>
            <strong>{clock(record.seconds)}</strong>
          </div>
        )}
      </TimedPage>
      {full && (
        <RestFull rest={session.rest} label={label} nextUp={nextUpText(data, session, saved, next)} sessionId={session.id}
          doneText={saved.done ? moveOn.text : `Start set ${saved.active + 1}`} onClose={() => setFull(false)}
          onDone={() => {
            setFull(false)
            if (saved.done) moveOn.act()
            else void startHold(session.id, item.id, saved.active)
          }} />
      )}
      {item.clock && (
        <Holding item={item} last={rows[item.clock.index]?.last} goal={rows[item.clock.index]?.goal ?? view.low}
          record={view.easy ? undefined : record?.seconds} onStop={(seconds) => void stop(seconds)} />
      )}
      {question}
      {list && <ExerciseList data={data} session={session} onClose={() => setList(false)} onFinish={finish} />}
    </main>
  )
}

function Holding({ item, last, goal, record, onStop }: {
  item: Item
  last: number | undefined
  goal: number
  record: number | undefined
  onStop: (seconds: number) => void
}) {
  const now = useNow(true)
  const seconds = clockSeconds(item.clock!, now)
  const ready = seconds < 0
  const isRecord = !ready && record !== undefined && seconds > record
  const shown = String(ready ? readyCount(seconds) : seconds)
  const time = (value: number | undefined) => (value === undefined ? '–' : clock(value))
  return (
    <button type="button" className={isRecord ? 'holding holding-record' : 'holding'} autoFocus
      aria-label={ready ? `Get ready, ${shown}. Tap to cancel` : `${count(seconds, 'second')}. Tap to stop and save`}
      // The clock on the screen can be a moment behind.
      onClick={() => onStop(clockSeconds(item.clock!, Date.now()))}>
      {!ready && !isRecord && <span className="holding-level" style={{ height: `${Math.min(100, (seconds / goal) * 100)}%` }} />}
      <span className="holding-inside">
        <span className="holding-words">{holdWords(seconds, last, record)}</span>
        <span className="holding-clock" style={{ '--digits': Math.max(2, shown.length) }}>{shown}</span>
        <span className="holding-numbers">
          <span><small>Last time</small>{time(last)}</span>
          <span><small>Goal</small>{clock(goal)}</span>
          <span><small>Record</small>{time(record)}</span>
        </span>
        <span className="holding-tap">{ready ? 'Tap anywhere to cancel' : 'Tap anywhere to stop and save'}</span>
      </span>
    </button>
  )
}

/** One row for each set: last time on top, today below. */
function HoldRows({ view, active, onPick }: { view: View; active: number; onPick: (index: number) => void }) {
  const alone = view.back || view.easy
  // The whole width is the top of the range, or more when someone held longer.
  const most = Math.max(view.high, ...view.rows.flatMap((row) => [row.last ?? 0, row.done?.reps ?? 0]))
  const width = (seconds = 0) => `${(seconds / most) * 100}%`
  return (
    <div className="sets hold-sets">
      <div className="sets-head" aria-hidden="true">
        <span>Set</span><span />
        <div className="sets-numbers"><span>{alone ? '' : 'Last'}</span><span>Today</span></div>
      </div>
      {view.rows.map(({ index, done, last, goal }) => (
        <button key={index} type="button" className="set" aria-current={index === active || undefined} onClick={() => onPick(index)}
          aria-label={`Set ${index + 1}, ` + (alone ? '' : `last time ${last === undefined ? 'none' : count(last, 'second')}, `) +
            (done ? `today ${count(done.reps, 'second')}, tap to do it again` : `goal ${count(goal, 'second')}`)}>
          <span className="set-number">{index + 1}</span>
          <span className="hold-bars">
            <span className="set-last"><span style={{ width: width(last) }} /></span>
            <span className="set-now"><span style={{ width: width(done?.reps) }} /></span>
            {!done && <i style={{ left: width(goal) }} />}
          </span>
          <span className="sets-numbers">
            <span className="set-before">{alone ? '' : last === undefined ? '–' : clock(last)}</span>
            <span className={done ? 'set-today set-today-done' : 'set-today'}>{clock(done?.reps ?? goal)}</span>
          </span>
        </button>
      ))}
    </div>
  )
}
