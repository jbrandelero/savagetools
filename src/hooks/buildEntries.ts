// Saved builds dressed as entries, so that an encounter can take them.
import { useMemo } from 'react'
import { useActiveRules, useContentLang, useResolvedEntries } from '@/hooks'
import { defOf, statsOf } from '@/lib/builds'
import { resolveText } from '@/lib/localized'
import { useBuilds } from '@/store/useBuilds'
import type { SourcedEntry } from '@/types/entry'

/** Starts the key of an entry made from a saved build. */
export const BUILD_KEY = 'build:'

export function useBuildEntries(): SourcedEntry[] {
  const saved = useBuilds((s) => s.builds)
  const { builds } = useActiveRules()
  const entries = useResolvedEntries()
  const lang = useContentLang()
  return useMemo(() => {
    if (!saved.length) return []
    const byKey = new Map(entries.map((e) => [e.key, e]))
    const find = (key: string) => byKey.get(key)
    return saved.flatMap((b): SourcedEntry[] => {
      const def = defOf(b, builds, find)
      const base = find(b.base)
      if (!def || !base) return []
      const stats = Object.fromEntries(statsOf(def, b, find).map((s) => [s.name, s.value]))
      const parts = b.parts.flatMap((p) => {
        const e = find(p.key)
        if (!e) return []
        const { range, damage, ap } = e.fields ?? {}
        const numbers = [range, damage, ap && `PA ${ap}`].filter((x) => typeof x === 'string')
        return `${p.qty > 1 ? `${p.qty}× ` : ''}${resolveText(e.name, lang)}${
          damage && numbers.length ? ` (${numbers.join(', ')})` : ''
        }`
      })
      return [
        {
          id: b.id,
          key: BUILD_KEY + b.id,
          type: base.type,
          name: b.name || resolveText(base.name, lang),
          description: [resolveText(base.name, lang), parts.join('; '), b.notes]
            .filter(Boolean)
            .join('\n'),
          fields: stats,
          source: base.source,
          sourceAbbrev: base.sourceAbbrev,
        },
      ]
    })
  }, [saved, builds, entries, lang])
}
