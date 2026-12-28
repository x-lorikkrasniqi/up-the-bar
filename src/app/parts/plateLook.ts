const HEIGHTS: Record<number, [width: number, height: number]> = {
  45: [16, 86], 35: [14, 74], 25: [18, 86], 20: [16, 86], 15: [14, 74], 10: [13, 62], 5: [11, 48], 2.5: [9, 38], 1.25: [8, 30],
}
const LB: Record<number, [width: number, height: number]> = { 25: [13, 62], 10: [11, 48], 5: [9, 38], 2.5: [8, 30] }

export const plateSize = (plate: number, unit: 'kg' | 'lb') => (unit === 'lb' && LB[plate]) || HEIGHTS[plate] || [8, 30]
export const plateColour = (plate: number, unit: 'kg' | 'lb') => `var(--plate-${unit}-${String(plate).replace('.', '-')})`
