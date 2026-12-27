// Words the loaded books bring along: names of their tags, power sources, eras
// and skills. They are read far from any component, so they are kept here,
// renewed by the library as the books change.
import type { Book } from '@/types/book'
import type { LocalizedText } from '@/types/entry'
import { legacySources } from '@/lib/legacyRules'
import { rulesOf } from '@/lib/rules'
import { fold } from '@/lib/text'

interface PowerSource {
  /** Key of the skill rolled. */
  skill: string
  /** Its names, folded, for skills typed in by hand. */
  names: string[]
}

let labels = new Map<string, LocalizedText>()
let sources = new Map<string, PowerSource>()
let eras: string[] = []
let skills = new Set<string>()

const namesOf = (text: LocalizedText | undefined) =>
  (typeof text === 'string' ? [text] : Object.values(text ?? {})).map(fold)

export function setVocabulary(books: Record<string, Book>): void {
  labels = new Map()
  sources = new Map()
  eras = []
  skills = new Set()
  const all = Object.values(books)
  const byKey = new Map(
    all.flatMap((b) => b.entries.filter((e) => e.type === 'skill').map((e) => [e.key, e] as const)),
  )
  for (const e of byKey.values()) for (const n of namesOf(e.name)) skills.add(n)
  for (const book of all) {
    const rules = rulesOf(book)
    for (const [slug, name] of Object.entries(rules.labels ?? {})) labels.set(slug, name)
    for (const s of rules.powerSources ?? legacySources(book)) {
      sources.set(s.id, { skill: s.skill, names: namesOf(byKey.get(s.skill)?.name) })
      if (!labels.has(s.id)) labels.set(s.id, s.name)
    }
    if (!eras.length) {
      const table = book.entries.find((e) => Array.isArray(e.fields?.eras))?.fields?.eras
      if (Array.isArray(table)) eras = table.map((x) => String(x?.code))
    }
  }
}

/** What a book calls one of its tags or bare values. */
export const bookLabel = (slug: string): LocalizedText | undefined => labels.get(slug)
export const powerSource = (id: string | undefined) => (id ? sources.get(id) : undefined)
/** Position of an era, oldest first; those no book names go last. */
export const eraRank = (code: string) => (eras.indexOf(code) + 1 || Infinity) - 1
/** Whether some loaded book has a skill of this folded name. */
export const isBookSkill = (name: string) => skills.has(name)
