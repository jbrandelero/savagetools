import { useEffect, useMemo, useRef, useState } from 'react'
import { useContentLang, useResolvedEntries, useT } from '@/hooks'
import { buildDocs, makeFuse, search } from '@/lib/search'
import { resolveText } from '@/lib/localized'
import { sourceBadgeStyle } from '@/lib/sources'
import { categoryLabel } from '@/i18n/categories'
import { Toggle } from '@/components/character/ui'
import { ENTRY_TYPES, type EntryType, type SourcedEntry } from '@/types/entry'

export interface PickCheck {
  blocked: boolean
  note?: string
}

/** Max rows listed when browsing a type with no query (keeps the DOM small). */
const BROWSE_CAP = 300

/**
 * Modal to pick entries from the active books. Stays open after each pick so a
 * whole list can be assembled in one go; `picked` marks what is already in it.
 */
export function EntryPicker({
  onPick,
  onClose,
  picked,
  initialType = 'bestiary',
  onlyType,
  title,
  filter,
  check,
  extra,
  onCreate,
}: {
  onPick: (entry: SourcedEntry) => void
  onClose: () => void
  /** Keys already in the target list, shown as "added". */
  picked?: Set<string>
  initialType?: EntryType | 'all'
  /** Restrict the list to one type (hides the type chips). */
  onlyType?: EntryType
  title?: string
  /** Leaves out entries that do not belong in this list. */
  filter?: (entry: SourcedEntry) => boolean
  /** Whether an entry may be picked now, and what to say about it if not. */
  check?: (entry: SourcedEntry) => PickCheck
  /** Entries listed besides those of the books. */
  extra?: SourcedEntry[]
  /** Adds something the books do not have; gets the text typed in the search. */
  onCreate?: (typed: string) => void
}) {
  const { t } = useT()
  const lang = useContentLang()
  const fromBooks = useResolvedEntries()
  const entries = useMemo(
    () => (extra ? [...fromBooks, ...extra] : fromBooks),
    [fromBooks, extra],
  )
  const [query, setQuery] = useState('')
  const [type, setType] = useState<EntryType | 'all'>(onlyType ?? initialType)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const [onlyFree, setOnlyFree] = useState(false)
  const [ignoreRules, setIgnoreRules] = useState(false)
  const pool = useMemo(
    () =>
      entries.filter(
        (e) =>
          (type === 'all' || e.type === type) &&
          (!filter || filter(e)) &&
          !(onlyFree && check?.(e).blocked),
      ),
    [entries, type, filter, check, onlyFree],
  )
  const fuse = useMemo(() => makeFuse(buildDocs(pool, lang)), [pool, lang])

  // No query: browse the whole type alphabetically. With a query: fuzzy search.
  const results = useMemo<SourcedEntry[]>(() => {
    const q = query.trim()
    if (!q)
      return pool
        .slice()
        .sort((a, b) =>
          resolveText(a.name, lang).localeCompare(resolveText(b.name, lang)),
        )
        .slice(0, BROWSE_CAP)
    return search(fuse, q).slice(0, 60)
  }, [fuse, query, pool, lang])

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center p-3 sm:p-6">
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative flex max-h-full w-full max-w-xl flex-col overflow-hidden st-panel rounded-lg border border-black/10 bg-parchment shadow-2xl dark:border-white/10 dark:bg-bar">
        <div className="flex shrink-0 items-center gap-2 border-b border-black/10 px-3 py-2 dark:border-white/10">
          <h2 className="font-display text-sm font-bold">
            {title ?? t.encounters.pickTitle}
          </h2>
          {onCreate && (
            <button
              onClick={() => onCreate(query.trim())}
              className="ml-auto rounded border border-black/15 px-2 py-1 text-xs hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            >
              {t.characters.createManually}
            </button>
          )}
          <button
            onClick={onClose}
            className={`${onCreate ? '' : 'ml-auto'} rounded px-2 py-1 text-sm hover:bg-black/5 dark:hover:bg-white/10`}
          >
            {t.encounters.done}
          </button>
        </div>

        <div className="shrink-0 space-y-2 border-b border-black/10 p-3 dark:border-white/10">
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.omni.placeholder}
            className="w-full rounded border border-black/15 bg-white/70 px-3 py-2 text-sm outline-none focus:border-blood dark:border-white/15 dark:bg-white/5"
          />
          {check && (
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <Toggle
                checked={onlyFree}
                onChange={setOnlyFree}
                label={t.ext.onlyAvailable}
              />
              <Toggle
                checked={ignoreRules}
                onChange={setIgnoreRules}
                label={t.ext.ignoreRequirements}
              />
            </div>
          )}
          {!onlyType && !filter && (
            <div className="flex flex-wrap gap-1">
              <TypeChip active={type === 'all'} onClick={() => setType('all')}>
                {t.encounters.allTypes}
              </TypeChip>
              {ENTRY_TYPES.map((ty) => (
                <TypeChip key={ty} active={type === ty} onClick={() => setType(ty)}>
                  {t.types[ty]}
                </TypeChip>
              ))}
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {results.length === 0 ? (
            <p className="p-4 text-center text-sm opacity-50">{t.omni.empty}</p>
          ) : (
            <ul className="divide-y divide-black/5 dark:divide-white/5">
              {results.map((e) => {
                const state = check?.(e)
                const locked = !!state?.blocked && !ignoreRules
                return (
                  <li key={e.source + ':' + e.key}>
                    <button
                      onClick={() => onPick(e)}
                      disabled={locked}
                      className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${
                        locked
                          ? 'cursor-not-allowed opacity-60'
                          : 'hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <span className="truncate font-medium">
                        {resolveText(e.name, lang)}
                      </span>
                      {e.category && (
                        <span className="truncate text-xs opacity-50">
                          {categoryLabel(e.category, lang)}
                        </span>
                      )}
                      <span className="ml-auto shrink-0 text-xs opacity-45">
                        {t.types[e.type]}
                      </span>
                      <span
                        style={sourceBadgeStyle(e.sourceAbbrev)}
                        className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium"
                      >
                        {e.sourceAbbrev}
                      </span>
                      <span className="w-4 shrink-0 text-center text-brass">
                        {picked?.has(e.key) ? '✓' : locked ? '🔒' : '+'}
                      </span>
                    </button>
                    {state?.note && (
                      <p
                        className={`-mt-1.5 px-3 pb-2 text-xs ${
                          state.blocked ? 'text-red-500' : 'opacity-70'
                        }`}
                      >
                        {state.note}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

function TypeChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-2 py-0.5 text-xs ${
        active
          ? 'border-blood bg-blood/15 text-blood'
          : 'border-black/15 opacity-70 hover:opacity-100 dark:border-white/15'
      }`}
    >
      {children}
    </button>
  )
}
