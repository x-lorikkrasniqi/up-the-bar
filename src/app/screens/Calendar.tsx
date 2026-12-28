import { useState } from 'react'
import { addDays, dayInWeek, daysFrom, fullDate, monthName, monthOf } from '../../logic/dates'
import { easyDays, easyOn } from '../../logic/easy'
import { missedDays, plannedOn, trainable } from '../../logic/schedule'
import { finishedNewestFirst } from '../../logic/session'
import { count } from '../../logic/text'
import type { Data } from '../../logic/types'
import { go } from '../nav'
import { Icon } from '../parts/Icon'
import { Option } from '../parts/Option'
import { Sheet } from '../parts/Sheet'

/** One month. A trained day opens the workout, an empty past day can add a forgotten one. */
export function Calendar({ data, today, names }: { data: Data; today: string; names: (workoutId: string) => string }) {
  const [month, setMonth] = useState(0)
  const [open, setOpen] = useState<string | null>(null)
  const close = () => setOpen(null)

  const first = monthOf(today, month)
  const days = daysFrom(first, addDays(monthOf(today, month + 1), -1))
  const sessions = finishedNewestFirst(data)
  const trained = new Set(sessions.map((session) => session.date))
  const missed = new Set(missedDays(data, today).map((one) => one.day))
  const easy = easyDays(data)
  const inMonth = (set: Set<string>) => days.filter((day) => set.has(day)).length
  const missedCount = inMonth(missed)
  const year = first.slice(0, 4) === today.slice(0, 4) ? '' : ` ${first.slice(0, 4)}`

  const openDay = (day: string) => {
    const done = sessions.filter((session) => session.date === day)
    if (done.length === 1) go({ page: 'past', id: done[0]!.id })
    else setOpen(day)
  }
  const doneThatDay = sessions.filter((session) => session.date === open)

  return (
    <section className="calendar">
      <div className="calendar-head">
        <button type="button" aria-label="Month before" onClick={() => setMonth(month - 1)}><Icon name="back" size={20} /></button>
        <h2 aria-live="polite">{monthName(first)}{year}</h2>
        {/* One month ahead is enough to see what is planned. */}
        <button type="button" aria-label="Next month" disabled={month >= 1} onClick={() => setMonth(month + 1)}>
          <Icon name="next" size={20} />
        </button>
        <span>{inMonth(trained)} trained{missedCount > 0 && `, ${missedCount} missed`}</span>
      </div>
      <div className="calendar-days">
        {Array.from({ length: dayInWeek(first) }, (_, i) => <span key={`gap-${i}`} />)}
        {days.map((day) => {
          const isTrained = trained.has(day)
          const isMissed = missed.has(day)
          const isPlanned = day >= today && !isTrained && plannedOn(data, today, day) !== undefined
          const look = isTrained ? 'trained' : isMissed ? 'missed' : isPlanned ? 'planned' : ''
          const isEasy = isTrained ? easy.has(day) : isPlanned && easyOn(data, day) !== undefined
          const says =
            isTrained ? `, trained${isEasy ? ' easy' : ''}, tap to open`
            : isMissed ? ', missed, tap to add a workout'
            : day < today ? ', tap to add a workout'
            : isPlanned ? `, planned${isEasy ? ', easy week' : ''}` : ''
          const label = `${fullDate(day)}${day === today ? ', today' : ''}${says}`
          const inside = <span className={look && `calendar-${look}${isEasy ? ' calendar-easy' : ''}`}>{Number(day.slice(8))}</span>
          return isTrained || day < today ? (
            <button key={day} type="button" aria-label={label} onClick={() => openDay(day)}>{inside}</button>
          ) : (
            <div key={day} role="img" aria-label={label}>{inside}</div>
          )
        })}
      </div>
      <p>Forgot to log a workout? Tap the day.</p>

      {open && doneThatDay.length > 0 && (
        <Sheet label={fullDate(open)} onClose={close}>
          <h2 className="plan-sheet-title">{fullDate(open)}</h2>
          <div className="options">
            {doneThatDay.map((session) => (
              <Option key={session.id} name={session.name} on={false} onPick={() => go({ page: 'past', id: session.id })}
                text={count(data.sets.filter((set) => set.sessionId === session.id).length, 'set')} />
            ))}
          </div>
        </Sheet>
      )}
      {open && doneThatDay.length === 0 && (
        <Sheet label={fullDate(open)} onClose={close}>
          <h2>{fullDate(open)}</h2>
          <p className="sheet-note">Nothing saved here. Did you train and forget to log it?</p>
          <div className="options">
            {trainable(data).map((workout) => (
              <Option key={workout.id} name={`Add ${workout.name}`} text={names(workout.id)} on={false}
                onPick={() => go({ page: 'add-past', id: workout.id, day: open })} />
            ))}
            <button type="button" className="calendar-no" onClick={close}>I didn’t train</button>
          </div>
        </Sheet>
      )}
    </section>
  )
}
