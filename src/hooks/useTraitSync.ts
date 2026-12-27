import { useEffect, useMemo } from 'react'
import { useContentLang, useResolvedEntries } from '@/hooks'
import { syncTraits } from '@/lib/traitSync'
import { useCharacters } from '@/store/useCharacters'
import type { Character } from '@/types/character'

/** Keeps what the traits of an open sheet change in step with its books. */
export function useTraitSync(c: Character) {
  const entries = useResolvedEntries()
  const lang = useContentLang()
  const update = useCharacters((s) => s.update)
  const byKey = useMemo(() => new Map(entries.map((e) => [e.key, e])), [entries])
  useEffect(() => {
    if (!byKey.size) return
    const skills = entries.filter((e) => e.type === 'skill')
    const next = syncTraits(c, (key) => byKey.get(key), skills, lang)
    if (next !== c) update(c.id, () => next)
  }, [c, byKey, entries, lang, update])
}
