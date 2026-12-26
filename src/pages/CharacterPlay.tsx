import { useMemo, useState } from 'react'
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
  stepLabel,
  type ModPart,
} from '@/lib/dice'
import { EntryWindowProvider } from '@/components/EntryWindows'
import { DeadIcon, JokerIcon, ShakenIcon } from '@/components/icons'
import { RollCard, type Rolled } from '@/components/character/RollTray'
import {
  BTN,
  BTN_PRIMARY,
  EntryName,
  Field,
  INPUT,
  NumInput,
  Pips,
  Portrait,
  SaveWarning,
  Section,
  SELECT,
} from '@/components/character/ui'
import { NotFound } from '@/pages/CharacterSheet'
import {
  ATTRIBUTES,
  type Attribute,
  type Character,
  type CharacterPower,
  type CharacterSkill,
  type CharacterTrait,
  type CharacterWeapon,
  type PlayState,
} from '@/types/character'

const LOG_SIZE = 20

/**
 * Play mode: the sheet turned into a console. Everything here changes only the
 * character's `play` state (and ammunition); the build stays on the sheet.
 */
export function CharacterPlay() {
  const { id } = useParams()
  const characters = useCharacters((s) => s.characters)
  const c = characters.find((x) => x.id === id)
  // The log outlives switching characters: one person may run several.
  const [log, setLog] = useState<Rolled[]>([])
  if (!c) return <NotFound />
  return (
    <BookScopeContext.Provider value={c.books}>
      <EntryWindowProvider contextId={`play:${c.id}`}>
        {characters.length > 1 && <Switcher characters={characters} current={c.id} />}
        <Console key={c.id} c={c} log={log} setLog={setLog} />
      </EntryWindowProvider>
    </BookScopeContext.Provider>
  )
}

function Switcher({ characters, current }: { characters: Character[]; current: string }) {
  const { t } = useT()
  return (
    <nav aria-label={t.characters.otherCharacters} className="mb-3 flex gap-2 overflow-x-auto pb-1">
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
  c,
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
  const [modifier, setModifier] = useState(0)
  const [target, setTarget] = useState(4)

  const d = derive(c)
  const now = currentStats(c, d)
  const name = c.name || tc.unnamed

  const play = (p: Partial<PlayState>) =>
    update(c.id, (x) => ({ ...x, play: { ...x.play, ...p } }))

  /** Everything weighing on a Trait roll right now. */
  const partsFor = (opts: { attribute: Attribute; skillRef?: string }): ModPart[] => {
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
      { label: tc.part.manual, value: modifier },
    ]
  }

  const push = (entry: Omit<Rolled, 'id' | 'who' | 'characterId'>) =>
    setLog((l) => [{ id: newId(), who: name, characterId: c.id, ...entry }, ...l].slice(0, LOG_SIZE))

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
        ...partsFor({ attribute, skillRef: ref }),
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
      roll: rollDamage(formula, raise),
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
      partsFor({ attribute: arcane.attribute, skillRef: arcane.ref }),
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
    <div className="flex gap-2">
      <Field label={tc.modifier} className="flex-1">
        <span className="flex gap-1">
          <button
            onClick={() => setModifier((m) => m - 1)}
            aria-label={`${tc.modifier} −1`}
            className={BTN}
          >
            −
          </button>
          <NumInput
            value={modifier}
            onChange={setModifier}
            label={tc.modifier}
            className="text-center"
          />
          <button
            onClick={() => setModifier((m) => m + 1)}
            aria-label={`${tc.modifier} +1`}
            className={BTN}
          >
            +
          </button>
        </span>
      </Field>
      <Field label={tc.target} className="w-24">
        <NumInput value={target} min={1} onChange={setTarget} className="text-center" />
      </Field>
    </div>
  )

  const skills = c.skills
    .map((s) => ({ s, label: skillName(s, uiLang) }))
    .sort((a, b) => a.label.localeCompare(b.label))

  return (
    <div className="space-y-4">
      <SaveWarning failed={saveFailed} />

      <header className="flex flex-wrap items-center gap-3">
        <Portrait src={c.image} name={name} className="h-16 w-16" />
        <div className="mr-auto min-w-0">
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold">
            <span className="truncate">{name}</span>
            {c.wildCard && <JokerIcon className="h-5 w-5 shrink-0 text-brass" />}
          </h1>
          <p className="text-sm opacity-70">
            {[t.ranks[d.rank], c.ancestry.name, c.concept].filter(Boolean).join(' · ')}
          </p>
        </div>
        <dl className="flex gap-2 text-center">
          {(
            [
              [tc.pace, now.pace, now.pace !== d.pace],
              [tc.parry, now.parry, now.parry !== d.parry],
              [tc.toughness, d.armor ? `${d.toughness} (${d.armor})` : d.toughness, false],
            ] as const
          ).map(([label, value, changed]) => (
            <div
              key={label}
              className="st-stat st-panel flex min-w-[5rem] flex-col-reverse rounded border border-black/10 px-2 py-1 dark:border-white/10"
            >
              <dt className="text-xs opacity-70">{label}</dt>
              <dd
                className={`font-display text-2xl font-bold tabular-nums ${
                  changed ? 'text-red-600 dark:text-red-400' : ''
                }`}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <Link to={`/characters/${c.id}`} className={BTN}>
          {tc.sheet}
        </Link>
      </header>

      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1.15fr_1fr]">
        <div className="space-y-4">
          <Section
            title={tc.status}
            actions={
              <button
                onClick={() => {
                  play({ bennies: d.maxBennies })
                  showToast(tc.newSessionDone)
                }}
                title={tc.newSessionHint}
                className={BTN}
              >
                {tc.newSession}
              </button>
            }
          >
            <div className="space-y-3">
              <Pips
                label={tc.wounds}
                kind="wound"
                value={c.play.wounds}
                max={d.maxWounds}
                onChange={(wounds) => play({ wounds })}
              />
              <Pips
                label={tc.fatigue}
                kind="fatigue"
                value={c.play.fatigue}
                max={FATIGUE_LEVELS}
                onChange={(fatigue) => play({ fatigue })}
              />
              <div className="flex gap-2">
                <StatusButton
                  on={c.play.shaken}
                  onClick={() => play({ shaken: !c.play.shaken })}
                  icon={<ShakenIcon className="h-5 w-5" />}
                  label={t.combat.shaken}
                />
                <StatusButton
                  on={c.play.incapacitated}
                  onClick={() => play({ incapacitated: !c.play.incapacitated })}
                  icon={<DeadIcon className="h-5 w-5" />}
                  label={t.combat.incapacitated}
                />
              </div>
              {c.play.shaken && (
                <div className="flex flex-wrap gap-2">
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
                </div>
              )}
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={tc.states}>
                {Object.entries(t.combat.states).map(([state, label]) => {
                  const on = c.play.states.includes(state)
                  return (
                    <button
                      key={state}
                      onClick={() => toggleState(state)}
                      aria-pressed={on}
                      className={`rounded-full border px-2.5 py-1 text-xs ${
                        on
                          ? 'border-brass bg-brass font-semibold text-ink'
                          : 'border-black/20 opacity-80 hover:opacity-100 dark:border-white/20'
                      }`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
              <Counter
                label={tc.bennies}
                value={c.play.bennies}
                onChange={(bennies) => play({ bennies })}
                minus={tc.spendBenny}
                plus={tc.gainBenny}
                tokens
              />
              {(c.maxPP > 0 || c.powers.length > 0) && (
                <Counter
                  label={tc.powerPoints}
                  value={c.play.pp}
                  max={c.maxPP}
                  onChange={(pp) => play({ pp })}
                />
              )}
              <Counter
                label={tc.conviction}
                value={c.play.conviction}
                onChange={(conviction) => play({ conviction })}
              />
            </div>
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
        </div>

        <div className="space-y-4">
          <Section
            title={tc.traits}
            actions={<span className="text-xs opacity-60">{tc.traitsHint}</span>}
          >
            <div className="grid grid-cols-5 gap-1.5">
              {ATTRIBUTES.map((a) => (
                <button
                  key={a}
                  onClick={() => rollAttribute(a)}
                  className="st-trait min-w-0 rounded border border-black/15 px-1 py-2 text-center hover:border-blood hover:bg-blood/10 dark:border-white/15"
                >
                  <span className="block font-display text-lg font-bold">
                    {stepLabel(c.attributes[a])}
                  </span>
                  <span className="block truncate text-xs opacity-75">{tc.attr[a]}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {skills.map(({ s, label }) => (
                <button
                  key={s.id}
                  onClick={() =>
                    trait(label, s.step, partsFor({ attribute: s.attribute, skillRef: s.ref }))
                  }
                  className="st-trait flex min-w-0 items-center justify-between gap-2 rounded border border-black/15 px-2 py-1.5 text-left text-sm hover:border-blood hover:bg-blood/10 dark:border-white/15"
                >
                  <span className="truncate">{label}</span>
                  <span className="font-display font-bold">{stepLabel(s.step)}</span>
                </button>
              ))}
              <button
                onClick={() => trait(tc.unskilled, 0, partsFor({ attribute: 'smarts' }))}
                className="st-trait flex items-center justify-between gap-2 rounded border border-dashed border-black/25 px-2 py-1.5 text-left text-sm opacity-80 hover:border-blood hover:opacity-100 dark:border-white/25"
              >
                <span>{tc.unskilled}</span>
                <span className="font-display font-bold">d4−2</span>
              </button>
              <button
                onClick={run}
                className="st-trait flex items-center justify-between gap-2 rounded border border-dashed border-black/25 px-2 py-1.5 text-left text-sm opacity-80 hover:border-blood hover:opacity-100 dark:border-white/25"
              >
                <span>{tc.runRoll}</span>
                <span className="font-display font-bold">
                  {now.pace}+d{c.runningDie}
                </span>
              </button>
            </div>
          </Section>

          {c.weapons.length > 0 && (
            <Section title={tc.weapons}>
              <ul className="divide-y divide-black/10 dark:divide-white/10">
                {c.weapons.map((w) => (
                  <WeaponRow
                    key={w.id}
                    c={c}
                    w={w}
                    known={known}
                    onAttack={(shots) => attack(w, shots)}
                    onDamage={(raise) => damage(w, raise)}
                    onPatch={(p) =>
                      update(c.id, (x) => ({
                        ...x,
                        weapons: x.weapons.map((y) => (y.id === w.id ? { ...y, ...p } : y)),
                      }))
                    }
                  />
                ))}
              </ul>
            </Section>
          )}

          {c.powers.length > 0 && (
            <Section title={tc.powers}>
              <ul className="divide-y divide-black/10 dark:divide-white/10">
                {c.powers.map((p) => (
                  <PowerRow
                    key={p.id}
                    p={p}
                    pp={c.play.pp}
                    known={known}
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
          )}
        </div>

        <div className="space-y-4 md:col-span-2 xl:col-span-1">
          <Section
            title={tc.rolls}
            className="hidden md:block"
            actions={
              log.length > 0 && (
                <button onClick={() => setLog([])} className={BTN}>
                  {tc.clearRolls}
                </button>
              )
            }
          >
            {rollSettings}
            <div aria-live="polite" className="mt-3 max-h-[28rem] space-y-2 overflow-y-auto">
              {log.length === 0 ? (
                <p className="text-sm opacity-70">{tc.rollsEmpty}</p>
              ) : (
                log.map(card)
              )}
            </div>
          </Section>

          <ReadOnlyTraits title={tc.edges} rows={c.edges} known={known} />
          <ReadOnlyTraits title={tc.hindrances} rows={c.hindrances} known={known} />
          <ReadOnlyTraits title={tc.abilities} rows={c.abilities} known={known} />

          <Section title={tc.notes}>
            <textarea
              value={c.notes}
              onChange={(e) => {
                const notes = e.target.value
                update(c.id, (x) => ({ ...x, notes }))
              }}
              aria-label={tc.notes}
              className={`${INPUT} h-32 resize-y`}
            />
          </Section>
        </div>
      </div>

      {/* Phones: settings and the last result stay in reach at the bottom. */}
      <div className="st-panel sticky -bottom-4 z-20 -mx-3 space-y-2 border-t border-black/15 bg-parchment p-3 md:hidden dark:border-white/15 dark:bg-raised">
        {latest && card(latest, 0)}
        {rollSettings}
      </div>
    </div>
  )
}

function StatusButton({
  on,
  onClick,
  icon,
  label,
}: {
  on: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`flex flex-1 items-center justify-center gap-2 rounded border px-2 py-2 text-sm ${
        on
          ? 'border-blood bg-blood font-semibold text-on-accent'
          : 'border-black/20 opacity-80 hover:opacity-100 dark:border-white/20'
      }`}
    >
      {icon}
      {label}
    </button>
  )
}

function Counter({
  label,
  value,
  max,
  onChange,
  minus,
  plus,
  tokens,
}: {
  label: string
  value: number
  max?: number
  onChange: (n: number) => void
  minus?: string
  plus?: string
  /** Draw the value as poker chips. */
  tokens?: boolean
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-24 shrink-0 text-sm">{label}</span>
      <button
        onClick={() => onChange(value - 1)}
        disabled={value <= 0}
        aria-label={minus ?? `${label} −1`}
        title={minus}
        className={`${BTN} h-8 w-8 !p-0`}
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
        className={`${BTN} h-8 w-8 !p-0`}
      >
        +
      </button>
      {tokens && (
        <span aria-hidden className="flex min-w-0 flex-wrap gap-1">
          {Array.from({ length: Math.min(value, 8) }, (_, i) => (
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
    <Section title={tc.takeHit}>
      <div className="flex flex-wrap items-end gap-2">
        <Field label={tc.hitDamage} className="w-20">
          <NumInput value={damage} min={0} onChange={setDamage} />
        </Field>
        <Field label={tc.ap} className="w-20">
          <NumInput value={ap} min={0} onChange={setAp} />
        </Field>
        {result && (
          <p role="status" className="py-1 text-sm font-semibold">
            {!result.shaken
              ? tc.noEffect
              : result.wounds
                ? `${tc.hitWounds} ${result.wounds}${
                    result.play.incapacitated ? ` · ${t.combat.incapacitated}` : ''
                  }`
                : tc.hitShaken}
          </p>
        )}
      </div>
      {result?.shaken && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button onClick={() => finish(onApply)} className={BTN_PRIMARY}>
            {tc.apply}
          </button>
          {result.wounds > 0 && c.wildCard && (
            <button
              onClick={() => finish(onSoak)}
              disabled={c.play.bennies < 1}
              className={BTN}
            >
              {tc.soak}
            </button>
          )}
        </div>
      )}
    </Section>
  )
}

function WeaponRow({
  c,
  w,
  known,
  onAttack,
  onDamage,
  onPatch,
}: {
  c: Character
  w: CharacterWeapon
  known: Set<string>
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
    w.damage,
    w.ap && `${tc.ap} ${w.ap}`,
    w.range,
    w.rof && `${tc.rof} ${w.rof}`,
    w.parry !== 0 && `${tc.parryBonus} ${w.parry > 0 ? '+' : ''}${w.parry}`,
  ].filter(Boolean)
  return (
    <li className="space-y-1.5 py-2.5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <EntryName name={w.name} entryKey={w.key} known={known} />
        <span className="text-xs opacity-75">{facts.join(' · ')}</span>
        <label className="ml-auto flex items-center gap-1 text-xs">
          <input
            type="checkbox"
            checked={w.ready}
            onChange={(e) => onPatch({ ready: e.target.checked })}
            style={{ accentColor: 'var(--st-accent)' }}
          />
          {tc.ready}
        </label>
      </div>
      {w.note && <p className="text-xs opacity-75">{w.note}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => onAttack(shots)} className={BTN_PRIMARY}>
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
                className={`h-7 w-7 rounded border text-xs ${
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
            <button onClick={() => onDamage(false)} className={BTN}>
              {tc.damage}
            </button>
            <button onClick={() => onDamage(true)} className={BTN}>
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
              className={BTN}
            >
              {tc.reload}
            </button>
          </span>
        )}
      </div>
    </li>
  )
}

function PowerRow({
  p,
  pp,
  known,
  skill,
  upgrades,
  onActivate,
}: {
  p: CharacterPower
  pp: number
  known: Set<string>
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
  return (
    <li className="flex flex-wrap items-center gap-2 py-2.5 first:pt-0 last:pb-0">
      <div className="mr-auto min-w-0">
        <EntryName name={p.name} entryKey={p.key} known={known} />
        <p className="text-xs opacity-75">
          {[p.pp && `${tc.pp} ${p.pp}`, p.range, p.duration, p.note]
            .concat(skill && p.source ? skillName(skill, uiLang) : [])
            .filter(Boolean)
            .join(' · ')}
        </p>
        {chosen && <p className="text-xs">{resolveText(chosen.text, lang)}</p>}
      </div>
      {upgrades.length > 0 && (
        <Field label={t.ext.version} className="w-36">
          <select
            value={version}
            onChange={(e) => choose(Number(e.target.value))}
            className={SELECT}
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
      <Field label={tc.cost} className="w-16">
        <NumInput value={cost} min={0} onChange={setCost} />
      </Field>
      <button
        onClick={() => onActivate(cost)}
        disabled={!skill || cost > pp}
        title={skill ? undefined : tc.arcaneSkill}
        className={`${BTN_PRIMARY} self-end`}
      >
        {tc.activate}
      </button>
    </li>
  )
}

function ReadOnlyTraits({
  title,
  rows,
  known,
}: {
  title: string
  rows: CharacterTrait[]
  known: Set<string>
}) {
  if (rows.length === 0) return null
  return (
    <Section title={title}>
      <ul className="space-y-1 text-sm">
        {rows.map((r) => (
          <li key={r.id}>
            <EntryName name={r.name} entryKey={r.key} known={known} />
            {r.note && <span className="opacity-75">: {r.note}</span>}
          </li>
        ))}
      </ul>
    </Section>
  )
}
