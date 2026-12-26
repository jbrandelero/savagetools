// Puts an ancestry on a sheet, and takes back what the previous one gave.
import type { Character, CharacterTrait, CharacterWeapon } from '@/types/character'
import type { SourcedEntry } from '@/types/entry'
import { ATTRIBUTE_NAMES } from '@/lib/effects'
import { toAncestryTraits, toSkill } from '@/lib/characterItems'
import { catalogSkill, isCoreSkill, SKILLS, skillNamed } from '@/lib/swade'
import { resolveText } from '@/lib/localized'
import { newId } from '@/lib/id'
import { fold } from '@/lib/text'

/** Undo what a trait raised on the sheet. */
export function dropTrait(c: Character, trait: CharacterTrait): Character {
  const next = { ...c, abilities: c.abilities.filter((a) => a.id !== trait.id) }
  if (trait.effects?.natural)
    next.weapons = c.weapons.filter((w) => !(w.ancestral && w.name === trait.name))
  if (!trait.effects?.start || !trait.raised) return next
  const [name] = trait.effects.start
  const attribute = ATTRIBUTE_NAMES[name]
  if (attribute) {
    const step = Math.max(1, c.attributes[attribute] - trait.raised)
    return { ...next, attributes: { ...c.attributes, [attribute]: step } }
  }
  const skill = skillNamed(c, name)
  if (!skill) return next
  const step = skill.step - trait.raised
  return {
    ...next,
    skills:
      step < 1 && !isCoreSkill(skill)
        ? c.skills.filter((s) => s.id !== skill.id)
        : c.skills.map((s) => (s.id === skill.id ? { ...s, step: Math.max(1, step) } : s)),
  }
}

function naturalWeapon(trait: CharacterTrait): CharacterWeapon | undefined {
  if (!trait.effects?.natural) return undefined
  return {
    id: newId(),
    name: trait.name,
    damage: `For+${trait.effects.natural}`,
    ap: '',
    range: '',
    rof: '',
    shots: 0,
    ammo: 0,
    minStr: '',
    weight: 0,
    parry: 0,
    ready: true,
    skillId: '',
    note: '',
    ancestral: true,
  }
}

/** Raise what the trait makes someone begin with, noting by how much. */
export function addAncestryTrait(c: Character, trait: CharacterTrait, skills: SourcedEntry[], lang: string): Character {
  const weapon = naturalWeapon(trait)
  let next = weapon ? { ...c, weapons: [...c.weapons, weapon] } : c
  let raised = 0
  if (trait.effects?.start) {
    const [name, step] = trait.effects.start
    const attribute = ATTRIBUTE_NAMES[name]
    const skill = skillNamed(c, name)
    if (attribute) {
      raised = Math.max(0, step - c.attributes[attribute])
      next = {
        ...next,
        attributes: { ...c.attributes, [attribute]: c.attributes[attribute] + raised },
      }
    } else if (skill) {
      raised = Math.max(0, step - skill.step)
      next = {
        ...next,
        skills: c.skills.map((s) => (s.id === skill.id ? { ...s, step: s.step + raised } : s)),
      }
    } else {
      const added = newSkill(name, skills, lang)
      if (added) {
        raised = step
        next = { ...next, skills: [...c.skills, { ...added, step }] }
      }
    }
  }
  return {
    ...next,
    abilities: [...c.abilities, raised ? { ...trait, raised } : trait],
  }
}

/** A sheet row for the skill a book calls `name`, at d4. */
export function newSkill(name: string, skills: SourcedEntry[], lang: string) {
  const wanted = fold(name)
  const entry = skills.find((e) =>
    [resolveText(e.name, lang), resolveText(e.name, 'en')].some((n) => fold(n) === wanted),
  )
  if (entry) return toSkill(entry, lang)
  const ref = SKILLS.find((s) => fold(s.pt) === wanted || fold(s.en) === wanted)
  const hit = catalogSkill(ref?.id)
  return hit && { id: newId(), ref: hit.id, name: hit.en, attribute: hit.attribute, step: 1 }
}

/** Settle what a trait leaves to choose ("d6 in Science or Healing"). */
export function chooseTrait(
  c: Character,
  trait: CharacterTrait,
  name: string,
  skills: SourcedEntry[],
  lang: string,
): Character {
  if (!trait.choose) return c
  const { start: _, ...effects } = trait.effects ?? {}
  const next: CharacterTrait = {
    ...trait,
    raised: undefined,
    effects: name ? { ...effects, start: [fold(name), (trait.choose.die - 2) / 2] } : effects,
  }
  const at = c.abilities.findIndex((a) => a.id === trait.id)
  const out = addAncestryTrait(dropTrait(c, trait), next, skills, lang)
  // It comes back at the end of the list: put it where it was.
  const row = out.abilities[out.abilities.length - 1]
  return {
    ...out,
    abilities: [...out.abilities.slice(0, at), row, ...out.abilities.slice(at, -1)],
  }
}

export function setAncestry(
  c: Character,
  e: SourcedEntry,
  skills: SourcedEntry[],
  lang: string,
): Character {
  const cleared = c.abilities.filter((a) => a.ancestral).reduce(dropTrait, c)
  const next: Character = { ...cleared, ancestry: { key: e.key, name: resolveText(e.name, lang) } }
  return toAncestryTraits(e, lang).reduce<Character>((x, t) => addAncestryTrait(x, t, skills, lang), next)
}
