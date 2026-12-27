// Enhanced items (`fields.grades`): one entry sold in several grades. The scale
// comes from the rules of the entry's book or of one it builds on.
import type { Book } from '@/types/book'
import type { Entry, LocalizedText, SourcedEntry } from '@/types/entry'
import type { EffectCaps, GradeDef, GradeRules } from '@/types/rules'
import { matches, rulesOf } from '@/lib/rules'

/** Id of a grade in its scale. */
export type Grade = string

// A grade is read far from any component (dice, the saved sheet), so the scales
// of the loaded books are kept here, renewed by the library as they change.
let byBook = new Map<string, GradeRules>()
let all: GradeRules[] = []
let version = 0

export function setGradeBooks(books: Record<string, Book>): void {
  const own = (id: string, seen: string[] = []): GradeRules | undefined => {
    const book = books[id]
    if (!book || seen.includes(id)) return undefined
    const grades = rulesOf(book).grades
    if (grades) return grades
    for (const r of book.requires ?? []) {
      const found = own(r, [...seen, id])
      if (found) return found
    }
    return undefined
  }
  byBook = new Map()
  for (const id of Object.keys(books)) {
    const grades = own(id)
    if (grades) byBook.set(id, grades)
  }
  all = [...new Set(byBook.values())]
  version++
}

/** Changes with the scales; what is worked out from them is out of date then. */
export const gradesVersion = () => version

function rulesFor(entry: Entry): GradeRules | undefined {
  const source = (entry as Partial<SourcedEntry>).source
  return (source && byBook.get(source)) || all[0]
}

function lookUp(grade: Grade, entry?: Entry): { def?: GradeDef; level: number; caps?: EffectCaps } {
  const own = entry && rulesFor(entry)
  for (const rules of own ? [own, ...all] : all) {
    const level = rules.scale.findIndex((g) => g.id === grade || g.formerly?.includes(grade))
    if (level >= 0) return { def: rules.scale[level], level, caps: rules.caps }
  }
  return { level: -1 }
}

export const gradeName = (grade: Grade, entry?: Entry): LocalizedText =>
  lookUp(grade, entry).def?.name ?? grade
/** The "G" in the item texts. */
export const gradeValue = (grade: Grade, entry?: Entry): number =>
  lookUp(grade, entry).def?.value ?? 1
/** Position in the scale, to compare grades. */
export const gradeLevel = (grade: Grade, entry?: Entry): number => lookUp(grade, entry).level
export const gradeCaps = (grade: Grade): EffectCaps | undefined => lookUp(grade).caps

/** Grades the item exists in, lowest first; empty for ordinary items. */
export function gradesOf(entry: Entry): Grade[] {
  const raw = entry.fields?.grades
  if (!Array.isArray(raw)) return []
  return (rulesFor(entry)?.scale ?? []).map((g) => g.id).filter((id) => raw.includes(id))
}

export function gradePrice(entry: Entry, grade: Grade): number {
  const times = rulesFor(entry)?.discounts?.find((d) => matches(entry, d.match))?.times ?? 1
  return (lookUp(grade, entry).def?.price ?? 0) * times
}

/** Modification slots at a grade: 1, or "2+G" for a chassis. */
export function slotsOf(entry: Entry, grade: Grade | undefined): number | undefined {
  const raw = entry.fields?.slots
  if (typeof raw === 'number') return raw
  if (typeof raw !== 'string') return undefined
  const g = grade ? gradeValue(grade, entry) : 1
  const terms = raw.split('+').map((x) => (/^\s*g\s*$/i.test(x) ? g : Number(x)))
  return terms.some(Number.isNaN) ? undefined : terms.reduce((a, b) => a + b, 0)
}
