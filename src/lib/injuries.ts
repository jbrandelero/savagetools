// The Injury Table: what each result does to the character, until it heals.
import { fold } from '@/lib/text'
import type { ItemEffects } from '@/lib/effects'
import type { Injury, InjuryKind } from '@/types/character'
import { newId } from '@/lib/id'

export const INJURIES: InjuryKind[] = [
  'unmentionables',
  'arm',
  'agility',
  'vigor',
  'strength',
  'leg',
  'scar',
  'eye',
  'smarts',
]

/** 2d6 on the table, and 1d6 more where it asks for one. */
export function injuryAt(roll: number, detail: number): InjuryKind {
  if (roll <= 2) return 'unmentionables'
  if (roll <= 4) return 'arm'
  if (roll <= 9) return detail <= 2 ? 'agility' : detail <= 4 ? 'vigor' : 'strength'
  if (roll <= 11) return 'leg'
  return detail <= 3 ? 'scar' : detail <= 5 ? 'eye' : 'smarts'
}

const d6 = () => 1 + Math.floor(Math.random() * 6)

export function rollInjury(): { faces: number[]; injury: Injury } {
  const faces = [d6(), d6()]
  const kind = injuryAt(faces[0] + faces[1], d6())
  return { faces, injury: { id: newId(), kind, permanent: false } }
}

const PERSUASION = ['persuadir', 'persuasion']
const ATHLETICS = ['atletismo', 'athletics']
const both = (names: string[], n: number) => Object.fromEntries(names.map((x) => [fold(x), n]))

/** What the injuries change, as effects like those of any trait. */
export function injuryEffects(list: Injury[]): ItemEffects[] {
  const count = (k: InjuryKind) => list.filter((i) => i.kind === k).length
  const legs = count('leg')
  return [
    // One leg is the Slow Hindrance (Minor); the second makes it Major.
    ...(legs ? [{ pace: legs > 1 ? -2 : -1, running: -1 }] : []),
    ...(legs > 1 ? [{ rolls: both(ATHLETICS, -2) }] : []),
    ...(count('scar') ? [{ rolls: both(PERSUASION, -2) }] : []),
  ]
}

/** Die types lost by an attribute; never below d4. */
export const injuredBy = (list: Injury[], attribute: string): number =>
  list.filter((i) => i.kind === attribute).length
