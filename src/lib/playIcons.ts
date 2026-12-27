// Which icon stands for what in play mode. Items are guessed from their names,
// in Portuguese or English, and fall back to an icon for their kind.
import type { IconName } from '@/components/GameIcon'
import { fold } from '@/lib/text'
import { isRanged } from '@/lib/swade'
import type { ArmorSlot, Attribute, CharacterWeapon } from '@/types/character'
import type { EntryType } from '@/types/entry'

export const ATTRIBUTE_ICON: Record<Attribute, IconName> = {
  agility: 'acrobatic',
  smarts: 'brain',
  spirit: 'spark-spirit',
  strength: 'biceps',
  vigor: 'heart-beats',
}

const SKILL_ICON: Record<string, IconName> = {
  academics: 'graduate-cap',
  athletics: 'mountain-climbing',
  battle: 'chess-knight',
  boating: 'sailboat',
  'common-knowledge': 'globe',
  driving: 'steering-wheel',
  electronics: 'circuitry',
  faith: 'prayer',
  fighting: 'crossed-swords',
  focus: 'meditation',
  gambling: 'poker-hand',
  hacking: 'laptop',
  healing: 'healing',
  intimidation: 'screaming',
  languages: 'conversation',
  notice: 'all-seeing-eye',
  occult: 'pentagram-rose',
  performance: 'lyre',
  persuasion: 'talk',
  piloting: 'commercial-airplane',
  psionics: 'psychic-waves',
  repair: 'gear-hammer',
  research: 'magnifying-glass',
  riding: 'horse-head',
  science: 'microscope',
  shooting: 'bow-arrow',
  spellcasting: 'spell-book',
  stealth: 'hooded-figure',
  survival: 'campfire',
  taunt: 'imp-laugh',
  thievery: 'lockpicks',
  'weird-science': 'tesla-coil',
}

/** Icon of a standard skill, else the one of its attribute. */
export function skillIcon(s: { ref?: string; attribute: Attribute }): IconName {
  return SKILL_ICON[s.ref ?? ''] ?? ATTRIBUTE_ICON[s.attribute]
}

export const SLOT_ICON: Record<ArmorSlot, IconName> = {
  torso: 'breastplate',
  head: 'visored-helm',
  arms: 'gauntlet',
  legs: 'greaves',
  shield: 'shield',
}

export const TYPE_ICON: Record<EntryType, IconName> = {
  edge: 'medal',
  hindrance: 'crossed-chains',
  power: 'magic-swirl',
  skill: 'skills',
  gear: 'knapsack',
  weapon: 'broadsword',
  armor: 'breastplate',
  vehicle: 'steering-wheel',
  ancestry: 'family-tree',
  rule: 'rule-book',
  'setting-rule': 'rule-book',
  bestiary: 'beast-eye',
}

type Guess = [RegExp, IconName]
const guess = (name: string, list: Guess[]) =>
  list.find(([pattern]) => pattern.test(fold(name)))?.[1]

const WEAPONS: Guess[] = [
  [/\b(desarmad|unarmed|punho|fist)/, 'punch'],
  [/\b(improvisad|improvised)/, 'broken-bottle'],
  [/sabre de luz|lightsaber|energ|laser sword/, 'energy-sword'],
  [/\b(besta|crossbow)/, 'crossbow'],
  [/\b(arco|bow|longbow)\b/, 'bow-arrow'],
  [/\b(machad|axe|battleaxe)/, 'battle-axe'],
  [/\b(adaga|faca|punhal|dagger|knife)/, 'plain-dagger'],
  [/\b(lanca|spear|pike|alabarda|halberd)/, 'spears'],
  [/\b(martelo|maca|maul|hammer|mace|warhammer)\b/, 'warhammer'],
  [/\b(cajado|bordao|staff)/, 'wizard-staff'],
]

export function weaponIcon(w: CharacterWeapon): IconName {
  const byName = guess(w.name, WEAPONS)
  if (byName) return byName
  if (!isRanged(w)) return 'broadsword'
  return /^\s*(for|str)/i.test(w.damage) ? 'thrown-daggers' : 'pistol-gun'
}

const POWERS: Guess[] = [
  [/\b(cura|heal|alivio|relief|ressur|resurrect)/, 'healing'],
  [/\b(prote|barreira|armadura|deflex|defle|barrier|ward)/, 'bolt-shield'],
  [/\b(invis)/, 'invisible'],
  [/\b(explos|blast|burst|rajada|fogo|fire)/, 'fire-spell-cast'],
  [/\b(raio|bolt|dardo)/, 'bolt-spell-cast'],
  [/\b(tele|passo)/, 'teleport'],
  [/\b(voo|voar|fly)/, 'feathered-wing'],
  [/\b(mente|mental|mind|telepat|confus|ilus|illus)/, 'psychic-waves'],
]

export const powerIcon = (name: string): IconName => guess(name, POWERS) ?? 'magic-swirl'

const GEAR: Guess[] = [
  [/\b(pocao|potion|elixir|frasco|vial)/, 'health-potion'],
  [/\b(corda|rope)/, 'rope-coil'],
  [/\b(tocha|lanterna|torch|lantern|flashlight)/, 'torch'],
  [/\b(livro|grimorio|diario|book|tome|journal)/, 'book-cover'],
  [/\b(kit|ferrament|tool)/, 'toolbox'],
  [/\b(gazua|lockpick)/, 'lockpicks'],
]

export const gearIcon = (name: string): IconName => guess(name, GEAR) ?? 'knapsack'
