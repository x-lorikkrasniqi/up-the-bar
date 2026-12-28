import { useState } from 'react'
import { compare } from '../../logic/coach'
import { addDays, daysBetween, fullDate } from '../../logic/dates'
import { easyOn } from '../../logic/easy'
import { count, repsText, weightText } from '../../logic/text'
import { summaryOf, type Summary as Result } from '../../logic/session'
import type { Data, Session } from '../../logic/types'
import { useToday } from '../hooks'
import { go } from '../nav'
import { Button } from '../parts/Button'
import './Results.css'

export function Summary({ data, sessionId }: { data: Data; sessionId: string }) {
  const session = data.sessions.find((one) => one.id === sessionId)
  const { unit } = data.settings
  /** The mint part is scrolled away. */
  const [scrolled, setScrolled] = useState(false)
  const week = session?.easy ? easyOn(data, session.date) : undefined
  const easyDay = week && session ? `, day ${daysBetween(week.start, session.date) + 1} of your easy week` : ''
  const summary = session && summaryOf(data, session)
  return (
    <main className={`summary ${scrolled ? 'summary-scrolled' : ''} ${session?.easy ? 'summary-easy' : ''}`}>
      <div className="summary-scroll" onScroll={(event) => {
        const head = event.currentTarget.querySelector<HTMLElement>('.summary-head')
        setScrolled(head !== null && event.currentTarget.scrollTop >= head.offsetHeight)
      }}>
        {session && summary && (
          <>
            <header className="summary-head">
              <h1>{session.easy ? 'Easy day done' : 'Workout done'}</h1>
              <p>{session.name}{easyDay}{summary.records > 0 && `, ${count(summary.records, 'new record')}`}</p>
              <div>
                <span><b>{summary.minutes}</b>{summary.minutes === 1 ? 'minute' : 'minutes'}</span>
                <span><b>{summary.sets}</b>{summary.sets === 1 ? 'set' : 'sets'}</span>
                <span><b>{summary.lifted.toLocaleString('en-US')}</b>{unit} lifted</span>
              </div>
            </header>
            {session.easy ? (
              <EasyList data={data} session={session} summary={summary} />
            ) : (
              <div className="summary-list">
                <h2>Compared with last time</h2>
                {summary.lines.map(({ view, next, working }) => {
                  const { equipment } = view.gear
                  const result = compare(view, next.lastWeight)
                  const goals = view.rows.map((row) => next.goal(row.index))
                  return (
                    <div key={view.exercise.id} className="summary-line">
                      <b>{view.exercise.name}</b>
                      <b className={result.better ? 'better' : 'not-better'}>{result.short}</b>
                      <span>{weightText(working, unit, equipment)}: {repsText(view.sets.map((set) => set.reps))}</span>
                      <span>Next: {next.up && `${weightText(next.weight, unit, equipment)} for `}{repsText(goals)}</span>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}
      </div>
      <div className="page-foot">
        <Button onClick={() => go({ page: 'today' })}>Done</Button>
      </div>
    </main>
  )
}

/** What was done, and the normal goals that come after the easy week. */
function EasyList({ data, session, summary }: { data: Data; session: Session; summary: Result }) {
  const today = useToday()
  const week = easyOn(data, session.date)
  const back = week && addDays(week.end, 1)
  const isOn = back !== undefined && back > today
  return (
    <div className="summary-list summary-list-easy">
      <h2>Your goals are still waiting</h2>
      {isOn && <p>Normal weights are back on {fullDate(back)}.</p>}
      {summary.lines.map(({ view, working }) => {
        const { equipment } = view.gear
        /** Bodyweight exercises without extra weight show only reps. */
        const at = (weight: number, after: string) =>
          equipment === 'bodyweight' && weight === 0 ? '' : weightText(weight, view.unit, equipment) + after
        const { next, normal } = view
        const goals = normal && next ? Array.from({ length: normal.sets }, (_, i) => next.goal(i)) : []
        return (
          <div key={view.exercise.id} className="summary-line">
            <b>{view.exercise.name}</b>
            <b>{at(working, ': ')}{repsText(view.sets.map((set) => set.reps))}</b>
            {normal && <span>{isOn ? 'Next week' : 'Next'}: {at(normal.weight, ' for ')}{repsText(goals)}</span>}
          </div>
        )
      })}
    </div>
  )
}
