import { notebookFrom } from '@/lib/notebook'
import { diceSkinFrom } from '@/lib/diceSkin'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { browserStorage } from '@/store/browserStorage'
import {
  ADVANCE_TYPES,
  ARMOR_SLOTS,
  ATTRIBUTES,
  DEFAULT_POINTS,
  MOD_KEYS,
  SETTING_RULES,
  type Attribute,
  type Character,
  type CharacterTrait,
  type Enhanced,
  type ModKey,
  MAX_ARTS,
} from '@/types/character'
import { SKILLS } from '@/lib/swade'
import { EFFECT_NUMBERS, type ItemEffects, type Situational } from '@/lib/effects'
import { magazine } from '@/lib/equipped'
import { newId } from '@/lib/id'
import { turnFrom } from '@/lib/turn'
import { INJURIES } from '@/lib/injuries'

export type NewCharacter = Pick<
  Character,
  'name' | 'rules' | 'wildCard' | 'currency' | 'weightUnit' | 'rollDice' | 'diceSkin' | 'trackAmmo' | 'trackLoad' | 'books' | 'eras' | 'points'
>

interface CharactersState {
  characters: Character[]
  /** Set when the browser refused the last save (storage full). */
  saveFailed: boolean
  create: (options: NewCharacter) => string
  /** Adds a sheet made elsewhere, such as a ready-made character. */
  add: (c: Character) => string
  update: (id: string, fn: (c: Character) => Character) => void
  duplicate: (id: string, name: string) => string | undefined
  remove: (id: string) => void
  /** Add characters from parsed JSON (one, or a list); returns how many. */
  importJson: (raw: unknown) => number
}

/* Imported and stored JSON is never trusted to be complete: every field is
   read through these, so a partial or older sheet still opens. */
type Raw = Record<string, unknown>
const obj = (v: unknown): Raw =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {}
const str = (v: unknown, fallback = ''): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : fallback
const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'string' && v.trim() ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback
}
const nat = (v: unknown, fallback = 0): number => Math.max(0, Math.trunc(num(v, fallback)))
const opt = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined)
const list = <T>(v: unknown, fn: (o: Raw) => T): T[] =>
  Array.isArray(v) ? v.map((x) => fn(obj(x))) : []
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
const oneOf = <T extends string>(v: unknown, all: readonly T[], fallback: T): T =>
  all.includes(v as T) ? (v as T) : fallback
const step = (v: unknown, fallback = 1) => Math.min(20, Math.max(1, nat(v, fallback)))

function effects(raw: unknown): ItemEffects {
  const o = obj(raw)
  const out: ItemEffects = {}
  for (const k of EFFECT_NUMBERS) if (num(o[k])) out[k] = num(o[k])
  if (/^\d?d\d+(\+\d?d\d+)*$/.test(str(o.dice))) out.dice = str(o.dice)
  if (num(o.rof)) out.rof = nat(o.rof)
  if (num(o.rangeTimes)) out.rangeTimes = nat(o.rangeTimes)
  if (/^d\d+$/.test(str(o.natural))) out.natural = str(o.natural)
  if (Array.isArray(o.start) && typeof o.start[0] === 'string')
    out.start = [o.start[0], step(o.start[1])]
  const attrs = obj(o.attributes)
  const raised = ATTRIBUTES.filter((a) => num(attrs[a]))
  if (raised.length) out.attributes = Object.fromEntries(raised.map((a) => [a, step(attrs[a])]))
  const raise = obj(o.raise)
  const higher = ATTRIBUTES.filter((a) => num(raise[a]))
  if (higher.length) out.raise = Object.fromEntries(higher.map((a) => [a, nat(raise[a])]))
  if (o.bare) out.bare = effects(o.bare)
  const rolls = Object.entries(obj(o.rolls)).filter(([, n]) => num(n))
  if (rolls.length) out.rolls = Object.fromEntries(rolls.map(([k, n]) => [k, num(n)]))
  const skills = Object.entries(obj(o.skills)).filter(([, n]) => num(n))
  if (skills.length) out.skills = Object.fromEntries(skills.map(([k, n]) => [k, num(n)]))
  const situational = list(o.situational, (x): Situational => {
    const text = Object.entries(obj(x.text)).filter(([, v]) => typeof v === 'string')
    return {
      stat: str(x.stat),
      add: num(x.add),
      text: text.length ? (Object.fromEntries(text) as Record<string, string>) : str(x.text),
      ...(opt(x.trait) ? { trait: opt(x.trait) } : {}),
    }
  }).filter((x) => x.stat && x.add)
  if (situational.length) out.situational = situational
  for (const k of ['grants', 'removes'] as const) {
    const keys = strings(o[k])
    if (keys.length) out[k] = keys
  }
  return out
}
const someEffects = (o: Raw) => {
  const e = effects(o.effects)
  return Object.keys(e).length ? { effects: e } : {}
}

/** Grade and price of an enhanced item, when it has them. */
const graded = (o: Raw) =>
  opt(o.grade) ? { grade: opt(o.grade), price: Math.max(0, num(o.price)) } : {}

const enhanced = (o: Raw): Enhanced => ({
  ...graded(o),
  ...someEffects(o),
  ...(opt(o.baseKey) ? { baseKey: opt(o.baseKey) } : {}),
  ...(o.slots != null ? { slots: nat(o.slots, 1) } : {}),
  ...(nat(obj(o.charges).max)
    ? {
        charges: {
          max: nat(obj(o.charges).max),
          left: Math.min(nat(obj(o.charges).max), nat(obj(o.charges).left)),
        },
      }
    : {}),
  ...(Array.isArray(o.mods) && o.mods.length
    ? {
        mods: list(o.mods, (m) => ({
          id: str(m.id) || newId(),
          key: opt(m.key),
          name: str(m.name),
          note: str(m.note),
          effects: effects(m.effects),
          ...graded(m),
        })),
      }
    : {}),
})

function trait(o: Raw): CharacterTrait {
  return {
    id: str(o.id) || newId(),
    key: opt(o.key),
    name: str(o.name),
    note: opt(o.note),
    severity: o.severity === 'major' || o.severity === 'minor' ? o.severity : undefined,
    ancestral: o.ancestral === true || undefined,
    raised: nat(o.raised) || undefined,
    option: opt(o.option),
    ...(strings(obj(o.choose).from).length
      ? { choose: { from: strings(obj(o.choose).from), die: nat(obj(o.choose).die, 4) } }
      : {}),
    ...someEffects(o),
    ...(Array.isArray(o.options) && o.options.length
      ? {
          options: list(o.options, (x) => ({
            id: str(x.id) || newId(),
            key: str(x.key),
            name: str(x.name),
            text: str(x.text),
            ...someEffects(x),
          })),
        }
      : {}),
  }
}

/** Sheets used to keep a single era. */
function erasFrom(o: Raw): string[] | undefined {
  const eras = Array.isArray(o.eras) ? strings(o.eras) : strings([o.era])
  return eras.length ? eras : undefined
}

export function normalizeCharacter(raw: unknown): Character {
  const o = obj(raw)
  const attrs = obj(o.attributes)
  const mods = obj(o.mods)
  const bonus = obj(o.bonus)
  const points = obj(o.points)
  const play = obj(o.play)
  const ancestry = obj(o.ancestry)
  const image = str(o.image)
  return {
    id: str(o.id) || newId(),
    name: str(o.name),
    player: str(o.player),
    concept: str(o.concept),
    image: image.startsWith('data:image/') ? image : undefined,
    wildCard: o.wildCard !== false,
    ancestry: { key: opt(ancestry.key), name: str(ancestry.name) },
    description: str(o.description),
    arts: strings(o.arts).filter((x) => x.startsWith('data:image/')).slice(0, MAX_ARTS),
    notebook: notebookFrom(o.notebook, o.notes),
    attributes: Object.fromEntries(ATTRIBUTES.map((a) => [a, step(attrs[a])])) as Record<
      Attribute,
      number
    >,
    skills: list(o.skills, (s) => ({
      id: str(s.id) || newId(),
      ref: opt(s.ref),
      key: opt(s.key),
      name: str(s.name),
      attribute: oneOf(s.attribute, ATTRIBUTES, 'smarts'),
      step: step(s.step),
      specialty: opt(s.specialty),
    })),
    edges: list(o.edges, trait),
    hindrances: list(o.hindrances, (h) => ({ ...trait(h), severity: trait(h).severity ?? 'minor' })),
    abilities: list(o.abilities, trait),
    arcaneBackground: str(o.arcaneBackground),
    arcaneSkillId: str(o.arcaneSkillId),
    maxPP: nat(o.maxPP),
    powers: list(o.powers, (p) => ({
      id: str(p.id) || newId(),
      key: opt(p.key),
      name: str(p.name),
      alias: opt(p.alias),
      trapping: opt(p.trapping),
      pp: str(p.pp),
      range: str(p.range),
      duration: str(p.duration),
      note: str(p.note),
      source: opt(p.source),
    })),
    weapons: list(o.weapons, (w) => ({
      id: str(w.id) || newId(),
      key: opt(w.key),
      name: str(w.name),
      damage: str(w.damage),
      ap: str(w.ap),
      range: str(w.range),
      rof: str(w.rof),
      shots: nat(w.shots),
      // A modification may hold more than the printed magazine.
      ammo: Math.min(magazine({ ...enhanced(w), shots: nat(w.shots) }), nat(w.ammo, nat(w.shots))),
      minStr: str(w.minStr),
      parry: num(w.parry),
      ready: w.ready === true,
      weight: Math.max(0, num(w.weight)),
      skillId: str(w.skillId),
      note: str(w.note),
      ancestral: w.ancestral === true || undefined,
      offHand: w.offHand === true || undefined,
      ...enhanced(w),
    })),
    armor: list(o.armor, (a) => ({
      id: str(a.id) || newId(),
      key: opt(a.key),
      name: str(a.name),
      armor: num(a.armor),
      parry: num(a.parry),
      slot: oneOf(a.slot, ARMOR_SLOTS, 'torso'),
      minStr: str(a.minStr),
      weight: Math.max(0, num(a.weight)),
      equipped: a.equipped !== false,
      note: str(a.note),
      ...enhanced(a),
    })),
    gear: list(o.gear, (g) => ({
      id: str(g.id) || newId(),
      key: opt(g.key),
      name: str(g.name),
      qty: nat(g.qty, 1),
      weight: Math.max(0, num(g.weight)),
      note: str(g.note),
      equipped: g.equipped !== false,
      ...enhanced(g),
    })),
    companions: list(o.companions, (x) => ({
      id: str(x.id) || newId(),
      kind: oneOf(x.kind, ['character', 'build', 'entry'] as const, 'entry'),
      ref: str(x.ref),
      name: str(x.name),
      alias: str(x.alias),
      note: str(x.note),
      wounds: nat(x.wounds),
      shields: nat(x.shields),
      fatigue: Math.min(2, nat(x.fatigue)),
      shaken: x.shaken === true,
    })),
    money: str(o.money),
    currency: str(o.currency),
    weightUnit: o.weightUnit === 'lb' ? 'lb' : 'kg',
    rollDice: o.rollDice !== false,
    diceSkin: diceSkinFrom(o.diceSkin),
    paperColor: /^#[\da-f]{6}$/i.test(String(o.paperColor)) ? String(o.paperColor) : undefined,
    trackAmmo: o.trackAmmo !== false,
    trackLoad: o.trackLoad !== false,
    books: Array.isArray(o.books)
      ? o.books.filter((b): b is string => typeof b === 'string')
      : undefined,
    eras: erasFrom(o),
    rules: SETTING_RULES.filter((r) => strings(o.rules).includes(r)),
    wealth: Math.min(20, nat(o.wealth, 2)),
    runningDie: Number(oneOf(String(o.runningDie), ['4', '6', '8', '10', '12'], '6')),
    advances: list(o.advances, (a) => ({
      id: str(a.id) || newId(),
      type: oneOf(a.type, ADVANCE_TYPES, 'other'),
      note: str(a.note),
    })),
    mods: Object.fromEntries(MOD_KEYS.map((k) => [k, Math.trunc(num(mods[k]))])) as Record<
      ModKey,
      number
    >,
    points: {
      attributes: nat(points.attributes, DEFAULT_POINTS.attributes),
      skills: nat(points.skills, DEFAULT_POINTS.skills),
    },
    bonus: {
      attributes: Math.trunc(num(bonus.attributes)),
      skills: Math.trunc(num(bonus.skills)),
      edges: Math.trunc(num(bonus.edges)),
    },
    play: {
      wounds: nat(play.wounds),
      fatigue: Math.min(2, nat(play.fatigue)),
      shaken: play.shaken === true,
      incapacitated: play.incapacitated === true,
      states: Array.isArray(play.states)
        ? play.states.filter((s): s is string => typeof s === 'string')
        : [],
      bennies: nat(play.bennies, 3),
      pp: nat(play.pp, nat(o.maxPP)),
      conviction: nat(play.conviction),
      trackers: Object.fromEntries(
        Object.entries(obj(play.trackers)).map(([k, v]) => [k, Math.trunc(num(v))]),
      ),
      turn: turnFrom(play.turn),
      convicted: play.convicted === true,
      injuries: list(play.injuries, (i) => ({
        id: str(i.id) || newId(),
        kind: oneOf(i.kind, INJURIES, 'unmentionables'),
        permanent: i.permanent === true,
      })),
      active: list(play.active, (a) => ({
        id: str(a.id) || newId(),
        name: str(a.name),
        rounds: nat(a.rounds),
        text: str(a.text),
      })),
    },
  }
}

/** Something that at least looks like a sheet, not any JSON object. */
function looksLikeCharacter(raw: unknown): boolean {
  const o = obj(raw)
  return typeof o.name === 'string' && Object.keys(obj(o.attributes)).length > 0
}

export const useCharacters = create<CharactersState>()(
  persist(
    (set, get) => ({
      characters: [],
      saveFailed: false,

      create: (options) => {
        const c = normalizeCharacter({
          ...options,
          play: { bennies: options.wildCard ? 3 : 0 },
          skills: SKILLS.filter((s) => s.core).map((s) => ({
            ref: s.id,
            name: s.en,
            attribute: s.attribute,
            step: 1,
          })),
        })
        set({ characters: [...get().characters, c] })
        return c.id
      },

      add: (raw) => {
        const c = normalizeCharacter(raw)
        set({ characters: [...get().characters, c] })
        return c.id
      },

      update: (id, fn) =>
        set({ characters: get().characters.map((c) => (c.id === id ? fn(c) : c)) }),

      duplicate: (id, name) => {
        const src = get().characters.find((c) => c.id === id)
        if (!src) return undefined
        const copy = { ...src, id: newId(), name }
        set({ characters: [...get().characters, copy] })
        return copy.id
      },

      remove: (id) => set({ characters: get().characters.filter((c) => c.id !== id) }),

      importJson: (raw) => {
        const all = (Array.isArray(raw) ? raw : [raw]).filter(looksLikeCharacter)
        // Fresh ids: importing never overwrites a character already here.
        const added = all.map((r) => ({ ...normalizeCharacter(r), id: newId() }))
        if (added.length) set({ characters: [...get().characters, ...added] })
        return added.length
      },
    }),
    {
      name: 'swade-characters',
      version: 1,
      storage: browserStorage((failed) => {
        if (useCharacters.getState().saveFailed !== failed)
          useCharacters.setState({ saveFailed: failed })
      }),
      partialize: (s) => ({ characters: s.characters }),
      merge: (saved, current) => ({
        ...current,
        characters: list(obj(saved).characters, normalizeCharacter),
      }),
    },
  ),
)
