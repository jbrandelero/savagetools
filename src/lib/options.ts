// Option lists: a rule with `fields.options` that an edge (`optionList`) or an
// ancestry (`variants`) lets the character choose from.
import type { Character } from '@/types/character'
import type { SourcedEntry } from '@/types/entry'
import { optionListKey, optionsOf, type OptionList } from '@/lib/characterItems'

/**
 * How many more options an edge grants from lists the character already opened
 * (`fields.extraOptions`).
 */
function extraOptions(e: SourcedEntry | undefined): number {
  const stated = Number(e?.fields?.extraOptions)
  if (stated > 0) return stated
  // Books from before the field.
  return e && /expanded-repertoire$/.test(e.key) ? 2 : 0
}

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
  const extra = extraOptions(find(row.key))
  const sources = extra ? c.edges.map((e) => e.key) : [row.key]
  const keys = sources.map((key) => (key ? optionListKey(find(key)) : undefined))
  return [...new Set(keys)].flatMap((key) => {
    const list = key ? optionsOf(find(key), lang) : undefined
    if (!list) return []
    const choose = Number(list.entry.fields?.choose) || 1
    return [{ ...list, choose: extra || choose }]
  })
}
