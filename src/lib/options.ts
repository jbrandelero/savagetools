// Option lists: a rule with `fields.options` that an edge (`optionList`) or an
// ancestry (`variants`) lets the character choose from.
import type { Character } from '@/types/character'
import type { SourcedEntry } from '@/types/entry'
import { optionListKey, optionsOf, type OptionList } from '@/lib/characterItems'

/** Edge that grants two more options from lists the character already opened. */
const REPERTOIRE = /expanded-repertoire$/

export interface OpenList extends OptionList {
  choose: number
}

export function optionListsFor(
  c: Character,
  row: { key?: string },
  find: (key: string) => SourcedEntry | undefined,
  lang: string,
): OpenList[] {
  if (!row.key) return []
  const repertoire = REPERTOIRE.test(row.key)
  const sources = repertoire ? c.edges.map((e) => e.key) : [row.key]
  const keys = sources.map((key) => (key ? optionListKey(find(key)) : undefined))
  return [...new Set(keys)].flatMap((key) => {
    const list = key ? optionsOf(find(key), lang) : undefined
    if (!list) return []
    const choose = Number(list.entry.fields?.choose) || 1
    return [{ ...list, choose: repertoire ? 2 : choose }]
  })
}
