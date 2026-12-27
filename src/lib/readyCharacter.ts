// Ready-made characters (`bestiary` entries that name an ancestry, edges and
// hindrances by key) turned into sheets, and archetypes or backgrounds that
// fill part of one.
import {
  DEFAULT_POINTS,
  type AdvanceType,
  type Attribute,
  type Character,
  type CharacterTrait,
} from '@/types/character'
import type { Entry, EntryType, SourcedEntry } from '@/types/entry'
import { newSkill, setAncestry } from '@/lib/ancestry'
import { applyArcaneBackground } from '@/lib/arcane'
import {
  graded,
  toArmor,
  toGear,
  toHindrance,
  toPower,
  toTrait,
  toWeapon,
} from '@/lib/characterItems'
import { ATTRIBUTE_NAMES } from '@/lib/effects'
import { gradesOf } from '@/lib/grades'
import { newId } from '@/lib/id'
import { entryField, resolveText } from '@/lib/localized'
import { optionListsFor } from '@/lib/options'
import { checkRequirements } from '@/lib/requirements'
import { SKILLS, skillNamed } from '@/lib/swade'
import { fold } from '@/lib/text'
import { normalizeCharacter } from '@/store/useCharacters'

const keysOf = (v: unknown): string[] =>
  (Array.isArray(v) ? v : [v]).filter((k): k is string => typeof k === 'string')

export function isReadyCharacter(e: Entry): boolean {
  return (
    e.type === 'bestiary' &&
    typeof e.fields?.ancestry === 'string' &&
    Array.isArray(e.fields.edges)
  )
}

/** Archetypes and backgrounds: rules that suggest edges and skills for a sheet. */
export function isTemplate(e: Entry): boolean {
  return e.type === 'rule' && Array.isArray(e.fields?.edges)
}

/** "Agilidade d8, Vigor d12+1" as names and steps. */
function readDice(text: string): [string, number][] {
  return text.split(',').flatMap((part): [string, number][] => {
    const m = part.trim().match(/^(.+?)\s+d(\d+)(?:\+(\d+))?$/)
    return m ? [[m[1], (Number(m[2]) - 2) / 2 + Number(m[3] ?? 0)]] : []
  })
}


/** Splits at commas outside parentheses. */
const splitList = (text: string) =>
  text
    .split(/,\s*(?![^(]*\))/)
    .map((x) => x.trim())
    .filter(Boolean)

/** The labelled lines of the text ("Vantagens: ..."), by folded label. */
function readLines(text: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const line of text.split(/\n+/)) {
    const m = line.match(/^([^:]{2,30}):\s*(.+)$/)
    if (m) out.set(fold(m[1]), m[2].trim())
  }
  return out
}

/** The list itself, without the remarks that follow it. */
const items = (line = '') => splitList(line.replace(/\.(?:\s+[A-Z].*)?$/, ''))

export interface ReadySheet {
  character: Character
  /** Things named in the text that no active book has. */
  missing: string[]
  /** Personal belongings, as printed. */
  belongings: string
}

export function readyCharacter(
  e: SourcedEntry,
  entries: SourcedEntry[],
  lang: string,
  books: string[] | undefined,
): ReadySheet {
  const byKey = new Map(entries.map((x) => [x.key, x]))
  const find = (key: string) => byKey.get(key)
  const skills = entries.filter((x) => x.type === 'skill')
  const named = (types: EntryType[], name: string) =>
    entries.find(
      (x) =>
        types.includes(x.type) &&
        [resolveText(x.name, 'pt-BR'), resolveText(x.name, 'en')].some(
          (n) => fold(n) === fold(name),
        ),
    )
  const missing: string[] = []
  const lines = readLines(entryField(e, 'specialAbilities', lang))
  const line = (...labels: string[]) => labels.map((l) => lines.get(l)).find(Boolean)

  const full = resolveText(e.name, lang).replace(/\s*\((?:novato|experiente)\)$/i, '')
  const [name, ...concept] = full.split(', ')
  const text = resolveText(e.description, lang)
  const listed = text.indexOf(entryField(e, 'specialAbilities', lang).split('\n')[0])

  let c: Character = {
    ...normalizeCharacter({ name, concept: concept.join(', '), points: DEFAULT_POINTS }),
    books,
    wildCard: e.fields?.wildCard !== false,
    currency: '',
    weightUnit: lang.startsWith('pt') ? 'kg' : 'lb',
    description: text
      .split(/\n+/)
      .filter((l) => {
        const label = l.match(/^([^:]{2,30}):/)?.[1]
        return listed < 0 || !label || !lines.has(fold(label))
      })
      .join('\n'),
  }
  // Printed traits already include what the ancestry gives.
  for (const [n, step] of readDice(entryField(e, 'attributes', lang))) {
    const attribute: Attribute | undefined = ATTRIBUTE_NAMES[fold(n)]
    if (attribute) c.attributes = { ...c.attributes, [attribute]: step }
  }
  for (const s of SKILLS.filter((x) => x.core)) {
    const core = newSkill(s.pt, skills, lang)
    if (core) c.skills.push(core)
  }
  for (const [n, step] of readDice(entryField(e, 'skills', lang))) {
    const own = skillNamed(c, fold(n))
    const row = own ?? newSkill(n, skills, lang) ?? {
      id: newId(),
      name: n,
      attribute: 'smarts' as const,
      step,
    }
    c.skills = own
      ? c.skills.map((s) => (s.id === own.id ? { ...s, step } : s))
      : [...c.skills, { ...row, step }]
  }

  const ancestry = find(String(e.fields?.ancestry))
  if (ancestry) c = setAncestry(c, ancestry, skills, lang)
  else c.ancestry = { key: String(e.fields?.ancestry), name: items(line('raca', 'race'))[0] ?? '' }

  /** Rows by key; the printed name stands in when the book is not loaded. */
  const rows = (
    keys: string[],
    names: string[],
    make: (x: SourcedEntry) => CharacterTrait,
  ): CharacterTrait[] =>
    keys.map((key, i) => {
      const entry = find(key)
      const printed = names[i] ?? key
      if (!entry) missing.push(printed.replace(/\s*\((?:maior|menor|major|minor)\)$/i, ''))
      const row = entry
        ? make(entry)
        : { id: newId(), key, name: printed.replace(/\s*\((?:maior|menor|major|minor)\)$/i, '') }
      const major = /\((maior|major)\)$/i.test(printed)
      const minor = /\((menor|minor)\)$/i.test(printed)
      return major || minor ? { ...row, severity: major ? 'major' : 'minor' } : row
    })
  c.edges = rows(keysOf(e.fields?.edges), items(line('vantagens', 'edges')), (x) =>
    toTrait(x, lang),
  )
  c.hindrances = rows(
    keysOf(e.fields?.hindrances),
    items(line('complicacoes', 'hindrances')),
    (x) => toHindrance(x, lang),
  ).map((h) => ({ severity: 'minor', ...h }))
  for (const key of keysOf(e.fields?.edges)) {
    const entry = find(key)
    if (entry) c = applyArcaneBackground(c, entry, skills, lang)
  }

  for (const wanted of items(line('opcoes', 'opcao de trilha', 'options'))) {
    const edge = c.edges.find((row) =>
      optionListsFor(c, row, find, lang).some((l) => l.options.some((o) => o.name === wanted)),
    )
    const option =
      edge &&
      optionListsFor(c, edge, find, lang)
        .flatMap((l) => l.options)
        .find((o) => o.name === wanted)
    if (!edge || !option) {
      missing.push(wanted)
      continue
    }
    const { key, name: label, text: note, effects } = option
    edge.options = [...(edge.options ?? []), { id: newId(), key, name: label, text: note, effects }]
  }

  const powers = line('poderes', 'powers')
  for (const wanted of items(powers)) {
    const entry = named(['power'], wanted)
    if (entry) c.powers = [...c.powers, toPower(entry, lang, find)]
    else {
      missing.push(wanted)
      c.powers = [
        ...c.powers,
        { id: newId(), name: wanted, pp: '', range: '', duration: '', note: '' },
      ]
    }
  }
  const pp = Number(powers?.match(/(?:pontos de poder|power points):\s*(\d+)/i)?.[1] ?? 0)
  if (pp) {
    c.maxPP = pp
    c.play = { ...c.play, pp }
  }

  const equipment = line('equipamento', 'gear')
  const carry = (entry: SourcedEntry | undefined, label: string, qty: number) => {
    // The cheapest grade, for something that comes in several.
    const paid = entry ? graded(entry, gradesOf(entry)[0], lang) : {}
    if (entry?.type === 'weapon')
      for (let i = 0; i < qty; i++)
        c.weapons = [...c.weapons, { ...toWeapon(entry, lang), ...paid, ready: !c.weapons.length }]
    else if (entry?.type === 'armor') c.armor = [...c.armor, { ...toArmor(entry, lang), ...paid }]
    else if (entry) c.gear = [...c.gear, { ...toGear(entry, lang), ...paid, qty }]
    else {
      missing.push(label)
      const pretty = label.charAt(0).toUpperCase() + label.slice(1)
      c.gear = [
        ...c.gear,
        { id: newId(), name: pretty, qty, weight: 0, note: '', equipped: true },
      ]
    }
  }
  const printed = items(equipment).map((wanted) => {
    const m = wanted.match(/^(.*?)\s+\((\d+)\)$/)
    return { label: m ? m[1] : wanted, qty: m ? Number(m[2]) : 1 }
  })
  const stated = (e.fields?.assembly as { equipment?: unknown } | undefined)?.equipment
  if (Array.isArray(stated))
    stated.forEach((x, i) => {
      const key = String(x?.key ?? '')
      carry(find(key), printed[i]?.label ?? key, Number(x?.qty) || 1)
    })
  else
    for (const { label, qty } of printed) carry(named(['weapon', 'armor', 'gear'], label), label, qty)
  const belongings = line('objetos pessoais', 'personal belongings') ?? ''
  c.money = equipment?.match(/sobram\s+([\d.]+)/i)?.[1] ?? ''

  const steps = (line('progressos', 'advances') ?? '').replace(/\.$/, '').split(/;\s*/)
  c.advances = Array.from({ length: Number(e.fields?.advances) || 0 }, (_, i) => {
    const note = steps[i] ?? ''
    const [first] = readDice(note.split(' e ')[0])
    const type: AdvanceType = !first
      ? 'edge'
      : ATTRIBUTE_NAMES[fold(first[0])]
        ? 'attribute'
        : 'skills'
    return { id: newId(), type, note }
  })
  return { character: c, missing, belongings }
}

/** Adds what an archetype or background suggests and the sheet still lacks. */
export function applyTemplate(
  sheet: Character,
  e: SourcedEntry,
  entries: SourcedEntry[],
  lang: string,
): Character {
  const byKey = new Map(entries.map((x) => [x.key, x]))
  const skills = entries.filter((x) => x.type === 'skill')
  const title = resolveText(e.name, lang).replace(/^[^:]+:\s*/, '')
  let c: Character = {
    ...sheet,
    concept: [sheet.concept, title].filter(Boolean).join(', '),
  }
  for (const name of splitList(entryField(e, 'skills', lang))) {
    if (skillNamed(c, fold(name))) continue
    const skill = newSkill(name, skills, lang)
    if (skill) c = { ...c, skills: [...c.skills, skill] }
  }
  const has = (list: CharacterTrait[], key: string) => list.some((x) => x.key === key)
  for (const key of [...keysOf(e.fields?.hindrance), ...keysOf(e.fields?.hindrances)]) {
    const entry = byKey.get(key)
    if (entry && !has(c.hindrances, key))
      c = { ...c, hindrances: [...c.hindrances, toHindrance(entry, lang)] }
  }
  // An archetype is a path to follow: its entry edge, then what the Rank allows.
  // A background only lists typical edges, left for the player to choose from.
  const path = keysOf(e.fields?.path)
  for (const key of path.length ? [...path, ...keysOf(e.fields?.edges)] : []) {
    const entry = byKey.get(key)
    if (!entry || has(c.edges, key)) continue
    if (!path.includes(key) && checkRequirements(c, entry).unmet.length) continue
    c = { ...c, edges: [...c.edges, toTrait(entry, lang)] }
  }
  const feature = e.fields?.feature as { name?: string; text?: string } | null | undefined
  const label = resolveText(feature?.name, lang)
  // Part of the story, not an ability: a model gives nothing by itself.
  const story = [label, resolveText(feature?.text, lang)].filter(Boolean).join(': ')
  if (label && !c.description.includes(story))
    c = { ...c, description: [c.description, story].filter(Boolean).join('\n') }
  return c
}

