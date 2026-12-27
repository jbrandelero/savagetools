// What the player declares for the turn and about the target. The rules give each
// choice a modifier; here they become the parts of a roll. Stored with the
// character's play state, so that changing characters keeps each one's turn.
import type { ModPart } from '@/lib/dice'
import { newId } from '@/lib/id'
import { ACTIONS, type ActionKind } from '@/i18n/action'

/** Choices of one kind: the number is the index in its list, 0 being "none". */
export const TURN_LISTS = {
  /** Actions beyond the first. */
  actions: [0, -2, -4],
  range: [0, -2, -4, -8],
  cover: [0, -2, -4, -6, -8],
  light: [0, -2, -4, -6],
  /** Limb, hand, head or vitals, face under an open helmet. */
  called: [0, -2, -4, -4, -5],
  gang: [0, 1, 2, 3, 4],
  support: [0, 1, 2, 3, 4],
  speed: [0, -1, -2, -4, -6, -8, -10],
  /** The target's Scale against the character's. */
  scale: [0, 2, 4, 6, -2, -4, -6],
  desperate: [0, 2, 4],
} as const

export const TURN_TOGGLES = [
  'ran',
  'joker',
  'wild',
  'defend',
  'aim',
  'drop',
  'vulnerableFoe',
  'unarmedFoe',
  'touch',
  'twoWeapons',
  'offhand',
  'unstable',
  'snapfire',
  'burst',
  'charge',
  'offSpecialty',
  'proneFoe',
  'closeQuarters',
  'flatBlade',
  /** Spending this turn to aim: the next one starts aimed. */
  'aiming',
  /** On hold: stays until used. */
  'hold',
] as const

export type TurnList = keyof typeof TURN_LISTS
export type TurnToggle = (typeof TURN_TOGGLES)[number]
export type Turn = Partial<Record<TurnList, number>> & Partial<Record<TurnToggle, boolean>> & {
  plan?: TurnPlan
}

export interface PlannedAction {
  id: string
  kind: ActionKind
  /** Does not count towards Multi-Actions. */
  free?: boolean
  done?: boolean
}

export interface TurnPlan {
  queue: PlannedAction[]
  /** The action being taken; none while still choosing. */
  at?: number
  joker?: boolean
  /** The turn already began: going back to choose does not begin another. */
  begun?: boolean
}

/** Costs nothing, is part of the movement or happens out of the turn. */
export const FREE_ACTIONS: ActionKind[] = [
  'move', 'run', 'stand', 'drop', 'withdraw', 'recover', 'hold', 'pass', 'draw', 'quick',
  'evade', 'resist', 'interrupt', 'freeAttack',
]
export const MAX_ACTIONS = 3

export const planned = (kind: ActionKind): PlannedAction => ({
  id: newId(),
  kind,
  ...(FREE_ACTIONS.includes(kind) && { free: true }),
})

export const actionCount = (queue: PlannedAction[]): number => queue.filter((a) => !a.free).length

/** Ends with the turn; the rest describes the target and stays until changed. */
const THIS_TURN: (keyof Turn)[] = [
  'actions',
  'ran',
  'joker',
  'wild',
  'defend',
  'desperate',
  'support',
  'aim',
  'drop',
  'touch',
  'offhand',
  'snapfire',
  'charge',
  'offSpecialty',
  'closeQuarters',
  'flatBlade',
  'aiming',
]

/** Belongs to one action: the next starts without it. */
const THIS_ACTION: (keyof Turn)[] = [
  'wild',
  'desperate',
  'support',
  'drop',
  'touch',
  'offhand',
  'snapfire',
  'burst',
  'charge',
  'offSpecialty',
  'closeQuarters',
  'flatBlade',
  'called',
]

/** What a maneuver turns on by itself. */
const MANEUVER: Partial<Record<ActionKind, Turn>> = {
  wild: { wild: true },
  desperate: { desperate: 1 },
  called: { called: 3 },
  disarm: { called: 2 },
  touch: { touch: true },
  charge: { charge: true },
  offhand: { offhand: true },
}

export function turnFrom(raw: unknown): Turn {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const out: Turn = {}
  for (const k of Object.keys(TURN_LISTS) as TurnList[]) {
    const n = Number(o[k])
    if (Number.isInteger(n) && n > 0 && n < TURN_LISTS[k].length) out[k] = n
  }
  for (const k of TURN_TOGGLES) if (o[k] === true) out[k] = true
  const plan = planFrom(o.plan)
  if (plan) out.plan = plan
  return out
}

function planFrom(raw: unknown): TurnPlan | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Partial<TurnPlan>
  const queue = (Array.isArray(o.queue) ? o.queue : [])
    .filter((a) => ACTIONS.includes(a?.kind))
    .map((a) => ({
      id: typeof a.id === 'string' ? a.id : newId(),
      kind: a.kind,
      ...(a.free === true && { free: true }),
      ...(a.done === true && { done: true }),
    }))
  const at = Number.isInteger(o.at) && queue[o.at!] ? o.at : undefined
  if (!queue.length && !o.joker) return undefined
  return {
    queue,
    ...(at !== undefined && { at }),
    ...(o.joker === true && { joker: true }),
    ...(o.begun === true && { begun: true }),
  }
}

export function nextTurn(t: Turn): Turn {
  const next = { ...t }
  for (const k of THIS_TURN) delete next[k]
  if (t.aiming) next.aim = true
  return next
}

const without = (t: Turn, keys: (keyof Turn)[]): Turn => {
  const next = { ...t }
  for (const k of keys) delete next[k]
  return next
}

const ATTACKS: ActionKind[] = [
  'attack', 'shoot', 'area', 'disarm', 'suppress', 'finish', 'touch', 'smash',
]

/** The same attack as the one before it: what was chosen for that one stays. */
export const isRepeat = (queue: PlannedAction[], at: number): boolean =>
  at > 0 && ATTACKS.includes(queue[at].kind) && queue[at - 1].kind === queue[at].kind

/** On to an action of the plan, with its maneuver on and the last one's off. */
export function toAction(t: Turn, at: number): Turn {
  if (!t.plan) return t
  const { queue } = t.plan
  // Aiming is lost after the first action.
  const acted = queue.slice(0, at).some((a) => !a.free)
  const repeat = isRepeat(queue, at)
  return {
    ...without(t, [...(repeat ? [] : THIS_ACTION), ...(acted ? (['aim'] as const) : [])]),
    ...(!repeat && MANEUVER[queue[at].kind]),
    plan: { ...t.plan, at },
  }
}

export const forReaction = (t: Turn, kind: ActionKind): Turn => ({
  ...without(t, THIS_ACTION),
  ...MANEUVER[kind],
})

/** Whether taking the plan begins a turn: not when acting after being on hold. */
const beginsTurn = (t: Turn): boolean => !t.plan?.begun && !t.hold

export function takePlan(t: Turn): Turn {
  if (!t.plan?.queue.length) return t
  const { queue, joker } = t.plan
  const held = !!t.hold && t.joker
  return toAction(
    {
      ...without(beginsTurn(t) ? nextTurn(t) : t, ['hold', 'ran', 'actions', 'joker']),
      ...((joker || held) && { joker: true }),
      ...(queue.some((a) => a.kind === 'run') && { ran: true }),
      ...(actionCount(queue) > 1 && {
        actions: Math.min(actionCount(queue), MAX_ACTIONS) - 1,
      }),
      plan: { queue: queue.map(({ done: _, ...a }) => a), begun: true, ...(joker && { joker }) },
    },
    0,
  )
}

/** Defending, aiming and the Joker outlast the actions. */
export const endTurn = (t: Turn): Turn =>
  without(t, [...THIS_ACTION, 'aim', 'actions', 'ran', 'plan'])

export const turnValue = (t: Turn, k: TurnList): number => TURN_LISTS[k][t[k] ?? 0] ?? 0

export type TurnLabels = Record<TurnList | TurnToggle, string>

const HEAD = [3, 4]

export interface RollKind {
  /** Fighting or a ranged attack; absent when the roll is no attack. */
  attack?: 'melee' | 'ranged'
  /** Darkness weighs on it: attacks, powers and noticing things. */
  sight?: boolean
  /** A free action: the turn's penalties do not touch it. */
  free?: boolean
}

/** Modifiers to a Trait roll. */
export function turnParts(t: Turn, kind: RollKind, label: TurnLabels): ModPart[] {
  const list = (k: TurnList): ModPart => ({ label: label[k], value: turnValue(t, k) })
  const flag = (k: TurnToggle, value: number): ModPart => ({ label: label[k], value: t[k] ? value : 0 })
  const out: ModPart[] = [flag('joker', 2), list('support')]
  if (!kind.free) out.push(list('actions'), flag('ran', -2))
  if (kind.sight) out.push(list('light'))
  if (!kind.attack) return out
  const melee = kind.attack === 'melee'
  out.push(list('cover'), list('called'), list('scale'))
  // These do not add up: the best one counts.
  if (t.drop) out.push(flag('drop', 4))
  else if (t.vulnerableFoe) out.push(flag('vulnerableFoe', 2))
  if (melee) {
    if (t.unarmedFoe && !t.drop) out.push(flag('unarmedFoe', 2))
    out.push(
      list('gang'),
      flag('wild', 2),
      // Desperate and Wild Attacks do not mix.
      ...(t.wild ? [] : [list('desperate')]),
      flag('touch', 2),
      // Their Parry is 2 lower.
      flag('proneFoe', 2),
      flag('flatBlade', -1),
      flag('twoWeapons', 1),
      flag('offhand', -2),
    )
  } else {
    out.push(
      list('range'),
      list('speed'),
      // Does not add up with Cover: the worse of the two counts.
      flag('proneFoe', Math.min(0, -4 - turnValue(t, 'cover'))),
      flag('unstable', -2),
      flag('snapfire', -2),
      flag('burst', 1),
    )
    if (t.aim) {
      // Aiming ignores up to 4 points of these penalties, or adds 2.
      const eased = (['range', 'cover', 'called', 'scale', 'speed'] as const).reduce(
        (n, k) => n - Math.min(0, turnValue(t, k)),
        0,
      )
      out.push(flag('aim', Math.max(2, Math.min(4, eased))))
    }
  }
  return out
}

/** Modifiers to the damage of an attack. */
export function turnDamage(t: Turn, melee: boolean, label: TurnLabels): ModPart[] {
  const flag = (k: TurnToggle, value: number): ModPart => ({ label: label[k], value: t[k] ? value : 0 })
  return [
    flag('joker', 2),
    flag('drop', 4),
    { label: label.called, value: HEAD.includes(t.called ?? 0) ? 4 : 0 },
    ...(melee
      ? [
          flag('wild', 2),
          { label: label.desperate, value: t.wild ? 0 : 0 - turnValue(t, 'desperate') },
          flag('charge', 4),
        ]
      : [flag('burst', 1)]),
  ].filter((p) => p.value)
}

/** What is on, for a summary. */
export function turnChosen(t: Turn): (TurnList | TurnToggle)[] {
  return (Object.keys(t) as (keyof Turn)[]).filter(
    (k): k is TurnList | TurnToggle => k !== 'plan' && !!t[k],
  )
}
