import { daysBetween } from '../../logic/dates'
import { EASY_DAYS, easyOn } from '../../logic/easy'
import { link } from '../../logic/routes'
import type { Data } from '../../logic/types'
import './Easy.css'

/** The grey line on Home during an easy week. */
export function EasyStrip({ data, today }: { data: Data; today: string }) {
  const week = easyOn(data, today)
  if (!week) return null
  return (
    <a className="easy-strip" href={link({ page: 'plan' })}>
      <b>Easy week, day {daysBetween(week.start, today) + 1} of {EASY_DAYS}</b>
      <span>Nothing to beat</span>
    </a>
  )
}
