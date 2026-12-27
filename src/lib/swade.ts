// The arithmetic behind a character sheet. Pure functions, no UI.
import type { Attribute, Character, CharacterSkill, CharacterWeapon } from '@/types/character'
import type { Rank } from '@/types/entry'
import { stepDie } from '@/lib/dice'
import { equipped } from '@/lib/equipped'
import { ATTRIBUTE_NAMES } from '@/lib/effects'
import { fold } from '@/lib/text'

/** Standard skills and the attribute each is linked to. */
export const SKILLS: { id: string; attribute: Attribute; core?: boolean; pt: string; en: string }[] = [
  { id: 'academics', attribute: 'smarts', pt: 'Conhecimento Acadêmico', en: 'Academics' },
  { id: 'athletics', attribute: 'agility', core: true, pt: 'Atletismo', en: 'Athletics' },
  { id: 'battle', attribute: 'smarts', pt: 'Conhecimento Batalha', en: 'Battle' },
  { id: 'boating', attribute: 'agility', pt: 'Navegar', en: 'Boating' },
  { id: 'common-knowledge', attribute: 'smarts', core: true, pt: 'Conhecimento Geral', en: 'Common Knowledge' },
  { id: 'driving', attribute: 'agility', pt: 'Dirigir', en: 'Driving' },
  { id: 'electronics', attribute: 'smarts', pt: 'Eletrônica', en: 'Electronics' },
  { id: 'faith', attribute: 'spirit', pt: 'Fé', en: 'Faith' },
  { id: 'fighting', attribute: 'agility', pt: 'Lutar', en: 'Fighting' },
  { id: 'focus', attribute: 'spirit', pt: 'Foco', en: 'Focus' },
  { id: 'gambling', attribute: 'smarts', pt: 'Jogar', en: 'Gambling' },
  { id: 'hacking', attribute: 'smarts', pt: 'Hackear', en: 'Hacking' },
  { id: 'healing', attribute: 'smarts', pt: 'Curar', en: 'Healing' },
  { id: 'intimidation', attribute: 'spirit', pt: 'Intimidar', en: 'Intimidation' },
  { id: 'languages', attribute: 'smarts', pt: 'Idiomas', en: 'Language' },
  { id: 'notice', attribute: 'smarts', core: true, pt: 'Perceber', en: 'Notice' },
  { id: 'occult', attribute: 'smarts', pt: 'Ocultismo', en: 'Occult' },
  { id: 'performance', attribute: 'spirit', pt: 'Performance', en: 'Performance' },
  { id: 'persuasion', attribute: 'spirit', core: true, pt: 'Persuadir', en: 'Persuasion' },
  { id: 'piloting', attribute: 'agility', pt: 'Pilotar', en: 'Piloting' },
  { id: 'psionics', attribute: 'smarts', pt: 'Psiônicos', en: 'Psionics' },
  { id: 'repair', attribute: 'smarts', pt: 'Consertar', en: 'Repair' },
  { id: 'research', attribute: 'smarts', pt: 'Pesquisar', en: 'Research' },
  { id: 'riding', attribute: 'agility', pt: 'Cavalgar', en: 'Riding' },
  { id: 'science', attribute: 'smarts', pt: 'Ciência', en: 'Science' },
  { id: 'shooting', attribute: 'agility', pt: 'Atirar', en: 'Shooting' },
  { id: 'spellcasting', attribute: 'smarts', pt: 'Conjurar', en: 'Spellcasting' },
  { id: 'stealth', attribute: 'agility', core: true, pt: 'Furtividade', en: 'Stealth' },
  { id: 'survival', attribute: 'smarts', pt: 'Sobrevivência', en: 'Survival' },
  { id: 'taunt', attribute: 'smarts', pt: 'Provocar', en: 'Taunt' },
  { id: 'thievery', attribute: 'agility', pt: 'Ladinagem', en: 'Thievery' },
  { id: 'weird-science', attribute: 'smarts', pt: 'Ciência Estranha', en: 'Weird Science' },
]

const SKILL_BY_ID = new Map(SKILLS.map((s) => [s.id, s]))

export function catalogSkill(id: string | undefined) {
  return id ? SKILL_BY_ID.get(id) : undefined
}

/** Standard skills are named in the reader's language, custom ones as typed. */
export function skillName(skill: { ref?: string; name: string }, lang: string): string {
  const hit = catalogSkill(skill.ref)
  if (!hit) return skill.name
  return lang.startsWith('pt') ? hit.pt : hit.en
}

/** Skills everyone starts with at d4, for free. */
export function isCoreSkill(skill: CharacterSkill): boolean {
  return !!catalogSkill(skill.ref)?.core
}

/** Recognize an attribute written in a book ("Esperteza", "Smarts"). */
export function parseAttribute(text: string): Attribute | undefined {
  const s = text.trim().toLowerCase()
  if (s.startsWith('agi')) return 'agility'
  if (/^(sma|esp?ert|ast[úu]|int)/.test(s)) return 'smarts'
  if (/^(spi|esp[íi])/.test(s)) return 'spirit'
  if (/^(str|for)/.test(s)) return 'strength'
  if (s.startsWith('vig')) return 'vigor'
  return undefined
}

/** First number in a book value: "+3" -> 3, "0,5" -> 0.5, "4.000" -> 4000, "" -> 0. */
export function firstNumber(text: string): number {
  const thousands = text.match(/^\s*([1-9]\d{0,2}(?:[.,]\d{3})+)\b/)
  if (thousands) return Number(thousands[1].replace(/[.,]/g, ''))
  const m = text.replace(/[−–]/g, '-').match(/-?\d+(?:[.,]\d+)?/)
  return m ? Number(m[0].replace(',', '.')) : 0
}

const RANK_ORDER: Rank[] = ['novice', 'seasoned', 'veteran', 'heroic', 'legendary']

/** A new Rank every four Advances. */
export function rankOf(advances: number): Rank {
  return RANK_ORDER[Math.min(4, Math.floor(advances / 4))]
}

/** Half a trait die plus half its bonus, as used by Parry and Toughness. */
function half(step: number): number {
  const { sides, mod } = stepDie(step)
  return sides / 2 + Math.floor(mod / 2)
}

export function findSkill(c: Character, ref: string): CharacterSkill | undefined {
  return c.skills.find((s) => s.ref === ref)
}

/** Die types the character's Strength falls short of a "d8"-style minimum. */
export function strengthGap(c: Character, minStr: string): number {
  const m = minStr.match(/d(\d+)(?:\s*\+\s*(\d+))?/i)
  if (!m) return 0
  const needed = (Number(m[1]) - 2) / 2 + Number(m[2] ?? 0)
  return Math.max(0, needed - c.attributes.strength)
}

/** Weapons fired or thrown list a range bracket ("12/24/48"). */
export function isRanged(w: CharacterWeapon): boolean {
  return /\d+\s*\/\s*\d+/.test(w.range)
}

/** Bullets spent when firing at each Rate of Fire. */
const BULLETS = [0, 1, 5, 10, 20, 40, 50]
export function bulletsFor(rof: number): number {
  return BULLETS[Math.min(6, Math.max(1, rof))]
}

/** The skill (or lack of one) a weapon attacks with. */
export function attackSkill(
  c: Character,
  w: CharacterWeapon,
): { skill?: CharacterSkill; ref: string } {
  const chosen = c.skills.find((s) => s.id === w.skillId)
  if (chosen) return { skill: chosen, ref: chosen.ref ?? '' }
  // Bows and guns are fired; a thrown blade ("Str+d4") uses Athletics.
  const thrown = /^\s*(for|str)/i.test(w.damage)
  const ref = !isRanged(w) ? 'fighting' : thrown ? 'athletics' : 'shooting'
  return { skill: findSkill(c, ref), ref }
}

const AMBIDEXTROUS = ['ambidestro', 'ambidextrous']

/** Attacking with this weapon suffers for the hand that holds it. */
export function isAwkward(c: Character, w: CharacterWeapon): boolean {
  return (
    !!w.offHand &&
    !c.edges.some((e) => e.key === 'edge:ambidextrous' || AMBIDEXTROUS.includes(fold(e.name)))
  )
}

/** Parry a weapon in hand gives; its bonus asks for Strength and the good hand. */
function weaponParry(c: Character, w: CharacterWeapon): number {
  if (!w.ready) return 0
  const lost = isAwkward(c, w) || strengthGap(c, w.minStr) > 0
  return lost ? Math.min(0, w.parry) : w.parry
}

/** Large, Huge and Gargantuan creatures take more Wounds. */
const sizeWounds = (size: number) => (size >= 12 ? 3 : size >= 8 ? 2 : size >= 4 ? 1 : 0)

export interface Derived {
  rank: Rank
  pace: number
  parry: number
  /** Total Toughness, armor included. */
  toughness: number
  /** The torso armor within Toughness. */
  armor: number
  load: number
  loadLimit: number
  encumbered: boolean
  /** Pace and Agility penalty (<= 0) for worn armor beyond one's Strength. */
  armorPenalty: number
  maxWounds: number
  maxBennies: number
  /** Penalty from wounds and fatigue, as a value <= 0. */
  penalty: number
}

export const FATIGUE_LEVELS = 2

export function derive(sheet: Character): Derived {
  const c = equipped(sheet)
  const worn = c.armor.filter((a) => a.equipped)
  // Ordinary hits land on the torso. A second layer adds half its value.
  const layers = worn.filter((a) => a.slot === 'torso').sort((a, b) => b.armor - a.armor)
  const torso = (layers[0]?.armor ?? 0) + Math.floor((layers[1]?.armor ?? 0) / 2)
  const armor = Math.max(0, Math.max(torso, c.naturalArmor) + c.mods.armor)
  const armorGap = worn.reduce((sum, a) => {
    const gap = strengthGap(c, a.minStr)
    // Layering makes the heavier piece one die type harder to carry.
    return sum + (gap > 0 && layers.length > 1 && a === layers[0] ? gap + 1 : gap)
  }, 0)
  const fighting = findSkill(c, 'fighting')

  const load =
    [...c.weapons, ...c.armor].reduce((sum, i) => sum + i.weight, 0) +
    c.gear.reduce((sum, i) => sum + i.weight * i.qty, 0)
  const loadLimit =
    Math.max(1, c.attributes.strength + c.mods.load) * (c.weightUnit === 'kg' ? 10 : 20)

  return {
    rank: rankOf(c.advances.length),
    pace: Math.max(1, 6 + c.mods.pace),
    parry:
      2 +
      (fighting && fighting.step > 0 ? half(fighting.step) : 0) +
      worn.reduce((sum, a) => sum + a.parry, 0) +
      c.weapons.reduce((sum, w) => sum + weaponParry(c, w), 0) +
      c.mods.parry,
    toughness: 2 + half(c.attributes.vigor) + c.mods.size + c.mods.toughness + armor,
    armor,
    load: Math.round(load * 100) / 100,
    loadLimit,
    encumbered: c.trackLoad && load > loadLimit,
    armorPenalty: 0 - armorGap,
    maxWounds: Math.max(1, (c.wildCard ? 3 : 1) + c.mods.wounds + sizeWounds(c.mods.size)),
    maxBennies: Math.max(0, (c.wildCard ? 3 : 0) + c.mods.bennies),
    penalty:
      0 - Math.max(0, Math.min(3, c.play.wounds) - c.mods.ignoreWounds) - c.play.fatigue,
  }
}

/** States that leave the character Distracted: -2 to every Trait roll. */
const DISTRACTING = ['distracted', 'bound']

/** Being Stunned also brings these on; each then wears off on its own. */
export const STUN_EFFECTS = ['distracted', 'vulnerable', 'prone']

export function isDistracted(c: Character): boolean {
  return c.play.states.some((s) => DISTRACTING.includes(s))
}

/** States that leave the character where they are. */
const HELD = ['stunned', 'entangled', 'bound']

/** Pace and Parry as they stand right now, with wounds, load and states. */
export function currentStats(c: Character, d: Derived) {
  const prone = c.play.states.includes('prone')
  return {
    pace:
      c.play.incapacitated || c.play.states.some((s) => HELD.includes(s))
        ? 0
        : Math.max(
            1,
            d.pace - Math.min(3, c.play.wounds) - (d.encumbered ? 2 : 0) + d.armorPenalty,
          ),
    parry: d.parry - (prone ? 2 : 0) + (c.play.turn.defend ? 4 : 0),
  }
}

/** The skill of a sheet a book calls `name`, already folded. */
export function skillNamed(c: Character, name: string): CharacterSkill | undefined {
  const ref = SKILLS.find((s) => fold(s.pt) === name || fold(s.en) === name)?.id
  return c.skills.find((s) => (ref && s.ref === ref) || fold(s.name) === name)
}

/** Skill points a skill costs: 1 per step up to its attribute, 2 beyond it. */
export function skillCost(c: Character, skill: CharacterSkill): number {
  const from = isCoreSkill(skill) ? 1 : 0
  const cap = c.attributes[skill.attribute]
  let cost = 0
  for (let step = from + 1; step <= skill.step; step++) cost += step > cap ? 2 : 1
  return cost
}

export interface Budget {
  attributes: { used: number; total: number }
  skills: { used: number; total: number }
  edges: { used: number; total: number }
  /** Points from Hindrances, and how many the overspending above consumes. */
  hindrances: { used: number; total: number }
}

export const MAX_HINDRANCE_POINTS = 4

/**
 * Creation points spent vs available. Advances and ancestry bonuses raise the
 * totals; anything past them is paid with Hindrance points (2 for an attribute
 * step or an edge, 1 for a skill point).
 */
export function budget(c: Character): Budget {
  const advances = (type: string) => c.advances.filter((a) => a.type === type).length
  const attributes = {
    used: Object.values(c.attributes).reduce((sum, s) => sum + s - 1, 0),
    total: c.points.attributes + c.bonus.attributes + advances('attribute'),
  }
  const skills = {
    used: c.skills.reduce((sum, s) => sum + skillCost(c, s), 0),
    total: c.points.skills + c.bonus.skills + advances('skills') * 2,
  }
  const edges = { used: c.edges.length, total: c.bonus.edges + advances('edge') }
  for (const trait of [...c.edges, ...c.hindrances, ...c.abilities]) {
    edges.total += trait.effects?.edges ?? 0
    attributes.total += trait.effects?.attributePoints ?? 0
    skills.total += trait.effects?.skillPoints ?? 0
  }
  // What the ancestry starts higher costs nothing.
  for (const trait of c.abilities) {
    if (!trait.effects?.start) continue
    const [name, step] = trait.effects.start
    const attribute = ATTRIBUTE_NAMES[name]
    const skill = skillNamed(c, name)
    if (attribute) attributes.total += Math.min(step, c.attributes[attribute]) - 1
    else if (skill)
      skills.total += skillCost(c, { ...skill, step: Math.min(step, skill.step) })
  }
  const over = (b: { used: number; total: number }) => Math.max(0, b.used - b.total)
  return {
    attributes,
    skills,
    edges,
    hindrances: {
      used: over(attributes) * 2 + over(edges) * 2 + over(skills),
      total: Math.min(
        MAX_HINDRANCE_POINTS,
        c.hindrances.reduce((sum, h) => sum + (h.severity === 'major' ? 2 : 1), 0),
      ),
    },
  }
}

/**
 * Advances that raise an attribute too soon: once per Rank, and every other
 * Advance for a Legendary character.
 */
export function earlyAttributes(advances: Character['advances']): number[] {
  let last = -2
  return advances.flatMap((a, i) => {
    if (a.type !== 'attribute') return []
    const legendary = i >= 16
    const early = legendary
      ? last >= 16 && i - last < 2
      : last >= 0 && Math.floor(last / 4) === Math.floor(i / 4)
    last = i
    return early ? [i] : []
  })
}
