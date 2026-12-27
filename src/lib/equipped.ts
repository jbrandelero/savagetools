// The character as they stand with everything in use: the numbers written on
// the sheet plus what enhanced items, modifications and traits change.
import type {
  Attribute,
  Character,
  CharacterArmor,
  CharacterWeapon,
  Enhanced,
  ItemMod,
} from '@/types/character'
import { ATTRIBUTES } from '@/types/character'
import { ATTRIBUTE_NAMES, mergeEffects, type ItemEffects, type Situational } from '@/lib/effects'
import { gradeCaps, gradeLevel, gradesVersion } from '@/lib/grades'
import { stepLabel } from '@/lib/dice'
import { fold } from '@/lib/text'
import { SKILLS } from '@/lib/swade'
import { injuredBy, injuryEffects } from '@/lib/injuries'

/** However many enhancements add up, the rules of their grades may stop them. */
function capOf(items: Enhanced[], what: 'attack' | 'damage' | 'rolls'): number {
  const grades = items.flatMap((i) => [i.grade, ...(i.mods ?? []).map((m) => m.grade)])
  return Math.min(...grades.map((g) => (g && gradeCaps(g)?.[what]) || Infinity), Infinity)
}

export interface ActiveCharacter extends Character {
  /** Bonus to rolls by folded trait name. */
  rolls: Record<string, number>
  naturalArmor: number
  /** Die types a raise's extra damage die goes up in melee. */
  meleeRaiseDie: number
  /** Flying Pace granted by gear. */
  fly: number
  /** What may count now and then; a weapon keeps its own attack and damage. */
  situational: Situational[]
}

/** The same modification twice counts once, at its best grade. */
export function countingMods(mods: ItemMod[] = []): ItemMod[] {
  const level = (m: ItemMod) => (m.grade ? gradeLevel(m.grade) : -1)
  return mods.filter(
    (m, i) =>
      !m.key ||
      !mods.some(
        (o, j) => o.key === m.key && (level(o) > level(m) || (level(o) === level(m) && j < i)),
      ),
  )
}

/** Signs what only counts at times, so that the list can tell where it comes from. */
const signed = (e: ItemEffects | undefined, name: string): ItemEffects | undefined =>
  e && {
    ...e,
    ...(e.situational && {
      situational: e.situational.map((s) => (s.source ? s : { ...s, source: name })),
    }),
    ...(e.bare && { bare: signed(e.bare, name) }),
  }

export function itemEffects(item: Enhanced & { name?: string }): ItemEffects {
  const name = item.name ?? ''
  const all = mergeEffects([
    signed(item.effects, name),
    ...countingMods(item.mods).map((m) => signed(m.effects, [name, m.name].filter(Boolean).join(' · '))),
  ])
  if (all.attack) all.attack = Math.min(capOf([item], 'attack'), all.attack)
  if (all.damage) all.damage = Math.min(capOf([item], 'damage'), all.damage)
  return all
}

/** "For+d8+5" with +1 and 1d4 more: "For+d8+1d4+6". */
function betterDamage(damage: string, e: ItemEffects): string {
  // "Conforme a munição" has nothing to add to.
  const m = damage.trim().match(/^(.*?)([+-]\d+)?$/)
  if (!m || !/\d/.test(damage) || !(e.dice || e.damage)) return damage
  const flat = Number(m[2] ?? 0) + (e.damage ?? 0)
  return m[1] + (e.dice ? `+${e.dice}` : '') + (flat > 0 ? '+' : '') + (flat || '')
}

/** Drop a "d8" minimum by some die types, d4 at the lowest. */
function easeMinStr(minStr: string, steps: number): string {
  const m = minStr.match(/d(\d+)(?:\s*\+\s*(\d+))?/i)
  if (!m || !steps) return minStr
  return stepLabel(Math.max(1, (Number(m[1]) - 2) / 2 + Number(m[2] ?? 0) - steps))
}

/** Shots a magazine holds with its modifications. */
export function magazine(w: Enhanced & { shots: number }): number {
  return Math.round(w.shots * (1 + (itemEffects(w).shots ?? 0) / 100))
}

/** A weapon with its enhancements; what only counts in rolls stays in `effects`. */
export function activeWeapon(w: CharacterWeapon): CharacterWeapon {
  const e = itemEffects(w)
  const bracket = (n: string, i: number) =>
    String(Number(n) * (e.rangeTimes ?? 1) + (e.range ?? 0) * 2 ** i)
  const rof = Number(w.rof.match(/\d+/)?.[0] ?? 1)
  const faster = /r[áa]pida|rapid/i.test(w.note) ? rof + 1 : Math.max(rof, e.rof ?? 1)
  const ap = Number(w.ap.match(/\d+/)?.[0] ?? 0) + (e.ap ?? 0)
  return {
    ...w,
    damage: betterDamage(w.damage, e),
    ap: e.ap ? String(ap) : w.ap,
    range: w.range.replace(/^\s*(\d+)\s*\/\s*(\d+)\s*\/\s*(\d+)/, (_, a, b, c) =>
      [a, b, c].map(bracket).join('/'),
    ),
    rof: e.rof ? String(e.rof === 1 ? 1 : faster) : w.rof,
    shots: magazine(w),
    minStr: easeMinStr(w.minStr, e.minStr ?? 0),
    parry: w.parry + (e.parry ?? 0),
    effects: e,
  }
}

export function activeArmor(a: CharacterArmor): CharacterArmor {
  const e = itemEffects(a)
  return {
    ...a,
    armor: a.armor + (e.armor ?? 0),
    parry: a.parry + (e.parry ?? 0),
    minStr: easeMinStr(a.minStr, e.minStr ?? 0),
    effects: e,
  }
}

/** Situational effects that only count with the weapon they come from. */
export const ON_WEAPON = ['attack', 'damage']

let cache = new WeakMap<Character, ActiveCharacter>()
let cached = gradesVersion()

export function equipped(c: Character): ActiveCharacter {
  if (cached !== gradesVersion()) {
    cache = new WeakMap()
    cached = gradesVersion()
  }
  const hit = cache.get(c)
  if (hit) return hit
  const weapons = c.weapons.map(activeWeapon)
  const armor = c.armor.map(activeArmor)
  // Weapons and armor already took what applies to their own numbers.
  const own = (e: ItemEffects | undefined): ItemEffects => ({ ...e, armor: 0, parry: 0 })
  const beyondIt = (e: ItemEffects): ItemEffects => ({
    ...e,
    situational: e.situational?.filter((s) => !ON_WEAPON.includes(s.stat)),
  })
  const items = mergeEffects([
    ...weapons.filter((w) => w.ready).map((w) => beyondIt(own(w.effects))),
    ...armor.filter((a) => a.equipped).map((a) => own(a.effects)),
    ...c.gear.filter((g) => g.equipped && g.qty > 0).map(itemEffects),
  ])
  const traits = mergeEffects([
    ...[...c.edges, ...c.hindrances, ...c.abilities].flatMap((t) => [
      signed(t.effects, t.name),
      ...(t.options ?? []).map((o) => signed(o.effects, [t.name, o.name].filter(Boolean).join(' · '))),
    ]),
    ...injuryEffects(c.play.injuries),
  ])
  const maxRoll = capOf([...c.weapons, ...c.armor, ...c.gear], 'rolls')
  const capped = Object.fromEntries(
    Object.entries(items.rolls ?? {}).map(([k, n]) => [k, Math.min(maxRoll, n)]),
  )
  const worn = mergeEffects([items, traits])
  const armored = armor.some((a) => a.equipped && a.slot === 'torso')
  const all = armored ? worn : mergeEffects([worn, worn.bare])
  const eased = <T extends { minStr: string }>(x: T): T =>
    traits.minStr ? { ...x, minStr: easeMinStr(x.minStr, traits.minStr) } : x
  const out: ActiveCharacter = {
    ...c,
    weapons: weapons.map(eased),
    armor: armor.map(eased),
    skills: raisedSkills(c.skills, all.skills),
    attributes: Object.fromEntries(
      ATTRIBUTES.map((a) => [
        a,
        Math.max(
          1,
          Math.max(c.attributes[a] + (all.raise?.[a] ?? 0), all.attributes?.[a] ?? 0) -
            injuredBy(c.play.injuries, a),
        ),
      ]),
    ) as Character['attributes'],
    mods: {
      ...c.mods,
      pace: c.mods.pace + (all.pace ?? 0),
      parry: c.mods.parry + (all.parry ?? 0),
      toughness: c.mods.toughness + (all.toughness ?? 0),
      size: c.mods.size + (all.size ?? 0),
      armor: c.mods.armor + (all.armor ?? 0),
      load: c.mods.load + (all.load ?? 0),
      wounds: c.mods.wounds + (all.wounds ?? 0),
      ignoreWounds: c.mods.ignoreWounds + (all.ignoreWounds ?? 0),
      bennies: c.mods.bennies + (all.bennies ?? 0),
    },
    maxPP: c.maxPP + (all.pp ?? 0),
    runningDie: Math.min(12, Math.max(4, c.runningDie + 2 * (all.running ?? 0))),
    rolls: mergeEffects([{ rolls: capped }, { rolls: traits.rolls }]).rolls ?? {},
    naturalArmor: all.naturalArmor ?? 0,
    meleeRaiseDie: traits.raiseDie ?? 0,
    fly: all.fly ?? 0,
    situational: all.situational ?? [],
  }
  cache.set(c, out)
  // Already worked out: asking again must not add everything twice.
  cache.set(out, out)
  return out
}

/** Skills with the die types something adds to them, by any of their names. */
function raisedSkills(skills: Character['skills'], by: ItemEffects['skills']) {
  if (!by) return skills
  return skills.map((s) => {
    const known = SKILLS.find((x) => x.id === s.ref)
    const names = new Set([s.name, known?.pt, known?.en].map((n) => fold(n ?? '')))
    const more = [...names].reduce((sum, n) => sum + (by[n] ?? 0), 0)
    return more ? { ...s, step: s.step + more } : s
  })
}

/** Bonus from gear and ancestry to a skill or attribute, by any of its names. */
export function rollBonus(c: ActiveCharacter, names: string[]): number {
  for (const n of names) if (c.rolls[fold(n)]) return c.rolls[fold(n)]
  return 0
}

export function attributeRollNames(a: Attribute): string[] {
  return Object.keys(ATTRIBUTE_NAMES).filter((n) => ATTRIBUTE_NAMES[n] === a)
}
