// Puts things together from parts and checks them against the rules their book
// declares (`rules.builds`): ships, vehicles or whatever a setting has.
import type { Entry, LocalizedText, SourcedEntry } from '@/types/entry'
import type { BuildDef, BuildLimit, PartGroup } from '@/types/rules'
import { groupOf, matches, type ActiveBuild, type Find } from '@/lib/rules'
import { effectList, effectNumber } from '@/lib/entryEffects'
import { firstNumber } from '@/lib/swade'

export interface Part {
  key: string
  qty: number
  /** Came with a ready-made base: already paid for. */
  factory?: boolean
}

export interface Build {
  /** `uid` of its rules. */
  kind: string
  /** Key of the base entry; empty until one is chosen. */
  base: string
  parts: Part[]
}

/** Builds saved before rules had names, or whose book changed, go by their base. */
export function defOf(build: Build, defs: ActiveBuild[], find: Find): ActiveBuild | undefined {
  const base = find(build.base)
  return (
    defs.find((d) => d.uid === build.kind) ??
    (base && defs.find((d) => isBase(d, base))) ??
    defs.find((d) => d.id === build.kind.split(':').pop())
  )
}

export const isReady = (def: BuildDef, e: Entry) => !!def.ready && matches(e, def.ready.match)
/** Whether it can stand as the base of a build. */
const isBase = (def: BuildDef, e: Entry) =>
  matches(e, def.base.match) || (!!def.ready?.asBase && isReady(def, e))

const num = (v: unknown): number =>
  typeof v === 'number' ? v : typeof v === 'string' ? firstNumber(v) : 0

/** Position on the scale; -1 when it has none. */
function scaleOf(def: BuildDef, e: Entry | undefined): number {
  if (!e || !def.scale) return -1
  const step = def.ready?.scale && isReady(def, e) ? e.fields?.[def.ready.scale] : e.fields?.scale
  return def.scale.findIndex((s) => s.id === step || s.base === e.key)
}

/** A field of the base; a ready-made one falls back to the base of its size. */
function baseField(def: BuildDef, base: Entry | undefined, name: string, find: Find): unknown {
  if (!base) return undefined
  const own = base.fields?.[name]
  if (own !== undefined || !isReady(def, base)) return own
  const key = def.scale?.[scaleOf(def, base)]?.base
  return key ? find(key)?.fields?.[name] : undefined
}

/**
 * What a part takes or costs: a number, or a field of the base, times or divided
 * by a number: "10000*size", "size/2" (rounded up), "size".
 */
export function partAmount(
  def: BuildDef,
  base: Entry | undefined,
  value: unknown,
  find: Find,
): number {
  const m = typeof value === 'string' && value.match(/^(?:(-?\d+(?:\.\d+)?)\*)?([a-z]\w*)(?:\/(\d+))?$/i)
  if (!m) return num(value)
  return Math.ceil((Number(m[1] ?? 1) * num(baseField(def, base, m[2], find))) / Number(m[3] ?? 1))
}

/** Bases to choose from, smallest first. */
export function basesOf(def: BuildDef, entries: SourcedEntry[]): SourcedEntry[] {
  return entries
    .filter((e) => matches(e, def.base.match))
    .sort((a, b) => scaleOf(def, a) - scaleOf(def, b) || num(a.fields?.size) - num(b.fields?.size))
}

export type BuildIssue =
  | { rule: 'base' }
  | { rule: 'limit' | 'min' | 'max'; name: LocalizedText }
  | { rule: 'scale' | 'scaleMax'; key: string; name: LocalizedText }
  /** Any one of `missing` would do. */
  | { rule: 'requires'; key: string; missing: string[] }
  | { rule: 'unknown'; key: string }

export interface Meter {
  limit: BuildLimit
  used: number
  total: number
}

export interface BuildReport {
  meters: Meter[]
  price: number
  /** Parts bought apart, by group. */
  apart: { group: PartGroup; price: number }[]
  issues: BuildIssue[]
}

/** Why a part cannot go in as things stand. */
export function partIssues(def: BuildDef, build: Build, part: Entry, find: Find): BuildIssue[] {
  const issues: BuildIssue[] = []
  const min = def.scale?.findIndex((s) => s.id === part.fields?.minHull) ?? -1
  const base = find(build.base)
  if (def.scale && min >= 0 && base && scaleOf(def, base) < min)
    issues.push({ rule: 'scale', key: part.key, name: def.scale[min].name })
  const max = def.scale?.findIndex((s) => s.id === part.fields?.maxHull) ?? -1
  if (def.scale && max >= 0 && base && scaleOf(def, base) > max)
    issues.push({ rule: 'scaleMax', key: part.key, name: def.scale[max].name })
  // A ready-made thing also counts as the base of its size.
  const size = def.scale?.[scaleOf(def, base)]?.base
  const installed = new Set([build.base, size, ...build.parts.map((p) => p.key)])
  const own = Array.isArray(part.fields?.requires) ? part.fields.requires : []
  const needs = (def.needs ?? []).filter((n) => matches(part, n.match)).map((n) => n.key)
  for (const missing of [...own, ...needs])
    if (typeof missing === 'string' && !installed.has(missing))
      issues.push({ rule: 'requires', key: part.key, missing: [missing] })
  const any = Array.isArray(part.fields?.requiresAny)
    ? part.fields.requiresAny.filter((k): k is string => typeof k === 'string')
    : []
  if (any.length && !any.some((k) => installed.has(k)))
    issues.push({ rule: 'requires', key: part.key, missing: any })
  return issues
}

/** Groups to fill in; a ready-made base already settled the mandatory ones. */
export function groupsOf(def: BuildDef, build: Build, find: Find): PartGroup[] {
  const base = find(build.base)
  return base && isReady(def, base) ? def.parts.filter((g) => !g.min) : def.parts
}

export function checkBuild(def: BuildDef, build: Build, find: Find): BuildReport {
  const base = find(build.base)
  const field = (name: string) => baseField(def, base, name, find)
  const ready = !!base && isReady(def, base)
  const parts = build.parts.map((p) => {
    const entry = find(p.key)
    return { ...p, entry, group: entry && groupOf(def, entry) }
  })
  const issues: BuildIssue[] = base ? [] : [{ rule: 'base' }]

  const meters = def.limits.map((limit): Meter => {
    const counted = parts.filter(
      (p) =>
        p.entry &&
        p.group &&
        limit.parts.includes(p.group.id) &&
        (!limit.match || matches(p.entry, limit.match)),
    )
    const use = (list: typeof parts) =>
      list.reduce(
        (n, p) =>
          n +
          (limit.uses ? partAmount(def, base, p.entry?.fields?.[limit.uses], find) : 1) * p.qty,
        0,
      )
    const extra = (limit.extra ?? []).reduce((n, x) => {
      const qty = build.parts.find((p) => p.key === x.key)?.qty ?? 0
      return n + x.add * (x.once ? Math.min(1, qty) : qty)
    }, 0)
    const own = num(field((ready && limit.readyTotal) || limit.total)) + extra
    // Points left on a ready-made thing already leave out what it came with.
    const net = ready && !!limit.readyTotal
    return {
      limit,
      used: use(net ? counted.filter((p) => !p.factory) : counted),
      // The factory may go past a limit; what is added later may not.
      total: net ? own : Math.max(own, use(counted.filter((p) => p.factory))),
    }
  })
  if (base)
    for (const m of meters)
      if (m.used > m.total) issues.push({ rule: 'limit', name: m.limit.name })

  for (const g of base ? groupsOf(def, build, find) : []) {
    const qty = parts.filter((p) => p.group === g).reduce((n, p) => n + p.qty, 0)
    if (qty < (g.min ?? 0)) issues.push({ rule: 'min', name: g.name })
    if (qty > (g.max ?? Infinity)) issues.push({ rule: 'max', name: g.name })
  }
  for (const p of parts) {
    if (!p.entry) issues.push({ rule: 'unknown', key: p.key })
    else if (p.qty > (num(p.entry.fields?.max) || Infinity))
      issues.push({ rule: 'max', name: p.entry.name })
    else if (!p.factory) issues.push(...partIssues(def, build, p.entry, find))
  }

  const cost = (g: PartGroup) => {
    const price = g.price
    if (!price) return 0
    const times = price.timesBase ? num(field(price.timesBase)) || 1 : 1
    return parts
      .filter((p) => p.group === g && !p.factory)
      .reduce((n, p) => {
        const f = p.entry?.fields
        const own = price.timesPart ? Math.max(1, num(f?.[price.timesPart])) : 1
        return n + partAmount(def, base, f?.[price.field], find) * own * times * p.qty
      }, 0)
  }
  const fitted = def.parts.filter((g) => !g.price?.apart).reduce((n, g) => n + cost(g), 0)
  return {
    meters,
    price: num(statsOf(def, build, find, ['cost'])[0]?.value) + fitted,
    apart: def.parts
      .filter((g) => g.price?.apart)
      .map((group) => ({ group, price: cost(group) }))
      .filter((x) => x.price > 0),
    issues,
  }
}

const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '.')

/** "14 (4)" with 2 more is "16 (4)"; `armor` changes what is in parentheses. */
function changed(value: string, times: number, plus: number, armor: number): string {
  let out = value
  if (times !== 1 || plus)
    out = out.replace(/^\s*[+-]?\d[\d.]*(?:,\d+)?/, (m) => {
      const n = Math.round(firstNumber(m) * times) + plus
      return (/^\s*(?:[+-]|0$)/.test(m) && n >= 0 ? '+' : '') + (/\.\d{3}/.test(m) ? grouped(n) : String(n))
    })
  if (armor) out = out.replace(/\((\d+)\)/, (_, n) => `(${Number(n) + armor})`)
  return out
}

/** The numbers of the base with what every part changes. */
export function statsOf(
  def: BuildDef,
  build: Build,
  find: Find,
  names = def.stats,
): { name: string; value: string; changed: boolean }[] {
  const base = find(build.base)
  const effects = build.parts
    .filter((p) => !p.factory)
    .flatMap((p) => Array(p.qty).fill(effectList(find(p.key))).flat())
    .filter((e) => e.when === undefined)
  const total = (stat: string) =>
    effects.reduce((n, e) => n + (e.stat === stat ? effectNumber(e.add, 1) : 0), 0)
  return names.flatMap((name) => {
    const raw = baseField(def, base, name, find)
    if (raw === undefined) return []
    const text = typeof raw === 'object' ? JSON.stringify(raw) : String(raw)
    const times = effects.reduce((n, e) => n * (e.stat === name ? effectNumber(e.times, 1, 1) : 1), 1)
    const value = changed(text, times, total(name), name === 'toughness' ? total('armor') : 0)
    return [{ name, value, changed: value !== text }]
  })
}

/**
 * Build of something ready-made. Its `assembly` lists parts as keys or
 * `{key, qty}` under any names, so each one is told apart by the rules.
 */
export function buildOf(def: ActiveBuild, ready: Entry, find: Find): Build | undefined {
  const build: Build = { kind: def.uid, base: '', parts: [] }
  const visit = (v: unknown, qty = 1) => {
    if (typeof v === 'string') {
      const prefix = (p?: string) => !!p && v.startsWith(`${p}:`)
      const e = find(v)
      // A part whose book is off still has to show up as missing.
      if (e ? matches(e, def.base.match) : prefix(def.base.match.prefix)) build.base = v
      else if (e ? groupOf(def, e) : def.parts.some((g) => prefix(g.match.prefix)))
        build.parts = addPart(build.parts, v, qty)
    } else if (Array.isArray(v)) v.forEach((x) => visit(x))
    else if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>
      if (typeof o.key === 'string') visit(o.key, typeof o.qty === 'number' ? o.qty : 1)
      else Object.values(o).forEach((x) => visit(x))
    }
  }
  visit(ready.fields?.assembly)
  if (def.ready?.asBase && !build.base)
    return { ...build, base: ready.key, parts: build.parts.map((p) => ({ ...p, factory: true })) }
  return build.base ? build : undefined
}

function addPart(parts: Part[], key: string, qty = 1): Part[] {
  return parts.some((p) => p.key === key && !p.factory)
    ? parts.map((p) => (p.key === key && !p.factory ? { ...p, qty: p.qty + qty } : p))
    : [...parts, { key, qty }]
}

/** Whether more than one of a part may go in. */
export const manyOf = (g: PartGroup | undefined) => !g?.single && !g?.oneOfTags && g?.max !== 1

/** Adds a part picked by hand, taking out what it stands in for. */
export function install(def: BuildDef, build: Build, part: Entry, find: Find): Build {
  const group = groupOf(def, part)
  const replaced = new Set<string>()
  // Mk III stands in for Mk II, and so for Mk I.
  for (let k = part.fields?.replaces; typeof k === 'string' && !replaced.has(k); )
    replaced.add(k), (k = find(k)?.fields?.replaces)
  const tag = group?.oneOfTags?.find((t) => part.tags?.includes(t))
  const kept = build.parts.filter((p) => {
    const e = find(p.key)
    if (replaced.has(p.key)) return false
    if (!group || !e || groupOf(def, e) !== group) return true
    if (group.max === 1) return false
    return !(tag && e.tags?.includes(tag))
  })
  if (!manyOf(group) && kept.some((p) => p.key === part.key)) return build
  return { ...build, parts: addPart(kept, part.key) }
}
