import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useActiveRules, useContentLang, useResolvedEntries, useT } from '@/hooks'
import { useEntryWindow } from '@/hooks/entryWindows'
import { useCharacters } from '@/store/useCharacters'
import { useLibrary, visibleBookIds } from '@/store/useLibrary'
import { useBuilds } from '@/store/useBuilds'
import { useToast } from '@/store/useToast'
import { eraNames, erasOf, EVERY_ERA } from '@/lib/eras'
import { newPage } from '@/lib/notebook'
import { isReadyCharacter, readyCharacter } from '@/lib/readyCharacter'
import { fold } from '@/lib/text'
import { resolveText } from '@/lib/localized'
import { hasSlug, slugLabel } from '@/i18n/extensions'
import { categoryLabel } from '@/i18n/categories'
import { fittingOf, fittingsFor } from '@/lib/itemMods'
import { matches } from '@/lib/rules'
import type { Selector } from '@/types/rules'
import { gradeName, gradePrice, gradesOf, gradeValue, slotsOf } from '@/lib/grades'
import { buildOf, isReady } from '@/lib/builds'
import { effectList } from '@/lib/entryEffects'
import type { LocalizedText, SourcedEntry } from '@/types/entry'

const HEAD = 'font-display text-sm font-semibold uppercase tracking-wide opacity-70'

/** Fields that name other entries by key. */
const KEY_FIELDS = [
  'path',
  'ancestry',
  'edge',
  'edges',
  'hindrance',
  'hindrances',
  'optionList',
  'variants',
  'replaces',
]

/** Structured fields shown by `EntryExtras` (or already in the entry's text). */
export const EXTRA_FIELDS = [
  'req',
  'upgrades',
  'traits',
  'grades',
  'slots',
  'assembly',
  'effects',
  'fittings',
  // What the builder reads; the printed values are in other fields.
  'baseCost',
  'slotsUsed',
  'modsFree',
  'scale',
  'requires',
  'requiresAny',
  'extraOptions',
  'base',
  // Links below.
  ...KEY_FIELDS,
  // Written out in the entry's text.
  'options',
  'eras',
  'feature',
  'places',
  'hooks',
  // Lists of their own below.
  'era',
  'factions',
  'regions',
  'systems',
]

/** A book entry named by its key, linked when an active book has it. */
export function KeyLink({ entryKey }: { entryKey: string }) {
  const lang = useContentLang()
  const entry = useResolvedEntries().find((e) => e.key === entryKey)
  const open = useEntryWindow()
  const cls =
    'text-sky-700 underline decoration-dotted underline-offset-2 hover:decoration-solid dark:text-sky-300'
  // Its book is not loaded: "edge:mr-fix-it" still reads as "Mr fix it".
  if (!entry)
    return (
      <span className="opacity-75" title={entryKey}>
        {slugLabel(entryKey.replace(/^[^:]+:(?:sw-)?/, ''), lang)}
      </span>
    )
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
  const requiresAny = Array.isArray(entry.fields?.requiresAny)
    ? entry.fields.requiresAny.filter((k): k is string => typeof k === 'string')
    : []
  // The same number in every grade says nothing about the grades.
  const hasSlots = new Set(grades.map((g) => slotsOf(entry, g))).size > 1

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
      {requiresAny.length > 0 && (
        <p className="text-sm">
          <strong className="font-semibold">{t.ext.requires}:</strong>{' '}
          {requiresAny.map((k, i) => (
            <span key={k}>
              {i > 0 && ` ${t.ext.or} `}
              <KeyLink entryKey={k} />
            </span>
          ))}
        </p>
      )}
      {(['grant', 'remove'] as const).map((side) => {
        const keys = effectList(entry).flatMap((x) => x[side] ?? [])
        if (!keys.length) return null
        return (
          <p key={side} className="text-sm">
            <strong className="font-semibold">
              {side === 'grant' ? t.ext.grants : t.ext.removes}:
            </strong>{' '}
            {keys.map((k, i) => (
              <span key={k}>
                {i > 0 && ', '}
                <KeyLink entryKey={k} />
              </span>
            ))}
          </p>
        )
      })}
      {KEY_FIELDS.map((field) => {
        const raw = entry.fields?.[field]
        const keys = (Array.isArray(raw) ? raw : [raw]).filter(
          (k): k is string => typeof k === 'string',
        )
        if (!keys.length) return null
        return (
          <p key={field} className="text-sm">
            <strong className="font-semibold">
              {(t.fields as Record<string, string>)[field]}:
            </strong>{' '}
            {keys.map((k, i) => (
              <span key={k}>
                {i > 0 && ', '}
                <KeyLink entryKey={k} />
              </span>
            ))}
          </p>
        )
      })}
      <Fits entry={entry} />
      <EraLine entry={entry} />
      <Factions entry={entry} />
      <Systems entry={entry} />
      {isReadyCharacter(entry) && <MakeSheet entry={entry} />}
      {traits.length > 0 && (
        <section>
          <h2 className={HEAD}>{t.ext.traits}</h2>
          <ul className="mt-1 flex flex-wrap gap-1.5 text-xs">
            {traits.map((trait, i) => (
              <li key={i} className="rounded bg-black/5 px-2 py-0.5 dark:bg-white/10">
                {resolveText(trait?.name, lang)}
                {trait?.value != null && <strong> {signed(Number(trait.value) || 0)}</strong>}
              </li>
            ))}
            {/* A book may leave out what each one is worth. */}
            {traits.some((trait) => trait?.value != null) && (
              <li className="px-1 py-0.5 opacity-70">
                {t.ext.total}{' '}
                {signed(traits.reduce((sum, trait) => sum + (Number(trait?.value) || 0), 0))}
              </li>
            )}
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
                <td className="py-1 pr-3">{resolveText(gradeName(g, entry), lang)}</td>
                <td className="py-1 pr-3">{gradeValue(g, entry)}</td>
                {hasSlots && <td className="py-1 pr-3">{slotsOf(entry, g) ?? ''}</td>}
                <td className="py-1 text-right tabular-nums">
                  {gradePrice(entry, g).toLocaleString(uiLang)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Assembly entry={entry} />
    </>
  )
}

/** The eras something belongs to, unless it fits them all. */
function EraLine({ entry }: { entry: SourcedEntry }) {
  const { t } = useT()
  const lang = useContentLang()
  const all = useResolvedEntries()
  const names = useMemo(() => eraNames(all, lang), [all, lang])
  const eras = erasOf(entry)
  if (!eras.length || eras.includes(EVERY_ERA)) return null
  return (
    <p className="text-sm">
      <strong className="font-semibold">{t.fields.era}:</strong>{' '}
      {eras.map((x) => names.get(x) ?? x).join(', ')}
    </p>
  )
}

/** Colors of a map, as a legend; the text says the rest. */
function Factions({ entry }: { entry: SourcedEntry }) {
  const lang = useContentLang()
  const factions = Array.isArray(entry.fields?.factions) ? entry.fields.factions : []
  if (!factions.length) return null
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {factions.map((f, i) => (
        <li key={i} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-3 w-3 rounded-sm border border-black/30"
            style={{ backgroundColor: String(f?.color ?? '') }}
          />
          {resolveText(f?.name, lang)}
        </li>
      ))}
    </ul>
  )
}

const SYSTEMS_SHOWN = 40

/** Searchable index of `[name, quadrant, region]` rows. */
function Systems({ entry }: { entry: SourcedEntry }) {
  const { t } = useT()
  const lang = useContentLang()
  const [query, setQuery] = useState('')
  const systems: unknown[] = Array.isArray(entry.fields?.systems) ? entry.fields.systems : []
  const regions: unknown[] = Array.isArray(entry.fields?.regions) ? entry.fields.regions : []
  if (!systems.length) return null
  const wanted = fold(query)
  const found = systems.filter(
    (s): s is [string, string, number] =>
      Array.isArray(s) && [s[0], s[1]].some((x) => fold(String(x)).startsWith(wanted)),
  )
  return (
    <section className="space-y-2">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t.ext.findSystem}
        aria-label={t.ext.findSystem}
        className="w-full max-w-md rounded border border-black/15 bg-white/70 px-3 py-2 text-sm dark:border-white/15 dark:bg-white/5"
      />
      <table className="w-full max-w-md border-collapse text-sm">
        <thead>
          <tr className="border-b border-black/10 text-left dark:border-white/10">
            <th className="py-1 pr-3">{t.ext.system}</th>
            <th className="py-1 pr-3">{t.fields.quadrant}</th>
            <th className="py-1">{t.fields.region}</th>
          </tr>
        </thead>
        <tbody>
          {found.slice(0, SYSTEMS_SHOWN).map((s, i) => (
            <tr key={i} className="border-b border-black/10 dark:border-white/10">
              <td className="py-1 pr-3">{s[0]}</td>
              <td className="py-1 pr-3">{s[1]}</td>
              <td className="py-1">{resolveText(regions[s[2]] as LocalizedText, lang)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {found.length > SYSTEMS_SHOWN && (
        <p className="text-xs opacity-70">
          +{found.length - SYSTEMS_SHOWN} {t.ext.moreResults}
        </p>
      )}
    </section>
  )
}

/** Turns a ready-made character into a sheet of its own. */
function MakeSheet({ entry }: { entry: SourcedEntry }) {
  const { t } = useT()
  const lang = useContentLang()
  const navigate = useNavigate()
  const entries = useResolvedEntries()
  const activeBooks = useLibrary((s) => s.activeBookIds)
  const add = useCharacters((s) => s.add)
  const showToast = useToast((s) => s.show)
  return (
    <button
      onClick={() => {
        const books = visibleBookIds(activeBooks)
        const { character, missing, belongings } = readyCharacter(entry, entries, lang, books)
        const notes = [
          belongings && `${t.ext.personal}: ${belongings}`,
          missing.length && `${t.ext.sheetLeft}: ${missing.join(', ')}.`,
        ]
          .filter(Boolean)
          .join('\n')
        const id = add({ ...character, notebook: [newPage({ text: notes })] })
        showToast(t.ext.sheetMade)
        navigate(`/characters/${id}`)
      }}
      className="block rounded border border-blood px-2 py-1 text-sm text-blood hover:bg-blood/10"
    >
      {t.ext.makeSheet}
    </button>
  )
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n)
}

/** What a modification goes in, or which modifications something takes. */
function Fits({ entry }: { entry: SourcedEntry }) {
  const { t } = useT()
  const lang = useContentLang()
  const entries = useResolvedEntries()
  const { fittings } = useActiveRules()
  if (!['gear', 'weapon', 'armor'].includes(entry.type)) return null
  const part = fittingOf(fittings, entry)
  const list = ({ weapon: 'weapons', armor: 'armor' } as const)[entry.type as string] ?? 'gear'
  const hostName = (s: Selector) => {
    if (s.key) return resolveText(entries.find((e) => e.key === s.key)?.name, lang)
    const slug = s.tag ?? s.category
    if (!slug) return s.type ? t.types[s.type as keyof typeof t.types] : ''
    return s.tag && hasSlug(s.tag) ? slugLabel(s.tag, lang) : categoryLabel(slug, lang)
  }
  const names = part
    ? part.hosts.map(hostName)
    : // Only what is certain; "unsure" is for items typed in by hand.
      fittings
        .filter((f) => f.hosts.some((h) => matches(entry, h)) && fittingsFor(fittings, list, entry).includes(f))
        .map((f) => resolveText(f.name, lang))
  const shown = [...new Set(names.filter(Boolean))]
  if (!shown.length) return null
  return (
    <p className="text-sm">
      <strong className="font-semibold">{part ? t.ext.goesIn : t.ext.takes}:</strong>{' '}
      {shown.join(', ')}
    </p>
  )
}

function Assembly({ entry }: { entry: SourcedEntry }) {
  const { t } = useT()
  const lang = useContentLang()
  const navigate = useNavigate()
  const create = useBuilds((s) => s.create)
  const { builds } = useActiveRules()
  const entries = useResolvedEntries()
  const def = builds.find((d) => isReady(d, entry))
  const build = useMemo(
    () => def && buildOf(def, entry, (key) => entries.find((e) => e.key === key)),
    [def, entry, entries],
  )
  if (!build) return null
  return (
    <section className="space-y-2">
      <ul className="space-y-0.5 text-sm">
        {build.base !== entry.key && (
          <li>
            <KeyLink entryKey={build.base} />
          </li>
        )}
        {build.parts.map((p) => (
          <li key={p.key}>
            {p.qty > 1 && `${p.qty}× `}
            <KeyLink entryKey={p.key} />
          </li>
        ))}
      </ul>
      <button
        onClick={() => navigate(`/build/${create(resolveText(entry.name, lang), build)}`)}
        className="rounded border border-blood px-2 py-1 text-sm text-blood hover:bg-blood/10"
      >
        {t.builds.copy}
      </button>
    </section>
  )
}
