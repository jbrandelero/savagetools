import { useContext, useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCharacters } from '@/store/useCharacters'
import { BookScopeContext } from '@/hooks/bookScope'
import { useToast } from '@/store/useToast'
import { useActiveRules, useContentLang, useResolvedEntries, useT } from '@/hooks'
import {
  ATTRIBUTE_ICON,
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
  isDistracted,
  isRanged,
  skillName,
  SKILLS,
  soakDamage,
  strengthGap,
  STUN_EFFECTS,
  takeDamage,
} from '@/lib/swade'
import {
  parseDamage,
  raises,
  rollDamage,
  rollDie,
  rollTrait,
  signed,
  stepLabel,
  type ModPart,
} from '@/lib/dice'
import { ATTRIBUTE_NAMES, hasEffects, type ItemEffects, type Situational } from '@/lib/effects'
import { attributeRollNames, equipped, itemEffects, ON_WEAPON, rollBonus } from '@/lib/equipped'
import { matches } from '@/lib/rules'
import { EntryWindowProvider } from '@/components/EntryWindows'
import { useEntryWindow } from '@/hooks/entryWindows'
import { GameIcon, type IconName } from '@/components/GameIcon'
import { DeadIcon, FullscreenIcon, JokerIcon, ShakenIcon, SpellBookIcon } from '@/components/icons'
import { RollCard, type Rolled } from '@/components/character/RollTray'
import {
  BTN,
  BTN_PRIMARY,
  Field,
  INPUT,
  Pips,
  Portrait,
  SaveWarning,
  Section,
  SELECT,
} from '@/components/character/ui'
import {
  ConceptInfo,
  Stepper,
  Tile,
  type Concept,
} from '@/components/character/playUi'
import {
  BookEntries,
  CardGrid,
  PlayCard,
  RollButton,
  type Fact,
  type Extra,
} from '@/components/character/PlayCard'
import { BookResults } from '@/components/character/PlayLookup'
import { SpellBook } from '@/components/character/SpellBook'
import { PlayShell, useFullscreen } from '@/components/character/PlayShell'
import { useMedia } from '@/hooks/useMedia'
import type { playEn } from '@/i18n/play'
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
  type Enhanced,
  type ItemMod,
  type PlayState,
  type TraitOption,
} from '@/types/character'

const LOG_SIZE = 20

/**
 * Play mode: the sheet turned into a console for a tablet on the table. It only
 * changes the character's `play` state and the use of what they carry (what is
 * in hand, worn, left); the build stays on the sheet.
 */
export function CharacterPlay() {
  const { id } = useParams()
  const characters = useCharacters((s) => s.characters)
  const c = characters.find((x) => x.id === id)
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
          {characters.length > 1 && <Switcher characters={characters} current={c.id} />}
          <Console key={c.id} c={c} log={log} setLog={setLog} />
        </PlayShell>
      </EntryWindowProvider>
    </BookScopeContext.Provider>
  )
}

function Switcher({ characters, current }: { characters: Character[]; current: string }) {
  const { t } = useT()
  return (
    <nav
      aria-label={t.characters.otherCharacters}
      className="flex shrink-0 gap-2 overflow-x-auto border-b border-black/10 px-3 py-1.5 dark:border-white/10"
    >
      {characters.map((c) => {
        const name = c.name || t.characters.unnamed
        return (
          <Link
            key={c.id}
            to={`/characters/${c.id}/play`}
            replace
            aria-current={c.id === current ? 'page' : undefined}
            className={`flex shrink-0 items-center gap-2 rounded border py-1 pl-1 pr-3 text-sm ${
              c.id === current
                ? 'border-blood bg-blood/10 font-semibold'
                : 'border-black/15 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10'
            }`}
          >
            <Portrait src={c.image} name={name} className="h-7 w-7 !text-sm" />
            <span className="max-w-[10rem] truncate">{name}</span>
            {c.play.incapacitated ? (
              <DeadIcon className="h-4 w-4 text-red-500" />
            ) : c.play.shaken ? (
              <ShakenIcon className="h-4 w-4 text-brass" />
            ) : null}
            {c.play.wounds > 0 && (
              <span
                title={t.characters.wounds}
                className="rounded-full bg-blood px-1.5 text-xs text-on-accent"
              >
                {c.play.wounds}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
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
  const [tab, setTab] = useState<Tab>('traits')
  /** Open at a power's row id, or at the first one ('all'). */
  const [spellBook, setSpellBook] = useState<string>()
  const [query, setQuery] = useState('')
  const [explain, setExplain] = useState(true)
  const lookup = fold(useDeferredValue(query))
  const [modifier, setModifier] = useState(0)
  const [target, setTarget] = useState(4)
  /** Situational effects the player says are true right now. */
  const [holding, setHolding] = useState<Set<string>>(new Set())

  // Reads go through what is in use; `update` always gets the plain sheet.
  const c = equipped(sheet)
  const d = derive(c)
  const now = currentStats(c, d)
  const name = c.name || tc.unnamed

  const lang = useContentLang()
  const { trackers } = useActiveRules()
  const openEntry = useEntryWindow()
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
        .map((s) => ({ s, from: w.id, item: w.name })),
    ),
  ].map((x, i, all) => {
    const idOf = (y: typeof x) =>
      [y.from, y.s.stat, y.s.trait, y.s.add, resolveText(y.s.text, 'en')].join('|')
    // The same thing twice counts twice, each on its own.
    const nth = all.slice(0, i).filter((y) => idOf(y) === idOf(x)).length
    return { ...x, id: `${idOf(x)}|${nth}` }
  })
  /** Parts of a roll from the situations ticked. */
  const situationParts = (applies: (s: Situational) => boolean, weapon = ''): ModPart[] =>
    situations
      .filter((x) => holding.has(x.id) && (!x.from || x.from === weapon) && applies(x.s))
      .map((x) => ({ label: resolveText(x.s.text, lang), value: x.s.add }))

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

  /** Everything weighing on a Trait roll right now. */
  const partsFor = (opts: {
    attribute: Attribute
    skillRef?: string
    /** The skill rolled; without one, the attribute itself is. */
    skill?: CharacterSkill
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
      { label: tc.part.manual, value: modifier },
    ]
  }

  /** The sum of those, to show beside the die. */
  const weight = (parts: ModPart[]) => {
    const sum = parts.reduce((n, x) => n + x.value, 0)
    return sum ? signed(sum) : ''
  }

  const push = (entry: Omit<Rolled, 'id' | 'who' | 'characterId'>) =>
    setLog((l) =>
      [{ id: newId(), who: name, characterId: c.id, ...entry }, ...l].slice(0, LOG_SIZE),
    )

  const trait = (
    label: string,
    step: number,
    parts: ModPart[],
    extra: Partial<Rolled> & { count?: number } = {},
  ) => {
    const { count, ...rest } = extra
    const again = () => rollTrait(step, c.wildCard, parts, tc.part.die, count)
    push({ label, roll: again(), target, again, ...rest })
  }

  const rollAttribute = (a: Attribute, extra?: Partial<Rolled>) =>
    trait(tc.attr[a], c.attributes[a], partsFor({ attribute: a }), extra)

  const attackParts = (w: CharacterWeapon, shots: number): ModPart[] => {
    const { skill, ref } = attackSkill(c, w)
    const attribute = skill?.attribute ?? catalogSkill(ref)?.attribute ?? 'agility'
    return [
      ...partsFor({ attribute, skillRef: ref, skill }),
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
  const spendShots = (w: CharacterWeapon, shots: number): boolean => {
    const bullets = c.trackAmmo && w.shots > 0 ? bulletsFor(shots) : 0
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

  const attack = (w: CharacterWeapon, shots: number) => {
    if (!spendShots(w, shots) || !c.rollDice) return
    const { skill } = attackSkill(c, w)
    trait(
      `${tc.attack}: ${w.name}`,
      skill?.step ?? 0,
      attackParts(w, shots),
      { count: shots, target: isRanged(w) ? 4 : target },
    )
  }

  const damage = (w: CharacterWeapon, raise: boolean) => {
    const formula = parseDamage(w.damage, c.attributes.strength)
    if (!formula) return
    const more = situationParts((s) => s.stat === 'damage', w.id)
    push({
      label: `${tc.damage}: ${w.name}${raise ? ` ${tc.withRaise}` : ''}`,
      detail: more.map((x) => `${signed(x.value)} ${x.label}`).join(' · ') || undefined,
      roll: rollDamage({ ...formula, flat: more.reduce((n, x) => n + x.value, formula.flat) }, raise, {
        raiseDie: (w.effects?.raiseDie ?? 0) + (isRanged(w) ? 0 : c.meleeRaiseDie),
        raiseDamage: w.effects?.raiseDamage,
      }),
      target,
      ap: w.ap,
    })
  }

  const activate = (p: CharacterPower, cost: number, detail?: string) => {
    if (!c.rollDice) {
      play({ pp: Math.max(0, c.play.pp - cost) })
      return showToast(`${powerName(p)}: ${cost} ${tc.ppSpent}`)
    }
    const arcane = powerSkill(c, p)
    if (!arcane) return
    trait(
      `${powerName(p)} (${skillName(arcane, uiLang)})`,
      arcane.step,
      [
        ...partsFor({ attribute: arcane.attribute, skillRef: arcane.ref, skill: arcane }),
        ...situationParts((s) => s.stat === 'powerRoll'),
      ],
      { target: 4, power: { cost, paid: false }, detail },
    )
  }

  const run = () => {
    const die = rollDie(c.runningDie)
    // Running dice do not ace.
    const face = die.faces[0]
    push({
      label: `${tc.runRoll}: ${tc.pace} ${now.pace}`,
      roll: {
        kind: 'damage',
        dice: [{ sides: c.runningDie, faces: [face], total: face }],
        flat: now.pace,
        total: now.pace + face,
      },
      target,
    })
  }

  const latest = log[0]?.characterId === c.id ? log[0] : undefined
  const patchLatest = (p: Partial<Rolled>) =>
    setLog((l) => (l.length ? [{ ...l[0], ...p }, ...l.slice(1)] : l))

  const reroll = () => {
    if (!latest?.again || c.play.bennies < 1 || latest.roll.kind !== 'trait') return
    const next = latest.again()
    play({ bennies: c.play.bennies - 1 })
    // The best total stands; a new Critical Failure ends the attempt.
    patchLatest({
      roll: next.critical || next.total > latest.roll.total ? next : latest.roll,
      rerolled: true,
    })
  }

  const payPower = () => {
    if (!latest?.power || latest.roll.kind !== 'trait') return
    const failed = latest.roll.critical || latest.roll.total < latest.target
    const cost = failed ? 1 : latest.power.cost
    const fatigue = c.play.fatigue + (latest.roll.critical ? 1 : 0)
    play({
      pp: Math.max(0, c.play.pp - cost),
      fatigue: Math.min(FATIGUE_LEVELS, fatigue),
      incapacitated: c.play.incapacitated || fatigue > FATIGUE_LEVELS,
    })
    patchLatest({ power: { ...latest.power, paid: true } })
  }

  const finishSoak = () => {
    if (!latest?.soak || latest.roll.kind !== 'trait') return
    const { damage: hit, ap } = latest.soak
    const soaked = latest.roll.critical ? 0 : raises(latest.roll.total, 4) + 1
    update(c.id, (x) => ({ ...x, play: soakDamage(x, hit, ap, soaked).play }))
    patchLatest({ soak: { ...latest.soak, done: true } })
    showToast(tc.hitApplied)
  }

  const toggleState = (state: string) => {
    const on = c.play.states.includes(state)
    if (on) return play({ states: c.play.states.filter((s) => s !== state) })
    const added = state === 'stunned' ? [state, ...STUN_EFFECTS] : [state]
    play({ states: [...new Set([...c.play.states, ...added])] })
  }

  const card = (r: Rolled, i: number) => (
    <RollCard
      key={r.id}
      r={r}
      latest={i === 0 && r === latest}
      bennies={c.play.bennies}
      onReroll={reroll}
      onPay={payPower}
      onSoak={finishSoak}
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

  const rollSettings = (
    <div className="flex flex-wrap gap-x-3">
      {situationList}
      <Stepper
        label={tc.modifier}
        info={<ConceptInfo concept="modifier" title={tc.modifier} className={MINI} />}
        value={modifier}
        onChange={setModifier}
        className="min-w-[9.5rem] flex-1"
      />
      <Stepper
        label={tc.target}
        info={<ConceptInfo concept="target" title={tc.target} className={MINI} />}
        value={target}
        min={1}
        onChange={setTarget}
        className="min-w-[9.5rem] flex-1"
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

  const status = (
    <Section title={tc.status}>
      <div className="space-y-3">
        <Track
          label={tc.wounds}
          kind="wound"
          value={c.play.wounds}
          max={d.maxWounds}
          onChange={(wounds) => play({ wounds })}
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
          onChange={(bennies) => play({ bennies })}
          minus={tc.spendBenny}
          plus={tc.gainBenny}
          tokens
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
          onChange={(conviction) => play({ conviction })}
        />
        {shownTrackers.map((tr) => {
          const label = resolveText(tr.name, lang)
          const rule = tr.rule && byKey.has(tr.rule) ? tr.rule : undefined
          const min = tr.min ?? 0
          return (
            <div key={tr.id} className="flex items-center">
              {rule && openEntry ? (
                <button
                  onClick={() => openEntry(rule)}
                  className="min-w-0 text-left text-sm underline decoration-dotted underline-offset-2"
                >
                  {label}
                </button>
              ) : (
                <span className="min-w-0 text-sm">{label}</span>
              )}
              <span className="ml-auto">
                <PlusMinus
                  label={label}
                  value={Math.min(tr.max, Math.max(min, c.play.trackers[tr.id] ?? min))}
                  min={min}
                  max={tr.max}
                  onChange={(n) => play({ trackers: { ...c.play.trackers, [tr.id]: n } })}
                />
              </span>
            </div>
          )
        })}
        <div className="grid grid-cols-2 gap-2">
          <Tile
            on={c.play.shaken}
            onClick={() => play({ shaken: !c.play.shaken })}
            info={<ConceptInfo concept="shaken" title={t.combat.shaken} className="w-7" />}
          >
            <ConceptIcon concept="shaken" className="h-5 w-5" />
            {t.combat.shaken}
          </Tile>
          <Tile
            on={c.play.incapacitated}
            onClick={() => play({ incapacitated: !c.play.incapacitated })}
            info={
              <ConceptInfo concept="incapacitated" title={t.combat.incapacitated} className="w-7" />
            }
          >
            <ConceptIcon concept="incapacitated" className="h-5 w-5" />
            {t.combat.incapacitated}
          </Tile>
          {c.play.shaken && (
            <>
              {c.rollDice && (
                <button onClick={() => rollAttribute('spirit', { target: 4 })} className={BTN}>
                  {tc.spiritRoll}
                </button>
              )}
              <button
                onClick={() => play({ shaken: false, bennies: c.play.bennies - 1 })}
                disabled={c.play.bennies < 1}
                className={BTN}
              >
                {tc.unshake}
              </button>
            </>
          )}
          {(Object.keys(t.combat.states) as (keyof typeof t.combat.states)[]).map((state) => (
            <Tile
              key={state}
              on={c.play.states.includes(state)}
              onClass="border-brass bg-brass font-semibold text-ink"
              onClick={() => toggleState(state)}
              info={<ConceptInfo concept={state} title={t.combat.states[state]} className="w-7" />}
            >
              <ConceptIcon concept={state} className="h-5 w-5" />
              {t.combat.states[state]}
            </Tile>
          ))}
        </div>
        <button
          onClick={() => {
            play({ bennies: d.maxBennies })
            showToast(tc.newSessionDone)
          }}
          title={tc.newSessionHint}
          className={`${BTN} w-full`}
        >
          {tc.newSession}
        </button>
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
        title={label}
        badge={tc.attr[s.attribute]}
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
        <div className="grid grid-cols-5 gap-1.5">
          {ATTRIBUTES.map((a) => {
            const mod = weight(partsFor({ attribute: a }))
            return (
              <Tile
                key={a}
                stacked
                onClick={c.rollDice ? () => rollAttribute(a) : undefined}
                info={<ConceptInfo concept={a} title={tc.attr[a]} className="w-full" />}
              >
                <GameIcon
                  name={ATTRIBUTE_ICON[a]}
                  className="h-7 w-7 text-blood dark:text-brass"
                />
                <span className="font-display text-xl font-bold leading-none">
                  {stepLabel(c.attributes[a])}
                  {mod && (
                    <span
                      className={`ml-1 text-xs ${
                        mod.startsWith('+')
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {mod}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate text-xs opacity-75">{tc.attr[a]}</span>
              </Tile>
            )
          })}
        </div>
      </Section>
      <Section
        title={tc.skills}
        actions={<span className="text-xs opacity-70">{c.rollDice ? tc.traitsHint : tc.infoHint}</span>}
      >
        <CardGrid>
          {skills.map(skillCard)}
          <PlayCard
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

  const combat = (
    <>
      <Section title={tc.weapons}>
        {c.weapons.length === 0 && <p className="text-sm opacity-70">{t.play.noWeapons}</p>}
        <CardGrid wide>{c.weapons.map(weaponCard)}</CardGrid>
      </Section>
      <HitPanel
        c={c}
        onApply={(hit, ap) => {
          update(c.id, (x) => ({ ...x, play: takeDamage(x, hit, ap).play }))
          showToast(tc.hitApplied)
        }}
        onSoak={(hit, ap) => {
          play({ bennies: c.play.bennies - 1 })
          rollAttribute('vigor', { target: 4, soak: { damage: hit, ap, done: false } })
        }}
        onSoaked={(hit, ap, wounds) => {
          update(c.id, (x) => ({
            ...x,
            play: { ...soakDamage(x, hit, ap, wounds).play, bennies: x.play.bennies - 1 },
          }))
          showToast(tc.hitApplied)
        }}
      />
    </>
  )

  const powerCard = (p: CharacterPower) => (
    <PowerCard
      key={p.id}
      p={p}
      pp={c.play.pp}
      skill={powerSkill(c, p)}
      upgrades={upgradesAt(p.key ? byKey.get(p.key) : undefined, d.rank)}
      rolls={c.rollDice}
      onActivate={(cost) => activate(p, cost)}
      onBook={() => setSpellBook(p.id)}
    />
  )

  const powers = (
    <Section
      title={tc.powers}
      actions={
        <button
          onClick={() => setSpellBook('all')}
          aria-haspopup="dialog"
          className={`${BTN_PRIMARY} flex items-center gap-2`}
        >
          <SpellBookIcon className="h-6 w-6" />
          {t.play.book.title}
        </button>
      }
    >
      <CardGrid wide>{c.powers.map(powerCard)}</CardGrid>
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
  const traitSection = (title: string, rows: CharacterTrait[]) =>
    rows.length > 0 && (
      <Section title={title}>
        <CardGrid>{rows.map(traitCard)}</CardGrid>
      </Section>
    )

  const edges = (
    <>
      {traitSection(tc.edges, c.edges)}
      {traitSection(tc.hindrances, c.hindrances)}
      {traitSection(tc.abilities, abilities)}
      {!c.edges.length && !c.hindrances.length && !abilities.length && (
        <p className="text-sm opacity-70">{t.play.nothing}</p>
      )}
    </>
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

  const gear = (
    <>
      {c.armor.length > 0 && (
        <Section title={tc.armor}>
          <CardGrid>{c.armor.map(armorCard)}</CardGrid>
        </Section>
      )}
      {c.gear.length > 0 && (
        <Section title={tc.gear}>
          <CardGrid>{c.gear.map(gearCard)}</CardGrid>
        </Section>
      )}
      {c.money && (
        <p className="text-sm">
          {tc.money}: <strong>{c.money}</strong>
        </p>
      )}
      {!c.armor.length && !c.gear.length && !c.money && (
        <p className="text-sm opacity-70">{t.play.nothing}</p>
      )}
    </>
  )

  const notes = (
    <Section title={tc.notes}>
      <textarea
        value={c.notes}
        onChange={(e) => {
          const notes = e.target.value
          update(c.id, (x) => ({ ...x, notes }))
        }}
        aria-label={tc.notes}
        className={`${INPUT} h-[50dvh] resize-y !text-base`}
      />
    </Section>
  )

  /** Everything holding the character back, spelled out. */
  const effects: [string, Concept][] = [
    ...(c.play.incapacitated ? [[t.combat.incapacitated, 'incapacitated']] : []),
    ...(c.play.shaken ? [[t.combat.shaken, 'shaken']] : []),
    ...(c.play.wounds > 0 ? [[`${tc.wounds}: ${c.play.wounds}`, 'wounds']] : []),
    ...(c.play.fatigue > 0 ? [[`${tc.fatigue}: ${c.play.fatigue}`, 'fatigue']] : []),
    ...(Object.keys(t.combat.states) as (keyof typeof t.combat.states)[])
      .filter((state) => c.play.states.includes(state))
      .map((state) => [t.combat.states[state], state]),
  ] as [string, Concept][]

  const effectsPanel = effects.length > 0 && (
    <section
      aria-label={t.play.effects}
      className="rounded border border-brass bg-brass/10 px-3 text-sm"
    >
      <button
        onClick={() => setExplain(!explain)}
        aria-expanded={explain}
        className="flex w-full items-center gap-2 text-left"
      >
        <strong className="shrink-0 font-display">{t.play.effects}</strong>
        <span className="min-w-0 flex-1 truncate">
          {!explain && effects.map(([label]) => label).join(' · ')}
        </span>
        <span aria-hidden className="text-xs opacity-60">
          {explain ? '▲' : '▼'}
        </span>
      </button>
      {explain && (
        <ul className="space-y-1 pb-2">
          {effects.map(([label, concept]) => (
            <li key={concept} className="flex gap-2 leading-snug">
              <ConceptIcon concept={concept} className="mt-0.5 h-4 w-4" />
              <span>
                <strong>{label}</strong> — {t.play.about[concept]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )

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
    }
    const keys = Object.values(mine).flatMap((rows) =>
      rows.flatMap((x) => {
        const row = 's' in x ? x.s : x
        return [row.key, 'ref' in row && row.ref ? `skill:${row.ref}` : undefined]
      }),
    )
    return (
      <>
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
                  {mine.powers.map(powerCard)}
                </CardGrid>
              </div>
            )}
          </Section>
        )}
        <BookResults query={lookup} skip={new Set(keys.filter((k): k is string => !!k))} />
      </>
    )
  }

  const history = (
    <>
      <div aria-live="polite" className="space-y-2">
        {log.length === 0 ? <p className="text-sm opacity-70">{tc.rollsEmpty}</p> : log.map(card)}
      </div>
      {log.length > 0 && (
        <button onClick={() => setLog([])} className={`${BTN} mt-2 w-full`}>
          {tc.clearRolls}
        </button>
      )}
    </>
  )

  const tabs = {
    ...(!sideStatus && { status }),
    traits,
    combat,
    ...(c.powers.length > 0 && { powers }),
    edges,
    gear,
    notes,
    ...(!sideRolls && c.rollDice && { rolls: <Section title={tc.rolls}>{history}</Section> }),
  } as Partial<Record<Tab, ReactNode>>
  // The chosen tab may become a column when the tablet turns.
  const current = tabs[tab] ? tab : 'traits'

  const stats: [Concept, string, ReactNode, boolean][] = [
    ['pace', tc.pace, now.pace, now.pace !== d.pace],
    ['parry', tc.parry, now.parry, now.parry !== d.parry],
    ['toughness', tc.toughness, d.armor ? `${d.toughness} (${d.armor})` : d.toughness, false],
  ]

  return (
    <BookEntries.Provider value={byKey}>
      <header className="st-panel flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-black/10 px-3 py-2 dark:border-white/10">
        <Link
          to={`/characters/${c.id}`}
          aria-label={t.play.back}
          title={t.play.back}
          className={`${BTN} flex w-11 items-center justify-center text-lg`}
        >
          ←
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
        <dl className="flex w-full gap-2 sm:w-auto">
          {stats.map(([concept, label, value, changed]) => (
            <div
              key={concept}
              className="st-stat flex flex-1 items-center rounded sm:gap-1.5 border border-black/10 pl-2.5 dark:border-white/10"
            >
              <ConceptIcon
                concept={concept}
                className="h-6 w-6 text-blood max-sm:hidden dark:text-brass"
              />
              <div className="flex min-w-0 flex-1 flex-col-reverse py-0.5 text-center">
                <dt className="truncate text-xs opacity-70">{label}</dt>
                <dd
                  className={`whitespace-nowrap font-display text-xl font-bold leading-tight tabular-nums ${
                    changed ? 'text-red-600 dark:text-red-400' : ''
                  }`}
                >
                  {value}
                </dd>
              </div>
              <ConceptInfo concept={concept} title={label} className="w-10" />
            </div>
          ))}
        </dl>
      </header>

      {saveFailed && (
        <div className="shrink-0 p-2">
          <SaveWarning failed />
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {sideStatus && <div className={`${PANE} w-[21.5rem] shrink-0`}>{status}</div>}
        <main className="st-main flex min-w-0 flex-1 flex-col">
          <div className="relative shrink-0 px-3 pt-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.play.lookup}
              aria-label={t.play.lookup}
              className={`${INPUT} !pr-11 !text-base`}
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                aria-label={t.play.clearLookup}
                className="absolute bottom-0 right-3 w-11 opacity-70 hover:opacity-100"
              >
                ✕
              </button>
            )}
          </div>
          <div
            role="tablist"
            className="flex shrink-0 overflow-x-auto border-b border-black/10 dark:border-white/10"
          >
            {(Object.keys(tabs) as Tab[]).map((key) => (
              <button
                key={key}
                role="tab"
                aria-selected={!lookup && key === current}
                onClick={(e) => {
                  setTab(key)
                  setQuery('')
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' })
                }}
                className={`flex shrink-0 grow flex-col items-center justify-center gap-0.5 border-b-2 px-2 py-1 text-sm ${
                  !lookup && key === current
                    ? 'border-blood font-semibold'
                    : 'border-transparent opacity-75 hover:opacity-100'
                }`}
              >
                <GameIcon name={TAB_ICON[key]} className="h-6 w-6" />
                {t.play.tabs[key]}
              </button>
            ))}
          </div>
          {/* Keyed so each tab starts at its top. */}
          <div
            key={lookup ? 'lookup' : current}
            role="tabpanel"
            className={`${PANE} min-h-0 flex-1 space-y-3`}
          >
            {!lookup && effectsPanel}
            {!lookup && !c.rollDice && situationList}
            {lookup ? search() : tabs[current]}
          </div>
        </main>
        {sideRolls && c.rollDice && (
          <div className={`${PANE} w-[18rem] shrink-0`}>
            <Section title={tc.rolls}>
              {rollSettings}
              <div className="mt-3">{history}</div>
            </Section>
          </div>
        )}
      </div>

      {/* Upright tablets and phones: the dice stay in reach at the bottom. */}
      {!sideRolls && c.rollDice && (
        <div className="st-panel grid max-h-[45dvh] shrink-0 items-end gap-3 overflow-y-auto border-t border-black/15 p-3 md:grid-cols-2 dark:border-white/15 dark:bg-raised">
          <div aria-live="polite" className="empty:hidden md:order-last">
            {latest && card(latest, 0)}
          </div>
          {rollSettings}
        </div>
      )}

      {spellBook && (
        <SpellBook
          c={c}
          rank={d.rank}
          initialPower={spellBook === 'all' ? undefined : spellBook}
          onClose={() => setSpellBook(undefined)}
          onCast={(p, cost, detail) => {
            activate(p, cost, detail)
            // Back to the console, where the roll and its payment are.
            setSpellBook(undefined)
          }}
        />
      )}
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
  notes: 'notebook',
  rolls: 'rolling-dices',
}

const CONCEPT_ICON: Partial<Record<Concept, IconName>> = {
  pace: 'running-shoe',
  parry: 'sword-clash',
  toughness: 'shield',
  wounds: 'broken-heart',
  fatigue: 'sleepy',
  bennies: 'token',
  powerPoints: 'magic-swirl',
  conviction: 'flame',
  shaken: 'helmet-head-shot',
  incapacitated: 'dead-head',
  distracted: 'star-swirl',
  vulnerable: 'broken-shield',
  stunned: 'knocked-out-stars',
  entangled: 'spider-web',
  bound: 'manacles',
  prone: 'falling',
  bleeding: 'bleeding-wound',
}

function ConceptIcon({ concept, className }: { concept: Concept; className?: string }) {
  const name = CONCEPT_ICON[concept]
  return name ? <GameIcon name={name} className={`shrink-0 ${className}`} /> : null
}

const PANE = 'overflow-y-auto overscroll-contain p-3'
/** Info button beside a small label. */
const MINI = '!min-h-0 h-7 w-9'

type Tab = keyof typeof playEn.tabs

/** Wounds or Fatigue. */
function Track(props: {
  label: string
  value: number
  max: number
  onChange: (n: number) => void
  kind: 'wound' | 'fatigue'
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center text-sm">
        <ConceptIcon
          concept={props.kind === 'wound' ? 'wounds' : 'fatigue'}
          className="mr-1.5 h-5 w-5 text-blood dark:text-brass"
        />
        {props.label}
        <ConceptInfo
          concept={props.kind === 'wound' ? 'wounds' : 'fatigue'}
          title={props.label}
          className="!min-h-0 h-7 w-7"
        />
      </div>
      <Pips {...props} />
    </div>
  )
}

function PlusMinus({
  label,
  value,
  min = 0,
  max,
  onChange,
  minus,
  plus,
}: {
  label: string
  value: number
  min?: number
  max?: number
  onChange: (n: number) => void
  minus?: string
  plus?: string
}) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      <button
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={minus ?? `${label} −1`}
        title={minus}
        className={`${BTN} w-11 text-lg`}
      >
        −
      </button>
      <span className="min-w-[2rem] text-center font-display text-lg font-bold tabular-nums">
        {value}
        {max !== undefined && <span className="text-sm opacity-60">/{max}</span>}
      </span>
      <button
        onClick={() => onChange(value + 1)}
        disabled={max !== undefined && value >= max}
        aria-label={plus ?? `${label} +1`}
        title={plus}
        className={`${BTN} w-11 text-lg`}
      >
        +
      </button>
    </span>
  )
}

function Counter({
  concept,
  tokens,
  ...rest
}: Parameters<typeof PlusMinus>[0] & {
  concept: Concept
  /** Draw the value as poker chips. */
  tokens?: boolean
}) {
  return (
    <div>
      <div className="flex items-center">
        <ConceptIcon concept={concept} className="mr-1.5 h-5 w-5 text-blood dark:text-brass" />
        <span className="min-w-0 text-sm">{rest.label}</span>
        <ConceptInfo concept={concept} title={rest.label} className="w-7" />
        <span className="ml-auto">
          <PlusMinus {...rest} />
        </span>
      </div>
      {tokens && rest.value > 0 && (
        <span aria-hidden className="mt-1 flex flex-wrap gap-1">
          {Array.from({ length: Math.min(rest.value, 10) }, (_, i) => (
            <span
              key={i}
              className="st-benny h-5 w-5 rounded-full border-[3px] border-dashed border-parchment bg-blood ring-1 ring-blood"
            />
          ))}
        </span>
      )}
    </div>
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
          ? 'border-brass bg-brass font-semibold text-ink'
          : 'border-black/20 opacity-75 dark:border-white/20'
      }`}
    >
      {on ? '✓ ' : ''}
      {label}
    </button>
  )
}

/** Damage coming in: what it would do, then apply it or try to Soak. */
function HitPanel({
  c,
  onApply,
  onSoak,
  onSoaked,
}: {
  c: Character
  onApply: (damage: number, ap: number) => void
  onSoak: (damage: number, ap: number) => void
  /** Soaked with dice of one's own: how many Wounds. */
  onSoaked: (damage: number, ap: number, wounds: number) => void
}) {
  const { t } = useT()
  const tc = t.characters
  const [damage, setDamage] = useState(0)
  const [ap, setAp] = useState(0)
  const result = damage > 0 ? takeDamage(c, damage, ap) : null
  const finish = (fn: (damage: number, ap: number) => void) => {
    fn(damage, ap)
    setDamage(0)
    setAp(0)
  }
  return (
    <Section title={tc.takeHit} actions={<ConceptInfo concept="takeHit" title={tc.takeHit} />}>
      <div className="flex gap-3">
        <Stepper
          label={tc.hitDamage}
          value={damage}
          min={0}
          onChange={setDamage}
          className="flex-1"
        />
        <Stepper label={tc.ap} value={ap} min={0} onChange={setAp} className="flex-1" />
      </div>
      {result && (
        <p role="status" className="mt-2 text-sm font-semibold">
          {!result.shaken
            ? tc.noEffect
            : result.wounds
              ? `${tc.hitWounds} ${result.wounds}${
                  result.play.incapacitated ? ` · ${t.combat.incapacitated}` : ''
                }`
              : tc.hitShaken}
        </p>
      )}
      {result?.shaken && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button onClick={() => finish(onApply)} className={BTN_PRIMARY}>
            {tc.apply}
          </button>
          {!c.rollDice &&
            c.wildCard &&
            Array.from({ length: result.wounds }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                onClick={() => finish((hit, by) => onSoaked(hit, by, n))}
                disabled={c.play.bennies < 1}
                className={BTN}
              >
                {tc.soakedOff} {n} ({tc.oneBenny})
              </button>
            ))}
          {c.rollDice && result.wounds > 0 && c.wildCard && (
            <button onClick={() => finish(onSoak)} disabled={c.play.bennies < 1} className={BTN}>
              {tc.soak}
            </button>
          )}
        </div>
      )}
    </Section>
  )
}

type Situation = { id: string; s: Situational; from: string; item?: string }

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
  const line = ({ s, item }: Situation) => {
    const what = s.trait ? traitLabel(s.trait) : (t.ext.stats[s.stat] ?? s.stat)
    return `${signed(s.add)} ${what}: ${resolveText(s.text, lang)}${item ? ` (${item})` : ''}`
  }
  const on = list.filter((x) => holding.has(x.id)).length
  return (
    <details className="mb-2 w-full text-sm">
      <summary className="cursor-pointer py-1">
        {t.ext.situational}
        {on > 0 && <strong className="ml-1 rounded-full bg-brass px-1.5 text-ink">{on}</strong>}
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
  const rollable = parseDamage(w.damage, c.attributes.strength) !== null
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
            {c.rollDice ? tc.attack : tc.spendShots}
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
        <OnOff
          on={w.ready}
          label={tc.ready}
          item={w.name}
          onChange={(ready) => onPatch({ ready })}
        />
        {c.trackAmmo && w.shots > 0 && (
          <span className="ml-auto flex items-center gap-2 text-sm">
            <span
              className={`tabular-nums ${w.ammo === 0 ? 'font-bold text-red-600 dark:text-red-400' : ''}`}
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
  rolls,
  onActivate,
  onBook,
}: {
  p: CharacterPower
  pp: number
  skill: CharacterSkill | undefined
  /** Costlier versions the character's Rank allows. */
  upgrades: Upgrade[]
  /** Whether the app rolls, or only takes the points. */
  rolls: boolean
  onActivate: (cost: number) => void
  /** Opens the spellbook at this power. */
  onBook: () => void
}) {
  const { t, uiLang } = useT()
  const tc = t.characters
  const lang = useContentLang()
  // Printed cost to start with; modifiers raise it on the spot.
  const [cost, setCost] = useState(Math.max(1, Math.trunc(firstNumber(p.pp))))
  const [version, setVersion] = useState(-1)
  const chosen = upgrades[version]
  const choose = (next: number) => {
    // Swap one version's surcharge for the other's, keeping typed modifiers.
    setCost((n) => Math.max(0, n - (chosen?.pp ?? 0) + (upgrades[next]?.pp ?? 0)))
    setVersion(next)
  }
  const name = powerName(p)
  return (
    <PlayCard
      title={name}
      icon={powerIcon(p.name)}
      badge={name !== p.name && p.name}
      keys={[p.key]}
      facts={[
        [tc.pp, p.pp],
        [tc.range, p.range],
        [tc.duration, p.duration],
        [tc.arcaneSkill, skill && `${skillName(skill, uiLang)} ${stepLabel(skill.step)}`],
      ]}
      note={[p.trapping, p.note].filter(Boolean).join('\n')}
    >
      {chosen && <p className="text-sm">{resolveText(chosen.text, lang)}</p>}
      <div className="flex flex-wrap items-end gap-2">
        {upgrades.length > 0 && (
          <Field label={t.ext.version} className="w-40">
            <select
              value={version}
              onChange={(e) => choose(Number(e.target.value))}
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
        <Stepper label={tc.cost} value={cost} min={0} onChange={setCost} className="w-40" />
        <button
          data-play
          onClick={() => onActivate(cost)}
          disabled={!skill || cost > pp}
          title={skill ? undefined : tc.arcaneSkill}
          className={`${BTN_PRIMARY} px-5`}
        >
          {rolls ? tc.activate : tc.payPP}
        </button>
        <button
          data-play
          onClick={onBook}
          aria-haspopup="dialog"
          className={`${BTN} flex items-center gap-2 px-3`}
        >
          <SpellBookIcon className="h-5 w-5" />
          {t.play.modifiersFor}
        </button>
        {!skill && <span className="text-xs text-red-500">{tc.arcaneSkill}: —</span>}
      </div>
    </PlayCard>
  )
}
