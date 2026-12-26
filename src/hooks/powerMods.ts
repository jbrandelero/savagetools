import { useMemo } from 'react'
import { useContentLang, useResolvedEntries } from '@/hooks'
import { useLibrary } from '@/store/useLibrary'
import { resolveText } from '@/lib/localized'
import { costMin, parseCostOptions, parseModifiers } from '@/lib/powerBuild'
import { modifiersText } from '@/lib/powerExtras'
import type { Entry } from '@/types/entry'

/** A modifier that can be applied to a power. */
export interface ModDesc {
  id: string // gen: entry key; own: "own:"+name; custom: "custom:"+id
  label: string
  cost: string | undefined
  options: number[]
  group: 'own' | 'gen' | 'custom'
  /** Short text, for tooltips. */
  desc?: string
  /** The whole description, when longer than `desc`. */
  full?: string
  customId?: string // for removable custom mods
}

/** Power Points a modifier adds, honoring the value chosen for it. */
export function modValue(m: ModDesc, choices: Record<string, number>): number {
  return choices[m.id] ?? m.options[0] ?? costMin(m.cost)
}

/**
 * Every modifier a power accepts: its own, the general ones from the books and
 * the custom ones saved under `powerKey`. `power` is absent when no book has it.
 */
export function usePowerMods(power: Entry | undefined, powerKey: string): ModDesc[] {
  const lang = useContentLang()
  const entries = useResolvedEntries()
  const customStore = useLibrary((s) => s.customMods[powerKey])

  return useMemo(() => {
    const own = power
      ? parseModifiers(modifiersText(power, lang, (key) => entries.find((e) => e.key === key)))
      : []
    return [
      ...own.map((m) => ({
        id: `own:${m.name}`,
        label: m.name,
        cost: m.cost,
        options: parseCostOptions(m.cost),
        group: 'own' as const,
        desc: m.desc,
      })),
      ...entries
        .filter((e) => e.type === 'power' && e.category === 'modifier')
        .sort((a, b) => resolveText(a.name, lang).localeCompare(resolveText(b.name, lang)))
        .map((e) => {
          const cost = e.fields?.cost as string | undefined
          return {
            id: e.key,
            label: resolveText(e.name, lang),
            cost,
            options: parseCostOptions(cost),
            group: 'gen' as const,
            desc: resolveText(e.summary ?? e.description, lang),
            full: resolveText(e.description, lang),
          }
        }),
      ...(customStore ?? []).map((c) => ({
        id: `custom:${c.id}`,
        label: c.name,
        cost: c.cost >= 0 ? `+${c.cost}` : String(c.cost),
        options: [c.cost],
        group: 'custom' as const,
        desc: c.desc,
        customId: c.id,
      })),
    ]
  }, [power, entries, lang, customStore])
}
