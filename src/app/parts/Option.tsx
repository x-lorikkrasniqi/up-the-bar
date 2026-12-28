import './Option.css'

interface Props {
  name: string
  text?: string
  side?: string
  on: boolean
  big?: boolean
  onPick: () => void
}

/** One answer in a list of answers. The chosen one is mint. */
export function Option({ name, text, side, on, big = false, onPick }: Props) {
  return (
    <button type="button" className={big ? 'option option-big' : 'option'} aria-pressed={on} onClick={onPick}>
      <span>
        <b>{name}</b>
        {text && <span>{text}</span>}
      </span>
      {side && <em>{side}</em>}
    </button>
  )
}
