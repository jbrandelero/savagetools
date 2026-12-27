// Savage Worlds dice: every die "aces" (rolls again and adds) on its maximum.

export interface DieRoll {
  sides: number
  /** Every face rolled, aces included. */
  faces: number[]
  total: number
}

export interface ModPart {
  label: string
  value: number
}

export interface TraitRoll {
  kind: 'trait'
  /** Usually one; several when firing at a Rate of Fire above 1. */
  dice: DieRoll[]
  /** Absent for Extras, who roll no Wild Die. */
  wild?: DieRoll
  /** Added to every total (Conviction). */
  bonus?: DieRoll
  parts: ModPart[]
  /** Best result, modifiers included. */
  total: number
  /** One result per die rolled, best first (the Wild Die may replace one). */
  totals: number[]
  /** The Wild Die and more than half of the trait dice came up 1. An Extra
   *  confirms it with a 1 on a d6. */
  critical: boolean
}

export interface DamageRoll {
  kind: 'damage'
  dice: DieRoll[]
  flat: number
  total: number
}

export function rollDie(sides: number): DieRoll {
  const faces: number[] = []
  let face: number
  do {
    face = 1 + Math.floor(Math.random() * sides)
    faces.push(face)
  } while (face === sides && sides > 1 && faces.length < 100)
  return { sides, faces, total: faces.reduce((a, b) => a + b, 0) }
}

/** Die size and flat bonus behind a trait step (see `Step`). */
export function stepDie(step: number): { sides: number; mod: number } {
  if (step <= 0) return { sides: 4, mod: -2 }
  if (step <= 5) return { sides: 2 + step * 2, mod: 0 }
  return { sides: 12, mod: step - 5 }
}

export function signed(n: number): string {
  return n < 0 ? `−${-n}` : `+${n}`
}

export function stepLabel(step: number): string {
  const { sides, mod } = stepDie(step)
  return `d${sides}${mod ? signed(mod) : ''}`
}

/** `parts` are the situational modifiers; the step's own bonus is added here. */
export function rollTrait(
  step: number,
  wildCard: boolean,
  parts: ModPart[],
  stepBonusLabel: string,
  count = 1,
  /** Sides of a die added to the total; 0 = none. */
  extraDie = 0,
): TraitRoll {
  const { sides, mod } = stepDie(step)
  const all = [
    ...(mod ? [{ label: stepBonusLabel, value: mod }] : []),
    ...parts.filter((p) => p.value !== 0),
  ]
  const dice = Array.from({ length: Math.max(1, count) }, () => rollDie(sides))
  const wild = wildCard ? rollDie(6) : undefined
  const extra = extraDie ? rollDie(extraDie) : undefined
  const bonus = all.reduce((sum, p) => sum + p.value, 0) + (extra?.total ?? 0)
  const totals = [...dice, ...(wild ? [wild] : [])]
    .map((d) => d.total + bonus)
    .sort((a, b) => b - a)
    .slice(0, dice.length)
  const ones = dice.filter((d) => d.faces[0] === 1).length
  return {
    kind: 'trait',
    dice,
    wild,
    bonus: extra,
    parts: all,
    total: totals[0],
    totals,
    critical: ones * 2 > dice.length && (wild ? wild.faces[0] : rollDie(6).faces[0]) === 1,
  }
}

/** Raises over a target number; -1 = failure, 0 = plain success. */
export function raises(total: number, target: number): number {
  return total < target ? -1 : Math.floor((total - target) / 4)
}

export interface DamageFormula {
  /** Sides of each die to roll. */
  dice: number[]
  flat: number
}

/**
 * Read a damage string as printed in the books: "2d6+1", "Str+d8", "For+d6".
 * Returns null when it is anything else ("1-3d6", "Special", ...), so the UI
 * never offers a roll it would get wrong. On Strength-based weapons no damage
 * die can be larger than the Strength die.
 */
export function parseDamage(text: string, strengthStep: number): DamageFormula | null {
  let rest = text
    .toLowerCase()
    .replace(/\s*(?:\([^)]*\)|[sml]bt)\s*$/, '') // size class "(III)" or blast template
   .replace(/\s+/g, '').replace(/[−–]/g, '-')
  if (!rest) return null
  const dice: number[] = []
  let flat = 0
  let first = true
  let cap = Infinity
  while (rest) {
    const m = rest.match(/^([+-]?)(?:(\d{0,2})d(\d{1,3})|(força|forca|for|strength|str)\.?|(\d{1,3}))(?![a-z0-9])/)
    if (!m || (!first && !m[1])) return null
    const negative = m[1] === '-'
    if (m[3]) {
      if (negative || Number(m[3]) < 2) return null
      for (let i = 0; i < Number(m[2] || 1); i++) dice.push(Number(m[3]))
    } else if (m[4]) {
      if (negative) return null
      const str = stepDie(strengthStep)
      dice.push(str.sides)
      flat += str.mod
      cap = str.sides
    } else flat += negative ? -Number(m[5]) : Number(m[5])
    rest = rest.slice(m[0].length)
    first = false
  }
  return dice.length ? { dice: dice.map((d) => Math.min(d, cap)), flat } : null
}

/** Shotguns lose dice with distance: 3d6, 2d6 and 1d6 ("1-3d6"). */
const SHOTGUN = /^\s*1\s*[-–]\s*3d6/i
export const isShotgun = (damage: string): boolean => SHOTGUN.test(damage)
export const shotgunDamage = (damage: string, range: number): string =>
  isShotgun(damage) ? `${Math.max(1, 3 - range)}d6` : damage

/** The die a raise adds to damage: d6, or bigger with what improves it. */
export const raiseSides = (steps = 0): number => Math.min(12, 6 + 2 * steps)

/** `better` is what a weapon adds to a raise: a bigger die or flat damage. */
export function rollDamage(
  formula: DamageFormula,
  raise: boolean,
  better: { raiseDie?: number; raiseDamage?: number; extraDie?: number } = {},
): DamageRoll {
  const extra = raiseSides(better.raiseDie)
  const dice = [...formula.dice, ...(raise ? [extra] : []), ...(better.extraDie ? [better.extraDie] : [])].map(
    rollDie,
  )
  const flat = formula.flat + (raise ? (better.raiseDamage ?? 0) : 0)
  return {
    kind: 'damage',
    dice,
    flat,
    total: dice.reduce((sum, d) => sum + d.total, 0) + flat,
  }
}
