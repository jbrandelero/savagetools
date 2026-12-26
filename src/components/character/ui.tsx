import { useState, type ReactNode } from 'react'
import { useEntryWindow } from '@/hooks/entryWindows'
import { useT } from '@/hooks'
import { stepLabel } from '@/lib/dice'

export const INPUT =
  'w-full min-w-0 rounded border border-black/15 bg-white/60 px-2 py-1 text-sm outline-none focus:border-blood dark:border-white/15 dark:bg-white/5'
/* Native option lists ignore the translucent field color, so name both. */
export const SELECT = `${INPUT} [&>option]:bg-parchment [&>option]:text-ink dark:[&>option]:bg-raised dark:[&>option]:text-parchment`
export const BTN =
  'rounded border border-black/15 px-2 py-1 text-sm hover:bg-black/5 disabled:opacity-40 dark:border-white/15 dark:hover:bg-white/10'
export const BTN_PRIMARY =
  'rounded bg-blood px-3 py-1.5 text-sm font-semibold text-on-accent hover:opacity-90 disabled:opacity-40'

/** A titled block of the sheet. */
export function Section({
  title,
  actions,
  children,
  className = '',
}: {
  title: string
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={`st-panel st-card min-w-0 rounded border border-black/10 p-3 dark:border-white/10 ${className}`}
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="font-display text-base font-bold text-blood dark:text-brass">{title}</h2>
        {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  )
}

export function Field({
  label,
  children,
  className = '',
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-0.5 block truncate text-xs opacity-70" title={label}>
        {label}
      </span>
      {children}
    </label>
  )
}

/**
 * Number input that keeps what is being typed ("-", "1.") as text until it is
 * a number, instead of snapping back to 0.
 */
export function NumInput({
  value,
  onChange,
  min,
  step = 1,
  label,
  className = '',
}: {
  value: number
  onChange: (n: number) => void
  min?: number
  step?: number | 'any'
  label?: string
  className?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      type="number"
      value={draft ?? value}
      min={min}
      step={step}
      aria-label={label}
      onChange={(e) => {
        setDraft(e.target.value)
        const n = Number(e.target.value)
        if (e.target.value === '' || !Number.isFinite(n)) return
        onChange(Math.max(min ?? -Infinity, step === 'any' ? n : Math.trunc(n)))
      }}
      onBlur={() => {
        if (draft === '') onChange(Math.max(min ?? 0, 0))
        setDraft(null)
      }}
      className={`${INPUT} tabular-nums ${className}`}
    />
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  hint?: string
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0"
        style={{ accentColor: 'var(--st-accent)' }}
      />
      <span>
        {label}
        {hint && <span className="block text-xs opacity-60">{hint}</span>}
      </span>
    </label>
  )
}

/** −  d8  + */
export function DieStepper({
  step,
  onChange,
  label,
}: {
  step: number
  onChange: (step: number) => void
  label: string
}) {
  const { t } = useT()
  const btn =
    'h-7 w-7 shrink-0 rounded border border-black/15 leading-none hover:bg-black/5 disabled:opacity-25 dark:border-white/15 dark:hover:bg-white/10'
  return (
    <span className="flex shrink-0 items-center gap-1">
      <button
        onClick={() => onChange(step - 1)}
        disabled={step <= 1}
        aria-label={`${t.characters.lower}: ${label}`}
        className={btn}
      >
        −
      </button>
      <span className="w-11 text-center font-display text-sm font-bold tabular-nums">
        {stepLabel(step)}
      </span>
      <button
        onClick={() => onChange(step + 1)}
        disabled={step >= 20}
        aria-label={`${t.characters.raise}: ${label}`}
        className={btn}
      >
        +
      </button>
    </span>
  )
}

/** An item's name: opens its book entry in a floating window when it has one. */
export function EntryName({
  name,
  entryKey,
  known,
}: {
  name: string
  entryKey?: string
  known: Set<string>
}) {
  const open = useEntryWindow()
  const { t } = useT()
  if (!entryKey || !open || !known.has(entryKey))
    return <span className="font-medium">{name}</span>
  return (
    <button
      onClick={() => open(entryKey)}
      title={t.characters.open}
      className="text-left font-medium underline decoration-dotted underline-offset-2 hover:text-blood dark:hover:text-brass"
    >
      {name}
    </button>
  )
}

export function RemoveButton({ onClick, name }: { onClick: () => void; name: string }) {
  const { t } = useT()
  return (
    <button
      onClick={onClick}
      aria-label={`${t.characters.removeItem}: ${name}`}
      title={t.characters.removeItem}
      className="shrink-0 px-1.5 py-1 text-xs opacity-50 hover:text-red-500 hover:opacity-100"
    >
      ✕
    </button>
  )
}

/** Clickable track of markers (wounds, fatigue). */
export function Pips({
  label,
  value,
  max,
  onChange,
  kind,
}: {
  label: string
  value: number
  max: number
  onChange: (n: number) => void
  kind: 'wound' | 'fatigue'
}) {
  const on =
    kind === 'wound'
      ? 'border-blood bg-blood text-on-accent'
      : 'border-brass bg-brass text-ink'
  return (
    <div className="flex items-center gap-2">
      <span className="w-24 shrink-0 text-sm">{label}</span>
      <span className="flex flex-wrap gap-1.5">
        {Array.from({ length: max }, (_, i) => (
          <button
            key={i}
            // Clicking the last filled marker takes it back off.
            onClick={() => onChange(value === i + 1 ? i : i + 1)}
            aria-label={`${label} ${i + 1}`}
            aria-pressed={value > i}
            data-on={value > i}
            className={`st-pip-${kind} h-8 w-8 rounded-full border text-sm leading-none ${
              value > i ? on : 'border-black/30 hover:border-blood dark:border-white/30'
            }`}
          >
            {value > i ? '✕' : `−${i + 1}`}
          </button>
        ))}
      </span>
    </div>
  )
}

export function Portrait({
  src,
  name,
  className,
}: {
  src?: string
  name: string
  className: string
}) {
  // Decorative next to the written name, so no alt text.
  return src ? (
    <img src={src} alt="" className={`shrink-0 rounded object-cover ${className}`} />
  ) : (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded bg-brass/20 font-display text-2xl font-bold ${className}`}
    >
      {[...name.trim()][0]?.toUpperCase() ?? '?'}
    </span>
  )
}

/** Banner shown when the browser refused to store the characters. */
export function SaveWarning({ failed }: { failed: boolean }) {
  const { t } = useT()
  if (!failed) return null
  return (
    <p role="alert" className="rounded border border-red-500 bg-red-500/10 p-3 text-sm">
      {t.characters.saveFailed}
    </p>
  )
}
