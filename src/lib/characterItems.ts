// Turns compendium entries into sheet items, reading the numbers out of the
// free-form text the books use ("+3", "0,5", "Torso, arms").
import { inCategory } from '@/lib/rules'
import type {
  ArmorSlot,
  CharacterArmor,
  CharacterGear,
  CharacterPower,
  CharacterSkill,
  CharacterTrait,
  CharacterWeapon,
  Enhanced,
  ItemMod,
  TraitOption,
} from '@/types/character'
import type { SourcedEntry } from '@/types/entry'
import { catalogSkill, firstNumber, parseAttribute, SKILLS } from '@/lib/swade'
import { entryField, resolveText } from '@/lib/localized'
import { newId } from '@/lib/id'
import { basePower } from '@/lib/powerExtras'
import { gradePrice, gradesOf, gradeValue, slotsOf, type Grade } from '@/lib/grades'
import { effectsOf, sheetEffects, statesEffects, type EntryEffect } from '@/lib/entryEffects'
import {
  ATTRIBUTE_NAMES,
  hasEffects,
  readEffects,
  readNaturalWeapon,
  type ItemEffects,
} from '@/lib/effects'
import { fold } from '@/lib/text'
import { isBookSkill } from '@/lib/vocabulary'

function base(e: SourcedEntry, lang: string) {
  return { id: newId(), key: e.key, name: resolveText(e.name, lang) }
}

/** Books print "--" or "-" for "none". */
function field(e: SourcedEntry, name: string, lang: string): string {
  const v = entryField(e, name, lang).trim()
  return /^[-–—]*$/.test(v) ? '' : v
}

const TRAITS = new Set([
  ...SKILLS.flatMap((s) => [fold(s.pt), fold(s.en)]),
  ...Object.keys(ATTRIBUTE_NAMES),
])
const isTrait = (name: string) => TRAITS.has(name) || isBookSkill(name)

const some = (effects: ItemEffects) => (hasEffects(effects) ? { effects } : {})

/** Uses an item has before it recharges (`fields.charges`: a number, or `{max}`). */
function chargesOf(e: SourcedEntry): Pick<Enhanced, 'charges'> {
  const raw = e.fields?.charges
  const max = Number(typeof raw === 'object' && raw ? (raw as { max?: unknown }).max : raw)
  return max > 0 ? { charges: { max, left: max } } : {}
}

/**
 * The grade chosen for an enhanced item, with its price, its slots and what it
 * adds to the numbers printed for it.
 */
export function graded(e: SourcedEntry, grade: Grade | undefined, lang: string): Enhanced {
  const g = grade ? gradeValue(grade, e) : 1
  const charges = chargesOf(e)
  if (statesEffects(e)) {
    const slots = slotsOf(e, grade)
    return {
      ...charges,
      ...(grade ? { grade, price: gradePrice(e, grade) } : {}),
      ...(slots !== undefined ? { slots } : {}),
      ...some(sheetEffects(e, g)),
    }
  }
  if (!grade) return charges
  const effects = readEffects(field(e, 'notes', lang), g, isTrait)
  // Printed numbers, and the Parry `toWeapon` finds in the notes, already count.
  if (e.type === 'weapon') delete effects.parry
  if (e.type === 'armor' && firstNumber(field(e, 'armor', lang))) delete effects.armor
  return {
    ...charges,
    grade,
    price: gradePrice(e, grade),
    slots: slotsOf(e, grade),
    ...some(effects),
  }
}

/** Names the grades an item comes in, once one of them was chosen. */
const GRADE_LIST = /\s*Graus:[^.]*\.\s*$/

export function toMod(e: SourcedEntry, lang: string, grade: Grade | undefined): ItemMod {
  const note = field(e, 'notes', lang).replace(GRADE_LIST, '')
  const g = grade ? gradeValue(grade, e) : 1
  return {
    ...base(e, lang),
    note,
    effects: statesEffects(e) ? sheetEffects(e, g) : readEffects(note, g, isTrait),
    ...(grade ? { grade, price: gradePrice(e, grade) } : {}),
  }
}

/** An enhanced version of `from`: its numbers under the enhanced item's name. */
export function rebased<T extends CharacterWeapon | CharacterArmor>(
  e: SourcedEntry,
  from: T,
  lang: string,
): T {
  const own = field(e, 'notes', lang).replace(GRADE_LIST, '')
  return {
    ...from,
    name: `${resolveText(e.name, lang)} (${from.name})`,
    key: e.key,
    baseKey: from.key,
    note: [from.note, own].filter(Boolean).join(' '),
  }
}

export interface OptionList {
  entry: SourcedEntry
  options: (Omit<TraitOption, 'id'> & { rank?: string })[]
}

/** The options of a rule that lists them (`fields.options`). */
export function optionsOf(entry: SourcedEntry | undefined, lang: string): OptionList | undefined {
  const raw = entry?.fields?.options
  if (!entry || !Array.isArray(raw)) return undefined
  return {
    entry,
    options: raw.map((o) => {
      const text = resolveText(o?.text, lang)
      return {
        key: String(o?.key ?? ''),
        name: resolveText(o?.name, lang),
        text,
        rank: typeof o?.rank === 'string' ? o.rank : undefined,
        ...some(
          Array.isArray(o?.effects)
            ? effectsOf(o.effects as EntryEffect[], 1)
            : readEffects(text, 1, isTrait),
        ),
      }
    }),
  }
}

/** Key of the option list an edge or ancestry opens. */
export function optionListKey(e: SourcedEntry | undefined): string | undefined {
  const key = e?.fields?.optionList ?? e?.fields?.variants
  return typeof key === 'string' ? key : undefined
}

/**
 * What an edge, a hindrance or an ability changes, as its book states it. A list
 * of amounts in a hindrance is one for Minor and one for Major.
 */
export function traitEffects(
  e: SourcedEntry,
  severity?: CharacterTrait['severity'],
): ItemEffects {
  return sheetEffects(e, severity === 'major' ? 2 : 1)
}

export function toTrait(e: SourcedEntry, lang: string): CharacterTrait {
  return { ...base(e, lang), ...some(traitEffects(e)) }
}

export function toHindrance(e: SourcedEntry, lang: string): CharacterTrait {
  const severity = e.category === 'major' ? 'major' : 'minor'
  return { ...base(e, lang), ...some(traitEffects(e, severity)), severity }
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

/** What `fields.traits` of an ancestry grants, with its text as the note. */
export function toAncestryTraits(e: SourcedEntry, lang: string): CharacterTrait[] {
  const raw = e.fields?.traits
  if (!Array.isArray(raw)) return []
  const lines = resolveText(e.description, lang).split('\n')
  return raw.flatMap((t) => {
    const name = resolveText(t?.name, lang)
    if (!name) return []
    const at = lines.findIndex((l) => l.startsWith(`${name}:`))
    // A trait granted twice has one line for each: use every line once.
    const note = at < 0 ? '' : lines.splice(at, 1)[0].slice(name.length + 1).trim()
    const pretty = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase()
    const size = name.match(/^(?:tamanho|size) ([+-]\d)$/i)
    // Toughness already follows Size.
    const choose = Array.isArray(t?.choose)
      ? t.choose.filter((x: unknown): x is string => typeof x === 'string')
      : []
    const row = {
      id: newId(),
      name: pretty,
      note,
      ancestral: true,
      ...(choose.length ? { choose: { from: choose, die: Number(t.die) || 4 } } : {}),
    }
    if (Array.isArray(t?.effects)) return [{ ...row, ...some(effectsOf(t.effects, 1)) }]
    const effects = size ? { size: Number(size[1]) } : readEffects(note, 1, isTrait)
    const natural = readNaturalWeapon(note)
    if (natural) effects.natural = natural
    return [{ ...row, ...some(effects) }]
  })
}

/** `find` reaches the base power, which fills in what the entry leaves out. */
export function toPower(
  e: SourcedEntry,
  lang: string,
  find: (key: string) => SourcedEntry | undefined,
): CharacterPower {
  const from = basePower(e, find)
  const read = (name: string) => field(e, name, lang) || (from ? field(from, name, lang) : '')
  const source = e.fields?.source
  return {
    ...base(e, lang),
    pp: read('pp'),
    range: read('range'),
    duration: read('duration'),
    note: '',
    source: typeof source === 'string' ? source : undefined,
  }
}

export function toWeapon(e: SourcedEntry, lang: string): CharacterWeapon {
  const shots = Math.max(0, Math.trunc(firstNumber(field(e, 'shots', lang))))
  const reach = field(e, 'reach', lang)
  const printed = field(e, 'notes', lang)
  const note =
    reach && !/alcance|reach/i.test(printed) ? `${printed} Alcance +${reach}.`.trim() : printed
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
    parry:
      firstNumber(field(e, 'parry', lang)) ||
      (parry ? firstNumber((parry[1] ?? parry[2]).replace(/\s/g, '')) : 0),
    ready: false,
    skillId: '',
    note,
  }
}

function slotOf(e: SourcedEntry, name: string, parry: number): ArmorSlot {
  if (inCategory(e, 'shield') || parry !== 0 || /escudo|shield/i.test(name)) return 'shield'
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
    note: [field(e, 'cover', lang) && `Cobertura ${field(e, 'cover', lang)}.`, field(e, 'notes', lang)]
      .filter(Boolean)
      .join(' '),
  }
}

export function toGear(e: SourcedEntry, lang: string): CharacterGear {
  return {
    ...base(e, lang),
    qty: 1,
    weight: Math.max(0, firstNumber(field(e, 'weight', lang))),
    // Enhanced gear is its text; ordinary gear is known by its name.
    note: gradesOf(e).length ? field(e, 'notes', lang).replace(GRADE_LIST, '') : '',
    equipped: true,
  }
}
