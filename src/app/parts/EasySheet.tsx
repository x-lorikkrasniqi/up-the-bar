import { remindEasyWeek, startEasyWeek } from '../../db/actions'
import { fullDate } from '../../logic/dates'
import { nextMonday } from '../../logic/easy'
import { easyTable } from '../../logic/easyAsk'
import type { Data } from '../../logic/types'
import { Button } from './Button'
import { Choices } from './Choices'
import { Sheet } from './Sheet'
import './Easy.css'

const WEEKS = [4, 6, 8]
const REMINDERS = [{ value: 'off', name: 'Off' }, ...WEEKS.map((n) => ({ value: String(n), name: `${n} weeks` }))]

const setsText = ([low, high]: [number, number]) => (low === high ? String(low) : `${low}–${high}`)

/** "Take an easy week": what changes, when it starts, and the reminder. */
export function EasySheet({ data, today, onClose }: { data: Data; today: string; onClose: () => void }) {
  const { lifts, sets } = easyTable(data)
  const { unit, easyReminder } = data.settings
  const monday = nextMonday(today)
  const start = (day: string) => {
    onClose()
    void startEasyWeek(day)
  }
  return (
    <Sheet label="Take an easy week" onClose={onClose}>
      <h2 className="easy-title">Take an easy week</h2>
      <p className="easy-text">
        Some lifters call it a deload. Same workouts for 7 days, with less weight and fewer sets. Your goals wait for you.
      </p>
      {sets && (
        <table className="easy-table">
          <thead><tr><th aria-label="Exercise" /><th>Normal</th><th>Easy week</th></tr></thead>
          <tbody>
            {lifts.map((lift) => (
              <tr key={lift.id}>
                <th scope="row">{lift.name}</th>
                <td>{lift.normal} {unit}</td>
                <td>{lift.easy} {unit}</td>
              </tr>
            ))}
            <tr>
              <th scope="row">Sets of each</th>
              <td>{setsText(sets.normal)}</td>
              <td>{setsText(sets.easy)}</td>
            </tr>
          </tbody>
        </table>
      )}
      <Button className="easy-now" onClick={() => start(today)}>Start today</Button>
      <Button kind="dark" className="button-plain easy-monday" onClick={() => start(monday)}>Start on {fullDate(monday)}</Button>
      <div className="easy-remind">
        <p>Reminder every few weeks</p>
        <Choices label="Reminder every few weeks" columns={4} options={REMINDERS}
          value={easyReminder ? String(easyReminder.weeks) : 'off'}
          onPick={(value) => void remindEasyWeek(value === 'off' ? null : Number(value))} />
      </div>
    </Sheet>
  )
}
