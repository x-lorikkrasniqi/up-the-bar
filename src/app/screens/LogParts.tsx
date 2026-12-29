import { useState, type ReactNode } from 'react'
import { doItLater, openItem, saveNote, setRest } from '../../db/actions'
import { clock } from '../../logic/dates'
import { moveLater } from '../../logic/session'
import { inSentence } from '../../logic/text'
import type { Data, Item, Rest, Session } from '../../logic/types'
import { useNow } from '../hooks'
import { nameOf } from '../logging'
import { go } from '../nav'
import { Button } from '../parts/Button'
import { Icon } from '../parts/Icon'
import { PageHead } from '../parts/PageHead'
import { Sheet } from '../parts/Sheet'

// Parts that lifts, holds and cardio share while logging.

function useRestTime(rest: Rest | null) {
  const now = useNow(rest !== null)
  const left = rest ? Math.min(rest.seconds, Math.max(0, Math.ceil((rest.endsAt - now) / 1000))) : 0
  return { left, share: rest ? Math.min(100, (left / rest.seconds) * 100) : 0 }
}

const changeRest = (sessionId: string, rest: Rest | null, seconds: number) => {
  if (rest) void setRest(sessionId, { endsAt: rest.endsAt + seconds * 1000, seconds: Math.max(15, rest.seconds + seconds) })
}

/** The small timer above the buttons. */
export function RestStrip({ rest, label, sessionId, onOpen }: { rest: Rest | null; label: string; sessionId: string; onOpen: () => void }) {
  const { left, share } = useRestTime(rest)
  if (left === 0) return null
  return (
    <div className="rest">
      <div className="rest-row">
        <button type="button" className="rest-open" aria-label={`${label}, show the timer full screen`} onClick={onOpen}>
          <span className="rest-label"><span>{label}</span><Icon name="expand" size={16} /></span>
          <span className="rest-clock">{clock(left)}</span>
        </button>
        <button type="button" aria-label="15 seconds less" onClick={() => changeRest(sessionId, rest, -15)}>−15</button>
        <button type="button" aria-label="15 seconds more" onClick={() => changeRest(sessionId, rest, 15)}>+15</button>
        <button type="button" onClick={() => void setRest(sessionId, null)}>Skip</button>
      </div>
      <div className="rest-line"><div style={{ width: `${share}%` }} /></div>
    </div>
  )
}

/** The timer on the whole screen, and "Go" when it is over. */
export function RestFull({ rest, label, nextUp, doneText, onDone, sessionId, onClose }: {
  rest: Rest | null
  label: string
  nextUp: string
  doneText: string
  /** Missing means: only close it. */
  onDone?: () => void
  sessionId: string
  onClose: () => void
}) {
  const { left, share } = useRestTime(rest)
  if (!rest) return null
  if (left === 0) {
    return (
      <div className="rest-go">
        <p role="status">Rest is over</p>
        <p className="rest-go-word">Go</p>
        <p>{nextUp}</p>
        <Button kind="dark" autoFocus onClick={onDone ?? onClose}>
          {doneText}
        </Button>
      </div>
    )
  }
  return (
    <div className={share === 100 ? 'rest-full rest-full-whole' : 'rest-full'}>
      <div className="rest-full-level" style={{ height: `${share}%` }} />
      <div className="rest-full-inside">
        <p>{label}</p>
        <div className="rest-full-clock" role="timer" aria-label={`${clock(left)} left`}>
          <span>{Math.floor(left / 60)}:</span>
          <span>{String(left % 60).padStart(2, '0')}</span>
        </div>
        <p>{nextUp}</p>
        <div className="rest-full-buttons">
          <Button kind="dark" aria-label="15 seconds less" onClick={() => changeRest(sessionId, rest, -15)}>−15</Button>
          <Button kind="dark" aria-label="15 seconds more" onClick={() => changeRest(sessionId, rest, 15)}>+15</Button>
          <Button kind="light" autoFocus onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>
  )
}

export function ExerciseList({ data, session, onClose, onFinish }: {
  data: Data
  session: Session
  onClose: () => void
  onFinish: () => void
}) {
  const canMove = moveLater(data, session) !== null
  const info = (one: Item, done: number, current: boolean) => {
    if (done >= one.sets) return 'Done'
    if (data.exercises.find((exercise) => exercise.id === one.exerciseId)?.equipment === 'cardio') {
      return current ? 'Now' : one.clock ? 'Not saved yet' : 'Not started'
    }
    return done > 0 || current ? `${done} of ${one.sets} sets` : 'Not started'
  }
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
              <span>{info(one, done, current)}</span>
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

export function NoteSheet({ id, name, note, onClose }: { id: string; name: string; note: string; onClose: () => void }) {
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

/** The page while a hold or cardio is logged: the title, the words, and a panel at the bottom. */
export function TimedPage({ data, session, item, headline, subline, note, inert, onList, panel, children }: {
  data: Data
  session: Session
  item: Item
  headline: string
  subline: string
  note: string
  inert: boolean
  onList: () => void
  panel: ReactNode
  children: ReactNode
}) {
  const [noting, setNoting] = useState(false)
  const name = nameOf(data, item)
  return (
    <div className="log-inside" inert={inert}>
      <PageHead title={name} back={{ page: 'today' }} backLabel="Leave, your workout stays open">
        <Button kind="quiet" size="small" aria-label={`Exercise ${session.items.indexOf(item) + 1} of ${session.items.length}, show all`}
          onClick={onList}>
          {session.items.indexOf(item) + 1} of {session.items.length}
        </Button>
      </PageHead>
      <div className="log-body">
        <div className="log-words">
          <p className="log-headline">
            {headline.split('\n').map((line) => (
              <span key={line} className={line.length > 23 ? 'log-headline-long' : ''}>{line}</span>
            ))}
          </p>
          <p className="log-subline">{subline}</p>
          {note && (
            <button type="button" className="log-note" aria-label={`Note: ${note}, tap to change`} onClick={() => setNoting(true)}>
              <Icon name="pencil" size={17} />
              <span>{note}</span>
            </button>
          )}
        </div>
        {children}
      </div>
      <div className="log-panel">{panel}</div>
      {noting && <NoteSheet id={item.exerciseId} name={name} note={note} onClose={() => setNoting(false)} />}
    </div>
  )
}

export function UndoRow({ text, onUndo }: { text: string; onUndo: () => void }) {
  return (
    <div className="log-prompt">
      <span role="status">{text}</span>
      <button type="button" className="log-undo" onClick={onUndo}>Undo</button>
    </div>
  )
}

/** Speed, level or added weight, with - and +. */
export function LoadRow({ name, info, value, canLess, onLess, onMore }: {
  name: string
  info?: string
  value: string
  canLess: boolean
  onLess: () => void
  onMore: () => void
}) {
  return (
    <div className="load-row" role="group" aria-label={name}>
      <span>
        <b>{name}</b>
        {info && <span>{info}</span>}
      </span>
      <button type="button" aria-label={`Less, ${name.toLowerCase()}`} aria-disabled={!canLess} onClick={() => canLess && onLess()}>−</button>
      <output>{value}</output>
      <button type="button" aria-label={`More, ${name.toLowerCase()}`} onClick={onMore}>+</button>
    </div>
  )
}
