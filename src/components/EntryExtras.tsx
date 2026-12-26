import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useContentLang, useResolvedEntries, useT } from '@/hooks'
import { useEntryWindow } from '@/hooks/entryWindows'
import { useShips } from '@/store/useShips'
import { resolveText } from '@/lib/localized'
import { GRADE_VALUE, gradePrice, gradesOf, slotsOf } from '@/lib/grades'
import { buildOf, isReadyShip } from '@/lib/ships'
import type { SourcedEntry } from '@/types/entry'

const HEAD = 'font-display text-sm font-semibold uppercase tracking-wide opacity-70'

/** Structured fields shown by `EntryExtras` (or already in the entry's text). */
export const EXTRA_FIELDS = [
  'req',
  'upgrades',
  'traits',
  'grades',
  'slots',
  'assembly',
  'requires',
  'base',
]

/** A book entry named by its key, linked when an active book has it. */
export function KeyLink({ entryKey }: { entryKey: string }) {
  const lang = useContentLang()
  const entry = useResolvedEntries().find((e) => e.key === entryKey)
  const open = useEntryWindow()
  const cls =
    'text-sky-700 underline decoration-dotted underline-offset-2 hover:decoration-solid dark:text-sky-300'
  if (!entry) return <span className="opacity-60">{entryKey}</span>
  const name = resolveText(entry.name, lang)
  return open ? (
    <button type="button" onClick={() => open(entryKey)} className={cls}>
      {name}
    </button>
  ) : (
    <Link to={`/entry/${encodeURIComponent(entryKey)}`} className={cls}>
      {name}
    </Link>
  )
}

/** The parts of an entry that come from the optional book extensions. */
export function EntryExtras({ entry }: { entry: SourcedEntry }) {
  const { t, uiLang } = useT()
  const lang = useContentLang()
  const grades = gradesOf(entry)
  const base = entry.fields?.base
  const traits = Array.isArray(entry.fields?.traits) ? entry.fields.traits : []
  const requires = Array.isArray(entry.fields?.requires)
    ? entry.fields.requires.filter((k): k is string => typeof k === 'string')
    : []
  const hasSlots = grades.some((g) => slotsOf(entry, g) != null)

  return (
    <>
      {typeof base === 'string' && (
        <p className="text-sm">
          <strong className="font-semibold">{t.ext.basedOn}:</strong> <KeyLink entryKey={base} />
        </p>
      )}
      {requires.length > 0 && (
        <p className="text-sm">
          <strong className="font-semibold">{t.ext.requires}:</strong>{' '}
          {requires.map((k, i) => (
            <span key={k}>
              {i > 0 && ', '}
              <KeyLink entryKey={k} />
            </span>
          ))}
        </p>
      )}
      {traits.length > 0 && (
        <section>
          <h2 className={HEAD}>{t.ext.traits}</h2>
          <ul className="mt-1 flex flex-wrap gap-1.5 text-xs">
            {traits.map((trait, i) => (
              <li key={i} className="rounded bg-black/5 px-2 py-0.5 dark:bg-white/10">
                {resolveText(trait?.name, lang)} <strong>{signed(Number(trait?.value) || 0)}</strong>
              </li>
            ))}
            <li className="px-1 py-0.5 opacity-70">
              {t.ext.total}{' '}
              {signed(traits.reduce((sum, trait) => sum + (Number(trait?.value) || 0), 0))}
            </li>
          </ul>
        </section>
      )}
      {grades.length > 0 && (
        <table className="w-full max-w-md border-collapse text-sm">
          <thead>
            <tr className="border-b border-black/10 text-left dark:border-white/10">
              <th className="py-1 pr-3">{t.ext.grade}</th>
              <th className="py-1 pr-3" title={t.ext.gradeValue}>
                G
              </th>
              {hasSlots && <th className="py-1 pr-3">{t.ext.slots}</th>}
              <th className="py-1 text-right">{t.ext.price}</th>
            </tr>
          </thead>
          <tbody>
            {grades.map((g) => (
              <tr key={g} className="border-b border-black/10 dark:border-white/10">
                <td className="py-1 pr-3">{t.ext.grades[g]}</td>
                <td className="py-1 pr-3">{GRADE_VALUE[g]}</td>
                {hasSlots && <td className="py-1 pr-3">{slotsOf(entry, g) ?? ''}</td>}
                <td className="py-1 text-right tabular-nums">
                  {gradePrice(entry, g).toLocaleString(uiLang)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {isReadyShip(entry.key) && <Assembly entry={entry} />}
    </>
  )
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n)
}

function Assembly({ entry }: { entry: SourcedEntry }) {
  const { t } = useT()
  const lang = useContentLang()
  const navigate = useNavigate()
  const create = useShips((s) => s.create)
  const build = useMemo(() => buildOf(entry), [entry])
  if (!build.hull) return null
  return (
    <section className="space-y-2">
      <ul className="space-y-0.5 text-sm">
        <li>
          <KeyLink entryKey={build.hull} />
        </li>
        {build.parts.map((p) => (
          <li key={p.key}>
            {p.qty > 1 && `${p.qty}× `}
            <KeyLink entryKey={p.key} />
          </li>
        ))}
      </ul>
      <button
        onClick={() => navigate(`/ships/${create(resolveText(entry.name, lang), build)}`)}
        className="rounded border border-blood px-2 py-1 text-sm text-blood hover:bg-blood/10"
      >
        {t.ships.copy}
      </button>
    </section>
  )
}
