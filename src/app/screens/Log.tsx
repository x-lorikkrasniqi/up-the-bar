import { useEffect, useRef, useState } from 'react'
import {
  changeItem, doItLater, finishWorkout, openItem, saveNote, saveSet, setRest, undoSet, type Undo,
} from '../../db/actions'
import { coach, restLabel } from '../../logic/coach'
import { clock } from '../../logic/dates'
import { easyOn } from '../../logic/easy'
import { firstRepShown, nextTime, repNumbers, weightIn } from '../../logic/goals'
import { REPS, WEIGHT } from '../../logic/pad'
import { platesPerSide } from '../../logic/plates'
import { moveLater, nextItem, openSession, openSet, recordsOf, viewOf, type View } from '../../logic/session'
import { count, inSentence, weightText } from '../../logic/text'
import type { Data, Item, Session } from '../../logic/types'
import { clean } from '../../logic/units'
import { minusWeight, plusWeight, roundWeight, warmUps } from '../../logic/weights'
import { useNow } from '../hooks'
import { go, goInstead } from '../nav'
import { Ask } from '../parts/Ask'
import { BarPicture, DumbbellPicture } from '../parts/BarPicture'
import { Button } from '../parts/Button'
import { Icon } from '../parts/Icon'
import { NumberPad } from '../parts/NumberPad'
import { PageHead } from '../parts/PageHead'
import { Sheet } from '../parts/Sheet'
import { unlockSound } from '../sound'
import { RepRow } from './RepRow'
import { SetRows } from './SetRows'
import './Log.css'

export function Log({ data }: { data: Data }) {
  const session = openSession(data)
  const item = session?.items.find((one) => one.id === session.current)
  const missing = !session || !item
  useEffect(() => {
    // After "Finish" the summary is already on its way.
    if (missing && window.location.hash === '#/log') goInstead({ page: 'today' })
  }, [missing])
  if (missing) return null
  return <LogItem key={item.id} data={data} session={session} item={item} />
}

type Open = 'weight' | 'reps' | 'list' | 'warm' | 'note' | null

function LogItem({ data, session, item }: { data: Data; session: Session; item: Item }) {
  const saved = viewOf(data, session, item)

  const [open, setOpen] = useState<Open>(null)
  const [full, setFull] = useState(false)
  /** An earlier set that was tapped to change it, with its own weight. */
  const [picked, setPicked] = useState<{ index: number; weight: number } | null>(null)
  const [undo, setUndo] = useState<Undo | null>(null)
  const [flash, setFlash] = useState<string | null>(null)
  const locked = useRef(false)

  const view = picked ? openSet(saved, picked.index, picked.weight) : saved
  const { exercise, gear, unit, rows, low, weight } = view
  const body = gear.equipment === 'bodyweight'
  const close = () => setOpen(null)

  useEffect(() => {
    if (!undo) return
    const timer = setTimeout(() => setUndo(null), 6000)
    return () => clearTimeout(timer)
  }, [undo])

  useEffect(() => {
    if (!flash) return
    const timer = setTimeout(() => setFlash(null), 2200)
    return () => clearTimeout(timer)
  }, [flash])

  const now = useNow(session.rest !== null)
  const rest = session.rest
  const left = rest ? Math.min(rest.seconds, Math.max(0, Math.ceil((rest.endsAt - now) / 1000))) : 0
  const share = rest ? Math.min(100, (left / rest.seconds) * 100) : 0

  const active = picked?.index ?? view.active
  const logging = active >= 0
  const goal = rows[active]?.goal ?? low
  const last = rows[active]?.last
  const restSeconds = exercise.rest ?? data.settings.rest
  const next = nextItem(data, session, item.id)
  const today = view.sets.length > 0 ? nextTime({ sets: view.sets, base: item.base, stayed: false }, item, unit, gear) : null
  const words = coach(view, session, active, today, easyOn(data, session.date))

  const record = flash ? recordsOf(data).get(flash) : undefined
  const recordSet = record && view.sets.find((set) => set.id === flash)

  const setWeight = (value: number) => {
    if (picked) setPicked({ ...picked, weight: value })
    else void changeItem(session.id, item.id, { weight: value, unit })
  }

  const save = async (reps: number) => {
    // A double tap must not save two sets.
    if (reps < 1 || locked.current) return
    locked.current = true
    setTimeout(() => (locked.current = false), 400)
    unlockSound()
    const result = await saveSet(session, item, { index: active, weight, unit, reps }, restSeconds)
    if (!result) return
    setPicked(null)
    setUndo(result)
    setFlash(result.set.id)
  }

  const takeBack = async () => {
    if (!undo) return
    setUndo(null)
    setFlash(null)
    setPicked(null)
    await undoSet(undo)
  }

  const changeRest = (seconds: number) => {
    if (!rest) return
    const length = Math.max(15, rest.seconds + seconds)
    void setRest(session.id, { endsAt: rest.endsAt + seconds * 1000, seconds: length })
  }

  const finish = async () => {
    const kept = await finishWorkout(session.id)
    goInstead(kept ? { page: 'summary', id: session.id } : { page: 'today' })
  }

  const minus = minusWeight(weight, gear)
  const plus = plusWeight(weight, gear)
  const warm = warmUps(weight, gear)
  const canWarm = !view.easy && !undo && !picked && view.last !== undefined && view.sets.length === 0 && warm.length > 0
  const nextView = next && viewOf(data, session, next)
  const restFor = restLabel(view, nextView?.exercise.name)
  // Always about the next set to do, also while an earlier set is open to change it.
  const nextUp = !view.done
    ? `Next: set ${saved.active + 1}, ${inSentence(weightText(saved.weight, unit, gear.equipment))}` +
      (view.last && !view.easy ? `, goal ${saved.rows[saved.active]!.goal}` : '')
    : nextView
      ? `Next: ${inSentence(nextView.exercise.name)}, ${inSentence(weightText(nextView.weight, unit, nextView.gear.equipment))}` +
        (nextView.last && !nextView.easy ? `, goal ${nextView.rows[Math.max(0, nextView.active)]!.goal}` : '')
      : ''
  const index = session.items.indexOf(item)
  const covered = full && rest !== null

  /** The mint button when every set is done. */
  const moveOn = view.top
    ? { text: 'Finish exercise', act: () => go({ page: 'up', id: item.id }) }
    : next
      ? { text: `Next: ${nameOf(data, next)}`, act: () => void openItem(session.id, next.id) }
      : { text: 'Finish workout', act: () => void finish() }

  return (
    <main className={view.easy ? 'log log-easy' : 'log'}>
      <div className="log-inside" inert={covered}>
        <PageHead title={exercise.name} back={{ page: 'today' }} backLabel="Leave, your workout stays open">
          <Button kind="quiet" size="small" aria-label={`Exercise ${index + 1} of ${session.items.length}, show all`}
            onClick={() => setOpen('list')}>
            {index + 1} of {session.items.length}
          </Button>
        </PageHead>

        <div className="log-body">
          <div className="log-words">
            <p className="log-headline">
              {words.headline.split('\n').map((line) => (
                <span key={line} className={words.rule && line.length > 21 ? 'log-headline-long' : ''}>{line}</span>
              ))}
            </p>
            {words.rule && <p className="log-rule">{words.rule}</p>}
            <p className="log-subline">{keepTogether(words.subline)}</p>
            <button type="button" className="log-note" onClick={() => setOpen('note')}
              aria-label={exercise.note ? `Note: ${exercise.note}, tap to change` : 'Add a note'}>
              <Icon name="pencil" size={17} />
              <span>{exercise.note || 'Add a note'}</span>
            </button>
          </div>
          <SetRows view={view} active={active} onPick={(i) => {
            const done = rows[i]?.done
            if (done) setPicked({ index: i, weight: weightIn(done, unit, gear) })
            else setPicked(i === saved.active ? null : { index: i, weight: saved.weight })
          }} />
          <Load view={view} weight={weight} />
        </div>

        <div className="log-panel">
          {left > 0 && (
            <div className="rest">
              <div className="rest-row">
                <button type="button" className="rest-open" aria-label={`${restFor}, show the timer full screen`} onClick={() => setFull(true)}>
                  <span className="rest-label"><span>{restFor}</span><Icon name="expand" size={16} /></span>
                  <span className="rest-clock">{clock(left)}</span>
                </button>
                <button type="button" aria-label="15 seconds less" onClick={() => changeRest(-15)}>−15</button>
                <button type="button" aria-label="15 seconds more" onClick={() => changeRest(15)}>+15</button>
                <button type="button" onClick={() => void setRest(session.id, null)}>Skip</button>
              </div>
              <div className="rest-line"><div style={{ width: `${share}%` }} /></div>
            </div>
          )}

          {logging ? (
            <>
              <div className="log-weight">
                <button type="button" aria-label={`${clean(weight - minus)} ${unit} less`} aria-disabled={minus >= weight}
                  onClick={() => minus < weight && setWeight(minus)}>−</button>
                <button type="button" className="log-weight-value" onClick={() => setOpen('weight')}
                  aria-label={`${weightText(weight, unit, gear.equipment)}, type the weight`}>
                  {body ? (
                    <span className="log-weight-body">{weightText(weight, unit, 'bodyweight')}</span>
                  ) : (
                    <><span className={String(weight).length > 4 ? 'log-weight-number log-weight-long' : 'log-weight-number'}>{weight}</span><span className="log-weight-unit">{unit}</span></>
                  )}
                </button>
                <button type="button" aria-label={`${clean(plus - weight)} ${unit} more`} onClick={() => setWeight(plus)}>+</button>
              </div>
              <div>
                <div className="log-prompt">
                  <span role="status">
                    {undo ? `Saved ${count(undo.set.reps, 'rep')}` : `Set ${active + 1}: tap your reps to save`}
                  </span>
                  {undo && <button type="button" className="log-undo" onClick={() => void takeBack()}>Undo</button>}
                  {canWarm && <button type="button" className="log-warm" onClick={() => setOpen('warm')}>Warm-up</button>}
                </div>
                <div className="log-reps">
                  <RepRow
                    set={active}
                    numbers={repNumbers(view, last)}
                    first={firstRepShown(goal, view)}
                    goal={goal}
                    showGoal={view.last !== undefined && !view.easy}
                    easy={view.easy}
                    last={last}
                    onSave={(reps) => void save(reps)}
                  />
                  <button type="button" className="log-reps-other" aria-label="Type another number of reps" onClick={() => setOpen('reps')}>
                    Other
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="log-done">
              {undo && (
                <div className="log-prompt">
                  <span role="status">Saved {count(undo.set.reps, 'rep')}</span>
                  <button type="button" className="log-undo" onClick={() => void takeBack()}>Undo</button>
                </div>
              )}
              <Button kind="dark" size="medium" className="button-plain" onClick={() => {
                setUndo(null)
                void changeItem(session.id, item.id, { sets: rows.length + 1 })
              }}>
                Add another set
              </Button>
              <Button onClick={moveOn.act}>{moveOn.text}</Button>
            </div>
          )}
        </div>

        {recordSet && record && (
          <div className="record" role="status">
            <p className="record-title">New record</p>
            <p className="record-now">{weightText(recordSet.weight, recordSet.unit, gear.equipment)} × {recordSet.reps}</p>
            <p className="record-old">Your best before: {weightText(record.weight, record.unit, gear.equipment)} × {record.reps}</p>
          </div>
        )}
      </div>

      {covered && left > 0 && (
        <div className={share === 100 ? 'rest-full rest-full-whole' : 'rest-full'}>
          <div className="rest-full-level" style={{ height: `${share}%` }} />
          <div className="rest-full-inside">
            <p>{restFor}</p>
            <div className="rest-full-clock" role="timer" aria-label={`${clock(left)} left`}>
              <span>{Math.floor(left / 60)}:</span>
              <span>{String(left % 60).padStart(2, '0')}</span>
            </div>
            <p>{nextUp}</p>
            <div className="rest-full-buttons">
              <Button kind="dark" aria-label="15 seconds less" onClick={() => changeRest(-15)}>−15</Button>
              <Button kind="dark" aria-label="15 seconds more" onClick={() => changeRest(15)}>+15</Button>
              <Button kind="light" autoFocus onClick={() => setFull(false)}>Close</Button>
            </div>
          </div>
        </div>
      )}
      {covered && left === 0 && (
        <div className="rest-go">
          <p role="status">Rest is over</p>
          <p className="rest-go-word">Go</p>
          <p>{nextUp}</p>
          <Button kind="dark" autoFocus onClick={view.done ? moveOn.act : () => setFull(false)}>
            {view.done ? moveOn.text : 'Log this set'}
          </Button>
        </div>
      )}

      {open === 'weight' && (
        <NumberPad title="Weight" unit={unit} doneText="Use this weight" rules={WEIGHT} start={weight} onClose={close}
          onDone={(value) => {
            if (value > 0 || body) setWeight(value)
            close()
          }} />
      )}
      {open === 'reps' && (
        <NumberPad title={`Reps in set ${active + 1}`} unit="reps" doneText="Save this set" rules={REPS} onClose={close}
          onDone={(value) => {
            close()
            void save(value)
          }} />
      )}
      {open === 'list' && (
        <ExerciseList data={data} session={session} onClose={close} onFinish={() => void finish()} />
      )}
      {open === 'warm' && (
        <Sheet label="Warm-up" onClose={close}>
          <h2>Warm up for {weight} {unit}</h2>
          <p className="sheet-note">Warm-ups don’t count for your goals or records.</p>
          <div className="warm-list">
            {warm.map((one, i) => {
              const on = item.warm.includes(i)
              return (
                <button key={i} type="button" aria-pressed={on} onClick={() => void changeItem(session.id, item.id, {
                  warm: on ? item.warm.filter((n) => n !== i) : [...item.warm, i],
                })}>
                  <span>
                    <b>{one.weight} {unit} × {one.reps}</b>
                    <span>{warmLoad(view, one.weight)}</span>
                  </span>
                  <span className="tick">{on && <Icon name="tick" size={20} />}</span>
                </button>
              )
            })}
          </div>
          <Button onClick={close}>Start set 1</Button>
        </Sheet>
      )}
      {open === 'note' && <NoteSheet id={exercise.id} name={exercise.name} note={exercise.note} onClose={close} />}
      {view.lighter !== null && open === null && (
        <Ask
          title={`Stuck at ${weightText(weight, unit, gear.equipment)}? Go a bit lighter`}
          text={`You’ve had 3 workouts without an extra rep. That’s normal. Drop to ${weightText(view.lighter, unit, gear.equipment)} today, get clean reps, and build back up.`}
          yes={`Use ${weightText(view.lighter, unit, gear.equipment)} today`}
          no={`Stay at ${weightText(weight, unit, gear.equipment)}`}
          onYes={() => void changeItem(session.id, item.id, { weight: view.lighter, unit })}
          onNo={() => void changeItem(session.id, item.id, { stayed: true })}
        />
      )}
    </main>
  )
}

/** The weight and reps after the colon stay on one line. */
const keepTogether = (text: string) => text.replace(/: .*/, (end) => ': ' + end.slice(2).replaceAll(' ', '\u00a0'))

const nameOf = (data: Data, item: Item) => data.exercises.find((one) => one.id === item.exerciseId)?.name ?? ''

function warmLoad({ gear, unit }: View, weight: number): string {
  if (gear.equipment === 'dumbbell') return 'In each hand'
  if (gear.equipment !== 'barbell') return ''
  const plates = platesPerSide(weight, gear.bar, gear.plates)
  return plates?.length ? `${plates.join(' + ')} ${unit} on each side` : 'Just the bar'
}

/** What to put on the bar, or in each hand. */
function Load({ view: { gear, unit }, weight }: { view: View; weight: number }) {
  if (gear.equipment === 'bodyweight') {
    return <div className="load"><p>Using a belt or vest? Tap + to add its weight.</p></div>
  }
  if (gear.equipment === 'machine') return <div className="load"><p>Enter the number on the stack.</p></div>
  if (gear.equipment === 'dumbbell') {
    return (
      <div className="load">
        <div className="load-text"><span>In each hand</span><b>{weight} {unit}</b><span>One dumbbell each</span></div>
        <DumbbellPicture />
      </div>
    )
  }
  if (weight < gear.bar) return <div className="load" />
  const exact = platesPerSide(weight, gear.bar, gear.plates)
  const near = roundWeight(weight, gear)
  const plates = exact ?? platesPerSide(near, gear.bar, gear.plates) ?? []
  return (
    <div className="load">
      <div className="load-text">
        <span>Load each side</span>
        <b>{plates.length ? `${plates.join(' + ')} ${unit}` : 'Nothing, just the bar'}</b>
        <span>{exact ? `${gear.bar} ${unit} bar` : `Closest: ${near} ${unit}`}</span>
      </div>
      <BarPicture plates={plates} unit={unit} />
    </div>
  )
}

function ExerciseList({ data, session, onClose, onFinish }: {
  data: Data
  session: Session
  onClose: () => void
  onFinish: () => void
}) {
  const canMove = moveLater(data, session) !== null
  return (
    <Sheet label="All exercises in this workout" onClose={onClose}>
      <h2>{session.name}</h2>
      <div className="exercise-list">
        {session.items.map((one) => {
          const done = data.sets.filter((set) => set.itemId === one.id).length
          const current = one.id === session.current
          return (
            <button key={one.id} type="button" aria-current={current || undefined} onClick={() => {
              onClose()
              void openItem(session.id, one.id)
            }}>
              <b>{nameOf(data, one)}</b>
              <span>{done >= one.sets ? 'Done' : done > 0 || current ? `${done} of ${one.sets} sets` : 'Not started'}</span>
            </button>
          )
        })}
      </div>
      {session.workoutId === null && (
        <Button kind="dark" size="medium" className="button-plain" onClick={() => go({ page: 'library', target: { to: 'session' } })}>
          Add exercise
        </Button>
      )}
      <p className="sheet-note exercise-list-taken">Machine taken?</p>
      <div className="exercise-list-pair">
        <Button kind="dark" size="medium" className="button-plain" onClick={() => go({ page: 'library', target: { to: 'swap' } })}>
          Swap exercise
        </Button>
        <Button kind="dark" size="medium" className="button-plain" disabled={!canMove} onClick={() => {
          onClose()
          void doItLater()
        }}>
          Do it later
        </Button>
      </div>
      <Button kind="light" size="medium" className="button-plain exercise-list-finish" onClick={onFinish}>Finish workout</Button>
    </Sheet>
  )
}

function NoteSheet({ id, name, note, onClose }: { id: string; name: string; note: string; onClose: () => void }) {
  const [text, setText] = useState(note)
  const title = `Note for ${inSentence(name)}`
  return (
    <Sheet label={title} onClose={onClose}>
      <h2>{title}</h2>
      <p className="sheet-note">You’ll see it every time you do this exercise.</p>
      <textarea className="field note-field" aria-label={title} rows={3} maxLength={200} value={text}
        placeholder="Seat height, grip, anything to remember" onChange={(event) => setText(event.target.value)} />
      <Button onClick={() => {
        void saveNote(id, text.trim())
        onClose()
      }}>
        Save note
      </Button>
    </Sheet>
  )
}
