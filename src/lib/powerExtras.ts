// Book extensions for powers: `base` (the core power that lends its modifiers),
// `upgrades` (costlier versions) and `source` (which arcane skill is rolled).
import type { Character, CharacterPower, CharacterSkill } from '@/types/character'
import { RANKS, type Entry, type LocalizedText, type Rank } from '@/types/entry'
import { resolveText } from '@/lib/localized'
import { costMin, softBreaks, splitOutModifiers } from '@/lib/powerBuild'
import { fold } from '@/lib/text'

export interface Upgrade {
  /** Power Points on top of the power's own cost. */
  pp: number
  rank: Rank
  text: LocalizedText
}

export function upgradesOf(entry: Entry | undefined): Upgrade[] {
  const raw = entry?.fields?.upgrades
  if (!Array.isArray(raw)) return []
  return raw.map((u) => ({
    pp: costMin(String(u?.pp ?? '')),
    rank: RANKS.includes(u?.rank) ? u.rank : 'novice',
    text: u?.text ?? '',
  }))
}

/** What a saved combination costs beyond the power and its modifiers. */
export function buildSurcharge(
  entry: Entry | undefined,
  b: { version?: number; extra?: number },
): number {
  return (upgradesOf(entry)[b.version ?? -1]?.pp ?? 0) + (b.extra ?? 0)
}

export function upgradesAt(entry: Entry | undefined, rank: Rank): Upgrade[] {
  return upgradesOf(entry).filter((u) => RANKS.indexOf(u.rank) <= RANKS.indexOf(rank))
}

/** The power this one is built on, when its book says so and has it loaded. */
export function basePower<T extends Entry>(entry: Entry, find: (key: string) => T | undefined) {
  const key = entry.fields?.base
  return typeof key === 'string' ? find(key) : undefined
}

/** A power's modifiers text: its own, else its base power's. */
export function modifiersText(
  entry: Entry,
  lang: string,
  find: (key: string) => Entry | undefined,
): string {
  const read = (e: Entry) =>
    splitOutModifiers(softBreaks(resolveText(e.description, lang))).mods
  const own = read(entry)
  if (own) return own
  const base = basePower(entry, find)
  return base ? read(base) : ''
}

/** The name the player gave the power, else the book's. */
export function powerName(p: CharacterPower): string {
  return p.alias?.trim() || p.name
}

/** Arcane skill behind each power source, by any of its names. */
const SOURCE_SKILL: Record<string, string[]> = {
  forca: ['usar a forca', 'use the force'],
  tecnologia: ['tecnologia', 'technology', 'tech'],
}
const SOURCE_KEY: Record<string, string> = {
  forca: 'skill:sw-usar-a-forca',
  tecnologia: 'skill:sw-tecnologia',
}

/** Skill rolled for a power: its source's own, else the sheet's arcane skill. */
export function powerSkill(c: Character, p: CharacterPower): CharacterSkill | undefined {
  const names = p.source ? SOURCE_SKILL[p.source] : undefined
  const bySource =
    names &&
    c.skills.find((s) => s.key === SOURCE_KEY[p.source ?? ''] || names.includes(fold(s.name)))
  return bySource || c.skills.find((s) => s.id === c.arcaneSkillId)
}
