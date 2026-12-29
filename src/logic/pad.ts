export type PadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'delete'

export interface PadRules {
  /** Most digits before the point. */
  digits: number
  /** Most digits after the point. 0 means whole numbers only. */
  decimals: number
}

export const REPS: PadRules = { digits: 2, decimals: 0 }
/** 22.5 minutes is 22:30. */
export const MINUTES: PadRules = { digits: 3, decimals: 2 }
export const DISTANCE: PadRules = { digits: 3, decimals: 2 }
export const WEIGHT: PadRules = { digits: 4, decimals: 2 }

/** The text on the pad after a key. Returns the same text when the key does not fit. */
export function pressPadKey(text: string, key: PadKey, rules: PadRules): string {
  if (key === 'delete') return text.slice(0, -1)

  if (key === '.') {
    if (rules.decimals === 0 || text.includes('.')) return text
    return (text || '0') + '.'
  }

  const next = text === '0' ? key : text + key
  const [whole = '', part = ''] = next.split('.')
  return whole.length > rules.digits || part.length > rules.decimals ? text : next
}
