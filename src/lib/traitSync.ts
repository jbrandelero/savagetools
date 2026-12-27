// Edges, hindrances and ancestry traits keep a copy of what they change, made
// when they were added. This brings the copies up to date with the books.
import type { Character, CharacterTrait, ModKey } from '@/types/character'
import { MOD_KEYS } from '@/types/character'
import type { SourcedEntry } from '@/types/entry'
import { addAncestryTrait } from '@/lib/ancestry'
import { optionListKey, optionsOf, toAncestryTraits, traitEffects } from '@/lib/characterItems'
import { hasEffects, mergeEffects, type EffectNumber, type ItemEffects } from '@/lib/effects'
import { resolveText } from '@/lib/localized'
import { fold } from '@/lib/text'

const canon = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(canon)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([k, x]) => [k, canon(x)]),
        )
      : v
const same = (a: unknown, b: unknown) => JSON.stringify(canon(a ?? {})) === JSON.stringify(canon(b ?? {}))

const withEffects = (row: CharacterTrait, effects: ItemEffects): CharacterTrait => {
  const { effects: _, ...rest } = row
  return hasEffects(effects) ? { ...rest, effects } : rest
}

/** Everything the traits of a sheet change, options included. */
const total = (c: Character) =>
  mergeEffects(
    [...c.edges, ...c.hindrances, ...c.abilities].flatMap((t) => [
      t.effects,
      ...(t.options ?? []).map((o) => o.effects),
    ]),
  )

/** How much of `gain` a player had already typed in by hand as `typed`. */
const alreadyIn = (typed: number, gain: number) =>
  Math.sign(typed) === Math.sign(gain)
    ? Math.sign(gain) * Math.min(Math.abs(typed), Math.abs(gain))
    : 0

/** The sheet with its traits as the books state them now; itself if they agree. */
export function syncTraits(
  c: Character,
  find: (key: string) => SourcedEntry | undefined,
  skills: SourcedEntry[],
  lang: string,
): Character {
  let changed = false
  const update = (row: CharacterTrait, effects: ItemEffects): CharacterTrait => {
    if (same(row.effects, effects)) return row
    changed = true
    return withEffects(row, effects)
  }
  const refresh = (row: CharacterTrait): CharacterTrait => {
    const entry = row.key ? find(row.key) : undefined
    if (!entry) return row
    const next = update(row, traitEffects(entry, row.severity))
    const listKey = optionListKey(entry)
    const known = row.options?.length && listKey ? optionsOf(find(listKey), lang)?.options : undefined
    if (!known) return next
    const options = next.options?.map((o) => {
      const now = known.find((x) => x.key === o.key)
      if (!now || same(o.effects, now.effects)) return o
      changed = true
      return { ...o, effects: now.effects }
    })
    return options === next.options ? next : { ...next, options }
  }

  const ancestry = c.ancestry.key ? find(c.ancestry.key) : undefined
  const fresh = ancestry ? toAncestryTraits(ancestry, lang) : []
  const left = [...fresh]
  let next: Character = {
    ...c,
    edges: c.edges.map(refresh),
    hindrances: c.hindrances.map(refresh),
    abilities: c.abilities.map((row) => {
      if (row.key) return refresh(row)
      const at = left.findIndex((t) => fold(t.name) === fold(row.name))
      const [now] = at < 0 ? [] : left.splice(at, 1)
      if (!now || !row.ancestral) return row
      // What someone begins with was settled when the ancestry was chosen.
      const { start: _, natural: __, ...rest } = now.effects ?? {}
      const { start, natural } = row.effects ?? {}
      return update(row, { ...rest, ...(start ? { start } : {}), ...(natural ? { natural } : {}) })
    }),
  }
  // Books that used to leave the traits of their ancestries to the text.
  if (fresh.length && !c.abilities.some((a) => a.ancestral)) {
    changed = true
    for (const trait of left) next = addAncestryTrait(next, trait, skills, lang)
  }
  if (!changed) return c

  // Numbers typed in by hand to make up for what was missing would count twice.
  const [before, after] = [total(c), total(next)]
  const gain = (k: EffectNumber) => (after[k] ?? 0) - (before[k] ?? 0)
  const mods = { ...next.mods }
  for (const k of MOD_KEYS) mods[k] -= alreadyIn(mods[k as ModKey], gain(k))
  const base = Math.max(
    0,
    ...c.edges.map((e) => {
      const text = e.key?.startsWith('arcane-background:') && find(e.key)
      const m = text && resolveText(text.description, lang).match(/(?:pontos de poder|power points):\s*(\d+)/i)
      return m ? Number(m[1]) : 0
    }),
  )
  next = {
    ...next,
    mods,
    maxPP: base ? next.maxPP - alreadyIn(next.maxPP - base, gain('pp')) : next.maxPP,
    runningDie: next.runningDie - 2 * alreadyIn((next.runningDie - 6) / 2, gain('running')),
  }
  return next
}

