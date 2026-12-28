import { useEffect, useRef } from 'react'
import type { View } from '../../logic/session'

/** One row for each set: last time on top, today below. */
export function SetRows({ view, active, onPick }: { view: View; active: number; onPick: (index: number) => void }) {
  const { low, high, rows, last } = view
  const list = useRef<HTMLDivElement>(null)
  // On a short phone the open set could be behind the panel.
  useEffect(() => {
    if (active > 0) list.current?.querySelector('.set[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [active])
  const cells = Array.from({ length: high - low + 1 }, (_, i) => low + i)
  // A number above every cell, or above every second one, and so on.
  const every = Math.ceil(cells.length / 7)
  const style = { '--cells': cells.length, '--gap': cells.length > 15 ? '1px' : '3px' }
  return (
    <div ref={list} className="sets" style={style}>
      <div className="sets-head" aria-hidden="true">
        <span>Set</span>
        <div className="sets-cells">
          {cells.map((reps, i) => (
            <span key={reps}>{i % every === 0 ? reps : ''}</span>
          ))}
        </div>
        <div className="sets-numbers"><span>Last</span><span>Today</span></div>
      </div>
      {rows.map((row) => {
        const on = row.index === active
        const reps = row.done?.reps
        const label = `Set ${row.index + 1}, last time ${row.last ?? 'none'}, ` +
          (reps !== undefined ? `today ${reps}, tap to change` : last ? `goal ${row.goal}` : 'not done yet')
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
                        : reps === undefined && last && row.goal === cell
                          ? 'set-now set-now-goal'
                          : 'set-now'
                    }
                    style={{ '--i': i }}
                  />
                </span>
              ))}
            </span>
            <span className="sets-numbers">
              <span className="set-before">{row.last ?? '–'}</span>
              <span className={reps !== undefined ? 'set-today set-today-done' : 'set-today'}>
                {reps ?? (last ? row.goal : '–')}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
