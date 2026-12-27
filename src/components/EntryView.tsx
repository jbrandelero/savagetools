import { useState } from 'react'
import { Icon } from '@/components/Icon'
import { VariationPicker } from './VariationPicker'
import { FavoriteStar } from './FavoriteStar'
import { EntryEditor } from './EntryEditor'
import { useActiveRules, useGroups, useResolvedEntries, useContentLang, useT, useSourceName } from '@/hooks'
import { useLibrary, EXAMPLE_ID } from '@/store/useLibrary'
import { resolveText } from '@/lib/localized'
import { sourceBadgeStyle } from '@/lib/sources'
import { categoryPath } from '@/i18n/categories'
import { treeOf } from '@/lib/rules'
import { softBreaks, splitOutModifiers, splitModifiers } from '@/lib/powerBuild'
import { LinkedText } from './LinkedText'
import { Prose } from './Prose'
import { EntryExtras, EXTRA_FIELDS } from './EntryExtras'
import { modifiersText as powerModifiers } from '@/lib/powerExtras'
import type { Rank, SourcedEntry } from '@/types/entry'
import { scaleName } from '@/lib/rules'
import { EntryImage } from './EntryImage'
import { slugLabel } from '@/i18n/extensions'

/**
 * Full detail / stat block for one game object, resolved by canonical `key`.
 * Shared by the browse right-pane and the standalone /entry/:key route.
 */
export function EntryView({ entryKey }: { entryKey: string }) {
  const groups = useGroups()
  const resolved = useResolvedEntries()
  const lang = useContentLang()
  const { t } = useT()
  const sourceName = useSourceName()
  const books = useLibrary((s) => s.books)
  const [editing, setEditing] = useState(false)

  const group = groups.get(entryKey)
  const entry = resolved.find((e) => e.key === entryKey)

  if (!group || !entry) {
    return <p className="opacity-75">{t.browse.empty}</p>
  }

  const name = resolveText(entry.name, lang)

  return (
    <article className="space-y-4">
      <header className="space-y-1 border-b border-black/10 pb-2 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-2">
          <FavoriteStar entryKey={entry.key} className="text-2xl" />
          <h1 className="font-display text-2xl font-bold text-blood">{name}</h1>
          {entry.rank && (
            <span className="rounded bg-brass/20 px-2 py-0.5 text-xs uppercase tracking-wide">
              {t.ranks[entry.rank]}
            </span>
          )}
          <span
            style={sourceBadgeStyle(entry.sourceAbbrev)}
            title={sourceName(entry.sourceAbbrev)}
            className="rounded px-1.5 py-0.5 text-[11px] font-medium"
          >
            {entry.sourceAbbrev}
            {entry.page ? ` ${t.entry.page}${entry.page}` : ''}
          </span>
          {entry.source !== EXAMPLE_ID && (
            <span className="ml-auto flex items-center gap-2 text-xs">
              <button onClick={() => setEditing(true)} className="text-blood hover:underline">
                {t.editor.editItem}
              </button>
            </span>
          )}
        </div>
        <p className="text-sm opacity-75">
          {t.types[entry.type]}
          {treeOf(entry).length ? ` · ${categoryPath(entry, lang)}` : ''}
        </p>
      </header>

      <EntryImage
        key={entry.source + entry.key}
        sources={[entry.imageFull, entry.image]}
        alt={name}
        // Maps are read, not glanced at.
        large={Array.isArray(entry.fields?.factions)}
      />

      <VariationPicker group={group} currentSource={entry.source} />

      <EntryBody entry={entry} />

      {editing && (
        <EntryEditor
          initial={books[entry.source]?.entries.find((e) => e.id === entry.id) ?? entry}
          defaultBookId={entry.source}
          onClose={() => setEditing(false)}
        />
      )}
    </article>
  )
}

/** Everything a book says about an entry, below its heading. */
export function EntryBody({ entry }: { entry: SourcedEntry }) {
  const resolved = useResolvedEntries()
  const lang = useContentLang()
  const { t } = useT()
  const requirements = softBreaks(resolveText(entry.requirements, lang))
  const fullDescription = softBreaks(resolveText(entry.description, lang))
  const { body: description, mods: ownModifiers } = splitOutModifiers(fullDescription)
  // A power built on another lists the modifiers of its base.
  const modifiersText =
    entry.type === 'power'
      ? powerModifiers(entry, lang, (key) => resolved.find((e) => e.key === key))
      : ownModifiers
  const modifierItems = splitModifiers(modifiersText)

  return (
    <>
      {requirements && (
        <section>
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide opacity-70">
            {t.entry.requirements}
          </h2>
          <p>
            <LinkedText text={requirements} selfKey={entry.key} sourceId={entry.source} />
          </p>
        </section>
      )}

      {description && (
        <Prose text={description} selfKey={entry.key} sourceId={entry.source} />
      )}

      {modifierItems.length > 0 && (
        <section>
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide opacity-70">
            {ownModifiers ? t.entry.modifiers : t.ext.baseModifiers}
          </h2>
          <ul className="mt-1 space-y-1">
            {modifierItems.map((item, i) => {
              const m = item.match(/^([\s\S]*?\([+\-][^)]*\))\s*:?\s*([\s\S]*)$/)
              return (
                <li key={i} className="flex gap-2 text-sm leading-relaxed">
                  <span className="select-none text-brass"><Icon name="forward" /></span>
                  <span>
                    {m ? (
                      <>
                        <strong className="font-semibold">{m[1]}</strong>{' '}
                        <LinkedText text={m[2]} selfKey={entry.key} sourceId={entry.source} />
                      </>
                    ) : (
                      <LinkedText text={item} selfKey={entry.key} sourceId={entry.source} />
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <EntryExtras entry={entry} />

      <FieldTable
        entry={entry}
        prose={fullDescription}
        lang={lang}
        selfKey={entry.key}
        sourceId={entry.source}
      />
    </>
  )
}

/** Split a special-abilities blob into "Label: text" items for list rendering. */
export function splitAbilities(text: string): string[] {
  const t = softBreaks(text).trim()
  if (!t) return []
  // Prefer explicit line breaks / bullets.
  let parts = t
    .split(/\n+|(?:^|\s)[•·]\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length > 1) return parts
  // Otherwise split before a "Capitalized Label (…):" that starts an ability.
  parts = t
    .split(/(?=(?:[A-ZÀ-Ú][\wÀ-ÿ'/-]*(?:\s[\wÀ-ÿ'/()+-]+){0,4})\s*(?:\([^)]*\))?\s*:)/u)
    .map((s) => s.trim())
    .filter(Boolean)
  return parts
}

function FieldTable({
  entry,
  prose = '',
  lang,
  selfKey,
  sourceId,
}: {
  entry: SourcedEntry
  /** The entry's text; what it already says is not repeated. */
  prose?: string
  lang: string
  selfKey?: string
  sourceId?: string
}) {
  const { t } = useT()
  const { builds } = useActiveRules()
  const fields = entry.fields
  const show = (k: string, v: unknown) => {
    if (k === 'rank') return t.ranks[v as Rank] ?? String(v)
    if (k === 'minHull' || k === 'maxHull')
      return resolveText(scaleName(builds, entry, String(v)), lang) || String(v)
    return formatField(k, v, lang)
  }
  const fieldLabel = (k: string) =>
    (t.fields as Record<string, string>)[k] ??
    k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())
  if (!fields || Object.keys(fields).length === 0) return null
  const entries = Object.entries(fields)
  const special = fields.specialAbilities
  const rows = entries.filter(
    ([k, v]) =>
      k !== 'specialAbilities' &&
      !EXTRA_FIELDS.includes(k) &&
      !(v && typeof v === 'object' && prose.includes(show(k, v))),
  )

  const abilityItems =
    special != null
      ? splitAbilities(resolveText(special as Record<string, string>, lang))
      : []

  return (
    <div className="space-y-3">
      {rows.length > 0 && (
        <table className="w-full max-w-md border-collapse text-sm">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-b border-black/10 dark:border-white/10">
                <th className="py-1 pr-4 text-left align-top font-medium opacity-70">
                  {fieldLabel(k)}
                </th>
                <td className="py-1 whitespace-pre-line">
                  <LinkedText
                    text={show(k, v)}
                    selfKey={selfKey}
                    sourceId={sourceId}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {abilityItems.length > 0 && (
        <section>
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide opacity-70">
            {fieldLabel('specialAbilities')}
          </h2>
          <ul className="mt-1 space-y-1">
            {abilityItems.map((item, i) => {
              const m = item.match(/^([^:]{1,48}):\s*([\s\S]*)$/)
              return (
                <li key={i} className="flex gap-2 text-sm leading-relaxed">
                  <span className="select-none text-brass"><Icon name="forward" /></span>
                  <span>
                    {m ? (
                      <>
                        <strong className="font-semibold">
                          <LinkedText text={m[1]} selfKey={selfKey} sourceId={sourceId} />
                        </strong>
                        {m[2] ? (
                          <>
                            :{' '}
                            <LinkedText text={m[2]} selfKey={selfKey} sourceId={sourceId} />
                          </>
                        ) : (
                          ''
                        )}
                      </>
                    ) : (
                      <LinkedText text={item} selfKey={selfKey} sourceId={sourceId} />
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}

const SLUG_FIELDS = ['source', 'alignment', 'chassis', 'drive']

export function formatField(name: string, v: unknown, lang: string): string {
  return typeof v === 'string' && SLUG_FIELDS.includes(name)
    ? slugLabel(v, lang)
    : formatValue(v, lang)
}

function formatValue(v: unknown, lang: string): string {
  if (v == null) return '—'
  if (typeof v === 'boolean') return v ? '✔' : '—'
  if (Array.isArray(v)) return v.join(', ')
  // Uses that come back: { max: 3, per: 'day' }.
  if (typeof v === 'object' && 'max' in v) return String(v.max)
  if (typeof v === 'object') return resolveText(v as Record<string, string>, lang)
  return String(v)
}
