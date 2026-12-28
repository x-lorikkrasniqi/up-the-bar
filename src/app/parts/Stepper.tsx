import './Stepper.css'

interface Props {
  /** What the number is, for screen readers, for example "rest time". */
  name: string
  value: string
  onLess: () => void
  onMore: () => void
  canLess?: boolean
  canMore?: boolean
}

export function Stepper({ name, value, onLess, onMore, canLess = true, canMore = true }: Props) {
  return (
    <div className="stepper" role="group" aria-label={name}>
      <button type="button" aria-label={`Less, ${name}`} aria-disabled={!canLess} onClick={() => canLess && onLess()}>
        −
      </button>
      <output>{value}</output>
      <button type="button" aria-label={`More, ${name}`} aria-disabled={!canMore} onClick={() => canMore && onMore()}>
        +
      </button>
    </div>
  )
}
