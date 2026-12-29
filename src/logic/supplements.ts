import type { Data, Supplement } from './types'

export const tickId = (supplementId: string, day: string) => `${supplementId}:${day}`

export const isTaken = (data: Data, supplementId: string, day: string) =>
  data.supplementTicks.some((tick) => tick.supplementId === supplementId && tick.day === day)

/** By time of the day. */
export const inTimeOrder = (supplements: Supplement[]) =>
  [...supplements].sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name, 'en'))

const safe = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')

/** Calendar files allow 75 bytes on a line. The rest goes on the next one, after a space. */
function fold(line: string): string {
  const parts: string[] = []
  let part = ''
  let size = 0
  for (const letter of line) {
    const bytes = new TextEncoder().encode(letter).length
    if (size + bytes > 74) {
      parts.push(part)
      part = ''
      size = 0
    }
    part += letter
    size += bytes
  }
  return [...parts, part].join('\r\n ')
}

/** A daily reminder for the phone's calendar. The time has no time zone, so 09:00 stays 09:00 on a trip. */
export function calendarFile({ id, name, time }: Supplement, today: string, now: Date): string {
  const day = today.replaceAll('-', '')
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  const two = (n: number) => String(n).padStart(2, '0')
  // Some calendars refuse an event that has no length. It stays on the same day.
  const end = Math.min(hours * 60 + minutes + 5, 24 * 60 - 1)
  const late = hours * 60 + minutes >= 24 * 60 - 1
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Up the Bar//Supplements//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${id}@up-the-bar`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${day}T${two(hours)}${two(minutes)}00`,
    late ? 'DURATION:PT1M' : `DTEND:${day}T${two(Math.floor(end / 60))}${two(end % 60)}00`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${safe(name)}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${safe(name)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(fold).join('\r\n')
}
