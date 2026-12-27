import { useContext, useMemo } from 'react'
import { getDict } from '@/i18n'
import { groupByKey, resolveGroups } from '@/lib/dedupe'
import { useLibrary, selectActiveEntries, visibleBookIds } from '@/store/useLibrary'
import { resolveText } from '@/lib/localized'
import { activeRules, treeOf, type ActiveRules } from '@/lib/rules'
import { BookScopeContext } from './bookScope'
import { byCategory } from '@/i18n/categories'
import type { EntryGroup, EntryType, SourcedEntry } from '@/types/entry'

/** UI dictionary + current UI language. */
export function useT() {
  const uiLang = useLibrary((s) => s.uiLang)
  const t = useMemo(() => getDict(uiLang), [uiLang])
  return { t, uiLang }
}

/** Current content language. */
export function useContentLang(): string {
  return useLibrary((s) => s.contentLang)
}

/** Visible books (example hidden when real books exist), sorted by title. */
export function useVisibleManifest() {
  const manifest = useLibrary((s) => s.manifest)
  return useMemo(() => {
    const ids = visibleBookIds(manifest.map((m) => m.id))
    const coreRank = (m: { category?: string }) => (m.category === 'core' ? 0 : 1)
    return manifest
      .filter((m) => ids.includes(m.id))
      .slice()
      .sort(
        (a, b) => coreRank(a) - coreRank(b) || a.title.localeCompare(b.title),
      )
  }, [manifest])
}

/** Maps a source abbreviation to its full book title (falls back to the abbrev). */
export function useSourceName(): (abbrev: string) => string {
  const manifest = useLibrary((s) => s.manifest)
  return useMemo(() => {
    const m = new Map(manifest.map((b) => [b.abbrev, b.title]))
    return (abbrev: string) => m.get(abbrev) ?? abbrev
  }, [manifest])
}

/** All active entries (or those of the `BookScope`), grouped by canonical key. */
export function useGroups(): Map<string, EntryGroup> {
  const manifest = useLibrary((s) => s.manifest)
  const books = useLibrary((s) => s.books)
  const globalIds = useLibrary((s) => s.activeBookIds)
  const activeBookIds = useContext(BookScopeContext) ?? globalIds
  return useMemo(() => {
    const entries = selectActiveEntries({
      manifest,
      books,
      activeBookIds: visibleBookIds(activeBookIds),
    })
    return groupByKey(entries)
  }, [manifest, books, activeBookIds])
}

/** Assembly and fitting rules of the active books (or of the `BookScope`). */
export function useActiveRules(): ActiveRules {
  const books = useLibrary((s) => s.books)
  const globalIds = useLibrary((s) => s.activeBookIds)
  const ids = useContext(BookScopeContext) ?? globalIds
  return useMemo(
    () => activeRules(visibleBookIds(ids).flatMap((id) => books[id] ?? [])),
    [books, ids],
  )
}

/** One entry per key, honoring saved variation preferences. */
export function useResolvedEntries(): SourcedEntry[] {
  const groups = useGroups()
  const prefs = useLibrary((s) => s.variationPrefs)
  return useMemo(() => resolveGroups(groups, prefs), [groups, prefs])
}

/** A step of the tree, with the ones inside it. */
export interface CategoryNode {
  slug: string
  children: CategoryNode[]
}

/**
 * The tree the active books make for each entry type. Drives the nav submenus,
 * so an empty type simply gets no submenu instead of a dead one.
 */
export function useCategoryTrees(): Map<EntryType, CategoryNode[]> {
  const entries = useResolvedEntries()
  const lang = useContentLang()
  return useMemo(() => {
    type Level = Map<string, Level>
    const types = new Map<EntryType, Level>()
    for (const e of entries) {
      // Powers list their modifiers through a menu entry of their own.
      if (e.type === 'power' && e.category === 'modifier') continue
      let level: Level = types.get(e.type) ?? new Map()
      types.set(e.type, level)
      for (const slug of treeOf(e)) {
        const next: Level = level.get(slug) ?? new Map()
        level.set(slug, next)
        level = next
      }
    }
    const order = byCategory(lang)
    const nodes = (level: Level): CategoryNode[] =>
      [...level]
        .sort(([a], [b]) => order(a, b))
        .map(([slug, inside]) => ({ slug, children: nodes(inside) }))
    return new Map([...types].map(([type, level]) => [type, nodes(level)]))
  }, [entries, lang])
}

export interface NameIndex {
  regex: RegExp | null
  /** lowercased content-lang name -> candidate entries (across active books). */
  byName: Map<string, SourcedEntry[]>
  /** Book ids whose category is "core". */
  coreBookIds: Set<string>
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Index of entry names in the current content language, plus a single regex that
 * matches any of them on word boundaries. Used to auto-link names inside text
 * without any markup in the JSON. Names in `ignoredLinks` are excluded so they
 * never link (false-positive suppression).
 */
export function useNameIndex(): NameIndex {
  const entries = useResolvedEntries()
  const lang = useContentLang()
  const manifest = useLibrary((s) => s.manifest)
  const ignored = useLibrary((s) => s.ignoredLinks)

  return useMemo(() => {
    const coreBookIds = new Set(
      manifest.filter((m) => m.category === 'core').map((m) => m.id),
    )
    const ignoredSet = new Set(ignored)
    const byName = new Map<string, SourcedEntry[]>()
    for (const e of entries) {
      if (e.autolink === false) continue
      const name = resolveText(e.name, lang).trim()
      // Skip very short, numeric or explicitly-ignored names.
      if (name.length < 3 || /^\d+$/.test(name)) continue
      const low = name.toLowerCase()
      if (ignoredSet.has(low)) continue
      const arr = byName.get(low)
      if (arr) arr.push(e)
      else byName.set(low, [e])
    }
    if (byName.size === 0) return { regex: null, byName, coreBookIds }
    const alts = [...byName.keys()]
      .sort((a, b) => b.length - a.length)
      .map(escapeRegex)
      .join('|')
    let regex: RegExp | null = null
    try {
      regex = new RegExp(`(?<![\\p{L}\\p{N}])(${alts})(?![\\p{L}\\p{N}])`, 'giu')
    } catch {
      regex = null
    }
    return { regex, byName, coreBookIds }
  }, [entries, lang, manifest, ignored])
}
