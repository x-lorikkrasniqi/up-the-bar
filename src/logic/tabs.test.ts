import { expect, it } from 'vitest'
import { TABS, tabFromHash } from './tabs'

it('opens each tab from its address', () => {
  for (const tab of TABS) expect(tabFromHash(`#/${tab}`)).toBe(tab)
})

it('opens Today when the address is empty or unknown', () => {
  expect(tabFromHash('')).toBe('today')
  expect(tabFromHash('#/nothing')).toBe('today')
})
