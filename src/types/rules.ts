// Rules a book declares about its own things: how they are put together, what
// grades they come in and what fits where. The app knows no setting by name; it
// only reads these blocks (`rules` in the book file).
import type { LocalizedText, Rank } from './entry'

/** Picks entries. Every field present has to match. */
export interface Selector {
  /** The part of the key before the colon: "ship-mod". */
  prefix?: string
  key?: string
  type?: string
  category?: string
  tag?: string
}

export interface GradeDef {
  id: string
  name: LocalizedText
  /** The "G" in the item texts. */
  value: number
  price: number
  rank?: Rank
  /** Ids this grade had before, for sheets saved with them. */
  formerly?: string[]
}

/** Most that the enhancements of one character's things add up to. */
export interface EffectCaps {
  attack?: number
  damage?: number
  rolls?: number
}

export interface GradeRules {
  /** Lowest grade first. */
  scale: GradeDef[]
  /** Items that cost a share of the grade's price. */
  discounts?: { match: Selector; times: number }[]
  caps?: EffectCaps
}

export interface PartGroup {
  id: string
  name: LocalizedText
  match: Selector
  hint?: LocalizedText
  min?: number
  max?: number
  /** Each part goes in once. */
  single?: boolean
  /** Parts sharing one of these tags take each other's place. */
  oneOfTags?: string[]
  price?: {
    /** Field of the part with its price. */
    field: string
    /** Field of the base that multiplies it. */
    timesBase?: string
    /** Field of the part that multiplies it, 1 at the least. */
    timesPart?: string
    /** Bought apart: added up on its own. */
    apart?: boolean
  }
}

export interface BuildLimit {
  id: string
  name: LocalizedText
  short?: LocalizedText
  /** Field of the base with the limit. */
  total: string
  /** The same, for a ready-made base. */
  readyTotal?: string
  /** Ids of the part groups that count. */
  parts: string[]
  /** Only these parts count. */
  match?: Selector
  /** Field of the part with what it takes; without it each one takes 1. */
  uses?: string
  /** Parts that raise the limit; `once` ignores a second copy. */
  extra?: { key: string; add: number; once?: boolean }[]
}

/** Something put together from parts, apart from any character: a ship. */
export interface BuildDef {
  id: string
  name: LocalizedText
  base: { name: LocalizedText; match: Selector }
  /**
   * Things sold whole. Their `assembly` field lists the parts; with `asBase`
   * the thing itself is what gets modified, keeping its printed numbers.
   */
  ready?: {
    match: Selector
    asBase?: boolean
    /** Field with the scale step, whose base fills in what is not printed. */
    scale?: string
  }
  /** Sizes, smallest first, for parts with a `minHull`. */
  scale?: { id: string; name: LocalizedText; base?: string }[]
  parts: PartGroup[]
  limits: BuildLimit[]
  /**
   * Parts that need another one. A part may also say so itself: `requires` (all
   * of these keys) and `requiresAny` (one of them) in its fields.
   */
  needs?: { match: Selector; key: string }[]
  /** Fields of the base to show. */
  stats: string[]
  /** Other entries that belong here and that no character carries. */
  related?: Selector[]
}

/** Parts that go into something on a character sheet. */
export interface FittingDef {
  id: string
  name: LocalizedText
  part: Selector
  /** What takes them. An item may also name the fitting in `fields.fittings`. */
  hosts: Selector[]
  except?: Selector[]
  /** Offered too for these when nothing says what they take. */
  unsure?: Selector
  /** Highest grade an item takes unless its own is higher. */
  maxGrade?: string
  /** Most of these one character may use. */
  perPerson?: number
}

/** Something counted in play that belongs to the setting: Corruption, Sanity. */
export interface TrackerDef {
  id: string
  name: LocalizedText
  min?: number
  max: number
  /** Shown when the character has one of these; without it, for everyone. */
  when?: Selector[]
  /** Key of the entry that explains it. */
  rule?: string
}

/** Where powers come from (`fields.source`), and the skill rolled for them. */
export interface PowerSourceDef {
  id: string
  name: LocalizedText
  /** Key of the skill entry. */
  skill: string
}

export interface BookRules {
  grades?: GradeRules
  builds?: BuildDef[]
  fittings?: FittingDef[]
  trackers?: TrackerDef[]
  powerSources?: PowerSourceDef[]
  /** Names of the bare words the book uses as tags or field values. */
  labels?: Record<string, LocalizedText>
}
