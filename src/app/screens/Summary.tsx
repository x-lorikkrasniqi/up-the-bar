import { useState } from 'react'
import { compare } from '../../logic/coach'
import { count, repsText, weightText } from '../../logic/text'
import { summaryOf } from '../../logic/session'
import type { Data } from '../../logic/types'
import { go } from '../nav'
import { Button } from '../parts/Button'
import './Results.css'

export function Summary({ data, sessionId }: { data: Data; sessionId: string }) {
  const session = data.sessions.find((one) => one.id === sessionId)
  const { unit } = data.settings
  /** The mint part is scrolled away. */
  const [scrolled, setScrolled] = useState(false)
  const summary = session && summaryOf(data, session)
  return (
    <main className={scrolled ? 'summary summary-scrolled' : 'summary'}>
      <div className="summary-scroll" onScroll={(event) => {
        const head = event.currentTarget.querySelector<HTMLElement>('.summary-head')
        setScrolled(head !== null && event.currentTarget.scrollTop >= head.offsetHeight)
      }}>
        {session && summary && (
          <>
            <header className="summary-head">
              <h1>Workout done</h1>
              <p>{session.name}{summary.records > 0 && `, ${count(summary.records, 'new record')}`}</p>
              <div>
                <span><b>{summary.minutes}</b>{summary.minutes === 1 ? 'minute' : 'minutes'}</span>
                <span><b>{summary.sets}</b>{summary.sets === 1 ? 'set' : 'sets'}</span>
                <span><b>{summary.lifted.toLocaleString('en-US')}</b>{unit} lifted</span>
              </div>
            </header>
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
          </>
        )}
      </div>
      <div className="page-foot">
        <Button onClick={() => go({ page: 'today' })}>Done</Button>
      </div>
    </main>
  )
}
