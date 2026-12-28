import { plateColour, plateSize } from './plateLook'
import './BarPicture.css'

/** One side of the bar. `onMint` is the big black one on "weight goes up". */
export function BarPicture({ plates, unit, onMint = false }: { plates: number[]; unit: 'kg' | 'lb'; onMint?: boolean }) {
  const scale = onMint ? 1.7 : 1
  return (
    <div className={onMint ? 'bar-picture bar-picture-mint' : 'bar-picture'} aria-hidden="true">
      <span className="bar-shaft" />
      <span className="bar-collar" />
      {plates.map((plate, i) => {
        const [width, height] = plateSize(plate, unit)
        return (
          <span
            key={`${i}-${plate}`}
            className="bar-plate"
            style={{ width: width * scale, height: height * scale, background: plateColour(plate, unit) }}
          />
        )
      })}
      <span className="bar-sleeve" />
    </div>
  )
}

export function DumbbellPicture({ onMint = false }: { onMint?: boolean }) {
  return (
    <div className={onMint ? 'dumbbell dumbbell-mint' : 'dumbbell'} aria-hidden="true">
      <span /><span /><span /><span /><span />
    </div>
  )
}
