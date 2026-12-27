import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Icon } from '@/components/Icon'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useCharacters } from '@/store/useCharacters'
import { useLibrary, visibleBookIds } from '@/store/useLibrary'
import { BookScopeContext } from '@/hooks/bookScope'
import { CompanionList } from '@/components/character/Companions'
import { SettingsFields } from '@/components/character/SettingsFields'
import { Modal } from '@/components/Modal'
import { useToast } from '@/store/useToast'
import { useActiveRules, useContentLang, useResolvedEntries, useT } from '@/hooks'
import { resolveText } from '@/lib/localized'
import { Gallery } from '@/components/character/Gallery'
import { ImagePicker } from '@/components/ImagePicker'
import { newId } from '@/lib/id'
import { slugLabel } from '@/i18n/extensions'
import { stepLabel } from '@/lib/dice'
import {
  budget,
  derive,
  earlyAttributes,
  isCoreSkill,
  rankOf,
  SKILLS,
  skillCost,
  skillName,
  strengthGap,
} from '@/lib/swade'
import { checkRequirements, reqLabel } from '@/lib/requirements'
import { gradesOf, type Grade } from '@/lib/grades'
import { equipped, itemEffects, magazine } from '@/lib/equipped'
import { hasEffects } from '@/lib/effects'
import { fitsBase, needsBase, type HostList } from '@/lib/itemMods'
import { addAncestryTrait, addEdge, chooseTrait, dropEdge, dropTrait, setAncestry } from '@/lib/ancestry'
import { inEras } from '@/lib/eras'
import { fold } from '@/lib/text'
import { applyArcaneBackground } from '@/lib/arcane'
import { Notebook } from '@/components/character/Notebook'
import { AncestryDialog, TemplateDialog } from '@/components/character/ImportDialog'
import { isTemplate } from '@/lib/readyCharacter'
import { optionListsFor } from '@/lib/options'
import { useTraitSync } from '@/hooks/useTraitSync'
import { belongsToBuild } from '@/lib/rules'
import { GradeDialog } from '@/components/character/GradeDialog'
import { gradeLine, ModPanel, ModPicker, PlayLine } from '@/components/character/ItemMods'
import { OptionPicker, TraitOptions } from '@/components/character/OptionPicker'
import {
  toAncestryTraits,
  graded,
  rebased,
  toArmor,
  toGear,
  toHindrance,
  toPower,
  toSkill,
  toTrait,
  toWeapon,
  traitEffects,
} from '@/lib/characterItems'
import { GearIcon } from '@/components/icons'
import type { IconName } from '@/components/GameIcon'
import { TYPE_ICON } from '@/lib/playIcons'
import { EntryPicker } from '@/components/EntryPicker'
import { EntryWindowProvider } from '@/components/EntryWindows'
import {
  BTN,
  ScrollBox,
  TabBar,
  BTN_PRIMARY,
  DieStepper,
  EntryName,
  Field,
  INPUT,
  NumInput,
  Portrait,
  RemoveButton,
  SaveWarning,
  Section,
  SELECT,
  Toggle,
} from '@/components/character/ui'
import {
  ADVANCE_TYPES,
  ARMOR_SLOTS,
  ATTRIBUTES,
  MOD_KEYS,
  type AdvanceType,
  type ArmorSlot,
  type Attribute,
  type Character,
  type CharacterTrait,
} from '@/types/character'
import type { EntryType, SourcedEntry } from '@/types/entry'

const PORTRAIT_DIM = 256

const ABILITY_CATEGORIES = ['ancestry-ability', 'monster-ability', 'monstrous-hero']
const isAbility = (e: SourcedEntry) => ABILITY_CATEGORIES.includes(e.category ?? '')

/** Lists on the sheet whose rows are plain `{ id, ... }` objects. */
type ListKey =
  | 'skills'
  | 'edges'
  | 'hindrances'
  | 'abilities'
  | 'powers'
  | 'weapons'
  | 'armor'
  | 'gear'
  | 'advances'
type Row<K extends ListKey> = Character[K][number]

type PickTarget =
  | 'ancestry'
  | 'abilities'
  | 'skills'
  | 'edges'
  | 'hindrances'
  | 'powers'
  | 'weapons'
  | 'armor'
  | 'gear'

/** Abilities have no type of their own: they are picked by category. */
const PICK_TYPE: Record<Exclude<PickTarget, 'abilities'>, EntryType> = {
  ancestry: 'ancestry',
  skills: 'skill',
  edges: 'edge',
  hindrances: 'hindrance',
  powers: 'power',
  weapons: 'weapon',
  armor: 'armor',
  gear: 'gear',
}

/** Lists whose entries may ask for a Rank, an edge or an ancestry. */
const CHECKED: PickTarget[] = ['edges', 'hindrances', 'powers', 'weapons', 'armor', 'gear']

const SHEET_TABS = ['main', 'edges', 'gear', 'powers', 'companions', 'notes'] as const
type SheetTab = (typeof SHEET_TABS)[number]
const SHEET_ICON: Record<SheetTab, IconName> = {
  main: 'person',
  edges: 'medal',
  gear: 'backpack',
  powers: TYPE_ICON.power,
  companions: 'chess-knight',
  notes: 'notebook',
}

export function CharacterSheet() {
  const { id } = useParams()
  const { t } = useT()
  const c = useCharacters((s) => s.characters.find((x) => x.id === id))
  if (!c) return <NotFound />
  return (
    <BookScopeContext.Provider value={c.books}>
      <EntryWindowProvider contextId={c.id}>
        <Sheet key={c.id} c={c} t={t} />
      </EntryWindowProvider>
    </BookScopeContext.Provider>
  )
}

export function NotFound() {
  const { t } = useT()
  return (
    <div className="space-y-3">
      <p>{t.characters.notFound}</p>
      <Link to="/characters" className={BTN}>
        {t.characters.title}
      </Link>
    </div>
  )
}

function Sheet({ c, t }: { c: Character; t: ReturnType<typeof useT>['t'] }) {
  // In the address, so that coming back from play mode finds the same tab.
  const [params, setParams] = useSearchParams()
  const tab = SHEET_TABS.find((x) => x === params.get('tab')) ?? 'main'
  const setTab = (next: SheetTab) => setParams(next === 'main' ? {} : { tab: next }, { replace: true })
  const tc = t.characters
  const { uiLang } = useT()
  const lang = useContentLang()
  const update = useCharacters((s) => s.update)
  const saveFailed = useCharacters((s) => s.saveFailed)
  const showToast = useToast((s) => s.show)
  const activeBooks = useLibrary((s) => s.activeBookIds)
  const books = c.books ?? visibleBookIds(activeBooks)
  const entries = useResolvedEntries()
  const known = useMemo(() => new Set(entries.map((e) => e.key)), [entries])
  const byKey = useMemo(() => new Map(entries.map((e) => [e.key, e])), [entries])
  const [picking, setPicking] = useState<PickTarget | null>(null)
  const [configuring, setConfiguring] = useState(false)
  const [grading, setGrading] = useState<SourcedEntry | null>(null)
  // An enhanced item waiting for the ordinary one it is built from.
  const [basing, setBasing] = useState<{ entry: SourcedEntry; grade?: Grade } | null>(null)
  const [templating, setTemplating] = useState(false)
  /** Chosen, and waiting for the player to say what to bring. */
  const [importing, setImporting] = useState<{ kind: 'ancestry' | 'template'; entry: SourcedEntry }>()
  const [modding, setModding] = useState<{ list: HostList; id: string } | null>(null)
  const [newSkill, setNewSkill] = useState<string | null>(null)
  // The row just created by hand: its name field takes the focus.
  const [fresh, setFresh] = useState('')
  useEffect(() => {
    if (fresh) document.getElementById(`name-${fresh}`)?.focus()
  }, [fresh])
  /** Standard skills none of the character's books has. */
  const standardSkills = useMemo<SourcedEntry[]>(
    () =>
      SKILLS.filter((s) => !known.has(`skill:${s.id}`)).map((s) => ({
        id: s.id,
        key: `skill:${s.id}`,
        type: 'skill',
        name: { 'pt-BR': s.pt, en: s.en },
        fields: { attribute: s.attribute },
        source: '',
        sourceAbbrev: t.books.core,
      })),
    [known, t],
  )
  const nameOf = (key: string) =>
    resolveText(byKey.get(key)?.name, lang) || slugLabel(key.replace(/^[^:]+:(?:sw-)?/, ''), lang)
  const words = { ranks: t.ranks, or: t.ext.or }

  /** Structured requirements of an entry against this sheet. */
  const reqCheck = (e: SourcedEntry) => {
    const { unmet, ask } = checkRequirements(c, e)
    const say = (list: typeof unmet) =>
      list.map((r) => reqLabel(r, words, nameOf)).join(', ')
    const note = unmet.length
      ? `${t.ext.requires}: ${say(unmet)}`
      : ask.length
        ? `${t.ext.askTable}: ${say(ask)}`
        : undefined
    return { blocked: unmet.length > 0, note }
  }
  const d = derive(c)
  /** The same sheet with everything in use counted. */
  const active = equipped(c)
  const early = earlyAttributes(c.advances)
  useTraitSync(c)
  const find = useCallback((key: string) => byKey.get(key), [byKey])
  const skillEntries = useMemo(() => entries.filter((e) => e.type === 'skill'), [entries])
  const hasTemplates = useMemo(() => entries.some(isTemplate), [entries])
  const { builds, fittings } = useActiveRules()
  const characterItem = useCallback(
    (e: SourcedEntry) => !belongsToBuild(builds, e) && inEras(e, c.eras),
    [builds, c.eras],
  )

  const [notePage, setNotePage] = useState<string>()
  const patch = (p: Partial<Character>) => update(c.id, (x) => ({ ...x, ...p }))
  const add = <K extends ListKey>(key: K, row: Row<K>) =>
    update(c.id, (x) => ({ ...x, [key]: [...x[key], row] }))
  const edit = <K extends ListKey>(key: K, rowId: string, p: Partial<Row<K>>) =>
    update(c.id, (x) => ({
      ...x,
      [key]: x[key].map((r) => (r.id === rowId ? { ...r, ...p } : r)),
    }))
  const drop = (key: ListKey, rowId: string) =>
    update(c.id, (x) => ({
      ...x,
      [key]: (x[key] as { id: string }[]).filter((r) => r.id !== rowId),
    }))

  const pick = (e: SourcedEntry, grade?: Grade) => {
    const grades = gradesOf(e)
    if (!grade && grades.length > 1) return setGrading(e)
    if (needsBase(e)) return setBasing({ entry: e, grade: grade ?? grades[0] })
    addPicked(e, grade ?? grades[0])
  }

  const addPicked = (e: SourcedEntry, grade?: Grade, from?: SourcedEntry) => {
    const paid = graded(e, grade, lang)
    const name = resolveText(e.name, lang)
    switch (picking) {
      case 'ancestry':
        setPicking(null)
        // Nothing to bring and nothing to replace: no question to ask.
        if (toAncestryTraits(e, lang).length || c.abilities.some((a) => a.ancestral))
          return setImporting({ kind: 'ancestry', entry: e })
        update(c.id, (x) => setAncestry(x, e, skillEntries, lang))
        return
      case 'skills': {
        const skill = toSkill(e, lang)
        // A skill is on the sheet once, however it got there.
        if (
          c.skills.some((s) => s.key === skill.key || (skill.ref && s.ref === skill.ref))
        )
          return
        add('skills', skill)
        break
      }
      case 'abilities':
        update(c.id, (x) => addAncestryTrait(x, toTrait(e, lang), skillEntries, lang))
        break
      case 'edges':
        update(c.id, (x) =>
          applyArcaneBackground(addEdge(x, toTrait(e, lang)), e, skillEntries, lang),
        )
        break
      case 'hindrances':
        update(c.id, (x) => {
          const row = toHindrance(e, lang)
          const bennies = Math.max(0, x.play.bennies + (row.effects?.bennies ?? 0))
          return { ...x, hindrances: [...x.hindrances, row], play: { ...x.play, bennies } }
        })
        break
      case 'powers':
        add(
          'powers',
          toPower(e, lang, (key) => byKey.get(key)),
        )
        break
      case 'weapons':
        add('weapons', {
          ...(from ? rebased(e, toWeapon(from, lang), lang) : toWeapon(e, lang)),
          ...paid,
          ready: !c.weapons.some((w) => w.ready),
        })
        break
      case 'armor':
        add('armor', {
          ...(from ? rebased(e, toArmor(from, lang), lang) : toArmor(e, lang)),
          ...paid,
        })
        break
      case 'gear':
        add('gear', { ...toGear(e, lang), ...paid })
        break
      default:
        return
    }
    showToast(`${name} → ${c.name || tc.unnamed}`)
  }

  const pickedKeys = () => {
    if (!picking || picking === 'ancestry')
      return new Set(c.ancestry.key ? [c.ancestry.key] : [])
    return new Set(
      (c[picking] as { key?: string; ref?: string }[]).flatMap((r) =>
        [r.key, r.ref && `skill:${r.ref}`].filter((k): k is string => !!k),
      ),
    )
  }

  /** Something of the player's own, started from what they typed. */
  const createByHand = (name: string) => {
    const target = picking
    setPicking(null)
    if (!target) return
    if (target === 'skills') return setNewSkill(name)
    if (target === 'ancestry') {
      if (name) patch({ ancestry: { name } })
      return setFresh('ancestry')
    }
    const id = newId()
    const blank = { id, name }
    switch (target) {
      case 'hindrances':
        add('hindrances', { ...blank, severity: 'minor' })
        break
      case 'powers':
        add('powers', { ...blank, pp: '', range: '', duration: '', note: '' })
        break
      case 'weapons':
        add('weapons', {
          ...blank,
          damage: '',
          ap: '',
          range: '',
          rof: '',
          shots: 0,
          ammo: 0,
          minStr: '',
          weight: 0,
          parry: 0,
          ready: !c.weapons.some((w) => w.ready),
          skillId: '',
          note: '',
        })
        break
      case 'armor':
        add('armor', {
          ...blank,
          armor: 0,
          parry: 0,
          slot: 'torso',
          minStr: '',
          weight: 0,
          equipped: true,
          note: '',
        })
        break
      case 'gear':
        add('gear', { ...blank, qty: 1, weight: 0, note: '', equipped: true })
        break
      default:
        add(target, blank)
    }
    setFresh(id)
  }

  const unmetNote = (row: CharacterTrait) => {
    const entry = row.key ? byKey.get(row.key) : undefined
    const state = entry && reqCheck(entry)
    return state?.blocked ? state.note : undefined
  }

  const addButton = (target: Exclude<PickTarget, 'ancestry'>) => (
    <button onClick={() => setPicking(target)} className={BTN}>
      {tc.add}
    </button>
  )

  const modPanel = (list: HostList, item: Row<HostList>) => (
    <ModPanel
      list={list}
      item={item}
      entry={item.key ? byKey.get(item.key) : undefined}
      base={item.baseKey ? byKey.get(item.baseKey) : undefined}
      known={known}
      onAdd={() => setModding({ list, id: item.id })}
      onPatch={(p) => edit(list, item.id, p)}
    />
  )
  const modHost = modding && c[modding.list].find((x) => x.id === modding.id)

  const weightField = (value: number, onChange: (n: number) => void) =>
    c.trackLoad && (
      <Field label={`${tc.weight} (${c.weightUnit})`}>
        <NumInput value={value} min={0} step="any" onChange={onChange} />
      </Field>
    )

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Link to="/characters" className="text-sm hover:underline">
          <Icon name="left" /> {tc.title}
        </Link>
        <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold">{c.name || tc.unnamed}</h1>
        <button
          onClick={() => setConfiguring(true)}
          aria-label={tc.settings}
          title={tc.settings}
          className={`${BTN} !px-2.5 !py-1.5`}
        >
          <GearIcon className="h-5 w-5" />
        </button>
        <Link
          to={`/characters/${c.id}/export`}
          title={tc.paper.export}
          className={`${BTN} inline-flex items-center gap-1.5`}
        >
          <Icon name="download" className="h-4 w-4" />
          <span className="max-sm:sr-only">{tc.paper.export}</span>
        </Link>
        <Link to={`/characters/${c.id}/play`} className={BTN_PRIMARY}>
          {tc.play}
        </Link>
      </div>
      <SaveWarning failed={saveFailed} />
      <TabBar
        tabs={SHEET_TABS.map((key) => ({ key, label: tc.tabs[key], icon: SHEET_ICON[key] }))}
        current={tab}
        onChange={setTab}
      />

      {/* Only what is under the tabs scrolls; keyed so each tab starts at its top. */}
      <ScrollBox key={tab}>
      <div className={tab === 'notes' ? 'h-full' : 'space-y-4 pb-2'}>
      {tab === 'main' && (
        <>
      <Section title={tc.identity}>
        <div className="flex flex-col gap-4 sm:flex-row">
          <ImagePicker
            image={c.image}
            maxDim={PORTRAIT_DIM}
            className="shrink-0"
            onChange={(image) => patch({ image })}
          >
            <Portrait src={c.image} name={c.name} className="h-32 w-32" />
          </ImagePicker>
          <div className="grid min-w-0 flex-1 content-start gap-3 sm:grid-cols-2">
            <Field label={tc.name}>
              <input
                value={c.name}
                onChange={(e) => patch({ name: e.target.value })}
                className={`${INPUT} font-display !text-lg font-bold`}
              />
            </Field>
            <Field label={tc.concept}>
              <input
                value={c.concept}
                onChange={(e) => patch({ concept: e.target.value })}
                className={INPUT}
              />
              {hasTemplates && (
                <button
                  onClick={() => setTemplating(true)}
                  className="mt-1 block text-xs hover:underline"
                >
                  {t.ext.template}
                </button>
              )}
            </Field>
            <div>
              <Field label={tc.ancestry}>
                <input
                  id="name-ancestry"
                  onBlur={() => setFresh('')}
                  value={c.ancestry.name}
                  // Typing a different name breaks the link to the book entry.
                  onChange={(e) => patch({ ancestry: { name: e.target.value } })}
                  className={INPUT}
                />
              </Field>
              <div className="mt-1 flex gap-3 text-xs">
                <button
                  onClick={() => setPicking('ancestry')}
                  className="hover:underline"
                >
                  {tc.pick}
                </button>
                {c.ancestry.key && known.has(c.ancestry.key) && (
                  <EntryName name={tc.open} entryKey={c.ancestry.key} known={known} />
                )}
              </div>
              <OptionPicker
                lists={optionListsFor(c, c.ancestry, find, lang)}
                chosen={c.abilities.filter((a) => a.ancestral).map((a) => a.option ?? '')}
                rank={d.rank}
                onChoose={(o) =>
                  update(c.id, (x) =>
                    addAncestryTrait(
                      x,
                      {
                        id: newId(),
                        name: o.name,
                        note: o.text,
                        ancestral: true,
                        option: o.key,
                        effects: o.effects,
                      },
                      skillEntries,
                      lang,
                    ),
                  )
                }
              />
            </div>
            <Field label={tc.player}>
              <input
                value={c.player}
                onChange={(e) => patch({ player: e.target.value })}
                className={INPUT}
              />
            </Field>
          </div>
        </div>
      </Section>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4">
          <Section title={tc.attributes}>
            <ul className="space-y-1.5">
              {ATTRIBUTES.map((a) => (
                <li key={a} className="flex items-center gap-2">
                  <span className="mr-auto">
                    {tc.attr[a]}
                    {active.attributes[a] !== c.attributes[a] && (
                      <span className="ml-1 text-xs opacity-75" title={t.ext.equipmentPart}>
                        ({t.ext.withMods}: {stepLabel(active.attributes[a])})
                      </span>
                    )}
                  </span>
                  <DieStepper
                    label={tc.attr[a]}
                    step={c.attributes[a]}
                    onChange={(step) =>
                      patch({ attributes: { ...c.attributes, [a]: step } })
                    }
                  />
                </li>
              ))}
            </ul>
          </Section>
          <PointsPanel c={c} onBonus={(bonus) => patch({ bonus })} />
        </div>

        <Section title={tc.skills} actions={addButton('skills')}>
          <SkillList c={c} lang={uiLang} known={known} edit={edit} drop={drop} />
        </Section>

        <div className="space-y-4">
          <Section title={tc.derived}>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Stat label={tc.pace} value={d.pace} />
              <Stat label={tc.parry} value={d.parry} />
              <Stat
                label={tc.toughness}
                value={d.armor ? `${d.toughness} (${d.armor})` : d.toughness}
              />
            </div>
            <Field label={tc.running} className="mt-3 w-32">
              <select
                value={c.runningDie}
                onChange={(e) => patch({ runningDie: Number(e.target.value) })}
                className={SELECT}
              >
                {[4, 6, 8, 10, 12].map((n) => (
                  <option key={n} value={n}>
                    d{n}
                  </option>
                ))}
              </select>
              {active.runningDie !== c.runningDie && (
                <span className="text-xs opacity-75">
                  {t.ext.withMods}: d{active.runningDie}
                </span>
              )}
            </Field>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold">
                {tc.adjustments}
              </summary>
              <p className="my-1 text-xs opacity-70">{tc.adjustmentsHint}</p>
              <div className="grid grid-cols-2 gap-2">
                {MOD_KEYS.filter((k) => k !== 'load' || c.trackLoad).map((k) => (
                  <Field key={k} label={tc.mods[k]}>
                    <NumInput
                      value={c.mods[k]}
                      onChange={(n) => patch({ mods: { ...c.mods, [k]: n } })}
                    />
                  </Field>
                ))}
              </div>
            </details>
          </Section>

          <Section
            title={`${tc.advances}: ${t.ranks[d.rank]}`}
            actions={
              <button
                onClick={() => add('advances', { id: newId(), type: 'edge', note: '' })}
                className={BTN}
              >
                {tc.addAdvance}
              </button>
            }
          >
            <ol className="space-y-2">
              {c.advances.map((a, i) => (
                <li key={a.id}>
                  {/* A header wherever a new Rank begins. */}
                  {i % 4 === 0 && i <= 16 && (
                    <div className="text-xs font-semibold uppercase tracking-wide opacity-75">
                      {t.ranks[rankOf(i)]}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 shrink-0 text-right text-xs tabular-nums opacity-75">
                      {i + 1}
                    </span>
                    <select
                      value={a.type}
                      onChange={(e) =>
                        edit('advances', a.id, {
                          type: e.target.value as AdvanceType,
                        })
                      }
                      aria-label={`${tc.advances} ${i + 1}`}
                      className={`${SELECT} !w-32 shrink-0`}
                    >
                      {ADVANCE_TYPES.map((ty) => (
                        <option key={ty} value={ty}>
                          {tc.advanceTypes[ty]}
                        </option>
                      ))}
                    </select>
                    <input
                      value={a.note}
                      onChange={(e) => edit('advances', a.id, { note: e.target.value })}
                      placeholder={tc.advanceNote}
                      aria-label={tc.advanceNote}
                      className={INPUT}
                    />
                    <RemoveButton
                      onClick={() => drop('advances', a.id)}
                      name={`${tc.advances} ${i + 1}`}
                    />
                  </div>
                  {early.includes(i) && (
                    <p className="pl-7 text-xs text-red-700 dark:text-red-400">{t.turn.earlyAttribute}</p>
                  )}
                </li>
              ))}
            </ol>
          </Section>
        </div>
      </div>

        </>
      )}
      {tab === 'edges' && (
      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        <TraitSection
          title={tc.hindrances}
          rows={c.hindrances}
          known={known}
          actions={addButton('hindrances')}
          onEdit={(rid, p) => {
            const entry = p.severity && find(c.hindrances.find((h) => h.id === rid)?.key ?? '')
            // Minor and Major change different amounts.
            const effects = entry ? traitEffects(entry, p.severity) : undefined
            edit('hindrances', rid, effects ? { ...p, effects } : p)
          }}
          onDrop={(rid) => drop('hindrances', rid)}
          severity
          warn={unmetNote}
        />
        <TraitSection
          title={tc.edges}
          rows={c.edges}
          known={known}
          actions={addButton('edges')}
          onEdit={(rid, p) => edit('edges', rid, p)}
          onDrop={(rid) => update(c.id, (x) => dropEdge(x, rid))}
          warn={unmetNote}
          options={(row) => (
            <TraitOptions
              row={row}
              lists={optionListsFor(c, row, find, lang)}
              rank={d.rank}
              onChange={(options) => edit('edges', row.id, { options })}
            />
          )}
        />
        <TraitSection
          title={tc.abilities}
          rows={c.abilities}
          known={known}
          actions={addButton('abilities')}
          onEdit={(rid, p) => edit('abilities', rid, p)}
          onDrop={(rid) =>
            update(c.id, (x) => {
              const row = x.abilities.find((y) => y.id === rid)
              return row ? dropTrait(x, row) : x
            })
          }
          options={(row) =>
            row.choose ? (
              <select
                value={row.choose.from.find((n) => fold(n) === row.effects?.start?.[0]) ?? ''}
                aria-label={`${t.ext.chooseTrait} ${row.name}`}
                onChange={(e) =>
                  update(c.id, (x) => {
                    const now = x.abilities.find((y) => y.id === row.id)
                    return now ? chooseTrait(x, now, e.target.value, skillEntries, lang) : x
                  })
                }
                className={SELECT}
              >
                <option value="">{t.ext.chooseTrait}</option>
                {row.choose.from.map((n) => (
                  <option key={n} value={n}>
                    {n} d{row.choose?.die}
                  </option>
                ))}
              </select>
            ) : (
              <TraitOptions
                row={row}
                lists={optionListsFor(c, row, find, lang)}
                rank={d.rank}
                onChange={(options) => edit('abilities', row.id, { options })}
              />
            )
          }
        />
      </div>

      )}
      {tab === 'gear' && (
        <>
      <Section title={tc.weapons} actions={addButton('weapons')}>
        <Rows empty={c.weapons.length === 0}>
          {c.weapons.map((w, i) => {
            const now = active.weapons[i]
            const set = (p: Partial<typeof w>) => edit('weapons', w.id, p)
            return (
              <ItemRow
                key={w.id}
                rowId={w.id}
                name={w.name}
                entryKey={w.key}
                known={known}
                onName={(name) => set({ name })}
                onDrop={() => drop('weapons', w.id)}
                extra={
                  <Toggle
                    checked={w.ready}
                    onChange={(ready) => set({ ready })}
                    label={tc.ready}
                  />
                }
                warning={strengthGap(active, now.minStr) > 0 ? tc.weakFor : undefined}
                detail={gradeLine(w, t, uiLang)}
                footer={
                  <>
                    <PlayLine before={w} after={now} />
                    {!w.ancestral && modPanel('weapons', w)}
                  </>
                }
              >
                <Text
                  label={tc.damage}
                  value={w.damage}
                  onChange={(damage) => set({ damage })}
                />
                <Text label={tc.ap} value={w.ap} onChange={(ap) => set({ ap })} />
                <Text
                  label={tc.range}
                  value={w.range}
                  onChange={(range) => set({ range })}
                />
                <Text label={tc.rof} value={w.rof} onChange={(rof) => set({ rof })} />
                {c.trackAmmo && (
                  <Field label={tc.shots}>
                    <NumInput
                      value={w.shots}
                      min={0}
                      // Resizing the magazine loads it.
                      onChange={(shots) => set({ shots, ammo: magazine({ ...w, shots }) })}
                    />
                  </Field>
                )}
                <Text
                  label={tc.minStr}
                  value={w.minStr}
                  onChange={(minStr) => set({ minStr })}
                />
                <Field label={tc.parryBonus}>
                  <NumInput value={w.parry} onChange={(parry) => set({ parry })} />
                </Field>
                {weightField(w.weight, (weight) => set({ weight }))}
                <Field label={tc.attackSkill} className="col-span-2">
                  <select
                    value={c.skills.some((s) => s.id === w.skillId) ? w.skillId : ''}
                    onChange={(e) => set({ skillId: e.target.value })}
                    className={SELECT}
                  >
                    <option value="">{tc.auto}</option>
                    {c.skills.map((s) => (
                      <option key={s.id} value={s.id}>
                        {skillName(s, uiLang)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Text
                  label={tc.note}
                  value={w.note}
                  onChange={(note) => set({ note })}
                  className="col-span-2 sm:col-span-4"
                />
              </ItemRow>
            )
          })}
        </Rows>
      </Section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Section title={tc.armor} actions={addButton('armor')}>
          <Rows empty={c.armor.length === 0}>
            {c.armor.map((a, i) => {
              const now = active.armor[i]
              const set = (p: Partial<typeof a>) => edit('armor', a.id, p)
              return (
                <ItemRow
                  key={a.id}
                  rowId={a.id}
                  name={a.name}
                  entryKey={a.key}
                  known={known}
                  onName={(name) => set({ name })}
                  onDrop={() => drop('armor', a.id)}
                  extra={
                    <Toggle
                      checked={a.equipped}
                      onChange={(equipped) => set({ equipped })}
                      label={tc.equipped}
                    />
                  }
                  warning={strengthGap(active, now.minStr) > 0 ? tc.weakFor : undefined}
                  detail={gradeLine(a, t, uiLang)}
                  footer={
                    <>
                      <PlayLine before={a} after={now} />
                      {modPanel('armor', a)}
                    </>
                  }
                >
                  <Field label={tc.armorValue}>
                    <NumInput value={a.armor} onChange={(armor) => set({ armor })} />
                  </Field>
                  <Field label={tc.parryBonus}>
                    <NumInput value={a.parry} onChange={(parry) => set({ parry })} />
                  </Field>
                  <Field label={tc.slot} className="col-span-2">
                    <select
                      value={a.slot}
                      onChange={(e) => set({ slot: e.target.value as ArmorSlot })}
                      className={SELECT}
                    >
                      {ARMOR_SLOTS.map((s) => (
                        <option key={s} value={s}>
                          {tc.slots[s]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Text
                    label={tc.minStr}
                    value={a.minStr}
                    onChange={(minStr) => set({ minStr })}
                  />
                  {weightField(a.weight, (weight) => set({ weight }))}
                  <Text
                    label={tc.note}
                    value={a.note}
                    onChange={(note) => set({ note })}
                    className="col-span-2"
                  />
                </ItemRow>
              )
            })}
          </Rows>
        </Section>

        <Section title={tc.gear} actions={addButton('gear')}>
          <div className="mb-3 flex flex-wrap items-end gap-4">
            <Text
              label={c.currency.trim() || tc.gold}
              value={c.money}
              onChange={(money) => patch({ money })}
              className="w-40"
            />
            {c.rules.includes('wealth') && (
              <Field label={t.turn.wealth} className="w-32">
                <select
                  value={c.wealth}
                  onChange={(e) => patch({ wealth: Number(e.target.value) })}
                  className={SELECT}
                >
                  <option value={0}>{t.turn.broke}</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {stepLabel(n)}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {c.trackLoad && (
              <p
                className={`text-sm ${d.encumbered ? 'font-semibold text-red-700 dark:text-red-400' : ''}`}
              >
                {tc.load}: {d.load} / {d.loadLimit} {c.weightUnit}
                {d.encumbered && ` · ${tc.encumbered}`}
              </p>
            )}
          </div>
          <Rows empty={c.gear.length === 0}>
            {c.gear.map((g) => {
              const set = (p: Partial<typeof g>) => edit('gear', g.id, p)
              return (
                <ItemRow
                  key={g.id}
                  rowId={g.id}
                  name={g.name}
                  entryKey={g.key}
                  known={known}
                  onName={(name) => set({ name })}
                  onDrop={() => drop('gear', g.id)}
                  detail={gradeLine(g, t, uiLang)}
                  extra={
                    hasEffects(itemEffects(g)) && (
                      <Toggle
                        checked={g.equipped}
                        onChange={(equipped) => set({ equipped })}
                        label={t.ext.inUse}
                      />
                    )
                  }
                  footer={modPanel('gear', g)}
                >
                  <Field label={tc.qty}>
                    <NumInput value={g.qty} min={0} onChange={(qty) => set({ qty })} />
                  </Field>
                  {weightField(g.weight, (weight) => set({ weight }))}
                  <Text
                    label={tc.note}
                    value={g.note}
                    onChange={(note) => set({ note })}
                    className="col-span-2"
                  />
                </ItemRow>
              )
            })}
          </Rows>
        </Section>
      </div>

        </>
      )}
      {tab === 'powers' && (
      <Section title={tc.powers} actions={addButton('powers')}>
        <div className="mb-3 grid gap-3 sm:grid-cols-3">
          <Text
            label={tc.arcaneBackground}
            value={c.arcaneBackground}
            onChange={(arcaneBackground) => patch({ arcaneBackground })}
          />
          <Field label={tc.arcaneSkill}>
            <select
              value={
                c.skills.some((s) => s.id === c.arcaneSkillId) ? c.arcaneSkillId : ''
              }
              onChange={(e) => patch({ arcaneSkillId: e.target.value })}
              className={SELECT}
            >
              <option value="">—</option>
              {c.skills.map((s) => (
                <option key={s.id} value={s.id}>
                  {skillName(s, uiLang)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tc.maxPP}>
            <NumInput
              value={c.maxPP}
              min={0}
              onChange={(maxPP) =>
                update(c.id, (x) => ({
                  ...x,
                  maxPP,
                  play: { ...x.play, pp: equipped({ ...x, maxPP }).maxPP },
                }))
              }
            />
            {active.maxPP !== c.maxPP && (
              <span className="text-xs opacity-75">
                {t.ext.withMods}: {active.maxPP}
              </span>
            )}
          </Field>
        </div>
        <Rows empty={c.powers.length === 0}>
          {c.powers.map((p) => {
            const set = (x: Partial<typeof p>) => edit('powers', p.id, x)
            return (
              <ItemRow
                key={p.id}
                rowId={p.id}
                name={p.name}
                entryKey={p.key}
                known={known}
                onName={(name) => set({ name })}
                onDrop={() => drop('powers', p.id)}
              >
                <Text label={tc.pp} value={p.pp} onChange={(pp) => set({ pp })} />
                <Text
                  label={tc.range}
                  value={p.range}
                  onChange={(range) => set({ range })}
                />
                <Text
                  label={tc.duration}
                  value={p.duration}
                  onChange={(duration) => set({ duration })}
                  className="col-span-2"
                />
                {/* A power written by hand is renamed in place. */}
                {p.key && (
                  <Text
                    label={tc.powerAlias}
                    value={p.alias ?? ''}
                    onChange={(alias) => set({ alias })}
                    className="col-span-2 sm:col-span-4"
                  />
                )}
                <Field label={tc.trapping} className="col-span-2 sm:col-span-4">
                  <textarea
                    value={p.trapping ?? ''}
                    onChange={(e) => set({ trapping: e.target.value })}
                    rows={2}
                    className={`${INPUT} resize-y`}
                  />
                </Field>
                <Text
                  label={tc.note}
                  value={p.note}
                  onChange={(note) => set({ note })}
                  className="col-span-2 sm:col-span-4"
                />
              </ItemRow>
            )
          })}
        </Rows>
      </Section>

      )}
      {tab === 'companions' && (
      <CompanionList
        c={c}
        known={known}
        onChange={(fn) => update(c.id, (x) => ({ ...x, companions: fn(x.companions) }))}
      />

      )}
      {tab === 'notes' && (
      <div className="flex h-full flex-col gap-4 lg:flex-row">
        <Section title={tc.description} className="flex shrink-0 flex-col lg:flex-1">
          <div className="mb-3">
          <Gallery
            arts={c.arts}
            onChange={(fn) => update(c.id, (x) => ({ ...x, arts: fn(x.arts) }))}
          />
          </div>
          <textarea
            value={c.description}
            onChange={(e) => patch({ description: e.target.value })}
            aria-label={tc.description}
            className={`${INPUT} h-28 resize-none lg:h-auto lg:min-h-0 lg:flex-1`}
          />
        </Section>
        <Section title={tc.notes} className="flex min-h-[18rem] flex-1 flex-col">
          <Notebook
            pages={c.notebook}
            onChange={(fn) => update(c.id, (x) => ({ ...x, notebook: fn(x.notebook) }))}
            page={notePage}
            onPage={setNotePage}
            className="min-h-0 flex-1"
          />
        </Section>
      </div>
      )}
      </div>
      </ScrollBox>

      {picking && (
        <EntryPicker
          key={picking}
          title={`${tc.pick}: ${picking === 'ancestry' ? tc.ancestry : tc[picking]}`}
          onlyType={picking === 'abilities' ? undefined : PICK_TYPE[picking]}
          initialType="all"
          picked={pickedKeys()}
          filter={picking === 'abilities' ? isAbility : characterItem}
          extra={picking === 'skills' ? standardSkills : undefined}
          onCreate={createByHand}
          check={CHECKED.includes(picking) ? reqCheck : undefined}
          onPick={(e) => pick(e)}
          // Escape closes only the dialog on top.
          onClose={() => !grading && !basing && setPicking(null)}
        />
      )}
      {importing?.kind === 'ancestry' && (
        <AncestryDialog
          c={c}
          entry={importing.entry}
          skills={skillEntries}
          onApply={(fn) => update(c.id, fn)}
          onClose={() => setImporting(undefined)}
        />
      )}
      {importing?.kind === 'template' && (
        <TemplateDialog
          c={c}
          entry={importing.entry}
          entries={entries}
          onApply={(fn) => {
            update(c.id, fn)
            showToast(`${resolveText(importing.entry.name, lang)} → ${c.name || tc.unnamed}`)
          }}
          onClose={() => setImporting(undefined)}
        />
      )}
      {templating && (
        <EntryPicker
          title={t.ext.template}
          initialType="rule"
          onlyType="rule"
          filter={isTemplate}
          onPick={(e) => {
            setTemplating(false)
            setImporting({ kind: 'template', entry: e })
          }}
          onClose={() => setTemplating(false)}
        />
      )}
      {basing && (
        <EntryPicker
          title={`${resolveText(basing.entry.name, lang)}: ${t.ext.pickBase}`}
          onlyType={basing.entry.type}
          filter={(e) => characterItem(e) && fitsBase(fittings, basing.entry, e)}
          // Without a base its numbers are typed in.
          onCreate={() => {
            addPicked(basing.entry, basing.grade)
            setBasing(null)
          }}
          onPick={(from) => {
            addPicked(basing.entry, basing.grade, from)
            setBasing(null)
          }}
          onClose={() => setBasing(null)}
        />
      )}
      {modding && modHost && (
        <ModPicker
          c={c}
          list={modding.list}
          item={modHost}
          find={find}
          reqCheck={reqCheck}
          onInstall={(mod) =>
            edit(modding.list, modHost.id, { mods: [...(modHost.mods ?? []), mod] })
          }
          onClose={() => setModding(null)}
        />
      )}
      {newSkill !== null && (
        <Modal title={tc.newSkill} onClose={() => setNewSkill(null)}>
          <SkillForm
            initialName={newSkill}
            onAdd={(name, attribute) => {
              add('skills', { id: newId(), name, attribute, step: 1 })
              setNewSkill(null)
            }}
          />
        </Modal>
      )}
      {configuring && (
        <Modal title={tc.settings} onClose={() => setConfiguring(false)}>
          <SettingsFields value={{ ...c, books }} onChange={patch} />
        </Modal>
      )}
      {grading && (
        <GradeDialog
          entry={grading}
          onChoose={(grade) => {
            pick(grading, grade)
            setGrading(null)
          }}
          onClose={() => setGrading(null)}
        />
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="st-stat min-w-0 rounded bg-black/5 p-2 dark:bg-white/5">
      <div className="font-display text-xl font-bold tabular-nums">{value}</div>
      <div className="truncate text-xs opacity-70" title={label}>
        {label}
      </div>
    </div>
  )
}

function Text({
  label,
  value,
  onChange,
  className,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  className?: string
}) {
  return (
    <Field label={label} className={className}>
      <input value={value} onChange={(e) => onChange(e.target.value)} className={INPUT} />
    </Field>
  )
}

function Rows({ empty, children }: { empty: boolean; children: ReactNode }) {
  if (empty) return null
  return <ul className="divide-y divide-black/10 dark:divide-white/10">{children}</ul>
}

/** One piece of equipment or power: its name on top, its numbers below. */
function ItemRow({
  rowId,
  name,
  entryKey,
  known,
  onName,
  onDrop,
  extra,
  warning,
  detail,
  footer,
  children,
}: {
  rowId: string
  name: string
  entryKey?: string
  known: Set<string>
  onName: (name: string) => void
  onDrop: () => void
  extra?: ReactNode
  warning?: string
  detail?: string
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <li className="space-y-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-3">
        <NameCell
          rowId={rowId}
          name={name}
          entryKey={entryKey}
          known={known}
          onName={onName}
        />
        {detail && <span className="text-xs opacity-75">{detail}</span>}
        {warning && <span className="text-xs text-red-700 dark:text-red-400">{warning}</span>}
        <span className="ml-auto flex items-center gap-2">
          {extra}
          <RemoveButton onClick={onDrop} name={name} />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-[repeat(auto-fit,minmax(6rem,1fr))]">
        {children}
      </div>
      {footer}
    </li>
  )
}

/** Book items keep their name; anything added by hand is renamed in place. */
function NameCell({
  rowId,
  name,
  entryKey,
  known,
  onName,
}: {
  rowId: string
  name: string
  entryKey?: string
  known: Set<string>
  onName: (name: string) => void
}) {
  const { t } = useT()
  if (entryKey) return <EntryName name={name} entryKey={entryKey} known={known} />
  return (
    <input
      id={`name-${rowId}`}
      value={name}
      onChange={(e) => onName(e.target.value)}
      placeholder={t.characters.name}
      aria-label={t.characters.name}
      className={`${INPUT} !w-56 font-medium`}
    />
  )
}

function TraitSection({
  title,
  rows,
  known,
  actions,
  onEdit,
  onDrop,
  severity,
  warn,
  options,
}: {
  title: string
  rows: CharacterTrait[]
  known: Set<string>
  actions: ReactNode
  onEdit: (id: string, p: Partial<CharacterTrait>) => void
  onDrop: (id: string) => void
  severity?: boolean
  /** Problem to point out under a row. */
  warn?: (row: CharacterTrait) => string | undefined
  /** What a row lets the player choose. */
  options?: (row: CharacterTrait) => ReactNode
}) {
  const { t } = useT()
  const tc = t.characters
  return (
    <Section title={title} actions={actions}>
      <Rows empty={rows.length === 0}>
        {rows.map((r) => (
          <li key={r.id} className="space-y-1 py-2 first:pt-0 last:pb-0">
            <div className="flex items-center gap-2">
              <NameCell
                rowId={r.id}
                name={r.name}
                entryKey={r.key}
                known={known}
                onName={(name) => onEdit(r.id, { name })}
              />
              <span className="ml-auto flex shrink-0 items-center">
                {severity && (
                  <button
                    onClick={() =>
                      onEdit(r.id, {
                        severity: r.severity === 'major' ? 'minor' : 'major',
                      })
                    }
                    className="rounded-full border border-current px-2 py-0.5 text-xs opacity-80 hover:opacity-100"
                  >
                    {r.severity === 'major' ? tc.major : tc.minor}
                  </button>
                )}
                <RemoveButton onClick={() => onDrop(r.id)} name={r.name} />
              </span>
            </div>
            <input
              value={r.note ?? ''}
              onChange={(e) => onEdit(r.id, { note: e.target.value })}
              placeholder={tc.note}
              aria-label={`${tc.note}: ${r.name}`}
              className={INPUT}
            />
            {options?.(r)}
            {warn?.(r) && <p className="text-xs text-red-700 dark:text-red-400">{warn(r)}</p>}
          </li>
        ))}
      </Rows>
    </Section>
  )
}

function SkillList({
  c,
  lang,
  known,
  edit,
  drop,
}: {
  c: Character
  lang: string
  known: Set<string>
  edit: (key: 'skills', id: string, p: Partial<Row<'skills'>>) => void
  drop: (key: 'skills', id: string) => void
}) {
  const { t } = useT()
  const tc = t.characters
  const sorted = c.skills
    .map((s) => ({ s, name: skillName(s, lang) }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return (
    <ul className="space-y-1.5">
      {sorted.map(({ s, name }) => (
        <li key={s.id} className="flex items-center gap-1">
          <span className="mr-auto min-w-0">
            <span className="block truncate">
              <EntryName name={name} entryKey={s.key ?? `skill:${s.ref}`} known={known} />
            </span>
            <span className="block truncate text-xs opacity-75">
              {tc.attr[s.attribute]} · {skillCost(c, s)} pt
              {isCoreSkill(s) && ` · ${tc.coreSkill}`}
            </span>
            {c.rules.includes('specialization') && (
              <input
                value={s.specialty ?? ''}
                onChange={(e) => edit('skills', s.id, { specialty: e.target.value })}
                placeholder={t.turn.specialty}
                aria-label={`${t.turn.specialty}: ${name}`}
                className={`${INPUT} mt-0.5 !py-0.5 text-xs`}
              />
            )}
          </span>
          <DieStepper
            label={name}
            step={s.step}
            onChange={(step) => edit('skills', s.id, { step })}
          />
          <RemoveButton onClick={() => drop('skills', s.id)} name={name} />
        </li>
      ))}
    </ul>
  )
}

/** Name and attribute of a skill the books do not have. */
function SkillForm({
  initialName,
  onAdd,
}: {
  initialName: string
  onAdd: (name: string, attribute: Attribute) => void
}) {
  const { t } = useT()
  const tc = t.characters
  const [name, setName] = useState(initialName)
  const [attribute, setAttribute] = useState<Attribute>('smarts')
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) onAdd(name.trim(), attribute)
      }}
    >
      <Field label={tc.name} className="min-w-[10rem] flex-1">
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={INPUT}
        />
      </Field>
      <Field label={tc.linkedAttribute} className="w-36">
        <select
          value={attribute}
          onChange={(e) => setAttribute(e.target.value as Attribute)}
          className={SELECT}
        >
          {ATTRIBUTES.map((a) => (
            <option key={a} value={a}>
              {tc.attr[a]}
            </option>
          ))}
        </select>
      </Field>
      <button type="submit" disabled={!name.trim()} className={BTN_PRIMARY}>
        {tc.add}
      </button>
    </form>
  )
}

function PointsPanel({
  c,
  onBonus,
}: {
  c: Character
  onBonus: (bonus: Character['bonus']) => void
}) {
  const { t } = useT()
  const tc = t.characters
  const b = budget(c)
  const over = b.hindrances.used - b.hindrances.total
  const left =
    b.attributes.used < b.attributes.total ||
    b.skills.used < b.skills.total ||
    b.edges.used < b.edges.total ||
    over < 0
  const rows: [string, { used: number; total: number }][] = [
    [tc.attributes, b.attributes],
    [tc.skills, b.skills],
    [tc.edges, b.edges],
    [tc.hindrancePoints, b.hindrances],
  ]
  return (
    <Section title={tc.points}>
      <dl className="space-y-1 text-sm">
        {rows.map(([label, v]) => (
          <div key={label} className="flex justify-between gap-2">
            <dt>{label}</dt>
            <dd className="font-semibold tabular-nums">
              {v.used} / {v.total}
            </dd>
          </div>
        ))}
      </dl>
      <p
        role="status"
        className={`mt-2 text-sm font-semibold ${over > 0 ? 'text-red-700 dark:text-red-400' : ''}`}
      >
        {over > 0 ? `${tc.overspent} ${over}` : left ? tc.unspent : <><Icon name="check" /> {tc.balanced}</>}
      </p>
      <p className="mt-1 text-xs opacity-70">{tc.pointsHint}</p>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm font-semibold">
          {tc.bonusTitle}
        </summary>
        <div className="mt-1 grid grid-cols-3 gap-2">
          {(['attributes', 'skills', 'edges'] as const).map((k) => (
            <Field key={k} label={tc[k]}>
              <NumInput
                value={c.bonus[k]}
                onChange={(n) => onBonus({ ...c.bonus, [k]: n })}
              />
            </Field>
          ))}
        </div>
      </details>
    </Section>
  )
}
