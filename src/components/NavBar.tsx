import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Link, NavLink, useLocation } from 'react-router-dom'
import type { EntryType } from '@/types/entry'
import { Omnisearch } from './Omnisearch'
import { ThemeToggle } from './ThemeToggle'
import { LanguageMenu } from './LanguageSwitcher'
import { SpannerIcon } from './SpannerIcon'
import { useActiveRules, useCategoryTrees, useContentLang, useT, type CategoryNode } from '@/hooks'
import { usePwaInstall } from '@/hooks/usePwaInstall'
import { useBuilds } from '@/store/useBuilds'
import { buildsPath } from '@/pages/Builds'
import { resolveText } from '@/lib/localized'
import { categoryLabel } from '@/i18n/categories'
import { browsePath, readSteps } from '@/lib/browse'
import type { Dict } from '@/i18n'

interface NavGroup {
  label: (t: Dict) => string
  types: EntryType[]
  extra?: { to: string; label: (t: Dict) => string }[]
  /** Links to what the active books let the user put together. */
  builds?: boolean
}

// Top-nav dropdown groups, 5etools-style (pages grouped by theme).
const GROUPS: NavGroup[] = [
  { label: (t) => t.nav.character, types: ['edge', 'hindrance', 'skill', 'ancestry'] },
  {
    label: (t) => t.nav.powers,
    types: ['power'],
    extra: [{ to: '/browse/power?cat=modifier', label: (t) => t.nav.modifiers }],
  },
  { label: (t) => t.nav.rules, types: ['rule'] },
  {
    label: (t) => t.nav.gear,
    types: ['gear', 'weapon', 'armor'],
    builds: true,
  },
  { label: (t) => t.nav.bestiary, types: ['bestiary'] },
]

// Shared look for every top-level nav item (dropdown buttons and plain links).
const NAV_ITEM =
  'whitespace-nowrap rounded px-1.5 py-1 text-sm transition-colors 2xl:px-2 hover:bg-white/10 hover:text-bar-brass'

/** Thin vertical rule between top-nav sections. */
function NavDivider() {
  return <span aria-hidden className="mx-1 h-4 w-px 2xl:mx-1.5 shrink-0 bg-white/15" />
}

/** Are we currently browsing exactly this step of the tree of a type? */
function useIsBrowsing(): (type: EntryType, steps?: string[]) => boolean {
  const { pathname, search } = useLocation()
  const { steps: at } = readSteps(new URLSearchParams(search))
  return (type, steps = []) =>
    pathname === `/browse/${type}` && steps.join('/') === at.join('/')
}

const itemCls = (active: boolean) =>
  `block whitespace-nowrap px-3 py-1.5 text-sm ${active ? 'text-bar-brass' : 'text-bar-text hover:bg-white/10'}`
const FLYOUT =
  'max-h-[70vh] min-w-[12rem] overflow-y-auto rounded border border-white/10 bg-bar py-1 shadow-lg'

/**
 * One level of the tree of a type. A step that is divided opens the next level
 * beside it, hung from the wrapper: the scrolling list would clip it.
 */
function TreeMenu({
  type,
  nodes,
  steps = [],
  onNavigate,
  className,
  all,
}: {
  type: EntryType
  nodes: CategoryNode[]
  /** The way to this level. */
  steps?: string[]
  onNavigate: () => void
  className: string
  /** Starts with a link to the whole type. */
  all?: boolean
}) {
  const { t } = useT()
  const lang = useContentLang()
  const isBrowsing = useIsBrowsing()
  const wrapper = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState<{ slug: string; top: number }>()
  const inside = nodes.find((n) => n.slug === open?.slug)?.children ?? []

  const show = (n: CategoryNode, row: HTMLElement) => {
    const box = wrapper.current?.getBoundingClientRect()
    if (!n.children.length || !box) return setOpen(undefined)
    // Beside its row, but never past the bottom of the screen.
    const height = Math.min(window.innerHeight * 0.7, n.children.length * 32 + 10)
    const top = Math.min(row.getBoundingClientRect().top, window.innerHeight - height - 8)
    setOpen({ slug: n.slug, top: top - box.top })
  }

  return (
    <div ref={wrapper} className="relative" onMouseLeave={() => setOpen(undefined)}>
      <div className={className} onScroll={() => setOpen(undefined)}>
        {all && (
          <NavLink to={browsePath(type)} onClick={onNavigate} className={itemCls(isBrowsing(type))}>
            {t.types[type]}
          </NavLink>
        )}
        {nodes.map((n, i) => (
          <div
            key={n.slug}
            onMouseEnter={(e) => show(n, e.currentTarget)}
            className={`flex items-center ${all && i === 0 ? 'border-t border-white/10' : ''} ${
              open?.slug === n.slug ? 'bg-white/10' : ''
            }`}
          >
            <NavLink
              to={browsePath(type, [...steps, n.slug])}
              onClick={onNavigate}
              className={`min-w-0 flex-1 ${itemCls(isBrowsing(type, [...steps, n.slug]))}`}
            >
              {categoryLabel(n.slug, lang)}
            </NavLink>
            {n.children.length > 0 && (
              <button
                onClick={(e) => show(n, e.currentTarget.parentElement!)}
                aria-label={`${categoryLabel(n.slug, lang)}: ${t.entry.subcategory}`}
                aria-expanded={open?.slug === n.slug}
                className="px-2 py-1.5 text-xs text-bar-text/60 hover:text-bar-brass"
              >
                <Icon name="forward" />
              </button>
            )}
          </div>
        ))}
      </div>
      {open && inside.length > 0 && (
        <div className="absolute left-full z-50" style={{ top: open.top }}>
          <TreeMenu
            key={open.slug}
            type={type}
            nodes={inside}
            steps={[...steps, open.slug]}
            onNavigate={onNavigate}
            className={FLYOUT}
          />
        </div>
      )}
    </div>
  )
}

/**
 * One entry type inside a nav dropdown. The label itself opens the unfiltered
 * list; when the active books define categories for the type, a flyout lists
 * them and each one opens the list already filtered.
 */
function TypeItem({
  type,
  nodes,
  onNavigate,
}: {
  type: EntryType
  nodes: CategoryNode[]
  onNavigate: () => void
}) {
  const { t } = useT()
  const isBrowsing = useIsBrowsing()
  const [open, setOpen] = useState(false)
  const hasSub = nodes.length > 0

  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <div className={`flex items-center ${hasSub && open ? 'bg-white/10' : ''}`}>
        <NavLink
          to={browsePath(type)}
          onClick={onNavigate}
          className={`flex-1 ${itemCls(isBrowsing(type))}`}
        >
          {t.types[type]}
        </NavLink>
        {hasSub && (
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label={t.types[type]}
            aria-expanded={open}
            className="px-2 py-1.5 text-xs text-bar-text/60 hover:text-bar-brass"
          >
            <Icon name="forward" />
          </button>
        )}
      </div>
      {hasSub && open && (
        <div className="absolute left-full top-0 z-50">
          <TreeMenu type={type} nodes={nodes} onNavigate={onNavigate} className={FLYOUT} />
        </div>
      )}
    </div>
  )
}

function Dropdown({
  label,
  types,
  extra,
}: {
  label: string
  types: EntryType[]
  extra?: { to: string; label: string }[]
}) {
  const trees = useCategoryTrees()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Click-only (works the same on mouse and touch); close on outside click / Esc.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={`${NAV_ITEM} ${open ? 'bg-white/10 text-bar-brass' : ''}`}
      >
        {label}
      </button>
      {open && (
        <div className="absolute left-0 top-full z-40 min-w-[11rem] rounded border border-white/10 bg-bar py-1 shadow-lg">
          {/* A group covering one type puts its categories straight in the
              panel — a flyout off a single row would be a pointless hop. */}
          {types.length === 1 ? (
            // Scrolls on its own: a book with dozens of rule or bestiary
            // categories would otherwise run off the bottom of the screen.
            <TreeMenu
              type={types[0]}
              nodes={trees.get(types[0]) ?? []}
              onNavigate={() => setOpen(false)}
              className="max-h-[70vh] overflow-y-auto"
              all
            />
          ) : (
            types.map((type) => (
              <TypeItem
                key={type}
                type={type}
                nodes={trees.get(type) ?? []}
                onNavigate={() => setOpen(false)}
              />
            ))
          )}
          {extra?.map((x) => (
            <NavLink
              key={x.to}
              to={x.to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `block border-t border-white/10 px-3 py-1.5 text-sm ${
                  isActive ? 'text-bar-brass' : 'text-bar-text hover:bg-white/10'
                }`
              }
            >
              {x.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  )
}

function SkinLink({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useT()
  return (
    <NavLink
      to="/skins"
      onClick={onNavigate}
      title={t.skins.title}
      aria-label={t.skins.title}
      className="rounded border border-white/15 px-2 py-1 text-sm hover:bg-white/10"
    >
      <span aria-hidden><Icon name="palette" /></span>
    </NavLink>
  )
}

export function NavBar() {
  const { t } = useT()
  const lang = useContentLang()
  const trees = useCategoryTrees()
  const { canInstall, install } = usePwaInstall()
  const [menu, setMenu] = useState(false)
  // Only some settings have ships and the like; the links come with their books.
  const { builds } = useActiveRules()
  const saved = useBuilds((s) => s.builds.length)
  const buildLinks = useMemo(
    () =>
      builds.length
        ? builds.map((d) => ({ to: buildsPath(d.uid), label: resolveText(d.name, lang) }))
        : saved
          ? [{ to: '/builds', label: t.builds.title }]
          : [],
    [builds, saved, lang, t],
  )

  const topLink = ({ isActive }: { isActive: boolean }) =>
    `${NAV_ITEM} ${isActive ? 'text-bar-brass' : ''}`

  return (
    <header className="st-nav sticky top-0 z-30 border-b border-white/10 bg-bar text-bar-text">
      <div className="mx-auto flex max-w-[90rem] items-center gap-2 px-3 py-2 sm:px-4">
        <Link
          to="/"
          className="st-brand mr-1 flex items-center gap-1.5 font-display text-lg font-bold text-bar-brass"
        >
          <SpannerIcon className="h-5 w-5" />
          {t.appTitle}
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center min-[1360px]:flex">
          {GROUPS.map((g) => {
            const extra = [
              ...(g.extra ?? []).map((x) => ({ to: x.to, label: x.label(t) })),
              ...(g.builds ? buildLinks : []),
            ]
            const soleCats =
              g.types.length === 1
                ? (trees.get(g.types[0]) ?? [])
                : []
            // Single type, no extra link and no categories -> a plain link.
            if (g.types.length === 1 && !extra?.length && soleCats.length === 0) {
              return (
                <NavLink key={g.label(t)} to={`/browse/${g.types[0]}`} className={topLink}>
                  {g.label(t)}
                </NavLink>
              )
            }
            return (
              <Dropdown
                key={g.label(t)}
                label={g.label(t)}
                types={g.types}
                extra={extra}
              />
            )
          })}
          <NavDivider />
          <NavLink to="/browse" end className={topLink}>
            {t.browse.all}
          </NavLink>
          <NavLink to="/favorites" className={topLink}>
            {t.nav.favorites}
          </NavLink>
          <NavLink to="/encounters" className={topLink}>
            {t.nav.encounters}
          </NavLink>
          <NavLink to="/characters" className={topLink}>
            {t.nav.characters}
          </NavLink>
          <NavDivider />
          <NavLink to="/books" className={topLink}>
            {t.nav.books}
          </NavLink>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden w-40 sm:block 2xl:w-56">
            <Omnisearch />
          </div>
          <div className="hidden items-center gap-2 min-[1360px]:flex">
            <LanguageMenu />
            <SkinLink />
            <ThemeToggle />
          </div>
          {/* Mobile hamburger */}
          <button
            onClick={() => setMenu((m) => !m)}
            aria-label="Menu"
            aria-expanded={menu}
            className="rounded border border-white/15 px-2 py-1 text-lg leading-none min-[1360px]:hidden"
          >
            <Icon name="menu" />
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menu && (
        <div className="max-h-[80vh] overflow-y-auto border-t border-white/10 px-3 py-3 min-[1360px]:hidden">
          {canInstall && (
            <button
              onClick={() => {
                setMenu(false)
                void install()
              }}
              className="mb-3 w-full rounded bg-blood py-2 text-sm font-semibold text-on-accent"
            >
              <Icon name="download" /> {t.nav.install}
            </button>
          )}
          <div className="mb-3 sm:hidden">
            <Omnisearch />
          </div>
          {/* One row per type; its categories sit right below as chips that
              open the list already filtered. */}
          <nav className="space-y-1">
            {GROUPS.flatMap((g) => g.types).map((type) => {
              const cats = trees.get(type) ?? []
              return (
                <div key={type}>
                  <NavLink
                    to={`/browse/${type}`}
                    onClick={() => setMenu(false)}
                    className={({ isActive }) =>
                      `block py-1 text-sm ${isActive ? 'text-bar-brass' : 'hover:text-bar-brass'}`
                    }
                  >
                    {t.types[type]}
                  </NavLink>
                  {cats.length > 0 && (
                    <div className="flex flex-wrap gap-1 pb-1 pl-3">
                      {cats.map(({ slug }) => (
                        <NavLink
                          key={slug}
                          to={browsePath(type, [slug])}
                          onClick={() => setMenu(false)}
                          className="rounded bg-white/10 px-1.5 py-0.5 text-[11px] hover:bg-white/20 hover:text-bar-brass"
                        >
                          {categoryLabel(slug, lang)}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
            <NavLink
              to="/browse/power?cat=modifier"
              onClick={() => setMenu(false)}
              className={({ isActive }) =>
                `py-1 text-sm ${isActive ? 'text-bar-brass' : 'hover:text-bar-brass'}`
              }
            >
              {t.nav.modifiers}
            </NavLink>
            {buildLinks.map((x) => (
              <NavLink
                key={x.to}
                to={x.to}
                onClick={() => setMenu(false)}
                className={({ isActive }) =>
                  `block py-1 text-sm ${isActive ? 'text-bar-brass' : 'hover:text-bar-brass'}`
                }
              >
                {x.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-white/10 pt-3">
            <NavLink to="/browse" end onClick={() => setMenu(false)} className={topLink}>
              {t.browse.all}
            </NavLink>
            <NavLink to="/favorites" onClick={() => setMenu(false)} className={topLink}>
              {t.nav.favorites}
            </NavLink>
            <NavLink to="/encounters" onClick={() => setMenu(false)} className={topLink}>
              {t.nav.encounters}
            </NavLink>
            <NavLink to="/characters" onClick={() => setMenu(false)} className={topLink}>
              {t.nav.characters}
            </NavLink>
            <NavLink to="/books" onClick={() => setMenu(false)} className={topLink}>
              {t.nav.books}
            </NavLink>
            <div className="ml-auto flex items-center gap-2">
              <LanguageMenu />
              <SkinLink onNavigate={() => setMenu(false)} />
              <ThemeToggle />
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
