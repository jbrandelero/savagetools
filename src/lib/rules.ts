// Reads the `rules` a book declares and answers what they say about an entry.
import type { Book, CategoryDef } from '@/types/book'
import type { Entry, LocalizedText, SourcedEntry } from '@/types/entry'
import type {
  BookRules,
  BuildDef,
  FittingDef,
  GradeRules,
  PartGroup,
  PowerSourceDef,
  Selector,
  TrackerDef,
} from '@/types/rules'
import { legacyRules } from '@/lib/legacyRules'

/** The steps that lead to an entry in the lists. */
export const treeOf = (e: Entry & { tree?: string[] }): string[] =>
  e.tree ?? e.path ?? [e.category, e.subcategory].filter((x): x is string => !!x)

/** The same, worked out with what its book says. */
export const placeIn = (book: Pick<Book, 'branch'>, e: Entry): string[] =>
  e.path ?? [...(book.branch ?? []), ...treeOf(e)]

/** Whether an entry is in a category, by itself or inside one its book made up. */
export const inCategory = (e: Entry, slug: string) =>
  e.category === slug || e.subcategory === slug || treeOf(e).includes(slug)

export function matches(e: Entry, s: Selector): boolean {
  return (
    (s.prefix === undefined || e.key.startsWith(`${s.prefix}:`)) &&
    (s.key === undefined || e.key === s.key) &&
    (s.type === undefined || e.type === s.type) &&
    (s.category === undefined || inCategory(e, s.category)) &&
    (s.tag === undefined || !!e.tags?.includes(s.tag))
  )
}

type Raw = Record<string, unknown>
const isObj = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string' && v !== ''
export const isText = (v: unknown) =>
  isStr(v) || (isObj(v) && Object.values(v).length > 0 && Object.values(v).every(isStr))
const SELECTOR_KEYS = ['prefix', 'key', 'type', 'category', 'tag']
/** An empty selector would match every entry of every book. */
const isSelector = (v: unknown): v is Selector =>
  isObj(v) &&
  Object.keys(v).length > 0 &&
  Object.entries(v).every(([k, x]) => SELECTOR_KEYS.includes(k) && isStr(x))
const every = (v: unknown, ok: (x: unknown) => boolean) => Array.isArray(v) && v.every(ok)
const maybe = (v: unknown, ok: (x: unknown) => boolean) => v === undefined || ok(v)
const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const named = (v: unknown): v is Raw => isObj(v) && isStr(v.id) && isText(v.name)

const isGrades = (v: unknown): v is GradeRules =>
  isObj(v) &&
  Array.isArray(v.scale) &&
  v.scale.length > 0 &&
  every(v.scale, (g) => named(g) && isNum(g.value) && isNum(g.price) && maybe(g.formerly, (x) => every(x, isStr))) &&
  maybe(v.discounts, (d) => every(d, (x) => isObj(x) && isSelector(x.match) && isNum(x.times))) &&
  maybe(v.caps, (c) => isObj(c) && Object.values(c).every(isNum))

const isGroup = (v: unknown) =>
  named(v) &&
  isSelector(v.match) &&
  maybe(v.min, isNum) &&
  maybe(v.max, isNum) &&
  maybe(v.hint, isText) &&
  maybe(v.oneOfTags, (x) => every(x, isStr)) &&
  maybe(v.price, (p) => isObj(p) && isStr(p.field))

const isLimit = (v: unknown) =>
  named(v) &&
  isStr(v.total) &&
  every(v.parts, isStr) &&
  maybe(v.short, isText) &&
  maybe(v.match, isSelector) &&
  maybe(v.uses, isStr) &&
  maybe(v.extra, (x) => every(x, (e) => isObj(e) && isStr(e.key) && isNum(e.add)))

const isBuild = (v: unknown): v is BuildDef =>
  named(v) &&
  isObj(v.base) &&
  isText(v.base.name) &&
  isSelector(v.base.match) &&
  maybe(v.ready, (r) => isObj(r) && isSelector(r.match)) &&
  maybe(v.scale, (s) => every(s, named)) &&
  every(v.parts, isGroup) &&
  every(v.limits, isLimit) &&
  every(v.stats, isStr) &&
  maybe(v.needs, (n) => every(n, (x) => isObj(x) && isSelector(x.match) && isStr(x.key))) &&
  maybe(v.related, (r) => every(r, isSelector))

const isFitting = (v: unknown): v is FittingDef =>
  named(v) &&
  isSelector(v.part) &&
  every(v.hosts, isSelector) &&
  maybe(v.except, (x) => every(x, isSelector)) &&
  maybe(v.unsure, isSelector) &&
  maybe(v.maxGrade, isStr) &&
  maybe(v.perPerson, isNum)

const isTracker = (v: unknown): v is TrackerDef =>
  named(v) &&
  isNum(v.max) &&
  maybe(v.min, isNum) &&
  maybe(v.when, (w) => every(w, isSelector)) &&
  maybe(v.rule, isStr)

const isSource = (v: unknown): v is PowerSourceDef => named(v) && isStr(v.skill)

const isLabels = (v: unknown): v is Record<string, LocalizedText> =>
  isObj(v) && Object.values(v).every(isText)

/** The categories a book names; what is not a name is left out. */
export function readCategories(raw: unknown): Record<string, CategoryDef> | undefined {
  if (!isObj(raw)) return undefined
  const named = Object.entries(raw).filter(
    (x): x is [string, CategoryDef] => (isObj(x[1]) && isText(x[1].name)) || isText(x[1]),
  )
  return named.length ? Object.fromEntries(named) : undefined
}

/** A list of slugs, or nothing. */
export function readPath(raw: unknown): string[] | undefined {
  const steps = Array.isArray(raw) ? raw.filter(isStr) : []
  return steps.length ? steps : undefined
}

/** Keeps the blocks that make sense, and names the ones left out. */
export function readRules(raw: unknown): { rules?: BookRules; dropped: string[] } {
  if (raw === undefined) return { dropped: [] }
  if (!isObj(raw)) return { dropped: ['rules'] }
  const dropped: string[] = []
  const list = <T>(name: string, ok: (v: unknown) => v is T): T[] => {
    const all = raw[name]
    if (all === undefined) return []
    if (!Array.isArray(all)) {
      dropped.push(name)
      return []
    }
    return all.filter((v, i): v is T => {
      if (ok(v)) return true
      dropped.push(`${name}: ${isObj(v) && isStr(v.id) ? v.id : i + 1}`)
      return false
    })
  }
  const builds = list('builds', isBuild)
  const fittings = list('fittings', isFitting)
  const trackers = list('trackers', isTracker)
  const powerSources = list('powerSources', isSource)
  if (raw.labels !== undefined && !isLabels(raw.labels)) dropped.push('labels')
  if (raw.grades !== undefined && !isGrades(raw.grades)) dropped.push('grades')
  return {
    rules: {
      ...(isGrades(raw.grades) ? { grades: raw.grades } : {}),
      ...(builds.length ? { builds } : {}),
      ...(fittings.length ? { fittings } : {}),
      ...(trackers.length ? { trackers } : {}),
      ...(powerSources.length ? { powerSources } : {}),
      ...(isLabels(raw.labels) ? { labels: raw.labels } : {}),
    },
    dropped,
  }
}

const cache = new WeakMap<Book, BookRules>()

/** The rules of a book; one from before they existed gets the ones it was written for. */
export function rulesOf(book: Book): BookRules {
  let rules = cache.get(book)
  if (!rules) {
    rules = book.rules ?? legacyRules(book)
    cache.set(book, rules)
  }
  return rules
}

export type ActiveBuild = BuildDef & {
  /** Tells apart builds of the same id in two books. */
  uid: string
}

export interface ActiveRules {
  builds: ActiveBuild[]
  fittings: FittingDef[]
  trackers: TrackerDef[]
}

export function activeRules(books: Book[]): ActiveRules {
  return {
    builds: books.flatMap((b) =>
      (rulesOf(b).builds ?? []).map((d) => ({ ...d, uid: `${b.id}:${d.id}` })),
    ),
    fittings: books.flatMap((b) => rulesOf(b).fittings ?? []),
    trackers: books.flatMap((b) => rulesOf(b).trackers ?? []),
  }
}

export function groupOf(def: BuildDef, e: Entry): PartGroup | undefined {
  return def.parts.find((g) => matches(e, g.match))
}

/** Parts and bases share the gear and weapon types, but nobody carries them. */
export function belongsToBuild(builds: BuildDef[], e: Entry): boolean {
  return builds.some(
    (d) =>
      matches(e, d.base.match) ||
      !!groupOf(d, e) ||
      !!d.related?.some((s) => matches(e, s)) ||
      // Something modified whole is also something a character can own.
      (!!d.ready && !d.ready.asBase && matches(e, d.ready.match)),
  )
}

/** Name of a scale step ("medio") as the builds of the entry's book put it. */
export function scaleName(builds: BuildDef[], e: Entry, id: string) {
  const def = builds.find((d) => groupOf(d, e) && d.scale?.some((s) => s.id === id))
  return def?.scale?.find((s) => s.id === id)?.name
}

export type Find = (key: string) => SourcedEntry | undefined
