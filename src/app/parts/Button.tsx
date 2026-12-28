import type { ComponentProps } from 'react'
import './Button.css'

interface Props extends ComponentProps<'button'> {
  /** main: the one mint button. light: cream. quiet: panel colour. dark: black, on a panel. danger: coral, for deleting. */
  kind?: 'main' | 'light' | 'quiet' | 'dark' | 'danger'
  /** large 64, medium 56, small 44 px high. */
  size?: 'large' | 'medium' | 'small'
}

export function Button({ kind = 'main', size = 'large', className = '', type = 'button', ...rest }: Props) {
  return <button type={type} className={`button button-${kind} button-${size} ${className}`} {...rest} />
}
