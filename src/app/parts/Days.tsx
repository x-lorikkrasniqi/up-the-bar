import './Days.css'

export interface DayBox {
  key: string
  day: string
  mark: string
  /** A training day. */
  on: boolean
  /** In an easy week. */
  easy?: boolean
  label?: string
  onTap?: () => void
  /** The dashed box that adds a day. */
  add?: boolean
}

/** Small boxes for the days of a week or a cycle, seven in a row. */
export function Days({ days, picking = false }: { days: DayBox[]; picking?: boolean }) {
  return (
    <div className={picking ? 'days days-picking' : 'days'}>
      {days.map((box) => {
        const look = box.add ? 'day day-add' : box.on ? (box.easy ? 'day day-on day-easy' : 'day day-on') : 'day'
        const inside = (
          <>
            <span>{box.day}</span>
            <b>{box.mark}</b>
          </>
        )
        return box.onTap ? (
          <button key={box.key} type="button" className={look} aria-label={box.label}
            aria-pressed={picking ? box.on : undefined} onClick={box.onTap}>
            {inside}
          </button>
        ) : (
          <div key={box.key} className={look}>{inside}</div>
        )
      })}
    </div>
  )
}
