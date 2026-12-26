// Modifications for weapons, armor and worn gear: which fit where, how many and
// up to which grade.
import type {
  Character,
  CharacterArmor,
  CharacterGear,
  CharacterWeapon,
  ItemMod,
} from '@/types/character'
import type { Entry, SourcedEntry } from '@/types/entry'
import { GRADES, gradesOf, slotsOf, type Grade } from '@/lib/grades'
import { entryField } from '@/lib/localized'

export type HostList = 'weapons' | 'armor' | 'gear'
export type Host = CharacterWeapon | CharacterArmor | CharacterGear

const PREFIX = 'modificacao-de-'
const AUGMENT = 'amplificacao'
/** Augments one person may use. */
const MAX_AUGMENTS = 2

/** The sort of item a modification goes in ("blaster"); none if it is not one. */
export function modKind(e: Entry): string | undefined {
  if (e.type !== 'gear' || !e.tags) return undefined
  if (e.tags.includes(AUGMENT)) return AUGMENT
  const kind = e.tags.find((t) => t.startsWith(PREFIX))?.slice(PREFIX.length)
  return kind === 'nave' ? undefined : kind
}

/** Enhanced items for ships: fitted in the ship builder, not carried. */
export const isShipUpgradeKey = (key: string) => /^gear:(sw-)?ap-ship-/.test(key)

export const isChassis = (e: Entry | undefined) => !!e?.tags?.includes('chassi')

/** Item kinds by the tags and keys that tell them apart. */
const WEAPON_KINDS: [string, RegExp][] = [
  ['blaster', /^(blaster|projeteis)$|blaster-chassis/],
  ['arma-de-luz', /^sabre-de-luz$|lightweapon-chassis|darksaber|inquisitor-saber/],
  ['vibroarma', /^vibroarma$|vibroweapon-chassis/],
]
const GEAR_KINDS: [string, RegExp][] = [
  ['foco', /focus-generator/],
  ['wristpad', /wristpad(?!s?-integrated)/],
  ['vibroarma', /handwraps/],
  ['armadura', /reinforced-chassis/],
  ['roupa', /^roupa$|cloak(?!shape)|robe|tunic|pants|clothes|cape|mantle|flightsuit/],
]

/** Kinds of modification an item takes; empty when it takes none. */
export function hostKinds(list: HostList, ...entries: (Entry | undefined)[]): string[] {
  const marks = entries.flatMap((e) => (e ? [e.key, ...(e.tags ?? [])] : []))
  const find = (kinds: [string, RegExp][]) =>
    kinds.find(([, re]) => marks.some((m) => re.test(m)))?.[0]
  if (list === 'armor') return ['armadura', AUGMENT]
  if (list === 'weapons') {
    if (marks.includes('explosivo')) return []
    const kind = find(WEAPON_KINDS)
    // Named and hand-made weapons may not say what they are: the player knows.
    return kind ? [kind] : WEAPON_KINDS.map(([k]) => k)
  }
  const kind = find(GEAR_KINDS)
  if (kind) return [kind, AUGMENT]
  // Belts, boots and the like take only what fits anything worn.
  return marks.includes('item-vestivel') ? [AUGMENT] : []
}

export function gradeLimit(item: { grade?: Grade }, entry: Entry | undefined): Grade {
  const own = item.grade ?? 'premium'
  // Ordinary items take Standard and Premium; a chassis takes up to its own.
  return isChassis(entry) || GRADES.indexOf(own) > GRADES.indexOf('premium') ? own : 'premium'
}

export function allowedGrades(mod: Entry, limit: Grade): Grade[] {
  return gradesOf(mod).filter((g) => GRADES.indexOf(g) <= GRADES.indexOf(limit))
}

export type ModProblem = 'slots' | 'grade' | 'repeated' | 'augments'

export function modProblems(c: Character, item: Host, limit: Grade, mod: Entry, find: (key: string) => Entry | undefined): ModProblem[] {
  const out: ModProblem[] = []
  const mods = item.mods ?? []
  if (mods.length >= (item.slots ?? 1)) out.push('slots')
  if (gradesOf(mod).length && !allowedGrades(mod, limit).length) out.push('grade')
  if (mods.some((m) => m.key === mod.key)) out.push('repeated')
  if (modKind(mod) === AUGMENT) {
    const worn = [...c.weapons, ...c.armor, ...c.gear].flatMap((i): ItemMod[] => i.mods ?? [])
    const augments = worn.filter((m) => {
      const e = m.key ? find(m.key) : undefined
      return e && modKind(e) === AUGMENT
    })
    if (augments.length >= MAX_AUGMENTS) out.push('augments')
  }
  return out
}

export function slotsFor(entry: Entry, grade: Grade | undefined): number | undefined {
  return isChassis(entry) ? slotsOf(entry, grade ?? 'standard') : undefined
}

const PLACEHOLDER = /^conforme a base|^as the base/i

/** An enhanced version of "any weapon" or "any armor" borrows a real one's numbers. */
export function needsBase(e: SourcedEntry): boolean {
  if (gradesOf(e).length === 0) return false
  if (e.type === 'weapon') return e.fields?.damage == null
  return (
    e.type === 'armor' &&
    ['armor', 'parry'].some((k) => PLACEHOLDER.test(entryField(e, k, 'pt-BR')))
  )
}

/** Whether `base` may be turned into the enhanced item `e`. */
export function fitsBase(e: SourcedEntry, base: SourcedEntry): boolean {
  if (base.type !== e.type || gradesOf(base).length > 0) return false
  if (e.type === 'armor') return (e.category === 'shield') === (base.category === 'shield')
  const wanted = hostKinds('weapons', e)
  const own = hostKinds('weapons', base)
  return own.length > 0 && (wanted.length > 1 || own.includes(wanted[0]))
}
