import { useMemo } from 'react'
import { useContentLang, useResolvedEntries, useT } from '@/hooks'
import { buildDocs, makeFuse, search } from '@/lib/search'
import { TYPE_ICON } from '@/lib/playIcons'
import { resolveText } from '@/lib/localized'
import { CardGrid, PlayCard } from './PlayCard'
import { Section } from './ui'

const MAX = 12

/** What the character's books have about a search, readable on the spot. */
export function BookResults({ query, skip }: { query: string; skip: Set<string> }) {
  const { t } = useT()
  const lang = useContentLang()
  const entries = useResolvedEntries()
  const fuse = useMemo(() => makeFuse(buildDocs(entries, lang)), [entries, lang])
  const hits = useMemo(
    () =>
      search(fuse, query)
        .filter((e) => !skip.has(e.key))
        .slice(0, MAX),
    [fuse, query, skip],
  )
  return (
    <Section title={t.play.inBooks}>
      {hits.length === 0 && <p className="text-sm opacity-70">{t.play.noResults}</p>}
      <CardGrid>
        {hits.map((e) => (
          <PlayCard
            key={e.key}
            title={resolveText(e.name, lang)}
            icon={TYPE_ICON[e.type]}
            badge={`${t.types[e.type]} · ${e.sourceAbbrev}`}
            keys={[e.key]}
          />
        ))}
      </CardGrid>
    </Section>
  )
}
