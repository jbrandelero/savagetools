import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '@/components/Icon'
import { GameIcon, type IconName } from '@/components/GameIcon'
import { useT } from '@/hooks'
import { raises, signed, stepLabel, type ModPart } from '@/lib/dice'
import { powerName } from '@/lib/powerExtras'
import { attackSkill, firstNumber, isRanged, skillName } from '@/lib/swade'
import { powerIcon, skillIcon, weaponIcon } from '@/lib/playIcons'
import {
  actionCount,
  endTurn,
  forReaction,
  FREE_ACTIONS,
  isRepeat,
  MAX_ACTIONS,
  planned,
  toAction,
  TURN_LISTS,
  turnValue,
  type PlannedAction,
  type RollKind,
  type Turn,
  type TurnList,
  type TurnPlan,
  type TurnToggle,
} from '@/lib/turn'
import type { ActionGroup, ActionKind } from '@/i18n/action'
import { JokerIcon, RaiseIcon } from '@/components/icons'
import { Explain, PlusMinus } from './playUi'
import { outcome, type Rolled } from './RollTray'
import { RollSummary, TurnChoice, TurnSwitch } from './turnUi'
import { RadialMenu } from './RadialMenu'
import { BTN, BTN_PRIMARY } from './ui'
import {
  ATTRIBUTES,
  type Attribute,
  type Character,
  type CharacterPower,
  type CharacterSkill,
  type CharacterWeapon,
} from '@/types/character'

export const ICON: Record<ActionKind, IconName> = {
  attack: 'crossed-swords',
  shoot: 'pistol-gun',
  power: 'magic-swirl',
  support: 'conversation',
  test: 'imp-laugh',
  grapple: 'spider-web',
  push: 'biceps',
  disarm: 'broken-shield',
  suppress: 'thrown-daggers',
  finish: 'dead-head',
  defend: 'shield',
  aim: 'helmet-head-shot',
  hold: 'sleepy',
  free: 'rope-coil',
  reload: 'gear-hammer',
  trait: 'skills',
  evade: 'acrobatic',
  other: 'backpack',
  area: 'flame',
  crush: 'gauntlet',
  wild: 'screaming',
  desperate: 'battle-axe',
  called: 'bullseye',
  touch: 'spark-spirit',
  nonlethal: 'knocked-out-stars',
  charge: 'horse-head',
  offhand: 'plain-dagger',
  smash: 'warhammer',
  firstaid: 'healing',
  move: 'greaves',
  run: 'sprint',
  stand: 'person',
  drop: 'falling',
  withdraw: 'running-shoe',
  recover: 'heart-beats',
  pass: 'meditation',
  draw: 'broadsword',
  quick: 'talk',
  resist: 'bolt-shield',
  interrupt: 'sword-clash',
  freeAttack: 'crossed-swords',
}

export const GROUPS: [ActionGroup, ActionKind[]][] = [
  ['fight', ['attack', 'shoot', 'power', 'area', 'disarm', 'grapple', 'crush', 'push', 'suppress', 'finish', 'touch', 'smash']],
  ['maneuver', ['wild', 'desperate', 'called', 'nonlethal', 'charge', 'offhand']],
  ['team', ['support', 'test', 'firstaid']],
  ['move', ['move', 'run', 'stand', 'drop', 'withdraw']],
  ['stance', ['recover', 'free', 'defend', 'aim', 'hold', 'pass']],
  ['rest', ['trait', 'draw', 'reload', 'other', 'quick']],
  ['react', ['evade', 'resist', 'interrupt', 'freeAttack']],
]
const REACTIONS = GROUPS[GROUPS.length - 1][1]
/** The first screen has only what costs an action; how to attack is decided in the attack. */
const pageOf = (free: boolean): [ActionGroup, ActionKind[]][] =>
  GROUPS.filter(([group]) => group !== 'maneuver')
    .map(([group, kinds]): [ActionGroup, ActionKind[]] => [
      group,
      kinds.filter((k) => k !== 'withdraw' && FREE_ACTIONS.includes(k) === free),
    ])
    .filter(([, kinds]) => kinds.length > 0)
const COSTLY = pageOf(false)
const FREE = pageOf(true)

/** Where the core book explains each one. */
export const ACTION_RULE: Partial<Record<ActionKind, string>> = {
  attack: 'melee-attacks',
  shoot: 'ranged-attacks',
  area: 'area-effect-attacks',
  disarm: 'disarm',
  grapple: 'grappling',
  crush: 'grappling',
  push: 'push',
  suppress: 'suppressive-fire',
  finish: 'coup-de-grace',
  wild: 'wild-attack',
  desperate: 'desperate-attacks',
  called: 'called-shots',
  touch: 'touch-attack',
  nonlethal: 'nonlethal-damage',
  charge: 'the-charge',
  offhand: 'off-hand-attacks',
  smash: 'breaking-things',
  support: 'support',
  test: 'test',
  firstaid: 'healing',
  move: 'movement',
  run: 'movement',
  stand: 'prone',
  drop: 'prone',
  withdraw: 'withdrawing-from-melee',
  recover: 'shaken',
  free: 'bound-and-entangled',
  defend: 'defend',
  aim: 'aim',
  hold: 'hold',
  draw: 'readying-weapons',
  reload: 'reloading',
  other: 'actions',
  quick: 'free-actions',
  evade: 'evasion',
  interrupt: 'hold',
  freeAttack: 'free-attacks',
}

/** The ones that are another action with something decided beforehand. */
const BASE: Partial<Record<ActionKind, ActionKind>> = {
  area: 'shoot',
  wild: 'attack',
  desperate: 'attack',
  called: 'attack',
  touch: 'attack',
  nonlethal: 'attack',
  charge: 'attack',
  offhand: 'attack',
  smash: 'attack',
  freeAttack: 'attack',
  resist: 'trait',
}

/** What may weigh on each action, the commonest first. */
const LISTS: Partial<Record<ActionKind, TurnList[]>> = {
  attack: ['gang', 'called', 'cover', 'light', 'scale', 'desperate', 'support'],
  shoot: ['range', 'cover', 'light', 'called', 'scale', 'speed', 'support'],
  disarm: ['called', 'gang', 'range', 'cover', 'light', 'support'],
  suppress: ['range', 'light', 'cover', 'support'],
  grapple: ['gang', 'scale', 'support'],
  push: ['scale', 'support'],
  test: ['support'],
  support: ['support'],
  trait: ['light', 'support'],
  power: ['light', 'support'],
  free: ['support'],
}
const SWITCHES: Partial<Record<ActionKind, TurnToggle[]>> = {
  attack: ['wild', 'vulnerableFoe', 'drop', 'unarmedFoe', 'proneFoe', 'twoWeapons', 'offhand', 'flatBlade', 'charge'],
  shoot: ['aim', 'vulnerableFoe', 'drop', 'proneFoe', 'closeQuarters', 'burst', 'snapfire', 'unstable'],
  disarm: ['vulnerableFoe', 'drop'],
  suppress: ['unstable'],
}
const OPPOSED: ActionKind[] = ['test', 'grapple', 'push', 'interrupt']

export interface PowerFoot {
  roll: HTMLElement | null
  button: HTMLElement | null
  onUse: () => void
}

export interface ActionDialogProps {
  c: Character
  turn: Turn
  onTurn: (turn: Turn) => void
  /** Begins the turn with what was planned. */
  onStart: () => void
  target: number
  onTarget: (n: number) => void
  /** Bare hands and what the sheet has. */
  weapons: CharacterWeapon[]
  skills: { s: CharacterSkill; label: string }[]
  partsFor: (o: {
    attribute: Attribute
    skillRef?: string
    skill?: CharacterSkill
    kind?: RollKind
  }) => ModPart[]
  attackParts: (w: CharacterWeapon, shots: number) => ModPart[]
  /** False when it could not be done, for lack of ammunition. */
  onAttack: (w: CharacterWeapon, shots: number, parts: ModPart[]) => boolean
  onSuppress: (w: CharacterWeapon, parts: ModPart[]) => boolean
  onDamage: (w: CharacterWeapon, raise: boolean) => void
  /** What the damage rolls, plain and with a raise, and what the raise adds; nothing when the text is not a roll. */
  damageDice: (w: CharacterWeapon) => { base: string; raised: string; raise: string } | undefined
  onRun: () => void
  pace: string
  onState: (state: 'shaken' | 'stunned' | 'prone', on: boolean) => void
  onTrait: (label: string, step: number, parts: ModPart[], target: number) => void
  onWeapon: (id: string, p: Partial<CharacterWeapon>) => void
  /** The card of a power; `foot` is where its roll and the button to cast it go. */
  power: (p: CharacterPower, foot: PowerFoot) => ReactNode
  powerId: string | undefined
  onPower: (id: string) => void
  /** Whether the power has to touch its target. */
  byTouch: (p: CharacterPower) => boolean
  /** The hand-given modifier. */
  manual: ReactNode
  /** Modifiers that count only in some situations. */
  extras: ReactNode
  latest: Rolled | undefined
  card: (r: Rolled) => ReactNode
  onClose: () => void
}

/** The player's whole turn: choose the actions, then take them one by one. */
export function ActionDialog(props: ActionDialogProps) {
  const { c, turn, onTurn, onClose } = props
  const { t } = useT()
  const ta = t.action
  const [free, setFree] = useState(false)
  const [reaction, setReaction] = useState<{ id: number; kind: ActionKind }>()
  const panel = useRef<HTMLDivElement>(null)
  /** With what the last action was taken, for an equal attack to start from. */
  const used = useRef<Used>({ shots: 1 })

  useEffect(() => {
    const was = document.activeElement
    panel.current?.focus()
    return () => {
      if (was instanceof HTMLElement) was.focus()
    }
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Cards and the spellbook on top take the key first.
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (document.querySelector('[data-info-card], [data-spellbook]')) return
      onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const queue = turn.plan?.queue ?? []
  const at = turn.plan?.at
  const step = at === undefined ? undefined : queue[at]
  const last = at === queue.length - 1
  const count = actionCount(queue)
  const plan = (p: Partial<TurnPlan>) => onTurn({ ...turn, plan: { queue, ...turn.plan, ...p } })
  const joker = !!turn.plan?.joker

  const marked = (more: Partial<Turn>): Turn => ({
    ...turn,
    ...more,
    plan: {
      ...turn.plan,
      queue: queue.map((a, i) => (i === at ? { ...a, done: true } : a)),
      at,
    },
  })
  /** The turn is over, and so is the window's use. */
  const finish = (from: Turn) => {
    onTurn(endTurn(from))
    onClose()
  }
  const onward = (from: Turn) =>
    last || at === undefined ? finish(from) : onTurn(toAction(from, at + 1))

  const states = c.play.states
  const canRecover = c.play.shaken || states.includes('stunned')
  const has = (...kinds: ActionKind[]) => queue.some((a) => kinds.includes(a.kind))
  const guns = props.weapons.some((w) => w.shots > 0)
  /** Why it cannot be chosen now. */
  const barred = (k: ActionKind): string | undefined => {
    if (k === 'power' && !c.powers.length) return ta.noPower
    if (k === 'suppress' && !props.weapons.some((w) => isRanged(w) && w.shots > 0)) return ta.noWeapon
    if (k === 'reload' && !guns) return ta.noWeapon
    if (k === 'draw' && !c.weapons.length) return ta.handGone
    if (k === 'recover' && !canRecover) return ta.onlyShaken
    if (!FREE_ACTIONS.includes(k) && count >= MAX_ACTIONS) return ta.tooMany
    return undefined
  }
  const warnings = [
    c.play.incapacitated && ta.warn.incapacitated,
    states.includes('stunned') && !has('recover') && ta.warn.stunned,
    c.play.shaken && count > 0 && !has('recover') && ta.warn.shaken,
    states.includes('bound') && queue.some((a) => !a.free && a.kind !== 'free') && ta.warn.bound,
    has('defend') && (count > 1 || has('run')) && ta.warn.defendAlone,
    has('aim') && (count > 1 || has('move', 'run', 'stand', 'withdraw')) && ta.warn.aimAlone,
    count > MAX_ACTIONS && ta.tooMany,
  ].filter((x): x is string => !!x)

  const catalogue = (
    <div className="space-y-5">
      {free && (
        <button onClick={() => setFree(false)} className={`${BTN} min-h-11 px-3`}>
          <Icon name="left" /> {ta.back}
        </button>
      )}
      {(free ? FREE : COSTLY).map(([group, kinds]) => (
        <section key={group}>
          <h3 className={HEAD}>{ta.groups[group]}</h3>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
            {kinds.map((k) => {
              const why = barred(k)
              const times = queue.filter((a) => a.kind === k).length
              return (
                <Explain
                  key={k}
                  hover
                  about={{
                    title: ta.name[k],
                    icon: ICON[k],
                    keys: [ACTION_RULE[k] && `rule:${ACTION_RULE[k]}`],
                    text: why ? `${ta.what[k]} ${why}` : ta.what[k],
                  }}
                >
                  <button
                    onClick={() => {
                      if (why) return
                      if (!REACTIONS.includes(k)) return plan({ queue: [...queue, planned(k)] })
                      onTurn(forReaction(turn, k))
                      setReaction({ id: Date.now(), kind: k })
                    }}
                    aria-disabled={!!why}
                    className={`${TILE(times > 0)} h-full min-h-11 w-full ${why ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <GameIcon name={ICON[k]} className="h-6 w-6 shrink-0 text-blood dark:text-brass" />
                    <span className="min-w-0 flex-1">{ta.name[k]}</span>
                    {times > 0 && (
                      <span className="shrink-0 rounded-full bg-blood px-1.5 text-xs font-semibold tabular-nums text-on-accent">
                        {times}
                      </span>
                    )}
                  </button>
                </Explain>
              )
            })}
          </div>
        </section>
      ))}
      {!free && (
        <button
          onClick={() => setFree(true)}
          className={`${BTN} flex min-h-11 w-full items-center justify-center gap-2`}
        >
          {ta.freeOnes} <Icon name="forward" />
        </button>
      )}
    </div>
  )

  const swap = (i: number, j: number) => {
    const next = [...queue]
    ;[next[i], next[j]] = [next[j], next[i]]
    plan({ queue: next })
  }
  const tool = 'flex h-11 w-9 shrink-0 items-center justify-center opacity-70 hover:opacity-100 disabled:opacity-20'
  const planList = (
    <ol className="space-y-1.5">
      {queue.map((a, i) => (
        <li
          key={a.id}
          className="flex items-center rounded border border-black/15 pl-2 dark:border-white/15"
        >
          <span className="w-5 shrink-0 text-sm font-semibold tabular-nums opacity-75">{i + 1}</span>
          <GameIcon name={ICON[a.kind]} className="mr-2 h-5 w-5 shrink-0 text-blood dark:text-brass" />
          <span className="min-w-0 flex-1 py-1 text-sm leading-tight">{ta.name[a.kind]}</span>
          {FREE_ACTIONS.includes(a.kind) ? (
            <span className="px-1.5 text-xs opacity-75">{ta.free}</span>
          ) : (
            <button
              onClick={() =>
                plan({ queue: queue.map((x) => (x === a ? { ...x, free: !x.free || undefined } : x)) })
              }
              title={ta.countsHint}
              aria-pressed={!!a.free}
              className="h-11 px-1.5 text-xs underline decoration-dotted underline-offset-2 opacity-90"
            >
              {a.free ? ta.free : ta.counts}
            </button>
          )}
          <button onClick={() => swap(i, i - 1)} disabled={i === 0} aria-label={`${ta.earlier}: ${ta.name[a.kind]}`} title={ta.earlier} className={tool}>
            <Icon name="up" />
          </button>
          <button onClick={() => swap(i, i + 1)} disabled={i === queue.length - 1} aria-label={`${ta.later}: ${ta.name[a.kind]}`} title={ta.later} className={`${tool} max-md:hidden`}>
            <Icon name="down" />
          </button>
          <button onClick={() => plan({ queue: queue.filter((x) => x !== a) })} aria-label={`${ta.remove}: ${ta.name[a.kind]}`} title={ta.remove} className={tool}>
            <Icon name="close" />
          </button>
        </li>
      ))}
    </ol>
  )

  const penalty = TURN_LISTS.actions[Math.min(count, MAX_ACTIONS) - 1] ?? 0
  const planning = (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">{catalogue}</div>
      <aside
        aria-label={ta.queue}
        className="flex min-h-0 shrink-0 flex-col border-black/10 max-md:max-h-[45%] max-md:border-t md:w-80 md:border-l dark:border-white/10"
      >
        <div className="flex shrink-0 items-center gap-2 px-3 pt-2 md:pt-3">
          <h3 className="mr-auto font-display text-base font-bold text-blood dark:text-brass">{ta.queue}</h3>
          {penalty !== 0 && (
            <span className="text-sm">
              {ta.penalty} <strong className="tabular-nums text-red-700 dark:text-red-400">{signed(penalty)}</strong>
            </span>
          )}
          {queue.length > 0 && (
            <button onClick={() => plan({ queue: [] })} className="min-h-9 px-1 text-sm underline-offset-2 opacity-75 hover:underline hover:opacity-100">
              {ta.clear}
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2">
          {queue.length ? planList : <p className="text-sm opacity-75">{ta.queueEmpty}</p>}
          {warnings.map((w) => (
            <p key={w} role="status" className="mt-2 rounded border border-brass bg-brass/10 px-2 py-1.5 text-sm">
              <Icon name="warning" /> {w}
            </p>
          ))}
        </div>
        <div className="flex shrink-0 gap-2 border-t border-black/10 p-3 max-md:py-2 md:flex-col dark:border-white/10">
          <button
            onClick={() =>
              onTurn({
                ...turn,
                joker: !joker || undefined,
                plan: { queue, ...turn.plan, joker: !joker || undefined },
              })
            }
            role="checkbox"
            aria-checked={joker}
            title={ta.jokerHint}
            className={`flex min-h-11 items-center gap-2 rounded border px-3 py-1.5 text-left text-sm leading-tight ${
              joker
                ? 'border-brass bg-brass font-semibold text-on-brass'
                : 'border-black/20 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10'
            }`}
          >
            <JokerIcon className="h-6 w-6 shrink-0" />
            <span className="flex-1">
              {ta.joker}
              <span className="block text-xs font-normal opacity-80 max-md:hidden">{ta.jokerHint}</span>
            </span>
            {joker && <Icon name="check" />}
          </button>
          <button
            onClick={props.onStart}
            disabled={!queue.length}
            className={`${BTN_PRIMARY} flex min-h-11 flex-1 items-center justify-center gap-2 px-4 text-base md:flex-none`}
          >
            <Icon name="play" /> {ta.execute}
          </button>
        </div>
      </aside>
    </div>
  )

  const progress = step && (
    <ol className="flex gap-1.5 md:flex-col">
      {queue.map((a, i) => (
        <li
          key={a.id}
          aria-current={i === at ? 'step' : undefined}
          className={`flex shrink-0 items-center gap-2 rounded border px-2 py-1.5 text-sm leading-tight ${
            i === at
              ? 'border-blood bg-blood/15 font-semibold'
              : `border-black/10 dark:border-white/10 ${i < at! ? 'opacity-60' : ''}`
          }`}
        >
          {i < at! ? (
            <Icon name="check" className="h-5 w-5 shrink-0" />
          ) : (
            <GameIcon name={ICON[a.kind]} className="h-5 w-5 shrink-0 text-blood dark:text-brass" />
          )}
          <span className={i === at ? '' : 'max-md:sr-only'}>{ta.name[a.kind]}</span>
        </li>
      ))}
    </ol>
  )
  const running = step && at !== undefined && (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <aside
        aria-label={ta.queue}
        className="flex shrink-0 gap-2 border-black/10 p-2 max-md:flex-wrap max-md:border-b md:w-60 md:flex-col md:border-r md:p-3 dark:border-white/10"
      >
        <p className="text-sm font-semibold tabular-nums opacity-75 max-md:sr-only">
          {ta.step} {at + 1} {ta.of} {queue.length}
        </p>
        <div className="min-h-0 flex-1 overflow-auto overscroll-contain max-md:basis-full">{progress}</div>
        {at === 0 && !step.done && (
          <button onClick={() => plan({ at: undefined })} className={`${BTN} shrink-0 max-md:flex-1`}>
            {ta.editQueue}
          </button>
        )}
        <button onClick={() => finish(turn)} className={`${BTN} shrink-0 max-md:flex-1`}>
          {ta.endTurn}
        </button>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ActionStep
          key={step.id}
          {...props}
          from={isRepeat(queue, at) ? used.current : undefined}
          onUse={(u) => {
            used.current = u
          }}
          action={step.kind}
          free={!!step.free}
          done={!!step.done}
          onDone={(more = {}) => onTurn(marked(more))}
          onRedo={() =>
            plan({ queue: queue.map((a) => (a === step ? { ...a, done: undefined } : a)) })
          }
          onNext={(more = {}) => onward(marked(more))}
          auto={!last}
          didLabel={last ? ta.didEnd : ta.did}
          nextLabel={last ? ta.endTurn : `${ta.nextUp}: ${ta.name[queue[at + 1].kind]}`}
          skipLabel={last ? undefined : ta.skip}
        />
      </div>
    </div>
  )

  return createPortal(
    // Below the spellbook, the info cards and the dice, which open over it.
    <div className="fixed inset-0 z-[65] flex items-center justify-center p-2 sm:p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={ta.title}
        className="st-modal st-panel relative flex h-full max-h-[56rem] w-full max-w-5xl flex-col overflow-hidden rounded border border-black/10 bg-parchment shadow-2xl outline-none dark:border-white/10 dark:bg-night"
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-black/10 px-3 py-1 sm:px-4 dark:border-white/10">
          <h2 className="mr-auto font-display text-lg font-bold text-blood dark:text-brass">
            {step || reaction ? ta.title : ta.pick}
          </h2>
          <button
            onClick={onClose}
            aria-label={t.encounters.close}
            title={t.encounters.close}
            className="flex h-11 w-11 items-center justify-center opacity-75 hover:opacity-100"
          >
            <Icon name="close" />
          </button>
        </header>
        {reaction && !step ? (
          <Reaction
            key={reaction.id}
            {...props}
            kind={reaction.kind}
            onBack={() => {
              onTurn(forReaction(turn, 'pass'))
              setReaction(undefined)
            }}
          />
        ) : (
          running || planning
        )}
      </div>
    </div>,
    document.querySelector('.st-play') ?? document.body,
  )
}

/** Something out of the turn: no plan, no penalties, and back to the list. */
function Reaction({
  kind,
  onBack,
  ...props
}: ActionDialogProps & { kind: ActionKind; onBack: () => void }) {
  const { t } = useT()
  const [done, setDone] = useState(false)
  return (
    <ActionStep
      {...props}
      action={kind}
      free
      done={done}
      onDone={() => {
        if (kind === 'interrupt') props.onTurn({ ...props.turn, hold: undefined })
        setDone(true)
      }}
      onRedo={() => setDone(false)}
      onNext={onBack}
      onBack={onBack}
      didLabel={t.action.close}
      nextLabel={t.action.close}
    />
  )
}

interface Used {
  weaponId?: string
  shots: number
}

interface StepProps extends ActionDialogProps {
  /** The weapon and the shots to start with. */
  from?: Used
  onUse?: (u: Used) => void
  action: ActionKind
  free: boolean
  done: PlannedAction['done']
  onDone: (more?: Partial<Turn>) => void
  onRedo: () => void
  /** Done, if it was not yet, and on to the next. */
  onNext: (more?: Partial<Turn>) => void
  onBack?: () => void
  /** Another action comes next: go to it as soon as this one is over. */
  auto?: boolean
  didLabel: string
  nextLabel: string
  skipLabel?: string
}

/** One action: with what, against whom, the roll and how it ended. */
function ActionStep(props: StepProps) {
  const { c, turn, onTurn, latest, action, done } = props
  const { t, uiLang } = useT()
  const ta = t.action
  const tc = t.characters
  const kind = BASE[action] ?? action
  const [weaponId, setWeaponId] = useState(props.from?.weaponId)
  const [swapping, setSwapping] = useState(false)
  const swapButton = useRef<HTMLButtonElement>(null)
  const [shots, setShots] = useState(props.from?.shots ?? 1)
  const [traitId, setTraitId] = useState<string>()
  const powerId = (c.powers.find((p) => p.id === props.powerId) ?? c.powers[0])?.id
  const [footRoll, setFootRoll] = useState<HTMLElement | null>(null)
  const [footButton, setFootButton] = useState<HTMLElement | null>(null)
  /** Dice of the attack that hit, and how many had their damage rolled. */
  const [hits, setHits] = useState(1)
  const [dealt, setDealt] = useState(0)
  /** Marked by the player; until then, whatever the attack roll tells. */
  const [raised, setRaised] = useState<boolean>()
  /** The player is looking at the result: it does not go away by itself. */
  const [staying, setStaying] = useState(false)
  const [ranUp, setRanUp] = useState(false)
  const [foeTotal, setFoeTotal] = useState(4)
  /** The log entry on top when the action was taken: a newer one is its result. */
  const [before, setBefore] = useState<string | null>()
  const stunned = c.play.states.includes('stunned')

  // ---------------------------------------------------------------- weapons
  const bare = props.weapons[props.weapons.length - 1]
  const improvised = ta.improvised.map(
    (name, i): CharacterWeapon => ({
      ...bare,
      id: `improvised:${i}`,
      key: undefined,
      name,
      damage: `${uiLang === 'pt-BR' ? 'For' : 'Str'}+d${4 + 2 * i}`,
      minStr: `d${4 + 2 * i}`,
      effects: { attack: -2 },
    }),
  )
  const gun = (w: CharacterWeapon) => isRanged(w) && w.shots > 0
  const arsenal =
    kind === 'shoot'
      ? props.weapons.filter(isRanged)
      : kind === 'suppress'
        ? props.weapons.filter(gun)
        : kind === 'attack'
          ? // A gun or a thrown blade also strikes; the first kind only as improvised.
            [...props.weapons.filter((w) => !gun(w)), ...improvised]
          : props.weapons
  /** What is in hand comes first, and is what one attacks with unless told. */
  const byHand = [...arsenal].sort((a, b) => Number(b.ready) - Number(a.ready))
  const armed = kind === 'attack' || kind === 'shoot' || kind === 'disarm' || kind === 'suppress'
  /** Touching takes no weapon and does no damage. */
  const touching = action === 'touch'
  const touch: CharacterWeapon = { ...bare, id: 'touch', name: ta.name.touch }
  const weapon = touching
    ? touch
    : armed
      ? (byHand.find((w) => w.id === weaponId) ?? byHand[0])
      : undefined
  /** Up close a thrown weapon is not thrown. */
  const wielded =
    weapon && kind === 'attack' && isRanged(weapon) ? { ...weapon, range: '' } : weapon
  const ranged = !!wielded && isRanged(wielded)
  const rof =
    kind === 'shoot' && wielded
      ? Math.min(6, Math.max(1, Math.trunc(firstNumber(wielded.rof)) || 1))
      : 1

  // ----------------------------------------------------------------- traits
  const attributes = ATTRIBUTES.map((a) => ({ id: a as string, attribute: a, label: tc.attr[a] }))
  const athletics = props.skills.find((x) => x.s.ref === 'athletics')
  const options =
    kind === 'free'
      ? { skills: athletics ? [athletics] : [], attributes: attributes.filter((a) => a.id === 'strength') }
      : kind === 'test'
        ? { skills: props.skills, attributes: [] }
        : kind === 'support' || kind === 'trait'
          ? { skills: props.skills, attributes }
          : { skills: [], attributes: [] }
  /** The one skill it takes, known or not. */
  const fixed =
    kind === 'grapple' || kind === 'interrupt'
      ? 'athletics'
      : kind === 'firstaid'
        ? 'healing'
        : undefined
  const chosenSkill =
    fixed
      ? props.skills.find((x) => x.s.ref === fixed)?.s
      : (options.skills.find((x) => x.s.id === traitId) ??
          (options.attributes.some((a) => a.id === traitId) ? undefined : options.skills[0]))?.s
  const chosenAttribute: Attribute =
    kind === 'push'
      ? 'strength'
      : kind === 'recover'
        ? stunned
          ? 'vigor'
          : 'spirit'
        : kind === 'firstaid'
          ? 'smarts'
      : kind === 'evade' || kind === 'grapple' || kind === 'interrupt'
        ? 'agility'
        : (options.attributes.find((a) => a.id === traitId)?.attribute ??
          options.attributes[0]?.attribute ??
          'agility')

  const roll = (() => {
    if (wielded) {
      const { skill, ref } = attackSkill(c, wielded)
      const parts = props.attackParts(wielded, shots)
      return {
        label: wielded.name,
        with: skill ? skillName(skill, uiLang) : skillName({ ref, name: '' }, uiLang),
        step: skill?.step ?? 0,
        parts:
          kind === 'suppress'
            ? [...parts.filter((p) => p.label !== tc.part.recoil), { label: tc.part.recoil, value: -2 }]
            : parts,
        // Only the Game Master knows the Parry of the target.
        target: ranged && !turn.closeQuarters ? 4 : undefined,
      }
    }
    if (!['support', 'test', 'trait', 'grapple', 'push', 'free', 'evade', 'recover', 'interrupt', 'firstaid'].includes(kind)) return undefined
    const skill = chosenSkill
    const attribute = skill?.attribute ?? chosenAttribute
    const untrained = !!fixed && !skill
    // Only the attacker's own size works against them.
    const scale = 0 - Math.abs(turnValue(turn, 'scale'))
    return {
      label: ta.name[action],
      with: skill
        ? skillName(skill, uiLang)
        : untrained
          ? `${skillName({ ref: fixed!, name: '' }, uiLang)} (${tc.unskilled})`
          : tc.attr[attribute],
      step: skill ? skill.step : untrained ? 0 : c.attributes[attribute],
      parts: [
        ...props.partsFor({
          attribute,
          skillRef: skill?.ref ?? (untrained ? fixed : undefined),
          skill,
          kind: { free: props.free },
        }),
        ...(kind === 'grapple'
          ? [{ label: t.turn.lists.gang, value: turnValue(turn, 'gang') }]
          : []),
        ...(kind === 'grapple' || kind === 'push'
          ? [{ label: t.turn.lists.scale, value: scale }]
          : []),
        { label: ta.ranUp, value: kind === 'push' && ranUp ? 2 : 0 },
        {
          label: ta.name[action],
          value: kind === 'evade' || (kind === 'free' && !skill) ? -2 : 0,
        },
      ],
      target: action === 'trait' || action === 'resist' ? props.target : 4,
    }
  })()

  /** Without dice in the app there is no result to wait for. */
  const taken = () => (c.rollDice || !props.auto ? props.onDone() : props.onNext())
  const begin = () => {
    setBefore(latest?.id ?? null)
    setDealt(0)
  }
  const go = () => {
    if (!roll) return
    begin()
    if (wielded && kind === 'suppress') {
      if (props.onSuppress(wielded, roll.parts)) taken()
      return
    }
    if (wielded) {
      if (!wielded.ready && c.weapons.some((w) => w.id === wielded.id))
        props.onWeapon(wielded.id, { ready: true })
      if (props.onAttack(wielded, shots, roll.parts)) taken()
      return
    }
    if (c.rollDice)
      props.onTrait(`${roll.label} (${roll.with})`, roll.step, roll.parts, roll.target ?? 4)
    taken()
  }

  const result = before !== undefined && latest && latest.id !== before ? latest : undefined
  const settled = !!done

  /** 0 lost, 1 won, 2 won with a raise, 3 Critical Failure; nothing when only the GM can tell. */
  const end = (() => {
    if (!result || result.roll.kind !== 'trait') return undefined
    const { critical, total } = result.roll
    if (critical) return 3
    if (outcome(result).failed) return 0
    if (result.target === undefined) return undefined
    if (!OPPOSED.includes(kind)) return raises(total, result.target) > 0 ? 2 : 1
    if (total <= foeTotal) return 0
    return total - foeTotal >= 4 ? 2 : 1
  })()
  const texts = ta.ends[action] ?? ta.ends[kind]
  const ending =
    end !== undefined
      ? texts && (texts[end] ?? texts[0])
      : result?.roll.kind === 'trait' && result.target === undefined
        ? (ta.ifHit[kind] ?? (touching ? ta.askTouch : ta.ask))
        : undefined

  // ------------------------------------------------------------- on to the next
  const power = kind === 'power' ? c.powers.find((p) => p.id === powerId) : undefined
  /** Cast and paid for: now it has to reach the target. */
  const toTouch =
    !!power && props.byTouch(power) && !!result?.power?.paid && !outcome(result).failed
  const over = (() => {
    if (!settled || !props.auto || !result) return false
    if (result.roll.kind === 'damage')
      return kind === 'run' || kind === 'crush' || (action !== 'area' && dealt >= hits)
    if (result.power) return result.power.paid && !toTouch
    if (action === 'area' || kind === 'suppress') return false
    if (outcome(result).failed) return true
    // The foe still rolls, or the damage is still to come.
    if (OPPOSED.includes(kind) || (wielded && !touching)) return false
    if (kind === 'recover') return !stunned && !c.play.shaken
    return true
  })()
  useEffect(() => {
    props.onUse?.({ weaponId, shots })
  })
  const next = useRef(props.onNext)
  next.current = props.onNext
  useEffect(() => {
    if (!over) return setStaying(false)
    if (staying) return
    const timer = window.setTimeout(() => next.current(), RESULT_TIME)
    return () => window.clearTimeout(timer)
  }, [over, staying])

  const damageDice =
    wielded && !touching ? props.damageDice(wielded) : undefined
  const raise = action !== 'smash' && (raised ?? (end === 2 && kind !== 'suppress'))
  // Several dice may hit apart, so a miss is only sure with one.
  const canDamage =
    settled && c.rollDice && !!damageDice && (shots > 1 || !result || !outcome(result).failed)
  const allDealt = action !== 'area' && kind !== 'suppress' && dealt >= hits
  const dealDamage = (w: CharacterWeapon) => {
    if (result?.roll.kind === 'trait') {
      const { totals } = result.roll
      // Against an unknown Parry, any of the dice may have hit.
      const against = result.target ?? -Infinity
      setHits(Math.max(1, totals.filter((n) => n >= against).length))
    }
    setRaised(raise)
    setDealt(dealt + 1)
    props.onDamage(w, raise)
  }
  const rollTouch = () => {
    // Part of the power's action; the help was for casting it.
    const parts = props.attackParts(touch, 1).filter((p) => p.label !== t.turn.lists.support)
    props.onAttack(touch, 1, [...parts, { label: t.turn.toggles.touch, value: 2 }])
  }

  const states = c.play.states
  // A reaction, a free action and getting back on one's feet are always allowed.
  const warning = c.play.incapacitated
    ? ta.warn.incapacitated
    : props.free
      ? undefined
      : states.includes('stunned')
        ? ta.warn.stunned
        : c.play.shaken
          ? ta.warn.shaken
          : states.includes('bound') && kind !== 'free'
            ? ta.warn.bound
            : undefined

  // ----------------------------------------------------------------- pieces
  const list = (LISTS[kind] ?? []).filter(
    (k) =>
      !(kind === 'disarm' && (ranged ? k === 'gang' : k === 'range')) &&
      // Trades damage, which a touch does not do.
      !(touching && k === 'desperate'),
  )
  const switches: TurnToggle[] = [
    // The flat of the blade and a charge change a blow, not a touch.
    ...(SWITCHES[kind] ?? []).filter(
      (k) => !(touching && (k === 'offhand' || k === 'flatBlade' || k === 'charge' || k === 'wild')),
    ).filter((k) => !(k === 'offhand' && wielded?.offHand)),
    ...(c.rules.includes('specialization') && (roll || kind === 'power')
      ? (['offSpecialty'] as const)
      : []),
  ]
  const tile = TILE

  const stats = (w: CharacterWeapon) =>
    [
      w.damage,
      w.ap && w.ap !== '0' && `${tc.ap} ${w.ap}`,
      kind !== 'attack' && w.range,
      c.trackAmmo && w.shots > 0 && `${tc.shots} ${w.ammo}/${w.shots}`,
    ]
      .filter(Boolean)
      .join(' · ')
  const weaponPicker = armed && !touching && (
    <section>
      <h3 className={HEAD}>{ta.weapon}</h3>
      {byHand.length === 0 ? (
        <p className="text-sm opacity-75">{ta.noWeapon}</p>
      ) : (
        weapon && (
          <div className="flex items-stretch gap-2">
            <div className={`${TILE(true)} flex-1 sm:max-w-md`}>
              <GameIcon name={weaponIcon(weapon)} className="h-10 w-10 shrink-0 text-blood dark:text-brass" />
              <span className="min-w-0 flex-1">
                <span className="text-base">{weapon.name}</span>
                {weapon.ready && (
                  <span className="ml-1.5 whitespace-nowrap text-xs font-semibold">
                    <Icon name="check" /> {ta.ready}
                  </span>
                )}
                <span className="block text-xs font-normal tabular-nums opacity-75">{stats(weapon)}</span>
              </span>
            </div>
            {byHand.length > 1 && (
              <button
                ref={swapButton}
                onClick={() => setSwapping(true)}
                aria-haspopup="menu"
                aria-expanded={swapping}
                aria-label={ta.swapWeapon}
                title={ta.swapWeapon}
                className={`${BTN} flex w-14 shrink-0 items-center justify-center`}
              >
                <Icon name="swap" className="h-6 w-6" />
              </button>
            )}
            {swapping && swapButton.current && (
              <RadialMenu
                label={ta.swapWeapon}
                more={ta.moreWeapons}
                anchor={swapButton.current}
                current={weapon.id}
                items={byHand.map((w) => ({
                  id: w.id,
                  label: w.name,
                  detail: stats(w),
                  icon: weaponIcon(w),
                  marked: w.ready,
                }))}
                onPick={(id) => {
                  setWeaponId(id)
                  setShots(1)
                  if (turn.offhand) onTurn({ ...turn, offhand: undefined })
                }}
                onClose={() => setSwapping(false)}
              />
            )}
          </div>
        )
      )}
      {weapon && !weapon.ready && c.weapons.some((w) => w.id === weapon.id) && (
        <p className="mt-1 text-xs opacity-75">{ta.notReady}</p>
      )}
      {rof > 1 && (
        <div role="group" aria-label={tc.shotsFired} className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
          <span className="mr-1">{tc.shotsFired}</span>
          {Array.from({ length: rof }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              onClick={() => setShots(n)}
              aria-pressed={n === shots}
              className={`${tile(n === shots)} w-11 justify-center`}
            >
              {n}×
            </button>
          ))}
        </div>
      )}
    </section>
  )

  const traitPicker = options.skills.length + options.attributes.length > 1 && (
    <section>
      <h3 className={HEAD}>{ta.skill}</h3>
      <div role="radiogroup" aria-label={ta.skill} className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {options.skills.map(({ s, label }) => (
          <button
            key={s.id}
            role="radio"
            aria-checked={s === chosenSkill}
            onClick={() => setTraitId(s.id)}
            className={tile(s === chosenSkill)}
          >
            <GameIcon name={skillIcon(s)} className="h-5 w-5 shrink-0 opacity-80 max-sm:hidden" />
            <span className="min-w-0 flex-1">{label}</span>
            <strong className="tabular-nums">{stepLabel(s.step)}</strong>
          </button>
        ))}
        {options.attributes.map((a) => (
          <button
            key={a.id}
            role="radio"
            aria-checked={!chosenSkill && chosenAttribute === a.attribute}
            onClick={() => setTraitId(a.id)}
            className={tile(!chosenSkill && chosenAttribute === a.attribute)}
          >
            <span className="min-w-0 flex-1">{a.label}</span>
            <strong className="tabular-nums">{stepLabel(c.attributes[a.attribute])}</strong>
          </button>
        ))}
      </div>
    </section>
  )

  const situation = (list.length > 0 || switches.length > 0 || kind === 'push') && (
    <section>
      <h3 className={HEAD}>{ta.situation}</h3>
      {list.length > 0 && (
        <div className="mb-2 grid gap-2 lg:grid-cols-2">
          {list.map((k) => (
            <TurnChoice key={k} k={k} turn={turn} onChange={onTurn} />
          ))}
        </div>
      )}
      {switches.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {switches.map((k) => (
            <TurnSwitch
              key={k}
              k={k}
              turn={turn}
              attack={armed ? (ranged ? 'ranged' : 'melee') : undefined}
              onChange={onTurn}
            />
          ))}
        </div>
      )}
      {kind === 'push' && (
        <button onClick={() => setRanUp(!ranUp)} aria-pressed={ranUp} className={tile(ranUp)}>
          {ranUp && <Icon name="check" />} {ta.ranUp}
        </button>
      )}
      <div className="mt-2">{props.extras}</div>
    </section>
  )

  const foeRolls =
    kind === 'test'
      ? tc.attr[chosenSkill?.attribute ?? chosenAttribute]
      : kind === 'grapple'
        ? skillName({ ref: 'athletics', name: '' }, uiLang)
        : kind === 'interrupt'
          ? skillName({ ref: 'athletics', name: '' }, uiLang)
        : kind === 'push'
          ? tc.attr.strength
          : ''

  const reloadable = c.weapons.filter((w) => w.shots > 0 && w.ammo < w.shots)
  const drawn = c.weapons
  const details = (
    <div className="space-y-5">
      <header className="flex items-start gap-3">
        {props.onBack && (
          <button
            onClick={props.onBack}
            aria-label={ta.back}
            title={ta.back}
            className={`${BTN} w-11 shrink-0`}
          >
            <Icon name="left" />
          </button>
        )}
        <GameIcon name={ICON[action]} className="h-9 w-9 shrink-0 text-blood dark:text-brass" />
        <div className="min-w-0">
          <h3 className="font-display text-xl font-bold leading-tight">{ta.name[action]}</h3>
          <p className="max-w-[65ch] text-sm opacity-80">{ta.what[action]}</p>
        </div>
      </header>
      {warning && (
        <p role="status" className="rounded border border-brass bg-brass/10 px-3 py-2 text-sm">
          <Icon name="warning" /> {warning}
        </p>
      )}
      {settled ? (
        <div className="space-y-4">
          {result && props.card(result)}
          {toTouch && (
            <div className="flex flex-wrap items-center gap-3 rounded border border-brass bg-brass/10 p-3">
              <GameIcon name={ICON.touch} className="h-8 w-8 shrink-0 text-blood dark:text-brass" />
              <p className="min-w-0 flex-1 basis-48 text-sm">{ta.touchHint}</p>
              <button onClick={rollTouch} className={`${BTN_PRIMARY} flex min-h-11 items-center gap-2`}>
                <GameIcon name="rolling-dices" className="h-5 w-5" /> {ta.name.touch} {signed(2)}
              </button>
            </div>
          )}
          {OPPOSED.includes(kind) && result?.roll.kind === 'trait' && !outcome(result).failed && (
            <div className="flex flex-wrap items-center gap-3">
              <span>
                {ta.resists} <strong>{foeRolls}</strong>. {ta.foeTotal}:
              </span>
              <PlusMinus label={ta.foeTotal} value={foeTotal} onChange={setFoeTotal} />
            </div>
          )}
          {ending && (
            <p aria-live="polite" className="max-w-[65ch] text-lg font-medium leading-snug">
              {ending}
            </p>
          )}
          {action === 'recover' && end !== undefined && end > 0 && end < 3 && (stunned || c.play.shaken) && (
            <button
              onClick={() => props.onState(stunned ? 'stunned' : 'shaken', false)}
              className={BTN_PRIMARY}
            >
              {ta.remove}: {stunned ? t.combat.states.stunned : t.combat.shaken}
            </button>
          )}
          {(roll || kind === 'crush' || kind === 'run') && c.rollDice && (
            <button
              onClick={() => {
                setBefore(undefined)
                setRaised(undefined)
                props.onRedo()
              }}
              className={BTN}
            >
              {ta.again}
            </button>
          )}
        </div>
      ) : (
        <>
          {weaponPicker}
          {traitPicker}
          {(roll || kind === 'power') && props.manual}
          {kind === 'power' &&
            (c.powers.length === 0 ? (
              <p className="text-sm opacity-75">{ta.noPower}</p>
            ) : (
              <section className="space-y-3">
                <h3 className={HEAD}>{ta.power}</h3>
                <div role="radiogroup" aria-label={ta.power} className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {c.powers.map((p) => (
                    <button
                      key={p.id}
                      role="radio"
                      aria-checked={p.id === powerId}
                      onClick={() => props.onPower(p.id)}
                      className={tile(p.id === powerId)}
                    >
                      <GameIcon name={powerIcon(p.name)} className="h-5 w-5 shrink-0 opacity-80" />
                      <span className="min-w-0 flex-1">{powerName(p)}</span>
                      <span className="text-xs tabular-nums opacity-75">
                        {p.pp} {tc.pp}
                      </span>
                    </button>
                  ))}
                </div>
                {c.powers
                  .filter((p) => p.id === powerId)
                  .map((p) => (
                    <div key={p.id}>
                      {props.power(p, {
                        roll: footRoll,
                        button: footButton,
                        onUse: () => {
                          begin()
                          taken()
                        },
                      })}
                    </div>
                  ))}
              </section>
            ))}
          {kind === 'reload' &&
            (reloadable.length === 0 ? (
              <p className="text-sm opacity-75">{ta.nothingToReload}</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {reloadable.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => {
                      props.onWeapon(w.id, { ammo: w.shots })
                      props.onNext()
                    }}
                    className={tile(false)}
                  >
                    <GameIcon name={weaponIcon(w)} className="h-6 w-6 shrink-0 opacity-80" />
                    <span className="min-w-0 flex-1">{w.name}</span>
                    <span className="tabular-nums">
                      {w.ammo}/{w.shots}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          {kind === 'draw' && (
            <div className="grid gap-2 sm:grid-cols-2">
              {drawn.map((w) => (
                <button
                  key={w.id}
                  onClick={() => props.onWeapon(w.id, { ready: !w.ready })}
                  aria-pressed={w.ready}
                  className={tile(w.ready)}
                >
                  <GameIcon name={weaponIcon(w)} className="h-6 w-6 shrink-0 opacity-80" />
                  <span className="min-w-0 flex-1">{w.name}</span>
                  {w.ready && (
                    <span className="whitespace-nowrap text-xs">
                      <Icon name="check" /> {ta.ready}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
          {(kind === 'move' || kind === 'run') && (
            <p className="font-display text-3xl font-bold tabular-nums">
              {kind === 'run' ? `${props.pace}+d${c.runningDie}` : props.pace}
              <span className="ml-2 font-sans text-base font-normal opacity-75">{tc.pace}</span>
            </p>
          )}
          {situation}
        </>
      )}
    </div>
  )

  const throws = () => {
    if (kind !== 'run' && kind !== 'crush') return
    begin()
    if (kind === 'run') props.onRun()
    // Bare hands: Strength alone.
    else props.onDamage(bare, false)
    props.onDone()
  }
  const dice = c.rollDice && (!!roll || kind === 'run' || kind === 'crush')
  /** With nothing to roll: what it changes, and on. */
  const settle = () => {
    if (kind === 'stand') props.onState('prone', false)
    if (kind === 'drop') props.onState('prone', true)
    props.onNext(
      kind === 'defend'
        ? { defend: true }
        : kind === 'aim'
          ? { aiming: true }
          : kind === 'hold'
            ? { hold: true }
            : {},
    )
  }
  const footer = (
    <footer className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t border-black/10 px-3 py-2.5 sm:px-4 dark:border-white/10">
      {roll && !settled && (
        <>
          <div className="min-w-0 flex-1 basis-40">
            <RollSummary step={roll.step} parts={roll.parts} trait={roll.with} />
          </div>
          {OPPOSED.includes(kind) ? (
            <p className="text-sm">
              {ta.resisted} <strong>{foeRolls}</strong>
            </p>
          ) : action === 'trait' || action === 'resist' ? (
            <div className="flex items-center gap-2 text-sm">
              {ta.target}
              <PlusMinus
                label={ta.target}
                value={props.target}
                min={1}
                onChange={props.onTarget}
              />
            </div>
          ) : (
            roll.target !== undefined && (
              <p className="text-sm">
                {ta.target} <strong>{roll.target}</strong>
              </p>
            )
          )}
        </>
      )}
      {wielded && !touching && (!settled || canDamage) && (
        <div className="flex items-center gap-2">
          <p className="leading-tight">
            <span className="block text-xs opacity-75">{ta.damage}</span>
            <strong className="whitespace-nowrap font-display text-lg tabular-nums">
              {(raise ? damageDice?.raised : damageDice?.base) ?? (wielded.damage || '—')}
            </strong>
          </p>
          {damageDice && action !== 'smash' && (
            <button
              onClick={() => setRaised(!raise)}
              aria-pressed={raise}
              aria-label={ta.raise}
              title={`${ta.raise}: ${damageDice.raise}`}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded border [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 ${
                raise
                  ? 'border-brass bg-brass text-on-brass'
                  : 'border-black/20 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10'
              }`}
            >
              <RaiseIcon className="h-6 w-6" />
            </button>
          )}
        </div>
      )}
      {kind === 'power' && !settled && <div ref={setFootRoll} className="min-w-0 flex-1 basis-40" />}
      <div className="flex gap-2 max-sm:w-full sm:ml-auto">
        {!settled && props.skipLabel && (
          <button onClick={() => props.onNext()} className={`${BTN} min-h-11`}>
            {props.skipLabel}
          </button>
        )}
        {kind === 'power' && !settled && <div ref={setFootButton} className="contents" />}
        {canDamage && wielded && (
          <button
            onClick={() => dealDamage(wielded)}
            disabled={!result}
            className={`${allDealt ? BTN : BTN_PRIMARY} flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap px-4 text-base`}
          >
            <GameIcon name="rolling-dices" className="h-5 w-5" />
            {ta.rollDamage}
          </button>
        )}
        {(settled || kind !== 'power') && (
          <button
            onClick={settled ? () => props.onNext() : roll ? go : dice ? throws : settle}
            disabled={!settled && armed && !weapon}
            className={`${canDamage && !allDealt ? BTN : BTN_PRIMARY} flex relative min-h-11 flex-1 items-center justify-center gap-2 overflow-hidden whitespace-nowrap px-6 text-base`}
          >
            {dice && !settled && <GameIcon name="rolling-dices" className="h-5 w-5" />}
            {settled
              ? props.nextLabel
              : dice
                ? kind === 'crush'
                  ? ta.crushRoll
                  : ta.roll
                : props.didLabel}
            {settled && !props.onBack && <Icon name="forward" />}
            {over && !staying && (
              <span
                aria-hidden
                style={{ animationDuration: `${RESULT_TIME}ms` }}
                className="st-countdown absolute inset-x-0 bottom-0 h-1 origin-left bg-current opacity-70"
              />
            )}
          </button>
        )}
      </div>
    </footer>
  )

  return (
    <>
      <div
        // Touching the result keeps it there.
        onPointerDown={() => over && setStaying(true)}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4"
      >
        {details}
      </div>
      {footer}
    </>
  )
}

/** How long a result stays before the next action, in ms. */
const RESULT_TIME = 2500

const TILE = (on: boolean) =>
  `flex min-w-0 items-center gap-2 rounded border px-2.5 py-1.5 text-left text-sm leading-tight ${
    on
      ? 'border-blood bg-blood/15 font-semibold'
      : 'border-black/15 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10'
  }`
const HEAD = 'mb-1.5 font-display text-sm font-bold text-blood dark:text-brass'
