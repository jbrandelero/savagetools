import {
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '@/components/Icon'
import { Link, useParams } from 'react-router-dom'
import { useCharacters } from '@/store/useCharacters'
import { BookScopeContext } from '@/hooks/bookScope'
import { useToast } from '@/store/useToast'
import { useActiveRules, useContentLang, useResolvedEntries, useT } from '@/hooks'
import {
  gearIcon,
  powerIcon,
  skillIcon,
  SLOT_ICON,
  TYPE_ICON,
  weaponIcon,
} from '@/lib/playIcons'
import { fold } from '@/lib/text'
import { newId } from '@/lib/id'
import { resolveText } from '@/lib/localized'
import { powerName, powerSkill, upgradesAt, type Upgrade } from '@/lib/powerExtras'
import {
  attackSkill,
  bulletsFor,
  catalogSkill,
  currentStats,
  derive,
  FATIGUE_LEVELS,
  firstNumber,
  isAwkward,
  isDistracted,
  isRanged,
  skillName,
  SKILLS,
  strengthGap,
  STUN_EFFECTS,
} from '@/lib/swade'
import {
  isShotgun,
  parseDamage,
  raiseSides,
  rollDamage,
  rollDie,
  rollTrait,
  shotgunDamage,
  signed,
  stepLabel,
  type ModPart,
} from '@/lib/dice'
import { ATTRIBUTE_NAMES, hasEffects, type ItemEffects, type Situational } from '@/lib/effects'
import { attributeRollNames, equipped, itemEffects, ON_WEAPON, rollBonus } from '@/lib/equipped'
import { matches } from '@/lib/rules'
import { diceOf, type Throw } from '@/lib/throws'
import { EntryWindowProvider } from '@/components/EntryWindows'
import { GameIcon, type IconName } from '@/components/GameIcon'
import { FullscreenIcon, JokerIcon, RenewIcon, SpellBookIcon } from '@/components/icons'
import { DiceTable } from '@/components/character/DiceTable'
import { outcome, RollCard, type Rolled } from '@/components/character/RollTray'
import {
  BTN,
  TabBar,
  BTN_PRIMARY,
  Field,
  INPUT,
  Pips,
  Boxes,
  Portrait,
  SaveWarning,
  Section,
  SELECT,
} from '@/components/character/ui'
import {
  PlusMinus,
  ConceptIcon,
  Explain,
  InfoLabel,
  ModifierPicker,
  StateTile,
  Stepper,
  useConcept,
  type Concept,
} from '@/components/character/playUi'
import {
  BookEntries,
  CardGrid,
  MiniCard,
  PlayCard,
  RollButton,
  type Fact,
  type Extra,
} from '@/components/character/PlayCard'
import { CompanionCards } from '@/components/character/Companions'
import { Gallery } from '@/components/character/Gallery'
import { Notebook } from '@/components/character/Notebook'
import { BookResults } from '@/components/character/PlayLookup'
import {
  costOf,
  EMPTY,
  type Picked,
  fromBuild,
  keyOf,
  SpellBook,
  useLabels,
} from '@/components/character/SpellBook'
import { modValue, usePowerMods } from '@/hooks/powerMods'
import { useLibrary, type PowerBuild } from '@/store/useLibrary'
import { PlayShell, useFullscreen } from '@/components/character/PlayShell'
import { useTraitSync } from '@/hooks/useTraitSync'
import { useMedia } from '@/hooks/useMedia'
import type { playEn } from '@/i18n/play'
import { RollSummary, useTurnSummary } from '@/components/character/turnUi'
import { ActionDialog, type PowerFoot } from '@/components/character/ActionDialog'
import { takePlan, turnDamage, turnParts, type RollKind, type Turn } from '@/lib/turn'
import { INJURIES, rollInjury } from '@/lib/injuries'
import { NotFound } from '@/pages/CharacterSheet'
import type { SourcedEntry } from '@/types/entry'
import {
  ATTRIBUTES,
  type Attribute,
  type Character,
  type CharacterArmor,
  type CharacterGear,
  type CharacterPower,
  type CharacterSkill,
  type CharacterTrait,
  type CharacterWeapon,
  type Companion,
  type Enhanced,
  type InjuryKind,
  type ItemMod,
  type PlayState,
  type TraitOption,
} from '@/types/character'

const LOG_SIZE = 20

/** Row id of the attack every character has. */
const UNARMED = 'unarmed'

/**
 * Play mode: the sheet turned into a console for a tablet on the table. It only
 * changes the character's `play` state and the use of what they carry (what is
 * in hand, worn, left); the build stays on the sheet.
 */
export function CharacterPlay() {
  const { id } = useParams()
  const c = useCharacters((s) => s.characters.find((x) => x.id === id))
  // The log outlives switching characters: one person may run several.
  const [log, setLog] = useState<Rolled[]>([])
  if (!c)
    return (
      <PlayShell>
        <div className="p-4">
          <NotFound />
        </div>
      </PlayShell>
    )
  return (
    <BookScopeContext.Provider value={c.books}>
      <EntryWindowProvider contextId={`play:${c.id}`}>
        <PlayShell>
          <Console key={c.id} c={c} log={log} setLog={setLog} />
        </PlayShell>
      </EntryWindowProvider>
    </BookScopeContext.Provider>
  )
}

function Console({
  c: sheet,
  log,
  setLog,
}: {
  c: Character
  log: Rolled[]
  setLog: React.Dispatch<React.SetStateAction<Rolled[]>>
}) {
  const { t, uiLang } = useT()
  const tc = t.characters
  const update = useCharacters((s) => s.update)
  const saveFailed = useCharacters((s) => s.saveFailed)
  const showToast = useToast((s) => s.show)
  const entries = useResolvedEntries()
  const byKey = useMemo(() => new Map(entries.map((e) => [e.key, e])), [entries])
  const fullscreen = useFullscreen()
  const sideStatus = useMedia('(min-width: 768px)')
  const sideRolls = useMedia('(min-width: 1024px)')
  /** The middle holds more than one column. */
  const roomy = useMedia('(min-width: 1280px)')
  const [tab, setTab] = useState<Tab>('traits')
  /** Open at a power's row id, or at the first one ('all'). */
  const [spellBook, setSpellBook] = useState<string>()
  const [query, setQuery] = useState('')
  /** The search results are in sight. */
  const [looking, setLooking] = useState(false)
  const searchBox = useRef<HTMLDivElement>(null)
  const [acting, setActing] = useState(false)
  /** The preset shown in place of each power, by the power's row id. */
  const [presets, setPresets] = useState<Record<string, Picked>>({})
  /** The power chosen in the Action dialog. */
  const [castId, setCastId] = useState<string>()
  const [notePage, setNotePage] = useState<string>()
  const concept = useConcept()
  const turnSummary = useTurnSummary()
  const lookup = fold(useDeferredValue(query))
  const [modifier, setModifier] = useState(0)
  const [target, setTarget] = useState(4)
  /** On the 3D table, and the log entry waiting for it. */
  const [thrown, setThrown] = useState<Throw>()
  const [hidden, setHidden] = useState<string>()
  /** The result tapped away, on screens where it is a toast. */
  const [dismissed, setDismissed] = useState<string>()
  /** Situational effects the player says are true right now. */
  const [holding, setHolding] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!looking) return
    const away = (e: globalThis.PointerEvent) => {
      // Info cards pulled from the results are drawn elsewhere.
      if (!(e.target instanceof Element) || e.target.closest('[data-info-card]')) return
      if (!searchBox.current?.contains(e.target)) setLooking(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [looking])

  useTraitSync(sheet)

  // Reads go through what is in use; `update` always gets the plain sheet.
  const c = equipped(sheet)
  const d = derive(c)
  const now = currentStats(c, d)
  const name = c.name || tc.unnamed

  const lang = useContentLang()
  const { trackers } = useActiveRules()
  const shownTrackers = trackers.filter(
    (tr) =>
      !tr.when ||
      [c.ancestry.key, ...[...c.edges, ...c.hindrances, ...c.powers].map((r) => r.key)].some(
        (key) => {
          const e = key ? byKey.get(key) : undefined
          return e && tr.when?.some((s) => matches(e, s))
        },
      ),
  )

  const situations: Situation[] = [
    ...c.situational.map((s) => ({ s, from: '' })),
    ...c.weapons.flatMap((w) =>
      (w.effects?.situational ?? [])
        .filter((s) => ON_WEAPON.includes(s.stat))
        .map((s) => ({ s, from: w.id })),
    ),
  ].map((x, i, all) => {
    const idOf = (y: typeof x) =>
      [y.from, y.s.source, y.s.stat, y.s.trait, y.s.add, resolveText(y.s.text, 'en')].join('|')
    // The same thing twice counts twice, each on its own.
    const nth = all.slice(0, i).filter((y) => idOf(y) === idOf(x)).length
    return { ...x, id: `${idOf(x)}|${nth}` }
  })
  /** Parts of a roll from the situations ticked. */
  const situationParts = (applies: (s: Situational) => boolean, weapon = ''): ModPart[] =>
    situations
      .filter((x) => holding.has(x.id) && (!x.from || x.from === weapon) && applies(x.s))
      .map((x) => ({
        label: [x.s.source, resolveText(x.s.text, lang)].filter(Boolean).join(': '),
        value: x.s.add,
      }))

  const play = (p: Partial<PlayState>) => update(c.id, (x) => ({ ...x, play: { ...x.play, ...p } }))

  const patchRow = <K extends 'weapons' | 'armor' | 'gear'>(
    list: K,
    rowId: string,
    p: Partial<Character[K][number]>,
  ) =>
    update(c.id, (x) => ({
      ...x,
      [list]: x[list].map((row) => (row.id === rowId ? { ...row, ...p } : row)),
    }))

  const tt = t.turn
  const { turn } = c.play
  const turnLabels = { ...tt.lists, ...tt.toggles }
  const conviction = c.play.convicted ? 6 : 0
  const setTurn = (next: Turn) =>
    play({
      turn: next,
      // A Wild Attack leaves the character open.
      ...(next.wild &&
        !turn.wild && { states: [...new Set([...c.play.states, 'vulnerable'])] }),
    })
  /** Everything weighing on a Trait roll right now. */
  const partsFor = (opts: {
    attribute: Attribute
    skillRef?: string
    /** The skill rolled; without one, the attribute itself is. */
    skill?: CharacterSkill
    kind?: RollKind
  }): ModPart[] => {
    const names = opts.skill
      ? [opts.skill.name, skillName(opts.skill, 'pt-BR'), skillName(opts.skill, 'en')]
      : opts.skillRef
        ? []
        : attributeRollNames(opts.attribute)
    const wounds = 0 - Math.max(0, Math.min(3, c.play.wounds) - c.mods.ignoreWounds)
    const agile = opts.attribute === 'agility'
    return [
      { label: tc.part.wounds, value: wounds },
      { label: tc.part.fatigue, value: 0 - c.play.fatigue },
      { label: tc.part.distracted, value: isDistracted(c) ? -2 : 0 },
      {
        label: tc.part.prone,
        value: opts.skillRef === 'fighting' && c.play.states.includes('prone') ? -2 : 0,
      },
      { label: tc.part.load, value: agile && d.encumbered ? -2 : 0 },
      { label: tc.part.armor, value: agile ? d.armorPenalty : 0 },
      { label: t.ext.equipmentPart, value: rollBonus(c, names) },
      ...situationParts(
        (s) =>
          s.stat === 'any-roll' ||
          (s.stat === 'roll' && names.some((n) => fold(n) === s.trait)),
      ),
      ...turnParts(turn, { sight: opts.skillRef === 'notice', ...opts.kind }, turnLabels),
      { label: tc.part.manual, value: modifier },
    ]
  }

  /** The sum of those, to show beside the die. */
  const weight = (parts: ModPart[]) => {
    const sum = parts.reduce((n, x) => n + x.value, 0)
    return sum ? signed(sum) : ''
  }

  const push = (entry: Omit<Rolled, 'id' | 'who' | 'characterId'>) => {
    const id = newId()
    setLog((l) => [{ id, who: name, characterId: c.id, ...entry }, ...l].slice(0, LOG_SIZE))
    setHidden(id)
    setThrown({ id: newId(), dice: diceOf(entry.roll) })
  }

  const spendBenny = () => {
    play({ bennies: c.play.bennies - 1 })
    setHidden(undefined)
    setThrown({ id: newId(), dice: [], coin: true })
  }

  const trait = (
    label: string,
    step: number,
    parts: ModPart[],
    extra: Partial<Rolled> & { count?: number } = {},
  ) => {
    const { count, ...rest } = extra
    const again = () => rollTrait(step, c.wildCard, parts, tc.part.die, count, conviction)
    push({ label, roll: again(), target, again, ...rest })
  }

  const rollAttribute = (a: Attribute, extra?: Partial<Rolled>, kind?: RollKind, more: ModPart[] = []) =>
    trait(tc.attr[a], c.attributes[a], [...partsFor({ attribute: a, kind }), ...more], extra)

  const attackParts = (w: CharacterWeapon, shots: number): ModPart[] => {
    const { skill, ref } = attackSkill(c, w)
    const attribute = skill?.attribute ?? catalogSkill(ref)?.attribute ?? 'agility'
    return [
      ...partsFor({
        attribute,
        skillRef: ref,
        skill,
        kind: { attack: isRanged(w) ? 'ranged' : 'melee', sight: true },
      }),
      { label: tt.offHand, value: isAwkward(c, w) ? -2 : 0 },
      { label: tt.shotgun, value: isShotgun(w.damage) ? 2 : 0 },
      { label: w.name, value: w.effects?.attack ?? 0 },
      ...situationParts((s) => s.stat === 'attack', w.id),
      { label: tc.part.recoil, value: shots > 1 ? -2 : 0 },
      // Only ranged weapons lose accuracy; melee damage is capped instead.
      {
        label: tc.part.weapon,
        value: ref === 'shooting' ? 0 - strengthGap(c, w.minStr) : 0,
      },
    ]
  }

  /** Takes the shots off the magazine; false when there are not enough. */
  const spendShots = (w: CharacterWeapon, shots: number, times = 1): boolean => {
    const bullets =
      c.trackAmmo && w.shots > 0 ? (turn.burst && shots === 1 && times === 1 ? 3 : bulletsFor(shots) * times) : 0
    if (bullets > w.ammo) {
      showToast(tc.noAmmo)
      return false
    }
    if (bullets)
      update(c.id, (x) => ({
        ...x,
        weapons: x.weapons.map((y) => (y.id === w.id ? { ...y, ammo: y.ammo - bullets } : y)),
      }))
    return true
  }

  const attack = (
    w: CharacterWeapon,
    shots: number,
    parts = attackParts(w, shots),
  ) => {
    if (!spendShots(w, shots)) return false
    if (!c.rollDice) return true
    const { skill } = attackSkill(c, w)
    trait(
      `${tc.attack}: ${w.name}`,
      skill?.step ?? 0,
      parts,
      // The Parry of a foe is for the Game Master to compare.
      { count: shots, target: isRanged(w) && !turn.closeQuarters ? 4 : undefined },
    )
    return true
  }

  /** One die for the whole template, and three times the bullets. */
  const suppress = (w: CharacterWeapon, parts: ModPart[]) => {
    const rof = Math.min(6, Math.max(1, Math.trunc(firstNumber(w.rof)) || 1))
    if (!spendShots(w, rof, 3)) return false
    const { skill } = attackSkill(c, w)
    if (c.rollDice)
      trait(`${t.action.name.suppress}: ${w.name}`, skill?.step ?? 0, parts, { target: 4 })
    return true
  }

  /** What the damage of a weapon rolls right now, and what a raise does to it. */
  const damageOf = (w: CharacterWeapon) => {
    const formula = parseDamage(shotgunDamage(w.damage, turn.range ?? 0), c.attributes.strength)
    if (!formula) return undefined
    const more = [
      ...situationParts((s) => s.stat === 'damage', w.id),
      ...turnDamage(turn, !isRanged(w), turnLabels),
    ]
    return {
      more,
      formula: { ...formula, flat: more.reduce((n, x) => n + x.value, formula.flat) },
      better: {
        raiseDie: (w.effects?.raiseDie ?? 0) + (isRanged(w) ? 0 : c.meleeRaiseDie),
        raiseDamage: w.effects?.raiseDamage,
        extraDie: conviction,
      },
    }
  }
  const damageDice = (w: CharacterWeapon) => {
    const d = damageOf(w)
    if (!d) return undefined
    const { formula, better } = d
    const plus = (n?: number) => (n ? signed(n) : '')
    const write = (sides: number[], flat: number) =>
      [...new Set(sides)]
        .map((x) => {
          const n = sides.filter((y) => y === x).length
          return `${n > 1 ? n : ''}d${x}`
        })
        .join('+') + plus(flat)
    const always = [...formula.dice, ...(better.extraDie ? [better.extraDie] : [])]
    const more = raiseSides(better.raiseDie)
    return {
      base: write(always, formula.flat),
      raised: write([...always, more], formula.flat + (better.raiseDamage ?? 0)),
      raise: `+d${more}${plus(better.raiseDamage)}`,
    }
  }

  const damage = (w: CharacterWeapon, raise: boolean) => {
    const found = damageOf(w)
    if (!found) return
    const { more, formula, better } = found
    const again = () => rollDamage(formula, raise, better)
    push({
      label: `${tc.damage}: ${w.name}${raise ? ` ${tc.withRaise}` : ''}`,
      detail: more.map((x) => `${signed(x.value)} ${x.label}`).join(' · ') || undefined,
      roll: again(),
      again,
      target,
      ap: w.ap,
    })
  }

  const noPoints = c.rules.includes('noPowerPoints')

  /** The power as something to maintain; nothing for an instant one. */
  const lasting = (p: CharacterPower): Partial<PlayState> => {
    const text = p.duration.trim()
    if (!text || /^(inst|perm|esp|spec|—|-)/i.test(text)) return {}
    const m = text.match(/^(\d+)(?!\s*(?:min|h|d))/i)
    const rounds = m ? Number(m[1]) : 0
    return {
      active: [
        ...c.play.active,
        { id: newId(), name: powerName(p), rounds, text: rounds ? '' : text },
      ],
    }
  }

  const powerShort = (cost: number) => (noPoints ? 0 : Math.max(0, cost - c.play.pp))
  const powerParts = (p: CharacterPower, cost: number): ModPart[] => {
    const arcane = powerSkill(c, p)
    if (!arcane) return []
    return [
      ...partsFor({
        attribute: arcane.attribute,
        skillRef: arcane.ref,
        skill: arcane,
        kind: { sight: true },
      }),
      ...situationParts((s) => s.stat === 'powerRoll'),
      { label: tt.reduced, value: 0 - powerShort(cost) },
      { label: tt.noPP, value: noPoints ? 0 - Math.ceil(cost / 2) : 0 },
      { label: tt.maintained, value: noPoints ? 0 - c.play.active.length : 0 },
    ]
  }

  const activate = (p: CharacterPower, cost: number, detail?: string) => {
    const short = powerShort(cost)
    const paid = noPoints ? 0 : cost - short
    if (!c.rollDice) {
      play({ pp: c.play.pp - paid, ...lasting(p) })
      return showToast(noPoints ? powerName(p) : `${powerName(p)}: ${paid} ${tc.ppSpent}`)
    }
    const arcane = powerSkill(c, p)
    if (!arcane) return
    trait(
      `${powerName(p)} (${skillName(arcane, uiLang)})`,
      arcane.step,
      powerParts(p, cost),
      { target: 4, power: { row: p, cost: paid, paid: false, short: short > 0, noPoints }, detail },
    )
  }

  const run = () => {
    const die = rollDie(c.runningDie)
    // Running dice do not ace.
    const face = die.faces[0]
    const slowed = d.encumbered ? -2 : 0
    push({
      label: `${tc.runRoll}: ${tc.pace} ${now.pace}`,
      roll: {
        kind: 'damage',
        dice: [{ sides: c.runningDie, faces: [face], total: face }],
        flat: now.pace + slowed,
        total: Math.max(1, now.pace + face + slowed),
      },
      target,
    })
  }

  // A result stays out of sight until its dice stop.
  const shownLog = log.filter((r) => r.id !== hidden)
  const latest = log[0]?.characterId === c.id && log[0].id !== hidden ? log[0] : undefined
  const patchLatest = (p: Partial<Rolled>) =>
    setLog((l) => (l.length ? [{ ...l[0], ...p }, ...l.slice(1)] : l))

  const reroll = () => {
    if (!latest?.again || c.play.bennies < 1) return
    const next = latest.again()
    play({ bennies: c.play.bennies - 1 })
    setHidden(latest.id)
    setDismissed(undefined)
    setThrown({ id: newId(), dice: diceOf(next) })
    // The best total stands; a new Critical Failure ends the attempt.
    const lucky = latest.roll.kind === 'trait' && latest.roll.critical
    const better =
      lucky || (next.kind === 'trait' && next.critical) || next.total > latest.roll.total
    patchLatest({ roll: better ? next : latest.roll, rerolled: true, lucky })
  }

  const payPower = () => {
    if (!latest?.power || latest.roll.kind !== 'trait') return
    const { failed, backlash } = outcome(latest)
    const { row, noPoints } = latest.power
    const cost = noPoints ? 0 : failed ? 1 : latest.power.cost
    const fatigue = c.play.fatigue + (backlash ? 1 : 0)
    play({
      ...(!failed && lasting(row)),
      // Backlash ends every power; without points, so does any failure.
      ...((backlash || (failed && noPoints)) && { active: [] }),
      ...(failed && noPoints && { shaken: true }),
      pp: Math.max(0, c.play.pp - cost),
      fatigue: Math.min(FATIGUE_LEVELS, fatigue),
      incapacitated: c.play.incapacitated || fatigue > FATIGUE_LEVELS,
    })
    patchLatest({ power: { ...latest.power, paid: true } })
  }

  const toggleState = (state: string) => {
    const on = c.play.states.includes(state)
    if (on) return play({ states: c.play.states.filter((s) => s !== state) })
    const added = state === 'stunned' ? [state, ...STUN_EFFECTS] : [state]
    play({ states: [...new Set([...c.play.states, ...added])] })
  }

  const card = (r: Rolled, i: number, onDismiss?: () => void) => (
    <RollCard
      key={r.id}
      r={r}
      latest={i === 0 && r === latest}
      bennies={c.play.bennies}
      onReroll={reroll}
      onPay={payPower}
      dumbLuck={c.rules.includes('dumbLuck')}
      onDismiss={onDismiss}
    />
  )

  const situationList = (
    <Situations
      list={situations}
      holding={holding}
      rolls={c.rollDice}
      onToggle={(id) =>
        setHolding((h) => {
          const next = new Set(h)
          if (!next.delete(id)) next.add(id)
          return next
        })
      }
    />
  )

  const declared = turnSummary(turn)
  const rollSettings = (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {declared && (
        <button
          onClick={() => {
            setActing(true)
            setLooking(false)
          }}
          title={t.action.title}
          className="mb-1 w-full truncate rounded border border-brass bg-brass/10 px-2 text-left text-xs lg:whitespace-normal lg:py-1"
        >
          {declared}
        </button>
      )}
      {situationList}
      <ModifierPicker
        label={tc.modifier}
        value={modifier}
        onChange={setModifier}
        stacked={sideRolls}
        className={sideRolls ? 'w-full' : 'flex-1 basis-72'}
      />
      <Stepper
        label={tc.target}
        concept="target"
        value={target}
        min={1}
        onChange={setTarget}
        inline={!sideRolls}
        className={sideRolls ? 'min-w-[9.5rem] flex-1' : 'flex-1 basis-52'}
      />
    </div>
  )

  const skills = c.skills
    .map((s) => ({ s, label: skillName(s, uiLang) }))
    .sort((a, b) => a.label.localeCompare(b.label))

  const recharge = () => {
    const full = <T extends Enhanced>(rows: T[]) =>
      rows.map((x) => (x.charges ? { ...x, charges: { ...x.charges, left: x.charges.max } } : x))
    update(c.id, (x) => ({
      ...x,
      weapons: full(x.weapons),
      armor: full(x.armor),
      gear: full(x.gear),
    }))
  }

  /** Lasting injuries leave with the last Wound, unless they are permanent. */
  const setWounds = (wounds: number) => {
    const worse = wounds > c.play.wounds && c.rules.includes('grittyDamage') && c.rollDice
    play({
      wounds,
      ...(!wounds && { injuries: c.play.injuries.filter((i) => i.permanent) }),
    })
    if (worse) sufferInjury({ wounds })
  }
  const sufferInjury = (also: Partial<PlayState> = {}) => {
    const { faces, injury } = rollInjury()
    play({ ...also, injuries: [...c.play.injuries, injury] })
    push({
      label: `${tt.injury}: ${tt.injuries[injury.kind]}`,
      detail: tt.injuryEffects[injury.kind],
      roll: {
        kind: 'damage',
        dice: faces.map((f) => ({ sides: 6, faces: [f], total: f })),
        flat: 0,
        total: faces[0] + faces[1],
      },
      target,
    })
  }

  const status = (
    <Section title={tc.status} scroll>
      <div className="space-y-3">
        <Track
          label={tc.wounds}
          kind="wound"
          value={c.play.wounds}
          max={d.maxWounds}
          onChange={setWounds}
        />
        <Track
          label={tc.fatigue}
          kind="fatigue"
          value={c.play.fatigue}
          max={FATIGUE_LEVELS}
          onChange={(fatigue) => play({ fatigue })}
        />
        <Counter
          label={tc.bennies}
          concept="bennies"
          value={c.play.bennies}
          onChange={(bennies) => (bennies < c.play.bennies ? spendBenny() : play({ bennies }))}
          minus={tc.spendBenny}
          plus={tc.gainBenny}
        />
        {(c.maxPP > 0 || c.powers.length > 0) && (
          <Counter
            label={tc.powerPoints}
            concept="powerPoints"
            value={c.play.pp}
            max={c.maxPP}
            onChange={(pp) => play({ pp })}
          />
        )}
        <Counter
          label={tc.conviction}
          concept="conviction"
          value={c.play.conviction}
          onChange={(conviction) =>
            play({ conviction, ...(conviction < c.play.conviction && { convicted: true }) })
          }
        />
        {shownTrackers.map((tr) => {
          const label = resolveText(tr.name, lang)
          const rule = tr.rule && byKey.has(tr.rule) ? tr.rule : undefined
          const min = tr.min ?? 0
          const about = { title: label, icon: 'rule-book' as const, keys: [rule] }
          return (
            <Explain key={tr.id} about={about} className="flex items-center">
              {(open) => (
                <>
                  <InfoLabel onClick={open} className="text-sm">
                    {label}
                  </InfoLabel>
                  <span className="ml-auto">
                    <PlusMinus
                      label={label}
                      value={Math.min(tr.max, Math.max(min, c.play.trackers[tr.id] ?? min))}
                      min={min}
                      max={tr.max}
                      onChange={(n) => play({ trackers: { ...c.play.trackers, [tr.id]: n } })}
                    />
                  </span>
                </>
              )}
            </Explain>
          )
        })}
        <div className="grid grid-cols-2 gap-2">
          <StateTile
            concept="shaken"
            title={t.combat.shaken}
            on={c.play.shaken}
            onClick={() => play({ shaken: !c.play.shaken })}
          />
          <StateTile
            concept="incapacitated"
            title={t.combat.incapacitated}
            on={c.play.incapacitated}
            onClick={() => play({ incapacitated: !c.play.incapacitated })}
          />
          {(Object.keys(t.combat.states) as (keyof typeof t.combat.states)[]).map((state) => (
            <StateTile
              key={state}
              concept={state}
              title={t.combat.states[state]}
              on={c.play.states.includes(state)}
              onClass="border-brass bg-brass font-semibold text-on-brass"
              onClick={() => toggleState(state)}
            />
          ))}
        </div>
        {[...c.weapons, ...c.armor, ...c.gear].some((x) => x.charges) && (
          <button onClick={recharge} className={`${BTN} w-full`}>
            {t.ext.newDay}
          </button>
        )}
      </div>
    </Section>
  )

  const skillCard = ({ s, label }: (typeof skills)[number]) => {
    const parts = partsFor({ attribute: s.attribute, skillRef: s.ref, skill: s })
    return (
      <PlayCard
        key={s.id}
        narrow
        title={label}
        badge={tc.attr[s.attribute]}
        note={c.rules.includes('specialization') && s.specialty ? `${tt.specialty}: ${s.specialty}` : undefined}
        keys={[s.key, s.ref && `skill:${s.ref}`]}
        icon={skillIcon(s)}
        text={s.ref && t.play.skills[s.ref]}
      >
        <RollButton
          die={stepLabel(s.step)}
          modifier={weight(parts)}
          label={`${t.play.roll}: ${label}`}
          onClick={c.rollDice ? () => trait(label, s.step, parts) : undefined}
        />
      </PlayCard>
    )
  }

  const unskilled = partsFor({ attribute: 'smarts', skillRef: 'unskilled' })
  const traits = (
    <>
      <Section title={tc.attributes}>
        <div className="grid grid-cols-5 gap-1 sm:gap-2">
          {ATTRIBUTES.map((a) => (
            <MiniCard key={a} {...concept(a, tc.attr[a])}>
              <RollButton
                small
                die={stepLabel(c.attributes[a])}
                modifier={weight(partsFor({ attribute: a }))}
                label={`${t.play.roll}: ${tc.attr[a]}`}
                onClick={c.rollDice ? () => rollAttribute(a) : undefined}
              />
            </MiniCard>
          ))}
        </div>
      </Section>
      <Section title={tc.skills} scroll>
        <CardGrid>
          {skills.map(skillCard)}
          <PlayCard
            narrow
            title={tc.unskilled}
            icon="dice-twenty-faces-one"
            text={t.play.about.unskilled}
          >
            <RollButton
              die="d4−2"
              modifier={weight(unskilled)}
              label={`${t.play.roll}: ${tc.unskilled}`}
              onClick={c.rollDice ? () => trait(tc.unskilled, 0, unskilled) : undefined}
            />
          </PlayCard>
          <PlayCard
            narrow
            title={tc.runRoll}
            icon="sprint"
            text={t.play.about.run}
          >
            <RollButton
              die={`${now.pace}+d${c.runningDie}`}
              label={`${t.play.roll}: ${tc.runRoll}`}
              onClick={c.rollDice ? run : undefined}
            />
          </PlayCard>
          {c.fly > 0 && (
            <PlayCard
              narrow
              title={t.ext.fly}
              icon="sprint"
              text={t.ext.flyText}
              facts={[[tc.pace, signed(c.fly)]]}
            />
          )}
        </CardGrid>
      </Section>
    </>
  )

  const weaponCard = (w: CharacterWeapon) => {
    const { skill, ref } = attackSkill(c, w)
    return (
      <WeaponCard
        key={w.id}
        c={c}
        w={w}
        skill={`${skill ? skillName(skill, uiLang) : skillName({ ref, name: '' }, uiLang)} ${
          skill ? stepLabel(skill.step) : 'd4−2'
        }${c.rollDice ? '' : ` ${weight(attackParts(w, 1))}`}`.trim()}
        onAttack={(shots) => attack(w, shots)}
        onDamage={(raise) => damage(w, raise)}
        onPatch={(x) => patchRow('weapons', w.id, x)}
      />
    )
  }

  /** Bare hands: Strength alone, always there. */
  const unarmed: CharacterWeapon = {
    id: UNARMED,
    name: tt.unarmed,
    damage: uiLang === 'pt-BR' ? 'For' : 'Str',
    ap: '',
    range: '',
    rof: '',
    shots: 0,
    ammo: 0,
    minStr: '',
    weight: 0,
    parry: 0,
    ready: false,
    skillId: '',
    note: '',
  }

  const combat = (
    <Section
      title={tc.weapons}
      scroll
      actions={
        <button
          onClick={() => setActing(true)}
          aria-haspopup="dialog"
          className={`${BTN_PRIMARY} flex items-center gap-2 px-5 text-base`}
        >
          <GameIcon name="sword-clash" className="h-6 w-6" />
          {t.action.title}
          {turn.plan?.at !== undefined && (
            <span className="text-sm font-normal tabular-nums">
              {turn.plan.at + 1}/{turn.plan.queue.length}
            </span>
          )}
        </button>
      }
    >
      <CardGrid wide>
        {c.weapons.map(weaponCard)}
        {!c.weapons.some((w) => w.ancestral) && weaponCard(unarmed)}
      </CardGrid>
    </Section>
  )

  /** Its range, or its text, asks for a touch. */
  const byTouch = (p: CharacterPower): boolean => {
    const entry = p.key ? byKey.get(p.key) : undefined
    const text = entry ? resolveText(entry.description ?? entry.summary, lang) : ''
    return /\b(toque|touch)\b/i.test(p.range) || /ataque de toque|touch attack/i.test(`${p.note} ${text}`)
  }

  const powerCard = (p: CharacterPower, foot?: PowerFoot) => (
    <PowerCard
      key={p.id}
      preset={presets[p.id]}
      onPreset={(id) => setPresets((x) => ({ ...x, [p.id]: id }))}
      p={p}
      pp={noPoints ? Infinity : c.play.pp}
      skill={powerSkill(c, p)}
      upgrades={upgradesAt(p.key ? byKey.get(p.key) : undefined, d.rank)}
      onActivate={(cost, detail) => {
        activate(p, cost, detail)
        foot?.onUse()
      }}
      foot={foot}
      parts={(cost) => powerParts(p, cost)}
      onBook={() => setSpellBook(p.id)}
    />
  )

  /** Powers still going, with what to do about them. */
  const activePowers: Effect[] = c.play.active.map((a) => ({
    id: a.id,
    label: a.name,
    concept: 'active' as const,
    text: a.rounds ? tt.lasts(a.rounds) : a.text,
    acts: [
      !noPoints && {
        label: tt.maintain,
        disabled: c.play.pp < 1,
        onClick: () => play({ pp: c.play.pp - 1 }),
      },
      {
        label: tt.end,
        onClick: () => play({ active: c.play.active.filter((x) => x.id !== a.id) }),
      },
    ],
  }))

  const powers = (
    <Section
      scroll
      title={tc.powers}
      actions={
        <>
          {!noPoints && c.play.pp < c.maxPP && (
            <>
              <button
                onClick={() => play({ pp: Math.min(c.maxPP, c.play.pp + 5) })}
                disabled={c.play.active.length > 0}
                className={BTN}
              >
                {tt.rest}
              </button>
              <button
                onClick={() =>
                  play({
                    pp: Math.min(c.maxPP, c.play.pp + 5),
                    bennies: c.play.bennies - 1,
                  })
                }
                disabled={c.play.bennies < 1}
                className={BTN}
              >
                {tt.bennyPP}
              </button>
            </>
          )}
          <button
            onClick={() => setSpellBook('all')}
            aria-haspopup="dialog"
            className={`${BTN_PRIMARY} flex items-center gap-2`}
          >
            <SpellBookIcon className="h-6 w-6" />
            {t.play.book.title}
          </button>
        </>
      }
    >
      {activePowers.length > 0 && (
        <ul
          aria-label={t.play.activePowers}
          className="mb-3 divide-y divide-black/10 rounded border border-brass bg-brass/10 px-3 text-sm dark:divide-white/10"
        >
          {activePowers.map((e) => (
            <EffectRow key={e.id} e={e} />
          ))}
        </ul>
      )}
      <CardGrid wide>{c.powers.map((p) => powerCard(p))}</CardGrid>
    </Section>
  )

  const abilities: CharacterTrait[] = c.ancestry.name
    ? [{ id: 'ancestry', key: c.ancestry.key, name: c.ancestry.name }, ...c.abilities]
    : c.abilities

  const traitCard = (r: CharacterTrait) => (
    <PlayCard
      icon={
        r.id === 'ancestry'
          ? 'family-tree'
          : c.edges.includes(r)
            ? 'medal'
            : r.severity
              ? 'crossed-chains'
              : 'dna2'
      }
      key={r.id}
      title={r.name}
      badge={r.severity && tc[r.severity]}
      keys={[r.key]}
      note={r.note}
      extras={extrasOf(r)}
    />
  )
  const groupsOfTraits = (
    [
      [tc.edges, c.edges],
      [tc.hindrances, c.hindrances],
      [tc.abilities, abilities],
    ] as [string, CharacterTrait[]][]
  ).filter(([, rows]) => rows.length)

  const edges = groupsOfTraits.length ? (
    <Boxes
      wide={roomy}
      groups={groupsOfTraits.map(([title, rows]) => [
        title,
        <CardGrid>{rows.map(traitCard)}</CardGrid>,
      ])}
    />
  ) : (
    <p className="text-sm opacity-70">{t.play.nothing}</p>
  )

  const armorCard = (a: CharacterArmor) => (
    <PlayCard
      key={a.id}
      title={a.name}
      icon={SLOT_ICON[a.slot]}
      inPlay={a.equipped}
      keys={[a.key]}
      note={a.note}
      extras={extrasOf(a)}
      facts={[
        [tc.armorValue, a.armor !== 0 && signed(a.armor)],
        [tc.parryBonus, a.parry !== 0 && signed(a.parry)],
        [tc.slot, tc.slots[a.slot]],
        [tc.minStr, a.minStr],
        propertyFact(a.effects, byKey, lang, t.ext.properties),
      ]}
    >
      <Charges item={a} onChange={(charges) => patchRow('armor', a.id, { charges })} />
      <OnOff
        on={a.equipped}
        label={tc.equipped}
        item={a.name}
        onChange={(equipped) => patchRow('armor', a.id, { equipped })}
      />
    </PlayCard>
  )
  const gearCard = (g: CharacterGear) => (
    <PlayCard
      key={g.id}
      title={g.name}
      keys={[g.key]}
      icon={gearIcon(g.name)}
      note={g.note}
      extras={extrasOf(g)}
    >
      <Charges item={g} onChange={(charges) => patchRow('gear', g.id, { charges })} />
      {hasEffects(itemEffects(g)) && (
        <OnOff
          on={g.equipped}
          label={t.ext.inUse}
          item={g.name}
          onChange={(equipped) => patchRow('gear', g.id, { equipped })}
        />
      )}
      <PlusMinus
        label={`${tc.qty}: ${g.name}`}
        value={g.qty}
        onChange={(qty) => patchRow('gear', g.id, { qty })}
      />
    </PlayCard>
  )

  const wealth = (
    <CardGrid>
      <PlayCard narrow title={tt.wealth} keys={['rule:wealth']} icon="token">
        <RollButton
          die={c.wealth ? stepLabel(c.wealth) : tt.broke}
          label={`${t.play.roll}: ${tt.wealth}`}
          onClick={
            c.rollDice && c.wealth
              ? () => trait(tt.wealth, c.wealth, [{ label: tc.part.manual, value: modifier }])
              : undefined
          }
        />
        <span className="flex justify-center gap-1">
          {[-1, 1].map((n) => (
            <button
              key={n}
              onClick={() => update(c.id, (x) => ({ ...x, wealth: x.wealth + n }))}
              disabled={n < 0 ? c.wealth < 1 : c.wealth > 5}
              aria-label={`${tt.wealth} ${signed(n)}`}
              className={`${BTN} w-11 text-lg`}
            >
              {n < 0 ? '−' : '+'}
            </button>
          ))}
        </span>
      </PlayCard>
    </CardGrid>
  )
  const pockets: [string, ReactNode][] = [
    ...(c.armor.length
      ? [[tc.armor, <CardGrid>{c.armor.map(armorCard)}</CardGrid>] as [string, ReactNode]]
      : []),
    ...(c.gear.length
      ? [[tc.gear, <CardGrid>{c.gear.map(gearCard)}</CardGrid>] as [string, ReactNode]]
      : []),
    ...(c.money || c.rules.includes('wealth')
      ? [
          [
            c.currency.trim() || tc.gold,
            <>
              {c.money && <strong>{c.money}</strong>}
              {c.rules.includes('wealth') && wealth}
            </>,
          ] as [string, ReactNode],
        ]
      : []),
  ]
  const gear = pockets.length ? (
    <Boxes wide={roomy} groups={pockets} />
  ) : (
    <p className="text-sm opacity-70">{t.play.nothing}</p>
  )

  const setCompanions = (fn: (list: Companion[]) => Companion[]) =>
    update(c.id, (x) => ({ ...x, companions: fn(x.companions) }))
  const companionCards = (only?: (name: string, note: string) => boolean) => (
    <CompanionCards
      c={c}
      only={only}
      onChange={setCompanions}
      onRoll={
        c.rollDice
          ? (label, die, wildCard, parts) => {
              const again = () =>
                rollTrait(
                  (die.sides - 2) / 2,
                  wildCard,
                  [{ label: tc.part.die, value: die.mod }, ...parts, { label: tc.part.manual, value: modifier }],
                  tc.part.die,
                )
              push({ label, roll: again(), target, again })
            }
          : undefined
      }
    />
  )

  const notes = (
    <Section title={tc.notes} className={FILL}>
      <div className="mb-3 shrink-0">
        <Gallery
          arts={c.arts}
          onChange={(fn) => update(c.id, (x) => ({ ...x, arts: fn(x.arts) }))}
        />
      </div>
      <Notebook
        pages={c.notebook}
        onChange={(fn) => update(c.id, (x) => ({ ...x, notebook: fn(x.notebook) }))}
        page={notePage}
        onPage={setNotePage}
        className="flex-1"
      />
    </Section>
  )

  /** A Trait rolled to get out of something: a free action, or not. */
  const recover = (label: string, a: Attribute, free = true, more?: ModPart[]): Act | false =>
    c.rollDice && {
      label,
      onClick: () => rollAttribute(a, { label, target: 4 }, { free }, more),
    }
  const athletics = c.skills.find((s) => s.ref === 'athletics')
  const breakFree: (Act | false)[] = [
    c.rollDice && {
      label: tt.recover.free,
      onClick: () =>
        trait(
          tt.recover.free,
          athletics?.step ?? 0,
          partsFor({ attribute: 'agility', skillRef: 'athletics', skill: athletics }),
          { target: 4 },
        ),
    },
    recover(tt.recover.freeStrength, 'strength', false, [
      { label: tt.recover.freeStrength, value: -2 },
    ]),
  ]
  const stateActs: Partial<Record<string, (Act | false)[]>> = {
    stunned: [recover(tt.recover.stunned, 'vigor')],
    bleeding: [recover(tt.recover.bleeding, 'vigor')],
    entangled: breakFree,
    bound: breakFree,
  }
  const addInjury = (
    <select
      value=""
      aria-label={tt.addInjury}
      onChange={(e) =>
        play({
          injuries: [
            ...c.play.injuries,
            { id: newId(), kind: e.target.value as InjuryKind, permanent: false },
          ],
        })
      }
      className={`${SELECT} !w-auto`}
    >
      <option value="">{tt.addInjury}</option>
      {INJURIES.map((k) => (
        <option key={k} value={k}>
          {tt.injuries[k]}
        </option>
      ))}
    </select>
  )

  /** Everything weighing on the character, spelled out, with the way out of it. */
  const effects: Effect[] = [
    ...(c.play.incapacitated
      ? [
          {
            label: t.combat.incapacitated,
            concept: 'incapacitated' as const,
            acts: [
              recover(tt.recover.incapacitated, 'vigor'),
              c.rollDice && { label: tt.rollInjury, onClick: () => sufferInjury() },
            ],
            more: addInjury,
          },
        ]
      : []),
    ...(c.play.shaken
      ? [
          {
            label: t.combat.shaken,
            concept: 'shaken' as const,
            acts: [
              recover(tt.recover.shaken, 'spirit'),
              {
                label: tc.unshake,
                disabled: c.play.bennies < 1,
                onClick: () => play({ shaken: false, bennies: c.play.bennies - 1 }),
              },
            ],
          },
        ]
      : []),
    ...(Object.keys(t.combat.states) as (keyof typeof t.combat.states)[])
      .filter((state) => c.play.states.includes(state))
      .map((state) => ({
        label: t.combat.states[state],
        concept: state as Concept,
        acts: stateActs[state],
      })),
    ...(c.play.wounds > 0
      ? [
          {
            label: `${tc.wounds}: ${c.play.wounds}`,
            concept: 'wounds' as const,
            acts: [
              recover(
                c.rules.includes('fastHealing') ? tt.recover.healFast : tt.recover.heal,
                'vigor',
              ),
            ],
          },
        ]
      : []),
    ...(c.play.fatigue > 0
      ? [{ label: `${tc.fatigue}: ${c.play.fatigue}`, concept: 'fatigue' as const }]
      : []),
    ...c.play.injuries.map((i) => ({
      id: i.id,
      label: `${tt.injury}: ${tt.injuries[i.kind]}`,
      concept: 'injury' as const,
      text: tt.injuryEffects[i.kind],
      acts: [
        {
          label: tt.permanent,
          on: i.permanent,
          onClick: () =>
            play({
              injuries: c.play.injuries.map((x) =>
                x.id === i.id ? { ...x, permanent: !x.permanent } : x,
              ),
            }),
        },
        {
          label: tt.healed,
          onClick: () => play({ injuries: c.play.injuries.filter((x) => x.id !== i.id) }),
        },
      ],
    })),
    ...(c.play.convicted
      ? [
          {
            label: tt.conviction,
            concept: 'conviction' as const,
            text: '+d6',
            acts: [{ label: tt.end, onClick: () => play({ convicted: false }) }],
          },
        ]
      : []),
    // With no Powers tab to list them, they stay here.
    ...(c.powers.length ? [] : activePowers),
  ]

  const found = (...texts: (string | undefined)[]) =>
    texts.some((text) => text && fold(text).includes(lookup))
  /** What the character has that answers the search, ready to use from there. */
  const search = () => {
    const mine = {
      skills: skills.filter(({ s, label }) => found(label, s.name)),
      weapons: c.weapons.filter((w) => found(w.name, w.note)),
      powers: c.powers.filter((p) => found(p.name, p.alias, p.trapping, p.note)),
      traits: [...c.edges, ...c.hindrances, ...abilities].filter((r) => found(r.name, r.note)),
      armor: c.armor.filter((a) => found(a.name)),
      gear: c.gear.filter((g) => found(g.name, g.note)),
      companions: c.companions.filter((x) => found(x.name, x.alias, x.note)),
    }
    const keys = Object.values(mine).flatMap((rows) =>
      rows.flatMap((x) => {
        const row = 's' in x ? x.s : x
        if ('alias' in row && 'kind' in row) return [row.ref]
        return [row.key, 'ref' in row && row.ref ? `skill:${row.ref}` : undefined]
      }),
    )
    const pages = c.notebook.filter((p) => found(p.title, p.text))
    return (
      <>
        {pages.length > 0 && (
          <Section title={t.play.inNotes}>
            <div className="flex flex-wrap gap-2">
              {pages.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setNotePage(p.id)
                    setTab('notes')
                    setLooking(false)
                  }}
                  className={BTN}
                >
                  {p.title.trim() || `${tc.notebook.page} ${c.notebook.indexOf(p) + 1}`}
                </button>
              ))}
            </div>
          </Section>
        )}
        {Object.values(mine).some((rows) => rows.length > 0) && (
          <Section title={t.play.onSheet}>
            <CardGrid>
              {mine.skills.map(skillCard)}
              {mine.traits.map(traitCard)}
              {mine.armor.map(armorCard)}
              {mine.gear.map(gearCard)}
            </CardGrid>
            {mine.weapons.length + mine.powers.length > 0 && (
              <div className="mt-2.5">
                <CardGrid wide>
                  {mine.weapons.map(weaponCard)}
                  {mine.powers.map((p) => powerCard(p))}
                </CardGrid>
              </div>
            )}
            {mine.companions.length > 0 && (
              <div className="mt-2.5">
                {companionCards((names, note) => found(names, note))}
              </div>
            )}
          </Section>
        )}
        <BookResults query={lookup} skip={new Set(keys.filter((k): k is string => !!k))} />
      </>
    )
  }

  const history = (
    <div
      aria-live="polite"
      className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain"
    >
      {shownLog.length === 0 ? (
        <p className="text-sm opacity-70">{tc.rollsEmpty}</p>
      ) : (
        shownLog.map((r, i) => card(r, i))
      )}
    </div>
  )
  const clearLog = shownLog.length > 0 && (
    <button onClick={() => setLog([])} className={BTN}>
      {tc.clearRolls}
    </button>
  )

  const tabs = {
    ...(!sideStatus && { status }),
    traits,
    combat,
    ...(c.powers.length > 0 && { powers }),
    edges,
    gear,
    ...(c.companions.length > 0 && {
      companions: (
        <Section title={t.companions.title} scroll>
          {companionCards()}
        </Section>
      ),
    }),
    notes,
    ...(!sideRolls && c.rollDice && {
      rolls: (
        <Section title={tc.rolls} actions={clearLog} className={FILL}>
          {history}
        </Section>
      ),
    }),
  } as Partial<Record<Tab, ReactNode>>
  // The chosen tab may become a column when the tablet turns.
  const current = tabs[tab] ? tab : 'traits'

  const stats: [Concept, string, ReactNode, boolean][] = [
    ['bennies', tc.bennies, <Chips n={c.play.bennies} />, false],
    ['pace', tc.pace, now.pace, now.pace !== d.pace],
    ['parry', tc.parry, now.parry, now.parry !== d.parry],
    ['toughness', tc.toughness, d.armor ? `${d.toughness} (${d.armor})` : d.toughness, false],
  ]

  return (
    <BookEntries.Provider value={byKey}>
      <header className="st-panel relative flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-black/10 px-3 py-2 dark:border-white/10">
        <Link
          to={`/characters/${c.id}`}
          aria-label={t.play.back}
          title={t.play.back}
          className={`${BTN} flex w-11 items-center justify-center text-lg`}
        >
          <Icon name="left" />
        </Link>
        <Portrait src={c.image} name={name} className="h-11 w-11" />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 font-display text-xl font-bold leading-tight">
            <span className="truncate">{name}</span>
            {c.wildCard && <JokerIcon className="h-5 w-5 shrink-0 text-brass" />}
          </h1>
          <p className="truncate text-sm opacity-70">
            {[t.ranks[d.rank], c.ancestry.name, c.concept].filter(Boolean).join(' · ')}
          </p>
        </div>
        <Effects list={effects} />
        <button
          onClick={() => {
            play({ bennies: d.maxBennies })
            showToast(tc.newSessionDone)
          }}
          aria-label={tc.newSession}
          title={`${tc.newSession}: ${tc.newSessionHint}`}
          className={`${BTN} flex w-11 items-center justify-center sm:order-last`}
        >
          <RenewIcon className="h-5 w-5" />
        </button>
        {fullscreen.canToggle && (
          <button
            onClick={fullscreen.toggle}
            aria-label={fullscreen.on ? t.play.exitFullscreen : t.play.fullscreen}
            title={fullscreen.on ? t.play.exitFullscreen : t.play.fullscreen}
            aria-pressed={fullscreen.on}
            className={`${BTN} flex w-11 items-center justify-center sm:order-last`}
          >
            <FullscreenIcon className="h-5 w-5" />
          </button>
        )}
        <div className="flex w-full gap-1 sm:w-auto sm:gap-2">
          {stats.map(([key, label, value, changed]) => (
            <Explain
              key={key}
              about={concept(key, label)}
              className="st-stat flex flex-1 rounded border border-black/10 dark:border-white/10"
            >
              {(open) => (
                <InfoLabel
                  onClick={open}
                  className="flex flex-1 items-center justify-center gap-1.5 px-1 sm:px-2.5"
                >
                  {key !== 'bennies' && (
                    <ConceptIcon
                      concept={key}
                      className="h-6 w-6 text-blood max-sm:hidden dark:text-brass"
                    />
                  )}
                  <span className="flex min-w-0 flex-col py-0.5 text-center">
                    <strong
                      className={`whitespace-nowrap font-display text-xl leading-tight tabular-nums ${
                        changed ? 'text-red-700 dark:text-red-400' : ''
                      }`}
                    >
                      {value}
                    </strong>
                    <span className="truncate text-[11px] opacity-70 sm:text-xs">{label}</span>
                  </span>
                </InfoLabel>
              )}
            </Explain>
          ))}
        </div>
        <div ref={searchBox} className="relative z-40 order-last w-full lg:order-none lg:w-56 xl:w-80">
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setLooking(true)
            }}
            onFocus={() => setLooking(true)}
            onKeyDown={(e) => e.key === 'Escape' && setLooking(false)}
            placeholder={t.play.lookup}
            aria-label={t.play.lookup}
            aria-expanded={looking && !!lookup}
            className={`${INPUT} !pr-11 !text-base`}
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label={t.play.clearLookup}
              className="absolute right-0 top-0 w-11 opacity-70 hover:opacity-100"
            >
              <Icon name="close" />
            </button>
          )}
          {looking && lookup && (
            <div
              // Rolling from here clears the way for the dice.
              onClick={(e) =>
                e.target instanceof Element &&
                e.target.closest('[data-play]') &&
                setLooking(false)
              }
              className="st-panel absolute right-0 top-full mt-1 flex max-h-[70dvh] w-full flex-col gap-3 overflow-y-auto overscroll-contain rounded border border-black/20 bg-parchment p-2 shadow-2xl lg:w-[46rem] dark:border-white/20 dark:bg-night [&>*]:shrink-0"
            >
              {search()}
            </div>
          )}
        </div>
      </header>

      {saveFailed && (
        <div className="shrink-0 p-2">
          <SaveWarning failed />
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {sideStatus && <div className={`${PANE} w-[21.5rem] shrink-0`}>{status}</div>}
        <main className="st-main flex min-w-0 flex-1 flex-col">
          <TabBar
            tabs={(Object.keys(tabs) as Tab[]).map((key) => ({
              key,
              label:
                key === 'powers' && activePowers.length
                  ? `${t.play.tabs[key]} (${activePowers.length})`
                  : t.play.tabs[key],
              icon: TAB_ICON[key],
            }))}
            current={current}
            onChange={setTab}
          />
          {/* Keyed so each tab starts at its top. */}
          <div
            key={current}
            role="tabpanel"
            className={`${PANE} min-h-0 flex-1`}
          >
            {!c.rollDice && situations.length > 0 && (
              <div className="max-h-[30dvh] overflow-y-auto overscroll-contain">{situationList}</div>
            )}
            {tabs[current]}
          </div>
        </main>
        {sideRolls && c.rollDice && (
          <div className={`${PANE} w-[18rem] shrink-0`}>
            <Section title={tc.rolls} actions={clearLog} className={FILL}>
              <div className="mb-3 max-h-[45dvh] shrink-0 overflow-y-auto">{rollSettings}</div>
              {history}
            </Section>
          </div>
        )}
      </div>

      {/* Upright tablets and phones: the dice stay in reach at the bottom. */}
      {!sideRolls && c.rollDice && (
        <div className="relative shrink-0">
          <div
            aria-live="polite"
            className="absolute inset-x-2 bottom-full z-30 mx-auto mb-2 max-w-md empty:hidden"
          >
            {latest &&
              latest.id !== dismissed &&
              current !== 'rolls' &&
              card(latest, 0, () => setDismissed(latest.id))}
          </div>
          <div className="st-panel max-h-[45dvh] overflow-y-auto border-t border-black/15 px-3 py-1.5 dark:border-white/15 dark:bg-raised">
            {rollSettings}
          </div>
        </div>
      )}

      {acting && (
        <ActionDialog
          c={c}
          turn={turn}
          onTurn={setTurn}
          onStart={() => setTurn(takePlan(turn))}
          target={target}
          onTarget={setTarget}
          weapons={[...c.weapons, unarmed]}
          skills={skills}
          partsFor={partsFor}
          attackParts={attackParts}
          onAttack={attack}
          onRun={run}
          pace={String(now.pace)}
          onState={(state, on) => {
            if (state === 'shaken') play({ shaken: on })
            else if (c.play.states.includes(state) !== on) toggleState(state)
          }}
          onSuppress={suppress}
          onDamage={damage}
          damageDice={damageDice}
          onTrait={(label, step, parts, against) => trait(label, step, parts, { target: against })}
          onWeapon={(id, p) => patchRow('weapons', id, p)}
          power={powerCard}
          powerId={castId}
          onPower={setCastId}
          byTouch={byTouch}
          manual={
            <ModifierPicker
              label={tc.modifier}
              value={modifier}
              onChange={setModifier}
              className="rounded border border-black/15 px-2 py-1.5 sm:max-w-md dark:border-white/15"
            />
          }
          extras={situationList}
          latest={latest}
          card={(r) => card(r, 0)}
          onClose={() => setActing(false)}
        />
      )}
      {spellBook && (
        <SpellBook
          c={c}
          rank={d.rank}
          initialPower={spellBook === 'all' ? undefined : spellBook}
          onClose={() => setSpellBook(undefined)}
          initial={presets[spellBook]}
          choosing={acting}
          onCast={(p, cost, detail, picked) => {
            if (acting) {
              setPresets((x) => ({ ...x, [p.id]: picked }))
              setCastId(p.id)
            } else activate(p, cost, detail)
            // Back to the console, where the roll and its payment are.
            setSpellBook(undefined)
          }}
        />
      )}
      <DiceTable what={thrown} skin={c.diceSkin} onLanded={() => setHidden(undefined)} />
    </BookEntries.Provider>
  )
}

const TAB_ICON: Record<Tab, IconName> = {
  status: 'person',
  traits: 'skills',
  combat: 'crossed-swords',
  powers: TYPE_ICON.power,
  edges: 'medal',
  gear: 'backpack',
  companions: 'chess-knight',
  notes: 'notebook',
  rolls: 'rolling-dices',
}

/** Something in effect, and beside it what to do about it. */
function EffectRow({ e }: { e: Effect }) {
  const { t } = useT()
  const acts = (e.acts ?? []).filter((x): x is Act => !!x)
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2 leading-snug">
      <div className="flex min-w-0 flex-1 basis-44 gap-2">
        <ConceptIcon concept={e.concept} className="mt-0.5 h-4 w-4" />
        <p className="min-w-0">
          <strong>{e.label}</strong> — {e.text || t.play.about[e.concept]}
        </p>
      </div>
      {(acts.length > 0 || e.more) && (
        <div className="flex flex-wrap gap-1.5">
          {acts.map((x) => (
            <button
              key={x.label}
              onClick={x.onClick}
              disabled={x.disabled}
              aria-pressed={x.on}
              className={`${BTN} min-h-9 ${x.on ? '!border-brass !bg-brass text-on-brass' : ''}`}
            >
              {x.label}
            </button>
          ))}
          {e.more}
        </div>
      )}
    </li>
  )
}

const EFFECTS_WIDTH = 448

/** What weighs on the character: a count on the header, spelled out at a tap. */
function Effects({ list }: { list: Effect[] }) {
  const { t } = useT()
  /** Where the panel starts, once open. */
  const [left, setLeft] = useState<number>()
  const open = left !== undefined
  const box = useRef<HTMLDivElement>(null)
  const close = () => setLeft(undefined)
  const show = (e: ReactMouseEvent<HTMLElement>) =>
    setLeft(
      Math.max(
        8,
        Math.min(e.currentTarget.getBoundingClientRect().left, window.innerWidth - EFFECTS_WIDTH - 8),
      ),
    )
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !box.current?.contains(e.target)) close()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    // The panel hangs from the header, which spans the screen.
    <div ref={box} className="z-50">
      <button
        onClick={open ? close : show}
        aria-expanded={open}
        aria-label={`${t.play.effects}: ${list.length}`}
        title={t.play.effects}
        className={`${BTN} relative flex w-11 items-center justify-center ${
          list.length ? '!border-brass bg-brass/15' : ''
        }`}
      >
        <GameIcon name="magic-swirl" className={`h-6 w-6 ${list.length ? '' : 'opacity-60'}`} />
        {list.length > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-blood px-1 text-xs font-bold tabular-nums text-on-accent">
            {list.length}
          </span>
        )}
      </button>
      {open && (
        <section
          aria-label={t.play.effects}
          style={{ left, width: EFFECTS_WIDTH }}
          className="st-panel absolute top-full mt-1 flex max-h-[60dvh] max-w-[calc(100vw-1rem)] flex-col rounded border border-black/20 bg-parchment text-sm shadow-2xl dark:border-white/20 dark:bg-night"
        >
          <h2 className="shrink-0 px-3 pb-1 pt-2 font-display font-bold text-blood dark:text-brass">
            {t.play.effects}
          </h2>
          {list.length === 0 ? (
            <p className="px-3 pb-3 opacity-75">{t.play.noEffects}</p>
          ) : (
            <ul className="min-h-0 divide-y divide-black/10 overflow-y-auto overscroll-contain px-3 pb-1 dark:divide-white/10">
              {list.map((e) => (
                <EffectRow key={e.id ?? e.concept} e={e} />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

/** A column that scrolls, whose last box reaches the bottom of the screen. */
const PANE =
  'flex flex-col gap-3 overflow-y-auto overscroll-contain p-3 [&>*]:shrink-0 [&>.st-card:last-of-type]:grow'
/** A box as tall as its column: what is inside scrolls, not the box. */
const FILL = 'flex min-h-[7rem] flex-1 flex-col !shrink'

type Tab = keyof typeof playEn.tabs

/** Something to do about an effect. */
interface Act {
  label: string
  onClick: () => void
  disabled?: boolean
  /** For something switched on and off. */
  on?: boolean
}

interface Effect {
  id?: string
  label: string
  concept: Concept
  /** Instead of the reminder of the rule. */
  text?: string
  acts?: (Act | false)[]
  more?: ReactNode
}

/** Wounds or Fatigue. */
function Track(props: {
  label: string
  value: number
  max: number
  onChange: (n: number) => void
  kind: 'wound' | 'fatigue'
}) {
  const concept = props.kind === 'wound' ? 'wounds' : 'fatigue'
  const about = useConcept()(concept, props.label)
  return (
    <Explain about={about} className="flex items-center justify-between gap-2">
      {(open) => (
        <>
          <InfoLabel onClick={open} className="flex items-center text-sm">
            <ConceptIcon
              concept={concept}
              className="mr-1.5 h-5 w-5 text-blood dark:text-brass"
            />
            {props.label}
          </InfoLabel>
          <Pips {...props} />
        </>
      )}
    </Explain>
  )
}

function Counter({
  concept,
  ...rest
}: Parameters<typeof PlusMinus>[0] & {
  concept: Concept
}) {
  const about = useConcept()(concept, rest.label)
  return (
    <Explain about={about}>
      {(open) => (
        <>
          <div className="flex items-center">
            <InfoLabel onClick={open} className="flex items-center text-sm">
              <ConceptIcon
                concept={concept}
                className="mr-1.5 h-5 w-5 text-blood dark:text-brass"
              />
              {rest.label}
            </InfoLabel>
            <span className="ml-auto">
              <PlusMinus {...rest} />
            </span>
          </div>
        </>
      )}
    </Explain>
  )
}

function OnOff({
  on,
  label,
  item,
  onChange,
}: {
  on: boolean
  label: string
  item: string
  onChange: (on: boolean) => void
}) {
  return (
    <button
      onClick={() => onChange(!on)}
      aria-pressed={on}
      aria-label={`${label}: ${item}`}
      className={`shrink-0 rounded-full border px-3 text-xs ${
        on
          ? 'border-brass bg-brass font-semibold text-on-brass'
          : 'border-black/20 opacity-75 dark:border-white/20'
      }`}
    >
      {on ? <Icon name="check" /> : ''}
      {label}
    </button>
  )
}

type Situation = { id: string; s: Situational; from: string }

/** Those already counted in the numbers on the cards. */
const SHOWN = ['roll', 'any-roll', 'attack']
/** Effects a roll can count, once the player says they apply. */
const TICKED = ['roll', 'any-roll', 'attack', 'damage', 'powerRoll']

/** What gear and traits add only now and then: ticked by hand, or just recalled. */
function Situations({
  list,
  holding,
  rolls,
  onToggle,
}: {
  list: Situation[]
  holding: Set<string>
  /** Whether the app rolls; otherwise only what shows beside a die is ticked. */
  rolls: boolean
  onToggle: (id: string) => void
}) {
  const { t, uiLang } = useT()
  const lang = useContentLang()
  if (!list.length) return null
  const traitLabel = (name: string) => {
    const attribute = ATTRIBUTE_NAMES[name]
    if (attribute) return t.characters.attr[attribute]
    const skill = SKILLS.find((s) => fold(s.pt) === name || fold(s.en) === name)
    return skill
      ? skillName({ ref: skill.id, name }, uiLang)
      : name.charAt(0).toUpperCase() + name.slice(1)
  }
  const line = ({ s }: Situation) => {
    const what = s.trait ? traitLabel(s.trait) : (t.ext.stats[s.stat] ?? s.stat)
    return (
      <span className="min-w-0">
        {signed(s.add)} {what}: {resolveText(s.text, lang)}
        {s.source && (
          <span className="block text-xs opacity-75">
            {t.ext.from} {s.source}
          </span>
        )}
      </span>
    )
  }
  const on = list.filter((x) => holding.has(x.id)).length
  return (
    <details className="w-full text-sm lg:mb-2">
      <summary className="cursor-pointer py-1">
        {t.ext.situational}
        {on > 0 && <strong className="ml-1 rounded-full bg-brass px-1.5 text-on-brass">{on}</strong>}
      </summary>
      <p className="text-xs opacity-70">{t.ext.situationalHint}</p>
      <ul className="mt-1 space-y-1">
        {list.map((x) => (
          <li key={x.id}>
            {(rolls ? TICKED : SHOWN).includes(x.s.stat) ? (
              <label className="flex cursor-pointer items-start gap-2 py-1">
                <input
                  type="checkbox"
                  checked={holding.has(x.id)}
                  onChange={() => onToggle(x.id)}
                  className="mt-0.5 h-5 w-5 shrink-0"
                />
                {line(x)}
              </label>
            ) : (
              <span className="block py-1 pl-7 opacity-80">{line(x)}</span>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}

/** Bennies as poker chips, stacked closer the more there are. */
function Chips({ n }: { n: number }) {
  if (!n) return <>0</>
  const shown = Math.min(n, 8)
  return (
    <span className="flex h-6 items-center justify-center">
      {Array.from({ length: shown }, (_, i) => (
        <span
          key={i}
          aria-hidden
          style={{ marginLeft: i ? `${shown > 3 ? -0.7 : -0.2}rem` : 0 }}
          className="st-benny h-5 w-5 rounded-full border-[3px] border-dashed border-parchment bg-blood ring-1 ring-blood"
        />
      ))}
      {/* Too many to count at a glance. */}
      <span className={n > 3 ? 'ml-1 text-base' : 'sr-only'}>{n}</span>
    </span>
  )
}

/** Uses left of an item that recharges. */
function Charges({
  item,
  onChange,
}: {
  item: Enhanced & { name: string }
  onChange: (charges: Enhanced['charges']) => void
}) {
  const { t } = useT()
  const { charges } = item
  if (!charges) return null
  return (
    <span className="flex flex-wrap items-center gap-x-1 text-sm">
      {t.ext.charges}
      <PlusMinus
        label={`${t.ext.charges}: ${item.name}`}
        value={charges.left}
        max={charges.max}
        onChange={(left) => onChange({ ...charges, left })}
      />
    </span>
  )
}

/** "+Fina −Duas Mãos": properties an item gained and lost. */
function propertyFact(
  e: ItemEffects | undefined,
  byKey: Map<string, SourcedEntry>,
  lang: string,
  label: string,
): Fact {
  const name = (key: string) =>
    resolveText(byKey.get(key)?.name, lang).replace(/\s*\([^)]*\)$/, '')
  const list = [
    ...(e?.grants ?? []).map((k) => name(k) && `+${name(k)}`),
    ...(e?.removes ?? []).map((k) => name(k) && `−${name(k)}`),
  ].filter(Boolean)
  return [label, list.join(' ')]
}

/** What is installed in an item or chosen for a trait, as name and text. */
const extrasOf = (x: { mods?: ItemMod[]; options?: TraitOption[] }): Extra[] => [
  ...(x.mods ?? []).map((m): Extra => [m.name, m.note]),
  ...(x.options ?? []).map((o): Extra => [o.name, o.text]),
]

function WeaponCard({
  c,
  w,
  skill,
  onAttack,
  onDamage,
  onPatch,
}: {
  c: Character
  w: CharacterWeapon
  /** Skill rolled to attack, with its die. */
  skill: string
  onAttack: (shots: number) => void
  onDamage: (raise: boolean) => void
  onPatch: (p: Partial<CharacterWeapon>) => void
}) {
  const { t } = useT()
  const tc = t.characters
  const lang = useContentLang()
  const books = useContext(BookEntries)
  const rof = isRanged(w) ? Math.min(6, Math.max(1, Math.trunc(firstNumber(w.rof)) || 1)) : 1
  const [chosen, setShots] = useState(1)
  const shots = Math.min(chosen, rof)
  const rollable = parseDamage(shotgunDamage(w.damage, 0), c.attributes.strength) !== null
  const facts: Fact[] = [
    [tc.attack, !!w.effects?.attack && signed(w.effects.attack)],
    [tc.damage, w.damage],
    [tc.ap, w.ap],
    [tc.range, w.range],
    [tc.rof, w.rof],
    [tc.parryBonus, w.parry !== 0 && signed(w.parry)],
    [tc.minStr, w.minStr],
    [tc.attackSkill, skill],
    [t.ext.reach, !!w.effects?.reach && signed(w.effects.reach)],
    propertyFact(w.effects, books, lang, t.ext.properties),
  ]
  return (
    <PlayCard
      title={w.name}
      icon={weaponIcon(w)}
      inPlay={w.ready}
      keys={[w.key]}
      note={w.note}
      extras={extrasOf(w)}
      facts={facts}
    >
      <div className="flex flex-wrap items-center gap-2">
        {(c.rollDice || (c.trackAmmo && w.shots > 0)) && (
          <button
            data-play
            onClick={() => onAttack(shots)}
            className={`${BTN_PRIMARY} flex items-center gap-2 px-4`}
          >
            {c.rollDice && <GameIcon name="rolling-dices" className="h-5 w-5" />}
            {tc.attack}
          </button>
        )}
        {rof > 1 && (c.rollDice || (c.trackAmmo && w.shots > 0)) && (
          <span className="flex items-center gap-1" role="group" aria-label={tc.shotsFired}>
            {Array.from({ length: rof }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                onClick={() => setShots(n)}
                aria-pressed={n === shots}
                title={`${tc.shotsFired}: ${n}`}
                className={`w-11 rounded border text-sm ${
                  n === shots
                    ? 'border-blood bg-blood/15 font-bold'
                    : 'border-black/15 dark:border-white/15'
                }`}
              >
                {n}×
              </button>
            ))}
          </span>
        )}
        {c.rollDice && rollable && (
          <>
            <button data-play onClick={() => onDamage(false)} className={`${BTN} px-3`}>
              {tc.damage}
            </button>
            <button data-play onClick={() => onDamage(true)} className={`${BTN} px-3`}>
              {tc.withRaise}
            </button>
          </>
        )}
        <Charges item={w} onChange={(charges) => onPatch({ charges })} />
        {w.id !== UNARMED && (
          <OnOff
            on={w.ready}
            label={tc.ready}
            item={w.name}
            onChange={(ready) => onPatch({ ready })}
          />
        )}
        {w.ready && !w.ancestral && (
          <OnOff
            on={!!w.offHand}
            label={t.turn.offHand}
            item={w.name}
            onChange={(offHand) => onPatch({ offHand })}
          />
        )}
        {c.trackAmmo && w.shots > 0 && (
          <span className="ml-auto flex items-center gap-2 text-sm">
            <span
              className={`tabular-nums ${w.ammo === 0 ? 'font-bold text-red-700 dark:text-red-400' : ''}`}
            >
              {tc.shots} {w.ammo}/{w.shots}
            </span>
            <button
              onClick={() => onPatch({ ammo: w.shots })}
              disabled={w.ammo >= w.shots}
              className={`${BTN} px-3`}
            >
              {tc.reload}
            </button>
          </span>
        )}
      </div>
    </PlayCard>
  )
}

function PowerCard({
  p,
  pp,
  skill,
  upgrades,
  preset,
  onPreset,
  onActivate,
  onBook,
  foot,
  parts,
}: {
  p: CharacterPower
  pp: number
  skill: CharacterSkill | undefined
  /** Costlier versions the character's Rank allows. */
  upgrades: Upgrade[]
  /** What stands in for the power as printed. */
  preset: Picked
  onPreset: (id: string | undefined) => void
  onActivate: (cost: number, detail?: string) => void
  /** Opens the spellbook at this power. */
  onBook: () => void
  /** Where the roll and its button go, when not on the card. */
  foot?: PowerFoot
  parts: (cost: number) => ModPart[]
}) {
  const { t, uiLang } = useT()
  const tc = t.characters
  const lang = useContentLang()
  const books = useContext(BookEntries)
  const entry = p.key ? books.get(p.key) : undefined
  const mods = usePowerMods(entry, keyOf(p))
  const labels = useLabels()
  const builds = useLibrary((s) => s.builds)
  const saved = builds.filter((b) => b.powerKey === keyOf(p))
  const current = saved.find((b) => b.id === preset)
  const draft = typeof preset === 'object' ? preset : undefined
  const selection = current ? fromBuild(current) : draft
  const costNow = costOf(p, entry, mods, selection ?? EMPTY)
  const [version, setVersion] = useState(-1)
  /** Points typed on top of what the power or the preset costs. */
  const [extra, setExtra] = useState(0)
  const chosen = selection ? undefined : upgrades[version]
  const cost = Math.max(0, costNow + (chosen?.pp ?? 0) + extra)
  const name = powerName(p)
  const summaryOf = (b: PowerBuild) => labels(entry, mods, fromBuild(b)) || t.ext.versionBase
  const show = (id: string | undefined) => {
    onPreset(id)
    setVersion(-1)
    setExtra(0)
  }
  const others = [
    // The power itself takes its place in the list while a preset stands in.
    ...(selection
      ? [{ id: undefined, label: name, about: tc.powers, cost: costOf(p, entry, mods, EMPTY) }]
      : []),
    ...saved
      .filter((b) => b !== current)
      .map((b) => ({
        id: b.id,
        label: b.name || summaryOf(b),
        about: b.name ? summaryOf(b) : '',
        cost: costOf(p, entry, mods, fromBuild(b)),
      })),
  ]
  const activateButton = (
    <button
      data-play
      onClick={() =>
        onActivate(
          cost,
          selection && [current?.name, labels(entry, mods, selection)].filter(Boolean).join(': '),
        )
      }
      disabled={!skill}
      title={skill ? undefined : tc.arcaneSkill}
      className={`${BTN_PRIMARY} ${
        foot ? 'flex min-h-11 flex-1 items-center justify-center gap-2 px-6 text-base' : 'px-5'
      }`}
    >
      {foot && <GameIcon name={powerIcon(p.name)} className="h-5 w-5" />}
      {tc.activate}
      {foot && ` · ${cost} ${tc.pp}`}
      {cost > pp && ` · ${t.turn.reduced} ${signed(pp - cost)}`}
    </button>
  )
  return (
    <PlayCard
      title={current ? current.name || `${name}: ${summaryOf(current)}` : name}
      icon={powerIcon(p.name)}
      badge={current ? name : name !== p.name && p.name}
      inPlay={!!selection}
      keys={[p.key]}
      facts={[
        [tc.pp, selection ? costNow : p.pp],
        [tc.range, p.range],
        [tc.duration, p.duration],
        [tc.arcaneSkill, skill && `${skillName(skill, uiLang)} ${stepLabel(skill.step)}`],
      ]}
      extras={
        selection
          ? mods
              .filter((m) => selection.ids.includes(m.id))
              .map((m): Extra => [`${m.label} ${signed(modValue(m, selection.choices))}`, m.desc ?? ''])
          : []
      }
      note={[p.trapping, p.note].filter(Boolean).join('\n')}
    >
      {chosen && <p className="text-sm">{resolveText(chosen.text, lang)}</p>}
      <div className="flex flex-wrap items-end gap-2">
        {!selection && upgrades.length > 0 && (
          <Field label={t.ext.version} className="w-40">
            <select
              value={version}
              onChange={(e) => setVersion(Number(e.target.value))}
              className={`${SELECT} !text-base`}
            >
              <option value={-1}>{t.ext.versionBase}</option>
              {upgrades.map((u, i) => (
                <option key={i} value={i}>
                  {t.ranks[u.rank]} (+{u.pp})
                </option>
              ))}
            </select>
          </Field>
        )}
        <Stepper
          label={tc.cost}
          concept="powerPoints"
          value={cost}
          min={0}
          onChange={(n) => setExtra(extra + n - cost)}
          className="w-40"
        />
        {!foot && activateButton}
        {foot?.button && createPortal(activateButton, foot.button)}
        {foot?.roll &&
          skill &&
          createPortal(
            <RollSummary step={skill.step} parts={parts(cost)} trait={skillName(skill, uiLang)} />,
            foot.roll,
          )}
        <button
          data-play
          onClick={onBook}
          aria-haspopup="dialog"
          className={`${BTN} flex items-center gap-2 px-3`}
        >
          <SpellBookIcon className="h-5 w-5" />
          {t.play.modifiersFor}
        </button>
        {!skill && <span className="text-xs text-red-700 dark:text-red-400">{tc.arcaneSkill}: —</span>}
      </div>
      {others.length > 0 && (
        <ul aria-label={t.play.presets} className="space-y-1 border-t border-black/10 pt-2 dark:border-white/10">
          {others.map((o) => (
            <li key={o.id ?? 'power'}>
              <button
                onClick={() => show(o.id)}
                className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm hover:bg-black/5 dark:hover:bg-white/10"
              >
                {o.id ? (
                  <Icon name="star" filled className="h-4 w-4 shrink-0 text-brass" />
                ) : (
                  <GameIcon name={powerIcon(p.name)} className="h-4 w-4 shrink-0 text-brass" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{o.label}</span>
                  {o.id && o.about && <span className="block truncate text-xs opacity-75">{o.about}</span>}
                </span>
                <span className="shrink-0 text-xs tabular-nums opacity-75">
                  {o.cost} {tc.pp}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </PlayCard>
  )
}
