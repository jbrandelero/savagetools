import { useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCharacters } from '@/store/useCharacters'
import { BookScopeContext } from '@/hooks/bookScope'
import { useToast } from '@/store/useToast'
import { useContentLang, useResolvedEntries, useT } from '@/hooks'
import { newId } from '@/lib/id'
import { resolveText } from '@/lib/localized'
import { powerSkill, upgradesAt, type Upgrade } from '@/lib/powerExtras'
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
import { hasEffects } from '@/lib/effects'
import { attributeRollNames, equipped, itemEffects, rollBonus } from '@/lib/equipped'
import { EntryWindowProvider } from '@/components/EntryWindows'
import { DeadIcon, FullscreenIcon, JokerIcon, ShakenIcon } from '@/components/icons'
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
  InfoButton,
  KnownKeys,
  Stepper,
  Tile,
  type Concept,
} from '@/components/character/playUi'
import { PlayShell, useFullscreen } from '@/components/character/PlayShell'
import { useMedia } from '@/hooks/useMedia'
import type { playEn } from '@/i18n/play'
import { NotFound } from '@/pages/CharacterSheet'
import {
  ATTRIBUTES,
  type Attribute,
  type Character,
  type CharacterPower,
  type CharacterSkill,
  type CharacterTrait,
  type CharacterWeapon,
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
  const known = useMemo(() => new Set(entries.map((e) => e.key)), [entries])
  const fullscreen = useFullscreen()
  const sideStatus = useMedia('(min-width: 768px)')
  const sideRolls = useMedia('(min-width: 1024px)')
  const [tab, setTab] = useState<Tab>('traits')
  const [modifier, setModifier] = useState(0)
  const [target, setTarget] = useState(4)

  // Reads go through what is in use; `update` always gets the plain sheet.
  const c = equipped(sheet)
  const d = derive(c)
  const now = currentStats(c, d)
  const name = c.name || tc.unnamed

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
      { label: tc.part.manual, value: modifier },
    ]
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

  const attack = (w: CharacterWeapon, shots: number) => {
    const bullets = c.trackAmmo && w.shots > 0 ? bulletsFor(shots) : 0
    if (bullets > w.ammo) return showToast(tc.noAmmo)
    const { skill, ref } = attackSkill(c, w)
    const attribute = skill?.attribute ?? catalogSkill(ref)?.attribute ?? 'agility'
    trait(
      `${tc.attack}: ${w.name}`,
      skill?.step ?? 0,
      [
        ...partsFor({ attribute, skillRef: ref, skill }),
        { label: w.name, value: w.effects?.attack ?? 0 },
        { label: tc.part.recoil, value: shots > 1 ? -2 : 0 },
        // Only ranged weapons lose accuracy; melee damage is capped instead.
        {
          label: tc.part.weapon,
          value: ref === 'shooting' ? 0 - strengthGap(c, w.minStr) : 0,
        },
      ],
      { count: shots, target: isRanged(w) ? 4 : target },
    )
    if (bullets)
      update(c.id, (x) => ({
        ...x,
        weapons: x.weapons.map((y) => (y.id === w.id ? { ...y, ammo: y.ammo - bullets } : y)),
      }))
  }

  const damage = (w: CharacterWeapon, raise: boolean) => {
    const formula = parseDamage(w.damage, c.attributes.strength)
    if (!formula) return
    push({
      label: `${tc.damage}: ${w.name}${raise ? ` ${tc.withRaise}` : ''}`,
      roll: rollDamage(formula, raise, {
        raiseDie: (w.effects?.raiseDie ?? 0) + (isRanged(w) ? 0 : c.meleeRaiseDie),
        raiseDamage: w.effects?.raiseDamage,
      }),
      target,
      ap: w.ap,
    })
  }

  const activate = (p: CharacterPower, cost: number) => {
    const arcane = powerSkill(c, p)
    if (!arcane) return
    trait(
      `${p.name} (${skillName(arcane, uiLang)})`,
      arcane.step,
      partsFor({ attribute: arcane.attribute, skillRef: arcane.ref, skill: arcane }),
      { target: 4, power: { cost, paid: false } },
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

  const rollSettings = (
    <div className="flex flex-wrap gap-x-3">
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
        <div className="grid grid-cols-2 gap-2">
          <Tile
            on={c.play.shaken}
            onClick={() => play({ shaken: !c.play.shaken })}
            info={<ConceptInfo concept="shaken" title={t.combat.shaken} className="w-9" />}
          >
            {t.combat.shaken}
          </Tile>
          <Tile
            on={c.play.incapacitated}
            onClick={() => play({ incapacitated: !c.play.incapacitated })}
            info={
              <ConceptInfo concept="incapacitated" title={t.combat.incapacitated} className="w-9" />
            }
          >
            {t.combat.incapacitated}
          </Tile>
          {c.play.shaken && (
            <>
              <button onClick={() => rollAttribute('spirit', { target: 4 })} className={BTN}>
                {tc.spiritRoll}
              </button>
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
              info={<ConceptInfo concept={state} title={t.combat.states[state]} className="w-9" />}
            >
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
      </div>
    </Section>
  )

  const traits = (
    <Section
      title={tc.traits}
      actions={<span className="text-xs opacity-60">{tc.traitsHint}</span>}
    >
      <div className="grid grid-cols-5 gap-1.5">
        {ATTRIBUTES.map((a) => (
          <Tile
            key={a}
            stacked
            onClick={() => rollAttribute(a)}
            info={<ConceptInfo concept={a} title={tc.attr[a]} className="w-full" />}
          >
            <span className="font-display text-xl font-bold leading-none">
              {stepLabel(c.attributes[a])}
            </span>
            <span className="max-w-full truncate text-xs opacity-75">{tc.attr[a]}</span>
          </Tile>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-1.5">
        {skills.map(({ s, label }) => (
          <Tile
            key={s.id}
            onClick={() =>
              trait(label, s.step, partsFor({ attribute: s.attribute, skillRef: s.ref, skill: s }))
            }
            info={
              <InfoButton
                title={label}
                keys={[s.key, s.ref && `skill:${s.ref}`]}
                text={`${t.play.linkedTo} ${tc.attr[s.attribute]}.\n${t.play.noText}`}
              />
            }
          >
            <TraitFace label={label} die={stepLabel(s.step)} />
          </Tile>
        ))}
        <Tile
          dashed
          onClick={() => trait(tc.unskilled, 0, partsFor({ attribute: 'smarts', skillRef: 'unskilled' }))}
          info={<ConceptInfo concept="unskilled" title={tc.unskilled} />}
        >
          <TraitFace label={tc.unskilled} die="d4−2" />
        </Tile>
        <Tile dashed onClick={run} info={<ConceptInfo concept="run" title={tc.runRoll} />}>
          <TraitFace label={tc.runRoll} die={`${now.pace}+d${c.runningDie}`} />
        </Tile>
      </div>
    </Section>
  )

  const combat = (
    <>
      <Section title={tc.weapons}>
        {c.weapons.length === 0 && <p className="text-sm opacity-70">{t.play.noWeapons}</p>}
        <ul className="divide-y divide-black/10 dark:divide-white/10">
          {c.weapons.map((w) => (
            <WeaponRow
              key={w.id}
              c={c}
              w={w}
              onAttack={(shots) => attack(w, shots)}
              onDamage={(raise) => damage(w, raise)}
              onPatch={(p) => patchRow('weapons', w.id, p)}
            />
          ))}
        </ul>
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
      />
    </>
  )

  const powers = (
    <Section title={tc.powers}>
      <ul className="divide-y divide-black/10 dark:divide-white/10">
        {c.powers.map((p) => (
          <PowerRow
            key={p.id}
            p={p}
            pp={c.play.pp}
            skill={powerSkill(c, p)}
            upgrades={upgradesAt(
              entries.find((e) => e.key === p.key),
              d.rank,
            )}
            onActivate={(cost) => activate(p, cost)}
          />
        ))}
      </ul>
    </Section>
  )

  const edges = (
    <>
      <TraitList title={tc.edges} rows={c.edges} />
      <TraitList title={tc.hindrances} rows={c.hindrances} />
      <TraitList
        title={tc.abilities}
        rows={
          c.ancestry.name
            ? [{ id: 'ancestry', key: c.ancestry.key, name: c.ancestry.name }, ...c.abilities]
            : c.abilities
        }
      />
      {!c.edges.length && !c.hindrances.length && !c.abilities.length && !c.ancestry.name && (
        <p className="text-sm opacity-70">{t.play.nothing}</p>
      )}
    </>
  )

  const gear = (
    <>
      {c.armor.length > 0 && (
        <Section title={tc.armor}>
          <ul className="divide-y divide-black/10 dark:divide-white/10">
            {c.armor.map((a) => {
              const facts = [
                a.note,
                a.armor !== 0 && `${tc.armorValue} +${a.armor}`,
                a.parry !== 0 && `${tc.parryBonus} ${signed(a.parry)}`,
                tc.slots[a.slot],
              ]
              return (
                <ItemLine
                  key={a.id}
                  item={a}
                  facts={facts}
                  action={
                    <OnOff
                      on={a.equipped}
                      label={tc.equipped}
                      item={a.name}
                      onChange={(equipped) => patchRow('armor', a.id, { equipped })}
                    />
                  }
                />
              )
            })}
          </ul>
        </Section>
      )}
      {c.gear.length > 0 && (
        <Section title={tc.gear}>
          <ul className="divide-y divide-black/10 dark:divide-white/10">
            {c.gear.map((g) => (
              <ItemLine
                key={g.id}
                item={g}
                facts={[g.note]}
                action={
                  <>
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
                  </>
                }
              />
            ))}
          </ul>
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
    ...(!sideRolls && { rolls: <Section title={tc.rolls}>{history}</Section> }),
  } as Partial<Record<Tab, ReactNode>>
  // The chosen tab may become a column when the tablet turns.
  const current = tabs[tab] ? tab : 'traits'

  const stats: [Concept, string, ReactNode, boolean][] = [
    ['pace', tc.pace, now.pace, now.pace !== d.pace],
    ['parry', tc.parry, now.parry, now.parry !== d.parry],
    ['toughness', tc.toughness, d.armor ? `${d.toughness} (${d.armor})` : d.toughness, false],
  ]

  return (
    <KnownKeys.Provider value={known}>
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
              className="st-stat flex flex-1 items-center rounded border border-black/10 pl-2.5 dark:border-white/10"
            >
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
        {sideStatus && <div className={`${PANE} w-[20.5rem] shrink-0`}>{status}</div>}
        <main className="st-main flex min-w-0 flex-1 flex-col">
          <div
            role="tablist"
            className="flex shrink-0 overflow-x-auto border-b border-black/10 dark:border-white/10"
          >
            {(Object.keys(tabs) as Tab[]).map((key) => (
              <button
                key={key}
                role="tab"
                aria-selected={key === current}
                onClick={(e) => {
                  setTab(key)
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' })
                }}
                className={`shrink-0 grow border-b-2 px-1.5 text-sm ${
                  key === current
                    ? 'border-blood font-semibold'
                    : 'border-transparent opacity-75 hover:opacity-100'
                }`}
              >
                {t.play.tabs[key]}
              </button>
            ))}
          </div>
          {/* Keyed so each tab starts at its top. */}
          <div key={current} role="tabpanel" className={`${PANE} min-h-0 flex-1 space-y-3`}>
            {tabs[current]}
          </div>
        </main>
        {sideRolls && (
          <div className={`${PANE} w-[18rem] shrink-0`}>
            <Section title={tc.rolls}>
              {rollSettings}
              <div className="mt-3">{history}</div>
            </Section>
          </div>
        )}
      </div>

      {/* Upright tablets and phones: the dice stay in reach at the bottom. */}
      {!sideRolls && (
        <div className="st-panel grid max-h-[45dvh] shrink-0 items-end gap-3 overflow-y-auto border-t border-black/15 p-3 md:grid-cols-2 dark:border-white/15 dark:bg-raised">
          <div aria-live="polite" className="empty:hidden md:order-last">
            {latest && card(latest, 0)}
          </div>
          {rollSettings}
        </div>
      )}
    </KnownKeys.Provider>
  )
}

const PANE = 'overflow-y-auto overscroll-contain p-3'
/** Info button beside a small label. */
const MINI = '!min-h-0 h-7 w-9'

type Tab = keyof typeof playEn.tabs

function TraitFace({ label, die }: { label: string; die: string }) {
  return (
    <>
      <span className="line-clamp-2 min-w-0 flex-1 break-words">{label}</span>
      <span className="shrink-0 font-display text-base font-bold">{die}</span>
    </>
  )
}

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
        {props.label}
        <ConceptInfo
          concept={props.kind === 'wound' ? 'wounds' : 'fatigue'}
          title={props.label}
          className={MINI}
        />
      </div>
      <Pips {...props} />
    </div>
  )
}

function PlusMinus({
  label,
  value,
  max,
  onChange,
  minus,
  plus,
}: {
  label: string
  value: number
  max?: number
  onChange: (n: number) => void
  minus?: string
  plus?: string
}) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      <button
        onClick={() => onChange(value - 1)}
        disabled={value <= 0}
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
        <span className="min-w-0 text-sm">{rest.label}</span>
        <ConceptInfo concept={concept} title={rest.label} className="w-9" />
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
}: {
  c: Character
  onApply: (damage: number, ap: number) => void
  onSoak: (damage: number, ap: number) => void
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
          {result.wounds > 0 && c.wildCard && (
            <button onClick={() => finish(onSoak)} disabled={c.play.bennies < 1} className={BTN}>
              {tc.soak}
            </button>
          )}
        </div>
      )}
    </Section>
  )
}

/** Name, facts and info button shared by everything a character owns. */
function ItemLine({
  item,
  facts,
  action,
  children,
}: {
  item: {
    key?: string
    name: string
    note?: string
    mods?: ItemMod[]
    options?: TraitOption[]
  }
  facts: (string | false | undefined)[]
  action?: ReactNode
  children?: ReactNode
}) {
  const line = facts.filter(Boolean).join(' · ')
  return (
    <li className="space-y-2 py-2 first:pt-0 last:pb-0">
      <div className="flex items-center gap-1">
        <InfoButton title={item.name} keys={[item.key]} text={item.note || line} />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{item.name}</p>
          {line && <p className="text-xs opacity-75">{line}</p>}
          {/* What only counts at times has to be read at the table. */}
          {[
            ...(item.mods ?? []).map((m) => [m.id, m.name, m.note]),
            ...(item.options ?? []).map((o) => [o.id, o.name, o.text]),
          ].map(([id, name, text]) => (
            <p key={id} className="text-xs">
              <strong className="font-semibold">{name}</strong>
              {text && <span className="opacity-75">: {text}</span>}
            </p>
          ))}
        </div>
        {action}
      </div>
      {children}
    </li>
  )
}

function WeaponRow({
  c,
  w,
  onAttack,
  onDamage,
  onPatch,
}: {
  c: Character
  w: CharacterWeapon
  onAttack: (shots: number) => void
  onDamage: (raise: boolean) => void
  onPatch: (p: Partial<CharacterWeapon>) => void
}) {
  const { t } = useT()
  const tc = t.characters
  const rof = isRanged(w) ? Math.min(6, Math.max(1, Math.trunc(firstNumber(w.rof)) || 1)) : 1
  const [chosen, setShots] = useState(1)
  const shots = Math.min(chosen, rof)
  const rollable = parseDamage(w.damage, c.attributes.strength) !== null
  const facts = [
    !!w.effects?.attack && `${tc.attack} ${signed(w.effects.attack)}`,
    w.damage,
    w.ap && `${tc.ap} ${w.ap}`,
    w.range,
    w.rof && `${tc.rof} ${w.rof}`,
    w.parry !== 0 && `${tc.parryBonus} ${signed(w.parry)}`,
    w.note,
  ]
  return (
    <ItemLine
      item={w}
      facts={facts}
      action={
        <OnOff
          on={w.ready}
          label={tc.ready}
          item={w.name}
          onChange={(ready) => onPatch({ ready })}
        />
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => onAttack(shots)} className={`${BTN_PRIMARY} px-5`}>
          {tc.attack}
        </button>
        {rof > 1 && (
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
        {rollable && (
          <>
            <button onClick={() => onDamage(false)} className={`${BTN} px-3`}>
              {tc.damage}
            </button>
            <button onClick={() => onDamage(true)} className={`${BTN} px-3`}>
              {tc.withRaise}
            </button>
          </>
        )}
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
    </ItemLine>
  )
}

function PowerRow({
  p,
  pp,
  skill,
  upgrades,
  onActivate,
}: {
  p: CharacterPower
  pp: number
  skill: CharacterSkill | undefined
  /** Costlier versions the character's Rank allows. */
  upgrades: Upgrade[]
  onActivate: (cost: number) => void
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
  const facts = [p.pp && `${tc.pp} ${p.pp}`, p.range, p.duration, p.note].concat(
    skill && p.source ? skillName(skill, uiLang) : [],
  )
  return (
    <ItemLine item={p} facts={facts}>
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
          onClick={() => onActivate(cost)}
          disabled={!skill || cost > pp}
          title={skill ? undefined : tc.arcaneSkill}
          className={`${BTN_PRIMARY} px-5`}
        >
          {tc.activate}
        </button>
        {!skill && <span className="text-xs text-red-500">{tc.arcaneSkill}: —</span>}
      </div>
    </ItemLine>
  )
}

function TraitList({ title, rows }: { title: string; rows: CharacterTrait[] }) {
  const { t } = useT()
  if (rows.length === 0) return null
  return (
    <Section title={title}>
      <ul className="divide-y divide-black/10 dark:divide-white/10">
        {rows.map((r) => (
          <ItemLine key={r.id} item={r} facts={[r.severity && t.characters[r.severity], r.note]} />
        ))}
      </ul>
    </Section>
  )
}
