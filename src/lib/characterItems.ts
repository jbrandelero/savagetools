// Turns compendium entries into sheet items, reading the numbers out of the
// free-form text the books use ("+3", "0,5", "Torso, arms").
import type {
  ArmorSlot,
  CharacterArmor,
  CharacterGear,
  CharacterPower,
  CharacterSkill,
  CharacterTrait,
  CharacterWeapon,
} from '@/types/character'
import type { SourcedEntry } from '@/types/entry'
import { catalogSkill, firstNumber, parseAttribute } from '@/lib/swade'
import { entryField, resolveText } from '@/lib/localized'
import { newId } from '@/lib/id'

function base(e: SourcedEntry, lang: string) {
  return { id: newId(), key: e.key, name: resolveText(e.name, lang) }
}

/** Books print "--" or "-" for "none". */
function field(e: SourcedEntry, name: string, lang: string): string {
  const v = entryField(e, name, lang).trim()
  return /^[-–—]*$/.test(v) ? '' : v
}

export function toTrait(e: SourcedEntry, lang: string): CharacterTrait {
  return base(e, lang)
}

export function toHindrance(e: SourcedEntry, lang: string): CharacterTrait {
  return { ...base(e, lang), severity: e.category === 'major' ? 'major' : 'minor' }
}

export function toSkill(e: SourcedEntry, lang: string): CharacterSkill {
  const ref = catalogSkill(e.key.replace(/^skill:/, ''))
  return {
    ...base(e, lang),
    ref: ref?.id,
    attribute: parseAttribute(field(e, 'attribute', lang)) ?? ref?.attribute ?? 'smarts',
    step: 1,
  }
}

export function toPower(e: SourcedEntry, lang: string): CharacterPower {
  return {
    ...base(e, lang),
    pp: field(e, 'pp', lang),
    range: field(e, 'range', lang),
    duration: field(e, 'duration', lang),
    note: '',
  }
}

export function toWeapon(e: SourcedEntry, lang: string): CharacterWeapon {
  const shots = Math.max(0, Math.trunc(firstNumber(field(e, 'shots', lang))))
  const note = field(e, 'notes', lang)
  const parry = note.match(/(?:aparar|parry)\s*([+\-−]\s*\d)|([+\-−]\s*\d)\s*(?:de\s+)?(?:aparar|parry)/i)
  return {
    ...base(e, lang),
    damage: field(e, 'damage', lang),
    ap: field(e, 'ap', lang),
    range: field(e, 'range', lang),
    rof: field(e, 'rof', lang),
    shots,
    ammo: shots,
    minStr: field(e, 'minStr', lang),
    weight: Math.max(0, firstNumber(field(e, 'weight', lang))),
    parry: parry ? firstNumber((parry[1] ?? parry[2]).replace(/\s/g, '')) : 0,
    ready: false,
    skillId: '',
    note,
  }
}

function slotOf(e: SourcedEntry, name: string, parry: number): ArmorSlot {
  if (e.category === 'shield' || parry !== 0 || /escudo|shield/i.test(name)) return 'shield'
  // Pieces covering several places count for the torso, which sets Toughness.
  if (/tronco|torso|chest|full|completa/i.test(name)) return 'torso'
  if (/cabe[çc]a|head|capacete|elmo|helm/i.test(name)) return 'head'
  if (/bra[çc]os?\b|\barms?\b/i.test(name)) return 'arms'
  if (/pernas?\b|\blegs?\b/i.test(name)) return 'legs'
  return 'torso'
}

export function toArmor(e: SourcedEntry, lang: string): CharacterArmor {
  const item = base(e, lang)
  const parry = firstNumber(field(e, 'parry', lang))
  return {
    ...item,
    armor: firstNumber(field(e, 'armor', lang)),
    parry,
    slot: slotOf(e, item.name, parry),
    minStr: field(e, 'minStr', lang),
    weight: Math.max(0, firstNumber(field(e, 'weight', lang))),
    equipped: true,
  }
}

export function toGear(e: SourcedEntry, lang: string): CharacterGear {
  return {
    ...base(e, lang),
    qty: 1,
    weight: Math.max(0, firstNumber(field(e, 'weight', lang))),
    note: '',
  }
}
