// Requirements of an entry: a list of conditions that must all hold. They come
// from `fields.req` or, without it, from the `requirements` text and the Rank.
import type { Character } from '@/types/character'
import { isEquipment, RANKS, type Entry, type Rank } from '@/types/entry'
import { rankOf, SKILLS } from '@/lib/swade'
import { fold } from '@/lib/text'
import { ATTRIBUTE_NAMES } from '@/lib/effects'
import { ARCANE_SKILL, isNamed, requirementsFromText } from '@/lib/reqText'

export interface Req {
  rank?: Rank
  /** Any one of these edges. */
  edge?: string[]
  /** Any one of these hindrances. */
  hindrance?: string[]
  /** Any one of these traits, by name, at `die` or better. */
  trait?: string[]
  die?: number
  /** Any one of these powers. */
  power?: string[]
  /** Any one of these ancestries. */
  ancestry?: string[]
  any?: Req[]
  /** Alone, a narrative condition, checked by the table; else, how to say it. */
  text?: string
}

/** `ask` = the app cannot tell; the table decides. */
export type ReqStatus = 'ok' | 'ask' | 'no'

const strings = (v: unknown): string[] | undefined =>
  typeof v === 'string'
    ? [v]
    : Array.isArray(v)
      ? v.filter((x): x is string => typeof x === 'string')
      : undefined

function parseReq(raw: unknown): Req {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    rank: RANKS.includes(o.rank as Rank) ? (o.rank as Rank) : undefined,
    edge: strings(o.edge),
    hindrance: strings(o.hindrance),
    trait: strings(o.trait),
    die: typeof o.die === 'number' ? o.die : undefined,
    power: strings(o.power),
    ancestry: strings(o.ancestry),
    any: Array.isArray(o.any) ? o.any.map(parseReq) : undefined,
    text: typeof o.text === 'string' ? o.text : undefined,
  }
}

export function requirementsOf(entry: Entry): Req[] {
  const raw = entry.fields?.req
  if (Array.isArray(raw)) return raw.map(parseReq)
  // Enhanced items only name the Rank they are meant for.
  const rank = entry.fields?.rank as Rank
  if (isEquipment(entry.type)) return RANKS.includes(rank) ? [{ rank }] : []
  return requirementsFromText(entry)
}

/** Level of the trait a book calls `name`; 0 when the character lacks it. */
function traitStep(c: Character, name: string): number {
  const wanted = fold(name)
  if (ARCANE_SKILL.includes(wanted))
    return c.skills.find((s) => s.id === c.arcaneSkillId)?.step ?? 0
  const attribute = ATTRIBUTE_NAMES[wanted]
  if (attribute) return c.attributes[attribute]
  const ref = SKILLS.find((s) => fold(s.pt) === wanted || fold(s.en) === wanted)?.id
  const skill = c.skills.find((s) => (ref && s.ref === ref) || fold(s.name) === wanted)
  return skill?.step ?? 0
}

/** One of `keys` is on the list, by key or, when written by hand, by name. */
const listed = (list: { key?: string; name: string }[], keys: string[]): boolean =>
  list.some((x) => (x.key ? keys.includes(x.key) : isNamed(x.name, keys)))

export function checkReq(c: Character, r: Req): ReqStatus {
  if (r.any) {
    const results = r.any.map((x) => checkReq(c, x))
    return results.includes('ok') ? 'ok' : results.includes('ask') ? 'ask' : 'no'
  }
  if (r.rank)
    // "Born a Hero": Ranks do not matter while the character is being made.
    return (c.rules.includes('bornHero') && !c.advances.length) ||
      RANKS.indexOf(rankOf(c.advances.length)) >= RANKS.indexOf(r.rank) ? 'ok' : 'no'
  if (r.edge) return listed(c.edges, r.edge) ? 'ok' : 'no'
  if (r.hindrance) return listed(c.hindrances, r.hindrance) ? 'ok' : 'no'
  if (r.ancestry) {
    // An ancestry written by hand has no key to compare.
    if (!c.ancestry.key)
      return !c.ancestry.name ? 'no' : isNamed(c.ancestry.name, r.ancestry) ? 'ok' : 'ask'
    return r.ancestry.includes(c.ancestry.key) ? 'ok' : 'no'
  }
  if (r.power) return listed(c.powers, r.power) ? 'ok' : 'no'
  if (r.trait) {
    const needed = ((r.die ?? 4) - 2) / 2
    return r.trait.some((name) => traitStep(c, name) >= needed) ? 'ok' : 'no'
  }
  // Narrative, or a form this version does not know.
  return 'ask'
}

export function checkRequirements(c: Character, entry: Entry): { unmet: Req[]; ask: Req[] } {
  const all = requirementsOf(entry)
  return {
    unmet: all.filter((r) => checkReq(c, r) === 'no'),
    ask: all.filter((r) => checkReq(c, r) === 'ask'),
  }
}

const MAX_NAMES = 3

/** "Lutar ou Atirar d8+" */
export function reqLabel(
  r: Req,
  words: { ranks: Record<Rank, string>; or: string },
  nameOf: (key: string) => string,
): string {
  const either = (all: string[]) => {
    // Books that share an entry give the same name twice.
    const names = [...new Set(all)]
    return (
      names.slice(0, MAX_NAMES).join(` ${words.or} `) + (names.length > MAX_NAMES ? '…' : '')
    )
  }
  if (r.text) return r.text
  if (r.any) return r.any.map((x) => reqLabel(x, words, nameOf)).join(` ${words.or} `)
  if (r.rank) return words.ranks[r.rank]
  if (r.edge) return either(r.edge.map(nameOf))
  if (r.hindrance) return either(r.hindrance.map(nameOf))
  if (r.power) return either(r.power.map(nameOf))
  if (r.ancestry) return either(r.ancestry.map(nameOf))
  if (r.trait) return `${either(r.trait)} d${r.die ?? 4}+`
  return '?'
}
