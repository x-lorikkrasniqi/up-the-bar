import { Button } from './Button'
import { Sheet } from './Sheet'

interface Props {
  title: string
  text: string
  yes: string
  no: string
  /** Coral, for deleting and replacing. */
  danger?: boolean
  onYes: () => void
  onNo: () => void
}

/** A question in a sheet with two answers. */
export function Ask({ title, text, yes, no, danger = false, onYes, onNo }: Props) {
  return (
    <Sheet label={title} onClose={onNo}>
      <h2>{title}</h2>
      <p className="sheet-text">{text}</p>
      <Button kind={danger ? 'danger' : 'main'} onClick={onYes}>
        {yes}
      </Button>
      <Button kind="dark" size="medium" className="button-plain" onClick={onNo}>
        {no}
      </Button>
    </Sheet>
  )
}
