import { Fragment, useMemo, useState } from 'react'
import { Icon } from '@/components/Icon'
import type { ReactNode } from 'react'
import type { SourcedEntry } from '@/types/entry'
import type { Column } from '@/data/columns'
import { sourceBadgeStyle } from '@/lib/sources'
import { resolveText } from '@/lib/localized'
import { byCategory, stepsLabel } from '@/i18n/categories'
import { treeOf } from '@/lib/rules'
import { useT, useSourceName } from '@/hooks'

export interface DataTableProps {
  entries: SourcedEntry[]
  columns: Column[]
  lang: string // content language for resolveText
  selectedKey?: string
  onSelect: (e: SourcedEntry) => void
  variationCount: (key: string) => number // >1 means multiple book versions
  /** All variations of a key across active books (for the expandable sub-list). */
  variations?: (key: string) => SourcedEntry[]
  /** Choose a specific variation (sets it as the shown version + selects it). */
  onSelectVariation?: (e: SourcedEntry) => void
}

/** Sentinel key for the always-appended Source column. */
const SOURCE_KEY = '__source__'

/**
 * Source is always the last column, 70 px wide in every grid, and stays pinned
 * to the right edge while the rest of the table scrolls sideways. It needs an
 * opaque background of its own so the scrolling cells do not show through —
 * which is why row striping stops at its left border. Min and max width are
 * both set: a plain `width` is only a hint to the table layout algorithm.
 */
const SOURCE_WIDTH = 'w-[70px] min-w-[70px] max-w-[70px]'
const SOURCE_CELL =
  `sticky right-0 ${SOURCE_WIDTH} overflow-hidden border-l border-black/5 px-2 py-1 text-left dark:border-white/10`

/** Page background, so scrolled cells cannot show through the pinned column. */
const SOURCE_BODY_BG = 'bg-parchment dark:bg-night'

type SortDir = 'asc' | 'desc'

function alignClass(align: Column['align']): string {
  if (align === 'right') return 'text-right'
  if (align === 'center') return 'text-center'
  return 'text-left'
}

export function DataTable(props: DataTableProps): JSX.Element {
  const {
    entries,
    columns,
    lang,
    selectedKey,
    onSelect,
    variationCount,
    variations,
    onSelectVariation,
  } = props
  const { t } = useT()
  const sourceName = useSourceName()

  const [sortKey, setSortKey] = useState<string>(columns[0]?.key ?? SOURCE_KEY)
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const toggleExpand = (key: string) =>
    setExpanded((s) => {
      const n = new Set(s)
      if (n.has(key)) n.delete(key)
      else n.add(key)
      return n
    })

  // Sort value for a given entry + column key (Source handled specially).
  const sortValueFor = useMemo(() => {
    const byKey = new Map(columns.map((c) => [c.key, c]))
    return (e: SourcedEntry, key: string): string => {
      if (key === SOURCE_KEY) return e.sourceAbbrev
      const col = byKey.get(key)
      return col ? col.value(e, lang) : ''
    }
  }, [columns, lang])

  const sorted = useMemo(() => {
    const rows = [...entries]
    rows.sort((a, b) => {
      const cmp = sortValueFor(a, sortKey).localeCompare(sortValueFor(b, sortKey))
      return sortDir === 'asc' ? cmp : -cmp
    })
    return rows
  }, [entries, sortKey, sortDir, sortValueFor])

  // Group sorted rows by category. Groups are ordered alphabetically by their
  // localized label; the uncategorized bucket sinks to the bottom. When every
  // row shares a single category, grouping is skipped (one flat list).
  const groupsByCat = useMemo(() => {
    // What every row shares goes without saying.
    const first = sorted[0] ? treeOf(sorted[0]) : []
    let shared = first.length
    for (const e of sorted) {
      const steps = treeOf(e)
      let n = 0
      while (n < shared && steps[n] === first[n]) n++
      shared = n
      if (!shared) break
    }
    const order = byCategory(lang)
    const buckets = new Map<string, { label: string; steps: string[]; rows: SourcedEntry[] }>()
    for (const e of sorted) {
      const steps = treeOf(e)
      const slug = steps.join('/')
      let bucket = buckets.get(slug)
      if (!bucket) {
        bucket = {
          label: stepsLabel(steps.slice(shared), lang) || t.browse.uncategorized,
          steps,
          rows: [],
        }
        buckets.set(slug, bucket)
      }
      bucket.rows.push(e)
    }
    return [...buckets.entries()]
      .sort(([sa, a], [sb, b]) => {
        if (!sa) return 1
        if (!sb) return -1
        const i = a.steps.findIndex((s, k) => s !== b.steps[k])
        // A step comes before the ones it divides into.
        if (i < 0 || b.steps[i] === undefined) return a.steps.length - b.steps.length
        return order(a.steps[i], b.steps[i])
      })
      .map(([, b]) => b)
  }, [sorted, lang, t])

  const showGroups = groupsByCat.length > 1
  const colTotal = columns.length + 1 // + source column

  function renderRow(entry: SourcedEntry): JSX.Element {
    const selected = entry.key === selectedKey
    const extra = variationCount(entry.key) - 1
    const isOpen = expanded.has(entry.key)
    const others = extra > 0 && variations ? variations(entry.key) : []
    return (
      <Fragment key={entry.key}>
        <tr
          onClick={() => onSelect(entry)}
          className={`cursor-pointer odd:bg-black/[0.02] even:bg-transparent hover:bg-black/5 dark:odd:bg-white/[0.03] dark:hover:bg-white/5 ${
            selected ? 'border-l-2 border-blood bg-blood/15' : ''
          }`}
        >
          {columns.map((col) => {
            const content = col.render ? col.render(entry, lang, t) : col.value(entry, lang)
            if (col.key === 'name') {
              return (
                <td key={col.key} className={`px-2 py-1 ${alignClass(col.align)}`}>
                  {extra > 0 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleExpand(entry.key)
                      }}
                      className="mr-1 select-none text-brass"
                      title={`${extra} other version${extra > 1 ? 's' : ''}`}
                    >
                      {isOpen ? <Icon name="down" /> : <Icon name="forward" />}
                    </button>
                  )}
                  {content}
                  {extra > 0 && (
                    <span className="ml-1.5 rounded bg-brass/20 px-1 py-0.5 text-[10px] font-medium text-brass">
                      +{extra}
                    </span>
                  )}
                </td>
              )
            }
            return (
              <td key={col.key} className={`px-2 py-1 ${alignClass(col.align)}`}>
                {content}
              </td>
            )
          })}
          <td className={`${SOURCE_CELL} ${SOURCE_BODY_BG} z-[1]`}>
            <span
              style={sourceBadgeStyle(entry.sourceAbbrev)}
              title={sourceName(entry.sourceAbbrev)}
              className="rounded px-1.5 py-0.5 text-[11px] font-medium"
            >
              {entry.sourceAbbrev}
            </span>
          </td>
        </tr>

        {isOpen &&
          others.map((v) => (
            <tr
              key={entry.key + '::' + v.source}
              onClick={() => (onSelectVariation ?? onSelect)(v)}
              className={`cursor-pointer bg-brass/[0.06] text-xs hover:bg-brass/15 ${
                v.source === entry.source ? 'font-medium' : ''
              }`}
            >
              <td colSpan={columns.length} className="px-2 py-1 pl-8">
                <span className="mr-1 opacity-70">↳</span>
                {resolveText(v.name, lang)}
                {v.source === entry.source && (
                  <span className="ml-1 text-brass"><Icon name="check" /></span>
                )}
              </td>
              <td className={`${SOURCE_CELL} ${SOURCE_BODY_BG} z-[1]`}>
                <span
                  style={sourceBadgeStyle(v.sourceAbbrev)}
                  title={sourceName(v.sourceAbbrev)}
                  className="rounded px-1.5 py-0.5 text-[11px] font-medium"
                >
                  {v.sourceAbbrev}
                </span>
              </td>
            </tr>
          ))}
      </Fragment>
    )
  }

  function toggleSort(key: string): void {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  function sortIndicator(key: string): ReactNode {
    if (key !== sortKey) return null
    return <span className="ml-1 text-brass">{sortDir === 'asc' ? <Icon name="up" /> : <Icon name="down" />}</span>
  }

  if (entries.length === 0) {
    return (
      <p className="p-4 text-sm text-ink/50 dark:text-parchment/50">
        {t.browse.empty}
      </p>
    )
  }

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="sticky top-0 z-10 bg-parchment text-ink dark:bg-bar dark:text-parchment">
          {columns.map((col) => (
            <th
              key={col.key}
              style={{ width: col.width }}
              onClick={() => toggleSort(col.key)}
              className={`cursor-pointer select-none border-b border-black/10 px-2 py-1 font-medium dark:border-white/10 ${alignClass(
                col.align,
              )} hover:bg-black/5 dark:hover:bg-white/5`}
            >
              {col.label(t)}
              {sortIndicator(col.key)}
            </th>
          ))}
          <th
            key={SOURCE_KEY}
            onClick={() => toggleSort(SOURCE_KEY)}
            className={`${SOURCE_CELL} z-20 cursor-pointer select-none border-b border-black/10 bg-parchment font-medium dark:border-white/10 dark:bg-bar`}
          >
            {t.entry.source}
            {sortIndicator(SOURCE_KEY)}
          </th>
        </tr>
      </thead>
      {showGroups ? (
        // One <tbody> per category. Its header is sticky but bounded by its own
        // tbody, so it pins below the main header while you scroll the group and
        // is pushed out as the next category scrolls in — never stacking. The
        // background is opaque so scrolling rows don't show through the pinned
        // header.
        groupsByCat.map((g) => (
          <tbody key={g.label}>
            <tr>
              <th
                colSpan={colTotal}
                className="sticky top-[29px] z-[5] border-y border-brass/40 bg-parchment px-2 py-1 text-left text-xs font-semibold uppercase tracking-wide text-brass dark:bg-bar"
              >
                {g.label}
                <span className="ml-2 font-normal text-ink/80 dark:text-parchment/80">{g.rows.length}</span>
              </th>
            </tr>
            {g.rows.map(renderRow)}
          </tbody>
        ))
      ) : (
        <tbody>{sorted.map(renderRow)}</tbody>
      )}
    </table>
  )
}
