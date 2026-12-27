// A player character sheet. Everything here is what the player wrote down;
// derived numbers (Parry, Toughness, ...) are computed in lib/swade.ts.

import type { Grade } from '@/lib/grades'
import type { ItemEffects } from '@/lib/effects'

export const ATTRIBUTES = ['agility', 'smarts', 'spirit', 'strength', 'vigor'] as const
export type Attribute = (typeof ATTRIBUTES)[number]

/**
 * Trait level as a single number: 1 = d4, 2 = d6, 3 = d8, 4 = d10, 5 = d12,
 * 6 = d12+1, ... and 0 = unskilled (d4-2).
 */
export type Step = number

export interface CharacterSkill {
  id: string
  /** Catalog id ("fighting") for standard skills; their name follows the UI. */
  ref?: string
  /** Compendium entry, when picked from a book. */
  key?: string
  name: string
  attribute: Attribute
  step: Step
}

/** One pick from an option list an edge or ancestry opens. */
export interface TraitOption {
  id: string
  /** Key of the option within its list. */
  key: string
  name: string
  text: string
  effects?: ItemEffects
}

/** Edge, hindrance or special ability. */
export interface CharacterTrait {
  id: string
  key?: string
  name: string
  note?: string
  /** Hindrances only. */
  severity?: 'minor' | 'major'
  /** Came with the ancestry, and leaves with it. */
  ancestral?: boolean
  options?: TraitOption[]
  /** Key of the option this row was chosen as ("which subspecies"). */
  option?: string
  /** Numbers it changes, read from its text when it was added. */
  effects?: ItemEffects
  /** Traits to choose from, one of which starts at `die`. */
  choose?: { from: string[]; die: number }
  /** Steps it raised a trait on the sheet, taken back when it leaves. */
  raised?: number
}

/** Something installed in a weapon, armor or other item. */
export interface ItemMod {
  id: string
  key?: string
  name: string
  note: string
  effects: ItemEffects
  grade?: Grade
  price?: number
}

/** What enhanced and modified items carry besides their own numbers. */
export interface Enhanced {
  /** Enhanced items: the grade bought and what it cost. */
  grade?: Grade
  price?: number
  /** Ordinary item an enhanced version or a chassis was built from. */
  baseKey?: string
  /** What the item itself adds, on top of the numbers above. */
  effects?: ItemEffects
  mods?: ItemMod[]
  /** Modification slots; 1 unless the item says otherwise. */
  slots?: number
  charges?: { max: number; left: number }
}

export interface CharacterPower {
  id: string
  key?: string
  name: string
  /** What this character calls it; the book's name stays in `name`. */
  alias?: string
  /** How the power shows itself: look, sound, element. */
  trapping?: string
  pp: string
  range: string
  duration: string
  note: string
  /** Power source ("forca"), when the book names one: picks the arcane skill. */
  source?: string
}

export interface CharacterWeapon extends Enhanced {
  id: string
  key?: string
  name: string
  damage: string
  ap: string
  range: string
  rof: string
  /** Magazine size; 0 = does not track ammunition. */
  shots: number
  /** Shots left in the magazine. */
  ammo: number
  minStr: string
  weight: number
  /** Parry bonus (or penalty) while the weapon is in hand. */
  parry: number
  ready: boolean
  /** Id of the skill used to attack; empty = Fighting or Shooting by range. */
  skillId: string
  note: string
  /** Natural weapon of the ancestry, and leaves with it. */
  ancestral?: boolean
}

export const ARMOR_SLOTS = ['torso', 'head', 'arms', 'legs', 'shield'] as const
export type ArmorSlot = (typeof ARMOR_SLOTS)[number]

export interface CharacterArmor extends Enhanced {
  id: string
  key?: string
  name: string
  armor: number
  /** Parry bonus (shields). */
  parry: number
  slot: ArmorSlot
  minStr: string
  weight: number
  equipped: boolean
  note: string
}

export interface CharacterGear extends Enhanced {
  id: string
  key?: string
  name: string
  qty: number
  weight: number
  note: string
  /** In use, so that what it changes counts. */
  equipped: boolean
}

export const ADVANCE_TYPES = ['edge', 'attribute', 'skills', 'hindrance', 'other'] as const
export type AdvanceType = (typeof ADVANCE_TYPES)[number]

export interface CharacterAdvance {
  id: string
  type: AdvanceType
  note: string
}

/** Manual adjustments from edges, ancestry, gear, ... on derived numbers. */
export const MOD_KEYS = [
  'pace',
  'parry',
  'toughness',
  'armor',
  'size',
  'load',
  'wounds',
  'ignoreWounds',
  'bennies',
] as const
export type ModKey = (typeof MOD_KEYS)[number]

/** Free creation points granted by the ancestry. */
export interface CreationBonus {
  attributes: number
  skills: number
  edges: number
}

/** Points to spend at creation, before bonuses and Advances. */
export interface StartingPoints {
  attributes: number
  skills: number
}

export const DEFAULT_POINTS: StartingPoints = { attributes: 5, skills: 12 }

/** What changes minute by minute at the table. */
export interface PlayState {
  wounds: number
  fatigue: number
  shaken: boolean
  incapacitated: boolean
  states: string[]
  bennies: number
  pp: number
  conviction: number
  /** Setting trackers (`rules.trackers`) by id. */
  trackers: Record<string, number>
}

export interface Character {
  id: string
  name: string
  player: string
  concept: string
  /** Portrait as a base64 `data:` URI. */
  image?: string
  wildCard: boolean
  ancestry: { key?: string; name: string }
  description: string
  notes: string
  attributes: Record<Attribute, Step>
  skills: CharacterSkill[]
  edges: CharacterTrait[]
  hindrances: CharacterTrait[]
  abilities: CharacterTrait[]
  arcaneBackground: string
  /** Id of the skill used to activate powers. */
  arcaneSkillId: string
  maxPP: number
  powers: CharacterPower[]
  weapons: CharacterWeapon[]
  armor: CharacterArmor[]
  gear: CharacterGear[]
  money: string
  weightUnit: 'lb' | 'kg'
  /** Optional rules, chosen when the character is created. */
  /** Off: play mode only informs and keeps count; the dice are on the table. */
  rollDice: boolean
  trackAmmo: boolean
  trackLoad: boolean
  /** Books the character is built from; absent = whatever is active. */
  books?: string[]
  /** Eras the campaign goes through, for books that use them; absent = any. */
  eras?: string[]
  runningDie: number
  advances: CharacterAdvance[]
  mods: Record<ModKey, number>
  points: StartingPoints
  bonus: CreationBonus
  play: PlayState
}
