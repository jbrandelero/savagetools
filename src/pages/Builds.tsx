import { useCallback, useMemo, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useActiveRules, useContentLang, useResolvedEntries, useT } from '@/hooks'
import { useBuilds, type SavedBuild } from '@/store/useBuilds'
import {
  basesOf,
  buildOf,
  checkBuild,
  defOf,
  groupsOf,
  install,
  isReady,
  manyOf,
  partAmount,
  partIssues,
  statsOf,
  type BuildIssue,
} from '@/lib/builds'
import { matches, type ActiveBuild } from '@/lib/rules'
import { fold } from '@/lib/text'
import { resolveText } from '@/lib/localized'
import { ImagePicker } from '@/components/ImagePicker'
import { EntryPicker } from '@/components/EntryPicker'
import { EntryWindowProvider } from '@/components/EntryWindows'
import {
  BTN,
  BTN_PRIMARY,
  EntryName,
  Field,
  INPUT,
  NumInput,
  RemoveButton,
  SaveWarning,
  Section,
  SELECT,
} from '@/components/character/ui'
import type { LocalizedText, SourcedEntry } from '@/types/entry'
import type { PartGroup } from '@/types/rules'

/** Longest side kept of the picture of a vehicle. */
const ART_DIM = 900

export const buildsPath = (uid: string) => `/builds/${encodeURIComponent(uid)}`

/** Entries by key, plus their names; a missing part falls back to its key. */
function useParts() {
  const entries = useResolvedEntries()
  const lang = useContentLang()
  const byKey = useMemo(() => new Map(entries.map((e) => [e.key, e])), [entries])
  const find = useCallback((key: string) => byKey.get(key), [byKey])
  const nameOf = useCallback(
    (key: string) => resolveText(byKey.get(key)?.name, lang) || key,
    [byKey, lang],
  )
  return { entries, find, nameOf, known: useMemo(() => new Set(byKey.keys()), [byKey]) }
}

/** Everything of one kind the user put together, and the ready-made ones. */
export function Builds() {
  const { kind } = useParams()
  return (
    <EntryWindowProvider contextId={`builds:${kind ?? ''}`}>
      <BuildList kind={kind} />
    </EntryWindowProvider>
  )
}

function BuildList({ kind }: { kind?: string }) {
  const { t } = useT()
  const tb = t.builds
  const lang = useContentLang()
  const navigate = useNavigate()
  const { builds: defs } = useActiveRules()
  const { entries, find, nameOf, known } = useParts()
  const [text, setText] = useState('')
  const [size, setSize] = useState('')
  const saved = useBuilds((s) => s.builds)
  const create = useBuilds((s) => s.create)
  const def = defs.find((d) => d.uid === kind)
  // The book was turned off, or an old link: go where there is something to do.
  if (!def && defs.length > 0) return <Navigate to={buildsPath(defs[0].uid)} replace />

  const ready = def
    ? entries
        .filter((e) => isReady(def, e))
        .sort((a, b) => nameOf(a.key).localeCompare(nameOf(b.key)))
    : []
  const sizeOf = (e: SourcedEntry) => {
    const own = e.fields?.[def?.ready?.scale ?? 'scale']
    const base = def && own === undefined ? buildOf(def, e, find)?.base : undefined
    return def?.scale?.find((s) => s.id === own || (!!base && s.base === base))?.id ?? ''
  }
  const sizes = def?.scale?.filter((s) => ready.some((e) => sizeOf(e) === s.id)) ?? []
  const shown = ready.filter(
    (e) => (!size || sizeOf(e) === size) && fold(nameOf(e.key)).includes(fold(text.trim())),
  )
  // Without the rules of any book, what was saved is still listed.
  const mine = saved.filter((b) => (def ? defOf(b, defs, find) === def : true))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto font-display text-xl font-bold">
          {def ? resolveText(def.name, lang) : tb.title}
        </h1>
        {def && (
          <button
            onClick={() => navigate(`/build/${create('', { kind: def.uid })}`)}
            className={BTN_PRIMARY}
          >
            {tb.create}
          </button>
        )}
      </div>
      <p className="max-w-[70ch] text-sm opacity-75">{def ? tb.intro : tb.noRules}</p>
      <h2 className="font-display text-base font-bold">{tb.mine}</h2>
      {mine.length === 0 ? (
        <p className="opacity-75">{tb.empty}</p>
      ) : (
        <BuildCards builds={mine} />
      )}
      {def && ready.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto font-display text-base font-bold">
              {tb.ready} <span className="font-normal tabular-nums opacity-75">{shown.length}</span>
            </h2>
            {sizes.length > 1 && (
              <select
                value={size}
                aria-label={resolveText(def.base.name, lang)}
                onChange={(e) => setSize(e.target.value)}
                className={`${SELECT} !w-40`}
              >
                <option value="">{`${resolveText(def.base.name, lang)}: ${tb.any}`}</option>
                {sizes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {resolveText(s.name, lang)}
                  </option>
                ))}
              </select>
            )}
            <input
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={tb.find}
              aria-label={tb.find}
              className={`${INPUT} !w-56 max-sm:!w-full`}
            />
          </div>
          {shown.length === 0 && <p className="opacity-75">{t.browse.empty}</p>}
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((e) => (
              <ReadyCard
                key={e.key}
                entry={e}
                name={nameOf(e.key)}
                known={known}
                facts={[
                  resolveText(def.scale?.find((s) => s.id === sizeOf(e))?.name, lang),
                  resolveText(e.fields?.cost as LocalizedText | undefined, lang),
                ]}
                onOpen={() => {
                  const build = buildOf(def, e, find)
                  if (build) navigate(`/build/${create(nameOf(e.key), build)}`)
                }}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/** What the user put together, one card each. */
export function BuildCards({ builds, showKind }: { builds: SavedBuild[]; showKind?: boolean }) {
  const { t, uiLang } = useT()
  const tb = t.builds
  const lang = useContentLang()
  const { builds: defs } = useActiveRules()
  const { find, nameOf } = useParts()
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {builds.map((b) => {
        const def = defOf(b, defs, find)
        const report = def && checkBuild(def, b, find)
        return (
          <li key={b.id}>
            <Link
              to={`/build/${b.id}`}
              className="st-panel st-card block h-full overflow-hidden rounded border border-black/10 p-3 hover:border-blood dark:border-white/10"
            >
              {b.image && (
                <img
                  src={b.image}
                  alt=""
                  loading="lazy"
                  className="-mx-3 -mt-3 mb-2 h-36 w-[calc(100%+1.5rem)] max-w-none object-cover"
                />
              )}
              <span className="block truncate font-display text-lg font-bold">
                {b.name || tb.unnamed}
              </span>
              <span className="block text-sm opacity-75">
                {[
                  showKind && def && resolveText(def.name, lang),
                  b.base
                    ? nameOf(b.base)
                    : def && `${tb.choose}: ${resolveText(def.base.name, lang)}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              {report && (
                <span className="block text-sm tabular-nums">
                  {report.price.toLocaleString(uiLang)}
                  {report.issues.length > 0 && (
                    <span className="ml-2 text-red-700 dark:text-red-400">
                      <Icon name="warning" /> {report.issues.length}
                    </span>
                  )}
                </span>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** One of the ready-made: its name opens the rules, the button starts from it. */
function ReadyCard({
  entry,
  name,
  known,
  facts,
  onOpen,
}: {
  entry: SourcedEntry
  name: string
  known: Set<string>
  facts: string[]
  onOpen: () => void
}) {
  const { t } = useT()
  return (
    <li className="st-panel st-card flex items-center gap-3 rounded border border-black/10 p-3 [contain-intrinsic-size:auto_5.5rem] [content-visibility:auto] dark:border-white/10">
      {entry.image && (
        <img
          src={entry.image}
          alt=""
          loading="lazy"
          className="h-14 w-20 shrink-0 rounded object-cover"
        />
      )}
      <div className="min-w-0 flex-1">
        <EntryName name={name} entryKey={entry.key} known={known} />
        <p className="truncate text-sm opacity-75">{facts.filter(Boolean).join(' · ')}</p>
      </div>
      <button onClick={onOpen} aria-label={`${t.builds.start}: ${name}`} className={BTN}>
        {t.builds.start}
      </button>
    </li>
  )
}

export function BuildPage() {
  const { id } = useParams()
  const { t } = useT()
  const { find } = useParts()
  const { builds: defs } = useActiveRules()
  const build = useBuilds((s) => s.builds.find((x) => x.id === id))
  const def = build && defOf(build, defs, find)
  if (!build || !def)
    return (
      <div className="space-y-3">
        <p>{build ? t.builds.noRules : t.builds.notFound}</p>
        <Link to="/builds" className={BTN}>
          {t.builds.title}
        </Link>
      </div>
    )
  return (
    <EntryWindowProvider contextId={`ship:${build.id}`}>
      <Builder key={build.id} build={build} def={def} />
    </EntryWindowProvider>
  )
}

function Builder({ build, def }: { build: SavedBuild; def: ActiveBuild }) {
  const { t, uiLang } = useT()
  const tb = t.builds
  const lang = useContentLang()
  const navigate = useNavigate()
  const { entries, find, nameOf, known } = useParts()
  const updateBuild = useBuilds((s) => s.update)
  const remove = useBuilds((s) => s.remove)
  const saveFailed = useBuilds((s) => s.saveFailed)
  const [picking, setPicking] = useState<PartGroup | null>(null)

  const text = (x: LocalizedText) => resolveText(x, lang)
  const patch = (p: Partial<SavedBuild>) => updateBuild(build.id, p)
  const report = checkBuild(def, build, find)
  const base = find(build.base)
  const baseName = text(def.base.name)
  const bases = basesOf(def, entries)
  const stats = statsOf(def, build, find)

  const issueText = (i: BuildIssue) => {
    switch (i.rule) {
      case 'base':
        return `${tb.choose}: ${baseName}`
      case 'limit':
      case 'min':
      case 'max':
        return `${text(i.name)}: ${tb.issues[i.rule]}`
      case 'scale':
      case 'scaleMax':
        return `${nameOf(i.key)} ${tb.issues[i.rule]} ${baseName} ${text(i.name)}`
      case 'requires':
        return `${nameOf(i.key)} ${tb.issues.requires} ${i.missing.map(nameOf).join(` ${t.ext.or} `)}`
      case 'unknown':
        return `${i.key} ${tb.issues.unknown}`
    }
  }

  const pickFilter = useCallback(
    (e: SourcedEntry) => !!picking && matches(e, picking.match),
    [picking],
  )
  const check = (e: SourcedEntry) => {
    const issues = partIssues(def, build, e, find)
    return { blocked: issues.length > 0, note: issues.map(issueText).join(' · ') || undefined }
  }

  const meter = (id: string, label: string, v: { used: number; total: number }) => (
    <div key={id} className="flex justify-between gap-2">
      <dt>{label}</dt>
      <dd
        className={`font-semibold tabular-nums ${v.used > v.total ? 'text-red-700 dark:text-red-400' : ''}`}
      >
        {v.used} / {v.total}
      </dd>
    </div>
  )

  return (
    <div className="space-y-4">
      <SaveWarning failed={saveFailed} />
      <div className="flex flex-wrap items-center gap-2">
        <Link to={buildsPath(def.uid)} className="mr-auto text-sm hover:underline">
          <Icon name="left" /> {text(def.name)}
        </Link>
        <button
          onClick={() => {
            if (!confirm(tb.removeConfirm)) return
            remove(build.id)
            navigate(buildsPath(def.uid))
          }}
          className={BTN}
        >
          {tb.remove}
        </button>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="order-2 min-w-0 space-y-4 lg:order-1">
          {groupsOf(def, build, find).map((group) => {
            const parts = build.parts.filter((p) => {
              const e = find(p.key)
              // One whose book is off goes by its key.
              return e ? matches(e, group.match) : p.key.startsWith(`${group.match.prefix}:`)
            })
            const limit = def.limits.find((l) => l.uses && l.parts.includes(group.id))
            return (
              <Section
                key={group.id}
                title={text(group.name)}
                actions={
                  <button
                    onClick={() => setPicking(group)}
                    disabled={!base}
                    title={base ? undefined : `${tb.choose}: ${baseName}`}
                    className={BTN}
                  >
                    {tb.add}
                  </button>
                }
              >
                {group.hint && <p className="mb-2 text-xs opacity-70">{text(group.hint)}</p>}
                <ul className="divide-y divide-black/10 dark:divide-white/10">
                  {parts.map((p) => {
                    const entry = find(p.key)
                    const uses = partAmount(def, base, entry?.fields?.[limit?.uses ?? ''], find)
                    const edit = (qty: number) =>
                      patch({ parts: build.parts.map((x) => (x === p ? { ...x, qty } : x)) })
                    return (
                      <li
                        key={`${p.key}${p.factory ? ':factory' : ''}`}
                        className="flex items-start gap-3 py-2"
                      >
                        <div className="mr-auto min-w-0 text-sm">
                          <EntryName name={nameOf(p.key)} entryKey={p.key} known={known} />
                          {p.factory && (
                            <span className="ml-1 text-xs opacity-70">
                              {p.qty > 1 && `×${p.qty} `}({tb.factory})
                            </span>
                          )}
                          <p className="text-xs opacity-70">
                            {entry && resolveText(entry.fields?.notes as string, lang)}
                          </p>
                        </div>
                        {limit && uses !== 0 && !p.factory && (
                          <span
                            className="shrink-0 pt-1 text-xs tabular-nums opacity-70"
                            title={text(limit.name)}
                          >
                            {uses * p.qty} {text(limit.short ?? limit.name)}
                          </span>
                        )}
                        {manyOf(group) && !p.factory && (
                          <span className="w-16 shrink-0">
                            <NumInput
                              value={p.qty}
                              min={1}
                              label={`${tb.qty}: ${nameOf(p.key)}`}
                              onChange={edit}
                            />
                          </span>
                        )}
                        <RemoveButton
                          onClick={() => patch({ parts: build.parts.filter((x) => x !== p) })}
                          name={nameOf(p.key)}
                        />
                      </li>
                    )
                  })}
                </ul>
              </Section>
            )
          })}
          <Section title={tb.notes}>
            <textarea
              value={build.notes}
              onChange={(e) => patch({ notes: e.target.value })}
              aria-label={tb.notes}
              className={`${INPUT} h-28 resize-y`}
            />
          </Section>
        </div>

        <Section title={build.name || tb.unnamed} className="order-1 lg:sticky lg:top-0 lg:order-2">
          <div className="space-y-3">
            <ImagePicker image={build.image} maxDim={ART_DIM} onChange={(image) => patch({ image })}>
              {build.image ? (
                <img src={build.image} alt="" className="max-h-64 w-full rounded object-contain" />
              ) : (
                <span className="flex min-h-24 flex-col items-center justify-center gap-1 rounded border border-dashed border-black/30 text-sm opacity-75 dark:border-white/30">
                  <Icon name="image" className="h-6 w-6" />
                  {t.editor.imagePick}
                </span>
              )}
            </ImagePicker>
            <Field label={tb.name}>
              <input
                value={build.name}
                onChange={(e) => patch({ name: e.target.value })}
                className={INPUT}
              />
            </Field>
            <Field label={baseName}>
              <select
                value={build.base}
                onChange={(e) =>
                  // What came with a ready-made one leaves with it.
                  patch({ base: e.target.value, parts: build.parts.filter((p) => !p.factory) })
                }
                className={SELECT}
              >
                <option value="" disabled>
                  {tb.choose}…
                </option>
                {build.base && !bases.some((e) => e.key === build.base) && (
                  <option value={build.base}>{nameOf(build.base)}</option>
                )}
                {bases.map((e) => (
                  <option key={e.key} value={e.key}>
                    {nameOf(e.key)}
                  </option>
                ))}
              </select>
            </Field>
            {base && (
              <div className="text-sm">
                <p className="mb-1 text-xs opacity-70">{tb.stats}</p>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                  {stats.map((s) => (
                    <div key={s.name} className="flex justify-between gap-2">
                      <dt className="opacity-70">
                        {(t.fields as Record<string, string>)[s.name] ?? s.name}
                      </dt>
                      <dd
                        className={`text-right font-semibold ${s.changed ? 'text-blood dark:text-brass' : ''}`}
                      >
                        {s.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            <dl className="space-y-1 border-t border-black/10 pt-2 text-sm dark:border-white/10">
              {report.meters.map((m) => meter(m.limit.id, text(m.limit.name), m))}
              <div className="flex justify-between gap-2">
                <dt>{tb.price}</dt>
                <dd className="font-semibold tabular-nums">
                  {report.price.toLocaleString(uiLang)}
                </dd>
              </div>
              {report.apart.map(({ group, price }) => (
                <div key={group.id} className="flex justify-between gap-2">
                  <dt>{text(group.name)}</dt>
                  <dd className="font-semibold tabular-nums">{price.toLocaleString(uiLang)}</dd>
                </div>
              ))}
            </dl>
            <div role="status" className="text-sm font-semibold">
              {report.issues.length === 0 ? (
                <><Icon name="check" /> {tb.valid}</>
              ) : (
                <ul className="space-y-1 text-red-700 dark:text-red-400">
                  {report.issues.map((i, n) => (
                    <li key={n}><Icon name="warning" /> {issueText(i)}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Section>
      </div>

      {picking && (
        <EntryPicker
          key={picking.id}
          title={text(picking.name)}
          initialType="all"
          filter={pickFilter}
          check={check}
          picked={new Set(build.parts.map((p) => p.key))}
          onPick={(e) => patch(install(def, build, e, find))}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  )
}
