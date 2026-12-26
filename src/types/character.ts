// A player character sheet. Everything here is what the player wrote down;
// derived numbers (Parry, Toughness, ...) are computed in lib/swade.ts.

import type { Grade } from '@/lib/grades'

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

export interface CharacterWeapon {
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
  grade?: Grade
  price?: number
}

export const ARMOR_SLOTS = ['torso', 'head', 'arms', 'legs', 'shield'] as const
export type ArmorSlot = (typeof ARMOR_SLOTS)[number]

export interface CharacterArmor {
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
  grade?: Grade
  price?: number
}

export interface CharacterGear {
  id: string
  key?: string
  name: string
  qty: number
  weight: number
  note: string
  /** Enhanced items: the grade bought and what it cost. */
  grade?: Grade
  price?: number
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
  trackAmmo: boolean
  trackLoad: boolean
  /** Books the character is built from; absent = whatever is active. */
  books?: string[]
  runningDie: number
  advances: CharacterAdvance[]
  mods: Record<ModKey, number>
  points: StartingPoints
  bonus: CreationBonus
  play: PlayState
}
