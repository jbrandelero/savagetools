// Eras: `fields.era` lists the codes an entry belongs to, or "todas". One rule
// (`fields.eras`) names them.
import type { Entry } from '@/types/entry'
import { resolveText } from '@/lib/localized'

export const EVERY_ERA = 'todas'
/** Oldest first. */
export const ERA_ORDER = ['AJ', 'VR', 'AR', 'QJ', 'RI', 'RE', 'NR', 'PO', 'NJ']

export function erasOf(e: Entry): string[] {
  const raw = e.fields?.era
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
}

/** Names by code, from whichever book defines them. */
export function eraNames(entries: Entry[], lang: string): Map<string, string> {
  const table = entries.find((e) => Array.isArray(e.fields?.eras))?.fields?.eras
  return new Map(
    (Array.isArray(table) ? table : []).map((x) => [String(x?.code), resolveText(x?.name, lang)]),
  )
}
