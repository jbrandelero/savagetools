import type { DamageRoll, TraitRoll } from '@/lib/dice'

/** What goes on the 3D table; the app has already decided the result. */
export interface Throw {
  id: string
  /** Every face in order: each one after the first is an ace. */
  dice: { sides: number; faces: number[]; wild: boolean }[]
  /** A Benny being spent, alone. */
  coin?: boolean
}

/** Beyond this the table would be a crowd, and the wait too long. */
const MOST_ACES = 6

export function diceOf(roll: TraitRoll | DamageRoll): Throw['dice'] {
  const wild = roll.kind === 'trait' ? roll.wild : undefined
  return [
    ...[...roll.dice, ...(roll.kind === 'trait' && roll.bonus ? [roll.bonus] : [])].map((d) => ({ sides: d.sides, faces: d.faces.slice(0, MOST_ACES), wild: false })),
    ...(wild ? [{ sides: wild.sides, faces: wild.faces.slice(0, MOST_ACES), wild: true }] : []),
  ]
}
