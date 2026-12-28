import { useState } from 'react'
import { pressPadKey, type PadKey, type PadRules } from '../../logic/pad'
import { Button } from './Button'
import { Sheet } from './Sheet'
import './NumberPad.css'

const KEYS: PadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'delete']

interface Props {
  title: string
  unit: string
  doneText: string
  rules: PadRules
  /** The number to start from. The first key replaces it. */
  start?: number
  onDone: (value: number) => void
  onClose: () => void
}

export function NumberPad({ title, unit, doneText, rules, start, onDone, onClose }: Props) {
  const [text, setText] = useState(start === undefined ? '' : String(start))
  const [fresh, setFresh] = useState(true)

  const press = (key: PadKey) => {
    setText(pressPadKey(fresh ? '' : text, key, rules))
    setFresh(false)
  }

  return (
    <Sheet label={title} onClose={onClose}>
      <p className="pad-title">{title}</p>
      <p className="pad-value" role="status">
        {text || '0'}
        {unit && <span>{unit}</span>}
      </p>
      <div className="pad-keys">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            aria-label={key === 'delete' ? 'Delete' : key === '.' ? 'Point' : key}
            aria-disabled={key === '.' && rules.decimals === 0}
            onClick={() => press(key)}
          >
            {key === 'delete' ? '⌫' : key}
          </button>
        ))}
      </div>
      <Button className="pad-done" onClick={() => onDone(Number(text))}>
        {doneText}
      </Button>
    </Sheet>
  )
}
