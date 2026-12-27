import { useEffect, useMemo, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { DataTable } from '@/components/DataTable'
import { FilterBox } from '@/components/FilterBox'
import { EntryView } from '@/components/EntryView'
import { PowerBuilderPanel } from '@/components/PowerBuilderPanel'
import { EntryEditor } from '@/components/EntryEditor'
import { columnsFor, type Column } from '@/data/columns'
import { ENTRY_TYPES, type EntryType, type SourcedEntry } from '@/types/entry'
import { resolveText } from '@/lib/localized'
import { byCategory, categoryLabel } from '@/i18n/categories'
import { readSteps, stepsQuery } from '@/lib/browse'
import { treeOf } from '@/lib/rules'

const MODIFIER_COLUMNS: Column[] = [
  { key: 'name', label: (t) => t.entry.name, value: (e, lang) => resolveText(e.name, lang) },
  {
    key: 'cost',
    label: () => 'PP',
    width: '5rem',
    align: 'right',
    value: (e) => String(e.fields?.cost ?? ''),
  },
]
import {
  applyFilters,
  emptyFilter,
  type FilterState,
} from '@/lib/filters'
import { useGroups, useResolvedEntries, useContentLang, useT } from '@/hooks'
import { useLibrary } from '@/store/useLibrary'

export function Browse() {
  const { type } = useParams<{ type?: string }>()
  const { t } = useT()
  const lang = useContentLang()
  const all = useResolvedEntries()
  const groups = useGroups()
  const setVariationPref = useLibrary((s) => s.setVariationPref)
  const [params, setParams] = useSearchParams()

  const activeType =
    type && ENTRY_TYPES.includes(type as EntryType)
      ? (type as EntryType)
      : undefined
  const address = params.get('path') ?? `${params.get('cat')}/${params.get('sub')}`
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { steps, modifiers } = useMemo(() => readSteps(params), [address])

  const inType = useMemo(() => {
    const list = activeType ? all.filter((e) => e.type === activeType) : all
    // Plain Powers view excludes the modifiers (they have their own menu).
    return activeType === 'power'
      ? list.filter((e) => (e.category === 'modifier') === modifiers)
      : list
  }, [all, activeType, modifiers])

  const typed = useMemo(
    () => inType.filter((e) => steps.every((s, i) => treeOf(e)[i] === s)),
    [inType, steps],
  )
  /** What the current step divides into; at the end of a branch, its siblings. */
  const { trunk, chips } = useMemo(() => {
    const under = (at: string[]) => {
      const count = new Map<string, number>()
      if (activeType)
        for (const e of inType) {
          const tree = treeOf(e)
          const next = tree[at.length]
          if (next && at.every((s, i) => tree[i] === s)) count.set(next, (count.get(next) ?? 0) + 1)
        }
      const order = byCategory(lang)
      return [...count].sort(([a], [b]) => order(a, b))
    }
    const inside = under(steps)
    if (inside.length || !steps.length) return { trunk: steps, chips: inside }
    const parent = steps.slice(0, -1)
    return { trunk: parent, chips: under(parent) }
  }, [inType, activeType, steps, lang])

  const [filter, setFilter] = useState<FilterState>(emptyFilter())
  // Reset filters when switching view.
  useEffect(() => setFilter(emptyFilter()), [activeType, steps, modifiers])

  const rows = useMemo(
    () => applyFilters(typed, filter, lang),
    [typed, filter, lang],
  )

  const columns = useMemo(
    () => (modifiers ? MODIFIER_COLUMNS : columnsFor(activeType, typed, lang)),
    [activeType, modifiers, typed, lang],
  )

  const [creating, setCreating] = useState(false)
  const selectedKey = params.get('sel') ?? undefined
  const selected = useMemo(
    () => all.find((e) => e.key === selectedKey),
    [all, selectedKey],
  )
  const isPower = selected?.type === 'power' && selected.category !== 'modifier'
  const selectEntry = (e: SourcedEntry) => {
    const next = new URLSearchParams(params)
    next.set('sel', e.key)
    setParams(next, { replace: true })
  }
  const clearSelection = () => {
    const next = new URLSearchParams(params)
    next.delete('sel')
    setParams(next, { replace: true })
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        {/* "Gear · Magic Item" — the category is a qualifier, not a plural of
            its own, so it never gets pluralized. */}
        <h1 className="font-display text-lg font-bold sm:text-xl">
          {activeType ? t.types[activeType] : t.browse.all}
          {steps.map((slug, i) => (
            <span key={i} className="opacity-70">
              {' · '}
              {categoryLabel(slug, lang)}
            </span>
          ))}
          {modifiers && <span className="opacity-70"> · {t.nav.modifiers}</span>}
        </h1>
        <span className="text-sm opacity-75">{rows.length}</span>
        <button
          onClick={() => setCreating(true)}
          className="ml-auto rounded border border-blood px-2 py-1 text-sm text-blood hover:bg-blood/10"
        >
          + {t.editor.newItem}
        </button>
      </div>
      {chips.length > 0 && !modifiers && (
        <nav
          aria-label={t.entry.category}
          className="-mx-1 mb-2 flex shrink-0 gap-1.5 overflow-x-auto px-1 py-1 lg:max-h-28 lg:flex-wrap lg:overflow-y-auto"
        >
          {trunk.length > 0 && (
            <Chip
              to={trunk.slice(0, -1)}
              label={trunk.length > 1 ? categoryLabel(trunk[trunk.length - 2], lang) : t.browse.all}
              back
            />
          )}
          {chips.map(([slug, n]) => (
            <Chip
              key={slug}
              to={steps.length > trunk.length && steps[trunk.length] === slug ? trunk : [...trunk, slug]}
              label={categoryLabel(slug, lang)}
              count={n}
              on={steps[trunk.length] === slug}
            />
          ))}
        </nav>
      )}
      {creating && (
        <EntryEditor
          defaultType={activeType}
          onClose={() => setCreating(false)}
        />
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        {/* List — hidden on small screens when an entry is open. */}
        <div
          className={`min-h-0 flex-col gap-2 ${
            selectedKey ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <FilterBox
            entries={typed}
            filter={filter}
            onChange={setFilter}
            lang={lang}
          />
          <div className="min-h-0 flex-1 overflow-auto st-panel rounded border border-black/10 dark:border-white/10">
            <DataTable
              entries={rows}
              columns={columns}
              lang={lang}
              selectedKey={selectedKey}
              onSelect={selectEntry}
              variationCount={(key) => groups.get(key)?.variations.length ?? 1}
              variations={(key) => groups.get(key)?.variations ?? []}
              onSelectVariation={(v) => {
                setVariationPref(v.key, v.source)
                selectEntry(v)
              }}
            />
          </div>
        </div>

        {/* Detail — item scrolls; power builder pinned + always visible. */}
        <div
          className={`min-h-0 flex-col st-panel rounded border border-black/10 dark:border-white/10 ${
            selectedKey ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {selectedKey ? (
            <>
              <div className="min-h-0 flex-1 overflow-auto p-4">
                <EntryView entryKey={selectedKey} />
              </div>
              {isPower && (
                <div className="max-h-[55%] shrink-0 overflow-auto border-t border-black/10 p-3 dark:border-white/10">
                  <PowerBuilderPanel key={selectedKey} powerKey={selectedKey} />
                </div>
              )}
              <button
                onClick={clearSelection}
                className="shrink-0 border-t border-black/10 bg-blood py-3 text-sm font-semibold text-on-accent lg:hidden dark:border-white/10"
              >
                <Icon name="left" /> {t.back}
              </button>
            </>
          ) : (
            <p className="p-4 opacity-70">{t.search.typeToSearch}</p>
          )}
        </div>
      </div>
    </div>
  )
}

/** A step into a category, a group, or back out. */
function Chip({
  to,
  label,
  count,
  on,
  back,
}: {
  to: string[]
  label: string
  count?: number
  on?: boolean
  back?: boolean
}) {
  return (
    <Link
      to={{ search: stepsQuery(to) }}
      aria-current={on || undefined}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded border px-2.5 py-1 text-sm [@media(pointer:coarse)]:min-h-11 ${
        on
          ? 'border-blood bg-blood font-semibold text-on-accent'
          : 'border-black/15 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10'
      }`}
    >
      {back && <Icon name="left" />}
      {label}
      {count !== undefined && <span className="tabular-nums opacity-75">{count}</span>}
    </Link>
  )
}
