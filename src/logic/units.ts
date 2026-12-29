import type { Unit } from './types'

const KG_IN_LB = 0.45359237

/** Removes tiny floating point errors. */
export const clean = (value: number) => Math.round(value * 100) / 100

export const toKg = (value: number, unit: Unit) => (unit === 'kg' ? value : value * KG_IN_LB)

export function convert(value: number, from: Unit, to: Unit): number {
  if (from === to) return value
  return from === 'kg' ? value / KG_IN_LB : value * KG_IN_LB
}

const KM_IN_MILE = 1.609344

/** Distances and speeds. "kg" stands for km, "lb" for miles. */
export function convertDistance(value: number, from: Unit, to: Unit): number {
  if (from === to) return value
  return from === 'kg' ? value / KM_IN_MILE : value * KM_IN_MILE
}

/** For showing old sets: exact in their own unit, one decimal in the other one. */
export function show(value: number, from: Unit, to: Unit): number {
  return from === to ? value : Math.round(convert(value, from, to) * 10) / 10
}
