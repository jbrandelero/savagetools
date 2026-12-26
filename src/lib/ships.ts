// Starship assembly: reads ship parts from the books and checks a build
// against the assembly rules. Parts are told apart by their key prefix.
import type { Entry } from '@/types/entry'
import { firstNumber } from '@/lib/swade'
import { fold } from '@/lib/text'

export const PART_KINDS = ['weapon', 'system', 'mod', 'ammo'] as const
export type PartKind = (typeof PART_KINDS)[number]

export interface ShipPart {
  key: string
  qty: number
}

export interface ShipBuild {
  /** Key of the hull entry; empty until one is chosen. */
  hull: string
  parts: ShipPart[]
}

export const isShipKey = (key: string) => /^ship(-[a-z]+)?:/.test(key)
export const isHull = (key: string) => key.startsWith('ship-hull:')
export const isReadyShip = (key: string) => key.startsWith('ship:')
export function partKind(key: string): PartKind | undefined {
  return PART_KINDS.find((k) => key.startsWith(`ship-${k}:`))
}

/** Hull sizes, smallest first, under each name the books use. */
const SIZES = [
  ['minusculo', 'tiny'],
  ['pequeno', 'small'],
  ['medio', 'medium'],
  ['grande', 'large'],
  ['enorme', 'huge'],
  ['colossal', 'gargantuan'],
]

/** Position of the hull size named in a text or key; -1 when there is none. */
export function sizeIndex(text: string): number {
  const words = fold(text).split(/[^a-z]+/)
  return SIZES.findIndex((names) => names.some((n) => words.includes(n)))
}

const num = (e: Entry | undefined, field: string): number => {
  const v = e?.fields?.[field]
  return typeof v === 'number' ? v : typeof v === 'string' ? firstNumber(v) : 0
}

const slugOf = (key: string) => key.replace(/^[^:]*:(sw-)?/, '')
const EQUIPMENT_ROOM = 'equipment-room'
const WEAPON_MOUNT = 'hardpoint'
const HYPERDRIVE_SLOT = 'hyperdrive-slot'
const EQUIPMENT_ROOM_POINTS = 4

/** Factory systems: installing one swaps out another of the same sort. */
const SYSTEM_SORTS = ['blindagem', 'escudo', 'reator', 'acoplamento', 'hiperpropulsor']
export function systemSort(e: Entry | undefined): string | undefined {
  return SYSTEM_SORTS.find((s) => e?.tags?.includes(s))
}

export type ShipIssue =
  | { rule: 'hull' | 'points' | 'hardpoints' | 'suites' | 'hyperdrive' }
  | { rule: 'minHull'; key: string; size: string }
  | { rule: 'requires'; key: string; missing: string }
  | { rule: 'unknown'; key: string }

export interface ShipReport {
  points: { used: number; total: number }
  hardpoints: { used: number; total: number }
  suites: { used: number; total: number }
  price: number
  /** Ammunition is bought apart from the ship. */
  ammoPrice: number
  issues: ShipIssue[]
}

type Find = (key: string) => Entry | undefined

/** Why a part cannot go on this ship as it stands. */
export function partIssues(build: ShipBuild, part: Entry): ShipIssue[] {
  const issues: ShipIssue[] = []
  const minHull = part.fields?.minHull
  if (typeof minHull === 'string' && build.hull && sizeIndex(build.hull) < sizeIndex(minHull))
    issues.push({ rule: 'minHull', key: part.key, size: minHull })
  const installed = new Set([build.hull, ...build.parts.map((p) => p.key)])
  const requires = part.fields?.requires
  if (Array.isArray(requires))
    for (const missing of requires)
      if (typeof missing === 'string' && !installed.has(missing))
        issues.push({ rule: 'requires', key: part.key, missing })
  return issues
}

export function checkShip(build: ShipBuild, find: Find): ShipReport {
  const hull = find(build.hull)
  const parts = build.parts.map((p) => ({ ...p, entry: find(p.key), kind: partKind(p.key) }))
  const of = (kind: PartKind) => parts.filter((p) => p.kind === kind)
  const sum = (list: typeof parts, fn: (e: Entry) => number) =>
    list.reduce((total, p) => total + (p.entry ? fn(p.entry) * p.qty : 0), 0)
  const mods = of('mod')
  const countMod = (slug: string) =>
    mods.filter((m) => slugOf(m.key) === slug).reduce((n, m) => n + m.qty, 0)

  const points = {
    used: sum(mods, (e) => num(e, 'assemblyPoints')),
    total: num(hull, 'assemblyPoints') + (countMod(EQUIPMENT_ROOM) ? EQUIPMENT_ROOM_POINTS : 0),
  }
  const hardpoints = {
    used: of('weapon').reduce((n, w) => n + w.qty, 0),
    total: num(hull, 'hardpoints') + countMod(WEAPON_MOUNT),
  }
  const suites = {
    used: sum(mods, (e) => (e.tags?.includes('suite') ? 1 : 0)),
    total: num(hull, 'suites'),
  }

  const issues: ShipIssue[] = []
  if (!hull) issues.push({ rule: 'hull' })
  else {
    if (points.used > points.total) issues.push({ rule: 'points' })
    if (hardpoints.used > hardpoints.total) issues.push({ rule: 'hardpoints' })
    if (suites.used > suites.total) issues.push({ rule: 'suites' })
  }
  for (const p of parts) {
    if (!p.entry) issues.push({ rule: 'unknown', key: p.key })
    else issues.push(...partIssues(build, p.entry))
  }
  const hyperdrive = of('system').some((p) => systemSort(p.entry) === 'hiperpropulsor')
  if (hyperdrive && !countMod(HYPERDRIVE_SLOT)) issues.push({ rule: 'hyperdrive' })

  const fitted =
    sum(mods, (e) => num(e, 'baseCost') * Math.max(1, num(e, 'grade'))) +
    sum([...of('weapon'), ...of('system')], (e) => num(e, 'cost'))
  return {
    points,
    hardpoints,
    suites,
    price: num(hull, 'cost') + (num(hull, 'costMultiplier') || 1) * fitted,
    ammoPrice: sum(of('ammo'), (e) => num(e, 'cost')),
    issues,
  }
}

/**
 * Build of a ready-made ship. `assembly` lists parts as keys or `{key, qty}`
 * under several names, so everything in it is read by key prefix.
 */
export function buildOf(ship: Entry): ShipBuild {
  const build: ShipBuild = { hull: '', parts: [] }
  const visit = (v: unknown, qty = 1) => {
    if (typeof v === 'string') {
      if (isHull(v)) build.hull = v
      else if (partKind(v)) build.parts = addPart(build.parts, v, qty)
    } else if (Array.isArray(v)) v.forEach((x) => visit(x))
    else if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>
      if (typeof o.key === 'string') visit(o.key, typeof o.qty === 'number' ? o.qty : 1)
      else Object.values(o).forEach((x) => visit(x))
    }
  }
  visit(ship.fields?.assembly)
  return build
}

export function addPart(parts: ShipPart[], key: string, qty = 1): ShipPart[] {
  return parts.some((p) => p.key === key)
    ? parts.map((p) => (p.key === key ? { ...p, qty: p.qty + qty } : p))
    : [...parts, { key, qty }]
}

/** Add a part picked by hand, swapping out a factory system of the same sort. */
export function install(build: ShipBuild, part: Entry, find: Find): ShipBuild {
  const sort = partKind(part.key) === 'system' ? systemSort(part) : undefined
  if (partKind(part.key) !== 'system') return { ...build, parts: addPart(build.parts, part.key) }
  const kept = build.parts.filter(
    (p) =>
      p.key !== part.key &&
      !(sort && partKind(p.key) === 'system' && systemSort(find(p.key)) === sort),
  )
  return { ...build, parts: [...kept, { key: part.key, qty: 1 }] }
}
