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

/** Parts, scale steps and other entries the rules point at by key. */
const ruleKeys = (rules) =>
  (rules?.builds ?? []).flatMap((b) => [
    ...(b.scale ?? []).flatMap((s) => (s.base ? [s.base] : [])),
    ...b.limits.flatMap((l) => (l.extra ?? []).map((x) => x.key)),
    ...(b.needs ?? []).map((n) => n.key),
  ])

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
  console.log(`✓ ${file} — ${data.entries.length} entries`)
}

if (errors > 0) {
  console.error(`\n${errors} problem(s) found.`)
  process.exit(1)
}
console.log('\nAll books valid.')
