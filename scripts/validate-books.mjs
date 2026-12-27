// Validate every book JSON in public/data/books against the schema, and check
// manifest consistency, duplicate ids and the keys the rules of a book name.
// Run: npm run validate:books
// Books kept elsewhere: npm run validate:books -- ../my-books other.json

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { basename, dirname, join, resolve } from 'node:path'
import Ajv from 'ajv'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const booksDir = join(root, 'public', 'data', 'books')
const schema = JSON.parse(
  readFileSync(join(root, 'src', 'schema', 'book.schema.json'), 'utf8'),
)
const manifest = JSON.parse(
  readFileSync(join(root, 'public', 'data', 'manifest.json'), 'utf8'),
)

const ajv = new Ajv({ allErrors: true })
const validate = ajv.compile(schema)

/** Categories the app has a name for (src/i18n/categories.ts). */
const NAMED = new Set(
  [
    ...readFileSync(join(root, 'src', 'i18n', 'categories.ts'), 'utf8').matchAll(
      /^  '?([\w/-]+)'?: \{ 'pt-BR'/gm,
    ),
  ].map((m) => m[1]),
)
/** A list longer than this is easier to use split into groups. */
const CROWDED = 60

let errors = 0
const err = (msg) => {
  console.error('✗', msg)
  errors++
}

const jsonIn = (dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => join(dir, f))

const args = process.argv.slice(2).map((p) => resolve(p))
const files = args.length
  ? args.flatMap((p) => (statSync(p).isDirectory() ? jsonIn(p) : [p]))
  : jsonIn(booksDir)

// Manifest -> referenced files are present.
if (!args.length) {
  const names = new Set(files.map((f) => basename(f)))
  for (const b of manifest.books) {
    if (!names.has(b.file)) err(`manifest references missing file: ${b.file}`)
  }
}

/** Stats an effect may name (see src/lib/effects.ts and src/lib/entryEffects.ts). */
const STATS = new Set(
  (
    'attack damage ap parry armor toughness size pace running minStr range shots raiseDie ' +
    'load wounds ignoreWounds bennies attributePoints skillPoints skill ' +
    'raiseDamage pp naturalArmor edges reach fly dice rof roll attribute start natural property ' +
    'any-roll powerRoll powerDamage targetResist'
  ).split(' '),
)

const strings = (v) => (Array.isArray(v) ? v : [v]).filter((x) => typeof x === 'string')
const looksLikeKey = (s) => /^[a-z-]+:[\w-]+$/.test(s)

/** Every key an entry points at from its fields. */
function fieldKeys(fields) {
  const out = []
  const visit = (v) => {
    if (typeof v === 'string') looksLikeKey(v) && out.push(v)
    else if (v && typeof v === 'object') Object.values(v).forEach(visit)
  }
  for (const k of ['assembly', 'requires', 'requiresAny', 'replaces', 'optionList', 'variants', 'base', 'path', 'edges', 'hindrances', 'ancestry'])
    visit(fields[k])
  const req = (r) => {
    for (const k of ['edge', 'power', 'ancestry']) out.push(...strings(r?.[k]))
    if (Array.isArray(r?.any)) r.any.forEach(req)
  }
  if (Array.isArray(fields.req)) fields.req.forEach(req)
  if (Array.isArray(fields.effects))
    for (const x of fields.effects) out.push(...strings(x?.grant), ...strings(x?.remove))
  return out
}

/** Parts, scale steps and other entries the rules point at by key. */
const ruleKeys = (rules) =>
  (rules?.builds ?? []).flatMap((b) => [
    ...(b.scale ?? []).flatMap((s) => (s.base ? [s.base] : [])),
    ...b.limits.flatMap((l) => (l.extra ?? []).map((x) => x.key)),
    ...(b.needs ?? []).map((n) => n.key),
  ])

/** Pointers to check once every book is read: a book may lean on another. */
const allKeys = new Set()
const pointers = []
const loadedIds = new Set()
const wanted = new Set()
const oddStats = new Map()

for (const path of files) {
  const file = basename(path)
  const data = JSON.parse(readFileSync(path, 'utf8'))
  if (!validate(data)) {
    for (const e of validate.errors) err(`${file} ${e.instancePath} ${e.message}`)
    continue
  }
  const ids = new Set()
  for (const entry of data.entries) {
    if (entry.id && ids.has(entry.id)) err(`${file}: duplicate id ${entry.id}`)
    if (entry.id) ids.add(entry.id)
  }
  const keys = new Set(data.entries.map((e) => e.key ?? `${e.type}:${e.id}`))
  keys.forEach((k) => allKeys.add(k))
  loadedIds.add(data.id)
  for (const id of data.requires ?? []) wanted.add(id)
  // What is built from parts has stats of its own: the fields of its base.
  const own = new Set([
    ...STATS,
    'cost',
    ...(data.rules?.builds ?? []).flatMap((b) => b.stats),
  ])
  for (const entry of data.entries) {
    const fields = entry.fields ?? {}
    for (const key of fieldKeys(fields)) pointers.push([file, entry.key ?? entry.id, key])
    for (const x of Array.isArray(fields.effects) ? fields.effects : [])
      if (!own.has(x?.stat)) oddStats.set(`${file}: ${x?.stat}`, entry.key ?? entry.id)
  }
  for (const s of data.rules?.powerSources ?? []) pointers.push([file, `source ${s.id}`, s.skill])
  for (const r of data.rules?.trackers ?? [])
    if (r.rule) pointers.push([file, `tracker ${r.id}`, r.rule])
  for (const key of ruleKeys(data.rules)) {
    if (!keys.has(key)) err(`${file}: rules name a missing entry: ${key}`)
  }
  for (const build of data.rules?.builds ?? []) {
    const groups = new Set(build.parts.map((g) => g.id))
    for (const limit of build.limits) {
      for (const id of limit.parts) {
        if (!groups.has(id)) err(`${file}: limit ${limit.id} counts an unknown group: ${id}`)
      }
    }
  }
  // Categories: named, and split when there is too much in one.
  const nameless = new Set()
  const loose = new Map()
  for (const e of data.entries) {
    const steps = e.path ?? [...(data.branch ?? []), ...[e.category, e.subcategory].filter(Boolean)]
    for (const slug of steps)
      if (slug && !NAMED.has(slug) && !data.categories?.[slug]) nameless.add(slug)
    if (e.subcategory && !e.category) err(`${file}: ${e.key} has a subcategory and no category`)
    // Room enough: an own path, or both steps.
    if (e.path ? e.path.length > 1 : e.subcategory) continue
    const at = [e.type, ...steps].join(' / ')
    loose.set(at, (loose.get(at) ?? 0) + 1)
    for (const f of data.rules?.fittings ?? [])
      if (!f.hosts.length && e.tags?.includes(f.part.tag) && f.part.tag)
        nameless.add(`fitting ${f.id} (no hosts)`)
  }
  if (nameless.size) console.warn(`! ${file}: no name for ${[...nameless].join(', ')}`)
  for (const [at, n] of loose)
    if (n > CROWDED) console.warn(`! ${file}: ${n} entries in ${at} with no subcategory`)
  console.log(`✓ ${file} — ${data.entries.length} entries`)
}

for (const [where, key] of oddStats) console.warn(`! ${where} is no stat the app knows (${key})`)
const absent = [...wanted].filter((id) => !loadedIds.has(id))
const dangling = pointers.filter(([, , key]) => !allKeys.has(key))
if (absent.length) {
  // They may well be in a book that was not given.
  if (dangling.length)
    console.warn(`! ${dangling.length} key(s) not checked: ${absent.join(', ')} not given`)
} else for (const [file, from, key] of dangling) err(`${file}: ${from} points at a missing entry: ${key}`)

if (errors > 0) {
  console.error(`\n${errors} problem(s) found.`)
  process.exit(1)
}
console.log('\nAll books valid.')
