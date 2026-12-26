import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useContentLang, useResolvedEntries, useT } from '@/hooks'
import { useShips, type Ship } from '@/store/useShips'
import {
  buildOf,
  checkShip,
  install,
  isHull,
  isReadyShip,
  partIssues,
  partKind,
  PART_KINDS,
  sizeIndex,
  type PartKind,
  type ShipIssue,
} from '@/lib/ships'
import { entryField, resolveText } from '@/lib/localized'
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
  Section,
  SELECT,
} from '@/components/character/ui'
import type { SourcedEntry } from '@/types/entry'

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

export function Ships() {
  const { t, uiLang } = useT()
  const ts = t.ships
  const navigate = useNavigate()
  const { entries, find, nameOf } = useParts()
  const ships = useShips((s) => s.ships)
  const create = useShips((s) => s.create)
  const ready = entries
    .filter((e) => isReadyShip(e.key))
    .sort((a, b) => nameOf(a.key).localeCompare(nameOf(b.key)))
  const hasParts = entries.some((e) => isHull(e.key))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto font-display text-xl font-bold">{ts.title}</h1>
        {ready.length > 0 && (
          <select
            value=""
            aria-label={ts.fromReady}
            onChange={(e) => {
              const ship = find(e.target.value)
              if (ship) navigate(`/ships/${create(nameOf(ship.key), buildOf(ship))}`)
            }}
            className={`${SELECT} !w-64`}
          >
            <option value="">{ts.fromReady}</option>
            {ready.map((e) => (
              <option key={e.key} value={e.key}>
                {nameOf(e.key)}
              </option>
            ))}
          </select>
        )}
        <button
          onClick={() => navigate(`/ships/${create('')}`)}
          disabled={!hasParts}
          className={BTN_PRIMARY}
        >
          {ts.create}
        </button>
      </div>
      <p className="text-sm opacity-70">{hasParts ? ts.intro : ts.noParts}</p>
      {ships.length === 0 ? (
        <p className="opacity-60">{ts.empty}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ships.map((s) => {
            const report = checkShip(s, find)
            return (
              <li key={s.id}>
                <Link
                  to={`/ships/${s.id}`}
                  className="st-panel st-card block rounded border border-black/10 p-3 hover:border-blood dark:border-white/10"
                >
                  <span className="block truncate font-display font-bold">
                    {s.name || ts.unnamed}
                  </span>
                  <span className="block text-sm opacity-70">
                    {s.hull ? nameOf(s.hull) : ts.issues.hull}
                  </span>
                  <span className="block text-sm tabular-nums">
                    {report.price.toLocaleString(uiLang)}
                    {report.issues.length > 0 && (
                      <span className="ml-2 text-red-500">⚠ {report.issues.length}</span>
                    )}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export function ShipBuilder() {
  const { id } = useParams()
  const { t } = useT()
  const ship = useShips((s) => s.ships.find((x) => x.id === id))
  if (!ship)
    return (
      <div className="space-y-3">
        <p>{t.ships.notFound}</p>
        <Link to="/ships" className={BTN}>
          {t.ships.title}
        </Link>
      </div>
    )
  return (
    <EntryWindowProvider contextId={`ship:${ship.id}`}>
      <Builder key={ship.id} ship={ship} />
    </EntryWindowProvider>
  )
}

const HULL_STATS = ['size', 'handling', 'topSpeed', 'toughness', 'shields', 'wounds', 'crew'] as const

function Builder({ ship }: { ship: Ship }) {
  const { t, uiLang } = useT()
  const ts = t.ships
  const lang = useContentLang()
  const navigate = useNavigate()
  const { entries, find, nameOf, known } = useParts()
  const updateShip = useShips((s) => s.update)
  const remove = useShips((s) => s.remove)
  const [picking, setPicking] = useState<PartKind | null>(null)

  const patch = (p: Partial<Ship>) => updateShip(ship.id, p)
  const report = checkShip(ship, find)
  const hull = find(ship.hull)
  const hulls = entries
    .filter((e) => isHull(e.key))
    .sort((a, b) => sizeIndex(a.key) - sizeIndex(b.key))

  const issueText = (i: ShipIssue) => {
    const text = ts.issues[i.rule]
    if (i.rule === 'minHull')
      return `${nameOf(i.key)} ${text} ${ts.sizes[sizeIndex(i.size)] ?? i.size}`
    if (i.rule === 'requires') return `${nameOf(i.key)} ${text} ${nameOf(i.missing)}`
    if (i.rule === 'unknown') return `${i.key} ${text}`
    return text
  }

  const pickFilter = useCallback((e: SourcedEntry) => partKind(e.key) === picking, [picking])
  const check = (e: SourcedEntry) => {
    const issues = partIssues(ship, e)
    return { blocked: issues.length > 0, note: issues.map(issueText).join(' · ') || undefined }
  }

  const meter = (label: string, v: { used: number; total: number }) => (
    <div className="flex justify-between gap-2">
      <dt>{label}</dt>
      <dd
        className={`font-semibold tabular-nums ${v.used > v.total ? 'text-red-500' : ''}`}
      >
        {v.used} / {v.total}
      </dd>
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link to="/ships" className="mr-auto text-sm hover:underline">
          ← {ts.title}
        </Link>
        <button
          onClick={() => {
            if (!confirm(ts.removeConfirm)) return
            remove(ship.id)
            navigate('/ships')
          }}
          className={BTN}
        >
          {ts.remove}
        </button>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="order-2 min-w-0 space-y-4 lg:order-1">
          {PART_KINDS.map((kind) => {
            const parts = ship.parts.filter((p) => partKind(p.key) === kind)
            return (
              <Section
                key={kind}
                title={ts.kinds[kind]}
                actions={
                  <button
                    onClick={() => setPicking(kind)}
                    disabled={!hull}
                    title={hull ? undefined : ts.issues.hull}
                    className={BTN}
                  >
                    {ts.add}
                  </button>
                }
              >
                {kind === 'system' && <p className="mb-2 text-xs opacity-70">{ts.systemHint}</p>}
                <ul className="divide-y divide-black/10 dark:divide-white/10">
                  {parts.map((p) => {
                    const entry = find(p.key)
                    const points = entry?.fields?.assemblyPoints
                    return (
                      <li key={p.key} className="flex items-start gap-3 py-2">
                        <div className="mr-auto min-w-0 text-sm">
                          <EntryName name={nameOf(p.key)} entryKey={p.key} known={known} />
                          <p className="text-xs opacity-70">
                            {entry && resolveText(entry.fields?.notes as string, lang)}
                          </p>
                        </div>
                        {typeof points === 'number' && (
                          <span
                            className="shrink-0 pt-1 text-xs tabular-nums opacity-70"
                            title={ts.points}
                          >
                            {points * p.qty} {ts.pointsShort}
                          </span>
                        )}
                        {kind !== 'system' && (
                          <span className="w-16 shrink-0">
                            <NumInput
                              value={p.qty}
                              min={1}
                              label={`${ts.qty}: ${nameOf(p.key)}`}
                              onChange={(qty) =>
                                patch({
                                  parts: ship.parts.map((x) => (x.key === p.key ? { ...x, qty } : x)),
                                })
                              }
                            />
                          </span>
                        )}
                        <RemoveButton
                          onClick={() =>
                            patch({ parts: ship.parts.filter((x) => x.key !== p.key) })
                          }
                          name={nameOf(p.key)}
                        />
                      </li>
                    )
                  })}
                </ul>
              </Section>
            )
          })}
          <Section title={ts.notes}>
            <textarea
              value={ship.notes}
              onChange={(e) => patch({ notes: e.target.value })}
              aria-label={ts.notes}
              className={`${INPUT} h-28 resize-y`}
            />
          </Section>
        </div>

        <Section title={ship.name || ts.unnamed} className="order-1 lg:sticky lg:top-0 lg:order-2">
          <div className="space-y-3">
            <Field label={ts.name}>
              <input
                value={ship.name}
                onChange={(e) => patch({ name: e.target.value })}
                className={INPUT}
              />
            </Field>
            <Field label={ts.hull}>
              <select
                value={ship.hull}
                onChange={(e) => patch({ hull: e.target.value })}
                className={SELECT}
              >
                <option value="" disabled>
                  {ts.pickHull}
                </option>
                {ship.hull && !hull && <option value={ship.hull}>{ship.hull}</option>}
                {hulls.map((e) => (
                  <option key={e.key} value={e.key}>
                    {nameOf(e.key)}
                  </option>
                ))}
              </select>
            </Field>
            {hull && (
              <div className="text-sm">
                <p className="mb-1 text-xs opacity-70">{ts.hullStats}</p>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                  {HULL_STATS.map((k) => (
                    <div key={k} className="flex justify-between gap-2">
                      <dt className="opacity-70">{t.fields[k]}</dt>
                      <dd className="text-right font-semibold">{entryField(hull, k, lang)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            <dl className="space-y-1 border-t border-black/10 pt-2 text-sm dark:border-white/10">
              {meter(ts.points, report.points)}
              {meter(ts.hardpoints, report.hardpoints)}
              {meter(ts.suites, report.suites)}
              <div className="flex justify-between gap-2">
                <dt>{ts.price}</dt>
                <dd className="font-semibold tabular-nums">
                  {report.price.toLocaleString(uiLang)}
                </dd>
              </div>
              {report.ammoPrice > 0 && (
                <div className="flex justify-between gap-2">
                  <dt>{ts.ammoPrice}</dt>
                  <dd className="font-semibold tabular-nums">
                    {report.ammoPrice.toLocaleString(uiLang)}
                  </dd>
                </div>
              )}
            </dl>
            <div role="status" className="text-sm font-semibold">
              {report.issues.length === 0 ? (
                `✓ ${ts.valid}`
              ) : (
                <ul className="space-y-1 text-red-500">
                  {report.issues.map((i, n) => (
                    <li key={n}>⚠ {issueText(i)}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Section>
      </div>

      {picking && (
        <EntryPicker
          key={picking}
          title={ts.kinds[picking]}
          initialType="all"
          filter={pickFilter}
          check={check}
          picked={new Set(ship.parts.map((p) => p.key))}
          onPick={(e) => patch(install(ship, e, find))}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  )
}
