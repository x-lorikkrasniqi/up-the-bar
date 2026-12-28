import type { ReactNode } from 'react'
import { link, type Route } from '../../logic/routes'
import { Icon } from './Icon'

export function PageHead({ title, back, backLabel, children }: {
  title: string
  back: Route
  backLabel: string
  children?: ReactNode
}) {
  return (
    <header className="page-head">
      <a href={link(back)} aria-label={backLabel}>
        <Icon name="back" size={24} />
      </a>
      <h1>{title}</h1>
      {children}
    </header>
  )
}
