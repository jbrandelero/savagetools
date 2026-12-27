// Modifications for weapons, armor and worn gear: which fit where, how many and
// up to which grade. The kinds are the `rules.fittings` of the active books.
import type { Character, CharacterArmor, CharacterGear, CharacterWeapon } from '@/types/character'
import type { Entry, SourcedEntry } from '@/types/entry'
import type { FittingDef, Selector } from '@/types/rules'
import { gradeLevel, gradesOf, slotsOf, type Grade } from '@/lib/grades'
import { inCategory, matches } from '@/lib/rules'
import { entryField } from '@/lib/localized'

export type HostList = 'weapons' | 'armor' | 'gear'
export type Host = CharacterWeapon | CharacterArmor | CharacterGear

const LIST_TYPE: Record<HostList, string> = { weapons: 'weapon', armor: 'armor', gear: 'gear' }

export function fittingOf(fittings: FittingDef[], part: Entry): FittingDef | undefined {
  return fittings.find((f) => matches(part, f.part))
}

/**
 * Kinds of modification an item takes; empty when it takes none. An enhanced
 * item built from an ordinary one goes by both.
 */
export function fittingsFor(
  fittings: FittingDef[],
  list: HostList,
  ...sources: (Entry | undefined)[]
): FittingDef[] {
  const type = LIST_TYPE[list] as Entry['type']
  const known = sources.filter((e): e is Entry => !!e)
  // One typed in by hand only has the list it is in.
  const entries: Entry[] = known.length ? known : [{ id: '', key: '', type, name: '' }]
  if (entries.some((e) => fittingOf(fittings, e))) return []
  const any = (s: Selector) => entries.some((e) => matches(e, s))
  const stated = entries.flatMap((e): unknown[] =>
    Array.isArray(e.fields?.fittings) ? e.fields.fittings : [],
  )
  const open = fittings.filter((f) => !f.except?.some(any))
  const sure = open.filter((f) => stated.includes(f.id) || f.hosts.some(any))
  // Named and hand-made items may not say what they are: the player knows.
  return sure.length ? sure : open.filter((f) => f.unsure && any(f.unsure))
}

/** Highest grade `item` takes of a kind of modification; undefined = any. */
export function gradeLimit(
  f: FittingDef,
  item: { grade?: Grade },
  entry: Entry | undefined,
): Grade | undefined {
  if (!item.grade || !f.maxGrade) return item.grade ?? f.maxGrade
  // What is made to be modified goes by its own grade, however low.
  const made = !!entry && slotsOf(entry, item.grade) !== undefined
  return made || gradeLevel(item.grade, entry) > gradeLevel(f.maxGrade, entry)
    ? item.grade
    : f.maxGrade
}

export function allowedGrades(mod: Entry, limit: Grade | undefined): Grade[] {
  const grades = gradesOf(mod)
  if (!limit) return grades
  return grades.filter((g) => gradeLevel(g, mod) <= gradeLevel(limit, mod))
}

export type ModProblem = 'slots' | 'grade' | 'repeated' | 'perPerson'

export function modProblems(
  c: Character,
  item: Host,
  f: FittingDef,
  limit: Grade | undefined,
  mod: Entry,
  find: (key: string) => Entry | undefined,
): ModProblem[] {
  const out: ModProblem[] = []
  const mods = item.mods ?? []
  if (mods.length >= (item.slots ?? 1)) out.push('slots')
  if (gradesOf(mod).length && !allowedGrades(mod, limit).length) out.push('grade')
  if (mods.some((m) => m.key === mod.key)) out.push('repeated')
  if (f.perPerson !== undefined) {
    const used = [...c.weapons, ...c.armor, ...c.gear]
      .flatMap((i) => i.mods ?? [])
      .filter((m) => {
        const e = m.key ? find(m.key) : undefined
        return e && matches(e, f.part)
      })
    if (used.length >= f.perPerson) out.push('perPerson')
  }
  return out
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
export function fitsBase(fittings: FittingDef[], e: SourcedEntry, base: SourcedEntry): boolean {
  if (base.type !== e.type || gradesOf(base).length > 0) return false
  if (e.type === 'armor') return inCategory(e, 'shield') === inCategory(base, 'shield')
  const wanted = fittingsFor(fittings, 'weapons', e)
  const own = fittingsFor(fittings, 'weapons', base)
  return !wanted.length || own.some((f) => wanted.includes(f))
}
