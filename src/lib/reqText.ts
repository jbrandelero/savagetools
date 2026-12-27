// Requirements written only as text ("Veterano, Bloquear, Lutar d8+"), read into
// the same form as `fields.req`. A piece counts only when it is a Rank, a known
// trait with a die, or the exact name of an entry of the loaded books. Anything
// else stays as text for the table to judge: a wrong guess would lock an option.
import type { Book } from '@/types/book'
import type { Entry, Rank } from '@/types/entry'
import type { Req } from '@/lib/requirements'
import { ATTRIBUTE_NAMES } from '@/lib/effects'
import { SKILLS } from '@/lib/swade'
import { fold } from '@/lib/text'

type Kind = 'edge' | 'hindrance' | 'ancestry' | 'power'
/** In order of preference, for a name that more than one of them uses. */
const KINDS: Kind[] = ['edge', 'hindrance', 'ancestry', 'power']

let keysByName: Record<Kind, Map<string, string[]>>
let namesByKey: Map<string, string[]>
let traits: Set<string>
let read: WeakMap<Entry, Req[]>

const clean = (s: string) => fold(s).replace(/\s+/g, ' ').trim()

export function setRequirementBooks(books: Record<string, Book>): void {
  keysByName = { edge: new Map(), hindrance: new Map(), ancestry: new Map(), power: new Map() }
  namesByKey = new Map()
  traits = new Set([
    ...Object.keys(ATTRIBUTE_NAMES).map(clean),
    ...SKILLS.flatMap((s) => [clean(s.pt), clean(s.en)]),
    ...ARCANE_SKILL,
  ])
  read = new WeakMap()
  for (const book of Object.values(books))
    for (const e of book.entries) {
      const names = [
        ...new Set((typeof e.name === 'string' ? [e.name] : Object.values(e.name)).map((n) => clean(n ?? ''))),
      ].filter(Boolean)
      if (e.type === 'skill') names.forEach((n) => traits.add(n))
      const kind = KINDS.find((k) => k === e.type)
      if (!kind) continue
      namesByKey.set(e.key, [...(namesByKey.get(e.key) ?? []), ...names])
      for (const n of names) {
        const keys = keysByName[kind].get(n) ?? []
        if (!keys.includes(e.key)) keysByName[kind].set(n, [...keys, e.key])
      }
    }
}

/** What the sheet calls "the arcane skill", whichever it is. */
export const ARCANE_SKILL = ['pericia arcana', 'arcane skill']

/** A row written by hand has no key, but may carry the name of the entry. */
export const isNamed = (name: string, keys: string[]): boolean =>
  keys.some((k) => namesByKey?.get(k)?.includes(clean(name)))

const RANK_NAMES: Record<string, Rank> = {
  novato: 'novice',
  novice: 'novice',
  experiente: 'seasoned',
  seasoned: 'seasoned',
  veterano: 'veteran',
  veteran: 'veteran',
  heroico: 'heroic',
  heroic: 'heroic',
  lendario: 'legendary',
  legendary: 'legendary',
}
const WILD_CARD = /^(carta selvagem|wild card)$/
const ANY_OF = /^(?:qualquer uma? (?:dentre|de|entre)|any(?: one)? of)[: ]+/i
const OR = /\s+(?:ou|or)\s+/i
const TRAIT = /^(.+?) d(4|6|8|10|12)\+?(?:\s+(?:para|for|to) .*)?$/i
/** "É necessário ter a perícia Ciências d10+" */
const LEAD = /^.*\b(?:perícia|skill) (?!arcan)(?=\S.* d\d)/i
const OR_HIGHER = /(d\d+) (?:ou (?:maior|mais)|or (?:higher|better))/gi
const ARCANE_BACKGROUND = /^(?:antecedente arcano|arcane background)(?: \((.+)\))?$/

function arcaneBackground(detail: string | undefined, raw: string): Req[] {
  const every = [...keysByName.edge].filter(([n]) => ARCANE_BACKGROUND.test(n))
  const base: Req = { text: raw.replace(/ \(.*/, ''), edge: [...new Set(every.flatMap(([, keys]) => keys))] }
  if (!base.edge?.length) return [{ text: raw }]
  if (!detail || /^(qualquer( uma?)?|any)$/.test(detail)) return [base]
  // A given kind: sure when it is one of the names, else the table decides.
  const wanted = detail.split(/, | ou | or /)
  const exact = every.filter(([n]) => wanted.includes(ARCANE_BACKGROUND.exec(n)?.[1] ?? '-'))
  return [base, { any: [...exact.map(([, edge]) => ({ edge })), { text: raw }] }]
}

/** One alternative; undefined when it is a bare trait, still missing its die. */
function readOne(raw: string, among = false): Req[] | undefined {
  const text = clean(raw)
  // "Código de Honra ou Heroico" offers two hindrances, not a Rank.
  if (RANK_NAMES[text] && !(among && keysByName.hindrance.has(text))) return [{ rank: RANK_NAMES[text] }]
  const trait = TRAIT.exec(raw.replace(LEAD, ''))
  if (trait && traits.has(clean(trait[1]))) return [{ trait: [trait[1].trim()], die: Number(trait[2]) }]
  const arcane = ARCANE_BACKGROUND.exec(text)
  if (arcane) return arcaneBackground(arcane[1], raw)
  const kind = KINDS.find((k) => keysByName[k].has(text))
  // A power may share its name with a skill, which is what a requirement means.
  if (kind && !(kind === 'power' && traits.has(text))) return [{ [kind]: keysByName[kind].get(text) }]
  return traits.has(text) ? undefined : [{ text: raw }]
}

/** "Atletismo, Lutar ou Atirar d6+": the die at the end serves them all. */
function readAny(parts: string[]): Req[] {
  const die = Number(TRAIT.exec(parts[parts.length - 1])?.[2]) || 0
  const options = parts.map((p) => {
    const all = readOne(p, parts.length > 1) ?? [die ? { trait: [p], die } : { text: p }]
    // Alternatives hold one condition each; the first is the one that decides.
    return all[0]
  })
  if (options.length === 1) return readOne(parts[0]) ?? options
  const same = options.every((o) => o.trait && o.die === options[0].die)
  return [same ? { trait: options.flatMap((o) => o.trait ?? []), die: options[0].die } : { any: options }]
}

function parse(text: string): Req[] {
  const pieces = text
    .replace(OR_HIGHER, '$1+')
    .split(/[,;]\s*(?![^(]*\))/)
    .map((p) => p.trim().replace(/\.$/, ''))
    .filter(Boolean)
  const out: Req[] = []
  let waiting: string[] = []
  let listing = false
  for (const piece of pieces) {
    if (WILD_CARD.test(clean(piece))) continue
    const start = ANY_OF.test(piece)
    if (start) listing = true
    const parts = piece.replace(ANY_OF, '').split(OR)
    const last = parts.length > 1
    if ((listing && !last) || (!last && readOne(parts[0]) === undefined)) {
      waiting.push(...parts)
      continue
    }
    out.push(...readAny([...waiting, ...parts]))
    waiting = []
    listing = false
  }
  if (waiting.length) out.push(...(listing ? readAny(waiting) : [{ text: waiting.join(', ') }]))
  return out
}

/** Conditions of an entry that has no `fields.req`. */
export function requirementsFromText(entry: Entry): Req[] {
  if (!read) return []
  const known = read.get(entry)
  if (known) return known
  const r = entry.requirements
  const text = typeof r === 'string' ? r : (r?.['pt-BR'] ?? r?.en ?? Object.values(r ?? {})[0])
  const list = text ? parse(text) : []
  if (entry.rank && (entry.type === 'edge' || entry.type === 'power') && !list.some((x) => x.rank))
    list.unshift({ rank: entry.rank })
  read.set(entry, list)
  return list
}
