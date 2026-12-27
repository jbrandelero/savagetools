import { signed } from '@/lib/dice'
import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useT } from '@/hooks'
import { useHold } from '@/hooks/useHold'
import { GameIcon, type IconName } from '@/components/GameIcon'
import { ATTRIBUTE_ICON } from '@/lib/playIcons'
import { InfoCard, type Explained } from './PlayCard'
import { BTN, NumInput } from './ui'
import type { playEn } from '@/i18n/play'

export type Concept = keyof typeof playEn.about

/** Where the books explain each rule; the first key found wins. */
const CONCEPT_KEYS: Partial<Record<Concept, string[]>> = {
  agility: ['attribute:agility'],
  smarts: ['attribute:smarts'],
  spirit: ['attribute:spirit'],
  strength: ['attribute:strength'],
  vigor: ['attribute:vigor'],
  pace: ['rule:pace'],
  parry: ['rule:parry'],
  toughness: ['rule:toughness'],
  wounds: ['rule:wounds'],
  fatigue: ['rule:fatigue'],
  shaken: ['rule:shaken'],
  incapacitated: ['rule:incapacitation'],
  distracted: ['rule:distracted-and-vulnerable'],
  vulnerable: ['rule:distracted-and-vulnerable'],
  stunned: ['rule:stunned'],
  entangled: ['rule:bound-and-entangled'],
  bound: ['rule:bound-and-entangled'],
  prone: ['rule:prone'],
  bennies: ['rule:using-bennies', 'rule:bennies'],
  conviction: ['setting-rule:conviction'],
  unskilled: ['rule:unskilled-attempts'],
}

const CONCEPT_ICON: Partial<Record<Concept, IconName>> = {
  ...ATTRIBUTE_ICON,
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
  active: 'magic-swirl',
  injury: 'bleeding-wound',
}

export function ConceptIcon({ concept, className }: { concept: Concept; className?: string }) {
  const name = CONCEPT_ICON[concept]
  return name ? <GameIcon name={name} className={`shrink-0 ${className}`} /> : null
}

/** What the info card says about a rule of the game. */
export function useConcept() {
  const { t } = useT()
  return (concept: Concept, title: string): Explained => ({
    title,
    icon: CONCEPT_ICON[concept] ?? 'rule-book',
    keys: CONCEPT_KEYS[concept],
    text: t.play.about[concept],
  })
}

/**
 * Wraps part of the console so that holding it, anywhere, pulls up its info
 * card. `children` may take the function that opens it, for a label to tap.
 */
export function Explain({
  about,
  hover,
  className,
  children,
}: {
  about: Explained
  /** Also a short balloon under the mouse. */
  hover?: boolean
  className?: string
  children: ReactNode | ((open: () => void) => ReactNode)
}) {
  const [open, setOpen] = useState(false)
  const [balloon, setBalloon] = useState<DOMRect>()
  const timer = useRef<number>()
  const show = () => {
    setBalloon(undefined)
    setOpen(true)
  }
  const hold = useHold(show)
  const hide = () => {
    window.clearTimeout(timer.current)
    setBalloon(undefined)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <>
      <div
        {...hold}
        {...(hover && {
          onPointerEnter: (e: PointerEvent<HTMLElement>) => {
            if (e.pointerType !== 'mouse') return
            const el = e.currentTarget
            timer.current = window.setTimeout(() => setBalloon(el.getBoundingClientRect()), 250)
          },
          onPointerLeave: () => {
            hold.onPointerLeave()
            hide()
          },
          onFocus: (e: FocusEvent<HTMLElement>) => {
            if (e.target.matches(':focus-visible'))
              setBalloon(e.currentTarget.getBoundingClientRect())
          },
          onBlur: hide,
        })}
        className={className}
      >
        {typeof children === 'function' ? children(show) : children}
      </div>
      {balloon && !open && <Balloon at={balloon} about={about} />}
      {open && <InfoCard {...about} onClose={() => setOpen(false)} />}
    </>
  )
}

const BALLOON = 272

function Balloon({ at, about }: { at: DOMRect; about: Explained }) {
  const { t } = useT()
  const above = at.top > 180
  return createPortal(
    <div
      role="tooltip"
      style={{
        left: Math.max(8, Math.min(at.left, window.innerWidth - BALLOON - 8)),
        width: BALLOON,
        ...(above
          ? { bottom: window.innerHeight - at.top + 6 }
          : { top: at.bottom + 6 }),
      }}
      className="st-panel pointer-events-none fixed z-[100] rounded border border-black/15 bg-white p-2 text-sm text-ink shadow-xl dark:border-white/15 dark:bg-raised dark:text-parchment"
    >
      <strong className="font-display">{about.title}</strong>
      <p>{about.text}</p>
      <p className="mt-1 text-xs opacity-75">{t.play.holdHint}</p>
    </div>,
    document.body,
  )
}

/** A name on the console that explains itself at a tap. */
export function InfoLabel({
  onClick,
  className = '',
  children,
}: {
  onClick: () => void
  className?: string
  children: ReactNode
}) {
  return (
    <button onClick={onClick} aria-haspopup="dialog" className={`min-w-0 text-left ${className}`}>
      {children}
    </button>
  )
}

/** A condition to switch on and off. */
export function StateTile({
  concept,
  title,
  on,
  onClass = 'border-blood bg-blood font-semibold text-on-accent',
  onClick,
}: {
  concept: Concept
  title: string
  on: boolean
  onClass?: string
  onClick: () => void
}) {
  const about = useConcept()(concept, title)
  return (
    <Explain
      hover
      about={about}
      className={`flex min-w-0 overflow-hidden rounded border ${
        on ? onClass : 'border-black/20 dark:border-white/20'
      }`}
    >
      <button
        onClick={onClick}
        aria-pressed={on}
        className="flex min-w-0 flex-1 items-center gap-1.5 px-2 text-left text-sm leading-tight hover:bg-blood/10 active:bg-blood/20"
      >
        <ConceptIcon concept={concept} className="h-5 w-5" />
        {title}
      </button>
    </Explain>
  )
}

/** −, a number, + : for what goes up and down one by one. */
export function PlusMinus({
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
        {max !== undefined && <span className="text-sm opacity-75">/{max}</span>}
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

const MODIFIERS = [-4, -2, -1, 1, 2, 4]

/** The hand-given modifier: one tap sets it, another takes it away. */
export function ModifierPicker({
  label,
  value,
  onChange,
  stacked,
  className = '',
}: {
  label: string
  value: number
  onChange: (n: number) => void
  /** The name above the buttons, where width is scarce. */
  stacked?: boolean
  className?: string
}) {
  const about = useConcept()('modifier', label)
  return (
    <Explain
      about={about}
      className={`flex min-w-0 ${stacked ? 'flex-col' : 'items-center gap-2'} ${className}`}
    >
      {(open) => (
        <>
          <InfoLabel
            onClick={open}
            className={stacked ? '!min-h-0 h-7 text-xs opacity-70' : 'min-w-0 flex-1 truncate text-sm font-semibold'}
          >
            {label}
          </InfoLabel>
          <div role="group" aria-label={label} className="flex gap-1">
            {MODIFIERS.map((n) => {
              const on = n === value
              return (
                <button
                  key={n}
                  onClick={() => onChange(on ? 0 : n)}
                  aria-pressed={on}
                  className={`min-h-9 min-w-8 rounded border text-sm font-bold tabular-nums [@media(pointer:coarse)]:min-h-10 ${
                    stacked ? 'flex-1' : ''
                  } ${
                    on
                      ? 'border-brass bg-brass text-on-brass'
                      : `border-black/20 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10 ${
                          n < 0 ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                        }`
                  }`}
                >
                  {signed(n)}
                </button>
              )
            })}
          </div>
        </>
      )}
    </Explain>
  )
}

/** Label, −, typed value, + : a number that never needs the keyboard. */
export function Stepper({
  label,
  concept,
  value,
  onChange,
  min,
  inline,
  className = '',
}: {
  label: string
  concept: Concept
  value: number
  onChange: (n: number) => void
  min?: number
  /** All in one line, where height is scarce. */
  inline?: boolean
  className?: string
}) {
  const about = useConcept()(concept, label)
  return (
    <Explain
      about={about}
      className={`min-w-0 ${inline ? 'flex items-center gap-1' : ''} ${className}`}
    >
      {(open) => (
        <>
          <InfoLabel
            onClick={open}
            className={`truncate opacity-70 ${
              inline ? 'flex-1 text-[11px] tracking-tight' : '!min-h-0 h-7 w-full text-xs'
            }`}
          >
            {label}
          </InfoLabel>
          <div role="group" aria-label={label} className="flex gap-1">
            <button
              onClick={() => onChange(value - 1)}
              disabled={min !== undefined && value <= min}
              aria-label={`${label} −1`}
              className={`${BTN} ${inline ? 'w-8 !px-0' : 'w-11'} shrink-0 text-lg`}
            >
              −
            </button>
            <NumInput
              value={value}
              min={min}
              onChange={onChange}
              label={label}
              className={`!px-0 text-center !text-base ${inline ? '!w-8' : ''}`}
            />
            <button
              onClick={() => onChange(value + 1)}
              aria-label={`${label} +1`}
              className={`${BTN} ${inline ? 'w-8 !px-0' : 'w-11'} shrink-0 text-lg`}
            >
              +
            </button>
          </div>
        </>
      )}
    </Explain>
  )
}
