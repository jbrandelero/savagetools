import { useContext, type ReactNode } from 'react'
import { useEntryWindow } from '@/hooks/entryWindows'
import { useT } from '@/hooks'
import { InfoIcon } from '@/components/icons'
import { BookEntries } from './PlayCard'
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
  takeHit: ['rule:applying-damage', 'rule:damage'],
}

interface InfoProps {
  title: string
  /** Candidate book entries; the first one the books have is opened. */
  keys?: (string | undefined)[]
  /** Shown when no book has it. */
  text?: string
  className?: string
}

/** Opens the description of whatever it sits next to, in a movable card. */
export function InfoButton({ title, keys = [], text, className = 'w-11' }: InfoProps) {
  const { t } = useT()
  const open = useEntryWindow()
  const known = useContext(BookEntries)
  const key = keys.find((k) => k && known.has(k))
  return (
    <button
      onClick={() => open?.(key ?? `info:${title}`, { title, text: text || t.play.noText })}
      aria-label={`${t.play.info}: ${title}`}
      title={`${t.play.info}: ${title}`}
      className={`flex shrink-0 items-center justify-center opacity-70 hover:opacity-100 ${className}`}
    >
      <InfoIcon className="h-5 w-5" />
    </button>
  )
}

export function ConceptInfo({
  concept,
  title,
  className,
}: {
  concept: Concept
  title: string
  className?: string
}) {
  const { t } = useT()
  return (
    <InfoButton
      title={title}
      keys={CONCEPT_KEYS[concept]}
      text={t.play.about[concept]}
      className={className}
    />
  )
}

const FRAME = 'flex min-w-0 overflow-hidden rounded border'

/** A big button with its info button attached. */
export function Tile({
  onClick,
  info,
  children,
  on,
  onClass = 'border-blood bg-blood font-semibold text-on-accent',
  dashed,
  stacked,
}: {
  /** Without it the tile is only read. */
  onClick?: () => void
  info: ReactNode
  children: ReactNode
  /** For toggles: whether it is switched on. */
  on?: boolean
  onClass?: string
  dashed?: boolean
  /** Info below instead of beside, for narrow tiles. */
  stacked?: boolean
}) {
  return (
    <div
      className={`${FRAME} ${stacked ? 'flex-col' : ''} ${dashed ? 'border-dashed' : ''} ${
        on ? onClass : 'border-black/20 dark:border-white/20'
      }`}
    >
      {onClick ? (
        <button
          onClick={onClick}
          aria-pressed={on}
          className={`${on === undefined ? 'st-trait' : ''} flex min-w-0 flex-1 items-center gap-1.5 text-sm hover:bg-blood/10 active:bg-blood/20 ${
            stacked ? 'flex-col justify-center px-0.5 pt-1.5' : 'pl-2 text-left leading-tight'
          }`}
        >
          {children}
        </button>
      ) : (
        <div
          className={`flex min-w-0 flex-1 items-center gap-1.5 text-sm ${
            stacked ? 'flex-col justify-center px-0.5 pt-1.5' : 'pl-2 leading-tight'
          }`}
        >
          {children}
        </div>
      )}
      {info}
    </div>
  )
}

/** Label, −, typed value, + : a number that never needs the keyboard. */
export function Stepper({
  label,
  info,
  value,
  onChange,
  min,
  className = '',
}: {
  label: string
  info?: ReactNode
  value: number
  onChange: (n: number) => void
  min?: number
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={`min-w-0 ${className}`}>
      <div className="flex h-7 items-center text-xs">
        <span className="truncate opacity-70">{label}</span>
        {info}
      </div>
      <div className="flex gap-1">
        <button
          onClick={() => onChange(value - 1)}
          disabled={min !== undefined && value <= min}
          aria-label={`${label} −1`}
          className={`${BTN} w-11 shrink-0 text-lg`}
        >
          −
        </button>
        <NumInput
          value={value}
          min={min}
          onChange={onChange}
          label={label}
          className="!px-0 text-center !text-base"
        />
        <button
          onClick={() => onChange(value + 1)}
          aria-label={`${label} +1`}
          className={`${BTN} w-11 shrink-0 text-lg`}
        >
          +
        </button>
      </div>
    </div>
  )
}
