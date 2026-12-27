import { useT } from '@/hooks'
import { GameIcon, type IconName } from '@/components/GameIcon'
import { Icon } from '@/components/Icon'
import { signed, stepLabel, type ModPart } from '@/lib/dice'
import {
  TURN_LISTS,
  turnChosen,
  turnDamage,
  turnParts,
  type RollKind,
  type Turn,
  type TurnList,
  type TurnToggle,
} from '@/lib/turn'
import { Explain } from './playUi'

/** Where the core book explains each choice. */
export const TURN_RULE: Partial<Record<TurnList | TurnToggle, string>> = {
  actions: 'multi-actions',
  range: 'range-penalties',
  cover: 'cover-and-obstacles',
  light: 'illumination',
  called: 'called-shots',
  gang: 'ganging-up',
  support: 'support',
  speed: 'speed',
  scale: 'size-and-scale',
  desperate: 'desperate-attacks',
  ran: 'movement',
  joker: 'action-cards',
  wild: 'wild-attack',
  defend: 'defend',
  aim: 'aim',
  drop: 'the-drop',
  vulnerableFoe: 'distracted-and-vulnerable',
  unarmedFoe: 'unarmed-defender',
  touch: 'touch-attack',
  twoWeapons: 'two-weapons',
  offhand: 'off-hand-attacks',
  unstable: 'unstable-platform',
  snapfire: 'tiro-rapido',
  burst: 'rajada-de-tres-balas',
  charge: 'the-charge',
  proneFoe: 'prone',
  closeQuarters: 'ranged-weapons-in-close-combat',
  flatBlade: 'nonlethal-damage',
  aiming: 'aim',
  hold: 'hold',
}

const TURN_ICON: Record<TurnList | TurnToggle, IconName> = {
  actions: 'crossed-swords',
  range: 'path-distance',
  cover: 'stone-wall',
  light: 'candle-light',
  called: 'bullseye',
  gang: 'three-friends',
  support: 'conversation',
  speed: 'speedometer',
  scale: 'body-height',
  desperate: 'battle-axe',
  ran: 'sprint',
  joker: 'poker-hand',
  wild: 'screaming',
  defend: 'shield',
  aim: 'helmet-head-shot',
  drop: 'backstab',
  vulnerableFoe: 'broken-shield',
  unarmedFoe: 'drop-weapon',
  touch: 'spark-spirit',
  twoWeapons: 'switch-weapon',
  offhand: 'plain-dagger',
  unstable: 'old-wagon',
  snapfire: 'running-shoe',
  burst: 'bullets',
  charge: 'horse-head',
  offSpecialty: 'skills',
  proneFoe: 'falling',
  closeQuarters: 'sword-clash',
  flatBlade: 'knocked-out-stars',
  aiming: 'helmet-head-shot',
  hold: 'meditation',
}

const tone = (n: number) =>
  n < 0 ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'

/** "Light (−2)" is "Light", "+2, −2 damage" is "−2 damage" and "+1" is nothing. */
const caption = (option: string) =>
  option.replace(/\s*\([^)]*\)/, '').replace(/^[+−]\d+(,\s*)?/, '')

/** The number already says it. */
const BARE: TurnList[] = ['gang', 'support', 'scale']

/** One thing to declare: a row of buttons, where tapping the lit one turns it off. */
export function TurnChoice({
  k,
  turn,
  onChange,
}: {
  k: TurnList
  turn: Turn
  onChange: (turn: Turn) => void
}) {
  const { t } = useT()
  const tt = t.turn
  const chosen = turn[k] ?? 0
  const choices = TURN_LISTS[k]
    .map((value, i) => ({ value: value as number, i }))
    .slice(1)
    // Penalties and bonuses in the same list go from the worst to the best.
    .sort((a, b) => (k === 'scale' ? a.value - b.value : 0))
  const bare = BARE.includes(k)
  // "Head or vitals" is just "Head"; the whole of it is in the tooltip.
  const short = (i: number) => {
    const text = caption(tt.options[k][i])
    return k === 'called' ? text.split(' ')[0] : text
  }
  // Buttons without a caption say what was chosen under the name.
  const state = bare && chosen > 0 && caption(tt.options[k][chosen])
  return (
    <Explain
      about={{ title: tt.lists[k], icon: TURN_ICON[k], keys: [`rule:${TURN_RULE[k]}`] }}
      className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded border px-2 py-1.5 ${
        chosen ? 'border-brass bg-brass/10' : 'border-black/15 dark:border-white/15'
      }`}
    >
      {/* The buttons go to a line of their own only when the name has no room left. */}
      <div className="flex min-w-0 flex-1 basis-20 items-center gap-2 text-sm leading-tight">
        <GameIcon name={TURN_ICON[k]} className="h-5 w-5 shrink-0 text-blood dark:text-brass" />
        <span className="font-semibold">
          {tt.lists[k]}
          {state && <span className="block text-xs font-normal">{state}</span>}
        </span>
      </div>
      <div role="group" aria-label={tt.lists[k]} className="ml-auto flex gap-1">
        {choices.map(({ value, i }) => {
          const on = i === chosen
          const text = !bare && short(i)
          return (
            <button
              key={i}
              onClick={() => onChange({ ...turn, [k]: on ? undefined : i })}
              aria-pressed={on}
              aria-label={tt.options[k][i]}
              title={tt.options[k][i]}
              className={`flex min-h-8 min-w-8 flex-col items-center justify-center rounded border leading-none [@media(pointer:coarse)]:min-h-10 ${
                choices.length > 5 ? 'px-0.5' : 'px-1'
              } ${
                on
                  ? 'border-brass bg-brass text-on-brass'
                  : 'border-black/20 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10'
              }`}
            >
              <strong className={`text-sm leading-none tabular-nums ${on ? '' : tone(value)}`}>{signed(value)}</strong>
              {text && <span className="mt-0.5 whitespace-nowrap text-[10px] leading-none">{text}</span>}
            </button>
          )
        })}
      </div>
    </Explain>
  )
}

/** The die, what weighs on it and why, before rolling. */
export function RollSummary({ step, parts, trait }: { step: number; parts: ModPart[]; trait: string }) {
  const weighing = parts.filter((p) => p.value)
  const sum = weighing.reduce((n, p) => n + p.value, 0)
  return (
    <>
      <p className="font-display text-xl font-bold tabular-nums">
        {stepLabel(step)}
        {sum !== 0 && <span className={tone(sum)}> {signed(sum)}</span>}
        <span className="ml-2 font-sans text-sm font-normal opacity-75">{trait}</span>
      </p>
      <p className="line-clamp-2 text-xs opacity-75">
        {weighing.map((p) => `${p.label} ${signed(p.value)}`).join(' · ')}
      </p>
    </>
  )
}

/** One thing to declare: yes or no, with what it is worth. */
export function TurnSwitch({
  k,
  turn,
  attack,
  onChange,
}: {
  k: TurnToggle
  turn: Turn
  attack?: RollKind['attack']
  onChange: (turn: Turn) => void
}) {
  const { t } = useT()
  const tt = t.turn
  const on = !!turn[k]
  const labels = { ...tt.lists, ...tt.toggles }
  const alone: Turn = { [k]: true }
  const toHit = turnParts(alone, { attack }, labels).reduce((n, p) => n + p.value, 0)
  const damage = attack
    ? turnDamage(alone, attack === 'melee', labels).reduce((n, p) => n + p.value, 0)
    : 0
  const worth = [
    toHit && signed(toHit),
    damage && `${signed(damage)} ${t.characters.damage.toLowerCase()}`,
  ].filter(Boolean)
  return (
    <Explain
      hover
      about={{
        title: tt.toggles[k],
        icon: TURN_ICON[k],
        keys: [TURN_RULE[k] && `rule:${TURN_RULE[k]}`],
        text: tt.hints[k],
      }}
    >
      <button
        onClick={() => onChange({ ...turn, [k]: !on || undefined })}
        aria-pressed={on}
        className={`flex h-full min-h-[3.25rem] w-full items-center gap-2 rounded border px-2 py-1 text-left text-sm leading-tight ${
          on
            ? 'border-brass bg-brass font-semibold text-on-brass'
            : 'border-black/20 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10'
        }`}
      >
        <GameIcon
          name={TURN_ICON[k]}
          className={`h-7 w-7 shrink-0 ${on ? '' : 'text-blood dark:text-brass'}`}
        />
        <span className="min-w-0 flex-1">
          {tt.toggles[k]}
          {worth.length > 0 && (
            <span className="block text-xs font-normal tabular-nums opacity-80">{worth.join(' · ')}</span>
          )}
        </span>
        {on && <Icon name="check" />}
      </button>
    </Explain>
  )
}

/** "2 (−2) · Wild Attack", to remind what counts in the next roll. */
export function useTurnSummary() {
  const { t } = useT()
  return (turn: Turn): string =>
    turnChosen(turn)
      .map((k) =>
        k in TURN_LISTS
          ? `${t.turn.lists[k as TurnList]}: ${t.turn.options[k as TurnList][turn[k as TurnList] ?? 0]}`
          : t.turn.toggles[k as TurnToggle],
      )
      .join(' · ')
}

