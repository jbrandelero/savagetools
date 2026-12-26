// Effects a book states as data (`fields.effects`) instead of in its text.
import type { Attribute } from '@/types/character'
import type { Entry } from '@/types/entry'
import {
  ATTRIBUTE_NAMES,
  EFFECT_NUMBERS,
  hasEffects,
  type EffectNumber,
  type ItemEffects,
} from '@/lib/effects'
import { fold } from '@/lib/text'

/** A number, "G" or "2G" (times the grade value), or one number per grade value. */
export type Amount = number | string | number[]

export interface EntryEffect {
  /** What it changes: one of `EFFECT_NUMBERS`, "roll", "attribute", "dice"… */
  stat: string
  /** Skill or attribute, for "roll" and "attribute". */
  trait?: string
  add?: Amount
  times?: Amount
  /** A value that takes the place of the old one; per grade value in a list. */
  set?: string | number | (string | number)[]
  /** Counts only for someone without torso armor. */
  when?: 'unarmored'
}

/** The effects of an entry; undefined when its book leaves them to the text. */
export function effectList(e: Entry | undefined): EntryEffect[] {
  const raw = e?.fields?.effects
  return Array.isArray(raw) ? raw.filter((x) => typeof x?.stat === 'string') : []
}
export const statesEffects = (e: Entry) => Array.isArray(e.fields?.effects)

const pick = <T>(v: T | T[], g: number): T | undefined =>
  Array.isArray(v) ? v[Math.min(v.length, Math.max(1, g)) - 1] : v

export function effectNumber(v: unknown, g: number, none = 0): number {
  const x = pick(v, g)
  if (typeof x === 'number') return x
  const m = typeof x === 'string' ? x.match(/^([+-]?\d*)G$/i) : null
  return m ? g * Number(/\d/.test(m[1]) ? m[1] : `${m[1]}1`) : none
}

const isNumber = (s: string): s is EffectNumber => EFFECT_NUMBERS.includes(s as EffectNumber)
/** "d8" as a step: d4 is 1. */
const stepOf = (die: string) => {
  const m = die.match(/^d(\d+)(?:\+(\d))?$/)
  return m ? (Number(m[1]) - 2) / 2 + Number(m[2] ?? 0) : 0
}

/** What the entry changes on a character sheet, at grade value `g`. */
export function sheetEffects(e: Entry, g: number): ItemEffects {
  const all = effectList(e)
  const bare = collect(all.filter((x) => x.when === 'unarmored'), g)
  return {
    ...collect(all.filter((x) => x.when === undefined), g),
    ...(hasEffects(bare) ? { bare } : {}),
  }
}

function collect(list: EntryEffect[], g: number): ItemEffects {
  const out: ItemEffects = {}
  for (const x of list) {
    const plus = effectNumber(x.add, g)
    const set = pick(x.set, g)
    const trait = fold(String(x.trait ?? ''))
    const attribute: Attribute | undefined = ATTRIBUTE_NAMES[trait]
    if (x.stat === 'dice') {
      if (set) out.dice = String(set)
    } else if (x.stat === 'rof') {
      if (set) out.rof = Number(set)
    } else if (x.stat === 'roll') {
      if (plus && trait) out.rolls = { ...out.rolls, [trait]: (out.rolls?.[trait] ?? 0) + plus }
    } else if (x.stat === 'attribute') {
      if (!attribute) continue
      if (plus) out.raise = { ...out.raise, [attribute]: plus }
      if (set) out.attributes = { ...out.attributes, [attribute]: stepOf(String(set)) }
    } else if (isNumber(x.stat)) {
      if (plus) out[x.stat] = (out[x.stat] ?? 0) + plus
      if (x.stat === 'range' && effectNumber(x.times, g, 1) !== 1)
        out.rangeTimes = effectNumber(x.times, g, 1)
    }
  }
  return out
}
