import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '@/components/Icon'
import { useContentLang, useResolvedEntries, useT } from '@/hooks'
import { modValue, usePowerMods, type ModDesc } from '@/hooks/powerMods'
import { useLibrary, type PowerBuild } from '@/store/useLibrary'
import { useToast } from '@/store/useToast'
import { signed } from '@/lib/dice'
import { newId } from '@/lib/id'
import { resolveText } from '@/lib/localized'
import { softBreaks, splitOutModifiers } from '@/lib/powerBuild'
import { buildSurcharge, powerName, powerSkill, upgradesAt, upgradesOf } from '@/lib/powerExtras'
import { firstNumber, skillName } from '@/lib/swade'
import { SpellBookIcon } from '@/components/icons'
import { BuildNameDialog } from '@/components/BuildNameDialog'
import { Prose } from '@/components/Prose'
import { Stepper } from './playUi'
import { BTN, BTN_PRIMARY } from './ui'
import type { Character, CharacterPower } from '@/types/character'
import type { Rank, SourcedEntry } from '@/types/entry'

/** What is ticked for a power: a preset that may not be saved yet. */
export interface Selection {
  ids: string[]
  choices: Record<string, number>
  /** Index in the power's `upgrades`; -1 is the printed power. */
  version: number
  extra: number
}

/** What stands in for a power: a saved preset's id, or modifiers just ticked. */
export type Picked = string | Selection | undefined

export const EMPTY: Selection = { ids: [], choices: {}, version: -1, extra: 0 }

export const fromBuild = (b: PowerBuild): Selection => ({
  ids: [
    ...b.own.map((name) => `own:${name}`),
    ...b.gen,
    ...(b.customIds ?? []).map((id) => `custom:${id}`),
  ],
  choices: b.choices ?? {},
  version: b.version ?? -1,
  extra: b.extra ?? 0,
})

function toBuild(powerKey: string, s: Selection): PowerBuild {
  const strip = (prefix: string) =>
    s.ids.filter((id) => id.startsWith(prefix)).map((id) => id.slice(prefix.length))
  return {
    id: newId(),
    powerKey,
    own: strip('own:'),
    gen: s.ids.filter((id) => !/^(own|custom):/.test(id)),
    customIds: strip('custom:'),
    choices: Object.fromEntries(Object.entries(s.choices).filter(([id]) => s.ids.includes(id))),
    version: s.version < 0 ? undefined : s.version,
    extra: s.extra || undefined,
  }
}

/** Presets are stored per book power; one written by hand has only its row id. */
export const keyOf = (p: CharacterPower) => p.key ?? `sheet:${p.id}`

export function costOf(
  p: CharacterPower,
  entry: SourcedEntry | undefined,
  mods: ModDesc[],
  s: Selection,
): number {
  const base = Math.max(1, Math.trunc(firstNumber(p.pp)))
  const added = mods
    .filter((m) => s.ids.includes(m.id))
    .reduce((sum, m) => sum + modValue(m, s.choices), 0)
  // Limitations never take a power below 1 point; only the player's hand does.
  const printed = Math.max(1, base + added + buildSurcharge(entry, { version: s.version }))
  return Math.max(0, printed + s.extra)
}

/** Same modifiers at the same values, in whatever order they were ticked. */
function sameSelection(a: Selection, b: Selection, mods: ModDesc[]): boolean {
  const sign = (s: Selection) =>
    JSON.stringify([
      [...s.ids].sort().map((id) => {
        const m = mods.find((x) => x.id === id)
        return [id, m ? modValue(m, s.choices) : null]
      }),
      s.version,
      s.extra,
    ])
  return sign(a) === sign(b)
}

/** "Name +2" for each thing a selection adds. */
export function useLabels() {
  const { t } = useT()
  return (entry: SourcedEntry | undefined, mods: ModDesc[], s: Selection): string => {
    const version = upgradesOf(entry)[s.version]
    return [
      version && `${t.ext.version}: ${t.ranks[version.rank]}`,
      ...s.ids.map((id) => {
        const m = mods.find((x) => x.id === id)
        // Its book is off, or the modifier is gone: it no longer counts.
        if (!m) return `${id.startsWith('own:') ? id.slice(4) : '?'} (—)`
        return m.options.length > 1 ? `${m.label} ${signed(modValue(m, s.choices))}` : m.label
      }),
      s.extra !== 0 && `${signed(s.extra)} ${t.characters.pp}`,
    ]
      .filter(Boolean)
      .join(', ')
  }
}

type Pane = 'powers' | 'modifiers' | 'description'

/**
 * The character's powers as a nearly full-screen book: powers and their saved
 * presets, the modifiers to tick, and everything chosen spelled out. Phones see
 * one column at a time.
 */
export function SpellBook({
  c,
  rank,
  initialPower,
  initial,
  choosing,
  onCast,
  onClose,
}: {
  c: Character
  rank: Rank
  /** Row id of the power to open at. */
  initialPower?: string
  /** What that power already has ticked. */
  initial?: Picked
  /** Only sets the power up: it is cast elsewhere. */
  choosing?: boolean
  onCast: (p: CharacterPower, cost: number, detail: string, picked: Picked) => void
  onClose: () => void
}) {
  const { t, uiLang } = useT()
  const tb = t.play.book
  const tc = t.characters
  const lang = useContentLang()
  const entries = useResolvedEntries()
  const builds = useLibrary((s) => s.builds)
  const addBuild = useLibrary((s) => s.addBuild)
  const updateBuild = useLibrary((s) => s.updateBuild)
  const removeBuild = useLibrary((s) => s.removeBuild)
  const showToast = useToast((s) => s.show)
  const labels = useLabels()

  const [powerId, setPowerId] = useState(initialPower ?? c.powers[0].id)
  // Kept per power, so browsing the book does not undo what was ticked.
  const [drafts, setDrafts] = useState<Record<string, Selection>>(() => {
    const preset = typeof initial === 'string' ? builds.find((b) => b.id === initial) : undefined
    const start = preset ? fromBuild(preset) : typeof initial === 'object' ? initial : undefined
    return initialPower && start ? { [initialPower]: start } : {}
  })
  const [pane, setPane] = useState<Pane>(initialPower ? 'modifiers' : 'powers')
  const [naming, setNaming] = useState(false)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const before = document.activeElement
    panel.current?.focus()
    return () => {
      if (before instanceof HTMLElement) before.focus()
    }
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // An entry window or the name dialog on top takes the key first.
      if (e.key === 'Escape' && !e.defaultPrevented && !naming) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose, naming])

  const p = c.powers.find((x) => x.id === powerId) ?? c.powers[0]
  const entry = entries.find((e) => e.key === p.key)
  const mods = usePowerMods(entry, keyOf(p))
  const sel = drafts[p.id] ?? EMPTY
  const change = (next: Partial<Selection>) =>
    setDrafts((d) => ({ ...d, [p.id]: { ...sel, ...next } }))
  const toggle = (id: string) =>
    change({ ids: sel.ids.includes(id) ? sel.ids.filter((x) => x !== id) : [...sel.ids, id] })

  const cost = costOf(p, entry, mods, sel)
  /** Points missing, each a −1 to the roll. */
  const short = c.rules.includes('noPowerPoints') ? 0 : Math.max(0, cost - c.play.pp)
  const skill = powerSkill(c, p)
  const chosen = mods.filter((m) => sel.ids.includes(m.id))
  const allowed = upgradesAt(entry, rank)
  const versions = upgradesOf(entry)
    .map((u, i) => ({ u, i }))
    .filter(({ u, i }) => i === sel.version || allowed.some((a) => a.rank === u.rank))
  const version = upgradesOf(entry)[sel.version]
  const blank = sameSelection(sel, EMPTY, mods)
  const saved = builds.find(
    (b) => b.powerKey === keyOf(p) && sameSelection(fromBuild(b), sel, mods),
  )

  const description = entry
    ? splitOutModifiers(softBreaks(resolveText(entry.description ?? entry.summary, lang))).body
    : ''

  const summary = labels(entry, mods, sel)
  const saveName = (name: string | undefined) => {
    if (saved) return updateBuild(saved.id, { name })
    addBuild({ ...toBuild(keyOf(p), sel), name })
    showToast(tb.saved)
  }

  const groups: [string, ModDesc[]][] = [
    [t.builder.ownMods, mods.filter((m) => m.group === 'own')],
    [t.builder.generalMods, mods.filter((m) => m.group === 'gen')],
    [t.builder.customMods, mods.filter((m) => m.group === 'custom')],
  ]

  const paneLabel: Record<Pane, string> = {
    powers: tc.powers,
    modifiers: tb.modifiers,
    description: tb.description,
  }
  const column = (key: Pane, children: ReactNode) => (
    <section
      aria-label={paneLabel[key]}
      className={`min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 ${
        pane === key ? '' : 'max-md:hidden'
      }`}
    >
      <h3 className={`${HEAD} mb-2 max-md:hidden`}>{paneLabel[key]}</h3>
      {children}
    </section>
  )

  return (
    <>
      {/* Below the entry windows, which open from the descriptions. */}
      <div data-spellbook className="fixed inset-0 z-[70] p-2 sm:p-4">
        <div className="absolute inset-0 bg-black/50" onClick={onClose} />
        <div
          ref={panel}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={tb.title}
          className="st-modal st-panel relative flex h-full flex-col overflow-hidden rounded border border-black/10 bg-parchment shadow-xl outline-none dark:border-white/10 dark:bg-night"
        >
          <header className="flex shrink-0 items-center gap-2 border-b border-black/10 px-3 py-1 dark:border-white/10">
            <SpellBookIcon className="h-6 w-6 shrink-0 text-brass" />
            <h2 className="font-display text-lg font-bold text-blood dark:text-brass">{tb.title}</h2>
            <button
              onClick={onClose}
              aria-label={t.encounters.close}
              title={t.encounters.close}
              className="ml-auto w-11 opacity-70 hover:opacity-100"
            >
              <Icon name="close" />
            </button>
          </header>

          <nav className="flex shrink-0 border-b border-black/10 md:hidden dark:border-white/10">
            {(Object.keys(paneLabel) as Pane[]).map((key) => (
              <button
                key={key}
                onClick={() => setPane(key)}
                aria-pressed={pane === key}
                className={`min-w-0 grow truncate border-b-2 px-1 text-sm ${
                  pane === key ? 'border-blood font-semibold' : 'border-transparent opacity-75'
                }`}
              >
                {paneLabel[key]}
                {key === 'modifiers' && sel.ids.length > 0 && ` (${sel.ids.length})`}
              </button>
            ))}
          </nav>

          <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] divide-black/10 md:grid-cols-[1fr_1.1fr_1.3fr] md:divide-x dark:divide-white/10">
            {column(
              'powers',
              <ul className="space-y-2">
                {c.powers.map((x) => (
                  <PowerItem
                    key={x.id}
                    p={x}
                    entry={entries.find((e) => e.key === x.key)}
                    current={x.id === p.id}
                    selection={drafts[x.id] ?? EMPTY}
                    onSelect={() => {
                      setPowerId(x.id)
                      setPane('modifiers')
                    }}
                    onPreset={(b) => {
                      setPowerId(x.id)
                      setDrafts((d) => ({ ...d, [x.id]: fromBuild(b) }))
                      setPane('description')
                    }}
                  />
                ))}
              </ul>,
            )}

            {column(
              'modifiers',
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 truncate font-medium">{powerName(p)}</p>
                  <button
                    onClick={() => change(EMPTY)}
                    disabled={blank}
                    className={BTN}
                  >
                    {t.builder.clear}
                  </button>
                </div>
                {versions.length > 0 && (
                  <div role="group" aria-label={t.ext.version}>
                    <h4 className={`${HEAD} mb-1`}>{t.ext.version}</h4>
                    <div className="flex flex-wrap gap-1.5">
                      <Choice on={sel.version < 0} onClick={() => change({ version: -1 })}>
                        {t.ext.versionBase}
                      </Choice>
                      {versions.map(({ u, i }) => (
                        <Choice
                          key={i}
                          on={sel.version === i}
                          onClick={() => change({ version: i })}
                        >
                          {t.ranks[u.rank]} ({signed(u.pp)})
                        </Choice>
                      ))}
                    </div>
                  </div>
                )}
                {mods.length === 0 && <p className="text-sm opacity-70">{tb.noModifiers}</p>}
                {groups.map(
                  ([title, rows]) =>
                    rows.length > 0 && (
                      <div key={title} role="group" aria-label={title}>
                        <h4 className={`${HEAD} mb-1`}>{title}</h4>
                        <ul className="space-y-1.5">
                          {rows.map((m) => (
                            <ModItem
                              key={m.id}
                              m={m}
                              on={sel.ids.includes(m.id)}
                              value={modValue(m, sel.choices)}
                              onToggle={() => toggle(m.id)}
                              onChoose={(v) => change({ choices: { ...sel.choices, [m.id]: v } })}
                            />
                          ))}
                        </ul>
                      </div>
                    ),
                )}
              </div>,
            )}

            {column(
              'description',
              // Links inside the text are not finger-sized buttons.
              <div className="space-y-4 [&_button]:min-h-0">
                <header className="border-b border-black/10 pb-2 dark:border-white/10">
                  <h4 className="font-display text-2xl font-bold text-blood">{powerName(p)}</h4>
                  <p className="text-sm opacity-75">
                    {[
                      powerName(p) !== p.name && p.name,
                      entry?.rank && t.ranks[entry.rank],
                      p.pp && `${tc.pp} ${p.pp}`,
                      p.range && `${tc.range}: ${p.range}`,
                      p.duration && `${tc.duration}: ${p.duration}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {p.note && <p className="mt-1 whitespace-pre-line text-sm">{p.note}</p>}
                </header>
                {p.trapping && (
                  <div>
                    <h4 className={HEAD}>{tc.trapping}</h4>
                    <p className="whitespace-pre-line italic leading-relaxed">{p.trapping}</p>
                  </div>
                )}
                {description ? (
                  <Prose text={description} selfKey={entry?.key} sourceId={entry?.source} />
                ) : (
                  <p className="opacity-70">{t.play.noText}</p>
                )}
                {version && (
                  <Described
                    title={`${t.ext.version}: ${t.ranks[version.rank]}`}
                    pp={version.pp}
                    text={resolveText(version.text, lang)}
                    sourceId={entry?.source}
                  />
                )}
                {chosen.length > 0 && (
                  <div className="space-y-3">
                    <h4 className={HEAD}>{tb.chosen}</h4>
                    {chosen.map((m) => (
                      <Described
                        key={m.id}
                        title={m.label}
                        pp={modValue(m, sel.choices)}
                        text={m.full || m.desc}
                        selfKey={m.group === 'gen' ? m.id : entry?.key}
                        sourceId={entry?.source}
                      />
                    ))}
                  </div>
                )}
              </div>,
            )}
          </div>

          <footer className="flex shrink-0 flex-wrap items-end gap-x-3 gap-y-2 border-t border-black/10 p-3 dark:border-white/10">
            <Stepper
              concept="powerPoints"
              label={`${tc.cost} (${tc.powerPoints}: ${c.play.pp}/${c.maxPP})`}
              value={cost}
              min={0}
              onChange={(n) => change({ extra: sel.extra + n - cost })}
              className="w-52"
            />
            <p role="status" className="mb-3 min-w-0 flex-1 text-sm">
              {!skill ? (
                <span className="text-red-700 dark:text-red-400">{tb.noSkill}</span>
              ) : short > 0 ? (
                <span className="text-red-700 dark:text-red-400">
                  {tb.noPP} {t.turn.reduced}: {signed(0 - short)}
                </span>
              ) : (
                <span className="opacity-70">{skillName(skill, uiLang)}</span>
              )}
            </p>
            <div className="flex gap-2 max-sm:w-full">
              {saved && (
                <button
                  onClick={() => setNaming(true)}
                  aria-label={t.builder.rename}
                  title={t.builder.rename}
                  className={`${BTN} w-11 shrink-0`}
                >
                  <Icon name="pencil" />
                </button>
              )}
              <button
                onClick={() => (saved ? removeBuild(saved.id) : setNaming(true))}
                disabled={blank}
                title={blank ? tb.pickFirst : undefined}
                className={`${BTN} max-sm:flex-1`}
              >
                <span aria-hidden className="text-brass">
                  {<Icon name="star" filled={!!saved} />}
                </span>{' '}
                {saved ? tb.unfavorite : tb.favorite}
              </button>
              <button
                onClick={() =>
                  onCast(
                    p,
                    cost,
                    [saved?.name, summary].filter(Boolean).join(': '),
                    saved?.id ?? (blank ? undefined : sel),
                  )
                }
                disabled={!skill && !choosing}
                className={`${BTN_PRIMARY} px-6 max-sm:flex-1`}
              >
                {choosing ? tb.use : tb.cast}
              </button>
            </div>
          </footer>
        </div>
      </div>
      {naming && (
        <BuildNameDialog
          initial={saved?.name}
          hint={summary}
          onSave={saveName}
          onClose={() => setNaming(false)}
        />
      )}
    </>
  )
}

const HEAD = 'font-display text-sm font-semibold uppercase tracking-wide opacity-70'

/** A power with its favorite presets listed below it. */
function PowerItem({
  p,
  entry,
  current,
  selection,
  onSelect,
  onPreset,
}: {
  p: CharacterPower
  entry: SourcedEntry | undefined
  current: boolean
  selection: Selection
  onSelect: () => void
  onPreset: (b: PowerBuild) => void
}) {
  const { t } = useT()
  const labels = useLabels()
  const mods = usePowerMods(entry, keyOf(p))
  const allBuilds = useLibrary((s) => s.builds)
  const removeBuild = useLibrary((s) => s.removeBuild)
  const presets = allBuilds.filter((b) => b.powerKey === keyOf(p))
  return (
    <li>
      <button
        onClick={onSelect}
        aria-current={current || undefined}
        className={`w-full rounded border px-3 py-1.5 text-left ${
          current
            ? 'border-blood bg-blood/10'
            : 'border-black/15 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10'
        }`}
      >
        <span className="block font-medium">{powerName(p)}</span>
        <span className="block text-xs opacity-75">
          {[
            powerName(p) !== p.name && p.name,
            p.pp && `${t.characters.pp} ${p.pp}`,
            p.range,
            p.duration,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </button>
      {presets.length > 0 && (
        <ul className="ml-3 border-l border-brass/50 pl-1">
          {presets.map((b) => {
            const s = fromBuild(b)
            const summary = labels(entry, mods, s) || t.ext.versionBase
            const label = b.name || summary
            const on = current && sameSelection(s, selection, mods)
            return (
              <li key={b.id} className="flex items-center">
                <button
                  onClick={() => onPreset(b)}
                  aria-pressed={on}
                  className={`flex min-w-0 flex-1 items-center gap-2 rounded px-2 py-1 text-left text-sm ${
                    on ? 'bg-brass/20 font-semibold' : 'hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <span aria-hidden className="text-brass">
                    <Icon name="star" filled />
                  </span>
                  <span className="min-w-0 flex-1 break-words">
                    {label}
                    <span className="block text-xs font-normal opacity-75">
                      {costOf(p, entry, mods, s)} {t.characters.pp}
                      {b.name && ` · ${summary}`}
                    </span>
                  </span>
                </button>
                <button
                  onClick={() => removeBuild(b.id)}
                  aria-label={`${t.play.book.remove}: ${label}`}
                  title={t.play.book.remove}
                  className="w-11 shrink-0 text-xs opacity-70 hover:text-red-500 hover:opacity-100"
                >
                  <Icon name="close" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </li>
  )
}

function ModItem({
  m,
  on,
  value,
  onToggle,
  onChoose,
}: {
  m: ModDesc
  on: boolean
  value: number
  onToggle: () => void
  onChoose: (v: number) => void
}) {
  const multi = m.options.length > 1
  return (
    <li
      className={`rounded border ${
        on ? 'border-blood bg-blood/10' : 'border-black/15 dark:border-white/15'
      }`}
    >
      <button
        role="checkbox"
        aria-checked={on}
        onClick={onToggle}
        className="flex w-full items-center gap-2 px-2 py-1 text-left text-sm"
      >
        <span
          aria-hidden
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs ${
            on ? 'border-blood bg-blood text-on-accent' : 'border-black/30 dark:border-white/30'
          }`}
        >
          {on && <Icon name="check" />}
        </span>
        <span className="min-w-0 flex-1 break-words">{m.label}</span>
        <span className="shrink-0 tabular-nums opacity-75">
          {on && multi ? signed(value) : m.cost}
        </span>
      </button>
      {on && multi && (
        <div role="group" aria-label={m.label} className="flex flex-wrap gap-1.5 px-2 pb-2">
          {m.options.map((o) => (
            <Choice key={o} on={value === o} onClick={() => onChoose(o)}>
              {signed(o)}
            </Choice>
          ))}
        </div>
      )}
    </li>
  )
}

function Choice({
  on,
  onClick,
  children,
}: {
  on: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`min-w-[2.75rem] rounded border px-2 text-sm ${
        on
          ? 'border-brass bg-brass font-semibold text-on-brass'
          : 'border-black/20 dark:border-white/20'
      }`}
    >
      {children}
    </button>
  )
}

function Described({
  title,
  pp,
  text,
  selfKey,
  sourceId,
}: {
  title: string
  pp: number
  text?: string
  selfKey?: string
  sourceId?: string
}) {
  const { t } = useT()
  return (
    <div className="border-l-2 border-brass pl-3">
      <p className="font-semibold">
        {title}{' '}
        <span className="text-sm font-normal opacity-75">
          ({signed(pp)} {t.characters.pp})
        </span>
      </p>
      {text ? (
        <Prose text={text} selfKey={selfKey} sourceId={sourceId} />
      ) : (
        <p className="text-sm opacity-70">{t.play.noText}</p>
      )}
    </div>
  )
}
