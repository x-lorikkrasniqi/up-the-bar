import { useEffect, useRef } from 'react'
import { blockNumbers } from '../../logic/goals'
import type { View } from '../../logic/session'

/** One row for each set: last time on top, today below. */
export function SetRows({ view, active, onPick }: { view: View; active: number; onPick: (index: number) => void }) {
  const { low, high, rows } = view
  /** There is a number to aim for. */
  const aim = view.last !== undefined || view.easy
  /** Nothing to compare with today. */
  const alone = view.back || view.easy
  const list = useRef<HTMLDivElement>(null)
  // On a short phone the open set could be behind the panel.
  useEffect(() => {
    if (active > 0) list.current?.querySelector('.set[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [active])
  const shown = rows.flatMap((row) => [row.done?.reps, row.last, aim && !row.done ? row.goal : undefined])
  const cells = blockNumbers({ low, high }, shown.filter((reps) => reps !== undefined))
  // A number above every cell, or above every second one, and so on. The bottom of the range always has one.
  const every = Math.ceil(cells.length / 7)
  const style = { '--cells': cells.length, '--gap': cells.length > 15 ? '1px' : '3px' }
  return (
    <div ref={list} className="sets" style={style}>
      <div className="sets-head" aria-hidden="true">
        <span>Set</span>
        <div className="sets-cells">
          {cells.map((reps) => (
            <span key={reps}>{(reps - low) % every === 0 ? reps : ''}</span>
          ))}
        </div>
        <div className="sets-numbers"><span>{alone ? '' : 'Last'}</span><span>Today</span></div>
      </div>
      {rows.map((row) => {
        const on = row.index === active
        const reps = row.done?.reps
        const label = `Set ${row.index + 1}, ` + (alone ? '' : `last time ${row.last ?? 'none'}, `) +
          (reps !== undefined ? `today ${reps}, tap to change` : aim ? `goal ${row.goal}` : 'not done yet')
        return (
          <button key={row.index} type="button" className="set" aria-label={label} aria-current={on || undefined}
            onClick={() => onPick(row.index)}>
            <span className="set-number">{row.index + 1}</span>
            <span className="sets-cells">
              {cells.map((cell, i) => (
                <span key={cell} className="set-cell">
                  <span className={row.last !== undefined && row.last >= cell ? 'set-last set-last-on' : 'set-last'} />
                  <span
                    className={
                      reps !== undefined && reps >= cell
                        ? 'set-now set-now-on'
                        : reps === undefined && aim && row.goal === cell
                          ? 'set-now set-now-goal'
                          : 'set-now'
                    }
                    style={{ '--i': i }}
                  />
                </span>
              ))}
            </span>
            <span className="sets-numbers">
              <span className="set-before">{alone ? '' : (row.last ?? '–')}</span>
              <span className={reps !== undefined ? 'set-today set-today-done' : 'set-today'}>
                {reps ?? (aim ? row.goal : '–')}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
