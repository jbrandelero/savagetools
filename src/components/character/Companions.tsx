import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useActiveRules, useContentLang, useResolvedEntries, useT } from '@/hooks'
import { useBuilds, type SavedBuild } from '@/store/useBuilds'
import { useCharacters } from '@/store/useCharacters'
import { defOf, statsOf } from '@/lib/builds'
import { signed, type ModPart } from '@/lib/dice'
import { newId } from '@/lib/id'
import { entryField, resolveText } from '@/lib/localized'
import { TYPE_ICON } from '@/lib/playIcons'
import { currentStats, derive, FATIGUE_LEVELS, firstNumber } from '@/lib/swade'
import { equipped } from '@/lib/equipped'
import { EntryPicker } from '@/components/EntryPicker'
import type { IconName } from '@/components/GameIcon'
import { Modal } from '@/components/Modal'
import { SheetIdentity, SheetView } from './SheetView'
import { CardGrid, PlayCard, type Fact } from './PlayCard'
import { BTN, EntryName, Field, INPUT, Pips, RemoveButton, Section, SELECT } from './ui'
import type { Character, Companion } from '@/types/character'
import type { SourcedEntry } from '@/types/entry'

/** What a companion points to, with what the table needs to know about it. */
export interface Resolved {
  /** What it is: "Character", "Starships", "Bestiary"... */
  kind: string
  name: string
  icon: IconName
  facts: Fact[]
  /** Wounds it takes; 0 = it does not take any. */
  wounds: number
  shields: number
  wildCard: boolean
  /** Attributes and skills printed with it. */
  traits: Printed[]
  entry?: SourcedEntry
  character?: Character
  build?: SavedBuild
  link?: string
  missing?: boolean
}

interface Printed {
  name: string
  sides: number
  mod: number
}

/** "Agilidade d10, Astúcia d4 (A), Força d12+3" */
export function printedTraits(text: string): Printed[] {
  return text.split(/,\s*(?![^(]*\))/).flatMap((part) => {
    const m = part.trim().match(/^(.+?)\s+d(\d+)\s*([+\-−–]\s*\d+)?(?:\s*\([^)]*\))?\.?$/)
    if (!m) return []
    const mod = Number((m[3] ?? '0').replace(/\s/g, '').replace(/[−–]/, '-'))
    return [{ name: m[1], sides: Number(m[2]), mod }]
  })
}

/** Same person after an import, which gives every sheet a new id. */
const findCharacter = (all: Character[], x: Companion) =>
  all.find((c) => c.id === x.ref) ?? all.find((c) => c.name === x.name)

export function useResolve(): (x: Companion) => Resolved {
  const { t } = useT()
  const lang = useContentLang()
  const entries = useResolvedEntries()
  const byKey = useMemo(() => new Map(entries.map((e) => [e.key, e])), [entries])
  const characters = useCharacters((s) => s.characters)
  const saved = useBuilds((s) => s.builds)
  const { builds: defs } = useActiveRules()
  const tc = t.characters
  const fieldName = (k: string) => (t.fields as Record<string, string>)[k] ?? k

  return (x) => {
    const none: Resolved = {
      kind: '',
      name: x.name,
      icon: 'person',
      facts: [],
      wounds: 0,
      shields: 0,
      wildCard: false,
      traits: [],
      missing: true,
    }
    if (x.kind === 'character') {
      const c = findCharacter(characters, x)
      if (!c) return { ...none, kind: t.companions.character }
      const d = derive(c)
      const now = currentStats(equipped(c), d)
      return {
        ...none,
        missing: false,
        kind: [t.ranks[d.rank], c.ancestry.name, c.concept].filter(Boolean).join(' · '),
        name: c.name || tc.unnamed,
        facts: [
          [tc.pace, now.pace],
          [tc.parry, now.parry],
          [tc.toughness, d.armor ? `${d.toughness} (${d.armor})` : d.toughness],
        ],
        wounds: d.maxWounds,
        wildCard: c.wildCard,
        character: c,
        link: `/characters/${c.id}`,
      }
    }
    if (x.kind === 'build') {
      const build = saved.find((b) => b.id === x.ref) ?? saved.find((b) => b.name === x.name)
      const find = (key: string) => byKey.get(key)
      const def = build && defOf(build, defs, find)
      if (!build) return { ...none, kind: t.companions.build, icon: 'steering-wheel' }
      const stats = def ? statsOf(def, build, find) : []
      const value = (name: string) => firstNumber(stats.find((s) => s.name === name)?.value ?? '')
      return {
        ...none,
        missing: false,
        icon: 'steering-wheel',
        kind: [def && resolveText(def.name, lang), resolveText(byKey.get(build.base)?.name, lang)]
          .filter(Boolean)
          .join(' · '),
        name: build.name || t.builds.unnamed,
        facts: stats
          .filter((s) => s.name !== 'wounds' && s.name !== 'shields')
          .map((s) => [fieldName(s.name), s.value]),
        wounds: value('wounds'),
        shields: value('shields'),
        build,
        link: `/build/${build.id}`,
      }
    }
    const e = byKey.get(x.ref)
    if (!e) return none
    const read = (k: string) => entryField(e, k, lang)
    const creature = e.type === 'bestiary'
    const wildCard = e.fields?.wildCard === true
    const shown = creature
      ? ['pace', 'parry', 'toughness']
      : ['handling', 'topSpeed', 'toughness', 'crew', 'damage', 'range', 'ap', 'armor']
    return {
      ...none,
      missing: false,
      kind: t.types[e.type],
      name: resolveText(e.name, lang),
      icon: !creature && read('toughness') ? 'steering-wheel' : TYPE_ICON[e.type],
      facts: shown.map((k): Fact => [fieldName(k), read(k)]),
      wounds: firstNumber(read('wounds')) || (creature ? (wildCard ? 3 : 1) : read('toughness') ? 3 : 0),
      shields: firstNumber(read('shields')),
      wildCard,
      traits: creature ? printedTraits(`${read('attributes')}, ${read('skills')}`) : [],
      entry: e,
    }
  }
}

type Change = (fn: (list: Companion[]) => Companion[]) => void

/** On the sheet: who and what goes along. */
export function CompanionList({
  c,
  known,
  onChange,
}: {
  c: Character
  known: Set<string>
  onChange: Change
}) {
  const { t } = useT()
  const tp = t.companions
  const lang = useContentLang()
  const resolve = useResolve()
  const characters = useCharacters((s) => s.characters)
  const saved = useBuilds((s) => s.builds)
  const [reading, setReading] = useState<string>()
  const [picking, setPicking] = useState(false)
  const add = (kind: Companion['kind'], ref: string, name: string) =>
    onChange((list) => [
      ...list,
      { id: newId(), kind, ref, name, alias: '', note: '', wounds: 0, shields: 0, fatigue: 0, shaken: false },
    ])
  const read = characters.find((x) => x.id === reading)
  const others = characters.filter(
    (x) => x.id !== c.id && !c.companions.some((y) => y.kind === 'character' && y.ref === x.id),
  )
  const builds = saved.filter(
    (x) => !c.companions.some((y) => y.kind === 'build' && y.ref === x.id),
  )
  const set = (id: string, p: Partial<Companion>) =>
    onChange((list) => list.map((x) => (x.id === id ? { ...x, ...p } : x)))

  return (
    <Section
      title={tp.title}
      actions={
        <>
          {others.length + builds.length > 0 && (
            <select
              value=""
              aria-label={tp.fromMine}
              onChange={(e) => {
                const [kind, ref] = e.target.value.split(/:(.*)/)
                const found =
                  kind === 'build' ? builds.find((x) => x.id === ref) : others.find((x) => x.id === ref)
                if (found) add(kind === 'build' ? 'build' : 'character', ref, found.name)
              }}
              className={`${SELECT} !w-52`}
            >
              <option value="">{tp.fromMine}</option>
              {others.length > 0 && (
                <optgroup label={t.characters.title}>
                  {others.map((x) => (
                    <option key={x.id} value={`character:${x.id}`}>
                      {x.name || t.characters.unnamed}
                    </option>
                  ))}
                </optgroup>
              )}
              {builds.length > 0 && (
                <optgroup label={t.builds.title}>
                  {builds.map((x) => (
                    <option key={x.id} value={`build:${x.id}`}>
                      {x.name || t.builds.unnamed}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          )}
          <button onClick={() => setPicking(true)} className={BTN}>
            {tp.fromBooks}
          </button>
        </>
      }
    >
      {c.companions.length === 0 ? (
        <p className="text-sm opacity-75">{tp.empty}</p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {c.companions.map((x) => {
            const r = resolve(x)
            return (
              <li
                key={x.id}
                className="rounded border border-black/10 p-2 dark:border-white/10"
              >
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    {r.character ? (
                      <button
                        onClick={() => setReading(r.character?.id)}
                        aria-haspopup="dialog"
                        className="text-left font-medium underline decoration-dotted underline-offset-2 hover:text-blood dark:hover:text-brass"
                      >
                        {r.name}
                      </button>
                    ) : r.link ? (
                      <Link
                        to={r.link}
                        className="font-medium underline decoration-dotted underline-offset-2 hover:text-blood dark:hover:text-brass"
                      >
                        {r.name}
                      </Link>
                    ) : (
                      <EntryName name={r.name} entryKey={r.entry?.key} known={known} />
                    )}
                    <span className="block text-xs opacity-75">
                      {r.missing ? tp.missing : r.kind}
                    </span>
                  </div>
                  <RemoveButton
                    onClick={() => onChange((list) => list.filter((y) => y.id !== x.id))}
                    name={r.name}
                  />
                </div>
                <div className="mt-1 grid gap-2 sm:grid-cols-[10rem_1fr]">
                  {x.kind === 'entry' && (
                    <Field label={tp.alias}>
                      <input
                        value={x.alias}
                        onChange={(e) => set(x.id, { alias: e.target.value })}
                        className={INPUT}
                      />
                    </Field>
                  )}
                  <Field
                    label={t.characters.note}
                    className={x.kind === 'entry' ? '' : 'sm:col-span-2'}
                  >
                    <input
                      value={x.note}
                      onChange={(e) => set(x.id, { note: e.target.value })}
                      className={INPUT}
                    />
                  </Field>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {read && (
        <Modal title={read.name || t.characters.unnamed} onClose={() => setReading(undefined)} wide>
          <SheetIdentity c={read} />
          <SheetView c={read} />
          <Link to={`/characters/${read.id}`} className={`${BTN} mt-4 inline-flex items-center`}>
            {tp.edit}
          </Link>
        </Modal>
      )}
      {picking && (
        <EntryPicker
          title={tp.title}
          initialType="bestiary"
          picked={new Set(c.companions.filter((x) => x.kind === 'entry').map((x) => x.ref))}
          onPick={(e) => add('entry', e.key, resolveText(e.name, lang))}
          onClose={() => setPicking(false)}
        />
      )}
    </Section>
  )
}

/** In play mode: their numbers, their wounds, and dice for the creatures. */
export function CompanionCards({
  c,
  onChange,
  onRoll,
  only,
}: {
  c: Character
  onChange: Change
  /** Absent when the dice are on the table. */
  onRoll?: (label: string, die: Printed, wildCard: boolean, parts: ModPart[]) => void
  /** Leaves out those that do not answer a search. */
  only?: (name: string, note: string) => boolean
}) {
  const { t } = useT()
  const tc = t.characters
  const resolve = useResolve()
  const update = useCharacters((s) => s.update)
  const list = c.companions
    .map((x) => ({ x, r: resolve(x) }))
    .filter(({ x, r }) => !only || only(`${x.alias} ${r.name}`, x.note))
  return (
    <CardGrid wide>
      {list.map(({ x, r }) => {
        const own = r.character?.play
        // A character keeps their own wounds; the rest is kept here.
        const now = own ?? x
        const set = (p: Partial<Pick<Companion, 'wounds' | 'fatigue' | 'shaken' | 'shields'>>) =>
          r.character
            ? update(r.character.id, (y) => ({ ...y, play: { ...y.play, ...p } }))
            : onChange((all) => all.map((y) => (y.id === x.id ? { ...y, ...p } : y)))
        const living = !!r.character || r.entry?.type === 'bestiary'
        const parts: ModPart[] = [
          { label: tc.part.wounds, value: 0 - Math.min(3, now.wounds) },
          { label: tc.part.fatigue, value: 0 - now.fatigue },
        ]
        const weight = parts.reduce((n, p) => n + p.value, 0)
        const name = x.alias || r.name
        // An Extra falls with its last Wound; the others, with one more than they take.
        const sturdy = r.wildCard || r.entry?.type !== 'bestiary'
        const limit = r.wounds + (sturdy && !r.character ? 1 : 0)
        const down = !r.character && x.wounds >= limit
        return (
          <PlayCard
            key={x.id}
            title={name}
            icon={r.icon}
            badge={r.missing ? t.companions.missing : [x.alias && r.name, r.kind].filter(Boolean).join(' · ')}
            keys={[r.entry?.key]}
            text={r.character?.description}
            note={x.note}
            facts={r.facts}
            image={r.character?.image ?? r.build?.image}
            detail={r.character && <SheetView c={r.character} />}
          >
            {r.build?.image && (
              <img src={r.build.image} alt="" className="h-32 w-full rounded object-cover" />
            )}
            {r.shields > 0 && (
              <div className="flex items-center justify-between gap-2 text-sm">
                {t.ext.shield}
                <span className="flex items-center gap-1">
                  <button
                    onClick={() => set({ shields: x.shields + 1 })}
                    disabled={x.shields >= r.shields}
                    aria-label={`${t.ext.shield} −1`}
                    className={`${BTN} w-11 text-lg`}
                  >
                    −
                  </button>
                  <strong className="min-w-[2.5rem] text-center tabular-nums">
                    {r.shields - x.shields}/{r.shields}
                  </strong>
                  <button
                    onClick={() => set({ shields: x.shields - 1 })}
                    disabled={x.shields < 1}
                    aria-label={`${t.ext.shield} +1`}
                    className={`${BTN} w-11 text-lg`}
                  >
                    +
                  </button>
                </span>
              </div>
            )}
            {r.wounds > 0 && (
              <div className="space-y-1 text-sm">
                <span className={down ? 'font-semibold text-red-700 dark:text-red-400' : ''}>
                  {tc.wounds}
                  {down && ` · ${t.companions.down}`}
                </span>
                <Pips
                  label={`${tc.wounds}: ${name}`}
                  kind="wound"
                  value={now.wounds}
                  max={limit}
                  onChange={(wounds) => set({ wounds })}
                />
              </div>
            )}
            {living && (
              <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
                <button
                  onClick={() => set({ shaken: !now.shaken })}
                  aria-pressed={now.shaken}
                  className={`${BTN} ${now.shaken ? '!border-blood !bg-blood text-on-accent' : ''}`}
                >
                  {t.combat.shaken}
                </button>
                <div className="space-y-1 text-sm">
                  <span>{tc.fatigue}</span>
                  <Pips
                    label={`${tc.fatigue}: ${name}`}
                    kind="fatigue"
                    value={now.fatigue}
                    max={FATIGUE_LEVELS}
                    onChange={(fatigue) => set({ fatigue })}
                  />
                </div>
              </div>
            )}
            {r.traits.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {r.traits.map((d) => {
                  const die = `d${d.sides}${d.mod ? signed(d.mod) : ''}`
                  const label = (
                    <>
                      {d.name} <strong>{die}</strong>
                      {weight !== 0 && (
                        <span className="text-red-700 dark:text-red-400"> {signed(weight)}</span>
                      )}
                    </>
                  )
                  return onRoll ? (
                    <button
                      key={d.name}
                      data-play
                      onClick={() => onRoll(`${name}: ${d.name}`, d, r.wildCard, parts)}
                      className={BTN}
                    >
                      {label}
                    </button>
                  ) : (
                    <span key={d.name} className="rounded bg-black/5 px-1.5 text-sm dark:bg-white/10">
                      {label}
                    </span>
                  )
                })}
              </div>
            )}
            {r.link && (
              <Link
                to={r.character ? `${r.link}/play` : r.link}
                className={`${BTN} ml-auto inline-flex items-center`}
              >
                {r.character ? t.companions.open : t.companions.openBuild}
              </Link>
            )}
          </PlayCard>
        )
      })}
    </CardGrid>
  )
}
