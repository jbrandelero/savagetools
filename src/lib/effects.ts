// What an enhanced item, a modification or an ancestry trait changes in numbers.
// Books only write it as text ("Dano +G e ataque -1"), so it is read once, when
// the thing is added to a sheet, and kept there as `ItemEffects`. Anything that
// depends on the situation ("contra alvos Feridos") is left to the text.
import type { Attribute, Step } from '@/types/character'
import type { LocalizedText } from '@/types/entry'
import { fold } from '@/lib/text'

/** Plain amounts added to a value. */
export const EFFECT_NUMBERS = [
  'attack',
  'damage',
  'ap',
  'parry',
  'armor',
  'toughness',
  'size',
  'pace',
  /** Die types of the running die. */
  'running',
  /** Die types the minimum Strength drops. */
  'minStr',
  /** Added to the Short range; Medium and Long grow by 2x and 4x. */
  'range',
  /** Percent added to the magazine. */
  'shots',
  /** Die types of the extra damage die of a raise. */
  'raiseDie',
  'raiseDamage',
  'pp',
  /** Armor that does not add to other armor: used only when it is the best. */
  'naturalArmor',
  /** Edges granted for free. */
  'edges',
  /** Melee Reach. */
  'reach',
  /** Flying Pace. */
  'fly',
  /** Die types Strength counts as higher for what one can carry. */
  'load',
  /** Wounds taken before being Incapacitated. */
  'wounds',
  /** Points of Wound penalties ignored. */
  'ignoreWounds',
  /** Bennies at the start of each session. */
  'bennies',
  /** Points to spend at creation. */
  'attributePoints',
  'skillPoints',
] as const
export type EffectNumber = (typeof EFFECT_NUMBERS)[number]

/** Something that only counts in a situation the table has to judge. */
export interface Situational {
  /** What it changes: "damage", "roll", "any-roll", "powerRoll"… */
  stat: string
  /** Folded skill or attribute, for "roll". */
  trait?: string
  add: number
  /** The situation, in the book's words. */
  text: LocalizedText
  /** The Edge, item or modification it comes from; worked out, never stored. */
  source?: string
}

export type ItemEffects = Partial<Record<EffectNumber, number>> & {
  /** Extra damage dice: "1d4". */
  dice?: string
  /** Rate of Fire the item forces. */
  rof?: number
  /** Multiplies every range bracket. */
  rangeTimes?: number
  /** Attributes raised to at least this step while in use. */
  attributes?: Partial<Record<Attribute, Step>>
  /** Die types an attribute goes up while in use. */
  raise?: Partial<Record<Attribute, number>>
  /** Die types a skill goes up, by folded name. */
  skills?: Record<string, number>
  /** What only counts for someone without torso armor. */
  bare?: ItemEffects
  /** Bonus to rolls by folded trait name ("pilotar", "astucia"). */
  rolls?: Record<string, number>
  /** Trait and step someone begins with: `[folded name, step]`. */
  start?: [string, Step]
  /** Damage of a natural weapon. */
  natural?: string
  situational?: Situational[]
  /** Properties (keys of their rules) it gives the item, or takes from it. */
  grants?: string[]
  removes?: string[]
}

/** Attributes as the books name them, without accents. */
export const ATTRIBUTE_NAMES: Record<string, Attribute> = {
  agilidade: 'agility',
  agility: 'agility',
  astucia: 'smarts',
  esperteza: 'smarts',
  smarts: 'smarts',
  espirito: 'spirit',
  spirit: 'spirit',
  forca: 'strength',
  strength: 'strength',
  vigor: 'vigor',
}

type Set = (e: ItemEffects, n: number) => void
const add =
  (key: EffectNumber): Set =>
  (e, n) => {
    e[key] = (e[key] ?? 0) + n
  }

const N = '([+-]\\d+|\\+g)'
/** Terms that may stand in a list: "ataque +1 e dano -1". Folded text. */
const TERMS: [RegExp, Set][] = [
  [new RegExp(`^(?:soma )?${N} no dano com ampliacao(?: no ataque)?`), add('raiseDamage')],
  [new RegExp(`^(?:o )?(?:dano|damage) (?:soma )?${N}(?!d)`), add('damage')],
  [new RegExp(`^(?:soma )?${N} (?:no|de) (?:dano|damage)`), add('damage')],
  [new RegExp(`^(?:o )?(?:ataque|attack) (?:soma )?${N}`), add('attack')],
  [new RegExp(`^(?:soma )?${N} (?:no ataque|(?:to )?attack)`), add('attack')],
  [new RegExp(`^(?:pa|ap) ${N}`), add('ap')],
  [new RegExp(`^(?:aparar|parry) ${N}(?: enquanto estiver em uso)?`), add('parry')],
  [new RegExp(`^(?:soma )?${N} no aparar`), add('parry')],
  [new RegExp(`^(?:armadura|armor) ${N}`), add('armor')],
  [new RegExp(`^(?:resistencia|toughness) ${N}`), add('toughness')],
  [new RegExp(`^(?:movimentacao|pace) ${N}`), add('pace')],
  [new RegExp(`^tamanho ${N}(?: \\(resistencia [+-]\\d\\))?`), add('size')],
]

/** Whole sentences with a wording of their own. */
const SENTENCES: [RegExp, (e: ItemEffects, m: RegExpMatchArray, g: number) => void][] = [
  [/^o dado de corrida (aumenta|diminui) em (um|dois) tipos?/, (e, m) => add('running')(e, (m[1] === 'aumenta' ? 1 : -1) * (m[2] === 'um' ? 1 : 2))],
  [/^a resistencia (aumenta|diminui) em (\d)/, (e, m) => add('toughness')(e, (m[1] === 'aumenta' ? 1 : -1) * Number(m[2]))],
  [/^tem armadura \+(\d) natural/, (e, m) => add('naturalArmor')(e, Number(m[1]))],
  [/^a (?:forca minima|agilidade exigida pela arma) (?:cai|diminui) um tipo(?: de dado)? por valor de grau/, (e, m, g) => (m[0].startsWith('a forca') ? add('minStr')(e, g) : undefined)],
  [/^trate a forca minima como um tipo menor/, (e) => add('minStr')(e, 1)],
  [/^(?:a )?distancia (?:aumenta em )?\+?(\d+)\/\d+\/\d+ por valor de grau/, (e, m, g) => add('range')(e, Number(m[1]) * g)],
  [/^disparos \+(\d+)% por valor de grau/, (e, m, g) => add('shots')(e, Number(m[1]) * g)],
  [/^pode atirar com cdt (\d)/, (e, m) => void (e.rof = Number(m[1]))],
  [/^a cdt cai para (\d)/, (e, m) => void (e.rof = Number(m[1]))],
  [/^o dado de dano adicional por ampliacao sobe (um|g) tipos?/, (e, m, g) => add('raiseDie')(e, m[1] === 'g' ? g : 1)],
  [/^o dado de dano adicional por ampliacao corpo a corpo e d8/, (e) => add('raiseDie')(e, 1)],
  [/^guarda (\d) pontos de poder adicionais por valor de grau/, (e, m, g) => add('pp')(e, Number(m[1]) * g)],
  [/^aumenta (?:a|o) (forca|vigor|agilidade|astucia|espirito) em um tipo de dado/, (e, m) => void (e.raise = { ...e.raise, [ATTRIBUTE_NAMES[m[1]]]: 1 })],
  [/^(?:a )?resistencia em (\d)/, (e, m) => add('toughness')(e, Number(m[1]))],
  [/^\+(\d) de armadura/, (e, m) => add('armor')(e, Number(m[1]))],
  [/^o bonus de aparar do escudo aumenta em (\d)/, (e, m) => add('parry')(e, Number(m[1]))],
  [/^comeca com uma vantagem de novato(?: a escolha)?/, (e) => add('edges')(e, 1)],
]

const CONNECTOR = /^(?:\s*,\s*|\s+)(?:e\s+)?/
/** "Soma +1 em Eletrônica e Tecnologia (+2 com Valor de Grau 3)" */
// The list ends in a letter, so that the space before a parenthesis is left to it.
const ROLLS = /^(?:soma|sofre)?\s*([+-]\d)(?: em rolagens de| em) ([a-z][a-z, ]*[a-z])(?: \(([+-]\d) com valor de grau (\d)\))?/

const ONLY_WHEN = /^(?:blaster|arma branca|invocacao)\b/

/** Reads a list of terms from the start of a sentence; keeps what is certain. */
function readTerms(sentence: string, g: number, known: (name: string) => boolean): ItemEffects {
  const out: ItemEffects = {}
  let rest = sentence
  // "Vibrolâmina famosa: dano +1", "Parasitas vivos: ..."
  const lead = rest.match(/^[a-z][^:.]*: (?=\S)/)
  // "Blaster: soma +1 em Atirar" only counts with a blaster in hand.
  if (lead && ONLY_WHEN.test(lead[0])) return out
  if (lead) rest = rest.slice(lead[0].length)
  while (rest) {
    const step = readOne(rest, out, g, known)
    if (!step) break
    rest = rest.slice(step)
    const join = rest.match(CONNECTOR)
    if (!join || !join[0]) break
    rest = rest.slice(join[0].length)
  }
  return out
}

/** Applies the term `text` starts with; returns its length, or 0. */
function readOne(
  text: string,
  out: ItemEffects,
  g: number,
  known: (name: string) => boolean,
): number {
  /** A term followed by anything but a pause or another term is conditional. */
  const ends = (at: number) => /^(?:$|[.,;:]| e (?!com ))/.test(text.slice(at))

  const dice = text.match(
    /^dano \+(\d?d\d+)(?: de um tipo de energia, definido na instalacao)?(?: \(\+(\d?d\d+) com valor de grau (\d)\))?/,
  )
  if (dice && ends(dice[0].length)) {
    out.dice = dice[2] && g >= Number(dice[3]) ? dice[2] : dice[1]
    return dice[0].length
  }
  for (const [re, fn] of SENTENCES) {
    const m = text.match(re)
    if (m && ends(m[0].length)) {
      fn(out, m, g)
      return m[0].length
    }
  }
  for (const [re, set] of TERMS) {
    const m = text.match(re)
    if (!m) continue
    const each = text.slice(m[0].length).match(/^ por valor de grau/)
    const length = m[0].length + (each?.[0].length ?? 0)
    if (!ends(length)) continue
    set(out, (m[1] === '+g' ? g : Number(m[1])) * (each ? g : 1))
    return length
  }
  const rolls = text.match(ROLLS)
  if (rolls) {
    // The list may run into the next clause: give up its tail until all is known.
    let list = rolls[2].trim().replace(/ e$/, '')
    while (list && !list.split(/, | e /).every(known))
      list = list.slice(0, Math.max(0, list.lastIndexOf(',')))
    const whole = list === rolls[2].trim()
    if (list && (!whole || ends(rolls[0].length))) {
      const better = whole && rolls[3] && g >= Number(rolls[4])
      const value = Number(better ? rolls[3] : rolls[1])
      const names = list.split(/, | e /)
      out.rolls = { ...out.rolls, ...Object.fromEntries(names.map((n) => [n, value])) }
      return whole ? rolls[0].length : text.indexOf(rolls[2]) + list.length
    }
  }
  return 0
}

/** Everything a text grants at all times, at grade value `g`. */
export function readEffects(
  text: string,
  g = 1,
  known: (name: string) => boolean = () => false,
): ItemEffects {
  let out: ItemEffects = {}
  const sentences = fold(text).replace(/[−–]/g, '-').split(/(?<=\.)\s+/)
  for (const raw of sentences) {
    const s = raw.trim()
    // "Com Valor de Grau 3, ataque +2": replaces what came before.
    const graded = s.match(/^com valor de grau (\d)(?: ou mais)?, (.*)$/)
    if (graded) {
      if (g < Number(graded[1])) continue
      if (/^sem a penalidade de dano/.test(graded[2])) delete out.damage
      else out = { ...out, ...readTerms(graded[2], g, known) }
      continue
    }
    const set = s.match(/^(?:a|o) (forca|vigor|agilidade|astucia|espirito) passa a d(\d+)(?:\+(\d))?(?: se for menor)?\.?$/)
    if (set) {
      out.attributes = {
        ...out.attributes,
        [ATTRIBUTE_NAMES[set[1]]]: (Number(set[2]) - 2) / 2 + Number(set[3] ?? 0),
      }
      continue
    }
    const start = s.match(/^comeca com d(\d+) em ([a-z ]+?)(?= e pode| em vez|\.|$)/)
    if (start) {
      if (!known(start[2])) continue
      out.start = [start[2], (Number(start[1]) - 2) / 2]
      continue
    }
    const bare = s.match(/^sem armadura, (.*)$/)
    if (bare) {
      const { armor, ...e } = readTerms(bare[1], g, known)
      if (armor) e.naturalArmor = armor
      if (hasEffects(e)) out.bare = e
      continue
    }
    // "a distância dobra com Valor de Grau 2 ou mais"
    const twice = s.match(/distancia dobra com valor de grau (\d)/)
    if (twice && g >= Number(twice[1])) out.rangeTimes = 2
    const { armor, ...terms } = readTerms(s, g, known)
    const natural = /nao acumula com armadura vestida/.test(s)
    out = mergeEffects([out, terms, armor ? { [natural ? 'naturalArmor' : 'armor']: armor } : {}])
  }
  return out
}

/** A natural weapon: "Armas Naturais que causam Força+d4". */
export function readNaturalWeapon(text: string): string | undefined {
  return text.match(/(?:armas? natura(?:l|is)|ataques desarmados)[^.]* causam? (?:força|for)\+(d\d+)/i)?.[1]
}

/** Adds up effects; what cannot add up keeps the best. */
export function mergeEffects(all: (ItemEffects | undefined)[]): ItemEffects {
  const out: ItemEffects = {}
  for (const e of all) {
    if (!e) continue
    for (const k of EFFECT_NUMBERS) {
      const [had, more] = [out[k] ?? 0, e[k] ?? 0]
      if (more) out[k] = k === 'naturalArmor' ? Math.max(had, more) : had + more
    }
    if (e.dice) out.dice = out.dice ? `${out.dice}+${e.dice}` : e.dice
    if (e.rof) out.rof = e.rof
    if (e.rangeTimes) out.rangeTimes = Math.max(out.rangeTimes ?? 1, e.rangeTimes)
    if (e.start) out.start = e.start
    if (e.bare) out.bare = mergeEffects([out.bare, e.bare])
    for (const [a, n] of Object.entries(e.raise ?? {})) {
      const key = a as Attribute
      out.raise = { ...out.raise, [key]: (out.raise?.[key] ?? 0) + n }
    }
    if (e.natural) out.natural = e.natural
    if (e.situational) out.situational = [...(out.situational ?? []), ...e.situational]
    if (e.grants) out.grants = [...new Set([...(out.grants ?? []), ...e.grants])]
    if (e.removes) out.removes = [...new Set([...(out.removes ?? []), ...e.removes])]
    for (const [a, step] of Object.entries(e.attributes ?? {})) {
      const key = a as Attribute
      out.attributes = { ...out.attributes, [key]: Math.max(out.attributes?.[key] ?? 0, step) }
    }
    for (const [name, n] of Object.entries(e.skills ?? {}))
      out.skills = { ...out.skills, [name]: (out.skills?.[name] ?? 0) + n }
    for (const [name, n] of Object.entries(e.rolls ?? {}))
      out.rolls = { ...out.rolls, [name]: (out.rolls?.[name] ?? 0) + n }
  }
  return out
}

export function hasEffects(e: ItemEffects | undefined): e is ItemEffects {
  return !!e && Object.keys(e).length > 0
}
