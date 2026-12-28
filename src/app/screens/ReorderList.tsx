import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'

interface Row {
  id: string
  name: string
  content: ReactNode
}

interface Drag {
  id: string
  from: number
  startY: number
  /** How far the finger moved. */
  by: number
  /** The height of one row, with its line. */
  height: number
}

const move = <T,>(list: T[], from: number, to: number) => {
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

/**
 * Rows with a handle to drag them. The rows only slide while dragging and change places at the end.
 * The handle is a slider for screen readers and the keyboard: up and down move the row.
 */
export function ReorderList({ rows, onOrder }: { rows: Row[]; onOrder: (ids: string[]) => void }) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const last = rows.length - 1
  const place = (d: Drag) => Math.min(last, Math.max(0, d.from + Math.round(d.by / d.height)))
  const ids = rows.map((row) => row.id)

  const start = (event: PointerEvent<HTMLElement>, id: string, from: number) => {
    if (event.button !== 0 || rows.length < 2) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const height = list.current!.getBoundingClientRect().height / rows.length
    setDrag({ id, from, startY: event.clientY, by: 0, height })
  }
  const slide = (event: PointerEvent<HTMLElement>) => {
    if (drag) setDrag({ ...drag, by: event.clientY - drag.startY })
  }
  const drop = () => {
    if (!drag) return
    const to = place(drag)
    if (to !== drag.from) onOrder(move(ids, drag.from, to))
    setDrag(null)
  }
  const onKey = (event: KeyboardEvent, from: number) => {
    const to =
      event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? from - 1
      : event.key === 'ArrowDown' || event.key === 'ArrowRight' ? from + 1
      : null
    if (to === null) return
    event.preventDefault()
    if (to >= 0 && to <= last) onOrder(move(ids, from, to))
  }

  const shift = (index: number, id: string): number => {
    if (!drag) return 0
    if (id === drag.id) return Math.min((last - drag.from) * drag.height, Math.max(-drag.from * drag.height, drag.by))
    const to = place(drag)
    if (index > drag.from && index <= to) return -drag.height
    if (index < drag.from && index >= to) return drag.height
    return 0
  }

  return (
    <div ref={list} className={drag ? 'reorder reorder-moving' : 'reorder'}>
      {rows.map((row, i) => (
        <div
          key={row.id}
          className={drag?.id === row.id ? 'workout-row workout-row-held' : 'workout-row'}
          style={drag ? { transform: `translateY(${shift(i, row.id)}px)` } : undefined}
        >
          <span
            className="reorder-handle"
            role="slider"
            tabIndex={0}
            aria-label={`Move ${row.name}`}
            aria-orientation="vertical"
            aria-valuemin={1}
            aria-valuemax={rows.length}
            aria-valuenow={i + 1}
            aria-valuetext={`${i + 1} of ${rows.length}`}
            onPointerDown={(event) => start(event, row.id, i)}
            onPointerMove={slide}
            onPointerUp={drop}
            onPointerCancel={() => setDrag(null)}
            onKeyDown={(event) => onKey(event, i)}
          >
            <svg className="icon" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14M5 15h14" /></svg>
          </span>
          {row.content}
        </div>
      ))}
    </div>
  )
}
